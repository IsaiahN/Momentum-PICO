import * as THREE from 'three';
import { TILE, BIOMES } from './levels.js';
import { elementMaterial, skyDome, cloudSkyDome, cloudStoneMaterial, classicCloudMaterial, classicWallMaterial, classicPillarMaterial, classicBlueMaterial } from '../../core/textures.js';
import { ELEMENTS } from '../../core/elements.js';
import { Particles } from '../../core/particles.js';

/** Builds the Three.js + Box3D representation of a Momentum course. */
export class CourseWorld {
  constructor(scene, physics, spec, ballDef) {
    this.scene = scene;
    this.physics = physics;
    this.spec = spec;
    this.ballDef = ballDef;
    this.root = new THREE.Group();
    this.root.name = `Course-${spec.id}`;
    scene.add(this.root);
    this.particles = new Particles(this.root, 700);
    this.bodies = [];
    this.pillars = [];
    this.sweepers = [];
    this.marbles = [];
    this.tileMap = new Map();
    this.time = 0;
    this.biome = BIOMES.find(b => b.id === spec.biome) || BIOMES[0];
    this.goal = { x: spec.corridor[spec.length - 1] * TILE, y: 1.6, z: -(spec.length - 0.5) * TILE };
    this.spawn = { x: spec.corridor[0] * TILE, y: 1.1, z: 0 };

    this._buildEnvironment();
    this._buildTiles();
    if (this.spec.biome === 'causeway') this._buildCloudLayer();
    this._buildWalls();
    this._buildPillars();
    this._buildSweepers();
    this._buildHunt();
    this._buildGoal();
  }

  tileCoord(x, z) {
    return { gx: Math.round(x / TILE), gz: Math.round(-z / TILE) };
  }
  tileAt(x, z) {
    const { gx, gz } = this.tileCoord(x, z);
    return this.tileMap.get(`${gx},${gz}`) || null;
  }

  _buildEnvironment() {
    const b = this.biome;
    this.sky = this.spec.biome === 'causeway' ? cloudSkyDome() : skyDome(b.sky[0], b.sky[2], b.sky[1]);
    this.root.add(this.sky);
    this.scene.fog = new THREE.FogExp2(this.spec.biome === 'causeway' ? 0x3d7fb2 : b.fog, 0.0042);
    this.scene.background = new THREE.Color(b.fog);

    const hemi = new THREE.HemisphereLight(b.sky[1], 0x1b2230, 1.25);
    this.root.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.85);
    sun.position.set(22, 38, 18);
    this.root.add(sun);
    const fill = new THREE.DirectionalLight(b.sky[2], 0.55);
    fill.position.set(-18, 12, -30);
    this.root.add(fill);

    // Distant horizon islands for a sense of place (Mighty Coconut-style inhabited space).
    const islandGeo = new THREE.ConeGeometry(14, 22, 6);
    const islandMat = new THREE.MeshStandardMaterial({ color: b.fog, roughness: 1, flatShading: true });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const dist = 85 + (i % 3) * 24;
      const m = new THREE.Mesh(islandGeo, islandMat);
      m.position.set(Math.cos(a) * dist, -12 - (i % 4) * 3, -this.spec.length * TILE * 0.5 + Math.sin(a) * dist);
      m.scale.setScalar(0.7 + (i % 5) * 0.22);
      this.root.add(m);
    }
  }

  _buildTiles() {
    // Group tiles by element into InstancedMeshes for draw-call efficiency on PICO.
    const groups = new Map();
    for (const t of this.spec.tiles) {
      if (!groups.has(t.element)) groups.set(t.element, []);
      groups.get(t.element).push(t);
      this.tileMap.set(`${t.x},${t.z}`, t);
    }
    const box = new THREE.BoxGeometry(TILE * 0.98, 0.5, TILE * 0.98);
    for (const [element, list] of groups) {
      const mat = this.spec.biome === 'causeway' && element === 'marble'
        ? cloudStoneMaterial() : elementMaterial(element);
      const inst = new THREE.InstancedMesh(box, mat, list.length);
      const dummy = new THREE.Object3D();
      list.forEach((t, i) => {
        const px = t.x * TILE, pz = -t.z * TILE;
        const isHazard = ['fire', 'lava', 'wind', 'steam'].includes(element);
        const py = isHazard ? -0.22 : (t.bounce ? -0.18 : -0.25);
        dummy.position.set(px, py, pz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        const body = this.physics.addBox({
          type: 'static',
          position: { x: px, y: -0.25, z: pz },
          halfExtents: { x: TILE * 0.49, y: 0.25, z: TILE * 0.49 },
          friction: (ELEMENTS[element] || ELEMENTS.stone).friction,
          restitution: 0.12,
          meta: { kind: 'surface', element, bounce: !!t.bounce, x: t.x, z: t.z },
        });
        this.bodies.push(body);
        if (t.bounce) {
          const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 0.16, 16),
            new THREE.MeshStandardMaterial({ color: 0x35f5b0, emissive: 0x1aa877, emissiveIntensity: 0.7, roughness: 0.3 }));
          pad.position.set(px, 0.08, pz);
          this.root.add(pad);
        }
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.receiveShadow = true;
      this.root.add(inst);
    }

    // Elemental emissive overlays (fire/lava/wind/steam) to make hazards unmistakable.
    const glow = new THREE.BoxGeometry(TILE * 0.92, 0.06, TILE * 0.92);
    for (const t of this.spec.tiles) {
      if (!['fire', 'lava', 'wind', 'steam'].includes(t.element)) continue;
      const m = new THREE.Mesh(glow, elementMaterial(t.element, { transparent: true, opacity: 0.9 }));
      m.position.set(t.x * TILE, 0.03, -t.z * TILE);
      m.userData.fxTile = t;
      this.root.add(m);
    }
  }

  /** One continuous drifting cloud sheet across the classic causeway, like the original game. */
  _buildCloudLayer() {
    const len = this.spec.length * TILE;
    const w = (this.spec.width + 0.6) * TILE;
    const mat = classicCloudMaterial();
    mat.map.repeat.set(Math.max(1, w / 16), Math.max(2, len / 18));
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, len), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(0, 0.025, -len * 0.5 + TILE * 0.5);
    plane.renderOrder = 2;
    this.root.add(plane);
    this.cloudLayer = mat.map;
  }

  _buildWalls() {
    const { halfW, length, biome } = this.spec;
    const b = this.biome;
    const wallMat = biome === 'causeway' ? classicWallMaterial() : elementMaterial(b.wall);
    for (const side of [-1, 1]) {
      // Keep side walls strictly outside the outermost track tile (important on width-3 courses).
      const x = side * (halfW + 0.68) * TILE;
      const zCenter = -(length * TILE) * 0.5;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.35, length * TILE + 2), wallMat);
      mesh.position.set(x, 0.42, zCenter);
      this.root.add(mesh);
      this.bodies.push(this.physics.addBox({
        type: 'static',
        position: { x, y: 0.42, z: zCenter },
        halfExtents: { x: 0.23, y: 0.68, z: (length * TILE + 2) / 2 },
        restitution: 0.5,
        meta: { kind: 'wall', side },
      }));
      // Rhythmic wall pilasters for speed perception.
      const postGeo = new THREE.BoxGeometry(0.7, 2.0, 0.7);
      for (let z = 0; z < length; z += 4) {
        const p = new THREE.Mesh(postGeo, wallMat);
        p.position.set(x + side * 0.1, 0.75, -z * TILE);
        this.root.add(p);
      }
    }
  }

  _buildPillars() {
    // Original Momentum pillars were dark charcoal slabs with bright blue arches.
    const isClassic = this.spec.biome === 'causeway';
    const mat = isClassic ? classicPillarMaterial() : elementMaterial('crimson');
    const capMat = elementMaterial(isClassic ? 'cobalt' : 'metal');
    const baseGeo = new THREE.BoxGeometry(0.9, 1, 0.9);
    for (const p of this.spec.pillars) {
      const mesh = new THREE.Mesh(baseGeo, mat);
      mesh.scale.y = p.height;
      const bx = p.x * TILE, bz = -p.z * TILE;
      mesh.position.set(bx, p.height * 0.5, bz);
      this.root.add(mesh);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.18, 8), capMat);
      cap.position.set(bx, p.height + 0.08, bz);
      this.root.add(cap);
      this.pillars.push({ spec: p, mesh, cap, x: bx, z: bz, half: 0.45 });
    }
    if (isClassic) {
      const beamGeo = new THREE.BoxGeometry((this.spec.width + 1.6) * TILE, 0.42, 0.5);
      const legGeo = new THREE.BoxGeometry(0.5, 3.4, 0.5);
      const beamMat = classicBlueMaterial();
      const wallX = (this.spec.halfW + 0.68) * TILE;
      for (let z = 8; z < this.spec.length - 4; z += 8) {
        const pz = -z * TILE;
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.set(0, 3.35, pz);
        this.root.add(beam);
        for (const s of [-1, 1]) {
          const leg = new THREE.Mesh(legGeo, beamMat);
          leg.position.set(s * wallX, 1.7, pz);
          this.root.add(leg);
        }
      }
    }
  }

  _buildSweepers() {
    const mat = elementMaterial('metal');
    for (const s of this.spec.sweepers) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(s.length * 2, 0.35, 0.4), mat);
      mesh.position.set(s.x * TILE, 1.1, -s.z * TILE);
      this.root.add(mesh);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.2, 10), elementMaterial('obsidian'));
      hub.position.set(s.x * TILE, 1.1, -s.z * TILE);
      this.root.add(hub);
      this.sweepers.push({ spec: s, mesh });
    }
  }

  _buildHunt() {
    const geo = new THREE.IcosahedronGeometry(0.32, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xff9c1a, emissiveIntensity: 0.65, metalness: 0.7, roughness: 0.22 });
    for (const h of this.spec.hunt) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(h.x * TILE, h.y, -h.z * TILE);
      this.root.add(mesh);
      this.marbles.push({ ...h, mesh, collected: false });
    }
  }

  _buildGoal() {
    const g = this.goal;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.16, 10, 28),
      new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffb838, emissiveIntensity: 0.8, metalness: 0.5, roughness: 0.25 }));
    ring.position.set(g.x, g.y, g.z);
    this.root.add(ring);
    this.goalRing = ring;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 5, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.set(g.x, g.y + 2.2, g.z);
    this.root.add(beam);
    // Finish floor slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(TILE * 2.2, 0.5, TILE * 1.6), elementMaterial('marble'));
    slab.position.set(g.x, -0.25, g.z);
    this.root.add(slab);
    this.bodies.push(this.physics.addBox({
      type: 'static', position: { x: g.x, y: -0.25, z: g.z },
      halfExtents: { x: TILE * 1.1, y: 0.25, z: TILE * 0.8 },
      meta: { kind: 'goal' },
    }));
  }

  update(dt) {
    this.time += dt;
    if (this.cloudLayer) this.cloudLayer.offset.y -= dt * 0.035;
    for (const p of this.pillars) {
      const s = p.spec;
      if (s.kind === 'moving') {
        p.x = s.x * TILE + Math.sin(this.time * s.speed + s.phase) * s.amp;
        p.mesh.position.x = p.x;
        p.cap.position.x = p.x;
      }
    }
    for (const s of this.sweepers) {
      s.mesh.rotation.y = this.time * s.spec.speed + s.spec.phase;
    }
    for (const m of this.marbles) {
      if (m.collected) continue;
      m.mesh.rotation.y += dt * 2.4;
      m.mesh.position.y = m.y + Math.sin(this.time * 3 + m.x) * 0.14;
    }
    if (this.goalRing) this.goalRing.rotation.z += dt * 0.8;
    // Ambient biome particles (snowfall / embers / steam)
    if (['glacier', 'frost', 'crystal'].includes(this.spec.biome)) {
      for (let i = 0; i < 2; i++) {
        this.particles.spawn({ x: (Math.random() - .5) * 24, y: 8, z: -Math.random() * this.spec.length * TILE },
          { x: (Math.random() - .5) * 0.6, y: -1.2, z: 0 }, 0xeef8ff, 5, 0.14);
      }
    } else if (['foundry', 'magma', 'ashfall'].includes(this.spec.biome)) {
      for (let i = 0; i < 2; i++) {
        this.particles.spawn({ x: (Math.random() - .5) * 20, y: 0.2, z: -Math.random() * this.spec.length * TILE },
          { x: (Math.random() - .5) * 0.8, y: 1.4, z: 0 }, 0xff8030, 1.8, 0.16);
      }
    }
    this.particles.update(dt, -0.3);
  }

  /** Analytic check against pillars and rotating sweepers. Returns 'obstacle' or null. */
  checkObstacles(pos, radius) {
    for (const p of this.pillars) {
      if (Math.abs(pos.x - p.x) < p.half + radius && Math.abs(pos.z - p.z) < p.half + radius && pos.y < p.spec.height + 0.5) {
        return 'obstacle';
      }
    }
    for (const s of this.sweepers) {
      const cx = s.spec.x * TILE, cz = -s.spec.z * TILE;
      const dx = pos.x - cx, dz = pos.z - cz;
      const d = Math.hypot(dx, dz);
      if (d > s.spec.length + radius || d < 0.4) continue;
      const ang = Math.atan2(dz, dx);
      const bar = Math.atan2(Math.sin(this.time * s.spec.speed + s.spec.phase), Math.cos(this.time * s.spec.speed + s.spec.phase));
      const diff = Math.abs(Math.atan2(Math.sin(ang - bar), Math.cos(ang - bar)));
      if (diff < 0.14 && pos.y < 1.7) return 'obstacle';
    }
    return null;
  }

  dispose() {
    this.particles.dispose();
    this.root.traverse(obj => {
      if (obj.geometry && obj.geometry !== this.particles.geo) obj.geometry.dispose?.();
    });
    this.scene.remove(this.root);
    this.scene.fog = null;
  }
}
