// Browser shell: input devices, fixed-step loop, HUD, synthesized audio.
// All gameplay rules live in game.js; all drawing in render.js.
import { createMatch, updateMatch, blankInput } from './game.js';
import { createRenderer } from './render.js';
import { initNative, hapticFor } from './native.js';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const overlay = document.getElementById('overlay');
const scoreEls = [document.getElementById('score1'), document.getElementById('score2')];
const metaEls = [document.getElementById('meta1'), document.getElementById('meta2')];
const roundLabel = document.getElementById('roundLabel');
const player2Name = document.getElementById('player2Name');

let match = createMatch({ mode: 'cpu' });
let paused = false;
let soundOn = true;
let audio = null;
const inputs = [blankInput(), blankInput()];
const touchInputs = [blankInput(), blankInput()];
const padState = [{ jump: false, action: false, item: false }, { jump: false, action: false, item: false }];

function readOptions(mode) {
  return {
    mode,
    course: document.getElementById('optCourse').value,
    starsToWin: Number(document.getElementById('optStars').value),
    roundsToWin: Number(document.getElementById('optRounds').value),
    lives: document.getElementById('optLives').value === 'Infinity'
      ? Infinity : Number(document.getElementById('optLives').value),
    customMoves: document.getElementById('optCustom').checked
  };
}

function startMatch(mode) {
  ensureAudio();
  match = createMatch(readOptions(mode));
  paused = false;
  overlay.classList.add('hidden');
  document.body.classList.add('playing');
  document.body.classList.toggle('local-mode', mode === 'local');
  document.getElementById('pauseButton').textContent = '⏸ Pause';
  updateHud();
}

function updateHud() {
  match.players.forEach((p, i) => {
    scoreEls[i].textContent = `★ ${p.score}/${match.options.starsToWin}`;
    const lives = Number.isFinite(p.lives) ? `♥ ${Math.max(0, p.lives)}` : '♥ ∞';
    metaEls[i].textContent = `Siege ${match.wins[i]} · ${lives} · ● ${p.coins}`;
  });
  roundLabel.textContent = `${match.course.name} · Runde ${match.round}`;
  player2Name.textContent = match.options.mode === 'cpu' ? 'CPU' : 'Spieler 2';
}

function ensureAudio() {
  if (!audio && soundOn) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) audio = new AudioCtx();
  }
  if (audio && audio.state === 'suspended') audio.resume();
}
function beep(freq, duration = 0.09, type = 'square', volume = 0.045, slideTo = null, delay = 0) {
  if (!soundOn) return;
  ensureAudio();
  if (!audio) return;
  const t = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(t); osc.stop(t + duration);
}
const CUES = {
  jump: () => beep(420, 0.12, 'square', 0.04, 780),
  doubleJump: () => beep(520, 0.13, 'square', 0.04, 940),
  tripleJump: () => beep(620, 0.18, 'square', 0.05, 1280),
  coin: () => beep(1568, 0.07, 'sine', 0.035, 2093),
  stomp: () => beep(180, 0.14, 'square', 0.06, 90),
  groundPound: () => beep(110, 0.22, 'square', 0.07, 55),
  starSpawn: () => beep(1319, 0.14, 'sine', 0.05, 1760),
  starCollect: () => beep(988, 0.12, 'sine', 0.065, 1568),
  powerup: () => beep(659, 0.16, 'square', 0.05, 1319),
  fireball: () => beep(880, 0.1, 'square', 0.04, 440),
  hurt: () => beep(392, 0.16, 'square', 0.05, 196),
  kick: () => beep(520, 0.1, 'square', 0.05, 880),
  countdown: () => beep(587, 0.1, 'square', 0.05),
  go: () => beep(1047, 0.22, 'square', 0.06),
  matchPoint: () => beep(784, 0.18, 'square', 0.06, 1175),
  roundWin: () => [523, 659, 784].forEach((f, i) => beep(f, 0.16, 'square', 0.055, null, i * 0.115)),
  matchWin: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.2, 'square', 0.06, null, i * 0.14))
};
function drainEvents() {
  for (const event of match.events) {
    const cue = CUES[event.type];
    if (cue) cue();
    hapticFor(event.type);
  }
  match.events.length = 0;
}

function effectiveInput(index) {
  const base = inputs[index], touch = touchInputs[index];
  const out = {
    left: base.left || touch.left, right: base.right || touch.right,
    jump: base.jump || touch.jump, sneak: base.sneak || touch.sneak,
    run: base.run || touch.run, action: base.action || touch.action,
    item: base.item || touch.item,
    jumpPressed: base.jumpPressed || touch.jumpPressed,
    actionPressed: base.actionPressed || touch.actionPressed,
    itemPressed: base.itemPressed || touch.itemPressed
  };
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const pad = pads && pads[index];
  if (pad) {
    const axis = pad.axes[0] || 0;
    out.left ||= axis < -0.35 || !!pad.buttons[14]?.pressed;
    out.right ||= axis > 0.35 || !!pad.buttons[15]?.pressed;
    out.sneak ||= (pad.axes[1] || 0) > 0.55 || !!pad.buttons[13]?.pressed;
    out.run ||= !!pad.buttons[1]?.pressed;
    const jump = !!pad.buttons[0]?.pressed;
    const action = !!pad.buttons[2]?.pressed;
    const item = !!pad.buttons[3]?.pressed;
    if (jump && !padState[index].jump) out.jumpPressed = true;
    if (action && !padState[index].action) out.actionPressed = true;
    if (item && !padState[index].item) out.itemPressed = true;
    out.jump ||= jump; out.action ||= action; out.item ||= item;
    padState[index] = { jump, action, item };
  }
  return out;
}

let last = performance.now();
let accumulator = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!paused) {
    if (match.hitstopTimer > 0 && match.state === 'playing') {
      match.hitstopTimer -= dt;
    } else {
      accumulator += dt;
      const stepDt = 1 / 120;
      let guard = 0;
      while (accumulator >= stepDt && guard++ < 8) {
        updateMatch(match, [effectiveInput(0), effectiveInput(1)], stepDt);
        inputs.forEach(i => { i.jumpPressed = false; i.actionPressed = false; i.itemPressed = false; });
        touchInputs.forEach(i => { i.jumpPressed = false; i.actionPressed = false; i.itemPressed = false; });
        accumulator -= stepDt;
      }
      if (guard >= 8) accumulator = 0;
    }
    drainEvents();
    updateHud();
    if (match.state === 'matchEnd' && overlay.classList.contains('hidden')) {
      setTimeout(() => {
        overlay.classList.remove('hidden');
        document.body.classList.remove('playing');
      }, 400);
    }
  }
  renderer.draw(match);
  if (paused) {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(18,38,68,.48)';
    ctx.fillRect(0, 0, canvas.width, canvas.height - 76);
    ctx.fillStyle = '#ffffff';
    ctx.font = '950 64px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('PAUSE', canvas.width / 2, (canvas.height - 76) / 2);
  }
  requestAnimationFrame(frame);
}

const keyMap = {
  KeyA: [0, 'left'], KeyD: [0, 'right'], KeyW: [0, 'jump'], KeyS: [0, 'sneak'],
  ShiftLeft: [0, 'run'], KeyF: [0, 'action'], KeyG: [0, 'item'],
  ArrowLeft: [1, 'left'], ArrowRight: [1, 'right'], ArrowUp: [1, 'jump'], ArrowDown: [1, 'sneak'],
  ShiftRight: [1, 'run'], KeyL: [1, 'action'], KeyK: [1, 'item']
};
window.addEventListener('keydown', event => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
  const mapped = keyMap[event.code];
  if (mapped) {
    const [index, action] = mapped;
    if (!event.repeat && !inputs[index][action]) {
      if (action === 'jump') inputs[index].jumpPressed = true;
      if (action === 'action') inputs[index].actionPressed = true;
      if (action === 'item') inputs[index].itemPressed = true;
    }
    inputs[index][action] = true;
    ensureAudio();
  }
  if (event.code === 'KeyP' || event.code === 'Escape') togglePause();
  if (event.code === 'KeyR' && overlay.classList.contains('hidden')) startMatch(match.options.mode);
});
window.addEventListener('keyup', event => {
  const mapped = keyMap[event.code];
  if (mapped) inputs[mapped[0]][mapped[1]] = false;
});
window.addEventListener('blur', () => {
  inputs.forEach(i => Object.assign(i, blankInput()));
  touchInputs.forEach(i => Object.assign(i, blankInput()));
  document.querySelectorAll('.touch-controls button.active').forEach(b => b.classList.remove('active'));
});

if (window.matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
window.addEventListener('pointerdown', event => {
  if (event.pointerType === 'touch') document.body.classList.add('touch');
  ensureAudio();
}, { passive: true });

document.querySelectorAll('.touch-controls button').forEach(button => {
  const index = Number(button.dataset.player);
  const action = button.dataset.action;
  const set = value => {
    if (value && !touchInputs[index][action]) {
      if (action === 'jump') touchInputs[index].jumpPressed = true;
      if (action === 'action') touchInputs[index].actionPressed = true;
      if (action === 'item') touchInputs[index].itemPressed = true;
    }
    touchInputs[index][action] = value;
    button.classList.toggle('active', value);
  };
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    set(true);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type =>
    button.addEventListener(type, event => { event.preventDefault(); set(false); })
  );
  button.addEventListener('contextmenu', event => event.preventDefault());
});

function togglePause() {
  if (overlay.classList.contains('hidden')) {
    paused = !paused;
    document.getElementById('pauseButton').textContent = paused ? '▶ Weiter' : '⏸ Pause';
  }
}

document.getElementById('startCpu').addEventListener('click', () => startMatch('cpu'));
document.getElementById('startLocal').addEventListener('click', () => startMatch('local'));
document.getElementById('menuButton').addEventListener('click', () => {
  overlay.classList.remove('hidden');
  document.body.classList.remove('playing');
});
document.getElementById('pauseButton').addEventListener('click', togglePause);
document.getElementById('restartButton').addEventListener('click', () => startMatch(match.options.mode));
document.getElementById('soundButton').addEventListener('click', event => {
  soundOn = !soundOn;
  event.currentTarget.textContent = soundOn ? '🔊 Sound' : '🔇 Stumm';
  if (soundOn) beep(660, 0.08);
});
document.getElementById('fullscreenButton').addEventListener('click', async () => {
  const stage = document.getElementById('stage');
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await stage.requestFullscreen();
  } catch (_) { /* responsive 16:9 layout still works */ }
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

initNative();
updateHud();
requestAnimationFrame(frame);
