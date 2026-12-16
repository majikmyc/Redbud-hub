import type { CapacitorConfig } from '@capacitor/cli';

const LIVE_APP_URL = 'https://ais-pre-zpq43twnhwfohpcfksfnaf-312125042498.us-west1.run.app';

const config: CapacitorConfig = {
  appId: 'com.redbudlawn.hub',
  appName: 'RedBud Lawn Hub',
  webDir: 'dist',
  server: {
    // Load the live HTTPS backend so /api/* routes (OCR, Bud Live Voice WebSockets,
    // cloud sync, weather) work natively inside the Android APK without localhost failures.
    url: LIVE_APP_URL,
    androidScheme: 'https',
    cleartext: false,
    allowNavigation: [
      'ais-pre-zpq43twnhwfohpcfksfnaf-312125042498.us-west1.run.app',
      '*.run.app',
      '*.firebaseapp.com',
      '*.googleapis.com',
      'accounts.google.com',
      'script.google.com',
      '*.open-meteo.com',
    ],
  },
  android: {
    backgroundColor: '#14532d',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: true,
  },
};

export default config;
