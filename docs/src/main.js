// Browser shell V8 "Sprite n Run": title -> flying categories (Versus
// Lokal / Versus Online / Einstellungen) -> Map -> Charakter (top panel
// Map/Steuerung/Items, fiery Start-Game bar), item grid, online P2P
// lockstep, per-map music, fullscreen dynamic viewport. Rules in game.js,
// drawing in render.js, online in online.js, music in music.js.
//
// Contracts (Paket A/B): config.CHARACTERS = [{id, name, label, desc}],
// courses.COURSES = 15 maps, createMatch({characters: [idP1, idP2], course,
// mode, starsToWin, roundsToWin, lives, rouletteRate, customMoves}),
// player.character / score / lives / coins. Everything is read defensively
// so the shell also boots before those exports land.
import { createMatch, updateMatch, blankInput } from './game.js';
import { createRenderer } from './render.js';
import { createControls, toggleFullscreen, lockLandscape, actionsOf } from './controls.js';
import { initNative, hapticFor } from './native.js';
import { COURSES } from './courses.js';
import * as config from './config.js';
import * as pixelart from './pixelart.js';
import { createOnlineSession, inputToWire, wireToInput } from './online.js';
import { createMusicEngine } from './music.js';

const $ = id => document.getElementById(id);
const canvas = $('game');
const backdrop = $('backdrop');
const stage = $('stage');
const frame = $('frame');
const renderer = createRenderer(canvas, backdrop);
const overlay = $('overlay');
const editorPanel = $('editorPanel');
const toast = $('toast');
const scoreEls = [$('score1'), $('score2')];
const metaEls = [$('meta1'), $('meta2')];
const nameEls = [$('player1Name'), $('player2Name')];
const scoreBoxEls = [$('playerScore1'), $('playerScore2')];
const roundLabel = $('roundLabel');

// --- Characters (config contract, with local fallback) ---------------------
const FALLBACK_CHARACTERS = [
  {
    id: 'astronaut', name: 'Sprite Bro Eins', label: 'Sprite', role: 'Astronaut',
    desc: 'Freundlich und cool: Mit Sternen-Antenne, Jetpack und einem Grinsen ' +
      'hinterm Visor düst er durch die Arena. Sammelt Sprites für Spieler 1.'
  },
  {
    id: 'ninja', name: 'Spuraito Bruo Zuwai', label: 'Spuraito', role: 'Ninja',
    desc: 'Geheimnisvoll und grimmig: Nur die bösen Augen blitzen unter dem ' +
      'roten Stirnband hervor. Er jagt die Spuraito-Sprites im Schatten.'
  }
];
const ROLE_BY_ID = { astronaut: 'Astronaut', ninja: 'Ninja' };
const CHARACTERS = (Array.isArray(config.CHARACTERS) && config.CHARACTERS.length
  ? config.CHARACTERS : FALLBACK_CHARACTERS).map(c => {
  const fb = FALLBACK_CHARACTERS.find(f => f.id === c.id) || {};
  return {
    id: c.id,
    name: c.name || fb.name || c.id,
    label: c.label || fb.label || c.name || c.id,
    role: c.role || ROLE_BY_ID[c.id] || fb.role || '',
    // Richer card text for the two known heroes; config desc for any future ones.
    desc: fb.desc || c.desc || ''
  };
});
const characterById = id => CHARACTERS.find(c => c.id === id) || CHARACTERS[0];
const otherCharacterId = id => (CHARACTERS.find(c => c.id !== id) || CHARACTERS[0]).id;
const courseById = id => COURSES.find(c => c.id === id) || null;
const courseName = id => id === 'random' ? 'Zufalls-Map' : (courseById(id)?.name || id);

// --- Persisted menu selection ----------------------------------------------
const MENU_KEY = 'sprite-n-run-v8-menu';
const MENU_KEY_OLD = ['star-battle-v7-menu', 'star-battle-v6-menu']; // migrated
const selection = {
  mode: 'cpu',                                   // 'cpu' | 'local'
  characters: [CHARACTERS[0].id, otherCharacterId(CHARACTERS[0].id)],
  course: COURSES[0]?.id || 'random',
  starsToWin: 5, roundsToWin: 2, lives: 5,       // lives: 3 | 5 | 'Infinity'
  rouletteRate: 7, customMoves: false, sound: true, musicVolume: 70,
  itemRules: {}, // item -> 'both'|'p1'|'p2'|'off' (V8 item grid)
  touchVisibility: 'auto' // 'auto' | 'on' | 'off' (mirrored in controls)
};
try {
  const saved = JSON.parse(
    localStorage.getItem(MENU_KEY) || MENU_KEY_OLD.map(k => localStorage.getItem(k)).find(Boolean) || 'null');
  if (saved && typeof saved === 'object') {
    if (saved.mode === 'cpu' || saved.mode === 'local') selection.mode = saved.mode;
    if (Array.isArray(saved.characters)) {
      selection.characters = [0, 1].map(i =>
        CHARACTERS.some(c => c.id === saved.characters[i])
          ? saved.characters[i] : selection.characters[i]);
    }
    if (saved.course === 'random' || courseById(saved.course)) selection.course = saved.course;
    for (const key of ['starsToWin', 'roundsToWin', 'rouletteRate']) {
      if (Number.isFinite(saved[key])) selection[key] = saved[key];
    }
    if (saved.lives === 'Infinity' || (Number.isFinite(saved.lives) && saved.lives >= 1 && saved.lives <= 99)) {
      selection.lives = saved.lives;
    }
    selection.starsToWin = Math.max(1, Math.min(99, selection.starsToWin || 5));
    selection.roundsToWin = Math.max(1, Math.min(99, selection.roundsToWin || 2));
    if (Number.isFinite(saved.musicVolume)) selection.musicVolume = Math.max(0, Math.min(100, saved.musicVolume));
    if (saved.itemRules && typeof saved.itemRules === 'object') {
      for (const [k, v] of Object.entries(saved.itemRules)) {
        if (['both', 'p1', 'p2', 'off'].includes(v)) selection.itemRules[k] = v;
      }
    }
    if (typeof saved.customMoves === 'boolean') selection.customMoves = saved.customMoves;
    if (typeof saved.sound === 'boolean') selection.sound = saved.sound;
    if (['auto', 'on', 'off'].includes(saved.touchVisibility)) {
      selection.touchVisibility = saved.touchVisibility;
    }
  }
} catch { /* private mode / corrupt value: defaults stay */ }
function saveSelection() {
  try { localStorage.setItem(MENU_KEY, JSON.stringify(selection)); } catch { /* ignore */ }
}
// CPU gets a different hero than P1; local/online may mirror-pick.
function effectiveCharacters(mode) {
  const [p1, p2] = selection.characters;
  if (mode === 'cpu') return [p1, p2 !== p1 ? p2 : otherCharacterId(p1)];
  return [p1, p2];
}
function randomOtherCharacter(id) {
  const pool = CHARACTERS.filter(c => c.id !== id);
  return pool[Math.floor(Math.random() * pool.length)]?.id || id;
}

// --- Shell state -------------------------------------------------------------
let match = createMatch(matchOptions(selection.mode));
let matchCharacters = effectiveCharacters(selection.mode);
let screen = 'title'; // title|main|mode|online|character|map|items|settings|help|pause|null
let flow = false;            // inside Versus flow (Map -> Charakter -> Start)
let versus = 'local';        // 'local' | 'online'
let panelReturn = null;      // 'character' when Map/Items opened from char panel
let picking = 0;             // character select: which player is picking
let chosen = [false, false]; // both chosen -> fiery Start-Game bar
let paused = false;
let editorOpen = false;
let soundOn = selection.sound;
let audio = null;
let toastTimer = 0;

function matchOptions(mode, extra = {}) {
  const vp = renderer.viewport ? renderer.viewport() : { w: 1280, h: 720 };
  return {
    mode,
    characters: effectiveCharacters(mode),
    course: selection.course,
    starsToWin: selection.starsToWin,
    roundsToWin: selection.roundsToWin,
    lives: selection.lives === 'Infinity' ? Infinity : selection.lives,
    rouletteRate: selection.rouletteRate,
    customMoves: selection.customMoves,
    itemRules: { ...selection.itemRules },
    viewW: vp.w * 720 / vp.h, viewH: 720,
    ...extra
  };
}

function showToast(message, ms = 5200) {
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), ms);
}

const controls = createControls({
  stage,
  layer: $('touchLayer'),
  onPause: () => { if (document.body.classList.contains('playing')) togglePause(); }
});
// Touch visibility: controls settings are the persisted source; the menu
// selection mirrors it so the settings row shows the right value.
selection.touchVisibility = controls.setTouchVisibility(
  controls.settings.touchVisibility || selection.touchVisibility);

// --- Audio: tiny synthesized cues ------------------------------------------
const music = createMusicEngine();
let musicTheme = null;
function ensureAudio() {
  if (!audio && soundOn) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) audio = new AudioCtx();
  }
  if (audio && audio.state === 'suspended') audio.resume();
  if (soundOn && musicTheme) {
    try {
      music.setVolume(selection.musicVolume / 100);
      music.setMuted(false);
      if (music.current() !== musicTheme) music.start(musicTheme);
    } catch { /* audio not ready yet */ }
  }
}
function setMusic(theme) {
  musicTheme = theme;
  if (!theme) { try { music.stop(); } catch { /* ignore */ } return; }
  if (soundOn && audio) {
    try {
      music.setVolume(selection.musicVolume / 100);
      music.setMuted(false);
      music.start(theme);
    } catch { /* starts on next interaction */ }
  }
}
// [freq, dur, wave, gain, bend] — bend > 1 sweeps up (jumps, coins),
// bend < 1 sweeps down (pounds, hurts). Own synthesized cues only.
const CUES = {
  jump: [470, 0.11, 'square', 0.045, 1.9], doubleJump: [590, 0.11, 'square', 0.045, 1.9],
  tripleJump: [740, 0.18, 'square', 0.055, 2.1], coin: [1180, 0.1, 'sine', 0.055, 1.5],
  stomp: [240, 0.12, 'triangle', 0.09, 0.45], groundPound: [130, 0.24, 'triangle', 0.12, 0.4],
  starSpawn: [920, 0.18, 'sine', 0.05, 1.6], starCollect: [1175, 0.26, 'sine', 0.075, 1.7],
  powerup: [660, 0.2, 'square', 0.055, 1.8],
  // V7 items / actions
  grenade: [300, 0.16, 'square', 0.06, 0.55], explosion: [110, 0.45, 'sawtooth', 0.13, 0.32],
  shuriken: [1500, 0.09, 'sawtooth', 0.03, 0.5], push: [420, 0.1, 'triangle', 0.08, 0.6],
  shield: [880, 0.22, 'sine', 0.06, 1.35], drink: [520, 0.24, 'sine', 0.055, 1.65],
  portal: [392, 0.32, 'sine', 0.06, 2.0], smoke: [240, 0.28, 'triangle', 0.05, 0.55],
  frost: [1320, 0.26, 'sine', 0.05, 0.62], core: [1046, 0.4, 'square', 0.06, 1.8],
  hurt: [320, 0.18, 'sawtooth', 0.055, 0.5], kick: [360, 0.08, 'triangle', 0.07, 0.7],
  countdown: [660, 0.1, 'sine', 0.06, 1], go: [880, 0.28, 'sine', 0.08, 1.35],
  roundWin: [1046, 0.38, 'square', 0.055, 1.5], matchWin: [1318, 0.65, 'square', 0.065, 1.6],
  question: [880, 0.12, 'square', 0.055, 1.4], bump: [160, 0.08, 'triangle', 0.08, 0.7],
  break: [180, 0.18, 'sawtooth', 0.09, 0.4], perfect: [1568, 0.14, 'sine', 0.06, 1.5],
  matchPoint: [988, 0.2, 'sine', 0.07, 1.4],
  menuMove: [740, 0.05, 'square', 0.03, 1.15], menuSelect: [988, 0.1, 'square', 0.045, 1.4],
  menuBack: [520, 0.09, 'square', 0.04, 0.7]
};
function playCue(type) {
  hapticFor(type);
  if (!soundOn || !audio) return;
  const cue = CUES[type];
  if (!cue) return;
  const [freq, dur, wave, gain, bend = 0.6] = cue;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * bend), audio.currentTime + dur);
  amp.gain.setValueAtTime(gain, audio.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
  osc.connect(amp).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + dur);
}

// --- Pixel-art previews (title heroes, character cards, menu minis) --------
const spriteCache = new Map();
function spriteCanvas(artKey, frameName) {
  const cacheKey = `${artKey}:${frameName}`;
  if (spriteCache.has(cacheKey)) return spriteCache.get(cacheKey);
  let rows = null;
  let palette = null;
  if (artKey.startsWith('item:')) {
    rows = pixelart.ITEM_ICONS?.[artKey.slice(5)];
    palette = pixelart.PALETTES?.items;
  } else if (artKey === 'flame') {
    rows = pixelart.FLAME?.frames?.[frameName];
    palette = pixelart.PALETTES?.[pixelart.FLAME?.palette || 'flame'];
  } else {
    const def = pixelart.CHARACTERS?.[artKey];
    rows = def?.frames?.[frameName] || def?.frames?.idle;
    palette = pixelart.PALETTES?.[def?.palette || artKey];
  }
  let img = null;
  if (rows && palette) {
    img = document.createElement('canvas');
    img.width = Math.max(...rows.map(r => r.length));
    img.height = rows.length;
    const g = img.getContext('2d');
    rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        const col = palette[ch];
        if (!col) return;
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      });
    });
  }
  spriteCache.set(cacheKey, img);
  return img;
}
// Draw a hero/flame sprite bottom-centred into a preview canvas, with a
// soft shadow and a little bob. flip = face left (ninja on the title).
function drawPreview(cv, artKey, frameName, bobPx = 0, flip = false) {
  if (!cv) return;
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  const img = spriteCanvas(artKey, frameName);
  if (!img) return;
  const scale = Math.min((W * 0.94) / img.width, (H * 0.94) / img.height);
  const w = img.width * scale, h = img.height * scale;
  const x = (W - w) / 2, y = H - h - Math.abs(bobPx);
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.beginPath();
  g.ellipse(W / 2, H - 4, w * 0.34, Math.max(3, H * 0.028), 0, 0, Math.PI * 2);
  g.fill();
  g.imageSmoothingEnabled = false;
  if (flip) {
    g.save();
    g.translate(x + w, y);
    g.scale(-1, 1);
    g.drawImage(img, 0, 0, w, h);
    g.restore();
  } else {
    g.drawImage(img, x, y, w, h);
  }
}
const runFrame = now => (Math.floor(now / 150) % 2 === 0 ? 'runA' : 'runB');
function drawPreviews(now) {
  if (screen === 'title') {
    const bob = Math.sin(now / 180) * 5;
    drawPreview($('titleHero1'), 'astronaut', runFrame(now), bob);
    drawPreview($('titleHero2'), 'ninja', runFrame(now + 150), -bob, true);
    drawPreview($('titleFlame'), 'flame', Math.floor(now / 170) % 4, Math.sin(now / 240) * 7);
  } else if (screen === 'main') {
    const [c1, c2] = effectiveCharacters(selection.mode);
    drawPreview($('menuHero1'), c1, runFrame(now), Math.sin(now / 200) * 3);
    drawPreview($('menuHero2'), c2, runFrame(now + 150), Math.cos(now / 200) * 3, true);
  } else if (screen === 'character') {
    for (const card of charCards) {
      const focused = focus.list[focus.index] === card.el;
      const isChosen = chosen[0] && selection.characters[0] === card.id ||
        chosen[1] && selection.characters[1] === card.id;
      const frame = focused || isChosen
        ? (Math.floor(now / 260) % 2 === 0 ? 'select' : 'win')
        : 'idle';
      drawPreview(card.canvas, card.id, frame,
        focused || isChosen ? Math.abs(Math.sin(now / 190)) * 7 : Math.sin(now / 320) * 2,
        card.id === 'ninja');
    }
  }
}

// --- Map thumbnails: miniature of terrain/platforms/solids/coins ----------
function drawCourseThumb(cv, course) {
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const theme = course.theme || {};
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, theme.skyTop || '#65bfff');
  sky.addColorStop(1, theme.skyBottom || '#dff6ff');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  if (!course.width) return;
  const sx = W / course.width, sy = H / 720;
  // Hills silhouette
  g.fillStyle = theme.hill || 'rgba(0,0,0,.18)';
  g.beginPath();
  g.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) {
    g.lineTo(x, H * 0.72 - Math.abs(Math.sin(x / W * Math.PI * 3)) * H * 0.16);
  }
  g.lineTo(W, H);
  g.closePath();
  g.fill();
  // Terrain segments (pits stay open, lava glows)
  for (const seg of course.terrain || []) {
    if (seg.pit) {
      if (seg.lava) {
        g.fillStyle = '#ff5a2e';
        g.fillRect(seg.x1 * sx, H - 7, (seg.x2 - seg.x1) * sx, 7);
      }
      continue;
    }
    g.fillStyle = theme.ground || '#9b5a2e';
    g.beginPath();
    g.moveTo(seg.x1 * sx, seg.y1 * sy);
    g.lineTo(seg.x2 * sx, seg.y2 * sy);
    g.lineTo(seg.x2 * sx, H);
    g.lineTo(seg.x1 * sx, H);
    g.closePath();
    g.fill();
    g.strokeStyle = theme.top || '#42b84f';
    g.lineWidth = Math.max(2, H * 0.035);
    g.beginPath();
    g.moveTo(seg.x1 * sx, seg.y1 * sy);
    g.lineTo(seg.x2 * sx, seg.y2 * sy);
    g.stroke();
  }
  // Platforms
  g.fillStyle = theme.topLight || theme.top || '#65d86c';
  for (const p of course.platforms || []) {
    g.fillRect(p.x * sx, p.y * sy, Math.max(3, p.w * sx), Math.max(2.5, p.h * sy));
  }
  // Solids: portals violet, ?-blocks amber, bricks brown
  for (const s of course.solids || []) {
    g.fillStyle = s.type === 'portal' ? '#7b5cff'
      : s.type === 'question' ? '#ffb703'
      : s.type === 'brick' ? '#b05a30' : (theme.accent || '#888');
    g.fillRect(s.x * sx, s.y * sy, Math.max(2.5, s.w * sx), Math.max(2.5, s.h * sy));
  }
  // Coins
  g.fillStyle = '#ffd83d';
  for (const c of course.coins || []) {
    g.beginPath();
    g.arc(c.x * sx, c.y * sy, Math.max(1.4, W * 0.008), 0, Math.PI * 2);
    g.fill();
  }
}
function drawRandomThumb(cv) {
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#3ec6ff');
  grad.addColorStop(0.5, '#7b5cff');
  grad.addColorStop(1, '#e63946');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.92)';
  g.font = `900 ${Math.floor(H * 0.62)}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('?', W / 2, H / 2 + 2);
}

// --- Focus navigation (keyboard / gamepad / hover, visible gold frame) -----
const focus = { list: [], index: 0, cols: 1 };
function setFocusables(list, cols = 1, index = 0) {
  focus.list = list.filter(Boolean);
  focus.cols = Math.max(1, cols);
  focus.index = Math.min(Math.max(0, index), Math.max(0, focus.list.length - 1));
  paintFocus();
}
function paintFocus() {
  focus.list.forEach((el, i) => el.classList.toggle('focused', i === focus.index));
  const el = focus.list[focus.index];
  if (el && typeof el.scrollIntoView === 'function') {
    try { el.scrollIntoView({ block: 'nearest' }); } catch { /* older browser */ }
  }
}
function moveFocus(dx, dy) {
  if (!focus.list.length) return;
  // Settings rows: left/right adjusts the value instead of moving.
  const current = focus.list[focus.index];
  if (dx !== 0 && dy === 0 && current?.dataset?.setting) {
    adjustSetting(current.dataset.setting, dx);
    return;
  }
  const n = focus.list.length;
  let next = focus.index;
  if (dx !== 0) next = (focus.index + dx + n) % n;
  if (dy !== 0) {
    next = focus.index + dy * focus.cols;
    if (next < 0) next = Math.min(n - 1, focus.index + Math.ceil(n / focus.cols) * focus.cols - focus.cols + (focus.index % focus.cols) - focus.cols + focus.cols);
    if (next >= n) next = focus.index % focus.cols;
    next = Math.min(Math.max(0, next), n - 1);
  }
  if (next !== focus.index) {
    focus.index = next;
    paintFocus();
    playCue('menuMove');
  }
}
function activateFocused() {
  const el = focus.list[focus.index];
  if (!el) return;
  ensureAudio();
  playCue('menuSelect');
  el.click();
}
function wireHover(el) {
  el.addEventListener('mouseenter', () => {
    const i = focus.list.indexOf(el);
    if (i >= 0 && i !== focus.index) { focus.index = i; paintFocus(); }
  });
}

// --- Screens -----------------------------------------------------------------
const screenEls = {
  title: $('screenTitle'), main: $('screenMain'), mode: $('screenMode'),
  online: $('screenOnline'), character: $('screenCharacter'), map: $('screenMap'),
  items: $('screenItems'),
  settings: $('screenSettings'), help: $('screenHelp'), pause: $('screenPause')
};
function showScreen(name, focusIndex = 0) {
  const prev = screen;
  screen = name;
  overlay.classList.toggle('hidden', !name);
  document.body.classList.toggle('menu-open', !!name);
  // Panel overlays (Map/Items from character select): character screen
  // stays visible behind, minimally blurred, selection recognisable.
  const panelOverlay = panelReturn === 'character' && (name === 'map' || name === 'items');
  for (const [key, el] of Object.entries(screenEls)) {
    el.classList.toggle('hidden', key !== name && !(panelOverlay && key === 'character'));
    el.classList.toggle('blurred-under', panelOverlay && key === 'character');
    el.classList.toggle('panel-overlay', panelOverlay && key === name);
  }
  if (name && name !== prev) { // dive-in category transition
    const el = screenEls[name];
    el.classList.remove('dive-in');
    void el.offsetWidth;
    el.classList.add('dive-in');
  }
  if (name && name !== 'pause') setMusic('menu');
  keys.clear();
  seedGamepad();
  if (!name) { setFocusables([]); return; }
  if (name === 'main') refreshMain();
  if (name === 'character') refreshCharacter();
  if (name === 'map') refreshMap();
  if (name === 'settings') refreshSettings();
  if (name === 'items') refreshItems();
  if (name === 'online') refreshOnline();
  if (name === 'pause') refreshPause();
  // Land the focus on the current selection in the pickers.
  let idx = focusIndex;
  if (name === 'map' && idx === 0) {
    idx = Math.max(0, mapCards.findIndex(c => c.id === selection.course));
  }
  if (name === 'character' && idx === 0) {
    idx = Math.max(0, charCards.findIndex(c => c.id === selection.characters[picking]));
  }
  setFocusables(focusablesFor(name), colsFor(name), idx);
}
function focusablesFor(name) {
  switch (name) {
    case 'main': return [$('versusLocal'), $('versusOnline'), $('settingsButton')];
    case 'mode': return [$('flowCpu'), $('flowLocal'), $('modeBack')];
    case 'online': return [$('onlineHost'), $('onlineJoin'), $('onlineBack')];
    case 'character': return [$('panelMap'), $('panelControls'), $('panelItems'),
      ...charCards.map(c => c.el),
      ...(!$('startBar').classList.contains('hidden') ? [$('startBar')] : []),
      $('charBack')];
    case 'map': return [...mapCards.map(c => c.el), $('mapBack')];
    case 'items': return [...itemCells.map(c => c.el),
      $('itemsAll'), $('itemsNone'), $('itemsClassic'), $('itemsBack')];
    case 'settings': return [$('itemsButton'), $('controlsButton'), $('helpButton'),
      ...settingRows.map(r => r.el), $('fullscreenButton2'),
      $('rotateButton2'), $('settingsBack')];
    case 'help': return [$('helpBack')];
    case 'pause': return [$('pauseResume'), $('pauseRestart'),
      $('pauseControls'), $('pauseMainMenu')];
    default: return [];
  }
}
function colsFor(name) {
  if (name === 'character') return Math.max(2, Math.min(6, Math.floor(($('charCards').getBoundingClientRect?.().width || 720) / 170) || 4));
  if (name === 'items') return 4;
  if (name === 'map') {
    const w = $('mapGrid').getBoundingClientRect?.().width || 720;
    return Math.max(2, Math.min(6, Math.floor(w / 160) || 4));
  }
  return 1;
}
function goBack() {
  ensureAudio();
  playCue('menuBack');
  switch (screen) {
    case 'main': showScreen('title'); break;
    case 'mode': flow = false; showScreen('main', 0); break;
    case 'online': closeOnline(); flow = false; showScreen('main', 1); break;
    case 'character':
      if (versus === 'online') { showScreen('online'); }
      else if (flow) showScreen('map');
      else showScreen('main', 0);
      break;
    case 'map':
      if (panelReturn === 'character') { panelReturn = null; showScreen('character'); }
      else if (versus === 'online') showScreen('online');
      else if (flow) showScreen('mode');
      else showScreen('main', 0);
      break;
    case 'items':
      if (panelReturn === 'character') { panelReturn = null; showScreen('character'); }
      else showScreen('settings');
      break;
    case 'settings': showScreen('main', 2); break;
    case 'help': showScreen('settings'); break;
    case 'pause': resumeGame(); break;
    default: break;
  }
}

// --- Main menu ---------------------------------------------------------------
function refreshMain() {
  const [c1, c2] = effectiveCharacters(selection.mode).map(characterById);
  $('menuSummary').textContent =
    `${c1.name} vs. ${c2.name} · ${courseName(selection.course)} · ` +
    `${selection.starsToWin} Sprites · ${selection.roundsToWin} Rundensiege`;
  updateHud();
}

// --- Character select ----------------------------------------------------------
const charCards = CHARACTERS.map(c => {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `char-card char-${c.id}`;
  const badge = document.createElement('span');
  badge.className = 'char-badge hidden';
  const cv = document.createElement('canvas');
  cv.width = 180; cv.height = 216;
  const name = document.createElement('span');
  name.className = 'char-name';
  name.textContent = c.name;
  const role = document.createElement('span');
  role.className = 'char-role';
  role.textContent = c.role;
  const desc = document.createElement('span');
  desc.className = 'char-desc';
  desc.textContent = c.desc;
  const label = document.createElement('span');
  label.className = 'char-label';
  label.textContent = `Sammelt: ${c.label}`;
  el.appendChild(badge);
  el.appendChild(cv);
  el.appendChild(name);
  el.appendChild(role);
  el.appendChild(desc);
  el.appendChild(label);
  el.addEventListener('click', () => pickCharacter(c.id));
  wireHover(el);
  $('charCards').appendChild(el);
  return { id: c.id, el, canvas: cv, badge };
});
function refreshCharacter() {
  const online = versus === 'online';
  if (online) {
    $('charTitle').textContent = 'Charakter wählen (Online)';
    $('charHint').textContent = onlineState.connected
      ? `Du bist Spieler ${onlineState.localIndex + 1}. Wähle deinen Helden – ` +
        (chosen[1 - onlineState.localIndex] ? 'dein Gegner hat schon gewählt!' : 'dein Gegner wählt gleichzeitig.')
      : 'Warte auf Verbindung …';
  } else if (selection.mode === 'cpu') {
    $('charTitle').textContent = 'Charakter wählen';
    $('charHint').textContent = 'Spieler 1, wähle deinen Helden! Die CPU bekommt einen anderen.';
  } else if (picking === 0) {
    $('charTitle').textContent = 'Spieler 1, wähle deinen Helden!';
    $('charHint').textContent = 'Danach wählt Spieler 2. Oben: Map, Steuerung und Items anpassen.';
  } else {
    $('charTitle').textContent = 'Spieler 2, du bist dran!';
    $('charHint').textContent =
      `${characterById(selection.characters[0]).name} spielt für Spieler 1 – ` +
      'du darfst denselben Helden nehmen oder einen anderen.';
  }
  const [p1, p2] = effectiveCharacters(online ? 'local' : selection.mode);
  for (const card of charCards) {
    const isP1 = chosen[0] && card.id === p1;
    const isP2 = chosen[1] && card.id === p2;
    card.badge.textContent = isP1 && isP2 ? 'P1 + P2'
      : isP1 ? 'P1' : isP2 ? (selection.mode === 'cpu' && !online ? 'CPU' : 'P2') : '';
    card.badge.classList.toggle('hidden', !card.badge.textContent);
    card.badge.classList.toggle('badge-p2', !isP1 && isP2);
    card.el.classList.toggle('selected',
      (chosen[0] && card.id === p1) || (chosen[1] && card.id === p2) ||
      (!chosen[picking] && card.id === selection.characters[picking]));
  }
  updateStartBar();
}
function updateStartBar() {
  const ready = chosen[0] && chosen[1];
  const bar = $('startBar');
  bar.classList.toggle('hidden', !ready);
  if (ready) {
    bar.textContent = versus === 'online' && onlineState.localReady && !onlineState.remoteReady
      ? '⏳ Warte auf Gegner …' : '🔥 Start Game? 🔥';
  }
  if (screen === 'character') {
    const cur = focus.list[focus.index];
    setFocusables(focusablesFor('character'), colsFor('character'),
      Math.max(0, focusablesFor('character').indexOf(cur)));
  }
}
function pickCharacter(id) {
  ensureAudio();
  if (versus === 'online') {
    const me = onlineState.localIndex;
    selection.characters[me] = id;
    chosen[me] = true;
    onlineState.localReady = false;
    saveSelection();
    onlineSend({ type: 'char', id });
    refreshCharacter();
    showToast(`${characterById(id).name} gewählt!`, 1800);
    return;
  }
  selection.characters[picking] = id;
  chosen[picking] = true;
  if (selection.mode === 'cpu') {
    selection.characters[1] = randomOtherCharacter(id);
    chosen[1] = true;
  } else if (picking === 0) {
    picking = 1;
    saveSelection();
    refreshCharacter();
    showToast(`${characterById(id).name} für Spieler 1 – jetzt Spieler 2!`, 2400);
    return;
  }
  saveSelection();
  updateHud();
  refreshCharacter();
  const [c1, c2] = effectiveCharacters(selection.mode).map(characterById);
  showToast(`${c1.name} vs. ${c2.name} – bereit?`, 2200);
}
function onStartBar() {
  ensureAudio();
  if (!(chosen[0] && chosen[1])) return;
  if (versus === 'online') {
    onlineState.localReady = true;
    onlineSend({ type: 'ready' });
    updateStartBar();
    maybeStartOnline();
    return;
  }
  startMatch(selection.mode);
}

// --- Map select ----------------------------------------------------------------
const mapCards = [];
function makeMapCard(id, name, draw) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'map-card';
  const cv = document.createElement('canvas');
  cv.width = 240; cv.height = 135;
  draw(cv);
  const check = document.createElement('span');
  check.className = 'map-check hidden';
  check.textContent = '✓';
  const label = document.createElement('span');
  label.className = 'map-name';
  label.textContent = name;
  el.appendChild(cv);
  el.appendChild(check);
  el.appendChild(label);
  el.addEventListener('click', () => pickMap(id));
  wireHover(el);
  $('mapGrid').appendChild(el);
  mapCards.push({ id, el, check });
}
makeMapCard('random', '🎲 Zufall', drawRandomThumb);
for (const course of COURSES) {
  makeMapCard(course.id, course.name, cv => drawCourseThumb(cv, course));
}
function refreshMap() {
  $('mapHint').textContent = versus === 'online'
    ? (onlineState.isHost
      ? `Du bist Host: Wähle eine der ${COURSES.length} Maps!`
      : `Der Host wählt die Map … Aktuell: ${courseName(selection.course)}`)
    : panelReturn === 'character'
      ? 'Map wechseln – dein Charakter bleibt ausgewählt.'
      : `${COURSES.length} Maps stehen bereit. Tippen wählt und geht zur Charakterwahl.`;
  for (const card of mapCards) {
    const selected = card.id === selection.course;
    card.el.classList.toggle('selected', selected);
    card.check.classList.toggle('hidden', !selected);
  }
}
function pickMap(id) {
  ensureAudio();
  if (versus === 'online' && !onlineState.isHost) {
    showToast('Der Host wählt die Map.', 2000);
    return;
  }
  selection.course = id;
  saveSelection();
  refreshMap();
  if (panelReturn === 'character') {
    panelReturn = null;
    showToast(`Map: ${courseName(id)}`, 1800);
    showScreen('character');
    return;
  }
  if (versus === 'online') {
    onlineSend({ type: 'map', course: id });
    onlineSend({ type: 'toCharacter' });
    chosen = [false, false];
    showScreen('character');
    return;
  }
  if (flow) {
    picking = 0;
    chosen = [false, false];
    showScreen('character');
  } else {
    showToast(`Map: ${courseName(id)} – gespeichert!`, 2200);
  }
}

// --- Settings ------------------------------------------------------------------
const SETTING_DEFS = [
  { key: 'starsToWin', label: 'Sprites zum Sieg', numeric: [1, 99], fmt: v => `${v} Sprites` },
  { key: 'roundsToWin', label: 'Rundensiege zum Match', numeric: [1, 99], fmt: v => `${v}` },
  { key: 'lives', label: 'Leben pro Runde', numeric: [1, 100], fmt: v => v >= 100 || v === 'Infinity' ? '∞' : `${v}` },
  {
    key: 'rouletteRate', label: '?-Block-Anzeige Tempo', values: [4.5, 7, 10],
    fmt: v => v <= 4.5 ? 'Ruhig' : v >= 10 ? 'Schnell' : 'Normal'
  },
  { key: 'customMoves', label: 'Custom Moves (Long Jump + Backflip)', values: [false, true], fmt: v => v ? 'An' : 'Aus' },
  { key: 'sound', label: 'Sound', values: [false, true], fmt: v => v ? 'An 🔊' : 'Aus 🔇' },
  { key: 'musicVolume', label: 'Musik-Lautstärke', numeric: [0, 100], step: 10, fmt: v => `${v}%` },
  {
    key: 'touchVisibility', label: 'Touch-Steuerung', values: ['auto', 'on', 'off'],
    fmt: v => v === 'on' ? 'Immer an' : v === 'off' ? 'Immer aus' : 'Auto 🎮'
  }
];
const settingRows = SETTING_DEFS.map(def => {
  const el = document.createElement('div');
  el.className = 'menu-item setting-row';
  el.dataset.setting = def.key;
  el.setAttribute?.('role', 'button');
  const label = document.createElement('span');
  label.className = 'setting-label';
  label.textContent = def.label;
  el.appendChild(label);
  let slider = null;
  if (def.numeric) {
    const minus = document.createElement('span');
    minus.className = 'step-btn'; minus.textContent = '−';
    minus.addEventListener('click', e => { e.stopPropagation?.(); adjustSetting(def.key, -1); });
    slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'setting-slider';
    slider.min = def.numeric[0]; slider.max = def.numeric[1];
    slider.step = def.step || 1;
    slider.addEventListener('input', () => setNumericSetting(def.key, Number(slider.value)));
    slider.addEventListener('click', e => e.stopPropagation?.());
    const plus = document.createElement('span');
    plus.className = 'step-btn'; plus.textContent = '+';
    plus.addEventListener('click', e => { e.stopPropagation?.(); adjustSetting(def.key, 1); });
    el.appendChild(minus); el.appendChild(slider); el.appendChild(plus);
  }
  const value = document.createElement('span');
  value.className = 'setting-value';
  el.appendChild(value);
  el.addEventListener('click', () => adjustSetting(def.key, 1));
  wireHover(el);
  $('settingsList').appendChild(el);
  return { def, el, value, slider };
});
// Fullscreen / rotate actions live in settings too.
for (const [id, text, handler] of [
  ['fullscreenButton2', '⛶ Vollbild an/aus', onFullscreen],
  ['rotateButton2', '⟳ Bildschirm drehen', onRotate]
]) {
  const el = document.createElement('button');
  el.type = 'button';
  el.id = id;
  el.className = 'menu-item setting-row';
  const label = document.createElement('span');
  label.className = 'setting-label';
  label.textContent = text;
  el.appendChild(label);
  el.addEventListener('click', handler);
  wireHover(el);
  $('settingsList').appendChild(el);
}
function numericValue(def) {
  const v = selection[def.key];
  if (def.key === 'lives' && v === 'Infinity') return 100;
  return Number.isFinite(v) ? v : def.numeric[0];
}
function setNumericSetting(key, value) {
  const def = SETTING_DEFS.find(d => d.key === key);
  if (!def?.numeric) return;
  const [lo, hi] = def.numeric;
  const v = Math.max(lo, Math.min(hi, Math.round(value)));
  selection[key] = key === 'lives' && v >= 100 ? 'Infinity' : v;
  saveSelection();
  refreshSettings();
  if (key === 'musicVolume') {
    try { music.setVolume(v / 100); } catch { /* ignore */ }
    ensureAudio();
  }
}
function refreshSettings() {
  for (const row of settingRows) {
    row.value.textContent = row.def.numeric
      ? row.def.fmt(numericValue(row.def))
      : `◀ ${row.def.fmt(selection[row.def.key])} ▶`;
    if (row.slider) row.slider.value = numericValue(row.def);
  }
}
function adjustSetting(key, dir) {
  const def = SETTING_DEFS.find(d => d.key === key);
  if (!def) return;
  if (def.numeric) {
    setNumericSetting(key, numericValue(def) + dir * (def.step || 1));
  } else {
    const i = def.values.indexOf(selection[key]);
    selection[key] = def.values[(i + dir + def.values.length) % def.values.length];
    saveSelection();
    refreshSettings();
    if (key === 'sound') syncSound(selection[key]);
    if (key === 'touchVisibility') controls.setTouchVisibility(selection[key]);
  }
  ensureAudio();
  playCue('menuSelect');
}
function syncSound(on) {
  soundOn = on;
  selection.sound = on;
  saveSelection();
  $('soundButton').textContent = on ? '🔊 Sound' : '🔇 Stumm';
  if (on) ensureAudio();
  else { try { music.setMuted(true); music.stop(); } catch { /* ignore */ } }
  if (on && musicTheme) setMusic(musicTheme);
  if (screen === 'settings') refreshSettings();
}

// --- Item grid (V8): tap cycles Beide -> Aus -> Nur P1 -> Nur P2 ------------
const ITEM_RULE_CYCLE = ['both', 'off', 'p1', 'p2'];
const ITEM_RULE_LABEL = {
  both: 'Beide', off: 'Aus', p1: 'Nur Spieler 1', p2: 'Nur Spieler 2'
};
const itemCells = (config.ROULETTE_ITEMS || []).map(item => {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'item-cell rule-both';
  const cv = document.createElement('canvas');
  cv.width = 56; cv.height = 56;
  const name = document.createElement('span');
  name.className = 'item-name';
  name.textContent = config.ITEM_NAMES?.[item] || item;
  const state = document.createElement('span');
  state.className = 'item-state';
  el.appendChild(cv); el.appendChild(name); el.appendChild(state);
  el.addEventListener('click', () => cycleItemRule(item));
  wireHover(el);
  $('itemGrid').appendChild(el);
  return { item, el, canvas: cv, state };
});
function itemRule(item) { return selection.itemRules[item] || 'both'; }
function refreshItems() {
  for (const cell of itemCells) {
    const rule = itemRule(cell.item);
    cell.el.className = `item-cell rule-${rule}`;
    cell.state.textContent = ITEM_RULE_LABEL[rule];
    drawPreview(cell.canvas, `item:${cell.item}`, 'idle', 0);
  }
}
function cycleItemRule(item) {
  ensureAudio();
  const next = ITEM_RULE_CYCLE[(ITEM_RULE_CYCLE.indexOf(itemRule(item)) + 1) % 4];
  if (next === 'both') delete selection.itemRules[item];
  else selection.itemRules[item] = next;
  saveSelection();
  refreshItems();
  playCue('menuSelect');
  if (versus === 'online' && onlineState.isHost) {
    onlineSend({ type: 'rules', itemRules: selection.itemRules });
  }
}
function setItemPreset(preset) {
  const classic = ['can', 'coin', 'core', 'shield'];
  selection.itemRules = {};
  for (const { item } of itemCells) {
    if (preset === 'none') selection.itemRules[item] = 'off';
    if (preset === 'classic' && !classic.includes(item)) selection.itemRules[item] = 'off';
  }
  saveSelection();
  refreshItems();
  playCue('menuSelect');
}


// --- Versus Online (V8): WebRTC P2P, deterministic lockstep -----------------
// Both peers run the identical seeded simulation; only inputs travel.
// Input delay 12 steps (100 ms at 120 Hz) absorbs typical phone latency.
const onlineState = {
  session: null, isHost: false, connected: false, code: '',
  localIndex: 0, localReady: false, remoteReady: false,
  frame: 0, delay: 12, localInputs: new Map(), remoteInputs: new Map(),
  prevInput: [blankInput(), blankInput()], started: false, stallToastAt: 0, statusText: 'Nicht verbunden.'
};
function onlineSend(obj) {
  try { onlineState.session?.send(obj); } catch { /* status callback reports */ }
}
function refreshOnline() {
  $('onlineStatus').textContent = onlineState.statusText +
    (onlineState.connected && onlineState.session?.pingMs?.() != null
      ? ` Ping: ${Math.round(onlineState.session.pingMs())} ms` : '');
  $('onlineCodeBox').classList.toggle('hidden', !(onlineState.isHost && onlineState.code));
  if (onlineState.code) $('onlineCode').textContent = onlineState.code;
}
function setOnlineStatus(text) {
  onlineState.statusText = text;
  if (screen === 'online') refreshOnline();
}
function ensureOnlineSession() {
  if (onlineState.session) return onlineState.session;
  onlineState.session = createOnlineSession({
    onStatus: (status, detail) => {
      if (status === 'connected') {
        onlineState.connected = true;
        setOnlineStatus('Verbunden! 🎉');
        playCue('menuSelect');
        if (onlineState.isHost) {
          onlineSend({ type: 'map', course: selection.course });
          onlineSend({ type: 'rules', itemRules: selection.itemRules });
          showScreen('map');
        } else {
          setOnlineStatus('Verbunden! Der Host wählt die Map …');
          showScreen('map');
        }
      } else if (status === 'waiting') {
        onlineState.code = onlineState.session.code() || onlineState.code;
        setOnlineStatus('Raum offen – gib den Code an deinen Mitspieler weiter.');
        refreshOnline();
      } else if (status === 'connecting') {
        setOnlineStatus('Verbinde …');
      } else if (status === 'closed') {
        const wasPlaying = onlineState.started;
        onlineState.connected = false; onlineState.started = false;
        setOnlineStatus('Verbindung getrennt.');
        if (wasPlaying) { showToast('Online-Verbindung getrennt.', 4000); goMainMenu(); }
      } else if (status === 'error') {
        setOnlineStatus(detail?.message || 'Online-Fehler. Internet prüfen und erneut versuchen.');
      }
    },
    onMessage: msg => handleOnlineMessage(msg)
  });
  return onlineState.session;
}
function handleOnlineMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  switch (msg.type) {
    case 'map':
      if (!onlineState.isHost && courseById(msg.course)) {
        selection.course = msg.course; saveSelection();
        if (screen === 'map') refreshMap();
      }
      break;
    case 'rules':
      if (!onlineState.isHost && msg.itemRules) {
        selection.itemRules = { ...msg.itemRules }; saveSelection();
        if (screen === 'items') refreshItems();
      }
      break;
    case 'toCharacter':
      if (!onlineState.isHost) { chosen = [false, false]; showScreen('character'); }
      break;
    case 'char':
      if (CHARACTERS.some(c => c.id === msg.id)) {
        selection.characters[1 - onlineState.localIndex] = msg.id;
        chosen[1 - onlineState.localIndex] = true;
        onlineState.remoteReady = false;
        saveSelection();
        if (screen === 'character') refreshCharacter();
      }
      break;
    case 'ready':
      onlineState.remoteReady = true;
      if (screen === 'character') updateStartBar();
      maybeStartOnline();
      break;
    case 'start':
      if (!onlineState.isHost) startOnlineMatch(msg);
      break;
    case 'in':
      if (Number.isFinite(msg.f)) onlineState.remoteInputs.set(msg.f, msg.w | 0);
      break;
    case 'pause':
      if (onlineState.started && !paused) openPause();
      else if (onlineState.started && paused) resumeGame();
      break;
  }
}
function maybeStartOnline() {
  if (!onlineState.isHost || !onlineState.localReady || !onlineState.remoteReady) return;
  const msg = {
    type: 'start',
    seed: (Math.random() * 0xffffffff) >>> 0,
    course: selection.course,
    characters: [...selection.characters],
    starsToWin: selection.starsToWin, roundsToWin: selection.roundsToWin,
    lives: selection.lives, rouletteRate: selection.rouletteRate,
    customMoves: selection.customMoves, itemRules: { ...selection.itemRules }
  };
  onlineSend(msg);
  startOnlineMatch(msg);
}
function startOnlineMatch(msg) {
  selection.course = msg.course;
  selection.characters = [...msg.characters];
  selection.starsToWin = msg.starsToWin; selection.roundsToWin = msg.roundsToWin;
  selection.lives = msg.lives; selection.rouletteRate = msg.rouletteRate;
  selection.customMoves = msg.customMoves;
  selection.itemRules = { ...(msg.itemRules || {}) };
  saveSelection();
  versus = 'online';
  matchCharacters = [...msg.characters];
  match = createMatch(matchOptions('online', {
    characters: [...msg.characters], seed: msg.seed, course: msg.course
  }));
  onlineState.frame = 0;
  onlineState.localInputs.clear(); onlineState.remoteInputs.clear();
  onlineState.prevInput = [blankInput(), blankInput()];
  for (let f = 0; f < onlineState.delay; f++) {
    onlineState.localInputs.set(f, 0);
    onlineState.remoteInputs.set(f, 0);
  }
  onlineState.started = true;
  paused = false; flow = false;
  document.body.classList.add('playing');
  showScreen(null);
  controls.setLocalMode(false);
  controls.resetEdges?.();
  fitCanvas();
  setMusic(match.course?.id || 'menu');
  try { music.jingle('start'); } catch { /* ignore */ }
  updateHud();
  const [c1, c2] = matchCharacters.map(characterById);
  showToast(`Online: ${c1.name} vs. ${c2.name} auf ${match.course?.name || ''} – viel Glück!`, 3000);
}
function closeOnline() {
  try { onlineState.session?.close(); } catch { /* ignore */ }
  onlineState.session = null;
  onlineState.connected = false; onlineState.started = false;
  onlineState.code = ''; onlineState.localReady = false; onlineState.remoteReady = false;
  setOnlineStatus('Nicht verbunden.');
}
function readLocalInput() {
  const inputs = [blankInput(), blankInput()];
  readKeyboard(inputs);
  controls.readInputs(inputs);
  return inputs[0];
}
function withEdges(input, playerIndex) {
  const prev = onlineState.prevInput[playerIndex];
  input.jumpPressed = input.jump && !prev.jump;
  input.actionPressed = input.action && !prev.action;
  input.itemPressed = input.item && !prev.item;
  input.pushPressed = input.push && !prev.push;
  input.poundPressed = input.pound && !prev.pound;
  onlineState.prevInput[playerIndex] = { ...input };
  return input;
}
function stepOnline() {
  const f = onlineState.frame;
  // Produce + send our input for f+delay.
  const future = f + onlineState.delay;
  if (!onlineState.localInputs.has(future)) {
    const wire = inputToWire(readLocalInput());
    onlineState.localInputs.set(future, wire);
    onlineSend({ type: 'in', f: future, w: wire });
  }
  if (!onlineState.remoteInputs.has(f) || !onlineState.localInputs.has(f)) {
    if (performance.now() - onlineState.stallToastAt > 4000) {
      onlineState.stallToastAt = performance.now();
      showToast('Warte auf Gegner-Daten …', 1800);
    }
    return false;
  }
  const wires = [0, 0];
  wires[onlineState.localIndex] = onlineState.localInputs.get(f);
  wires[1 - onlineState.localIndex] = onlineState.remoteInputs.get(f);
  const inputs = wires.map((w, i) => withEdges({ ...blankInput(), ...wireToInput(w) }, i));
  updateMatch(match, inputs, STEP);
  onlineState.localInputs.delete(f);
  onlineState.remoteInputs.delete(f);
  onlineState.frame++;
  return true;
}

// --- Pause ---------------------------------------------------------------------
function refreshPause() {
  const [c1, c2] = matchCharacters.map(characterById);
  $('pauseSummary').textContent =
    `${c1.name} vs. ${c2.name}${match.options.mode === 'cpu' ? ' (CPU)' : ''} · ` +
    `${match.course?.name || ''} · Runde ${match.round}`;
}
function openPause() {
  if (!document.body.classList.contains('playing') || editorOpen) return;
  paused = true;
  $('pauseButton').textContent = '▶ Weiter';
  showScreen('pause');
}
function resumeGame() {
  paused = false;
  $('pauseButton').textContent = '⏸ Pause';
  showScreen(null);
  controls.resetEdges?.();
}
function togglePause() {
  if (onlineState.started) onlineSend({ type: 'pause' });
  if (screen === 'pause') resumeGame();
  else if (!screen) openPause();
}
function goMainMenu() {
  paused = false;
  flow = false;
  if (onlineState.started) closeOnline();
  versus = 'local';
  picking = 0;
  document.body.classList.remove('playing');
  $('pauseButton').textContent = '⏸ Pause';
  showScreen('main');
}

// --- Match start / HUD -----------------------------------------------------------
function startMatch(mode) {
  ensureAudio();
  versus = 'local';
  selection.mode = mode;
  saveSelection();
  matchCharacters = effectiveCharacters(mode);
  match = createMatch(matchOptions(mode));
  paused = false;
  flow = false;
  picking = 0;
  document.body.classList.add('playing');
  showScreen(null);
  controls.setLocalMode(mode === 'local');
  controls.resetEdges?.();
  $('pauseButton').textContent = '⏸ Pause';
  updateHud();
  fitCanvas();
  setMusic(match.course?.id || 'menu');
  try { music.jingle('start'); } catch { /* ignore */ }
  const [c1, c2] = matchCharacters.map(characterById);
  showToast(`${match.course?.name || courseName(selection.course)}: ` +
    `${c1.name} vs. ${c2.name}${mode === 'cpu' ? ' (CPU)' : ''} – viel Glück!`, 2600);
}
function updateHud() {
  const inMatch = document.body.classList.contains('playing');
  const chars = inMatch ? matchCharacters : effectiveCharacters(selection.mode);
  const mode = inMatch ? match.options.mode : selection.mode;
  match.players.forEach((p, i) => {
    const character = characterById(p.character || chars[i]);
    scoreEls[i].textContent = `${character.label}: ${p.score}/${match.options.starsToWin}`;
    const lives = Number.isFinite(p.lives) ? `♥ ${Math.max(0, p.lives)}` : '♥ ∞';
    metaEls[i].textContent = `Siege ${match.wins[i]} · ${lives} · Münzen ${p.coins}`;
    nameEls[i].textContent = character.name + (i === 1 && mode === 'cpu' ? ' (CPU)' : '');
    scoreBoxEls[i].classList.toggle('char-astronaut', character.id === 'astronaut');
    scoreBoxEls[i].classList.toggle('char-ninja', character.id === 'ninja');
  });
  roundLabel.textContent = `${match.course?.name || ''} · Runde ${match.round}`;
}

// --- Keyboard --------------------------------------------------------------------
const keys = new Set();
const KEYMAP = [
  { left: 'KeyA', right: 'KeyD', jump: 'KeyW', sneak: 'KeyS', run: 'ShiftLeft', action: 'KeyF', item: 'KeyG', push: 'KeyV' },
  { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', sneak: 'ArrowDown', pound: 'ArrowDown', run: 'ShiftRight', action: 'KeyL', item: 'KeyK', push: 'Comma' }
];
const prevKeyboard = [blankInput(), blankInput()];
window.addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  if (editorOpen) {
    if (e.code === 'Escape') editorPanel.querySelector('.editor-close')?.click();
    return;
  }
  if (screen === 'title') {
    if (['Enter', 'NumpadEnter', 'Space'].includes(e.code)) {
      ensureAudio(); playCue('menuSelect'); showScreen('main');
    }
    return;
  }
  if (screen) {
    // Menu navigation: arrows / WASD + Enter/Space, Esc/B back.
    if (e.code === 'Escape' || e.code === 'KeyB' || e.code === 'Backspace') {
      e.preventDefault();
      if (!e.repeat) goBack();
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') moveFocus(0, -1);
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') moveFocus(0, 1);
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') moveFocus(-1, 0);
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') moveFocus(1, 0);
    else if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && !e.repeat) {
      activateFocused();
    } else if (e.code === 'KeyP' && screen === 'pause' && !e.repeat) resumeGame();
    else if (e.code === 'KeyR' && screen === 'pause' && !e.repeat) startMatch(match.options.mode);
    return;
  }
  keys.add(e.code);
  if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) togglePause();
  if (e.code === 'KeyR' && document.body.classList.contains('playing')) startMatch(match.options.mode);
});
window.addEventListener('keyup', e => {
  keys.delete(e.code);
  if (screen && e.code === 'Space') e.preventDefault();
});
function readKeyboard(inputs) {
  // Player 1 keyboard binds come from the mapping editor (controls
  // settings.keyMap: code -> action, null = deleted); player 2 fixed.
  const keyMap = controls.settings.keyMap || {};
  const p1Map = {};
  for (const [code, value] of Object.entries(keyMap)) {
    for (const action of actionsOf(value)) (p1Map[action] ||= []).push(code);
  }
  const maps = [p1Map, Object.fromEntries(
    Object.entries(KEYMAP[1]).map(([a, c]) => [a, [c]]))];
  maps.forEach((map, i) => {
    const input = inputs[i];
    for (const [action, codes] of Object.entries(map)) {
      if (codes.some(code => keys.has(code))) input[action] = true;
    }
    if (input.jump && !prevKeyboard[i].jump) input.jumpPressed = true;
    if (input.action && !prevKeyboard[i].action) input.actionPressed = true;
    if (input.item && !prevKeyboard[i].item) input.itemPressed = true;
    if (input.push && !prevKeyboard[i].push) input.pushPressed = true;
    if (input.pound && !prevKeyboard[i].pound) input.poundPressed = true;
    // Climb steering: up/down keys (independent of action binds).
    if (i === 0) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) input.up = true;
      if (keys.has('KeyS') || keys.has('ArrowDown')) input.down = true;
    } else {
      if (keys.has('ArrowUp')) input.up = true;
      if (keys.has('ArrowDown')) input.down = true;
    }
    if (input.sneak) input.down = true;
    prevKeyboard[i] = { ...input };
  });
}

// --- Gamepad menu navigation (Nintendo layout: A = button 1, B = button 0) -----
let padPrevButtons = [new Set(), new Set()];
let padDir = null;
let padDirNextAt = 0;
function readPads() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  return [...pads].filter(Boolean).slice(0, 2);
}
function seedGamepad() {
  padPrevButtons = readPads().map(pad =>
    new Set(pad.buttons.map((b, i) => b.pressed ? i : -1).filter(i => i >= 0)));
  while (padPrevButtons.length < 2) padPrevButtons.push(new Set());
  padDir = null;
}
function pollMenuGamepad(now) {
  if (!screen || editorOpen) return;
  const pads = readPads();
  let confirm = false, back = false, dx = 0, dy = 0;
  pads.forEach((pad, pi) => {
    if (pad.buttons.some(b => b.pressed || b.value > 0.3) ||
        pad.axes.some(a => Math.abs(a) > 0.35)) controls.noteGamepadActivity?.();
    pad.buttons.forEach((btn, i) => {
      if (btn.pressed && !padPrevButtons[pi].has(i)) {
        if (i === 1 || i === 9) confirm = true;       // A / Plus
        if (i === 0 || i === 8) back = true;          // B / Minus
      }
      if (btn.pressed) padPrevButtons[pi].add(i); else padPrevButtons[pi].delete(i);
    });
    const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    if (ax < -0.55 || pad.buttons[14]?.pressed) dx = -1;
    if (ax > 0.55 || pad.buttons[15]?.pressed) dx = 1;
    if (ay < -0.55 || pad.buttons[12]?.pressed) dy = -1;
    if (ay > 0.55 || pad.buttons[13]?.pressed) dy = 1;
  });
  if (screen === 'title') {
    if (confirm) { ensureAudio(); playCue('menuSelect'); showScreen('main'); }
    return;
  }
  if (back) { goBack(); return; }
  if (confirm) { activateFocused(); return; }
  const dir = dx || dy ? `${dx},${dy}` : null;
  if (dir && (dir !== padDir || now >= padDirNextAt)) {
    moveFocus(dx, dy);
    padDirNextAt = now + (dir !== padDir ? 380 : 140);
  }
  padDir = dir;
}

// --- Canvas fit: fills the whole phone screen (V8) --------------------------
// Internal resolution keeps world height 720; wider screens (19.5:9)
// show more world horizontally instead of bars. Portrait shows more
// height. Safe areas are handled by HUD/touch layout padding.
function fitCanvas() {
  const rect = stage.getBoundingClientRect();
  const w = Math.max(320, rect.width || window.innerWidth || 1280);
  const h = Math.max(320, rect.height || window.innerHeight || 720);
  const aspect = w / h;
  let vw, vh;
  if (aspect >= 1) { vh = 720; vw = Math.round(720 * aspect); }
  else { vw = 720; vh = Math.round(720 / aspect); }
  vw = Math.min(vw, 2200); vh = Math.min(vh, 1600);
  if (renderer.setViewport) renderer.setViewport(vw, vh);
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  if (match?.options) {
    match.options.viewW = vw * 720 / vh;
    match.options.viewH = 720;
  }
  controls.applyLayout();
}
window.addEventListener('resize', fitCanvas);
window.addEventListener('orientationchange', () => setTimeout(fitCanvas, 60));

// --- Buttons ---------------------------------------------------------------------
$('versusLocal').addEventListener('click', () => {
  ensureAudio(); versus = 'local'; flow = true; showScreen('mode');
});
$('versusOnline').addEventListener('click', () => {
  ensureAudio(); versus = 'online'; flow = true; showScreen('online');
});
$('settingsButton').addEventListener('click', () => { ensureAudio(); showScreen('settings'); });
$('itemsButton').addEventListener('click', () => { panelReturn = null; showScreen('items'); });
$('helpButton').addEventListener('click', () => showScreen('help'));
$('flowCpu').addEventListener('click', () => {
  selection.mode = 'cpu'; saveSelection(); showScreen('map');
});
$('flowLocal').addEventListener('click', () => {
  selection.mode = 'local'; saveSelection(); showScreen('map');
});
$('panelMap').addEventListener('click', () => { panelReturn = 'character'; showScreen('map'); });
$('panelItems').addEventListener('click', () => { panelReturn = 'character'; showScreen('items'); });
$('panelControls').addEventListener('click', () => openEditor('character'));
$('startBar').addEventListener('click', onStartBar);
$('itemsAll').addEventListener('click', () => setItemPreset('all'));
$('itemsNone').addEventListener('click', () => setItemPreset('none'));
$('itemsClassic').addEventListener('click', () => setItemPreset('classic'));
$('itemsBack').addEventListener('click', goBack);
$('onlineHost').addEventListener('click', () => {
  ensureAudio();
  versus = 'online'; flow = true;
  onlineState.isHost = true; onlineState.localIndex = 0;
  chosen = [false, false]; onlineState.localReady = false; onlineState.remoteReady = false;
  setOnlineStatus('Raum wird erstellt …');
  try {
    const session = ensureOnlineSession();
    session.host().catch(() => {
      setOnlineStatus('Raum konnte nicht erstellt werden. Internet prüfen und erneut versuchen.');
    });
    onlineState.code = session.code() || onlineState.code;
    refreshOnline();
  } catch (e) {
    setOnlineStatus('Raum konnte nicht erstellt werden. Internet prüfen und erneut versuchen.');
  }
});
$('onlineJoin').addEventListener('click', () => {
  ensureAudio();
  const code = ($('onlineJoinCode').value || '').trim().toUpperCase();
  if (!code) { setOnlineStatus('Bitte zuerst den Raum-Code eingeben.'); return; }
  versus = 'online'; flow = true;
  onlineState.isHost = false; onlineState.localIndex = 1;
  chosen = [false, false]; onlineState.localReady = false; onlineState.remoteReady = false;
  setOnlineStatus(`Verbinde mit Raum ${code} …`);
  try {
    ensureOnlineSession().join(code).catch(() => {
      setOnlineStatus('Beitritt fehlgeschlagen. Code und Internet prüfen.');
    });
  } catch (e) {
    setOnlineStatus('Beitritt fehlgeschlagen. Code und Internet prüfen.');
  }
});
$('onlineBack').addEventListener('click', goBack);
$('modeBack').addEventListener('click', goBack);
$('charBack').addEventListener('click', goBack);
$('mapBack').addEventListener('click', goBack);
$('settingsBack').addEventListener('click', goBack);
$('helpBack').addEventListener('click', goBack);
screenEls.title.addEventListener('click', () => {
  if (screen === 'title') { ensureAudio(); playCue('menuSelect'); showScreen('main'); }
});
for (const name of ['main', 'mode', 'online', 'pause', 'help']) {
  focusablesFor(name).forEach(wireHover);
}
wireHover($('charBack')); wireHover($('mapBack')); wireHover($('settingsBack'));
wireHover($('panelMap')); wireHover($('panelControls')); wireHover($('panelItems'));
wireHover($('startBar')); wireHover($('itemsButton')); wireHover($('helpButton'));

// Pause menu + toolbar.
$('pauseResume').addEventListener('click', resumeGame);
$('pauseRestart').addEventListener('click', () => startMatch(match.options.mode));
$('pauseControls').addEventListener('click', () => openEditor('pause'));
$('pauseMainMenu').addEventListener('click', goMainMenu);
$('menuButton').addEventListener('click', goMainMenu);
$('pauseButton').addEventListener('click', togglePause);
$('restartButton').addEventListener('click', () => startMatch(match.options.mode));
$('soundButton').addEventListener('click', () => syncSound(!soundOn));
async function onFullscreen() {
  ensureAudio();
  const result = await toggleFullscreen(frame);
  showToast(result.message);
  setTimeout(fitCanvas, 80);
}
async function onRotate() {
  const result = await lockLandscape();
  showToast(result.message);
  setTimeout(fitCanvas, 80);
}
$('fullscreenButton').addEventListener('click', onFullscreen);
$('rotateButton').addEventListener('click', onRotate);
function openEditor(returnScreen) {
  editorOpen = true;
  document.body.classList.add('editor-open');
  renderer.setBackdropEnabled?.(true); // outline + reduced blur only here
  controls.openEditor(editorPanel, () => {
    editorOpen = false;
    document.body.classList.remove('editor-open');
    renderer.setBackdropEnabled?.(false);
    fitCanvas();
    if (returnScreen) showScreen(returnScreen);
    else seedGamepad();
  });
}
$('controlsButton').addEventListener('click', () => openEditor('settings'));
$('controlsButton2').addEventListener('click', () =>
  openEditor(screen === 'pause' ? 'pause' : screen ? 'settings' : null));
document.addEventListener('fullscreenchange', () => setTimeout(fitCanvas, 60));

// --- Main loop: fixed 120 Hz simulation ---------------------------------------
const STEP = 1 / 120;
let accumulator = 0;
let lastTime = performance.now();
function frameLoop(now) {
  requestAnimationFrame(frameLoop);
  let dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  pollMenuGamepad(now);
  if (!paused && !editorOpen && !screen && document.body.classList.contains('playing')) {
    if (match.hitstopTimer > 0) {
      match.hitstopTimer -= dt;
      dt *= 0.12;
    }
    accumulator += dt;
    let steps = 0;
    while (accumulator >= STEP && steps < 24) {
      if (onlineState.started) {
        if (!stepOnline()) { accumulator = 0; break; }
      } else {
        const inputs = [blankInput(), blankInput()];
        readKeyboard(inputs);
        controls.readInputs(inputs);
        updateMatch(match, inputs, STEP);
      }
      accumulator -= STEP;
      steps++;
    }
    if (steps === 24) accumulator = 0;
    for (const event of match.events.splice(0)) {
      playCue(event.type);
      if (event.type === 'roundWin') { try { music.jingle('round'); } catch { /* ignore */ } }
      if (event.type === 'matchWin') { try { music.jingle('win'); } catch { /* ignore */ } }
    }
    updateHud();
  }
  drawPreviews(now);
  renderer.draw(match);
}
initNative();
syncSound(soundOn);
showScreen('title');
fitCanvas();
updateHud();
requestAnimationFrame(frameLoop);

// PWA offline support (network-first; only where service workers exist).
if ('serviceWorker' in navigator && typeof location !== 'undefined' &&
    location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
