# RedBud Lawn Hub — Android APK Build Guide (`com.redbudlawn.hub`)

This repository is pre-configured with Capacitor Android (`capacitor.config.ts`, `android/app/src/main/java/com/redbudlawn/hub/MainActivity.java`, and `android/app/src/main/AndroidManifest.xml`) so you can compile a real, installable `.apk` on your Windows or Mac machine using Android Studio.

---

## What Is Already Configured in This Repo

1. **Live HTTPS Backend Routing (`capacitor.config.ts`)**
   - `server.url` points to `https://ais-pre-zpq43twnhwfohpcfksfnaf-312125042498.us-west1.run.app` so all `/api/*` endpoints (OCR sign reading, Bud Gemini Live Voice WebSockets, Apopka weather, and cloud sync) work inside the APK.
2. **Android Hardware & WebView Permissions (`MainActivity.java` + `AndroidManifest.xml`)**
   - Requests runtime Android permissions on launch for **Camera**, **Microphone**, **Fine/Coarse GPS**, and Android 12+ **Bluetooth Connect** (for Glossia V06 hands-free audio/mic routing).
   - Overrides `WebChromeClient.onPermissionRequest` and `onGeolocationPermissionsShowPrompt` so `getUserMedia` (camera/mic) and GPS polygon walking work inside the Capacitor WebView instead of silently failing.
   - Enables `setMediaPlaybackRequiresUserGesture(false)` for uninterrupted spoken walkthroughs and Bud Live Voice playback.
3. **Custom OAuth Callback Intent Filter (`AndroidManifest.xml`)**
   - Registers `com.redbudlawn.hub://auth` for native/Custom-Tabs authentication redirects.

---

## Step 1: Prerequisites on Your PC

Install:
- **Node.js 20+**
- **Android Studio** (includes JDK 17+ and Android SDK 36)

---

## Step 2: Enable Native Google Sign-In (Required for Google Workspace Inside an APK)

> **Why this is required:** Google blocks web OAuth popups (`signInWithPopup`) inside Android WebViews (`403: disallowed_useragent`). To sign in with Google and access Drive, Sheets, Docs, Gmail, and Calendar inside a standalone `.apk`, you must register the Android app in Firebase and use a native Google Sign-In plugin (or install the app as a **Chrome PWA** instead, where web OAuth already works with zero native setup).

1. Open the Firebase Console for project **`gen-lang-client-0309379695`**.
2. Go to **Project Settings -> Your apps -> Add app -> Android**.
3. Enter Android package name: **`com.redbudlawn.hub`**.
4. Get your debug/release signing **SHA-1** and **SHA-256** fingerprints from Android Studio (Gradle task: `android -> Tasks -> android -> signingReport`) and add them to the Android app in Firebase Console.
5. Download **`google-services.json`** and place it at:
   ```text
   android/app/google-services.json
   ```
   *(The `android/app/build.gradle` file automatically detects `google-services.json` and applies `com.google.gms.google-services`.)*
6. Install the native Firebase Auth Capacitor plugin so Google Sign-In runs through Android's native Credential Manager / Google Play Services instead of WebView:
   ```bash
   npm install @capawesome/capacitor-firebase-authentication
   npx cap sync android
   ```
   Then wire `FirebaseAuthentication.signInWithGoogle({ scopes: WORKSPACE_SCOPES })` in `src/services/authService.ts` and `src/services/googleDriveService.ts` when `Capacitor.isNativePlatform()` is `true`.

---

## Step 3: Build & Sideload the APK

Run from the project root:

```bash
npm install
npm run build
npx cap sync android
```

### Option A — Build via Command Line (Debug APK for Sideloading)
```bash
cd android
./gradlew assembleDebug
```
*(On Windows PowerShell, use `.\gradlew.bat assembleDebug`.)*

Your installable APK will be created at:
```text
android/app/build/outputs/apk/debug/app-debug.apk
```

### Option B — Build Signed Release APK in Android Studio
1. Open the **`android/`** folder in Android Studio.
2. Wait for Gradle Sync to finish.
3. Click **Build -> Generate Signed App Bundle / APK -> APK**.
4. Create or select your `.jks` release keystore (and make sure its SHA-1/SHA-256 is added in Firebase Console!).
5. Your signed APK will be output to:
   ```text
   android/app/build/outputs/apk/release/app-release.apk
   ```

### Optional: Host Your Compiled APK Directly in This App
If you copy your real Gradle-compiled `.apk` to `public/apk/redbud-release.apk` and redeploy, the in-app **Phone Sync & Android Hub** modal and `/api/apk/download` endpoint will automatically detect it and serve it via QR code.

---

## Smart Glasses (Glossia V06) Notes

- **Bluetooth Audio & Mic:** Pair your Glossia V06 glasses once in your Android phone's **Settings -> Bluetooth**. Android routes Bud Live Voice and dictation through the glasses' HFP/A2DP audio automatically.
- **Camera Feed:** Glossia V06 glasses do not expose a standard Android USB/WebRTC camera stream to third-party apps; the in-app live camera uses your phone's rear camera, and you can import photos/videos captured by the glasses' companion app directly into the **Yard Camera** gallery via **Upload**.
