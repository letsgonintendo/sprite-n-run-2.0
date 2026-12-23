// V11 Teil G: Controller-Typen Switch/Xbox/PlayStation/Generisch.
// Leon-Korrektur: Jump = unterer Button (Index 0) auf allen Typen
// (Switch B, Xbox A, PS Kreuz), Sprint+Item links (2: Y/X/Quadrat),
// Long Jump = Sprint+Jump+Bumper (2+0+5), Pound 6, Push 7.
// Menue: Switch A(1) bestaetigen/B(0) zurueck, Xbox A(0)/B(1),
// PS Kreuz(0)/Kreis(1). Fake DOM/storage wie tests/v11-switch.mjs.
// Run: node tests/v11-padtypes.mjs
import assert from 'node:assert';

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
  createControls, loadSettings, actionsOf,
  DEFAULT_PAD_MAP, defaultPlayerMapping, blankPlayerInput,
  CONTROLLER_TYPES, CONTROLLER_TYPE_IDS, CONTROLLER_TYPE_OPTIONS,
  detectControllerType, defaultPadMapFor, defaultPadMapType, padButtonLabel
} = C;

let n = 0;
const ok = (c, m, extra = '') => { assert.ok(c, m + ' ' + extra); n++; console.log('  ok  ', m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m,
  `got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);

function makePad(index, id = 'FakePad ' + index) {
  return {
    index, id, connected: true,
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    axes: [0, 0, 0, 0]
  };
}
const press = (pad, i) => { pad.buttons[i].pressed = true; pad.buttons[i].value = 1; };
const releaseAll = pad => pad.buttons.forEach((_, i) => {
  pad.buttons[i].pressed = false; pad.buttons[i].value = 0;
});

function setup({ preset = null, keepStore = false } = {}) {
  pads = []; rafQueue.clear();
  if (!keepStore) store.clear();
  if (preset) store.set('sprite-n-run-v8-settings', JSON.stringify(preset));
  const stage = new El(); const layer = new El(); const panel = new El();
  const controls = createControls({ stage, layer, pollMs: 0, onPause: () => {} });
  const read = (count = 4) => {
    const inputs = Array.from({ length: count }, () => blankPlayerInput());
    controls.readInputs(inputs);
    return inputs;
  };
  const connect = pad => { pads[pad.index] = pad; controls.pollGamepads(); };
  const disconnect = pad => { delete pads[pad.index]; controls.pollGamepads(); controls.pollGamepads(); };
  return { controls, panel, read, connect, disconnect, done: () => controls.destroy() };
}

console.log('CONTROLLER_TYPES: Labels, Positionen, Menue-Indizes');
{
  eq(CONTROLLER_TYPE_IDS, ['switch', 'xbox', 'playstation', 'generic'],
    'vier Typen');
  eq(CONTROLLER_TYPE_OPTIONS, ['auto', 'switch', 'xbox', 'playstation', 'generic'],
    'Auswahl inkl. auto');
  const sw = CONTROLLER_TYPES.switch, xb = CONTROLLER_TYPES.xbox;
  const ps = CONTROLLER_TYPES.playstation, gn = CONTROLLER_TYPES.generic;
  eq([sw.name, xb.name, ps.name, gn.name],
    ['Nintendo Switch', 'Xbox', 'PlayStation (DualSense)', 'Generischer Controller'],
    'deutsche Namen');
  // Face-Buttons pro Index (0 unten, 1 rechts, 2 links, 3 oben).
  eq([0, 1, 2, 3].map(i => sw.names[i]), ['B', 'A', 'Y', 'X'],
    'Switch Face: B unten, A rechts, Y links, X oben');
  eq([0, 1, 2, 3].map(i => xb.names[i]), ['A', 'B', 'X', 'Y'],
    'Xbox Face: A unten, B rechts, X links, Y oben');
  eq([0, 1, 2, 3].map(i => ps.names[i]),
    ['Kreuz', 'Kreis', 'Quadrat', 'Dreieck'],
    'PS Face: Kreuz unten, Kreis rechts, Quadrat links, Dreieck oben');
  eq([0, 1, 2, 3].map(i => ps.shortLabels[i]), ['✕', '○', '□', '△'],
    'PS Symbole ✕○□△');
  eq([sw.labels[0], sw.labels[1], xb.labels[0], xb.labels[1], ps.labels[0], ps.labels[1]],
    ['B (unten)', 'A (rechts)', 'A (unten)', 'B (rechts)',
     'Kreuz ✕ (unten)', 'Kreis ○ (rechts)'],
    'lange Labels mit Position');
  eq([4, 5, 6, 7, 8, 9].map(i => sw.names[i]),
    ['L', 'R', 'ZL', 'ZR', 'Minus', 'Plus'], 'Switch Bumper/Trigger/Menue');
  eq([4, 5, 6, 7, 8, 9].map(i => xb.names[i]),
    ['LB', 'RB', 'LT', 'RT', 'View', 'Menu'], 'Xbox Bumper/Trigger/Menue');
  eq([4, 5, 6, 7, 8, 9].map(i => ps.names[i]),
    ['L1', 'R1', 'L2', 'R2', 'Create', 'Options'], 'PS Bumper/Trigger/Menue');
  eq([gn.labels[0], gn.labels[1], gn.names[6]],
    ['Button 0 (unten)', 'Button 1 (rechts)', 'Trigger links'],
    'Generisch: Positions-Namen');
  for (const def of [sw, xb, ps, gn]) {
    ok([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
      .every(i => def.labels[i] && def.names[i] && def.shortLabels[i]),
      `${def.id}: Labels/Namen/Kurzlabels fuer alle Indizes 0-15`);
    eq(def.faceButtons, { bottom: 0, right: 1, left: 2, top: 3 },
      `${def.id}: Face-Positionen unten/rechts/links/oben`);
  }
  // Jump + Menue (Leon-Korrektur).
  eq([sw.jumpButton, xb.jumpButton, ps.jumpButton, gn.jumpButton], [0, 0, 0, 0],
    'Jump = Index 0 auf allen Typen (B/A/Kreuz unten)');
  eq([sw.confirmButton, sw.backButton], [1, 0],
    'Switch Menue: A rechts bestaetigen, B unten zurueck');
  eq([xb.confirmButton, xb.backButton], [0, 1],
    'Xbox Menue: A unten bestaetigen, B rechts zurueck');
  eq([ps.confirmButton, ps.backButton], [0, 1],
    'PS Menue: Kreuz bestaetigen, Kreis zurueck');
  // Stick-Positionen.
  ok(sw.stickLayout === 'asymmetric' && xb.stickLayout === 'asymmetric' &&
     gn.stickLayout === 'asymmetric' && ps.stickLayout === 'symmetric',
    'Stick-Layout: Switch/Xbox/Generisch versetzt, PS symmetrisch');
  ok(sw.layout.sticks.left.y < sw.layout.sticks.right.y &&
     xb.layout.sticks.left.y < xb.layout.sticks.right.y,
    'Switch/Xbox: linker Stick oben, rechter unten');
  ok(ps.layout.sticks.left.y === ps.layout.sticks.right.y &&
     ps.layout.sticks.left.x < 50 && ps.layout.sticks.right.x > 50,
    'PS: Sticks symmetrisch unten nebeneinander');
  ok(ps.touchpad === true && ps.layout.touchpad.x === 50 &&
     !sw.touchpad && !xb.touchpad,
    'PS Touchpad in der Mitte, sonst keins');
  eq(padButtonLabel('playstation', 0), 'Kreuz ✕ (unten)', 'padButtonLabel PS Kreuz');
  eq(padButtonLabel('playstation', 2, 'name'), 'Quadrat', 'padButtonLabel Name');
  eq(padButtonLabel('xbox', 5, 'short'), 'RB', 'padButtonLabel kurz');
  eq(padButtonLabel('switch', 0), 'B (unten)', 'padButtonLabel Switch B');
  eq(padButtonLabel('unbekannt', 0), 'B (unten)', 'padButtonLabel Fallback Switch');
  eq(padButtonLabel('xbox', 99), 'Button 99', 'padButtonLabel unbekannter Index');
}

console.log('detectControllerType: typische IDs, robust');
{
  const cases = [
    ['Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', 'switch'],
    ['Nintendo Switch Pro Controller', 'switch'],
    ['Joy-Con (L) (STANDARD GAMEPAD Vendor: 057e Product: 2006)', 'switch'],
    ['Joy-Con (R)', 'switch'],
    ['057e-2009-Pro Controller', 'switch'],
    ['Xbox 360 Controller (XInput STANDARD GAMEPAD Vendor: 045e Product: 028e)', 'xbox'],
    ['Xbox One S Controller', 'xbox'],
    ['Xbox Wireless Controller', 'xbox'],
    ['Microsoft X-Box One pad', 'xbox'],
    ['045e-02ea-Xbox One S Controller', 'xbox'],
    ['DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', 'playstation'],
    ['Sony DualSense', 'playstation'],
    ['DUALSHOCK 4 Wireless Controller', 'playstation'],
    ['Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', 'playstation'],
    ['Wireless Controller', 'playstation'],
    ['054c-0ce6-DualSense Wireless Controller', 'playstation'],
    ['PlayStation DualShock', 'playstation'],
    ['FakePad 0', 'generic'],
    ['8BitDo Pro 2', 'generic'],
    ['', 'generic'],
    ['   ', 'generic'],
    [null, 'generic'],
    [undefined, 'generic'],
    [42, 'generic'],
    [{}, 'generic']
  ];
  for (const [id, want] of cases) {
    eq(detectControllerType(id), want, `detect ${JSON.stringify(id)} -> ${want}`);
  }
}

console.log('defaultPadMapFor: physisch identisch, Jump Index 0');
{
  const expected = {
    0: 'jump', 1: 'shield', 2: ['run', 'item'], 3: 'action', 4: 'pushToTalk',
    5: 'longJump',
    6: 'pound', 7: 'push', 8: 'mapPreview', 9: 'pause',
    'combo:2+0+5': 'longJump',
    rstickLeft: 'lookLeft', rstickRight: 'lookRight',
    rstickUp: 'lookUp', rstickDown: 'lookDown'
  };
  for (const type of CONTROLLER_TYPE_IDS) {
    eq(defaultPadMapFor(type), expected,
      `${type}: Jump 0, Sprint+Item 2, Aktion 3, Pound 6, Push 7, Pause 9, Combo 2+0+5, R-Stick schauen`);
  }
  eq(defaultPadMapFor('auto'), expected, 'auto -> gleiches Preset');
  eq(defaultPadMapFor('quatsch'), expected, 'unbekannt -> gleiches Preset');
  eq(DEFAULT_PAD_MAP, expected, 'DEFAULT_PAD_MAP = korrigierter Standard (B-Sprung) + L Push-to-Talk');
  ok(DEFAULT_PAD_MAP[1] === 'shield',
    'Index 1 (Switch A / Xbox B / PS Kreis) = Schild/Ausweichen (V17), Menue-Bestaetigen bleibt');
  const copy = defaultPadMapFor('xbox');
  copy[2].push('pause'); copy[0] = 'run';
  eq(defaultPadMapFor('xbox'), expected, 'Preset-Kopien sind tief');
  eq(defaultPadMapType(expected), 'switch', 'Default-Map erkannt');
  eq(defaultPadMapType({ ...expected, 4: 'lookLeft' }), null,
    'Map mit Zusatz-Bind = eigene Belegung');
  eq(defaultPadMapType({ ...expected, 'combo:2+0+5': null }), null,
    'Map mit geloeschter Combo = eigene Belegung');
  eq(defaultPadMapType({
    1: 'jump', 2: ['run', 'item'], 3: 'action', 6: 'pound', 7: 'push',
    9: 'pause', 'combo:2+1+5': 'longJump', rstickLeft: 'lookLeft',
    rstickRight: 'lookRight', rstickUp: 'lookUp', rstickDown: 'lookDown'
  }), 'switch', 'alte Teil-E-Default (A-Sprung) zaehlt als Default (Migration)');
  eq(defaultPadMapType(null), null, 'null-Map = keine Default');
  const p1 = defaultPlayerMapping(0);
  eq([p1.controllerType, p1.detectedControllerType], ['auto', null],
    'frischer Spieler: Typ auto, nichts erkannt');
  eq(p1.padMap, expected, 'frischer Spieler: B-Sprung-Preset + Push-to-Talk');
}

console.log('Runtime: Jump/Sprint/Combo auf Switch, Xbox, PS gleich');
{
  const s = setup();
  const pad = makePad(0, 'Pro Controller (Vendor: 057e)');
  s.connect(pad);
  eq(s.controls.getControllerType(0), 'auto', 'Auswahl bleibt auto');
  eq(s.controls.getEffectiveControllerType(0), 'switch', 'Switch erkannt');
  press(pad, 0); // B unten
  let input = s.read()[0];
  ok(input.jump && input.jumpPressed, 'Switch B (0) = Springen');
  releaseAll(pad); s.read();
  press(pad, 1); // A rechts = Menue-Bestaetigen, kein Spiel-Move
  input = s.read()[0];
  ok(!input.jump && !input.run && !input.item, 'Switch A (1) loest keinen Spiel-Move aus');
  releaseAll(pad); s.read();
  press(pad, 2); // Y
  input = s.read()[0];
  ok(input.run && input.item, 'Switch Y (2) = Sprint + Item');
  press(pad, 0); press(pad, 5); // + B + R
  input = s.read()[0];
  ok(input.longJump && input.longJumpPressed, 'Switch Y+B+R = Weitsprung');
  releaseAll(pad); s.read();
  press(pad, 6);
  ok(s.read()[0].pound, 'Switch ZL (6) = Stampfattacke');
  releaseAll(pad); s.read();
  press(pad, 7);
  ok(s.read()[0].push, 'Switch ZR (7) = Schubsen/Schild');
  releaseAll(pad); s.read();
  s.done();

  for (const [id, type, jumpName, sprintName] of [
    ['Xbox Wireless Controller', 'xbox', 'A', 'X'],
    ['DualSense Wireless Controller (Vendor: 054c)', 'playstation', 'Kreuz', 'Quadrat']
  ]) {
    const t = setup();
    const p = makePad(0, id);
    t.connect(p);
    eq(t.controls.getEffectiveControllerType(0), type, `${type} automatisch erkannt`);
    eq(t.controls.getDetectedControllerType(0), type, `${type} detected`);
    press(p, 0);
    ok(t.read()[0].jump, `${type} ${jumpName} (0) = Springen`);
    releaseAll(p); t.read();
    press(p, 1); // B / Kreis = Menue-Zurueck
    const inp = t.read()[0];
    ok(!inp.jump && !inp.run, `${type} Index 1 (Zurueck) kein Spiel-Move`);
    releaseAll(p); t.read();
    press(p, 2); press(p, 0); press(p, 5);
    const combo = t.read()[0];
    ok(combo.run && combo.item && combo.jump && combo.longJump,
      `${type} ${sprintName}+${jumpName}+Bumper = Sprint/Item/Sprung/Weitsprung`);
    releaseAll(p); t.read();
    press(p, 6);
    ok(t.read()[0].pound, `${type} Trigger links (6) = Stampfattacke`);
    releaseAll(p); t.read();
    press(p, 7);
    ok(t.read()[0].push, `${type} Trigger rechts (7) = Schubsen/Schild`);
    releaseAll(p); t.read();
    t.done();
  }
}

console.log('Manueller Typwechsel + Persistenz, pro Spieler');
{
  const s = setup();
  eq(s.controls.getControllerType(0), 'auto', 'Start: auto');
  eq(s.controls.getEffectiveControllerType(0), 'switch',
    'auto ohne Pad: Switch-Fallback');
  eq(s.controls.setControllerType(0, 'playstation'), 'playstation',
    'manuell PlayStation -> effektiv playstation');
  eq(s.controls.getControllerType(0), 'playstation', 'Auswahl gespeichert (API)');
  eq(s.controls.getPlayerMapping(0).padMap, defaultPadMapFor('playstation'),
    'Default-Map folgt dem Typ (Indizes gleich)');
  eq(s.controls.setControllerType(1, 'xbox'), 'xbox', 'P2 manuell Xbox');
  eq(s.controls.getControllerType(0), 'playstation', 'P1 unveraendert');
  eq(s.controls.getControllerType(2), 'auto', 'P3 bleibt auto');
  ok(s.controls.setControllerType(0, 'quatsch') === null &&
     s.controls.setControllerType(9, 'xbox') === null &&
     s.controls.getControllerType(9) === null &&
     s.controls.getEffectiveControllerType(9) === null,
    'ungueltiger Typ/Spieler abgelehnt');
  eq(s.controls.getControllerType(0), 'playstation',
    'abgelehnter Wechsel aendert nichts');
  s.controls.save();
  const reloaded = loadSettings();
  eq([reloaded.players[0].controllerType, reloaded.players[1].controllerType,
      reloaded.players[2].controllerType],
    ['playstation', 'xbox', 'auto'], 'Persistenz: Typen pro Spieler');
  eq(reloaded.players[0].padMap, defaultPadMapFor('playstation'),
    'Persistenz: PS-Map ohne injizierte Fremd-Defaults');
  ok(reloaded.players[0].padMap[1] === 'shield' &&
     reloaded.players[0].padMap['combo:2+1+5'] === undefined,
    'Persistenz: A = Schild (V17), keine alte A-Sprung-Combo');
  s.done();
  // Neuer Lauf mit gespeichertem Stand: Auswahl + Labels bleiben.
  const t = setup({ keepStore: true });
  eq(t.controls.getControllerType(0), 'playstation', 'Reload: Auswahl PS');
  eq(t.controls.getEffectiveControllerType(0), 'playstation', 'Reload: effektiv PS');
  const viz = t.controls.getInputVizState(0);
  eq(viz.buttonLabels[0], 'Kreuz ✕ (unten)', 'Reload: Viz-Label Kreuz');
  t.done();
}

console.log('Eigene Belegung wird beim Typwechsel nicht ueberschrieben');
{
  const s = setup();
  s.controls.setPlayerMapping(0, { padMap: { 4: 'lookLeft', 0: 'jump' } });
  ok(s.controls.hasCustomPadMap(0) === true, 'Zusatz-Bind = eigene Belegung');
  eq(s.controls.setControllerType(0, 'xbox'), 'xbox', 'Typwechsel zu Xbox');
  const map = s.controls.getPlayerMapping(0).padMap;
  ok(map[4] === 'lookLeft' && map[0] === 'jump' &&
     map['combo:2+0+5'] === 'longJump',
    'eigene Belegung bleibt exakt erhalten');
  eq(s.controls.setControllerType(0, 'playstation'), 'playstation',
    'Typwechsel zu PS');
  ok(s.controls.getPlayerMapping(0).padMap[4] === 'lookLeft',
    'eigene Belegung auch bei PS erhalten');
  s.controls.save();
  const reloaded = loadSettings();
  ok(reloaded.players[0].padMap[4] === 'lookLeft' &&
     reloaded.players[0].controllerType === 'playstation',
    'Persistenz: eigene Belegung + Typ');
  // Explizites Preset ueberschreibt.
  ok(s.controls.applyControllerPreset(0, 'switch') === true,
    'applyControllerPreset switch ok');
  eq(s.controls.getPlayerMapping(0).padMap, defaultPadMapFor('switch'),
    'Preset ersetzt eigene Belegung');
  eq(s.controls.getControllerType(0), 'switch', 'Preset setzt manuellen Typ');
  ok(s.controls.hasCustomPadMap(0) === false, 'Preset = keine eigene Belegung');
  ok(s.controls.applyControllerPreset(0, 'auto') === false &&
     s.controls.applyControllerPreset(9, 'xbox') === false,
    'Preset mit auto/ungueltig abgelehnt');
  s.done();
}

console.log('Auto-Erkennung: Wechsel, unbekannt, manuell gewinnt');
{
  const s = setup();
  const xboxPad = makePad(0, 'Xbox One S Controller');
  s.connect(xboxPad);
  eq(s.controls.getEffectiveControllerType(0), 'xbox', 'Xbox-Pad -> Xbox');
  eq(s.controls.getPlayerMapping(0).detectedControllerType, 'xbox',
    'erkannter Typ gespeichert');
  s.disconnect(xboxPad);
  eq(s.controls.getEffectiveControllerType(0), 'xbox',
    'nach Trennen: letzter erkannter Typ bleibt');
  const switchPad = makePad(0, 'Joy-Con (R) (Vendor: 057e)');
  s.connect(switchPad);
  eq(s.controls.getEffectiveControllerType(0), 'switch',
    'Switch-Pad -> zurueck zu Switch');
  s.disconnect(switchPad);
  const genericPad = makePad(0, 'FakePad 0');
  s.connect(genericPad);
  eq(s.controls.getEffectiveControllerType(0), 'switch',
    'unbekanntes Pad: kein Flip, Switch-Fallback/letzter Typ');
  eq(s.controls.getDetectedControllerType(0), 'generic',
    'unbekanntes Pad: detected = generic');
  // Manuell gewinnt gegen Erkennung.
  eq(s.controls.setControllerType(0, 'playstation'), 'playstation',
    'manuell PS trotz generischem Pad');
  s.disconnect(genericPad);
  s.connect(makePad(0, 'Xbox Wireless Controller'));
  eq(s.controls.getEffectiveControllerType(0), 'playstation',
    'manuell PS gewinnt gegen Xbox-Pad');
  eq(s.controls.getDetectedControllerType(0), 'xbox',
    'Erkennung laeuft trotzdem mit');
  eq(s.controls.setControllerType(0, 'auto'), 'xbox',
    'zurueck auf Auto: Xbox-Pad zaehlt sofort');
  s.done();
}

console.log('Migration: alte A-Sprung-Default -> B, eigene alte Map bleibt');
{
  store.clear();
  store.set('sprite-n-run-v8-settings', JSON.stringify({
    version: 4,
    players: [{
      devices: ['touch', 'keyboard-left', 'gamepad-0'],
      padMap: {
        1: 'jump', 2: ['run', 'item'], 3: 'action', 6: 'pound', 7: 'push',
        9: 'pause', 'combo:2+1+5': 'longJump', rstickLeft: 'lookLeft',
        rstickRight: 'lookRight', rstickUp: 'lookUp', rstickDown: 'lookDown'
      }
    }, {
      devices: ['keyboard-right', 'gamepad-1'],
      padMap: { 1: 'jump', 4: 'lookLeft' } // eigene Belegung mit A-Sprung
    }]
  }));
  const migrated = loadSettings();
  eq(migrated.players[0].padMap, defaultPadMapFor('switch'),
    'unberuehrte Teil-E-Default migriert auf B-Sprung (0, Combo 2+0+5)');
  ok(migrated.players[1].padMap[1] === 'jump' &&
     migrated.players[1].padMap[4] === 'lookLeft' &&
     migrated.players[1].padMap[0] === undefined,
    'eigene Belegung mit A-Sprung bleibt exakt (kein Zwangs-Remap)');
  eq([migrated.players[0].controllerType, migrated.players[0].detectedControllerType],
    ['auto', null], 'alter Save: Typ startet auto');
  // Alte eigene Map mit geloeschter Combo: kein B-Sprung/Combo-Inject.
  store.set('sprite-n-run-v8-settings', JSON.stringify({
    version: 4,
    players: [{
      padMap: {
        1: 'jump', 2: ['run', 'item'], 3: 'action', 6: 'pound', 7: 'push',
        9: 'pause', 'combo:2+1+5': null, rstickLeft: 'lookLeft',
        rstickRight: 'lookRight', rstickUp: 'lookUp', rstickDown: 'lookDown'
      }
    }]
  }));
  const deleted = loadSettings();
  ok(deleted.players[0].padMap[1] === 'jump' &&
     deleted.players[0].padMap[0] === undefined &&
     deleted.players[0].padMap['combo:2+1+5'] === null &&
     deleted.players[0].padMap['combo:2+0+5'] === undefined,
    'alte Map mit geloeschter Combo: nichts injiziert/wiederbelebt');
  store.clear();
}

console.log('Viz-State: Typ + Labels + Stick-Layout');
{
  const s = setup();
  const pad = makePad(0, 'DualSense Wireless Controller (Vendor: 054c)');
  s.connect(pad);
  press(pad, 0); press(pad, 2);
  pad.axes = [0.5, 0, -0.9, 0.2];
  s.read();
  const viz = s.controls.getInputVizState(0);
  eq(viz.controllerType, 'playstation', 'Viz-Typ playstation');
  eq(viz.controllerTypeSelection, 'auto', 'Viz-Auswahl auto');
  eq(viz.detectedControllerType, 'playstation', 'Viz-erkannt playstation');
  eq(viz.controllerTypeName, 'PlayStation (DualSense)', 'Viz-Typname');
  eq([viz.buttonLabels[0], viz.buttonLabels[2], viz.buttonNames[0],
      viz.buttonShortLabels[0], viz.buttonShortLabels[3]],
    ['Kreuz ✕ (unten)', 'Quadrat □ (links)', 'Kreuz', '✕', '△'],
    'Viz-Labels PS');
  eq(viz.stickLayout, 'symmetric', 'Viz-Stick-Layout symmetrisch');
  ok(viz.stickPositions.left.y === viz.stickPositions.right.y,
    'Viz-Stick-Positionen gleiche Hoehe');
  eq([viz.backButton, viz.confirmButton], [1, 0], 'Viz-Menue Kreis/Kreuz');
  ok(viz.buttons[0] && viz.buttons[2] && viz.actions.jump && viz.actions.run,
    'Viz-Buttons/Aktionen wie bisher');
  eq(viz.gamepadId, pad.id, 'Viz-Gamepad-ID');
  releaseAll(pad); pad.axes = [0, 0, 0, 0]; s.read();
  eq(s.controls.setControllerType(0, 'switch'), 'switch', 'manuell Switch');
  const vizSw = s.controls.getInputVizState(0);
  eq([vizSw.controllerType, vizSw.buttonLabels[0], vizSw.buttonLabels[1],
      vizSw.stickLayout, vizSw.backButton, vizSw.confirmButton],
    ['switch', 'B (unten)', 'A (rechts)', 'asymmetric', 0, 1],
    'Viz Switch: B unten, A rechts, versetzt, Menue B/A');
  eq(s.controls.setControllerType(0, 'generic'), 'generic', 'manuell Generisch');
  const vizGn = s.controls.getInputVizState(0);
  eq([vizGn.controllerType, vizGn.buttonLabels[0]],
    ['generic', 'Button 0 (unten)'], 'Viz Generisch: Positions-Label');
  const info = s.controls.getControllerTypeInfo(0);
  eq([info.selection, info.effective, info.detected, info.customized],
    ['generic', 'generic', 'playstation', false], 'getControllerTypeInfo');
  ok(s.controls.getInputVizState(9) === null, 'Viz ungueltiger Spieler null');
  s.done();
}

console.log('Editor: Typ-Umschalter, Tabelle + Zeichnung pro Typ');
{
  const s = setup();
  const pad = makePad(0, 'Xbox Wireless Controller');
  s.connect(pad);
  s.controls.openEditor(s.panel, () => {});
  flushRaf();
  const rows = () => s.panel.querySelector('#edMapping').children;
  const rowFor = id => rows().find(r => r.dataset.action === id);
  const padCellText = id => rowFor(id).children[2].children[0].textContent;
  const vizEl = s.panel.querySelector('#edInputViz');
  const vizBtn = i => vizEl.children.find(c => c.dataset.vizButton === String(i));
  const typeBtn = option => s.panel.querySelector('#edControllerType').children
    .find(c => c.dataset.controllerTypeOption === option);
  ok(typeBtn('auto') && typeBtn('switch') && typeBtn('xbox') &&
     typeBtn('playstation') && typeBtn('generic'),
    'Typ-Umschalter mit Auto/Switch/Xbox/PlayStation/Generisch');
  // Auto + Xbox-Pad: Tabelle und Zeichnung Xbox.
  ok(padCellText('jump').includes('A (unten)'),
    'Auto/Xbox: Springen = A (unten) in der Tabelle', padCellText('jump'));
  ok(padCellText('longJump').includes('X + A + RB (Kombination)'),
    'Auto/Xbox: Combo X + A + RB', padCellText('longJump'));
  ok(padCellText('run').includes('X (links)'),
    'Auto/Xbox: Rennen = X (links)', padCellText('run'));
  eq(vizEl.dataset.controllerType, 'xbox', 'Zeichnung: Xbox');
  eq([vizBtn(0).textContent, vizBtn(1).textContent,
      vizBtn(2).textContent, vizBtn(3).textContent],
    ['A', 'B', 'X', 'Y'], 'Zeichnung Xbox Face-Labels');
  ok(parseFloat(vizBtn(0).style.top) > parseFloat(vizBtn(3).style.top) &&
     parseFloat(vizBtn(1).style.left) > parseFloat(vizBtn(2).style.left),
    'Zeichnung Xbox: A unten, B rechts, X links, Y oben');
  eq([vizBtn(4).textContent, vizBtn(5).textContent,
      vizBtn(6).textContent, vizBtn(7).textContent,
      vizBtn(8).textContent, vizBtn(9).textContent],
    ['LB', 'RB', 'LT', 'RT', 'View', 'Menu'], 'Zeichnung Xbox Bumper/Trigger/Menue');
  const stickBox = side => vizEl.children.find(c => c.dataset.vizStick === side);
  ok(parseFloat(stickBox('left').style.top) <
     parseFloat(stickBox('right').style.top),
    'Zeichnung Xbox: Sticks versetzt');
  ok(!vizEl.children.some(c => c.dataset.vizTouchpad),
    'Zeichnung Xbox: kein Touchpad');
  // PlayStation per Umschalter.
  typeBtn('playstation').click();
  flushRaf();
  eq(s.controls.getControllerType(0), 'playstation', 'Umschalter setzt PS');
  ok(padCellText('jump').includes('Kreuz'),
    'PS: Springen = Kreuz in der Tabelle (statt A/B)', padCellText('jump'));
  ok(padCellText('longJump').includes('Quadrat + Kreuz + R1 (Kombination)'),
    'PS: Combo Quadrat + Kreuz + R1', padCellText('longJump'));
  ok(padCellText('pound').includes('L2') && padCellText('push').includes('R2'),
    'PS: Pound L2, Push R2', padCellText('pound') + ' / ' + padCellText('push'));
  eq(vizEl.dataset.controllerType, 'playstation', 'Zeichnung: PlayStation');
  eq([vizBtn(0).textContent, vizBtn(1).textContent,
      vizBtn(2).textContent, vizBtn(3).textContent],
    ['✕', '○', '□', '△'], 'Zeichnung PS Symbole an den Positionen');
  ok(parseFloat(vizBtn(0).style.top) > parseFloat(vizBtn(3).style.top) &&
     parseFloat(vizBtn(1).style.left) > parseFloat(vizBtn(2).style.left),
    'Zeichnung PS: Kreuz unten, Kreis rechts, Quadrat links, Dreieck oben');
  eq([vizBtn(4).textContent, vizBtn(6).textContent,
      vizBtn(8).textContent, vizBtn(9).textContent],
    ['L1', 'L2', 'Create', 'Options'], 'Zeichnung PS Bumper/Trigger/Menue');
  ok(stickBox('left').style.top === stickBox('right').style.top &&
     parseFloat(stickBox('left').style.left) < 50 &&
     parseFloat(stickBox('right').style.left) > 50,
    'Zeichnung PS: Sticks symmetrisch unten');
  ok(vizEl.children.some(c => c.dataset.vizTouchpad === 'true' &&
     c.textContent === 'Touchpad'),
    'Zeichnung PS: Touchpad in der Mitte');
  // Live: Kreuz druecken leuchtet, Stick-Punkt folgt.
  press(pad, 0);
  pad.axes = [0.5, 0, 0, -0.9];
  flushRaf();
  ok(vizBtn(0).classList.contains('pressed') &&
     vizBtn(0).style.background.includes('#ff7a00') &&
     vizBtn(0).style.outline === 'none',
    'gedruecktes Kreuz leuchtet neon-orange, kein Outlining');
  const dot = stickBox('left').children[0];
  eq(dot.style.left, '70%', 'Stick-Punkt folgt linker Achse live');
  ok(s.panel.querySelector('#edStickValues').textContent
      .includes('PlayStation'),
    'Live-Test nennt den Controller-Typ',
    s.panel.querySelector('#edStickValues').textContent);
  releaseAll(pad); pad.axes = [0, 0, 0, 0]; flushRaf();
  // Switch per Umschalter: B-Sprung.
  typeBtn('switch').click();
  flushRaf();
  ok(padCellText('jump').includes('B (unten)'),
    'Switch: Springen = B (unten)', padCellText('jump'));
  ok(padCellText('longJump').includes('Y + B + R (Kombination)'),
    'Switch: Combo Y + B + R', padCellText('longJump'));
  eq([vizBtn(0).textContent, vizBtn(1).textContent,
      vizBtn(2).textContent, vizBtn(3).textContent,
      vizBtn(6).textContent, vizBtn(7).textContent],
    ['B', 'A', 'Y', 'X', 'ZL', 'ZR'], 'Zeichnung Switch Labels');
  // Zurueck auf Auto: Xbox-Pad wird wieder erkannt.
  typeBtn('auto').click();
  flushRaf();
  eq(s.controls.getEffectiveControllerType(0), 'xbox',
    'Auto im Editor: Xbox-Pad wieder aktiv');
  ok(padCellText('jump').includes('A (unten)'),
    'Auto im Editor: Tabelle wieder Xbox', padCellText('jump'));
  // Spielerwechsel: Umschalter folgt dem Spieler-Tab.
  const tabs = s.panel.querySelector('#edPlayerTabs').children;
  tabs[1].click();
  flushRaf();
  eq(s.panel.querySelector('#edControllerType').dataset.controllerTypeSelection,
    'auto', 'P2-Tab: eigene Typ-Auswahl (auto)');
  typeBtn('playstation').click();
  eq(s.controls.getControllerType(1), 'playstation', 'P2 manuell PS');
  eq(s.controls.getControllerType(0), 'auto', 'P1 bleibt auto');
  tabs[0].click();
  flushRaf();
  s.panel.querySelector('.editor-close').click();
  s.done();
}

console.log(`V11 PADTYPES OK (${n} assertions)`);
process.exitCode = 0;
