import { ELEMENTS } from './elements.js';

/**
 * Box3D (Erin Catto) via box3d-wasm with a compact sequential-impulse JS fallback.
 * Vectors are plain {x,y,z}; quaternions {x,y,z,w} so they pass straight to Three.js.
 */
export class Physics {
  constructor(b3 = null) {
    this.b3 = b3;
    this.world = null;
    this.backend = b3 ? 'Box3D WASM + Custom Solver' : 'Custom Sequential-Impulse (JS)';
    this.bodies = new Map();     // id -> { body, shapes, tag, meta, kind, box }
    this.byTag = new Map();      // tag -> body record
    this._tag = 1;
    this.contacts = [];
    this.gravity = { x: 0, y: -18, z: 0 };
  }

  static async create(gravity = { x: 0, y: -18, z: 0 }) {
    let b3 = null;
    try {
      // Standard (SIMD, single-threaded) build: works inside PICO WebView and desktop
      // without requiring SharedArrayBuffer / cross-origin isolation headers.
      const mod = await import('box3d-wasm/standard');
      b3 = await mod.default();
    } catch (err) {
      console.warn('[Momentum] Box3D WASM unavailable; using JS solver:', err);
    }
    const p = new Physics(b3);
    p.gravity = { ...gravity };
    if (b3) {
      p.world = new b3.World({
        gravity: p.gravity,
        enableSleep: true,
        enableContinuous: true,
      });
      p.world.enableSleeping(true);
      p.world.enableContinuous(true);
    }
    return p;
  }

  _allocTag(meta = {}) {
    const tag = this._tag++;
    this.byTag.set(tag, { tag, meta });
    return tag;
  }

  /** Add a dynamic or static body. `shapes`: [{type:'box',halfExtents,offset,rotation,friction,restitution,density,elements}] */
  addBody({
    id = null,
    type = 'dynamic',
    position = { x: 0, y: 0, z: 0 },
    rotation = { x: 0, y: 0, z: 0, w: 1 },
    shapes = [],
    meta = {},
    linearDamping = 0.06,
    angularDamping = 0.14,
    motionLocks = null,
    fixedRotation = false,
  }) {
    const tag = this._allocTag(meta);
    const rec = {
      id: id || `b${tag}`,
      tag,
      type,
      meta,
      shapes,
      position: { ...position },
      rotation: { ...rotation },
      velocity: { x: 0, y: 0, z: 0 },
      angularVelocity: { x: 0, y: 0, z: 0 },
      radius: shapes[0]?.radius || Math.max(0.15, ...shapes.map(s => Math.max(s.halfExtents?.x || 0, s.halfExtents?.y || 0, s.halfExtents?.z || 0))),
      mass: Math.max(0.2, shapes.reduce((m, s) => m + (s.density || 1) * (s.type === 'sphere' ? 4 / 3 * Math.PI * s.radius ** 3 : 8 * (s.halfExtents?.x || .5) * (s.halfExtents?.y || .5) * (s.halfExtents?.z || .5)), 0)),
      gravityScale: 1,
      awake: true,
      friction: shapes[0]?.friction ?? 0.6,
      restitution: shapes[0]?.restitution ?? 0.15,
      body: null,
    };

    if (this.world) {
      const opts = { type, position, rotation, linearDamping, angularDamping };
      if (fixedRotation) opts.motionLocks = { angularX: true, angularY: true, angularZ: true };
      else if (motionLocks) opts.motionLocks = motionLocks;
      const body = this.world.createBody(opts);
      body.setUserData(tag);
      for (const s of shapes) {
        const common = {
          friction: s.friction ?? rec.friction,
          restitution: s.restitution ?? rec.restitution,
          density: s.density ?? 1,
        };
        let shape;
        if (s.type === 'sphere') shape = body.createSphere({ radius: s.radius, ...common });
        else if (s.type === 'capsule') shape = body.createCapsule({ height: s.height, radius: s.radius, ...common });
        else {
          shape = body.createBox({
            halfExtents: {
              x: Math.max(0.01, s.halfExtents.x - 0.002),
              y: Math.max(0.01, s.halfExtents.y - 0.002),
              z: Math.max(0.01, s.halfExtents.z - 0.002),
            },
            position: s.offset || { x: 0, y: 0, z: 0 },
            rotation: s.rotation || { x: 0, y: 0, z: 0, w: 1 },
            ...common,
          });
        }
        shape.setUserData(tag);
        shape.enableContactEvents(true);
        shape.enableHitEvents(true);
      }
      body.applyMassFromShapes();
      rec.body = body;
      rec.mass = Math.max(0.2, body.getMass());
    }

    this.bodies.set(rec.id, rec);
    return rec;
  }

  addSphere(opts) {
    const { type, id, position, rotation, meta, linearDamping, angularDamping, motionLocks, fixedRotation, ...shape } = opts;
    return this.addBody({ ...opts, shapes: [{ ...shape, type: 'sphere' }] });
  }

  addBox(opts) {
    const { type, id, position, rotation, meta, linearDamping, angularDamping, motionLocks, fixedRotation, ...shape } = opts;
    return this.addBody({ ...opts, shapes: [{ ...shape, type: 'box' }] });
  }

  remove(rec) {
    if (!rec) return;
    if (rec.body && this.world) rec.body.destroy();
    this.bodies.delete(rec.id);
    this.byTag.delete(rec.tag);
  }

  getTagMeta(tag) { return this.byTag.get(tag)?.meta || null; }
  getByTag(tag) { return this.byTag.get(tag) || null; }

  getPosition(rec) { return rec.body ? rec.body.getPosition() : rec.position; }
  getRotation(rec) { return rec.body ? rec.body.getRotation() : rec.rotation; }
  getVelocity(rec) { return rec.body ? rec.body.getLinearVelocity() : rec.velocity; }
  getAngularVelocity(rec) { return rec.body ? rec.body.getAngularVelocity() : rec.angularVelocity; }

  setTransform(rec, pos, rot = null) {
    if (rec.body) rec.body.setTransform(pos, rot || rec.rotation || { x: 0, y: 0, z: 0, w: 1 });
    rec.position = { ...pos };
    if (rot) rec.rotation = { ...rot };
  }

  setVelocity(rec, v) {
    if (rec.body) rec.body.setLinearVelocity(v);
    rec.velocity = { ...v };
  }

  setAngularVelocity(rec, v) {
    if (rec.body) rec.body.setAngularVelocity(v);
    rec.angularVelocity = { ...v };
  }

  setType(rec, type) {
    if (rec.type === type) return;
    rec.type = type;
    if (rec.body) rec.body.setType(type);
  }

  setGravityScale(rec, scale) {
    if (rec.gravityScale === scale) return;
    rec.gravityScale = scale;
    if (rec.body) rec.body.setGravityScale(scale);
  }

  setAwake(rec, awake = true) {
    rec.awake = awake;
    if (rec.body) rec.body.setAwake(awake);
  }

  setFriction(rec, f) {
    rec.friction = f;
    if (rec.body) for (let i = 0; i < rec.body.getShapeCount(); i++) {
      // box3d-wasm exposes shape handles via events only; damping approximates surface friction
    }
  }

  applyImpulse(rec, impulse, point = null) {
    if (rec.body) {
      if (point) rec.body.applyLinearImpulse(impulse, point, true);
      else rec.body.applyLinearImpulseToCenter(impulse, true);
    } else {
      rec.velocity.x += impulse.x / rec.mass;
      rec.velocity.y += impulse.y / rec.mass;
      rec.velocity.z += impulse.z / rec.mass;
    }
  }

  applyForce(rec, force, point = null) {
    if (rec.body) {
      if (point) rec.body.applyForce(force, point, true);
      else rec.body.applyForceToCenter(force, true);
    } else {
      rec.velocity.x += force.x / rec.mass * (1 / 60);
      rec.velocity.y += force.y / rec.mass * (1 / 60);
      rec.velocity.z += force.z / rec.mass * (1 / 60);
    }
  }

  applyTorque(rec, torque) {
    if (rec.body) rec.body.applyTorque(torque, true);
  }

  raycast(origin, translation) {
    if (this.world) {
      const hit = this.world.castRayClosest(origin, translation, {});
      if (!hit?.hit) return null;
      return {
        point: hit.point,
        normal: hit.normal,
        fraction: hit.fraction,
        tag: hit.bodyUserData,
        meta: this.getTagMeta(hit.bodyUserData),
        rec: this.byTag.get(hit.bodyUserData) || null,
      };
    }
    let best = null;
    const len2 = translation.x ** 2 + translation.y ** 2 + translation.z ** 2 || 1;
    for (const rec of this.bodies.values()) {
      const p = rec.position;
      const t = ((p.x - origin.x) * translation.x + (p.y - origin.y) * translation.y + (p.z - origin.z) * translation.z) / len2;
      if (t < 0 || t > 1) continue;
      const q = { x: origin.x + translation.x * t, y: origin.y + translation.y * t, z: origin.z + translation.z * t };
      const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
      if (d <= rec.radius && (!best || t < best.fraction)) {
        best = { point: q, normal: { x: 0, y: 1, z: 0 }, fraction: t, tag: rec.tag, meta: rec.meta, rec };
      }
    }
    return best;
  }

  explode(position, radius = 3, strength = 22) {
    if (this.world) this.world.explode({ position, radius, falloff: 1.4, impulsePerArea: strength });
    for (const rec of this.bodies.values()) {
      if (rec.type === 'static') continue;
      const p = this.getPosition(rec);
      const dx = p.x - position.x, dy = p.y - position.y, dz = p.z - position.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > radius || d < 0.001) continue;
      const f = strength * (1 - d / radius) / rec.mass;
      this.applyImpulse(rec, { x: dx / d * f, y: dy / d * f + f * 0.35, z: dz / d * f });
    }
  }

  step(dt = 1 / 60, subSteps = 2) {
    this.contacts.length = 0;
    if (this.world) {
      this.world.step(Math.min(dt, 1 / 30), subSteps);
      const ev = this.world.getContactEvents() || {};
      for (const c of ev.begin || []) {
        this.contacts.push({ tagA: c.shapeUserDataA, tagB: c.shapeUserDataB, point: c.point, kind: 'begin' });
      }
      for (const c of ev.hit || []) {
        this.contacts.push({ tagA: c.shapeUserDataA, tagB: c.shapeUserDataB, point: c.point, normal: c.normal, approachSpeed: c.approachSpeed, kind: 'hit' });
      }
      for (const rec of this.bodies.values()) {
        if (!rec.body) continue;
        rec.position = rec.body.getPosition();
        rec.rotation = rec.body.getRotation();
        rec.velocity = rec.body.getLinearVelocity();
        rec.angularVelocity = rec.body.getAngularVelocity();
      }
      return;
    }
    // JS sequential-impulse fallback
    const list = [...this.bodies.values()];
    for (const c of list) {
      if (c.type === 'static' || c.gravityScale === 0) continue;
      c.velocity.y += this.gravity.y * c.gravityScale * dt;
      const damp = Math.pow(0.12 + 0.88 * c.gravityScale, dt * 8);
      c.velocity.x *= damp; c.velocity.y *= damp; c.velocity.z *= damp;
    }
    for (let iter = 0; iter < 4; iter++) {
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (a.type === 'static' && b.type === 'static') continue;
        const pa = a.position, pb = b.position;
        const dx = pb.x - pa.x, dy = pb.y - pa.y, dz = pb.z - pa.z;
        const dist = Math.hypot(dx, dy, dz) || 1e-4;
        const minD = a.radius + b.radius;
        if (dist >= minD) continue;
        const nx = dx / dist, ny = dy / dist, nz = dz / dist;
        const pen = minD - dist;
        const invA = a.type === 'static' ? 0 : 1 / a.mass;
        const invB = b.type === 'static' ? 0 : 1 / b.mass;
        const invSum = invA + invB;
        if (!invSum) continue;
        const corr = pen * 0.65 / invSum;
        a.position.x -= nx * corr * invA; a.position.y -= ny * corr * invA; a.position.z -= nz * corr * invA;
        b.position.x += nx * corr * invB; b.position.y += ny * corr * invB; b.position.z += nz * corr * invB;
        const rvx = b.velocity.x - a.velocity.x, rvy = b.velocity.y - a.velocity.y, rvz = b.velocity.z - a.velocity.z;
        const vn = rvx * nx + rvy * ny + rvz * nz;
        if (vn < 0) {
          const jimp = -(1 + Math.min(a.restitution, b.restitution)) * vn / invSum;
          a.velocity.x -= nx * jimp * invA; a.velocity.y -= ny * jimp * invA; a.velocity.z -= nz * jimp * invA;
          b.velocity.x += nx * jimp * invB; b.velocity.y += ny * jimp * invB; b.velocity.z += nz * jimp * invB;
          this.contacts.push({ tagA: a.tag, tagB: b.tag, point: { x: pa.x + nx * a.radius, y: pa.y + ny * a.radius, z: pa.z + nz * a.radius }, kind: 'hit' });
        }
      }
    }
    for (const c of list) {
      if (c.type === 'static' || c.gravityScale === 0) continue;
      c.position.x += c.velocity.x * dt;
      c.position.y += c.velocity.y * dt;
      c.position.z += c.velocity.z * dt;
    }
  }

  destroy() {
    if (this.world) this.world.destroy();
    this.bodies.clear();
    this.byTag.clear();
    this.world = null;
  }
}

export { ELEMENTS };
