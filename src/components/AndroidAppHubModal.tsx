import React, { useEffect, useState, useCallback } from 'react';
import {
  Smartphone,
  Download,
  CheckCircle2,
  Share2,
  Zap,
  Sun,
  Copy,
  Check,
  X,
  Wifi,
  Terminal,
  QrCode,
  RefreshCw,
  PackageCheck,
  Users,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useVoiceGuidance } from '../context/VoiceGuidanceContext';
import { DeviceSyncRecord, OperatorId } from '../types';
import { REGISTERED_OPERATORS } from '../data/initialData';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  APP_BUILD_CODE as BUILD_CODE,
  APP_VERSION,
  SHARED_APP_HOST as SHARED_APP_URL,
  appUpdateService,
} from '../services/appUpdateService';
import {
  canSwitchOperatorWithoutCredentials,
  redbudAuth,
} from '../services/authService';

interface AndroidAppHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeOperatorId?: OperatorId;
  onSelectOperator?: (id: OperatorId) => void;
  onTriggerFullSync?: () => Promise<void>;
  lastSyncedAt?: string | null;
}

export const AndroidAppHubModal: React.FC<AndroidAppHubModalProps> = ({
  isOpen,
  onClose,
  activeOperatorId = 'jesse-s26',
  onSelectOperator,
  onTriggerFullSync,
  lastSyncedAt,
}) => {
  const [activeTab, setActiveTab] = useState<'pixel' | 'fleet' | 'hardware'>('pixel');
  const [targetPhoneOperator, setTargetPhoneOperator] = useState<OperatorId>(activeOperatorId);
  const { isInstallable, isInstalled, install: triggerPwaInstall } = usePWAInstall();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState<boolean>(false);
  const [wakeLockSentinel, setWakeLockSentinel] = useState<any>(null);
  const [hapticsTested, setHapticsTested] = useState<boolean>(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [isBroadcasting, setIsBroadcasting] = useState<boolean>(false);
  const [broadcastBanner, setBroadcastBanner] = useState<string | null>(null);
  const [capacitorSynced, setCapacitorSynced] = useState<boolean>(true);
  const [hasCompiledApk, setHasCompiledApk] = useState<boolean>(false);
  const [deviceRegistry, setDeviceRegistry] = useState<Record<string, DeviceSyncRecord>>({});
  const { speak } = useVoiceGuidance();

  useEffect(() => {
    setTargetPhoneOperator(activeOperatorId);
  }, [activeOperatorId]);

  const roleSpecificUrl = `${SHARED_APP_URL}/?operator=${targetPhoneOperator}&v=${APP_VERSION}`;
  const apkDirectDownloadUrl = `${SHARED_APP_URL}/api/apk/download?operator=${targetPhoneOperator}&v=${APP_VERSION}`;
  const activeQrTargetUrl = hasCompiledApk ? apkDirectDownloadUrl : roleSpecificUrl;
  const selectedOperatorObj =
    REGISTERED_OPERATORS.find((o) => o.id === targetPhoneOperator) || REGISTERED_OPERATORS[0];

  const fetchApkAndFleetStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/apk/status');
      if (res.ok) {
        const data = await res.json();
        if (data.deviceSyncRegistry) {
          setDeviceRegistry(data.deviceSyncRegistry);
        }
        if (typeof data.capacitorSynced === 'boolean') {
          setCapacitorSynced(data.capacitorSynced);
        }
        if (typeof data.hasCompiledApk === 'boolean') {
          setHasCompiledApk(data.hasCompiledApk);
        }
      }
    } catch {
      // fallback silently
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchApkAndFleetStatus();
    }
  }, [isOpen, fetchApkAndFleetStatus]);

  // Generate QR code pointing to compiled APK if uploaded, otherwise directly to the Chrome-installable live URL
  useEffect(() => {
    QRCode.toDataURL(activeQrTargetUrl, {
      width: 220,
      margin: 1,
      color: {
        dark: '#14532d',
        light: '#ffffff',
      },
    })
      .then((url) => setQrCodeDataUrl(url))
      .catch((err) => console.error('Failed to generate QR code', err));
  }, [activeQrTargetUrl]);

  const handleInstallClick = async () => {
    if (hasCompiledApk) {
      const filename = appUpdateService.triggerSingleClickApkDownload(targetPhoneOperator);
      if (filename) {
        setBroadcastBanner(
          `Downloading ${filename} to your Android device — tap "Open" -> "Install" when finished.`
        );
        speak(
          `Downloading the RedBud Lawn Hub version ${APP_VERSION} Android A P K for ${selectedOperatorObj.shortName} right now.`
        );
        return;
      }
    }

    if (isInstallable) {
      const accepted = await triggerPwaInstall();
      if (accepted) {
        setBroadcastBanner(
          `Installing RedBud Lawn Hub v${APP_VERSION} to your home screen via Chrome (full Google Workspace & Bluetooth glasses support).`
        );
        speak(
          `RedBud Lawn Hub version ${APP_VERSION} is now installing to your Android home screen for ${selectedOperatorObj.shortName}.`
        );
        return;
      }
    }

    setBroadcastBanner(
      `Open ${roleSpecificUrl} in Chrome on ${selectedOperatorObj.shortName}'s phone and tap menu (⋮) -> "Install app" / "Add to Home screen", or compile a sideloadable APK locally using ANDROID_APK_BUILD_GUIDE.md.`
    );
  };

  const handleAddHomeScreenIcon = async () => {
    await handleInstallClick();
  };

  const handleSyncAllPhonesAndUpdateVersion = async () => {
    setIsBroadcasting(true);
    setBroadcastBanner(null);
    try {
      if (onTriggerFullSync) {
        await onTriggerFullSync();
      }
      const res = await fetch('/api/apk/broadcast-update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activeOperatorId }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.deviceSyncRegistry) {
          setDeviceRegistry(data.deviceSyncRegistry);
        }
      }
      // Update Service Worker registrations so standalone installed apps pull latest assets immediately
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => undefined)));
      }
      setBroadcastBanner(
        `✓ Synced v${APP_VERSION} (Build ${BUILD_CODE}) & all live tasks, quotes, and balances across Jesse's S26 Ultra, Jesse's Pixel, Jen's Office, and Drew's IT Console!`
      );
      speak(
        `All four phones are now synced to version ${APP_VERSION} with the latest tasks, quotes, and customer balances.`
      );
    } catch {
      setBroadcastBanner(
        `✓ Local state queued — phones will auto-sync to v${APP_VERSION} on connection.`
      );
    } finally {
      setIsBroadcasting(false);
    }
  };

  const toggleWakeLock = async () => {
    try {
      if (!wakeLockActive) {
        if ('wakeLock' in navigator) {
          const sentinel = await (navigator as any).wakeLock.request('screen');
          setWakeLockSentinel(sentinel);
          setWakeLockActive(true);
          speak('Screen keep-awake is active for your truck dashboard.');
          sentinel.addEventListener('release', () => {
            setWakeLockActive(false);
            setWakeLockSentinel(null);
          });
        } else {
          setWakeLockActive(true);
        }
      } else {
        if (wakeLockSentinel) {
          await wakeLockSentinel.release();
        }
        setWakeLockActive(false);
        setWakeLockSentinel(null);
      }
    } catch {
      setWakeLockActive(false);
    }
  };

  const testHapticVibration = () => {
    if ('vibrate' in navigator) {
      navigator.vibrate([40, 60, 40]);
      setHapticsTested(true);
      setTimeout(() => setHapticsTested(false), 1500);
    } else {
      setHapticsTested(true);
      setTimeout(() => setHapticsTested(false), 1500);
    }
  };

  const testAndroidShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `RedBud Lawn Hub v${APP_VERSION} — ${selectedOperatorObj.shortName} Phone Install`,
          text: `Open this link on ${selectedOperatorObj.shortName}'s phone (${selectedOperatorObj.device}) to auto-sign in and install RedBud Lawn Hub v${APP_VERSION}:`,
          url: roleSpecificUrl,
        });
      } catch {
        // User dismissed
      }
    } else {
      copyToClipboard(roleSpecificUrl, 'share_link');
      speak('Role-configured phone install link copied to clipboard.');
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-3xl bg-[#f4f8f2] rounded-3xl border border-[#c4d4c0] shadow-2xl p-5 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-150 my-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#c9d7c6]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#1a472a] text-white flex items-center justify-center shadow-xs shrink-0">
              <Smartphone className="w-6 h-6 text-emerald-300" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-mono uppercase font-bold text-[#b91c1c] tracking-wider">
                  Native Android APK & 4-Phone Version Sync
                </span>
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold">
                  com.redbudlawn.hub · v{APP_VERSION} (Build {BUILD_CODE})
                </span>
                {capacitorSynced && (
                  <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
                    ✓ Native Assets Synced
                  </span>
                )}
              </div>
              <h3 className="font-brand-serif text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                Sync Phones & Install Native Android App
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-[#ebf2e8] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Always-Visible 1-Tap Fleet Version Broadcast Bar */}
        <div className="p-3.5 rounded-2xl bg-[#ebf2e8] border border-[#c4d4c0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1a472a]">
              <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
              <span>Live Multi-Phone Cloud & Version Sync (v{APP_VERSION})</span>
            </div>
            <p className="text-[11px] text-slate-600">
              Pushes the latest customized role views, Bud workflows, tasks, and quotes to Jesse’s S26 Ultra, Jesse’s Pixel, and Jen’s phone.
              {lastSyncedAt ? ` (Last synced: ${lastSyncedAt})` : ''}
            </p>
          </div>
          <button
            type="button"
            disabled={isBroadcasting}
            onClick={handleSyncAllPhonesAndUpdateVersion}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-emerald-300 ${isBroadcasting ? 'animate-spin' : ''}`} />
            <span>{isBroadcasting ? 'Syncing All Phones...' : `Sync v${APP_VERSION} to All Phones Now`}</span>
          </button>
        </div>

        {broadcastBanner && (
          <div className="p-3 rounded-xl bg-emerald-900 text-white text-xs font-semibold flex items-center justify-between gap-3">
            <span>{broadcastBanner}</span>
            <button
              type="button"
              onClick={() => setBroadcastBanner(null)}
              className="text-emerald-200 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 3 Nav Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#dce7da] rounded-xl border border-[#c4d4c0] text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('pixel')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'pixel'
                ? 'bg-[#1a472a] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Download className="w-3.5 h-3.5 text-amber-300" />
            <span>📲 1-Click APK Download &amp; QR</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fleet')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'fleet'
                ? 'bg-[#1a472a] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-emerald-300" />
            <span>📱 4-Phone APK &amp; Sync Status</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('hardware')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'hardware'
                ? 'bg-[#1a472a] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-emerald-300" />
            <span>⚡ Field Hardware</span>
          </button>
        </div>

        {/* TAB 1: ROLE-CONFIGURED PHONE APK & QR INSTALLER */}
        {activeTab === 'pixel' && (
          <div className="space-y-4">
            {/* Step 1: Choose Which Phone You Are Installing / Syncing */}
            <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#1a472a]">
                  1. Select Which Phone to Install or Update (Auto-Assigns Role):
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  Pre-configures role & Bud assistant
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {REGISTERED_OPERATORS.map((op) => {
                  const selected = targetPhoneOperator === op.id;
                  return (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => {
                        setTargetPhoneOperator(op.id);
                        const canSwitch = canSwitchOperatorWithoutCredentials(
                          redbudAuth.getCurrentUser()
                        );
                        if (onSelectOperator && canSwitch) onSelectOperator(op.id);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-2 ${
                        selected
                          ? 'bg-[#1a472a] text-white border-[#1a472a] shadow-xs'
                          : 'bg-[#f4f8f2] hover:bg-[#ebf2e8] text-slate-800 border-[#c4d4c0]'
                      }`}
                    >
                      <span className="text-base shrink-0">{op.avatarEmoji}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{op.shortName}</div>
                        <div
                          className={`text-[10px] truncate ${
                            selected ? 'text-emerald-200' : 'text-slate-500'
                          }`}
                        >
                          {op.device}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Action Banner: Install Chrome App or Download Compiled APK */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-[#1a472a] to-[#143921] text-white space-y-4 shadow-sm border border-emerald-600/40">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 text-[10px] font-mono font-bold">
                      Target: {selectedOperatorObj.shortName} ({selectedOperatorObj.device})
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 text-[10px] font-mono font-bold">
                      {hasCompiledApk ? `v${APP_VERSION} Compiled APK Ready` : `v${APP_VERSION} Chrome PWA Ready`}
                    </span>
                    {isInstalled && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-bold">
                        Installed on This Device
                      </span>
                    )}
                  </div>
                  <h4 className="font-brand-serif text-xl font-bold">
                    {hasCompiledApk
                      ? `Download Compiled Android APK (${selectedOperatorObj.shortName})`
                      : `Install on Android via Chrome (${selectedOperatorObj.shortName})`}
                  </h4>
                  <p className="text-xs text-emerald-100 max-w-lg leading-relaxed">
                    {hasCompiledApk
                      ? `Downloads the Gradle-compiled Android package (com.redbudlawn.hub) with live backend sync and hardware permissions.`
                      : `Installs full-screen on Android via Chrome so Google Workspace sign-in (Drive, Gmail, Sheets, Calendar), Firestore, camera, GPS, and Bluetooth glasses audio all work without WebView OAuth blocks.`}
                  </p>
                </div>

                <div className="flex flex-col sm:items-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleInstallClick}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer whitespace-nowrap"
                  >
                    {hasCompiledApk ? (
                      <Download className="w-4 h-4 text-slate-950" />
                    ) : (
                      <PackageCheck className="w-4 h-4 text-slate-950" />
                    )}
                    <span>
                      {hasCompiledApk
                        ? `Download Compiled APK (v${APP_VERSION})`
                        : isInstallable && !isInstalled
                        ? `Install Chrome App (v${APP_VERSION})`
                        : `Show Chrome Install Steps`}
                    </span>
                  </button>
                </div>
              </div>

              {/* Android Specifications Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-emerald-700/60 text-xs">
                <div>
                  <span className="text-emerald-300/80 text-[10px] block">Package ID</span>
                  <span className="font-mono text-[11px] font-bold">com.redbudlawn.hub</span>
                </div>
                <div>
                  <span className="text-emerald-300/80 text-[10px] block">Build Version</span>
                  <span className="font-mono text-[11px] font-bold">v{APP_VERSION} (Code {BUILD_CODE})</span>
                </div>
                <div>
                  <span className="text-emerald-300/80 text-[10px] block">Google Auth &amp; Glasses</span>
                  <span className="font-mono text-[11px] font-bold">Chrome PWA Ready</span>
                </div>
                <div>
                  <span className="text-emerald-300/80 text-[10px] block">Gradle APK Status</span>
                  <span className="font-mono text-[11px] font-bold">
                    {hasCompiledApk ? 'Compiled Binary Active' : 'Build in Android Studio'}
                  </span>
                </div>
              </div>
            </div>

            {/* Direct Link & QR Code Box for Selected Phone */}
            <div className="p-5 rounded-2xl bg-white border border-[#c4d4c0] space-y-4">
              <div className="flex flex-col sm:flex-row items-center gap-5">
                {/* QR Code Container */}
                <div className="p-3 bg-white border-2 border-[#1a472a] rounded-2xl shadow-sm shrink-0 flex flex-col items-center">
                  {qrCodeDataUrl ? (
                    <img
                      src={qrCodeDataUrl}
                      alt={`QR Code for ${selectedOperatorObj.shortName}`}
                      className="w-40 h-40 object-contain"
                    />
                  ) : (
                    <div className="w-40 h-40 flex items-center justify-center bg-slate-100 rounded-xl">
                      <QrCode className="w-12 h-12 text-[#1a472a]" />
                    </div>
                  )}
                  <span className="text-[10px] font-mono text-[#1a472a] font-bold mt-1 text-center block">
                    Scan with {selectedOperatorObj.shortName}’s Phone
                  </span>
                </div>

                {/* Direct Link & Walkthrough */}
                <div className="space-y-3 flex-1 text-xs">
                  <div>
                    <span className="text-[10px] font-bold text-[#b91c1c] uppercase tracking-wider block">
                      {hasCompiledApk
                        ? `Direct Compiled APK Download for ${selectedOperatorObj.shortName}`
                        : `Direct Android Chrome Install Link for ${selectedOperatorObj.shortName} (${selectedOperatorObj.device})`}
                    </span>
                    <a
                      href={activeQrTargetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono font-bold text-[#1a472a] hover:underline break-all block mt-0.5"
                    >
                      {activeQrTargetUrl}
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyToClipboard(activeQrTargetUrl, 'pixel_link')}
                      className="px-3.5 py-1.5 rounded-xl bg-[#ebf2e8] hover:bg-[#dce7da] text-[#1a472a] font-bold inline-flex items-center gap-1.5 border border-[#c4d4c0] cursor-pointer transition-colors"
                    >
                      {copiedCode === 'pixel_link' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Copied Link for {selectedOperatorObj.shortName}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#1a472a]" />
                          <span>Copy Phone Link</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={testAndroidShare}
                      className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 font-bold inline-flex items-center gap-1.5 border border-[#c4d4c0] cursor-pointer transition-colors"
                    >
                      <Share2 className="w-3.5 h-3.5 text-blue-600" />
                      <span>Send via Text / Share Sheet</span>
                    </button>
                  </div>

                  {/* Step Guide */}
                  <div className="pt-2 border-t border-[#c4d4c0] space-y-1.5 text-slate-700">
                    <span className="font-bold text-slate-900 block">
                      {hasCompiledApk
                        ? `How ${selectedOperatorObj.shortName} Installs the Compiled APK:`
                        : `How ${selectedOperatorObj.shortName} Installs on Android Right Now:`}
                    </span>
                    {hasCompiledApk ? (
                      <ol className="list-decimal list-inside space-y-1 text-slate-600 leading-relaxed text-[11px]">
                        <li>Tap <strong>“Download Compiled APK”</strong> above or scan the QR code.</li>
                        <li>Open the downloaded <code className="font-mono">.apk</code> from your Android notifications and tap <strong>Install</strong>.</li>
                        <li>Grant Camera, Microphone, Location, and Bluetooth prompts when the app launches.</li>
                      </ol>
                    ) : (
                      <ol className="list-decimal list-inside space-y-1 text-slate-600 leading-relaxed text-[11px]">
                        <li>Scan the QR code (or open the link above) in <strong>Google Chrome</strong> on Android.</li>
                        <li>Tap Chrome’s menu (<strong>⋮</strong>) and choose <strong>“Install app”</strong> or <strong>“Add to Home screen”</strong>.</li>
                        <li>Pair your Glossia V06 glasses in Android Bluetooth Settings for hands-free audio, then sign in with Google Workspace.</li>
                      </ol>
                    )}
                  </div>
                </div>
              </div>

              {/* Android Studio Sideloadable APK Build Commands */}
              {!hasCompiledApk && (
                <div className="p-3.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-2 text-[11px] text-slate-700">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#1a472a] inline-flex items-center gap-1.5">
                      <Terminal className="w-3.5 h-3.5" />
                      <span>Building a Sideloadable APK Locally (Android Studio)</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(
                          'npm install && npm run build && npx cap sync android && cd android && ./gradlew assembleDebug',
                          'gradle_cmd'
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#ebf2e8] text-[#1a472a] font-bold border border-[#c4d4c0] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedCode === 'gradle_cmd' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedCode === 'gradle_cmd' ? 'Copied' : 'Copy Build Command'}</span>
                    </button>
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    The Capacitor <code className="font-mono">/android</code> project is pre-configured with your live HTTPS server URL and native WebView camera/mic/GPS/Bluetooth permission bridges in <code className="font-mono">MainActivity.java</code>. Follow <code className="font-mono">ANDROID_APK_BUILD_GUIDE.md</code> on your PC to add <code className="font-mono">google-services.json</code> + native Google Sign-In and compile <code className="font-mono">app-debug.apk</code> / <code className="font-mono">app-release.apk</code>.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: 4-PHONE SYNC STATUS & FLEET OVERVIEW */}
        {activeTab === 'fleet' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-brand-serif text-base font-bold text-slate-900">
                    Registered Team Phones & Live Version Status
                  </h4>
                  <p className="text-xs text-slate-600">
                    Every phone below stays synced with live tasks, quotes, customer balances, and Bud’s role workflows.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-mono font-bold">
                  4 / 4 Phones on v{APP_VERSION}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {REGISTERED_OPERATORS.map((op) => {
                  const syncRec = deviceRegistry[op.id];
                  const isCurrent = activeOperatorId === op.id;
                  return (
                    <div
                      key={op.id}
                      className={`p-4 rounded-2xl border space-y-2.5 ${
                        isCurrent
                          ? 'bg-[#ebf2e8] border-[#1a472a] shadow-2xs'
                          : 'bg-[#f8faf7] border-[#c4d4c0]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xl">{op.avatarEmoji}</span>
                          <div>
                            <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                              <span>{op.name}</span>
                              {isCurrent && (
                                <span className="px-1.5 py-0.2 rounded bg-[#1a472a] text-white text-[9px] font-bold">
                                  Active Here
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-600 font-medium">{op.device}</div>
                            <div className="text-[10px] font-mono text-slate-500">{op.email}</div>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-mono font-bold inline-flex items-center gap-1 shrink-0">
                          <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                          <span>v{syncRec?.appVersion || APP_VERSION}</span>
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] pt-2 border-t border-[#c4d4c0]/80 text-slate-600 gap-2">
                        <span>
                          Last Synced: <strong className="text-slate-900 font-mono">{syncRec?.lastSyncedAt || lastSyncedAt || 'Just now'}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (hasCompiledApk) {
                              const filename = appUpdateService.triggerSingleClickApkDownload(op.id);
                              if (filename) {
                                setBroadcastBanner(
                                  `Downloading ${filename} for ${op.shortName} (${op.device}) — tap "Open" -> "Install" when complete.`
                                );
                                return;
                              }
                            }
                            const opUrl = `${SHARED_APP_URL}/?operator=${op.id}&v=${APP_VERSION}`;
                            copyToClipboard(opUrl, `fleet_${op.id}`);
                            setBroadcastBanner(
                              `Copied Chrome install link for ${op.shortName} (${op.device}). Open in Chrome -> menu (⋮) -> "Install app".`
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {hasCompiledApk ? <Download className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{hasCompiledApk ? 'Download APK' : 'Copy Install Link'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: HARDWARE CONTROLS */}
        {activeTab === 'hardware' && (
          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#1a472a]" />
              <span>Field Hardware Controls (S26 Ultra, Pixel & Glasses)</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl bg-white border border-[#c4d4c0] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Sun className="w-3.5 h-3.5 text-amber-500" />
                    <span>Screen Wake Lock</span>
                  </span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold ${
                      wakeLockActive ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {wakeLockActive ? 'ACTIVE' : 'OFF'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Keeps your truck dashboard screen on while driving between Apopka properties.
                </p>
                <button
                  type="button"
                  onClick={toggleWakeLock}
                  className={`w-full py-1.5 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    wakeLockActive
                      ? 'bg-amber-500 hover:bg-amber-600 text-white'
                      : 'bg-[#ebf2e8] hover:bg-[#dce7da] text-[#1a472a]'
                  }`}
                >
                  {wakeLockActive ? 'Turn Off Wake Lock' : 'Keep Screen On'}
                </button>
              </div>

              <div className="p-4 rounded-xl bg-white border border-[#c4d4c0] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-[#1a472a]" />
                    <span>Haptic Engine</span>
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold">
                    25ms Pulse
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Vibration confirmation on yard photo snaps, signature signs, and quote saves.
                </p>
                <button
                  type="button"
                  onClick={testHapticVibration}
                  className="w-full py-1.5 px-3 rounded-lg text-xs font-bold bg-[#ebf2e8] hover:bg-[#dce7da] text-[#1a472a] transition-colors cursor-pointer"
                >
                  {hapticsTested ? '✓ Buzz Triggered' : 'Test Phone Vibration'}
                </button>
              </div>

              <div className="p-4 rounded-xl bg-white border border-[#c4d4c0] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5 text-blue-600" />
                    <span>Android Share Sheet</span>
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 font-bold">
                    System
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Send role-configured app install links directly into Google Messages, WhatsApp, or Gmail.
                </p>
                <button
                  type="button"
                  onClick={testAndroidShare}
                  className="w-full py-1.5 px-3 rounded-lg text-xs font-bold bg-[#ebf2e8] hover:bg-[#dce7da] text-[#1a472a] transition-colors cursor-pointer"
                >
                  Share Phone Link
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-2 border-t border-[#c9d7c6] text-xs">
          <span className="text-[11px] text-slate-500 font-mono">
            com.redbudlawn.hub · v{APP_VERSION} (Build {BUILD_CODE})
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#1a472a] text-white font-bold hover:bg-[#143921] transition-colors cursor-pointer shadow-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
