// V9 Paket C: Charakter-Select-Flow (P1 -> CPU/P2 -> Start Game),
// B-Deselect, A/Start startet, Bot-Stufe 1-9, Charakter-Uebernahme
// ins Match + HUD, Hauptmenue-/Pause-Balken, Mapping-Tabelle mit
// Touch-Sperre fuer Controller/Tastatur und sichtbarem Fokus.
// Run: node tests/v9-menu.mjs
import assert from 'node:assert';
import { CHARACTERS } from '../src/config.js';
import { COURSES } from '../src/courses.js';
import { mappingEditableVia } from '../src/controls.js';

let n = 0;
const ok = (c, m, extra = '') => { assert.ok(c, m + ' ' + extra); n++; console.log('  ok  ', m); };

// --- Unit: Mapping-Sperre Matrix -------------------------------------------
console.log('Mapping-Sperre (mappingEditableVia)');
ok(!mappingEditableVia('touch', 'pad'), 'Controller darf Touch-Mapping NICHT bedienen');
ok(!mappingEditableVia('touch', 'gamepad'), 'Gamepad-Alias ebenfalls gesperrt');
ok(!mappingEditableVia('touch', 'keyboard'), 'Tastatur darf Touch-Mapping NICHT bedienen');
ok(mappingEditableVia('touch', 'touch'), 'Touch darf Touch-Mapping bedienen');
ok(mappingEditableVia('pad', 'pad'), 'Controller darf Controller-Mapping bedienen');
ok(mappingEditableVia('key', 'pad'), 'Controller darf Tastatur-Mapping bedienen');
ok(mappingEditableVia('pad', 'keyboard') && mappingEditableVia('key', 'keyboard'),
  'Tastatur darf Controller-/Tastatur-Mapping bedienen');
ok(mappingEditableVia('pad', 'touch') && mappingEditableVia('key', 'touch'),
  'Touch darf alles bedienen (Handy-Setup)');
ok(!mappingEditableVia('nope', 'pad'), 'Unbekannte Spalte abgelehnt');

// --- DOM stub ---------------------------------------------------------------
class ClassList {
  constructor(el) { this.el = el; this.set = new Set(); }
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
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => grad;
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
    this.disabled = false; this.width = 1280; this.height = 720;
    this.offsetWidth = 120; this.scrollTop = 0; this.type = '';
    this._html = ''; this._q = new Map(); this._id = '';
    this.classList = new ClassList(this);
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
  removeEventListener(type, fn) {
    const list = this.listeners.get(type) || [];
    this.listeners.set(type, list.filter(f => f !== fn));
  }
  dispatch(type, event = {}) {
    const e = { target: this, currentTarget: this, preventDefault() {}, stopPropagation() {}, ...event };
    for (const fn of [...(this.listeners.get(type) || [])]) fn(e);
    return e;
  }
  dispatchEvent(e) { this.dispatch(e.type, e); return true; }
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
      if (tag === 'input') { el.type = 'range'; el.value = '0.5'; el.min = '0'; el.max = '1'; el.step = '0.05'; }
      this.appendChild(el);
      this._q.set(sel, el);
    }
    return this._q.get(sel);
  }
  getBoundingClientRect() { return { width: 1200, height: 675, left: 0, top: 0 }; }
  getContext() { return ctxStub(); }
}
const store = new Map();
let pads = [];
let nowMs = 1000;
const windowListeners = new Map();
globalThis.window = globalThis;
globalThis.innerWidth = 1280; globalThis.innerHeight = 720;
globalThis.addEventListener = (type, fn) => {
  if (!windowListeners.has(type)) windowListeners.set(type, []);
  windowListeners.get(type).push(fn);
};
globalThis.removeEventListener = (type, fn) => {
  const list = windowListeners.get(type) || [];
  windowListeners.set(type, list.filter(f => f !== fn));
};
const dispatchWindow = (type, event = {}) => {
  const e = { target: { tagName: 'BODY' }, preventDefault() {}, stopPropagation() {}, ...event };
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
// Statische index.html-Struktur spiegeln (Balken/Klassen).
for (const [id, cat] of [['versusLocal', 'local'], ['versusOnline', 'online'], ['settingsButton', 'settings']]) {
  const el = document.getElementById(id);
  el.className = `fly-item cat-bar cat-${cat}`; el.dataset.cat = cat;
}
for (const [id, cat] of [['pauseResume', 'resume'], ['pauseRestart', 'restart'],
  ['pauseControls', 'controls'], ['pauseMainMenu', 'mainmenu']]) {
  const el = document.getElementById(id);
  el.className = `fly-item cat-bar pause-bar cat-${cat}`; el.dataset.cat = cat;
}
document.getElementById('startBar').className = 'start-bar flame-bar start-game-bar hidden';
const difficultyPopup = document.getElementById('difficultyPopup');
difficultyPopup.className = 'difficulty-popup hidden';
document.getElementById('onlineJoinCode').tagName = 'INPUT';

let rafQueue = new Map(); let rafId = 0;
globalThis.requestAnimationFrame = cb => { rafQueue.set(++rafId, cb); return rafId; };
globalThis.cancelAnimationFrame = id => rafQueue.delete(id);
function frame() {
  nowMs += 16.7;
  const queue = [...rafQueue.values()]; rafQueue.clear();
  queue.forEach(cb => cb(nowMs));
}
Object.defineProperty(globalThis, 'navigator', {
  value: { getGamepads: () => pads, vibrate: () => {} }, configurable: true
});
globalThis.localStorage = {
  getItem: k => store.has(k) ? store.get(k) : null,
  setItem: (k, v) => store.set(k, String(v))
};
globalThis.screen = {};
Object.defineProperty(globalThis, 'performance', { value: { now: () => nowMs }, configurable: true });
const pad = {
  index: 0, id: 'FakePad', connected: true,
  buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
  axes: [0, 0, 0, 0]
};
const pressBtn = i => { pad.buttons[i].pressed = true; pad.buttons[i].value = 1; };
const releaseBtn = i => { pad.buttons[i].pressed = false; pad.buttons[i].value = 0; };
const tapBtn = i => { pressBtn(i); frame(); releaseBtn(i); frame(); };

await import('../src/main.js');
const menuSave = () => JSON.parse(store.get('sprite-n-run-v8-menu') || '{}');
const cards = () => byId.charCards.children;
const cardById = id => cards().find(c => c.dataset.char === id);

console.log('Boot + Hauptmenue-Balken');
key('Enter'); // Titel -> Hauptmenue
pads = [pad]; frame(); frame(); // Controller verbinden (Wake-up-Press zaehlt nicht)
ok(byId.versusLocal.classList.contains('cat-bar') && byId.versusLocal.dataset.cat === 'local',
  'Kategorie-Balken mit data-cat');
ok(byId.versusLocal.classList.contains('selected') && byId.versusLocal.classList.contains('focused'),
  'Ausgewaehlter Balken ist .selected + .focused');
ok(byId.versusLocal.style.vars['--focus-color'] === '#ff7a00',
  'Indikator-Farbe Neon-Orange (--focus-color)');
ok(byId.versusLocal.style.outline === 'none', 'Kein Outline-Rahmen am Fokus (Menue)');
ok(!byId.versusOnline.classList.contains('selected'), 'Nicht-ausgewaehlter Balken grau (kein .selected)');

console.log('Select-Flow CPU: P1 -> CPU + Stufe -> Start');
byId.versusLocal.click();
byId.flowCpu.click();
ok(byId.mapGrid.children.length === COURSES.length + 1,
  `Map-Liste datengetrieben (${COURSES.length} Maps + Zufall)`);
if (COURSES.some(c => c.id === 'cybercity')) {
  ok(byId.mapGrid.children.some(c => c.children.some(x => x.textContent?.includes('Cyber'))),
    'cybercity erscheint in Map-Liste');
}
byId.mapGrid.children[1].click();
ok(cards().length === CHARACTERS.length, `Charakter-Liste datengetrieben (${CHARACTERS.length})`);
ok(cards().every(c => c.dataset.char && c.style.vars['--char-color']),
  'Jede Karte: data-char + --char-color');
ok(cardById('astronaut').style.vars['--char-color'] === '#3ec6ff', 'Astronaut-Farbe gesetzt');
if (CHARACTERS.some(c => c.id === 'cyberpunk')) {
  ok(cardById('cyberpunk').style.vars['--char-color'] === '#ff2ea6',
    'Nova/cyberpunk Farbe #ff2ea6');
}
ok(cards().every(c => c.classList.contains('char-card--compact')), 'Karten kompakt (Klasse)');
ok(!cards().some(c => c.classList.contains('selected')),
  'Kein Charakter vor-markiert (kein Auto-Sprite-Bro-Eins)');
ok(byId.startBar.classList.contains('hidden'), 'Start Game vor Wahl versteckt');
ok(cards()[0].classList.contains('focused') && !byId.panelMap.classList.contains('focused'),
  'Fokus startet auf gespeicherter Karte, nicht Panel (Offset-Bugfix)');
ok(byId.charTitle.textContent.includes('Spieler 1'), 'Phase 1: Spieler 1 waehlt');

// Tastatur: rechts + Enter waehlt Ninja fuer P1.
key('ArrowRight');
ok(cards()[1].classList.contains('focused'), 'Pfeil bewegt Fokus auf Ninja-Karte');
key('Enter');
ok(byId.charTitle.textContent.includes('CPU-Gegner'), 'Phase 2: CPU-Gegner waehlen');
ok(difficultyPopup.classList.contains('hidden'), 'Schwierigkeits-Fenster noch zu (erst nach CPU-Wahl)');
ok(byId.startBar.classList.contains('hidden'), 'Start Game erst nach CPU-Wahl');
ok(cardById('ninja').classList.contains('picked-p1') &&
   cardById('ninja').classList.contains('picked-pop'), 'P1-Badge-Klasse + Picked-Pop');
ok(byId.player1Name.textContent.includes('Spuraito'),
  'HUD im Menue zeigt Auswahl, nicht Demo-Helden', byId.player1Name.textContent);

// B deselektiert P1.
key('KeyB');
ok(byId.charTitle.textContent.includes('Spieler 1'), 'B: zurueck zur P1-Wahl');
ok(!cardById('ninja').classList.contains('selected'), 'B: Auswahl aufgehoben');

// P1 = Cowboy, CPU = Ritter -> Schwierigkeits-Fenster klappt aus (V9.2).
cardById('cowboy').click();
cardById('ritter').click();
ok(!difficultyPopup.classList.contains('hidden'),
  'Schwierigkeits-Fenster offen nach CPU-Wahl');
ok(byId.startBar.classList.contains('hidden'),
  'Start Game versteckt, bis Stufe bestaetigt ist');
ok(byId.difficultyLevels.children.length === 10,
  'Fenster bietet Stufe 1-10');
ok(byId.difficultyLevels.children[9].children.some(
  c => c.textContent.includes('Unbesiegbar')),
  'Stufe 10 heisst Unbesiegbar');
ok(byId.difficultyLevels.children[3].classList.contains('focused') &&
   byId.difficultyLevels.children[3].classList.contains('selected'),
  'Fokus + Auswahl starten auf gespeicherter Stufe 4');
// Tastatur: Vorschau wandert, gespeichert wird erst bei Bestaetigung.
key('ArrowRight'); key('ArrowRight');
ok(byId.difficultyLevels.children[5].classList.contains('focused') &&
   byId.difficultySub.textContent.includes('Stufe 6/10'),
  'Pfeile waehlen Stufe 6 (Vorschau)', byId.difficultySub.textContent);
ok(menuSave().botLevel === 4, 'Vorschau noch nicht gespeichert');
key('ArrowLeft');
ok(byId.difficultySub.textContent.includes('Stufe 5/10'),
  'Tastatur ◀ auf Stufe 5');
key('ArrowRight');
ok(byId.difficultySub.textContent.includes('Stufe 6/10'),
  'Tastatur ▶ auf Stufe 6');
key('Enter'); // bestaetigen
ok(difficultyPopup.classList.contains('hidden'), 'Fenster zu nach Bestaetigung');
ok(menuSave().botLevel === 6, 'Bot-Stufe gespeichert (settings.botLevel)');
ok(!byId.startBar.classList.contains('hidden') && byId.startBar.dataset.ready === 'true',
  'Start-Game-Balken erscheint erst nach Bestaetigung (.ready/data-ready)');
ok(byId.startBar.classList.contains('flame-bar'), 'Start-Balken hat Flammen-Klasse');
ok(byId.startBar.classList.contains('focused'), 'Fokus springt auf Start Game');
ok(cardById('ritter').classList.contains('picked-cpu'), 'CPU-Badge-Klasse an Ritter-Karte');
// B in Start-Phase oeffnet Fenster erneut, B darin -> CPU-Wahl.
key('Escape');
ok(!difficultyPopup.classList.contains('hidden') &&
   byId.startBar.classList.contains('hidden'),
  'B in Start-Phase: Schwierigkeits-Fenster wieder offen');
key('Escape');
ok(difficultyPopup.classList.contains('hidden') &&
   byId.charTitle.textContent.includes('CPU-Gegner'),
  'B im Fenster: zurueck zur CPU-Wahl');
ok(menuSave().botLevel === 6, 'Stufe bleibt nach Abbrechen gespeichert');
// CPU = Magierin, Stufe per Bestaetigen-Button.
cardById('magierin').click();
ok(!difficultyPopup.classList.contains('hidden') &&
   byId.startBar.classList.contains('hidden'),
  'Fenster wieder offen, Start versteckt');
byId.difficultyConfirm.click();
ok(!byId.startBar.classList.contains('hidden'), 'Start nach Bestaetigen-Button');
ok(menuSave().characters.slice(0,2).join(',') === 'cowboy,magierin',
  'Auswahl gespeichert: cowboy vs magierin', JSON.stringify(menuSave().characters));

// Start-Taste (Plus) startet das Match.
nowMs += 1000;
tapBtn(9);
ok(document.body.classList.contains('playing'), 'Start-Taste startet Match');
ok(byId.player1Name.textContent.includes('Jesse') && byId.score1.textContent.startsWith('Lasso:'),
  'P1 spielt gewaehlten Cowboy (HUD Jesse/Lasso)', byId.player1Name.textContent + ' ' + byId.score1.textContent);
ok(byId.player2Name.textContent.includes('Luna') && byId.score2.textContent.startsWith('Mana:'),
  'CPU spielt gewaehlte Magierin (HUD Luna/Mana)', byId.player2Name.textContent + ' ' + byId.score2.textContent);
ok(byId.playerScore1.dataset.char === 'cowboy' && byId.playerScore2.dataset.char === 'magierin',
  'HUD-Boxen tragen data-char der Auswahl');

console.log('Pause-Menue im Balken-Design');
byId.pauseButton.click();
ok(byId.pauseResume.classList.contains('cat-bar') && byId.pauseResume.dataset.cat === 'resume',
  'Pause-Eintraege sind Kategorie-Balken');
ok(byId.pauseResume.classList.contains('selected') && byId.pauseResume.classList.contains('focused'),
  'Pause: erster Balken selected/focused');
key('ArrowDown');
ok(byId.pauseRestart.classList.contains('selected') && !byId.pauseResume.classList.contains('selected'),
  'Pause: Auswahl wandert mit selected-State');
key('Escape'); // weiter spielen
ok(!document.body.classList.contains('menu-open'), 'Esc in Pause: weiter spielen');

console.log('Select-Flow 2P: P1 -> P2 -> A startet');
byId.menuButton.click();
byId.versusLocal.click();
byId.flowLocal.click();
byId.mapGrid.children[1].click();
ok(difficultyPopup.classList.contains('hidden'), '2P: kein Schwierigkeits-Fenster');
cardById('astronaut').click();
ok(byId.charTitle.textContent.includes('Spieler 2'), '2P Phase 2: Spieler 2');
cardById('astronaut').click(); // Mirror erlaubt
ok(!byId.startBar.classList.contains('hidden'), '2P: Start nach P2-Wahl');
key('KeyB');
ok(byId.startBar.classList.contains('hidden'), '2P: B nimmt P2-Wahl zurueck');
cardById('ninja').click();
nowMs += 1000;
key('Enter'); // A-Aequivalent
ok(document.body.classList.contains('playing'), 'Enter/A startet 2P-Match');
ok(byId.score1.textContent.startsWith('Sprite:') && byId.score2.textContent.startsWith('Spuraito:'),
  '2P HUD-Labels passen (Sprite/Spuraito)');

console.log('Einstellungen: Bot-Stufe');
byId.menuButton.click();
byId.settingsButton.click();
const botRow = byId.settingsList.children.find(c => c.dataset?.setting === 'botLevel');
ok(!!botRow, 'Bot-Stufe als Einstellungs-Zeile vorhanden');
const before = menuSave().botLevel;
botRow.click();
ok(menuSave().botLevel === Math.min(10, before + 1), 'Bot-Stufe in Einstellungen aenderbar + gespeichert (1-10)');

console.log('Mapping-Editor: Tabelle, Sperre, Fokus');
byId.controlsButton.click();
const panel = byId.editorPanel;
ok(panel.innerHTML.includes('mapping-head') && panel.innerHTML.includes('nur per Touch'),
  'Tabellen-Kopfzeile + Sperr-Hinweis im Editor');
const wrap = panel.querySelector('#edMapping');
ok(wrap.classList.contains('mapping-table'), 'Mapping-Wrap ist .mapping-table');
ok(wrap.children.length === 16, '16 Aktions-Zeilen (inkl. Look + Push-to-Talk)', String(wrap.children.length));
const jumpRow = wrap.children.find(r => r.dataset.action === 'jump');
ok(jumpRow.children.length === 4, 'Zeile: Aktion + Touch + Controller + Tastatur');
const [touchCell, padCell, keyCell] = jumpRow.children.slice(1);
ok(touchCell.dataset.kind === 'touch' && touchCell.classList.contains('mapping-locked') &&
   touchCell.dataset.lockedFor === 'pad keyboard', 'Touch-Zelle gesperrt markiert');
ok(touchCell.children.some(c => c.classList?.contains('mapping-lock-hint')),
  'Touch-Zelle hat 🔒-Hinweis');
ok(padCell.dataset.kind === 'pad' && !padCell.classList.contains('mapping-locked'),
  'Controller-Zelle nicht gesperrt');
ok(keyCell.dataset.kind === 'key' && !keyCell.classList.contains('mapping-locked'),
  'Tastatur-Zelle nicht gesperrt');
const focusedEls = () => panel.querySelectorAll('.editor-focus');
ok(focusedEls().length === 1 && focusedEls()[0].classList.contains('pad-focused') &&
   focusedEls()[0].classList.contains('is-focused'),
  'Genau ein sichtbarer Editor-Fokus (.editor-focus/.pad-focused/.is-focused)');
ok(focusedEls()[0].style.vars['--focus-color'] === '#ff7a00', 'Editor-Fokus Neon-Orange');
ok(focusedEls()[0].style.outline === 'none', 'Kein Outline-Rahmen am Fokus (Editor)');

// Controller-Navigation ueberspringt Touch-Mapping immer.
for (let i = 0; i < 14; i++) {
  tapBtn(5); // R: Gruppe springen
  const f = focusedEls()[0];
  ok(f && f.dataset.mappingKind !== 'touch',
    `Pad-Fokus nie auf Touch-Mapping (Schritt ${i + 1})`,
    f ? `${f.dataset.mappingKind}/${f.dataset.mappingAction}` : 'kein Fokus');
}
// Fokus-Zeile/Zelle markiert, wenn auf Mapping-Control.
let guard = 0;
while (!focusedEls()[0]?.dataset.mappingKind && guard++ < 30) tapBtn(15);
const fEl = focusedEls()[0];
ok(!!fEl?.dataset.mappingKind, 'Pad-Fokus erreicht Mapping-Control');
const fRow = wrap.children.find(r => r.classList.contains('focus-row'));
ok(!!fRow && fRow.dataset.action === fEl.dataset.mappingAction,
  'Fokus-Zeile (.focus-row) markiert');
ok(panel.querySelectorAll('.focus-cell').length === 1, 'Fokus-Zelle (.focus-cell) markiert');

// Touch fokussiert Touch-Zeile, Controller-A wird dort abgelehnt.
const touchBind = touchCell.children.find(c => c.dataset?.mappingControl === 'bind');
panel.dispatch('pointerdown', { target: touchBind });
ok(focusedEls()[0] === touchBind, 'Touch setzt Fokus auf Touch-Belegung');
tapBtn(1); // A druecken+loslassen
ok(byId.toast.textContent.includes('gesperrt'), 'Controller-A auf Touch-Mapping: Sperr-Hinweis',
  byId.toast.textContent);
ok(!panel.querySelector('#edStatus').textContent.includes('Tippe jetzt oben'),
  'Kein Touch-Capture per Controller gestartet');
key('Enter');
ok(byId.toast.textContent.includes('gesperrt'), 'Tastatur-Enter auf Touch-Mapping: Sperr-Hinweis');
tapBtn(15); // rechts: Fokus verlaesst gesperrte Zelle
ok(focusedEls()[0] && focusedEls()[0].dataset.mappingKind !== 'touch',
  'Pad-Bewegung verlaesst gesperrte Touch-Zelle');

// Controller bedient Controller-Mapping (Capture + Stapel, Mehrfach an).
const runRow = wrap.children.find(r => r.dataset.action === 'run');
const padRunBind = runRow.children[2].children.find(c => c.dataset?.mappingControl === 'bind');
panel.dispatch('pointerdown', { target: padRunBind });
tapBtn(1); // A loslassen aktiviert -> Capture startet
ok(panel.querySelector('#edStatus').textContent.includes('Controller-Button'),
  'Controller-A startet Controller-Capture', panel.querySelector('#edStatus').textContent);
pressBtn(1); frame(); releaseBtn(1); frame(); frame();
const savedSettings = JSON.parse(store.get('sprite-n-run-v8-settings') || '{}');
ok(JSON.stringify(savedSettings.padMap?.[1] || '').includes('run'),
  'Controller-Capture belegt Run zusaetzlich auf A (gestapelt)',
  JSON.stringify(savedSettings.padMap));

// Tastatur bedient Tastatur-Mapping (Capture starten + Esc abbricht).
// renderMapping hat die Zeilen neu gebaut: frische Referenzen holen.
const freshJumpRow = wrap.children.find(r => r.dataset.action === 'jump');
const keyJumpBind = freshJumpRow.children[3].children
  .find(c => c.dataset?.mappingControl === 'bind');
panel.dispatch('pointerdown', { target: keyJumpBind });
key('Enter');
ok(panel.querySelector('#edStatus').textContent.includes('Taste'),
  'Tastatur-Enter startet Tasten-Capture', panel.querySelector('#edStatus').textContent);
key('Escape');
ok(panel.querySelector('#edStatus').textContent.includes('abgebrochen'),
  'Esc bricht Tasten-Capture ab');

// B schliesst Editor (erst Neutral-Frame nach Capture-Abbruch).
frame(); frame();
tapBtn(0);
ok(panel.classList.contains('hidden'), 'B schliesst Mapping-Editor');

console.log(`\nV9 MENU OK (${n} assertions)`);
process.exit(0);
