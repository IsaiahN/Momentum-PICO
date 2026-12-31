# Building & submitting MOMENTUM for PICO OS 6

## 1. Fastest path — PICO OS 6 Web App Runtime (no packaging needed)

PICO OS 6 includes a Web App Runtime with WebSpatial Runtime and WebXR (`immersive-vr`, `local-floor`, gamepads, hand-tracking). `pico/manifest.json` declares the app; `index.html` loads Three.js + `box3d-wasm/standard` (SIMD, single-threaded — no `SharedArrayBuffer` or COOP/COEP headers needed at runtime).

1. `npm install && npm run build`
2. Serve `dist/` over HTTPS (or localhost for the emulator):
   `npm run preview` → `http://127.0.0.1:4173/`
3. Open the URL in PICO Browser or the PICO OS 6 Web App Runtime, then choose **ENTER VR** (or any "PLAY IN VR" button).

**Official PICO Emulator (v6.3.1 installed):** Windows requires Hyper-V + CPU virtualization (VT-x/AMD-V in BIOS). If `pico-cli emulator start` fails with "hyperv is no enable", run in an elevated PowerShell session:
```powershell
Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V -All
# then REBOOT, and:
$env:PICO_HOME = 'C:\Users\Admin\AppData\Local\PICO\sdk'
pico-cli emulator start
adb install -r releases\Momentum-PICO.apk
pico-cli app launch com.orbanox.momentum
```

## 2. Official PICO CLI + emulator workflow

```powershell
npm install -g @picoxr/pico-cli
pico-cli setup
pico-cli emulator start
pico-cli project create --sdk-type web --template webxr --dir ..\Momentum-Pico-Emulator --name Momentum --package com.orbanox.momentum
# copy dist/ into the created project's web root, then:
pico-cli build
pico-cli install
pico-cli launch
```

Refer to the live CLI help (`pico-cli --help`) for the current subcommands; PICO CLI changes frequently. Emulator testing satisfies the "No headset needed" submission path.

## 3. Installable APK (required by Devpost) — READY

This repo includes a complete, offline WebXR WebView APK source and a one-command builder (no Gradle / Android Studio / Unity needed):

- `android/AndroidManifest.xml` — `com.orbanox.momentum`, minSdk 29, targetSdk 35, landscape, VR headset optional.
- `android/java/com/orbanox/momentum/MainActivity.java` — serves `dist/` from APK assets under a secure `https://momentum.local/` origin (proper MIME types for `.wasm`, `.mp3`, `.ogg`, `.json`), enables JS/DOM storage, grants WebXR permissions in the PICO OS 6 system WebView.
- `android/build-apk.mjs` + `android/normalize-apk.py` — builds `dist/`, compiles Java with JDK 21, dexes with `d8`, links with `aapt2`, aligns with `zipalign`, signs with `apksigner`.

```powershell
npm install -g @picoxr/pico-cli
pico-cli setup --region us --yes
pico-cli doctor --fix-only primer,knowledge
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:JAVA_HOME = "$env:USERPROFILE\.pico\primer-cli\jdk\jdk-21.0.13.1+2"
node android/build-apk.mjs
adb install -r releases\Momentum-PICO.apk
```

Output: `releases/Momentum-PICO.apk` (~9.7 MiB, v3-signed, `apksigner verify` passes). Download the prebuilt signed APK from the [GitHub Release](https://github.com/IsaiahN/Momentum-PICO/releases/latest).

> The APK must remain downloadable until judging finishes on Feb 15, 2027.

## 4. Devpost submission checklist

- [ ] GitHub repo (public): https://github.com/IsaiahN/Momentum-PICO
- [ ] README with AI-assisted disclosure (tools, models, how they were used)
- [ ] MIT license shown in the repository About section
- [ ] Installable APK attached to a GitHub Release
- [ ] Testing instructions (see README + this file)
- [ ] Public YouTube demo video, **under 3 minutes**, showing real PICO platform or official emulator footage (no AI-generated stand-ins)
- [ ] At least one public social post (X / LinkedIn / Instagram / TikTok / YouTube) showcasing the project
- [ ] PICO developer account + PICO Space Program Discord + app.picospaceprogram.com registration
- [ ] Choose categories: Best XR Game Port (emulator/headset), Best Use of Frontier Models, Best Use of Agentic Workflow, Best Unity Track (other PICO-compatible engine, judged in Unity track), Most Viral on Social

Deadline: **February 1, 2027, 12:00 pm PST** (20:00 UTC). Up to 5 substantially different submissions allowed; Game 01 and Game 02 can be submitted separately if packaged as two APKs.

## 4b. Music licensing

All 9 bundled tracks in `public/music/` are **CC0 1.0** from [nullrights.com](https://nullrights.com/), verified via `x-license: CC0-1.0` on each download, with full credits and source/genre-filter URLs in `public/music/CREDITS.json`. No copyrighted music is used, satisfying the Devpost rule against third-party copyrighted material in the demo video. Music is bundled locally (`dist/music/`) so it works offline inside the PICO APK.

## 5. Demo video storyboard (< 3 min)

1. 0:00–0:15 — Hub + Momentum branding + original Meta description.
2. 0:15–0:55 — Arcade Level 1: roll, jump, wall-bounce, collect lost balls; show Spin Dash & Rewind.
3. 0:55–1:25 — Blitz mode: start daily seed, modifier deck, rapid elemental hazards (snow, ice, fire, lava).
4. 1:25–1:45 — Ball Garage: switch personal balls, show mass/trail/resistance difference.
5. 1:45–2:40 — Local Time: freeze world, sweep flashlight to wake voxel clusters, melt ice with fire, cool lava with snow, bond/pulse a structure.
6. 2:40–2:55 — VR headset / emulator capture + repo & AI workflow mention.
