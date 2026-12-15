/**
 * RedBud Lawn Maintenance LLC — Offline Field Action Queue & Storage Engine
 *
 * Specifically engineered for remote Central Florida zones (Rock Springs scrub,
 * Plymouth, Zellwood, Kelly Park woods) where cellular signal frequently drops.
 *
 * Ensures Jesse & Jen can take photos, build quotes, sign agreements, and update
 * clients with 100% reliability. Actions are queued in IndexedDB/localStorage
 * and automatically drained to RedBud Cloud Hub + Firebase Firestore once a
 * stable internet connection is available.
 */

import { syncQuoteToFirestore } from '../firebase';

export interface QueuedFieldAction {
  id: string;
  actionType:
    | 'SAVE_QUOTE'
    | 'UPDATE_QUOTE_STATUS'
    | 'ADD_CAPTURE'
    | 'SAVE_CLIENT'
    | 'SAVE_SIGNATURE'
    | 'PUSH_CLOUD_STATE';
  summary: string;
  payload: any;
  queuedAt: string;
  status: 'queued' | 'syncing' | 'synced' | 'failed';
  attempts: number;
  lastAttemptAt?: string;
  error?: string;
}

const STORAGE_KEY = 'REDBUD_FIELD_OFFLINE_QUEUE_V1';
const SIMULATED_OFFLINE_KEY = 'REDBUD_SIMULATED_OFFLINE_MODE_V1';
const OFFLINE_DRAFT_QUOTE_KEY = 'REDBUD_OFFLINE_QUOTE_DRAFT_V1';
const DB_NAME = 'RedBudOfflineDB';
const DB_VERSION = 2;
const STORE_NAME = 'field_action_queue';
const CACHE_SNAPSHOT_STORE = 'cached_cloud_state';

function openIndexedDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(CACHE_SNAPSHOT_STORE)) {
          db.createObjectStore(CACHE_SNAPSHOT_STORE, { keyPath: 'key' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function getLocalQueue(): QueuedFieldAction[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalQueue(queue: QueuedFieldAction[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
  } catch {
    // quota exceeded or private mode
  }
}

class OfflineQueueManager {
  private listeners: Array<(queue: QueuedFieldAction[]) => void> = [];
  private isFlushing = false;
  private syncExecutor?: (action: QueuedFieldAction) => Promise<boolean>;
  private simulatedOffline: boolean = (() => {
    try {
      return localStorage.getItem(SIMULATED_OFFLINE_KEY) === 'true';
    } catch {
      return false;
    }
  })();

  constructor() {
    if (typeof window !== 'undefined') {
      this.hydrateFromIndexedDB();

      window.addEventListener('online', () => {
        this.notifyOnlineStateChange(this.isEffectivelyOnline());
        if (this.isEffectivelyOnline()) {
          this.flush();
        }
      });

      window.addEventListener('offline', () => {
        this.notifyOnlineStateChange(false);
      });

      // Periodic stability probe & queue drain every 15 seconds
      setInterval(() => {
        if (this.isEffectivelyOnline() && !this.isFlushing) {
          const pending = this.getPendingActions();
          if (pending.length > 0) {
            this.flush();
          }
        }
      }, 15000);
    }
  }

  private async hydrateFromIndexedDB() {
    const db = await openIndexedDB();
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const idbItems = (req.result || []) as QueuedFieldAction[];
        if (idbItems.length > 0) {
          const localItems = getLocalQueue();
          const mergedMap: Record<string, QueuedFieldAction> = {};
          [...idbItems, ...localItems].forEach((item) => {
            if (item && item.id) {
              mergedMap[item.id] = item;
            }
          });
          const merged = Object.values(mergedMap).sort(
            (a, b) => new Date(b.queuedAt).getTime() - new Date(a.queuedAt).getTime()
          );
          saveLocalQueue(merged);
          this.notify();
        }
      };
    } catch {
      // ignore
    }
  }

  public isSimulatedOffline(): boolean {
    return this.simulatedOffline;
  }

  public setSimulatedOffline(enabled: boolean): void {
    this.simulatedOffline = enabled;
    try {
      localStorage.setItem(SIMULATED_OFFLINE_KEY, String(enabled));
    } catch {
      // ignore
    }
    this.notifyOnlineStateChange(this.isEffectivelyOnline());
    this.notify();

    if (!enabled && this.isEffectivelyOnline()) {
      setTimeout(() => this.flush(), 250);
    }
  }

  public isEffectivelyOnline(): boolean {
    if (this.simulatedOffline) return false;
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  }

  public isEffectivelyOffline(): boolean {
    return !this.isEffectivelyOnline();
  }

  public registerSyncExecutor(executor: (action: QueuedFieldAction) => Promise<boolean>) {
    this.syncExecutor = executor;
  }

  public subscribe(listener: (queue: QueuedFieldAction[]) => void): () => void {
    this.listeners.push(listener);
    listener(this.getAll());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    const current = this.getAll();
    this.listeners.forEach((l) => {
      try {
        l(current);
      } catch (err) {
        console.error('Error notifying queue listener:', err);
      }
    });

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('redbud-queue-changed', {
          detail: {
            count: current.length,
            pendingCount: this.getPendingCount(),
            isOnline: this.isEffectivelyOnline(),
          },
        })
      );
    }
  }

  private notifyOnlineStateChange(isOnline: boolean) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('redbud-connectivity-changed', { detail: { isOnline } })
      );
    }
  }

  public getAll(): QueuedFieldAction[] {
    return getLocalQueue();
  }

  public getPendingActions(): QueuedFieldAction[] {
    return this.getAll().filter((a) => a.status === 'queued' || a.status === 'failed');
  }

  public getPendingCount(): number {
    return this.getPendingActions().length;
  }

  public getPendingQuoteIds(): Set<string> {
    const ids = new Set<string>();
    this.getPendingActions().forEach((a) => {
      if (a.actionType === 'SAVE_QUOTE' && a.payload?.id) {
        ids.add(String(a.payload.id));
      }
      if (a.actionType === 'UPDATE_QUOTE_STATUS' && a.payload?.quoteId) {
        ids.add(String(a.payload.quoteId));
      }
    });
    return ids;
  }

  public saveOfflineQuoteDraft(draft: Record<string, any>): void {
    try {
      localStorage.setItem(OFFLINE_DRAFT_QUOTE_KEY, JSON.stringify(draft));
    } catch {
      // ignore
    }
  }

  public getOfflineQuoteDraft(): Record<string, any> | null {
    try {
      const raw = localStorage.getItem(OFFLINE_DRAFT_QUOTE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  public clearOfflineQuoteDraft(): void {
    try {
      localStorage.removeItem(OFFLINE_DRAFT_QUOTE_KEY);
    } catch {
      // ignore
    }
  }

  public enqueue(
    actionType: QueuedFieldAction['actionType'],
    summary: string,
    payload: any
  ): QueuedFieldAction {
    const action: QueuedFieldAction = {
      id: `queue-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      actionType,
      summary,
      payload,
      queuedAt: new Date().toISOString(),
      status: 'queued',
      attempts: 0,
    };

    const current = getLocalQueue();
    // Deduplicate if an identical quote ID is already queued
    const filtered =
      actionType === 'SAVE_QUOTE' && payload?.id
        ? current.filter(
            (i) =>
              !(
                i.actionType === 'SAVE_QUOTE' &&
                i.status === 'queued' &&
                i.payload?.id === payload.id
              )
          )
        : current;

    const updated = [action, ...filtered];
    saveLocalQueue(updated);

    openIndexedDB().then((db) => {
      if (db) {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(action);
        } catch {
          // ignore
        }
      }
    });

    this.notify();

    if (this.isEffectivelyOnline()) {
      setTimeout(() => this.flush(), 300);
    }

    return action;
  }

  private async verifyStableConnection(): Promise<boolean> {
    if (!this.isEffectivelyOnline()) return false;
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 3500);
      const res = await fetch('/api/sync', {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);
      return res.ok;
    } catch {
      return false;
    }
  }

  public async flush(): Promise<{ succeeded: number; failed: number }> {
    if (this.isFlushing) return { succeeded: 0, failed: 0 };
    if (!this.isEffectivelyOnline()) {
      return { succeeded: 0, failed: 0 };
    }

    const pending = this.getPendingActions();
    if (pending.length === 0) {
      return { succeeded: 0, failed: 0 };
    }

    const isStable = await this.verifyStableConnection();
    if (!isStable) {
      return { succeeded: 0, failed: 0 };
    }

    this.isFlushing = true;
    let succeeded = 0;
    let failed = 0;

    try {
      // Drain in FIFO chronological order (oldest queued item first)
      const fifoPending = [...pending].reverse();

      for (const item of fifoPending) {
        this.updateStatus(item.id, 'syncing');

        let success = false;
        try {
          if (this.syncExecutor) {
            success = await this.syncExecutor(item);
          } else {
            success = await this.defaultActionExecutor(item);
          }
        } catch (err: any) {
          success = false;
          item.error = err?.message || 'Network request failed';
        }

        if (success) {
          succeeded++;
          this.updateStatus(item.id, 'synced');
        } else {
          failed++;
          this.updateStatus(
            item.id,
            'failed',
            item.error || 'Failed to sync with cloud'
          );
        }
      }
    } finally {
      this.isFlushing = false;
      this.notify();

      if (succeeded > 0 && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('redbud-offline-sync-completed', {
            detail: { succeeded, failed, syncedAt: new Date().toISOString() },
          })
        );
      }
    }

    return { succeeded, failed };
  }

  private async defaultActionExecutor(item: QueuedFieldAction): Promise<boolean> {
    try {
      if (item.actionType === 'SAVE_QUOTE' && item.payload?.id) {
        try {
          await syncQuoteToFirestore(item.payload);
        } catch {
          // Continue to server cloud sync even if Firestore user is not signed in
        }
      }

      if (item.actionType === 'PUSH_CLOUD_STATE') {
        const res = await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item.payload),
        });
        return res.ok;
      }

      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: item.actionType,
          item: item.payload,
          updatedAt: new Date().toISOString(),
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public updateStatus(
    id: string,
    status: QueuedFieldAction['status'],
    error?: string
  ): void {
    const queue = getLocalQueue();
    const updated = queue.map((item) => {
      if (item.id === id) {
        return {
          ...item,
          status,
          attempts: item.attempts + 1,
          lastAttemptAt: new Date().toISOString(),
          error: error || (status === 'synced' ? undefined : item.error),
        };
      }
      return item;
    });
    saveLocalQueue(updated);

    openIndexedDB().then((db) => {
      if (db) {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const target = updated.find((i) => i.id === id);
          if (target) tx.objectStore(STORE_NAME).put(target);
        } catch {
          // ignore
        }
      }
    });

    this.notify();
  }

  public clearSynced(): void {
    const queue = getLocalQueue();
    const remaining = queue.filter((item) => item.status !== 'synced');
    saveLocalQueue(remaining);

    openIndexedDB().then((db) => {
      if (db) {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          store.clear();
          remaining.forEach((item) => store.put(item));
        } catch {
          // ignore
        }
      }
    });

    this.notify();
  }

  public remove(id: string): void {
    const queue = getLocalQueue();
    const updated = queue.filter((i) => i.id !== id);
    saveLocalQueue(updated);

    openIndexedDB().then((db) => {
      if (db) {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete(id);
        } catch {
          // ignore
        }
      }
    });

    this.notify();
  }

  public clearAll(): void {
    saveLocalQueue([]);
    openIndexedDB().then((db) => {
      if (db) {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).clear();
        } catch {
          // ignore
        }
      }
    });
    this.notify();
  }
}

export const offlineQueue = new OfflineQueueManager();
