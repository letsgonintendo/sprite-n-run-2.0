// Input shell: floating touch pad, Nintendo-layout touch buttons with real
// multi-touch, gamepad support, and user-editable layout + mapping
// (persisted in localStorage). Gameplay actions: jump, run, action, item,
// push (Schubsen/Schild), pound (Stampfattacke, own mappable action),
// sneak (via pad down), left/right/up/down (pad/d-pad/stick).
// V7: PUSH touch button + gamepad ZL/ZR, controller auto-hide for touch.
import { blankInput } from './game.js';

export const ACTIONS = [
  { id: 'jump', name: 'Springen' },
  { id: 'run', name: 'Rennen' },
  { id: 'action', name: 'Aktion (Waffe)' },
  { id: 'item', name: 'Item benutzen' },
  { id: 'push', name: 'Schubsen/Schild' },
  { id: 'pound', name: 'Stampfattacke' },
  { id: 'pause', name: 'Pause' }
];
// Physical touch buttons in Nintendo diamond layout: A right, B bottom,
// X top, Y left, plus PUSH (left of the diamond), ITEM and PAUSE extras.
export const TOUCH_BUTTONS = ['A', 'B', 'X', 'Y', 'PUSH', 'ITEM', 'PAUSE'];
// PAD_DOWN/PAD_UP are pseudo-inputs: pushing the floating pad down/up.
// Pound ships bound to pad-down (the old hidden trigger, now explicit and
// deletable in the mapping editor).
export const DEFAULT_TOUCH_MAP = { A: 'jump', B: 'run', X: 'item', Y: 'action', PUSH: 'push', ITEM: 'item', PAUSE: 'pause', PAD_DOWN: 'pound' };
// Gamepad standard mapping indices by physical position (Nintendo layout):
// 1 = right (A), 0 = bottom (B), 3 = top (X), 2 = left (Y).
// stickDown/stickUp are pseudo-inputs for stick directions; 13 = Kreuz ↓.
export const DEFAULT_PAD_MAP = { 1: 'jump', 0: 'run', 3: 'item', 2: 'action', 5: 'item', 4: 'run', 6: 'push', 7: 'push', 9: 'pause', stickDown: 'pound', 13: 'pound' };
export const PAD_BUTTON_NAMES = {
  0: 'B (unten)', 1: 'A (rechts)', 2: 'Y (links)', 3: 'X (oben)',
  4: 'L', 5: 'R', 6: 'ZL', 7: 'ZR', 8: 'Minus', 9: 'Plus',
  10: 'Stick L', 11: 'Stick R', 12: 'Kreuz ↑', 13: 'Kreuz ↓', 14: 'Kreuz ←', 15: 'Kreuz →'
};

export const KEY_ACTIONS = [
  { id: 'left', name: 'Links' }, { id: 'right', name: 'Rechts' },
  { id: 'sneak', name: 'Ducken' }, ...ACTIONS
];
export const DEFAULT_KEY_MAP = {
  KeyA: 'left', KeyD: 'right', KeyW: 'jump', KeyS: ['sneak', 'pound'],
  ShiftLeft: 'run', KeyF: 'action', KeyG: 'item', KeyV: 'push', KeyP: 'pause'
};
export const KEY_NAMES = {
  KeyA: 'A', KeyB: 'B', KeyC: 'C', KeyD: 'D', KeyE: 'E', KeyF: 'F', KeyG: 'G',
  KeyH: 'H', KeyI: 'I', KeyJ: 'J', KeyK: 'K', KeyL: 'L', KeyM: 'M', KeyN: 'N',
  KeyO: 'O', KeyP: 'P', KeyQ: 'Q', KeyR: 'R', KeyS: 'S', KeyT: 'T', KeyU: 'U',
  KeyV: 'V', KeyW: 'W', KeyX: 'X', KeyY: 'Y', KeyZ: 'Z',
  ShiftLeft: 'Shift links', ShiftRight: 'Shift rechts', Space: 'Leertaste',
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
  Comma: 'Komma', Period: 'Punkt', Enter: 'Enter'
};
// V8 mapping rules: an action may sit on several inputs of one device
// only if its "Mehrfachbelegung" checkbox is on. Defaults that ship with
// duplicates (ITEM+X, R+X, B+L, ZL+ZR) start with the box ticked.
export const DEFAULT_ALLOW_MULTI = {
  touch: { item: true },
  pad: { item: true, run: true, push: true, pound: true },
  key: {}
};
// A map value is an action id, an array of ids (one input, several
// actions — e.g. KeyS = sneak + pound), or null (deleted).
export const actionsOf = value =>
  Array.isArray(value) ? value.filter(Boolean) : value ? [value] : [];
export const ESSENTIAL_ACTIONS = ['jump', 'left', 'right'];
// Pure bind logic (tested headlessly). map: input -> action|null.
// Returns {ok, map, conflictInput?}; never mutates the input map.
export function assignBind(map, input, action, allowMulti) {
  const next = { ...map };
  const existing = Object.keys(next).filter(k =>
    k !== String(input) && actionsOf(next[k]).includes(action));
  if (existing.length && !allowMulti) {
    return { ok: false, map: next, conflictInput: existing[0] };
  }
  next[input] = action;
  return { ok: true, map: next };
}
export function deleteBind(map, action) {
  const next = { ...map };
  for (const k of Object.keys(next)) {
    const rest = actionsOf(next[k]).filter(a => a !== action);
    if (rest.length !== actionsOf(next[k]).length) {
      next[k] = rest.length === 0 ? null : rest.length === 1 ? rest[0] : rest;
    }
  }
  return next;
}
export function duplicateActions(map, allowMulti = {}) {
  const counts = {};
  for (const value of Object.values(map)) {
    for (const action of actionsOf(value)) counts[action] = (counts[action] || 0) + 1;
  }
  return new Set(Object.keys(counts).filter(a => counts[a] > 1 && !allowMulti[a]));
}
export function unboundEssentials(maps) {
  return ESSENTIAL_ACTIONS.filter(action =>
    !maps.some(map => Object.values(map).some(v => actionsOf(v).includes(action))));
}

const SETTINGS_KEY = 'sprite-n-run-v8-settings';
const SETTINGS_KEY_OLD = 'star-battle-v4-settings';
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
    version: 2,
    layout: clone(LAYOUT_PRESETS.standard),
    touchMap: { ...DEFAULT_TOUCH_MAP },
    padMap: { ...DEFAULT_PAD_MAP },
    keyMap: { ...DEFAULT_KEY_MAP },
    allowMulti: clone(DEFAULT_ALLOW_MULTI),
    touchVisibility: 'auto' // 'auto' | 'on' | 'off' (controller auto-hide)
  };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY) || localStorage.getItem(SETTINGS_KEY_OLD);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    // Migration: settings saved before V7 lack PUSH layout/mapping, the
    // ZL/ZR push mapping and touchVisibility — the spreads below fill any
    // missing key from the defaults while keeping the user's own values.
    // Unknown/removed action ids from older versions are dropped.
    const known = new Set(KEY_ACTIONS.map(a => a.id));
    const cleanMap = (saved, defaults) => {
      const out = { ...defaults };
      for (const [btn, action] of Object.entries(saved || {})) {
        if (action === null) out[btn] = null; // deleted bind stays deleted
        else if (Array.isArray(action)) {
          const valid = action.filter(a => known.has(a));
          out[btn] = valid.length === 0 ? null : valid.length === 1 ? valid[0] : valid;
        }
        else if (known.has(action)) out[btn] = action;
      }
      return out;
    };
    const cleanAllow = saved => {
      const out = clone(DEFAULT_ALLOW_MULTI);
      for (const kind of ['touch', 'pad', 'key']) {
        for (const [action, v] of Object.entries(saved?.[kind] || {})) {
          if (known.has(action)) out[kind][action] = !!v;
        }
      }
      return out;
    };
    const loaded = {
      version: 2,
      layout: { ...fallback.layout, ...parsed.layout, pad: { ...fallback.layout.pad, ...(parsed.layout?.pad || {}) }, buttons: { ...fallback.layout.buttons, ...(parsed.layout?.buttons || {}) } },
      touchMap: cleanMap(parsed.touchMap, fallback.touchMap),
      padMap: cleanMap(parsed.padMap, fallback.padMap),
      keyMap: cleanMap(parsed.keyMap, fallback.keyMap),
      allowMulti: cleanAllow(parsed.allowMulti),
      touchVisibility: ['auto', 'on', 'off'].includes(parsed.touchVisibility)
        ? parsed.touchVisibility : 'auto'
    };
    // V8.1 migration: pre-pound settings get the old trigger as explicit,
    // deletable default binds (pad/stick/d-pad down via defaults above,
    // KeyS keeps sneak and gains pound). Version 2 saves never re-add it.
    if (!(parsed.version >= 2) && loaded.keyMap.KeyS === 'sneak') {
      loaded.keyMap.KeyS = ['sneak', 'pound'];
    }
    return loaded;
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
    return (KEY_ACTIONS.find(a => a.id === id) || {}).name || (id ? id : '—');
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
      el.querySelector('.btn-action').textContent = actionName(actionsOf(settings.touchMap[id])[0]).split(' ')[0];
      el.setAttribute('aria-label', `${id}: ${actionsOf(settings.touchMap[id]).map(actionName).join(', ') || '—'}`);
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
      if (actionsOf(settings.touchMap[id]).includes('pause')) onPause?.();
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
    if (ay < -0.55 || pad.buttons[12]?.pressed) input.up = true;
    if (ay > 0.55 || pad.buttons[13]?.pressed) { input.down = true; input.sneak = true; }
    if (Math.abs(ax) > 0.88) input.run = true;
    // Pseudo-inputs: stick directions can carry any action (e.g. pound).
    for (const [pseudo, active] of [['stickDown', ay > 0.55], ['stickUp', ay < -0.55]]) {
      if (!active) { padPrev[index].delete(pseudo); continue; }
      for (const action of actionsOf(settings.padMap[pseudo])) {
        if (action !== 'pause') input[action] = true;
        if (!padPrev[index].has(pseudo)) pressed.add(action);
      }
      padPrev[index].add(pseudo);
    }
    pad.buttons.forEach((btn, i) => {
      if (!btn.pressed) { padPrev[index].delete(i); return; }
      const actions = actionsOf(settings.padMap[i]);
      for (const action of actions) if (action !== 'pause') input[action] = true;
      if (!padPrev[index].has(i)) {
        padPrev[index].add(i);
        for (const action of actions) pressed.add(action);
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
      if (touchState.padY < -0.55) {
        p1.up = true;
        for (const action of actionsOf(settings.touchMap.PAD_UP)) {
          if (action !== 'pause') p1[action] = true;
        }
      }
      if (touchState.padY > 0.55) {
        p1.down = true; p1.sneak = true;
        for (const action of actionsOf(settings.touchMap.PAD_DOWN)) {
          if (action !== 'pause') p1[action] = true;
        }
      }
      if (Math.abs(touchState.padX) > 0.9) p1.run = true;
    }
    for (const id of touchState.held) {
      for (const action of actionsOf(settings.touchMap[id])) {
        if (action !== 'pause') p1[action] = true;
      }
    }
    for (const action of touchState.p2Held) {
      inputs[1][action] = true;
      if (action === 'sneak') { inputs[1].down = true; inputs[1].pound = true; }
    }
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
      if (pressed[i].has('pound')) input.poundPressed = true;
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
        <p class="editor-hint">Aktion antippen, dann Touch-Button, Controller-Button/Stick
        oder Taste drücken. Die <strong>Stampfattacke</strong> ist eine eigene Aktion:
        Standard ist Pad/Stick/Kreuz nach unten (Tastatur S) – du kannst sie frei
        umbelegen, mehrfach belegen (Kästchen) oder mit ✕ ganz löschen, dann ist sie aus.
        Eine Aktion darf nur auf mehreren Inputs liegen, wenn ihr
        <strong>Mehrfach</strong>-Kästchen aktiv ist – sonst wird die Doppelbelegung
        verhindert. Das rote <strong>✕</strong> löscht eine Belegung (Anzeige „—“).</p>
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
        if (capture?.kind === 'touch') {
          assign('touch', capture.action, id === 'pad' ? 'PAD_DOWN' : id);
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

    const MAPS = {
      touch: () => settings.touchMap,
      pad: () => settings.padMap,
      key: () => settings.keyMap
    };
    const KIND_LABEL = { touch: 'Touch', pad: 'Controller', key: 'Tastatur' };
    function inputLabel(kind, input) {
      if (input === 'PAD_DOWN') return 'Pad ↓';
      if (input === 'PAD_UP') return 'Pad ↑';
      if (input === 'stickDown') return 'Stick ↓';
      if (input === 'stickUp') return 'Stick ↑';
      if (kind === 'touch') return input;
      if (kind === 'pad') return PAD_BUTTON_NAMES[input] || 'Button ' + input;
      return KEY_NAMES[input] || input;
    }
    function bindsFor(kind, action) {
      return Object.entries(MAPS[kind]())
        .filter(([, a]) => actionsOf(a).includes(action)).map(([i]) => i);
    }
    function essentialWarning() {
      const missing = unboundEssentials([settings.touchMap, settings.padMap, settings.keyMap]);
      return missing.length
        ? ` ⚠ Achtung: ${missing.map(a => actionName(a)).join(', ')} ist nirgends belegt!`
        : '';
    }
    function assign(kind, action, input) {
      const allow = !!settings.allowMulti[kind][action];
      const result = assignBind(MAPS[kind](), input, action, allow);
      if (!result.ok) {
        status.textContent =
          `Doppelbelegung verhindert: „${actionName(action)}“ liegt schon auf ` +
          `${KIND_LABEL[kind]} ${inputLabel(kind, result.conflictInput)}. ` +
          `Aktiviere das Mehrfach-Kästchen, wenn du das erlauben willst. Alte Belegung bleibt.`;
        return false;
      }
      if (kind === 'touch') settings.touchMap = result.map;
      if (kind === 'pad') settings.padMap = result.map;
      if (kind === 'key') settings.keyMap = result.map;
      save(); applyLayout();
      status.textContent =
        `${KIND_LABEL[kind]} ${inputLabel(kind, input)} = ${actionName(action)} (gespeichert).` +
        essentialWarning();
      return true;
    }
    function pollCapture() {
      if (!capture || capture.kind !== 'pad') return;
      const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
      for (const pad of pads) {
        const ay = pad.axes[1] || 0;
        if (Math.abs(ay) > 0.7) {
          assign('pad', capture.action, ay > 0 ? 'stickDown' : 'stickUp');
          capture = null;
          renderMapping();
          return;
        }
        const idx = pad.buttons.findIndex(b => b.pressed);
        if (idx >= 0) {
          assign('pad', capture.action, idx);
          capture = null;
          renderMapping();
          return;
        }
      }
      captureRaf = requestAnimationFrame(pollCapture);
    }
    function onCaptureKey(e) {
      if (!capture || capture.kind !== 'key') return;
      e.preventDefault();
      e.stopPropagation();
      window.removeEventListener('keydown', onCaptureKey, true);
      if (e.code !== 'Escape') assign('key', capture.action, e.code);
      else status.textContent = 'Tasten-Belegung abgebrochen.';
      capture = null;
      renderMapping();
    }
    function renderMapping() {
      const wrap = panel.querySelector('#edMapping');
      wrap.innerHTML = '';
      for (const action of KEY_ACTIONS) {
        const movement = ['left', 'right', 'sneak'].includes(action.id);
        const row = document.createElement('div');
        row.className = 'mapping-row';
        const name = document.createElement('span');
        name.className = 'mapping-action';
        name.textContent = action.name;
        row.appendChild(name);
        for (const kind of ['touch', 'pad', 'key']) {
          const cell = document.createElement('span');
          cell.className = 'mapping-cell';
          if (movement && kind !== 'key') {
            const fixed = document.createElement('span');
            fixed.className = 'mapping-fixed';
            fixed.textContent = kind === 'touch' ? 'Touch: Pad' : 'Controller: Kreuz/Stick';
            cell.appendChild(fixed);
            row.appendChild(cell);
            continue;
          }
          const binds = bindsFor(kind, action.id);
          const dup = binds.length > 1;
          const allowed = !!settings.allowMulti[kind][action.id];
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.textContent = `${KIND_LABEL[kind]}: ${binds.map(i => inputLabel(kind, i)).join(', ') || '—'}` +
            (dup ? (allowed ? ' ⧉ mehrfach' : ' ⚠ doppelt') : '');
          if (dup && !allowed) row.classList.add('conflict');
          btn.addEventListener('click', () => {
            capture = { action: action.id, kind };
            status.textContent = kind === 'touch'
              ? `Tippe jetzt oben den Touch-Button für „${action.name}“ an (PAD = Pad nach unten) …`
              : kind === 'pad'
                ? `Drücke jetzt den Controller-Button für „${action.name}“ oder drücke den Stick hoch/runter … (Controller muss verbunden sein)`
                : `Drücke jetzt die Taste für „${action.name}“ … (Esc bricht ab)`;
            if (kind === 'pad') { cancelAnimationFrame(captureRaf); pollCapture(); }
            if (kind === 'key') window.addEventListener('keydown', onCaptureKey, true);
          });
          const label = document.createElement('label');
          label.className = 'multi-check';
          label.title = 'Mehrfachbelegung erlauben';
          const check = document.createElement('input');
          check.type = 'checkbox';
          check.checked = allowed;
          check.setAttribute('aria-label', `Mehrfachbelegung für ${action.name} (${KIND_LABEL[kind]}) erlauben`);
          check.addEventListener('change', () => {
            settings.allowMulti[kind][action.id] = check.checked;
            save();
            status.textContent = check.checked
              ? `Mehrfachbelegung für „${action.name}“ (${KIND_LABEL[kind]}) erlaubt.`
              : `Mehrfachbelegung für „${action.name}“ (${KIND_LABEL[kind]}) gesperrt.` +
                (binds.length > 1 ? ' Bestehende Doppelbelegung ist markiert – lösche sie mit ✕ oder aktiviere das Kästchen.' : '');
            renderMapping();
          });
          label.appendChild(check);
          label.appendChild(document.createTextNode('Mehrfach'));
          const del = document.createElement('button');
          del.type = 'button';
          del.className = 'bind-delete';
          del.textContent = '✕';
          del.title = `Belegung löschen (${KIND_LABEL[kind]})`;
          del.setAttribute('aria-label', `Belegung für ${action.name} (${KIND_LABEL[kind]}) löschen`);
          del.disabled = !binds.length;
          del.addEventListener('click', () => {
            const next = deleteBind(MAPS[kind](), action.id);
            if (kind === 'touch') settings.touchMap = next;
            if (kind === 'pad') settings.padMap = next;
            if (kind === 'key') settings.keyMap = next;
            save(); applyLayout(); renderMapping();
            status.textContent =
              `Belegung gelöscht: „${action.name}“ (${KIND_LABEL[kind]}) ist jetzt unbelegt (—).` +
              essentialWarning();
          });
          cell.appendChild(btn);
          cell.appendChild(label);
          cell.appendChild(del);
          row.appendChild(cell);
        }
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
      settings.keyMap = { ...DEFAULT_KEY_MAP };
      settings.allowMulti = clone(DEFAULT_ALLOW_MULTI);
      save(); applyLayout(); renderMapping();
      status.textContent = 'Belegung und Mehrfach-Kästchen auf Standard zurückgesetzt (Nintendo-Layout).';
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
          'Tipp: Teilen → „Zum Home-Bildschirm“ – dann startet Sprite n Run wie eine App ohne Browserleisten.'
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
