import * as THREE from 'three';

/** Lightweight pooled particle system for snow, embers, steam, splashes and sparks. */
export class Particles {
  constructor(scene, max = 600) {
    this.max = max;
    this.items = [];
    const geo = new THREE.BufferGeometry();
    this.positions = new Float32Array(max * 3);
    this.colors = new Float32Array(max * 3);
    this.sizes = new Float32Array(max);
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.18, vertexColors: true, transparent: true, opacity: 0.9,
      depthWrite: false, sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;
  }
  spawn(pos, vel, color = 0xffffff, life = 1, size = 0.15) {
    if (this.items.length >= this.max) this.items.shift();
    const c = new THREE.Color(color);
    this.items.push({
      p: { ...pos }, v: { ...vel }, life, maxLife: life, r: c.r, g: c.g, b: c.b, size,
    });
  }
  burst(pos, count, color, opts = {}) {
    const speed = opts.speed ?? 3;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const b = (Math.random() - .5) * Math.PI;
      this.spawn(pos, {
        x: Math.cos(a) * Math.cos(b) * speed * (0.4 + Math.random()),
        y: Math.abs(Math.sin(b)) * speed * (0.4 + Math.random()) + (opts.up ?? 1),
        z: Math.sin(a) * Math.cos(b) * speed * (0.4 + Math.random()),
      }, color, opts.life ?? 0.7, opts.size ?? 0.16);
    }
  }
  update(dt, gravity = -4) {
    let n = 0;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life -= dt;
      if (p.life <= 0) { this.items.splice(i, 1); continue; }
      p.v.y += gravity * dt;
      p.p.x += p.v.x * dt; p.p.y += p.v.y * dt; p.p.z += p.v.z * dt;
      const fade = p.life / p.maxLife;
      this.positions[n * 3] = p.p.x;
      this.positions[n * 3 + 1] = p.p.y;
      this.positions[n * 3 + 2] = p.p.z;
      this.colors[n * 3] = p.r * fade;
      this.colors[n * 3 + 1] = p.g * fade;
      this.colors[n * 3 + 2] = p.b * fade;
      n++;
    }
    this.geo.setDrawRange(0, n);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
  clear() { this.items.length = 0; this.geo.setDrawRange(0, 0); }
  dispose() { this.points.parent?.remove(this.points); this.geo.dispose(); this.points.material.dispose(); }
}
