# Offline WebXR APK for PICO OS 6

`MainActivity.java` is a minimal Android WebView shell that bundles the built web game (`dist/`) under `assets/web/` and serves it from a secure, same-origin virtual HTTPS URL (`https://momentum.local/`). This gives WebXR, `fetch()` of `music/CREDITS.json`, and Box3D WASM loading with **no network connection**. PICO OS 6's system WebView implements the full WebXR Device API (`immersive-vr`, `local-floor`, gamepads, hand-tracking).

## Rebuild the signed APK

Requires Java 21+ and Android SDK 35+ (build-tools, platform 35). Install both with:
```powershell
npm install -g @picoxr/pico-cli
pico-cli setup --region us --yes
pico-cli doctor --fix-only primer,knowledge
```
Then:
```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:JAVA_HOME = "$env:USERPROFILE\.pico\primer-cli\jdk\jdk-21.0.13.1+2"
node android/build-apk.mjs
```
Output: `releases/Momentum-PICO.apk` (signed, zipaligned, v3 verified; ~9.7 MiB). The signing keystore is kept out of the repo at `%LOCALAPPDATA%\momentum-release.keystore` (override with `MOMENTUM_KEYSTORE` / `MOMENTUM_STOREPASS`).

## Install on PICO / emulator
```bash
adb install -r releases/Momentum-PICO.apk
```
or drag the APK onto the PICO Emulator window.
