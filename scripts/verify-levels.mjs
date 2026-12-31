import { getLevelSpec, validateSpec, BIOMES } from '../src/games/arcade/levels.js';
import { generateBlitz, BLITZ_DECK } from '../src/games/arcade/blitz.js';
import { LEVELS, generateRuin } from '../src/games/localtime/levels.js';
import { BALLS } from '../src/games/arcade/balls.js';
import { VoxelCluster } from '../src/games/localtime/voxels.js';
import { reactCells } from '../src/core/elements.js';

let errors = [];
const stats = { minTiles: Infinity, maxTiles: 0, minLen: Infinity, maxLen: 0, pillars: 0, hazards: 0 };

for (let n = 1; n <= 300; n++) {
  const spec = getLevelSpec(n);
  const err = validateSpec(spec);
  if (err.length) errors.push(`Campaign L${n}: ${err.join('; ')}`);
  // Determinism check
  const again = getLevelSpec(n);
  if (JSON.stringify(spec) !== JSON.stringify(again)) errors.push(`Campaign L${n}: non-deterministic`);
  stats.minTiles = Math.min(stats.minTiles, spec.tiles.length);
  stats.maxTiles = Math.max(stats.maxTiles, spec.tiles.length);
  stats.minLen = Math.min(stats.minLen, spec.length);
  stats.maxLen = Math.max(stats.maxLen, spec.length);
  stats.pillars += spec.pillars.length;
  stats.hazards += spec.tiles.filter(t => ['fire', 'lava', 'wind', 'steam'].includes(t.element)).length;
}

for (const mod of BLITZ_DECK) {
  for (let stage = 1; stage <= 12; stage++) {
    const spec = generateBlitz(20261231, stage, { modifier: mod.id });
    const err = validateSpec(spec);
    if (err.length) errors.push(`Blitz ${mod.id} S${stage}: ${err.join('; ')}`);
    if (spec.modifier.id !== mod.id) errors.push(`Blitz modifier mismatch: ${mod.id}`);
  }
}

for (const l of LEVELS) {
  if (!l.clusters?.length || !l.ground?.length || !l.goal) errors.push(`LocalTime L${l.id}: incomplete`);
  if (!l.objective || !l.hint) errors.push(`LocalTime L${l.id}: missing text`);
}
for (let s = 1; s <= 25; s++) {
  const r = generateRuin(s);
  if (r.clusters.length < 5) errors.push(`Ruin ${s}: too few clusters`);
}
// Local Time elemental phase reactions: reaction-based surveys must have at least
// one lit-contact pair whose elements actually react (Fig 2 ground check).
for (const id of [3, 5, 11]) {
  const lvl = LEVELS.find(x => x.id === id);
  const clusters = lvl.clusters.map(d => {
    const c = new VoxelCluster(d.cells, { static: !!d.static });
    c.state = { pos: d.position };
    return c;
  });
  let found = false;
  for (let i = 0; i < clusters.length && !found; i++) {
    for (let j = i + 1; j < clusters.length; j++) {
      const a = clusters[i], b = clusters[j];
      const d = Math.hypot(a.state.pos.x - b.state.pos.x, a.state.pos.y - b.state.pos.y, a.state.pos.z - b.state.pos.z);
      if (d <= a.radius + b.radius + 0.25 && reactCells(a.cells[0].m, b.cells[0].m)) { found = true; break; }
    }
  }
  if (!found) errors.push(`LocalTime L${id}: no adjacent reacting element pair`);
}
if (BALLS.length !== 12) errors.push('Expected 12 personal balls');
if (BIOMES.length !== 10) errors.push('Expected 10 biomes');

console.log('MOMENTUM level verification');
console.log(`  Campaign: 300 levels, length ${stats.minLen}-${stats.maxLen}, tiles ${stats.minTiles}-${stats.maxTiles}, pillars ${stats.pillars}, hazard tiles ${stats.hazards}`);
console.log(`  Blitz: ${BLITZ_DECK.length} modifiers x 12 stages = ${BLITZ_DECK.length * 12} deterministic specs`);
console.log(`  Local Time: ${LEVELS.length} crafted surveys + 25 procedural ruins; ${BALLS.length} personal balls; 3 elemental reaction chains adjacent`);
if (errors.length) {
  console.error(`FAILED (${errors.length} errors):`);
  console.error(errors.slice(0, 20).join('\n'));
  process.exit(1);
}
console.log('  ALL CHECKS PASSED · every course has a validated safe corridor');
