import * as THREE from 'three';
import { ELEMENTS } from '../../core/elements.js';
import { elementMaterial, skyDome } from '../../core/textures.js';
import { Particles } from '../../core/particles.js';
import { CELL } from './voxels.js';

const matCache = new Map();
function voxelMaterial(element, lit, invert = false) {
  const q = Math.max(0, Math.min(4, Math.round((invert ? 1 - lit : lit) * 4)));
  const key = `${element}-${q}-${invert}`;
  if (matCache.has(key)) return matCache.get(key);
  const def = ELEMENTS[element] || ELEMENTS.marble;
  const base = new THREE.Color(def.color);
  const frozen = new THREE.Color(0x5b7396);
  const color = frozen.clone().lerp(base, q / 4);
  const hot = ['fire', 'lava'].includes(element);
  const mat = new THREE.MeshStandardMaterial({
    color,
    map: elementMaterial(element).map,
    roughness: def.rough,
    metalness: def.metal,
    emissive: hot ? new THREE.Color(def.color) : new THREE.Color(0x0b1628),
    emissiveIntensity: hot ? 0.15 + 0.55 * (q / 4) : 0.15 * (1 - q / 4),
  });
  matCache.set(key, mat);
  return mat;
}

export class LocalTimeRenderer {
  constructor(scene, physics, spec) {
    this.scene = scene;
    this.physics = physics;
    this.spec = spec;
    this.root = new THREE.Group();
    this.root.name = `LocalTime-${spec.id}`;
    scene.add(this.root);
    this.particles = new Particles(this.root, 500);
    this.clusterMeshes = new Map();
    this.anchorMeshes = [];
    this.beamMeshes = [];
    this.time = 0;

    this.sky = skyDome('#070c1a', '#1c2942', '#314262');
    this.root.add(this.sky);
    this.scene.fog = new THREE.FogExp2(0x121c30, 0.024);
    this.scene.background = new THREE.Color(0x121c30);
    this.root.add(new THREE.HemisphereLight(0xb9d4ff, 0x1a1622, 0.75));
    const key = new THREE.DirectionalLight(0xffe4b0, 1.5);
    key.position.set(8, 16, 10);
    this.root.add(key);
    const rim = new THREE.DirectionalLight(0x5a9cff, 0.7);
    rim.position.set(-10, 6, -12);
    this.root.add(rim);

    this._buildGround();
    this._buildClusters();
    this._buildAnchors();
    this._buildGoal();
    this._buildBeam();
  }

  _buildGround() {
    const c = this.spec.ground;
    if (!c?.length) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const v of c) {
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
      minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
      minZ = Math.min(minZ, v.z); maxZ = Math.max(maxZ, v.z);
    }
    const geo = new THREE.BoxGeometry((maxX - minX + 1) * CELL, (maxY - minY + 1) * CELL, (maxZ - minZ + 1) * CELL);
    const mesh = new THREE.Mesh(geo, elementMaterial(c[0].m || 'marble'));
    mesh.position.set((minX + maxX) / 2 * CELL, (minY + maxY) / 2 * CELL, (minZ + maxZ) / 2 * CELL);
    this.root.add(mesh);
    // Physics body for the ground is registered by LocalTimeGame via a ground VoxelCluster.
    // Tiled grid overlay for scale
    const grid = new THREE.GridHelper((maxX - minX + 1) * CELL, maxX - minX + 1, 0x6889b8, 0x354666);
    grid.position.y = (maxY + 0.51) * CELL;
    this.root.add(grid);
  }

  _buildClusters() {
    for (const cl of this.physics.clusters.values()) this._addClusterMesh(cl);
  }

  _addClusterMesh(cl) {
    if (this.clusterMeshes.has(cl.id)) return;
    const group = new THREE.Group();
    const c = cl.latticeCenter();
    const cellGeo = new THREE.BoxGeometry(CELL * 0.98, CELL * 0.98, CELL * 0.98);
    const cellMeshes = [];
    for (const cell of cl.cells) {
      const mesh = new THREE.Mesh(cellGeo, voxelMaterial(cell.m, 0, false));
      mesh.position.set((cell.x - c.x) * CELL, (cell.y - c.y) * CELL, (cell.z - c.z) * CELL);
      mesh.userData.cell = cell;
      group.add(mesh);
      cellMeshes.push(mesh);
    }
    group.position.set(cl.state.pos.x, cl.state.pos.y, cl.state.pos.z);
    this.root.add(group);
    this.clusterMeshes.set(cl.id, { group, cellMeshes, cellGeo });
  }

  _buildAnchors() {
    for (const a of this.spec.anchors || []) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(a.radius * 0.55, 0.045, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xe3382f, transparent: true, opacity: 0.55 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(a.pos.x, a.pos.y + 0.05, a.pos.z);
      this.root.add(ring);
      this.anchorMeshes.push({ a, ring });
    }
  }

  _buildGoal() {
    const g = this.spec.goal;
    if (!g || !g.radius) return;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(g.radius * 0.8, 0.07, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.8 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(g.pos.x, g.pos.y, g.pos.z);
    this.root.add(ring);
    this.goalRing = ring;
  }

  _buildBeam() {
    const geo = new THREE.ConeGeometry(1, 1, 16, 1, true);
    geo.translate(0, -0.5, 0);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe4a8, transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    this.beamCone = new THREE.Mesh(geo, mat);
    this.beamCone.visible = false;
    this.root.add(this.beamCone);
    const spot = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.72, 24),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
    this.beamSpot = spot;
    this.root.add(spot);
  }

  update(dt, beam, invert = false) {
    this.time += dt;
    for (const cl of this.physics.clusters.values()) {
      const entry = this.clusterMeshes.get(cl.id);
      if (!entry) continue;
      entry.group.position.set(cl.state.pos.x, cl.state.pos.y, cl.state.pos.z);
      entry.group.quaternion.set(cl.state.rot.x, cl.state.rot.y, cl.state.rot.z, cl.state.rot.w);
      for (const mesh of entry.cellMeshes) {
        mesh.material = voxelMaterial(mesh.userData.cell.m, cl.lit, invert);
      }
    }
    for (const { a, ring } of this.anchorMeshes) {
      const live = this.anchorsLive?.[a.pos.x + ',' + a.pos.z] || false;
      ring.material.color.setHex(live ? 0x35f5b0 : 0xe3382f);
    }
    if (this.goalRing) this.goalRing.rotation.z += dt * 0.7;
    for (const p of this.physics.contactHalo) {
      if (Math.random() < 0.5) this.particles.burst(p, 2, 0x8fd4ff, { speed: 1.4, up: 0.4, life: 0.45, size: 0.09 });
    }
    for (const r of this.physics.reactions) {
      this.particles.burst(r.pos, 18, r.fx === 'cool' ? 0xdde9ef : 0xff9a30, { speed: 3, up: 2.5 });
    }
    this.particles.update(dt, -1.2);

    // Beam visual
    if (beam?.active) {
      const dist = beam.hit?.fraction != null ? Math.max(1, beam.hit.fraction * beam.maxDist) : 12;
      const radius = Math.max(0.35, Math.tan(beam.angle) * dist);
      this.beamCone.visible = true;
      this.beamCone.position.copy(beam.origin);
      this.beamCone.lookAt(beam.origin.clone().add(beam.direction));
      this.beamCone.scale.set(radius, radius, dist);
      this.beamSpot.visible = true;
      if (beam.hit) {
        const hp = new THREE.Vector3(beam.hit.point.x, beam.hit.point.y, beam.hit.point.z);
        const hn = beam.hit.normal ? new THREE.Vector3(beam.hit.normal.x, beam.hit.normal.y, beam.hit.normal.z) : new THREE.Vector3(0, 1, 0);
        this.beamSpot.position.copy(hp);
        this.beamSpot.lookAt(hp.clone().add(hn));
        this.beamSpot.scale.setScalar(Math.max(0.6, radius * 0.5));
      } else this.beamSpot.visible = false;
    } else {
      this.beamCone.visible = false;
      this.beamSpot.visible = false;
    }
  }

  dispose() {
    this.particles.dispose();
    this.root.traverse(o => o.geometry?.dispose?.());
    this.scene.remove(this.root);
    this.scene.fog = null;
  }
}
