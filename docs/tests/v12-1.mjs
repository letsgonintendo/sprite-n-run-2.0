// V12.1: 2P Touch gegenüber — Zonen-Trennung, Rotations-Transform,
// Input pro Spieler, Layout. Run: node tests/v12-1.mjs
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { blankInput } from '../src/game.js';
import { faceToFaceLayout } from '../src/render.js';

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
    this.textContent = ''; this.className = ''; this.offsetWidth = 120;
    this._html = ''; this._q = new Map(); this.captured = new Set();
  }
  set innerHTML(v) { this._html = v; if (!v) { this.children = []; this._q.clear(); } }
  get innerHTML() { return this._html; }
  appendChild(c) { this.children.push(c); return c; }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  removeEventListener() {}
  dispatch(type, event = {}) {
    const e = { preventDefault() {}, stopPropagation() {}, ...event };
    for (const fn of [...(this.listeners.get(type) || [])]) fn(e);
    return e;
  }
  setAttribute(k, v) { (this.attrs ||= {})[k] = v; }
  setPointerCapture(id) { this.captured.add(id); }
  releasePointerCapture(id) { this.captured.delete(id); }
  querySelector(sel) {
    if (!this._q.has(sel)) this._q.set(sel, new El('div'));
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
  getBoundingClientRect() {
    return { width: 1200, height: 675, left: 0, top: 0, right: 1200, bottom: 675 };
  }
}
const store = new Map();
globalThis.window = new El('window');
globalThis.document = {
  hidden: false, body: new El('body'),
  createElement: tag => new El(tag),
  createTextNode: text => ({ textContent: text }),
  addEventListener() {}, removeEventListener() {}
};
Object.defineProperty(globalThis, 'navigator', {
  value: { getGamepads: () => [], vibrate: () => {} }, configurable: true
});
globalThis.localStorage = {
  getItem: k => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k)
};

const { createControls, faceToFaceZone, rotatedDelta, faceLocalPercent } =
  await import('../src/controls.js');

let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

// Pure transform helpers.
const rect = { left: 0, top: 0, right: 1200, bottom: 675, width: 1200, height: 675 };
ok(faceToFaceZone(100, rect) === 'p2', 'obere Hälfte = P2');
ok(faceToFaceZone(500, rect) === 'p1', 'untere Hälfte = P1');
assert.deepEqual(rotatedDelta(30, -10), { x: -30, y: 10 }); checks++;
const pct = faceLocalPercent(300, 100, rect);
ok(Math.abs(pct.x - 75) < 0.01, 'rotiert: links wird lokal rechts');
ok(pct.y > 60 && pct.y < 75, 'rotiert: oben wird lokal unten');

// Render layout: horizontal split, P2 rotated, halves cover screen.
for (const [w, h] of [[1280, 720], [720, 1280], [844, 390]]) {
  const lay = faceToFaceLayout(w, h);
  ok(lay.p2.rotation === Math.PI && lay.p1.rotation === 0, 'Rotation P2 180°');
  ok(lay.p2.y === 0 && lay.p1.y === lay.p2.h, 'Hälften gestapelt');
  ok(lay.p1.y + lay.p1.h === h && lay.p1.w === w, 'volle Abdeckung');
  ok(lay.baseScale > 0, 'baseScale positiv');
}

const stage = new El('section');
const layer = new El('div');
let pauses = 0;
const controls = createControls({ stage, layer, onPause: () => pauses++, pollMs: 0 });
const faceLayer = layer.children.find(el => el.className === 'face-p2');
ok(faceLayer, 'Face-Layer existiert');
const facePadZone = faceLayer.children[0];
const faceBtn = id => faceLayer.children.find(el => el.dataset.button === id);
const padZone = layer.children[0];
const p1Btn = id => layer.children.find(el => el.dataset.button === id);
const read = () => {
  const inputs = [blankInput(), blankInput()];
  controls.readInputs(inputs);
  return inputs;
};

// Off by default: face touches do nothing.
faceBtn('A').dispatch('pointerdown', { pointerId: 1, clientX: 100, clientY: 100 });
ok(!read()[1].jump, 'ohne Modus kein P2-Touch');
faceBtn('A').dispatch('pointerup', { pointerId: 1 });

controls.setFaceToFace(true);
ok(controls.isFaceToFace(), 'Modus an');
ok(layer.classList.contains('face-to-face'), 'Layer-Klasse gesetzt');

// P2 button in top half -> only P2 (own mapping: A = jump).
faceBtn('A').dispatch('pointerdown', { pointerId: 2, clientX: 100, clientY: 100 });
let inputs = read();
ok(inputs[1].jump && inputs[1].jumpPressed, 'P2 A = Sprung');
ok(!inputs[0].jump, 'P1 unberührt');
faceBtn('A').dispatch('pointerup', { pointerId: 2 });
ok(!read()[1].jump, 'P2 losgelassen');

// Simultaneous fingers: P1 pad bottom-right, P2 pad top (client-left
// = P2's right because rotated). No mixing.
padZone.dispatch('pointerdown', { pointerId: 3, clientX: 200, clientY: 550 });
padZone.dispatch('pointermove', { pointerId: 3, clientX: 260, clientY: 550 });
facePadZone.dispatch('pointerdown', { pointerId: 4, clientX: 1000, clientY: 120 });
facePadZone.dispatch('pointermove', { pointerId: 4, clientX: 940, clientY: 120 });
inputs = read();
ok(inputs[0].right && !inputs[0].left, 'P1 Pad rechts');
ok(inputs[1].right && !inputs[1].left, 'P2 Pad: Client-links = eigenes Rechts');
ok(!inputs[0].jump && !inputs[1].jump, 'keine Vermischung');
// P2 pad client-down = own up (climb), P1 unaffected.
facePadZone.dispatch('pointermove', { pointerId: 4, clientX: 1000, clientY: 180 });
inputs = read();
ok(inputs[1].up, 'P2 Pad Client-runter = eigenes Hoch');
padZone.dispatch('pointerup', { pointerId: 3 });
facePadZone.dispatch('pointerup', { pointerId: 4 });
inputs = read();
ok(!inputs[0].right && !inputs[1].right && !inputs[1].up, 'alles losgelassen');

// P2 pause button pauses once.
faceBtn('PAUSE').dispatch('pointerdown', { pointerId: 5, clientX: 600, clientY: 60 });
ok(pauses === 1, 'P2 Pause feuert einmal');
faceBtn('PAUSE').dispatch('pointerup', { pointerId: 5 });

// Switching off with held finger: no stuck input.
faceBtn('B').dispatch('pointerdown', { pointerId: 6, clientX: 100, clientY: 100 });
ok(read()[1].run, 'P2 B = Rennen');
controls.setFaceToFace(false);
inputs = read();
ok(!inputs[1].run && !controls.isFaceToFace(), 'Wechsel: nichts hängt');
ok(!layer.classList.contains('face-to-face'), 'Layer-Klasse entfernt');
// Normal local mode still works (P1 touch).
p1Btn('A').dispatch('pointerdown', { pointerId: 7, clientX: 100, clientY: 500 });
ok(read()[0].jump, 'normaler Modus unverändert');
p1Btn('A').dispatch('pointerup', { pointerId: 7 });
controls.destroy();

// Static wiring: mode button + version.
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
ok(html.includes('id="flowFace"') && html.includes('2P Touch gegenüber'), 'Modus-Button');
ok(html.includes('V12.2'), 'Version im Titel');
ok(main.includes('setFaceToFace') && main.includes('faceToFace:'), 'Main-Verdrahtung');

console.log(`v12-1: ${checks} checks ok`);
