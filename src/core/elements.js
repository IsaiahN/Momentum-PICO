/**
 * Elemental physics rules shared by Momentum: Arcade and Momentum: Local Time.
 * Each element has real mechanical consequences (friction, force, phase change,
 * damage) rather than just a colour swap.
 */

export const ELEMENTS = {
  stone:    { label: 'STONE',    color: 0xd9d2c5, rough: 0.88, metal: 0.02, friction: 0.78, restitution: 0.12, density: 1.6, strength: 95, density3d: 1.6 },
  snow:     { label: 'SNOW',     color: 0xf2f7ff, rough: 0.95, metal: 0.00, friction: 0.30, restitution: 0.02, density: 0.35, strength: 12, density3d: 0.35 },
  ice:      { label: 'ICE',      color: 0x9ad9f5, rough: 0.12, metal: 0.04, friction: 0.02, restitution: 0.14, density: 0.9, strength: 28, density3d: 0.9 },
  fire:     { label: 'FIRE',     color: 0xff7b2e, rough: 0.40, metal: 0.00, friction: 0.50, restitution: 0.05, density: 0.12, strength: 5,  density3d: 0.12 },
  lava:     { label: 'LAVA',     color: 0xff3b18, rough: 0.35, metal: 0.00, friction: 0.60, restitution: 0.02, density: 2.2, strength: 8,  density3d: 2.2 },
  water:    { label: 'WATER',    color: 0x2b9fd6, rough: 0.08, metal: 0.05, friction: 0.06, restitution: 0.02, density: 1.0, strength: 4,  density3d: 1.0 },
  wind:     { label: 'WIND',     color: 0xbfe8f0, rough: 1.00, metal: 0.00, friction: 0.00, restitution: 0.00, density: 0.01, strength: 1, density3d: 0.01 },
  steam:    { label: 'STEAM',    color: 0xdde9ef, rough: 1.00, metal: 0.00, friction: 0.00, restitution: 0.00, density: 0.05, strength: 1, density3d: 0.05 },
  wood:     { label: 'CEDAR',    color: 0xb78552, rough: 0.80, metal: 0.00, friction: 0.68, restitution: 0.10, density: 0.65, strength: 26, density3d: 0.65 },
  metal:    { label: 'BRASS',    color: 0xd9ad66, rough: 0.30, metal: 0.82, friction: 0.42, restitution: 0.34, density: 2.1, strength: 110,density3d: 2.1 },
  glass:    { label: 'GLASS',    color: 0x7bc2e8, rough: 0.14, metal: 0.10, friction: 0.16, restitution: 0.20, density: 0.8, strength: 14, density3d: 0.8 },
  obsidian: { label: 'OBSIDIAN', color: 0x33293d, rough: 0.22, metal: 0.12, friction: 0.24, restitution: 0.18, density: 2.0, strength: 105,density3d: 2.0 },
  marble:   { label: 'MARBLE',   color: 0xe7f1f7, rough: 0.32, metal: 0.06, friction: 0.45, restitution: 0.30, density: 1.35,strength: 70, density3d: 1.35 },
  terracotta:{ label: 'TERRACOTTA', color: 0xc26b4d, rough: 0.82, metal: 0.0, friction: 0.72, restitution: 0.10, density: 1.25,strength: 58, density3d: 1.25 },
  cobalt:   { label: 'COBALT',   color: 0x3e72b4, rough: 0.35, metal: 0.08, friction: 0.55, restitution: 0.22, density: 1.1, strength: 36, density3d: 1.1 },
  slate:    { label: 'SLATE',    color: 0x4a5a6b, rough: 0.90, metal: 0.04, friction: 0.74, restitution: 0.08, density: 1.6, strength: 80, density3d: 1.6 },
  crimson:  { label: 'GROUND RED', color: 0xe3382f, rough: 0.42, metal: 0.12, friction: 0.60, restitution: 0.22, density: 1.2, strength: 95, density3d: 1.2 },
};

/** Elemental affinity of a personal ball — reduces or amplifies an element's effect. */
export const RESIST = {
  normal: {},
  ember:  { fire: 0.15, lava: 0.35 },
  glacier:{ ice: 0.10, snow: 0.10, water: 0.15 },
  solar:  { fire: 0.40, lava: 0.60, steam: 0.40 },
  tidal:  { water: 0.25, steam: 0.30 },
  chrono: { fire: 0.50, lava: 0.50, ice: 0.50 },
};

/**
 * Phase transitions for voxel-cell contact (used in Local Time when both cells are lit).
 * Returns { a, b, fx } or null. Effects travel; physical substances do not.
 */
export function reactCells(a, b) {
  const pair = [a, b].sort().join('+');
  switch (pair) {
    case 'fire+wood': return { a: 'fire', b: 'fire', fx: 'burn' };
    case 'fire+ice': return { a: 'water', b: 'water', fx: 'melt' };
    case 'fire+snow': return { a: 'water', b: 'steam', fx: 'melt' };
    case 'fire+water': return { a: 'steam', b: 'steam', fx: 'quench' };
    case 'lava+ice': return { a: 'obsidian', b: 'water', fx: 'cool' };
    case 'lava+snow': return { a: 'obsidian', b: 'steam', fx: 'cool' };
    case 'lava+water': return { a: 'obsidian', b: 'steam', fx: 'cool' };
    case 'lava+wood': return { a: 'lava', b: 'fire', fx: 'ignite' };
    case 'snow+water': return { a: 'ice', b: 'ice', fx: 'freeze' };
    case 'ice+water': return { a: 'ice', b: 'ice', fx: 'freeze' };
    default: return null;
  }
}

/** Arcade-mode surface modifier: friction multiplier, force vector, hazard flag. */
export function surfaceEffect(element, dt = 1 / 60) {
  switch (element) {
    case 'snow':   return { frictionMul: 0.45, drag: 0.10, force: { x: 0, y: 0, z: 0 }, hazard: null };
    case 'ice':    return { frictionMul: 0.08, drag: 0.02, force: { x: 0, y: 0, z: 0 }, hazard: null };
    case 'water':  return { frictionMul: 0.30, drag: 0.55, force: { x: 0, y: 3.2, z: 0 }, hazard: null };
    case 'fire':   return { frictionMul: 1.00, drag: 0.04, force: { x: 0, y: 1.1, z: 0 }, hazard: 'burn' };
    case 'lava':   return { frictionMul: 1.00, drag: 0.30, force: { x: 0, y: 0, z: 0 }, hazard: 'lava' };
    case 'wind':   return { frictionMul: 1.00, drag: 0.00, force: { x: 14, y: 0.5, z: 0 }, hazard: null };
    case 'steam':  return { frictionMul: 1.00, drag: 0.05, force: { x: 0, y: 22, z: 0 }, hazard: null };
    default:       return { frictionMul: 1.00, drag: 0.04, force: { x: 0, y: 0, z: 0 }, hazard: null };
  }
}
