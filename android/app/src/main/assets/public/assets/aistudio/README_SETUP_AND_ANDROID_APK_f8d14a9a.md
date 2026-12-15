# RedBud Lawn Maintenance LLC — Smart Glasses & Shared Business Hub
**Owner & Operator:** Jesse Randolph (`jesser0581@gmail.com`)  
**Office & Co-Manager:** Jennifer "Jen" Rowley (`jrowley201313@gmail.com`)  
**Business Contact:** `689-245-4248` • `redbudmaintenancellc@gmail.com`  
**Florida Sunbiz Entity:** `REDBUD LAWN MAINTENANCE LLC` (Document `#L26000248563`)  
**Hardware:** Samsung Galaxy S26 Ultra + GLOSSIA V06 AI Smart Glasses (`GLV06-1`)

## 1. Fastest Install on Jesse's Samsung Galaxy S26 Ultra (PWA)
1. Host the `www/` folder (on GitHub Pages, Firebase Hosting, Cloudflare Pages, or Netlify for $0).
2. Open the link in **Chrome** on Jesse's **Samsung Galaxy S26 Ultra** and Jen's phone.
3. Tap the **⋮ menu** in Chrome and tap **"Install App / Add to Home Screen"**.
4. It installs with the official **RedBud Tree icon**, runs full-screen like a native app, caches offline via `sw.js`, and links directly to Bluetooth audio/mic and camera.

## 2. Building the Native Android `.APK` (Capacitor)
1. Unzip this bundle and run:
   ```bash
   npm install
   npx cap sync android
   cd android && ./gradlew assembleDebug
   ```
2. Install `app-debug.apk` onto Jesse's Samsung Galaxy S26 Ultra. The `AndroidManifest.xml` already includes `BLUETOOTH_CONNECT`, `CAMERA`, `RECORD_AUDIO`, and `READ_MEDIA_VIDEO` permissions for the **Glossia V06 AI Smart Glasses**.

## 3. Glossia V06 AI Smart Glasses Quick Reference for Jesse
- **Charge:** Snap the magnetic charging cable onto the temple (50 minutes for 100% charge).
- **Power On:** Hold the **Right Temple Button for 3 seconds** (or unfold temples for wear detection).
- **Pair to S26 Ultra:** Select **`V06`** in Samsung Galaxy S26 Ultra Bluetooth settings.
- **Voice Note (1x Press Left Temple Button):** Wakes AI assistant / dictates yard notes through the dual noise-canceling mics.
- **Record Yard Video (2x Press Left Temple Button):** Records stabilized **1200P HD video** (3-min, 5-min, or 12-min clip) from the 8MP center frame camera.
