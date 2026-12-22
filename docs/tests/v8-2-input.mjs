// V8.2 Teil A: seamless touch <-> gamepad <-> keyboard switching.
// Fake gamepads + simulated touch/keyboard events on a DOM stub.
// Run: node tests/v8-2-input.mjs
import assert from 'node:assert';
import { blankInput, createMatch, updateMatch } from '../src/game.js';
import { COURSES } from '../src/courses.js';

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

const { createControls } = await import('../src/controls.js');

let n = 0;
const ok = (c, m, extra = '') => { assert.ok(c, m + ' ' + extra); n++; console.log('  ok  ', m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

function makePad(index, id = 'FakePad ' + index) {
  return {
    index, id, connected: true,
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    axes: [0, 0, 0, 0]
  };
}
const press = (pad, i) => { pad.buttons[i].pressed = true; pad.buttons[i].value = 1; };
const releaseBtn = (pad, i) => { pad.buttons[i].pressed = false; pad.buttons[i].value = 0; };

function setup({ preset = null, pollMs = 0 } = {}) {
  pads = []; store.clear(); rafQueue.clear();
  if (preset) store.set('sprite-n-run-v8-settings', JSON.stringify(preset));
  const stage = new El(); const layer = new El(); const panel = new El();
  const events = []; const captureEvents = []; let pauses = 0;
  const controls = createControls({
    stage, layer, pollMs,
    onPause: () => pauses++,
    onInputDeviceChange: e => events.push(e),
    onCaptureChange: e => captureEvents.push(e)
  });
  const btn = id => layer.children.find(c => c.dataset.button === id);
  const padZone = layer.children[0];
  const p2Cluster = layer.children.find(c => c.className.includes('p2-cluster'));
  const p2btn = action => p2Cluster.querySelectorAll('button').find(b => b.dataset.p2 === action);
  const read = () => {
    const inputs = [blankInput(), blankInput(), blankInput(), blankInput()];
    controls.readInputs(inputs);
    return inputs;
  };
  const touchDown = (el, pointerId = 1, x = 100, y = 500) => {
    window.dispatch('pointerdown', { pointerType: 'touch', pointerId, clientX: x, clientY: y });
    el?.dispatch('pointerdown', { pointerType: 'touch', pointerId, clientX: x, clientY: y });
  };
  const touchUp = (el, pointerId = 1) =>
    el?.dispatch('pointerup', { pointerType: 'touch', pointerId });
  const connect = (pad, viaEvent = false) => {
    pads[pad.index] = pad;
    if (viaEvent) window.dispatch('gamepadconnected', { gamepad: pad });
    else controls.pollGamepads();
  };
  const disconnect = (pad, viaEvent = false) => {
    pads[pad.index] = null;
    if (viaEvent) window.dispatch('gamepaddisconnected', { gamepad: pad });
    else controls.pollGamepads();
  };
  const hidden = () => layer.classList.contains('touch-hidden');
  return {
    controls, layer, panel, events, captureEvents, btn, padZone, p2btn, read,
    touchDown, touchUp, connect, disconnect, hidden,
    pauses: () => pauses, done: () => controls.destroy()
  };
}

console.log('Auto-hide: connect/disconnect/touch in menu (no readInputs)');
{
  const s = setup();
  ok(!s.hidden() && s.controls.isTouchVisible(), 'touch visible at start');
  ok(s.controls.getActiveDevice() === null, 'no active device yet');
  const pad = makePad(0);
  s.connect(pad, true);
  ok(s.hidden() && !s.controls.isTouchVisible(), 'P1 pad connect hides touch immediately');
  ok(s.controls.getActiveDevice() === 'gamepad', 'active device = gamepad');
  ok(s.events.some(e => e.type === 'connect' && e.slot === 0), 'connect event emitted');
  s.touchDown(null, 9); // tap anywhere (menu button etc.)
  ok(!s.hidden() && s.controls.getActiveDevice() === 'touch', 'touch tap brings UI back');
  press(pad, 0);
  s.controls.noteGamepadActivity(); // main.js menu poll (level-based)
  ok(s.hidden(), 'pad activity hides touch again');
  s.touchDown(null, 9); // switch to touch while A still held
  ok(!s.hidden(), 'touch wins while pad button held');
  s.controls.noteGamepadActivity(); // held-since-switch must not yank it back
  ok(!s.hidden(), 'held pad button does not re-hide after touch switch');
  releaseBtn(pad, 0);
  s.controls.noteGamepadActivity(); // a frame observes the neutral pad
  press(pad, 0);
  s.controls.noteGamepadActivity();
  ok(s.hidden(), 'fresh pad press hides again');
  s.disconnect(pad, true);
  ok(!s.hidden() && s.controls.getActiveDevice() === 'touch', 'disconnect shows touch immediately');
  ok(s.events.some(e => e.type === 'disconnect' && e.slot === 0), 'disconnect event emitted');
  s.done();
}

console.log('Auto-hide modes on/off are absolute');
{
  const s = setup({ preset: { touchVisibility: 'on' } });
  const pad = makePad(0);
  s.connect(pad); press(pad, 0); s.read();
  ok(!s.hidden(), "'on': pad connect/activity never hides");
  s.controls.setTouchVisibility('off');
  ok(s.hidden(), "'off': hides immediately");
  s.touchDown(null, 3);
  ok(s.hidden(), "'off': touch tap never shows");
  s.disconnect(pad);
  ok(s.hidden(), "'off': disconnect never shows");
  s.controls.setTouchVisibility('auto');
  ok(!s.hidden(), "back to 'auto' applies current device (touch)");
  s.done();
}

console.log('Movement: touch pad -> pad connect -> touch tap, no stuck input');
{
  const s = setup();
  s.touchDown(s.padZone, 1, 100, 500);
  s.padZone.dispatch('pointermove', { pointerId: 1, clientX: 230, clientY: 500 });
  let [p1] = s.read();
  ok(p1.right && p1.run, 'touch pad drives right+run');
  const pad = makePad(0);
  s.connect(pad);
  [p1] = s.read();
  ok(!p1.right && !p1.run, 'connect releases held touch pad (no stuck right)');
  s.padZone.dispatch('pointermove', { pointerId: 1, clientX: 260, clientY: 500 });
  [p1] = s.read();
  ok(!p1.right, 'still-down finger cannot re-trigger after switch');
  pad.axes[0] = 1;
  [p1] = s.read();
  ok(p1.right && p1.run, 'pad stick drives right+run');
  s.touchDown(null, 2);
  [p1] = s.read();
  ok(!s.hidden() && !p1.right, 'touch tap: UI back, held stick suppressed');
  pad.axes[0] = 0; s.read();
  pad.axes[0] = 1;
  [p1] = s.read();
  ok(s.hidden() && p1.right, 'stick neutral + fresh push switches back');
  s.disconnect(pad);
  [p1] = s.read();
  ok(!p1.right && !s.hidden(), 'disconnect mid-run: input neutral, touch back');
  s.done();
}

console.log('Jump: no double edge, no eaten press across switches');
{
  const s = setup();
  s.touchDown(s.btn('A'), 1, 1100, 460);
  let [p1] = s.read();
  ok(p1.jump && p1.jumpPressed, 'touch jump edges once');
  [p1] = s.read();
  ok(p1.jump && !p1.jumpPressed, 'held touch jump does not re-edge');
  const pad = makePad(0);
  press(pad, 0); // wake-up press connects the pad
  s.connect(pad);
  [p1] = s.read();
  ok(p1.jump && !p1.jumpPressed, 'connect press: held level, no double jump edge');
  releaseBtn(pad, 0);
  [p1] = s.read();
  ok(!p1.jump, 'jump releases cleanly');
  press(pad, 0);
  [p1] = s.read();
  ok(p1.jump && p1.jumpPressed, 'fresh pad jump edges');
  s.disconnect(pad);
  [p1] = s.read();
  ok(!p1.jump && !p1.jumpPressed, 'disconnect while held: no stuck jump');
  s.connect(pad); // button still physically held on reconnect
  [p1] = s.read();
  ok(p1.jump && !p1.jumpPressed, 'reconnect with held button: no spurious edge');
  releaseBtn(pad, 0); s.read(); press(pad, 0);
  [p1] = s.read();
  ok(p1.jumpPressed, 'press after reconnect is not eaten');
  s.disconnect(pad); releaseBtn(pad, 0);
  s.touchDown(s.btn('A'), 5, 1100, 460);
  [p1] = s.read();
  ok(p1.jump && p1.jumpPressed && !s.hidden(), 'touch jump after disconnect edges + UI back');
  s.done();
}

console.log('Climbing / pound: up-down steering across switches');
{
  const s = setup();
  s.touchDown(s.padZone, 1, 100, 500);
  s.padZone.dispatch('pointermove', { pointerId: 1, clientX: 100, clientY: 380 });
  let [p1] = s.read();
  ok(p1.up, 'touch pad up = climb up');
  const pad = makePad(0);
  pad.axes[1] = -1;
  s.connect(pad);
  [p1] = s.read();
  ok(p1.up && !p1.down, 'pad stick up keeps climbing after switch');
  s.disconnect(pad);
  [p1] = s.read();
  ok(!p1.up, 'disconnect mid-climb: up neutral (no stuck climb)');
  pad.axes[1] = 1;
  s.connect(pad);
  [p1] = s.read();
  ok(p1.down && p1.sneak && !p1.pound,
    'stick down held at connect: down/sneak level, pound only via ZL (V11)');
  s.touchDown(null, 7);
  [p1] = s.read();
  ok(!p1.down && !p1.pound && !s.hidden(), 'touch tap suppresses held stick-down');
  pad.axes[1] = 0; s.read();
  pad.axes[1] = 1;
  [p1] = s.read();
  ok(p1.down && p1.sneak && !p1.pound && s.hidden(), 'fresh stick-down sneaks + hides touch (pound=ZL)');
  s.done();
}

console.log('Pause edge across disconnect/reconnect');
{
  const s = setup();
  const pad = makePad(0);
  s.connect(pad);
  press(pad, 9); s.read();
  ok(s.pauses() === 1, 'pad Plus pauses once');
  s.read();
  ok(s.pauses() === 1, 'held Plus does not re-pause');
  s.disconnect(pad);
  s.connect(pad); // Plus still held
  s.read();
  ok(s.pauses() === 1, 'reconnect with Plus held does not pause');
  releaseBtn(pad, 9); s.read(); press(pad, 9); s.read();
  ok(s.pauses() === 2, 'fresh Plus press pauses again');
  s.touchDown(s.btn('PAUSE'), 4, 1100, 100);
  ok(s.pauses() === 3 && !s.hidden(), 'touch PAUSE pauses + shows UI');
  s.done();
}

console.log('Keyboard is neutral for visibility; mouse too, pen = touch');
{
  const s = setup();
  const pad = makePad(0);
  s.connect(pad);
  ok(s.hidden(), 'pad hides touch');
  window.dispatch('keydown', { code: 'KeyD' });
  ok(s.hidden() && s.controls.getActiveDevice() === 'keyboard',
    'keyboard: active device, touch stays hidden');
  window.dispatch('keyup', { code: 'KeyD' });
  window.dispatch('pointerdown', { pointerType: 'mouse', pointerId: 1 });
  ok(s.hidden(), 'mouse click does not show touch UI');
  window.dispatch('pointerdown', { pointerType: 'pen', pointerId: 2 });
  ok(!s.hidden() && s.controls.getActiveDevice() === 'touch', 'pen tap shows touch UI');
  window.dispatch('keydown', { code: 'KeyA' });
  ok(!s.hidden() && s.controls.getActiveDevice() === 'keyboard',
    'keyboard does not hide visible touch UI either');
  window.dispatch('keyup', { code: 'KeyA' });
  s.done();
}

console.log('Second pad = P2: stable slots, no promotion, P1 touch untouched');
{
  const s = setup();
  const pad1 = makePad(0); const pad2 = makePad(1);
  s.connect(pad1);
  s.touchDown(s.btn('A'), 1, 1100, 460); // P1 plays touch
  ok(!s.hidden(), 'P1 on touch');
  s.connect(pad2);
  let [p1, p2] = s.read();
  ok(!s.hidden() && p1.jump, 'P2 pad connect does not hide/release P1 touch');
  press(pad2, 0);
  [p1, p2] = s.read();
  ok(p2.jump && p2.jumpPressed && !s.hidden(), 'P2 pad jump works, P1 touch stays');
  s.touchUp(s.btn('A'), 1);
  s.touchDown(s.p2btn('jump'), 2, 600, 40);
  releaseBtn(pad2, 0); s.read();
  press(pad2, 2); // P2 run on pad while P2 touch jump held
  [p1, p2] = s.read();
  ok(p2.run && !p2.jump, 'P2 pad activity releases P2 touch cluster');
  press(pad2, 0);
  s.disconnect(pad1); // P1 pad gone, P2 pad must stay P2
  [p1, p2] = s.read();
  ok(!s.hidden() && p2.jump && !p1.jump, 'no promotion: P2 pad stays P2, touch back for P1');
  ok(s.controls.getConnectedGamepads().length === 1 &&
     s.controls.getConnectedGamepads()[0].slot === 1, 'slot 1 reported');
  press(pad2, 0);
  s.controls.noteGamepadActivity(); // main.js menu poll, no slot given
  ok(!s.hidden(), 'slot-less activity note with only P2 pad keeps P1 touch');
  s.disconnect(pad2);
  [p1, p2] = s.read();
  ok(!p2.jump && !p2.run, 'P2 disconnect neutralises P2 input');
  s.done();
}

console.log('Polling fallback (no events) + interval + destroy');
{
  const s = setup();
  const pad = makePad(0);
  pads[0] = pad; // appears without event (iOS Safari)
  let [p1] = s.read(); // readInputs polls
  ok(s.hidden(), 'readInputs polling detects connect');
  press(pad, 15);
  [p1] = s.read();
  ok(p1.right, 'd-pad right via polled pad');
  pads[0] = null; // vanishes without event
  [p1] = s.read();
  ok(!p1.right && !s.hidden(), 'readInputs polling detects disconnect');
  s.done();

  const t = setup({ pollMs: 5 });
  const pad2 = makePad(0);
  pads[0] = pad2;
  await sleep(40);
  ok(t.hidden(), 'interval polling detects connect in menu/pause');
  t.done();
  pads[0] = null;
  await sleep(30);
  ok(t.hidden(), 'destroy stops polling');
}

console.log('releaseAllInputs / blur / hidden tab neutralise held inputs');
{
  const s = setup();
  const pad = makePad(0);
  s.connect(pad);
  press(pad, 0); pad.axes[0] = 1;
  let [p1] = s.read();
  ok(p1.jump && p1.right, 'pad jump+right held');
  s.controls.releaseAllInputs('test');
  [p1] = s.read();
  ok(!p1.jump && !p1.right, 'releaseAllInputs suppresses held pad inputs');
  ok(s.events.some(e => e.type === 'release' && e.reason === 'test'), 'release event emitted');
  releaseBtn(pad, 0); pad.axes[0] = 0; s.read();
  press(pad, 0);
  [p1] = s.read();
  ok(p1.jumpPressed, 'fresh press after release edges');
  s.disconnect(pad); releaseBtn(pad, 0);
  s.touchDown(s.btn('A'), 1, 1100, 460);
  [p1] = s.read();
  ok(p1.jump, 'touch jump held');
  window.dispatch('blur', {});
  [p1] = s.read();
  ok(!p1.jump, 'window blur releases touch (no stuck after app switch)');
  s.touchDown(s.btn('A'), 2, 1100, 460);
  document.hidden = true;
  document.dispatch('visibilitychange', {});
  document.hidden = false;
  [p1] = s.read();
  ok(!p1.jump, 'tab hidden releases touch');
  s.done();
}

console.log('resetEdges + API surface');
{
  const s = setup();
  const pad = makePad(0);
  s.connect(pad);
  press(pad, 0);
  s.controls.resetEdges(); // menu confirm -> game start
  const [p1] = s.read();
  ok(p1.jump && !p1.jumpPressed, 'resetEdges: held jump does not fire in game');
  const state = s.controls.getInputState();
  ok(state.activeDevice === 'gamepad' && state.touchVisible === false &&
     state.gamepads.length === 1 && state.capturing === false, 'getInputState snapshot');
  let seen = 0;
  const off = s.controls.onInputDeviceChange(() => seen++);
  s.touchDown(null, 1);
  ok(seen >= 1, 'onInputDeviceChange subscription fires');
  off();
  const before = seen;
  press(pad, 0); releaseBtn(pad, 0);
  s.controls.noteGamepadActivity();
  ok(seen === before, 'unsubscribe works');
  s.done();
}

console.log('V11: third pad drives P3, id swap at same index is a clean reconnect');
{
  const s = setup();
  const a = makePad(0, 'Pad A'); const b = makePad(1, 'Pad B'); const c = makePad(2, 'Pad C');
  s.connect(a); s.connect(b); s.connect(c);
  ok(s.controls.getConnectedGamepads().length === 3, 'V11: third pad connected for P3');
  s.disconnect(a);
  ok(s.controls.getConnectedGamepads().some(g => g.slot === 2 && g.id === 'Pad C'),
    'V11: third pad keeps P3 slot');
  press(c, 0);
  let inputs = s.read();
  let p1 = inputs[2];
  ok(p1.jump, 'V11: third pad drives P3 jump');
  const d = makePad(2, 'Pad D'); // same index, different pad, no event
  pads[2] = d;
  s.controls.pollGamepads();
  p1 = s.read()[2];
  ok(!p1.jump, 'id swap: old input released, new pad connected');
  ok(s.events.some(e => e.type === 'disconnect' && e.reason === 'swap'), 'swap reported');
  s.done();
}

console.log('Editor capture: A/B fresh press, suppression after capture');
{
  const s = setup();
  const pad = makePad(0);
  s.connect(pad);
  s.touchDown(null, 1); // P1 touch, editor from pause/settings
  ok(s.controls.startMappingCapture('jump', 'pad') === false,
    'startMappingCapture without editor returns false');
  s.controls.openEditor(s.panel, () => {});
  ok(!s.hidden(), 'editor elements visible despite auto-hide state');
  ok(s.controls.startMappingCapture('jump', 'pad') === true, 'capture starts via API');
  ok(s.controls.isCapturing() &&
     s.controls.getCaptureState().action === 'jump', 'isCapturing/getCaptureState');
  ok(s.captureEvents.some(e => e.phase === 'start' && e.action === 'jump'),
    'capture start reported');
  press(pad, 0); // A
  flushRaf();
  ok(!s.controls.isCapturing(), 'B press completes capture');
  const done = s.captureEvents.find(e => e.phase === 'done');
  ok(done && done.input === 0 && done.ok, 'capture result reported (B = jump)');
  let [p1] = s.read();
  ok(!p1.jump && !p1.jumpPressed, 'captured button held: no gameplay input leaks');
  ok(s.controls.getSuppressedPadButtons(0).includes(0),
    'captured button reported suppressed for menu navigation');
  s.controls.noteGamepadActivity();
  ok(!s.hidden(), 'held captured button does not hide touch / trigger menu');
  releaseBtn(pad, 0); s.read();
  press(pad, 0);
  [p1] = s.read();
  ok(p1.jump && p1.jumpPressed, 'after release the button works normally again');
  // B is capturable too (not "back").
  releaseBtn(pad, 0); s.read();
  s.controls.startMappingCapture('run', 'pad');
  press(pad, 2); // Y (Sprint-Standard)
  flushRaf();
  ok([].concat(s.controls.settings.padMap[2]).includes('run') &&
     s.captureEvents.filter(e => e.phase === 'done').length === 2,
    'Y press captures as bind');
  releaseBtn(pad, 2);
  s.panel.querySelector('.editor-close').click();
  s.done();
}

console.log('Editor capture: disconnect cancels, connect mid-capture, seeding');
{
  const s = setup();
  const pad = makePad(0);
  s.connect(pad);
  s.controls.openEditor(s.panel, () => {});
  const status = s.panel.querySelector('#edStatus');
  s.controls.startMappingCapture('push', 'pad');
  s.disconnect(pad, true);
  ok(!s.controls.isCapturing(), 'disconnect during capture cancels (no hang)');
  ok(status.textContent.includes('abgebrochen'), 'status explains abort');
  ok(s.captureEvents.some(e => e.phase === 'cancel' && e.reason === 'disconnect'),
    'capture cancel reported with reason');
  s.connect(pad);
  press(pad, 2); flushRaf();
  ok(JSON.stringify(s.controls.settings.padMap[2]) === '["run","item"]', 'press after cancelled capture assigns nothing');
  releaseBtn(pad, 2);
  // Held-at-arm button is seeded, fresh press captures.
  press(pad, 2);
  s.controls.startMappingCapture('item', 'pad');
  flushRaf();
  ok(s.controls.isCapturing(), 'button held at arm time does not capture instantly');
  releaseBtn(pad, 2); flushRaf();
  press(pad, 2); flushRaf();
  ok(!s.controls.isCapturing() && [].concat(s.controls.settings.padMap[2]).includes('item'),
    'fresh press after release captures');
  releaseBtn(pad, 3);
  // Stick capture + suppression.
  s.controls.startMappingCapture('pound', 'pad');
  press(pad, 6); flushRaf();
  ok(s.controls.settings.padMap[6] === 'pound', 'ZL captures pound (V11 Standard)');
  releaseBtn(pad, 6);
  const [p1] = s.read();
  ok(!p1.pound && !p1.down, 'captured stick held: no pound/down leaks');
  pad.axes[1] = 0;
  s.panel.querySelector('.editor-close').click();
  ok(s.hidden(), 'closing editor re-applies auto-hide (pad driving)');
  s.done();

  const t = setup();
  t.controls.openEditor(t.panel, () => {});
  const tStatus = t.panel.querySelector('#edStatus');
  t.controls.startMappingCapture('action', 'pad');
  ok(tStatus.textContent.includes('Verbinde'), 'capture without pad asks to connect');
  const late = makePad(0);
  press(late, 1); // wake-up press
  t.connect(late, true);
  ok(tStatus.textContent.includes('verbunden'), 'connect mid-capture updates status');
  flushRaf();
  ok(t.controls.isCapturing(), 'wake-up press does not capture instantly');
  releaseBtn(late, 1); flushRaf();
  press(late, 3); flushRaf();
  ok(!t.controls.isCapturing() && t.controls.settings.padMap[3] === 'action',
    'fresh press after mid-capture connect captures');
  releaseBtn(late, 3);
  t.panel.querySelector('.editor-close').click();
  t.done();
}

console.log('Editor capture: keyboard escape/assign, touch assign, cancel API');
{
  const s = setup();
  s.controls.openEditor(s.panel, () => {});
  s.controls.startMappingCapture('jump', 'key');
  window.dispatch('keydown', { code: 'Escape' });
  ok(!s.controls.isCapturing() &&
     s.captureEvents.some(e => e.phase === 'cancel' && e.reason === 'escape'),
    'Esc cancels key capture');
  s.controls.settings.allowMulti.key.pause = true; // else double-bind guard blocks KeyM
  s.controls.startMappingCapture('pause', 'key');
  window.dispatch('keydown', { code: 'KeyM' });
  ok(s.controls.settings.keyMap.KeyM === 'pause', 'key capture assigns');
  s.controls.startMappingCapture('run', 'touch');
  const canvas = s.panel.querySelector('#editorCanvas');
  const itemB = canvas.children.find(c => c.dataset.id === 'B');
  itemB.dispatch('pointerdown', { pointerId: 1, clientX: 10, clientY: 10 });
  ok(!s.controls.isCapturing() && s.controls.settings.touchMap.B === 'run',
    'touch capture assigns tapped editor button');
  s.controls.startMappingCapture('item', 'pad');
  ok(s.controls.cancelCapture('user') === true && !s.controls.isCapturing(),
    'cancelCapture API aborts');
  ok(s.captureEvents.some(e => e.phase === 'cancel' && e.reason === 'user'),
    'cancel reason reported');
  s.panel.querySelector('.editor-close').click();
  ok(s.controls.isCapturing() === false &&
     s.controls.getCaptureState().capturing === false, 'capture state clean after close');
  s.done();
}

console.log('Integration: movement + climbing in a real match across switches');
{
  const s = setup();
  const match = createMatch({ mode: 'local', course: 'grassland' });
  match.state = 'playing'; match.countdown = 0;
  match.enemies.forEach(e => { e.state = 'dead'; e.respawnTimer = 999; });
  match.star.active = false; match.star.respawnTimer = 999;
  const step = seconds => {
    const steps = Math.round(seconds * 120);
    for (let i = 0; i < steps; i++) updateMatch(match, s.read(), 1 / 120);
  };
  const p = match.players[0];
  match.players[1].x = 3000;
  s.touchDown(s.padZone, 1, 100, 500);
  s.padZone.dispatch('pointermove', { pointerId: 1, clientX: 230, clientY: 500 });
  step(0.3);
  ok(p.vx > 150, 'touch run accelerates player', 'vx=' + Math.round(p.vx));
  const pad = makePad(0);
  pad.axes[0] = 1;
  s.connect(pad); // switch mid-run, stick keeps direction
  step(0.2);
  ok(p.vx > 150, 'pad stick keeps run after switch', 'vx=' + Math.round(p.vx));
  s.disconnect(pad); // stick held at disconnect
  const vxAtDisconnect = p.vx;
  step(0.8);
  ok(Math.abs(p.vx) < vxAtDisconnect * 0.4,
    'disconnect mid-run: player decelerates, no stuck run',
    `vx ${Math.round(vxAtDisconnect)} -> ${Math.round(p.vx)}`);

  const course = COURSES.find(c => (c.climbables || []).length > 0);
  const vine = course.climbables[0];
  const m2 = createMatch({ mode: 'local', course: course.id });
  m2.state = 'playing'; m2.countdown = 0;
  m2.enemies.forEach(e => { e.state = 'dead'; e.respawnTimer = 999; });
  m2.star.active = false; m2.star.respawnTimer = 999;
  const climber = m2.players[0];
  m2.players[1].x = 3000;
  climber.x = vine.x + vine.w / 2 - climber.w / 2;
  climber.y = vine.y + vine.h * 0.6; climber.vx = 0; climber.vy = 0; climber.grounded = false;
  const step2 = seconds => {
    const steps = Math.round(seconds * 120);
    for (let i = 0; i < steps; i++) updateMatch(m2, s.read(), 1 / 120);
  };
  const pad2 = makePad(0);
  pad2.axes[1] = -1;
  s.connect(pad2);
  step2(0.3);
  ok(!!climber.climbing, 'pad stick up grabs vine');
  const yClimb = climber.y;
  step2(0.3);
  ok(climber.y < yClimb - 20, 'climbing up with pad');
  s.disconnect(pad2); // stick still up
  const yAtDisconnect = climber.y;
  step2(0.5);
  ok(climber.y >= yAtDisconnect - 2,
    'disconnect mid-climb: no stuck upward climb',
    `y ${Math.round(yAtDisconnect)} -> ${Math.round(climber.y)}`);
  s.done();
}

console.log(`V8.2 INPUT OK (${n} assertions)`);
