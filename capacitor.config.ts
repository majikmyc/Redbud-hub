import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.redbudlawn.hub',
  appName: 'RedBud Lawn Hub',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: true,
    allowNavigation: [
      '*.run.app',
      'script.google.com',
      '*.googleapis.com',
      '*.open-meteo.com',
    ],
  },
  android: {
    backgroundColor: '#14532d',
    allowMixedContent: true,
    captureInput: true,
    webContentsDebuggingEnabled: true,
  },
};

export default config;
