import * as THREE from 'three';

/**
 * Unified input for PICO VR (WebXR / WebSpatial) and desktop browser playtesting.
 * VR: two 6DoF controllers with thumbsticks, trigger, grip and beam ray.
 * Desktop: WASD/arrows, mouse look (drag or pointer lock), Space jump, click primary.
 */
export class XRInput {
  constructor(renderer, camera, canvas) {
    this.renderer = renderer;
    this.camera = camera;
    this.canvas = canvas;
    this.rig = new THREE.Group();
    this.rig.name = 'PlayerRig';
    this.rig.add(camera);
    this.keys = new Set();
    this.mouse = { down: false, rightDown: false, x: 0, y: 0, dx: 0, dy: 0, locked: false };
    this.controllers = [];
    this.vrActive = false;
    this.onEnterVR = null;
    this.onExitVR = null;

    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local-floor');

    for (let i = 0; i < 2; i++) {
      const ctrl = renderer.xr.getController(i);
      const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -4)]);
      const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.55 }));
      ctrl.add(line);
      ctrl.userData.line = line;
      this.rig.add(ctrl);
      this.controllers.push(ctrl);
    }

    renderer.xr.addEventListener('sessionstart', () => {
      this.vrActive = true;
      this.onEnterVR?.();
    });
    renderer.xr.addEventListener('sessionend', () => {
      this.vrActive = false;
      this.onExitVR?.();
    });

    window.addEventListener('keydown', e => {
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousedown', e => {
      if (e.button === 0) this.mouse.down = true;
      if (e.button === 2) this.mouse.rightDown = true;
      if (!this.mouse.locked && e.button === 0 && !this.vrActive && canvas.requestPointerLock) {
        try { canvas.requestPointerLock(); } catch { /* ignore */ }
      }
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 0) this.mouse.down = false;
      if (e.button === 2) this.mouse.rightDown = false;
    });
    document.addEventListener('pointerlockchange', () => {
      this.mouse.locked = document.pointerLockElement === canvas;
    });
    window.addEventListener('mousemove', e => {
      this.mouse.dx += e.movementX || 0;
      this.mouse.dy += e.movementY || 0;
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  }

  get available() { return typeof navigator !== 'undefined' && !!navigator.xr; }

  async enterVR() {
    if (!this.available) return false;
    try {
      // Call requestSession directly inside the user activation (do not await
      // isSessionSupported first, which can consume transient activation).
      const session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
      });
      await this.renderer.xr.setSession(session);
      return true;
    } catch (err) {
      console.warn('[Momentum] VR session unavailable:', err);
      return false;
    }
  }

  async exitVR() {
    const session = this.renderer.xr.getSession();
    if (session) await session.end();
  }

  /** Poll controller gamepads + keyboard/mouse into one normalized input frame. */
  poll(dt = 1 / 60) {
    const out = {
      moveX: 0, moveZ: 0, jump: false, primary: false, secondary: false,
      bothGrips: false, lookX: 0, lookY: 0, beam: null, vr: this.vrActive,
    };
    if (this.vrActive) {
      const session = this.renderer.xr.getSession();
      if (session) {
        let i = 0, grips = 0;
        for (const src of session.inputSources) {
          const gp = src.gamepad;
          if (!gp) { i++; continue; }
          const ax = gp.axes || [];
          const stick = ax.length >= 4 ? [ax[2], ax[3]] : [ax[0] || 0, ax[1] || 0];
          const dead = v => Math.abs(v) < 0.16 ? 0 : v;
          const sx = dead(stick[0]), sy = dead(stick[1]);
          const primary = !!(gp.buttons[0]?.pressed || gp.buttons[1]?.pressed);
          const secondary = !!gp.buttons[2]?.pressed;
          if (secondary) grips++;
          const trigger = gp.buttons[0]?.value ?? 0;
          // Right hand steers; left hand also accepts stick input
          if (src.handedness === 'right' || i === 0) {
            out.moveX += sx;
            out.moveZ += sy;
            out.jump = out.jump || !!gp.buttons[4]?.pressed || !!gp.buttons[5]?.pressed || primary;
          } else {
            out.moveX += sx * 0.7;
            out.moveZ += sy * 0.7;
          }
          const ctrl = this.controllers[Math.min(i, 1)];
          if (ctrl) {
            const origin = new THREE.Vector3();
            const dir = new THREE.Vector3(0, 0, -1);
            ctrl.getWorldPosition(origin);
            dir.applyQuaternion(ctrl.getWorldQuaternion(new THREE.Quaternion())).normalize();
            if (!out.beam || (src.handedness === 'right' && i > 0)) {
              out.beam = { origin, direction: dir, active: primary || trigger > 0.15, strength: Math.max(primary ? 1 : 0, trigger) };
            }
            ctrl.userData.line.material.opacity = primary ? 0.95 : 0.35;
          }
          out.primary = out.primary || primary;
          out.secondary = out.secondary || secondary;
          i++;
        }
      }
      out.bothGrips = grips >= 2;
      out.moveX = Math.max(-1, Math.min(1, out.moveX));
      out.moveZ = Math.max(-1, Math.min(1, out.moveZ));
      return out;
    }
    // Desktop
    const k = this.keys;
    out.moveX = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    out.moveZ = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    out.jump = k.has('Space');
    out.primary = this.mouse.down;
    out.secondary = this.mouse.rightDown || k.has('ShiftLeft');
    out.lookX = this.mouse.dx * 0.0028;
    out.lookY = this.mouse.dy * 0.0028;
    this.mouse.dx = 0; this.mouse.dy = 0;
    // Desktop flashlight originates from camera centre
    const origin = new THREE.Vector3();
    const direction = new THREE.Vector3();
    this.camera.getWorldPosition(origin);
    this.camera.getWorldDirection(direction);
    out.beam = { origin, direction, active: this.mouse.down || k.has('KeyF'), strength: this.mouse.down || k.has('KeyF') ? 1 : 0 };
    return out;
  }

  keyPressed(code) { return this.keys.has(code); }
}
