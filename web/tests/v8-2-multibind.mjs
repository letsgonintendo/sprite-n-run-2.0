// V8.2 Teil C: Mehrfachbelegung bis ALLE Aktionen auf einem Input.
// Jeder Move wird EINZELN auf dieselbe Taste/denselben Button gestapelt
// (Mehrfach-Kästchen an) — assignBind hängt an statt zu überschreiben —
// und die Runtime feuert alle gebundenen Aktionen gleichzeitig, mit
// genau einer Edge pro Aktion und Pause einmal pro Druck.
// Run: node tests/v8-2-multibind.mjs
import assert from 'node:assert';
import { blankInput, createMatch, updateMatch } from '../src/game.js';

// --- DOM stub (same shape as tests/v8-2-input.mjs) --------------------------
class ClassList {
  constructor() { this.set = new Set(); }
  add(...c) { c.forEach(x => this.set.add(x)); }
  remove(...c) { c.forEach(x => this.set.delete(x)); }
  toggle(c, force) {
    if (force === undefined) force = !this.set.has(c);
    force ? this.set.add(c) : this.set.delete(c);
    return force;
  }
  contains(c) { return this.set.has(c); }
}
class El {
  constructor(tag = 'div') {
    this.tagName = tag; this.children = []; this.style = {}; this.dataset = {};
    this.classList = new ClassList(); this.listeners = new Map();
    this.textContent = ''; this.className = ''; this.value = ''; this.checked = false;
    this.disabled = false; this.offsetWidth = 120; this._html = ''; this._q = new Map();
    this.captured = new Set();
  }
  set innerHTML(v) { this._html = v; if (!v) { this.children = []; this._q.clear(); } }
  get innerHTML() { return this._html; }
  appendChild(c) { this.children.push(c); return c; }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  removeEventListener(type, fn) {
    const list = this.listeners.get(type) || [];
    this.listeners.set(type, list.filter(f => f !== fn));
  }
  dispatch(type, event = {}) {
    const e = { preventDefault() {}, stopPropagation() {}, ...event };
    for (const fn of [...(this.listeners.get(type) || [])]) fn(e);
    return e;
  }
  click() { this.dispatch('click', { currentTarget: this }); }
  setAttribute(k, v) { (this.attrs ||= {})[k] = v; }
  setPointerCapture(id) { this.captured.add(id); }
  releasePointerCapture(id) { this.captured.delete(id); }
  querySelector(sel) {
    if (!this._q.has(sel)) this._q.set(sel, new El(sel === '.editor-close' ? 'button' : 'div'));
    return this._q.get(sel);
  }
  querySelectorAll(sel) {
    if (sel !== 'button') return [];
    if (!this._q.has('__buttons')) {
      const buttons = [...this._html.matchAll(/data-p2="(\w+)"/g)].map(m => {
        const b = new El('button'); b.dataset.p2 = m[1]; return b;
      });
      this._q.set('__buttons', buttons);
    }
    return this._q.get('__buttons');
  }
  getBoundingClientRect() { return { width: 1200, height: 675, left: 0, top: 0 }; }
}
class WindowStub extends El {}
const store = new Map();
let pads = [];
globalThis.window = new WindowStub();
globalThis.document = {
  hidden: false,
  body: new El('body'),
  createElement: tag => new El(tag),
  createTextNode: text => ({ textContent: text }),
  _el: new El(),
  addEventListener(...a) { this._el.addEventListener(...a); },
  removeEventListener(...a) { this._el.removeEventListener(...a); },
  dispatch(...a) { return this._el.dispatch(...a); }
};
Object.defineProperty(globalThis, 'navigator', {
  value: { getGamepads: () => pads, vibrate: () => {} }, configurable: true
});
globalThis.localStorage = {
  getItem: k => store.has(k) ? store.get(k) : null,
  setItem: (k, v) => store.set(k, String(v))
};
let rafQueue = new Map(); let rafId = 0;
globalThis.requestAnimationFrame = cb => { rafQueue.set(++rafId, cb); return rafId; };
globalThis.cancelAnimationFrame = id => rafQueue.delete(id);
function flushRaf() {
  const queue = [...rafQueue.values()]; rafQueue.clear();
  queue.forEach(cb => cb(0));
}

const {
  createControls, assignBind, deleteBind, duplicateActions, actionsOf,
  loadSettings, ACTIONS, KEY_ACTIONS
} = await import('../src/controls.js');

let n = 0;
const ok = (c, m, extra = '') => { assert.ok(c, m + ' ' + extra); n++; console.log('  ok  ', m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m,
  `got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);
const ALL = ACTIONS.map(a => a.id);            // jump..pause (7, touch/pad)
const ALL_KEYS = KEY_ACTIONS.map(a => a.id);   // + left/right/sneak
const ALL_STACK = ALL.filter(a => a !== 'longJump'); // Combo-Aktion nicht stapelbar
const ALL_KEYS_STACK = ALL_KEYS.filter(a => a !== 'longJump');

function makePad(index) {
  return {
    index, id: 'FakePad ' + index, connected: true,
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    axes: [0, 0, 0, 0]
  };
}
const press = (pad, i) => { pad.buttons[i].pressed = true; pad.buttons[i].value = 1; };
const releaseBtn = (pad, i) => { pad.buttons[i].pressed = false; pad.buttons[i].value = 0; };

function setup({ preset = null, keepStore = false } = {}) {
  pads = []; rafQueue.clear();
  if (!keepStore) store.clear();
  if (preset) store.set('sprite-n-run-v8-settings', JSON.stringify(preset));
  const stage = new El(); const layer = new El(); const panel = new El();
  let pauses = 0;
  const controls = createControls({
    stage, layer, pollMs: 0, onPause: () => pauses++
  });
  const btn = id => layer.children.find(c => c.dataset.button === id);
  const padZone = layer.children[0];
  const read = () => {
    const inputs = [blankInput(), blankInput()];
    controls.readInputs(inputs);
    return inputs;
  };
  const touchDown = (el, pointerId = 1, x = 100, y = 500) => {
    window.dispatch('pointerdown', { pointerType: 'touch', pointerId, clientX: x, clientY: y });
    el?.dispatch('pointerdown', { pointerType: 'touch', pointerId, clientX: x, clientY: y });
  };
  const touchUp = (el, pointerId = 1) =>
    el?.dispatch('pointerup', { pointerType: 'touch', pointerId });
  const connect = pad => { pads[pad.index] = pad; controls.pollGamepads(); };
  return {
    controls, layer, panel, btn, padZone, read, touchDown, touchUp, connect,
    pauses: () => pauses, done: () => controls.destroy()
  };
}
const allAllow = ids => Object.fromEntries(ids.map(id => [id, true]));

console.log('Pure assignBind: einzeln stapeln bis alle Aktionen, ohne Sperre');
{
  // The Teil-B bug: second move on the same input deleted the first.
  let map = { A: 'jump', B: 'run' };
  let r = assignBind(map, 'A', 'run', true);
  eq(r.map.A, ['jump', 'run'], 'A wird [jump,run] statt run');
  eq(r.inputActions, ['jump', 'run'], 'inputActions meldet den Stapel');
  ok(map.A === 'jump', 'Eingabe-Map nicht mutiert');

  // Springen+Rennen+Item+Push+Stampfattacke (plus Aktion+Pause) einzeln
  // auf denselben Input — jeder Schritt ok, nichts geht verloren.
  map = {};
  for (const action of ALL) {
    r = assignBind(map, 'A', action, true);
    ok(r.ok, `${action} auf A gestapelt`);
    map = r.map;
  }
  eq(actionsOf(map.A), ALL, 'alle 7 Aktionen auf einem Touch-Button');
  r = assignBind(map, 'A', 'jump', true);
  eq(actionsOf(r.map.A), ALL, 'erneutes Belegen ist idempotent (kein Duplikat)');

  // Tastatur: alle 10 (inkl. Links/Rechts/Ducken) auf eine Taste.
  map = {};
  for (const action of ALL_KEYS) map = assignBind(map, 'Space', action, true).map;
  eq(actionsOf(map.Space), ALL_KEYS, 'alle 10 Aktionen auf einer Taste');

  // Gamepad-Button und Stick-Pseudo-Input genauso.
  map = {};
  for (const action of ALL) map = assignBind(map, 1, action, true).map;
  eq(actionsOf(map[1]), ALL, 'alle 7 Aktionen auf einem Pad-Button');
  map = {};
  for (const action of ALL) map = assignBind(map, 'stickDown', action, true).map;
  eq(actionsOf(map.stickDown), ALL, 'alle 7 Aktionen auf Stick runter');

  // Gestapelt + zusätzlich anderswo: mit Kästchen keine Konflikt-Markierung.
  const both = { A: [...ALL], B: 'jump', X: 'item' };
  ok(duplicateActions(both, allAllow(ALL)).size === 0,
    'keine Warnblockade wenn alle Kästchen an');
  ok(duplicateActions(both, {}).has('jump'),
    'ohne Kästchen bleibt Doppelbelegung markiert');

  // Ohne Kästchen: alte Regeln (Sperre + Ersetzen) bleiben.
  ok(!assignBind({ A: 'jump' }, 'X', 'jump', false).ok,
    'ohne Kästchen Doppelbelegung weiterhin verhindert');
  eq(assignBind({ A: ['jump', 'run'] }, 'A', 'item', false).map.A, 'item',
    'ohne Kästchen ersetzt Belegung den Stapel');

  // ✕ löscht eine Aktion aus dem Stapel, der Rest bleibt.
  eq(actionsOf(deleteBind({ A: [...ALL] }, 'run').A),
    ALL.filter(a => a !== 'run'), 'deleteBind entfernt nur eine Aktion aus dem Stapel');
  eq(actionsOf(['jump', 'jump', 'run']), ['jump', 'run'], 'actionsOf dedupliziert');
}

console.log('Persistenz: Stapel + Kästchen überleben Reload, Duplikate bereinigt');
{
  store.clear();
  store.set('sprite-n-run-v8-settings', JSON.stringify({
    touchMap: { A: [...ALL, 'jump', 'gibtsnicht'] },
    padMap: { 1: [...ALL], stickDown: [...ALL] },
    keyMap: { Space: [...ALL_KEYS] },
    allowMulti: { touch: allAllow(ALL), pad: allAllow(ALL), key: allAllow(ALL_KEYS) }
  }));
  const loaded = loadSettings();
  eq(actionsOf(loaded.touchMap.A), ALL, 'Touch-Stapel geladen (dedupliziert, Unbekanntes raus)');
  eq(actionsOf(loaded.padMap[1]), ALL, 'Pad-Stapel geladen');
  eq(actionsOf(loaded.padMap.stickDown), ALL, 'Stick-Stapel geladen');
  eq(actionsOf(loaded.keyMap.Space), ALL_KEYS, 'Tasten-Stapel geladen');
  ok(ALL.every(a => loaded.allowMulti.touch[a] && loaded.allowMulti.pad[a]) &&
     ALL_KEYS.every(a => loaded.allowMulti.key[a]), 'alle Kästchen geladen');
}

console.log('Editor: Kästchen einzeln an, jeden Move einzeln auf denselben Input');
{
  const s = setup();
  const pad = makePad(0);
  s.connect(pad);
  ok(s.controls.renderMapping() === false, 'renderMapping ohne Editor = false');
  s.controls.openEditor(s.panel, () => {});
  ok(s.controls.renderMapping() === true, 'renderMapping mit Editor = true');
  const status = s.panel.querySelector('#edStatus');
  const rows = () => s.panel.querySelector('#edMapping').children;
  const cellBtn = (actionId, kindIdx) =>
    rows()[ALL_KEYS.indexOf(actionId)].children[1 + kindIdx].children[0];
  const tick = (actionId, kindIdx) => {
    const check = rows()[ALL_KEYS.indexOf(actionId)]
      .children[1 + kindIdx].children[1].children[0];
    check.checked = true;
    check.dispatch('change');
  };
  // Jedes Kästchen einzeln aktivieren (Touch/Pad: 7, Tastatur: 10).
  for (const action of ALL) { tick(action, 0); tick(action, 1); }
  for (const action of ALL_KEYS) tick(action, 2);
  ok(ALL.every(a => s.controls.settings.allowMulti.touch[a] &&
                    s.controls.settings.allowMulti.pad[a]) &&
     ALL_KEYS.every(a => s.controls.settings.allowMulti.key[a]),
    'alle Mehrfach-Kästchen einzeln aktiviert');

  // Touch: jede Aktion einzeln per Capture auf Editor-Button A.
  const canvas = s.panel.querySelector('#editorCanvas');
  const itemA = () => canvas.children.find(c => c.dataset.id === 'A');
  for (const action of ALL) {
    ok(s.controls.startMappingCapture(action, 'touch'), `Touch-Capture ${action}`);
    itemA().dispatch('pointerdown', { pointerId: 1, clientX: 10, clientY: 10 });
    ok(actionsOf(s.controls.settings.touchMap.A).includes(action),
      `${action} auf Touch A gestapelt`);
  }
  eq(actionsOf(s.controls.settings.touchMap.A), ALL, 'Editor: alle auf Touch A');
  ok(status.textContent.includes('gleichzeitig') &&
     !status.textContent.includes('verhindert'),
    'Status meldet gleichzeitige Auslösung, keine Sperre', status.textContent);

  // Controller: jede Aktion einzeln per Capture auf Button 1 (A rechts).
  for (const action of ALL_STACK) {
    s.controls.startMappingCapture(action, 'pad');
    press(pad, 1); flushRaf(); releaseBtn(pad, 1);
    ok(actionsOf(s.controls.settings.padMap[1]).includes(action),
      `${action} auf Pad-Button 1 gestapelt`);
  }
  eq(actionsOf(s.controls.settings.padMap[1]), ALL_STACK, 'Editor: alle stapelbaren auf Pad-Button 1');

  // Tastatur: jede Aktion einzeln per Capture auf Leertaste.
  for (const action of ALL_KEYS_STACK) {
    s.controls.startMappingCapture(action, 'key');
    window.dispatch('keydown', { code: 'Space' });
    window.dispatch('keyup', { code: 'Space' });
    ok(actionsOf(s.controls.settings.keyMap.Space).includes(action),
      `${action} auf Leertaste gestapelt`);
  }
  eq(actionsOf(s.controls.settings.keyMap.Space), ALL_KEYS_STACK, 'Editor: alle stapelbaren auf Leertaste');

  // Mapping-Zeilen zeigen den Stapel als (+n), ohne Konflikt-Markierung.
  ok(cellBtn('jump', 0).textContent.includes('A (+12)'), 'Touch-Zeile zeigt A (+12)',
    cellBtn('jump', 0).textContent);
  ok(cellBtn('jump', 1).textContent.includes('(+11)'), 'Pad-Zeile zeigt (+11)',
    cellBtn('jump', 1).textContent);
  ok(cellBtn('jump', 2).textContent.includes('Leertaste (+14)'),
    'Tastatur-Zeile zeigt Leertaste (+14)', cellBtn('jump', 2).textContent);
  ok(!rows().some(row => row.classList.contains('conflict')),
    'keine Konflikt-Markierung bei aktivierten Kästchen');

  // save(): externe Änderung direkt persistieren (main.js-API).
  s.controls.settings.touchMap.B = ['run', 'pause'];
  s.controls.save();
  const saved = JSON.parse(store.get('sprite-n-run-v8-settings'));
  eq(actionsOf(saved.touchMap.A), ALL, 'save() persistiert Touch-Stapel');
  eq(actionsOf(saved.touchMap.B), ['run', 'pause'], 'save() persistiert externe Änderung');
  eq(actionsOf(saved.keyMap.Space), ALL_KEYS_STACK, 'save() persistiert Tasten-Stapel');
  s.panel.querySelector('.editor-close').click();
  ok(s.controls.renderMapping() === false, 'renderMapping nach Schließen = false');
  s.done();

  // Neue Instanz aus denselben Settings: Stapel wirkt sofort in Runtime.
  const t = setup({ keepStore: true });
  t.touchDown(t.btn('A'), 1, 1100, 460);
  const [p1] = t.read();
  ok(ALL.filter(a => a !== 'pause').every(a => p1[a] === true),
    'nach Reload feuert Touch A alle Aktionen');
  ok(t.pauses() === 1, 'nach Reload Pause genau einmal');
  t.done();
}

console.log('Runtime Touch: ein Button = Springen+Rennen+Item+Push+Stampf+…');
{
  const s = setup({ preset: {
    touchMap: { A: [...ALL], B: ['jump', 'pause'] },
    allowMulti: { touch: allAllow(ALL) }
  } });
  s.touchDown(s.btn('A'), 1, 1100, 460);
  let [p1] = s.read();
  ok(['jump', 'run', 'action', 'item', 'push', 'pound'].every(a => p1[a]),
    'alle Aktionen gleichzeitig aktiv');
  ok(p1.jumpPressed && p1.actionPressed && p1.itemPressed &&
     p1.pushPressed && p1.poundPressed, 'alle Edges im selben Frame');
  ok(s.pauses() === 1, 'gestapelte Pause feuert einmal');
  [p1] = s.read();
  ok(p1.jump && p1.run && !p1.jumpPressed && !p1.itemPressed &&
     !p1.pushPressed && !p1.poundPressed && s.pauses() === 1,
    'gehalten: Level bleibt, keine doppelten Edges/Pause');
  // Zweiter Button mit jump+pause, während A gehalten wird: keine Edge.
  s.touchDown(s.btn('B'), 2, 1000, 560);
  [p1] = s.read();
  ok(!p1.jumpPressed && s.pauses() === 1,
    'zweiter Input für gehaltene Aktion: keine doppelte Edge/Pause');
  s.touchUp(s.btn('B'), 2); s.touchUp(s.btn('A'), 1);
  [p1] = s.read();
  ok(!p1.jump && !p1.run && !p1.pound, 'loslassen neutralisiert alles');
  s.touchDown(s.btn('A'), 3, 1100, 460);
  [p1] = s.read();
  ok(p1.jumpPressed && p1.poundPressed && s.pauses() === 2,
    'frischer Druck feuert wieder alles + Pause einmal');
  s.done();
}

console.log('Runtime Touch-Pad: PAD_DOWN mit allen 10 Aktionen inkl. Pause');
{
  const s = setup({ preset: {
    touchMap: { PAD_DOWN: [...ALL_KEYS] },
    allowMulti: { touch: allAllow(ALL_KEYS) }
  } });
  const dragDown = id => {
    s.touchDown(s.padZone, id, 100, 500);
    s.padZone.dispatch('pointermove', { pointerId: id, clientX: 100, clientY: 620 });
  };
  dragDown(1);
  let [p1] = s.read();
  ok(p1.left && p1.right && p1.sneak && p1.down && p1.jump && p1.run &&
     p1.item && p1.push && p1.pound, 'Pad runter feuert alle 10 Aktionen');
  ok(p1.jumpPressed && p1.poundPressed && s.pauses() === 1,
    'Pad runter: Edges + Pause einmal');
  [p1] = s.read();
  ok(!p1.jumpPressed && s.pauses() === 1, 'Pad gehalten: keine Wiederholung');
  s.touchUp(s.padZone, 1);
  [p1] = s.read();
  ok(!p1.jump && !p1.pound, 'Pad losgelassen: neutral');
  dragDown(2);
  [p1] = s.read();
  ok(p1.jumpPressed && s.pauses() === 2, 'Pad erneut runter feuert wieder');
  s.done();
}

console.log('Runtime Gamepad: Button + Stick mit allen Aktionen, Edge-Dedup');
{
  const s = setup({ preset: {
    padMap: { 1: [...ALL], 0: ['jump', 'pause'], stickDown: [...ALL] },
    allowMulti: { pad: allAllow(ALL) }
  } });
  const pad = makePad(0);
  s.connect(pad);
  press(pad, 1);
  let [p1] = s.read();
  ok(['jump', 'run', 'action', 'item', 'push', 'pound'].every(a => p1[a]) &&
     p1.jumpPressed && p1.itemPressed && p1.pushPressed && p1.poundPressed,
    'Pad-Button feuert alle Aktionen + Edges gleichzeitig');
  ok(s.pauses() === 1, 'Pad-Pause einmal');
  [p1] = s.read();
  ok(!p1.jumpPressed && s.pauses() === 1, 'Pad gehalten: keine doppelten Edges');
  press(pad, 0); // zweiter Button, jump+pause schon gehalten
  [p1] = s.read();
  ok(!p1.jumpPressed && s.pauses() === 1,
    'zweiter Pad-Button für gehaltene Aktion: keine doppelte Edge/Pause');
  releaseBtn(pad, 1); releaseBtn(pad, 0);
  [p1] = s.read();
  ok(!p1.jump, 'Pad losgelassen: neutral');
  press(pad, 0);
  [p1] = s.read();
  ok(p1.jumpPressed && s.pauses() === 2, 'frischer Pad-Druck feuert wieder');
  releaseBtn(pad, 0); s.read();
  pad.axes[1] = 1; // Stick runter = alle Aktionen
  [p1] = s.read();
  ok(p1.down && p1.sneak && p1.jump && p1.run && p1.item && p1.push &&
     p1.pound && p1.poundPressed && s.pauses() === 3,
    'Stick runter feuert alle Aktionen + Pause einmal');
  [p1] = s.read();
  ok(!p1.poundPressed && s.pauses() === 3, 'Stick gehalten: keine Wiederholung');
  pad.axes[1] = 0;
  s.done();

  // Beide Spieler drücken Pause im selben Frame: nur einmal toggeln.
  const t = setup();
  const pad1 = makePad(0); const pad2 = makePad(1);
  t.connect(pad1); t.connect(pad2);
  press(pad1, 9); press(pad2, 9);
  t.read();
  ok(t.pauses() === 1, 'P1+P2 Pause gleichzeitig = ein Toggle');
  t.done();
}

console.log('Runtime Tastatur-Stapel (Expansion wie main.js readKeyboard)');
{
  const s = setup({ preset: {
    keyMap: { Space: [...ALL_KEYS] },
    allowMulti: { key: allAllow(ALL_KEYS) }
  } });
  // main.js setzt für jede Aktion der Taste input[action]=true.
  const held = () => {
    const input = blankInput();
    for (const action of actionsOf(s.controls.settings.keyMap.Space)) {
      input[action] = true;
    }
    if (input.sneak) input.down = true;
    const inputs = [input, blankInput()];
    s.controls.readInputs(inputs);
    return inputs[0];
  };
  let p1 = held();
  ok(ALL_KEYS.every(a => p1[a] === true) && p1.down,
    'eine Taste setzt alle 10 Aktionen gleichzeitig');
  ok(s.pauses() === 1, 'umbelegte Pause-Taste feuert einmal über readInputs');
  p1 = held();
  ok(s.pauses() === 1, 'Pause-Taste gehalten: kein Doppel-Toggle');
  s.read(); // Taste losgelassen
  p1 = held();
  ok(s.pauses() === 2, 'Pause-Taste erneut gedrückt feuert wieder');
  s.done();
}

console.log('Spiel-Simulation: echtes Match, alle Aktionen gepulst, 600 Steps');
{
  const s = setup({ preset: {
    touchMap: { A: [...ALL_KEYS] },
    allowMulti: { touch: allAllow(ALL_KEYS) }
  } });
  const match = createMatch({ mode: 'local', course: 'grassland', seed: 42 });
  match.state = 'playing'; match.countdown = 0;
  const finite = () => match.players.every(p =>
    [p.x, p.y, p.vx, p.vy].every(Number.isFinite)) &&
    (match.projectiles || []).every(pr => [pr.x, pr.y].every(Number.isFinite));
  let steps = 0;
  for (let pulse = 0; pulse < 10; pulse++) {
    match.players[0].storedItem = 'can'; // Item-Edge soll wirklich verbrauchen
    s.touchDown(s.btn('A'), pulse + 1, 1100, 460);
    for (let i = 0; i < 30; i++) { updateMatch(match, s.read(), 1 / 120); steps++; }
    s.touchUp(s.btn('A'), pulse + 1);
    for (let i = 0; i < 30; i++) { updateMatch(match, s.read(), 1 / 120); steps++; }
    ok(finite(), `Puls ${pulse + 1}: Positionen/Geschwindigkeiten endlich`);
  }
  ok(steps === 600, '600 Steps simuliert');
  ok(s.pauses() === 10, 'Pause genau einmal pro Puls (10 Pulse)');
  ok(['playing', 'roundEnd', 'matchEnd'].includes(match.state),
    'Match-Zustand gültig', match.state);
  ok(match.players.every(p => p.x > -500 && p.x < 6000 && p.y > -2000 && p.y < 3000),
    'Spieler bleiben im plausiblen Bereich',
    match.players.map(p => `${Math.round(p.x)},${Math.round(p.y)}`).join(' | '));
  s.done();
}

console.log(`V8.2 MULTIBIND OK (${n} assertions)`);
