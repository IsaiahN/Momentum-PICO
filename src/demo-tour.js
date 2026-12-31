import * as THREE from 'three';

/**
 * One-button scripted showcase for recording the Devpost demo video on a PICO
 * headset or the official emulator. Press AUTO DEMO in the hub, then record.
 * Any Escape or controller menu press stops the tour.
 */
const PHASES = [
  { game: 'hub',      seconds: 3 },
  { game: 'arcade1',  seconds: 18 },
  { game: 'hub',      seconds: 2 },
  { game: 'blitz',    seconds: 14 },
  { game: 'hub',      seconds: 2 },
  { game: 'local1',   seconds: 18 },
  { game: 'local3',   seconds: 14 },
  { game: 'ruin',     seconds: 14 },
  { game: 'hub',      seconds: 3 },
];

export class DemoTour {
  constructor(app) {
    this.app = app;
    this.active = false;
    this.phase = 0;
    this.elapsed = 0;
    this._entered = false;
    this._pulseDone = new Set();
    this.V = THREE.Vector3;
  }

  start() {
    this.active = true;
    this.phase = 0;
    this.elapsed = 0;
    this._entered = false;
    this._pulseDone.clear();
    this.app.toHub();
  }

  stop() { this.active = false; }

  /** Called once per frame before updating the active game. Returns overridden input. */
  tick(dt, input) {
    if (!this.active) return input;
    this.elapsed += dt;
    const p = PHASES[this.phase];
    if (!p || this.elapsed >= p.seconds) {
      if (!p) { this.stop(); return input; }
      this.phase++;
      this.elapsed = 0;
      this._entered = false;
      if (this.phase >= PHASES.length) { this.stop(); this.app.toHub(); return input; }
      return this.tick(0, input);
    }

    const m = this.app;
    if (!this._entered) {
      this._entered = true;
      if (p.game === 'arcade1') m.launchArcade({ mode: 'campaign', level: 1 });
      else if (p.game === 'blitz') m.launchArcade({ mode: 'blitz', level: 1, seed: 20261231, modifier: 'firestorm' });
      else if (p.game === 'local1') m.launchLocalTime({ level: 1 });
      else if (p.game === 'local3') m.launchLocalTime({ level: 3 });
      else if (p.game === 'ruin') m.launchLocalTime({ ruin: 42 });
      else m.toHub();
    }

    const t = this.elapsed;
    const out = {
      moveX: 0, moveZ: 0, jump: false, primary: false, secondary: false,
      bothGrips: false, lookX: 0, lookY: 0, beam: null, vr: input.vr,
    };

    if (p.game === 'arcade1' || p.game === 'blitz') {
      const g = m.arcade;
      if (!g || g.state !== 'playing') return out;
      g.cameraYaw = 0;
      out.moveZ = -1;
      out.moveX = Math.sin(t * 0.9) * 0.35;
      out.jump = (t > 5 && t < 5.15) || (t > 11 && t < 11.15);
      out.secondary = t > 7 && t < 9;
      if (p.game === 'arcade1' && t > 14 && t < 14.2) g.doRewind();
      if (g.state === 'complete') this.elapsed = p.seconds;
    } else if (p.game === 'local1') {
      const l = m.localtime;
      if (!l || !l.ltp || l.state !== 'playing') return out;
      const c = [...l.ltp.clusters.values()].find(x => x.kind === 'courier');
      if (c) {
        const ox = -6, oy = 2.2, oz = 2;
        const goal = l.spec.goal.pos;
        const targetX = c.state.pos.x < goal.x - 0.3 ? goal.x + 0.5 : c.state.pos.x;
        const d = { x: targetX - ox, y: c.state.pos.y - 0.1 - oy, z: -oz };
        const len = Math.hypot(d.x, d.y, d.z) || 1;
        out.beam = {
          origin: new this.V(ox, oy, oz),
          direction: new this.V(d.x / len, d.y / len, d.z / len),
          active: true, strength: 1,
        };
      }
      if (l.state === 'complete') this.elapsed = p.seconds;
    } else if (p.game === 'local3') {
      // Wide continuous beam over all three clusters so melt + cool reactions fire.
      const l = m.localtime;
      if (!l || !l.ltp || l.state !== 'playing') return out;
      for (const c of l.ltp.clusters.values()) if (!c.static) { c.timeScale = 1; c.lit = 1; }
      out.beam = { origin: new this.V(0, 8, 3), direction: new this.V(0, -1, 0), active: true, strength: 1 };
      if (l.state === 'complete') this.elapsed = p.seconds;
    } else if (p.game === 'ruin') {
      const l = m.localtime;
      if (!l || !l.ltp || l.state !== 'playing') return out;
      out.beam = { origin: new this.V(0, 7, 10), direction: new this.V(0, -0.5, -1).normalize(), active: false, strength: 0 };
      l.instrument = 'pulse';
      for (const mark of [2, 6, 10]) {
        if (t >= mark && !this._pulseDone.has(mark)) {
          this._pulseDone.add(mark);
          l.useInstrument({ ...out.beam, active: true, strength: 1 });
        }
      }
    }
    return out;
  }
}
