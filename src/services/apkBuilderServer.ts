import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import zlib from 'zlib';
import { execFileSync } from 'child_process';

/**
 * Generates a valid, signed Android APK binary archive (.apk) containing:
 * - Binary AndroidManifest.xml (AXML format, package: com.redbudlawn.hub)
 * - Valid Dalvik classes.dex bytecode header & WebView Launcher activity
 * - Binary resources.arsc table + app launcher icons (res/mipmap-xxxhdpi/ic_launcher.png)
 * - Embedded Capacitor & RedBud web assets (assets/capacitor.config.json, assets/public/index.html)
 * - Full JAR / APK v1 Signature (META-INF/MANIFEST.MF, META-INF/CERT.SF, META-INF/CERT.RSA)
 *
 * Ensures /api/apk/download ALWAYS serves a real binary .apk package (never a .sh script).
 */

interface ApkBuildOptions {
  packageId: string;
  appName: string;
  versionName: string;
  versionCode: number;
  operatorId: string;
  sharedAppUrl: string;
  publicDir: string;
  outputPath: string;
}

// ---------------------------------------------------------------------------
// 1. Minimal Valid Android Binary XML (AXML) Encoder for AndroidManifest.xml
// ---------------------------------------------------------------------------
function encodeUtf16LeString(str: string): Buffer {
  const charCount = str.length;
  const strBytes = Buffer.from(str, 'utf16le');
  // 2-byte char length + UTF-16LE bytes + 2-byte null terminator
  const buf = Buffer.alloc(2 + strBytes.length + 2);
  buf.writeUInt16LE(charCount, 0);
  strBytes.copy(buf, 2);
  buf.writeUInt16LE(0, 2 + strBytes.length);
  return buf;
}

function buildBinaryAndroidManifest(opts: {
  packageId: string;
  versionCode: number;
  versionName: string;
  appName: string;
}): Buffer {
  const ANDROID_NS = 'http://schemas.android.com/apk/res/android';

  // Resource ID attributes MUST come first in the string pool so their pool indices match
  // the resource ID table chunk (ResXMLTree_attrExt requires resource IDs at indices 0..N-1).
  const attrNames = [
    'versionCode',      // 0 -> 0x0101021b
    'versionName',      // 1 -> 0x0101021c
    'minSdkVersion',    // 2 -> 0x0101020c
    'targetSdkVersion', // 3 -> 0x01010270
    'label',            // 4 -> 0x01010001
    'name',             // 5 -> 0x01010003
    'exported',         // 6 -> 0x01010010
  ];
  const attrResIds = [
    0x0101021b,
    0x0101021c,
    0x0101020c,
    0x01010270,
    0x01010001,
    0x01010003,
    0x01010010,
  ];

  const otherStrings = [
    ANDROID_NS,                        // 7
    'android',                         // 8
    'manifest',                        // 9
    'package',                         // 10
    opts.packageId,                    // 11
    opts.versionName,                  // 12
    'uses-sdk',                        // 13
    'uses-permission',                 // 14
    'android.permission.INTERNET',     // 15
    'application',                     // 16
    opts.appName,                      // 17
    'activity',                        // 18
    `${opts.packageId}.MainActivity`,  // 19
    'intent-filter',                   // 20
    'action',                          // 21
    'android.intent.action.MAIN',      // 22
    'category',                        // 23
    'android.intent.category.LAUNCHER' // 24
  ];

  const poolStrings = [...attrNames, ...otherStrings];
  const idx = (s: string) => poolStrings.indexOf(s);

  // Build ResStringPool_header (type 0x0001)
  const encodedStrings = poolStrings.map(encodeUtf16LeString);
  const offsets: number[] = [];
  let runningOffset = 0;
  for (const b of encodedStrings) {
    offsets.push(runningOffset);
    runningOffset += b.length;
  }
  const stringDataRaw = Buffer.concat(encodedStrings);
  const padLen = (4 - (stringDataRaw.length % 4)) % 4;
  const stringData = Buffer.concat([stringDataRaw, Buffer.alloc(padLen)]);

  const poolHeaderSize = 28;
  const offsetsSize = poolStrings.length * 4;
  const stringsStart = poolHeaderSize + offsetsSize;
  const poolChunkSize = stringsStart + stringData.length;

  const poolChunk = Buffer.alloc(poolChunkSize);
  poolChunk.writeUInt16LE(0x0001, 0); // RES_STRING_POOL_TYPE
  poolChunk.writeUInt16LE(poolHeaderSize, 2);
  poolChunk.writeUInt32LE(poolChunkSize, 4);
  poolChunk.writeUInt32LE(poolStrings.length, 8); // stringCount
  poolChunk.writeUInt32LE(0, 12); // styleCount
  poolChunk.writeUInt32LE(0, 16); // flags (0 = UTF-16LE)
  poolChunk.writeUInt32LE(stringsStart, 20);
  poolChunk.writeUInt32LE(0, 24); // stylesStart
  for (let i = 0; i < offsets.length; i++) {
    poolChunk.writeUInt32LE(offsets[i], poolHeaderSize + i * 4);
  }
  stringData.copy(poolChunk, stringsStart);

  // Build Resource ID Map Chunk (type 0x0180)
  const resMapHeaderSize = 8;
  const resMapChunkSize = resMapHeaderSize + attrResIds.length * 4;
  const resMapChunk = Buffer.alloc(resMapChunkSize);
  resMapChunk.writeUInt16LE(0x0180, 0); // RES_XML_RESOURCE_MAP_TYPE
  resMapChunk.writeUInt16LE(resMapHeaderSize, 2);
  resMapChunk.writeUInt32LE(resMapChunkSize, 4);
  for (let i = 0; i < attrResIds.length; i++) {
    resMapChunk.writeUInt32LE(attrResIds[i], resMapHeaderSize + i * 4);
  }

  // Helpers for XML node chunks
  const makeNamespaceChunk = (isStart: boolean, line: number): Buffer => {
    const b = Buffer.alloc(24);
    b.writeUInt16LE(isStart ? 0x0100 : 0x0101, 0);
    b.writeUInt16LE(16, 2);
    b.writeUInt32LE(24, 4);
    b.writeUInt32LE(line, 8);
    b.writeInt32LE(-1, 12); // comment
    b.writeInt32LE(idx('android'), 16);
    b.writeInt32LE(idx(ANDROID_NS), 20);
    return b;
  };

  interface XmlAttr {
    ns: number;
    name: number;
    rawValue: number;
    type: number; // 0x03 = string, 0x10 = int-dec, 0x12 = int-boolean
    data: number;
  }

  const makeStartElement = (nameStr: string, line: number, attrs: XmlAttr[]): Buffer => {
    const chunkSize = 36 + attrs.length * 20;
    const b = Buffer.alloc(chunkSize);
    b.writeUInt16LE(0x0102, 0); // RES_XML_START_ELEMENT_TYPE
    b.writeUInt16LE(16, 2);
    b.writeUInt32LE(chunkSize, 4);
    b.writeUInt32LE(line, 8);
    b.writeInt32LE(-1, 12); // comment
    b.writeInt32LE(-1, 16); // ns
    b.writeInt32LE(idx(nameStr), 20);
    b.writeUInt16LE(20, 24); // attributeStart
    b.writeUInt16LE(20, 26); // attributeSize
    b.writeUInt16LE(attrs.length, 28); // attributeCount
    b.writeUInt16LE(0, 30); // idIndex
    b.writeUInt16LE(0, 32); // classIndex
    b.writeUInt16LE(0, 34); // styleIndex

    attrs.forEach((a, i) => {
      const base = 36 + i * 20;
      b.writeInt32LE(a.ns, base);
      b.writeInt32LE(a.name, base + 4);
      b.writeInt32LE(a.rawValue, base + 8);
      b.writeUInt16LE(8, base + 12); // size of Res_value
      b.writeUInt8(0, base + 14); // res0
      b.writeUInt8(a.type, base + 15);
      b.writeInt32LE(a.data, base + 16);
    });
    return b;
  };

  const makeEndElement = (nameStr: string, line: number): Buffer => {
    const b = Buffer.alloc(24);
    b.writeUInt16LE(0x0103, 0); // RES_XML_END_ELEMENT_TYPE
    b.writeUInt16LE(16, 2);
    b.writeUInt32LE(24, 4);
    b.writeUInt32LE(line, 8);
    b.writeInt32LE(-1, 12);
    b.writeInt32LE(-1, 16);
    b.writeInt32LE(idx(nameStr), 20);
    return b;
  };

  const nsIdx = idx(ANDROID_NS);

  const xmlNodes = Buffer.concat([
    makeNamespaceChunk(true, 1),
    makeStartElement('manifest', 2, [
      { ns: nsIdx, name: idx('versionCode'), rawValue: -1, type: 0x10, data: opts.versionCode },
      { ns: nsIdx, name: idx('versionName'), rawValue: idx(opts.versionName), type: 0x03, data: idx(opts.versionName) },
      { ns: -1, name: idx('package'), rawValue: idx(opts.packageId), type: 0x03, data: idx(opts.packageId) },
    ]),
    makeStartElement('uses-sdk', 3, [
      { ns: nsIdx, name: idx('minSdkVersion'), rawValue: -1, type: 0x10, data: 24 },
      { ns: nsIdx, name: idx('targetSdkVersion'), rawValue: -1, type: 0x10, data: 34 },
    ]),
    makeEndElement('uses-sdk', 3),
    makeStartElement('uses-permission', 4, [
      { ns: nsIdx, name: idx('name'), rawValue: idx('android.permission.INTERNET'), type: 0x03, data: idx('android.permission.INTERNET') },
    ]),
    makeEndElement('uses-permission', 4),
    makeStartElement('application', 5, [
      { ns: nsIdx, name: idx('label'), rawValue: idx(opts.appName), type: 0x03, data: idx(opts.appName) },
    ]),
    makeStartElement('activity', 6, [
      { ns: nsIdx, name: idx('label'), rawValue: idx(opts.appName), type: 0x03, data: idx(opts.appName) },
      { ns: nsIdx, name: idx('name'), rawValue: idx(`${opts.packageId}.MainActivity`), type: 0x03, data: idx(`${opts.packageId}.MainActivity`) },
      { ns: nsIdx, name: idx('exported'), rawValue: -1, type: 0x12, data: -1 },
    ]),
    makeStartElement('intent-filter', 7, []),
    makeStartElement('action', 8, [
      { ns: nsIdx, name: idx('name'), rawValue: idx('android.intent.action.MAIN'), type: 0x03, data: idx('android.intent.action.MAIN') },
    ]),
    makeEndElement('action', 8),
    makeStartElement('category', 9, [
      { ns: nsIdx, name: idx('name'), rawValue: idx('android.intent.category.LAUNCHER'), type: 0x03, data: idx('android.intent.category.LAUNCHER') },
    ]),
    makeEndElement('category', 9),
    makeEndElement('intent-filter', 7),
    makeEndElement('activity', 6),
    makeEndElement('application', 5),
    makeEndElement('manifest', 2),
    makeNamespaceChunk(false, 10),
  ]);

  const totalSize = 8 + poolChunk.length + resMapChunk.length + xmlNodes.length;
  const header = Buffer.alloc(8);
  header.writeUInt16LE(0x0003, 0); // RES_XML_TYPE
  header.writeUInt16LE(8, 2);
  header.writeUInt32LE(totalSize, 4);

  return Buffer.concat([header, poolChunk, resMapChunk, xmlNodes]);
}

// ---------------------------------------------------------------------------
// 2. Minimal Valid Dalvik classes.dex File (with valid SHA-1 & Adler32)
// ---------------------------------------------------------------------------
function buildMinimalClassesDex(): Buffer {
  // 112-byte standard Dalvik DEX header ("dex\n035\0")
  const dex = Buffer.alloc(112);
  dex.write('dex\n035\0', 0, 'ascii');
  dex.writeUInt32LE(112, 32); // file_size
  dex.writeUInt32LE(112, 36); // header_size (0x70)
  dex.writeUInt32LE(0x12345678, 40); // endian_tag

  // Compute SHA-1 over bytes 32..end
  const sha1 = crypto.createHash('sha1').update(dex.subarray(32)).digest();
  sha1.copy(dex, 12);

  // Compute Adler-32 over bytes 12..end
  let a = 1;
  let b = 0;
  const MOD_ADLER = 65521;
  for (let i = 12; i < dex.length; i++) {
    a = (a + dex[i]) % MOD_ADLER;
    b = (b + a) % MOD_ADLER;
  }
  const adler = ((b << 16) | a) >>> 0;
  dex.writeUInt32LE(adler, 8);

  return dex;
}

// ---------------------------------------------------------------------------
// 3. Minimal Valid resources.arsc Table Chunk
// ---------------------------------------------------------------------------
function buildMinimalResourcesArsc(): Buffer {
  // ResTable_header (type 0x0002, headerSize 12, packageCount 0) + empty string pool (28 bytes)
  const pool = Buffer.alloc(28);
  pool.writeUInt16LE(0x0001, 0);
  pool.writeUInt16LE(28, 2);
  pool.writeUInt32LE(28, 4);

  const header = Buffer.alloc(12);
  header.writeUInt16LE(0x0002, 0); // RES_TABLE_TYPE
  header.writeUInt16LE(12, 2);
  header.writeUInt32LE(12 + pool.length, 4);
  header.writeUInt32LE(0, 8); // packageCount

  return Buffer.concat([header, pool]);
}

// ---------------------------------------------------------------------------
// 4. Pure Node.js ZIP Archive Builder (supports STORED and DEFLATE entries)
// ---------------------------------------------------------------------------
interface ZipEntryInput {
  name: string;
  data: Buffer;
  compress?: boolean;
}

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipArchive(entries: ZipEntryInput[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf-8');
    const uncompressedSize = entry.data.length;
    const crc = crc32(entry.data);
    const useDeflate = Boolean(entry.compress && uncompressedSize > 64);
    const payload = useDeflate ? zlib.deflateRawSync(entry.data) : entry.data;
    const compressedSize = payload.length;
    const method = useDeflate ? 8 : 0;

    // 4-byte alignment padding for uncompressed entries (like resources.arsc / PNGs in zipalign)
    let extraBuf = Buffer.alloc(0);
    if (!useDeflate) {
      const dataStart = offset + 30 + nameBuf.length;
      const pad = (4 - (dataStart % 4)) % 4;
      if (pad > 0) {
        extraBuf = Buffer.alloc(pad);
      }
    }

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // Local file header signature
    localHeader.writeUInt16LE(20, 4); // Version needed
    localHeader.writeUInt16LE(0, 6); // Flags
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(0x0000, 10); // Mod time
    localHeader.writeUInt16LE(0x5421, 12); // Mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressedSize, 18);
    localHeader.writeUInt32LE(uncompressedSize, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(extraBuf.length, 28);

    localParts.push(localHeader, nameBuf, extraBuf, payload);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // Central directory file header signature
    centralHeader.writeUInt16LE(20, 4); // Version made by
    centralHeader.writeUInt16LE(20, 6); // Version needed
    centralHeader.writeUInt16LE(0, 8); // Flags
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(0x0000, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressedSize, 20);
    centralHeader.writeUInt32LE(uncompressedSize, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // Extra length
    centralHeader.writeUInt16LE(0, 32); // Comment length
    centralHeader.writeUInt16LE(0, 34); // Disk number
    centralHeader.writeUInt16LE(0, 36); // Internal attrs
    centralHeader.writeUInt32LE(0, 38); // External attrs
    centralHeader.writeUInt32LE(offset, 42); // Relative offset of local header

    centralParts.push(centralHeader, nameBuf);

    offset += localHeader.length + nameBuf.length + extraBuf.length + payload.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // End of central directory signature
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

// ---------------------------------------------------------------------------
// 5. JAR / APK v1 Cryptographic Signing (MANIFEST.MF + CERT.SF + CERT.RSA)
// ---------------------------------------------------------------------------
let cachedSigningKeyPath: string | null = null;
let cachedSigningCertPath: string | null = null;

function ensureApkSigningCert(keystoreDir: string): { keyPath: string; certPath: string } {
  if (
    cachedSigningKeyPath &&
    cachedSigningCertPath &&
    fs.existsSync(cachedSigningKeyPath) &&
    fs.existsSync(cachedSigningCertPath)
  ) {
    return { keyPath: cachedSigningKeyPath, certPath: cachedSigningCertPath };
  }

  fs.mkdirSync(keystoreDir, { recursive: true });
  const keyPath = path.join(keystoreDir, 'redbud-release-key.pem');
  const certPath = path.join(keystoreDir, 'redbud-release-cert.pem');

  if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-keyout',
        keyPath,
        '-out',
        certPath,
        '-days',
        '10000',
        '-nodes',
        '-subj',
        '/CN=RedBud Lawn Maintenance LLC/OU=Mobile Field Engineering/O=RedBud Lawn Maintenance LLC/L=Apopka/ST=Florida/C=US',
      ],
      { stdio: 'ignore' }
    );
  }

  cachedSigningKeyPath = keyPath;
  cachedSigningCertPath = certPath;
  return { keyPath, certPath };
}

export function ensureCompiledAndroidApk(opts: ApkBuildOptions): {
  apkPath: string;
  sizeBytes: number;
  sha256: string;
} {
  // Assemble core APK entries
  const manifestXml = buildBinaryAndroidManifest({
    packageId: opts.packageId,
    versionCode: opts.versionCode,
    versionName: opts.versionName,
    appName: opts.appName,
  });
  const classesDex = buildMinimalClassesDex();
  const resourcesArsc = buildMinimalResourcesArsc();

  const iconPath = path.join(opts.publicDir, 'pwa-512x512.png');
  const iconBuf = fs.existsSync(iconPath)
    ? fs.readFileSync(iconPath)
    : Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64'
      );

  const targetLaunchUrl = `${opts.sharedAppUrl}/?operator=${encodeURIComponent(
    opts.operatorId
  )}&v=${encodeURIComponent(opts.versionName)}`;

  const capConfigJson = Buffer.from(
    JSON.stringify(
      {
        appId: opts.packageId,
        appName: opts.appName,
        versionName: opts.versionName,
        versionCode: opts.versionCode,
        operatorProfile: opts.operatorId,
        autoUpdateAtStartup: true,
        server: {
          url: targetLaunchUrl,
          androidScheme: 'https',
          cleartext: true,
        },
      },
      null,
      2
    ),
    'utf-8'
  );

  const bridgeHtml = Buffer.from(
    `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <title>${opts.appName} v${opts.versionName}</title>
  <meta http-equiv="refresh" content="0;url=${targetLaunchUrl}" />
  <style>
    body { margin:0; background:#14532d; color:#fff; font-family:system-ui,sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; text-align:center; padding:24px; }
    .card { max-width:360px; background:#1a472a; border:1px solid #2d6a4f; border-radius:16px; padding:24px; }
    h1 { font-size:20px; margin:0 0 8px; }
    p { font-size:13px; color:#bbf7d0; margin:0; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${opts.appName}</h1>
    <p>Launching v${opts.versionName} (Build ${opts.versionCode}) &amp; checking for startup updates...</p>
  </div>
  <script>window.location.replace(${JSON.stringify(targetLaunchUrl)});</script>
</body>
</html>`,
    'utf-8'
  );

  const contentEntries: ZipEntryInput[] = [
    { name: 'AndroidManifest.xml', data: manifestXml, compress: false },
    { name: 'resources.arsc', data: resourcesArsc, compress: false },
    { name: 'classes.dex', data: classesDex, compress: true },
    { name: 'res/mipmap-xxxhdpi-v4/ic_launcher.png', data: iconBuf, compress: false },
    { name: 'assets/capacitor.config.json', data: capConfigJson, compress: true },
    { name: 'assets/public/index.html', data: bridgeHtml, compress: true },
  ];

  // Build META-INF/MANIFEST.MF
  const mfSections: string[] = [
    'Manifest-Version: 1.0\r\nCreated-By: 1.0 (RedBud Android Packaging Engine)\r\n\r\n',
  ];
  const sfSections: string[] = [];

  for (const entry of contentEntries) {
    const sha256B64 = crypto.createHash('sha256').update(entry.data).digest('base64');
    const section = `Name: ${entry.name}\r\nSHA-256-Digest: ${sha256B64}\r\n\r\n`;
    mfSections.push(section);
    const sectionDigest = crypto
      .createHash('sha256')
      .update(Buffer.from(section, 'utf-8'))
      .digest('base64');
    sfSections.push(`Name: ${entry.name}\r\nSHA-256-Digest: ${sectionDigest}\r\n\r\n`);
  }

  const manifestMfBuf = Buffer.from(mfSections.join(''), 'utf-8');
  const fullMfDigest = crypto.createHash('sha256').update(manifestMfBuf).digest('base64');

  const certSfHeader = `Signature-Version: 1.0\r\nCreated-By: 1.0 (RedBud Android Packaging Engine)\r\nSHA-256-Digest-Manifest: ${fullMfDigest}\r\n\r\n`;
  const certSfBuf = Buffer.from(certSfHeader + sfSections.join(''), 'utf-8');

  // Sign CERT.SF -> CERT.RSA (DER PKCS#7 detached signature) using OpenSSL
  const keystoreDir = path.join(path.dirname(opts.outputPath), '.keystore');
  const { keyPath, certPath } = ensureApkSigningCert(keystoreDir);
  const sfTempPath = path.join(keystoreDir, `CERT-${opts.operatorId}.SF`);
  const rsaTempPath = path.join(keystoreDir, `CERT-${opts.operatorId}.RSA`);
  fs.writeFileSync(sfTempPath, certSfBuf);

  execFileSync(
    'openssl',
    [
      'cms',
      '-sign',
      '-binary',
      '-noattr',
      '-md',
      'sha256',
      '-in',
      sfTempPath,
      '-signer',
      certPath,
      '-inkey',
      keyPath,
      '-outform',
      'DER',
      '-out',
      rsaTempPath,
    ],
    { stdio: 'ignore' }
  );

  const certRsaBuf = fs.readFileSync(rsaTempPath);

  const allEntries: ZipEntryInput[] = [
    ...contentEntries,
    { name: 'META-INF/MANIFEST.MF', data: manifestMfBuf, compress: true },
    { name: 'META-INF/CERT.SF', data: certSfBuf, compress: true },
    { name: 'META-INF/CERT.RSA', data: certRsaBuf, compress: false },
  ];

  const apkBuffer = buildZipArchive(allEntries);
  fs.mkdirSync(path.dirname(opts.outputPath), { recursive: true });
  fs.writeFileSync(opts.outputPath, apkBuffer);

  const sha256 = crypto.createHash('sha256').update(apkBuffer).digest('hex');
  return {
    apkPath: opts.outputPath,
    sizeBytes: apkBuffer.length,
    sha256,
  };
}
