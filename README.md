# MOMENTUM — PICO Space Program

> *"It's the fast-paced puzzle game that tests your timing and your skill! Spin & bounce through challenging levels while evading perilous pillars. Can you master your momentum?"*
> — Original **Momentum** (2020) by Isaiah Nwukor / Orbanox Games, [Meta Quest store](https://www.meta.com/experiences/momentum/1715044728551108/)

Two spatial physics games in one WebXR project, built for the [PICO Space Program: Build with AI](https://pico-space-program.devpost.com/).

**Stack:** [Three.js](https://threejs.org/) rendering · [Box3D](https://github.com/erincatto/box3d) by Erin Catto via [`box3d-wasm`](https://github.com/monteslu/box3d-wasm) · custom local-time, bond, stress and elemental solvers · WebXR / PICO OS 6 Web App Runtime. No Unity, no external asset downloads required at runtime (all textures, icons and audio are generated locally).

---

## Game 01 — MOMENTUM: ARCADE (port + expansion)

A full WebXR port and major expansion of [`IsaiahN/Momentum-VR-Game`](https://github.com/IsaiahN/Momentum-VR-Game) (Unity 2018 / Oculus Go, 8 scenes).

- **Campaign · 300 levels.** Levels 1–8 reconstruct the original Oculus Go courses; levels 9–300 progress through 10 elemental biomes (Sunlit Causeway, Glacier Run, Ember Foundry, Ashfall Ridge, Tidal Basin, Crystal Spire, Nebula Deck, Magma Core, Frostbound Vault, Solstice Crown) with deterministic seeds, moving pillars, rotating sweepers, bounce walls, gaps, checkpoints and par times. Every level has a validated safe corridor.
- **Blitz / Arcade mode.** Computational generator producing fresh seeded stages with a 10-card modifier deck (Low Gravity, High Gravity, Mini Ball, Giant Ball, Firestorm, Blizzard, Overdrive, Time Warp, Gold Rush, Pure Momentum), streak multiplier, daily seed and endless stage progression.
- **Elemental physics.** Snow (slippery spray), ice (near-frictionless), water (drag + buoyancy), fire (burn timer), lava (instant respawn unless heat-resistant), wind (lateral force), steam (updraft), plus biome ambient particles and surface-specific audio.
- **Personal balls & Ball Hunt.** 12 equippable balls with distinct mass, friction, bounce, spin torque, trail and elemental resistance; 5 hidden "lost balls" per level unlock the collection. Inspired by Mighty Coconut's *Walkabout Mini Golf*, *Marble It Up! Ultra* and *Super Monkey Ball: Banana Rumble*.
- **Momentum controls.** Roll with force + rolling torque, jump, wall-bumper launch, **Spin Dash** (only charges while already rolling), and a 2-second **Rewind** assist. Rank S/A/B/C from par time, hunt collectibles and respawns.

## Game 02 — MOMENTUM: LOCAL TIME (brand new)

*"Time only moves wherever you shine a flashlight."*

- Voxel rigid-body structures greedy-meshed into compound Box3D bodies with a custom **local-time solver**: clusters in shadow are frozen kinematic colliders; clusters inside the flashlight cone wake with local clock λ ∈ [0,1], fall, collide and fracture.
- **Elemental phase reactions** happen only where time flows: fire burns wood and melts ice into water; snow and water cool lava into obsidian + steam; fire + water becomes steam. A structural bond/stress solver lets you weld, brace and collapse arrangements — *same atoms, different bond, different thing*.
- **Six instruments:** `1` Lumen (time + gentle lumen pressure), `2` Import (grab/place), `3` Bond (weld), `4` Pulse (impulse), `5` Scan (per-slot residual ledger), `6` Phase (invert time into shadow). `SPACE` global freeze.
- **12 crafted surveys** plus a **Procedural Ruin Sandbox** with seeded destructible towers, and BITS / ACTIONS budgets that are never summed.

---

## Run locally

```bash
npm install
npm run dev       # http://127.0.0.1:5173
npm run build     # produces ./dist
npm run preview   # http://127.0.0.1:4173
npm run test:levels
```

Desktop controls: `WASD`/arrows roll, `SPACE` jump, `SHIFT` spin dash, `Z` rewind, mouse look (click to lock), `LMB` primary beam, `1-6` instruments, `R` restart, `ESC` hub.
PICO VR: trigger = primary/beam/jump, grip = spin dash, thumbsticks = roll/aim, **hold both grips 1s = exit to hub**; the HUD is rendered both as a desktop canvas overlay and as an in-world plane during WebXR sessions.

## PICO deployment

A signed, verified, offline WebXR APK is available on the [GitHub Releases](https://github.com/IsaiahN/Momentum-PICO/releases/latest) page (`com.orbanox.momentum`, ~9.7 MiB). It bundles the entire game including Box3D WASM and all CC0 music; on PICO OS 6 the system WebView provides `immersive-vr` WebXR. Rebuild with `node android/build-apk.mjs` (see [android/README.md](android/README.md)). See [PICO_BUILD.md](PICO_BUILD.md) for PICO OS 6 Web App Runtime, PICO CLI emulator workflow, and Devpost submission instructions.

## AI-assisted disclosure

Built with OpenCode using frontier AI coding agents (Claude-class models), alongside the PICO CLI/WebXR documentation, `box3d-wasm` API verification in Node, and real-Chrome playtesting. Research inputs: the official Momentum Meta store description, Devpost rules, PICO Developer site, r/accelerate local-time flashlight post, Erin Catto's Box3D, Mighty Coconut / Marble It Up! / Banana Rumble mechanics, and the Tether figures for system design.

## CC0 / Public-Domain Music

Bundled from [nullrights.com](https://nullrights.com/) — every recording is dedicated to the public domain under **CC0 1.0** (use anywhere, no attribution required; credits included anyway in `public/music/CREDITS.json`). Tracks are downloaded locally so the game works offline on PICO. Use the **Music Genre** selector in the hub to filter by `Chiptune`, `Ambient`, `Electronic` or `Dungeon Synth` (or `All (context mix)` for automatic per-mode playlists: Arcade/Blitz = energetic chiptune & dark electronic, Local Time = ambient & dungeon synth, Hub = relaxing ambient), adjust volume, or skip tracks.

| File | Title | Artist | Genre | Source |
|---|---|---|---|---|
| `komiku-skate.ogg` | Komiku - 04 - Skate | Komiku | Chiptune | [CC0](https://nullrights.com/download/8f9nkvi38l) |
| `slime-hero.ogg` | Slime Hero | Louswan | Chiptune | [CC0](https://nullrights.com/download/qbj6udd0ny) |
| `sky.mp3` | Sky | Guy G. Gamerson | Chiptune | [CC0](https://nullrights.com/download/893h6rozj1) |
| `sabotage.mp3` | sabotage | Tsorthan Grove | Electronic | [CC0](https://nullrights.com/download/v9x56ty5uf) |
| `alone-with-the-stars.mp3` | Alone with the Stars | Tsorthan Grove | Ambient | [CC0](https://nullrights.com/download/oh09xc9njp) |
| `neon-sky.mp3` | Neon Sky | Tsorthan Grove | Ambient | [CC0](https://nullrights.com/download/eyojq2436g) |
| `somethings-change.mp3` | somethings change | Tsorthan Grove | Ambient | [CC0](https://nullrights.com/download/retmdudaw8) |
| `wehavetimew.mp3` | WeHaveTimeW | KiluaBoy | Dungeon Synth | [CC0](https://nullrights.com/download/m6drmvzf8p) |
| `bit-dungeon-loop.mp3` | bit dungeon loop | Tsorthan Grove | Dungeon Synth | [CC0](https://nullrights.com/download/8kescb9pkb) |

Nullrights genre filters used: `?genreAuto=Electronic&duration=u1&instrumental=1&bpm=veryfast`, `?subgenre=Chiptune&instrumental=1&duration=u1`, `?subgenre=Ambient&instrumental=1&duration=1-3`, `?subgenre=Dungeon+Synth&instrumental=1`. Sound effects and all textures/icons are procedurally generated by this repository.

## License

MIT — see [LICENSE](LICENSE). Box3D is Copyright (c) Erin Catto, MIT; its upstream license ships with the `box3d-wasm` package. Music is CC0 1.0 as documented above.
