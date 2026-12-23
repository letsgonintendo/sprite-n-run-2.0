// V10: Player Card screen, name, emblems, backgrounds/banner, online banner.
import { readFileSync } from 'node:fs';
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
    this.tagName = tag; this.children = []; this.style = { setProperty() {} };
    this.dataset = {}; this.classList = new ClassList(); this.listeners = {};
    this.textContent = ''; this.width = 1280; this.height = 720;
    this.offsetWidth = 100; this.value = ''; this.checked = false;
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
globalThis.document = {
  body: new El('body'), activeElement: null,
  getElementById(id) {
    if (!byId[id]) byId[id] = new El(id === 'game' || id === 'backdrop' ? 'canvas' : 'div');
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
const store = {
  'sprite-n-run-v10-profile': JSON.stringify({
    name: 'Leon', favoriteChar: 'cyberpunk',
    stats: { matches: 3, wins: 2, sprites: 12 },
    unlocked: ['first-match', 'first-win'], emblems: [null, null, null]
  })
};
globalThis.localStorage = {
  getItem: k => store[k] ?? null,
  setItem: (k, v) => { store[k] = v; }
};
globalThis.screen = {};
Object.defineProperty(globalThis, 'performance', { value: { now: () => 0 }, configurable: true });

await import('../src/main.js');
let checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) throw new Error(msg); };

// Title -> main -> Player Card
byId.screenTitle.click();
ok(byId.profileButton, 'Player-Card-Menüpunkt fehlt');
byId.profileButton.click();
ok(!byId.screenProfile.classList.contains('hidden'), 'Profile-Screen nicht sichtbar');
ok(byId.profileCardSlot.children.length === 1, 'Player Card nicht gerendert');
ok(byId.achievementGrid.children.length === 108,
  `108 Achievements erwartet, ${byId.achievementGrid.children.length}`);
ok(byId.profileFavGrid.children.length === 16, '13 Lieblingscharaktere');
ok(byId.profileBgGrid.children.length === 17, '17 Hintergründe');
ok(byId.profileBannerGrid.children.length >= 8, 'Banner fehlen');
ok(byId.profileAchHead.textContent.includes('2/108'), 'Achievement-Zähler falsch');

// Name ändern (HTML wird saniert) + speichern
byId.profileName.value = '<b>Sprite</b> Leon';
byId.profileNameSave.click();
const saved = JSON.parse(store['sprite-n-run-v10-profile']);
ok(!saved.name.includes('<') && saved.name.includes('Leon'), 'Name nicht saniert/gespeichert: ' + saved.name);

// Freigeschaltetes Achievement als Emblem ausrüsten, gesperrtes nicht
byId.achievementGrid.children[0].click(); // first-match
const saved2 = JSON.parse(store['sprite-n-run-v10-profile']);
ok(saved2.emblems.includes('first-match'), 'Emblem nicht ausgerüstet');
byId.achievementGrid.children[99].click(); // legendär, gesperrt
const saved3 = JSON.parse(store['sprite-n-run-v10-profile']);
ok(!saved3.emblems.some(id => id && id !== 'first-match'), 'Gesperrtes Emblem ausgerüstet');

// Freier Hintergrund wählbar, gesperrter nicht
byId.profileBgGrid.children[1].click();
ok(JSON.parse(store['sprite-n-run-v10-profile']).background === 'bg-underground',
  'Hintergrund nicht gewechselt');
byId.profileBgGrid.children[15].click(); // cybercity gesperrt
ok(JSON.parse(store['sprite-n-run-v10-profile']).background === 'bg-underground',
  'Gesperrter Hintergrund gewählt');

// Zurück ins Hauptmenü
byId.profileBack.click();
ok(byId.screenProfile.classList.contains('hidden'), 'Profile-Screen nicht geschlossen');

// Online-Banner + Handshake im Code verdrahtet, fremde Card saniert
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
ok(main.includes("type: 'card'"), 'Card-Handshake fehlt');
ok(main.includes('sanitizePublicCard(msg.card)'), 'Fremde Card nicht saniert');
ok(main.includes('showOnlineLoading'), 'Online-Ladebanner fehlt');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
ok(html.includes('onlineLoading') && html.includes('V12'), 'Online-Banner/V10 im HTML fehlt');
ok(!html.includes('V9.2'), 'Alte Version im HTML');

console.log(`v10: ${checks} Checks OK`);
