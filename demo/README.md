# Demo video and social post

Devpost wants a public YouTube video under 3 minutes showing the app really running on PICO or the official emulator. No AI generated footage. You also need at least one public post on X, LinkedIn, Instagram, TikTok, or YouTube.

Current demo video (unlisted, 2:23, AUTO DEMO tour of the web build): https://www.youtube.com/watch?v=Er81XDSuhQM

Playable browser build: https://isaiahn.github.io/Momentum-PICO/

BIOS VT-x is now enabled and Microsoft-Hyper-V is installed through demo/enable-vtx.ps1. After one Windows restart, the official PICO emulator can boot and you can replace the web build footage with emulator footage using the steps below.

## Record on the official PICO emulator

PICO Emulator 6.3.1 is installed. On Windows, enable Hyper-V in an elevated PowerShell session and reboot first. There is no way to load the Windows hypervisor without a restart.

Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V -All

After the reboot:

$env:PICO_HOME = 'C:\Users\Admin\AppData\Local\PICO\sdk'
pico-cli emulator start
adb install -r releases\Momentum-PICO.apk
pico-cli app launch com.orbanox.momentum
pico-cli capture screenshot

You can also capture the emulator window with OBS.

Once VT-x and Hyper-V are on and you've rebooted, run demo/record-demo.ps1 to do all of this in one command: start the emulator, install the APK, and launch Momentum.

If you have a PICO Space Pro headset, install the APK with adb and record the headset or passthrough view. That skips Hyper-V entirely.

Easiest recording path: press AUTO DEMO in the hub. It runs a 110 second scripted tour of both games on its own, including Arcade, Blitz, Local Time, the elemental reactions, and the Ruin sandbox. Start your screen recorder, press AUTO DEMO, talk over it, and stop when it returns to the hub. Escape or holding both grips ends the tour early.

## Storyboard

Target 2 minutes 30 seconds to 2 minutes 50 seconds.

0:00 to 0:15. Hub, Momentum title, the original Meta copy, two game cards, CC0 music genre selector.
0:15 to 0:55. Arcade Level 1. Roll with the stick or WASD, jump, launch off a wall bumper, collect a lost ball, spin dash, rewind.
0:55 to 1:25. Blitz mode. Start a Daily Seed with Firestorm or Low Gravity, show snow, ice, fire, and lava.
1:25 to 1:45. Ball Garage. Switch balls and show the trail and feel change, plus the Ball Hunt counter.
1:45 to 2:35. Local Time. Frozen voxel room, sweep the flashlight to wake clusters, melt ice with fire, cool lava with snow, bond or pulse a structure, check the ground anchors.
2:35 to 2:50. VR view, plus a short mention of the repo and how you built it with AI agents.

## Paste ready AI disclosure

I used OpenCode with frontier AI coding agents (Claude-class models), alongside the PICO CLI and the official WebXR docs. The agents wrote the Three.js and Box3D engine code, the custom local-time and elemental solvers, the 300-level generator, the Blitz deck, the procedural textures and sound effects, and the offline APK wrapper. I verified the Box3D API in Node, ran deterministic level and reaction checks, and played both games in Chrome while checking for console errors. The music is 9 CC0 1.0 tracks from nullrights.com.

## Paste ready social post

It's the fast-paced puzzle game that tests your timing and your skill! Spin and bounce through challenging levels while evading perilous pillars. Can you master your momentum?

Momentum is on PICO OS 6 now. That's the original 2020 Oculus Go game I built with Orbanox Games, ported and expanded with 300 levels, procedural Blitz runs, snow, ice, fire, lava, water and wind, 12 personal balls, and a ball hunt.

There's a second game in the same build too. Momentum: Local Time is brand new. Time only moves where you shine the flashlight, so voxel structures freeze in shadow, wake in light, break apart, and react to the elements.

Built with Three.js, Box3D by Erin Catto, a custom local-time solver, and AI coding agents for the PICO Space Program. Code and signed APK: https://github.com/IsaiahN/Momentum-PICO

#PICOSpaceProgram #BuildWithAI #WebXR

## Devpost fields

Repository: https://github.com/IsaiahN/Momentum-PICO
APK: https://github.com/IsaiahN/Momentum-PICO/releases/download/v1.0.0/Momentum-PICO.apk
Testing instructions: README.md and PICO_BUILD.md
Demo video: add the public YouTube URL once recorded
Suggested categories: Best XR Game Port (Emulator Project), Best Use of Agentic Workflow, Best Use of Frontier Models
