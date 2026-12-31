import { RNG } from '../../core/rng.js';

export const TILE = 2.4;

export const BIOMES = [
  { id: 'causeway', name: 'SUNLIT CAUSEWAY', sky: ['#1c3d68', '#f4c88a', '#e9a367'], fog: 0xe9c79a, ground: 'marble', wall: 'terracotta', elements: ['stone', 'marble', 'terracotta'], hazards: [] },
  { id: 'glacier', name: 'GLACIER RUN', sky: ['#0e2848', '#a9dcf2', '#dff4ff'], fog: 0xcbe9f6, ground: 'snow', wall: 'ice', elements: ['snow', 'ice', 'water'], hazards: ['ice', 'water'] },
  { id: 'foundry', name: 'EMBER FOUNDRY', sky: ['#1b0b12', '#8f321e', '#f0843c'], fog: 0x6b291d, ground: 'slate', wall: 'metal', elements: ['fire', 'lava', 'metal'], hazards: ['fire', 'lava'] },
  { id: 'ashfall', name: 'ASHFALL RIDGE', sky: ['#161922', '#575e68', '#9aa2a8'], fog: 0x6c727a, ground: 'slate', wall: 'obsidian', elements: ['steam', 'obsidian', 'fire'], hazards: ['fire', 'steam'] },
  { id: 'tidal', name: 'TIDAL BASIN', sky: ['#0b3348', '#57b8cf', '#c4eff2'], fog: 0x80c7d5, ground: 'stone', wall: 'marble', elements: ['water', 'wind', 'ice'], hazards: ['water', 'wind'] },
  { id: 'crystal', name: 'CRYSTAL SPIRE', sky: ['#141a3c', '#6c79c7', '#c7b7f0'], fog: 0x8e96d6, ground: 'marble', wall: 'glass', elements: ['glass', 'ice', 'steam'], hazards: ['ice', 'steam'] },
  { id: 'nebula', name: 'NEBULA DECK', sky: ['#08091e', '#342a68', '#7658b5'], fog: 0x352d61, ground: 'slate', wall: 'cobalt', elements: ['cobalt', 'wind', 'steam'], hazards: ['wind'] },
  { id: 'magma', name: 'MAGMA CORE', sky: ['#1a0406', '#8b170d', '#ff5a24'], fog: 0x52110c, ground: 'obsidian', wall: 'stone', elements: ['lava', 'fire', 'obsidian'], hazards: ['lava', 'fire'] },
  { id: 'frost', name: 'FROSTBOUND VAULT', sky: ['#081b36', '#3c7aa8', '#c4e8ff'], fog: 0x7fb0d4, ground: 'ice', wall: 'snow', elements: ['snow', 'ice', 'wind'], hazards: ['ice', 'wind'] },
  { id: 'crown', name: 'SOLSTICE CROWN', sky: ['#150b30', '#d1567b', '#ffd07a'], fog: 0x9a5c7a, ground: 'marble', wall: 'metal', elements: ['stone', 'snow', 'ice', 'fire', 'lava', 'water', 'wind', 'steam'], hazards: ['snow', 'ice', 'fire', 'lava', 'water', 'wind', 'steam'] },
];

const PREFIX = ['SOLAR', 'GLASS', 'SILENT', 'VELVET', 'IRON', 'GOLDEN', 'FROST', 'EMBER', 'TIDAL', 'PRISM', 'STATIC', 'LUNAR', 'CRIMSON', 'AZURE', 'HOLLOW', 'RADIANT'];
const NOUN = ['PASS', 'SPIRAL', 'CAUSEWAY', 'GAUNTLET', 'RUN', 'DRIFT', 'BRIDGE', 'VAULT', 'CROWN', 'SPINE', 'COURSE', 'DESCENT', 'MARCH', 'ORBIT', 'LABYRINTH', 'SPRINT'];

const ORIGINAL_LEVELS = [
  { name: 'FIRST ROLL',     length: 22, width: 5, pillars: 3,  moving: 0, sweepers: 0, gaps: 0, bounce: 1, elements: [], biome: 0 },
  { name: 'PILLAR WALTZ',   length: 26, width: 5, pillars: 7,  moving: 0, sweepers: 0, gaps: 0, bounce: 2, elements: [], biome: 0 },
  { name: 'THE NARROWS',    length: 30, width: 3, pillars: 10, moving: 0, sweepers: 0, gaps: 0, bounce: 2, elements: [], biome: 0 },
  { name: 'SKYBRIDGE',      length: 34, width: 5, pillars: 8,  moving: 0, sweepers: 0, gaps: 3, bounce: 4, elements: [], biome: 0 },
  { name: 'SPIN CYCLE',     length: 38, width: 5, pillars: 10, moving: 4, sweepers: 2, gaps: 2, bounce: 3, elements: [], biome: 0 },
  { name: 'EMBER PASS',     length: 42, width: 5, pillars: 12, moving: 4, sweepers: 2, gaps: 2, bounce: 3, elements: ['fire', 'lava'], biome: 2 },
  { name: 'GLACIER RUN',    length: 44, width: 5, pillars: 12, moving: 5, sweepers: 3, gaps: 3, bounce: 4, elements: ['snow', 'ice', 'wind'], biome: 1 },
  { name: 'MOMENTUM CROWN', length: 50, width: 5, pillars: 16, moving: 6, sweepers: 4, gaps: 4, bounce: 5, elements: ['fire', 'lava', 'snow', 'ice', 'water', 'wind'], biome: 9 },
];

export function biomeForLevel(n) {
  if (n <= 8) return BIOMES[ORIGINAL_LEVELS[n - 1].biome];
  const index = Math.min(BIOMES.length - 1, Math.floor((n - 9) / 30));
  return BIOMES[index];
}

export function levelName(n) {
  if (n <= 8) return ORIGINAL_LEVELS[n - 1].name;
  const r = new RNG(n * 7919 + 31);
  return `${r.pick(PREFIX)} ${r.pick(NOUN)}`;
}

/**
 * Deterministically build the full structural spec of a campaign level (1..300).
 * Solvability invariant: a 1-tile-wide SAFE CORRIDOR is carved first from z=0 to
 * z=length-1; lethal pillars/hazards are only ever placed OUTSIDE that corridor,
 * and a gap in the corridor is always preceded by a bounce pad and never wider
 * than one tile.
 */
export function getLevelSpec(n) {
  const level = Math.max(1, Math.min(300, Math.floor(n)));
  const r = new RNG(`momentum-level-${level}`);
  const biome = biomeForLevel(level);
  const diff = Math.min(1, (level - 1) / 299);
  const orig = level <= 8 ? ORIGINAL_LEVELS[level - 1] : null;

  const length = orig ? orig.length : Math.round(34 + diff * 46 + r.range(-4, 6));
  const width = orig ? orig.width : (r.chance(0.25 + diff * 0.35) ? 3 : 5);
  const halfW = Math.floor(width / 2);

  // 1. Carve the guaranteed safe corridor (a walkable spine through all rows).
  const corridor = new Array(length).fill(0);
  let cx = 0;
  for (let z = 1; z < length; z++) {
    if (r.chance(0.18 + diff * 0.14)) cx = Math.max(-halfW, Math.min(halfW, cx + (r.chance(0.5) ? -1 : 1)));
    corridor[z] = cx;
  }

  // 2. Tiles with element assignments.
  const tiles = [];
  const elementPool = orig ? orig.elements : (r.chance(0.45 + diff * 0.35) ? biome.elements : []);
  for (let z = 0; z < length; z++) {
    for (let x = -halfW; x <= halfW; x++) {
      let element = biome.ground;
      // Safe corridor never receives an instantly lethal tile.
      if (x === corridor[z]) {
        if (elementPool.length && r.chance(0.35)) element = r.pick(elementPool.filter(e => e !== 'lava'));
      } else if (elementPool.length && r.chance(0.30 + diff * 0.30)) {
        element = r.pick(elementPool);
      }
      tiles.push({ x, z, element });
    }
  }

  // 3. Gaps: only on rows where corridor is straight before & after, preceded by a bounce pad.
  const gaps = [];
  const gapCount = orig ? orig.gaps : Math.round(1 + diff * 5 + r.int(0, 1));
  for (let i = 0; i < gapCount; i++) {
    const z = r.int(8, length - 6);
    if (corridor[z - 1] !== corridor[z] || corridor[z] !== corridor[z + 1]) continue;
    const x = corridor[z];
    // Remove non-corridor tiles on that row to make a narrow jump
    for (let tx = -halfW; tx <= halfW; tx++) {
      if (tx === x) continue;
      const t = tiles.find(t => t.x === tx && t.z === z);
      if (t) t.gap = true;
    }
    // Bounce pad on row z-1 in corridor
    const pad = tiles.find(t => t.x === x && t.z === z - 1);
    if (pad) pad.bounce = true;
    gaps.push({ x, z, padZ: z - 1 });
  }

  // 4. Pillars (perilous pillars from the original game). None on corridor[x].
  const pillars = [];
  const pillarCount = orig ? orig.pillars : Math.round(5 + diff * 18 + r.int(0, 4));
  for (let i = 0; i < pillarCount; i++) {
    const z = r.int(5, length - 3);
    const x = r.int(-halfW, halfW);
    if (x === corridor[z]) continue;
    const moving = (orig ? orig.moving : Math.round(diff * 7)) > 0 && r.chance(0.18 + diff * 0.30);
    pillars.push({
      x, z,
      kind: moving ? 'moving' : 'pillar',
      amp: moving ? r.range(0.6, Math.min(2.4, halfW * TILE * 0.7)) : 0,
      speed: moving ? r.range(0.7, 1.6 + diff) : 0,
      phase: r.range(0, Math.PI * 2),
      height: r.range(1.8, 3.2),
    });
  }

  // 5. Rotating sweepers (appear from level 5 onward).
  const sweepers = [];
  const sweeperCount = orig ? orig.sweepers : Math.floor(diff * 5);
  for (let i = 0; i < sweeperCount; i++) {
    const z = r.int(10, length - 5);
    sweepers.push({ x: 0, z, length: width * TILE * 0.44, speed: r.range(0.5, 1.1 + diff) * (r.chance(.5) ? 1 : -1), phase: r.range(0, 6.28) });
  }

  // 6. Checkpoints, bumpers, ball-hunt marbles.
  const checkpoints = [];
  for (let z = 14; z < length - 6; z += 14) checkpoints.push({ x: corridor[z], z });
  const bumpers = [];
  for (let i = 0; i < (orig ? orig.bounce : 2 + Math.round(diff * 4)); i++) {
    const z = r.int(4, length - 4);
    bumpers.push({ x: corridor[z], z });
  }
  const hunt = [];
  for (let i = 0; i < 5; i++) {
    const z = Math.min(length - 3, 6 + i * Math.floor((length - 10) / 5));
    const x = r.int(-halfW, halfW);
    hunt.push({ id: `L${level}-H${i + 1}`, x, z, y: r.chance(0.3) ? 1.8 : 0.9 });
  }

  return {
    id: level,
    name: levelName(level),
    biome: biome.id,
    biomeName: biome.name,
    length, width, halfW,
    corridor,
    tiles: tiles.filter(t => !t.gap),
    pillars, sweepers, checkpoints, bumpers, hunt,
    parTime: Math.round(length * 1.4 + pillarCount * 0.5),
    difficulty: Math.round(diff * 100),
    seed: `momentum-level-${level}`,
    mode: 'campaign',
  };
}

/** Fast structural validation used by scripts/verify-levels.mjs and Blitz generator. */
export function validateSpec(spec) {
  const errors = [];
  const { length, halfW, corridor, tiles, pillars } = spec;
  if (!Number.isFinite(length) || length < 12) errors.push('bad length');
  for (let z = 0; z < length; z++) {
    const x = corridor[z];
    if (!Number.isInteger(x) || x < -halfW || x > halfW) errors.push(`corridor out of bounds at ${z}`);
    const tile = tiles.find(t => t.x === x && t.z === z);
    if (!tile) errors.push(`no corridor tile at ${z}`);
    if (tile && tile.element === 'lava') errors.push(`lethal corridor tile at ${z}`);
    for (const p of pillars) {
      if (p.z === z && p.kind === 'pillar' && p.x === x) errors.push(`pillar on corridor at ${z}`);
    }
  }
  return errors;
}
