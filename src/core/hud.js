import * as THREE from 'three';
import { assetUrl } from './assets.js';

/**
 * One 2D canvas drives both the desktop DOM overlay and an in-world VR HUD plane.
 * WebXR does not render DOM overlays, so the same canvas becomes a CanvasTexture
 * attached in front of the camera when a headset session starts.
 *
 * Visual language comes straight from the original Momentum (2020):
 * crumpled dark charcoal pillar slabs, scratched cyan blue arches, dry-brush
 * white paint banners, and the original menu gradient #79F5F2 -> #1BCEE9 ->
 * #D10FB4 -> #D93489. The substrate is rough; numerals stay crisp.
 */

const FONT_UI = '"Open Sans Momentum", "Open Sans", "Segoe UI", system-ui, sans-serif';
const FONT_DISPLAY = 'Impact, "Arial Narrow", "Open Sans Momentum", sans-serif';

const CYAN = '#1BCEE9';
const AQUA = '#79F5F2';
const MAGENTA = '#D10FB4';
const ROSE = '#D93489';

function loadImage(url) {
  const img = new Image();
  img.src = url;
  return img;
}

const img = {
  stone: loadImage(assetUrl('/textures/classic-pillar.webp?v=4')),
  blue: loadImage(assetUrl('/textures/classic-blue.webp?v=4')),
  brush: loadImage(assetUrl('/textures/cloud-brush.webp?v=4')),
};

// Bundle the original game's Open Sans files so WebXR works offline.
for (const [family, file, weight] of [
  ['Open Sans Momentum', '/fonts/OpenSans-Regular.ttf', '400'],
  ['Open Sans Momentum', '/fonts/OpenSans-Bold.ttf', '700'],
  ['Open Sans Momentum', '/fonts/OpenSans-ExtraBold.ttf', '800'],
]) {
  try {
    const face = new FontFace(family, `url(${assetUrl(file)})`, { weight });
    face.load().then(f => document.fonts.add(f)).catch(() => {});
  } catch { /* system fallback */ }
}

/** Deterministic rough-edge polygon so a slab never shimmers between frames. */
function roughPath(g, x, y, w, h, seed = 0) {
  const jitter = (i) => {
    const v = Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453;
    return (v - Math.floor(v)) * 2 - 1;
  };
  const segX = Math.max(4, Math.round(w / 46));
  const segY = Math.max(3, Math.round(h / 38));
  g.beginPath();
  let n = 0;
  for (let i = 0; i <= segX; i++) {
    const px = x + (w * i) / segX;
    const py = y + jitter(n++) * 2.6;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  for (let i = 1; i <= segY; i++) {
    g.lineTo(x + w + jitter(n++) * 2.6, y + (h * i) / segY);
  }
  for (let i = segX - 1; i >= 0; i--) {
    g.lineTo(x + (w * i) / segX, y + h + jitter(n++) * 2.6);
  }
  for (let i = segY - 1; i >= 1; i--) {
    g.lineTo(x + jitter(n++) * 2.6, y + (h * i) / segY);
  }
  g.closePath();
}

export class HUD {
  constructor(container, xr) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1280;
    this.canvas.height = 720;
    this.canvas.id = 'hud-canvas';
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.plane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.65),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, opacity: 0.94, depthTest: false, depthWrite: false })
    );
    // Comfortable VR viewing distance (2.1 m), near eye level, top arc kept clear.
    this.plane.position.set(0, -0.05, -2.1);
    this.plane.renderOrder = 999;
    this.plane.visible = false;
    xr.camera.add(this.plane);
    this.xr = xr;
    xr.onEnterVR = () => { this.plane.visible = true; this.canvas.classList.add('vr-mode'); };
    xr.onExitVR = () => { this.plane.visible = false; this.canvas.classList.remove('vr-mode'); };
    this.renderFn = null;
    this.footer = '';
    this._patterns = new WeakMap();
    HUD.instance = this;
  }

  setRenderer(fn) { this.renderFn = fn; }

  draw() {
    if (!this.renderFn) return;
    // Throttle the 1280x720 HUD canvas texture upload to ~24 Hz in VR to save
    // fill-rate and GPU bandwidth on PICO stand-alone hardware.
    this._frame = (this._frame || 0) + 1;
    if (this.xr.vrActive && this._frame % 3 !== 0) return;
    const g = this.ctx;
    this._syncPatterns(g);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.renderFn(g, this.canvas.width, this.canvas.height);
    if (this.footer) {
      HUD.uiText(g, this.footer, this.canvas.width - 20, this.canvas.height - 14, 12, 'rgba(121,245,242,0.72)', 'right');
    }
    this.texture.needsUpdate = true;
  }

  _pattern(g, which) {
    let map = this._patterns.get(g);
    if (!map) { map = {}; this._patterns.set(g, map); }
    if (map[which]) return map[which];
    const source = img[which];
    if (!source.complete || !source.naturalWidth) return null;
    return (map[which] = g.createPattern(source, 'repeat'));
  }

  /** Crumpled charcoal slab with scratched cyan arch trim and corner brackets. */
  static slab(g, x, y, w, h, alpha = 0.82, accent = CYAN) {
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = 'rgba(4,12,22,0.55)';
    roughPath(g, x + 4, y + 5, w, h, x + y);
    g.fill();

    g.globalAlpha = 1;
    roughPath(g, x, y, w, h, x + y);
    g.save();
    g.clip();
    g.fillStyle = '#122334';
    g.fillRect(x, y, w, h);
    if (HUD.__stonePattern) {
      g.globalAlpha = 0.55;
      g.fillStyle = HUD.__stonePattern;
      g.fillRect(x, y, w, h);
      g.globalAlpha = 1;
    }
    // Blue wash from the original cyan -> magenta menu gradient.
    const wash = g.createLinearGradient(x, y, x + w, y + h);
    wash.addColorStop(0, 'rgba(27,206,233,0.16)');
    wash.addColorStop(0.55, 'rgba(11,42,70,0.10)');
    wash.addColorStop(1, 'rgba(217,52,137,0.14)');
    g.fillStyle = wash;
    g.fillRect(x, y, w, h);
    // Scratched blue arch lintel along the top edge.
    g.fillStyle = accent;
    g.fillRect(x, y, w, 3);
    g.restore();

    g.strokeStyle = 'rgba(121,245,242,0.34)';
    g.lineWidth = 1.25;
    roughPath(g, x, y, w, h, x + y);
    g.stroke();

    // Corner brackets, like blue arch feet.
    g.strokeStyle = accent;
    g.lineWidth = 2;
    const c = 10;
    for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
      g.beginPath();
      g.moveTo(cx + sx * c, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + sy * c);
      g.stroke();
    }
    g.restore();
  }

  /** Dry-brush white paint-stroke banner from the original wordmark art. */
  static brush(g, x, y, w, h, alpha = 0.94) {
    g.save();
    g.globalAlpha = alpha;
    if (img.brush.complete && img.brush.naturalWidth) {
      g.drawImage(img.brush, x, y, w, h);
    } else {
      g.fillStyle = '#eef6f8';
      g.fillRect(x + 12, y + 8, w - 24, h - 16);
    }
    g.restore();
  }

  /** Tall condensed display caps in the original aqua -> cyan gradient. */
  static display(g, str, x, y, size = 24, color = null, align = 'left') {
    g.save();
    g.font = `900 ${size}px ${FONT_DISPLAY}`;
    g.textAlign = align;
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    g.lineWidth = Math.max(2, size * 0.09);
    g.strokeStyle = 'rgba(4,18,34,0.85)';
    g.strokeText(str, x, y);
    if (color) {
      g.fillStyle = color;
    } else {
      const grd = g.createLinearGradient(0, y - size, 0, y);
      grd.addColorStop(0, AQUA);
      grd.addColorStop(1, CYAN);
      g.fillStyle = grd;
    }
    g.fillText(str, x, y);
    g.restore();
  }

  /** High-legibility Open Sans from the original game, with a soft dark scrim. */
  static uiText(g, str, x, y, size = 20, color = '#eaf7ff', align = 'left', bold = false) {
    g.save();
    g.font = `${bold ? '700' : '400'} ${size}px ${FONT_UI}`;
    g.textAlign = align;
    g.textBaseline = 'alphabetic';
    g.shadowColor = 'rgba(2,10,20,0.85)';
    g.shadowBlur = 4;
    g.shadowOffsetY = 1;
    g.fillStyle = color;
    g.fillText(str, x, y);
    g.restore();
  }

  /** Physical segmented meter: recessed groove + glowing cyan/amber/crimson pips. */
  static bar(g, x, y, w, h, value, color = CYAN) {
    const v = Math.max(0, Math.min(1, value));
    g.save();
    g.fillStyle = 'rgba(4,14,26,0.78)';
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    g.strokeStyle = 'rgba(121,245,242,0.28)';
    g.lineWidth = 1;
    g.strokeRect(x - 2, y - 2, w + 4, h + 4);
    const segs = Math.max(6, Math.round(w / 16));
    const gap = 2;
    const sw = (w - gap * (segs - 1)) / segs;
    const lit = v * segs;
    for (let i = 0; i < segs; i++) {
      const active = i < lit;
      g.fillStyle = active ? color : 'rgba(121,245,242,0.12)';
      if (active) {
        g.shadowColor = color;
        g.shadowBlur = 6;
      }
      g.fillRect(x + i * (sw + gap), y, sw, h);
      g.shadowBlur = 0;
    }
    g.restore();
  }

  /** Compatibility helpers used by both games' drawHUD implementations. */
  static panel(g, x, y, w, h, alpha = 0.82) {
    if (HUD.instance) HUD.instance._syncPatterns(g);
    HUD.slab(g, x, y, w, h, alpha);
  }

  static text(g, str, x, y, size = 20, color = '#eaf7ff', align = 'left', bold = false) {
    if (bold && size >= 22) HUD.display(g, str, x, y, size, color === '#ffffff' ? null : color, align);
    else HUD.uiText(g, str, x, y, size, color, align, bold);
  }

  _syncPatterns(g) {
    const stone = this._pattern(g, 'stone');
    if (stone) HUD.__stonePattern = stone;
  }

  drawStyled(fn) {
    this._syncPatterns(this.ctx);
    fn(this.ctx, this.canvas.width, this.canvas.height);
  }
}

HUD.instance = null;
