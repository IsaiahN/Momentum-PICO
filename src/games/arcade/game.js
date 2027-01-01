import * as THREE from 'three';
import { Physics } from '../../core/physics.js';
import { audio } from '../../core/audio.js';
import { save } from '../../core/storage.js';
import { surfaceEffect, ELEMENTS } from '../../core/elements.js';
import { HUD } from '../../core/hud.js';
import { getLevelSpec } from './levels.js';
import { generateBlitz, blitzScore, rankFor } from './blitz.js';
import { ballById, syncUnlocks } from './balls.js';
import { CourseWorld } from './world.js';
import { createBallVisuals } from '../../core/ball-contrast.js';

/** Momentum: Arcade — the ported & expanded Momentum game (campaign 1-300 + Blitz). */
export class ArcadeGame {
  constructor(app) {
    this.app = app;
    this.scene = app.scene;
    this.xr = app.xr;
    this.hud = app.hud;
    this.physics = null;
    this.world = null;
    this.ball = null;
    this.ballMesh = null;
    this.state = 'idle'; // idle | playing | paused | complete
    this.mode = 'campaign';
    this.level = 1;
    this.spec = null;
    this.time = 0;
    this.deaths = 0;
    this.huntFound = [];
    this.burnTimer = 0;
    this.rewind = [];
    this.dashCharge = 0;
    this.dashing = 0;
    this.checkpoint = null;
    this.lastSurface = 'stone';
    this.onComplete = null;
    this.onExit = null;
  }

  async init() {
    if (!this.physics) this.physics = await Physics.create({ x: 0, y: -18, z: 0 });
  }

  async start({ mode = 'campaign', level = 1, seed = null, daily = false, modifier = null, biome = null } = {}) {
    await this.init();
    this.stop();
    this.hud.setRenderer((g, w, h) => this.drawHUD(g, w, h));
    this.mode = mode;
    this.level = level;
    this.spec = mode === 'blitz'
      ? generateBlitz(seed ?? Date.now() % 1000000, level, { daily, modifier, biome })
      : getLevelSpec(level);
    const ballDef = ballById(save.data.selectedBall);
    this.ballDef = ballDef;

    const mod = this.spec.modifier || {};
    this.physics.gravity = { x: 0, y: -18 * (mod.gravityMul || 1), z: 0 };
    if (this.physics.world) this.physics.world.setGravity(this.physics.gravity);

    this.world = new CourseWorld(this.scene, this.physics, this.spec, ballDef);
    this.cameraYaw = 0;
    this.cameraPitch = -0.22;
    this.camPos = null;
    this.app.setCamera(this.world.spawn.x, 4.5, this.world.spawn.z + 8.5, this.cameraYaw, this.cameraPitch);

    const scale = mod.ballScale || 1;
    this.ballRadius = 0.55 * scale;
    this.ball = this.physics.addSphere({
      type: 'dynamic',
      position: { ...this.world.spawn, y: this.ballRadius + 0.6 },
      radius: this.ballRadius,
      density: ballDef.mass,
      friction: ballDef.friction,
      restitution: ballDef.restitution,
      linearDamping: 0.12,
      angularDamping: 0.16,
      meta: { kind: 'ball' },
    });

    // Contrast-aware marble: faceted core, band, adaptive rim/halo and contact shadow.
    this.ballVisuals = createBallVisuals(ballDef, this.ballRadius);
    this.ballMesh = this.ballVisuals.group;
    this.scene.add(this.ballMesh, this.ballVisuals.shadow);

    this.time = 0;
    this.deaths = 0;
    this.huntFound = [];
    this.burnTimer = 0;
    this.rewind = [];
    this.dashCharge = 0;
    this.dashing = 0;
    this.checkpoint = { ...this.world.spawn, y: this.ballRadius + 0.6 };
    this.state = 'playing';
    this.toast = `${this.spec.name}  ·  PAR ${this.spec.parTime}s`;
    this.toastTimer = 3.2;
  }

  stop() {
    if (this.world) { this.world.dispose(); this.world = null; }
    if (this.ball) { this.physics?.remove(this.ball); this.ball = null; }
    if (this.ballMesh) { this.scene.remove(this.ballMesh); this.ballMesh = null; }
    if (this.ballVisuals) { this.scene.remove(this.ballVisuals.shadow); this.ballVisuals = null; }
    this.state = 'idle';
  }

  respawn() {
    this.deaths++;
    audio.play('fail');
    this.physics.setTransform(this.ball, this.checkpoint);
    this.physics.setVelocity(this.ball, { x: 0, y: 0, z: 0 });
    this.physics.setAngularVelocity(this.ball, { x: 0, y: 0, z: 0 });
    this.burnTimer = 0;
    this.rewind.length = 0;
    this.world.particles.burst(this.checkpoint, 18, 0xffd27a, { speed: 3.5, up: 2 });
    this.toast = 'RESPAWN · KEEP YOUR MOMENTUM';
    this.toastTimer = 1.8;
  }

  doRewind() {
    if (this.rewind.length < 15) return;
    const snap = this.rewind.splice(0, 12).pop();
    this.physics.setTransform(this.ball, snap.pos, snap.rot);
    this.physics.setVelocity(this.ball, { x: 0, y: 0, z: 0 });
    audio.play('beam');
    this.toast = 'REWIND';
    this.toastTimer = 1.0;
  }

  update(dt, input) {
    if (this.state !== 'playing') return;
    const timeScale = this.spec.modifier?.timeScale || 1;
    const sdt = Math.min(dt, 1 / 30) * timeScale;
    this.time += dt;

    if (this.xr.keyPressed('KeyR')) { this.start({ mode: this.mode, level: this.level, seed: this.spec.seed, daily: this.spec.daily }); return; }
    if (this.xr.keyPressed('KeyZ')) this.doRewind();
    if (input.lookX || input.lookY) {
      this.cameraYaw -= input.lookX;
      this.cameraPitch = Math.max(-0.9, Math.min(0.35, this.cameraPitch - input.lookY));
    }

    const pos = this.physics.getPosition(this.ball);
    const vel = this.physics.getVelocity(this.ball);
    const rot = this.physics.getRotation(this.ball);

    // Input direction relative to camera yaw (world forward = -Z).
    const forward = { x: -Math.sin(this.cameraYaw), z: -Math.cos(this.cameraYaw) };
    const right = { x: Math.cos(this.cameraYaw), z: -Math.sin(this.cameraYaw) };
    let dirX = right.x * input.moveX - forward.x * input.moveZ;
    let dirZ = right.z * input.moveX - forward.z * input.moveZ;
    const len = Math.hypot(dirX, dirZ);
    if (len > 1) { dirX /= len; dirZ /= len; }

    const speed = Math.hypot(vel.x, vel.z);
    const tile = this.world.tileAt(pos.x, pos.z);
    const element = tile?.element || 'stone';
    const fx = surfaceEffect(element, sdt);
    const resist = this.ballDef.resist?.[element] || 0;

    // Spin Dash (Banana Rumble): a momentum extender that only charges while already rolling.
    if (input.secondary && speed > 3.5) this.dashCharge = Math.min(1, this.dashCharge + dt * 1.6);
    else if (this.dashCharge > 0.18) {
      this.dashing = 0.35;
      const boost = 18 * this.dashCharge * speed / 8;
      this.physics.applyImpulse(this.ball, {
        x: (vel.x / (speed || 1)) * boost * this.ball.mass,
        y: 2.2 * this.dashCharge * this.ball.mass,
        z: (vel.z / (speed || 1)) * boost * this.ball.mass,
      });
      audio.play('wall');
      this.world.particles.burst(pos, 14, this.ballDef.trail, { speed: 3, up: 0.5 });
      this.dashCharge = 0;
    } else this.dashCharge = 0;

    const forceMul = (this.spec.modifier?.forceMul || 1) * (this.dashing > 0 ? 1.35 : 1);
    const drive = 92 * this.ballDef.mass * forceMul;
    if (len > 0.05) {
      this.physics.applyForce(this.ball, { x: dirX * drive * sdt, y: 0, z: dirZ * drive * sdt });
      // Rolling torque (the signature of Momentum)
      this.physics.applyTorque(this.ball, { x: dirZ * drive * 0.42 * this.ballDef.torque * sdt, y: 0, z: -dirX * drive * 0.42 * this.ballDef.torque * sdt });
    }
    this.dashing = Math.max(0, this.dashing - dt);

    // Elemental force + drag + surface friction damping
    const forceScale = 1 - resist;
    this.physics.applyForce(this.ball, {
      x: fx.force.x * forceScale * this.ball.mass * sdt,
      y: fx.force.y * forceScale * this.ball.mass * sdt,
      z: fx.force.z * forceScale * this.ball.mass * sdt,
    });
    const damp = Math.pow(1 - Math.min(0.9, fx.drag * forceScale), sdt * 10);
    this.physics.setVelocity(this.ball, { x: vel.x * damp, y: vel.y, z: vel.z * damp });

    // Grounded check for jump
    const probe = this.physics.raycast(pos, { x: 0, y: -(this.ballRadius + 0.35), z: 0 });
    const grounded = !!probe && vel.y <= 2.2;
    if (input.jump && grounded) {
      this.physics.applyImpulse(this.ball, { x: 0, y: 10.5 * this.ball.mass, z: 0 });
      audio.play('jump');
    }

    // Hazard reactions
    if (fx.hazard === 'lava' && pos.y < 0.9 && resist < 0.55) {
      audio.play('lava');
      this.world.particles.burst(pos, 24, 0xff4a18, { speed: 4, up: 3 });
      this.respawn();
      return;
    }
    if (fx.hazard === 'burn' && pos.y < 0.9) {
      this.burnTimer += dt * (1 - resist);
      if (Math.random() < dt * 8) {
        audio.play('burn');
        this.world.particles.burst(pos, 2, 0xff9a30, { speed: 1.8, up: 2 });
      }
      if (this.burnTimer > 2.4) { this.respawn(); return; }
    } else this.burnTimer = Math.max(0, this.burnTimer - dt * 1.5);

    // Contact events: wall bumpers launch you upward (original Momentum mechanic).
    for (const c of this.physics.contacts) {
      const a = this.physics.getTagMeta(c.tagA);
      const b = this.physics.getTagMeta(c.tagB);
      const meta = a?.kind === 'ball' ? b : (b?.kind === 'ball' ? a : null);
      if (!meta) continue;
      if (meta.kind === 'wall' && c.kind === 'hit' && (c.approachSpeed || 0) > 2) {
        this.physics.applyImpulse(this.ball, { x: 0, y: 9.5 * this.ball.mass, z: 0 });
        audio.play('wall');
        this.world.particles.burst(pos, 8, 0xffe6b0, { speed: 2.5, up: 2 });
      }
    }
    if (tile?.bounce && pos.y < this.ballRadius + 0.25 && vel.y <= 0.5) {
      this.physics.applyImpulse(this.ball, { x: 0, y: 13.5 * this.ball.mass, z: 0 });
      audio.play('jump');
      this.world.particles.burst(pos, 10, 0x35f5b0, { speed: 2, up: 3 });
    }

    // Sound & particles for element transitions
    if (element !== this.lastSurface && ['ice', 'snow', 'water'].includes(element)) {
      audio.play(element === 'water' ? 'water' : 'ice');
    }
    if (element === 'snow' && speed > 2 && Math.random() < 0.5) this.world.particles.burst(pos, 1, 0xffffff, { speed: 1.5, up: 1 });
    if (element === 'fire' && Math.random() < 0.3) this.world.particles.burst(pos, 1, 0xff8b3d, { speed: 1, up: 2 });
    if (element === 'steam' && Math.random() < 0.3) this.world.particles.burst(pos, 1, 0xdde9ef, { speed: 1, up: 3, gravity: 1 });
    this.lastSurface = element;

    // Rewind history (~2s at 60Hz)
    this.rewind.push({ pos: { ...pos }, rot: { ...rot } });
    if (this.rewind.length > 120) this.rewind.shift();

    // Physics step
    this.physics.step(sdt, 2);
    const newPos = this.physics.getPosition(this.ball);
    const newRot = this.physics.getRotation(this.ball);
    this.ballMesh.position.set(newPos.x, newPos.y, newPos.z);
    this.ballMesh.quaternion.set(newRot.x, newRot.y, newRot.z, newRot.w);
    const underTile = this.world.tileAt(newPos.x, -newPos.z);
    this.ballVisuals.update(newPos, underTile?.element || this.world.biome.ground);
    this.world.update(sdt);

    // Trail
    if (Math.hypot(this.physics.getVelocity(this.ball).x, this.physics.getVelocity(this.ball).z) > 4 && Math.random() < 0.4) {
      this.world.particles.spawn({ x: newPos.x, y: newPos.y - this.ballRadius * 0.5, z: newPos.z },
        { x: 0, y: 0.2, z: 0 }, this.ballDef.trail, 0.45, 0.12);
    }

    // Fall / obstacle death
    if (newPos.y < -7 || this.world.checkObstacles(newPos, this.ballRadius * 0.85)) {
      audio.play('fail');
      this.respawn();
      return;
    }

    // Checkpoints (progress saved along the course)
    for (const cp of this.spec.checkpoints) {
      const cz = -cp.z * 2.4;
      if (newPos.z < cz && newPos.z > cz - 2.4 && Math.abs(newPos.x - cp.x * 2.4) < 4) {
        this.checkpoint = { x: cp.x * 2.4, y: this.ballRadius + 0.6, z: cz };
      }
    }

    // Ball Hunt collectibles
    for (const m of this.world.marbles) {
      if (m.collected) continue;
      const mp = m.mesh.position;
      if (Math.hypot(newPos.x - mp.x, newPos.y - mp.y, newPos.z - mp.z) < this.ballRadius + 0.55) {
        m.collected = true;
        m.mesh.visible = false;
        this.huntFound.push(m.id);
        audio.play('marble');
        this.world.particles.burst(mp, 18, 0xffd24a, { speed: 3, up: 2 });
        this.toast = `LOST BALL FOUND  ${this.huntFound.length}/${this.world.marbles.length}`;
        this.toastTimer = 1.6;
        const unlocked = syncUnlocks(save);
        if (unlocked.length) this.toast = `NEW BALL UNLOCKED: ${unlocked[0].name}`;
      }
    }

    // Camera follow (smooth, slightly behind ball, looking down-track)
    const targetX = newPos.x * 0.65;
    const targetZ = newPos.z + 8.0;
    this.camPos = this.camPos || new THREE.Vector3(targetX, 4.6, targetZ);
    this.camPos.lerp(new THREE.Vector3(targetX, Math.max(3.2, newPos.y + 3.6), targetZ), Math.min(1, dt * 4.5));
    this.app.setCameraFromPos(this.camPos.x, this.camPos.y, this.camPos.z, this.cameraYaw, this.cameraPitch, newPos.x, newPos.y + 0.4, newPos.z - 3);

    // Goal reached
    const g = this.world.goal;
    if (Math.hypot(newPos.x - g.x, newPos.z - g.z) < 2.1 && newPos.y < 3.2) {
      this.finish();
    }
    if (this.toastTimer > 0) this.toastTimer -= dt;
    this.hud.draw();
  }

  finish() {
    this.state = 'complete';
    audio.play('goal');
    const huntTotal = this.world.marbles.length;
    const rank = rankFor(this.time, this.spec.parTime, this.huntFound.length, huntTotal, this.deaths);
    const score = this.mode === 'blitz'
      ? blitzScore(this.spec, { time: this.time, huntFound: this.huntFound.length, deaths: this.deaths, combo: 0 })
      : Math.round(1500 + Math.max(0, (this.spec.parTime - this.time) * 30) + this.huntFound.length * 250 + (rank === 'S' ? 500 : 0));
    if (this.mode === 'campaign') save.recordLevel(this.level, { time: this.time, score, rank, huntFound: this.huntFound });
    else save.recordBlitz(score, this.spec.stage);
    const unlocked = syncUnlocks(save);
    const result = { mode: this.mode, level: this.level, spec: this.spec, time: this.time, score, rank, deaths: this.deaths, huntFound: this.huntFound.length, huntTotal, unlocked };
    this.onComplete?.(result);
  }

  drawHUD(g, w, h) {
    if (this.state === 'idle') return;
    // Left: pillar-crowned charcoal plaque with the level name in condensed aqua.
    HUD.panel(g, 22, 18, 420, 106, 0.86);
    g.fillStyle = '#162432';
    for (let i = 0; i < 6; i++) g.fillRect(42 + i * 24, 10, 12, 12 - (i % 2) * 4);
    HUD.uiText(g, 'MOMENTUM  ·  ARCADE', 40, 42, 12, '#79F5F2', 'left', true);
    HUD.display(g, this.spec.name, 40, 76, 28);
    HUD.uiText(g, `${this.mode === 'blitz' ? `STAGE ${this.spec.stage} · ${this.spec.modifier.name}` : `LEVEL ${this.level} / 300`}  ·  PAR ${this.spec.parTime}s`, 40, 104, 12, '#b8d8e8');

    // Right: arcade scoreboard with glowing hunt marbles.
    HUD.panel(g, w - 302, 18, 280, 106, 0.86);
    HUD.uiText(g, 'TIME', w - 282, 42, 12, '#D93489', 'left', true);
    HUD.display(g, `${this.time.toFixed(1)}s`, w - 40, 74, 32, null, 'right');
    const total = this.world?.marbles.length ?? 5;
    for (let i = 0; i < total; i++) {
      const px = w - 282 + i * 20;
      g.beginPath(); g.arc(px, 96, 6, 0, Math.PI * 2);
      if (i < this.huntFound.length) {
        g.fillStyle = '#F5C77A'; g.shadowColor = '#F5C77A'; g.shadowBlur = 8; g.fill(); g.shadowBlur = 0;
      } else {
        g.strokeStyle = 'rgba(121,245,242,0.45)'; g.lineWidth = 1.5; g.stroke();
      }
    }
    HUD.uiText(g, `RESPAWN ${this.deaths}  ·  ${this.ballDef.name}`, w - 40, 102, 11, '#b8d8e8', 'right');

    // Original dry-brush white banner for the level callout.
    if (this.toastTimer > 0 && this.toast) {
      HUD.brush(g, w / 2 - 270, 138, 540, 54, 0.92);
      HUD.display(g, this.toast, w / 2, 175, 23, '#0e6390', 'center');
    }

    if (this.burnTimer > 0.05) {
      HUD.panel(g, w / 2 - 150, h - 108, 300, 44, 0.78);
      HUD.uiText(g, 'HEAT', w / 2 - 132, h - 80, 13, '#ff8030', 'left', true);
      HUD.bar(g, w / 2 - 72, h - 94, 200, 14, this.burnTimer / 2.4, '#ff5a24');
    }
    if (this.dashCharge > 0.02) {
      HUD.panel(g, w / 2 - 150, h - 160, 300, 44, 0.78);
      HUD.uiText(g, 'SPIN DASH', w / 2 - 132, h - 132, 13, '#79F5F2', 'left', true);
      HUD.bar(g, w / 2 - 20, h - 146, 150, 14, this.dashCharge, '#1BCEE9');
    }
    HUD.slab(g, 22, h - 50, 760, 32, 0.55);
    HUD.uiText(g, 'WASD / STICK roll  ·  SPACE / TRIGGER jump  ·  SHIFT / GRIP spin dash  ·  Z rewind  ·  R restart  ·  ESC menu', 36, h - 29, 12, '#d6eaf5');
  }
}
