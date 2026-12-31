# Building and submitting Momentum for PICO OS 6

## 1. PICO OS 6 Web App Runtime

PICO OS 6 includes a Web App Runtime with WebSpatial Runtime and WebXR. pico/manifest.json declares the app. index.html loads Three.js and box3d-wasm/standard, the SIMD single threaded build, so you don't need SharedArrayBuffer or cross origin isolation headers at runtime.

1. Run npm install and npm run build.
2. Serve dist over HTTPS, or on localhost for the emulator. npm run preview serves at http://127.0.0.1:4173.
3. Open the URL in PICO Browser or the PICO OS 6 Web App Runtime, then press ENTER VR or any of the PLAY IN VR buttons.

The official PICO Emulator (v6.3.1) is installed. On Windows it needs Hyper-V and CPU virtualization (VT-x or AMD-V in BIOS). If pico-cli emulator start says hyperv is no enable, run this in an elevated PowerShell session, then reboot once:

Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V -All

After the reboot:

$env:PICO_HOME = 'C:\Users\Admin\AppData\Local\PICO\sdk'
pico-cli emulator start
adb install -r releases\Momentum-PICO.apk
pico-cli app launch com.orbanox.momentum

Hyper-V only loads at boot. There is no supported way to turn it on without restarting. If you don't want to reboot yet, install the APK on a PICO Space Pro headset with adb, or open http://your-pc-ip:4173 in PICO Browser on the headset.

## 2. Installable APK

This repo includes a complete offline WebXR WebView APK and a one command builder. You don't need Gradle, Android Studio, or Unity.

android/AndroidManifest.xml sets the package to com.orbanox.momentum, minSdk 29, targetSdk 35, landscape, with the VR headset feature optional.
android/java/com/orbanox/momentum/MainActivity.java bundles dist into assets/web and serves it from a secure https://momentum.local/ origin, with the right MIME types for wasm, mp3, ogg, and json. The PICO OS 6 system WebView provides immersive-vr WebXR.
android/build-apk.mjs and android/normalize-apk.py build dist, compile Java with JDK 21, dex with d8, link with aapt2, align with zipalign, and sign with apksigner.

Install the toolchain once:

npm install -g @picoxr/pico-cli
pico-cli setup --region us --yes
pico-cli doctor --fix-only primer,knowledge

Then rebuild the APK:

$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:JAVA_HOME = "$env:USERPROFILE\.pico\primer-cli\jdk\jdk-21.0.13.1+2"
node android/build-apk.mjs
adb install -r releases\Momentum-PICO.apk

The output is a signed, aligned, v3 verified APK of about 9.7 MiB. The keystore stays out of the repo at %LOCALAPPDATA%\momentum-release.keystore. Download the prebuilt signed APK from the GitHub Release at https://github.com/IsaiahN/Momentum-PICO/releases/latest.

Keep the APK download available until judging finishes on February 15, 2027.

## 3. Devpost checklist

GitHub repo: https://github.com/IsaiahN/Momentum-PICO
APK: https://github.com/IsaiahN/Momentum-PICO/releases/download/v1.0.0/Momentum-PICO.apk
Testing instructions: README.md, this file, and android/README.md
AI disclosure: README.md and the Devpost Additional info fields
MIT license shown in the repo About section

You still need a public YouTube demo under 3 minutes showing the app running on PICO or the official emulator. No AI generated footage there. You also need at least one public post about the project. Deadline is February 1, 2027 at 12:00 pm PST, which is 20:00 UTC.

## 4. Music licensing

All 9 tracks in public/music are CC0 1.0 from nullrights.com. Each download returned x-license: CC0-1.0, and credits with source and genre filter URLs are in public/music/CREDITS.json. No copyrighted music is used, so the demo stays clear of the Devpost rule. The tracks are bundled locally in dist/music, so they work offline inside the APK.

## 5. Demo video storyboard

The full storyboard and paste ready disclosure and social post are in demo/README.md. Target 2 minutes 30 seconds to 2 minutes 50 seconds.

1. 0:00 to 0:15. Hub, Momentum title, original Meta copy, two game cards, CC0 music genre selector.
2. 0:15 to 0:55. Arcade Level 1. Roll, jump, wall bounce, collect a lost ball, spin dash, rewind.
3. 0:55 to 1:25. Blitz mode. Start the daily seed with Firestorm or Low Gravity, show snow, ice, fire, and lava.
4. 1:25 to 1:45. Ball Garage. Swap balls and show the change in trail and feel.
5. 1:45 to 2:35. Local Time. Freeze the room, sweep the flashlight, melt ice with fire, cool lava with snow, bond or pulse a structure.
6. 2:35 to 2:50. VR view plus a short mention of the repo and the AI workflow.
