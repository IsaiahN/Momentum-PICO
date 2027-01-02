import * as THREE from 'three';
import { ELEMENTS } from './elements.js';
import { assetUrl } from './assets.js';

/** Procedural canvas textures: zero external image dependencies, offline-safe on PICO. */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function makeCanvas(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}

function tex(c, repeat = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

function speckle(ctx, size, seed, count = 1800, alpha = 0.06) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = r() * size, y = r() * size, v = r() > .5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * (0.3 + r() * 0.7)})`;
    ctx.fillRect(x, y, 1 + r() * 2.5, 1 + r() * 2.5);
  }
}

function baseTexture(key) {
  const size = 256;
  const [c, g] = makeCanvas(size);
  const col = new THREE.Color(ELEMENTS[key]?.color ?? 0xd9d2c5);
  const hex = '#' + col.getHexString();
  g.fillStyle = hex; g.fillRect(0, 0, size, size);
  const r = rng(key.length * 131 + 17);
  switch (key) {
    case 'snow':
      for (let i = 0; i < 120; i++) {
        const x = r() * size, y = r() * size, rad = 6 + r() * 26;
        const grd = g.createRadialGradient(x, y, 0, x, y, rad);
        grd.addColorStop(0, 'rgba(255,255,255,0.25)'); grd.addColorStop(1, 'rgba(190,220,255,0)');
        g.fillStyle = grd; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
      }
      speckle(g, size, 21, 900, 0.04);
      break;
    case 'ice':
      g.strokeStyle = 'rgba(255,255,255,0.42)'; g.lineWidth = 1.5;
      for (let i = 0; i < 28; i++) {
        const x = r() * size, y = r() * size, a = r() * Math.PI * 2, len = 25 + r() * 80;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
      }
      break;
    case 'lava':
      for (let i = 0; i < 65; i++) {
        const x = r() * size, y = r() * size, rad = 10 + r() * 38;
        const grd = g.createRadialGradient(x, y, 0, x, y, rad);
        grd.addColorStop(0, r() > .4 ? 'rgba(255,230,90,0.55)' : 'rgba(255,120,20,0.45)');
        grd.addColorStop(1, 'rgba(120,10,0,0)');
        g.fillStyle = grd; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
      }
      break;
    case 'fire':
      for (let i = 0; i < 90; i++) {
        const x = r() * size, y = size - r() * size * .7, h = 20 + r() * 90;
        const grd = g.createLinearGradient(x, y, x, y - h);
        grd.addColorStop(0, 'rgba(255,240,120,0.65)'); grd.addColorStop(.5, 'rgba(255,120,30,0.4)'); grd.addColorStop(1, 'rgba(255,60,0,0)');
        g.fillStyle = grd; g.fillRect(x, y - h, 8 + r() * 14, h);
      }
      break;
    case 'water':
      g.strokeStyle = 'rgba(220,250,255,0.35)'; g.lineWidth = 2;
      for (let y = 8; y < size; y += 22) {
        g.beginPath();
        for (let x = 0; x <= size; x += 16) g.lineTo(x, y + Math.sin(x * .08 + y) * 4);
        g.stroke();
      }
      break;
    case 'wood':
      for (let y = 0; y < size; y += 5) {
        g.fillStyle = r() > .5 ? 'rgba(90,52,20,0.16)' : 'rgba(235,195,140,0.14)';
        g.fillRect(0, y, size, 2 + r() * 3);
      }
      break;
    case 'stone': case 'slate': case 'obsidian': case 'marble': case 'terracotta':
      for (let i = 0; i < 90; i++) {
        const x = r() * size, y = r() * size, rad = 8 + r() * 38;
        const grd = g.createRadialGradient(x, y, 0, x, y, rad);
        grd.addColorStop(0, r() > .5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)');
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grd; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
      }
      if (key === 'terracotta') {
        g.strokeStyle = 'rgba(70,30,15,0.22)'; g.lineWidth = 3;
        for (let y = 0; y < size; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(size, y); g.stroke(); }
        for (let x = 0; x < size; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, size); g.stroke(); }
      }
      if (key === 'marble') {
        // Cloud-like blue wisps over white stone, echoing the original sky corridor.
        for (let i = 0; i < 45; i++) {
          const x = r() * size, y = r() * size, rad = 12 + r() * 40;
          const cg = g.createRadialGradient(x, y, 0, x, y, rad);
          cg.addColorStop(0, r() > .4 ? 'rgba(120,190,230,0.18)' : 'rgba(255,255,255,0.28)');
          cg.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = cg; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
        }
        g.strokeStyle = 'rgba(60,100,135,0.12)'; g.lineWidth = 1.5;
        for (let i = 0; i < 10; i++) {
          g.beginPath(); g.moveTo(0, r() * size); g.bezierCurveTo(size * .3, r() * size, size * .7, r() * size, size, r() * size); g.stroke();
        }
      }
      speckle(g, size, key.length * 7, 1600, 0.05);
      break;
    case 'metal':
      for (let y = 0; y < size; y += 3) {
        g.fillStyle = `rgba(255,245,210,${0.02 + r() * 0.06})`; g.fillRect(0, y, size, 1);
      }
      break;
    case 'glass':
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2;
      for (let i = 0; i <= size; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, size); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(size, i); g.stroke(); }
      break;
    case 'wind': case 'steam':
      g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 2;
      for (let i = 0; i < 20; i++) {
        const y = r() * size, x = r() * size;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30, y - 10, x + 70, y); g.stroke();
      }
      break;
    default: speckle(g, size, 33, 1200, 0.04);
  }
  return tex(c);
}

const cache = new Map();

export function elementMaterial(key, opts = {}) {
  const cacheKey = key + JSON.stringify(opts);
  if (cache.has(cacheKey)) return cache.get(cacheKey);
  const def = ELEMENTS[key] || ELEMENTS.stone;
  const emissive = ['lava', 'fire'].includes(key) ? def.color : 0x000000;
  const mat = new THREE.MeshStandardMaterial({
    map: baseTexture(key),
    color: opts.tint ?? 0xffffff,
    roughness: def.rough,
    metalness: def.metal,
    emissive,
    emissiveIntensity: emissive ? (key === 'lava' ? 0.55 : 0.35) : 0,
    transparent: !!opts.transparent || ['water', 'wind', 'steam', 'fire'].includes(key),
    opacity: opts.opacity ?? (['water'].includes(key) ? 0.62 : ['wind', 'steam', 'fire'].includes(key) ? 0.42 : 1),
    side: opts.side ?? THREE.FrontSide,
    depthWrite: !['water', 'wind', 'steam'].includes(key),
  });
  cache.set(cacheKey, mat);
  return mat;
}

/** Loads an optimized texture derived from the original Momentum Unity project. */
function legacyTexture(file, repeat = 1) {
  const t = new THREE.TextureLoader().load(assetUrl(`/textures/${file}?v=4`));
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

function cachedMat(key, factory) {
  if (!cache.has(key)) cache.set(key, factory());
  return cache.get(key);
}

/** Blue triangular stone from the original Ground.mat floor texture. */
export function cloudStoneMaterial() {
  return cachedMat('__cloudstone', () => new THREE.MeshStandardMaterial({
    map: legacyTexture('classic-floor.webp'), color: 0x2797c1, roughness: 0.68, metalness: 0.06,
  }));
}

/** Drifting white cloud layer over the blue stone, from the original cubemap sky. */
export function classicCloudMaterial() {
  return cachedMat('__classicclouds', () => new THREE.MeshBasicMaterial({
    map: legacyTexture('classic-clouds.webp'), transparent: true, opacity: 0.85,
    depthWrite: false, side: THREE.DoubleSide, fog: false,
  }));
}

/** Light blue stone blocks from the original corridor side walls. */
export function classicWallMaterial() {
  return cachedMat('__classicwall', () => new THREE.MeshStandardMaterial({
    map: legacyTexture('classic-floor.webp'), color: 0x9dc3d8, roughness: 0.78, metalness: 0.03,
  }));
}

/** Crumpled charcoal paper from the original Momentum pillar material. */
export function classicPillarMaterial() {
  return cachedMat('__classicpillar', () => new THREE.MeshStandardMaterial({
    map: legacyTexture('classic-pillar.webp'), color: 0xb9b3b0, roughness: 0.86, metalness: 0.02,
  }));
}

/** Scratched blue texture from the original Momentum arches. */
export function classicBlueMaterial() {
  return cachedMat('__classicblue', () => new THREE.MeshStandardMaterial({
    map: legacyTexture('classic-blue.webp'), color: 0x8be8ff, roughness: 0.35, metalness: 0.08,
    emissive: 0x0b4f7a, emissiveIntensity: 0.25,
  }));
}

/** Deep blue sky and puffy clouds extracted from the original game's cubemap. */
export function cloudSkyDome() {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(320, 28, 18),
    new THREE.MeshBasicMaterial({ map: legacyTexture('classic-sky.webp'), side: THREE.BackSide, depthWrite: false, fog: false })
  );
  mesh.renderOrder = -1000;
  return mesh;
}

export function skyDome(topHex, bottomHex, horizonHex) {
  const c = document.createElement('canvas');
  c.width = 8; c.height = 256;
  const g = c.getContext('2d');
  // SphereGeometry + CanvasTexture maps higher elevations to larger canvas Y,
  // so the gradient is authored bottom-to-top.
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, bottomHex);
  grd.addColorStop(0.50, horizonHex);
  grd.addColorStop(0.92, topHex);
  g.fillStyle = grd; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(320, 24, 16), mat);
  mesh.renderOrder = -1000;
  return mesh;
}
