import { RNG, dailySeed } from '../../core/rng.js';
import { BIOMES, TILE, validateSpec } from './levels.js';

/** Procedural Blitz / Arcade mode — fresh computational stages, modifiers, streaks. */
export const BLITZ_DECK = [
  { id: 'standard',    name: 'PURE MOMENTUM',   desc: 'No modifiers. Clean line, fast time.', gravityMul: 1, ballScale: 1, forceMul: 1, scoreMul: 1 },
  { id: 'lowgrav',     name: 'LOW GRAVITY',     desc: 'Longer arcs, floatier jumps.',        gravityMul: 0.55, ballScale: 1, forceMul: 1.05, scoreMul: 1.15 },
  { id: 'highgrav',    name: 'HIGH GRAVITY',    desc: 'Heavy ball, razor-sharp landings.',   gravityMul: 1.45, ballScale: 1.15, forceMul: 1.1, scoreMul: 1.2 },
  { id: 'miniball',    name: 'MINI BALL',       desc: 'Tiny marble, slips through gaps.',    gravityMul: 1, ballScale: 0.68, forceMul: 0.85, scoreMul: 1.3 },
  { id: 'giantball',   name: 'GIANT BALL',      desc: 'Big momentum, wide clearance.',       gravityMul: 1.1, ballScale: 1.42, forceMul: 1.25, scoreMul: 1.25 },
  { id: 'firestorm',   name: 'FIRESTORM',       desc: 'Fire and lava multiply along the edges.', gravityMul: 1, ballScale: 1, forceMul: 1.1, scoreMul: 1.4, forceElements: ['fire', 'lava'] },
  { id: 'blizzard',    name: 'BLIZZARD',        desc: 'Snow and ice make every turn a slide.', gravityMul: 1, ballScale: 1, forceMul: 1, scoreMul: 1.35, forceElements: ['snow', 'ice'] },
  { id: 'overdrive',   name: 'OVERDRIVE',       desc: 'Boost force +30%, tighter pillars.',   gravityMul: 1, ballScale: 1, forceMul: 1.3, scoreMul: 1.35 },
  { id: 'timewarp',    name: 'TIME WARP',       desc: 'World runs at 70% speed.',             gravityMul: 1, ballScale: 1, forceMul: 1, scoreMul: 1.25, timeScale: 0.7 },
  { id: 'goldrush',    name: 'GOLD RUSH',       desc: 'Double hunt marbles, double bonus.',   gravityMul: 1, ballScale: 1, forceMul: 1, scoreMul: 1.3, extraHunt: 5 },
];

export function generateBlitz(seed = dailySeed(), stage = 1, opts = {}) {
  const r = new RNG(`blitz-${seed}-${stage}-${opts.daily ? 'daily' : 'endless'}`);
  const biome = opts.biome ? BIOMES.find(b => b.id === opts.biome) || BIOMES[0] : r.pick(BIOMES);
  const modifier = opts.modifier ? BLITZ_DECK.find(m => m.id === opts.modifier) || BLITZ_DECK[0] : r.pick(BLITZ_DECK);
  const diff = Math.min(1, (stage - 1) / 25);
  const length = Math.round(24 + diff * 30 + r.int(0, 6));
  const width = r.chance(0.35 + diff * 0.35) ? 3 : 5;
  const halfW = Math.floor(width / 2);

  // Guaranteed safe corridor — identical invariant to campaign levels.
  const corridor = new Array(length).fill(0);
  let cx = 0;
  for (let z = 1; z < length; z++) {
    if (r.chance(0.22 + diff * 0.16)) cx = Math.max(-halfW, Math.min(halfW, cx + (r.chance(0.5) ? -1 : 1)));
    corridor[z] = cx;
  }

  const pool = modifier.forceElements ? [...new Set([...biome.elements, ...modifier.forceElements])] : biome.elements;
  const tiles = [];
  for (let z = 0; z < length; z++) {
    for (let x = -halfW; x <= halfW; x++) {
      let element = biome.ground;
      if (x === corridor[z]) {
        if (r.chance(0.32)) element = r.pick(pool.filter(e => e !== 'lava'));
      } else if (r.chance(0.35 + diff * 0.3)) {
        element = r.pick(pool);
      }
      tiles.push({ x, z, element });
    }
  }

  const gaps = [];
  const gapCount = Math.round(1 + diff * 4);
  for (let i = 0; i < gapCount; i++) {
    const z = r.int(7, length - 5);
    if (corridor[z - 1] !== corridor[z] || corridor[z] !== corridor[z + 1]) continue;
    for (const t of tiles) if (t.z === z && t.x !== corridor[z]) t.gap = true;
    tiles.find(t => t.z === z - 1 && t.x === corridor[z]).bounce = true;
    gaps.push({ x: corridor[z], z });
  }

  const pillars = [];
  const pillarCount = Math.round(5 + diff * 14);
  for (let i = 0; i < pillarCount; i++) {
    const z = r.int(4, length - 3);
    const x = r.int(-halfW, halfW);
    if (x === corridor[z]) continue;
    const moving = r.chance(0.20 + diff * 0.32);
    pillars.push({ x, z, kind: moving ? 'moving' : 'pillar', amp: moving ? r.range(0.6, 2.1) : 0, speed: moving ? r.range(0.8, 2.2) : 0, phase: r.range(0, 6.28), height: r.range(1.8, 3.0) });
  }

  const sweepers = [];
  for (let i = 0; i < Math.floor(diff * 4); i++) {
    sweepers.push({ x: 0, z: r.int(9, length - 5), length: width * TILE * 0.42, speed: r.range(0.6, 1.5) * (r.chance(.5) ? 1 : -1), phase: r.range(0, 6.28) });
  }

  const hunt = [];
  const huntCount = 4 + (modifier.extraHunt || 0);
  for (let i = 0; i < huntCount; i++) {
    const z = Math.min(length - 3, 5 + i * Math.floor((length - 8) / huntCount));
    hunt.push({ id: `B${seed}-${stage}-H${i + 1}`, x: r.int(-halfW, halfW), z, y: r.chance(0.35) ? 1.7 : 0.9 });
  }

  const spec = {
    id: `blitz-${seed}-${stage}`,
    stage, seed,
    name: `${biome.name} · ${modifier.name}`,
    biome: biome.id, biomeName: biome.name,
    modifier, daily: !!opts.daily,
    length, width, halfW, corridor,
    tiles: tiles.filter(t => !t.gap),
    pillars, sweepers, gaps,
    checkpoints: [{ x: corridor[Math.floor(length / 2)], z: Math.floor(length / 2) }],
    bumpers: tiles.filter(t => t.bounce).map(t => ({ x: t.x, z: t.z })),
    hunt,
    parTime: Math.round(length * 1.15),
    mode: 'blitz',
  };
  const errors = validateSpec(spec);
  if (errors.length) console.warn('[Blitz] spec validation:', errors);
  return spec;
}

export function blitzScore(spec, { time, huntFound = 0, deaths = 0, combo = 0 }) {
  const timeBonus = Math.max(0, Math.round((spec.parTime - time) * 35));
  const huntBonus = huntFound * 250;
  const base = 1000 + spec.stage * 150 + timeBonus + huntBonus + combo * 100;
  const deathPenalty = Math.max(0.35, 1 - deaths * 0.15);
  return Math.round(base * deathPenalty * (spec.modifier?.scoreMul || 1));
}

export function rankFor(time, par, huntFound, huntTotal, deaths) {
  const huntRatio = huntTotal ? huntFound / huntTotal : 1;
  const t = time / par;
  if (t <= 0.75 && huntRatio >= 0.6 && deaths === 0) return 'S';
  if (t <= 0.95 && huntRatio >= 0.4 && deaths <= 1) return 'A';
  if (t <= 1.3 && deaths <= 2) return 'B';
  return 'C';
}
