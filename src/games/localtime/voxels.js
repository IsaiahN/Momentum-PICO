import { ELEMENTS } from '../../core/elements.js';

export const CELL = 0.5;
export function cellKey(x, y, z) { return `${x},${y},${z}`; }

export function boxCells(w, h, d, mat = 'marble', ox = 0, oy = 0, oz = 0, pattern = null) {
  const cells = [];
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; y++)
      for (let z = 0; z < d; z++) {
        const m = pattern ? pattern(x, y, z, mat) : mat;
        if (m) cells.push({ x: ox + x, y: oy + y, z: oz + z, m, lit: 0 });
      }
  return cells;
}

/** Greedy 3D meshing: voxel lattice -> minimum axis-aligned boxes (shared by renderer and Box3D). */
export function greedyBoxes(cells) {
  const map = new Map();
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const c of cells) {
    map.set(cellKey(c.x, c.y, c.z), c.m);
    minX = Math.min(minX, c.x); maxX = Math.max(maxX, c.x);
    minY = Math.min(minY, c.y); maxY = Math.max(maxY, c.y);
    minZ = Math.min(minZ, c.z); maxZ = Math.max(maxZ, c.z);
  }
  const sx = maxX - minX + 1, sy = maxY - minY + 1, sz = maxZ - minZ + 1;
  const grid = new Array(sx * sy * sz).fill(null);
  const idx = (x, y, z) => (x * sy + y) * sz + z;
  for (const c of cells) grid[idx(c.x - minX, c.y - minY, c.z - minZ)] = c.m;

  const boxes = [];
  const used = new Uint8Array(grid.length);
  for (let x = 0; x < sx; x++)
    for (let y = 0; y < sy; y++)
      for (let z = 0; z < sz; z++) {
        const i = idx(x, y, z);
        const mat = grid[i];
        if (!mat || used[i]) continue;
        let w = 1;
        while (x + w < sx && grid[idx(x + w, y, z)] === mat && !used[idx(x + w, y, z)]) w++;
        let h = 1;
        outerY: while (y + h < sy) {
          for (let dx = 0; dx < w; dx++) {
            const j = idx(x + dx, y + h, z);
            if (grid[j] !== mat || used[j]) break outerY;
          }
          h++;
        }
        let d = 1;
        outerZ: while (z + d < sz) {
          for (let dx = 0; dx < w; dx++)
            for (let dy = 0; dy < h; dy++) {
              const j = idx(x + dx, y + dy, z + d);
              if (grid[j] !== mat || used[j]) break outerZ;
            }
          d++;
        }
        for (let dx = 0; dx < w; dx++)
          for (let dy = 0; dy < h; dy++)
            for (let dz = 0; dz < d; dz++) used[idx(x + dx, y + dy, z + dz)] = 1;
        boxes.push({
          cx: minX + x + (w - 1) / 2,
          cy: minY + y + (h - 1) / 2,
          cz: minZ + z + (d - 1) / 2,
          hx: w * CELL / 2, hy: h * CELL / 2, hz: d * CELL / 2,
          w, h, d, m: mat,
        });
      }
  return boxes;
}

let nextId = 1;
export class VoxelCluster {
  constructor(cells, opts = {}) {
    this.id = opts.id || `c${nextId++}`;
    this.cells = cells.map(c => ({ ...c, lit: 0 }));
    this.static = !!opts.static;
    this.kind = opts.kind || 'voxel'; // voxel | courier | anchor | decor | ground
    this.atom = opts.atom || null;
    this.bonds = [];
    this.stress = 0;
    this.timeScale = 0;
    this.lit = 0;
    this.fractures = 0;
    this.body = null;
    this.mesh = null;
    this.spawnPos = opts.position ? { ...opts.position } : null;
    this.spawnRot = opts.rotation ? { ...opts.rotation } : null;
    this.removed = false;
    this.rebuild();
  }

  rebuild() {
    if (!this.cells.length) return;
    let sx = 0, sy = 0, sz = 0, mass = 0, weakest = Infinity;
    for (const c of this.cells) {
      sx += c.x; sy += c.y; sz += c.z;
      const md = ELEMENTS[c.m] || ELEMENTS.marble;
      mass += md.density3d ?? md.density;
      weakest = Math.min(weakest, md.strength);
    }
    const n = this.cells.length;
    this.centroid = { x: sx / n, y: sy / n, z: sz / n };
    this.mass = Math.max(0.25, mass * CELL ** 3);
    this.strength = weakest;
    this.boxes = greedyBoxes(this.cells);
    let maxR = 0;
    for (const b of this.boxes) {
      const dx = b.cx - this.centroid.x, dy = b.cy - this.centroid.y, dz = b.cz - this.centroid.z;
      maxR = Math.max(maxR, Math.hypot(dx + b.w / 2, dy + b.h / 2, dz + b.d / 2));
    }
    this.radius = maxR * CELL;
  }

  latticeCenter() {
    return { x: this.centroid.x * CELL, y: this.centroid.y * CELL, z: this.centroid.z * CELL };
  }

  /** Connected components (6-neighbour) — used when impact fractures a cluster. */
  components() {
    const map = new Map();
    for (const c of this.cells) map.set(cellKey(c.x, c.y, c.z), c);
    const seen = new Set();
    const groups = [];
    for (const key of map.keys()) {
      if (seen.has(key)) continue;
      const group = [];
      const queue = [key];
      seen.add(key);
      while (queue.length) {
        const k = queue.pop();
        const c = map.get(k);
        group.push({ ...c, lit: 0 });
        for (const [dx, dy, dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) {
          const nk = cellKey(c.x + dx, c.y + dy, c.z + dz);
          if (map.has(nk) && !seen.has(nk)) { seen.add(nk); queue.push(nk); }
        }
      }
      groups.push(group);
    }
    return groups;
  }

  /** Translate lattice coordinates so a split piece is centred at the same world position. */
  shiftedCells(group, worldOffset) {
    const c = this.latticeCenter();
    const shift = {
      x: Math.round((worldOffset.x / CELL) - c.x),
      y: Math.round((worldOffset.y / CELL) - c.y),
      z: Math.round((worldOffset.z / CELL) - c.z),
    };
    return group.map(g => ({ ...g, x: g.x + shift.x, y: g.y + shift.y, z: g.z + shift.z }));
  }
}
