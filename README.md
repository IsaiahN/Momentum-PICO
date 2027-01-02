# Momentum

It's the fast-paced puzzle game that tests your timing and your skill! Spin and bounce through challenging levels while evading perilous pillars. Can you master your momentum?

That's the copy from the original Momentum page on Meta Quest. I built that game in 2020 with Orbanox Games for Oculus Go. It was never on PICO before. It had 8 levels, a rolling ball, wall bounces, and pillars you had to read before you committed. This is a new build for PICO OS 6, and it gives the game room to grow.

There are two games here. Both run on Three.js and Box3D by Erin Catto, with a custom solver for local time, bonds, and elemental reactions. Everything is bundled in one offline APK. The 9 music tracks are public domain under CC0 from nullrights.com, with a genre filter in the hub, so there's no copyrighted music in the build or the demo.

![Momentum: Arcadia Dash rolling down the Sky Causeway](assets/screenshots/arcade-sky-causeway.jpg)

The classic corridor comes from the original game's textures. The blue cloudstone floor, charcoal pillars, cyan arches, dry-brush wordmark, and faceted cyan marble are all rebuilt from the 2020 Unity project.

## Screenshots

Sky Causeway, the original blue cloudstone corridor:

![Sky Causeway](assets/screenshots/arcade-sky-causeway.jpg)

Ember Pass, with fire and lava tiles:

![Ember Pass](assets/screenshots/arcade-ember-foundry.jpg)

Glacier Run, snow and ice:

![Glacier Run](assets/screenshots/arcade-glacier-run.jpg)

A Blitz stage with the Firestorm modifier:

![Blitz Firestorm](assets/screenshots/arcade-blitz-firestorm.jpg)

Local Time, where time moves only inside the light:

![Local Time First Light](assets/screenshots/local-time-first-light.jpg)

Local Time, melting an ice dam:

![Local Time Ice Dam](assets/screenshots/local-time-ice-dam.jpg)

The hub, with both games and the CC0 music filter:

![Hub](assets/screenshots/hub.jpg)

Ball Garage, with the 12 personal balls:

![Ball Garage](assets/screenshots/ball-garage.jpg)

## Momentum: Arcade

This is the port of IsaiahN/Momentum-VR-Game, expanded from 8 levels to 300. The first 8 keep the original pacing. Levels 9 through 300 move across 10 biomes, with moving pillars, rotating sweepers, bounce walls, gaps, checkpoints, and par times. Every level has a validated safe corridor.

Blitz mode generates a fresh course every time you press play. There's a daily seed, an endless run, and a 10-card modifier deck (Low Gravity, High Gravity, Mini Ball, Giant Ball, Firestorm, Blizzard, Overdrive, Time Warp, Gold Rush, and Pure Momentum).

The elements change how the ball handles. Snow sprays and slows you, ice is close to frictionless, water adds drag and lift, fire burns if you stay in it, lava ends the run, wind pushes sideways, and steam lifts you up. Sound effects are generated per surface so you can hear what you're rolling on.

You can pick from 12 personal balls. Each has its own weight, friction, bounce, spin, trail, and elemental resistance, which usually shows up right away in how it rolls. There are 5 hidden lost balls per level, and finding them unlocks the rest. Spin dash extends the speed you already have, and Z rewinds a couple of seconds. Ranks run from S to C based on par time, lost balls, and respawns.

## Momentum: Local Time

Time only moves where you shine the flashlight. Point it at a stack of voxels and that stack wakes up. It falls, it hits, it breaks, and it reacts. Everything outside the beam stays frozen, right where you left it.

Voxel structures are meshed into Box3D compound rigid bodies. Lit clusters run on a local clock from 0 to 1. Frozen clusters stay as immovable colliders. Fire burns wood and melts ice into water. Snow and water cool lava into obsidian and steam. Fire and water make steam. Reactions only happen where time is moving.

There are 6 instruments. Press 1 for Lumen, 2 to Import or grab a cluster, 3 to Bond two clusters, 4 to Pulse, 5 to Scan the per-slot residuals, and 6 to Phase, which inverts time into the shadow. Space freezes the whole room. BITS and ACTIONS are kept separate, as two different budgets. There are 12 crafted surveys and a Procedural Ruin sandbox with seeded destructible towers.

## Play in the browser

There's a playable web build at https://isaiahn.github.io/Momentum-PICO/ . It runs from the `gh-pages` branch and syncs from `main` on every push through `.github/workflows/pages.yml`.

## Run it locally

npm install
npm run dev
npm run build
npm run preview
npm run test:levels

The dev server runs at http://127.0.0.1:5173 and the preview server at http://127.0.0.1:4173.

Desktop controls: WASD or arrows to roll, Space to jump, Shift to spin dash, Z to rewind, mouse look with click to lock, left click for the primary action, 1 through 6 for instruments, R to restart, Escape for the hub.

PICO VR controls: trigger for primary, beam, or jump, grip for spin dash, thumbsticks to roll and aim, and hold both grips for a second to go back to the hub. The HUD shows up on your desktop screen and as a small plane in front of you in VR.

There's also an AUTO DEMO button in the hub. Press it and the game runs through a 110 second scripted tour of both games, so recording the demo video on a headset or emulator is one button press. Escape or holding both grips stops the tour.

## PICO deployment

A signed, verified, offline WebXR APK is on the GitHub Releases page at https://github.com/IsaiahN/Momentum-PICO/releases/latest. It bundles the whole game, including Box3D WASM and all CC0 music. On PICO OS 6 the system WebView provides immersive-vr WebXR. Rebuild it with node android/build-apk.mjs, as described in android/README.md. PICO_BUILD.md covers the Web App Runtime, the PICO CLI emulator workflow, and the Devpost checklist.

## CC0 music

All 9 tracks in public/music/ are CC0 1.0 from nullrights.com. Every recording there is dedicated to the public domain, so you can use it anywhere without attribution. Credits are still included in public/music/CREDITS.json along with the source and genre filter URLs. The hub lets you filter by Chiptune, Ambient, Electronic, or Dungeon Synth, or leave it on the context mix that picks per game.

## Built with AI

I used OpenCode with frontier AI coding agents (Claude-class models), alongside the PICO CLI and the official WebXR docs. The agents wrote the rendering and physics code, the level generators, the procedural textures and sound effects, and the APK wrapper. I checked the Box3D API in Node, ran level and reaction checks, and played both games in Chrome while watching for console errors.

## License

MIT, see LICENSE. Box3D is by Erin Catto, MIT, and its upstream license ships with the box3d-wasm package. The music is CC0 1.0 as listed above.
