import * as THREE from 'three';
import { XRInput } from './core/xr.js';
import { HUD } from './core/hud.js';
import { audio } from './core/audio.js';
import { music } from './core/music.js';
import { save } from './core/storage.js';
import { dailySeed } from './core/rng.js';
import { skyDome } from './core/textures.js';
import { BIOMES } from './games/arcade/levels.js';
import { BLITZ_DECK } from './games/arcade/blitz.js';
import { BALLS, ballById } from './games/arcade/balls.js';
import { ArcadeGame } from './games/arcade/game.js';
import { LEVELS } from './games/localtime/levels.js';
import { LocalTimeGame } from './games/localtime/game.js';
import { DemoTour } from './demo-tour.js';

const canvas = document.getElementById('viewport');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 600);
scene.add(skyDome('#08101f', '#2b3b5c', '#6a5670'));
scene.add(new THREE.HemisphereLight(0xffe6bc, 0x1b2438, 1.1));
const key = new THREE.DirectionalLight(0xffd79a, 1.4);
key.position.set(12, 20, 14);
scene.add(key);

const xr = new XRInput(renderer, camera, canvas);
scene.add(xr.rig);
const hud = new HUD(document.getElementById('hud-layer'), xr);

const app = {
  scene, camera, renderer, xr, hud,
  active: null, // null = hub | 'arcade' | 'localtime'
  lastArcadeArgs: null,
  lastLocalArgs: null,
  setCamera(x, y, z, yaw = 0, pitch = 0) {
    if (xr.vrActive) { xr.rig.position.set(0, 0, 0); return; }
    xr.rig.position.set(0, 0, 0);
    camera.position.set(x, y, z);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(pitch, yaw, 0);
  },
  setCameraFromPos(x, y, z, yaw, pitch, tx, ty, tz) {
    if (xr.vrActive) {
      xr.rig.position.set(tx, 0, tz + 3.5);
      return;
    }
    camera.position.set(x, y, z);
    camera.lookAt(tx, ty, tz);
  },
};

const arcade = new ArcadeGame(app);
const localtime = new LocalTimeGame(app);
Object.assign(app, { arcade, localtime, launchArcade, launchLocalTime, toHub });
const tour = new DemoTour(app);
arcade.onComplete = showResult;
localtime.onComplete = showResult;

const $ = id => document.getElementById(id);
const hub = $('hub'), resultEl = $('result');
let biomeFilter = 0;

function toHub() {
  app.active = null;
  music.setContext('hub');
  hud.setRenderer(null);
  hud.footer = '';
  hud.ctx.clearRect(0, 0, hud.canvas.width, hud.canvas.height);
  arcade.stop();
  localtime.stop();
  hub.classList.add('show');
  resultEl.classList.add('hidden');
  app.setCamera(0, 6, 12, 0, -0.12);
  refreshHub();
}

function launchArcade(args, vr = false) {
  audio.play('ui');
  music.setContext(args.mode === 'blitz' ? 'blitz' : 'arcade');
  hud.footer = `♪ CC0 · ${music.label}`;
  hub.classList.remove('show');
  resultEl.classList.add('hidden');
  app.active = 'arcade';
  app.lastArcadeArgs = args;
  arcade.start(args);
  if (vr) xr.enterVR();
}

function launchLocalTime(args, vr = false) {
  audio.play('ui');
  music.setContext('localtime');
  hud.footer = `♪ CC0 · ${music.label}`;
  hub.classList.remove('show');
  resultEl.classList.add('hidden');
  app.active = 'localtime';
  app.lastLocalArgs = args;
  localtime.start(args);
  if (vr) xr.enterVR();
}

function showResult(res) {
  const isArcade = res.mode === 'campaign' || res.mode === 'blitz';
  $('result-kicker').textContent = isArcade ? (res.mode === 'blitz' ? 'BLITZ STAGE CLEAR' : 'COURSE COMPLETE') : 'TRIANGULATION COMPLETE';
  $('result-title').textContent = isArcade ? `RANK ${res.rank} · MOMENTUM MASTERED` : 'GROUND SETTLED';
  const lines = isArcade
    ? [
        `${res.spec.name}`,
        `Time ${res.time.toFixed(2)}s  ·  Par ${res.spec.parTime}s  ·  Score ${res.score}`,
        `Lost balls ${res.huntFound}/${res.huntTotal}  ·  Respawns ${res.deaths}`,
        res.unlocked?.length ? `NEW BALL UNLOCKED: ${res.unlocked.map(b => b.name).join(', ')}` : '',
      ].filter(Boolean)
    : [
        `${res.spec.name} · ${res.spec.objective}`,
        `BITS left ${res.bits}  ·  ACTIONS left ${res.actions}`,
        `Ground anchors verified · ${res.slots.length} slot residuals settled`,
      ];
  $('result-detail').innerHTML = lines.join('<br/>');
  $('result-next').textContent = isArcade ? (res.mode === 'blitz' ? 'NEXT STAGE' : 'NEXT LEVEL') : 'NEXT SURVEY';
  resultEl.classList.remove('hidden');
}

function refreshHub() {
  $('hunt-total').textContent = save.huntTotal;
  $('blitz-best').textContent = save.data.blitzBest;
  $('level-jump').max = 300;
  $('level-jump').value = Math.min(300, save.data.maxLevel);

  // Biome chips
  const strip = $('biome-strip');
  strip.innerHTML = '';
  BIOMES.forEach((b, i) => {
    const el = document.createElement('button');
    el.className = 'biome-chip' + (i === biomeFilter ? ' active' : '');
    el.textContent = b.name;
    el.onclick = () => { biomeFilter = i; audio.play('ui'); refreshHub(); };
    strip.appendChild(el);
  });

  // 300-level grid (filtered to 30 levels per biome, or first 8 for causeway/originals)
  const grid = $('level-grid');
  grid.innerHTML = '';
  const start = biomeFilter === 0 ? 1 : 9 + (biomeFilter - 1) * 30;
  const end = biomeFilter === 0 ? 8 : start + 29;
  for (let n = start; n <= end; n++) {
    const b = document.createElement('button');
    const done = !!save.data.completedLevels[n];
    b.className = 'lvl' + (done ? ' done' : '') + (n === save.data.maxLevel ? ' current' : '');
    b.textContent = n;
    b.title = `Level ${n}`;
    b.onclick = () => launchArcade({ mode: 'campaign', level: n });
    grid.appendChild(b);
  }

  // Blitz modifier dropdown
  const mod = $('blitz-modifier');
  if (!mod.options.length) {
    const opt = document.createElement('option');
    opt.value = ''; opt.textContent = 'RANDOM FROM DECK'; mod.appendChild(opt);
    BLITZ_DECK.forEach(m => {
      const o = document.createElement('option'); o.value = m.id; o.textContent = `${m.name} · ${m.desc}`; mod.appendChild(o);
    });
  }

  // Personal ball garage
  const bg = $('ball-grid');
  bg.innerHTML = '';
  for (const b of BALLS) {
    const unlocked = save.data.unlockedBalls.includes(b.id);
    const el = document.createElement('button');
    el.className = 'ball-card' + (unlocked ? '' : ' locked') + (save.data.selectedBall === b.id ? ' selected' : '');
    el.innerHTML = `<div class="ball-name"><span class="ball-dot" style="background:#${b.color.toString(16).padStart(6,'0')};color:#${b.color.toString(16).padStart(6,'0')}"></span>${b.name}</div>
      <div class="ball-desc">${unlocked ? b.desc : `Find ${b.unlock} lost balls to unlock`}</div>`;
    if (unlocked) el.onclick = () => { save.selectBall(b.id); audio.play('marble'); refreshHub(); };
    bg.appendChild(el);
  }

  // Local Time level dropdown
  const sel = $('localtime-level');
  if (!sel.options.length) {
    LEVELS.forEach(l => {
      const o = document.createElement('option'); o.value = l.id; o.textContent = `${String(l.id).padStart(2,'0')} · ${l.name}`; sel.appendChild(o);
    });
  }
  $('localtime-progress').textContent = `Surveys settled: ${save.data.localTimeCompleted.length} / ${LEVELS.length}`;
  $('music-label').textContent = music.muted ? 'MUSIC MUTED' : music.label;
}

// Tabs
document.querySelectorAll('[data-arcade-tab]').forEach(btn => btn.onclick = () => {
  const tab = btn.dataset.arcadeTab;
  document.querySelectorAll('[data-arcade-tab]').forEach(b => b.classList.toggle('active', b === btn));
  ['campaign', 'blitz', 'garage'].forEach(t => $(`arcade-${t}`).classList.toggle('hidden', t !== tab));
  audio.play('ui');
});

// Buttons
$('play-campaign').onclick = () => launchArcade({ mode: 'campaign', level: Math.max(1, Math.min(300, +$('level-jump').value || 1)) });
$('play-campaign-vr').onclick = () => launchArcade({ mode: 'campaign', level: Math.max(1, Math.min(300, +$('level-jump').value || 1)) }, true);
$('play-blitz').onclick = () => launchArcade({ mode: 'blitz', level: 1, seed: $('blitz-seed').value || Date.now() % 1000000, modifier: $('blitz-modifier').value || undefined });
$('play-daily').onclick = () => launchArcade({ mode: 'blitz', level: 1, seed: dailySeed(), daily: true });
$('play-blitz-vr').onclick = () => launchArcade({ mode: 'blitz', level: 1, seed: $('blitz-seed').value || Date.now() % 1000000, modifier: $('blitz-modifier').value || undefined }, true);
$('play-localtime').onclick = () => launchLocalTime({ level: +$('localtime-level').value || 1 });
$('play-localtime-vr').onclick = () => launchLocalTime({ level: +$('localtime-level').value || 1 }, true);
$('play-ruin').onclick = () => launchLocalTime({ ruin: +$('ruin-seed').value || 42 });
// In WebXR the DOM hub is not rendered, so ENTER VR launches a playable course directly.
$('vr-global').onclick = () => launchArcade({ mode: 'campaign', level: Math.min(300, save.data.maxLevel) }, true);
$('demo-btn').onclick = () => { audio.play('ui'); tour.start(); };
$('mute-btn').onclick = () => {
  const m = music.toggleMute();
  audio.muted = m;
  $('mute-btn').textContent = `AUDIO: ${m ? 'OFF' : 'ON'}`;
  refreshHub();
};
$('music-genre').value = music.genre;
$('music-genre').onchange = e => { music.setGenre(e.target.value); audio.play('ui'); refreshHub(); };
$('music-volume').value = music.volume;
$('music-volume').oninput = e => { music.setVolume(parseFloat(e.target.value)); refreshHub(); };
$('music-next').onclick = () => { music.next(); audio.play('ui'); refreshHub(); };
music.init();

$('result-retry').onclick = () => {
  resultEl.classList.add('hidden');
  if (app.active === 'arcade') arcade.start(app.lastArcadeArgs);
  else localtime.start(app.lastLocalArgs);
};
$('result-next').onclick = () => {
  resultEl.classList.add('hidden');
  if (app.active === 'arcade') {
    const a = app.lastArcadeArgs;
    launchArcade({ ...a, level: (a.level || 1) + 1, seed: a.mode === 'blitz' ? Date.now() % 1000000 : a.seed });
  } else {
    const l = (app.lastLocalArgs.level || 1) + 1;
    launchLocalTime(l <= LEVELS.length ? { level: l } : app.lastLocalArgs);
  }
};
$('result-hub').onclick = toHub;

window.addEventListener('keydown', e => {
  if (e.code === 'Escape') { if (app.active) toHub(); }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

refreshHub();
app.setCamera(0, 6, 12, 0, -0.12);

let last = performance.now();
let lastMusicLabel = '';
let vrExitHold = 0;
renderer.setAnimationLoop(now => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (music.label !== lastMusicLabel) {
    lastMusicLabel = music.label;
    $('music-label').textContent = music.muted ? 'MUSIC MUTED' : music.label;
    if (app.active) hud.footer = `♪ CC0 · ${music.label}`;
  }
  const input = tour.tick(dt, xr.poll(dt));
  vrExitHold = input.bothGrips ? vrExitHold + dt : 0;
  if (vrExitHold > 0.8 && (app.active || tour.active)) { vrExitHold = 0; xr.exitVR(); tour.stop(); toHub(); }
  if (xr.keyPressed('Escape') && (app.active || tour.active)) { tour.stop(); toHub(); }
  if (app.active === 'arcade') arcade.update(dt, input);
  else if (app.active === 'localtime') localtime.update(dt, input);
  else {
    camera.rotation.y += dt * 0.03;
    hud.draw();
  }
  renderer.render(scene, camera);
});

// Expose a small debug hook for automated playtesting in Chrome.
window.__MOMENTUM__ = { app, arcade, localtime, save, music, tour, toHub, launchArcade, launchLocalTime };
