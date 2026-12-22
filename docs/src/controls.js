// Input shell: floating touch pad, Nintendo-layout touch buttons with real
// multi-touch, gamepad support, and user-editable layout + mapping
// (persisted in localStorage). Gameplay actions: jump, run, action, item,
// push (Schubsen/Schild), sneak (via pad down), left/right (pad/d-pad/stick).
// V7: PUSH touch button + gamepad ZL/ZR, controller auto-hide for touch.
import { blankInput } from './game.js';

export const ACTIONS = [
  { id: 'jump', name: 'Springen' },
  { id: 'run', name: 'Rennen' },
  { id: 'action', name: 'Aktion (Waffe)' },
  { id: 'item', name: 'Item benutzen' },
  { id: 'push', name: 'Schubsen/Schild' },
  { id: 'pause', name: 'Pause' }
];
// Physical touch buttons in Nintendo diamond layout: A right, B bottom,
// X top, Y left, plus PUSH (left of the diamond), ITEM and PAUSE extras.
export const TOUCH_BUTTONS = ['A', 'B', 'X', 'Y', 'PUSH', 'ITEM', 'PAUSE'];
export const DEFAULT_TOUCH_MAP = { A: 'jump', B: 'run', X: 'item', Y: 'action', PUSH: 'push', ITEM: 'item', PAUSE: 'pause' };
// Gamepad standard mapping indices by physical position (Nintendo layout):
// 1 = right (A), 0 = bottom (B), 3 = top (X), 2 = left (Y).
export const DEFAULT_PAD_MAP = { 1: 'jump', 0: 'run', 3: 'item', 2: 'action', 5: 'item', 4: 'run', 6: 'push', 7: 'push', 9: 'pause' };
export const PAD_BUTTON_NAMES = {
  0: 'B (unten)', 1: 'A (rechts)', 2: 'Y (links)', 3: 'X (oben)',
  4: 'L', 5: 'R', 6: 'ZL', 7: 'ZR', 8: 'Minus', 9: 'Plus',
  10: 'Stick L', 11: 'Stick R', 12: 'Kreuz ↑', 13: 'Kreuz ↓', 14: 'Kreuz ←', 15: 'Kreuz →'
};

const SETTINGS_KEY = 'star-battle-v4-settings';
// Layout positions are % of the stage; size is a multiplier.
export const LAYOUT_PRESETS = {
  standard: {
    name: 'Standard',
    pad: { x: 14, y: 74, size: 1 },
    buttons: {
      A: { x: 92, y: 68, size: 1.15 }, B: { x: 84.5, y: 82, size: 1.05 },
      X: { x: 84.5, y: 54, size: 1 }, Y: { x: 77, y: 68, size: 1 },
      PUSH: { x: 68.5, y: 68, size: 0.95 },
      ITEM: { x: 92, y: 40, size: 0.8 }, PAUSE: { x: 92, y: 14, size: 0.7 }
    },
    opacity: 0.92, scale: 1
  },
  gross: {
    name: 'Groß',
    pad: { x: 16, y: 72, size: 1.25 },
    buttons: {
      A: { x: 91, y: 66, size: 1.45 }, B: { x: 81, y: 84, size: 1.3 },
      X: { x: 81, y: 48, size: 1.25 }, Y: { x: 71, y: 66, size: 1.25 },
      PUSH: { x: 60.5, y: 66, size: 1.15 },
      ITEM: { x: 91, y: 36, size: 1 }, PAUSE: { x: 91, y: 13, size: 0.8 }
    },
    opacity: 0.95, scale: 1.15
  },
  gespiegelt: {
    name: 'Gespiegelt (Pad rechts)',
    pad: { x: 86, y: 74, size: 1 },
    buttons: {
      A: { x: 23, y: 68, size: 1.15 }, B: { x: 15.5, y: 82, size: 1.05 },
      X: { x: 15.5, y: 54, size: 1 }, Y: { x: 8, y: 68, size: 1 },
      PUSH: { x: 31.5, y: 68, size: 0.95 },
      ITEM: { x: 8, y: 40, size: 0.8 }, PAUSE: { x: 8, y: 14, size: 0.7 }
    },
    opacity: 0.92, scale: 1
  },
  minimal: {
    name: 'Minimal',
    pad: { x: 12, y: 78, size: 0.85 },
    buttons: {
      A: { x: 93, y: 72, size: 1 }, B: { x: 86, y: 84, size: 0.9 },
      X: { x: 86, y: 60, size: 0.85 }, Y: { x: 79, y: 72, size: 0.85 },
      PUSH: { x: 70.5, y: 72, size: 0.8 },
      ITEM: { x: 93, y: 48, size: 0.7 }, PAUSE: { x: 93, y: 14, size: 0.6 }
    },
    opacity: 0.55, scale: 0.9
  }
};

const clone = o => JSON.parse(JSON.stringify(o));

export function loadSettings() {
  const fallback = {
    layout: clone(LAYOUT_PRESETS.standard),
    touchMap: { ...DEFAULT_TOUCH_MAP },
    padMap: { ...DEFAULT_PAD_MAP },
    touchVisibility: 'auto' // 'auto' | 'on' | 'off' (V7 controller auto-hide)
  };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    // Migration: settings saved before V7 lack PUSH layout/mapping, the
    // ZL/ZR push mapping and touchVisibility — the spreads below fill any
    // missing key from the defaults while keeping the user's own values.
    // Unknown/removed action ids from older versions are dropped.
    const known = new Set(ACTIONS.map(a => a.id));
    const cleanMap = (saved, defaults) => {
      const out = { ...defaults };
      for (const [btn, action] of Object.entries(saved || {})) {
        if (known.has(action)) out[btn] = action;
      }
      return out;
    };
    return {
      layout: { ...fallback.layout, ...parsed.layout, pad: { ...fallback.layout.pad, ...(parsed.layout?.pad || {}) }, buttons: { ...fallback.layout.buttons, ...(parsed.layout?.buttons || {}) } },
      touchMap: cleanMap(parsed.touchMap, fallback.touchMap),
      padMap: cleanMap(parsed.padMap, fallback.padMap),
      touchVisibility: ['auto', 'on', 'off'].includes(parsed.touchVisibility)
        ? parsed.touchVisibility : 'auto'
    };
  } catch { return fallback; }
}

export function createControls({ stage, layer, onPause }) {
  const settings = loadSettings();
  const save = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* private mode */ } };

  // --- DOM: floating pad + diamond buttons + P2 mini cluster -------------
  layer.innerHTML = '';
  const padZone = document.createElement('div');
  padZone.className = 'pad-zone';
  padZone.setAttribute('aria-label', 'Bewegungs-Pad');
  const padBase = document.createElement('div');
  padBase.className = 'pad-base';
  const padKnob = document.createElement('div');
  padKnob.className = 'pad-knob';
  padBase.appendChild(padKnob);
  padZone.appendChild(padBase);
  layer.appendChild(padZone);

  const buttonEls = {};
  for (const id of TOUCH_BUTTONS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'touch-btn btn-' + id.toLowerCase();
    b.dataset.button = id;
    b.innerHTML = `<span class="btn-letter">${id === 'ITEM' ? 'ITEM' : id === 'PUSH' ? 'PUSH' : id === 'PAUSE' ? '❚❚' : id}</span><span class="btn-action"></span>`;
    layer.appendChild(b);
    buttonEls[id] = b;
  }
  // Player 2 mini cluster for local mode (fixed, multi-touch capable).
  const p2Cluster = document.createElement('div');
  p2Cluster.className = 'p2-cluster hidden';
  p2Cluster.innerHTML = `
    <button type="button" data-p2="left" aria-label="Spieler 2 links">◀</button>
    <button type="button" data-p2="right" aria-label="Spieler 2 rechts">▶</button>
    <button type="button" data-p2="sneak" aria-label="Spieler 2 ducken">▼</button>
    <button type="button" data-p2="jump" aria-label="Spieler 2 springen">A</button>
    <button type="button" data-p2="run" aria-label="Spieler 2 rennen">B</button>
    <button type="button" data-p2="item" aria-label="Spieler 2 Item">X</button>
    <button type="button" data-p2="push" aria-label="Spieler 2 Schubsen/Schild">⇥</button>`;
  layer.appendChild(p2Cluster);

  const touchState = { padX: 0, padY: 0, padActive: false, held: new Set(), p2Held: new Set() };
  const pointers = new Map(); // pointerId -> {kind:'pad'|'button'|'p2', id, originX, originY}

  function actionName(id) {
    return (ACTIONS.find(a => a.id === id) || {}).name || id;
  }
  function applyLayout() {
    const { layout } = settings;
    const rect = stage.getBoundingClientRect();
    const base = Math.min(rect.width, rect.height * 1.6) * 0.115 * layout.scale;
    padBase.style.width = padBase.style.height = `${base * 1.9 * layout.pad.size}px`;
    padBase.style.left = `${layout.pad.x}%`;
    padBase.style.top = `${layout.pad.y}%`;
    padBase.style.opacity = layout.opacity;
    for (const id of TOUCH_BUTTONS) {
      const pos = layout.buttons[id];
      const el = buttonEls[id];
      const pill = id === 'ITEM' || id === 'PUSH';
      const size = base * pos.size * (pill ? 1.25 : 1);
      el.style.width = `${size}px`;
      el.style.height = `${pill ? size * 0.72 : size}px`;
      el.style.left = `${pos.x}%`;
      el.style.top = `${pos.y}%`;
      el.style.opacity = layout.opacity;
      el.querySelector('.btn-action').textContent = actionName(settings.touchMap[id]).split(' ')[0];
      el.setAttribute('aria-label', `${id}: ${actionName(settings.touchMap[id])}`);
    }
  }

  function setKnob(dx, dy) {
    const radius = padBase.offsetWidth / 2;
    const max = radius * 0.62;
    const len = Math.hypot(dx, dy);
    const cl = len > max ? max / len : 1;
    padKnob.style.transform = `translate(calc(-50% + ${dx * cl}px), calc(-50% + ${dy * cl}px))`;
    touchState.padX = len > 6 ? (dx * cl) / max : 0;
    touchState.padY = len > 6 ? (dy * cl) / max : 0;
  }
  function resetPad() {
    touchState.padActive = false;
    touchState.padX = 0; touchState.padY = 0;
    padBase.classList.remove('active');
    padBase.style.left = `${settings.layout.pad.x}%`;
    padBase.style.top = `${settings.layout.pad.y}%`;
    padKnob.style.transform = 'translate(-50%, -50%)';
  }

  // Floating pad: appears where the thumb lands in the left/right pad zone
  // and follows the thumb once it pushes past the rim.
  padZone.addEventListener('pointerdown', e => {
    e.preventDefault();
    padZone.setPointerCapture(e.pointerId);
    const rect = stage.getBoundingClientRect();
    pointers.set(e.pointerId, { kind: 'pad', originX: e.clientX, originY: e.clientY });
    touchState.padActive = true;
    padBase.classList.add('active');
    padBase.style.left = `${((e.clientX - rect.left) / rect.width) * 100}%`;
    padBase.style.top = `${((e.clientY - rect.top) / rect.height) * 100}%`;
    setKnob(0, 0);
  });
  padZone.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p || p.kind !== 'pad') return;
    let dx = e.clientX - p.originX;
    let dy = e.clientY - p.originY;
    const radius = padBase.offsetWidth / 2;
    const len = Math.hypot(dx, dy);
    if (len > radius) {
      // Base follows the thumb so the pad never "runs away" from it.
      const shift = len - radius;
      p.originX += (dx / len) * shift;
      p.originY += (dy / len) * shift;
      const rect = stage.getBoundingClientRect();
      padBase.style.left = `${((p.originX - rect.left) / rect.width) * 100}%`;
      padBase.style.top = `${((p.originY - rect.top) / rect.height) * 100}%`;
      dx = e.clientX - p.originX;
      dy = e.clientY - p.originY;
    }
    setKnob(dx, dy);
  });
  const endPad = e => {
    if (pointers.get(e.pointerId)?.kind === 'pad') {
      pointers.delete(e.pointerId);
      resetPad();
    }
  };
  padZone.addEventListener('pointerup', endPad);
  padZone.addEventListener('pointercancel', endPad);

  // Buttons: each pointer tracked separately -> true multi-touch.
  for (const id of TOUCH_BUTTONS) {
    const el = buttonEls[id];
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { kind: 'button', id });
      touchState.held.add(id);
      el.classList.add('pressed');
      if (settings.touchMap[id] === 'pause') onPause?.();
    });
    const release = e => {
      if (pointers.get(e.pointerId)?.id === id) pointers.delete(e.pointerId);
      if (![...pointers.values()].some(p => p.kind === 'button' && p.id === id)) {
        touchState.held.delete(id);
        el.classList.remove('pressed');
      }
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  p2Cluster.querySelectorAll('button').forEach(el => {
    const action = el.dataset.p2;
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { kind: 'p2', id: action });
      touchState.p2Held.add(action);
      el.classList.add('pressed');
    });
    const release = e => {
      pointers.delete(e.pointerId);
      touchState.p2Held.delete(action);
      el.classList.remove('pressed');
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('contextmenu', e => e.preventDefault());
  });

  // --- Touch visibility / controller auto-hide (V7) ------------------------
  // 'auto': gamepad input fades the touch layer out, a touch brings it back.
  // 'on'/'off': always shown / always hidden. The layout editor always
  // shows its elements (its own canvas + the layer is un-hidden while open).
  let gamepadActive = false;
  let editorIsOpen = false;
  function applyTouchVisibility() {
    const mode = settings.touchVisibility || 'auto';
    const hidden = !editorIsOpen &&
      (mode === 'off' || (mode === 'auto' && gamepadActive));
    layer.classList.toggle('touch-hidden', hidden);
  }
  function noteGamepadActivity() {
    if (!gamepadActive) { gamepadActive = true; applyTouchVisibility(); }
  }
  function noteTouchActivity() {
    if (gamepadActive) { gamepadActive = false; applyTouchVisibility(); }
  }
  function setTouchVisibility(mode) {
    settings.touchVisibility = ['auto', 'on', 'off'].includes(mode) ? mode : 'auto';
    save();
    applyTouchVisibility();
    return settings.touchVisibility;
  }
  // A real touch anywhere re-shows the controls (the hidden layer itself
  // has pointer-events: none, so listen on the window, capture phase).
  window.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') noteTouchActivity();
  }, true);

  // --- Gamepad -------------------------------------------------------------
  const padPrev = [new Set(), new Set()];
  function readGamepad(index, input, pressed) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = [...pads].filter(Boolean)[index];
    if (!pad) return;
    if (pad.buttons.some(b => b.pressed || b.value > 0.3) ||
        pad.axes.some(a => Math.abs(a) > 0.35)) noteGamepadActivity();
    const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    if (ax < -0.35 || pad.buttons[14]?.pressed) input.left = true;
    if (ax > 0.35 || pad.buttons[15]?.pressed) input.right = true;
    if (ay > 0.55 || pad.buttons[13]?.pressed) input.sneak = true;
    if (Math.abs(ax) > 0.88) input.run = true;
    pad.buttons.forEach((btn, i) => {
      if (!btn.pressed) { padPrev[index].delete(i); return; }
      const action = settings.padMap[i];
      if (action && action !== 'pause') input[action] = true;
      if (!padPrev[index].has(i)) {
        padPrev[index].add(i);
        if (action) pressed.add(action);
      }
    });
  }

  // Merge touch + gamepad into the two input objects (keyboard merged by
  // the shell before calling this). Edge-triggered *Pressed flags are set
  // here for touch/gamepad transitions.
  const prevHeldActions = [new Set(), new Set()];
  function readInputs(inputs) {
    const pressed = [new Set(), new Set()];
    const p1 = inputs[0];
    if (touchState.padActive) {
      if (touchState.padX < -0.32) p1.left = true;
      if (touchState.padX > 0.32) p1.right = true;
      if (touchState.padY > 0.55) p1.sneak = true;
      if (Math.abs(touchState.padX) > 0.9) p1.run = true;
    }
    for (const id of touchState.held) {
      const action = settings.touchMap[id];
      if (action && action !== 'pause') p1[action] = true;
    }
    for (const action of touchState.p2Held) inputs[1][action] = true;
    readGamepad(0, p1, pressed[0]);
    readGamepad(1, inputs[1], pressed[1]);
    inputs.forEach((input, i) => {
      const now = new Set(ACTIONS.map(a => a.id).filter(id => input[id]));
      for (const id of now) if (!prevHeldActions[i].has(id)) pressed[i].add(id);
      prevHeldActions[i] = now;
      if (pressed[i].has('jump')) input.jumpPressed = true;
      if (pressed[i].has('action')) input.actionPressed = true;
      if (pressed[i].has('item')) input.itemPressed = true;
      if (pressed[i].has('push')) input.pushPressed = true;
      if (pressed[i].has('pause')) onPause?.();
    });
  }

  function setLocalMode(local) {
    p2Cluster.classList.toggle('hidden', !local);
  }

  // Forget edge-trigger state (menu -> game transitions): a gamepad button
  // still held from confirming a menu item must not fire jump/item/pause
  // in the first gameplay frame.
  function resetEdges() {
    padPrev.forEach(set => set.clear());
    prevHeldActions.forEach(set => set.clear());
    // Re-seed with currently held pad buttons so only fresh presses count.
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    pads.slice(0, 2).forEach((pad, index) => {
      pad.buttons.forEach((btn, i) => { if (btn.pressed) padPrev[index].add(i); });
    });
  }

  // --- Editor ---------------------------------------------------------------
  function openEditor(panel, onClose) {
    editorIsOpen = true;
    applyTouchVisibility(); // editor elements stay visible even in 'off'/auto-hide
    panel.classList.remove('hidden');
    panel.innerHTML = `
      <div class="editor-card">
        <div class="editor-head">
          <h2>Steuerung anpassen</h2>
          <button type="button" class="editor-close">✕ Fertig</button>
        </div>
        <p class="editor-hint">Ziehe Pad und Buttons an ihre Position – wie auf einer Leinwand.
        Tippe ein Element an, um seine Größe zu ändern.</p>
        <div class="editor-canvas" id="editorCanvas"></div>
        <div class="editor-row">
          <label>Größe <input type="range" id="edSize" min="0.55" max="1.8" step="0.05"></label>
          <label>Deckkraft <input type="range" id="edOpacity" min="0.25" max="1" step="0.05"></label>
          <label>Alle Buttons <input type="range" id="edScale" min="0.7" max="1.4" step="0.05"></label>
        </div>
        <div class="editor-row" id="edPresets"></div>
        <h3>Belegung (Mapping)</h3>
        <p class="editor-hint">Aktion antippen, dann den gewünschten Touch-Button oder
        Controller-Button drücken. Doppelte Belegungen werden markiert.</p>
        <div id="edMapping"></div>
        <div class="editor-row">
          <button type="button" id="edResetLayout">Layout zurücksetzen</button>
          <button type="button" id="edResetMapping">Belegung zurücksetzen</button>
        </div>
        <p class="editor-status" id="edStatus"></p>
      </div>`;
    const canvasEl = panel.querySelector('#editorCanvas');
    const status = panel.querySelector('#edStatus');
    let selected = 'A';
    let capture = null; // {action, kind:'touch'|'pad'}
    let captureRaf = 0;

    const items = {};
    const makeItem = (id, label, cls) => {
      const el = document.createElement('div');
      el.className = 'editor-item ' + cls;
      el.textContent = label;
      el.dataset.id = id;
      canvasEl.appendChild(el);
      items[id] = el;
      el.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (capture?.kind === 'touch' && id !== 'pad') {
          assignTouch(capture.action, id);
          capture = null;
          renderMapping();
          return;
        }
        selected = id;
        el.setPointerCapture(e.pointerId);
        const rect = canvasEl.getBoundingClientRect();
        const move = ev => {
          const pos = id === 'pad' ? settings.layout.pad : settings.layout.buttons[id];
          pos.x = Math.min(97, Math.max(3, ((ev.clientX - rect.left) / rect.width) * 100));
          pos.y = Math.min(95, Math.max(5, ((ev.clientY - rect.top) / rect.height) * 100));
          placeItems();
        };
        const up = () => {
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerup', up);
          save(); applyLayout();
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        syncSliders();
        placeItems();
      });
    };
    makeItem('pad', 'PAD', 'editor-pad');
    for (const id of TOUCH_BUTTONS) makeItem(id, id === 'PAUSE' ? '❚❚' : id, 'editor-btn');

    function placeItems() {
      const rect = canvasEl.getBoundingClientRect();
      const base = Math.min(rect.width, rect.height * 1.6) * 0.115 * settings.layout.scale;
      const place = (id, pos, sizePx) => {
        const el = items[id];
        el.style.left = pos.x + '%';
        el.style.top = pos.y + '%';
        el.style.width = sizePx + 'px';
        el.style.height = (id === 'ITEM' || id === 'PUSH' ? sizePx * 0.72 : sizePx) + 'px';
        el.style.opacity = settings.layout.opacity;
        el.classList.toggle('selected', selected === id);
      };
      place('pad', settings.layout.pad, base * 1.9 * settings.layout.pad.size);
      for (const id of TOUCH_BUTTONS) {
        place(id, settings.layout.buttons[id], base * settings.layout.buttons[id].size * (id === 'ITEM' || id === 'PUSH' ? 1.25 : 1));
      }
    }
    const sizeSlider = panel.querySelector('#edSize');
    const opacitySlider = panel.querySelector('#edOpacity');
    const scaleSlider = panel.querySelector('#edScale');
    function syncSliders() {
      const pos = selected === 'pad' ? settings.layout.pad : settings.layout.buttons[selected];
      sizeSlider.value = pos.size;
      opacitySlider.value = settings.layout.opacity;
      scaleSlider.value = settings.layout.scale;
    }
    sizeSlider.addEventListener('input', () => {
      const pos = selected === 'pad' ? settings.layout.pad : settings.layout.buttons[selected];
      pos.size = Number(sizeSlider.value);
      placeItems(); save(); applyLayout();
    });
    opacitySlider.addEventListener('input', () => {
      settings.layout.opacity = Number(opacitySlider.value);
      placeItems(); save(); applyLayout();
    });
    scaleSlider.addEventListener('input', () => {
      settings.layout.scale = Number(scaleSlider.value);
      placeItems(); save(); applyLayout();
    });

    const presetsEl = panel.querySelector('#edPresets');
    for (const [key, preset] of Object.entries(LAYOUT_PRESETS)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = preset.name;
      b.addEventListener('click', () => {
        settings.layout = clone(preset);
        save(); applyLayout(); placeItems(); syncSliders();
        status.textContent = `Preset „${preset.name}“ übernommen und gespeichert.`;
      });
      presetsEl.appendChild(b);
    }

    function conflicts(map) {
      const seen = new Map();
      const bad = new Set();
      for (const [btn, action] of Object.entries(map)) {
        if (action === 'pause') continue;
        if (seen.has(action) && btn !== 'ITEM' && btn !== 'PUSH' && seen.get(action) !== 'ITEM' && seen.get(action) !== 'PUSH') { bad.add(action); }
        seen.set(action, btn);
      }
      return bad;
    }
    function assignTouch(action, buttonId) {
      settings.touchMap[buttonId] = action;
      save(); applyLayout();
      status.textContent = `Touch-Button ${buttonId} = ${actionName(action)} (gespeichert).`;
    }
    function assignPad(action, buttonIndex) {
      settings.padMap[buttonIndex] = action;
      save();
      status.textContent = `Controller ${PAD_BUTTON_NAMES[buttonIndex] || 'Button ' + buttonIndex} = ${actionName(action)} (gespeichert).`;
    }
    function pollCapture() {
      if (!capture || capture.kind !== 'pad') return;
      const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
      for (const pad of pads) {
        const idx = pad.buttons.findIndex(b => b.pressed);
        if (idx >= 0) {
          assignPad(capture.action, idx);
          capture = null;
          renderMapping();
          return;
        }
      }
      captureRaf = requestAnimationFrame(pollCapture);
    }
    function renderMapping() {
      const wrap = panel.querySelector('#edMapping');
      const touchBad = conflicts(settings.touchMap);
      wrap.innerHTML = '';
      for (const action of ACTIONS) {
        const touchBtns = TOUCH_BUTTONS.filter(b => settings.touchMap[b] === action.id);
        const padBtns = Object.entries(settings.padMap).filter(([, a]) => a === action.id).map(([i]) => PAD_BUTTON_NAMES[i] || 'Button ' + i);
        const row = document.createElement('div');
        row.className = 'mapping-row' + (touchBad.has(action.id) ? ' conflict' : '');
        row.innerHTML = `
          <span class="mapping-action">${action.name}${touchBad.has(action.id) ? ' ⚠ doppelt' : ''}</span>
          <button type="button" data-kind="touch">Touch: ${touchBtns.join(', ') || '—'}</button>
          <button type="button" data-kind="pad">Controller: ${padBtns.join(', ') || '—'}</button>`;
        row.querySelectorAll('button').forEach(btn => {
          btn.addEventListener('click', () => {
            capture = { action: action.id, kind: btn.dataset.kind };
            status.textContent = btn.dataset.kind === 'touch'
              ? `Tippe jetzt oben den Touch-Button für „${action.name}“ an …`
              : `Drücke jetzt den Controller-Button für „${action.name}“ … (Controller muss verbunden sein)`;
            if (capture.kind === 'pad') { cancelAnimationFrame(captureRaf); pollCapture(); }
          });
        });
        wrap.appendChild(row);
      }
    }
    renderMapping();
    panel.querySelector('#edResetLayout').addEventListener('click', () => {
      settings.layout = clone(LAYOUT_PRESETS.standard);
      save(); applyLayout(); placeItems(); syncSliders();
      status.textContent = 'Layout auf Standard zurückgesetzt.';
    });
    panel.querySelector('#edResetMapping').addEventListener('click', () => {
      settings.touchMap = { ...DEFAULT_TOUCH_MAP };
      settings.padMap = { ...DEFAULT_PAD_MAP };
      save(); applyLayout(); renderMapping();
      status.textContent = 'Belegung auf Standard zurückgesetzt (Nintendo-Layout).';
    });
    panel.querySelector('.editor-close').addEventListener('click', () => {
      editorIsOpen = false;
      applyTouchVisibility();
      capture = null;
      cancelAnimationFrame(captureRaf);
      panel.classList.add('hidden');
      panel.innerHTML = '';
      onClose?.();
    });
    requestAnimationFrame(() => { placeItems(); syncSliders(); });
  }

  applyLayout();
  applyTouchVisibility();
  window.addEventListener('resize', applyLayout);
  return {
    settings, readInputs, applyLayout, setLocalMode, openEditor, resetEdges,
    setTouchVisibility, noteGamepadActivity, noteTouchActivity
  };
}

// --- Fullscreen & orientation (honest about iOS limits) --------------------
export async function toggleFullscreen(el) {
  const doc = document;
  try {
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      await (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc);
      return { ok: true, message: 'Vollbild aus.' };
    }
    const request = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!request) {
      return {
        ok: false,
        message: 'Echtes Vollbild geht in Safari auf dem iPhone leider nicht. ' +
          'Tipp: Teilen → „Zum Home-Bildschirm“ – dann startet Star Battle wie eine App ohne Browserleisten.'
      };
    }
    await request.call(el);
    return { ok: true, message: 'Vollbild an.' };
  } catch {
    return {
      ok: false,
      message: 'Vollbild wurde vom Browser blockiert. Tipp: „Zum Home-Bildschirm hinzufügen“ für den App-Modus ohne Leisten.'
    };
  }
}

export async function lockLandscape() {
  const orientation = screen.orientation;
  if (!orientation || typeof orientation.lock !== 'function') {
    return {
      ok: false,
      message: 'Bildschirm drehen kann Safari auf dem iPhone nicht per Knopfdruck – ' +
        'drehe das Handy einfach quer, das Spiel passt sich sofort an. ' +
        'Im Home-Bildschirm-Modus startet es direkt im Querformat.'
    };
  }
  try {
    const target = orientation.type.startsWith('landscape') ? 'portrait' : 'landscape';
    await orientation.lock(target);
    return { ok: true, message: target === 'landscape' ? 'Querformat gesperrt.' : 'Hochformat gesperrt.' };
  } catch {
    return {
      ok: false,
      message: 'Drehen geht nur im Vollbild. Erst Vollbild einschalten, dann drehen – oder Handy einfach quer halten.'
    };
  }
}
