// V11 Teil B: Steuerung pro Spieler (P1-P4) + lookLeft/lookRight.
// Per-player mapping/devices, migration, keyboard halves, exclusivity,
// editor player tabs. Fake DOM/storage like tests/v8-2-input.mjs, but no
// main.js dependency. Run: node tests/v11-controls.mjs
import assert from 'node:assert';
import { blankInput } from '../src/game.js';

// --- DOM stub ---------------------------------------------------------------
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

const C = await import('../src/controls.js');
const {
  createControls, loadSettings, actionsOf, duplicateActions,
  ACTIONS, KEY_ACTIONS, TOUCH_BUTTONS, LAYOUT_PRESETS,
  DEFAULT_TOUCH_MAP, DEFAULT_PAD_MAP, DEFAULT_KEY_MAP,
  DEFAULT_KEY_MAP_LEFT, DEFAULT_KEY_MAP_RIGHT, DEFAULT_ALLOW_MULTI,
  PLAYER_COUNT, DEVICE_IDS, DEFAULT_PLAYER_DEVICES,
  defaultPlayerMapping, blankPlayerInput
} = C;

let n = 0;
const ok = (c, m, extra = '') => { assert.ok(c, m + ' ' + extra); n++; console.log('  ok  ', m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m,
  `got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);

function makePad(index) {
  return {
    index, id: 'FakePad ' + index, connected: true,
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    axes: [0, 0, 0, 0]
  };
}
const press = (pad, i) => { pad.buttons[i].pressed = true; pad.buttons[i].value = 1; };
const releaseBtn = (pad, i) => { pad.buttons[i].pressed = false; pad.buttons[i].value = 0; };

function setup({ preset = null } = {}) {
  pads = []; store.clear(); rafQueue.clear();
  if (preset) store.set('sprite-n-run-v8-settings', JSON.stringify(preset));
  const stage = new El(); const layer = new El(); const panel = new El();
  let pauses = 0;
  const controls = createControls({
    stage, layer, pollMs: 0, onPause: () => pauses++
  });
  const btn = id => layer.children.find(c => c.dataset.button === id);
  const read = (count = 4) => {
    const inputs = Array.from({ length: count }, () => blankPlayerInput());
    controls.readInputs(inputs);
    return inputs;
  };
  const touchDown = (el, pointerId = 1) => {
    window.dispatch('pointerdown', { pointerType: 'touch', pointerId, clientX: 100, clientY: 500 });
    el?.dispatch('pointerdown', { pointerType: 'touch', pointerId, clientX: 100, clientY: 500 });
  };
  const touchUp = (el, pointerId = 1) =>
    el?.dispatch('pointerup', { pointerType: 'touch', pointerId });
  const key = (code, down = true) =>
    window.dispatch(down ? 'keydown' : 'keyup', { code });
  const connect = pad => { pads[pad.index] = pad; controls.pollGamepads(); };
  return {
    controls, layer, panel, btn, read, touchDown, touchUp, key, connect,
    pauses: () => pauses, done: () => controls.destroy()
  };
}

console.log('Defaults: lookLeft/lookRight, Geraete, Tastatur-Haelften');
{
  ok(ACTIONS.some(a => a.id === 'lookLeft' && a.name === 'Nach links schauen'),
    'lookLeft deutsch im Mapping');
  ok(ACTIONS.some(a => a.id === 'lookRight' && a.name === 'Nach rechts schauen'),
    'lookRight deutsch im Mapping');
  ok(KEY_ACTIONS.length === 16, '16 Tastatur-Aktionen (links/rechts/ducken + 13)');
  eq([DEFAULT_KEY_MAP.KeyQ, DEFAULT_KEY_MAP.KeyE], ['lookLeft', 'lookRight'],
    'P1 Tastatur Q/E = schauen');
  eq([DEFAULT_PAD_MAP.rstickLeft, DEFAULT_PAD_MAP.rstickRight],
    ['lookLeft', 'lookRight'], 'Controller rechter Stick = schauen (V11)');
  ok(DEFAULT_PAD_MAP[4] === 'pushToTalk', 'Controller L = Push-to-Talk');
  eq([DEFAULT_TOUCH_MAP.LOOK_L, DEFAULT_TOUCH_MAP.LOOK_R], ['lookLeft', 'lookRight'],
    'Touch LOOK_L/LOOK_R = schauen');
  ok(TOUCH_BUTTONS.includes('LOOK_L') && TOUCH_BUTTONS.includes('LOOK_R'),
    'LOOK-Buttons datengetrieben in TOUCH_BUTTONS');
  ok(Object.values(LAYOUT_PRESETS).every(p => p.buttons.LOOK_L && p.buttons.LOOK_R),
    'LOOK-Buttons in allen Layout-Presets platzierbar');
  eq(DEFAULT_PLAYER_DEVICES, [
    ['touch', 'keyboard-left', 'gamepad-0'],
    ['keyboard-right', 'gamepad-1'],
    ['gamepad-2'], ['gamepad-3']
  ], 'Default-Geraete P1-P4 (P1 nahtlos wie bisher)');
  ok(PLAYER_COUNT === 4 && DEVICE_IDS.length === 7, '4 Spieler, 7 Geraete-IDs');
  // Linke Haelfte: WASD+Q/E+Space/Shift/F; rechte: Pfeile+,/.+Shift/L/K/M.
  eq([DEFAULT_KEY_MAP_LEFT.KeyA, DEFAULT_KEY_MAP_LEFT.KeyD,
      DEFAULT_KEY_MAP_LEFT.KeyW, DEFAULT_KEY_MAP_LEFT.Space,
      DEFAULT_KEY_MAP_LEFT.ShiftLeft, DEFAULT_KEY_MAP_LEFT.KeyF],
     ['left', 'right', 'jump', 'jump', 'run', 'action'], 'linke Haelfte WASD/Space/Shift/F');
  eq(actionsOf(DEFAULT_KEY_MAP_LEFT.KeyS), ['sneak', 'pound'], 'S = ducken + Stampfattacke');
  eq([DEFAULT_KEY_MAP_RIGHT.ArrowLeft, DEFAULT_KEY_MAP_RIGHT.ArrowRight,
      DEFAULT_KEY_MAP_RIGHT.ArrowUp, DEFAULT_KEY_MAP_RIGHT.Comma,
      DEFAULT_KEY_MAP_RIGHT.Period, DEFAULT_KEY_MAP_RIGHT.ShiftRight,
      DEFAULT_KEY_MAP_RIGHT.KeyL, DEFAULT_KEY_MAP_RIGHT.KeyK,
      DEFAULT_KEY_MAP_RIGHT.KeyM],
     ['left', 'right', 'jump', 'lookLeft', 'lookRight', 'run', 'action', 'item', 'push'],
     'rechte Haelfte Pfeile/,/./Shift/L/K/M');
  eq(actionsOf(DEFAULT_KEY_MAP_RIGHT.ArrowDown), ['sneak', 'pound'],
    'Pfeil runter = ducken + Stampfattacke');
  const leftCodes = new Set(Object.keys(DEFAULT_KEY_MAP_LEFT));
  ok(Object.keys(DEFAULT_KEY_MAP_RIGHT).every(c => !leftCodes.has(c)),
    'Tastatur-Haelften ueberschneiden sich nicht');
  ok(duplicateActions(DEFAULT_PAD_MAP, DEFAULT_ALLOW_MULTI.pad).size === 0 &&
     duplicateActions(DEFAULT_TOUCH_MAP, DEFAULT_ALLOW_MULTI.touch).size === 0 &&
     duplicateActions(DEFAULT_KEY_MAP_LEFT, DEFAULT_ALLOW_MULTI.key).size === 0,
    'keine unmarkierten Doppelbelegungen in den Defaults');
  const blank = blankPlayerInput();
  ok(blank.lookLeft === false && blank.lookRight === false && blank.jump === false,
    'blankPlayerInput mit lookLeft/lookRight=false');
  eq(defaultPlayerMapping(1).keyMap, DEFAULT_KEY_MAP_RIGHT, 'P2-Default = rechte Haelfte');
  eq(defaultPlayerMapping(2).devices, ['gamepad-2'], 'P3-Default-Geraet');
}

console.log('Settings: players[4], P1-Aliase, Migration vom Einzel-Mapping');
{
  store.clear();
  const fresh = loadSettings();
  ok(fresh.version === 4 && fresh.players.length === 4, 'frisch: Version 4, 4 Spieler');
  ok(fresh.touchMap === fresh.players[0].touchMap &&
     fresh.keyMap === fresh.players[0].keyMap,
    'Legacy-Aliase zeigen auf players[0]');
  eq(fresh.players.map(p => p.devices), DEFAULT_PLAYER_DEVICES,
    'frisch: Default-Geraete pro Spieler');

  // Pre-V11 save: single mapping, old L/R defaults (run/item).
  store.set('sprite-n-run-v8-settings', JSON.stringify({
    version: 2,
    touchMap: { A: 'run' },
    padMap: { 4: 'run', 5: 'item', 1: 'jump' },
    keyMap: { KeyW: 'jump', KeyA: 'left' },
    allowMulti: { touch: {}, pad: {}, key: {} },
    touchVisibility: 'on'
  }));
  const migrated = loadSettings();
  ok(migrated.players[0].touchMap.A === 'run', 'Migration: altes Mapping wird P1');
  eq([migrated.players[0].padMap[4], migrated.players[0].padMap[5], migrated.players[0].padMap[1]],
     ['lookLeft', 'lookRight', 'jump'], 'Migration: alte L/R-Defaults werden Schauen, Rest bleibt');
  eq([migrated.players[0].keyMap.KeyQ, migrated.players[0].keyMap.KeyE],
     ['lookLeft', 'lookRight'], 'Migration: Q/E ergaenzt');
  eq([migrated.players[0].touchMap.LOOK_L, migrated.players[0].touchMap.LOOK_R],
     ['lookLeft', 'lookRight'], 'Migration: LOOK-Touch-Buttons ergaenzt');
  eq(migrated.players[1].devices, ['keyboard-right', 'gamepad-1'],
    'Migration: P2 bekommt Defaults');
  eq(migrated.players[3].padMap.rstickLeft, 'lookLeft', 'Migration: P4 R-Stick = schauen');

  // Custom L/R bind survives migration; deleted bind stays deleted (v3).
  store.set('sprite-n-run-v8-settings', JSON.stringify({
    version: 2, padMap: { 4: 'push', 5: null }
  }));
  const custom = loadSettings();
  ok(custom.players[0].padMap[4] === 'push' && custom.players[0].padMap[5] === null,
    'Migration: eigene L/R-Belegung + Loeschung bleiben');

  // Persistenz: players + Geraete + geloeschte Look-Belegung (v3).
  const s = setup();
  s.controls.deletePlayerBind(0, 'pad', 'lookLeft');
  s.controls.setPlayerDevice(3, 'none');
  s.controls.save();
  const reloaded = loadSettings();
  ok(reloaded.players[0].padMap.rstickLeft === null, 'Persistenz: geloeschtes R-Stick-Schauen bleibt geloescht');
  eq(reloaded.players[3].devices, [], 'Persistenz: P4 ohne Geraet bleibt');
  eq(reloaded.players[1].devices, ['keyboard-right', 'gamepad-1'],
    'Persistenz: P2-Geraete unveraendert');
  s.done();
}

console.log('Mapping pro Spieler: P1 aendern laesst P2-P4 unveraendert, Mehrfach pro Spieler');
{
  const s = setup();
  const before = [1, 2, 3].map(i => JSON.stringify(s.controls.getPlayerMapping(i)));
  ok(s.controls.deletePlayerBind(0, 'pad', 'lookLeft'), 'P1 R-Stick-Schauen geloescht (X)');
  ok(s.controls.getPlayerMapping(0).padMap.rstickLeft === null, 'P1 R-Stick links jetzt unbelegt');
  eq([1, 2, 3].map(i => JSON.stringify(s.controls.getPlayerMapping(i))), before,
    'P2-P4 unveraendert nach P1-Aenderung');
  // Mehrfach-Gate pro Spieler: P2 lookRight zusaetzlich auf ZL (7) stapeln.
  const blocked = s.controls.setPlayerBind(1, 'pad', 'lookRight', 7);
  ok(!blocked.ok, 'ohne Mehrfach-Kaestchen: Doppelbelegung bei P2 blockiert');
  ok(s.controls.setPlayerAllowMulti(1, 'pad', 'lookRight', true),
    'Mehrfach-Kaestchen nur fuer P2 an');
  ok(!s.controls.getPlayerMapping(0).allowMulti.pad.lookRight &&
     !s.controls.getPlayerMapping(2).allowMulti.pad.lookRight,
    'Kaestchen bei P1/P3 bleibt aus');
  const stacked = s.controls.setPlayerBind(1, 'pad', 'lookRight', 7);
  ok(stacked.ok && actionsOf(s.controls.getPlayerMapping(1).padMap[7])
       .includes('lookRight') &&
     actionsOf(s.controls.getPlayerMapping(1).padMap[7]).includes('push'),
    'mit Kaestchen: lookRight auf ZL gestapelt (P2)');
  ok(s.controls.getPlayerMapping(2).padMap[7] === 'push',
    'P3 ZL unveraendert (nur push)');
  // Ground Pound bleibt frei bindbar, pro Spieler.
  ok(s.controls.deletePlayerBind(2, 'touch', 'pound') &&
     s.controls.getPlayerMapping(2).touchMap.PAD_DOWN === null &&
     s.controls.getPlayerMapping(0).touchMap.PAD_DOWN === 'pound',
    'Stampfattacke pro Spieler loeschbar, P1 behaelt sie');
  ok(s.controls.getPlayerMapping(9) === null &&
     s.controls.setPlayerBind(9, 'pad', 'jump', 1).ok === false,
    'ungueltiger Spielerindex abgelehnt');
  s.done();
}

console.log('Geraete-Zuweisung exklusiv + kein Haengen beim Wechsel');
{
  const s = setup();
  eq(s.controls.setPlayerDevice(2, 'gamepad-0'), ['gamepad-0'],
    'setPlayerDevice: P3 bekommt gamepad-0 als einziges Geraet');
  eq(s.controls.getPlayerDevices(0), ['touch', 'keyboard-left'],
    'gamepad-0 wurde P1 entzogen (exklusiv)');
  ok(s.controls.getDeviceOwner('gamepad-0') === 2, 'getDeviceOwner = P3');
  eq(s.controls.setPlayerDevices(0, ['touch', 'keyboard-left', 'gamepad-0']),
     ['touch', 'keyboard-left', 'gamepad-0'], 'P1-Default-Combo wiederhergestellt');
  eq(s.controls.getPlayerDevices(2), [], 'P3 verliert gamepad-0 wieder');
  ok(s.controls.setPlayerDevice(1, 'gibtsnicht') === null &&
     s.controls.getPlayerDevices(1).includes('gamepad-1'),
    'unbekanntes Geraet abgelehnt, Zuweisung unveraendert');
  eq(s.controls.setPlayerDevice(3, 'none'), [], "'none' leert die Zuweisung");

  // Gehaltene Taste haengt nach Geraetewechsel nicht nach.
  s.key('KeyQ');
  ok(s.read()[0].lookLeft, 'Q gehalten: P1 schaut links');
  s.controls.setPlayerDevice(0, 'keyboard-right'); // stiehlt P2 die Haelfte
  ok(!s.read()[0].lookLeft, 'nach Wechsel: gehaltenes Q feuert nicht nach');
  s.key('KeyQ', false); s.key('KeyQ');
  ok(s.read()[0].lookLeft, 'frischer Q-Druck wirkt wieder (P1-Mapping)');
  s.key('KeyQ', false);
  s.controls.setPlayerDevices(0, ['touch', 'keyboard-left', 'gamepad-0']);
  s.controls.setPlayerDevices(1, ['keyboard-right', 'gamepad-1']);

  // Gehaltenes Pad haengt nach Besitzerwechsel nicht nach.
  const pad = makePad(0);
  s.connect(pad);
  press(pad, 0);
  ok(s.read()[0].jump, 'Pad B: P1 springt');
  s.controls.setPlayerDevice(1, 'gamepad-0');
  const after = s.read();
  ok(!after[0].jump && !after[1].jump,
    'nach Besitzerwechsel: gehaltenes B feuert bei niemandem');
  releaseBtn(pad, 0); s.read();
  press(pad, 0);
  const fresh = s.read();
  ok(fresh[1].jump && fresh[1].jumpPressed && !fresh[0].jump,
    'frischer Druck steuert nur den neuen Besitzer P2');
  s.done();
}

console.log('readInputs bis 4 Spieler: Pads, Tastatur-Haelften, Touch-Look');
{
  const s = setup();
  const pads4 = [makePad(0), makePad(1), makePad(2), makePad(3)];
  pads4.forEach(p => s.connect(p));
  eq(s.controls.getConnectedGamepads().map(g => g.slot), [0, 1, 2, 3],
    'vier Pads = Slots 0-3');
  pads4[2].axes[2] = -1; // P3 rechter Stick links
  pads4[3].axes[2] = 1; // P4 rechter Stick rechts
  pads4[0].axes[2] = 1; // P1 rechter Stick rechts
  let inputs = s.read();
  ok(inputs[2].lookLeft && !inputs[2].lookRight, 'P3 R-Stick links = lookLeft nur bei P3');
  ok(inputs[3].lookRight && !inputs[3].lookLeft, 'P4 RB = lookRight nur bei P4');
  ok(inputs[0].lookRight && !inputs[1].lookRight, 'P1 RB = lookRight, P2 nicht');
  pads4.forEach(p => { p.axes[2] = 0; });
  s.read();

  // Tastatur-Haelften getrennt.
  s.key('KeyQ'); s.key('Period'); s.key('ArrowLeft'); s.key('KeyD');
  inputs = s.read();
  ok(inputs[0].lookLeft && inputs[0].right && !inputs[0].left,
    'links: Q schauen + D rechts bei P1');
  ok(inputs[1].lookRight && inputs[1].left && !inputs[1].lookLeft,
    'rechts: Punkt schauen + Pfeil links bei P2');
  ok(!inputs[2].lookLeft && !inputs[3].lookRight, 'P3/P4 ohne Tastatur: nichts');
  s.key('KeyQ', false); s.key('Period', false);
  s.key('ArrowLeft', false); s.key('KeyD', false);
  s.key('Space');
  ok(s.read()[0].jump, 'Leertaste = P1 springen');
  s.key('Space', false);

  // Code-Exklusivitaet auch bei Cross-Half-Bind: P1 bindet Pfeil links,
  // dann darf dieselbe Taste P2 nicht mehr steuern.
  s.controls.setPlayerMapping(0, { keyMap: { ArrowLeft: 'left' } });
  s.key('ArrowLeft');
  inputs = s.read();
  ok(inputs[0].left && !inputs[1].left,
    'ein Code, ein Spieler: Pfeil links nur bei P1 (Claim-Reihenfolge)');
  s.key('ArrowLeft', false);
  s.controls.setPlayerMapping(0, { keyMap: { ArrowLeft: null } });
  s.key('ArrowLeft');
  inputs = s.read();
  ok(!inputs[0].left && inputs[1].left, 'Bind entfernt: Pfeil links wieder P2');
  s.key('ArrowLeft', false);

  // Legacy-Inputs (blankInput ohne Look-Felder) werden aufgefuellt.
  const legacy = [blankInput(), blankInput()];
  s.controls.readInputs(legacy);
  ok(legacy[0].lookLeft === false && legacy[1].lookRight === false,
    'blankInput-Objekte bekommen lookLeft/lookRight-Booleans');
  s.done();

  // Touch-Look-Buttons steuern den Touch-Besitzer (P1).
  const t = setup();
  ok(t.btn('LOOK_L') && t.btn('LOOK_R'), 'LOOK-Touch-Buttons existieren');
  t.touchDown(t.btn('LOOK_L'), 1);
  ok(t.read()[0].lookLeft, 'Touch LOOK_L = P1 lookLeft');
  t.touchUp(t.btn('LOOK_L'), 1);
  t.touchDown(t.btn('LOOK_R'), 2);
  const ti = t.read();
  ok(ti[0].lookRight && !ti[0].lookLeft, 'Touch LOOK_R = P1 lookRight');
  t.touchUp(t.btn('LOOK_R'), 2);
  t.done();
}

console.log('Editor: Spieler-Tabs P1-P4, Capture pro Spieler, Touch-Sperre');
{
  const s = setup();
  const pad = makePad(0);
  s.connect(pad);
  s.controls.openEditor(s.panel, () => {});
  flushRaf();
  const tabs = s.panel.querySelector('#edPlayerTabs').children;
  ok(tabs.length === 4 && tabs[0].textContent === 'Spieler 1' &&
     tabs[3].dataset.player === '3', 'vier Spieler-Tabs P1-P4');
  ok(tabs[0].classList.contains('selected') &&
     tabs[0].style.background.includes('#ff7a00') &&
     tabs[0].style.outline === 'none',
    'aktiver Tab neon-orange, kein Outlining');
  const rows = () => s.panel.querySelector('#edMapping').children;
  ok(rows().length === KEY_ACTIONS.length &&
     rows().every(r => r.dataset.player === '0'), 'Tabelle zeigt P1');
  ok(rows().some(r => r.dataset.action === 'lookLeft') &&
     rows().some(r => r.dataset.action === 'lookRight'),
    'Look-Zeilen in der Tabelle');
  tabs[1].click();
  ok(s.controls.getEditorPlayer() === 1 &&
     rows().every(r => r.dataset.player === '1') &&
     tabs[1].classList.contains('selected'),
    'Tab-Wechsel auf P2: Tabelle + Fokus folgen');
  // Controller darf Touch-Mapping weiterhin nicht bedienen.
  ok(s.controls.startMappingCapture('lookLeft', 'touch', 'pad', 1) === false,
    'Controller darf Touch-Spalte nicht bedienen (auch pro Spieler)');
  ok(s.controls.startMappingCapture('lookLeft', 'touch', 'keyboard', 1) === false,
    'Tastatur darf Touch-Spalte nicht bedienen');
  // Capture fuer P3 (Index 2) per Controller: ohne Mehrfach blockiert,
  // P3 und alle anderen bleiben unveraendert.
  ok(s.controls.startMappingCapture('lookLeft', 'pad', 'pad', 2) === true,
    'Pad-Capture fuer P3 startet');
  ok(s.controls.getCaptureState().playerIndex === 2, 'Capture kennt den Spieler');
  press(pad, 6); flushRaf();
  ok(!s.controls.isCapturing() &&
     s.controls.getPlayerMapping(2).padMap[6] === 'pound',
    'ohne Mehrfach: P3-Belegung unveraendert');
  releaseBtn(pad, 6); flushRaf();
  s.controls.setPlayerAllowMulti(2, 'pad', 'lookLeft', true);
  ok(s.controls.startMappingCapture('lookLeft', 'pad', 'pad', 2) === true,
    'Pad-Capture fuer P3 erneut');
  press(pad, 6); flushRaf();
  ok(actionsOf(s.controls.getPlayerMapping(2).padMap[6]).includes('lookLeft'),
    'mit Mehrfach: P3 lookLeft zusaetzlich auf ZL');
  ok(s.controls.getPlayerMapping(0).padMap[6] === 'pound' &&
     s.controls.getPlayerMapping(1).padMap[6] === 'pound',
    'P1/P2 ZL unveraendert');
  releaseBtn(pad, 6);
  s.panel.querySelector('.editor-close').click();
  s.done();
}

console.log(`V11 CONTROLS OK (${n} assertions)`);
