// V11 Teil E: Switch-Controller-Standard, Combo-Binds (Weitsprung),
// rechter Stick = Schauen (dominante Achse), Deadzone/Kalibrierung pro
// Spieler/Stick, Input-Visualisierung (State + Editor-Panel), Migration
// (alte Saves bleiben). Fake DOM/storage wie tests/v11-controls.mjs.
// Run: node tests/v11-switch.mjs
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
  createControls, loadSettings, actionsOf, duplicateActions,
  ACTIONS, KEY_ACTIONS,
  DEFAULT_TOUCH_MAP, DEFAULT_PAD_MAP, DEFAULT_KEY_MAP_LEFT,
  DEFAULT_KEY_MAP_RIGHT, DEFAULT_ALLOW_MULTI, DEFAULT_DEADZONE,
  defaultPlayerMapping, blankPlayerInput,
  comboInput, comboParts, isComboInput,
  applyDeadzone, processStickAxis, dominantLookDirection,
  getInputVizState: moduleViz
} = C;

let n = 0;
const ok = (c, m, extra = '') => { assert.ok(c, m + ' ' + extra); n++; console.log('  ok  ', m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m,
  `got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);
const near = (a, b, m) => ok(Math.abs(a - b) < 1e-9, m, `got ${a} want ${b}`);

function makePad(index) {
  return {
    index, id: 'FakePad ' + index, connected: true,
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    axes: [0, 0, 0, 0]
  };
}
const press = (pad, i) => { pad.buttons[i].pressed = true; pad.buttons[i].value = 1; };
const releaseBtn = (pad, i) => { pad.buttons[i].pressed = false; pad.buttons[i].value = 0; };
const releaseAll = pad => pad.buttons.forEach((_, i) => releaseBtn(pad, i));

function setup({ preset = null } = {}) {
  pads = []; store.clear(); rafQueue.clear();
  if (preset) store.set('sprite-n-run-v8-settings', JSON.stringify(preset));
  const stage = new El(); const layer = new El(); const panel = new El();
  let pauses = 0;
  const controls = createControls({
    stage, layer, pollMs: 0, onPause: () => pauses++
  });
  const read = (count = 4) => {
    const inputs = Array.from({ length: count }, () => blankPlayerInput());
    controls.readInputs(inputs);
    return inputs;
  };
  const key = (code, down = true) =>
    window.dispatch(down ? 'keydown' : 'keyup', { code });
  const connect = pad => { pads[pad.index] = pad; controls.pollGamepads(); };
  return {
    controls, panel, read, key, connect,
    pauses: () => pauses, done: () => controls.destroy()
  };
}

console.log('Switch-Defaults exakt (frisch)');
{
  ok(ACTIONS.some(a => a.id === 'longJump' && a.name === 'Weitsprung'),
    'longJump (Weitsprung) in ACTIONS');
  ok(ACTIONS.some(a => a.id === 'lookUp') && ACTIONS.some(a => a.id === 'lookDown'),
    'lookUp/lookDown in ACTIONS');
  ok(KEY_ACTIONS.length === 18, '18 Tastatur-Aktionen (V17 Schild) (+Map Preview)');
  eq(DEFAULT_PAD_MAP, {
    0: 'jump', 1: 'shield', 2: ['run', 'item'], 3: 'action', 4: 'pushToTalk',
    5: 'longJump',
    6: 'pound', 7: 'push', 8: 'mapPreview', 9: 'pause',
    'combo:2+0+5': 'longJump',
    rstickLeft: 'lookLeft', rstickRight: 'lookRight',
    rstickUp: 'lookUp', rstickDown: 'lookDown'
  }, 'Pad-Default exakt: B jump, Y run+item, X action, ZL pound, ZR push, Plus pause, Combo Y+B+R, R-Stick schauen');
  ok(DEFAULT_PAD_MAP[1] === 'shield' && DEFAULT_PAD_MAP[4] === 'pushToTalk' &&
     DEFAULT_PAD_MAP[5] === 'longJump' && DEFAULT_PAD_MAP[8] === 'mapPreview',
    'A = Schild (V17, getrennt von Sprung B), Minus = Map Preview, L = Push-to-Talk, R = Weitsprung');
  ok(DEFAULT_ALLOW_MULTI.pad.run === true && DEFAULT_ALLOW_MULTI.pad.item === true,
    'Mehrfach-Kaestchen fuer Sprint+Item (Y-Doppelbelegung) aktiv');
  ok(!DEFAULT_ALLOW_MULTI.pad.push && !DEFAULT_ALLOW_MULTI.pad.pound,
    'Push/Pound jetzt Einzelbelegung (ZR/ZL), Kaestchen aus');
  ok(duplicateActions(DEFAULT_PAD_MAP, DEFAULT_ALLOW_MULTI.pad).size === 0 &&
     duplicateActions(DEFAULT_KEY_MAP_LEFT, DEFAULT_ALLOW_MULTI.key).size === 0 &&
     duplicateActions(DEFAULT_KEY_MAP_RIGHT, DEFAULT_ALLOW_MULTI.key).size === 0 &&
     duplicateActions(DEFAULT_TOUCH_MAP, DEFAULT_ALLOW_MULTI.touch).size === 0,
    'keine unmarkierten Doppelbelegungen in den Defaults');
  eq(DEFAULT_KEY_MAP_LEFT['combo:ShiftLeft+Space+KeyR'], 'longJump',
    'Tastatur links: Combo Shift+Leertaste+R = Weitsprung');
  eq([DEFAULT_KEY_MAP_LEFT.KeyT, DEFAULT_KEY_MAP_LEFT.KeyB],
    ['lookUp', 'lookDown'], 'Tastatur links: T/B schauen hoch/runter (kollisionsfrei)');
  eq(DEFAULT_KEY_MAP_RIGHT['combo:ShiftRight+ArrowUp+KeyO'], 'longJump',
    'Tastatur rechts: Combo Shift+Pfeil hoch+O = Weitsprung');
  eq([DEFAULT_KEY_MAP_RIGHT.Semicolon, DEFAULT_KEY_MAP_RIGHT.Slash],
    ['lookUp', 'lookDown'], 'Tastatur rechts: ;// schauen hoch/runter');
  const leftCodes = new Set(Object.keys(DEFAULT_KEY_MAP_LEFT)
    .flatMap(k => comboParts(k) || [k]));
  ok(Object.keys(DEFAULT_KEY_MAP_RIGHT)
    .flatMap(k => comboParts(k) || [k]).every(c => !leftCodes.has(c)),
    'Tastatur-Haelften inkl. Combo-Teile ueberschneiden sich nicht');
  const blank = blankPlayerInput();
  ok(blank.lookUp === false && blank.lookDown === false &&
     blank.longJump === false && blank.longJumpPressed === false,
    'blankPlayerInput mit lookUp/lookDown/longJump/longJumpPressed=false');
  const p1 = defaultPlayerMapping(0), p2 = defaultPlayerMapping(1);
  eq(p1.sticks, {
    deadzone: { left: 0.15, right: 0.15 },
    calibration: { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } }
  }, 'Stick-Defaults: Deadzone 0,15 beidseitig, Kalibrierung 0');
  ok(DEFAULT_DEADZONE === 0.15, 'DEFAULT_DEADZONE = 0,15');
  p1.padMap[2].push('pause'); p1.sticks.deadzone.left = 0.4;
  ok(!actionsOf(DEFAULT_PAD_MAP[2]).includes('pause') &&
     !actionsOf(p2.padMap[2]).includes('pause') &&
     p2.sticks.deadzone.left === 0.15,
    'Default-Kopien sind tief (Y-Stapel + Sticks pro Spieler getrennt)');
  // Pure Helfer.
  eq(comboParts(comboInput([2, 1, 5])), ['2', '1', '5'], 'comboInput/comboParts');
  ok(isComboInput('combo:2+1+5') && !isComboInput('2'), 'isComboInput');
  ok(applyDeadzone(0.1, 0.15) === 0 && applyDeadzone(0.5, 0.15) === 0.5 &&
     applyDeadzone(-0.1, 0.15) === 0, 'applyDeadzone: klein ignoriert, gross durch');
  near(processStickAxis(0.72, 0.22, 0.15), 0.5, 'processStickAxis: Offset abgezogen');
  ok(dominantLookDirection(0.9, 0.6) === 'lookRight' &&
     dominantLookDirection(0.6, 0.9) === 'lookDown' &&
     dominantLookDirection(0.8, 0.8) === 'lookRight' &&
     dominantLookDirection(0.3, 0.1) === null,
    'dominantLookDirection: staerkste Achse, Gleichstand horizontal, Schwelle');
}

console.log('Runtime: Switch-Belegung am Fake-Pad');
{
  const s = setup();
  const pad = makePad(0);
  s.connect(pad);
  press(pad, 2); // Y
  let input = s.read()[0];
  ok(input.run && input.item && input.itemPressed && !input.action,
    'Y = Sprint + Item gleichzeitig (Doppelbelegung)');
  releaseAll(pad); s.read();
  press(pad, 0); // B
  input = s.read()[0];
  ok(input.jump && input.jumpPressed && !input.longJump, 'B = Springen (Leon-Korrektur)');
  releaseAll(pad); s.read();
  press(pad, 3); // X
  input = s.read()[0];
  ok(input.action && input.actionPressed && !input.item, 'X = Aktion (Waffe)');
  releaseAll(pad); s.read();
  press(pad, 6); // ZL
  input = s.read()[0];
  ok(input.pound && input.poundPressed && !input.push, 'ZL = Stampfattacke');
  releaseAll(pad); s.read();
  press(pad, 7); // ZR
  input = s.read()[0];
  ok(input.push && input.pushPressed && !input.pound, 'ZR = Schubsen/Schild');
  releaseAll(pad); s.read();
  press(pad, 5); // R allein = Weitsprung (V13.2, ein Knopf)
  input = s.read()[0];
  ok(input.longJump && input.longJumpPressed && !input.jump,
    'R allein = Weitsprung (keine Fingerakrobatik)');
  releaseAll(pad); s.read();
  press(pad, 1); press(pad, 4); press(pad, 8); // A/L/Minus
  input = s.read()[0];
  ok(!input.jump && !input.run && !input.item && !input.longJump &&
     !input.lookLeft && !input.lookRight,
    'A/L/Minus allein loesen keine Spiel-Aktion aus');
  releaseAll(pad); s.read();
  press(pad, 9); // Plus
  s.read();
  ok(s.pauses() === 1, 'Plus = Pause (einmal)');
  releaseAll(pad); s.read();
  s.done();
}

console.log('Combo Weitsprung: nur alle drei, Loslassen beendet');
{
  const s = setup();
  const pad = makePad(0);
  s.connect(pad);
  press(pad, 2); press(pad, 0); // Y+B ohne R
  let input = s.read()[0];
  ok(input.run && input.jump && !input.longJump && !input.longJumpPressed,
    'Y+B ohne R: kein Weitsprung');
  press(pad, 5); // + R
  input = s.read()[0];
  ok(input.longJump && input.longJumpPressed && input.run && input.item && input.jump,
    'Y+B+R: Weitsprung + Edge, Einzelbinds feuern weiter');
  input = s.read()[0];
  ok(input.longJump && !input.longJumpPressed, 'gehalten: Level ja, Edge nein');
  releaseBtn(pad, 5);
  input = s.read()[0];
  ok(!input.longJump, 'R losgelassen: Weitsprung sofort aus');
  press(pad, 5);
  input = s.read()[0];
  ok(input.longJump && input.longJumpPressed, 'R erneut: frischer Edge');
  releaseBtn(pad, 2);
  input = s.read()[0];
  ok(input.longJump, 'Y losgelassen: R allein haelt Weitsprung (V13.2)');
  releaseAll(pad); s.read();
  // Suppression: Combo gehalten + Release -> nichts haengt nach.
  press(pad, 2); press(pad, 0); press(pad, 5);
  ok(s.read()[0].longJump, 'Combo wieder aktiv');
  s.controls.releaseAllInputs('test');
  ok(!s.read()[0].longJump, 'nach Release: gehaltene Combo feuert nicht nach');
  releaseAll(pad); s.read();
  press(pad, 2); press(pad, 0); press(pad, 5);
  input = s.read()[0];
  ok(input.longJump && input.longJumpPressed, 'frische Combo nach Release wirkt');
  releaseAll(pad); s.read();

  // Tastatur-Combo P1 links + P2 rechts.
  s.key('ShiftLeft'); s.key('Space');
  input = s.read()[0];
  ok(input.run && input.jump && !input.longJump,
    'Shift+Leertaste ohne R: kein Weitsprung');
  s.key('KeyR');
  input = s.read()[0];
  ok(input.longJump && input.longJumpPressed,
    'Shift+Leertaste+R: Weitsprung per Tastatur');
  s.key('Space', false);
  ok(s.read()[0].longJump, 'Leertaste losgelassen: R allein haelt Weitsprung (V13.2)');
  s.key('ShiftLeft', false); s.key('KeyR', false); s.read();
  s.key('ShiftRight'); s.key('ArrowUp'); s.key('KeyO');
  const inputs = s.read();
  ok(inputs[1].longJump && inputs[1].longJumpPressed && !inputs[0].longJump,
    'P2-Combo Shift+Pfeil hoch+O nur bei P2');
  s.key('ShiftRight', false); s.key('ArrowUp', false); s.key('KeyO', false);
  s.done();
}

console.log('Schauen: rechter Stick, dominante Achse, keine Diagonal-Mischung');
{
  const s = setup();
  const pad = makePad(0);
  s.connect(pad);
  const look = (rx, ry) => {
    pad.axes = [0, 0, rx, ry];
    const i = s.read()[0];
    return [i.lookLeft, i.lookRight, i.lookUp, i.lookDown];
  };
  eq(look(0.9, 0.6), [false, true, false, false],
    'diagonal rechts-unten (x staerker): nur lookRight');
  eq(look(0.6, 0.9), [false, false, false, true],
    'diagonal rechts-unten (y staerker): nur lookDown');
  eq(look(-0.9, -0.2), [true, false, false, false], 'links: nur lookLeft');
  eq(look(0.2, -0.9), [false, false, true, false], 'oben: nur lookUp');
  eq(look(0.8, 0.8), [false, true, false, false],
    'Gleichstand diagonal: deterministisch horizontal');
  eq(look(0.3, 0.1), [false, false, false, false],
    'kleine Auslenkung unter Schwelle: kein Schauen');
  // Linker Stick Bewegung + rechter Stick Schauen mischen nicht.
  pad.axes = [-0.9, 0, 0, 0.9];
  let input = s.read()[0];
  ok(input.left && input.run && input.lookDown && !input.right &&
     !input.lookLeft && !input.lookRight,
    'links laufen + rechts runter schauen, keine Mischung');
  pad.axes = [0, 0, 0, 0]; s.read();
  // Tastatur-Schauen 4 Richtungen.
  s.key('KeyT'); ok(s.read()[0].lookUp, 'T = nach oben schauen (P1)');
  s.key('KeyT', false); s.key('KeyB');
  ok(s.read()[0].lookDown, 'B = nach unten schauen (P1)');
  s.key('KeyB', false); s.key('Semicolon');
  ok(s.read()[1].lookUp, '; = nach oben schauen (P2)');
  s.key('Semicolon', false); s.key('Slash');
  ok(s.read()[1].lookDown, '/ = nach unten schauen (P2)');
  s.key('Slash', false);
  s.done();
}

console.log('Deadzone: Regler pro Stick/Spieler wirkt + Persistenz');
{
  const s = setup();
  const pad = makePad(0);
  s.connect(pad);
  eq([s.controls.getDeadzone(0, 'left'), s.controls.getDeadzone(0, 'right')],
    [0.15, 0.15], 'Standard-Deadzone 0,15 links/rechts');
  eq(s.controls.setDeadzone(0, 'left', 0.4), 0.4, 'setDeadzone links 0,4');
  ok(s.controls.getDeadzone(1, 'left') === 0.15 &&
     s.controls.getDeadzone(0, 'right') === 0.15,
    'Deadzone nur fuer diesen Spieler/Stick geaendert');
  eq(s.controls.setDeadzone(0, 'right', 9), 0.4, 'Deadzone auf 0,4 geklemmt');
  eq(s.controls.setDeadzone(0, 'right', -1), 0, 'Deadzone auf 0 geklemmt');
  ok(s.controls.getDeadzone(9, 'left') === null &&
     s.controls.setDeadzone(0, 'mitte', 0.2) === null,
    'ungueltiger Spieler/Stick abgelehnt');
  s.controls.setDeadzone(0, 'right', 0.4);
  pad.axes = [0.38, 0, 0.38, 0];
  let input = s.read()[0];
  ok(!input.right && !input.lookRight,
    'Auslenkung 0,38 < Deadzone 0,4: Bewegung + Schauen ignoriert');
  let sticks = s.controls.getStickState(0);
  ok(sticks.left.x === 0 && sticks.left.rawX === 0.38 &&
     sticks.right.x === 0 && sticks.right.rawX === 0.38,
    'getStickState: x genullt, rawX unveraendert');
  pad.axes = [0.5, 0, 0.9, 0];
  input = s.read()[0];
  ok(input.right && input.lookRight, 'grosse Auslenkung kommt durch');
  sticks = s.controls.getStickState(0);
  near(sticks.left.x, 0.5, 'getStickState links x = 0,5');
  near(sticks.right.x, 0.9, 'getStickState rechts x = 0,9');
  s.controls.save();
  const reloaded = loadSettings();
  ok(reloaded.version === 4 &&
     reloaded.players[0].sticks.deadzone.left === 0.4 &&
     reloaded.players[0].sticks.deadzone.right === 0.4 &&
     reloaded.players[1].sticks.deadzone.left === 0.15,
    'Persistenz: Version 4, Deadzones pro Spieler gespeichert');
  pad.axes = [0, 0, 0, 0];
  s.done();
}

console.log('Kalibrierung: Nullpunkt verschieben + Reset');
{
  const s = setup();
  ok(s.controls.calibrateStick(0, 'left') === null,
    'Kalibrieren ohne Controller: null');
  const pad = makePad(0);
  s.connect(pad);
  pad.axes = [0.22, -0.18, -0.3, 0.12];
  eq(s.controls.calibrateStick(0, 'left'), { x: 0.22, y: -0.18 },
    'calibrateStick links uebernimmt Ruheposition als Mitte');
  let sticks = s.controls.getStickState(0);
  ok(sticks.left.x === 0 && sticks.left.y === 0 &&
     sticks.left.rawX === 0.22 && sticks.left.rawY === -0.18,
    'nach Kalibrierung: Ruheposition = 0/0, roh erhalten');
  ok(!s.read()[0].right, 'Ruheposition bewegt nicht mehr');
  pad.axes = [0.72, -0.18, -0.3, 0.12];
  sticks = s.controls.getStickState(0);
  near(sticks.left.x, 0.5, 'Auslenkung relativ zur kalibrierten Mitte');
  ok(s.read()[0].right, 'Bewegung relativ zur Mitte wirkt');
  eq(s.controls.calibrateStick(0, 'right'), { x: -0.3, y: 0.12 },
    'calibrateStick rechts getrennt');
  pad.axes = [0.22, -0.18, -0.3, 0.12];
  const input = s.read()[0];
  ok(!input.lookLeft && !input.lookRight && !input.lookUp && !input.lookDown,
    'kalibrierte rechte Ruheposition schaut nicht');
  s.controls.save();
  const reloaded = loadSettings();
  eq(reloaded.players[0].sticks.calibration,
    { left: { x: 0.22, y: -0.18 }, right: { x: -0.3, y: 0.12 } },
    'Persistenz: Kalibrierung gespeichert');
  ok(s.controls.resetCalibration(0) === true, 'resetCalibration ok');
  sticks = s.controls.getStickState(0);
  near(sticks.left.x, 0.22, 'nach Reset: linker Offset wieder 0');
  near(sticks.right.x, -0.3, 'nach Reset: rechter Offset wieder 0');
  ok(s.controls.resetCalibration(9) === false, 'Reset ungueltiger Spieler: false');
  ok(s.controls.getStickState(9) === null, 'getStickState ungueltig: null');
  pad.axes = [0, 0, 0, 0];
  s.done();
}

console.log('Input-Visualisierung: State spiegelt Buttons/Sticks/Aktionen');
{
  const s = setup();
  const pad = makePad(0);
  s.connect(pad);
  press(pad, 2); press(pad, 6); // Y + ZL
  pad.axes = [0.5, 0, -0.9, 0.2];
  s.read();
  const viz = s.controls.getInputVizState(0);
  ok(viz.buttons[2] === true && viz.buttons[6] === true &&
     viz.buttons[1] === false && viz.buttons[7] === false,
    'Viz-Buttons: Y/ZL gedrueckt, A/ZR nicht');
  eq(viz.axes, [0.5, 0, -0.9, 0.2], 'Viz-Achsen verarbeitet (Deadzone/Kalibrierung)');
  eq(viz.rawAxes, [0.5, 0, -0.9, 0.2], 'Viz-rohAchsen unveraendert');
  eq(viz.sticks, { left: { x: 0.5, y: 0 }, right: { x: -0.9, y: 0.2 } },
    'Viz-Sticks links/rechts');
  ok(viz.actions.run && viz.actions.item && viz.actions.pound &&
     viz.actions.lookLeft && viz.actions.right &&
     !viz.actions.jump && !viz.actions.longJump,
    'Viz-Aktionen: run/item/pound/lookLeft/right aktiv, jump/longJump nicht');
  ok(viz.device === 'gamepad-0' && viz.connected === true &&
     viz.playerIndex === 0, 'Viz-Geraet = gamepad-0, verbunden');
  ok(moduleViz(0).device === 'gamepad-0',
    'Modul-Export getInputVizState delegiert an die Instanz');
  releaseAll(pad); pad.axes = [0, 0, 0, 0]; s.read();
  const empty = s.controls.getInputVizState(3); // P4 ohne Pad
  ok(empty.connected === false &&
     Object.values(empty.buttons).every(v => v === false) &&
     eq0(empty.axes) && empty.device === 'gamepad-3',
    'Viz ohne Pad: alles neutral, Geraet = Zuweisung');
  function eq0(a) { return JSON.stringify(a) === '[0,0,0,0]'; }
  ok(s.controls.getInputVizState(9) === null, 'Viz ungueltiger Spieler: null');
  s.done();
}

console.log('Migration: alte Saves bleiben, frisch = Switch, Reset = Switch');
{
  const oldPad = {
    1: 'jump', 0: 'run', 3: 'item', 2: 'action',
    4: 'lookLeft', 5: 'lookRight', 6: 'push', 7: 'push', 9: 'pause',
    stickDown: 'pound', 13: 'pound'
  };
  store.clear();
  store.set('sprite-n-run-v8-settings', JSON.stringify({
    version: 3,
    players: [{
      devices: ['touch', 'keyboard-left', 'gamepad-0'],
      touchMap: { A: 'jump' }, padMap: oldPad,
      keyMap: { KeyA: 'left', KeyQ: 'lookLeft' },
      allowMulti: { touch: { item: true }, pad: { push: true, pound: true }, key: { jump: true } }
    }]
  }));
  const migrated = loadSettings();
  eq(migrated.players[0].padMap, {...oldPad, 8:'mapPreview', stickDown:null},
    'v3-Save: alte Pad-Belegung exakt erhalten (kein Switch-Inject)');
  ok(migrated.players[0].padMap['combo:2+1+5'] === undefined &&
     migrated.players[0].padMap.rstickLeft === undefined &&
     migrated.players[0].keyMap.KeyT === undefined &&
     migrated.players[0].keyMap['combo:ShiftLeft+Space+KeyR'] === undefined,
    'v3-Save: Combo/R-Stick/T bleiben unbelegt bis Bind/Reset');
  ok(migrated.players[0].allowMulti.pad.push === true &&
     !migrated.players[0].allowMulti.pad.run,
    'v3-Save: alte Mehrfach-Kaestchen erhalten');
  eq(migrated.players[0].sticks.deadzone, { left: 0.15, right: 0.15 },
    'v3-Save: Deadzone startet bei 0,15');
  ok(migrated.players[1].padMap[2].join() === 'run,item',
    'neuer Spieler (P2 fehlt im Save) bekommt Switch-Standard');
  store.clear();
  const fresh = loadSettings();
  eq(fresh.players[0].padMap, DEFAULT_PAD_MAP,
    'frische Installation: Switch-Standard');
  // v4-Save: Combo + Loeschung bleiben.
  store.set('sprite-n-run-v8-settings', JSON.stringify({
    version: 4,
    players: [{ padMap: { 'combo:2+1+5': null, 2: ['run', 'item'] } }]
  }));
  const v4 = loadSettings();
  ok(v4.players[0].padMap['combo:2+1+5'] === null &&
     v4.players[0].padMap.rstickUp === 'lookUp',
    'v4-Save: geloeschte Combo bleibt geloescht, Rest aus Defaults');
  store.clear();
}

console.log('Editor: Combo-Anzeige/X, Viz-Panel, Deadzone-Slider, Kalibrierung');
{
  const s = setup();
  const pad = makePad(0);
  s.connect(pad);
  s.controls.openEditor(s.panel, () => {});
  flushRaf();
  const rows = () => s.panel.querySelector('#edMapping').children;
  const rowFor = id => rows().find(r => r.dataset.action === id);
  ok(rowFor('longJump') && rowFor('lookUp') && rowFor('lookDown'),
    'Editor-Zeilen fuer Weitsprung + Schauen hoch/runter');
  const padCell = rowFor('longJump').children[2];
  const keyCell = rowFor('longJump').children[3];
  ok(padCell.children[0].textContent.includes('Y + B + R (Kombination)'),
    'Combo im Editor anzeigbar (Controller Y + B + R)',
    padCell.children[0].textContent);
  ok(keyCell.children[0].textContent
      .includes('Shift links + Leertaste + R (Kombination)'),
    'Combo im Editor anzeigbar (Tastatur)', keyCell.children[0].textContent);
  ok(rowFor('lookUp').children[2].children[0].textContent
      .includes('Rechter Stick ↑'),
    'R-Stick-Belegung im Editor beschriftet');
  // X loescht die Combo (nur P1).
  padCell.children[2].click();
  ok(s.controls.getPlayerMapping(0).padMap['combo:2+0+5'] === null &&
     s.controls.getPlayerMapping(1).padMap['combo:2+0+5'] === 'longJump',
    'X loescht Combo nur bei P1');
  // Viz-Panel: Buttons leuchten neon-orange, Stick-Punkt + Werte live.
  const vizEl = s.panel.querySelector('#edInputViz');
  const vizBtn = i => vizEl.children.find(c => c.dataset.vizButton === String(i));
  ok(vizBtn(1) && vizBtn(2) && vizBtn(6) && vizBtn(7) &&
     vizBtn(1).textContent === 'A' && vizBtn(6).textContent === 'ZL',
    'Viz-Panel mit Switch-Beschriftung A/Y/ZL/ZR');
  press(pad, 1);
  pad.axes = [0.5, 0, 0, -0.9];
  flushRaf();
  ok(vizBtn(1).classList.contains('pressed') &&
     vizBtn(1).style.background.includes('#ff7a00') &&
     vizBtn(1).style.outline === 'none',
    'gedrueckter Button leuchtet neon-orange, kein Outlining');
  const dot = vizEl.children.find(c => c.dataset.vizStick === 'left').children[0];
  ok(dot.style.left === '70%', 'Stick-Punkt folgt linker Achse live', dot.style.left);
  ok(s.panel.querySelector('#edStickValues').textContent.includes('Links x=+0.50'),
    'Achsenwerte als Text in der Testanzeige',
    s.panel.querySelector('#edStickValues').textContent);
  releaseAll(pad); pad.axes = [0, 0, 0, 0]; flushRaf();
  // Deadzone-Slider pro Spieler.
  const slider = s.panel.querySelector('#edDeadzoneLeft');
  slider.value = 0.3;
  slider.dispatch('input');
  ok(s.controls.getDeadzone(0, 'left') === 0.3 &&
     s.panel.querySelector('#edDeadzoneLeftVal').textContent === '30 %',
    'Deadzone-Slider links wirkt + Prozentanzeige');
  const tabs = s.panel.querySelector('#edPlayerTabs').children;
  tabs[1].click();
  ok(Number(slider.value) === 0.15,
    'Spielerwechsel: Slider zeigt P2-Deadzone 0,15', String(slider.value));
  tabs[0].click();
  ok(Number(slider.value) === 0.3, 'zurueck auf P1: Slider wieder 0,3');
  // Kalibrier-Buttons.
  pad.axes = [0.2, 0.1, 0, 0];
  s.panel.querySelector('#edCalibrateLeft').click();
  eq(s.controls.getPlayerMapping(0).sticks.calibration.left, { x: 0.2, y: 0.1 },
    'Kalibrier-Button links setzt Mitte');
  s.panel.querySelector('#edResetCalibration').click();
  eq(s.controls.getPlayerMapping(0).sticks.calibration.left, { x: 0, y: 0 },
    'Reset-Button nullt Kalibrierung');
  pad.axes = [0, 0, 0, 0];
  s.panel.querySelector('.editor-close').click();
  s.done();
}

console.log('Editor-Capture: Combo sammeln (Pad + Tastatur), R-Stick');
{
  const s = setup();
  const pad = makePad(0);
  s.connect(pad);
  s.controls.openEditor(s.panel, () => {});
  flushRaf();
  // Weitsprung-Combo per Pad neu aufnehmen (erst loeschen, Mehrfach aus).
  s.controls.deletePlayerBind(0, 'pad', 'longJump');
  ok(s.controls.startMappingCapture('longJump', 'pad', 'pad', 0),
    'Combo-Capture startet');
  press(pad, 2); press(pad, 0); press(pad, 5);
  flushRaf();
  ok(s.controls.isCapturing(), 'Combo-Capture wartet aufs Loslassen');
  releaseAll(pad);
  flushRaf();
  ok(!s.controls.isCapturing(), 'Combo-Capture endet nach Loslassen');
  const comboKey = Object.keys(s.controls.getPlayerMapping(0).padMap)
    .find(k => isComboInput(k) &&
      actionsOf(s.controls.getPlayerMapping(0).padMap[k]).includes('longJump'));
  eq([...comboParts(comboKey)].sort(), ['0', '2', '5'],
    'aufgenommene Combo = Y+B+R');
  // Tastatur-Combo.
  s.controls.deletePlayerBind(0, 'key', 'longJump');
  ok(s.controls.startMappingCapture('longJump', 'key', 'keyboard', 0),
    'Tastatur-Combo-Capture startet');
  s.key('ShiftLeft'); s.key('Space'); s.key('KeyR');
  ok(s.controls.isCapturing(), 'Tastatur-Combo wartet aufs Loslassen');
  s.key('ShiftLeft', false); s.key('Space', false); s.key('KeyR', false);
  ok(!s.controls.isCapturing() &&
     s.controls.getPlayerMapping(0).keyMap['combo:ShiftLeft+Space+KeyR'] === 'longJump',
    'Tastatur-Combo Shift+Leertaste+R aufgenommen');
  // R-Stick-Capture fuer lookUp.
  s.controls.deletePlayerBind(0, 'pad', 'lookUp');
  ok(s.controls.startMappingCapture('lookUp', 'pad', 'pad', 0),
    'R-Stick-Capture startet');
  pad.axes = [0, 0, 0.1, -0.9];
  flushRaf();
  ok(!s.controls.isCapturing() &&
     s.controls.getPlayerMapping(0).padMap.rstickUp === 'lookUp',
    'rechter Stick hoch = lookUp aufgenommen');
  pad.axes = [0, 0, 0, 0];
  s.panel.querySelector('.editor-close').click();
  s.done();
}

console.log(`V11 SWITCH OK (${n} assertions)`);
