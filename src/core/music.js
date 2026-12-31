import { save } from './storage.js';

/**
 * CC0 / public-domain music manager.
 * Catalog: https://nullrights.com/ (every recording dedicated to CC0 1.0).
 * Tracks are bundled locally in public/music/ so the PICO app works offline.
 */
export class Music {
  constructor() {
    this.tracks = [];
    this.index = 0;
    this.context = 'hub';
    this.genre = save.data.settings.musicGenre || 'all';
    this.volume = save.data.settings.musicVolume ?? 0.35;
    this.muted = save.data.settings.musicMuted ?? false;
    this.el = new Audio();
    this.el.preload = 'auto';
    this.el.addEventListener('ended', () => this.next());
    this.started = false;
    this._gestureBound = false;
  }

  async init() {
    try {
      const res = await fetch('./music/CREDITS.json');
      const data = await res.json();
      this.tracks = data.tracks || [];
    } catch (err) {
      console.warn('[Momentum] music catalog unavailable:', err);
    }
    if (!this._gestureBound) {
      const unlock = () => this.unlock();
      for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, unlock, { once: true });
      this._gestureBound = true;
    }
  }

  get playlist() {
    let list = this.tracks.filter(t => t.contexts?.includes(this.context));
    if (!list.length) list = this.tracks;
    if (this.genre !== 'all') {
      const filtered = list.filter(t => t.genre === this.genre || t.subgenres?.includes(this.genre));
      if (filtered.length) list = filtered;
    }
    return list;
  }

  get current() { return this.playlist[this.index % Math.max(1, this.playlist.length)] || null; }

  unlock() {
    this.started = true;
    this.play();
  }

  play() {
    if (!this.started || this.muted || this.volume <= 0) return;
    const t = this.current;
    if (!t) return;
    const url = './music/' + t.file;
    if (this.el.src && !this.el.src.endsWith(url)) {
      this.el.src = url;
      this.el.currentTime = 0;
    } else if (!this.el.src) this.el.src = url;
    this.el.volume = Math.max(0, Math.min(1, this.volume));
    const p = this.el.play();
    if (p?.catch) p.catch(() => { /* browser gesture required; retried on next input */ });
  }

  next() {
    const list = this.playlist;
    if (!list.length) return;
    this.index = (this.index + 1) % list.length;
    this.el.src = './music/' + list[this.index].file;
    this.el.volume = Math.max(0, Math.min(1, this.volume));
    if (this.started && !this.muted) this.el.play()?.catch?.(() => {});
  }

  setContext(ctx) {
    if (ctx === this.context) return;
    this.context = ctx;
    this.index = 0;
    this.el.src = '';
    this.play();
  }

  setGenre(genre) {
    this.genre = genre;
    save.setSetting('musicGenre', genre);
    this.index = 0;
    this.el.src = '';
    this.play();
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    save.setSetting('musicVolume', this.volume);
    this.el.volume = this.volume;
    if (this.volume > 0 && this.muted) this.muted = false;
    this.play();
  }

  toggleMute() {
    this.muted = !this.muted;
    save.setSetting('musicMuted', this.muted);
    if (this.muted) this.el.pause();
    else this.play();
    return this.muted;
  }

  get label() {
    const t = this.current;
    return t ? `${t.title} — ${t.artist} [${t.genre} · CC0]` : 'NO TRACK';
  }
}

export const music = new Music();
