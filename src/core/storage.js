/** Local persistence for progress, personal balls, ball hunt and high scores. */
const KEY = 'momentum-pico-save-v1';

const DEFAULT = {
  unlockedBalls: ['classic'],
  selectedBall: 'classic',
  maxLevel: 1,
  completedLevels: {},   // level -> { bestTime, bestScore, rank, huntFound: [ids] }
  blitzBest: 0,
  blitzBestStage: 0,
  localTimeCompleted: [],
  settings: { audio: true, quality: 'high', leftHanded: false, snapTurn: true, musicGenre: 'all', musicVolume: 0.35, musicMuted: false },
};

export class Save {
  constructor() {
    try {
      this.data = { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    } catch {
      this.data = { ...DEFAULT };
    }
    this.data.settings = { ...DEFAULT.settings, ...(this.data.settings || {}) };
  }
  flush() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* private mode */ }
  }
  unlockBall(id) {
    if (!this.data.unlockedBalls.includes(id)) { this.data.unlockedBalls.push(id); this.flush(); }
  }
  selectBall(id) {
    if (this.data.unlockedBalls.includes(id)) { this.data.selectedBall = id; this.flush(); }
  }
  recordLevel(level, { time, score, rank, huntFound = [] }) {
    const prev = this.data.completedLevels[level] || { bestTime: Infinity, bestScore: 0, huntFound: [] };
    this.data.completedLevels[level] = {
      bestTime: Math.min(prev.bestTime ?? Infinity, time),
      bestScore: Math.max(prev.bestScore ?? 0, score),
      rank: rank || prev.rank,
      huntFound: [...new Set([...(prev.huntFound || []), ...huntFound])],
    };
    this.data.maxLevel = Math.max(this.data.maxLevel, level + 1);
    this.flush();
  }
  recordBlitz(score, stage) {
    if (score > this.data.blitzBest) this.data.blitzBest = score;
    if (stage > this.data.blitzBestStage) this.data.blitzBestStage = stage;
    this.flush();
  }
  recordLocalTime(id) {
    if (!this.data.localTimeCompleted.includes(id)) { this.data.localTimeCompleted.push(id); this.flush(); }
  }
  get huntTotal() {
    return Object.values(this.data.completedLevels).reduce((n, l) => n + (l.huntFound?.length || 0), 0);
  }
  setSetting(k, v) { this.data.settings[k] = v; this.flush(); }
}

export const save = new Save();
