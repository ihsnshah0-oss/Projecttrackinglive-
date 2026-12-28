# Building SyncBoard as Windows `.exe` and Android `.apk`

Because the sandbox environment is a web-only Linux container without the Android SDK/Java or Windows installer toolchain, binary `.exe` and `.apk` files are compiled via GitHub Actions or locally on your computer. All packaging configurations, Capacitor plugins, and automated workflows are pre-configured in this repository.

---

## Option 1: Automated GitHub Releases (Recommended)

1. Create and push a version tag:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
2. The `.github/workflows/build-native.yml` workflow will automatically build both:
   - **`SyncBoard-Setup.exe`** (Windows Desktop Installer)
   - **`app-debug.apk`** (Android APK Package)
3. Download the installers directly from the created **GitHub Release**.
4. *(Manual fallback)*: Open **GitHub Actions → Build Windows EXE and Android APK → Run workflow** and download artifacts from the run summary.

---

## Option 2: Fastest No-Setup Mobile Package — PWABuilder

SyncBoard ships with a compliant **Web App Manifest**, service worker, and high-resolution icons (192x192, 512x512, maskable).

1. Publish SyncBoard to any live HTTPS URL.
2. Open **[PWABuilder](https://www.pwabuilder.com/)** and enter your URL.
3. Click **Package for stores**:
   - **Android** → Download the ready-to-install `.apk` or `.aab` package with launcher shortcuts and standalone display.
   - **Windows** → Download the desktop installer package.

---

## Option 3: Build Locally on Your Machine

### Windows `.exe` (`electron-builder`)

```bash
npm install
npm run build
npx --yes electron-builder --config packaging/windows/electron-builder.json --win
```

Output: `release/windows/SyncBoard-Setup-<version>.exe`

### Android `.apk` (Capacitor + Android Studio)

Prerequisites: **Node 24+**, **JDK 21**, and **Android Studio** (with Android SDK API 37 & build tools 37.0.0).

```bash
npm install
npm run build
npm install --no-save @capacitor/core@9.2.1 @capacitor/cli@9.2.1 @capacitor/android@9.2.1 @capacitor-firebase/authentication@9.0.0
cp packaging/android/capacitor.config.json ./capacitor.config.json
npx cap add android
npx cap sync android
node packaging/android/setup-android.js
cd android && ./gradlew assembleDebug
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk`

---

## Android: Google Sign-In Setup & SHA-1 Fingerprint (Crucial)

Native Android Google Sign-In is powered by `@capacitor-firebase/authentication` using Google Play Services rather than an embedded WebView popup (which Google OAuth policy disallows).

### 1. Extract your Keystore SHA-1 Fingerprint

Run in your terminal:

```bash
# Debug keystore (default development certificate):
keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android

# Release keystore (for production APK / Play Store):
keytool -list -v -keystore /path/to/your-release-key.keystore -alias your-key-alias
```

Locate the `SHA1:` line in the output (e.g. `AA:BB:CC:11:22:33:...`).

### 2. Register SHA-1 in Firebase Console

1. Open **[Firebase Console](https://console.firebase.google.com/)** → **Project Settings** (gear icon).
2. Under **Your apps**, click **Add app** → **Android** (or select your existing Android app `app.syncboard.board`).
3. Set the Package name to `app.syncboard.board`.
4. Paste your **SHA-1 certificate fingerprint**.
5. Download `google-services.json` and place it in the `android/app/` folder.
6. Under **Authentication → Sign-in method**, ensure **Google** is enabled.

---

## Windows: Google Sign-In in the Desktop App

The desktop app is an Electron container around the web app configured for Firebase Google Sign-In:

- The app is served from `http://localhost:47291`. Firebase Auth trusts `localhost` as an authorized domain.
- Google sign-in opens in a dedicated auth window with the `Electron` user-agent marker stripped, ensuring Google accepts the OAuth request.
- The origin is preserved across app launches so user login sessions persist across restarts.

If sign-in fails on Windows, verify:
1. **Firebase Console → Authentication → Settings → Authorized domains** includes `localhost`.
2. **Firebase Console → Authentication → Sign-in method** has **Google** enabled.
3. Windows Firewall is not blocking loopback connections on `127.0.0.1`.
