// V9.2 tests: difficulty window flow (P1 -> CPU -> window -> confirm
// -> Start), bot level 10 "Unbesiegbar" (table, clamp, upper-Sprite
// routing on every map, self-play 10v9 + 9v1), settings 1-10 and
// migration of saved level 9. Run: node tests/v9-2.mjs
import { createMatch, updateMatch, blankInput, matchHash, botLevelFor }
  from '../src/game.js';
import { COURSES, courseForPlayers } from '../src/courses.js';
import { BOT_SKILL, BOT_LEVEL_MAX, BOT_LEVEL_NAMES } from '../src/config.js';

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}
const DT = 1 / 120;

console.log('Stufe 10: Tabelle, Namen, Clamp, Legacy Stufe 1');
check('BOT_LEVEL_MAX = 10, Name Unbesiegbar',
  BOT_LEVEL_MAX === 10 && BOT_LEVEL_NAMES[10] === 'Unbesiegbar');
check('Stufe 10 schaerfer als 9 (Reaktion/Fehler/Zielen)',
  BOT_SKILL[10].think < BOT_SKILL[9].think &&
  BOT_SKILL[10].mistake === 0 && BOT_SKILL[9].mistake > 0 &&
  BOT_SKILL[10].aimErr < BOT_SKILL[9].aimErr &&
  BOT_SKILL[10].dodge === 1 && BOT_SKILL[10].combat === 1 &&
  BOT_SKILL[10].itemSkill === 1 && BOT_SKILL[10].greed === 1 &&
  BOT_SKILL[10].routing === 3);
check('Stufe 1 unveraendert Legacy-Werte',
  BOT_SKILL[1].think === 0.115 && BOT_SKILL[1].aimErr === 46 &&
  BOT_SKILL[1].routing === 0 && BOT_SKILL[1].dodge === 0);
check('botLevel clamp: 0->1, 11->10, 99->10, kaputt->4, alt 9 bleibt 9',
  createMatch({ mode: 'cpu', botLevel: 0, seed: 1 }).options.botLevel === 1 &&
  createMatch({ mode: 'cpu', botLevel: 11, seed: 1 }).options.botLevel === 10 &&
  createMatch({ mode: 'cpu', botLevel: 99, seed: 1 }).options.botLevel === 10 &&
  createMatch({ mode: 'cpu', botLevel: NaN, seed: 1 }).options.botLevel === 4 &&
  createMatch({ mode: 'cpu', botLevel: 9, seed: 1 }).options.botLevel === 9);
{
  const m = createMatch({ mode: 'bot', botLevels: [10, 9], seed: 1 });
  check('botLevels [10,9] pro Spieler',
    botLevelFor(m, m.players[0]) === 10 && botLevelFor(m, m.players[1]) === 9);
  const det = () => {
    const mm = createMatch({ mode: 'bot', botLevels: [10, 9],
      course: 'castle', seed: 77 });
    mm.state = 'playing';
    for (let i = 0; i < 120 * 10; i++) {
      updateMatch(mm, [blankInput(), blankInput()], DT);
      mm.events.length = 0;
    }
    return matchHash(mm);
  };
  check('Stufe-10-Match deterministisch (Seed)', det() === det());
}

console.log('Stufe 10 erreicht oberes Sprite auf jeder Map (<=35s, Gegner an)');
{
  let reached = 0;
  for (const course of COURSES) {
    const compact = courseForPlayers(course,2); const spawn = compact.starSpawns.find(sp => sp.y < 0);
    const m = createMatch({
      mode: 'cpu', botLevel: 10, course: course.id, seed: 2,
      lives: Infinity, starsToWin: 99, roundsToWin: 99, starRespawnDelay: 999, characters:['astronaut','ninja']
    });
    m.state = 'playing';
    m.star = { x: spawn.x, y: spawn.y, active: true, respawnTimer: 0, pulse: 0 };
    m.players[0].x = compact.width - 300;
    m.players[0].invincibleTimer = 9999;
    let t = -1;
    for (let i = 0; i < 120 * 35; i++) {
      updateMatch(m, [blankInput(), blankInput()], DT);
      m.events.length = 0;
      if (m.players[1].score > 0) { t = i / 120; break; }
    }
    if (t >= 0) reached++;
    console.log(`    ${course.id}: ${t >= 0 ? t.toFixed(1) + 's' : 'nicht erreicht'}`);
    check(`Stufe 10 oberes Sprite: ${course.id}`, t >= 0 && t <= 35);
  }
  check(`Stufe 10: alle Maps (${reached}/${COURSES.length})`,
    reached === COURSES.length);
}

console.log('Selbstspiel: 10 schlaegt 9 deutlich, 9 schlaegt 1');
{
  // V11: groessere Stichprobe (12 Maps x beide Seiten), weil die
  // Spawn-Protection (1,5s) kleine Serien kippen liess (Matches 2-3
  // bei Runden 14-13); gross: Stufe 10 gewinnt 9-6 Matches, 32-22 Runden.
  const configs = [
    ['grassland', 7], ['castle', 11], ['underground', 13],
    ['desert', 2], ['beach', 8], ['cybercity', 9],
    ['ice', 3], ['jungle', 5], ['volcano', 17],
    ['night', 19], ['cave', 23], ['sky', 29]
  ];
  const series = (hi, lo, swaps) => {
    const matchWins = [0, 0], roundWins = [0, 0];
    for (const swap of swaps) {
      for (const [course, seed] of configs) {
        const m = createMatch({
          mode: 'bot', botLevels: swap ? [lo, hi] : [hi, lo], course, seed,
          starsToWin: 3, roundsToWin: 2, lives: 5, starRespawnDelay: 4
        });
        for (let i = 0; i < 120 * 120 && m.state !== 'matchEnd'; i++) {
          updateMatch(m, [blankInput(), blankInput()], DT);
          m.events.length = 0;
        }
        const hiIdx = swap ? 1 : 0;
        if (m.matchWinner) {
          matchWins[m.matchWinner.index === hiIdx ? 0 : 1]++;
        }
        roundWins[0] += m.wins[hiIdx];
        roundWins[1] += m.wins[1 - hiIdx];
        console.log(`    ${hi}v${lo}${swap ? ' (hi=P2)' : ''} ${course}#${seed}: ` +
          `Runden ${m.wins[hiIdx]}-${m.wins[1 - hiIdx]} ${m.state}`);
      }
    }
    console.log(`    => ${hi}v${lo}: Matches ${matchWins[0]}-${matchWins[1]}, ` +
      `Runden ${roundWins[0]}-${roundWins[1]}`);
    return { matchWins, roundWins };
  };
  // Both sides, so spawn advantage cannot fake the result.
  const a = series(10, 9, [false, true]);
  check('10v9: Stufe 10 gewinnt mehr Matches (beide Seiten)',
    a.matchWins[0] > a.matchWins[1], JSON.stringify(a.matchWins));
  check('10v9: Stufe 10 gewinnt mehr Runden (beide Seiten)',
    a.roundWins[0] > a.roundWins[1], JSON.stringify(a.roundWins));
  const b = series(9, 1, [false]);
  check('9v1: Stufe 9 gewinnt mehr Matches',
    b.matchWins[0] > b.matchWins[1], JSON.stringify(b.matchWins));
  check('9v1: Stufe 9 gewinnt mehr Runden',
    b.roundWins[0] > b.roundWins[1], JSON.stringify(b.roundWins));
}

console.log('DOM-Flow: Schwierigkeits-Fenster, Migration, Einstellungen');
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
globalThis.innerWidth = 852; globalThis.innerHeight = 393; // iPhone landscape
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
// Alter gespeicherter Stand (V9.1): Stufe 9 muss gueltig bleiben.
store.set('sprite-n-run-v8-menu', JSON.stringify({
  mode: 'cpu', characters: ['cowboy', 'ritter'], course: 'grassland',
  botLevel: 9
}));
const pad = {
  index: 0, id: 'FakePad', connected: true,
  buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
  axes: [0, 0, 0, 0]
};
const tapBtn = i => {
  pad.buttons[i].pressed = true; pad.buttons[i].value = 1; frame();
  pad.buttons[i].pressed = false; pad.buttons[i].value = 0; frame();
};
let rafQueue = new Map(); let rafId = 0;
globalThis.requestAnimationFrame = cb => { rafQueue.set(++rafId, cb); return rafId; };
globalThis.cancelAnimationFrame = id => rafQueue.delete(id);
function frame() {
  nowMs += 16.7;
  const queue = [...rafQueue.values()]; rafQueue.clear();
  queue.forEach(cb => cb(nowMs));
}
let pads = [];
Object.defineProperty(globalThis, 'navigator', {
  value: { getGamepads: () => pads, vibrate: () => {} }, configurable: true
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
const menuSave = () => JSON.parse(store.get('sprite-n-run-v8-menu') || '{}');
const cards = () => byId.charCards.children;
const levelBtns = () => byId.difficultyLevels.children;
pads = [pad]; frame(); frame(); // Controller verbinden
key('Enter'); // Titel -> Hauptmenue
check('Migration: gespeicherte Stufe 9 im Hauptmenue (9/10)',
  byId.menuSummary.textContent.includes('Stufe 9/10'),
  byId.menuSummary.textContent);
byId.versusLocal.click();
byId.flowCpu.click();
byId.mapGrid.children[1].click();
nowMs += 1000;
cards()[2].click(); // P1 Cowboy
check('Nach P1: kein Fenster, kein Start',
  byId.difficultyPopup.classList.contains('hidden') &&
  byId.startBar.classList.contains('hidden'));
nowMs += 1000;
cards()[5].click(); // CPU Ritter -> Fenster
check('Nach CPU-Wahl: Fenster offen, Start versteckt',
  !byId.difficultyPopup.classList.contains('hidden') &&
  byId.startBar.classList.contains('hidden'));
check('Fenster startet auf migrierter Stufe 9 (Fokus+Auswahl)',
  levelBtns()[8].classList.contains('focused') &&
  levelBtns()[8].classList.contains('selected') &&
  byId.difficultySub.textContent.includes('Stufe 9/10'));
key('ArrowRight'); // Vorschau 10
check('Vorschau Stufe 10 mit Warnung, noch nicht gespeichert',
  byId.difficultySub.textContent.includes('Unbesiegbar') &&
  menuSave().botLevel === 9);
key('KeyB'); // Abbrechen -> CPU-Wahl, Vorschau verworfen
check('B im Fenster: CPU-Wahl, Stufe bleibt 9',
  byId.difficultyPopup.classList.contains('hidden') &&
  byId.charTitle.textContent.includes('CPU-Gegner') &&
  menuSave().botLevel === 9);
nowMs += 1000;
cards()[5].click(); // CPU Ritter erneut
levelBtns()[9].click(); // Tap auf Stufe 10 = bestaetigen
check('Tap auf Stufe 10: gespeichert, Fenster zu, Start da',
  menuSave().botLevel === 10 &&
  byId.difficultyPopup.classList.contains('hidden') &&
  !byId.startBar.classList.contains('hidden'));
check('Start-Phase nennt Unbesiegbar',
  byId.charHint.textContent.includes('Unbesiegbar'), byId.charHint.textContent);
key('Escape'); // Fenster erneut
check('B in Start-Phase oeffnet Fenster wieder',
  !byId.difficultyPopup.classList.contains('hidden') &&
  byId.startBar.classList.contains('hidden'));
tapBtn(9); // Controller Start-Taste bestaetigt Vorschau
check('Controller Start bestaetigt Stufe, Start-Balken da',
  byId.difficultyPopup.classList.contains('hidden') &&
  !byId.startBar.classList.contains('hidden') &&
  menuSave().botLevel === 10);
key('Escape');
tapBtn(0); // Controller B im Fenster -> CPU-Wahl
check('Controller B im Fenster: zurueck zur CPU-Wahl',
  byId.difficultyPopup.classList.contains('hidden') &&
  byId.charTitle.textContent.includes('CPU-Gegner'));
nowMs += 1000;
cards()[10].click(); // CPU Magierin
byId.difficultyBack.click(); // Abbrechen-Button
check('Abbrechen-Button: zurueck zur CPU-Wahl',
  byId.difficultyPopup.classList.contains('hidden') &&
  byId.charTitle.textContent.includes('CPU-Gegner'));
nowMs += 1000;
cards()[10].click();
byId.difficultyConfirm.click();
check('Bestaetigen-Button: Start-Balken da',
  !byId.startBar.classList.contains('hidden'));
nowMs += 1000;
key('Enter'); // Start
check('Match startet gegen CPU Stufe 10',
  document.body.classList.contains('playing') &&
  byId.player2Name.textContent.includes('Luna'));
byId.menuButton.click();
check('Hauptmenue nach Match', document.body.dataset.screen === 'main');

// Einstellungen: Stufe 1-10, Slider-Max, Unbesiegbar-Label.
byId.settingsButton.click();
const botRow = byId.settingsList.children.find(c => c.dataset?.setting === 'botLevel');
const botSlider = botRow.children.find(c => c.tagName === 'INPUT');
const botValue = botRow.children.find(c => c.classList?.contains('setting-value'));
check('Einstellungen: Slider bis 10, Wert Unbesiegbar',
  Number(botSlider.max) === 10 && botValue.textContent.includes('Unbesiegbar'),
  `${botSlider.max} / ${botValue.textContent}`);
botRow.click();
check('Einstellungen: Stufe 10 bleibt 10 (kein Wrap)',
  menuSave().botLevel === 10);
key('ArrowDown'); key('ArrowDown'); key('ArrowDown'); // Fokus auf Bot-Zeile
key('ArrowLeft');
check('Einstellungen: ◀ auf Stufe 9', menuSave().botLevel === 9);
key('ArrowRight');
check('Einstellungen: ▶ zurueck auf Stufe 10', menuSave().botLevel === 10);
byId.settingsBack.click();

// 2P + Online: kein Schwierigkeits-Fenster.
byId.versusLocal.click();
byId.flowLocal.click();
byId.mapGrid.children[1].click();
nowMs += 1000;
cards()[0].click();
nowMs += 1000;
cards()[1].click();
check('2P: Start direkt nach P2-Wahl, kein Fenster',
  !byId.startBar.classList.contains('hidden') &&
  byId.difficultyPopup.classList.contains('hidden'));
key('KeyB');
nowMs += 1000;
cards()[1].click();
nowMs += 1000;
key('Enter');
check('2P-Match startet', document.body.classList.contains('playing'));
byId.menuButton.click();
byId.versusOnline.click();
check('Online: kein Schwierigkeits-Fenster',
  document.body.dataset.screen === 'online' &&
  byId.difficultyPopup.classList.contains('hidden'));
byId.onlineBack.click();

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
