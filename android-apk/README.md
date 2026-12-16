# Pillars Android / Samsung Tablet APK

This folder wraps the compiled static PWA (`../dist`) into a standalone offline-first Android `.apk` using **Capacitor**—keeping the root PWA codebase and `package.json` completely untouched and sharing the exact same manual GitHub `data.json` sync engine with your iPhone PWA.

## Download & Install on Your Samsung Tablet

1. Commit and push to `main` (or trigger **Actions → Build Android APK (Samsung Tablet) → Run workflow** on GitHub).
2. On your Samsung tablet, open your repository's **Releases** page:
   `https://github.com/Cparry-PHD/FT-resolution/releases/tag/android-latest`
   *(Alternatively, download the `Pillars-APK` artifact from the latest workflow run.)*
3. Tap **`Pillars.apk`** to download it, then open it from **My Files → Downloads**.
4. If prompted by Android/One UI, enable **Install unknown apps** for **My Files** (or your browser) and tap **Install**.
5. Launch **Pillars** from your app drawer, go to **Settings → Manual GitHub Cross-Device Sync**, enter the same private data repository (`owner`, `repo`, `branch`, `filePath`) and fine-grained PAT you use on your iPhone, tap **Save Config**, and tap **Pull** to sync your entries.

## Adding the Homescreen Progress Widget

The APK includes a resizable native Android Homescreen Widget showing progress bars for **Physical** (Pushups, Miles Ran), **Mental** (Books Read, Papers Read), and **Spiritual** (Daily Study, 30-day Meditation rate):

1. Long-press an empty area of your Samsung tablet's home screen and tap **Widgets**.
2. Scroll to **Pillars** and drag the **Pillars** progress widget onto your home screen (resizable horizontally and vertically).
3. The widget automatically refreshes whenever you open the app, log/edit/delete an entry, update goals, or tap **Pull / Push**—and tapping the widget opens **Pillars** directly.

## Notes on App Updates & Signing

- **Zero-config default**: Out of the box, GitHub Actions builds a debug-signed `Pillars.apk`. Because each GitHub runner generates a fresh ephemeral debug key, Android will ask you to **uninstall the old APK before installing a newer build** (remember to tap **Push** first, then **Pull** after reinstalling!).
- **Optional in-place upgrades**: To install future APK updates directly *over* the existing app without uninstalling, generate a persistent keystore once (`keytool -genkey -v -keystore release.keystore -alias pillars -keyalg RSA -keysize 2048 -validity 10000`), base64-encode it, and add these four GitHub Repository Secrets:
  - `ANDROID_KEYSTORE_BASE64`
  - `ANDROID_KEYSTORE_PASSWORD`
  - `ANDROID_KEY_ALIAS`
  - `ANDROID_KEY_PASSWORD`

  The workflow automatically detects these secrets and builds a consistently signed release `Pillars.apk`.

## Local Sync Commands (Optional)

If you have Android Studio / Gradle installed locally:

```bash
# From repository root:
npm run build

# From android-apk/:
npm install
npm run prepare:android
```

Then open `android-apk/android` in Android Studio or run `./gradlew assembleDebug` inside `android-apk/android`.
