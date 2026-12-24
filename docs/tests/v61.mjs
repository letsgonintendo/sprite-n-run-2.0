// V61 (Leon): Hauptmenue zwei Klicks/Taps - erster waehlt aus und
// vergroessert (Fokus), zweiter auf denselben Punkt oeffnet.
import { readFileSync } from 'node:fs';
let ok = 0; const t = (c, m) => { if (!c) throw new Error(m); ok++; };
const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
t(html.includes('V61') && sw.includes('sprite-n-run-v61'), 'Version V61 + Cache');
t(html.includes('1× tippen auswählen · 2× tippen öffnen'), 'Hinweis zwei Taps');
t(css.includes('.fly-item,.cat-bar{min-height:56px'), 'Hitbox-Hoehe unveraendert');
for (const id of ['versusLocal','versusOnline','profileButton','photoButton','settingsButton']) {
  t(mainSrc.includes(`mainMenuSecondTap('${id}', event)`), `${id} zwei Klicks`);
}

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
    (this.listeners.click || []).forEach(fn =>
      fn({ currentTarget: this, detail, stopPropagation() {}, preventDefault() {} }));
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
  addEventListener() {}
};
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.requestAnimationFrame = () => {};
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [], vibrate: () => {} }, configurable: true });
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.screen = {};
let nowMs = 1000;
Object.defineProperty(globalThis, 'performance', { value: { now: () => (nowMs += 400) }, configurable: true });

for (const id of ['versusLocal','versusOnline','profileButton','photoButton','settingsButton']) {
  document.getElementById(id).classList.add('fly-item', 'cat-bar');
}
await import('../src/main.js');
byId.titleStart.click(1);
t(document.body.dataset.screen === 'main', 'Start -> Hauptmenue');
// Erster Tap auf Versus Online: nur auswaehlen/vergroessern, nicht oeffnen.
byId.versusOnline.click(1);
t(document.body.dataset.screen === 'main', '1. Tap oeffnet nicht');
t(byId.versusOnline.classList.contains('focused') &&
  byId.versusOnline.classList.contains('selected') &&
  byId.versusOnline.classList.contains('main-armed') &&
  byId.versusOnline.dataset.armed === 'true', '1. Tap waehlt aus + vergroessert');
// Tap auf anderen Punkt wechselt nur die Auswahl.
byId.settingsButton.click(1);
t(document.body.dataset.screen === 'main', 'Wechsel-Tap oeffnet nicht');
t(byId.settingsButton.classList.contains('main-armed') &&
  !byId.versusOnline.classList.contains('main-armed'), 'Auswahl wechselt');
// Zweiter Tap auf denselben Punkt oeffnet.
byId.settingsButton.click(1);
t(document.body.dataset.screen === 'settings', '2. Tap oeffnet Kategorie');
// Zurueck ins Hauptmenue: Auswahl muss neu per erstem Tap bestaetigt werden.
byId.settingsBack.click(0);
t(document.body.dataset.screen === 'main', 'Zurueck ins Hauptmenue');
byId.settingsButton.click(1);
t(document.body.dataset.screen === 'main', 'Nach Rueckkehr wieder 1. Tap nur Auswahl');
byId.settingsButton.click(1);
t(document.body.dataset.screen === 'settings', 'Nach Rueckkehr 2. Tap oeffnet');
console.log('v61', ok, 'ok');
