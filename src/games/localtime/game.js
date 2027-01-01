import * as THREE from 'three';
import { Physics } from '../../core/physics.js';
import { audio } from '../../core/audio.js';
import { save } from '../../core/storage.js';
import { HUD } from '../../core/hud.js';
import { LEVELS, generateRuin } from './levels.js';
import { VoxelCluster, CELL } from './voxels.js';
import { LocalTimePhysics, BOND_TYPES } from './physics.js';
import { LocalTimeRenderer } from './render.js';

const INSTRUMENTS = [
  { id: 'lumen',  key: '1', name: 'LUMEN',  sub: 'local time',     desc: 'Hold: time moves only inside the beam.' },
  { id: 'import', key: '2', name: 'IMPORT', sub: 'grab / place',   desc: 'Click a lit cluster to grab; click again to drop.' },
  { id: 'bond',   key: '3', name: 'BOND',   sub: 'isomerism',      desc: 'Click two lit clusters to weld them.' },
  { id: 'pulse',  key: '4', name: 'PULSE',  sub: 'energy',         desc: 'Spend an ACTION to impulse lit bodies.' },
  { id: 'scan',   key: '5', name: 'SCAN',   sub: 'per-slot R',     desc: 'Reveal per-slot residuals and the first broken link.' },
  { id: 'phase',  key: '6', name: 'PHASE',  sub: 'invert / hold',  desc: 'Invert beam (time in shadow) or global freeze.' },
];

/** Momentum: Local Time — brand-new flashlight local-time voxel physics puzzle. */
export class LocalTimeGame {
  constructor(app) {
    this.app = app;
    this.scene = app.scene;
    this.xr = app.xr;
    this.hud = app.hud;
    this.physics = null;
    this.ltp = null;
    this.renderer = null;
    this.spec = null;
    this.state = 'idle';
    this.instrument = 'lumen';
    this.bits = 0; this.actions = 0;
    this.picked = [];
    this.held = null;
    this.invert = false;
    this.globalFreeze = false;
    this.scanOn = false;
    this.toast = ''; this.toastTimer = 0;
    this.slots = [];
    this.anchorsLive = [];
    this.onComplete = null;
    this.onExit = null;
  }

  async init() {
    if (!this.physics) this.physics = await Physics.create({ x: 0, y: -12, z: 0 });
  }

  async start({ level = 1, ruin = null } = {}) {
    await this.init();
    this.stop();
    this.hud.setRenderer((g, w, h) => this.drawHUD(g, w, h));
    this.spec = ruin ? generateRuin(ruin) : (LEVELS.find(l => l.id === level) || LEVELS[0]);
    this.ltp = new LocalTimePhysics(this.physics);

    // Static ground + all voxel clusters must exist before the renderer builds their meshes.
    const groundCl = new VoxelCluster(this.spec.ground, { static: true, kind: 'ground' });
    this.ltp.addCluster(groundCl, groundCl.latticeCenter());
    for (const def of this.spec.clusters) {
      const cl = new VoxelCluster(def.cells, { static: !!def.static, kind: def.kind || 'voxel', atom: def.atom || null });
      this.ltp.addCluster(cl, def.position);
    }
    this.renderer = new LocalTimeRenderer(this.scene, this.ltp, this.spec);

    this.cameraYaw = 0;
    this.cameraPitch = -0.28;
    this.app.setCamera(0, 6.2, 10.5, 0, -0.28);
    this.bits = this.spec.bits;
    this.actions = this.spec.actions;
    this.instrument = 'lumen';
    this.picked = [];
    this.held = null;
    this.invert = false;
    this.globalFreeze = false;
    this.scanOn = false;
    this.state = 'playing';
    this.toast = `${this.spec.name}  ·  ${this.spec.objective}`;
    this.toastTimer = 5;
  }

  stop() {
    if (this.renderer) { this.renderer.dispose(); this.renderer = null; }
    if (this.ltp) { this.ltp.destroy(); this.ltp = null; }
    this.state = 'idle';
  }

  setToast(msg, t = 2.4) { this.toast = msg; this.toastTimer = t; }

  /** Compute local time λ per cluster from the flashlight cone. */
  updateBeam(input, dt) {
    const raw = input.beam;
    const beam = {
      origin: raw?.origin || new THREE.Vector3(0, 5, 9),
      direction: raw?.direction || new THREE.Vector3(0, -0.3, -1).normalize(),
      active: !!(raw?.active && !this.globalFreeze),
      angle: 0.30,
      maxDist: 24,
      hit: null,
    };
    if (beam.active) beam.hit = this.ltp.raycast(beam.origin, beam.direction.clone().multiplyScalar(beam.maxDist));

    for (const cl of this.ltp.clusters.values()) {
      if (cl.static || cl.kind === 'ground') { cl.timeScale = 0; continue; }
      let lit = 0;
      if (beam.active) {
        const c = cl.state.pos;
        const dx = c.x - beam.origin.x, dy = c.y - beam.origin.y, dz = c.z - beam.origin.z;
        const dist = Math.hypot(dx, dy, dz) || 1e-4;
        const dot = (dx * beam.direction.x + dy * beam.direction.y + dz * beam.direction.z) / dist;
        const ang = Math.acos(Math.max(-1, Math.min(1, dot)));
        const radius = cl.radius / Math.max(1, dist);
        const edge = Math.max(0, 1 - Math.max(0, ang - radius) / beam.angle);
        const falloff = Math.max(0, 1 - dist / (beam.maxDist * 1.4));
        lit = Math.max(0, Math.min(1, edge * falloff * 1.35));
      }
      cl.timeScale = this.globalFreeze ? 0 : lit;
      for (const cell of cl.cells) cell.lit = lit;
    }
    return beam;
  }

  pickCluster(beam) {
    if (!beam.active) return null;
    let hit = beam.hit?.cluster;
    if (!hit || hit.lit < 0.05) {
      // Fallback: closest lit cluster along the beam axis
      let best = null, bestScore = Infinity;
      for (const cl of this.ltp.clusters.values()) {
        if (cl.static || cl.lit < 0.08) continue;
        const dx = cl.state.pos.x - beam.origin.x, dy = cl.state.pos.y - beam.origin.y, dz = cl.state.pos.z - beam.origin.z;
        const dist = Math.hypot(dx, dy, dz) || 1;
        const dot = (dx * beam.direction.x + dy * beam.direction.y + dz * beam.direction.z) / dist;
        const score = (1 - dot) * 20 + dist * 0.1;
        if (dot > 0.85 && score < bestScore) { bestScore = score; best = cl; }
      }
      hit = best;
    }
    return hit;
  }

  useInstrument(beam) {
    if (!beam.active || this.instrument === 'lumen') return;
    const cl = this.pickCluster(beam);
    if (this.instrument === 'import') {
      if (this.held) {
        const p = beam.hit?.point || beam.origin.clone().add(beam.direction.clone().multiplyScalar(4));
        this.ltp.addCluster(this.held, { x: p.x, y: p.y, z: p.z });
        this.renderer._addClusterMesh(this.held);
        this.setToast('IMPORTED ATOM');
        audio.play('bond');
        this.held = null;
      } else if (cl) {
        const litPos = { ...cl.state.pos };
        const cells = cl.cells.map(c => ({ ...c, lit: 0 }));
        this.ltp.removeCluster(cl);
        const entry = this.renderer.clusterMeshes.get(cl.id);
        if (entry) { this.renderer.root.remove(entry.group); this.renderer.clusterMeshes.delete(cl.id); }
        this.held = new VoxelCluster(cells, { kind: 'voxel' });
        this.held.state = { pos: litPos, rot: { x: 0, y: 0, z: 0, w: 1 }, vel: { x: 0, y: 0, z: 0 }, ang: { x: 0, y: 0, z: 0 } };
        this.bits = Math.max(0, this.bits - 2);
        this.setToast('GRABBED — CLICK TO PLACE');
        audio.play('ui');
      }
    } else if (this.instrument === 'bond') {
      if (!cl) return;
      this.picked.push(cl);
      audio.play('ui');
      if (this.picked.length >= 2) {
        const [a, b] = this.picked;
        if (a !== b && this.bits >= 3) {
          this.ltp.setBond(a, b, '+');
          this.bits -= 3;
          this.setToast('BOND FORGED · SAME ATOMS, NEW STRUCTURE');
          audio.play('bond');
        }
        this.picked = [];
      } else this.setToast('SELECT SECOND CLUSTER');
    } else if (this.instrument === 'pulse') {
      if (this.actions < 1) { this.setToast('NO ACTIONS LEFT'); return; }
      const p = beam.hit?.point || beam.origin.clone().add(beam.direction.clone().multiplyScalar(5));
      this.ltp.explode({ x: p.x, y: p.y, z: p.z }, 3.2, 22);
      this.actions--;
      audio.play('pulse');
      this.renderer.particles.burst(p, 24, 0xffb84d, { speed: 5, up: 2 });
      this.setToast('PULSE');
    } else if (this.instrument === 'scan') {
      this.scanOn = !this.scanOn;
      this.setToast(this.scanOn ? 'SCAN ACTIVE · PER-SLOT RESIDUALS' : 'SCAN OFF');
      audio.play('ui');
    } else if (this.instrument === 'phase') {
      this.invert = !this.invert;
      this.setToast(this.invert ? 'PHASE INVERTED · TIME MOVES IN SHADOW' : 'PHASE NORMAL · TIME MOVES IN LIGHT');
      audio.play('beam');
    }
  }

  update(dt, input) {
    if (this.state !== 'playing') return;
    if (this.xr.keyPressed('KeyR')) { this.start({ level: this.spec.id, ruin: this.spec.type === 'sandbox' ? 42 : null }); return; }
    for (let i = 0; i < INSTRUMENTS.length; i++) {
      if (this.xr.keyPressed(`Digit${i + 1}`)) { this.instrument = INSTRUMENTS[i].id; audio.play('ui'); }
    }
    if (this.xr.keyPressed('Space')) { this.globalFreeze = !this.globalFreeze; this.setToast(this.globalFreeze ? 'GLOBAL FREEZE' : 'FREEZE RELEASED'); }
    if (input.lookX || input.lookY) {
      this.cameraYaw -= input.lookX;
      this.cameraPitch = Math.max(-0.9, Math.min(0.25, this.cameraPitch - input.lookY));
      this.app.setCameraFromPos(0, 6.2, 10.5, this.cameraYaw, this.cameraPitch, 0, 0.5, 0);
    }

    // One-shot instrument click detection
    if (input.beam?.active && !this._prevPrimary && this.instrument !== 'lumen') {
      this.useInstrument(input.beam);
    }
    this._prevPrimary = !!input.beam?.active;

    const beam = this.updateBeam(input, dt);
    // Lumen pressure: lit clusters receive a gentle force along the beam,
    // letting the player steer couriers and nudge structures with light alone.
    if (beam.active) {
      for (const cl of this.ltp.clusters.values()) {
        if (cl.static || cl.lit < 0.08) continue;
        // Box3D integrates force over the step; do NOT multiply by dt here.
        // Coefficient 11 beats static friction without launching couriers off the platform.
        const f = cl.lit * cl.mass * 11;
        this.ltp.physics.applyForce(cl.body, {
          x: beam.direction.x * f,
          y: (beam.direction.y + 0.12) * f,
          z: beam.direction.z * f,
        });
      }
    }
    this.ltp.step(dt, { invert: this.invert });

    // Elemental reactions between lit neighbouring clusters
    const list = [...this.ltp.clusters.values()].filter(c => !c.static);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      this.ltp.reactBetween(list[i], list[j]);
    }
    // Fracture on impact / stress overload
    for (const cl of list) {
      if (cl.lit > 0.15 && cl.stress > cl.strength * 0.55 && cl.cells.length > 3 && cl.fractures < 2) {
        this.fracture(cl);
      }
    }

    this.evaluate();
    this.renderer.anchorsLive = this.anchorsLiveMap;
    this.renderer.update(dt, beam, this.invert);
    if (this.toastTimer > 0) this.toastTimer -= dt;
    this.hud.draw();
  }

  fracture(cl) {
    const parts = cl.components();
    if (parts.length < 2) return;
    const pos = { ...cl.state.pos };
    const vel = { ...cl.state.vel };
    this.ltp.removeCluster(cl);
    const entry = this.renderer.clusterMeshes.get(cl.id);
    if (entry) { this.renderer.root.remove(entry.group); this.renderer.clusterMeshes.delete(cl.id); }
    for (const group of parts) {
      const nc = new VoxelCluster(cl.shiftedCells(group, pos), { kind: cl.kind });
      nc.fractures = cl.fractures + 1;
      nc.stress = 0;
      this.ltp.addCluster(nc, pos);
      this.ltp.physics.setVelocity(nc.body, vel);
      this.renderer._addClusterMesh(nc);
    }
    audio.play('shatter');
    this.renderer.particles.burst(pos, 20, 0xd9e8ff, { speed: 4, up: 1.5 });
  }

  evaluate() {
    const g = this.spec.goal;
    const list = [...this.ltp.clusters.values()].filter(c => !c.static && c.kind !== 'ground');
    this.slots = list.map(c => {
      const speed = Math.hypot(c.state.vel.x, c.state.vel.y, c.state.vel.z);
      const grounded = c.kind === 'anchor' || c.kind === 'courier' || c.lit < 0.04;
      return {
        id: c.id, label: c.kind === 'courier' ? 'COURIER' : (c.cells[0]?.m || 'VOXEL').toUpperCase(),
        bars: {
          space: grounded ? 0 : 0.85,
          time: c.lit < 0.05 && speed > 0.2 ? 0.9 : 0,
          energy: Math.min(1, speed / 8),
          spectrum: Math.min(1, c.stress / Math.max(10, c.strength * 0.6)),
        },
        codes: [
          ...(c.lit < 0.05 && speed > 0.2 ? ['R_time: unlit drift'] : []),
          ...(c.stress > c.strength * 0.5 ? ['R_spectrum: structural load'] : []),
        ],
      };
    });

    // Three/four ground anchors: live when a grounded cluster touches the anchor marker
    this.anchorsLive = [];
    this.anchorsLiveMap = {};
    for (const a of this.spec.anchors || []) {
      const key = a.pos.x + ',' + a.pos.z;
      let live = false;
      for (const c of list) {
        const d = Math.hypot(c.state.pos.x - a.pos.x, c.state.pos.z - a.pos.z);
        const dy = Math.abs(c.state.pos.y - a.pos.y);
        if (d < a.radius + c.radius * 0.5 && dy < 2.0) { live = true; break; }
      }
      this.anchorsLive.push(live);
      this.anchorsLiveMap[key] = live;
    }

    if (this.spec.type === 'sandbox' || !g?.radius) return;
    const goalReached = list.some(c => {
      const d = Math.hypot(c.state.pos.x - g.pos.x, c.state.pos.y - g.pos.y, c.state.pos.z - g.pos.z);
      if (d > g.radius + c.radius * 0.5) return false;
      if (g.minY && c.state.pos.y < g.minY) return false;
      if (g.requireElement) {
        const elems = new Set(c.cells.map(cell => cell.m));
        if (!elems.has(g.requireElement)) return false;
      }
      if (this.spec.type === 'courier' && c.kind !== 'courier') return false;
      return true;
    });
    const anchorsOK = this.anchorsLive.every(Boolean);
    if (goalReached && anchorsOK) {
      this.state = 'complete';
      audio.play('goal');
      if (Number.isInteger(this.spec.id)) save.recordLocalTime(this.spec.id);
      this.onComplete?.({ spec: this.spec, bits: this.bits, actions: this.actions, slots: this.slots });
    }
  }

  drawHUD(g, w, h) {
    if (this.state === 'idle') return;
    // Survey plaque: magenta arch trim distinguishes Local Time from Arcade.
    HUD.slab(g, 22, 18, 590, 142, 0.86, '#D10FB4');
    g.fillStyle = '#162432';
    for (let i = 0; i < 6; i++) g.fillRect(42 + i * 24, 10, 12, 12 - (i % 2) * 4);
    HUD.uiText(g, 'MOMENTUM  ·  LOCAL TIME', 40, 42, 12, '#D93489', 'left', true);
    HUD.display(g, `${String(this.spec.id).padStart(2, '0')}  ${this.spec.name}`, 40, 76, 26);
    g.font = '400 12px "Open Sans Momentum", "Open Sans", "Segoe UI", sans-serif';
    const words = this.spec.objective.split(' ');
    let line = '', y = 102;
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (g.measureText(test).width > 550 && line) { HUD.uiText(g, line, 40, y, 12, '#c8dce8'); line = word; y += 17; }
      else line = test;
    }
    if (line) HUD.uiText(g, line, 40, y, 12, '#c8dce8');
    const anchors = this.anchorsLive.filter(Boolean).length;
    HUD.uiText(g, `GROUND  ${anchors}/${this.anchorsLive.length} ANCHORS`, 40, 150, 12, anchors === this.anchorsLive.length ? '#79F5F2' : '#ff6f9c', 'left', true);

    // Right: field ledger with a radial light/time dial.
    HUD.slab(g, w - 306, 18, 284, 108, 0.86, '#D10FB4');
    const dialX = w - 262, dialY = 66;
    g.save();
    g.beginPath(); g.arc(dialX, dialY, 24, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(121,245,242,0.25)'; g.lineWidth = 4; g.stroke();
    g.beginPath();
    g.arc(dialX, dialY, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (this.invert ? 0.28 : 0.78));
    g.strokeStyle = this.invert ? '#D10FB4' : '#F5C77A'; g.lineWidth = 4; g.stroke();
    g.beginPath(); g.arc(dialX, dialY, 7, 0, Math.PI * 2);
    g.fillStyle = this.globalFreeze ? '#79F5F2' : '#F5C77A'; g.fill();
    g.restore();
    HUD.uiText(g, 'TIME FIELD', w - 222, 42, 11, '#D93489', 'left', true);
    HUD.display(g, `${this.bits}`, w - 222, 78, 28);
    HUD.uiText(g, `BITS  ·  ${this.actions} ACTIONS`, w - 222, 102, 11, '#b8d8e8');
    HUD.uiText(g, `${this.invert ? 'SHADOW TIME' : 'LIGHT TIME'}${this.globalFreeze ? '  ·  FROZEN' : ''}`, w - 40, 120, 10, '#79F5F2', 'right', true);

    // Instrument dock: six physical field tags, active one stamped magenta.
    const dw = 110, gap = 8, start = (w - (INSTRUMENTS.length * dw + (INSTRUMENTS.length - 1) * gap)) / 2;
    INSTRUMENTS.forEach((it, i) => {
      const x = start + i * (dw + gap);
      const active = this.instrument === it.id;
      HUD.slab(g, x, h - 126, dw, 84, active ? 0.92 : 0.62, active ? '#D10FB4' : '#1BCEE9');
      if (active) { g.fillStyle = '#F5C77A'; g.beginPath(); g.arc(x + dw - 12, h - 112, 4, 0, Math.PI * 2); g.fill(); }
      HUD.uiText(g, `${it.key}  ${it.name}`, x + 10, h - 98, 13, active ? '#79F5F2' : '#c8dce8', 'left', true);
      HUD.uiText(g, it.sub, x + 10, h - 76, 11, '#b8d8e8');
      HUD.uiText(g, it.desc.slice(0, 17), x + 10, h - 56, 10, '#8fa8b8');
    });

    if (this.scanOn) {
      HUD.slab(g, 22, h - 260, 340, 140, 0.82, '#D10FB4');
      HUD.uiText(g, 'PER-SLOT RESIDUALS  (Fig 1)', 38, h - 236, 12, '#D93489', 'left', true);
      this.slots.slice(0, 4).forEach((s, i) => {
        const y = h - 208 + i * 30;
        HUD.uiText(g, `${s.label}`, 38, y, 12, '#eaf7ff');
        HUD.bar(g, 120, y - 11, 90, 10, s.bars.time, '#D93489');
        HUD.bar(g, 220, y - 11, 90, 10, s.bars.spectrum, '#F5C77A');
        if (s.codes[0]) HUD.uiText(g, s.codes[0], 38, y + 12, 10, '#ff8b8b');
      });
    }
    if (this.toastTimer > 0 && this.toast) {
      // The full objective already sits in the top plaque. The brush banner
      // only carries the short survey name or a short event message.
      const label = this.toast.length > 40 ? this.spec.name : this.toast;
      HUD.brush(g, w / 2 - 300, 174, 600, 50, 0.90);
      HUD.display(g, label, w / 2, 209, 22, '#0e6390', 'center');
    }
    HUD.slab(g, 22, h - 38, 940, 28, 0.55, '#D10FB4');
    HUD.uiText(g, 'LMB / TRIGGER shine  ·  1-6 instruments  ·  SPACE global freeze  ·  R restart  ·  ESC hub', 36, h - 19, 11, '#c8dce8');
  }
}
