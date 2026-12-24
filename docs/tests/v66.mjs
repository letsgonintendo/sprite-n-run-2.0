// V66 (Leon): Doppelt druecken jeder Menuepunkt jedes Untermenues
// wie Hauptmenue (.cat-bar) + Input-Auswahl (.mapping-bind);
// Layoutmenue (.editor-item) nicht betroffen.
import { readFileSync } from 'node:fs';
let ok = 0; const t = (c, m) => { if (!c) throw new Error(m); ok++; };
const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
t(html.includes('V66') && sw.includes('sprite-n-run-v66'), 'Version V66 + Cache');
t(html.includes('1× tippen auswählen · 2× tippen öffnen'), 'Hinweis zwei Taps');
t(css.includes('.fly-item,.cat-bar{min-height:56px'), 'Hitbox-Hoehe unveraendert');
t(mainSrc.includes("el.classList?.contains('cat-bar')"), 'alle cat-bar Untermenues doppelt');
t(mainSrc.includes("el.classList?.contains('mapping-bind')"), 'Input-Auswahl doppelt');
t(mainSrc.includes("contains('editor-item')) return null"), 'Layoutmenue ausgenommen');
t(css.includes('.mapping-bind.double-armed'), 'Input-Auswahl Armed-Stil');

// Verhaltenstest mit DOM-Stub (wie dom-smoke).
class ClassList {
  constructor() { this.set = new Set(); }
  add(...c) { c.forEach(x => this.set.add(x)); }
  remove(...c) { c.forEach(x => this.set.delete(x)); }
  toggle(c, force) { if (force === undefined) force = !this.set.has(c); force ? this.set.add(c) : this.set.delete(c); return force; }
  contains(c) { return this.set.has(c); }
}
function ctxStub() {
  const grad = { addColorStop() {} };
  return new Proxy({}, {
    get(t, prop) {
      if (prop === 'measureText') return () => ({ width: 60 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => grad;
      if (prop in t) return t[prop];
      return () => {};
    },
    set(t, prop, v) { t[prop] = v; return true; }
  });
}
class El {
  constructor(tag = 'div') {
    this.tagName = tag; this.children = []; this.dataset = {};
    this.style = { setProperty(k, v) { this[k] = v; } };
    this.classList = new ClassList(); this.listeners = {}; this.textContent = '';
    this.width = 1280; this.height = 720; this.offsetWidth = 100; this.value = 'grassland';
    this.checked = false; this.attrs = {};
  }
  set innerHTML(v) { this._html = v; if (!v) this.children = []; }
  get innerHTML() { return this._html || ''; }
  appendChild(c) { this.children.push(c); return c; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  removeEventListener() {}
  setAttribute(k, v) { this.attrs[k] = v; }
  setPointerCapture() {}
  querySelector() { return new El(); }
  querySelectorAll() { return []; }
  getBoundingClientRect() { return { width: 1200, height: 675, left: 0, top: 0 }; }
  getContext() { return ctxStub(); }
  click(detail = 0) {
    let stopped = false;
    const ev = { target: this, currentTarget: this, detail,
      stopPropagation() { stopped = true; },
      stopImmediatePropagation() { stopped = true; }, preventDefault() {} };
    for (const fn of (globalThis.__captureClick || [])) fn(ev);
    if (!stopped) (this.listeners.click || []).forEach(fn => fn(ev));
  }
}
const byId = {};
const optionValues = { optCourse: 'grassland', optStars: '5', optRounds: '2', optLives: '5', optRoulette: '7' };
globalThis.document = {
  body: new El('body'),
  getElementById(id) {
    if (!byId[id]) { byId[id] = new El(id === 'game' || id === 'backdrop' ? 'canvas' : 'div'); if (optionValues[id]) byId[id].value = optionValues[id]; }
    return byId[id];
  },
  createElement(tag) { return new El(tag); },
  addEventListener(type, fn, capture) { if (type === 'click' && capture) (globalThis.__captureClick ||= []).push(fn); }
};
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.requestAnimationFrame = () => {};
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [], vibrate: () => {} }, configurable: true });
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.screen = {};
let nowMs = 1000;
Object.defineProperty(globalThis, 'performance', { value: { now: () => (nowMs += 400) }, configurable: true });

for (const id of ['versusLocal','versusOnline','profileButton','photoButton','settingsButton',
  'flowCpu','flowLocal','flowFace','flow3p','flow4p','modeBack',
  'mobileSettingsButton','controllerSettingsButton','keyboardSettingsButton','controlsHubBack',
  'pauseResume','pauseRestart','pausePhoto','pauseControls','pauseMainMenu']) {
  document.getElementById(id).classList.add('fly-item', 'cat-bar');
}
await import('../src/main.js');
byId.titleStart.click(1);
t(document.body.dataset.screen === 'main', 'Start -> Hauptmenue');
// Hauptmenue: 1. Tap Auswahl, 2. Tap oeffnet Modus-Untermenue.
byId.versusLocal.click(1);
t(document.body.dataset.screen === 'main' && byId.versusLocal.classList.contains('double-armed'), 'Main 1. Tap nur Auswahl');
byId.versusLocal.click(1);
t(document.body.dataset.screen === 'mode', 'Main 2. Tap oeffnet');
// Untermenue wie Hauptmenue (Modus): ebenfalls doppelt.
byId.flowCpu.click(1);
t(document.body.dataset.screen === 'mode' && byId.flowCpu.classList.contains('double-armed'), 'Modus 1. Tap nur Auswahl');
byId.flowLocal.click(1);
t(document.body.dataset.screen === 'mode' && byId.flowLocal.classList.contains('double-armed') &&
  !byId.flowCpu.classList.contains('double-armed'), 'Modus Wechsel nur Auswahl');
byId.flowLocal.click(1);
t(document.body.dataset.screen === 'map', 'Modus 2. Tap oeffnet');
// Steuerungs-Hub (cat-bar): doppelt, Editor erst beim 2. Tap.
byId.mapBack.click(0); // zurueck Modus (menu-item direkt)
t(document.body.dataset.screen === 'mode', 'Zurueck Modus');
byId.modeBack.click(1);
t(document.body.dataset.screen === 'mode', 'ModeBack 1. Tap nur Auswahl');
byId.modeBack.click(1);
t(document.body.dataset.screen === 'main', 'ModeBack 2. Tap zurueck');
byId.settingsButton.click(1); byId.settingsButton.click(1);
t(document.body.dataset.screen === 'settings', 'Settings offen');
byId.controlsButton.click(1); // menu-item, kein cat-bar: direkt
t(document.body.dataset.screen === 'controlsHub', 'ControlsHub offen');
byId.mobileSettingsButton.click(1);
t(document.body.dataset.screen === 'controlsHub' &&
  byId.mobileSettingsButton.classList.contains('double-armed'), 'Hub 1. Tap nur Auswahl');
// Input-Auswahl (.mapping-bind): 1. Tap Auswahl, 2. Tap startet Belegung.
let bindStarts = 0;
const bind = new El('button'); bind.classList.add('mapping-bind');
bind.addEventListener('click', () => bindStarts++);
bind.click(1);
t(bindStarts === 0 && bind.classList.contains('double-armed'), 'Input-Auswahl 1. Tap nur Auswahl');
bind.click(1);
t(bindStarts === 1, 'Input-Auswahl 2. Tap startet Belegung');
// Layoutmenue (.editor-item): NICHT betroffen, direkt beim 1. Tap.
let layoutHits = 0;
const layout = new El('div'); layout.classList.add('editor-item');
layout.addEventListener('click', () => layoutHits++);
layout.click(1);
t(layoutHits === 1 && !layout.classList.contains('double-armed'), 'Layoutmenue direkt');
// Pause-Punkte (cat-bar) synthetisch: doppelt.
let pauseHits = 0;
byId.pauseResume.addEventListener('click', () => pauseHits++);
byId.pauseResume.click(1);
t(pauseHits === 0, 'Pause 1. Tap nur Auswahl');
byId.pauseResume.click(1);
t(pauseHits === 1, 'Pause 2. Tap oeffnet');
// Programmiert/Tastatur (detail=0) bestaetigt direkt.
byId.controlsHubBack.click(0);
byId.settingsBack.click(0);
byId.versusOnline.click(0);
t(document.body.dataset.screen === 'online', 'detail=0 direkt');
console.log('v66', ok, 'ok');
