import { RNG } from '../../core/rng.js';
import { boxCells, CELL } from './voxels.js';

/** 12 crafted local-time puzzles + procedural ruin sandbox. */
export const LEVELS = [
  {
    id: 1, name: 'FIRST LIGHT', type: 'courier',
    objective: 'Shine the Lumen beam on the courier cube. Time moves only where the light lands. Guide it to the Sun Plinth.',
    hint: 'Hold LMB / trigger. Sweep the beam slowly — shadow is a full freeze.',
    bits: 12, actions: 8,
    ground: boxCells(14, 1, 8, 'marble', -7, -2, -4),
    clusters: [
      { cells: boxCells(2, 2, 2, 'crimson', 0, 0, 0), position: { x: -2.2, y: 1.25, z: 0 }, kind: 'courier' },
      { cells: boxCells(3, 1, 2, 'terracotta', 0, 0, 0), position: { x: 2.0, y: 0.5, z: 0 }, kind: 'decor' },
    ],
    anchors: [{ pos: { x: -2.2, y: -0.5, z: 0 }, radius: 1.2 }],
    goal: { pos: { x: 2.0, y: 1.0, z: 0 }, radius: 1.1 },
  },
  {
    id: 2, name: 'THE BRIDGE', type: 'collapse',
    objective: 'Collapse the obsidian span into the basin while both ground anchors stay untouched.',
    hint: 'The frozen ends are load-bearing. Light only the middle span.',
    bits: 14, actions: 8,
    ground: boxCells(6, 1, 6, 'slate', -9, -3, -3).concat(boxCells(6, 1, 6, 'slate', 3, -3, -3)),
    clusters: [
      { cells: boxCells(12, 1, 2, 'obsidian', 0, 0, 0), position: { x: 0, y: 0.4, z: 0 } },
      { cells: boxCells(2, 2, 2, 'crimson', 0, 0, 0), position: { x: -3.2, y: 1.0, z: 0 }, kind: 'anchor' },
      { cells: boxCells(2, 2, 2, 'crimson', 0, 0, 0), position: { x: 3.2, y: 1.0, z: 0 }, kind: 'anchor' },
    ],
    anchors: [{ pos: { x: -3.2, y: 0.0, z: 0 }, radius: 1.3 }, { pos: { x: 3.2, y: 0.0, z: 0 }, radius: 1.3 }],
    goal: { pos: { x: 0, y: -1.0, z: 0 }, radius: 1.6 },
  },
  {
    id: 3, name: 'ICE DAM', type: 'reaction',
    objective: 'Melt the ice dam with fire so water reaches the lava channel. Only lit voxels can react.',
    hint: 'Fire + ice becomes water. Snow + lava becomes obsidian.',
    bits: 16, actions: 10,
    ground: boxCells(14, 1, 8, 'slate', -7, -2, -4),
    clusters: [
      { cells: boxCells(2, 2, 2, 'fire', 0, 0, 0), position: { x: -2.4, y: 1.0, z: 0 } },
      { cells: boxCells(1, 3, 3, 'ice', 0, 0, 0), position: { x: 0, y: 0.8, z: 0 } },
      { cells: boxCells(3, 1, 3, 'lava', 0, 0, 0), position: { x: 2.4, y: 0.3, z: 0 } },
    ],
    anchors: [{ pos: { x: 0, y: -0.5, z: 0 }, radius: 1.4 }],
    goal: { pos: { x: 2.4, y: 0.3, z: 0 }, radius: 1.4, requireElement: 'obsidian' },
  },
  {
    id: 4, name: 'EMBER VAULT', type: 'courier',
    objective: 'Burn the cedar supports to release the courier onto the plinth.',
    hint: 'Fire burns wood only while both are inside the beam.',
    bits: 16, actions: 10,
    ground: boxCells(14, 1, 8, 'marble', -7, -2, -4),
    clusters: [
      { cells: boxCells(2, 2, 2, 'crimson', 0, 0, 0), position: { x: -0.8, y: 2.4, z: 0 }, kind: 'courier' },
      { cells: boxCells(1, 4, 1, 'wood', 0, 0, 0), position: { x: -2.0, y: 0.7, z: 0 } },
      { cells: boxCells(1, 4, 1, 'wood', 0, 0, 0), position: { x: 0.4, y: 0.7, z: 0 } },
      { cells: boxCells(2, 1, 2, 'fire', 0, 0, 0), position: { x: -2.0, y: -0.2, z: 1.2 } },
    ],
    anchors: [{ pos: { x: -2.0, y: -0.5, z: 0 }, radius: 1.2 }],
    goal: { pos: { x: 2.2, y: 0.0, z: 0 }, radius: 1.3 },
  },
  {
    id: 5, name: 'COLD QUENCH', type: 'reaction',
    objective: 'Drop snow onto the lava moat to forge an obsidian crossing.',
    hint: 'Snow + lava -> obsidian + steam.',
    bits: 18, actions: 10,
    ground: boxCells(14, 1, 8, 'slate', -7, -2, -4),
    clusters: [
      { cells: boxCells(3, 2, 3, 'snow', 0, 0, 0), position: { x: 0, y: 2.6, z: 0 } },
      { cells: boxCells(4, 1, 4, 'lava', 0, 0, 0), position: { x: 0, y: 0.2, z: 0 } },
    ],
    anchors: [{ pos: { x: 0, y: -0.5, z: 0 }, radius: 1.6 }],
    goal: { pos: { x: 0, y: 0.3, z: 0 }, radius: 1.6, requireElement: 'obsidian' },
  },
  {
    id: 6, name: 'THE HINGE', type: 'courier',
    objective: 'Use a BOND to link the arm to the hub, then swing the courier into the goal.',
    hint: 'Press 3 then click two clusters to weld them.',
    bits: 20, actions: 12,
    ground: boxCells(14, 1, 8, 'marble', -7, -2, -4),
    clusters: [
      { cells: boxCells(2, 2, 2, 'crimson', 0, 0, 0), position: { x: -2.5, y: 1.0, z: 0 }, kind: 'courier' },
      { cells: boxCells(4, 1, 1, 'metal', 0, 0, 0), position: { x: 0, y: 1.4, z: 0 } },
      { cells: boxCells(2, 3, 2, 'slate', 0, 0, 0), position: { x: 0, y: 0.3, z: 0 } },
    ],
    anchors: [{ pos: { x: 0, y: -0.5, z: 0 }, radius: 1.2 }],
    goal: { pos: { x: 2.6, y: 0.2, z: 0 }, radius: 1.3 },
  },
  {
    id: 7, name: 'GROUND TRIANGLE', type: 'courier',
    objective: 'Keep all three crimson ground anchors seated while the courier reaches the crown.',
    hint: 'Agreement is not evidence. Check the three anchors independently.',
    bits: 20, actions: 12,
    ground: boxCells(16, 1, 10, 'marble', -8, -2, -5),
    clusters: [
      { cells: boxCells(2, 2, 2, 'crimson', 0, 0, 0), position: { x: -2.6, y: 1.0, z: 0 }, kind: 'courier' },
      { cells: boxCells(1, 2, 1, 'crimson', 0, 0, 0), position: { x: -3.4, y: 0.4, z: 1.4 }, kind: 'anchor' },
      { cells: boxCells(1, 2, 1, 'crimson', 0, 0, 0), position: { x: 0, y: 0.4, z: 2.0 }, kind: 'anchor' },
      { cells: boxCells(1, 2, 1, 'crimson', 0, 0, 0), position: { x: 3.4, y: 0.4, z: 1.4 }, kind: 'anchor' },
    ],
    anchors: [
      { pos: { x: -3.4, y: -0.5, z: 1.4 }, radius: 1.0 },
      { pos: { x: 0, y: -0.5, z: 2.0 }, radius: 1.0 },
      { pos: { x: 3.4, y: -0.5, z: 1.4 }, radius: 1.0 },
    ],
    goal: { pos: { x: 3.0, y: 0.2, z: -1.6 }, radius: 1.2 },
  },
  {
    id: 8, name: 'UPDRAFT', type: 'courier',
    objective: 'Ride the steam column to the high plinth. Time is your elevator.',
    hint: 'Steam pushes upward only where the beam gives it time.',
    bits: 18, actions: 12,
    ground: boxCells(14, 1, 8, 'slate', -7, -2, -4),
    clusters: [
      { cells: boxCells(2, 2, 2, 'crimson', 0, 0, 0), position: { x: -1.5, y: 0.2, z: 0 }, kind: 'courier' },
      { cells: boxCells(2, 4, 2, 'steam', 0, 0, 0), position: { x: -1.5, y: 0.5, z: 0 }, static: true },
      { cells: boxCells(3, 1, 3, 'marble', 0, 0, 0), position: { x: 2.2, y: 2.8, z: 0 }, static: true },
    ],
    anchors: [{ pos: { x: -1.5, y: -0.5, z: 0 }, radius: 1.2 }],
    goal: { pos: { x: 2.2, y: 3.3, z: 0 }, radius: 1.3 },
  },
  {
    id: 9, name: 'IMPORT', type: 'reaction',
    objective: 'Import a fire atom into the frozen chamber to melt the ice seal.',
    hint: 'Press 2 to pick up a lit cluster or import an atom; click to place it.',
    bits: 22, actions: 14,
    ground: boxCells(14, 1, 8, 'slate', -7, -2, -4),
    clusters: [
      { cells: boxCells(2, 1, 2, 'fire', 0, 0, 0), position: { x: -2.6, y: 0.4, z: 0 }, atom: 'fire' },
      { cells: boxCells(2, 3, 2, 'ice', 0, 0, 0), position: { x: 1.0, y: 0.8, z: 0 } },
      { cells: boxCells(2, 2, 2, 'crimson', 0, 0, 0), position: { x: 1.0, y: 0.2, z: 0 }, kind: 'courier' },
    ],
    anchors: [{ pos: { x: 1.0, y: -0.5, z: 0 }, radius: 1.3 }],
    goal: { pos: { x: 3.4, y: 0.2, z: 0 }, radius: 1.3 },
  },
  {
    id: 10, name: 'STRESS TEST', type: 'collapse',
    objective: 'Brace the tall tower before collapsing its base — keep the crown above y = 2.0.',
    hint: 'Press 3 and bond the brace in parallel (∥) before lighting the base.',
    bits: 24, actions: 14,
    ground: boxCells(14, 1, 8, 'marble', -7, -2, -4),
    clusters: [
      { cells: boxCells(2, 6, 2, 'wood', 0, 0, 0), position: { x: 0, y: 1.6, z: 0 } },
      { cells: boxCells(2, 1, 2, 'crimson', 0, 0, 0), position: { x: 0, y: 3.6, z: 0 }, kind: 'courier' },
      { cells: boxCells(2, 4, 1, 'metal', 0, 0, 0), position: { x: 1.6, y: 1.2, z: 0 } },
    ],
    anchors: [{ pos: { x: 0, y: -0.5, z: 0 }, radius: 1.4 }],
    goal: { pos: { x: 0, y: 2.5, z: 0 }, radius: 1.5, minY: 2.0 },
  },
  {
    id: 11, name: 'CHAIN REACTION', type: 'reaction',
    objective: 'Trigger the domino chain with a single swept beam: fire -> wood -> ice -> lava.',
    hint: 'Reactions only propagate while both neighbours are lit.',
    bits: 24, actions: 16,
    ground: boxCells(18, 1, 8, 'slate', -9, -2, -4),
    clusters: [
      { cells: boxCells(2, 2, 2, 'fire', 0, 0, 0), position: { x: -3.4, y: 0.6, z: 0 } },
      { cells: boxCells(2, 2, 2, 'wood', 0, 0, 0), position: { x: -1.8, y: 0.6, z: 0 } },
      { cells: boxCells(2, 2, 2, 'ice', 0, 0, 0), position: { x: -0.2, y: 0.6, z: 0 } },
      { cells: boxCells(2, 2, 2, 'lava', 0, 0, 0), position: { x: 1.4, y: 0.6, z: 0 } },
      { cells: boxCells(2, 2, 2, 'snow', 0, 0, 0), position: { x: 3.0, y: 0.6, z: 0 } },
    ],
    anchors: [{ pos: { x: 0, y: -0.5, z: 0 }, radius: 1.5 }],
    goal: { pos: { x: 1.4, y: 0.6, z: 0 }, radius: 1.4, requireElement: 'obsidian' },
  },
  {
    id: 12, name: 'SOLSTICE CROWN', type: 'courier',
    objective: 'Deliver the courier to the Solstice Crown while all three anchors hold.',
    hint: 'Everything you learned: light, bond, import, pulse, and the elements.',
    bits: 30, actions: 18,
    ground: boxCells(18, 1, 10, 'marble', -9, -2, -5),
    clusters: [
      { cells: boxCells(2, 2, 2, 'crimson', 0, 0, 0), position: { x: -3.2, y: 1.2, z: 0 }, kind: 'courier' },
      { cells: boxCells(2, 1, 4, 'ice', 0, 0, 0), position: { x: -0.8, y: 0.4, z: 0 } },
      { cells: boxCells(2, 1, 3, 'lava', 0, 0, 0), position: { x: 1.2, y: 0.2, z: 0 } },
      { cells: boxCells(2, 1, 2, 'snow', 0, 0, 0), position: { x: 1.2, y: 2.0, z: 0 } },
      { cells: boxCells(1, 2, 1, 'crimson', 0, 0, 0), position: { x: -3.2, y: -0.4, z: 1.8 }, kind: 'anchor' },
      { cells: boxCells(1, 2, 1, 'crimson', 0, 0, 0), position: { x: 0, y: -0.4, z: 2.2 }, kind: 'anchor' },
      { cells: boxCells(1, 2, 1, 'crimson', 0, 0, 0), position: { x: 3.2, y: -0.4, z: 1.8 }, kind: 'anchor' },
    ],
    anchors: [
      { pos: { x: -3.2, y: -0.5, z: 1.8 }, radius: 1.0 },
      { pos: { x: 0, y: -0.5, z: 2.2 }, radius: 1.0 },
      { pos: { x: 3.2, y: -0.5, z: 1.8 }, radius: 1.0 },
    ],
    goal: { pos: { x: 3.2, y: 0.2, z: -1.2 }, radius: 1.4 },
  },
];

/** Procedural destructible ruin for the sandbox / spectator "drop and watch" loop. */
export function generateRuin(seed = 42) {
  const r = new RNG(`ruin-${seed}`);
  const ground = boxCells(20, 1, 20, 'marble', -10, -2, -10);
  const clusters = [];
  const mats = ['marble', 'terracotta', 'wood', 'glass', 'ice', 'snow', 'fire', 'lava', 'slate', 'cobalt'];
  const floors = r.int(3, 6);
  for (let f = 0; f < floors; f++) {
    const w = r.int(4, 8) - Math.floor(f * 0.6);
    const d = r.int(4, 8) - Math.floor(f * 0.6);
    const mat = r.pick(mats);
    const y = 0.1 + f * 1.1;
    clusters.push({
      cells: boxCells(w, 1, d, mat, 0, 0, 0, (x, yy, z, m) => (r.chance(0.14) ? null : m)),
      position: { x: r.range(-0.3, 0.3), y, z: r.range(-0.3, 0.3) },
    });
    for (const [px, pz] of [[-w / 2 + 1, -d / 2 + 1], [w / 2 - 1, d / 2 - 1]]) {
      clusters.push({ cells: boxCells(1, 2, 1, r.pick(['wood', 'slate', 'terracotta'])), position: { x: px * CELL, y: y - 0.45, z: pz * CELL } });
    }
  }
  clusters.push({ cells: boxCells(2, 2, 2, 'crimson'), position: { x: 0, y: floors * 1.1 + 0.5, z: 0 }, kind: 'courier' });
  return {
    id: `ruin-${seed}`, name: `PROCEDURAL RUIN #${seed}`, type: 'sandbox',
    objective: 'Free-form destruction. Shine to advance time, pulse to demolish, and watch the elements react.',
    hint: 'Press 4 for a pulse; press 6 to invert time into the shadow.',
    bits: 999, actions: 999,
    ground, clusters,
    anchors: [{ pos: { x: 0, y: -0.5, z: 0 }, radius: 1.5 }],
    goal: { pos: { x: 0, y: -3, z: 0 }, radius: 0 },
  };
}
