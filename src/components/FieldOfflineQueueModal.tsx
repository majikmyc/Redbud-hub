import React, { useEffect, useState } from 'react';
import {
  Wifi,
  WifiOff,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Trash2,
  X,
  Smartphone,
  ShieldCheck,
  Send,
  Zap,
  ArrowUpRight,
  Database,
} from 'lucide-react';
import {
  offlineQueue,
  QueuedFieldAction,
} from '../services/offlineQueueService';
import { useVoiceGuidance } from '../context/VoiceGuidanceContext';

interface FieldOfflineQueueModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTriggerFullSync: () => Promise<void>;
}

export const FieldOfflineQueueModal: React.FC<FieldOfflineQueueModalProps> = ({
  isOpen,
  onClose,
  onTriggerFullSync,
}) => {
  const [queue, setQueue] = useState<QueuedFieldAction[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isFlushing, setIsFlushing] = useState<boolean>(false);
  const [simulatedOffline, setSimulatedOffline] = useState<boolean>(false);
  const { speak } = useVoiceGuidance();

  useEffect(() => {
    const unsubscribe = offlineQueue.subscribe((newQueue) => {
      setQueue(newQueue);
    });

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      unsubscribe();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOpen) return null;

  const pendingCount = queue.filter(
    (q) => q.status === 'queued' || q.status === 'failed'
  ).length;
  const syncedCount = queue.filter((q) => q.status === 'synced').length;

  const handleFlushNow = async () => {
    setIsFlushing(true);
    speak('Initiating field queue synchronization with RedBud Cloud Hub.');
    try {
      await offlineQueue.flush();
      await onTriggerFullSync();
      speak('All queued field quotes and captures have been synced to the office.');
    } catch (err: any) {
      speak('Some items failed to sync. Will retry automatically when cellular improves.');
    } finally {
      setIsFlushing(false);
    }
  };

  const handleSimulateQueueItem = () => {
    const sampleQuoteNumber = Math.floor(2050 + Math.random() * 200);
    offlineQueue.enqueue(
      'SAVE_QUOTE',
      `Field Quote #RB-${sampleQuoteNumber} (1428 Wekiva Springs Rd · $80/visit)`,
      { quoteId: `RB-${sampleQuoteNumber}`, amount: 80 }
    );
    speak(`Simulated quote queued in offline storage.`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="relative w-full max-w-xl bg-[#f4f8f2] rounded-3xl border border-[#c4d4c0] shadow-2xl p-5 sm:p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#c4d4c0]">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-xs text-white ${
                isOnline && !simulatedOffline ? 'bg-[#1a472a]' : 'bg-amber-600'
              }`}
            >
              {isOnline && !simulatedOffline ? (
                <Wifi className="w-5 h-5" />
              ) : (
                <WifiOff className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase tracking-wider ${
                    isOnline && !simulatedOffline
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {isOnline && !simulatedOffline
                    ? '● Cellular Online (LTE/5G)'
                    : '○ Apopka Remote Offline Mode'}
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  Workbox + IndexedDB
                </span>
              </div>
              <h3 className="font-brand-serif text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                Field Data Queue & Sync Outbox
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

        {/* Status Callout Banner */}
        <div
          className={`p-4 rounded-2xl border text-xs leading-relaxed space-y-2 ${
            isOnline && !simulatedOffline
              ? 'bg-emerald-50/80 border-emerald-300 text-emerald-900'
              : 'bg-amber-50/90 border-amber-300 text-amber-950'
          }`}
        >
          <div className="flex items-center justify-between font-bold">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#1a472a]" />
              <span>Zero-Data-Loss Architecture</span>
            </span>
            <span className="font-mono text-[11px]">
              {pendingCount} Pending in Queue
            </span>
          </div>
          <p className="text-[11px] text-slate-600">
            When you lose cellular service around Rock Springs scrub, Plymouth, or Kelly Park, the app never freezes or loses customer work. All quotes, photos, door hanger estimates, and customer signatures are safely stored in your device's persistent storage and sync automatically when signal returns.
          </p>
        </div>

        {/* Action Buttons: Flush & Test */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isFlushing || (!isOnline && !simulatedOffline)}
              onClick={handleFlushNow}
              className="px-4 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isFlushing ? 'animate-spin' : ''}`}
              />
              <span>{isFlushing ? 'Syncing...' : 'Sync Pending Items Now'}</span>
            </button>

            {syncedCount > 0 && (
              <button
                type="button"
                onClick={() => offlineQueue.clearSynced()}
                className="px-3 py-2 rounded-xl bg-[#ebf2e8] hover:bg-[#dce7da] text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                Clear Synced ({syncedCount})
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleSimulateQueueItem}
            className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-[#c4d4c0] text-[#1a472a] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            title="Create a test quote entry in the queue to verify offline behavior"
          >
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span>Test Enqueue</span>
          </button>
        </div>

        {/* Queued Items List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-bold uppercase tracking-wider text-[10px]">
              Outbox Queue ({queue.length} Total Events)
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              FIFO Drainage
            </span>
          </div>

          {queue.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-white border border-[#c4d4c0] text-xs text-slate-500 space-y-1">
              <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
              <p className="font-bold text-slate-800">Queue is Clear</p>
              <p className="text-[11px]">
                All field quotes and captures are synced up to date with RedBud Cloud Hub.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {queue.map((item) => (
                <div
                  key={item.id}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs transition-colors ${
                    item.status === 'synced'
                      ? 'bg-emerald-50/50 border-emerald-200'
                      : item.status === 'failed'
                      ? 'bg-rose-50 border-rose-200'
                      : 'bg-white border-[#c4d4c0]'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5">
                      {item.status === 'synced' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : item.status === 'failed' ? (
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">
                        {item.summary}
                      </div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-2 mt-0.5 font-mono">
                        <span>{new Date(item.queuedAt).toLocaleTimeString()}</span>
                        <span>·</span>
                        <span
                          className={`uppercase font-bold ${
                            item.status === 'synced'
                              ? 'text-emerald-700'
                              : item.status === 'failed'
                              ? 'text-rose-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {item.status}
                        </span>
                        {item.attempts > 0 && <span>({item.attempts} attempts)</span>}
                      </div>
                      {item.error && (
                        <div className="text-[10px] text-rose-600 mt-1 italic">
                          Error: {item.error}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => offlineQueue.remove(item.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer shrink-0"
                    title="Remove item from queue"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-[#c4d4c0] flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-emerald-700" />
            <span>IndexedDB + ServiceWorker Active</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#1a472a] text-white font-bold hover:bg-[#143921] transition-colors cursor-pointer shadow-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
