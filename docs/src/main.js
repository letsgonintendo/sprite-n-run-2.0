// Browser shell V7: title screen + menu system (main menu, match setup
// Modus -> Charakter -> Map -> Start, character/map select, settings, help,
// pause menu), keyboard + controls.js (touch/gamepad/editor), fixed-step
// loop, HUD, synthesized audio. Rules live in game.js, drawing in render.js.
//
// Contracts (Paket A/B): config.CHARACTERS = [{id, name, label, desc}],
// courses.COURSES = 15 maps, createMatch({characters: [idP1, idP2], course,
// mode, starsToWin, roundsToWin, lives, rouletteRate, customMoves}),
// player.character / score / lives / coins. Everything is read defensively
// so the shell also boots before those exports land.
import { createMatch, updateMatch, blankInput } from './game.js';
import { createRenderer } from './render.js';
import { createControls, toggleFullscreen, lockLandscape } from './controls.js';
import { initNative, hapticFor } from './native.js';
import { COURSES } from './courses.js';
import * as config from './config.js';
import * as pixelart from './pixelart.js';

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
const MENU_KEY = 'star-battle-v7-menu';
const MENU_KEY_V6 = 'star-battle-v6-menu'; // migrated on first V7 load
const selection = {
  mode: 'cpu',                                   // 'cpu' | 'local'
  characters: [CHARACTERS[0].id, otherCharacterId(CHARACTERS[0].id)],
  course: COURSES[0]?.id || 'random',
  starsToWin: 5, roundsToWin: 2, lives: 5,       // lives: 3 | 5 | 'Infinity'
  rouletteRate: 7, customMoves: false, sound: true,
  touchVisibility: 'auto' // 'auto' | 'on' | 'off' (V7, mirrored in controls)
};
try {
  const saved = JSON.parse(
    localStorage.getItem(MENU_KEY) || localStorage.getItem(MENU_KEY_V6) || 'null');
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
    if ([3, 5, 'Infinity'].includes(saved.lives)) selection.lives = saved.lives;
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
// CPU always gets the other hero; local mode may mirror-pick.
function effectiveCharacters(mode) {
  const [p1, p2] = selection.characters;
  return mode === 'cpu' ? [p1, otherCharacterId(p1)] : [p1, p2];
}

// --- Shell state -------------------------------------------------------------
let match = createMatch(matchOptions(selection.mode));
let matchCharacters = effectiveCharacters(selection.mode);
let screen = 'title';        // title|main|mode|character|map|settings|help|pause|null (playing)
let flow = false;            // inside Match-Setup (Modus -> Charakter -> Map)
let picking = 0;             // character select: which player is picking
let paused = false;
let editorOpen = false;
let soundOn = selection.sound;
let audio = null;
let toastTimer = 0;

function matchOptions(mode) {
  return {
    mode,
    characters: effectiveCharacters(mode),
    course: selection.course,
    starsToWin: selection.starsToWin,
    roundsToWin: selection.roundsToWin,
    lives: selection.lives === 'Infinity' ? Infinity : selection.lives,
    rouletteRate: selection.rouletteRate,
    customMoves: selection.customMoves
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
function ensureAudio() {
  if (!audio && soundOn) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) audio = new AudioCtx();
  }
  if (audio && audio.state === 'suspended') audio.resume();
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
  if (artKey === 'flame') {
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
      drawPreview(card.canvas, card.id,
        focused ? runFrame(now) : 'idle',
        focused ? Math.sin(now / 170) * 4 : Math.sin(now / 320) * 2,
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
  character: $('screenCharacter'), map: $('screenMap'),
  settings: $('screenSettings'), help: $('screenHelp'), pause: $('screenPause')
};
function showScreen(name, focusIndex = 0) {
  screen = name;
  overlay.classList.toggle('hidden', !name);
  document.body.classList.toggle('menu-open', !!name);
  for (const [key, el] of Object.entries(screenEls)) {
    el.classList.toggle('hidden', key !== name);
  }
  keys.clear();
  seedGamepad();
  if (!name) { setFocusables([]); return; }
  if (name === 'main') refreshMain();
  if (name === 'character') refreshCharacter();
  if (name === 'map') refreshMap();
  if (name === 'settings') refreshSettings();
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
    case 'main': return [$('startCpu'), $('startLocal'), $('setupButton'),
      $('characterButton'), $('mapButton'), $('controlsButton'),
      $('settingsButton'), $('helpButton'), $('titleButton')];
    case 'mode': return [$('flowCpu'), $('flowLocal'), $('modeBack')];
    case 'character': return [...charCards.map(c => c.el), $('charModeToggle'), $('charBack')];
    case 'map': return [...mapCards.map(c => c.el),
      ...(flow ? [$('mapStart')] : []), $('mapBack')];
    case 'settings': return [...settingRows.map(r => r.el), $('fullscreenButton2'),
      $('rotateButton2'), $('settingsBack')];
    case 'help': return [$('helpBack')];
    case 'pause': return [$('pauseResume'), $('pauseRestart'),
      $('pauseControls'), $('pauseMainMenu')];
    default: return [];
  }
}
function colsFor(name) {
  if (name === 'character') return 2;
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
    case 'mode': flow = false; showScreen('main', 2); break;
    case 'character':
      if (picking === 1) { picking = 0; refreshCharacter(); setFocusables(focusablesFor('character'), 2, 0); }
      else if (flow) showScreen('mode');
      else showScreen('main', 3);
      break;
    case 'map':
      if (flow) { picking = 0; showScreen('character'); }
      else showScreen('main', 4);
      break;
    case 'settings': showScreen('main', 6); break;
    case 'help': showScreen('main', 7); break;
    case 'pause': resumeGame(); break;
    default: break;
  }
}

// --- Main menu ---------------------------------------------------------------
function refreshMain() {
  const [c1, c2] = effectiveCharacters(selection.mode).map(characterById);
  $('menuSummary').textContent =
    `Letzte Auswahl: ${c1.name} vs. ${c2.name}${selection.mode === 'cpu' ? ' (CPU)' : ''} · ` +
    `${courseName(selection.course)} · ${selection.starsToWin} Sprites · ` +
    `${selection.roundsToWin} Rundensiege`;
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
  const modeLabel = selection.mode === 'cpu' ? 'Gegen CPU' : '2 Spieler lokal';
  $('charModeToggle').textContent = `Modus: ${modeLabel}`;
  if (picking === 0) {
    $('charTitle').textContent = flow ? 'Charakter wählen (Schritt 2 von 3)' : 'Charakter wählen';
    $('charHint').textContent = selection.mode === 'cpu'
      ? 'Spieler 1, wähle deinen Helden! Der CPU-Gegner bekommt automatisch den anderen.'
      : 'Spieler 1, wähle deinen Helden! Danach wählt Spieler 2.';
  } else {
    $('charTitle').textContent = 'Spieler 2, du bist dran!';
    $('charHint').textContent =
      `${characterById(selection.characters[0]).name} ist schon vergeben an Spieler 1 – ` +
      'du darfst denselben Helden nehmen oder den anderen.';
  }
  const [p1, p2] = effectiveCharacters(selection.mode);
  for (const card of charCards) {
    const isP1 = card.id === p1;
    const isP2 = card.id === p2 && !(selection.mode === 'local' && p1 === p2 && picking === 0);
    card.badge.textContent = isP1 && isP2 && selection.mode === 'local' ? 'P1 + P2'
      : isP1 ? 'P1' : isP2 ? (selection.mode === 'cpu' ? 'CPU' : 'P2') : '';
    card.badge.classList.toggle('hidden', !card.badge.textContent);
    card.badge.classList.toggle('badge-p2', !isP1 && isP2);
    card.el.classList.toggle('selected', card.id === selection.characters[picking]);
  }
}
function pickCharacter(id) {
  ensureAudio();
  selection.characters[picking] = id;
  if (picking === 0 && selection.mode === 'local') {
    picking = 1;
    saveSelection();
    refreshCharacter();
    const idx = Math.max(0, charCards.findIndex(c => c.id === selection.characters[1]));
    setFocusables(focusablesFor('character'), 2, idx);
    showToast(`${characterById(id).name} für Spieler 1 – jetzt Spieler 2!`, 2400);
    return;
  }
  if (selection.mode === 'cpu') selection.characters[1] = otherCharacterId(selection.characters[0]);
  picking = 0;
  saveSelection();
  updateHud();
  if (flow) {
    showScreen('map');
  } else {
    const [c1, c2] = effectiveCharacters(selection.mode).map(characterById);
    showToast(`${c1.name} vs. ${c2.name}${selection.mode === 'cpu' ? ' (CPU)' : ''} – gespeichert!`, 2600);
    showScreen('main', 3);
  }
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
  $('mapHint').textContent = flow
    ? `Schritt 3 von 3: ${COURSES.length} Maps stehen bereit – dann geht's los!`
    : `${COURSES.length} Maps stehen bereit. Die Auswahl gilt für den Schnellstart.`;
  $('mapStart').classList.toggle('hidden', !flow);
  for (const card of mapCards) {
    const selected = card.id === selection.course;
    card.el.classList.toggle('selected', selected);
    card.check.classList.toggle('hidden', !selected);
  }
}
function pickMap(id) {
  ensureAudio();
  selection.course = id;
  saveSelection();
  refreshMap();
  if (flow) {
    // Explicit final step: focus jumps to "Match starten".
    setFocusables(focusablesFor('map'), colsFor('map'), mapCards.length);
  } else {
    showToast(`Map: ${courseName(id)} – gespeichert!`, 2200);
    const idx = mapCards.findIndex(c => c.id === id);
    setFocusables(focusablesFor('map'), colsFor('map'), Math.max(0, idx));
  }
}

// --- Settings ------------------------------------------------------------------
const SETTING_DEFS = [
  { key: 'starsToWin', label: 'Sprites zum Sieg', values: [3, 5, 10], fmt: v => `${v} Sprites` },
  { key: 'roundsToWin', label: 'Rundensiege zum Match', values: [1, 2, 3], fmt: v => `${v}` },
  { key: 'lives', label: 'Leben pro Runde', values: [3, 5, 'Infinity'], fmt: v => v === 'Infinity' ? '∞' : `${v}` },
  {
    key: 'rouletteRate', label: '?-Block-Anzeige Tempo', values: [4.5, 7, 10],
    fmt: v => v <= 4.5 ? 'Ruhig' : v >= 10 ? 'Schnell' : 'Normal'
  },
  { key: 'customMoves', label: 'Custom Moves (Long Jump + Backflip)', values: [false, true], fmt: v => v ? 'An' : 'Aus' },
  { key: 'sound', label: 'Sound', values: [false, true], fmt: v => v ? 'An 🔊' : 'Aus 🔇' },
  {
    key: 'touchVisibility', label: 'Touch-Steuerung', values: ['auto', 'on', 'off'],
    fmt: v => v === 'on' ? 'Immer an' : v === 'off' ? 'Immer aus' : 'Auto 🎮'
  }
];
const settingRows = SETTING_DEFS.map(def => {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'menu-item setting-row';
  el.dataset.setting = def.key;
  const label = document.createElement('span');
  label.className = 'setting-label';
  label.textContent = def.label;
  const value = document.createElement('span');
  value.className = 'setting-value';
  el.appendChild(label);
  el.appendChild(value);
  el.addEventListener('click', () => adjustSetting(def.key, 1));
  wireHover(el);
  $('settingsList').appendChild(el);
  return { def, el, value };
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
function refreshSettings() {
  for (const row of settingRows) {
    row.value.textContent = `◀ ${row.def.fmt(selection[row.def.key])} ▶`;
  }
}
function adjustSetting(key, dir) {
  const def = SETTING_DEFS.find(d => d.key === key);
  if (!def) return;
  const i = def.values.indexOf(selection[key]);
  const next = def.values[(i + dir + def.values.length) % def.values.length];
  selection[key] = next;
  saveSelection();
  refreshSettings();
  if (key === 'sound') syncSound(next);
  if (key === 'touchVisibility') controls.setTouchVisibility(next);
  ensureAudio();
  playCue('menuSelect');
}
function syncSound(on) {
  soundOn = on;
  selection.sound = on;
  saveSelection();
  $('soundButton').textContent = on ? '🔊 Sound' : '🔇 Stumm';
  if (on) ensureAudio();
  if (screen === 'settings') refreshSettings();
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
  if (screen === 'pause') resumeGame();
  else if (!screen) openPause();
}
function goMainMenu() {
  paused = false;
  flow = false;
  picking = 0;
  document.body.classList.remove('playing');
  $('pauseButton').textContent = '⏸ Pause';
  showScreen('main');
}

// --- Match start / HUD -----------------------------------------------------------
function startMatch(mode) {
  ensureAudio();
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
  { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', sneak: 'ArrowDown', run: 'ShiftRight', action: 'KeyL', item: 'KeyK', push: 'Comma' }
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
  KEYMAP.forEach((map, i) => {
    const input = inputs[i];
    for (const [action, code] of Object.entries(map)) {
      if (keys.has(code)) input[action] = true;
    }
    if (input.jump && !prevKeyboard[i].jump) input.jumpPressed = true;
    if (input.action && !prevKeyboard[i].action) input.actionPressed = true;
    if (input.item && !prevKeyboard[i].item) input.itemPressed = true;
    if (input.push && !prevKeyboard[i].push) input.pushPressed = true;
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

// --- Canvas fit: 16:9 inside the dashed frame, any orientation -------------
function fitCanvas() {
  const rect = stage.getBoundingClientRect();
  const scale = Math.min(rect.width / 1280, rect.height / 720);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
  controls.applyLayout();
}
window.addEventListener('resize', fitCanvas);
window.addEventListener('orientationchange', () => setTimeout(fitCanvas, 60));

// --- Buttons ---------------------------------------------------------------------
// Schnellstart: last selection, straight into the match.
$('startCpu').addEventListener('click', () => startMatch('cpu'));
$('startLocal').addEventListener('click', () => startMatch('local'));
$('setupButton').addEventListener('click', () => { flow = true; picking = 0; showScreen('mode'); });
$('characterButton').addEventListener('click', () => { flow = false; picking = 0; showScreen('character'); });
$('mapButton').addEventListener('click', () => { flow = false; showScreen('map'); });
$('settingsButton').addEventListener('click', () => showScreen('settings'));
$('helpButton').addEventListener('click', () => showScreen('help'));
$('titleButton').addEventListener('click', () => showScreen('title'));
$('flowCpu').addEventListener('click', () => {
  selection.mode = 'cpu'; picking = 0; saveSelection(); showScreen('character');
});
$('flowLocal').addEventListener('click', () => {
  selection.mode = 'local'; picking = 0; saveSelection(); showScreen('character');
});
$('charModeToggle').addEventListener('click', () => {
  selection.mode = selection.mode === 'cpu' ? 'local' : 'cpu';
  picking = 0;
  saveSelection();
  refreshCharacter();
  setFocusables(focusablesFor('character'), 2, focus.index);
});
$('mapStart').addEventListener('click', () => startMatch(selection.mode));
$('modeBack').addEventListener('click', goBack);
$('charBack').addEventListener('click', goBack);
$('mapBack').addEventListener('click', goBack);
$('settingsBack').addEventListener('click', goBack);
$('helpBack').addEventListener('click', goBack);
screenEls.title.addEventListener('click', () => {
  if (screen === 'title') { ensureAudio(); playCue('menuSelect'); showScreen('main'); }
});
// Hover focus for the static menu buttons.
for (const name of ['main', 'mode', 'pause', 'help']) {
  focusablesFor(name).forEach(wireHover);
}
wireHover($('charModeToggle')); wireHover($('charBack'));
wireHover($('mapStart')); wireHover($('mapBack')); wireHover($('settingsBack'));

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
  controls.openEditor(editorPanel, () => {
    editorOpen = false;
    document.body.classList.remove('editor-open');
    fitCanvas();
    if (returnScreen) showScreen(returnScreen);
    else seedGamepad();
  });
}
$('controlsButton').addEventListener('click', () => openEditor('main'));
$('controlsButton2').addEventListener('click', () =>
  openEditor(screen === 'pause' ? 'pause' : screen ? 'main' : null));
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
      const inputs = [blankInput(), blankInput()];
      readKeyboard(inputs);
      controls.readInputs(inputs);
      updateMatch(match, inputs, STEP);
      accumulator -= STEP;
      steps++;
    }
    if (steps === 24) accumulator = 0;
    for (const event of match.events.splice(0)) playCue(event.type);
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
