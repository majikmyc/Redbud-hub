import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Smartphone, X, Volume2, Mic, EyeOff } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';
import { offlineQueue } from '../services/offlineQueueService';
import { useVoiceGuidance } from '../context/VoiceGuidanceContext';

interface PWAInstallButtonProps {
  onOpenHub?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ onOpenHub }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { appInstallDismissed, setAppInstallDismissed } = useVoiceGuidance();
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Hide one-time install button once installed or already used/dismissed
  if (isInstalled || appInstallDismissed) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
      setAppInstallDismissed(true);
    } else if (onOpenHub) {
      setAppInstallDismissed(true);
      onOpenHub();
    } else {
      setShowGuideModal(true);
    }
  };

  return (
    <>
      <div className="inline-flex items-center h-[30px] rounded-md bg-emerald-800 text-white text-[11px] font-sans font-semibold shadow-2xs border border-emerald-600/50 overflow-hidden shrink-0">
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-1.5 h-full pl-2.5 pr-2 hover:bg-emerald-700 transition-colors whitespace-nowrap cursor-pointer"
          title="One-time setup: Install RedBud Hub on your Google Pixel or Android phone"
        >
          <Download className="w-3 h-3 text-emerald-200 shrink-0" />
          <span>{isIOS ? 'Install on iPhone' : 'Install App'}</span>
        </button>
        <button
          type="button"
          onClick={() => setAppInstallDismissed(true)}
          className="h-full px-1.5 hover:bg-emerald-900/80 text-emerald-200 hover:text-white border-l border-emerald-600/50 transition-colors cursor-pointer"
          title="Hide one-time install button"
          aria-label="Hide install button"
        >
          <X className="w-3 h-3" />
        </button>
      </div>

      {showGuideModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#1a472a] text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 font-brand-serif">
                    Install RedBud Hub to Home Screen
                  </h3>
                  <p className="text-xs text-slate-600">
                    Standalone PWA · Works Offline in Apopka Field Zones
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowGuideModal(false);
                  setAppInstallDismissed(true);
                }}
                className="min-h-[40px] min-w-[40px] rounded-lg text-slate-500 hover:bg-[#ebf2e8] flex items-center justify-center cursor-pointer"
                aria-label="Close install guide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm text-slate-700">
              <div className="p-3.5 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0]/80">
                <p className="font-semibold text-slate-900">
                  Jesse’s Samsung Galaxy S26 Ultra (Chrome on Android)
                </p>
                <ol className="mt-2 space-y-1.5 text-xs text-slate-600 list-decimal list-inside">
                  <li>Open this HTTPS URL directly in <strong>Google Chrome</strong> on the S26 Ultra.</li>
                  <li>Tap the <strong>three-dots menu (⋮)</strong> in the top-right corner of Chrome.</li>
                  <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                  <li>Launch from the RedBud tree icon on your Android home screen for full-screen camera and mic permissions.</li>
                </ol>
              </div>

              <div className="p-3.5 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0]/80">
                <p className="font-semibold text-slate-900">
                  Jen’s Office Desktop or iPhone / iPad (Safari / Chrome)
                </p>
                <ol className="mt-2 space-y-1.5 text-xs text-slate-600 list-decimal list-inside">
                  <li>On Desktop Chrome/Edge: click the <strong>Install icon</strong> on the right side of the address bar.</li>
                  <li>On iPhone Safari: tap the <strong>Share</strong> button at the bottom and tap <strong>Add to Home Screen</strong>.</li>
                </ol>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowGuideModal(false);
                  setAppInstallDismissed(true);
                }}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-[#1a472a] text-white text-xs font-semibold hover:bg-[#143921] transition-colors cursor-pointer shadow-xs"
              >
                Got It (Done)
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </>
  );
};

interface OfflineIndicatorProps {
  onOpenQueue?: () => void;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ onOpenQueue }) => {
  const isOnline = useOnlineStatus();
  const [queueCount, setQueueCount] = useState<number>(0);
  const {
    indicatorVisible,
    setIndicatorVisible,
    isSpeaking,
    isListening,
    duplexActive,
    interrupt,
    setDuplexActive,
  } = useVoiceGuidance();

  useEffect(() => {
    const unsubscribe = offlineQueue.subscribe((q) => {
      const pending = q.filter((i) => i.status === 'queued' || i.status === 'failed');
      setQueueCount(pending.length);
    });
    return () => unsubscribe();
  }, []);

  // Respect user's toggle to hide floating status/assistant indicators
  if (!indicatorVisible) return null;

  const hasOfflineStatus = !isOnline || queueCount > 0;
  const hasVoiceActivity = isSpeaking || (duplexActive && isListening);

  if (!hasOfflineStatus && !hasVoiceActivity) return null;

  return (
    <div
      role="status"
      className={`fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-white shadow-xl transition-all ${
        !isOnline
          ? 'bg-amber-600'
          : isSpeaking
          ? 'bg-[#1a472a] border border-emerald-400/50'
          : 'bg-emerald-800 border border-emerald-600/50'
      }`}
    >
      <span className="relative flex h-2.5 w-2.5 shrink-0">
        <span
          className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
            !isOnline ? 'bg-white' : 'bg-emerald-300'
          }`}
        />
        <span
          className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
            !isOnline ? 'bg-white' : 'bg-emerald-400'
          }`}
        />
      </span>

      {hasOfflineStatus && (
        <button
          type="button"
          onClick={onOpenQueue}
          className="flex items-center gap-2 cursor-pointer hover:underline text-left"
          title="Click to view Field Offline Outbox Queue & Sync Controls"
        >
          <span>{!isOnline ? 'Apopka Offline Mode' : 'Cellular Online'}</span>
          {queueCount > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-black/25 text-[10px] font-mono font-bold">
              {queueCount} Queued
            </span>
          )}
        </button>
      )}

      {hasVoiceActivity && (
        <div className="flex items-center gap-2">
          {isSpeaking ? (
            <>
              <Volume2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Bud Speaking</span>
              <button
                type="button"
                onClick={() => interrupt('Stopped from status indicator')}
                className="px-2 py-0.5 rounded bg-rose-700 hover:bg-rose-600 text-[10px] font-bold cursor-pointer"
              >
                Stop
              </button>
            </>
          ) : (
            <>
              <Mic className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>Mic Listening</span>
              <button
                type="button"
                onClick={() => setDuplexActive(false)}
                className="px-2 py-0.5 rounded bg-slate-900/50 hover:bg-slate-900 text-[10px] font-bold cursor-pointer"
              >
                Mute
              </button>
            </>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setIndicatorVisible(false)}
        className="ml-1 p-1 rounded hover:bg-black/25 text-white/80 hover:text-white transition-colors cursor-pointer"
        title="Hide status indicator (can be re-enabled in top bar or Settings)"
        aria-label="Hide indicator"
      >
        <EyeOff className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
