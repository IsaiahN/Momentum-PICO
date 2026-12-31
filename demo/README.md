# Demo video & social post kit

Devpost requires a **public YouTube video under 3 minutes** showing the app really running on the PICO Platform or the official PICO emulator (no AI-generated footage), plus at least one public post on X / LinkedIn / Instagram / TikTok / YouTube.

## Record on the official PICO emulator

```powershell
# PICO Emulator 6.3.1 is installed; on Windows enable Hyper-V in an elevated shell + reboot first:
Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V -All
$env:PICO_HOME = 'C:\Users\Admin\AppData\Local\PICO\sdk'
pico-cli emulator start
adb install -r releases\Momentum-PICO.apk
pico-cli app launch com.orbanox.momentum
pico-cli capture screenshot      # or pico-cli capture video / OBS window capture
```

Storyboard (target 2:30–2:50):

| Time | Scene |
|---|---|
| 0:00–0:15 | Hub: MOMENTUM title, original Meta description, two game cards, CC0 music genre selector |
| 0:15–0:55 | Arcade Level 1: roll with stick/WASD, jump, wall-bumper launch, collect a lost ball, Spin Dash, Rewind |
| 0:55–1:25 | Blitz / Arcade: start Daily Seed with Firestorm or Low Gravity modifier; show snow/ice/fire/lava reactions |
| 1:25–1:45 | Ball Garage: switch personal balls; show distinct trail/feel and Ball Hunt unlock counter |
| 1:45–2:35 | Local Time: frozen voxel room, sweep flashlight to wake clusters, melt ice with fire, cool lava with snow, Bond/Pulse, ground anchors |
| 2:35–2:50 | VR immersive view + repo / AI-assisted workflow mention |

## Paste-ready AI-assisted disclosure (Devpost)

> Built with OpenCode using frontier AI coding agents (Claude-class models) alongside the PICO CLI and official WebXR documentation. AI agents authored the Three.js + Box3D (box3d-wasm) engine, custom local-time/bond/elemental solvers, 300-level deterministic generator, Blitz procedural deck, 12 personal balls, procedural canvas textures and WebAudio SFX, and the offline WebXR APK wrapper. Verification included Node API probes of Box3D, deterministic level-solvability checks (`npm run test:levels`), and real-Chrome playtesting with console error checks. Music is 9 CC0 1.0 tracks from nullrights.com; no copyrighted material is used.

## Paste-ready X / LinkedIn post

> Momentum is now on PICO OS 6: two WebXR physics games in one build.
>
> 1) Momentum: Arcade — the port and expansion of my 2020 Oculus Go game: 300 levels, procedural Blitz mode, snow/fire/lava/ice/water/wind physics, 12 personal balls and a Ball Hunt.
>
> 2) Momentum: Local Time — brand new: time only moves where you shine the flashlight. Voxel rigid bodies (Three.js + Box3D by Erin Catto + custom local-time solver) freeze in shadow, wake in light, fracture and react elementally.
>
> Built with AI agents for @PICOXR Space Program. MIT repo + signed APK: https://github.com/IsaiahN/Momentum-PICO
>
> #PICOSpaceProgram #BuildWithAI #WebXR #ThreeJS #Box3D

## Devpost submission fields

- Repository: https://github.com/IsaiahN/Momentum-PICO
- APK: https://github.com/IsaiahN/Momentum-PICO/releases/download/v1.0.0/Momentum-PICO.apk
- Testing instructions: README.md + PICO_BUILD.md + android/README.md
- Demo video: (add public YouTube URL after recording)
- Suggested categories: Best XR Game Port (Emulator/Headset), Best Use of Frontier Models, Best Use of Agentic Workflow, Most Viral on Social
