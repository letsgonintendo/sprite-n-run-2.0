// Browser shell: keyboard + controls.js (touch/gamepad/editor), fixed-step
// loop, HUD, synthesized audio. Rules live in game.js, drawing in render.js.
import { createMatch, updateMatch, blankInput } from './game.js';
import { createRenderer } from './render.js';
import { createControls, toggleFullscreen, lockLandscape } from './controls.js';
import { initNative, hapticFor } from './native.js';
import { PLAYER_NAMES, COLLECTIBLE_LABELS } from './config.js';

const canvas = document.getElementById('game');
const backdrop = document.getElementById('backdrop');
const stage = document.getElementById('stage');
const frame = document.getElementById('frame');
const renderer = createRenderer(canvas, backdrop);
const overlay = document.getElementById('overlay');
const editorPanel = document.getElementById('editorPanel');
const toast = document.getElementById('toast');
const scoreEls = [document.getElementById('score1'), document.getElementById('score2')];
const metaEls = [document.getElementById('meta1'), document.getElementById('meta2')];
const roundLabel = document.getElementById('roundLabel');

let match = createMatch({ mode: 'cpu' });
let paused = false;
let editorOpen = false;
let soundOn = true;
let audio = null;
let toastTimer = 0;

function showToast(message, ms = 5200) {
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), ms);
}

const controls = createControls({
  stage,
  layer: document.getElementById('touchLayer'),
  onPause: () => { if (document.body.classList.contains('playing')) togglePause(); }
});

function readOptions(mode) {
  return {
    mode,
    course: document.getElementById('optCourse').value,
    starsToWin: Number(document.getElementById('optStars').value),
    roundsToWin: Number(document.getElementById('optRounds').value),
    lives: document.getElementById('optLives').value === 'Infinity'
      ? Infinity : Number(document.getElementById('optLives').value),
    rouletteRate: Number(document.getElementById('optRoulette').value),
    customMoves: document.getElementById('optCustom').checked
  };
}

function startMatch(mode) {
  ensureAudio();
  match = createMatch(readOptions(mode));
  paused = false;
  overlay.classList.add('hidden');
  document.body.classList.add('playing');
  controls.setLocalMode(mode === 'local');
  document.getElementById('pauseButton').textContent = '⏸ Pause';
  updateHud();
  fitCanvas();
}

function updateHud() {
  match.players.forEach((p, i) => {
    scoreEls[i].textContent = `${COLLECTIBLE_LABELS[i]}: ${p.score}/${match.options.starsToWin}`;
    const lives = Number.isFinite(p.lives) ? `♥ ${Math.max(0, p.lives)}` : '♥ ∞';
    metaEls[i].textContent = `Siege ${match.wins[i]} · ${lives} · Münzen ${p.coins}`;
  });
  roundLabel.textContent = `${match.course.name} · Runde ${match.round}`;
  document.getElementById('player2Name').textContent =
    match.options.mode === 'cpu' ? 'Spuraito Bruo Zuwai (CPU)' : PLAYER_NAMES[1];
}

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
  powerup: [660, 0.2, 'square', 0.055, 1.8], fireball: [520, 0.1, 'sawtooth', 0.035, 0.55],
  hurt: [320, 0.18, 'sawtooth', 0.055, 0.5], kick: [360, 0.08, 'triangle', 0.07, 0.7],
  countdown: [660, 0.1, 'sine', 0.06, 1], go: [880, 0.28, 'sine', 0.08, 1.35],
  roundWin: [1046, 0.38, 'square', 0.055, 1.5], matchWin: [1318, 0.65, 'square', 0.065, 1.6],
  question: [880, 0.12, 'square', 0.055, 1.4], bump: [160, 0.08, 'triangle', 0.08, 0.7],
  break: [180, 0.18, 'sawtooth', 0.09, 0.4], perfect: [1568, 0.14, 'sine', 0.06, 1.5],
  matchPoint: [988, 0.2, 'sine', 0.07, 1.4]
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

// --- Keyboard ----------------------------------------------------------------
const keys = new Set();
const KEYMAP = [
  { left: 'KeyA', right: 'KeyD', jump: 'KeyW', sneak: 'KeyS', run: 'ShiftLeft', action: 'KeyF', item: 'KeyG' },
  { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', sneak: 'ArrowDown', run: 'ShiftRight', action: 'KeyL', item: 'KeyK' }
];
const prevKeyboard = [blankInput(), blankInput()];
window.addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'KeyR' && document.body.classList.contains('playing')) startMatch(match.options.mode);
});
window.addEventListener('keyup', e => keys.delete(e.code));
function readKeyboard(inputs) {
  KEYMAP.forEach((map, i) => {
    const input = inputs[i];
    for (const [action, code] of Object.entries(map)) {
      if (keys.has(code)) input[action] = true;
    }
    if (input.jump && !prevKeyboard[i].jump) input.jumpPressed = true;
    if (input.action && !prevKeyboard[i].action) input.actionPressed = true;
    if (input.item && !prevKeyboard[i].item) input.itemPressed = true;
    prevKeyboard[i] = { ...input };
  });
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

// --- Buttons -------------------------------------------------------------------
function togglePause() {
  if (!document.body.classList.contains('playing') || editorOpen) return;
  paused = !paused;
  document.getElementById('pauseButton').textContent = paused ? '▶ Weiter' : '⏸ Pause';
  if (paused) showToast('Pause – tippe auf „Weiter“ oder drücke P.', 2600);
}
document.getElementById('startCpu').addEventListener('click', () => startMatch('cpu'));
document.getElementById('startLocal').addEventListener('click', () => startMatch('local'));
document.getElementById('menuButton').addEventListener('click', () => {
  overlay.classList.remove('hidden');
  document.body.classList.remove('playing');
});
document.getElementById('pauseButton').addEventListener('click', togglePause);
document.getElementById('restartButton').addEventListener('click', () => startMatch(match.options.mode));
document.getElementById('soundButton').addEventListener('click', e => {
  soundOn = !soundOn;
  e.currentTarget.textContent = soundOn ? '🔊 Sound' : '🔇 Stumm';
  if (soundOn) ensureAudio();
});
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
for (const id of ['fullscreenButton', 'fullscreenButton2']) {
  document.getElementById(id).addEventListener('click', onFullscreen);
}
for (const id of ['rotateButton', 'rotateButton2']) {
  document.getElementById(id).addEventListener('click', onRotate);
}
function openEditor() {
  editorOpen = true;
  controls.openEditor(editorPanel, () => { editorOpen = false; fitCanvas(); });
}
for (const id of ['controlsButton', 'controlsButton2']) {
  document.getElementById(id).addEventListener('click', openEditor);
}
document.addEventListener('fullscreenchange', () => setTimeout(fitCanvas, 60));

// --- Main loop: fixed 120 Hz simulation ---------------------------------------
const STEP = 1 / 120;
let accumulator = 0;
let lastTime = performance.now();
function frameLoop(now) {
  requestAnimationFrame(frameLoop);
  let dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  if (!paused && !editorOpen && document.body.classList.contains('playing')) {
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
  renderer.draw(match);
}
initNative();
fitCanvas();
updateHud();
requestAnimationFrame(frameLoop);

// PWA offline support (network-first; only where service workers exist).
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
