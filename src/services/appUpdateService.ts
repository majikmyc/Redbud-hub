export const APP_PACKAGE_ID = 'com.redbudlawn.hub';
export const APP_VERSION = '2.5.0';
export const APP_BUILD_CODE = 25;
export const SHARED_APP_HOST = 'https://ais-pre-zpq43twnhwfohpcfksfnaf-312125042498.us-west1.run.app';

const AUTO_UPDATE_PREF_KEY = 'REDBUD_AUTO_UPDATE_STARTUP_V1';
const STORED_RELEASE_ID_KEY = 'REDBUD_INSTALLED_RELEASE_ID_V1';
const LAST_CHECKED_AT_KEY = 'REDBUD_LAST_UPDATE_CHECK_V1';
const SESSION_RELOAD_GUARD_KEY = 'REDBUD_STARTUP_UPDATE_RELOADED_RELEASE';

export type AppUpdateStatus =
  | 'idle'
  | 'checking'
  | 'up_to_date'
  | 'update_available'
  | 'updating'
  | 'updated'
  | 'offline';

export interface ServerVersionPayload {
  packageId: string;
  appName: string;
  versionName: string;
  buildCode: number;
  releaseId: string;
  releasedAt: string;
  hasCompiledApk: boolean;
  activeApkFilename?: string;
  apkDownloadUrl: string;
  autoUpdateSupported: boolean;
  releaseNotes?: string[];
}

export interface AppUpdateState {
  status: AppUpdateStatus;
  currentVersion: string;
  currentBuildCode: number;
  latestVersion: string;
  latestBuildCode: number;
  latestReleaseId: string | null;
  hasCompiledApk: boolean;
  activeApkFilename: string;
  apkDownloadUrl: string;
  releaseNotes: string[];
  lastCheckedAt: string | null;
  autoUpdateAtStartup: boolean;
  swUpdateReady: boolean;
  isNativeCapacitor: boolean;
  message: string | null;
}

type Listener = (state: AppUpdateState) => void;

function readAutoUpdatePreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(AUTO_UPDATE_PREF_KEY);
    if (raw === null) return true; // Enabled by default so installed apps auto-update at startup
    return raw === 'true';
  } catch {
    return true;
  }
}

function detectNativeCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
}

function readLocalStorageString(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

class AppUpdateService {
  private listeners = new Set<Listener>();
  private swUpdateFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
  private swRegistration: ServiceWorkerRegistration | null = null;
  private startupCheckRan = false;
  private lastVisibilityCheckMs = 0;

  private state: AppUpdateState = {
    status: 'idle',
    currentVersion: APP_VERSION,
    currentBuildCode: APP_BUILD_CODE,
    latestVersion: APP_VERSION,
    latestBuildCode: APP_BUILD_CODE,
    latestReleaseId: readLocalStorageString(STORED_RELEASE_ID_KEY),
    hasCompiledApk: false,
    activeApkFilename: `RedBud-Lawn-Hub-v${APP_VERSION}.apk`,
    apkDownloadUrl: '/api/apk/download',
    releaseNotes: [
      'Yard Dimensions & Acreage Price Suggester in Quote Builder',
      'Unified Bud Assistant with strict draft verification & approval gate',
      'Smart Glasses GPS acreage measuring & plain-English overrides',
      'Android Studio Capacitor project configured with WebView hardware permissions',
    ],
    lastCheckedAt: readLocalStorageString(LAST_CHECKED_AT_KEY),
    autoUpdateAtStartup: readAutoUpdatePreference(),
    swUpdateReady: false,
    isNativeCapacitor: detectNativeCapacitor(),
    message: null,
  };

  public triggerSingleClickApkDownload(operatorId = 'jesse-s26'): string | null {
    if (!this.state.hasCompiledApk) {
      this.emit({
        message:
          'No Gradle-compiled APK is uploaded yet. Install via Chrome ("Add to Home screen") or build in Android Studio using ANDROID_APK_BUILD_GUIDE.md.',
      });
      return null;
    }

    const safeOp = encodeURIComponent(operatorId || 'jesse-s26');
    const filename = `RedBud-Lawn-Hub-v${this.state.latestVersion}-${operatorId || 'jesse-s26'}.apk`;
    const downloadHref = `${this.state.apkDownloadUrl}?operator=${safeOp}&v=${encodeURIComponent(
      this.state.latestVersion
    )}&t=${Date.now()}`;

    if (typeof document !== 'undefined') {
      const anchor = document.createElement('a');
      anchor.href = downloadHref;
      anchor.download = filename;
      anchor.rel = 'noopener';
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      window.setTimeout(() => {
        try {
          document.body.removeChild(anchor);
        } catch {
          // ignore
        }
      }, 300);
    }

    this.emit({
      hasCompiledApk: true,
      activeApkFilename: filename,
      message: `Downloading ${filename} — tap "Open" or "Install" in your Android notification bar to finish updating.`,
    });

    return filename;
  }

  constructor() {
    if (typeof window !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.state.autoUpdateAtStartup) {
          const now = Date.now();
          if (now - this.lastVisibilityCheckMs > 15 * 60 * 1000) {
            this.lastVisibilityCheckMs = now;
            this.checkForUpdates({ isStartup: true }).catch(() => {});
          }
        }
      });

      window.addEventListener('online', () => {
        if (this.state.autoUpdateAtStartup && this.state.status === 'offline') {
          this.checkForUpdates({ isStartup: true }).catch(() => {});
        }
      });
    }
  }

  public getState(): AppUpdateState {
    return this.state;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(patch: Partial<AppUpdateState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  public setAutoUpdateAtStartup(enabled: boolean) {
    try {
      window.localStorage.setItem(AUTO_UPDATE_PREF_KEY, String(enabled));
    } catch {
      // ignore storage errors
    }
    this.emit({
      autoUpdateAtStartup: enabled,
      message: enabled
        ? 'Automatic updates at startup enabled.'
        : 'Startup auto-updates paused. You can still check manually anytime.',
    });
  }

  public registerServiceWorker(
    updateFn: (reloadPage?: boolean) => Promise<void>,
    registration?: ServiceWorkerRegistration
  ) {
    this.swUpdateFn = updateFn;
    if (registration) {
      this.swRegistration = registration;
    }
  }

  public notifyServiceWorkerUpdateReady(updateFn?: (reloadPage?: boolean) => Promise<void>) {
    if (updateFn) {
      this.swUpdateFn = updateFn;
    }
    this.emit({
      swUpdateReady: true,
      status: 'update_available',
      message: `A new update for RedBud Lawn Hub is downloaded and ready to apply.`,
    });

    if (this.state.autoUpdateAtStartup) {
      this.applyPendingUpdate().catch(() => {});
    }
  }

  public dismissBanner() {
    if (this.state.status === 'updated' || this.state.status === 'update_available') {
      this.emit({ status: 'up_to_date', message: null });
    }
  }

  public async runStartupCheck(): Promise<void> {
    if (this.startupCheckRan) return;
    this.startupCheckRan = true;
    this.lastVisibilityCheckMs = Date.now();

    // If we just reloaded after applying a startup update, show a brief confirmation
    try {
      const reloadedRelease = window.sessionStorage.getItem(SESSION_RELOAD_GUARD_KEY);
      if (reloadedRelease && reloadedRelease === this.state.latestReleaseId) {
        this.emit({
          status: 'updated',
          message: `Updated to RedBud Lawn Hub v${APP_VERSION} (Build ${APP_BUILD_CODE}) at startup.`,
        });
      }
    } catch {
      // ignore sessionStorage restrictions
    }

    if (!this.state.autoUpdateAtStartup) {
      return;
    }

    await this.checkForUpdates({ isStartup: true });
  }

  public async checkForUpdates(options?: { isStartup?: boolean }): Promise<AppUpdateState> {
    const isStartup = Boolean(options?.isStartup);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.emit({
        status: 'offline',
        message: 'Offline mode — will check for app updates once internet returns.',
      });
      return this.state;
    }

    this.emit({
      status: 'checking',
      message: isStartup ? null : 'Checking for latest RedBud app & APK updates...',
    });

    // 1. Trigger Service Worker update check first so any new precache bundle downloads
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        if (this.swRegistration) {
          await this.swRegistration.update();
        } else {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.update().catch(() => undefined)));
        }
      } catch {
        // Non-fatal in preview/non-SW contexts
      }
    }

    // 2. Query active server version manifest (with no-store cache bypass)
    const timestamp = Date.now();
    const candidateUrls = this.state.isNativeCapacitor
      ? [`${SHARED_APP_HOST}/api/app/version?t=${timestamp}`, `/api/app/version?t=${timestamp}`]
      : [`/api/app/version?t=${timestamp}`];

    let serverPayload: ServerVersionPayload | null = null;
    for (const url of candidateUrls) {
      try {
        const res = await fetch(url, {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache' },
        });
        if (res.ok) {
          serverPayload = (await res.json()) as ServerVersionPayload;
          break;
        }
      } catch {
        // try next url
      }
    }

    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    try {
      window.localStorage.setItem(LAST_CHECKED_AT_KEY, nowLabel);
    } catch {
      // ignore
    }

    if (!serverPayload) {
      this.emit({
        status: this.state.swUpdateReady ? 'update_available' : 'up_to_date',
        lastCheckedAt: nowLabel,
        message: this.state.swUpdateReady
          ? 'A newer app version is ready to apply.'
          : isStartup
          ? null
          : `Running RedBud v${APP_VERSION} (Build ${APP_BUILD_CODE}).`,
      });
      return this.state;
    }

    const previousReleaseId = readLocalStorageString(STORED_RELEASE_ID_KEY);
    const hasNewerBuildCode = serverPayload.buildCode > APP_BUILD_CODE;
    const hasChangedRelease =
      Boolean(previousReleaseId) && previousReleaseId !== serverPayload.releaseId;
    const updateFound = this.state.swUpdateReady || hasNewerBuildCode || hasChangedRelease;

    // Seed stored release ID on first run so we don't trigger a spurious reload on first visit
    if (!previousReleaseId && serverPayload.releaseId) {
      try {
        window.localStorage.setItem(STORED_RELEASE_ID_KEY, serverPayload.releaseId);
      } catch {
        // ignore
      }
    }

    const nextPatch: Partial<AppUpdateState> = {
      latestVersion: serverPayload.versionName || APP_VERSION,
      latestBuildCode: serverPayload.buildCode || APP_BUILD_CODE,
      latestReleaseId: serverPayload.releaseId || previousReleaseId,
      hasCompiledApk: Boolean(serverPayload.hasCompiledApk),
      activeApkFilename:
        serverPayload.activeApkFilename || `RedBud-Lawn-Hub-v${serverPayload.versionName}.apk`,
      apkDownloadUrl: serverPayload.apkDownloadUrl || '/api/apk/download',
      releaseNotes:
        Array.isArray(serverPayload.releaseNotes) && serverPayload.releaseNotes.length > 0
          ? serverPayload.releaseNotes
          : this.state.releaseNotes,
      lastCheckedAt: nowLabel,
    };

    if (updateFound) {
      this.emit({
        ...nextPatch,
        status: 'update_available',
        message: hasNewerBuildCode
          ? `New version v${serverPayload.versionName} (Build ${serverPayload.buildCode}) is available.`
          : `Fresh RedBud app update (v${serverPayload.versionName}) is ready to apply.`,
      });

      // Automatically apply update at startup if enabled and not already reloaded for this release
      if (isStartup && this.state.autoUpdateAtStartup && !this.state.isNativeCapacitor) {
        const alreadyReloaded =
          window.sessionStorage.getItem(SESSION_RELOAD_GUARD_KEY) === serverPayload.releaseId;
        if (!alreadyReloaded) {
          await this.applyPendingUpdate(serverPayload.releaseId);
        }
      }
    } else {
      this.emit({
        ...nextPatch,
        status: this.state.status === 'updated' ? 'updated' : 'up_to_date',
        message: isStartup
          ? this.state.status === 'updated'
            ? this.state.message
            : null
          : `You are up to date on RedBud v${serverPayload.versionName} (Build ${serverPayload.buildCode}).`,
      });
    }

    return this.state;
  }

  public async applyPendingUpdate(targetReleaseId?: string): Promise<void> {
    const releaseToSave = targetReleaseId || this.state.latestReleaseId || `${APP_VERSION}-${APP_BUILD_CODE}`;
    this.emit({
      status: 'updating',
      message: `Applying RedBud v${this.state.latestVersion} update...`,
    });

    try {
      window.localStorage.setItem(STORED_RELEASE_ID_KEY, releaseToSave);
      window.sessionStorage.setItem(SESSION_RELOAD_GUARD_KEY, releaseToSave);
    } catch {
      // ignore storage errors
    }

    // Activate waiting Service Worker if present
    if (this.swUpdateFn && this.state.swUpdateReady) {
      try {
        await this.swUpdateFn(true);
        return;
      } catch {
        // fall through to manual reload
      }
    }

    // Refresh any stale caches before reloading
    if (typeof window !== 'undefined' && 'caches' in window) {
      try {
        const keys = await window.caches.keys();
        await Promise.all(
          keys
            .filter((k) => !k.includes('redbud-field-sync'))
            .map((k) => window.caches.delete(k).catch(() => false))
        );
      } catch {
        // ignore cache errors
      }
    }

    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }
}

export const appUpdateService = new AppUpdateService();
