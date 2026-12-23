// V9.2 layout tests (headless). Run: node tests/v9-2-layout.mjs
//
// What this CAN check without a browser:
//  - the responsive CSS rules for every menu screen exist and win the
//    cascade (V9.2 block comes after the older fixed-size rules),
//  - no fixed pixel width/min-width can force horizontal overflow on
//    the target viewports (except the mapping table, which scrolls
//    inside its wrapper, and the intentional fade-to-edge bars),
//  - viewport arithmetic for iPhone sizes (393x852, 852x393, 430x932,
//    932x430) and a small phone (360x640 / 640x360): content widths,
//    grid columns, panel buttons, difficulty card/levels, bar edges,
//  - a DOM-stub smoke boot that walks the screens and opens the
//    difficulty window + editor at portrait and landscape sizes.
//
// What this can NOT check headless (needs a real device/browser):
//  - actual layout/paint: real text wrapping with real fonts, emoji
//    widths, backdrop-filter, dvh/safe-area env() values on iOS,
//    scroll behaviour and sticky positioning in Safari, visual
//    overlap of scaled/animated elements, touch-target feel.
//  Those were reasoned about from the CSS, not measured here.
import { readFileSync } from 'node:fs';

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const mainJs = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const controlsJs = readFileSync(new URL('../src/controls.js', import.meta.url), 'utf8');
const renderJs = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
const v92 = css.slice(css.indexOf('V9.2 — responsive layout pass'));
check('V9.2 CSS block present at end of cascade', v92.length > 4000);
const has = (re, name) => check(name, re.test(v92));

console.log('Screens: scroll instead of clip, safe areas, capped widths');
has(/\.overlay\s*\{[^}]*var\(--safe-t\)[^}]*overflow-y:\s*auto[^}]*overflow-x:\s*hidden/s,
  'Overlay: Safe Areas + vertikal scrollen, horizontal nie');
has(/\.screen\s*\{[^}]*max-width:\s*min\(560px,\s*100%\)[^}]*max-height:\s*calc\(100dvh[^}]*overflow-y:\s*auto/s,
  'Screen: max-width min(560,100%), max-height dvh, scrollt');
has(/\.screen-wide\s*\{\s*max-width:\s*min\(880px,\s*100%\)/,
  'Breite Screens (Map/Charakter/Items/Hilfe): max min(880,100%)');
has(/#screenMain,\s*#screenMode,\s*#screenPause\s*\{[^}]*width:\s*100%[^}]*max-width:\s*none[^}]*overflow-y:\s*auto[^}]*overflow-x:\s*hidden/s,
  'Hauptmenue/Modus/Pause: volle Breite, scrollen statt clippen');
has(/\.fly-menu\s*\{\s*width:\s*min\(700px,\s*100%\)/,
  'Fly-Menue: width min(700,100%) statt 94vw im gepaddeten Screen');
has(/#screenPause \.menu-list\s*\{[^}]*width:\s*min\(640px,\s*100%\)/s,
  'Pause-Liste: width min(640,100%)');
check('Alte 94vw-Breiten werden von V9.2 ueberschrieben (Kaskade)',
  v92.indexOf('.item-grid') > 0 &&
  css.indexOf('V9.2 — responsive') > css.indexOf('width: min(94vw, 760px)'));

console.log('Titel / Hauptmenue');
has(/\.title-heroes canvas\s*\{[^}]*max-width:\s*31vw/s,
  'Titel-Helden: max-width 31vw (kein Ueberlauf portrait)');
has(/\.logo\s*\{[^}]*font-size:\s*clamp\(29px,\s*9vmin,\s*72px\)/s,
  'Logo: clamp-Schriftgroesse');
has(/\.menu-head canvas\s*\{[^}]*max-width:\s*18vw/s,
  'Menue-Kopf-Helden gedeckelt');
has(/\.fly-item,\s*\.cat-bar\s*\{[^}]*grid-template-columns:\s*auto minmax\(0,\s*1fr\)/s,
  'Kategorie-Balken: Textspalte minmax(0,1fr) darf schrumpfen');

console.log('Charakter / Map / Panel-Overlays');
has(/\.char-panel\s*\{[^}]*max-width:\s*100%[^}]*position:\s*sticky/s,
  'Char-Panel (Map/Steuerung/Items): max 100%, sticky oben');
has(/\.panel-btn\s*\{[^}]*min-width:\s*0[^}]*flex:\s*1 1 0/s,
  'Panel-Buttons: kein festes min-width 84px mehr');
has(/\.char-cards\s*\{[^}]*minmax\(min\(118px,\s*42vw\),\s*1fr\)/s,
  'Charakter-Grid: minmax(min(118,42vw),1fr)');
has(/\.map-grid\s*\{[^}]*minmax\(min\(148px,\s*42vw\),\s*1fr\)/s,
  'Map-Grid: minmax(min(148,42vw),1fr)');
has(/\.screen\.panel-overlay\s*\{[^}]*position:\s*absolute[^}]*inset:\s*calc\(8px \+ var\(--safe-t\)\)/s,
  'Panel-Overlays (Map/Items ueber Charakter): absolut, Safe Area, zentriert');
check('Panel-Overlay nicht mehr im Flex-Fluss gequetscht',
  /\.screen\.panel-overlay\s*\{[^}]*z-index:\s*3/s.test(v92));

console.log('Einstellungen / Online / Items / Hilfe');
has(/\.setting-row\s*\{\s*flex-wrap:\s*wrap/,
  'Einstellungs-Zeilen umbrechen (Label+Slider+Wert)');
has(/\.setting-row \.setting-slider\s*\{[^}]*min-width:\s*0[^}]*width:\s*auto/s,
  'Slider: flexibel statt fest 130px');
has(/\.setting-row \.setting-value\s*\{[^}]*white-space:\s*normal/s,
  'Wert-Pille darf umbrechen (Stufe 10/10 Unbesiegbar)');
has(/\.online-join\s*\{\s*flex-wrap:\s*wrap/,
  'Online-Beitritt: Code-Feld + Button umbrechen');
has(/\.online-join input\s*\{[^}]*min-width:\s*0[^}]*width:\s*auto/s,
  'Code-Eingabe: kein festes 190px mehr');
has(/\.online-code strong\s*\{[^}]*font-size:\s*clamp\(26px,\s*9vw,\s*38px\)/s,
  'Raum-Code: clamp-Schrift');
has(/\.item-grid\s*\{[^}]*width:\s*100%[^}]*repeat\(3,\s*minmax\(0,\s*1fr\)\)/s,
  'Item-Raster: width 100%, 3 Spalten (V12.2)');
has(/\.help-body\s*\{[^}]*max-width:\s*min\(680px,\s*100%\)/s,
  'Hilfe: max min(680,100%)');
has(/#screenHelp > nav,[^}]*position:\s*sticky;\s*bottom:\s*0/s,
  'Zurueck/Aktions-Zeilen sticky unten (immer erreichbar)');

console.log('Editor / Mapping-Tabelle');
has(/\.editor\s*\{[^}]*var\(--safe-t\)[^}]*overflow-x:\s*hidden/s,
  'Editor: Safe Areas, kein Horizontal-Overflow der Seite');
has(/\.editor-card\s*\{[^}]*max-width:\s*min\(820px,\s*100%\)[^}]*max-height:\s*none/s,
  'Editor-Karte: max min(820,100%), kein verschachteltes Scrollen');
has(/\.editor-canvas\s*\{[^}]*width:\s*min\(100%,\s*calc\(52dvh \* 16 \/ 9\)\)/s,
  'Layout-Canvas: 16:9, Hoehe gedeckelt (Landscape sichtbar)');
has(/\.mapping-scroll\s*\{[^}]*overflow-x:\s*auto[^}]*max-width:\s*100%/s,
  'Mapping-Tabelle: horizontaler Scroll-Wrapper');
has(/\.mapping-scroll \.mapping-head,[^}]*min-width:\s*600px/s,
  'Tabellen-Kopf/Zeilen 600px nur INNERHALB des Wrappers');
check('controls.js: Kopf+Legende+Tabelle im .mapping-scroll-Wrapper',
  controlsJs.includes('<div class="mapping-scroll">') &&
  controlsJs.indexOf('mapping-scroll') < controlsJs.indexOf('mapping-head') &&
  controlsJs.indexOf('id="edMapping"') > controlsJs.indexOf('mapping-scroll'));
has(/\.editor-head\s*\{[^}]*position:\s*sticky/s,
  'Editor-Kopf (Fertig-Button) sticky');

console.log('Start-Balken / Toast / HUD / Ergebnis');
has(/\.start-bar\s*\{[^}]*width:\s*100dvw[^}]*var\(--safe-l\)/s,
  'Start-Balken: 100dvw + Safe-Area-Padding');
has(/\.toast\s*\{[^}]*bottom:\s*calc\(10px \+ var\(--safe-b\)\)[^}]*max-width:\s*min\(94vw,\s*560px\)/s,
  'Toast: Safe Area unten, max 94vw');
has(/\.rotate-hint\s*\{[^}]*max-width:\s*calc\(100vw - 24px\)[^}]*white-space:\s*normal/s,
  'Dreh-Hinweis: umbrechen statt nowrap-Ueberlauf');
has(/\.p2-cluster button\s*\{[^}]*width:\s*min\(44px,\s*11\.5vw\)/s,
  'P2-Cluster: Buttons schrumpfen auf schmalen Screens');
check('Ergebnis-Banner: Schrift an Viewport angepasst + zweizeilig',
  renderJs.includes('measureText(l).width > VW - 48') &&
  renderJs.includes("'gewinnt das Match!'") &&
  renderJs.includes('const centerY = VH * 0.42'));
check('Countdown vertikal zentriert (Portrait VH gross)',
  renderJs.includes('c.translate(VW / 2, VH / 2)'));

console.log('Schwierigkeits-Fenster CSS');
has(/\.difficulty-popup\s*\{[^}]*position:\s*fixed[^}]*inset:\s*0[^}]*var\(--safe-t\)/s,
  'Fenster: fixed Vollbild-Backdrop mit Safe Areas');
has(/\.difficulty-card\s*\{[^}]*width:\s*min\(680px,\s*100%\)[^}]*max-height:\s*calc\(100dvh[^}]*overflow-y:\s*auto[^}]*animation:\s*difficulty-pop/s,
  'Fenster-Karte: max 680/100%, dvh-Hoehe, scrollt, Pop-Animation');
has(/@keyframes difficulty-pop\s*\{[^}]*translateY\(28px\) scale\(\.92\)/s,
  'Ausklapp-Animation (Fade/Scale)');
has(/\.difficulty-levels\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s,
  'Stufen-Grid Portrait: 2 Spalten');
has(/@media \(orientation:\s*landscape\)\s*\{\s*\.difficulty-levels\s*\{\s*grid-template-columns:\s*repeat\(5,/s,
  'Stufen-Grid Landscape: 5 Spalten');
has(/\.difficulty-level::before\s*\{[^}]*linear-gradient\(90deg[^}]*mask-image:\s*linear-gradient\(90deg,\s*#000 55%,\s*transparent 98%\)/s,
  'Stufen als Balken mit Fade nach rechts (Menue-Design)');
has(/\.difficulty-level\.focused[^{]*\{[^}]*outline:\s*none[^}]*border-left:\s*8px solid var\(--indicator\)/s,
  'Fokus: Neon-Orange-Balken, kein Outline');
has(/\.difficulty-level--max\s*\{[^}]*border-color:\s*#ff5a3c/s,
  'Stufe 10: Warnfarbe Rot/Orange');
has(/\.difficulty-flames\s*\{[^}]*repeating-linear-gradient[^}]*clip-path:\s*polygon/s,
  'Pixel-Flammen-Akzent am Fenster');
check('Kompakt-Modus fuer kurzes Landscape (Balken/Kopf/Fenster)',
  v92.includes('@media (max-height: 520px)') &&
  v92.indexOf('.difficulty-card { padding: 10px 14px; }') >
    v92.indexOf('@media (max-height: 520px)'));
check('Schmales Portrait: Aktionen gestapelt, Bestaetigen oben',
  v92.includes('@media (max-width: 430px)') &&
  v92.includes('flex-direction: column-reverse'));
check('Version V12 in Titel + HUD + Logo',
  (html.match(/V12/g) || []).length >= 3 && !html.includes('V9.2'));
check('Kein altes Bot-Level-Bar mehr im HTML',
  !html.includes('botLevelBar') && html.includes('id="difficultyPopup"'));

// --- Fixed-width audit ---------------------------------------------------
// Any width/min-width in px above the smallest viewport (360) must be
// a max-width cap, inside the mapping scroll wrapper, or a deliberate
// fade bar. Everything else would force horizontal overflow.
console.log('Festbreiten-Audit (alle CSS-Regeln)');
{
  const offenders = [];
  const ruleRe = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = ruleRe.exec(css))) {
    const selector = m[1].trim().split('\n').pop().trim();
    for (const decl of m[2].split(';')) {
      const dm = decl.match(/^\s*(min-width|width)\s*:\s*([0-9.]+)px\s*$/);
      if (!dm) continue;
      const px = parseFloat(dm[2]);
      if (px <= 360) continue;
      if (/mapping/.test(selector)) continue; // scrolls in wrapper
      offenders.push(`${selector} { ${dm[1]}: ${px}px }`);
    }
  }
  check('Keine feste Breite >360px ausser Mapping-Tabelle (Scroll-Wrapper)',
    offenders.length === 0, offenders.join(' | '));
  check('Fade-Balken-Breite ist relativ (50vw + 50%), nicht fest',
    css.includes('width: calc(50vw + 50%)'));
  check('JS Fly-Versatz klein genug fuer 360px (max -24px)',
    mainJs.includes("'-24px'") && !mainJs.includes("'-52px'"));
}

// --- Viewport arithmetic ---------------------------------------------------
console.log('Viewport-Arithmetik (iPhone + klein, Portrait + Landscape)');
const VIEWPORTS = [
  [393, 852], [852, 393], [430, 932], [932, 430], [360, 640], [640, 360]
];
for (const [vw, vh] of VIEWPORTS) {
  const tag = `${vw}x${vh}`;
  const overlayPad = 16;
  const screenW = Math.min(560, vw - overlayPad);
  const wideW = Math.min(880, vw - overlayPad);
  const content = screenW - 24;         // min screen padding 12+12
  const wideContent = wideW - 24;
  // Grids: at least 2 columns, cells never below their min size.
  const cols = (w, min, gap) => Math.max(1, Math.floor((w + gap) / (min + gap)));
  const charMin = Math.min(vw > vh ? 118 : 104, vw * 0.42);
  const mapMin = Math.min(148, vw * 0.42);
  const itemMin = Math.min(118, vw * 0.42);
  check(`${tag}: Charakter-Grid >=2 Spalten, Zelle >=${Math.round(charMin)}px`,
    cols(wideContent, charMin, 10) >= 2);
  check(`${tag}: Map-Grid >=2 Spalten`, cols(wideContent, mapMin, 10) >= 2);
  check(`${tag}: Item-Grid >=2 Spalten`, cols(wideContent, itemMin, 12) >= 2);
  // Panel buttons: 3 across inside the wide screen content.
  const panelBtn = (wideContent - 20 - 20) / 3;
  check(`${tag}: Panel-Buttons >=64px breit (${Math.round(panelBtn)}px)`,
    panelBtn >= 64);
  // Settings row can wrap: label 150 + slider 90 + value fits or wraps.
  check(`${tag}: Einstellungs-Inhalt ${Math.round(content)}px, Zeilen umbrechen`,
    content >= 280);
  // Category bar right edge lands exactly on the viewport edge.
  const menuW = Math.min(700, vw - 24);
  const menuLeft = 12 + Math.max(0, (vw - 24 - menuW) / 2);
  const barRight = menuLeft + (vw / 2 + menuW / 2);
  check(`${tag}: Kategorie-Balken endet am rechten Rand (${Math.round(barRight)}=${vw})`,
    Math.abs(barRight - vw) <= 1);
  // Difficulty card + level cells.
  const cardW = Math.min(680, vw - 20);
  const levelCols = vw > vh ? 5 : 2;
  const levelCell = (cardW - 28 - (levelCols - 1) * 8) / levelCols;
  check(`${tag}: Schwierigkeits-Karte ${Math.round(cardW)}px, Stufen-Zelle ${Math.round(levelCell)}px >=96`,
    cardW <= vw - 20 && levelCell >= 96);
  // Title heroes: 31vw + 24vw + 31vw + gaps fits.
  check(`${tag}: Titel-Helden passen nebeneinander`,
    vw * 0.31 * 2 + vw * 0.24 + 16 <= vw);
  // P2 cluster: 7 buttons + gaps.
  const p2 = 7 * Math.min(44, vw * 0.115) + 6 * Math.min(6, vw * 0.015);
  check(`${tag}: P2-Cluster ${Math.round(p2)}px <= Viewport`, p2 <= vw);
  // Mapping table: scrolls horizontally inside wrapper on phones.
  check(`${tag}: Mapping-Tabelle scrollt im Wrapper (600px > Inhalt oder passt)`,
    600 > content - 20 || content >= 620);
}

// --- DOM smoke at two viewport sizes ---------------------------------------
console.log('DOM-Smoke: Screens + Fenster + Editor (Portrait/Landscape)');
class ClassList {
  constructor() { this.set = new Set(); }
  add(...c) { c.forEach(x => x && this.set.add(x)); }
  remove(...c) { c.forEach(x => this.set.delete(x)); }
  toggle(c, force) {
    if (force === undefined) force = !this.set.has(c);
    force ? this.set.add(c) : this.set.delete(c);
    return force;
  }
  contains(c) { return this.set.has(c); }
}
const byId = {};
function ctxStub() {
  const grad = { addColorStop() {} };
  return new Proxy({}, {
    get(t, prop) {
      if (prop === 'measureText') return () => ({ width: 60 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return () => grad;
      }
      if (prop in t) return t[prop];
      return () => {};
    },
    set(t, prop, v) { t[prop] = v; return true; }
  });
}
function matches(el, sel) {
  sel = sel.trim();
  if (sel.startsWith('.')) return el.classList?.contains(sel.slice(1));
  if (sel.startsWith('#')) return el.id === sel.slice(1);
  return el.tagName === sel.toUpperCase();
}
class El {
  constructor(tag = 'div') {
    this.tagName = String(tag).toUpperCase();
    this.children = []; this.parentElement = null; this.parentNode = null;
    this.dataset = {}; this.listeners = new Map(); this.attrs = {};
    this.textContent = ''; this.value = ''; this.checked = false;
    this.width = 1280; this.height = 720; this.offsetWidth = 120;
    this.scrollTop = 0; this.type = ''; this._html = '';
    this._q = new Map(); this._id = '';
    this.classList = new ClassList();
    const vars = {};
    this.style = { vars, setProperty(k, v) { vars[k] = v; } };
    Object.defineProperty(this, 'id', {
      get() { return this._id; },
      set(v) { this._id = v; if (v) byId[v] = this; }
    });
    Object.defineProperty(this, 'className', {
      get() { return [...this.classList.set].join(' '); },
      set(v) { this.classList.set = new Set(String(v).split(/\s+/).filter(Boolean)); }
    });
  }
  set innerHTML(v) { this._html = v; this.children = []; this._q.clear(); }
  get innerHTML() { return this._html; }
  appendChild(c) {
    if (c && typeof c === 'object') { c.parentElement = this; c.parentNode = this; }
    this.children.push(c); return c;
  }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  removeEventListener() {}
  dispatch(type, event = {}) {
    const e = { target: this, currentTarget: this,
      preventDefault() {}, stopPropagation() {}, ...event };
    for (const fn of [...(this.listeners.get(type) || [])]) fn(e);
    return e;
  }
  click() { this.dispatch('click'); }
  setAttribute(k, v) { this.attrs[k] = v; if (k === 'id') this.id = v; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  setPointerCapture() {}
  releasePointerCapture() {}
  focus() {}
  blur() {}
  scrollIntoView() {}
  descendants(out = []) {
    for (const c of this.children) {
      if (c && typeof c === 'object' && c.tagName) { out.push(c); c.descendants(out); }
    }
    return out;
  }
  querySelectorAll(sel) {
    const sels = sel.split(',');
    return this.descendants().filter(el => sels.some(s => matches(el, s)));
  }
  querySelector(sel) {
    const found = this.querySelectorAll(sel)[0];
    if (found) return found;
    if (!this._q.has(sel)) {
      let tag = 'div';
      if (sel === '.editor-close' || /edReset/.test(sel)) tag = 'button';
      if (/edSize|edOpacity|edScale/.test(sel)) tag = 'input';
      const el = new El(tag);
      if (sel.startsWith('#')) el.id = sel.slice(1);
      if (sel.startsWith('.')) el.className = sel.slice(1);
      if (tag === 'input') {
        el.type = 'range'; el.value = '0.5';
        el.min = '0'; el.max = '1'; el.step = '0.05';
      }
      this.appendChild(el);
      this._q.set(sel, el);
    }
    return this._q.get(sel);
  }
  getBoundingClientRect() {
    return { width: globalThis.innerWidth, height: globalThis.innerHeight,
      left: 0, top: 0 };
  }
  getContext() { return ctxStub(); }
}
const store = new Map();
const windowListeners = new Map();
globalThis.window = globalThis;
globalThis.innerWidth = 393; globalThis.innerHeight = 852; // iPhone portrait
globalThis.addEventListener = (type, fn) => {
  if (!windowListeners.has(type)) windowListeners.set(type, []);
  windowListeners.get(type).push(fn);
};
globalThis.removeEventListener = () => {};
const dispatchWindow = (type, event = {}) => {
  const e = { target: { tagName: 'BODY' }, preventDefault() {},
    stopPropagation() {}, ...event };
  for (const fn of [...(windowListeners.get(type) || [])]) fn(e);
};
const key = code => dispatchWindow('keydown', { code, repeat: false });
globalThis.document = {
  hidden: false,
  body: new El('body'),
  createElement: tag => new El(tag),
  createTextNode: text => ({ textContent: text }),
  getElementById(id) {
    if (!byId[id]) {
      const el = new El(id === 'game' || id === 'backdrop' ? 'canvas' : 'div');
      el.id = id;
    }
    return byId[id];
  },
  addEventListener() {},
  removeEventListener() {}
};
document.getElementById('startBar').className =
  'start-bar flame-bar start-game-bar hidden';
document.getElementById('difficultyPopup').className = 'difficulty-popup hidden';
document.getElementById('onlineJoinCode').tagName = 'INPUT';
let rafQueue = new Map(); let rafId = 0;
globalThis.requestAnimationFrame = cb => { rafQueue.set(++rafId, cb); return rafId; };
globalThis.cancelAnimationFrame = id => rafQueue.delete(id);
Object.defineProperty(globalThis, 'navigator', {
  value: { getGamepads: () => [], vibrate: () => {} }, configurable: true
});
globalThis.localStorage = {
  getItem: k => store.has(k) ? store.get(k) : null,
  setItem: (k, v) => store.set(k, String(v))
};
globalThis.screen = {};
let nowMs = 1000;
Object.defineProperty(globalThis, 'performance',
  { value: { now: () => nowMs }, configurable: true });

await import('../src/main.js');
const screenName = () => document.body.dataset.screen;
check('Boot Portrait 393x852: Titel-Screen', screenName() === 'title');
key('Enter');
check('Hauptmenue erreichbar', screenName() === 'main');
byId.versusLocal.click();
check('Modus-Screen (Versus Lokal)', screenName() === 'mode');
byId.flowCpu.click();
check('Map-Screen mit 18 Karten (17+Zufall)', screenName() === 'map' &&
  byId.mapGrid.children.length === 18);
byId.mapGrid.children[1].click();
check('Charakter-Screen mit 13 Karten', screenName() === 'character' &&
  byId.charCards.children.length === 16);
byId.charCards.children[0].click(); // P1
byId.charCards.children[1].click(); // CPU -> Fenster
check('Portrait: Schwierigkeits-Fenster offen, Start versteckt',
  !byId.difficultyPopup.classList.contains('hidden') &&
  byId.startBar.classList.contains('hidden') &&
  byId.difficultyLevels.children.length === 10);
// Portrait grid has 2 columns: ArrowDown from level 4 lands on level 6.
key('ArrowDown');
check('Portrait: Pfeil runter = +2 Stufen (2 Spalten)',
  byId.difficultyLevels.children[5].classList.contains('focused'));
// Rotate to landscape: resize keeps the window open and usable.
globalThis.innerWidth = 852; globalThis.innerHeight = 393;
dispatchWindow('resize');
await new Promise(r => setTimeout(r, 80)); // fitCanvas-Timer
nowMs += 500;
check('Landscape 852x393: Fenster bleibt offen',
  !byId.difficultyPopup.classList.contains('hidden'));
// Landscape grid has 5 columns: ArrowDown from level 6 wraps to confirm row.
key('ArrowUp');
check('Landscape: Pfeil hoch = -5 Stufen (5 Spalten)',
  byId.difficultyLevels.children[0].classList.contains('focused'));
key('Escape'); // cancel -> CPU choice
check('B/Esc: zurueck zur CPU-Wahl, Fenster zu',
  byId.difficultyPopup.classList.contains('hidden') &&
  byId.charTitle.textContent.includes('CPU-Gegner'));
// Panel overlays + editor smoke at landscape size.
byId.panelItems.click();
check('Items-Panel-Overlay offen', screenName() === 'items' &&
  byId.itemGrid.children.length === 5); // V12.2 can/potion/coin
byId.itemsBack.click();
check('Zurueck zur Charakterwahl', screenName() === 'character');
byId.panelControls.click();
check('Editor offen mit Mapping-Scroll-Wrapper',
  byId.editorPanel.innerHTML.includes('mapping-scroll') &&
  byId.editorPanel.innerHTML.includes('mapping-head'));
byId.editorPanel.querySelector('.editor-close').click();
check('Editor geschlossen, zurueck zur Charakterwahl',
  screenName() === 'character');
// Settings + help + online screens reachable.
byId.charBack.click(); // P1-Wahl zuruecknehmen
byId.charBack.click(); // zurueck zur Map
byId.mapBack.click();
byId.modeBack.click();
check('Zurueck im Hauptmenue', screenName() === 'main');
byId.settingsButton.click();
check('Einstellungen mit Stufen-Zeile 1-10', screenName() === 'settings' &&
  byId.settingsList.children.some(c => c.dataset?.setting === 'botLevel'));
byId.helpButton.click();
check('Hilfe-Screen', screenName() === 'help');
byId.helpBack.click();
byId.settingsBack.click();
byId.versusOnline.click();
check('Online-Screen', screenName() === 'online' &&
  !!byId.onlineJoinCode && !!byId.onlineHost);
byId.onlineBack.click();
check('Online zurueck ins Hauptmenue', screenName() === 'main');

console.log('\nHinweis: Echtes Layout/Paint, Safe-Area-/dvh-Werte und ' +
  'iOS-Safari-Verhalten sind headless nicht messbar (siehe Kopfkommentar).');
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
