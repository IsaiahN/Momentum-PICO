import * as THREE from 'three';

/**
 * One 2D canvas drives both the desktop DOM overlay and an in-world VR HUD plane.
 * WebXR does not render DOM overlays, so the same canvas becomes a CanvasTexture
 * attached 1.4 m in front of the camera when a headset session starts.
 */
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
      new THREE.PlaneGeometry(1.05, 0.59),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false })
    );
    this.plane.position.set(0, -0.22, -1.8);
    this.plane.renderOrder = 999;
    this.plane.visible = false;
    xr.camera.add(this.plane);
    this.xr = xr;
    xr.onEnterVR = () => { this.plane.visible = true; this.canvas.classList.add('vr-mode'); };
    xr.onExitVR = () => { this.plane.visible = false; this.canvas.classList.remove('vr-mode'); };
    this.renderFn = null;
    this.footer = '';
  }

  setRenderer(fn) { this.renderFn = fn; }

  draw() {
    if (!this.renderFn) return;
    // Throttle the 1280x720 HUD canvas texture upload to ~24 Hz in VR to save
    // fill-rate and GPU bandwidth on PICO stand-alone hardware.
    this._frame = (this._frame || 0) + 1;
    if (this.xr.vrActive && this._frame % 3 !== 0) return;
    const g = this.ctx;
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.renderFn(g, this.canvas.width, this.canvas.height);
    if (this.footer) {
      HUD.text(g, this.footer, this.canvas.width - 24, this.canvas.height - 18, 11, 'rgba(245,199,119,0.65)', 'right');
    }
    this.texture.needsUpdate = true;
  }

  static panel(g, x, y, w, h, alpha = 0.62) {
    g.fillStyle = `rgba(10,14,24,${alpha})`;
    g.beginPath();
    g.roundRect(x, y, w, h, 12);
    g.fill();
    g.strokeStyle = 'rgba(255,225,170,0.18)';
    g.lineWidth = 1.5;
    g.stroke();
  }

  static text(g, str, x, y, size = 20, color = '#f4ead8', align = 'left', bold = false) {
    g.font = `${bold ? '700' : '500'} ${size}px "Segoe UI", system-ui, sans-serif`;
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = 'alphabetic';
    g.fillText(str, x, y);
  }

  static bar(g, x, y, w, h, value, color = '#f5a65b') {
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(x, y, w, h);
    g.fillStyle = color;
    g.fillRect(x, y, Math.max(0, Math.min(1, value)) * w, h);
  }
}
