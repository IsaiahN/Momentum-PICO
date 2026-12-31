/** Procedural WebAudio SFX — no external audio files, works offline on PICO. */
export class Audio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.gesture = false;
    for (const ev of ['pointerdown', 'keydown', 'touchstart']) {
      window.addEventListener(ev, () => { this.gesture = true; }, { once: true });
    }
  }
  ensure() {
    if (!this.gesture) return;
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.32;
    this.master.connect(this.ctx.destination);
  }
  tone(freq, dur = 0.12, type = 'sine', vol = 0.4, slide = 0) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.01);
  }
  noise(dur = 0.2, vol = 0.25, highpass = 500) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'highpass'; filt.frequency.value = highpass;
    const gain = this.ctx.createGain(); gain.gain.value = vol;
    src.connect(filt).connect(gain).connect(this.master);
    src.start();
  }
  play(kind) {
    switch (kind) {
      case 'bounce': this.tone(260, 0.10, 'triangle', 0.5, 180); break;
      case 'wall': this.tone(180, 0.22, 'sawtooth', 0.35, 420); this.noise(0.08, 0.12, 900); break;
      case 'jump': this.tone(330, 0.16, 'sine', 0.4, 280); break;
      case 'marble': this.tone(880, 0.09, 'sine', 0.35, 440); this.tone(1320, 0.16, 'sine', 0.22, 300); break;
      case 'goal': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.28, 'triangle', 0.4), i * 90)); break;
      case 'fail': this.tone(220, 0.35, 'sawtooth', 0.35, -140); this.noise(0.3, 0.2, 200); break;
      case 'burn': this.noise(0.14, 0.18, 1200); break;
      case 'lava': this.tone(110, 0.4, 'sawtooth', 0.45, -60); this.noise(0.35, 0.3, 300); break;
      case 'ice': this.tone(1200, 0.10, 'triangle', 0.25, -500); break;
      case 'water': this.noise(0.25, 0.18, 700); break;
      case 'shatter': this.noise(0.32, 0.35, 2200); this.tone(1600, 0.14, 'triangle', 0.2, -900); break;
      case 'beam': this.tone(420, 0.05, 'sine', 0.06, 20); break;
      case 'ui': this.tone(620, 0.06, 'sine', 0.22, 80); break;
      case 'bond': this.tone(480, 0.12, 'square', 0.18, 160); break;
      case 'pulse': this.tone(140, 0.3, 'sawtooth', 0.45, -90); this.noise(0.2, 0.22, 400); break;
      default: break;
    }
  }
}

export const audio = new Audio();
