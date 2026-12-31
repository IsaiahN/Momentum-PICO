import { ELEMENTS, reactCells } from '../../core/elements.js';
import { CELL } from './voxels.js';

const BOND_TYPES = {
  '+':  { name: 'WELD',     desc: 'Rigid bond — holds tension and shear' },
  '→':  { name: 'HINGE',    desc: 'One-way hinge — rotates under load' },
  '∥':  { name: 'BRACE',    desc: 'Parallel brace — splits load 2×' },
  '−':  { name: 'SEVER',    desc: 'Cut the bond' },
};

/**
 * Box3D rigid bodies wrapped by a custom local-time + bond + stress + element solver.
 * Frozen clusters stay as immovable colliders; lit clusters run at local clock λ.
 */
export class LocalTimePhysics {
  constructor(physics) {
    this.physics = physics;
    this.clusters = new Map();
    this.bonds = [];
    this.contactHalo = [];
    this.reactions = [];
  }

  addCluster(cluster, position = null, rotation = null) {
    const pos = position || cluster.latticeCenter();
    const rot = rotation || { x: 0, y: 0, z: 0, w: 1 };
    const c = cluster.latticeCenter();
    const shapes = cluster.boxes.map(b => ({
      type: 'box',
      halfExtents: { x: b.hx, y: b.hy, z: b.hz },
      offset: { x: (b.cx - c.x) * CELL, y: (b.cy - c.y) * CELL, z: (b.cz - c.z) * CELL },
      density: (ELEMENTS[b.m]?.density3d ?? 1),
      friction: (ELEMENTS[b.m]?.friction ?? 0.6),
      restitution: (ELEMENTS[b.m]?.restitution ?? 0.15),
      m: b.m,
    }));
    const rec = this.physics.addBody({
      id: cluster.id,
      type: cluster.static ? 'static' : 'kinematic',
      position: pos, rotation: rot,
      shapes,
      linearDamping: 0.18,
      angularDamping: 0.42,
      meta: { kind: cluster.kind, cluster },
    });
    cluster.body = rec;
    cluster.state = {
      pos: { ...pos }, rot: { ...rot },
      vel: { x: 0, y: 0, z: 0 }, ang: { x: 0, y: 0, z: 0 },
    };
    this.clusters.set(cluster.id, cluster);
    return rec;
  }

  removeCluster(cluster) {
    for (let i = this.bonds.length - 1; i >= 0; i--) {
      if (this.bonds[i].a === cluster || this.bonds[i].b === cluster) this.removeBond(this.bonds[i]);
    }
    this.physics.remove(cluster.body);
    this.clusters.delete(cluster.id);
    cluster.body = null;
    cluster.removed = true;
  }

  setBond(a, b, type = '+') {
    const existing = this.bonds.find(x => (x.a === a && x.b === b) || (x.a === b && x.b === a));
    if (existing) this.removeBond(existing);
    if (type === '−' || !BOND_TYPES[type]) return null;
    const bond = { a, b, type, rest: this._dist(a, b), load: 0 };
    this.bonds.push(bond);
    a.bonds.push({ to: b, type });
    b.bonds.push({ to: a, type });
    return bond;
  }

  removeBond(bond) {
    const i = this.bonds.indexOf(bond);
    if (i >= 0) this.bonds.splice(i, 1);
    bond.a.bonds = bond.a.bonds.filter(x => x.to !== bond.b);
    bond.b.bonds = bond.b.bonds.filter(x => x.to !== bond.a);
  }

  _dist(a, b) {
    const pa = a.state?.pos || { x: 0, y: 0, z: 0 };
    const pb = b.state?.pos || { x: 0, y: 0, z: 0 };
    return Math.hypot(pa.x - pb.x, pa.y - pb.y, pa.z - pb.z);
  }

  /** Custom local-time solver: λ gates dynamics, bond load, stress and elemental reactions. */
  step(dt, opts = {}) {
    const frozenThreshold = 0.04;
    this.contactHalo.length = 0;
    this.reactions.length = 0;

    for (const c of this.clusters.values()) {
      const lam = opts.invert ? (1 - Math.max(0, Math.min(1, c.timeScale))) : Math.max(0, Math.min(1, c.timeScale));
      c.lit = lam;
      if (c.static || c.kind === 'anchor' || c.kind === 'ground') continue;
      if (lam < frozenThreshold) {
        this.physics.setType(c.body, 'kinematic');
        this.physics.setGravityScale(c.body, 0);
        this.physics.setVelocity(c.body, { x: 0, y: 0, z: 0 });
        this.physics.setAngularVelocity(c.body, { x: 0, y: 0, z: 0 });
      } else {
        this.physics.setType(c.body, 'dynamic');
        this.physics.setGravityScale(c.body, lam);
        this.physics.setAwake(c.body, true);
        const v = this.physics.getVelocity(c.body);
        const damp = Math.pow(0.06 + 0.94 * lam, dt * 8);
        let vx = v.x * damp, vy = v.y * damp, vz = v.z * damp;
        // Speed cap keeps beam-driven couriers inside the play space.
        const speed = Math.hypot(vx, vy, vz);
        const MAX_SPEED = 5.5;
        if (speed > MAX_SPEED) { const k = MAX_SPEED / speed; vx *= k; vy *= k; vz *= k; }
        this.physics.setVelocity(c.body, { x: vx, y: vy, z: vz });
      }
    }

    // Bond constraint solver + structural stress
    for (let i = this.bonds.length - 1; i >= 0; i--) {
      const bond = this.bonds[i];
      const { a, b } = bond;
      if (!a.state || !b.state) continue;
      const d = this._dist(a, b);
      const stretch = d - bond.rest;
      const limit = bond.type === '∥' ? 0.16 : 0.38;
      bond.load = Math.max(0, stretch) * (a.mass + b.mass) * 28;
      const strength = Math.min(a.strength, b.strength);
      if (bond.load > strength * (bond.type === '∥' ? 1.8 : 1.2)) {
        this.removeBond(bond);
        continue;
      }
      if (stretch > limit && (a.lit > 0.04 || b.lit > 0.04)) {
        const nx = (b.state.pos.x - a.state.pos.x) / (d || 1);
        const ny = (b.state.pos.y - a.state.pos.y) / (d || 1);
        const nz = (b.state.pos.z - a.state.pos.z) / (d || 1);
        const corr = (stretch - limit) * 0.35;
        if (!a.static && !b.static) {
          this.physics.applyImpulse(a.body, { x: nx * corr * a.mass, y: ny * corr * a.mass, z: nz * corr * a.mass });
          this.physics.applyImpulse(b.body, { x: -nx * corr * b.mass, y: -ny * corr * b.mass, z: -nz * corr * b.mass });
        }
      }
      const stressRate = Math.max(0, bond.load - 8) * dt * 0.014;
      a.stress += stressRate * a.lit;
      b.stress += stressRate * b.lit;
    }

    this.physics.step(Math.min(dt, 1 / 30), 2);

    // Sync transforms
    for (const c of this.clusters.values()) {
      if (!c.body) continue;
      c.state.pos = this.physics.getPosition(c.body);
      c.state.rot = this.physics.getRotation(c.body);
      c.state.vel = this.physics.getVelocity(c.body);
      c.state.ang = this.physics.getAngularVelocity(c.body);
    }

    // Cross-boundary (lit ↔ frozen) contact halos
    for (const ct of this.physics.contacts) {
      const ma = this.physics.getTagMeta(ct.tagA);
      const mb = this.physics.getTagMeta(ct.tagB);
      if (!ma?.cluster || !mb?.cluster) continue;
      if ((ma.cluster.lit < 0.05) !== (mb.cluster.lit < 0.05)) {
        this.contactHalo.push(ct.point || ma.cluster.state.pos);
      }
    }
  }

  /** Elemental phase reactions between adjacent lit voxel cells of two clusters. */
  reactBetween(a, b) {
    if (a.lit < 0.15 || b.lit < 0.15) return;
    const pa = a.state.pos, pb = b.state.pos;
    if (this._dist(a, b) > (a.radius + b.radius + 0.25)) return;
    const ma = a.cells[0]?.m, mb = b.cells[0]?.m;
    const rx = reactCells(ma, mb);
    if (!rx) return;
    for (const c of a.cells) if (c.m === ma) c.m = rx.a;
    for (const c of b.cells) if (c.m === mb) c.m = rx.b;
    a.rebuild(); b.rebuild();
    this.reactions.push({ fx: rx.fx, pos: { ...pa } });
  }

  raycast(origin, translation) {
    const hit = this.physics.raycast(origin, translation);
    if (!hit?.meta?.cluster) return null;
    return { ...hit, cluster: hit.meta.cluster };
  }

  impulse(cluster, imp, point = null) {
    if (cluster.body) this.physics.applyImpulse(cluster.body, imp, point);
  }

  explode(pos, radius = 3, strength = 18) {
    this.physics.explode(pos, radius, strength);
  }

  destroy() {
    this.clusters.clear();
    this.bonds.length = 0;
  }
}

export { BOND_TYPES };
