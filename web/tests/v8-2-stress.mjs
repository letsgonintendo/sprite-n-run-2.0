// V8.2 Funktions-Stresstest (Teil B): Konflikte zwischen Menüs, Editor,
// Musik, Pause, Online, Visibility, localStorage + Gamepad-Bedienung von
// Editor/Item-Raster/Menüs + Titel-Demo/Start-Bar/Kategorie-Fade +
// Settings-Lounge-Musik. DOM-Stub wie dom-smoke, aber mit HTML-Parser,
// Fake-Gamepad (stabile Slots), Fake-PeerJS, Fake-Audio und Fake-Timern.
import { readFileSync } from 'node:fs';
import {
  MUSIC_THEMES, createMusicEngine, nextMusicStep, themeForCourse
} from '../src/music.js';
import {
  normalizeRoomCode, isValidRoomCode, createOnlineSession
} from '../src/online.js';
import { createMatch, updateMatch, blankInput } from '../src/game.js';

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}
const flush = async (n = 6) => { for (let i = 0; i < n; i++) await Promise.resolve(); };

// --- Fake-Timer + steuerbare Zeit -------------------------------------------
let nowMs = 0;
let timerSeq = 0;
const timers = new Map(); // id -> {at, fn, interval}
globalThis.setTimeout = (fn, ms = 0, ...args) => {
  const id = ++timerSeq;
  timers.set(id, { at: nowMs + Math.max(0, ms), fn: () => fn(...args), interval: 0 });
  return id;
};
globalThis.setInterval = (fn, ms = 0, ...args) => {
  const id = ++timerSeq;
  timers.set(id, { at: nowMs + Math.max(1, ms), fn: () => fn(...args), interval: Math.max(1, ms) });
  return id;
};
globalThis.clearTimeout = id => timers.delete(id);
globalThis.clearInterval = id => timers.delete(id);
function advanceTimers(ms) {
  const end = nowMs + ms;
  let guard = 0;
  for (;;) {
    let nextId = null, nextAt = Infinity;
    for (const [id, t] of timers) if (t.at < nextAt) { nextAt = t.at; nextId = id; }
    if (nextId === null || nextAt > end || guard++ > 20000) break;
    nowMs = Math.max(nowMs, nextAt);
    const t = timers.get(nextId);
    if (t.interval) t.at = nowMs + t.interval; else timers.delete(nextId);
    t.fn();
  }
  nowMs = end;
}
Object.defineProperty(globalThis, 'performance', {
  value: { now: () => nowMs }, configurable: true
});

// --- Fake-Audio ---------------------------------------------------------------
const audioContexts = [];
class FakeParam {
  constructor() { this.value = 0; this.calls = []; }
  setValueAtTime(v, t) { this.value = v; this.calls.push(['set', v, t]); }
  linearRampToValueAtTime(v, t) { this.calls.push(['lin', v, t]); }
  exponentialRampToValueAtTime(v, t) { this.calls.push(['exp', v, t]); }
  setTargetAtTime(v, t) { this.value = v; this.calls.push(['target', v, t]); }
  cancelScheduledValues(t) { this.calls.push(['cancel', t]); }
}
class FakeAudioContext {
  constructor() {
    this.currentTime = 0;
    this.state = 'running';
    this.sampleRate = 44100;
    this.destination = {};
    this.oscs = [];
    this.gains = [];
    audioContexts.push(this);
  }
  createGain() {
    const g = { gain: new FakeParam(), connect() { return this; } };
    this.gains.push(g);
    return g;
  }
  createOscillator() {
    const osc = {
      type: 'sine', frequency: new FakeParam(), startedAt: null,
      connect() { return this; },
      start(t = 0) { this.startedAt = t; },
      stop() {}
    };
    this.oscs.push(osc);
    return osc;
  }
  createBiquadFilter() {
    return { type: 'lowpass', frequency: new FakeParam(), connect() { return this; } };
  }
  createBuffer(ch, len) {
    return { getChannelData: () => new Float32Array(len) };
  }
  createBufferSource() {
    return { buffer: null, connect() { return this; }, start() {}, stop() {} };
  }
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
}
const allOscs = () => audioContexts.flatMap(c => c.oscs);

// --- Musik: Settings-Lounge + Übergang + Burst + Pause/Mute ------------------
console.log('Musik V8.2: Settings-Theme, Übergang, Scheduler');
{
  const menu = MUSIC_THEMES.menu, settings = MUSIC_THEMES.settings;
  check('Settings-Theme existiert', !!settings);
  check('Settings langsamer als Main Theme', settings.bpm < menu.bpm,
    `${settings.bpm} vs ${menu.bpm}`);
  check('Settings soft + Swing', settings.soft === true && settings.swing > 0.1);
  check('Settings sanfte Wellen (kein Square/Saw)', 
    !['square', 'sawtooth'].includes(settings.waves.lead) &&
    settings.waves.bass === 'sine');
  const hook = t => t.lead.slice(t.loopStartStep, t.loopStartStep + 32);
  check('Hook-Melodie verwandt (Hook-Phrase identisch)',
    JSON.stringify(hook(settings)) === JSON.stringify(hook(menu)));
  check('Settings Loop: 34 Takte, 32 Loop, nahtloser Wrap',
    settings.bars === 34 && settings.loopBars === 32 &&
    nextMusicStep(settings, settings.totalSteps - 1) === settings.loopStartStep);
  check('Settings-Drums ohne Snare, sparse Kick',
    settings.snare.every(v => v === 0) &&
    settings.kick.filter(Boolean).length < menu.kick.filter(Boolean).length);
  check('themeForCourse(settings) bleibt settings',
    themeForCourse('settings') === 'settings');

  const ctx = new FakeAudioContext();
  const engine = createMusicEngine({ audioContextFactory: () => ctx });
  check('Engine startet Main Theme', engine.start('menu') === true &&
    engine.current() === 'menu');
  for (let i = 0; i < 8; i++) { ctx.currentTime += 0.125; advanceTimers(30); }
  const beforeSwitch = ctx.oscs.length;
  check('Wechsel zu Settings meldet Zielthema', engine.start('settings') === true &&
    engine.current() === 'settings');
  for (let i = 0; i < 48; i++) { ctx.currentTime += 0.125; advanceTimers(30); }
  const times = [...new Set(ctx.oscs.map(o => o.startedAt).filter(t => t !== null))]
    .sort((a, b) => a - b);
  const gaps = times.slice(1).map((t, i) => t - times[i]);
  check('Übergang ohne Scheduler-Lücke (max Gap < Settings-Achtel+ε)',
    ctx.oscs.length > beforeSwitch && Math.max(...gaps) < 0.5,
    `maxGap=${Math.max(...gaps).toFixed(3)}`);
  const afterOscs = ctx.oscs.slice(beforeSwitch);
  check('Nach Übergang keine Square-Lead mehr (Lounge)',
    afterOscs.some(o => o.type === 'sine') &&
    !afterOscs.slice(-25).some(o => o.type === 'square'));
  engine.start('menu');
  for (let i = 0; i < 24; i++) { ctx.currentTime += 0.125; advanceTimers(30); }
  check('Zurück ins Menü: Main Theme wieder da (V10.1 Saw-Lead statt Square)',
    engine.current() === 'menu' && ctx.oscs.slice(-60).some(o => o.type === 'sawtooth'));

  // Hintergrund-Tab: ctx-Zeit springt, Scheduler darf nicht bursten.
  const oscBeforeBurst = ctx.oscs.length;
  ctx.currentTime += 180;
  advanceTimers(30);
  check('Kein Noten-Burst nach Hidden-Tab',
    ctx.oscs.length - oscBeforeBurst < 90,
    `+${ctx.oscs.length - oscBeforeBurst} Oscs`);

  // Pause/Resume ohne Positionsverlust + Doppel-Start + Mute sofort.
  check('pause() hält Scheduler an', engine.pause() === true && engine.isPaused());
  const oscAtPause = ctx.oscs.length;
  ctx.currentTime += 10; advanceTimers(200);
  check('Während Pause keine neuen Noten', ctx.oscs.length === oscAtPause);
  check('resume() spielt weiter', engine.resume() === true);
  ctx.currentTime += 1; advanceTimers(60);
  check('Nach Resume kommen Noten', ctx.oscs.length > oscAtPause);
  const oscSame = ctx.oscs.length;
  engine.start('menu'); engine.start('menu');
  check('Gleiches Thema doppelt = kein Neustart', ctx.oscs.length === oscSame);
  engine.setMuted(true);
  const master = ctx.gains[0];
  check('Mute sofort (Gain hart auf 0)',
    master.gain.calls.some(c => c[0] === 'set' && c[1] === 0));
  engine.setMuted(false);
  const oscJingle = ctx.oscs.length;
  engine.jingle('start'); engine.jingle('start');
  check('Doppel-Jingle spielt nur einmal',
    ctx.oscs.length - oscJingle === 12, `+${ctx.oscs.length - oscJingle}`);
  engine.stop();
  check('stop -> current null, nicht pausiert',
    engine.current() === null && !engine.isPaused());
}

// --- Online-Logik pur ---------------------------------------------------------
console.log('Online V8.2: Codes + Session-Härtung');
{
  check('normalize: Prefix/Leerzeichen/klein',
    normalizeRoomCode(' snr-ab3k9z ') === 'AB3K9Z');
  check('normalize: Verwechsler/zu kurz/null ungültig',
    normalizeRoomCode('OOOOOO') === null && normalizeRoomCode('ABC') === null &&
    normalizeRoomCode(null) === null && !isValidRoomCode('AB1K9Z'));
  const statuses = [];
  const session = createOnlineSession({
    onStatus: (s, d) => statuses.push([s, d?.message]),
    transportFactory: () => ({ send: () => false, close() {} }),
    reconnectDelays: []
  });
  let rejected = false;
  await session.join('OOO').catch(() => { rejected = true; });
  check('Ungültiger Join: Reject + klare Meldung statt Hängen',
    rejected && statuses.some(([s, m]) => s === 'error' && /6 Zeichen/.test(m || '')));
  // Pending-Promise wird ersetzt statt zu hängen (host -> join).
  const hostPromise = session.host('ABC234');
  let hostRejected = false;
  hostPromise.catch(() => { hostRejected = true; });
  const joinPromise = session.join('XYZ789');
  joinPromise.catch(() => {});
  await flush();
  check('host()->join(): altes Promise rejected statt Hang', hostRejected);
  session.close();
  await flush();
}

// --- Sim: Klettern+Item+Push+Stampf gleichzeitig (nur prüfen, nicht fixen) ---
console.log('Sim-Check: Inputs gleichzeitig');
{
  const match = createMatch({ mode: 'local', course: 'grassland', seed: 42 });
  let finite = true;
  for (let i = 0; i < 900; i++) {
    const a = blankInput(), b = blankInput();
    Object.assign(a, { right: true, up: i % 3 === 0, down: i % 5 === 0,
      jump: i % 40 < 8, jumpPressed: i % 40 === 0, run: true,
      actionPressed: i % 90 === 0, itemPressed: i % 120 === 0,
      pushPressed: i % 70 === 0, poundPressed: i % 110 === 0, pound: i % 110 < 5 });
    Object.assign(b, { left: true, jump: i % 50 < 8, jumpPressed: i % 50 === 0,
      pushPressed: i % 80 === 0, poundPressed: i % 130 === 0 });
    updateMatch(match, [a, b], 1 / 120);
    for (const p of match.players) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) finite = false;
    }
  }
  check('900 Schritte Alles-gleichzeitig: Positionen endlich, kein Crash', finite);
  match.events.length = 0;
}

// --- Datei-Checks: Titel/Start-Bar/Kategorie-CSS ------------------------------
console.log('UI-Dateien V8.2');
const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const stylesCss = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
{
  const titleSection = indexHtml.slice(indexHtml.indexOf('screenTitle'),
    indexHtml.indexOf('screenMain'));
  check('Kein Textblock unter dem Titel (nur Start-Aufforderung)',
    !titleSection.includes('class="versus"') &&
    !titleSection.includes('Sammle die Sprites') &&
    titleSection.includes('title-prompt'));
  const charSection = indexHtml.slice(indexHtml.indexOf('screenCharacter'),
    indexHtml.indexOf('screenMap'));
  check('Start-Bar nicht mehr im Character-Screen (fixed ohne Containing-Block)',
    !charSection.includes('id="startBar"') && indexHtml.includes('id="startBar"'));
  check('Start-Bar CSS: fixed, Mitte, volle Breite',
    /\.start-bar \{[^}]*position: fixed;[^}]*top: 50%;[^}]*width: 100vw;/s.test(stylesCss));
  check('Kategorie-Fade/Scale per CSS-Variablen + Transition',
    stylesCss.includes('--fly-scale') && stylesCss.includes('--fly-opacity') &&
    /transition: transform \.5s/.test(stylesCss));
  check('HUD-99-Schutz (ellipsis/flex) im CSS',
    stylesCss.includes('text-overflow: ellipsis') &&
    stylesCss.includes('.player-score.p2'));
}

// --- DOM-Stub mit Parser ------------------------------------------------------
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
let stageRect = { width: 1200, height: 675, left: 0, top: 0 };
class El {
  constructor(tag = 'div') {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.dataset = {};
    this.listeners = {};
    this.attributes = {};
    this.classList = new ClassList(this);
    this._text = '';
    this._html = '';
    this.width = 1280; this.height = 720;
    this.offsetWidth = 100; this.offsetHeight = 60;
    this.value = ''; this.checked = false; this.disabled = false;
    this.type = ''; this.id = ''; this.scrollTop = 0;
    const props = {};
    this.style = new Proxy(props, {
      get(t, p) {
        if (p === 'setProperty') return (k, v) => { t[k] = v; };
        if (p === 'getPropertyValue') return k => t[k] || '';
        return t[p] ?? '';
      },
      set(t, p, v) { t[p] = v; return true; }
    });
  }
  get className() { return [...this.classList.set].join(' '); }
  set className(v) {
    this.classList.set = new Set(String(v).split(/\s+/).filter(Boolean));
  }
  get textContent() {
    return this._text + this.children.map(c => c.textContent).join('');
  }
  set textContent(v) {
    this._text = String(v ?? '');
    for (const c of this.children) c.parentNode = null;
    this.children = [];
  }
  set innerHTML(v) {
    this._html = String(v ?? '');
    for (const c of this.children) c.parentNode = null;
    this.children = [];
    this._text = '';
    if (this._html) parseHtmlInto(this, this._html);
  }
  get innerHTML() { return this._html; }
  appendChild(c) {
    if (c.parentNode) {
      c.parentNode.children = c.parentNode.children.filter(x => x !== c);
    }
    c.parentNode = this;
    this.children.push(c);
    return c;
  }
  get nextSibling() {
    if (!this.parentNode) return null;
    const sibs = this.parentNode.children;
    return sibs[sibs.indexOf(this) + 1] || null;
  }
  insertBefore(node, ref) {
    if (node.parentNode) {
      node.parentNode.children = node.parentNode.children.filter(x => x !== node);
    }
    node.parentNode = this;
    const idx = ref ? this.children.indexOf(ref) : -1;
    if (idx < 0) this.children.push(node);
    else this.children.splice(idx, 0, node);
    return node;
  }
  contains(el) {
    let cur = el;
    while (cur) { if (cur === this) return true; cur = cur.parentNode; }
    return false;
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  removeEventListener(type, fn) {
    this.listeners[type] = (this.listeners[type] || []).filter(f => f !== fn);
  }
  dispatchEvent(ev) {
    try { ev.target = ev.target || this; } catch { /* echtes Event */ }
    try { ev.currentTarget = this; } catch { /* echtes Event */ }
    try { ev.preventDefault ||= () => {}; } catch { /* echtes Event */ }
    try { ev.stopPropagation ||= () => { ev._stopped = true; }; } catch { /* Event */ }
    for (const fn of [...(this.listeners[ev.type] || [])]) fn(ev);
    return true;
  }
  setAttribute(k, v) {
    this.attributes[k] = String(v);
    if (k === 'id') this.id = String(v);
    if (k === 'class') this.className = v;
  }
  getAttribute(k) { return this.attributes[k] ?? null; }
  setPointerCapture() {}
  releasePointerCapture() {}
  focus() { if (globalThis.document) document.activeElement = this; }
  blur() { if (globalThis.document?.activeElement === this) document.activeElement = null; }
  scrollIntoView() {}
  getBoundingClientRect() { return { ...stageRect }; }
  getContext() { return ctxStub(); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  querySelectorAll(sel) {
    const parts = sel.split(',').map(x => x.trim()).filter(Boolean);
    const out = [];
    const walk = el => {
      for (const child of el.children) {
        if (parts.some(p => matchesSelector(child, p))) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }
  click() {
    if (this.disabled) return;
    if (this.tagName === 'INPUT' && this.type === 'checkbox') {
      this.checked = !this.checked;
    }
    this.dispatchEvent({ type: 'click' });
    if (this.tagName === 'INPUT' && this.type === 'checkbox') {
      this.dispatchEvent({ type: 'change' });
    }
  }
}
function matchesSelector(el, sel) {
  if (sel.startsWith('#')) return el.id === sel.slice(1);
  if (sel.startsWith('.')) return el.classList.contains(sel.slice(1));
  const [tag, cls] = sel.split('.');
  return el.tagName === tag.toUpperCase() &&
    (!cls || el.classList.contains(cls));
}
const VOID_TAGS = new Set(['INPUT', 'BR', 'IMG', 'META', 'LINK', 'HR']);
function parseHtmlInto(root, html) {
  const stack = [root];
  const tokenRe = /<!--[\s\S]*?-->|<[^>]+>|[^<]+/g;
  let m;
  while ((m = tokenRe.exec(html))) {
    const tok = m[0];
    if (tok.startsWith('<!--')) continue;
    if (!tok.startsWith('<')) {
      const text = tok.replace(/\s+/g, ' ');
      if (text.trim()) {
        const node = new El('#text');
        node._text = text;
        stack[stack.length - 1].appendChild(node);
      }
      continue;
    }
    const close = tok.match(/^<\/\s*([a-zA-Z0-9-]+)/);
    if (close) {
      const tag = close[1].toUpperCase();
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tagName === tag) { stack.length = i; break; }
      }
      continue;
    }
    const open = tok.match(/^<\s*([a-zA-Z0-9-]+)([\s\S]*?)\/?>$/);
    if (!open) continue;
    const el = new El(open[1]);
    const attrRe = /([a-zA-Z-]+)(?:\s*=\s*"([^"]*)")?/g;
    let a;
    while ((a = attrRe.exec(open[2]))) {
      const [, name, value = ''] = a;
      el.setAttribute(name, value);
      if (name === 'type') el.type = value;
      if (name === 'value') el.value = value;
      if (name === 'width') el.width = Number(value) || el.width;
      if (name === 'height') el.height = Number(value) || el.height;
      if (name.startsWith('data-')) {
        const key = name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        el.dataset[key] = value;
      }
    }
    stack[stack.length - 1].appendChild(el);
    if (!VOID_TAGS.has(el.tagName) && !tok.endsWith('/>')) stack.push(el);
  }
}

// Fake-PeerJS: Host/Gast-Paare über eine Registry.
class FakeConn {
  constructor() { this.handlers = {}; this.open = false; this.peer = null; this.sent = []; }
  on(ev, fn) { (this.handlers[ev] ||= []).push(fn); }
  emit(ev, arg) { for (const fn of [...(this.handlers[ev] || [])]) fn(arg); }
  send(data) {
    this.sent.push(data);
    const other = this.other;
    queueMicrotask(() => other?.emit('data', data));
  }
  close() {
    if (!this.open && this._closed) return;
    this._closed = true; this.open = false;
    const other = this.other;
    queueMicrotask(() => { if (other) { other.open = false; other.emit('close'); } });
  }
}
let peerRegistry = new Map();
class FakePeer {
  constructor(id, opts) {
    if (typeof id === 'object') { opts = id; id = null; }
    this.id = id || `guest-${Math.random().toString(36).slice(2, 8)}`;
    this.handlers = {};
    this.destroyed = false;
    peerRegistry.set(this.id, this);
    queueMicrotask(() => this.emit('open', this.id));
  }
  on(ev, fn) { (this.handlers[ev] ||= []).push(fn); }
  emit(ev, arg) { for (const fn of [...(this.handlers[ev] || [])]) fn(arg); }
  connect(remoteId) {
    const remote = peerRegistry.get(remoteId);
    const mine = new FakeConn(), theirs = new FakeConn();
    mine.other = theirs; theirs.other = mine;
    mine.peer = remoteId; theirs.peer = this.id;
    this.lastConn = mine;
    queueMicrotask(() => {
      if (!remote || remote.destroyed) {
        this.emit('error', { type: 'peer-unavailable', message: 'no peer' });
        return;
      }
      remote.lastConn = theirs;
      remote.emit('connection', theirs);
      mine.open = true; theirs.open = true;
      mine.emit('open'); theirs.emit('open');
    });
    return mine;
  }
  reconnect() {}
  destroy() { this.destroyed = true; peerRegistry.delete(this.id); }
}

let bootSeq = 0;
async function boot({ storage = {}, pads = [] } = {}) {
  timers.clear();
  peerRegistry = new Map();
  audioContexts.length = 0;
  stageRect = { width: 1200, height: 675, left: 0, top: 0 };
  const store = new Map(Object.entries(storage));
  const windowListeners = {};
  const documentListeners = {};
  const bodyHtml = indexHtml.slice(indexHtml.indexOf('<body>') + 6,
    indexHtml.indexOf('</body>')).replace(/<script[\s\S]*?<\/script>/g, '');
  const body = new El('body');
  parseHtmlInto(body, bodyHtml);
  const byId = {};
  const collect = el => {
    if (el.id) byId[el.id] = el;
    el.children.forEach(collect);
  };
  collect(body);
  let rafQueue = [];
  const env = {
    byId, body, store, pads,
    frames(n = 1, dtMs = 16.7) {
      for (let i = 0; i < n; i++) {
        nowMs += dtMs;
        const queue = rafQueue; rafQueue = [];
        for (const cb of queue) cb(nowMs);
      }
    },
    key(code, { type = 'keydown', target = null, repeat = false } = {}) {
      const ev = { type, code, repeat, target: target || body,
        preventDefault() {}, stopPropagation() { this._stopped = true; } };
      // Capture-Listener (controls Key-Capture) zuerst.
      for (const entry of [...(windowListeners[type] || [])]) {
        if (entry.capture) entry.fn(ev);
        if (ev._stopped) return ev;
      }
      for (const entry of [...(windowListeners[type] || [])]) {
        if (!entry.capture) entry.fn(ev);
        if (ev._stopped) break;
      }
      return ev;
    },
    dispatchWindow(type, ev = {}) {
      ev.type = type; ev.preventDefault ||= () => {};
      ev.stopPropagation ||= () => {};
      for (const entry of [...(windowListeners[type] || [])]) entry.fn(ev);
    },
    dispatchDocument(type) {
      for (const fn of [...(documentListeners[type] || [])]) fn({ type });
    },
    pad(index = 0, id = `Pad${index}`) {
      let pad = pads.find(p => p && p.index === index);
      if (!pad) {
        pad = { index, id, connected: true,
          buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
          axes: [0, 0, 0, 0] };
        pads[index] = pad;
      }
      return pad;
    },
    press(btn, padIndex = 0) {
      const pad = env.pad(padIndex);
      pad.buttons[btn].pressed = true; pad.buttons[btn].value = 1;
      env.frames(2);
    },
    release(btn, padIndex = 0) {
      const pad = env.pad(padIndex);
      pad.buttons[btn].pressed = false; pad.buttons[btn].value = 0;
      env.frames(2);
    },
    tap(btn, padIndex = 0) { env.press(btn, padIndex); env.release(btn, padIndex); },
    screen() { return body.dataset.screen || ''; },
    toast() { return byId.toast.textContent; }
  };
  globalThis.window = globalThis;
  globalThis.document = {
    body, head: new El('head'), hidden: false, activeElement: null,
    getElementById: id => byId[id] || (byId[id] = new El('div')),
    createElement: tag => new El(tag),
    createTextNode: text => { const n = new El('#text'); n._text = String(text); return n; },
    addEventListener(type, fn) { (documentListeners[type] ||= []).push(fn); },
    removeEventListener(type, fn) {
      documentListeners[type] = (documentListeners[type] || []).filter(f => f !== fn);
    }
  };
  globalThis.addEventListener = (type, fn, capture) => {
    (windowListeners[type] ||= []).push({ fn, capture: capture === true });
  };
  globalThis.removeEventListener = (type, fn) => {
    windowListeners[type] = (windowListeners[type] || []).filter(e => e.fn !== fn);
  };
  globalThis.dispatchEvent = ev => { env.dispatchWindow(ev.type, ev); return true; };
  globalThis.requestAnimationFrame = cb => { rafQueue.push(cb); return rafQueue.length; };
  globalThis.cancelAnimationFrame = () => {};
  globalThis.innerWidth = 1200;
  globalThis.innerHeight = 675;
  globalThis.visualViewport = null;
  globalThis.AudioContext = FakeAudioContext;
  globalThis.webkitAudioContext = undefined;
  globalThis.Peer = FakePeer;
  globalThis.KeyboardEvent = class extends Event {
    constructor(type, init = {}) { super(type); this.code = init.code || ''; }
  };
  Object.defineProperty(globalThis, 'navigator', {
    value: { getGamepads: () => pads, vibrate: () => {} }, configurable: true
  });
  globalThis.localStorage = {
    getItem: k => store.has(k) ? store.get(k) : null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  };
  globalThis.screen = {};
  globalThis.location = { protocol: 'file:' };
  await import(`../src/main.js?boot=${++bootSeq}`);
  await flush();
  env.frames(3);
  return env;
}
const focusedEl = env => env.body.querySelectorAll('.focused')[0] || null;
const editorFocused = env =>
  env.byId.editorPanel.querySelectorAll('.pad-focused')[0] || null;
function padDownUntil(env, pred, max = 140) {
  for (let i = 0; i < max; i++) {
    const el = editorFocused(env);
    if (el && pred(el)) return el;
    env.tap(13); // Kreuz runter
  }
  const el = editorFocused(env);
  return el && pred(el) ? el : null;
}

// --- Boot 1: kaputtes Storage, Titel-Demo, Kategorien, Editor per Pad --------
console.log('Boot 1: Titel/Kategorien/Settings-Musik/Editor+Items per Gamepad');
{
  const env = await boot({ storage: {
    'sprite-n-run-v8-menu': '{kaputt!!',
    'sprite-n-run-v8-settings': '###'
  } });
  check('Boot mit kaputtem localStorage: Titel-Screen', env.screen() === 'title');
  check('Start-Bar versteckt auf Titel', env.byId.startBar.classList.contains('hidden'));
  env.frames(180); // 3 s Demo
  check('Titel-Demo läuft 180 Frames ohne Crash', env.screen() === 'title');
  env.byId.screenTitle.click();
  check('Tap auf Titel -> Hauptmenü (Demo pausiert)', env.screen() === 'main');
  env.frames(30);
  const [local, online, profileBtn, settings] = [env.byId.versusLocal,
    env.byId.versusOnline, env.byId.profileButton, env.byId.settingsButton];
  check('Kategorie ausgewählt: groß + voll sichtbar',
    local.dataset.distance === '0' &&
    local.style.getPropertyValue('--fly-scale') === '1.13' &&
    local.style.getPropertyValue('--fly-opacity') === '1');
  check('Kategorien weiter weg: kleiner, links, mehr Fade',
    online.dataset.distance === '1' && profileBtn.dataset.distance === '2' &&
    settings.dataset.distance === '4' &&
    Number(settings.style.getPropertyValue('--fly-opacity')) <
      Number(online.style.getPropertyValue('--fly-opacity')) &&
    Number(settings.style.getPropertyValue('--fly-scale')) < 0.74);
  env.pad(0);
  env.tap(13); // Kreuz runter
  check('Gamepad runter: Fokus + Fade wandern mit',
    focusedEl(env) === online && online.dataset.distance === '0' &&
    local.dataset.distance === '1');
  env.key('ArrowDown');
  check('Tastatur runter: Player Card fokussiert', focusedEl(env) === profileBtn);
  env.key('ArrowDown');
  check('Tastatur runter: Foto-Modus fokussiert', focusedEl(env) === env.byId.photoButton);
  env.key('ArrowDown');
  check('Tastatur runter: Einstellungen fokussiert', focusedEl(env) === settings);
  env.key('ArrowUp'); env.key('ArrowUp'); env.key('ArrowUp'); env.key('ArrowUp');
  check('Tastatur hoch zurück zu Versus Lokal', focusedEl(env) === local);

  // Settings-Musik: Lounge statt Square-Lead nach Taktwechsel.
  settings.click();
  check('Einstellungen-Screen', env.screen() === 'settings');
  const oscMark = allOscs().length;
  for (let i = 0; i < 24; i++) {
    for (const c of audioContexts) c.currentTime += 0.25;
    advanceTimers(30); env.frames(1);
  }
  const settingsOscs = allOscs().slice(oscMark);
  check('Settings-Musik: Sine-Lead, kein Square mehr (nach Taktwechsel)',
    settingsOscs.some(o => o.type === 'sine') &&
    !settingsOscs.slice(-30).some(o => o.type === 'square'),
    settingsOscs.map(o => o.type).join(','));

  // Editor nur per Gamepad: Fokus Items -> Steuerung, A öffnet.
  check('Settings-Fokus startet auf Items',
    focusedEl(env) === env.byId.itemsButton);
  env.tap(13);
  check('Pad: Steuerung fokussiert', focusedEl(env) === env.byId.controlsButton);
  env.tap(1); // A
  check('Pad A öffnet Editor, Fokus sichtbar',
    !env.byId.editorPanel.classList.contains('hidden') && !!editorFocused(env));
  check('Editor-Fokus startet auf Layout-Element',
    editorFocused(env).classList.contains('editor-item'));
  const firstFocused = editorFocused(env);
  env.tap(5); // R: Gruppe springen
  check('Pad R springt Fokus-Gruppe', editorFocused(env) !== firstFocused);
  env.tap(4); // L zurück
  check('Pad L springt zurück', editorFocused(env) === firstFocused);

  // Layout-Element per Pad bewegen + Persistenz.
  const itemA = padDownUntil(env, el => el.dataset?.id === 'A', 12);
  check('Layout-Element A per Pad erreichbar', !!itemA);
  const leftBefore = parseFloat(itemA.style.left) || 92;
  env.tap(1); // greifen
  check('A greift Element (Moving-Modus)',
    itemA.classList.contains('pad-moving'));
  env.tap(14); env.tap(14); env.tap(14); // links
  check('Kreuz bewegt Element', parseFloat(itemA.style.left) < leftBefore,
    `${leftBefore} -> ${itemA.style.left}`);
  env.tap(1); // loslassen/speichern
  const savedSettings = JSON.parse(env.store.get('sprite-n-run-v8-settings') || '{}');
  check('Layout-Position persistiert (localStorage)',
    savedSettings.layout?.buttons?.A?.x < 92,
    JSON.stringify(savedSettings.layout?.buttons?.A));

  // Mapping per Pad: Mehrfach-Kästchen, Capture mit Y, Löschen, Reset.
  const jumpPadBtn = padDownUntil(env, el =>
    el.tagName === 'BUTTON' && el.textContent.startsWith('Controller:') &&
    el.parentNode?.parentNode?.children[0]?.textContent === 'Springen');
  check('Mapping-Zelle Controller/Springen per Pad erreichbar', !!jumpPadBtn,
    editorFocused(env)?.textContent);
  env.tap(13); // zum Mehrfach-Kästchen
  const checkbox = editorFocused(env);
  check('Mehrfach-Kästchen fokussiert',
    checkbox?.tagName === 'INPUT' && checkbox.type === 'checkbox');
  const checkedBefore = checkbox.checked;
  env.tap(1);
  const checkboxAfter = env.byId.editorPanel.querySelectorAll('input')
    .find(el => el.type === 'checkbox' &&
      (el.getAttribute('aria-label') || '').includes('Springen (Controller)'));
  check('A togglet Mehrfach-Kästchen', checkboxAfter.checked === !checkedBefore);
  env.tap(12); // zurück zur Mapping-Zelle (Kreuz hoch)
  check('Zurück auf Mapping-Zelle',
    editorFocused(env)?.textContent.startsWith('Controller:'));
  env.tap(1); // Capture starten (A loslassen startet)
  const status = () => env.byId.editorPanel.querySelector('#edStatus')?.textContent || '';
  check('Capture läuft (Status + Navigation pausiert)', /Controller-Button/.test(status()));
  const focusDuringCapture = editorFocused(env);
  env.tap(13); // Kreuz runter ist jetzt Capture-Eingabe, kein Fokuswechsel
  check('Während Capture kein Fokuswechsel',
    editorFocused(env) === focusDuringCapture || /gespeichert/.test(status()));
  if (!/gespeichert/.test(status())) env.tap(2); // Y belegen
  env.frames(4);
  check('Capture belegt neuen Button (gespeichert + Hinweis-Toast)',
    /gespeichert/.test(status()) && /A = OK/.test(env.toast()), status());
  const jumpBtnAfter = env.byId.editorPanel.querySelectorAll('button')
    .find(el => el.textContent.startsWith('Controller:') &&
      el.parentNode?.parentNode?.children[0]?.textContent === 'Springen');
  check('Neue Belegung sichtbar in Zelle', /Kreuz|Y/.test(jumpBtnAfter.textContent),
    jumpBtnAfter.textContent);
  // Löschen per rotem X: Fokus steht auf Zelle, runter/runter = Kästchen/X.
  padDownUntil(env, el => el.classList.contains('bind-delete') &&
    (el.getAttribute('aria-label') || '').includes('Springen (Controller)'), 6);
  check('Rotes X fokussiert', editorFocused(env)?.classList.contains('bind-delete'));
  env.tap(1);
  const jumpBtnDeleted = env.byId.editorPanel.querySelectorAll('button')
    .find(el => el.textContent.startsWith('Controller:') &&
      el.parentNode?.parentNode?.children[0]?.textContent === 'Springen');
  check('X löscht Belegung (—)', jumpBtnDeleted.textContent.includes('—'),
    jumpBtnDeleted.textContent);
  // Reset per Pad.
  const resetBtn = padDownUntil(env, el => el.id === 'edResetMapping', 160);
  check('Reset-Button per Pad erreichbar', !!resetBtn);
  env.tap(1);
  const jumpBtnReset = env.byId.editorPanel.querySelectorAll('button')
    .find(el => el.textContent.startsWith('Controller:') &&
      el.parentNode?.parentNode?.children[0]?.textContent === 'Springen');
  check('Reset stellt Nintendo-Belegung wieder her',
    jumpBtnReset.textContent.includes('B (unten)'), jumpBtnReset.textContent);
  // KEINE Schnell-Option (Leon-Korrektur): nur Erlaubnis, jeden Move
  // einzeln auf dieselbe Taste zu legen (Mehrfach ohne Sperre).
  check('Keine Schnell-Buttons im Editor',
    !env.byId.editorPanel.querySelector('#edAllMulti') &&
    !env.byId.editorPanel.querySelector('#edInputAllActions'));
  // Rennen (Controller) zusätzlich auf A legen: Kästchen an, Capture mit A.
  padDownUntil(env, el => el.tagName === 'BUTTON' &&
    el.textContent.startsWith('Controller:') &&
    el.parentNode?.parentNode?.children[0]?.textContent === 'Rennen', 200);
  env.tap(13); // Mehrfach-Kästchen Rennen/Controller
  const runBox = editorFocused(env);
  if (runBox?.type === 'checkbox' && !runBox.checked) env.tap(1);
  env.tap(12); // zurück zur Zelle
  env.tap(1); // Capture starten
  check('Capture Rennen läuft', /Controller-Button/.test(status()));
  env.tap(1); // A drücken = dieselbe Taste wie Springen
  env.frames(4);
  check('Gleiche Taste für zweiten Move erlaubt (keine Sperre)',
    /gespeichert/.test(status()), status());
  const runCell = env.byId.editorPanel.querySelectorAll('button')
    .find(el => el.textContent.startsWith('Controller:') &&
      el.parentNode?.parentNode?.children[0]?.textContent === 'Rennen');
  check('Rennen liegt jetzt auch auf A', runCell.textContent.includes('A (rechts)'),
    runCell.textContent);
  const savedMulti = JSON.parse(env.store.get('sprite-n-run-v8-settings') || '{}');
  // Mehrfachbelegung (V8.2): jeder Move einzeln auf dieselbe Taste,
  // assignBind hängt an statt zu überschreiben: A = [jump, run].
  check('Stapelung: A ist [shield, run], Springen bleibt auf B (V17 Schild getrennt)',
    JSON.stringify(savedMulti.padMap?.['1']) === '["run","shield"]' && savedMulti.padMap?.['0'] === 'jump',
    JSON.stringify(savedMulti.padMap?.['1']));
  padDownUntil(env, el => el.id === 'edResetMapping', 220);
  env.tap(1);
  // B schließt Editor, zurück in Einstellungen, kein Durchschlagen.
  env.tap(0);
  check('B schließt Editor -> Einstellungen',
    env.byId.editorPanel.classList.contains('hidden') && env.screen() === 'settings');
  env.frames(5);
  check('B schlägt nicht ins Menü durch (immer noch Einstellungen)',
    env.screen() === 'settings');

  // Item-Raster per Pad.
  env.key('Escape'); // Einstellungen -> Hauptmenü
  check('Esc zurück ins Hauptmenü', env.screen() === 'main');
  const oscMark2 = allOscs().length;
  for (let i = 0; i < 24; i++) {
    for (const c of audioContexts) c.currentTime += 0.25;
    advanceTimers(30); env.frames(1);
  }
  check('Zurück im Menü: Main Theme (V10.1 Saw-Lead) wieder da',
    allOscs().slice(oscMark2).some(o => o.type === 'sawtooth'));
  env.byId.settingsButton.click();
  env.byId.itemsButton.click();
  check('Item-Raster offen', env.screen() === 'items');
  const firstCell = env.byId.itemGrid.children[0];
  check('Item-Fokus auf erster Zelle', focusedEl(env) === firstCell);
  env.tap(1); // A: Beide -> Aus
  check('Pad A cyclet Item-Regel (Aus)', firstCell.classList.contains('rule-off'),
    firstCell.className);
  env.tap(15); // rechts
  check('Pad rechts bewegt Item-Fokus',
    focusedEl(env) === env.byId.itemGrid.children[1]);
  env.tap(13); // runter = +3 (3 Items, V12.2) -> Preset-Zeile
  check('Pad runter springt eine Item-Zeile',
    focusedEl(env) === env.byId.itemsNone);
  env.tap(0); // B zurück
  check('Pad B: Items -> Einstellungen', env.screen() === 'settings');

  // V9: Touch-Mapping ist für Controller gesperrt; Controller-Capture
  // per B abbrechen, Editor bleibt offen.
  env.byId.controlsButton.click();
  const touchBtn = padDownUntil(env, el =>
    el.tagName === 'BUTTON' && el.textContent.startsWith('Touch:') &&
    el.parentNode?.parentNode?.children[0]?.textContent === 'Springen');
  check('Touch-Mapping-Zelle per Pad nicht erreichbar (V9-Sperre)', !touchBtn);
  const padBtn = padDownUntil(env, el =>
    el.dataset?.mappingKind === 'pad' && el.dataset?.mappingAction === 'jump' &&
    el.dataset?.mappingControl === 'bind');
  check('Controller-Mapping-Zelle per Pad erreichbar', !!padBtn);
  env.tap(1); // A: Capture startet (gehaltenes A = Doppelbelegung verhindert)
  check('Controller-Capture reagiert sicher', /Controller|Pad|Button|Doppelbelegung/.test(status()), status());
  check('Editor bleibt offen nach Capture', !env.byId.editorPanel.classList.contains('hidden'));
  env.tap(0); // B schließt
  env.frames(3);
  check('B schließt Editor', env.screen() === 'settings');
}

// --- Boot 2: lokales Match, Pause/Resume, Visibility, 99, Sanierung ---------
console.log('Boot 2: Match/Pause/Visibility/Storage/Vollbild/Sound');
{
  const env = await boot({ storage: {
    'sprite-n-run-v8-menu': JSON.stringify({
      mode: 'cpu', characters: ['gibtsnicht', 'ninja'], course: 'bogus',
      starsToWin: 99, roundsToWin: 1000, lives: 99, rouletteRate: 999,
      musicVolume: 250, sound: true, customMoves: 'ja',
      itemRules: { can: 'off', evil: 'off', coin: 'bogus' }
    })
  } });
  env.byId.screenTitle.click();
  env.byId.settingsButton.click();
  const rowsText = env.byId.settingsList.textContent;
  check('Storage saniert: Runden 99, Volumen 100%, Roulette Schnell',
    rowsText.includes('99') && rowsText.includes('100%') &&
    rowsText.includes('Schnell'), rowsText.slice(0, 200));
  env.byId.itemsButton.click();
  const cells = env.byId.itemGrid.children;
  check('Item-Regeln saniert: can aus, coin beide, Fremdes weg',
    cells[0].classList.contains('rule-off') &&
    cells[1].classList.contains('rule-both'));
  env.byId.itemsBack.click();
  // Vollbild/Drehen: ehrliches Feedback statt Sackgasse, Doppel-Tap ok.
  const fsBtn = env.byId.settingsList.querySelectorAll('button')
    .find(el => el.id === 'fullscreenButton2');
  fsBtn.click(); fsBtn.click();
  await flush();
  check('Vollbild-Feedback (iOS-Hinweis) statt Hängen',
    /Vollbild|Home-Bildschirm/.test(env.toast()), env.toast());
  const rotBtn = env.byId.settingsList.querySelectorAll('button')
    .find(el => el.id === 'rotateButton2');
  rotBtn.click();
  await flush();
  check('Drehen-Feedback statt Sackgasse', /quer|Drehen|Hochformat|Querformat/.test(env.toast()),
    env.toast());
  env.key('Escape');
  check('Zurück im Hauptmenü', env.screen() === 'main');

  // Versus Lokal -> CPU -> Map -> Charakter (Doppel-Tap-Schutz) -> Start.
  env.byId.versusLocal.click();
  env.byId.flowCpu.click();
  check('Map-Wahl', env.screen() === 'map');
  env.byId.mapGrid.children[1].click();
  check('Charakterwahl', env.screen() === 'character');
  check('Start-Bar noch versteckt', env.byId.startBar.classList.contains('hidden'));
  nowMs += 1000;
  env.byId.charCards.children[0].click(); // P1 wählt
  check('Nach P1-Wahl: Start-Bar noch versteckt (CPU fehlt)',
    env.byId.startBar.classList.contains('hidden'));
  nowMs += 1000;
  env.byId.charCards.children[0].click(); // CPU-Gegner wählen
  check('CPU-Gegner selbst gewählt statt Zufall',
    env.byId.player2Name.textContent.length > 0);
  check('Schwierigkeits-Fenster offen, Start-Bar noch versteckt (V9.2)',
    !env.byId.difficultyPopup.classList.contains('hidden') &&
    env.byId.startBar.classList.contains('hidden'));
  env.byId.difficultyConfirm.click(); // Stufe bestaetigen
  check('Start-Bar sichtbar (fixed Mitte)', !env.byId.startBar.classList.contains('hidden'));
  // Panel-Items öffnen: Bar darf nicht über dem Panel liegen.
  env.byId.panelItems.click();
  check('Items-Panel: Start-Bar versteckt', env.byId.startBar.classList.contains('hidden'));
  env.byId.itemsBack.click();
  check('Zurück Charakter: Start-Bar wieder da',
    env.screen() === 'character' && !env.byId.startBar.classList.contains('hidden'));
  nowMs += 1000;
  env.byId.startBar.click();
  env.byId.startBar.click(); // Doppelstart-Versuch
  check('Match läuft, kein Doppelstart-Reset',
    env.body.classList.contains('playing') && env.screen() === '');
  check('HUD 99: Score-Ziel 99', /\/99$/.test(env.byId.score1.textContent),
    env.byId.score1.textContent);
  env.frames(240); // Countdown + Spiel
  check('Match simuliert Frames', env.body.classList.contains('playing'));

  // Tastatur: kurzer Press zwischen Schritten + gehaltene Taste + Blur.
  env.key('KeyW'); env.key('KeyW', { type: 'keyup' });
  env.frames(10);
  env.key('KeyD');
  env.frames(30);
  env.dispatchWindow('blur'); // keyup kommt nie an -> Auto-Pause + Keys leer
  check('Blur: Auto-Pause statt Endlos-Laufen', env.screen() === 'pause');
  env.dispatchWindow('focus');
  env.frames(10);
  check('Focus resumed nicht heimlich (Pause bleibt)', env.screen() === 'pause');
  // Editor aus Pause: Änderungen gelten ab Resume, zurück in Pause.
  env.byId.pauseControls.click();
  check('Editor aus Pause offen', !env.byId.editorPanel.classList.contains('hidden'));
  env.key('Escape');
  check('Editor zu -> zurück in Pause (kein Sackgassen-Resume)',
    env.screen() === 'pause' && /sofort/.test(env.toast()), env.toast());
  env.byId.pauseResume.click();
  env.byId.pauseResume.click(); // Doppel-Resume
  check('Resume + Doppel-Resume harmlos', env.screen() === '' &&
    env.body.classList.contains('playing'));
  env.frames(60);

  // Visibility: verstecken pausiert, zeigen springt nicht.
  document.hidden = true;
  env.dispatchDocument('visibilitychange');
  check('Hidden-Tab: Pause', env.screen() === 'pause');
  nowMs += 60000; // eine Minute weg
  document.hidden = false;
  env.dispatchDocument('visibilitychange');
  env.byId.pauseResume.click();
  const scoreBefore = env.byId.score1.textContent + env.byId.score2.textContent;
  env.frames(12);
  check('Nach Visibility kein Zeit-Sprung (Score stabil, Spiel läuft)',
    env.body.classList.contains('playing') &&
    (env.byId.score1.textContent + env.byId.score2.textContent) === scoreBefore);

  // Pause per Taste, Neustart-Debounce, R-Repeat.
  env.key('KeyP');
  check('P pausiert', env.screen() === 'pause');
  nowMs += 1000;
  env.byId.pauseRestart.click();
  check('Neustart aus Pause läuft', env.screen() === '' &&
    env.body.classList.contains('playing'));
  env.key('KeyP');
  env.byId.pauseRestart.click(); // <400 ms nach letztem Start
  check('Doppel-Neustart debounced (bleibt Pause)', env.screen() === 'pause');
  nowMs += 1000;
  env.key('KeyR', { repeat: true });
  check('R-Repeat startet nicht neu', env.screen() === 'pause');
  env.key('KeyR');
  check('R startet neu', env.screen() === '' && env.body.classList.contains('playing'));
  env.frames(120);

  // Resize/Orientierung mitten im Spiel: kein Input-Verlust, kein Crash.
  env.key('KeyD');
  stageRect = { width: 675, height: 1200, left: 0, top: 0 }; // Portrait
  env.dispatchWindow('resize');
  env.dispatchWindow('orientationchange');
  advanceTimers(400);
  env.frames(30);
  check('Resize Portrait mitten im Spiel ok', env.body.classList.contains('playing'));
  stageRect = { width: 1200, height: 675, left: 0, top: 0 };
  env.dispatchWindow('resize');
  advanceTimers(400);
  env.key('KeyD', { type: 'keyup' });
  env.frames(30);

  // Sound-Toggle: Mute sofort, Unmute ohne Track-Neustart-Crash.
  env.key('KeyP');
  env.byId.pauseMainMenu.click();
  check('Hauptmenü nach Match', env.screen() === 'main');
  env.byId.settingsButton.click();
  const soundRow = env.byId.settingsList.children
    .find(el => el.dataset?.setting === 'sound');
  soundRow.click(); // aus
  check('Sound aus: Zeile zeigt Aus', /Aus/.test(soundRow.textContent),
    soundRow.textContent);
  const oscMuted = allOscs().length;
  for (let i = 0; i < 8; i++) {
    for (const c of audioContexts) c.currentTime += 0.25;
    advanceTimers(30); env.frames(1);
  }
  check('Mute: keine neuen Musik-Noten hörbar geplant (Gain 0 oder still)',
    audioContexts.some(c => c.gains.some(g =>
      g.gain.calls.some(call => call[0] === 'set' && call[1] === 0))));
  soundRow.click(); // an
  check('Sound an: Zeile zeigt An', /An/.test(soundRow.textContent));
  env.frames(10);
  check('Unmute ohne Crash/Hängen', env.screen() === 'settings');
}

// --- Boot 3: Online Host -------------------------------------------------------
console.log('Boot 3: Online Host (Code, Doppelstart, Pause, Reconnect, Bye)');
{
  const env = await boot({});
  env.byId.screenTitle.click();
  env.byId.versusOnline.click();
  check('Online-Screen', env.screen() === 'online');
  const codeInput = env.byId.onlineJoinCode;
  codeInput.value = 'OOO';
  // Tippen im Feld darf nicht navigieren (B/A/Backspace/WASD).
  for (const code of ['KeyB', 'KeyA', 'Backspace', 'KeyW', 'KeyS']) {
    env.key(code, { target: codeInput });
  }
  check('Tippen im Code-Feld navigiert nicht weg', env.screen() === 'online');
  env.key('Enter', { target: codeInput });
  check('Enter im Feld = Beitreten + klare Code-Meldung',
    /6 Zeichen/.test(env.byId.onlineStatus.textContent),
    env.byId.onlineStatus.textContent);
  codeInput.value = '';
  env.byId.onlineJoin.click();
  check('Leerer Code: Meldung statt Hängen',
    /eingeben/.test(env.byId.onlineStatus.textContent));
  env.byId.onlineHost.click();
  await flush();
  const code = env.byId.onlineCode.textContent;
  check('Host-Code angezeigt (6 Zeichen, gültig)',
    code.length === 6 && isValidRoomCode(code), code);
  check('Code-Box sichtbar', !env.byId.onlineCodeBox.classList.contains('hidden'));
  env.byId.onlineHost.click(); // Doppel-Tap während Warten
  await flush();
  check('Host-Doppel-Tap: gleicher Code, kein Reset',
    env.byId.onlineCode.textContent === code);

  const guest = new FakePeer();
  guest.connect('snr-' + code.toLowerCase());
  const guestReceived = [];
  guest.lastConn.on('data', d => guestReceived.push(JSON.parse(d)));
  await flush();
  check('Gast verbunden -> Host in Map-Wahl', env.screen() === 'map');
  const guestConn = guest.lastConn;
  const guestMsgs = () => guestReceived;
  const guestSend = obj => guestConn.send(JSON.stringify(obj));
  env.byId.mapGrid.children[1].click();
  await flush();
  check('Host Map gewählt -> Charakterwahl', env.screen() === 'character');
  check('Gast bekam map+toCharacter',
    guestMsgs().some(m => m.type === 'map') &&
    guestMsgs().some(m => m.type === 'toCharacter'));
  guestSend({ type: 'char', id: 'ninja' });
  guestSend({ type: 'ready' });
  await flush();
  nowMs += 1000;
  env.byId.charCards.children[0].click();
  env.byId.startBar.click();
  env.byId.startBar.click(); // Doppel-Tap
  await flush();
  check('Online-Match gestartet', env.body.classList.contains('playing') &&
    env.screen() === '');
  check('Genau ein ready + ein start gesendet (kein Doppelstart)',
    guestMsgs().filter(m => m.type === 'ready').length === 1 &&
    guestMsgs().filter(m => m.type === 'start').length === 1,
    JSON.stringify(guestMsgs().map(m => m.type)));
  check('Start-Bar im Match versteckt', env.byId.startBar.classList.contains('hidden'));
  for (let f = 0; f < 80; f++) guestSend({ type: 'in', f, w: 0 });
  await flush();
  env.frames(60);
  await flush();
  check('Lockstep läuft (Inputs gesendet)',
    guestMsgs().some(m => m.type === 'in' && m.f >= 12));

  // Pause explizit + idempotent.
  env.byId.pauseButton.click();
  await flush();
  check('Pause-Screen + explizite Pause-Nachricht',
    env.screen() === 'pause' &&
    guestMsgs().some(m => m.type === 'pause' && m.paused === true));
  guestSend({ type: 'pause', paused: true }); // Gegner pausiert auch
  await flush(); env.frames(5);
  check('Gleichzeitige Pause hebt sich nicht auf', env.screen() === 'pause');
  env.byId.pauseRestart.click();
  check('Online-Neustart blockiert mit Erklärung',
    env.screen() === 'pause' && /online nicht/.test(env.toast()), env.toast());
  env.byId.pauseResume.click();
  await flush();
  check('Resume + explizite Resume-Nachricht',
    env.screen() === '' &&
    guestMsgs().some(m => m.type === 'pause' && m.paused === false));
  env.frames(30);

  // Verbindungsabbruch + Reconnect mitten im Match.
  guestConn.close();
  await flush(); env.frames(5);
  check('Abbruch: Match bleibt, Reconnect-Feedback statt Map-Sprung',
    env.body.classList.contains('playing') && env.screen() === '');
  advanceTimers(1500); // erster Reconnect-Versuch: Host hostet Code erneut
  await flush(); env.frames(5);
  const guest2 = new FakePeer();
  guest2.connect('snr-' + code.toLowerCase());
  const guest2Received = [];
  guest2.lastConn.on('data', d => guest2Received.push(JSON.parse(d)));
  await flush(); env.frames(5);
  check('Reconnect: wieder verbunden, immer noch im Match',
    env.body.classList.contains('playing') && env.screen() === '' &&
    /Wieder verbunden/.test(env.toast()), env.toast());
  const guest2Msgs = () => guest2Received;
  check('Resync angefordert (need/inputs)',
    guest2Msgs().some(m => m.type === 'need' || m.type === 'inputs'),
    JSON.stringify(guest2Msgs().map(m => m.type)));
  const need = guest2Msgs().find(m => m.type === 'need');
  const from = need ? need.from : 0;
  const batch = [];
  for (let f = from; f < from + 120; f++) batch.push([f, 0]);
  guest2.lastConn.send(JSON.stringify({ type: 'inputs', list: batch }));
  await flush();
  const inBefore = guest2Msgs().filter(m => m.type === 'in').length;
  env.frames(90);
  await flush();
  check('Nach Resync läuft Lockstep weiter',
    guest2Msgs().filter(m => m.type === 'in').length > inBefore);
  // Sauberer Abschied des Gegners -> Hauptmenü statt Stall.
  guest2.lastConn.send(JSON.stringify({ type: '__bye' }));
  await flush(); env.frames(5);
  check('Gegner-Bye: zurück ins Hauptmenü mit Meldung',
    env.screen() === 'main' && !env.body.classList.contains('playing'));
}

// --- Boot 4: Online Gast -------------------------------------------------------
console.log('Boot 4: Online Gast (kaputte Startdaten, Need, Visibility)');
{
  const env = await boot({});
  const host = new FakePeer('snr-abc234');
  env.byId.screenTitle.click();
  env.byId.versusOnline.click();
  env.byId.onlineJoinCode.value = 'abc234';
  env.byId.onlineJoin.click();
  await flush();
  const hostReceived = [];
  host.lastConn.on('data', d => hostReceived.push(JSON.parse(d)));
  check('Gast verbunden -> Map-Wahl (Host wählt)', env.screen() === 'map');
  const hostConn = host.lastConn;
  const hostSend = obj => hostConn.send(JSON.stringify(obj));
  const hostMsgs = () => hostReceived;
  env.byId.mapGrid.children[2].click(); // Gast darf Map nicht wählen
  check('Gast Map-Tap: Hinweis, kein Wechsel',
    env.screen() === 'map' && /Host wählt/.test(env.toast()), env.toast());
  hostSend({ type: 'map', course: 'random' });
  hostSend({ type: 'rules', itemRules: { can: 'off', evil: 'off' } });
  hostSend({ type: 'toCharacter' });
  await flush();
  check('Gast in Charakterwahl', env.screen() === 'character');
  env.byId.panelItems.click();
  check('Gast sieht Host-Itemregeln', env.screen() === 'items' &&
    env.byId.itemGrid.children[0].classList.contains('rule-off'));
  env.byId.itemGrid.children[1].click();
  check('Gast Item-Tap read-only mit Hinweis',
    /Host stellt/.test(env.toast()) &&
    env.byId.itemGrid.children[1].classList.contains('rule-both'), env.toast());
  env.byId.itemsBack.click();
  hostSend({ type: 'char', id: 'ninja' });
  hostSend({ type: 'ready' });
  await flush();
  nowMs += 1000;
  env.byId.charCards.children[1].click();
  env.byId.startBar.click();
  env.byId.startBar.click();
  await flush();
  check('Gast ready genau einmal gesendet',
    hostMsgs().filter(m => m.type === 'ready').length === 1);
  check('Gast wartet auf Host-Start (Bar-Text)',
    /Warte auf Gegner/.test(env.byId.startBar.textContent),
    env.byId.startBar.textContent);
  hostSend({ type: 'start', seed: 123, course: 'bogus',
    characters: ['ninja', 'bogus'], starsToWin: 9999, roundsToWin: -3,
    lives: -5, rouletteRate: 999, customMoves: 'yes',
    itemRules: { can: 'off', evil: 'off' } });
  await flush();
  check('Kaputte Startdaten saniert: Match läuft, HUD /99',
    env.body.classList.contains('playing') &&
    /\/99$/.test(env.byId.score1.textContent), env.byId.score1.textContent);
  hostSend({ type: 'start', seed: 999, course: 'grassland',
    characters: ['astronaut', 'ninja'], starsToWin: 5, roundsToWin: 2,
    lives: 5, rouletteRate: 7, customMoves: false, itemRules: {} });
  await flush(); env.frames(10);
  check('Doppeltes Start ignoriert (kein Reset auf /5)',
    /\/99$/.test(env.byId.score1.textContent), env.byId.score1.textContent);
  hostSend({ type: 'in', f: 99999999, w: 0 }); // Fremd-Frame
  hostSend({ type: 'in', f: -5, w: 0 });
  await flush();
  env.frames(20);
  nowMs += 2500;
  env.frames(10);
  await flush();
  const need = hostMsgs().find(m => m.type === 'need');
  check('Stall fordert fehlende Inputs per need an', !!need,
    JSON.stringify(hostMsgs().map(m => m.type)));
  if (need) {
    const batch = [];
    for (let f = need.from; f < need.from + 120; f++) batch.push([f, 0]);
    hostSend({ type: 'inputs', list: batch });
    await flush();
    const inBefore = hostMsgs().filter(m => m.type === 'in').length;
    env.frames(90);
    await flush();
    check('Inputs-Batch löst Stall', hostMsgs().filter(m => m.type === 'in').length > inBefore);
  }
  document.hidden = true;
  env.dispatchDocument('visibilitychange');
  await flush();
  check('Online Hidden: Pause + explizite Nachricht an Host',
    env.screen() === 'pause' &&
    hostMsgs().some(m => m.type === 'pause' && m.paused === true));
  document.hidden = false;
  env.dispatchDocument('visibilitychange');
  env.frames(10);
  check('Online Visible: Pause bleibt bis Resume', env.screen() === 'pause');
  env.byId.pauseMainMenu.click();
  await flush();
  check('Online Hauptmenü beendet Session sauber', env.screen() === 'main' &&
    !env.body.classList.contains('playing'));
}

// --- Boot 5: stabile Pad-Slots -------------------------------------------------
console.log('Boot 5: Pad-Slots (keine Promotion), gehaltene Buttons');
{
  const env = await boot({});
  env.pad(0, 'PadEins'); env.pad(1, 'PadZwei');
  env.frames(5);
  env.byId.screenTitle.click();
  check('Hauptmenü mit zwei Pads', env.screen() === 'main');
  env.tap(13, 1); // P2-Pad runter
  check('P2-Pad navigiert Menü', focusedEl(env) === env.byId.versusOnline);
  env.pads[0] = null; // P1 trennt sich
  env.frames(10);
  env.tap(13, 1);
  check('Nach P1-Disconnect navigiert P2 weiter (Slot stabil)',
    focusedEl(env) === env.byId.profileButton);
  env.tap(12, 1);
  check('P2 hoch geht auch', focusedEl(env) === env.byId.versusOnline);
  // Gehaltenes A feuert nur einmal.
  env.press(1, 1);
  check('A bestätigt einmal -> Online-Screen', env.screen() === 'online');
  env.frames(30);
  check('Gehaltenes A feuert nicht erneut', env.screen() === 'online');
  env.release(1, 1);
  env.tap(0, 1); // B zurück
  check('B zurück ins Hauptmenü', env.screen() === 'main');
  // Tastatur neutral: Menü-Navigation ohne Touch-Klassen-Chaos.
  env.key('ArrowDown');
  check('Tastatur navigiert weiter', focusedEl(env) === env.byId.profileButton);
}

console.log(`\nV8.2 STRESS: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
