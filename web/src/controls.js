// Input shell: floating touch pad, Nintendo-layout touch buttons with real
// multi-touch, gamepad support, and user-editable layout + mapping
// (persisted in localStorage). Gameplay actions: jump, run, action, item,
// push (Schubsen/Schild), pound (Stampfattacke, own mappable action),
// sneak (via pad down), left/right/up/down (pad/d-pad/stick).
// V7: PUSH touch button + gamepad ZL/ZR, controller auto-hide for touch.
// V8.2: seamless touch <-> gamepad hot-swap (connect/disconnect/activity,
// polling fallback, stable P1/P2 slots, no stuck/double inputs) and a
// mapping-capture API for controller-driven editor navigation. The rules
// are documented at the input device manager inside createControls.
// V9: mapping editor is a clear table (Aktion | Touch | Controller |
// Tastatur, each cell Belegung + Mehrfach-Kästchen + rotes ✕). The
// touch mapping can only be changed by touch/pointer: gamepad and
// keyboard navigation are locked out of the touch column (marked
// .mapping-locked / data-locked-for), while pad + key mapping stay
// fully operable via controller. See mappingEditableVia().
// V8.2 multibind: with an action's "Mehrfach" checkbox on, that action may
// be stacked onto an input that already carries other actions, one action
// at a time, up to every action on a single input; runtime then fires all
// of them together (one edge per action, pause once per press).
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
// V8.2: the same checkbox also lets the action be stacked onto an input
// that already carries other actions (assignBind appends instead of
// overwriting), so every action can be put on one and the same input,
// one by one.
export const DEFAULT_ALLOW_MULTI = {
  touch: { item: true },
  pad: { item: true, run: true, push: true, pound: true },
  key: {}
};
// A map value is an action id, an array of ids (one input, several
// actions — e.g. KeyS = sneak + pound), or null (deleted). Duplicate ids
// inside one value are collapsed: an action fires once per input.
export const actionsOf = value =>
  [...new Set(Array.isArray(value) ? value.filter(Boolean) : value ? [value] : [])];
export const ESSENTIAL_ACTIONS = ['jump', 'left', 'right'];
// V9 device lock for the mapping table. `kind` is the mapping column
// ('touch' | 'pad' | 'key'), `via` is how the user is operating the
// editor ('touch'/'pointer' | 'pad'/'gamepad'/'controller' |
// 'keyboard'/'key'). Touch mapping is touch-only: a controller (or
// keyboard) must not arm a touch capture it cannot finish. Pad and
// key mapping stay operable via controller and keyboard; touch /
// pointer may operate every column (phone users pre-configure pad
// and keyboard binds by tapping, then press the real input).
export function mappingEditableVia(kind, via) {
  if (!['touch', 'pad', 'key'].includes(kind)) return false;
  const v = String(via || 'touch').toLowerCase();
  if (v === 'touch' || v === 'pointer' || v === 'mouse') return true;
  if (v === 'pad' || v === 'gamepad' || v === 'controller' ||
      v === 'keyboard' || v === 'key') return kind !== 'touch';
  return false;
}
// Pure bind logic (tested headlessly). map: input -> action|action[]|null.
// Returns {ok, map, conflictInput?, inputActions}; never mutates the map.
// With the action's Mehrfach checkbox on (allowMulti), the action is
// APPENDED to whatever the input already carries (and stays on its other
// inputs): assigning jump, then run, then item … to the same input stacks
// them all — up to every action on one input, no cap and no warning
// blockade. Re-assigning an action the input already has is a no-op.
// With the checkbox off, the old rules apply: the action may not also sit
// on another input (blocked, old bind stays), and the target input's
// previous actions are replaced by this one.
export function assignBind(map, input, action, allowMulti) {
  const next = { ...map };
  const existing = Object.keys(next).filter(k =>
    k !== String(input) && actionsOf(next[k]).includes(action));
  if (existing.length && !allowMulti) {
    return { ok: false, map: next, conflictInput: existing[0], inputActions: actionsOf(next[input]) };
  }
  if (allowMulti) {
    const stacked = actionsOf(next[input]);
    if (!stacked.includes(action)) stacked.push(action);
    next[input] = stacked.length === 1 ? stacked[0] : stacked;
  } else {
    next[input] = action;
  }
  return { ok: true, map: next, inputActions: actionsOf(next[input]) };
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
          // Stacked binds (several actions on one input) survive reload,
          // deduplicated and stripped of unknown ids.
          const valid = actionsOf(action).filter(a => known.has(a));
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

export function createControls({
  stage, layer, onPause, onInputDeviceChange, onCaptureChange, pollMs
} = {}) {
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
      const bound = actionsOf(settings.touchMap[id]);
      el.querySelector('.btn-action').textContent =
        actionName(bound[0]).split(' ')[0] + (bound.length > 1 ? ` +${bound.length - 1}` : '');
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
    pointers.set(e.pointerId, { kind: 'pad', el: padZone, originX: e.clientX, originY: e.clientY });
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
  padZone.addEventListener('lostpointercapture', endPad);

  // Buttons: each pointer tracked separately -> true multi-touch.
  for (const id of TOUCH_BUTTONS) {
    const el = buttonEls[id];
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { kind: 'button', id, el });
      // Pause stacked on several buttons/inputs fires once per press:
      // if pause is already held via any input, this tap adds no edge.
      // Seeding prevHeldActions keeps readInputs from firing it again.
      const pauseAlreadyHeld = stillHeldActions(0).has('pause');
      touchState.held.add(id);
      el.classList.add('pressed');
      if (!pauseAlreadyHeld && actionsOf(settings.touchMap[id]).includes('pause')) {
        prevHeldActions[0].add('pause');
        onPause?.();
      }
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
    el.addEventListener('lostpointercapture', release);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  p2Cluster.querySelectorAll('button').forEach(el => {
    const action = el.dataset.p2;
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { kind: 'p2', id: action, el });
      touchState.p2Held.add(action);
      el.classList.add('pressed');
      noteP2TouchActivity(); // P2 touch wins over a held P2 pad
    });
    const release = e => {
      if (pointers.get(e.pointerId)?.id === action) pointers.delete(e.pointerId);
      // Only drop the action when no other finger still holds it.
      if (![...pointers.values()].some(p => p.kind === 'p2' && p.id === action)) {
        touchState.p2Held.delete(action);
        el.classList.remove('pressed');
      }
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
    el.addEventListener('contextmenu', e => e.preventDefault());
  });

  // --- Input device manager (V8.2): seamless touch <-> gamepad swap ------
  // Rules (also the contract for main.js):
  // * Touch visibility 'auto' follows P1's device: connecting the P1 pad
  //   or its first real activity hides the touch layer, a touch/pen tap
  //   or losing the P1 pad shows it again immediately (the layer fades
  //   via its CSS opacity transition). 'on' never hides, 'off' never
  //   shows; the editor always shows its own elements. This works the
  //   same in game, menu, pause, select and online, because detection
  //   runs on events + a polling interval, not only in readInputs.
  // * Keyboard is neutral: a keypress becomes the reported active device
  //   but never shows/hides touch and never mutes the pad. Hiding touch
  //   on a keypress would strand keyboard+touchscreen users, and showing
  //   it would fight a gamepad user who taps a key. Only touch vs.
  //   gamepad drives visibility. (Keyboard held-state lives in main.js;
  //   onInputDeviceChange lets main clear its keys on a switch/blur.)
  // * No stuck/double inputs on a switch: the old device's held inputs
  //   are released. Touch pointers are dropped (the finger must tap
  //   again; a still-down finger cannot re-trigger). Pad buttons and
  //   stick directions held at the switch are suppressed until they
  //   return to neutral; a fresh button works at once and switches back.
  //   Edge state is reconciled, so a held button neither re-fires its
  //   *Pressed flag nor eats the next fresh press after a reconnect.
  // * The press that wakes/connects a pad is seeded: it counts as held
  //   but fires no jump/pause edge.
  // * Slots are stable: first pad = P1 (slot 0), second = P2 (slot 1).
  //   If P1's pad disconnects, P2's pad stays P2 (no sudden promotion
  //   mid-match) and touch returns for P1. P2 pad activity alone never
  //   hides P1's touch controls; it only releases the P2 touch cluster.
  // * Detection: gamepadconnected/gamepaddisconnected events plus a
  //   polling fallback (interval, every readInputs, focus/visibility),
  //   because iOS Safari fires the events unreliably. pollGamepads() is
  //   public so main.js can force a check from its own loop.
  let activeDevice = null; // 'touch' | 'gamepad' | 'keyboard' | null
  let gamepadDrivesP1 = false; // visibility driver in 'auto' mode
  let editorIsOpen = false;
  const slotDevice = [null, null]; // per player: 'touch' | 'gamepad' | null
  const deviceListeners = new Set();
  if (typeof onInputDeviceChange === 'function') deviceListeners.add(onInputDeviceChange);
  const captureListeners = new Set();
  if (typeof onCaptureChange === 'function') captureListeners.add(onCaptureChange);
  let editorBridge = null; // set while the editor is open (capture API)
  const knownPads = new Map(); // gamepad.index -> {slot, id, fromEvent, missing, lastPad}
  let padSnapshot = new Map(); // gamepad.index -> pad (last poll)
  const padPrev = [new Set(), new Set()]; // edge state per slot
  const padSuppressed = [new Set(), new Set()]; // held-at-switch inputs per slot
  const prevHeldActions = [new Set(), new Set()];
  const keysDown = new Set(); // P1 keyboard codes (for edge seeding only)

  const rawPads = () => {
    try {
      return navigator.getGamepads
        ? [...navigator.getGamepads()].filter(p => p && p.connected !== false)
        : [];
    } catch { return []; }
  };
  function padForSlot(slot) {
    for (const [index, info] of knownPads) {
      if (info.slot === slot) return padSnapshot.get(index) || info.lastPad || null;
    }
    return null;
  }
  function connectedGamepads() {
    return [...knownPads.entries()]
      .filter(([, info]) => info.slot >= 0)
      .map(([index, info]) => ({ index, slot: info.slot, id: info.id }))
      .sort((a, b) => a.slot - b.slot);
  }
  // Activity tokens: button indices plus stick direction pseudo-inputs.
  function padActivityTokens(pad) {
    const tokens = new Set();
    pad.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.3) tokens.add(i); });
    const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    if (ax < -0.35) tokens.add('axisLeft');
    if (ax > 0.35) tokens.add('axisRight');
    if (ay < -0.35) tokens.add('axisUp');
    if (ay > 0.35) tokens.add('axisDown');
    return tokens;
  }
  function pruneSuppressed(slot, pad) {
    const active = padActivityTokens(pad);
    for (const token of [...padSuppressed[slot]]) {
      if (token === 'stickDown' || token === 'stickUp') continue; // via axis below
      if (!active.has(token)) padSuppressed[slot].delete(token);
    }
    if (!active.has('axisDown')) padSuppressed[slot].delete('stickDown');
    if (!active.has('axisUp')) padSuppressed[slot].delete('stickUp');
  }
  // Suppress everything currently held on a pad until it returns to
  // neutral, and seed its edge state so nothing fires on release either.
  function suppressHeldPad(slot, pad) {
    if (!pad) return;
    for (const token of padActivityTokens(pad)) padSuppressed[slot].add(token);
    const ay = pad.axes[1] || 0;
    if (ay > 0.55) padSuppressed[slot].add('stickDown');
    if (ay < -0.55) padSuppressed[slot].add('stickUp');
    pad.buttons.forEach((b, i) => { if (b.pressed) padPrev[slot].add(i); });
    if (ay > 0.55) padPrev[slot].add('stickDown');
    if (ay < -0.55) padPrev[slot].add('stickUp');
  }
  // Which actions each source currently holds (for edge reconciliation).
  function touchActionsP1() {
    const out = new Set();
    for (const id of touchState.held) {
      for (const a of actionsOf(settings.touchMap[id])) out.add(a);
    }
    if (touchState.padActive && touchState.padY > 0.55) {
      for (const a of actionsOf(settings.touchMap.PAD_DOWN)) out.add(a);
    }
    if (touchState.padActive && touchState.padY < -0.55) {
      for (const a of actionsOf(settings.touchMap.PAD_UP)) out.add(a);
    }
    return out;
  }
  function padActions(slot) {
    const out = new Set();
    const pad = padForSlot(slot);
    if (!pad) return out;
    pad.buttons.forEach((b, i) => {
      if (b.pressed && !padSuppressed[slot].has(i)) {
        for (const a of actionsOf(settings.padMap[i])) out.add(a);
      }
    });
    const ay = pad.axes[1] || 0;
    if (ay > 0.55 && !padSuppressed[slot].has('stickDown')) {
      for (const a of actionsOf(settings.padMap.stickDown)) out.add(a);
    }
    if (ay < -0.55 && !padSuppressed[slot].has('stickUp')) {
      for (const a of actionsOf(settings.padMap.stickUp)) out.add(a);
    }
    return out;
  }
  function stillHeldActions(player) {
    const out = new Set();
    if (player === 0) {
      touchActionsP1().forEach(a => out.add(a));
      for (const code of keysDown) {
        for (const a of actionsOf(settings.keyMap[code])) out.add(a);
      }
    } else {
      touchState.p2Held.forEach(a => out.add(a));
    }
    padActions(player).forEach(a => out.add(a));
    return out;
  }
  // Touch + gamepad only (no keyboard): pause held on a device must be
  // tracked for edge dedup even though it never lands in input.pause,
  // while a held pause KEY is main.js territory (KeyP toggles there and
  // must not fire a second time through readInputs).
  function deviceHeldActions(player) {
    const out = new Set();
    if (player === 0) touchActionsP1().forEach(a => out.add(a));
    else touchState.p2Held.forEach(a => out.add(a));
    padActions(player).forEach(a => out.add(a));
    return out;
  }
  // After releasing a source, forget its actions in the edge state unless
  // another source still holds them: the next fresh press must edge, a
  // still-held button must not.
  function reconcilePrev(player, released) {
    const still = stillHeldActions(player);
    for (const action of released) {
      if (!still.has(action)) prevHeldActions[player].delete(action);
    }
  }
  function allPadMapActions() {
    const out = new Set();
    for (const value of Object.values(settings.padMap)) {
      for (const a of actionsOf(value)) out.add(a);
    }
    return out;
  }

  function isTouchVisible() {
    const mode = settings.touchVisibility || 'auto';
    return editorIsOpen || mode === 'on' || (mode === 'auto' && !gamepadDrivesP1);
  }
  function applyTouchVisibility() {
    layer.classList.toggle('touch-hidden', !isTouchVisible());
  }
  function emitDevice(type, reason, slot, previousDevice) {
    const payload = {
      type, reason, device: activeDevice, previousDevice: previousDevice ?? activeDevice,
      slot: slot ?? null, touchVisible: isTouchVisible(),
      touchVisibility: settings.touchVisibility, gamepads: connectedGamepads()
    };
    for (const cb of [...deviceListeners]) { try { cb(payload); } catch { /* listener */ } }
  }
  function setActiveDevice(device, reason, slot) {
    if (activeDevice === device) return;
    const previousDevice = activeDevice;
    activeDevice = device;
    emitDevice('device', reason, slot, previousDevice);
  }
  function emitCapture(payload) {
    for (const cb of [...captureListeners]) { try { cb(payload); } catch { /* listener */ } }
  }

  // Drop tracked touch pointers cleanly (capture released, visuals reset).
  function releaseTouchInputs({ p1 = true, p2 = true } = {}) {
    const released = [new Set(), new Set()];
    if (p1) touchActionsP1().forEach(a => released[0].add(a));
    if (p2) touchState.p2Held.forEach(a => released[1].add(a));
    for (const [pointerId, p] of [...pointers]) {
      if (p.kind === 'p2' ? !p2 : !p1) continue;
      pointers.delete(pointerId);
      try { p.el?.releasePointerCapture?.(pointerId); } catch { /* already gone */ }
    }
    if (p1) {
      touchState.held.clear();
      for (const id of TOUCH_BUTTONS) buttonEls[id].classList.remove('pressed');
      resetPad();
    }
    if (p2) {
      touchState.p2Held.clear();
      p2Cluster.querySelectorAll('button').forEach(el => el.classList.remove('pressed'));
    }
    reconcilePrev(0, released[0]);
    reconcilePrev(1, released[1]);
  }

  function switchToGamepad(slot, reason) {
    const transition = slotDevice[slot] !== 'gamepad';
    slotDevice[slot] = 'gamepad';
    if (slot === 0) {
      gamepadDrivesP1 = true;
      applyTouchVisibility();
      if (transition) releaseTouchInputs({ p1: true, p2: false });
      setActiveDevice('gamepad', reason, slot);
    } else {
      if (transition) releaseTouchInputs({ p1: false, p2: true });
      if (activeDevice === null) setActiveDevice('gamepad', reason, slot);
    }
  }
  function switchToTouch(reason = 'touch') {
    const released = padActions(0);
    suppressHeldPad(0, padForSlot(0));
    reconcilePrev(0, released);
    slotDevice[0] = 'touch';
    gamepadDrivesP1 = false;
    applyTouchVisibility();
    setActiveDevice('touch', reason, 0);
  }
  function noteP2TouchActivity() {
    const released = padActions(1);
    suppressHeldPad(1, padForSlot(1));
    reconcilePrev(1, released);
    slotDevice[1] = 'touch';
  }
  function noteTouchActivity() { switchToTouch('touch'); }
  function noteKeyboardActivity() { setActiveDevice('keyboard', 'keyboard', 0); }
  // Called by main.js menu polling (level-based, every frame) and usable
  // anywhere: only non-suppressed activity counts, so a button held since
  // before a touch switch cannot yank the touch UI away again.
  function noteGamepadActivity(slot = 0) {
    pollGamepads();
    // main.js calls this without a slot for any pad; if that slot has no
    // pad (e.g. only the P2 pad is left), attribute the activity to the
    // pad that actually shows it instead of hiding P1's touch controls.
    const candidates = padForSlot(slot) ? [slot] : [0, 1].filter(s => padForSlot(s));
    for (const candidate of candidates) {
      const pad = padForSlot(candidate);
      pruneSuppressed(candidate, pad);
      const active = [...padActivityTokens(pad)]
        .filter(token => !padSuppressed[candidate].has(token));
      if (active.length) switchToGamepad(candidate, 'activity');
    }
  }
  function setTouchVisibility(mode) {
    settings.touchVisibility = ['auto', 'on', 'off'].includes(mode) ? mode : 'auto';
    save();
    applyTouchVisibility();
    emitDevice('visibility', 'setting', null);
    return settings.touchVisibility;
  }

  // --- Gamepad connect/disconnect (events + polling fallback) -------------
  function handlePadConnect(pad, fromEvent) {
    const used = new Set([...knownPads.values()].map(info => info.slot));
    const slot = [0, 1].find(s => !used.has(s));
    if (slot === undefined) {
      // Third pad: remembered, takes a slot when one frees up.
      knownPads.set(pad.index, { slot: -1, id: pad.id || '', fromEvent, missing: 0, lastPad: pad });
      return;
    }
    knownPads.set(pad.index, { slot, id: pad.id || '', fromEvent, missing: 0, lastPad: pad });
    padPrev[slot].clear();
    padSuppressed[slot].clear();
    // Seed the wake-up press: held level counts, no *Pressed edge.
    pad.buttons.forEach((b, i) => { if (b.pressed) padPrev[slot].add(i); });
    const ay = pad.axes[1] || 0;
    if (ay > 0.55) padPrev[slot].add('stickDown');
    if (ay < -0.55) padPrev[slot].add('stickUp');
    padActions(slot).forEach(a => prevHeldActions[slot].add(a));
    switchToGamepad(slot, 'connect');
    emitDevice('connect', 'connect', slot);
    editorBridge?.onPadConnect?.(slot, pad);
  }
  function handlePadDisconnect(index, reason = 'disconnect') {
    const info = knownPads.get(index);
    if (!info) return;
    knownPads.delete(index);
    const slot = info.slot;
    if (slot >= 0) {
      padPrev[slot].clear();
      padSuppressed[slot].clear();
      slotDevice[slot] = 'touch';
      reconcilePrev(slot, allPadMapActions());
      if (slot === 0) {
        gamepadDrivesP1 = false;
        applyTouchVisibility(); // touch returns immediately
        if (activeDevice === 'gamepad' || activeDevice === null) {
          setActiveDevice('touch', reason, slot);
        }
      }
    }
    emitDevice('disconnect', reason, slot >= 0 ? slot : null);
    editorBridge?.onPadDisconnect?.(slot);
  }
  // Reconcile known pads with navigator.getGamepads(). Safe to call every
  // frame; returns the connected pads as [{index, slot, id}].
  function pollGamepads() {
    const seen = new Map(rawPads().map(p => [p.index, p]));
    padSnapshot = seen;
    for (const [index, info] of [...knownPads]) {
      const pad = seen.get(index);
      if (pad && info.id && pad.id && pad.id !== info.id) {
        handlePadDisconnect(index, 'swap'); // different pad, same index
        continue;
      }
      if (!pad) {
        info.missing = (info.missing || 0) + 1;
        // Event-registered pads get one poll of grace (getGamepads can
        // lag the event); poll-registered pads drop out immediately.
        if (!info.fromEvent || info.missing >= 2) handlePadDisconnect(index);
      } else {
        info.missing = 0;
        info.lastPad = pad;
        if (pad.id) info.id = pad.id;
      }
    }
    for (const pad of seen.values()) {
      const info = knownPads.get(pad.index);
      if (!info) { handlePadConnect(pad, false); continue; }
      if (info.slot < 0 &&
          [0, 1].some(s => ![...knownPads.values()].some(i => i.slot === s))) {
        knownPads.delete(pad.index);
        handlePadConnect(pad, false);
      }
    }
    return connectedGamepads();
  }
  function onGamepadConnected(e) {
    const pad = e?.gamepad;
    if (pad && !knownPads.has(pad.index) &&
        !rawPads().some(p => p.index === pad.index)) {
      padSnapshot.set(pad.index, pad); // event is ahead of getGamepads()
      handlePadConnect(pad, true);
    } else {
      pollGamepads();
    }
  }
  function onGamepadDisconnected(e) {
    const pad = e?.gamepad;
    if (pad && knownPads.has(pad.index)) handlePadDisconnect(pad.index);
    pollGamepads();
  }

  // Neutralise every held input (device switch, blur, tab hidden, main.js
  // transitions): touch pointers dropped, held pad inputs suppressed
  // until neutral, edge state reconciled. Does not change visibility or
  // the active device, and does not cancel an editor capture (a pad
  // disconnect does that). Keyboard state is main.js-owned; the emitted
  // 'release' event is its cue to clear its own keys.
  function releaseAllInputs(reason = 'release') {
    pollGamepads();
    releaseTouchInputs({ p1: true, p2: true });
    for (const slot of [0, 1]) {
      suppressHeldPad(slot, padForSlot(slot));
      reconcilePrev(slot, allPadMapActions());
    }
    emitDevice('release', reason, null);
  }

  // Fresh (non-suppressed) pad activity switches that player to gamepad
  // before inputs are merged, so a held touch button and the pad press
  // never land in the same frame.
  function scanPadActivity() {
    for (const slot of [0, 1]) {
      if (slotDevice[slot] === 'gamepad') continue;
      const pad = padForSlot(slot);
      if (!pad) continue;
      pruneSuppressed(slot, pad);
      const active = [...padActivityTokens(pad)]
        .filter(token => !padSuppressed[slot].has(token));
      if (active.length) switchToGamepad(slot, 'activity');
    }
  }

  function readGamepad(slot, input, pressed) {
    const pad = padForSlot(slot);
    if (!pad) return;
    pruneSuppressed(slot, pad);
    const sup = token => padSuppressed[slot].has(token);
    const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    if ((ax < -0.35 && !sup('axisLeft')) || (pad.buttons[14]?.pressed && !sup(14))) input.left = true;
    if ((ax > 0.35 && !sup('axisRight')) || (pad.buttons[15]?.pressed && !sup(15))) input.right = true;
    if ((ay < -0.55 && !sup('axisUp')) || (pad.buttons[12]?.pressed && !sup(12))) input.up = true;
    if ((ay > 0.55 && !sup('axisDown')) || (pad.buttons[13]?.pressed && !sup(13))) {
      input.down = true; input.sneak = true;
    }
    if (Math.abs(ax) > 0.88 && !sup(ax < 0 ? 'axisLeft' : 'axisRight')) input.run = true;
    // Pseudo-inputs: stick directions can carry any action (e.g. pound).
    for (const [pseudo, active] of [['stickDown', ay > 0.55], ['stickUp', ay < -0.55]]) {
      if (!active) { padPrev[slot].delete(pseudo); continue; }
      if (sup(pseudo)) { padPrev[slot].add(pseudo); continue; }
      for (const action of actionsOf(settings.padMap[pseudo])) {
        if (action !== 'pause') input[action] = true;
        if (!padPrev[slot].has(pseudo)) pressed.add(action);
      }
      padPrev[slot].add(pseudo);
    }
    pad.buttons.forEach((btn, i) => {
      if (!btn.pressed) { padPrev[slot].delete(i); return; }
      if (sup(i)) { padPrev[slot].add(i); return; }
      const actions = actionsOf(settings.padMap[i]);
      for (const action of actions) if (action !== 'pause') input[action] = true;
      if (!padPrev[slot].has(i)) {
        padPrev[slot].add(i);
        for (const action of actions) pressed.add(action);
      }
    });
  }

  // Merge touch + gamepad into the two input objects (keyboard merged by
  // the shell before calling this). Edge-triggered *Pressed flags are set
  // here for touch/gamepad transitions.
  function readInputs(inputs) {
    pollGamepads(); // disconnect/connect even if the event was missed
    scanPadActivity();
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
    // Sneak stacked on a button/key means down too (keyboard parity).
    if (p1.sneak) p1.down = true;
    if (inputs[1].sneak) inputs[1].down = true;
    // Multibind edge rules: one input may fire every action at once, but
    // each action edges at most once per press — a second input bound to
    // an already-held action (or pause stacked on several inputs) adds
    // no duplicate edge. `now` therefore includes device-held pause,
    // which never appears as input.pause, and pressed flags collected
    // per pad button are filtered against the previously held set.
    let pausePressed = false;
    inputs.forEach((input, i) => {
      const now = new Set(ACTIONS.map(a => a.id).filter(id => input[id]));
      for (const a of deviceHeldActions(i)) {
        if (ACTIONS.some(action => action.id === a)) now.add(a);
      }
      for (const id of [...pressed[i]]) {
        if (prevHeldActions[i].has(id)) pressed[i].delete(id);
      }
      for (const id of now) if (!prevHeldActions[i].has(id)) pressed[i].add(id);
      prevHeldActions[i] = now;
      if (pressed[i].has('jump')) input.jumpPressed = true;
      if (pressed[i].has('action')) input.actionPressed = true;
      if (pressed[i].has('item')) input.itemPressed = true;
      if (pressed[i].has('push')) input.pushPressed = true;
      if (pressed[i].has('pound')) input.poundPressed = true;
      if (pressed[i].has('pause')) pausePressed = true;
    });
    if (pausePressed) onPause?.(); // once, even if both players pressed it
  }

  function setLocalMode(local) {
    p2Cluster.classList.toggle('hidden', !local);
  }

  // Forget edge-trigger state (menu -> game transitions): a button still
  // held from confirming a menu item must not fire jump/item/pause in the
  // first gameplay frame, and a still-held touch/keyboard action neither.
  function resetEdges() {
    pollGamepads();
    for (const slot of [0, 1]) {
      padPrev[slot].clear();
      const pad = padForSlot(slot);
      if (pad) {
        pad.buttons.forEach((btn, i) => { if (btn.pressed) padPrev[slot].add(i); });
        const ay = pad.axes[1] || 0;
        if (ay > 0.55) padPrev[slot].add('stickDown');
        if (ay < -0.55) padPrev[slot].add('stickUp');
      }
      prevHeldActions[slot] = stillHeldActions(slot);
    }
  }

  // --- Device listeners -----------------------------------------------------
  // A real touch anywhere re-shows the controls (the hidden layer itself
  // has pointer-events: none, so listen on the window, capture phase;
  // this runs before the tapped element's own handler and never
  // preventDefaults, so menu focus/taps are untouched). Mouse does not
  // switch: desktop mouse + gamepad must not fight over the touch UI.
  function onWindowPointerDown(e) {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') noteTouchActivity();
  }
  function onKeyDown(e) {
    if (e?.code) keysDown.add(e.code);
    if (!e?.repeat) noteKeyboardActivity();
  }
  function onKeyUp(e) { if (e?.code) keysDown.delete(e.code); }
  function onBlur() { keysDown.clear(); releaseAllInputs('blur'); }
  function onFocus() { pollGamepads(); }
  function onVisibilityChange() {
    if (document.hidden) { keysDown.clear(); releaseAllInputs('hidden'); }
    else pollGamepads();
  }
  function onResize() { applyLayout(); }
  window.addEventListener('pointerdown', onWindowPointerDown, true);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);
  window.addEventListener('gamepadconnected', onGamepadConnected);
  window.addEventListener('gamepaddisconnected', onGamepadDisconnected);
  window.addEventListener('resize', onResize);
  if (typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
  // Polling fallback for menu/pause/select (readInputs only runs in game).
  const pollIntervalMs = Number.isFinite(pollMs) ? pollMs : 250;
  let pollTimer = null;
  if (pollIntervalMs > 0 && typeof setInterval === 'function') {
    pollTimer = setInterval(() => pollGamepads(), pollIntervalMs);
    pollTimer?.unref?.(); // never keep a headless test process alive
  }
  function destroy() {
    if (pollTimer !== null && typeof clearInterval === 'function') clearInterval(pollTimer);
    pollTimer = null;
    if (typeof window.removeEventListener === 'function') {
      window.removeEventListener('pointerdown', onWindowPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('gamepadconnected', onGamepadConnected);
      window.removeEventListener('gamepaddisconnected', onGamepadDisconnected);
      window.removeEventListener('resize', onResize);
    }
    if (typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    deviceListeners.clear();
    captureListeners.clear();
  }

  // --- Editor ---------------------------------------------------------------
  function openEditor(panel, onClose) {
    editorIsOpen = true;
    applyTouchVisibility(); // editor elements stay visible even in 'off'/auto-hide
    panel.classList.remove('hidden');
    panel.innerHTML = `
      <div class="editor-card menu-card screen screen--editor" data-screen="editor">
        <div class="editor-head">
          <h2>Steuerung anpassen</h2>
          <button type="button" class="editor-close menu-bar">✕ Fertig</button>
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
        verhindert. Mit aktivem Kästchen wird die Aktion zusätzlich auf einen
        Input <strong>gestapelt</strong>, der schon andere Aktionen trägt: So kannst
        du jeden Move einzeln auf dieselbe Taste/ denselben Button legen, bis alle
        Aktionen auf einem Input liegen und gleichzeitig auslösen. Ohne Kästchen
        ersetzt die neue Belegung die bisherigen Aktionen dieses Inputs.
        Das rote <strong>✕</strong> löscht eine Belegung (Anzeige „—“).
        Mit dem <strong>Controller</strong> bedienst du Controller- und
        Tastatur-Mapping; das <strong>Touch-Mapping ist für Controller und
        Tastatur gesperrt</strong> 🔒 und geht nur per Touch. Die markierte
        Zeile/Zelle zeigt immer, wo du gerade bist – auch nach einem
        Gerätewechsel.</p>
        <div class="mapping-scroll">
        <div class="mapping-head mapping-header-row" role="row" aria-hidden="true">
          <span class="mapping-col mapping-col-action" role="columnheader">Aktion</span>
          <span class="mapping-col mapping-col-touch mapping-locked" role="columnheader"
                data-kind="touch" data-locked-for="pad keyboard">📱 Touch 🔒<small>nur per Touch änderbar</small></span>
          <span class="mapping-col mapping-col-pad" role="columnheader" data-kind="pad">🎮 Controller</span>
          <span class="mapping-col mapping-col-key" role="columnheader" data-kind="key">⌨ Tastatur</span>
        </div>
        <div class="mapping-legend" aria-hidden="true">
          <span class="mapping-legend-bind">Belegung</span>
          <span class="mapping-legend-multi">☑ Mehrfach</span>
          <span class="mapping-legend-delete">✕ löschen</span>
        </div>
        <div id="edMapping" class="mapping-table" role="table"
             aria-label="Belegungstabelle: Aktion, Touch, Controller, Tastatur"></div>
        </div>
        <div class="editor-row">
          <button type="button" class="menu-bar" id="edResetLayout">Layout zurücksetzen</button>
          <button type="button" class="menu-bar" id="edResetMapping">Belegung zurücksetzen</button>
        </div>
        <p class="editor-status" id="edStatus"></p>
      </div>`;
    const canvasEl = panel.querySelector('#editorCanvas');
    const status = panel.querySelector('#edStatus');
    let selected = 'A';
    // Capture state for the mapping editor. While a capture runs, main.js
    // controller navigation must pause: it can poll isCapturing() /
    // getCaptureState() or subscribe via onCaptureChange. A/B are normal
    // capturable buttons (fresh press), not confirm/back.
    let capture = null; // {action, kind:'touch'|'pad'|'key', seed:Map}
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
          finishCapture({ input: id === 'pad' ? 'PAD_DOWN' : id });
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
          el.removeEventListener('pointercancel', up);
          el.removeEventListener('lostpointercapture', up);
          save(); applyLayout();
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('lostpointercapture', up);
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
      b.className = 'preset-btn menu-bar';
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
      const stacked = result.inputActions || [action];
      status.textContent =
        `${KIND_LABEL[kind]} ${inputLabel(kind, input)} = ` +
        `${stacked.map(actionName).join(' + ')} (gespeichert).` +
        (stacked.length > 1 ? ' Alle diese Aktionen lösen gleichzeitig aus.' : '') +
        essentialWarning();
      return true;
    }
    // --- Mapping capture (V8.2 API for controller-driven navigation) -----
    // startCapture(action, kind) arms a capture; only a FRESH press counts
    // (buttons/stick held at arm time are seeded, incl. the wake-up press
    // of a pad that connects mid-capture). Result/abort are reported via
    // onCaptureChange({phase:'start'|'done'|'cancel', action, kind,
    // input?, ok?, reason?, slot?}) and the status line. A pad disconnect
    // during a pad capture cancels cleanly instead of hanging. After a
    // pad capture the used button/stick stays suppressed until released,
    // so it cannot immediately trigger a menu action or gameplay edge;
    // main.js can also check getSuppressedPadButtons(slot).
    function seedCapturePad(pad) {
      if (!capture || capture.kind !== 'pad') return;
      capture.seed.set(pad.index, {
        buttons: new Set(pad.buttons.map((b, i) => b.pressed ? i : -1).filter(i => i >= 0)),
        stick: Math.abs(pad.axes[1] || 0) > 0.7 ? Math.sign(pad.axes[1]) : 0
      });
    }
    function stopCaptureListeners() {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(captureRaf);
      captureRaf = 0;
      if (typeof window.removeEventListener === 'function') {
        window.removeEventListener('keydown', onCaptureKey, true);
      }
    }
    function finishCapture({ input = null, reason = null, slot = null, pad = null } = {}) {
      if (!capture) return false;
      const done = capture;
      capture = null;
      stopCaptureListeners();
      let ok = false;
      if (input !== null && input !== undefined) {
        ok = assign(done.kind, done.action, input);
      } else if (reason === 'disconnect') {
        status.textContent =
          'Controller getrennt – Belegung abgebrochen. Tippe die Aktion erneut an, sobald er wieder verbunden ist.';
      } else if (reason === 'escape') {
        status.textContent = 'Tasten-Belegung abgebrochen.';
      } else if (reason && reason !== 'replaced' && reason !== 'close') {
        status.textContent = 'Belegung abgebrochen.';
      }
      if (done.kind === 'pad' && pad && slot !== null && slot >= 0) {
        // The capturing press must not leak into menu/game input.
        const released = padActions(slot);
        suppressHeldPad(slot, pad);
        reconcilePrev(slot, released);
      }
      emitCapture({
        phase: input !== null && input !== undefined ? 'done' : 'cancel',
        action: done.action, kind: done.kind, input, ok, reason, slot
      });
      renderMapping();
      return true;
    }
    function cancelCapture(reason = 'cancel') {
      return finishCapture({ reason });
    }
    function startCapture(action, kind, via = 'touch') {
      if (!KEY_ACTIONS.some(a => a.id === action) ||
          !['touch', 'pad', 'key'].includes(kind)) return false;
      // V9: controller/keyboard must not arm a touch capture.
      if (!mappingEditableVia(kind, via)) {
        status.textContent =
          '🔒 Touch-Mapping ist für Controller und Tastatur gesperrt – ' +
          'bitte per Touch ändern. Controller- und Tastatur-Mapping gehen ' +
          'weiterhin mit dem Controller.';
        return false;
      }
      if (capture) finishCapture({ reason: 'replaced' });
      capture = { action, kind, seed: new Map() };
      const name = actionName(action);
      status.textContent = kind === 'touch'
        ? `Tippe jetzt oben den Touch-Button für „${name}“ an (PAD = Pad nach unten) …`
        : kind === 'pad'
          ? (connectedGamepads().length
            ? `Drücke jetzt den Controller-Button für „${name}“ oder drücke den Stick hoch/runter …`
            : `Verbinde den Controller und drücke dann den Button für „${name}“ …`)
          : `Drücke jetzt die Taste für „${name}“ … (Esc bricht ab)`;
      emitCapture({ phase: 'start', action, kind, input: null, ok: false, reason: null, slot: null });
      if (kind === 'pad') {
        pollGamepads();
        for (const pad of rawPads()) seedCapturePad(pad);
        pollCapture();
      }
      if (kind === 'key') window.addEventListener('keydown', onCaptureKey, true);
      return true;
    }
    function pollCapture() {
      if (!capture || capture.kind !== 'pad') return;
      pollGamepads(); // disconnect here cancels via the editor bridge
      if (!capture || capture.kind !== 'pad') return;
      for (const pad of rawPads()) {
        if (!capture.seed.has(pad.index)) seedCapturePad(pad);
        const seed = capture.seed.get(pad.index);
        // Seeded inputs that returned to neutral may capture on re-press.
        for (const i of [...seed.buttons]) {
          if (!pad.buttons[i]?.pressed) seed.buttons.delete(i);
        }
        const ay = pad.axes[1] || 0;
        if (Math.abs(ay) <= 0.7) seed.stick = 0;
        const slotInfo = knownPads.get(pad.index);
        const slot = slotInfo ? slotInfo.slot : null;
        if (Math.abs(ay) > 0.7 && Math.sign(ay) !== seed.stick) {
          finishCapture({ input: ay > 0 ? 'stickDown' : 'stickUp', slot, pad });
          return;
        }
        const idx = pad.buttons.findIndex((b, i) => b.pressed && !seed.buttons.has(i));
        if (idx >= 0) {
          finishCapture({ input: idx, slot, pad });
          return;
        }
      }
      if (typeof requestAnimationFrame === 'function') {
        captureRaf = requestAnimationFrame(pollCapture);
      }
    }
    function onCaptureKey(e) {
      if (!capture || capture.kind !== 'key') return;
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') finishCapture({ reason: 'escape' });
      else finishCapture({ input: e.code });
    }
    // Live device changes while the editor is open.
    editorBridge = {
      onPadConnect(slot, pad) {
        if (capture?.kind !== 'pad') return;
        seedCapturePad(pad); // wake-up press does not capture instantly
        status.textContent =
          `Controller verbunden – drücke jetzt den Button für „${actionName(capture.action)}“ …`;
        if (!captureRaf) pollCapture();
      },
      onPadDisconnect() {
        if (capture?.kind === 'pad') finishCapture({ reason: 'disconnect' });
      },
      cancelCapture,
      startCapture,
      refreshMapping: () => { renderMapping(); return true; },
      isCapturing: () => !!capture,
      getCaptureState: () => capture
        ? { capturing: true, action: capture.action, kind: capture.kind }
        : { capturing: false, action: null, kind: null }
    };
    function renderMapping() {
      const wrap = panel.querySelector('#edMapping');
      wrap.innerHTML = '';
      // Table semantics/classes for Paket B (styles.css): .mapping-table
      // rows .mapping-row[data-action], cells .mapping-cell--<kind>
      // [data-kind][data-action]; touch cells .mapping-locked
      // [data-locked-for="pad keyboard"] with .mapping-lock-hint.
      // Focus (main.js): .pad-focused/.editor-focus/.is-focused on the
      // control, .focus-cell on its cell, .focus-row on its row.
      if (!wrap.classList.contains('mapping-table')) wrap.classList.add('mapping-table');
      wrap.setAttribute?.('role', 'table');
      for (const action of KEY_ACTIONS) {
        const movement = ['left', 'right', 'sneak'].includes(action.id);
        const row = document.createElement('div');
        row.className = 'mapping-row';
        row.dataset.action = action.id;
        row.setAttribute?.('role', 'row');
        const name = document.createElement('span');
        name.className = 'mapping-action mapping-col-action';
        name.textContent = action.name;
        name.setAttribute?.('role', 'rowheader');
        row.appendChild(name);
        for (const kind of ['touch', 'pad', 'key']) {
          const cell = document.createElement('span');
          cell.className = `mapping-cell mapping-cell--${kind} mapping-col-${kind}` +
            (kind === 'touch' ? ' mapping-locked touch-only' : '');
          cell.dataset.kind = kind;
          cell.dataset.action = action.id;
          if (kind === 'touch') cell.dataset.lockedFor = 'pad keyboard';
          cell.setAttribute?.('role', 'cell');
          const lockHint = () => {
            if (kind !== 'touch') return;
            const hint = document.createElement('span');
            hint.className = 'mapping-lock-hint';
            hint.textContent = '🔒 Nur per Touch änderbar';
            cell.appendChild(hint);
          };
          if (movement && kind !== 'key') {
            const fixed = document.createElement('span');
            fixed.className = 'mapping-fixed';
            fixed.textContent = kind === 'touch' ? 'Touch: Pad' : 'Controller: Kreuz/Stick';
            cell.appendChild(fixed);
            lockHint();
            row.appendChild(cell);
            continue;
          }
          const binds = bindsFor(kind, action.id);
          const dup = binds.length > 1;
          const allowed = !!settings.allowMulti[kind][action.id];
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `mapping-bind mapping-bind--${kind}` +
            (kind === 'touch' ? ' mapping-locked touch-only' : '');
          btn.dataset.mappingKind = kind;
          btn.dataset.mappingAction = action.id;
          btn.dataset.mappingControl = 'bind';
          if (kind === 'touch') btn.dataset.lockedFor = 'pad keyboard';
          // "(+n)" marks an input that carries n further stacked actions.
          const bindLabel = i => {
            const count = actionsOf(MAPS[kind]()[i]).length;
            return inputLabel(kind, i) + (count > 1 ? ` (+${count - 1})` : '');
          };
          btn.textContent = `${KIND_LABEL[kind]}: ${binds.map(bindLabel).join(', ') || '—'}` +
            (dup ? (allowed ? ' ⧉ mehrfach' : ' ⚠ doppelt') : '');
          if (dup && !allowed) row.classList.add('conflict');
          btn.addEventListener('click', () => startCapture(action.id, kind, 'touch'));
          const label = document.createElement('label');
          label.className = 'multi-check mapping-multi' +
            (kind === 'touch' ? ' mapping-locked touch-only' : '');
          label.title = 'Mehrfachbelegung erlauben';
          const check = document.createElement('input');
          check.type = 'checkbox';
          check.className = 'mapping-multi-check' +
            (kind === 'touch' ? ' mapping-locked touch-only' : '');
          check.dataset.mappingKind = kind;
          check.dataset.mappingAction = action.id;
          check.dataset.mappingControl = 'multi';
          if (kind === 'touch') check.dataset.lockedFor = 'pad keyboard';
          check.checked = allowed;
          check.setAttribute('aria-label', `Mehrfachbelegung für ${action.name} (${KIND_LABEL[kind]}) erlauben`);
          check.addEventListener('change', () => {
            settings.allowMulti[kind][action.id] = check.checked;
            save();
            status.textContent = check.checked
              ? `Mehrfachbelegung für „${action.name}“ (${KIND_LABEL[kind]}) erlaubt – ` +
                'die Aktion darf jetzt auch auf einen Input gestapelt werden, der schon andere Aktionen trägt.'
              : `Mehrfachbelegung für „${action.name}“ (${KIND_LABEL[kind]}) gesperrt.` +
                (binds.length > 1 ? ' Bestehende Doppelbelegung ist markiert – lösche sie mit ✕ oder aktiviere das Kästchen.' : '');
            renderMapping();
          });
          label.appendChild(check);
          label.appendChild(document.createTextNode('Mehrfach'));
          const del = document.createElement('button');
          del.type = 'button';
          del.className = 'bind-delete mapping-delete' +
            (kind === 'touch' ? ' mapping-locked touch-only' : '');
          del.dataset.mappingKind = kind;
          del.dataset.mappingAction = action.id;
          del.dataset.mappingControl = 'delete';
          if (kind === 'touch') del.dataset.lockedFor = 'pad keyboard';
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
          lockHint();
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
      if (capture) finishCapture({ reason: 'close' });
      editorBridge = null;
      editorIsOpen = false;
      applyTouchVisibility();
      panel.classList.add('hidden');
      panel.innerHTML = '';
      onClose?.();
    });
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => { placeItems(); syncSliders(); });
    } else { placeItems(); syncSliders(); }
  }

  applyLayout();
  pollGamepads(); // a pad connected before load counts from the start
  applyTouchVisibility();
  return {
    // Existing API (unchanged signatures).
    settings, readInputs, applyLayout, setLocalMode, openEditor, resetEdges,
    setTouchVisibility, noteGamepadActivity, noteTouchActivity,
    // Persist settings after main.js changed them directly (layout,
    // mapping, checkboxes, …) — no slider-event workaround needed.
    save,
    // Re-render the mapping rows after external settings changes;
    // returns false when the editor is closed (nothing to render).
    renderMapping: () => editorBridge ? editorBridge.refreshMapping() : false,
    // V8.2 device API for main.js.
    noteKeyboardActivity, pollGamepads, releaseAllInputs, destroy,
    getActiveDevice: () => activeDevice,
    isTouchVisible,
    getConnectedGamepads: connectedGamepads,
    getInputState: () => ({
      activeDevice, touchVisible: isTouchVisible(),
      touchVisibility: settings.touchVisibility, editorOpen: editorIsOpen,
      gamepads: connectedGamepads(),
      capturing: editorBridge ? editorBridge.isCapturing() : false
    }),
    // Subscribe to device/connect/disconnect/release/visibility events;
    // returns an unsubscribe function.
    onInputDeviceChange: cb => {
      if (typeof cb === 'function') deviceListeners.add(cb);
      return () => deviceListeners.delete(cb);
    },
    // Buttons/stick tokens held since before a switch or capture; menu
    // navigation in main.js should ignore these until they are released.
    getSuppressedPadButtons: slot => {
      const pad = padForSlot(slot);
      if (pad) pruneSuppressed(slot, pad);
      return [...(padSuppressed[slot] || [])];
    },
    // V8.2 mapping-capture API (editor must be open to start a capture).
    onCaptureChange: cb => {
      if (typeof cb === 'function') captureListeners.add(cb);
      return () => captureListeners.delete(cb);
    },
    isCapturing: () => editorBridge ? editorBridge.isCapturing() : false,
    getCaptureState: () => editorBridge
      ? editorBridge.getCaptureState()
      : { capturing: false, action: null, kind: null },
    startMappingCapture: (action, kind, via = 'touch') =>
      editorBridge ? editorBridge.startCapture(action, kind, via) : false,
    cancelCapture: reason =>
      editorBridge ? editorBridge.cancelCapture(reason) : false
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
