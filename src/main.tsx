import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { initPWAInstallListener } from './hooks/usePWAInstall';
import { appUpdateService } from './services/appUpdateService';

// Capture beforeinstallprompt immediately on boot so Settings -> Install to Device always has it
initPWAInstallListener();

// Register Service Worker & wire automatic startup update checks
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    const updateSW = registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        appUpdateService.registerServiceWorker(updateSW, registration);
        // Check for fresh app & Service Worker updates immediately on startup
        appUpdateService.runStartupCheck().catch(() => {});

        if (registration) {
          // Periodically check for service worker updates when online
          window.setInterval(() => {
            if (navigator.onLine && appUpdateService.getState().autoUpdateAtStartup) {
              registration.update().catch(() => {});
            }
          }, 30 * 60 * 1000);
        }
      },
      onNeedRefresh() {
        appUpdateService.notifyServiceWorkerUpdateReady(updateSW);
      },
      onOfflineReady() {
        window.dispatchEvent(new CustomEvent('redbud-sw-offline-ready'));
      },
    });
    appUpdateService.registerServiceWorker(updateSW);
  } catch {
    // Fallback if service worker cannot register (e.g., restricted context)
    appUpdateService.runStartupCheck().catch(() => {});
  }
} else if (typeof window !== 'undefined') {
  appUpdateService.runStartupCheck().catch(() => {});
}

// Safety fallback in case onRegisteredSW hasn't fired within 2.5s (e.g., Capacitor native WebView)
if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    appUpdateService.runStartupCheck().catch(() => {});
  }, 2500);
}

createRoot(document.getElementById('root')!).render(<App />);
