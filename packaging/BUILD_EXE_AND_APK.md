# Building SyncBoard as Windows `.exe` and Android `.apk`

Because the AI Studio container is a web-only Linux environment without the Android SDK/Java or Windows installer toolchain, binary `.exe` and `.apk` files cannot be compiled directly inside the sandbox. All packaging configs are included in this repo so you can generate real installers in minutes.

---

## Option 1: Fastest (No Local Setup) — PWABuilder

SyncBoard already ships with a compliant **Web App Manifest**, service worker, and 192/512/maskable PNG icons.

1. Publish SyncBoard to a live HTTPS URL.
2. Open **https://www.pwabuilder.com/** and paste your published SyncBoard URL.
3. Click **Package for stores**:
   - **Android** → Download the ready-to-install `.apk` / `.aab` package (with launcher shortcuts and standalone mode).
   - **Windows** → Download the Windows desktop installer package.

---

## Option 2: Automated Cloud Build (GitHub Actions)

1. Push/sync this project to a GitHub repository.
2. Open **Actions → Build Windows EXE and Android APK**.
3. Click **Run workflow**.
4. When finished, download **SyncBoard-Windows-EXE** (`.exe`) and **SyncBoard-Android-APK** (`app-debug.apk`) directly from the workflow run's **Artifacts** section.

---

## Option 3: Build Locally on Your Computer

### Windows `.exe` (`electron-builder`)

```bash
npm install
npm run build
npx --yes electron-builder --config packaging/windows/electron-builder.json --win
```

Output: `release/windows/SyncBoard-Setup-<version>.exe`

### Android `.apk` (Capacitor + Android Studio)

Prerequisites: **JDK 17** and **Android Studio** (with Android SDK).

```bash
npm install
npm run build
npm install --no-save @capacitor/core @capacitor/cli @capacitor/android
cp packaging/android/capacitor.config.json ./capacitor.config.json
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk`

> **Tip:** To bundle native Android home-screen widgets (`AppWidgetProvider` / Jetpack Glance) inside the APK, open the generated `android/` folder in Android Studio and add a Glance widget module reading the board summary state.

---

## Windows: Google sign-in fails in the installed `.exe`

The desktop app is a window around the web app, so Google sign-in is handled as follows:

- The app is served from `http://localhost:47291` (or another free port if that one is busy). Firebase only trusts `localhost`, not raw IP addresses.
- Google's sign-in opens in its own small window. The user agent is stripped of the `Electron` marker, which Google otherwise rejects.
- Keeping the same origin between launches also keeps the user signed in after restarting the app.

If sign-in still fails, check:

1. **Firebase Console → Authentication → Settings → Authorized domains** includes `localhost`.
2. **Firebase Console → Authentication → Sign-in method** has **Google** enabled.
3. Windows Firewall or antivirus is not blocking SyncBoard's local server on `127.0.0.1`.
4. The error banner in the app shows the Firebase error code; it is included in the message for unexpected errors.
