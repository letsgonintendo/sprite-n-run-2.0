// DOM-stub smoke test: boots main.js (menu, controls, renderer, loop)
// without a browser and simulates starting a CPU match + a few seconds.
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
    this.tagName = tag; this.children = []; this.style = {}; this.dataset = {};
    this.classList = new ClassList(); this.listeners = {}; this.textContent = '';
    this.width = 1280; this.height = 720; this.offsetWidth = 100; this.value = 'grassland';
    this.checked = false;
  }
  set innerHTML(v) { this._html = v; if (!v) this.children = []; }
  get innerHTML() { return this._html || ''; }
  appendChild(c) { this.children.push(c); return c; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  removeEventListener() {}
  setAttribute() {}
  setPointerCapture() {}
  querySelector() { return new El(); }
  querySelectorAll() { return []; }
  getBoundingClientRect() { return { width: 1200, height: 675, left: 0, top: 0 }; }
  getContext() { return ctxStub(); }
  click() { (this.listeners.click || []).forEach(fn => fn({ currentTarget: this, stopPropagation() {}, preventDefault() {} })); }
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
let rafCallback = null;
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.requestAnimationFrame = cb => { rafCallback = cb; };
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [], vibrate: () => {} }, configurable: true });
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.screen = {};
Object.defineProperty(globalThis, 'performance', { value: { now: () => 0 }, configurable: true });

await import('../src/main.js');
console.log('boot ok');
// V9.2 flow: Versus Lokal -> Gegen CPU -> Map -> P1 waehlt -> CPU-Gegner
// -> Schwierigkeits-Fenster -> Stufe bestaetigen -> Start Game?
byId.versusLocal.click();
byId.flowCpu.click();
byId.mapGrid.children[1].click(); // first real map (after Zufall)
byId.charCards.children[2].click(); // P1: Jesse der Cowboy (nicht Default!)
if (!byId.startBar.classList.contains('hidden')) {
  throw new Error('Start Game darf erst nach CPU-Wahl erscheinen');
}
byId.charCards.children[5].click(); // CPU: Bruno der Ritter
if (byId.difficultyPopup.classList.contains('hidden')) {
  throw new Error('Schwierigkeits-Fenster fehlt nach CPU-Wahl');
}
if (!byId.startBar.classList.contains('hidden')) {
  throw new Error('Start Game darf erst nach Stufen-Bestaetigung erscheinen');
}
byId.difficultyLevels.children[4].click(); // Tap auf Stufe 5 = bestaetigen
if (!byId.difficultyPopup.classList.contains('hidden')) {
  throw new Error('Schwierigkeits-Fenster muss nach Bestaetigung zu sein');
}
if (byId.startBar.classList.contains('hidden')) {
  throw new Error('Start Game fehlt nach Stufen-Bestaetigung');
}
byId.startBar.click();
console.log('match started, playing =', document.body.classList.contains('playing'));
if (!document.body.classList.contains('playing')) throw new Error('match did not start');
let now = 0;
for (let i = 0; i < 360; i++) {
  const cb = rafCallback; rafCallback = null;
  now += 16.7;
  cb(now);
}
console.log('360 frames rendered ok');
console.log('HUD score1 =', byId.score1.textContent, '| score2 =', byId.score2.textContent);
console.log('HUD names =', byId.player1Name.textContent, '|', byId.player2Name.textContent);
// Gewaehlte Charaktere spielen wirklich (Cowboy=Lasso, Ritter=Wappen),
// nicht automatisch Sprite Bro Eins.
if (!byId.score1.textContent.startsWith('Lasso:')) throw new Error('HUD label P1 wrong: ' + byId.score1.textContent);
if (!byId.score2.textContent.startsWith('Wappen:')) throw new Error('HUD label P2 wrong: ' + byId.score2.textContent);
if (!byId.player1Name.textContent.includes('Jesse')) throw new Error('HUD name P1 wrong: ' + byId.player1Name.textContent);
if (!byId.player2Name.textContent.includes('Bruno')) throw new Error('HUD name P2 wrong: ' + byId.player2Name.textContent);
console.log('DOM SMOKE OK');
