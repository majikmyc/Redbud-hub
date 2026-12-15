// RedBud Lawn Maintenance LLC — Free Multi-Phone Cloud Sync (Google Apps Script)
// Account: redbudmaintenancellc@gmail.com
//
// DEPLOYMENT STEPS:
// 1. Open a Google Sheet in redbudmaintenancellc@gmail.com -> Extensions -> Apps Script
// 2. Paste this entire file and click Save
// 3. Click Deploy -> New deployment -> Type: Web app
//    - Execute as: Me (redbudmaintenancellc@gmail.com)
//    - Who has access: Anyone
// 4. Copy the /exec Web App URL into RedBud Hub -> Cloud Sync -> Apps Script URL
//
// IMPORTANT CORS NOTE FOR GOOGLE APPS SCRIPT:
// Google Apps Script's ContentService.TextOutput does not expose a setHeader() method.
// Instead, Google's infrastructure automatically sends `Access-Control-Allow-Origin: *`
// on GET and CORS-safelisted POST requests when deployed with "Who has access: Anyone".
// To prevent the browser from sending a blocked CORS preflight OPTIONS request, the
// RedBud client MUST send POST requests with `Content-Type: text/plain;charset=utf-8`
// (not `application/json`) and `redirect: 'follow'`.

var STATE_META_KEY = 'REDBUD_STATE_META';
var STATE_CHUNK_PREFIX = 'REDBUD_STATE_CHUNK_';
var LEGACY_STATE_KEY = 'REDBUD_STATE';
var CHUNK_SIZE = 8000; // Stays safely under PropertiesService's 9 KB per-property limit

/**
 * Helper to build a JSON ContentService response (with optional JSONP callback support).
 */
function buildJsonOutput(payload, callbackName) {
  var json = JSON.stringify(payload);
  if (callbackName && /^[a-zA-Z_$][0-9a-zA-Z_$.]*$/.test(callbackName)) {
    return ContentService.createTextOutput(callbackName + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Reads the full serialized RedBud state across chunked ScriptProperties.
 */
function readStoredState() {
  var props = PropertiesService.getScriptProperties();
  var metaRaw = props.getProperty(STATE_META_KEY);

  if (metaRaw) {
    try {
      var meta = JSON.parse(metaRaw);
      var count = Number(meta.chunkCount) || 0;
      if (count > 0) {
        var parts = [];
        for (var i = 0; i < count; i++) {
          var part = props.getProperty(STATE_CHUNK_PREFIX + i);
          if (part === null) {
            throw new Error('Missing state chunk ' + i);
          }
          parts.push(part);
        }
        return {
          raw: parts.join(''),
          syncedAt: meta.syncedAt || null,
          chunks: count
        };
      }
    } catch (err) {
      // Fall through to legacy key if metadata is corrupted
    }
  }

  var legacyRaw = props.getProperty(LEGACY_STATE_KEY);
  return {
    raw: legacyRaw || '{}',
    syncedAt: null,
    chunks: legacyRaw ? 1 : 0
  };
}

/**
 * Writes serialized RedBud state safely using chunked ScriptProperties and cleans old chunks.
 */
function writeStoredState(serializedJson, syncedAtIso) {
  var props = PropertiesService.getScriptProperties();
  var previousMetaRaw = props.getProperty(STATE_META_KEY);
  var previousCount = 0;
  if (previousMetaRaw) {
    try {
      previousCount = Number(JSON.parse(previousMetaRaw).chunkCount) || 0;
    } catch (err) {
      previousCount = 0;
    }
  }

  var totalLength = serializedJson.length;
  var chunkCount = Math.max(1, Math.ceil(totalLength / CHUNK_SIZE));
  var batch = {};

  for (var i = 0; i < chunkCount; i++) {
    batch[STATE_CHUNK_PREFIX + i] = serializedJson.substring(
      i * CHUNK_SIZE,
      (i + 1) * CHUNK_SIZE
    );
  }

  batch[STATE_META_KEY] = JSON.stringify({
    chunkCount: chunkCount,
    byteLength: totalLength,
    syncedAt: syncedAtIso
  });

  props.setProperties(batch, false);

  // Clean up any leftover chunks from larger previous writes
  for (var j = chunkCount; j < previousCount; j++) {
    props.deleteProperty(STATE_CHUNK_PREFIX + j);
  }

  return chunkCount;
}

/**
 * HTTP GET — Pulls the latest RedBud Hub state (supports ?action=ping and optional JSONP ?callback=fn).
 */
function doGet(e) {
  var callback = e && e.parameter ? e.parameter.callback : '';
  var action = e && e.parameter ? e.parameter.action : '';

  if (action === 'ping') {
    return buildJsonOutput(
      {
        status: 'ok',
        service: 'RedBud Lawn Maintenance Hub Sync',
        timestamp: new Date().toISOString()
      },
      callback
    );
  }

  try {
    var stored = readStoredState();
    var parsed = {};
    try {
      parsed = JSON.parse(stored.raw || '{}');
    } catch (parseErr) {
      parsed = {};
    }

    return buildJsonOutput(
      {
        status: 'ok',
        syncedAt: stored.syncedAt || parsed.updatedAt || null,
        chunks: stored.chunks,
        data: parsed
      },
      callback
    );
  } catch (err) {
    return buildJsonOutput(
      {
        status: 'error',
        error: String(err && err.message ? err.message : err)
      },
      callback
    );
  }
}

/**
 * HTTP POST — Saves RedBud Hub state with a script lock to prevent race conditions.
 * Accepts `Content-Type: text/plain;charset=utf-8` (CORS-safe simple request) or `application/json`.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    var rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var parsedBody;
    try {
      parsedBody = JSON.parse(rawBody);
    } catch (parseErr) {
      return buildJsonOutput({
        status: 'error',
        error: 'Invalid JSON payload received in doPost.'
      });
    }

    // Support both raw state objects and { action: 'pull' | 'push', payload: ... } envelopes
    if (parsedBody && parsedBody.action === 'pull') {
      var stored = readStoredState();
      var existing = {};
      try {
        existing = JSON.parse(stored.raw || '{}');
      } catch (err) {
        existing = {};
      }
      return buildJsonOutput({
        status: 'ok',
        syncedAt: stored.syncedAt || existing.updatedAt || null,
        data: existing
      });
    }

    var stateToStore =
      parsedBody && parsedBody.payload && typeof parsedBody.payload === 'object'
        ? parsedBody.payload
        : parsedBody;

    var syncedAt = new Date().toISOString();
    var serialized = JSON.stringify(stateToStore);
    var chunksWritten = writeStoredState(serialized, syncedAt);

    return buildJsonOutput({
      status: 'ok',
      syncedAt: syncedAt,
      chunks: chunksWritten,
      bytes: serialized.length
    });
  } catch (err) {
    return buildJsonOutput({
      status: 'error',
      error: String(err && err.message ? err.message : err)
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (releaseErr) {
      // Lock was not acquired or already released
    }
  }
}
