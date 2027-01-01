/**
 * Personal ball collection — inspired by Walkabout Mini Golf's lost balls and
 * Marble It Up! Ultra's loadout: every ball changes feel, not just appearance.
 */
export const BALLS = [
  { id: 'classic',  name: 'CLASSIC CYAN',    color: 0x2fb8d6, accent: 0x123b56, mass: 1.00, friction: 0.62, restitution: 0.28, torque: 1.00, resist: {},                                   trail: 0x6ce8f5, unlock: 0,  desc: 'The faceted cyan marble from the original Momentum. Balanced spin and bounce.' },
  { id: 'cobalt',   name: 'COBALT SPIN',     color: 0x3e72b4, accent: 0xa8d8ff, mass: 0.92, friction: 0.50, restitution: 0.34, torque: 1.25, resist: { ice: 0.15 },                         trail: 0x6fbaff, unlock: 4,  desc: 'Extra torque for tight corners; grips ice better.' },
  { id: 'ember',    name: 'EMBER CORE',      color: 0xff6a2b, accent: 0xffd16b, mass: 1.05, friction: 0.66, restitution: 0.30, torque: 1.05, resist: { fire: 0.25, lava: 0.35 },           trail: 0xff8b3d, unlock: 8,  desc: 'Heat-resistant shell. Shrugs off fire and brief lava contact.' },
  { id: 'glacier',  name: 'GLACIER ORB',     color: 0x9ad9f5, accent: 0xffffff, mass: 0.96, friction: 0.34, restitution: 0.38, torque: 1.00, resist: { ice: 0.20, snow: 0.20 },            trail: 0xc9f2ff, unlock: 12, desc: 'Carves its own line across snow and ice.' },
  { id: 'gold',     name: 'GOLD RUSH',       color: 0xffc94d, accent: 0xfff2b0, mass: 1.35, friction: 0.58, restitution: 0.22, torque: 0.88, resist: {},                                   trail: 0xffdf7a, unlock: 18, desc: 'Heavy. Holds momentum through pillars; +10% hunt bonus.' },
  { id: 'obsidian', name: 'OBSIDIAN',        color: 0x33293d, accent: 0xb76dff, mass: 1.45, friction: 0.42, restitution: 0.42, torque: 0.92, resist: { lava: 0.20 },                        trail: 0x9c62e8, unlock: 24, desc: 'Volcanic glass: hard bounce, grounded weight.' },
  { id: 'solar',    name: 'SOLAR FLARE',     color: 0xffd84d, accent: 0xff5a24, mass: 0.85, friction: 0.48, restitution: 0.46, torque: 1.18, resist: { fire: 0.45, lava: 0.60, steam: .4 },trail: 0xffaa33, unlock: 32, desc: 'Forged in the Magma Core. Near-immune to fire and lava.' },
  { id: 'tidal',    name: 'TIDAL PEARL',     color: 0x59d2d0, accent: 0xe6ffff, mass: 0.88, friction: 0.30, restitution: 0.40, torque: 1.10, resist: { water: 0.30, steam: 0.30 },         trail: 0x7ce8e8, unlock: 40, desc: 'Glides through water with minimal drag.' },
  { id: 'feather',  name: 'FEATHER',         color: 0xf6f0e6, accent: 0xffc9e0, mass: 0.62, friction: 0.55, restitution: 0.52, torque: 1.35, resist: { wind: 0.25 },                        trail: 0xffe0ef, unlock: 48, desc: 'Feather-light and springy; launches far off bounce walls.' },
  { id: 'neon',     name: 'NEON PULSE',      color: 0x35f5b0, accent: 0xffffff, mass: 1.00, friction: 0.44, restitution: 0.36, torque: 1.22, resist: {},                                   trail: 0x35f5b0, unlock: 56, desc: 'High-response racing marble with a luminous trail.' },
  { id: 'titan',    name: 'TITAN',           color: 0x6c7482, accent: 0xd9ad66, mass: 1.75, friction: 0.74, restitution: 0.16, torque: 0.80, resist: { wind: 0.60, lava: 0.15 },          trail: 0xaab4c4, unlock: 64, desc: 'Unshakable in wind. Ploughs through everything.' },
  { id: 'chrono',   name: 'CHRONO SPHERE',   color: 0x8c7dff, accent: 0xffe9a8, mass: 1.00, friction: 0.52, restitution: 0.34, torque: 1.15, resist: { fire: 0.50, lava: 0.50, ice: 0.50 },trail: 0xb4a4ff, unlock: 72, desc: 'Master reward. Resists extremes; trails sparks of local time.' },
];

export function ballById(id) { return BALLS.find(b => b.id === id) || BALLS[0]; }

export function syncUnlocks(save) {
  const count = save.huntTotal;
  const newly = [];
  for (const b of BALLS) {
    if (count >= b.unlock && !save.data.unlockedBalls.includes(b.id)) {
      save.unlockBall(b.id);
      newly.push(b);
    }
  }
  return newly;
}
