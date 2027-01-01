import * as THREE from 'three';
import { ELEMENTS } from './elements.js';

/**
 * Intentional ball/ground separation for Momentum: Arcadia Dash.
 *
 * The player marble is the only thing you steer, so it has to stay readable on
 * every floor from snow white to obsidian black. We combine:
 *   1. a faceted core with a dark equator band (spin reads clearly),
 *   2. a contrast-aware silhouette rim (dark on pale floors, luminous on dark floors),
 *   3. a soft Fresnel halo tinted by the ball's own trail color,
 *   4. a contact shadow that shrinks and fades with height.
 * Rim and halo adapt live to the tile under the ball, so a white marble rolling
 * across snow gets a crisp navy outline while a dark marble on obsidian glows.
 */

function srgbChannel(c) {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex) {
  const r = srgbChannel(((hex >> 16) & 255) / 255);
  const g = srgbChannel(((hex >> 8) & 255) / 255);
  const b = srgbChannel((hex & 255) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function radialTexture(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  for (const [at, col] of stops) grd.addColorStop(at, col);
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const shadowTex = () => radialTexture([
  [0, 'rgba(3,12,24,0.62)'], [0.55, 'rgba(3,12,24,0.28)'], [1, 'rgba(3,12,24,0)'],
]);
const haloTex = () => radialTexture([
  [0, 'rgba(255,255,255,0.55)'], [0.42, 'rgba(255,255,255,0.22)'], [1, 'rgba(255,255,255,0)'],
]);

export function createBallVisuals(ballDef, radius) {
  const group = new THREE.Group();

  // Core: faceted like the original Momentum marble, band makes spin legible.
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(radius, 2),
    new THREE.MeshStandardMaterial({
      color: ballDef.color, metalness: 0.30, roughness: 0.18, flatShading: true,
      emissive: ballDef.color, emissiveIntensity: 0.14,
    })
  );
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.008, radius * 1.008, radius * 0.40, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: ballDef.accent, metalness: 0.55, roughness: 0.28, side: THREE.DoubleSide })
  );
  group.add(core, band);

  // Silhouette rim: inverted hull, dark on bright floors, bright on dark floors.
  const rimMat = new THREE.MeshBasicMaterial({
    color: 0x082238, side: THREE.BackSide, transparent: true, opacity: 0.55, depthWrite: false,
  });
  const rim = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.075, 20, 14), rimMat);
  group.add(rim);

  // Fresnel halo gives the ball a subtle self-lit edge without washing out the scene.
  const haloMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(ballDef.trail || ballDef.color) },
      uStrength: { value: 0.55 },
    },
    vertexShader: `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor; uniform float uStrength;
      varying vec3 vN; varying vec3 vV;
      void main() {
        float f = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 2.4);
        gl_FragColor = vec4(uColor, f * uStrength);
      }
    `,
  });
  const fresnel = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.12, 20, 14), haloMat);
  group.add(fresnel);

  // Soft glow billboard behind the ball for extra separation on dark ground.
  const glowMat = new THREE.SpriteMaterial({
    map: haloTex(), color: ballDef.trail || ballDef.color, transparent: true,
    opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const glow = new THREE.Sprite(glowMat);
  glow.scale.setScalar(radius * 3.4);
  group.add(glow);

  // Contact shadow on the floor (separate object so it does not rotate with the ball).
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 3.0, radius * 3.0),
    new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: 0.8 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = 3;

  const ballLum = luminance(ballDef.color);
  let lastGround = -1;

  /** Adapt rim, halo and shadow to the tile currently under the marble. */
  function adaptToGround(elementKey) {
    const def = ELEMENTS[elementKey] || ELEMENTS.stone;
    const groundLum = luminance(def.color);
    // Dark blue cloudstone floor in SKY CAUSEWAY is tinted; treat it as mid-dark.
    const key = `${elementKey}:${ballDef.id}`;
    if (key === lastGround) return;
    lastGround = key;

    const ratio = contrastRatio(ballDef.color, def.color);
    const lightFloor = groundLum > 0.42;
    // When the ball and floor are close in value, make the outline do the work.
    const urgency = Math.max(0, Math.min(1, (2.6 - ratio) / 1.6));
    rimMat.color.setHex(lightFloor ? 0x071b30 : 0xbdf6ff);
    rimMat.opacity = (lightFloor ? 0.45 : 0.22) + urgency * (lightFloor ? 0.45 : 0.48);
    haloMat.uniforms.uStrength.value = (lightFloor ? 0.18 : 0.38) + (1 - Math.abs(ballLum - groundLum)) * 0.18;
    glowMat.opacity = (lightFloor ? 0.06 : 0.20) + urgency * (lightFloor ? 0.04 : 0.26);
  }

  function update(pos, groundElement = 'stone') {
    adaptToGround(groundElement);
    shadow.position.set(pos.x, 0.035, pos.z);
    const lift = Math.max(0, pos.y - radius);
    const s = Math.max(0.35, 1 - lift * 0.16);
    shadow.scale.setScalar(s);
    shadow.material.opacity = Math.max(0.12, 0.82 - lift * 0.22);
  }

  return { group, shadow, update };
}
