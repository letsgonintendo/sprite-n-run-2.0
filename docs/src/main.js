// Browser shell V12 "Sprite n Run": title -> category bars (Versus Lokal /
// Versus Online / Einstellungen) -> Map -> Charakter-Select in Reihenfolge
// (CPU: P1 -> CPU-Gegner -> Schwierigkeits-Fenster Stufe 1-10 bestaetigen
// -> Start Game; 2P: P1 -> P2 ->
// Start; Online: jeder seinen, beide bestätigen; B = Wahl zurücknehmen,
// A/Start = starten), item grid, online P2P lockstep, per-map music,
// fullscreen dynamic viewport. Rules in game.js, drawing in render.js,
// online in online.js, music in music.js.
//
// Contracts (Paket A/B): config.CHARACTERS = [{id, name, label, desc}],
// courses.COURSES = map list (16 incl. cybercity, data-driven), createMatch({characters: [idP1, idP2], course,
// mode, starsToWin, roundsToWin, lives, rouletteRate, customMoves,
// botLevel: 1..10}), player.character / score / lives / coins. Everything
// is read defensively so the shell also boots before those exports land.
//
// Paket-B class interface (styles.css): main menu .cat-bar[data-cat]
// (.selected/.focused, data-distance, --fly-*), character cards
// .char-card.char-card--compact[data-char] with --char-color /
// --char-color-soft (.selected, .picked-p1/.picked-p2/.picked-cpu,
// .picked-pop animation trigger), bot bar .bot-level-bar, start bar
// .start-bar.flame-bar.start-game-bar[data-ready], mapping table
// .mapping-table/.mapping-row.focus-row/.mapping-cell.focus-cell/
// .mapping-locked (controls.js), editor focus .pad-focused +
// .editor-focus + .is-focused on the control itself.
import { createMatch, updateMatch, blankInput } from './game.js';
import { createRenderer, drawPhotoBackdrop } from './render.js'; // V68 Panorama-Kulisse Menue-Foto
import { createControls, toggleFullscreen, lockLandscape, actionsOf, mappingEditableVia } from './controls.js';
import { initNative, hapticFor } from './native.js';
import { COURSES } from './courses.js';
import * as config from './config.js';
import * as pixelart from './pixelart.js';
import { createOnlineSession, inputToWire, wireToInput, normalizeRoomCode, preloadPeerJs } from './online.js';
import { createMusicEngine } from './music.js';
import * as profileLib from './profile.js';
import * as lobbyLib from './lobby.js';
import * as voiceLib from './voice.js';
import { currentPlatform, renderSize, createAdaptiveScaler } from './platform.js';
import * as matchflow from './matchflow.js';
import { createModel3DRenderer, photoPanDelta, photoOrbitDelta, photoTwistDelta } from './model3d.js'; // V64 1 Finger X/Y, 2 Finger Orbit-Kugel
import * as settingsProfile from './settings-profile.js';
// V70: Standard nur bei frischer Installation – Profil/Spielername
// und zuletzt Ausgewaehltes bleiben ueber Updates erhalten.
try { settingsProfile.seedBuiltinDefault(localStorage); settingsProfile.applyMyDefaultAtBoot(localStorage); } catch { /* privater Modus */ }

// V14: Plattform (Desktop/Android/iOS) steuert Defaults, Render-Skalierung
// und Hinweise, statt alles aufs iPhone zu konfigurieren.
const platform = currentPlatform();
const adaptiveScaler = createAdaptiveScaler();
document.body.dataset.platform = platform.kind;
document.body.dataset.inputDefault = platform.defaultInput;

const $ = id => document.getElementById(id);
const canvas = $('game');
const backdrop = $('backdrop');
const stage = $('stage');
const frame = $('frame');
const renderer = createRenderer(canvas, backdrop);
renderer.setQuality?.(platform.quality); // Auswahl wird nach dem Laden unten angewandt
const overlay = $('overlay');
const editorPanel = $('editorPanel');
const toast = $('toast');
const scoreEls = [$('score1'), $('score2')];
const metaEls = [$('meta1'), $('meta2')];
const nameEls = [$('player1Name'), $('player2Name')];
const scoreBoxEls = [$('playerScore1'), $('playerScore2')];
const roundLabel = $('roundLabel');

// --- Characters (config contract, with local fallback) ---------------------
const FALLBACK_CHARACTERS = [
  {
    id: 'astronaut', name: 'Sprite Bro Eins', label: 'Sprite', role: 'Astronaut',
    desc: 'Freundlich und cool: Mit Sternen-Antenne, Jetpack und einem Grinsen ' +
      'hinterm Visor düst er durch die Arena. Sammelt Sprites für Spieler 1.'
  },
  {
    id: 'ninja', name: 'Spuraito Bruo Zuwai', label: 'Spuraito', role: 'Ninja',
    desc: 'Geheimnisvoll und grimmig: Nur die bösen Augen blitzen unter dem ' +
      'roten Stirnband hervor. Er jagt die Spuraito-Sprites im Schatten.'
  }
];
const ROLE_BY_ID = { astronaut: 'Astronaut', ninja: 'Ninja' };
const CHARACTERS = (Array.isArray(config.CHARACTERS) && config.CHARACTERS.length
  ? config.CHARACTERS : FALLBACK_CHARACTERS).map(c => {
  const fb = FALLBACK_CHARACTERS.find(f => f.id === c.id) || {};
  return {
    id: c.id,
    name: c.name || fb.name || c.id,
    label: c.label || fb.label || c.name || c.id,
    role: c.role || ROLE_BY_ID[c.id] || fb.role || '',
    desc: fb.desc || c.desc || '',
    signatureName: c.signatureName || '', strengths: c.strengths || '',
    color: c.color || '', grabRange: c.grabRange
  };
});
const characterById = id => CHARACTERS.find(c => c.id === id) || CHARACTERS[0];
// V9: one signature colour per hero (card glow / picked-pop / HUD).
const CHAR_COLORS = {
  astronaut: '#3ec6ff', ninja: '#e63946', cowboy: '#f4a259',
  waldlaeuferin: '#2fbf71', piratin: '#9b5de5', ritter: '#ffd166',
  roboter: '#00c2a8', magierin: '#b388ff', samurai: '#ef476f',
  wikingerin: '#ff8fab', detektiv: '#c9a227', rennfahrerin: '#ff6b35',
  cyberpunk: '#ff2ea6', leon:'#ffd83d', mori:'#ff7a00', eduard:'#ff4757'
};
const CHAR_COLOR_FALLBACK = ['#3ec6ff', '#e63946', '#2fbf71', '#ffd166',
  '#9b5de5', '#00c2a8', '#f4a259', '#ef476f'];
const charColor = id => CHAR_COLORS[id] ||
  CHAR_COLOR_FALLBACK[Math.max(0, CHARACTERS.findIndex(c => c.id === id)) %
    CHAR_COLOR_FALLBACK.length];
const otherCharacterId = id => (CHARACTERS.find(c => c.id !== id) || CHARACTERS[0]).id;
const courseById = id => COURSES.find(c => c.id === id) || null;
const courseName = id => id === 'random' ? 'Zufalls-Map' : (courseById(id)?.name || id);

// --- Persisted menu selection ----------------------------------------------
const MENU_KEY = 'sprite-n-run-v8-menu';
const MENU_KEY_OLD = ['star-battle-v7-menu', 'star-battle-v6-menu']; // migrated
const selection = {
  mode: 'local',                                   // 'cpu' | 'local'
  characters: ['eduard', 'waldlaeuferin', 'eduard', 'astronaut'],
  course: 'random',
  starsToWin: 5, roundsToWin: 2, lives: 5,       // lives: 3 | 5 | 'Infinity'
  rouletteRate: 7, customMoves: true, sound: true, musicVolume: 70,
  botLevel: 7, // CPU-Stufe 1..10 (auch in Einstellungen, gespeichert)
  playerCount: 4, // V12: 2..4 lokal (Online bleibt 2)
  slotBots: [null, null, 7, 7], // V12: null=Mensch, Zahl=CPU-Stufe pro Slot
  zoom: 1.25, // V12: Kamera-Zoom 1.0..1.6 (reinzoomen statt skalieren)
  itemRules: {}, // item -> 'both'|'p1'|'p2'|'off' (V8 item grid)
  touchVisibility: 'auto', coinCount: 12, enemyCount: 6, mapPreviewMode: 'hold',
  faceToFace: false, // V12.1: 2P Touch gegenüber (obere Hälfte 180°)
  graphicsQuality: 'auto' // V20.1: auto|high|balanced|lite
};
// Nur bekannte Items + bekannte Regeln übernehmen (kaputtes/fremdes
// localStorage oder Online-Nachrichten dürfen nichts Fremdes einschleusen).
function sanitizeItemRules(rules) {
  const out = {};
  if (rules && typeof rules === 'object' && !Array.isArray(rules)) {
    const known = config.ROULETTE_ITEMS || [];
    for (const [k, v] of Object.entries(rules)) {
      if (known.includes(k) && ['both', 'p1', 'p2', 'p3', 'p4', 'off'].includes(v)) out[k] = v;
    }
  }
  return out;
}
const clampCount99 = (v, dflt) =>
  Number.isFinite(v) ? Math.max(1, Math.min(99, Math.round(v))) : dflt;
try {
  const saved = JSON.parse(
    localStorage.getItem(MENU_KEY) || MENU_KEY_OLD.map(k => localStorage.getItem(k)).find(Boolean) || 'null');
  if (saved && typeof saved === 'object') {
    if (saved.mode === 'cpu' || saved.mode === 'local') selection.mode = saved.mode;
    if (Array.isArray(saved.characters)) {
      selection.characters = [0, 1, 2, 3].map(i =>
        CHARACTERS.some(c => c.id === saved.characters[i])
          ? saved.characters[i] : selection.characters[i]);
    }
    if (saved.course === 'random' || courseById(saved.course)) selection.course = saved.course;
    for (const key of ['starsToWin', 'roundsToWin']) {
      if (Number.isFinite(saved[key])) selection[key] = Math.round(saved[key]);
    }
    // Roulette-Tempo nur auf die drei angebotenen Stufen (fremde Werte
    // wie 1e9 oder negativ würden die ?-Anzeige unspielbar machen).
    if (Number.isFinite(saved.rouletteRate)) {
      selection.rouletteRate = [4.5, 7, 10].reduce((best, v) =>
        Math.abs(v - saved.rouletteRate) < Math.abs(best - saved.rouletteRate) ? v : best, 7);
    }
    if (saved.lives === 'Infinity') selection.lives = 'Infinity';
    else if (Number.isFinite(saved.lives)) {
      selection.lives = Math.max(1, Math.min(99, Math.round(saved.lives)));
    }
    selection.starsToWin = Math.max(1, Math.min(99, selection.starsToWin || 5));
    selection.roundsToWin = Math.max(1, Math.min(99, selection.roundsToWin || 2));
    if (Number.isFinite(saved.musicVolume)) {
      selection.musicVolume = Math.max(0, Math.min(100, Math.round(saved.musicVolume)));
    }
    selection.itemRules = sanitizeItemRules(saved.itemRules);
    if (typeof saved.customMoves === 'boolean') selection.customMoves = saved.customMoves;
    if (typeof saved.sound === 'boolean') selection.sound = saved.sound;
    if (['auto', 'on', 'off'].includes(saved.touchVisibility)) {
      selection.touchVisibility = saved.touchVisibility;
    }
    if (Number.isFinite(saved.botLevel)) {
      // Alte gespeicherte Stufen (1-9) bleiben gueltig, 10 ist neu (V9.2).
      selection.botLevel = Math.max(1, Math.min(10, Math.round(saved.botLevel)));
    }
    if (Number.isFinite(saved.playerCount)) {
      selection.playerCount = Math.max(2, Math.min(4, Math.round(saved.playerCount)));
    }
    if (Array.isArray(saved.slotBots)) {
      selection.slotBots = [0, 1, 2, 3].map(i => Number.isFinite(saved.slotBots[i])
        ? Math.max(1, Math.min(10, Math.round(saved.slotBots[i]))) : null);
    }
    for (const k of ['coinCount','enemyCount']) if(Number.isFinite(saved[k])) selection[k]=Math.max(0,Math.min(50,Math.round(saved[k])));
    if(['hold','toggle'].includes(saved.mapPreviewMode)) selection.mapPreviewMode=saved.mapPreviewMode;
    if (typeof saved.faceToFace === 'boolean') selection.faceToFace = saved.faceToFace;
    if (['auto','high','balanced','lite'].includes(saved.graphicsQuality)) selection.graphicsQuality = saved.graphicsQuality;
    if (Number.isFinite(saved.zoom)) {
      selection.zoom = Math.max(1, Math.min(1.6, saved.zoom));
    }
  }
} catch { /* private mode / corrupt value: defaults stay */ }
function saveSelection() {
  try { localStorage.setItem(MENU_KEY, JSON.stringify(selection)); } catch { /* ignore */ }
}
function applyGraphicsQuality() {
  renderer.setQuality?.(selection.graphicsQuality === 'auto' ? platform.quality : selection.graphicsQuality);
}
applyGraphicsQuality();

// --- Player Card / Achievements (V10) -------------------------------------
// V70: eigenes Profil je Spieler 1-4 (Migration vom alten Einzel-
// Profil in Spieler 1), zuletzt gewaehltes Profil bleibt aktiv.
let profileStore = profileLib.loadProfiles(localStorage);
let activeProfileIndex = profileStore.active;
let profile = profileStore.profiles[activeProfileIndex];
let remoteCard = null; // sanitized public card of the online opponent
const achToastQueue = [];
let achToastTimer = 0;
let profileMatchCounted = false;
let profileRound = { behind: false, lostSprite: false, counted: false };
let playtimeAcc = 0;
let profileSaveTimer = 0;
function saveProfileNow() {
  profileStore.active = activeProfileIndex;
  profileStore.profiles[activeProfileIndex] = profile;
  profileLib.saveProfiles(localStorage, profileStore);
}
function switchProfile(index) {
  const i = Math.max(0, Math.min(3, Math.floor(index) || 0));
  if (i === activeProfileIndex) return;
  saveProfileNow();
  activeProfileIndex = i;
  profile = profileStore.profiles[i];
  saveProfileNow(); // zuletzt gewaehlt merken (auch nach Updates)
  const nameInput = $('profileName');
  if (nameInput) nameInput.value = profile.name;
  refreshProfile(); updateHud(); playCue('menuSelect');
  showToast(`🪪 Eigenes Profil Spieler ${i + 1}: ${profile.name}`, 2400);
  if (versus === 'online' && onlineState.connected) sendOnlineCard();
}
// V12.2: stats fire many times per second; synchronous localStorage on
// iOS hitches the frame. Debounce, flush on hide.
function saveProfileSoon() {
  if (profileSaveTimer) return;
  profileSaveTimer = setTimeout(() => { profileSaveTimer = 0; saveProfileNow(); }, 800);
}
function flushProfileSave() {
  if (profileSaveTimer) { clearTimeout(profileSaveTimer); profileSaveTimer = 0; }
  saveProfileNow();
}
function localPlayerIndex() { return versus === 'online' ? onlineState.localIndex : 0; }
function queueAchievementToasts(fresh) {
  for (const ach of fresh || []) achToastQueue.push(ach);
  if (achToastQueue.length && !achToastTimer) showNextAchievementToast();
}
function showNextAchievementToast() {
  const ach = achToastQueue.shift();
  const el = $('achievementToast');
  if (!ach || !el) { achToastTimer = 0; return; }
  const rarity = profileLib.RARITIES.find(r => r.id === ach.rarity);
  el.textContent = `🏅 Achievement: ${ach.icon} ${ach.name} (${rarity?.name || ach.rarity})`;
  el.classList.remove('hidden', 'ach-hide');
  // Eigener Achievement-Sound, je Seltenheit gesteigert (V10.1).
  if (soundOn) { ensureAudio(); try { music.achievement?.(ach.rarity); } catch { /* ignore */ } }
  achToastTimer = setTimeout(() => {
    el.classList.add('ach-hide');
    achToastTimer = setTimeout(() => {
      el.classList.add('hidden');
      el.classList.remove('ach-hide');
      achToastTimer = 0;
      showNextAchievementToast();
    }, 320);
  }, 3400);
}
function trackStat(key, amount = 1) {
  const fresh = profileLib.recordStat(profile, key, amount);
  if (fresh.length) queueAchievementToasts(fresh);
  saveProfileSoon();
  return fresh;
}
function rarityOf(id) {
  return profileLib.RARITIES.find(r => r.id === id) || profileLib.RARITIES[0];
}
function emblemEl(id) {
  const el = document.createElement('span');
  const ach = profileLib.ACHIEVEMENTS.find(a => a.id === id);
  if (!ach) { el.className = 'emblem emblem--empty'; el.textContent = '·'; return el; }
  const rarity = rarityOf(ach.rarity);
  el.className = 'emblem' + (rarity.rare >= 4 ? ' emblem--rare' : '');
  el.style.setProperty?.('--emblem-color', rarity.color);
  el.textContent = ach.icon;
  el.title = `${ach.name} (${rarity.name})`;
  return el;
}
function cardViewOwn() {
  const lvl = profileLib.levelFor(profile);
  return { ...profileLib.publicCard(profile), rankName: lvl.rankName,
    xpIntoLevel: lvl.xpIntoLevel, xpForNext: lvl.xpForNext,
    stats: profile.stats, own: true };
}
function renderPlayerCard(container, view) {
  container.innerHTML = '';
  const bg = profileLib.CARD_BACKGROUNDS.find(b => b.id === view.background) ||
    profileLib.CARD_BACKGROUNDS[0];
  const banner = profileLib.CARD_BANNERS.find(b => b.id === view.banner) ||
    profileLib.CARD_BANNERS[0];
  const hero = characterById(view.favoriteChar);
  const card = document.createElement('div');
  card.className = 'player-card';
  card.dataset.background = bg.id; card.dataset.banner = banner.id;
  card.style.background =
    `linear-gradient(135deg, ${bg.gradient[0]}, ${bg.gradient[1]})`;
  const bannerEl = document.createElement('div');
  bannerEl.className = 'player-card-banner';
  bannerEl.style.background =
    `linear-gradient(90deg, ${banner.gradient[0]}, ${banner.gradient[1]})`;
  bannerEl.style.borderRadius = '8px'; bannerEl.style.padding = '4px 10px';
  bannerEl.textContent = `${banner.icon} ${banner.name}`;
  const main = document.createElement('div'); main.className = 'player-card-main';
  const cv = document.createElement('canvas');
  cv.width = 120; cv.height = 144; cv.dataset.char = hero.id;
  cv.className = 'player-card-portrait';
  const info = document.createElement('div');
  const name = document.createElement('div');
  name.className = 'player-card-name'; name.textContent = view.name;
  const sub = document.createElement('div');
  sub.className = 'player-card-sub';
  sub.textContent = `Level ${view.level}${view.rankName ? ' · ' + view.rankName : ''} · ${hero.name}`;
  info.appendChild(name); info.appendChild(sub);
  main.appendChild(cv); main.appendChild(info);
  const stats = document.createElement('div'); stats.className = 'player-card-stats';
  const st = view.stats || {};
  const lines = view.own ? [
    `🏆 Siege ${st.wins || 0}`, `🎮 Matches ${st.matches || 0}`,
    `🔥 Sprites ${st.sprites || 0}`, `👟 Stomps ${st.stomps || 0}`,
    `💥 Pounds ${st.pounds || 0}`, `🪙 Münzen ${st.coins || 0}`,
    `🌐 Online-Siege ${st.onlineWins || 0}`,
    `🤖 Höchste Bot-Stufe ${highestBotBeaten() || '–'}`,
    `🏅 ${profile.unlocked.length}/${profileLib.ACHIEVEMENTS.length} Achievements`
  ] : [`🏆 Siege ${view.wins || 0}`,
    `🏅 ${view.achievementsCount || 0}/${profileLib.ACHIEVEMENTS.length} Achievements`];
  for (const line of lines) {
    const span = document.createElement('span'); span.textContent = line;
    stats.appendChild(span);
  }
  const emblems = document.createElement('div');
  emblems.className = 'player-card-emblems';
  for (const id of (view.emblems || [null, null, null])) emblems.appendChild(emblemEl(id));
  card.appendChild(bannerEl); card.appendChild(main);
  card.appendChild(stats); card.appendChild(emblems);
  if (view.own && view.xpForNext > 0) {
    const xp = document.createElement('div'); xp.className = 'xp-bar';
    const fill = document.createElement('span');
    fill.style.width = `${Math.min(100, Math.round(100 * view.xpIntoLevel /
      Math.max(1, view.xpIntoLevel + view.xpForNext)))}%`;
    xp.appendChild(fill); card.appendChild(xp);
  }
  container.appendChild(card);
  drawPreview(cv, hero.id, 'select', 0, hero.id === 'ninja', true);
  return card;
}
function highestBotBeaten() {
  let best = 0;
  for (let l = 1; l <= 10; l++) {
    if ((profile.stats[`botWins:${l}`] || 0) > 0) best = l;
  }
  return best;
}

// V9: exactly the picked heroes play - CPU opponent is chosen by Leon
// in the select flow (no random/auto assignment, mirror picks allowed).
function playerCountOf() {
  if (versus === 'online' || selection.mode === 'cpu') return 2;
  return Math.max(2, Math.min(4, selection.playerCount || 2));
}
function allChosen() {
  const n = playerCountOf();
  return chosen.slice(0, n).every(Boolean);
}
function effectiveCharacters(mode) {
  const n = mode === 'cpu' || versus === 'online' ? 2
    : Math.max(2, Math.min(4, selection.playerCount || 2));
  return selection.characters.slice(0, n);
}
const clampBotLevel = v =>
  Number.isFinite(v) ? Math.max(1, Math.min(10, Math.round(v))) : 4;
const BOT_LEVEL_NAMES = (Array.isArray(config.BOT_LEVEL_NAMES) &&
  config.BOT_LEVEL_NAMES.length > 10) ? config.BOT_LEVEL_NAMES
  : ['', 'Gemütlich', 'Leicht', 'Locker', 'Normal', 'Fordernd', 'Stark',
     'Sehr stark', 'Knallhart', 'Fast unbesiegbar', 'Unbesiegbar'];
const botLevelLabel = v => {
  const level = clampBotLevel(v);
  return `Stufe ${level}/10${level === 10 ? ' – Unbesiegbar ⚠' : ''}`;
};

// --- Shell state -------------------------------------------------------------
let versus = 'local';        // 'local' | 'online' (vor Match-Erstellung, V20.2)
let match = createMatch(matchOptions(selection.mode));
let matchCharacters = effectiveCharacters(selection.mode);
let screen = 'title'; // title|main|mode|online|character|map|items|settings|help|pause|profile|null
let flow = false;            // inside Versus flow (Map -> Charakter -> Start)
let panelReturn = null;      // 'character' when Map/Items opened from char panel
let picking = 0;             // character select: which player is picking
let chosen = [false, false, false, false]; // both chosen (+ Stufe bestaetigt) -> Start bar
// V9.2 Schwierigkeits-Fenster (nur Versus CPU): klappt nach der
// CPU-Wahl aus; erst nach Bestaetigung erscheint Start Game.
let difficultyOpen = false;
let difficultyConfirmed = false;
let difficultyPrevLevel = 4; // Wert vor dem Fenster (B = verwerfen)
let paused = false;
let editorOpen = false;
let controlsReturn = 'settings'; // V53 Steuerungs-Hub Rueckweg
let soundOn = selection.sound;
const keys = new Set();
const pendingKeyPresses = new Set();
let bootDone = false;
let padPrevButtons = [new Set(), new Set()]; // pro Slot (P1/P2 stabil)
let padDir = null;
let padDirNextAt = 0;
let audio = null;
let toastTimer = 0;

function matchOptions(mode, extra = {}) {
  const vp = renderer.viewport ? renderer.viewport() : { w: 1280, h: 720 };
  const n = mode === 'cpu' ? 2 : Math.max(2, Math.min(4, selection.playerCount || 2));
  return {
    mode,
    playerCount: n,
    botLevels: mode === 'cpu'
      ? [null, clampBotLevel(selection.botLevel)]
      : selection.slotBots.slice(0, n),
    characters: effectiveCharacters(mode),
    course: selection.course,
    starsToWin: selection.starsToWin,
    roundsToWin: selection.roundsToWin,
    lives: selection.lives === 'Infinity' ? Infinity : selection.lives,
    rouletteRate: selection.rouletteRate,
    customMoves: selection.customMoves,
    botLevel: clampBotLevel(selection.botLevel),
    itemRules: { ...selection.itemRules }, coinCount: selection.coinCount, enemyCount: selection.enemyCount, mapPreviewMode: selection.mapPreviewMode,
    faceToFace: mode === 'local' && n === 2 && !!selection.faceToFace,
    viewW: vp.w * 720 / vp.h, viewH: 720,
    ...extra
  };
}

function showToast(message, ms = 5200) {
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), ms);
}

const controls = createControls({
  stage,
  layer: $('touchLayer'),
  onPause: () => { if (document.body.classList.contains('playing')) togglePause(); },
  // V15: Kontext fuer Wisch ↓ (Ducken am Boden vs. Ground Pound in
  // der Luft) und Wisch ↑ aus dem Ducken (Backflip/Weitsprung macht
  // das Spiel selbst aus Sneak + Sprung).
  getTouchContext: playerIndex => {
    const p = match?.players?.[playerIndex];
    return p ? {
      grounded: !!p.grounded, climbing: !!p.climbing,
      inWater: !!p.inWater, crouching: !!p.crouching
    } : null;
  },
  // Gerätewechsel/Release (controls.js Teil A): eigene Tastatur-Zustände
  // leeren, Pad-Edges neu seeden (stabile Slots, keine Promotion),
  // dem Spieler kurz sagen, was passiert ist.
  onInputDeviceChange: ev => {
    if (!ev) return;
    if (ev.type === 'release' || ev.reason === 'blur' || ev.reason === 'hidden') {
      keys.clear();
      pendingKeyPresses.clear();
    }
    if (ev.type === 'connect' || ev.type === 'disconnect') {
      seedGamepad();
      // Fokus-Hervorhebung bleibt nach Gerätewechsel sichtbar (V9).
      if (editorOpen) paintEditorFocus();
      else if (screen) paintFocus();
      if (bootDone && ev.type === 'connect') {
        showToast(`🎮 Controller verbunden (Spieler ${(ev.slot ?? 0) + 1}).`, 2600);
      }
      if (bootDone && ev.type === 'disconnect' && ev.slot === 0 &&
          document.body.classList.contains('playing')) {
        showToast('🎮 Controller getrennt – Touch-Steuerung ist wieder da.', 3400);
      }
    }
  },
  // Capture-Lebenszyklus: Navigation pausiert (pollEditorGamepad prüft
  // zusätzlich isCapturing()), danach Edges seeden + Fokus restaurieren.
  onCaptureChange: ev => {
    if (!ev) return;
    if (ev.phase === 'start') {
      editorFocus.waitNeutral = true;
      editorFocus.prevCapture = ev.kind;
      seedGamepad();
    } else {
      editorFocus.waitNeutral = true;
      editorFocus.prevCapture = null;
      seedGamepad();
      if (ev.phase === 'done' && ev.ok) {
        showToast('Belegung übernommen. Menü/Editor steuerst du immer fest ' +
          'mit A = OK und B = zurück – egal, wie das Spiel-Mapping aussieht.', 4200);
      }
    }
  }
});
// Touch visibility: controls settings are the persisted source; the menu
// selection mirrors it so the settings row shows the right value.
selection.touchVisibility = controls.setTouchVisibility(
  controls.settings.touchVisibility || selection.touchVisibility);

// V15: kurze Gesten-Uebersicht beim ersten Touch im Spiel (einmalig,
// danach nur noch in der Hilfe). Blockiert keine Eingabe
// (pointer-events: none in styles.css), verschwindet von selbst.
const TOUCH_GESTURE_HINT_KEY = 'sprite-n-run-touch-gestures-seen-v15';
let touchGestureHintTimer = 0;
function maybeShowTouchGestureHint() {
  try {
    if (localStorage.getItem(TOUCH_GESTURE_HINT_KEY)) return;
    localStorage.setItem(TOUCH_GESTURE_HINT_KEY, '1');
  } catch { /* privater Modus: Hinweis trotzdem einmal zeigen */ }
  const el = $('touchGestureHint');
  if (!el) return;
  el.classList.remove('hidden');
  clearTimeout(touchGestureHintTimer);
  touchGestureHintTimer = setTimeout(() => el.classList.add('hidden'), 9000);
}
if (typeof window !== 'undefined' &&
    typeof window.addEventListener === 'function') {
  window.addEventListener('pointerdown', e => {
    if ((e.pointerType === 'touch' || e.pointerType === 'pen') &&
        document.body.classList.contains('playing') &&
        !document.body.classList.contains('menu-open')) {
      maybeShowTouchGestureHint();
    }
  }, true);
}

// --- Audio: tiny synthesized cues ------------------------------------------
const music = createMusicEngine();
let musicTheme = null;
function ensureAudio() {
  try { ensureAudioInner(); } catch { /* V12.6: audio never blocks input */ }
}
function ensureAudioInner() {
  // V71: Vor der ersten User-Geste KEINEN AudioContext erzeugen.
  // iOS Safari laesst ohne Geste erzeugte Contexts suspended/
  // interrupted haengen -> Main Theme im Startmenue blieb stumm.
  const ua = navigator.userActivation;
  if (!audio && ua && !ua.hasBeenActive && !ua.isActive) return;
  if (!audio && soundOn) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) audio = new AudioCtx();
  }
  if (audio && (audio.state === 'suspended' || audio.state === 'interrupted')) audio.resume()?.catch?.(() => {});
  if (soundOn && musicTheme && !paused && screen !== 'pause') {
    try {
      music.setVolume(selection.musicVolume / 100);
      music.setMuted(false);
      music.unlock?.();
      if (music.current() !== musicTheme) music.start(musicTheme);
      else if (music.isPaused?.() && !document.hidden) music.resume();
    } catch { /* audio not ready yet */ }
  }
}
function setMusic(theme) {
  musicTheme = theme;
  if (!theme) { try { music.stop(); } catch { /* ignore */ } return; }
  if (soundOn && audio) {
    try {
      music.setVolume(selection.musicVolume / 100);
      music.setMuted(false);
      music.start(theme);
    } catch { /* starts on next interaction */ }
  }
}
// [freq, dur, wave, gain, bend] — bend > 1 sweeps up (jumps, coins),
// bend < 1 sweeps down (pounds, hurts). Own synthesized cues only.
const CUES = {
  jump: [470, 0.11, 'square', 0.045, 1.9], doubleJump: [590, 0.11, 'square', 0.045, 1.9],
  tripleJump: [740, 0.18, 'square', 0.055, 2.1], coin: [1180, 0.1, 'sine', 0.055, 1.5],
  stomp: [240, 0.12, 'triangle', 0.09, 0.45], groundPound: [130, 0.24, 'triangle', 0.12, 0.4],
  starSpawn: [920, 0.18, 'sine', 0.05, 1.6], starCollect: [1175, 0.26, 'sine', 0.075, 1.7],
  powerup: [660, 0.2, 'square', 0.055, 1.8],
  // V7 items / actions
  grenade: [300, 0.16, 'square', 0.06, 0.55], explosion: [110, 0.45, 'sawtooth', 0.13, 0.32],
  shuriken: [1500, 0.09, 'sawtooth', 0.03, 0.5], push: [420, 0.1, 'triangle', 0.08, 0.6],
  shield: [880, 0.22, 'sine', 0.06, 1.35], drink: [520, 0.24, 'sine', 0.055, 1.65],
  portal: [392, 0.32, 'sine', 0.06, 2.0], smoke: [240, 0.28, 'triangle', 0.05, 0.55],
  frost: [1320, 0.26, 'sine', 0.05, 0.62], core: [1046, 0.4, 'square', 0.06, 1.8],
  hurt: [320, 0.18, 'sawtooth', 0.055, 0.5], kick: [360, 0.08, 'triangle', 0.07, 0.7],
  countdown: [660, 0.1, 'sine', 0.06, 1], go: [880, 0.28, 'sine', 0.08, 1.35],
  roundWin: [1046, 0.38, 'square', 0.055, 1.5], matchWin: [1318, 0.65, 'square', 0.065, 1.6],
  question: [880, 0.12, 'square', 0.055, 1.4], bump: [160, 0.08, 'triangle', 0.08, 0.7],
  break: [180, 0.18, 'sawtooth', 0.09, 0.4], perfect: [1568, 0.14, 'sine', 0.06, 1.5],
  matchPoint: [988, 0.2, 'sine', 0.07, 1.4],
  menuMove: [740, 0.05, 'square', 0.03, 1.15], menuSelect: [988, 0.1, 'square', 0.045, 1.4],
  menuBack: [520, 0.09, 'square', 0.04, 0.7],
  // V12.6: Eduard transformation (pitch drops per stage, see playCue)
  // + Leon morningstar chain (portal whoosh + heavy chain rattle).
  eduardStage: [196, 0.34, 'sawtooth', 0.075, 1.7],
  eduardTransform: [130, 0.55, 'sawtooth', 0.11, 2.4],
  eduardFormEnd: [330, 0.3, 'triangle', 0.06, 0.45],
  eduardInterrupt: [220, 0.28, 'sawtooth', 0.08, 0.4],
  dumbbell: [260, 0.14, 'triangle', 0.07, 0.55],
  chainStun: [392, 0.42, 'sawtooth', 0.07, 2.6],
  stunned: [180, 0.3, 'square', 0.06, 0.5],
  // V12.7 hit feedback cues (swing whoosh + impact thock)
  punch: [520, 0.08, 'sawtooth', 0.028, 0.45],
  // V13.2: Cooldown bereit (heller Ping) + Gegner besiegt (1 HP).
  cooldownReady: [1318, 0.16, 'sine', 0.05, 1.6],
  enemyDown: [392, 0.14, 'triangle', 0.07, 0.5],
  punchHit: [190, 0.13, 'triangle', 0.1, 0.42],
  comboHit: [1046, 0.12, 'square', 0.045, 1.5],
  parry: [1180, 0.14, 'square', 0.06, 1.3],
  projectileHit: [260, 0.12, 'triangle', 0.09, 0.45],
  glider: [740, 0.2, 'sine', 0.05, 1.5],
  chainBlocked: [980, 0.16, 'square', 0.06, 1.2],
  dirAttack: [660, 0.11, 'sawtooth', 0.045, 1.6]
};
function playCue(type, event = null) {
  hapticFor(type);
  if (!soundOn || !audio) return;
  const cue = CUES[type];
  if (!cue) return;
  let [freq, dur, wave, gain, bend = 0.6] = cue;
  // Deeper/heavier per Eduard form stage (voice-like growl pitch).
  if ((type === 'eduardStage' || type === 'eduardTransform') && event?.stage) {
    freq *= 1 - event.stage * 0.16; dur *= 1 + event.stage * 0.25; gain *= 1 + event.stage * 0.2;
  }
  // V13.2 Sound-Schichtung: Treffer werden mit Kombo/Damage hoeher
  // und fetter (Smash-Eskalation), Kombo-Zaehler eigener Ping.
  if (type === 'punchHit' && event) {
    const combo = Math.min(8, event.combo || 1);
    freq *= 1 + combo * 0.07; gain *= 1 + combo * 0.12; dur *= 1 + (event.damage || 1) * 0.18;
  }
  if (type === 'comboHit' && event) freq *= 1 + Math.min(8, event.count || 2) * 0.09;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * bend), audio.currentTime + dur);
  amp.gain.setValueAtTime(gain, audio.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
  osc.connect(amp).connect(audio.destination);
  osc.onended = () => { try { osc.disconnect(); amp.disconnect(); } catch { /* ignore */ } };
  osc.start();
  osc.stop(audio.currentTime + dur);
}

// --- Pixel-art previews (title heroes, character cards, menu minis) --------
// V15 Portrait-Bake: Die grossen Vorschauen (Charakter-Select 120x144,
// Player-Card-Favorit 120x144, Titel-Helden 180x216, Gewinner 300x300)
// zeichnen nicht mehr die rohen 30x36-Rows flach hochskaliert, sondern ein
// gecachtes, detailreiches Pixel-Portraet: Jeder Quellpixel wird zu einem
// SxS-Block (S = 4/6/8 je nach Canvas) mit Cluster-Schattierung (Gradient
// ueber zusammenhaengende Farbcluster), Bayer-Dithering, warmem Key-Light
// von links oben, kuehler Schatten-/Rim-Seite rechts, Material-Details
// (Haarstraehnen + Glanzband, weiche Haut, Stoffwebung/Falten, Metall-/
// Gold-Speculars + Glitzer, Glow-Kerne) und farbiger Kontur mit Rim-Light.
// Deterministisch (Hash statt Zufall), lazy beim ersten Zeichnen, LRU-Cache
// mit Limit; danach ist jede Vorschau nur noch ein drawImage (30fps ok).
// Kleine Sprites bleiben unveraendert roh: Menue-Minis (60x72), Items,
// Flamme und Eduards Formen-Streifen laufen weiter ueber spriteCanvas.
const spriteCache = new Map();
function spriteSource(artKey, frameName) {
  let rows = null;
  let palette = null;
  let profileId = artKey;
  let kind = 'char';
  if (artKey.startsWith('item:')) {
    rows = pixelart.ITEM_ICONS?.[artKey.slice(5)];
    palette = pixelart.PALETTES?.items;
    profileId = 'items'; kind = 'item';
  } else if (artKey === 'flame') {
    rows = pixelart.FLAME?.frames?.[frameName];
    palette = pixelart.PALETTES?.[pixelart.FLAME?.palette || 'flame'];
    profileId = 'flame'; kind = 'flame';
  } else if (/^eduardForm[123]$/.test(artKey)) {
    // V12.6 select preview of Eduard's forms (gold hair recolour).
    const def = pixelart.CHARACTERS?.eduard;
    const stage = Number(artKey.slice(-1));
    const map = [{ H: 'Y', h: 'y', u: 'I' },
      { H: 'Y', h: 'c', u: 'I', E: 'I', B: 'J' },
      { H: 'I', h: 'Y', u: 'W', E: 'I', B: 'J', S: 'L', A: 'L' }][stage - 1];
    rows = (def?.frames?.[frameName] || def?.frames?.idle)
      ?.map(r => [...r].map(ch => map[ch] || ch).join(''));
    palette = pixelart.PALETTES?.eduard;
    profileId = 'eduard';
  } else {
    const def = pixelart.CHARACTERS?.[artKey];
    rows = def?.frames?.[frameName] || def?.frames?.idle;
    palette = pixelart.PALETTES?.[def?.palette || artKey];
  }
  return rows && palette ? { rows, palette, profileId, kind } : null;
}
function spriteCanvas(artKey, frameName) {
  const cacheKey = `${artKey}:${frameName}`;
  if (spriteCache.has(cacheKey)) return spriteCache.get(cacheKey);
  const src = spriteSource(artKey, frameName);
  let img = null;
  if (src) {
    img = document.createElement('canvas');
    img.width = Math.max(...src.rows.map(r => r.length));
    img.height = src.rows.length;
    const g = img.getContext('2d');
    src.rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        const col = src.palette[ch];
        if (!col) return;
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      });
    });
  }
  spriteCache.set(cacheKey, img);
  return img;
}

// --- Farb-/Material-Helfer fuer den Portrait-Bake ---------------------------
const rgbCache = new Map();
function hexRgb(hex) {
  if (typeof hex !== 'string') return null;
  if (rgbCache.has(hex)) return rgbCache.get(hex);
  let rgb = null;
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (m) {
    const h = m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1];
    rgb = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  }
  rgbCache.set(hex, rgb);
  return rgb;
}
const clamp255 = v => v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
// f > 1: Richtung warmes Weiss aufhellen; f < 1: abdunkeln.
// warm: +1 warmes Key-Light, -1 kuehles Fuell-/Schattenlicht.
function shadeRgb(rgb, f, warm = 0) {
  let [r, g, b] = rgb;
  if (f >= 1) {
    const t = Math.min(1, (f - 1) * 1.55);
    r += (255 - r) * t; g += (250 - g) * t; b += (238 - b) * t;
  } else {
    r *= f; g *= f; b *= f;
  }
  return [clamp255(r * (1 + 0.055 * warm)), clamp255(g * (1 + 0.012 * warm)),
    clamp255(b * (1 - 0.075 * warm))];
}
const rgbHex = rgb => '#' + rgb.map(v =>
  clamp255(v).toString(16).padStart(2, '0')).join('');
const tintHex = (hex, f, warm = 0) => {
  const rgb = hexRgb(hex);
  return rgb ? rgbHex(shadeRgb(rgb, f, warm)) : hex;
};
function mixHex(a, b, t) {
  const ra = hexRgb(a), rb = hexRgb(b);
  if (!ra || !rb) return a;
  return rgbHex(ra.map((v, i) => v + (rb[i] - v) * t));
}
// Material je Paletten-Key (die Keys sind in pixelart.js semantisch:
// K Kontur, S/s/P Haut, H/h/u Haar, Y/y Gold, E/C Glow, W/w/L hell ...).
function portraitMaterial(ch, rgb, gloss) {
  if (ch === 'K') return 'outline';
  if (ch === 'S' || ch === 's') return 'skin';
  if (ch === 'P') { // Wange (warm/hell) vs. Cyberpunk-Pink (Haar)
    const [r, g, b] = rgb;
    return (r > g && g >= b) || (r + g + b) / 765 > 0.72 ? 'skin' : 'hair';
  }
  if (ch === 'H' || ch === 'h' || ch === 'u') return 'hair';
  if (ch === 'Y' || ch === 'y') return 'gold';
  if (ch === 'E' || ch === 'C') return 'glow';
  if (ch === 'W' || ch === 'w' || ch === 'L' || ch === 'X') return 'white';
  if (ch === 'M') return 'mouth';
  if (ch === 'D' || ch === 'B' && gloss < 0.5) return 'dark';
  // Ruestung/Metall/Chrom: Hauptfarben glanzstarker Helden als Platte.
  if (gloss >= 0.8 && 'AaBbJj'.includes(ch)) return 'plate';
  return 'cloth';
}
const PORTRAIT_MATERIALS = {
  outline: { cluster: 0.16, form: 0.20, dither: 0.055, spec: 0 },
  skin:    { cluster: 0.26, form: 0.24, dither: 0.03, spec: 0.12 },
  hair:    { cluster: 0.44, form: 0.34, dither: 0.055, spec: 0.55 },
  cloth:   { cluster: 0.38, form: 0.32, dither: 0.055, spec: 0.08 },
  plate:   { cluster: 0.30, form: 0.38, dither: 0.075, spec: 1 },
  gold:    { cluster: 0.36, form: 0.40, dither: 0.065, spec: 1 },
  white:   { cluster: 0.27, form: 0.31, dither: 0.055, spec: 0.7 },
  glow:    { cluster: 0.20, form: 0.18, dither: 0.065, spec: 0.85 },
  dark:    { cluster: 0.26, form: 0.28, dither: 0.055, spec: 0.18 },
  mouth:   { cluster: 0.20, form: 0.20, dither: 0.055, spec: 0.2 }
};
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function portraitHash(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 974634211) | 0;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
const seedOf = str => [...String(str)].reduce(
  (a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7);

// Kern-Bake: Rows+Palette -> grosses, detailreiches Pixel-Portraet.
// Liefert null, wenn ImageData nicht verfuegbar ist (Aufrufer faellt dann
// auf das rohe Sprite bzw. das Emoji zurueck).
function bakePortrait(rows, palette, { profileId = null, scale = 4,
  seedKey = '', rim = null } = {}) {
  const w = Math.max(...rows.map(r => r.length));
  const h = rows.length;
  const S = Math.max(2, Math.min(8, Math.round(scale)));
  const profile = (profileId && pixelart.PAINT_PROFILES?.[profileId]) || {};
  const gloss = Number.isFinite(profile.gloss) ? profile.gloss : 0.55;
  const sat = Number.isFinite(profile.sat) ? profile.sat : 1.14;
  const light = Number.isFinite(profile.light) ? profile.light : 1;
  const rimRgb = hexRgb(rim || profile.rim ||
    (profileId ? charColor(profileId) : '#ffe9b0')) || [255, 233, 176];
  const seed = seedOf(seedKey || profileId || 'portrait');
  const keyAt = (x, y) => (x < 0 || y < 0 || x >= w || y >= h)
    ? '.' : (rows[y][x] || '.');
  const filledGrid = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    filledGrid[y * w + x] = hexRgb(palette[keyAt(x, y)]) ? 1 : 0;
  }
  const filledAt = (x, y) => x >= 0 && y >= 0 && x < w && y < h &&
    filledGrid[y * w + x] === 1;
  // Farbcluster (zusammenhaengende gleiche Keys): Position im Cluster
  // steuert den Farbverlauf, die Cluster-ID die Detail-Phase.
  const clusterU = new Float32Array(w * h).fill(0.5);
  const clusterV = new Float32Array(w * h).fill(0.5);
  const clusterSeed = new Float32Array(w * h);
  const seen = new Uint8Array(w * h);
  let clusterId = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (seen[y * w + x] || !filledAt(x, y)) continue;
    const ch = keyAt(x, y);
    const cells = [];
    const stack = [[x, y]];
    seen[y * w + x] = 1;
    let minX = x, maxX = x, minY = y, maxY = y;
    while (stack.length) {
      const [cx, cy] = stack.pop();
      cells.push(cx, cy);
      if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[ny * w + nx]) continue;
        if (keyAt(nx, ny) !== ch || !filledAt(nx, ny)) continue;
        seen[ny * w + nx] = 1;
        stack.push([nx, ny]);
      }
    }
    const phase = portraitHash(clusterId, seed, 17);
    for (let i = 0; i < cells.length; i += 2) {
      const cx = cells[i], cy = cells[i + 1], idx = cy * w + cx;
      clusterU[idx] = maxX > minX ? (cx - minX) / (maxX - minX) : 0.5;
      clusterV[idx] = maxY > minY ? (cy - minY) / (maxY - minY) : 0.5;
      clusterSeed[idx] = phase;
    }
    clusterId++;
  }
  // Basis-Farben je Key: Saettigung/Licht des Paint-Profils einmal anwenden.
  const keyInfo = new Map();
  for (const [ch, hex] of Object.entries(palette)) {
    const rgb = hexRgb(hex);
    if (!rgb) continue;
    const gray = (rgb[0] + rgb[1] + rgb[2]) / 3;
    const base = rgb.map(v => clamp255((gray + (v - gray) * sat) * light));
    keyInfo.set(ch, { base, idx: keyInfo.size,
      mat: PORTRAIT_MATERIALS[portraitMaterial(ch, rgb, gloss)],
      matName: portraitMaterial(ch, rgb, gloss) });
  }
  const img = document.createElement('canvas');
  img.width = w * S; img.height = h * S;
  const g = img.getContext?.('2d');
  let imageData = null;
  try { imageData = g?.createImageData?.(img.width, img.height); } catch { /* Fallback */ }
  if (!imageData?.data || imageData.data.length < img.width * img.height * 4) {
    return null;
  }
  const data = imageData.data;
  const shadeCache = new Map();
  let lastShadeKey = -1, lastShadeRgb = null;
  const shaded = (info, f, warm, rimAmt) => {
    const fB = Math.max(0, Math.min(96, Math.round((f - 0.25) * 56)));
    const wB = Math.max(0, Math.min(16, Math.round((warm + 1) * 8)));
    const rB = Math.max(0, Math.min(12, Math.round(rimAmt * 12)));
    const key = ((info.idx * 97 + fB) * 17 + wB) * 13 + rB;
    if (key === lastShadeKey) return lastShadeRgb;
    let rgb = shadeCache.get(key);
    if (!rgb) {
      rgb = shadeRgb(info.base, 0.25 + fB / 56, wB / 8 - 1);
      if (rB) {
        const t = rB / 12;
        rgb = rgb.map((v, i) => clamp255(v + (rimRgb[i] - v) * t));
      }
      shadeCache.set(key, rgb);
    }
    lastShadeKey = key; lastShadeRgb = rgb;
    return rgb;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const info = keyInfo.get(keyAt(x, y));
    if (!info) continue;
    const mat = info.mat, matName = info.matName;
    const idx = y * w + x;
    const nx = w > 1 ? x / (w - 1) : 0.5;
    const ny = h > 1 ? y / (h - 1) : 0.5;
    const diag = (clusterU[idx] + clusterV[idx]) / 2;
    const phase = clusterSeed[idx];
    const eL = !filledAt(x - 1, y), eR = !filledAt(x + 1, y);
    const eT = !filledAt(x, y - 1), eB = !filledAt(x, y + 1);
    // AO an Materialgrenzen: Schatten unter Haar/Kinn/Belt (von oben/links),
    // Lichtkante an der Unterseite des oberen Elements.
    const dT = !eT && keyAt(x, y - 1) !== keyAt(x, y);
    const dL = !eL && keyAt(x - 1, y) !== keyAt(x, y);
    const dB = !eB && keyAt(x, y + 1) !== keyAt(x, y);
    const dR = !eR && keyAt(x + 1, y) !== keyAt(x, y);
    const formLight = ((0.5 - nx) * 0.52 + (0.5 - ny) * 0.34) * mat.form;
    const clusterLight = (0.5 - diag) * mat.cluster * 0.58;
    const warmBase = (0.5 - nx) * 0.95 + (0.5 - ny) * 0.3;
    // Material-Glanz haengt nur an der Cluster-Position: einmal pro
    // Quellpixel statt pro Subpixel (Bake-Budget, keine Freeze-Frames).
    let specF = 1, glintAt = -1, poreAt = -1;
    if (matName === 'hair') {
      specF = 1 + Math.exp(-((diag - 0.3) ** 2) / 0.018) *
        0.3 * mat.spec * (0.5 + gloss);
    } else if (matName === 'skin') {
      specF = 1 + Math.exp(-((diag - 0.28) ** 2) / 0.03) * 0.07;
      const pore = portraitHash(x, y, seed);
      if (pore > 0.88) poreAt = Math.floor(pore * 997) % (S * S);
    } else if (matName === 'plate' || matName === 'gold' ||
        matName === 'white') {
      specF = 1 + Math.exp(-((diag - 0.3) ** 2) / 0.012) *
          0.42 * mat.spec * (0.4 + gloss) -
        Math.exp(-((diag - 0.64) ** 2) / 0.02) * 0.16 * mat.spec;
      const glint = portraitHash(x, y, seed ^ 0x9e37);
      if (glint > 0.955) glintAt = Math.floor(glint * 991) % (S * S);
    } else if (matName === 'glow') {
      specF = 1 + (1 - Math.abs(diag - 0.5) * 2) * 0.22;
      const glint = portraitHash(x, y, seed ^ 0x51f7);
      if (glint > 0.94) glintAt = Math.floor(glint * 983) % (S * S);
    } else if (matName === 'outline') {
      specF = 0.9 + (1 - nx) * (1 - ny) * 0.22;
    }
    const foldF = matName === 'cloth'
      ? 1 + Math.sin(x * 0.85 + phase * 6.28) * 0.045 : 1;
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const fx = (sx + 0.5) / S, fy = (sy + 0.5) / S;
      const gx = x * S + sx, gy = y * S + sy;
      let f = 1 + formLight + clusterLight + (0.5 - (fx + fy) / 2) * 0.1;
      // Bevel an der Silhouette: oben/links Licht, unten/rechts Schatten.
      if (eT) f += (1 - fy) * 0.17;
      if (eL) f += (1 - fx) * 0.14;
      if (eB) f -= fy * 0.16;
      if (eR) f -= fx * 0.13;
      if (dT) f -= Math.max(0, 0.5 - fy) * 0.3;
      if (dL) f -= Math.max(0, 0.5 - fx) * 0.18;
      if (dB) f += Math.max(0, fy - 0.6) * 0.16;
      if (dR) f += Math.max(0, fx - 0.65) * 0.1;
      // Material-Details in Subpixeln (Glanzfaktor s.o. vorberechnet).
      f *= specF;
      if (matName === 'hair') {
        const strand = (gx + (gy >> 1) + Math.floor(phase * 6)) % 6;
        if (strand === 0) f *= 0.8;
        else if (strand === 3) f *= 1.11;
      } else if (matName === 'cloth') {
        f *= ((gx + gy) % 2 ? 0.986 : 1.014) * foldF; // Webung + Falten
      }
      const subIdx = sy * S + sx;
      if (subIdx === glintAt) f = Math.max(f, 1.6);
      else if (subIdx === poreAt) f *= 0.94;
      // Ordered Dithering: Tonstufen mit Bayer-Muster statt glatter Rampe.
      const step = mat.dither;
      const scaled = f / step;
      const baseStep = Math.floor(scaled);
      f = (baseStep + (scaled - baseStep >
        (BAYER4[(gy & 3) * 4 + (gx & 3)] + 0.5) / 16 ? 1 : 0)) * step;
      // Rim-Light: kuehle Signaturfarbe an rechter/oberer Silhouette,
      // auf der Kontur am staerksten (wie im Referenz-Portraet).
      let rimAmt = 0;
      if (eR) rimAmt = Math.max(rimAmt, fx ** 3 * 0.5);
      if (eT) rimAmt = Math.max(rimAmt, (1 - fy) ** 3 * 0.32);
      rimAmt *= (0.62 + 0.38 * (1 - ny)) *
        (matName === 'outline' ? 1.45 : matName === 'hair' ? 1.15 : 0.9);
      const warm = Math.max(-1, Math.min(1,
        warmBase + (f > 1 ? 0.28 : matName === 'skin' ? 0.05 : -0.22)));
      const rgb = shaded(info, f, warm, Math.min(0.78, rimAmt));
      const o = (gy * img.width + gx) * 4;
      data[o] = rgb[0]; data[o + 1] = rgb[1]; data[o + 2] = rgb[2];
      data[o + 3] = 255;
    }
  }
  try { g.putImageData(imageData, 0, 0); } catch { return null; }
  return img;
}

// Gecachtes Portraet fuer eine Vorschau-Canvas; null = roh zeichnen
// (kleine Canvas, Item/Flamme oder kein ImageData).
const portraitCache = new Map();
const PORTRAIT_CACHE_MAX = 72;
// Bake-Budget: Pro Preview-Tick (33ms) nur ~7ms neue Bakes, der Rest
// zeichnet roh und wird im naechsten Tick upgegradet - so friert das
// Charakter-Select beim ersten Oeffnen nicht ein (16 Karten). Statische
// Stellen (Player Card) erzwingen den Bake mit force=true.
let portraitBakeWindowAt = -1e9;
let portraitBakesInWindow = 0;
function portraitCanvas(artKey, frameName, canvasW, canvasH, force = false) {
  if (artKey.startsWith('item:') || artKey === 'flame') return null;
  const src = spriteSource(artKey, frameName);
  if (!src || src.kind !== 'char') return null;
  const srcW = Math.max(...src.rows.map(r => r.length));
  const scale = Math.floor(Math.min(canvasW / srcW, canvasH / src.rows.length));
  if (scale < 4) return null; // Menue-Minis & Co. bleiben roh
  const S = Math.min(8, scale);
  const cacheKey = `${artKey}:${frameName}:${S}`;
  const hit = portraitCache.get(cacheKey);
  if (hit) { // LRU: Treffer ans Ende schieben
    portraitCache.delete(cacheKey);
    portraitCache.set(cacheKey, hit);
    return hit;
  }
  if (!force) {
    const now = globalThis.performance?.now?.() ?? Date.now();
    if (now - portraitBakeWindowAt >= 33) {
      portraitBakeWindowAt = now;
      portraitBakesInWindow = 0;
    }
    if (portraitBakesInWindow > 0 && now - portraitBakeWindowAt > 7) {
      return null;
    }
    portraitBakesInWindow++;
  }
  const img = bakePortrait(src.rows, src.palette,
    { profileId: src.profileId, scale: S, seedKey: cacheKey });
  if (!img) return null;
  portraitCache.set(cacheKey, img);
  while (portraitCache.size > PORTRAIT_CACHE_MAX) {
    portraitCache.delete(portraitCache.keys().next().value);
  }
  return img;
}

// --- Collection-Sprites (Player Card): eigene detailreiche Flammen -------
// Jede der 16 Arten bekommt eine prozedural gezeichnete Sprite-Flamme in
// ihrer config-Farbe mit charakteristischem Accessoire (Halo, Maus,
// Hantel, Sonnenbrille, Stirnband, Hut+Lasso, Blattkrone, Muenzen, Schild,
// Antenne+Blitz, Mond, Sakura, Hoerner+Rune, Lupe, Zielflagge, Glitch),
// durch denselben Portrait-Bake geschickt (Cluster/Dither/Rim). Gecacht
// (max. 16), Fallback bleibt das Emoji-Icon aus der Config.
const collectionCache = new Map();
function collectionRows(id, def) {
  const W = 28, H = 32;
  const grid = Array.from({ length: H }, () => Array(W).fill('.'));
  const set = (x, y, ch) => {
    x = Math.round(x); y = Math.round(y);
    if (x >= 0 && y >= 0 && x < W && y < H) grid[y][x] = ch;
  };
  const rect = (x0, y0, x1, y1, ch) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, ch);
  };
  const disc = (cx, cy, r, ch, edge) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= r) set(x, y, edge && d > r - 1.1 ? edge : ch);
      }
  };
  const ellipse = (cx, cy, rx, ry, ch, edge) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (d <= 1) set(x, y, edge && d > 0.62 ? edge : ch);
      }
  };
  const ring = (cx, cy, rx, ry, ch, ch2) => {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const d = Math.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2);
        if (d > 0.78 && d <= 1.08) set(x, y, ch2 && y > cy ? ch2 : ch);
      }
  };
  const line = (x0, y0, x1, y1, ch) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      set(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, ch);
    }
  };
  const sparkle = (cx, cy, ch) => {
    set(cx, cy, ch); set(cx - 1, cy, ch); set(cx + 1, cy, ch);
    set(cx, cy - 1, ch); set(cx, cy + 1, ch);
  };
  // Flammenkoerper: Spitze oben (leicht geneigt), runder Bauch unten,
  // Innenflamme + weissheisser Kern.
  const half = (t, m) => m * Math.min(Math.pow(Math.min(1, t / 0.5), 0.62),
    t > 0.76 ? Math.sqrt(Math.max(0, 1 - ((t - 0.76) / 0.3) ** 2)) : 1);
  const layer = (top, bottom, m, lean, ch) => {
    for (let y = top; y <= bottom; y++) {
      const t = (y - top) / (bottom - top);
      const cx = 13.5 + lean * Math.pow(1 - t, 2.2);
      for (let x = 0; x < W; x++) {
        if (Math.abs(x - cx) <= half(t, m)) set(x, y, ch);
      }
    }
  };
  layer(2, 30, 9.4, 3.4, 'A');
  layer(9, 29, 6.6, 1.4, 'I');
  layer(17, 28, 3.4, 0.4, 'W');
  // Aussen-Schattierung der Flammenhaut + dunkle Kontur.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (grid[y][x] !== 'A') continue;
    if (x >= 20 || y >= 28) grid[y][x] = 'a';
    else if (x <= 7 && y >= 12) grid[y][x] = 'L';
  }
  const body = grid.map(row => [...row]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (body[y][x] === '.') continue;
    const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
      x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= H ||
      body[y + dy][x + dx] === '.');
    if (open && 'AaL'.includes(body[y][x])) grid[y][x] = 'K';
  }
  // Gesicht: grosse Augen mit Glanzpunkt, Laecheln, Wangen.
  for (const ex of [9, 16]) {
    rect(ex, 18, ex + 1, 20, 'K');
    set(ex, 18, 'X');
  }
  set(12, 23, 'M'); set(13, 24, 'M'); set(14, 23, 'M');
  ellipse(7, 22, 1.6, 1, 'P'); ellipse(20, 22, 1.6, 1, 'P');
  // Charakteristisches Accessoire je Art.
  switch (id) {
    case 'leon':
      ring(14, 2, 8, 2, 'X', 'Y');
      sparkle(4, 9, 'V'); sparkle(24, 11, 'V'); sparkle(3, 15, 'V');
      break;
    case 'mori':
      line(21, 21, 26, 16, 'X'); line(26, 16, 24, 11, 'X');
      ellipse(21, 25, 4.6, 3.8, 'b', 'C');
      rect(21, 22, 21, 24, 'C'); set(19, 23, 'X'); set(23, 27, 'C');
      break;
    case 'eduard':
      rect(4, 5, 23, 5, 'D'); rect(11, 5, 16, 5, 'Y');
      rect(2, 2, 4, 8, 'D'); rect(23, 2, 25, 8, 'D');
      rect(2, 2, 2, 8, 'R'); rect(25, 2, 25, 8, 'R');
      set(3, 3, 'X'); set(24, 3, 'X');
      break;
    case 'astronaut':
      rect(6, 17, 21, 20, 'D');
      rect(7, 18, 11, 19, 'B'); rect(16, 18, 20, 19, 'B');
      line(8, 19, 10, 18, 'C'); line(17, 19, 19, 18, 'C');
      sparkle(4, 7, 'Y'); sparkle(24, 9, 'X');
      break;
    case 'ninja':
      rect(5, 12, 22, 14, 'r'); rect(5, 12, 22, 12, 'R');
      rect(11, 12, 16, 14, 'X'); set(13, 13, 'D'); set(14, 13, 'D');
      line(22, 13, 26, 17, 'r'); line(22, 14, 25, 19, 'R');
      break;
    case 'cowboy':
      ellipse(14, 10, 10, 2, 'N', 'n');
      ellipse(14, 7, 5.5, 3.4, 'N', 'n');
      rect(9, 9, 19, 9, 'R');
      ring(23, 23, 3.6, 3.6, 'Y', 'y');
      line(23, 19, 20, 15, 'y');
      break;
    case 'waldlaeuferin':
      for (const [lx, ly] of [[7, 8], [11, 4], [16, 4], [20, 8]]) {
        ellipse(lx, ly, 2.6, 1.8, 'g', 'G');
        set(lx, ly, 'Y');
      }
      sparkle(24, 16, 'Y'); sparkle(3, 18, 'G');
      break;
    case 'piratin':
      rect(6, 11, 21, 13, 'R'); rect(6, 13, 21, 13, 'r');
      set(21, 12, 'Y');
      disc(5, 27, 2.6, 'Y', 'y'); disc(22, 27, 2.6, 'Y', 'y');
      disc(24, 20, 2, 'Y', 'y');
      set(5, 27, 'y'); set(22, 27, 'y');
      sparkle(4, 16, 'X'); sparkle(25, 12, 'Y');
      break;
    case 'ritter':
      for (let y = 21; y <= 29; y++) {
        const inset = y > 26 ? y - 26 : 0;
        rect(10 + inset, y, 17 - inset, y, 'B');
      }
      rect(10, 21, 17, 21, 'X'); rect(13, 22, 14, 28, 'Y');
      rect(11, 24, 16, 25, 'Y');
      set(10, 22, 'X'); set(17, 22, 'X');
      break;
    case 'roboter':
      line(14, 5, 14, 2, 'D');
      disc(14, 2, 2.2, 'C', 'B'); set(13, 1, 'X');
      for (const [bx, by] of [[24, 11], [23, 12], [22, 14], [23, 14],
          [24, 14], [22, 16], [21, 18], [22, 15], [23, 17]]) set(bx, by, 'Y');
      sparkle(4, 12, 'C');
      break;
    case 'magierin':
      disc(22, 6, 4.4, 'Y', 'y');
      disc(24.6, 3.6, 3.6, '.');
      sparkle(4, 8, 'V'); sparkle(6, 15, 'X'); sparkle(24, 15, 'V');
      break;
    case 'samurai':
      for (const [fx, fy] of [[5, 8], [23, 14], [6, 25]]) {
        for (const [dx, dy] of [[0, -2], [2, -1], [2, 1], [0, 2], [-2, 0]]) {
          disc(fx + dx, fy + dy, 1.3, 'X', 'P');
        }
        set(fx, fy, 'Y');
      }
      break;
    case 'wikingerin':
      line(6, 11, 3, 6, 'X'); line(7, 12, 4, 6, 'w');
      line(21, 11, 24, 6, 'X'); line(20, 12, 23, 6, 'w');
      line(14, 25, 14, 29, 'C'); line(14, 25, 17, 27, 'C');
      line(14, 27, 17, 29, 'C');
      break;
    case 'detektiv':
      ring(20, 22, 4.6, 4.6, 'D', 'D');
      disc(20, 22, 3.2, 'C');
      set(18, 20, 'X'); set(19, 20, 'X');
      line(23, 26, 26, 30, 'N'); line(24, 26, 27, 30, 'n');
      ellipse(5, 28, 1.6, 1, 'n'); ellipse(9, 30, 1.6, 1, 'n');
      break;
    case 'rennfahrerin':
      line(23, 3, 23, 17, 'D');
      for (let y = 3; y <= 8; y++) for (let x = 15; x <= 22; x++) {
        set(x, y, ((x >> 1) + (y >> 1)) % 2 ? 'D' : 'X');
      }
      line(2, 14, 7, 14, 'C'); line(3, 18, 8, 18, 'C');
      line(2, 22, 6, 22, 'X');
      break;
    case 'cyberpunk':
      rect(2, 13, 10, 14, 'C'); rect(17, 16, 26, 17, 'V');
      rect(4, 25, 12, 26, 'V'); rect(19, 27, 25, 27, 'C');
      rect(7, 18, 20, 18, 'D'); rect(8, 18, 19, 18, 'C');
      break;
    default:
      sparkle(5, 9, 'Y'); sparkle(23, 12, 'X');
  }
  const base = def?.color || charColor(id);
  const palette = {
    K: mixHex(base, '#14101f', 0.72), A: base,
    a: tintHex(base, 0.66, -0.4), L: tintHex(base, 1.3, 0.5),
    I: tintHex(base, 1.38, 0.7), W: '#fff6e0', X: '#ffffff',
    Y: '#ffd83d', y: '#d98e00', P: '#ff9db0', M: '#8f2c3e',
    R: '#e63946', r: '#9e1b29', B: '#2a5fa8', b: '#173a6e',
    G: '#35d07a', g: '#1e8a4c', V: '#7b2ff7', C: '#22e6ff',
    D: '#23232e', N: '#8a5a2e', n: '#5f3c1c', w: '#d8e4f2'
  };
  return { rows: grid.map(row => row.join('')), palette };
}
function collectionSprite(id, def) {
  if (!def) return null;
  const hit = collectionCache.get(id);
  if (hit) return hit;
  let img = null;
  try {
    const { rows, palette } = collectionRows(id, def);
    img = bakePortrait(rows, palette, { scale: 4,
      seedKey: `collection:${id}`, rim: tintHex(def.color || '#ffd83d', 1.35, 0.4) });
  } catch { img = null; }
  if (!img) return null; // Fallback: Emoji-Icon
  img.className = 'collection-sprite';
  if (img.style) {
    img.style.width = '44px'; img.style.height = '50px';
    img.style.flexShrink = '0'; img.style.imageRendering = 'pixelated';
  }
  img.setAttribute?.('role', 'img');
  img.setAttribute?.('aria-label', def.name || id);
  img.title = `${def.icon || ''} ${def.name || id}`.trim();
  collectionCache.set(id, img);
  while (collectionCache.size > 16) {
    collectionCache.delete(collectionCache.keys().next().value);
  }
  return img;
}

// Draw a hero/flame sprite bottom-centred into a preview canvas, with a
// soft shadow and a little bob. flip = face left (ninja on the title).
// Grosse Charakter-Canvas bekommen das Portrait-Bake (s.o.), alles andere
// das rohe Sprite; Silhouette/Bob/Flip bleiben identisch.
// V16: echte Portraets aller 16 Charaktere (144x176, 48 Farben,
// realistische Koerpermasse, Mori-Stil) fuer grosse Vorschauen.
const V16_PORTRAITS = {};
function v16Portrait(artKey) {
  const ids = ['leon','mori','eduard','astronaut','ninja','cowboy','waldlaeuferin','piratin','ritter','roboter','magierin','samurai','wikingerin','detektiv','rennfahrerin','cyberpunk'];
  if (!(ids.includes(artKey) || /^eduard-form[123]$/.test(artKey)) || typeof Image === 'undefined') return null;
  if (!V16_PORTRAITS[artKey]) {
    const img = new Image();
    img.src = `assets/portraits-v39/${artKey}.png`; // V28 Render der Figur
    V16_PORTRAITS[artKey] = img;
  }
  const img = V16_PORTRAITS[artKey];
  return img.complete && img.naturalWidth > 0 ? img : null;
}
function drawPreview(cv, artKey, frameName, bobPx = 0, flip = false,
    forcePortrait = false) {
  if (!cv) return;
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  const v16 = v16Portrait(artKey); // V28: alle Sprites = Render der Figur, jede Groesse
  if (v16) {
    const scale = Math.min(W / v16.width, H / v16.height);
    const w = v16.width * scale, h = v16.height * scale;
    const x = (W - w) / 2, y = H - h - Math.abs(bobPx) * 0.3;
    g.imageSmoothingEnabled = false;
    if (flip) {
      g.save(); g.translate(x + w, y); g.scale(-1, 1);
      g.drawImage(v16, 0, 0, w, h); g.restore();
    } else g.drawImage(v16, x, y, w, h);
    return;
  }
  const portrait = portraitCanvas(artKey, frameName, W, H, forcePortrait);
  const img = portrait || spriteCanvas(artKey, frameName);
  if (!img) return;
  const scale = Math.min((W * 0.94) / img.width, (H * 0.94) / img.height);
  const w = img.width * scale, h = img.height * scale;
  const x = (W - w) / 2, y = H - h - Math.abs(bobPx);
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.beginPath();
  g.ellipse(W / 2, H - 4, w * 0.34, Math.max(3, H * 0.028), 0, 0, Math.PI * 2);
  g.fill();
  // Portrait-Bake liegt fast 1:1 auf der Canvas: leichtes Glaetten
  // verhindert Subpixel-Flimmern beim Bob, Roh-Sprites bleiben nearest.
  g.imageSmoothingEnabled = !!portrait && scale < 1;
  if (flip) {
    g.save();
    g.translate(x + w, y);
    g.scale(-1, 1);
    g.drawImage(img, 0, 0, w, h);
    g.restore();
  } else {
    g.drawImage(img, x, y, w, h);
  }
}
const runFrame = now => (Math.floor(now / 150) % 2 === 0 ? 'runA' : 'runB');
let lastPreviewAt = 0;
function drawPreviews(now) {
  if (now - lastPreviewAt < 33) return; // V12.2: 30fps previews, no menu hitch
  lastPreviewAt = now;
  if (screen === 'title') {
    const bob = Math.sin(now / 180) * 5;
    drawPreview($('titleHero1'), 'leon', runFrame(now), bob);
    drawPreview($('titleHero2'), 'mori', runFrame(now + 150), -bob, true);
    if ($('titleHero3')) drawPreview($('titleHero3'), 'eduard',
      Math.floor(now / 300) % 2 ? 'select' : 'win', Math.abs(Math.sin(now / 210)) * 8);
    drawPreview($('titleFlame'), 'flame', Math.floor(now / 170) % 4, Math.sin(now / 240) * 7);
  } else if (screen === 'main') {
    const [c1, c2] = effectiveCharacters(selection.mode);
    drawPreview($('menuHero1'), ['leon','mori','eduard','astronaut','ninja'][Math.floor(now/2400)%5], runFrame(now), Math.sin(now / 200) * 3);
    drawPreview($('menuHero2'), ['eduard','astronaut','ninja','leon','mori'][Math.floor(now/2400)%5], runFrame(now + 150), Math.cos(now / 200) * 3, true);
  } else if (screen === 'result' && resultState) {
    const frame = Math.floor(now / 280) % 2 === 0 ? 'win' : 'select';
    drawPreview($('resultHero'), resultState.winnerChar, frame,
      Math.abs(Math.sin(now / 200)) * 12, resultState.winnerChar === 'ninja');
  } else if (screen === 'character') {
    for (const card of charCards) {
      const focused = focus.list[focus.index] === card.el;
      const isChosen = chosen[0] && selection.characters[0] === card.id ||
        chosen[1] && selection.characters[1] === card.id;
      const frame = focused || isChosen
        ? (Math.floor(now / 260) % 2 === 0 ? 'select' : 'win')
        : 'idle';
      drawPreview(card.canvas, card.id, frame,
        focused || isChosen ? Math.abs(Math.sin(now / 190)) * 7 : Math.sin(now / 320) * 2,
        card.id === 'ninja');
    }
  }
}

// --- Map thumbnails: miniature of terrain/platforms/solids/coins ----------
function drawCourseThumb(cv, course) {
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const theme = course.theme || {};
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, theme.skyTop || '#65bfff');
  sky.addColorStop(1, theme.skyBottom || '#dff6ff');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  if (!course.width) return;
  const sx = W / course.width, sy = H / 720;
  // Hills silhouette
  g.fillStyle = theme.hill || 'rgba(0,0,0,.18)';
  g.beginPath();
  g.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) {
    g.lineTo(x, H * 0.72 - Math.abs(Math.sin(x / W * Math.PI * 3)) * H * 0.16);
  }
  g.lineTo(W, H);
  g.closePath();
  g.fill();
  // Terrain segments (pits stay open, lava glows)
  for (const seg of course.terrain || []) {
    if (seg.pit) {
      if (seg.lava) {
        g.fillStyle = '#ff5a2e';
        g.fillRect(seg.x1 * sx, H - 7, (seg.x2 - seg.x1) * sx, 7);
      }
      continue;
    }
    g.fillStyle = theme.ground || '#9b5a2e';
    g.beginPath();
    g.moveTo(seg.x1 * sx, seg.y1 * sy);
    g.lineTo(seg.x2 * sx, seg.y2 * sy);
    g.lineTo(seg.x2 * sx, H);
    g.lineTo(seg.x1 * sx, H);
    g.closePath();
    g.fill();
    g.strokeStyle = theme.top || '#42b84f';
    g.lineWidth = Math.max(2, H * 0.035);
    g.beginPath();
    g.moveTo(seg.x1 * sx, seg.y1 * sy);
    g.lineTo(seg.x2 * sx, seg.y2 * sy);
    g.stroke();
  }
  // Platforms
  g.fillStyle = theme.topLight || theme.top || '#65d86c';
  for (const p of course.platforms || []) {
    g.fillRect(p.x * sx, p.y * sy, Math.max(3, p.w * sx), Math.max(2.5, p.h * sy));
  }
  // Solids: portals violet, ?-blocks amber, bricks brown
  for (const s of course.solids || []) {
    g.fillStyle = s.type === 'portal' ? '#7b5cff'
      : s.type === 'question' ? '#ffb703'
      : s.type === 'brick' ? '#b05a30' : (theme.accent || '#888');
    g.fillRect(s.x * sx, s.y * sy, Math.max(2.5, s.w * sx), Math.max(2.5, s.h * sy));
  }
  // Coins
  g.fillStyle = '#ffd83d';
  for (const c of course.coins || []) {
    g.beginPath();
    g.arc(c.x * sx, c.y * sy, Math.max(1.4, W * 0.008), 0, Math.PI * 2);
    g.fill();
  }
}
function drawRandomThumb(cv) {
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#3ec6ff');
  grad.addColorStop(0.5, '#7b5cff');
  grad.addColorStop(1, '#e63946');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.92)';
  g.font = `900 ${Math.floor(H * 0.62)}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('?', W / 2, H / 2 + 2);
}

// --- Focus navigation (keyboard / gamepad / hover) -------------------------
// Indicator colour everywhere: neon orange (Paket B uses the same
// --focus-color for border/glow/scale; no gold indicators and NO
// dashed outline frames anywhere in menus/screens/editor - the
// neon-orange glow is the focus indicator, outline stays off).
const FOCUS_COLOR = '#ff7a00';
const focus = { list: [], index: 0, cols: 1 };
// V61/V66 (Leon): Doppelt druecken fuer jeden Menuepunkt in jedem
// Untermenue, das wie das Hauptmenue aussieht (.cat-bar: Hauptmenue,
// Modus, Steuerungs-Hub, Pause), plus Auswahl, welchen Input man
// belegen moechte (.mapping-bind). Erster echter Pointer-Klick waehlt
// nur aus/vergroessert ueber den Fokus (Hitboxen unveraendert), erst
// der zweite Klick auf denselben Punkt oeffnet/startet die Belegung.
// Layoutmenue (.editor-item, Ziehen/Presets/Slider) ist NICHT
// betroffen. Tastatur/Controller bestaetigen direkt (detail=0).
let doubleTapArmedEl = null;
function clearDoubleTapArm() {
  const el = doubleTapArmedEl;
  doubleTapArmedEl = null;
  el?.classList?.remove('main-armed', 'double-armed');
  if (el?.dataset) el.dataset.armed = 'false';
  el?.setAttribute?.('aria-pressed', 'false');
}
function clearMainMenuArm() { clearDoubleTapArm(); }
function doubleTapTarget(node) {
  let el = node;
  while (el && el !== document.body) {
    if (el.classList?.contains('editor-item')) return null; // Layoutmenue frei
    if (el.classList?.contains('cat-bar') ||
        el.classList?.contains('mapping-bind')) return el;
    el = el.parentElement || el.parentNode || null;
  }
  return null;
}
function menuSecondTap(el, event) {
  if (!el || !(event?.detail > 0)) return true;
  if (doubleTapArmedEl !== el) {
    clearDoubleTapArm();
    doubleTapArmedEl = el;
    const idx = focus.list.indexOf(el);
    if (idx >= 0) { focus.index = idx; paintFocus(); }
    else if (typeof collectEditorFocusables === 'function') {
      collectEditorFocusables();
      const eidx = editorFocus.list.indexOf(el);
      if (eidx >= 0) { editorFocus.index = eidx; paintEditorFocus(); }
    }
    el.classList?.add('main-armed', 'double-armed');
    if (el.dataset) el.dataset.armed = 'true';
    el.setAttribute?.('aria-pressed', 'true');
    ensureAudio();
    playCue('menuMove');
    return false;
  }
  clearDoubleTapArm();
  return true;
}
// Capture-Phase: erster Tap wird gestoppt, bevor irgendein
// Ziel-Handler oeffnet; zweiter Tap laeuft normal durch.
document.addEventListener('click', event => {
  const el = doubleTapTarget(event.target);
  if (!el) return;
  if (!menuSecondTap(el, event)) {
    event.preventDefault?.();
    event.stopPropagation?.();
    event.stopImmediatePropagation?.();
  }
}, true);
function setFocusables(list, cols = 1, index = 0) {
  focus.list = list.filter(Boolean);
  focus.cols = Math.max(1, cols);
  focus.index = Math.min(Math.max(0, index), Math.max(0, focus.list.length - 1));
  paintFocus();
}
let lastPaintedFocus = [];
function paintFocus() {
  // Alte Fokus-Rahmen entfernen, sonst leuchten mehrere Screens zugleich.
  for (const el of lastPaintedFocus) {
    if (!focus.list.includes(el)) {
      el.classList.remove('focused');
      el.classList.remove('is-focused');
      if (el.classList.contains('cat-bar')) {
        el.classList.remove('selected');
        el.dataset.selected = 'false';
      }
    }
  }
  lastPaintedFocus = [...focus.list];
  focus.list.forEach((el, i) => {
    el.classList.toggle('focused', i === focus.index);
    el.classList.toggle('is-focused', i === focus.index);
    if (i === focus.index) {
      el.style.setProperty?.('--focus-color', FOCUS_COLOR);
      el.style.outline = 'none';
    }
    if (el.classList.contains('cat-bar')) {
      // Paket B: .selected = colour + full bar, others grey/fade-right.
      el.classList.toggle('selected', i === focus.index);
      el.dataset.selected = i === focus.index ? 'true' : 'false';
    }
    if (el.classList.contains('cat-bar')) {
      // Ausgewählt = viel größer; weiter weg = kleiner, weiter links,
      // mehr Fade (Übergang per CSS-Transition, V8.2).
      const dist = Math.abs(i - focus.index);
      el.dataset.distance = String(dist);
      // V57 (Leon): Inputs wurden durch Zoom-Anzeigen falsch gelesen.
      // Kleine Buehne (Display-Zoom/kleines Fenster): Punkte kaum
      // schrumpfen lassen, sonst sind Trefferflaechen winzig und Taps
      // landen auf dem falschen Punkt. Grosse Buehne: wie bisher.
      const stageH = (typeof window !== 'undefined' && window.innerHeight) || 720;
      const stageW = (typeof window !== 'undefined' && window.innerWidth) || 1280;
      const smallStage = stageH < 540 || stageW < 760;
      el.dataset.stage = smallStage ? 'small' : 'large';
      el.style.setProperty('--fly-scale', smallStage
        ? (dist === 0 ? '1' : dist === 1 ? '0.94' : '0.88')
        : (dist === 0 ? '1.13' : dist === 1 ? '0.78' : '0.64'));
      el.style.setProperty('--fly-x', smallStage
        ? (dist === 0 ? '4px' : '-4px')
        : (dist === 0 ? '8px' : dist === 1 ? '-14px' : '-24px'));
      el.style.setProperty('--fly-opacity', smallStage
        ? (dist === 0 ? '1' : dist === 1 ? '0.9' : '0.8')
        : (dist === 0 ? '1' : dist === 1 ? '0.58' : '0.36'));
      el.style.setProperty('--fly-sat', dist === 0 ? '1.15' : dist === 1 ? '0.75' : '0.5');
    }
  });
  const el = focus.list[focus.index];
  if (el && typeof el.scrollIntoView === 'function') {
    try { el.scrollIntoView({ block: 'nearest' }); } catch { /* older browser */ }
  }
}
function moveFocus(dx, dy) {
  if (screen === 'help' && dy !== 0) {
    const el = screenEls.help;
    el.scrollTop = Math.max(0, (el.scrollTop || 0) + dy * 150);
    return;
  }
  if (!focus.list.length) return;
  // Settings rows: left/right adjusts the value instead of moving.
  const current = focus.list[focus.index];
  if (dx !== 0 && dy === 0 && current?.dataset?.setting) {
    adjustSetting(current.dataset.setting, dx);
    return;
  }
  const n = focus.list.length;
  let next = focus.index;
  if (dx !== 0) next = (focus.index + dx + n) % n;
  if (dy !== 0) {
    next = focus.index + dy * focus.cols;
    if (next < 0) next = Math.min(n - 1, focus.index + Math.ceil(n / focus.cols) * focus.cols - focus.cols + (focus.index % focus.cols) - focus.cols + focus.cols);
    if (next >= n) next = focus.index % focus.cols;
    next = Math.min(Math.max(0, next), n - 1);
  }
  if (next !== focus.index) {
    focus.index = next;
    paintFocus();
    if (difficultyOpen) syncDifficultyPreview();
    playCue('menuMove');
  }
}
function activateFocused() {
  const el = focus.list[focus.index];
  if (!el) return;
  ensureAudio();
  playCue('menuSelect');
  if (el.tagName === 'INPUT' && el.type !== 'range' && el.type !== 'checkbox') {
    el.focus?.();
    return;
  }
  el.click();
}
function wireHover(el) {
  // V56 (Leon): Menuepunkte oeffneten erst beim zweiten Antippen.
  // Ursache: iOS feuert beim Tippen ein emuliertes mouseenter ->
  // paintFocus skalierte/verschob den Punkt unter dem Finger, der
  // Click ging verloren. Hover-Fokus jetzt nur noch fuer echte Maus.
  el.addEventListener('pointerenter', e => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const i = focus.list.indexOf(el);
    if (i >= 0 && i !== focus.index) { focus.index = i; paintFocus(); }
  });
}

// --- Screens -----------------------------------------------------------------
const screenEls = {
  title: $('screenTitle'), main: $('screenMain'), mode: $('screenMode'),
  online: $('screenOnline'), lobby: $('screenLobby'), character: $('screenCharacter'), map: $('screenMap'),
  items: $('screenItems'), profile: $('screenProfile'),
  settings: $('screenSettings'), help: $('screenHelp'), pause: $('screenPause'), photo: $('screenPhoto'), controlsHub: $('screenControlsHub'),
  result: $('screenResult')
};
let tapShieldTimer = 0;
// Nach jedem Screen-Wechsel schluckt das Overlay kurz echte Taps, damit
// ein Doppel-Tap nicht auf dem Button darunter landet (Titel->Menü->Modus
// in einem Wisch, Start-Bar doppelt, Map->Charakter versehentlich gewählt).
// Programmierte .click()s (Tastatur/Pad/Tests) sind nicht betroffen.
let tapShieldUntil = 0;
function armTapShield() {
  // V56 (Leon): kein Tap-Shield mehr - er schluckte den ersten Tap
  // nach jedem Screen-Wechsel (260 ms), Punkte oeffneten erst beim
  // zweiten Antippen. Erster Tap muss immer sofort oeffnen.
  return;
  if (screen === 'title') return; // V12.6: Start tap is never shielded
  tapShieldUntil = performance.now() + 260;
  overlay.classList.add('tap-shield');
  document.body.classList.add('tap-shield');
  clearTimeout(tapShieldTimer);
  tapShieldTimer = setTimeout(() => {
    overlay.classList.remove('tap-shield');
    document.body.classList.remove('tap-shield');
  }, 260);
}
function showScreen(name, focusIndex = 0) {
  const prev = screen;
  if (name !== prev || name === 'main') clearDoubleTapArm(); // V66 Auswahl pro Screen neu
  screen = name;
  document.body.dataset.screen = name || '';
  if (name !== prev) armTapShield();
  if (name === 'title') ensureDemoMatch();
  overlay.classList.toggle('hidden', !name);
  document.body.classList.toggle('menu-open', !!name);
  // Panel overlays (Map/Items from character select): character screen
  // stays visible behind, minimally blurred, selection recognisable.
  const panelOverlay = panelReturn === 'character' && (name === 'map' || name === 'items');
  for (const [key, el] of Object.entries(screenEls)) {
    el.dataset.screen = key;
    el.classList.add(`screen--${key}`);
    el.classList.toggle('screen-active', key === name);
    el.classList.toggle('hidden', key !== name && !(panelOverlay && key === 'character'));
    el.classList.toggle('blurred-under', panelOverlay && key === 'character');
    el.classList.toggle('panel-overlay', panelOverlay && key === name);
  }
  if (name && name !== prev) {
    document.body.dataset.transition = ['settings','help','profile'].includes(name) ? 'settings-pose' : 'play-pose';
    document.body.dataset.heroPose = name;
    const el = screenEls[name];
    el.classList.remove('dive-in');
    void el.offsetWidth;
    el.classList.add('dive-in');
  }
  if (name && name !== 'pause') {
    // Einstellungen/Hilfe/Items: Lounge-Version des Main Themes,
    // sonst Main Theme; Wechsel taktgenau in der Music-Engine (V8.2).
    setMusic(['settings', 'help', 'items', 'profile'].includes(name) ? 'settings' : 'menu');
  }
  keys.clear();
  pendingKeyPresses.clear();
  seedGamepad();
  if (!name) {
    setFocusables([]);
    $('startBar').classList.add('hidden');
    syncDifficultyPopup();
    return;
  }
  if (name === 'main') refreshMain();
  if (name === 'character') refreshCharacter();
  if (name === 'map') refreshMap();
  if (name === 'settings') refreshSettings();
  if (name === 'controlsHub') refreshControlsHub();
  if (name === 'items') refreshItems();
  if (name === 'online') { refreshOnline(); preloadPeerJs(); }
  if (name === 'lobby') refreshLobby();
  if (name === 'profile') refreshProfile();
  if (name === 'pause') refreshPause();
  if (name === 'result') refreshResult();
  if (name === 'character' || name === 'map') refreshModsPanels();
  // Land the focus on the current selection in the pickers.
  let idx = focusIndex;
  if (name === 'map' && idx === 0) {
    idx = Math.max(0, mapCards.findIndex(c => c.id === selection.course));
  }
  if (name === 'character' && idx === 0) {
    // BUGFIX (V9): focus list starts with the 3 panel buttons, so the
    // card index needs +3 - without it A/Enter activated the panel or
    // a card three slots earlier (often Sprite Bro Eins) instead of
    // the hero Leon had navigated to / saved.
    const list = focusablesFor('character');
    if (difficultyOpen) {
      idx = Math.max(0, list.findIndex(el =>
        Number(el.dataset?.level) === clampBotLevel(selection.botLevel)));
    } else if (chosen[0] && chosen[1] && list.includes($('startBar'))) {
      idx = list.indexOf($('startBar'));
    } else {
      const slot = versus === 'online' ? onlineState.localIndex : picking;
      const cardIdx = Math.max(0,
        charCards.findIndex(c => c.id === selection.characters[slot]));
      idx = Math.min(list.length - 1, 3 + cardIdx);
    }
  }
  setFocusables(focusablesFor(name), colsFor(name), idx);
  if (name === 'character') updateStartBar();
  else $('startBar').classList.add('hidden');
  syncDifficultyPopup();
  refreshQueueBar();
}
function focusablesFor(name) {
  switch (name) {
    case 'main': return [$('versusLocal'), $('versusOnline'), $('profileButton'), $('photoButton'), $('settingsButton')];
    case 'photo': return [$('photoPrev'), $('photoNext'), $('photoPose'), $('photoBg'), $('photoZoom'), $('photoRoll'), $('photoFov'), $('photoReset'), $('photoShot'), $('photoBack')];
    case 'mode': return [$('flowCpu'), $('flowLocal'), $('flowFace'), $('flow3p'), $('flow4p'), $('modeBack')];
    case 'online': return [$('lobbyVisibility'), $('onlineHost'), $('lobbyInvite'), $('lobbyOpen'), $('onlineJoinCode'), $('onlineJoin'), $('onlineRelay'), $('onlineCancel'), $('onlineRetry'), $('onlineDiagnose'), $('onlineBack')];
    case 'lobby': return [...lobbyFocusEls(), $('lobbyLeaveQueue'), $('lobbyBack')];
    case 'character':
      if (difficultyOpen) {
        return [...difficultyButtons.map(b => b.el),
          $('difficultyConfirm'), $('difficultyBack')];
      }
      return [$('panelMap'), $('panelControls'), $('panelItems'),
        ...charCards.map(c => c.el),
        ...(!$('startBar').classList.contains('hidden') ? [$('startBar')] : []),
        ...modsFocusEls('Char'), $('charBack')];
    case 'map': return [...mapCards.map(c => c.el), ...modsFocusEls('Map'), $('mapBack')];
    case 'result': return resultConfirmEls();
    case 'items': return [...itemCells.map(c => c.el),
      $('itemsAll'), $('itemsNone'), $('itemsClassic'), $('itemsBack')];
    case 'controlsHub': return [$('mobileSettingsButton'),$('controllerSettingsButton'),$('keyboardSettingsButton'),$('controlsHubBack')].filter(el=>el&&!el.classList.contains('hidden'));
    case 'settings': return [$('itemsButton'), $('controlsButton'), $('helpButton'),
      ...settingRows.map(r => r.el), $('fullscreenButton2'),
      $('rotateButton2'), $('saveMyDefault'), $('resetMyDefault'),
      $('exportMyDefault'), $('myDefaultCode'), $('importMyDefault'),
      $('factoryReset'), $('settingsBack')];
    case 'profile':
      buildProfileScreen();
      return [$('profileName'), $('profileNameSave'),
        ...profilePickButtons.fav.map(b => b.el),
        ...profilePickButtons.bg.map(b => b.el),
        ...profilePickButtons.banner.map(b => b.el),
        ...achievementButtons.map(b => b.el), $('profileBack')];
    case 'help': return [$('helpBack')];
    case 'pause': return [$('pauseResume'), $('pausePhoto'), $('pauseRestart'),
      $('pauseControls'), $('pauseMainMenu')];
    default: return [];
  }
}
function colsFor(name) {
  if (name === 'character' && difficultyOpen) return difficultyCols();
  if (name === 'character') return Math.max(2, Math.min(6, Math.floor(($('charCards').getBoundingClientRect?.().width || 720) / 150) || 4));
  if (name === 'items') return 5; // V12.7 can/potion/coin/shuriken/glider
  if (name === 'profile') return 4;
  if (name === 'map') {
    const w = $('mapGrid').getBoundingClientRect?.().width || 720;
    return Math.max(2, Math.min(6, Math.floor(w / 160) || 4));
  }
  return 1;
}

// V59 (Leon): Steuerung waehlen zeigt IMMER alle 3 (Touch, Controller,
// Tastatur), nicht nur angeschlossene Geraete.
function refreshControlsHub(){
  for(const id of ['mobileSettingsButton','controllerSettingsButton','keyboardSettingsButton'])
    $(id)?.classList.remove('hidden');
  document.body.dataset.controlsDevices='mobile,controller,keyboard';
}
function openControlsHub(returnScreen){
  controlsReturn=returnScreen||screen||'settings';
  showScreen('controlsHub');
}
function goBack() {
  ensureAudio();
  playCue('menuBack');
  switch (screen) {
    case 'main': showScreen('title'); break;
    case 'mode': flow = false; showScreen('main', 0); break;
    case 'online': closeOnline(); flow = false; showScreen('main', 1); break;
    case 'lobby': showScreen('online'); break;
    case 'character':
      // B/Esc/Zurück nimmt erst die letzte Charakterwahl zurück
      // (V9 deselect), erst ohne Wahl geht es einen Screen zurück.
      if (deselectCharacter()) break;
      if (versus === 'online') { showScreen('online'); }
      else if (flow) showScreen('map');
      else showScreen('main', 0);
      break;
    case 'map':
      if (panelReturn === 'character') { panelReturn = null; showScreen('character'); }
      else if (versus === 'online') showScreen('online');
      else if (flow) showScreen('mode');
      else showScreen('main', 0);
      break;
    case 'items':
      if (panelReturn === 'character') { panelReturn = null; showScreen('character'); }
      else showScreen('settings');
      break;
    case 'profile': showScreen('main', 2); break;
    case 'photo': showScreen('main', 3); break;
    case 'settings': showScreen('main', 4); break;
    case 'controlsHub': showScreen(controlsReturn || 'settings'); break;
    case 'help': showScreen('settings'); break;
    case 'pause': resumeGame(); break;
    case 'result':
      // Kein Ueberspringen: beide bestaetigen erst das Ergebnis (V14).
      showToast('Erst bestätigen – dann geht es zur Map-Wahl.', 2200);
      break;
    default: break;
  }
}

// --- Main menu ---------------------------------------------------------------
function refreshMain() {
  const [c1, c2] = effectiveCharacters(selection.mode).map(characterById);
  $('menuSummary').textContent =
    `🪪 ${profile.name} · Level ${profileLib.levelFor(profile).level} · ` +
    `${c1.name} vs. ${c2.name} · ${courseName(selection.course)} · ` +
    `${selection.starsToWin} Sprites · ${selection.roundsToWin} Rundensiege` +
    (selection.mode === 'cpu' ? ` · CPU-${botLevelLabel(selection.botLevel)}` : '');
  updateHud();
}

// --- Character select ----------------------------------------------------------
const charCards = CHARACTERS.map(c => {
  const el = document.createElement('button');
  el.type = 'button';
  // V9 compact cards (CSS size/glow/pop: Paket B via --char-color).
  el.className = `char-card char-card--compact char-${c.id}`;
  el.dataset.char = c.id;
  el.dataset.role = c.role || '';
  el.style.setProperty?.('--char-color', charColor(c.id));
  el.style.setProperty?.('--char-color-soft', charColor(c.id) + '33');
  el.setAttribute?.('aria-label', `${c.name}, ${c.role}, sammelt ${c.label}`);
  const badge = document.createElement('span');
  badge.className = 'char-badge hidden';
  const cv = document.createElement('canvas');
  cv.className = 'char-sprite';
  cv.width = 120; cv.height = 144;
  const name = document.createElement('span');
  name.className = 'char-name';
  name.textContent = c.name;
  const role = document.createElement('span');
  role.className = 'char-role';
  role.textContent = c.role;
  const desc = document.createElement('span');
  desc.className = 'char-desc';
  desc.textContent = (c.signatureName ? `✦ ${c.signatureName} · ` : '') + c.desc +
    (c.strengths ? ` Bewegung: ${c.strengths}.` : '');
  const label = document.createElement('span');
  label.className = 'char-label';
  label.textContent = `Sammelt: ${c.label}`;
  el.appendChild(badge);
  el.appendChild(cv);
  if (c.id === 'eduard') {
    // V12.6: preview strip Basis + Pump-Form 1/2/3 on the select card.
    const strip = document.createElement('canvas');
    strip.className = 'char-forms';
    strip.width = 240; strip.height = 72;
    strip.setAttribute?.('aria-label', 'Eduard Basisform und Pump-Formen 1 bis 3');
    el.appendChild(strip);
    const g = strip.getContext?.('2d');
    if (g) {
      const keys = ['eduard', 'eduard-form1', 'eduard-form2', 'eduard-form3'];
      keys.forEach((key, i) => {
        const img = v16Portrait(key) || spriteCanvas(key === 'eduard' ? key : 'eduardForm' + key.slice(-1), 'idle');
        if (!img) return;
        if (i > 0) { // aura glow behind transformed forms
          const grad = g.createRadialGradient(30 + i * 60, 34, 4, 30 + i * 60, 34, 34);
          grad.addColorStop(0, 'rgba(255,216,61,.85)');
          grad.addColorStop(1, 'rgba(255,122,0,0)');
          g.fillStyle = grad; g.fillRect(i * 60, 0, 60, 72);
        }
        g.imageSmoothingEnabled = false;
        g.drawImage(img, i * 60 + 6, 4, 48, 58);
        g.fillStyle = i === 0 ? '#c8ccd4' : '#ffd83d';
        g.font = '900 13px system-ui'; g.textAlign = 'center';
        g.fillText(i === 0 ? 'BASIS' : 'FORM ' + i, 30 + i * 60, 70);
      });
    }
  }
  el.appendChild(name);
  el.appendChild(role);
  el.appendChild(desc);
  el.appendChild(label);
  el.addEventListener('click', () => pickCharacter(c.id));
  wireHover(el);
  $('charCards').appendChild(el);
  return { id: c.id, el, canvas: cv, badge };
});
// Select flow state: picking 0 = P1 (or own hero online), picking 1 =
// CPU opponent / P2. Versus CPU then opens the difficulty window
// (V9.2); only after confirming a level does Start Game appear.
// B/Esc/Zurück deselects step by step (deselectCharacter below).
const difficultyButtons = [];
for (let level = 1; level <= 10; level++) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'difficulty-level menu-bar' +
    (level === 10 ? ' difficulty-level--max' : '');
  el.dataset.level = String(level);
  el.style.setProperty?.('--diff', String((level - 1) / 9));
  el.setAttribute?.('role', 'option');
  el.setAttribute?.('aria-label',
    `Stufe ${level} von 10: ${BOT_LEVEL_NAMES[level]}` +
    (level === 10 ? ', Warnung: maximal stark' : ''));
  const num = document.createElement('span');
  num.className = 'difficulty-num';
  num.textContent = String(level);
  const name = document.createElement('span');
  name.className = 'difficulty-name';
  name.textContent = level === 10
    ? '10 – Unbesiegbar ⚠' : `${level} – ${BOT_LEVEL_NAMES[level]}`;
  const flames = document.createElement('span');
  flames.className = 'difficulty-flame-pips';
  flames.textContent = '🔥'.repeat(Math.ceil(level / 2));
  el.appendChild(num);
  el.appendChild(name);
  el.appendChild(flames);
  // Tap/click on a level confirms it immediately (V9.2).
  el.addEventListener('click', () => confirmDifficulty(level));
  el.addEventListener('pointerenter', e => { // V56 nur echte Maus
    if (e.pointerType && e.pointerType !== 'mouse') return;
    if (!difficultyOpen) return;
    const list = focusablesFor('character');
    const idx = list.indexOf(el);
    if (idx >= 0 && idx !== focus.index) {
      focus.index = idx;
      paintFocus();
      syncDifficultyPreview();
    }
  });
  $('difficultyLevels').appendChild(el);
  difficultyButtons.push({ level, el });
}
function difficultyCols() {
  const w = window.innerWidth || 0;
  const h = window.innerHeight || 0;
  return w > h ? 5 : 2; // matches the CSS grid (landscape 5, portrait 2)
}
function refreshDifficulty() {
  const level = clampBotLevel(selection.botLevel);
  selection.botLevel = level;
  const sub = $('difficultySub');
  if (sub) {
    sub.textContent =
      `${characterById(selection.characters[1]).name} als CPU-Gegner · ` +
      `${botLevelLabel(level)} – ${BOT_LEVEL_NAMES[level]}` +
      (level === 10 ? ' · Maximal stark, nur für Profis!' : '');
    sub.classList.toggle('difficulty-sub--max', level === 10);
  }
  for (const btn of difficultyButtons) {
    const on = btn.level === level;
    btn.el.classList.toggle('selected', on);
    btn.el.dataset.selected = on ? 'true' : 'false';
    btn.el.setAttribute?.('aria-selected', on ? 'true' : 'false');
  }
  const confirm = $('difficultyConfirm');
  if (confirm) confirm.textContent = `✓ ${botLevelLabel(level)} bestätigen`;
}
function syncDifficultyPreview() {
  const el = focus.list[focus.index];
  const level = Number(el?.dataset?.level);
  if (Number.isFinite(level) && level >= 1 && level <= 10) {
    selection.botLevel = level; // preview only, saved on confirm
  }
  refreshDifficulty();
}
function syncDifficultyPopup() {
  const popup = $('difficultyPopup');
  if (popup) {
    popup.classList.toggle('hidden',
      !difficultyOpen || screen !== 'character' || editorOpen);
    popup.dataset.open = difficultyOpen ? 'true' : 'false';
    popup.dataset.level = String(clampBotLevel(selection.botLevel));
  }
  if (difficultyOpen && screen === 'character') {
    screenEls.character.classList.add('blurred-under');
  } else if (screen === 'character' && panelReturn !== 'character') {
    screenEls.character.classList.remove('blurred-under');
  }
}
function openDifficulty() {
  difficultyOpen = true;
  difficultyConfirmed = false;
  difficultyPrevLevel = clampBotLevel(selection.botLevel);
  selection.botLevel = difficultyPrevLevel;
  refreshDifficulty();
  syncDifficultyPopup();
  const list = focusablesFor('character');
  const idx = Math.max(0, list.findIndex(el =>
    Number(el.dataset?.level) === difficultyPrevLevel));
  setFocusables(list, colsFor('character'), idx);
  updateStartBar(); // Start bleibt versteckt, bis bestaetigt ist
}
function confirmDifficulty(level) {
  if (!difficultyOpen || screen !== 'character') return;
  ensureAudio();
  playCue('menuSelect');
  selection.botLevel = clampBotLevel(
    Number.isFinite(level) ? level : selection.botLevel);
  saveSelection();
  difficultyOpen = false;
  difficultyConfirmed = true;
  syncDifficultyPopup();
  refreshCharacter();
  focusCharacterTarget($('startBar'));
  const [c1, c2] = effectiveCharacters(selection.mode).map(characterById);
  showToast(`${c1.name} vs. ${c2.name} (CPU ${botLevelLabel(selection.botLevel)})` +
    ' – A oder Start startet!', 2600);
}
function cancelDifficulty() {
  if (!difficultyOpen) return false;
  ensureAudio();
  playCue('menuBack');
  selection.botLevel = difficultyPrevLevel; // unconfirmed preview discarded
  difficultyOpen = false;
  difficultyConfirmed = false;
  chosen[1] = false;
  picking = 1;
  syncDifficultyPopup();
  refreshCharacter();
  focusCard(selection.characters[1]);
  showToast('CPU-Gegner neu wählen!', 2000);
  return true;
}
function resetDifficulty() {
  difficultyOpen = false;
  difficultyConfirmed = false;
  syncDifficultyPopup();
}
function focusCharacterTarget(el) {
  if (screen !== 'character' || !el) return;
  const list = focusablesFor('character');
  const idx = list.indexOf(el);
  if (idx >= 0) setFocusables(list, colsFor('character'), idx);
}
function focusCard(id) {
  const card = charCards.find(c => c.id === id);
  if (card) focusCharacterTarget(card.el);
}
function popCard(id) {
  // Fette Select-Animation (Paket B: .picked-pop keyframes).
  const card = charCards.find(c => c.id === id);
  if (!card) return;
  card.el.classList.remove('picked-pop');
  void card.el.offsetWidth; // Animation neu starten
  card.el.classList.add('picked-pop');
  setTimeout(() => card.el.classList.remove('picked-pop'), 700);
}
function renderSlotChips() {
  const box = $('slotChips');
  if (!box) return;
  box.innerHTML = '';
  const n = playerCountOf();
  if (versus === 'online' || n < 3) return;
  const cycle = [null, 1, 4, 7, 10];
  for (let i = 0; i < n; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'menu-item menu-bar slot-chip';
    const lvl = i === 0 ? null : selection.slotBots[i];
    b.textContent = `P${i + 1}: ${i === 0 ? 'Mensch (du)' : lvl ? `🤖 CPU Stufe ${lvl}` : 'Mensch'}`;
    if (i > 0) {
      b.addEventListener('click', () => {
        const cur = cycle.indexOf(selection.slotBots[i] ?? null);
        selection.slotBots[i] = cycle[(cur + 1) % cycle.length];
        saveSelection(); renderSlotChips(); playCue('menuMove');
      });
      wireHover(b);
    }
    box.appendChild(b);
  }
}
function refreshCharacter() {
  const online = versus === 'online';
  const ready = allChosen();
  if (online) {
    const me = onlineState.localIndex;
    $('charTitle').textContent = ready
      ? 'Beide bereit?' : 'Charakter wählen (Online)';
    $('charHint').textContent = !onlineState.connected
      ? 'Warte auf Verbindung …'
      : ready
        ? `${characterById(selection.characters[0]).name} vs. ` +
          `${characterById(selection.characters[1]).name} – ` +
          'A / Start / Tippen bestätigt „Start Game?“, B nimmt deine Wahl zurück.'
        : `Du bist Spieler ${me + 1}. Wähle deinen Helden – ` +
          (chosen[1 - me] ? 'dein Gegner hat schon gewählt!' : 'dein Gegner wählt gleichzeitig.') +
          (chosen[me] ? ' B nimmt deine Wahl zurück.' : '');
  } else if (difficultyOpen) {
    $('charTitle').textContent = 'CPU-Stufe wählen';
    $('charHint').textContent =
      'Wähle die Stufe (1–10) im Fenster und bestätige sie – ' +
      'erst dann erscheint „Start Game?“. B = CPU-Gegner ändern.';
  } else if (ready) {
    const [c1, c2] = effectiveCharacters(selection.mode).map(characterById);
    $('charTitle').textContent = 'Bereit?';
    $('charHint').textContent =
      `${c1.name} vs. ${c2.name}` +
      (selection.mode === 'cpu' ? ` (CPU ${botLevelLabel(selection.botLevel)})` : '') +
      ' – A oder Start-Taste startet, B ändert die letzte Wahl.';
  } else if (selection.mode === 'cpu' && picking === 0) {
    $('charTitle').textContent = 'Spieler 1, wähle deinen Helden!';
    $('charHint').textContent =
      'Danach wählst du den CPU-Gegner und seine Stufe (1–10). ' +
      'Oben: Map, Steuerung und Items anpassen.';
  } else if (selection.mode === 'cpu') {
    $('charTitle').textContent = 'CPU-Gegner wählen';
    $('charHint').textContent =
      `${characterById(selection.characters[0]).name} spielt für dich – ` +
      'gegen wen soll die CPU antreten? Danach klappt das ' +
      'Schwierigkeits-Fenster aus (Stufe 1–10). B = eigene Wahl ändern.';
  } else if (playerCountOf() > 2) {
    $('charTitle').textContent = `Spieler ${picking + 1} von ${playerCountOf()}, wähle deinen Helden!`;
    $('charHint').textContent =
      'Unten pro Slot Mensch oder CPU (Stufe) wählen. Oben: Map, Steuerung, Items. ' +
      'Online bleibt 2 Spieler, lokal geht bis 4.';
  } else if (picking === 0) {
    $('charTitle').textContent = 'Spieler 1, wähle deinen Helden!';
    $('charHint').textContent = selection.faceToFace
      ? '2P Touch gegenüber: Danach wählt Spieler 2 – im Spiel sitzt ihr euch gegenüber, obere Hälfte gedreht.'
      : 'Danach wählt Spieler 2. Oben: Map, Steuerung und Items anpassen.';
  } else {
    $('charTitle').textContent = 'Spieler 2, du bist dran!';
    $('charHint').textContent =
      `${characterById(selection.characters[0]).name} spielt für Spieler 1 – ` +
      'du darfst denselben Helden nehmen oder einen anderen. B = Spieler 1 ändert.';
  }
  const effChars = effectiveCharacters(online ? 'local' : selection.mode);
  for (const card of charCards) {
    const owners = effChars
      .map((id, i) => chosen[i] && card.id === id ? i : -1)
      .filter(i => i >= 0);
    const cpu = selection.mode === 'cpu' && !online;
    card.badge.textContent = owners.map(i =>
      cpu && i === 1 ? 'CPU' : `P${i + 1}`).join(' + ');
    card.badge.classList.toggle('hidden', !card.badge.textContent);
    card.badge.classList.toggle('badge-p2', owners.length === 1 && owners[0] === 1);
    card.el.classList.toggle('selected', owners.length > 0);
    card.el.classList.toggle('is-picked', owners.length > 0);
    card.el.classList.toggle('picked-p1', owners.includes(0));
    card.el.classList.toggle('picked-p2', owners.includes(1) && !cpu);
    card.el.classList.toggle('picked-cpu', owners.includes(1) && cpu);
    card.el.dataset.picked = owners.map(i => `p${i + 1}`).join('+');
  }
  renderSlotChips();
  const strip = $('charProfileStrip');
  if (strip) {
    const lvl = profileLib.levelFor(profile);
    strip.textContent = `🪪 ${profile.name} · Level ${lvl.level} ${lvl.rankName} · ` +
      `🏅 ${profile.unlocked.length}/${profileLib.ACHIEVEMENTS.length}` +
      (versus === 'online' && remoteCard
        ? ` · Gegner: ${remoteCard.name} (Level ${remoteCard.level})` : '');
  }
  const back = $('charBack');
  if (back) {
    back.textContent = (chosen[0] || chosen[1])
      ? '← Auswahl ändern (B)' : '← Zurück';
  }
  if (difficultyOpen) refreshDifficulty();
  updateStartBar();
  updateHud();
}
function updateStartBar() {
  const ready = (allChosen() || (versus==='online' && onlineState.isHost && chosen[onlineState.localIndex])) && !difficultyOpen &&
    (versus === 'online' || selection.mode !== 'cpu' || difficultyConfirmed);
  const bar = $('startBar');
  bar.classList.toggle('hidden', !ready || screen !== 'character' || editorOpen);
  bar.classList.toggle('ready', ready);
  bar.classList.toggle('is-ready', ready);
  bar.dataset.ready = ready ? 'true' : 'false';
  if (ready) {
    bar.textContent = versus === 'online' && onlineState.localReady
      ? '⏳ Warte auf Gegner …' : '🔥 Start Game? 🔥';
  }
  syncDifficultyPopup();
  if (screen === 'character') {
    const cur = focus.list[focus.index];
    const list = focusablesFor('character');
    setFocusables(list, colsFor('character'),
      Math.max(0, list.indexOf(cur)));
  }
}
let lastPickAt = -1000;
let lastPickKey = '';
function pickCharacter(id) {
  if (screen !== 'character') return;
  if (!CHARACTERS.some(c => c.id === id)) return;
  const now = performance.now();
  // Only swallow a true double-tap on the same card in the same phase;
  // picking P1 then quickly a different CPU/P2 card must work.
  const phaseKey = versus === 'online'
    ? `online:${onlineState.localIndex}` : `${selection.mode}:${picking}`;
  if (now - lastPickAt < 250 && lastPickKey === `${phaseKey}:${id}`) return;
  lastPickAt = now;
  lastPickKey = `${phaseKey}:${id}`;
  ensureAudio();
  playCue('menuSelect');
  if (versus === 'online') {
    const me = onlineState.localIndex;
    selection.characters[me] = id;
    chosen[me] = true;
    onlineState.localReady = false;
    saveSelection();
    onlineSend({ type: 'char', id });
    refreshCharacter();
    popCard(id);
    if (chosen[0] && chosen[1]) focusCharacterTarget($('startBar'));
    else focusCard(id);
    showToast(`${characterById(id).name} gewählt!` +
      (chosen[1 - me] ? ' A / Start bestätigt.' : ' Warte auf Gegner …'), 2200);
    return;
  }
  if (difficultyOpen) return; // Fenster offen: erst Stufe bestaetigen
  selection.characters[picking] = id;
  chosen[picking] = true;
  saveSelection();
  if (picking < playerCountOf() - 1) {
    picking += 1;
    refreshCharacter();
    popCard(id);
    focusCard(selection.characters[picking]);
    showToast(selection.mode === 'cpu'
      ? `${characterById(id).name} für dich – jetzt CPU-Gegner wählen!`
      : `${characterById(id).name} für Spieler ${picking} – jetzt Spieler ${picking + 1}!`, 2600);
    return;
  }
  if (selection.mode === 'cpu' && versus !== 'online') {
    // V9.2: Schwierigkeits-Fenster klappt aus, Start erst danach.
    refreshCharacter();
    popCard(id);
    openDifficulty();
    refreshCharacter();
    return;
  }
  refreshCharacter();
  popCard(id);
  focusCharacterTarget($('startBar'));
  showToast(`${effectiveCharacters(selection.mode).map(id => characterById(id).name).join(' vs. ')} – A oder Start startet!`, 2600);
}
// B/Esc/Zurück in der Charakterwahl: letzte Wahl zurücknehmen.
// Returns true when a deselect happened (screen stays), false when
// there is nothing to deselect and the caller should navigate back.
function deselectCharacter() {
  if (screen !== 'character') return false;
  ensureAudio();
  // B im Schwierigkeits-Fenster: zurueck zur CPU-Wahl (V9.2).
  if (difficultyOpen) return cancelDifficulty();
  if (versus === 'online') {
    const me = onlineState.localIndex;
    if (!chosen[me] || onlineState.started) return false;
    const wasReady = onlineState.localReady;
    if (onlineState.pendingStart) { onlineState.pendingStart = null; onlineSend({ type: 'startCancel' }); hideOnlineLoading(); }
    chosen[me] = false;
    onlineState.localReady = false;
    saveSelection();
    onlineSend({ type: 'unchar' });
    if (wasReady) onlineSend({ type: 'unready' });
    playCue('menuBack');
    refreshCharacter();
    focusCard(selection.characters[me]);
    showToast('Auswahl zurückgenommen – wähle neu!', 2000);
    return true;
  }
  if (chosen[0] && chosen[1] && selection.mode === 'cpu' &&
      versus !== 'online' && difficultyConfirmed) {
    // Start phase -> Schwierigkeits-Fenster erneut oeffnen (V9.2),
    // B darin geht dann zur CPU-Wahl zurueck.
    playCue('menuBack');
    openDifficulty();
    refreshCharacter();
    showToast('CPU-Stufe ändern!', 1800);
    return true;
  }
  if (allChosen()) {
    const last = playerCountOf() - 1;
    chosen[last] = false;
    picking = last;
    difficultyConfirmed = false;
  } else if (picking >= 1 && chosen[picking - 1]) {
    chosen[picking - 1] = false;
    picking -= 1;
  } else {
    return false;
  }
  saveSelection();
  playCue('menuBack');
  refreshCharacter();
  focusCard(selection.characters[picking]);
  showToast(picking === 0
    ? 'Spieler 1, wähle neu!'
    : selection.mode === 'cpu'
      ? 'CPU-Gegner neu wählen!'
      : 'Spieler 2, wähle neu!', 2000);
  return true;
}
function onStartBar() {
  if (screen !== 'character' || document.body.classList.contains('playing')) return;
  ensureAudio();
  if (!(chosen[0] && chosen[1]) && !(versus==='online' && onlineState.isHost && chosen[onlineState.localIndex])) return;
  if (difficultyOpen) return;
  if (versus !== 'online' && selection.mode === 'cpu' &&
      !difficultyConfirmed) return;
  if (versus === 'online') {
    if (onlineState.localReady) { // Doppel-Tap: nur Feedback, kein Resend
      showToast('Bereit! Warte auf deinen Gegner …', 1800);
      return;
    }
    if (!onlineSend({ type: 'ready' }) && !onlineState.isHost) {
      showToast('Keine Verbindung – „Bereit“ konnte nicht gesendet werden.', 3000);
      return;
    }
    onlineState.localReady = true;
    updateStartBar();
    maybeStartOnline();
    return;
  }
  startMatch(selection.mode);
}

// --- Map select ----------------------------------------------------------------
const mapCards = [];
function makeMapCard(id, name, draw) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'map-card menu-card';
  const cv = document.createElement('canvas');
  cv.width = 240; cv.height = 135;
  draw(cv);
  const check = document.createElement('span');
  check.className = 'map-check hidden';
  check.textContent = '✓';
  const label = document.createElement('span');
  label.className = 'map-name';
  label.textContent = name;
  el.appendChild(cv);
  el.appendChild(check);
  el.appendChild(label);
  el.addEventListener('click', () => pickMap(id));
  wireHover(el);
  $('mapGrid').appendChild(el);
  mapCards.push({ id, el, check });
}
makeMapCard('random', '🎲 Zufall', drawRandomThumb);
for (const course of COURSES) {
  makeMapCard(course.id, course.name, cv => drawCourseThumb(cv, course));
}
function refreshMap() {
  $('mapHint').textContent = versus === 'online'
    ? (onlineState.isHost
      ? `Du bist Host: Wähle eine der ${COURSES.length} Maps!`
      : `Der Host wählt die Map … Aktuell: ${courseName(selection.course)}`)
    : panelReturn === 'character'
      ? 'Map wechseln – dein Charakter bleibt ausgewählt.'
      : `${COURSES.length} Maps stehen bereit. Tippen wählt und geht zur Charakterwahl.`;
  for (const card of mapCards) {
    const selected = card.id === selection.course;
    card.el.classList.toggle('selected', selected);
    card.check.classList.toggle('hidden', !selected);
  }
}
function pickMap(id) {
  if (screen !== 'map') return;
  ensureAudio();
  if (versus === 'online' && !onlineState.isHost) {
    showToast('Der Host wählt die Map.', 2000);
    return;
  }
  selection.course = id;
  saveSelection();
  refreshMap();
  if (panelReturn === 'character') {
    panelReturn = null;
    showToast(`Map: ${courseName(id)}`, 1800);
    showScreen('character');
    return;
  }
  if (versus === 'online') {
    onlineSend({ type: 'map', course: id });
    onlineSend({ type: 'toCharacter' });
    chosen = [false, false, false, false];
    resetDifficulty();
    showScreen('character');
    return;
  }
  if (flow) {
    picking = 0;
    chosen = [false, false, false, false];
    resetDifficulty();
    showScreen('character');
  } else {
    showToast(`Map: ${courseName(id)} – gespeichert!`, 2200);
  }
}

// --- Settings ------------------------------------------------------------------
const SETTING_DEFS = [
  {
    key: 'botLevel', label: '🤖 CPU-Stufe (Bot-Level)', numeric: [1, 10],
    fmt: v => v === 10 ? 'Stufe 10/10 – Unbesiegbar ⚠🔥'
      : `Stufe ${v}/10${v <= 2 ? ' 🌱' : v >= 8 ? ' 🔥' : ''}`
  },
  { key: 'starsToWin', label: 'Sprites zum Sieg', numeric: [1, 99], fmt: v => `${v} Sprites` },
  { key: 'roundsToWin', label: 'Rundensiege zum Match', numeric: [1, 99], fmt: v => `${v}` },
  { key: 'lives', label: 'Leben pro Runde', numeric: [1, 100], fmt: v => v >= 100 || v === 'Infinity' ? '∞' : `${v}` },
  {
    key: 'rouletteRate', label: '?-Block-Anzeige Tempo', values: [4.5, 7, 10],
    fmt: v => v <= 4.5 ? 'Ruhig' : v >= 10 ? 'Schnell' : 'Normal'
  },
  { key: 'customMoves', label: 'Custom Moves (Long Jump + Backflip)', values: [false, true], fmt: v => v ? 'An' : 'Aus' },
  { key: 'sound', label: 'Sound', values: [false, true], fmt: v => v ? 'An 🔊' : 'Aus 🔇' },
  { key: 'musicVolume', label: 'Musik-Lautstärke', numeric: [0, 100], step: 10, fmt: v => `${v}%` },
  {
    key: 'zoom', label: '🔍 Kamera-Zoom', values: [1, 1.1, 1.25, 1.4, 1.6],
    fmt: v => `${Math.round(v * 100)}%${v === 1.25 ? ' (Standard)' : ''}`
  },
  { key: 'coinCount', label: '🪙 Münzen auf der Map', numeric: [0,50], fmt: v=>v===0?'Aus':`${v}` },
  { key: 'enemyCount', label: '👾 Gegner auf der Map', numeric: [0,50], fmt: v=>v===0?'Aus':`${v}` },
  { key: 'mapPreviewMode', label: '🗺 Map Preview (Minus/View/Create)', values: ['hold','toggle'], fmt: v=>v==='toggle'?'Umschalten':'Halten' },
  {
    key: 'graphicsQuality', label: '🖥 Grafik / Performance', values: ['auto','high','balanced','lite'],
    fmt: v => ({auto:'Auto',high:'Hoch',balanced:'Ausgewogen',lite:'Sparsam'})[v] || v
  },
  {
    key: 'touchVisibility', label: 'Touch-Steuerung', values: ['auto', 'on', 'off'],
    fmt: v => v === 'on' ? 'Immer an' : v === 'off' ? 'Immer aus' : 'Auto 🎮'
  }
];
const settingRows = SETTING_DEFS.map(def => {
  const el = document.createElement('div');
  el.className = 'menu-item menu-bar setting-row';
  el.dataset.setting = def.key;
  el.setAttribute?.('role', 'button');
  const label = document.createElement('span');
  label.className = 'setting-label';
  label.textContent = def.label;
  el.appendChild(label);
  let slider = null;
  if (def.numeric) {
    const minus = document.createElement('span');
    minus.className = 'step-btn'; minus.textContent = '−';
    minus.addEventListener('click', e => { e.stopPropagation?.(); adjustSetting(def.key, -1); });
    slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'setting-slider';
    slider.min = def.numeric[0]; slider.max = def.numeric[1];
    slider.step = def.step || 1;
    slider.addEventListener('input', () => setNumericSetting(def.key, Number(slider.value)));
    slider.addEventListener('click', e => e.stopPropagation?.());
    const plus = document.createElement('span');
    plus.className = 'step-btn'; plus.textContent = '+';
    plus.addEventListener('click', e => { e.stopPropagation?.(); adjustSetting(def.key, 1); });
    el.appendChild(minus); el.appendChild(slider); el.appendChild(plus);
  }
  const value = document.createElement('span');
  value.className = 'setting-value';
  el.appendChild(value);
  el.addEventListener('click', () => adjustSetting(def.key, 1));
  wireHover(el);
  $('settingsList').appendChild(el);
  return { def, el, value, slider };
});
// Fullscreen / rotate actions live in settings too.
for (const [id, text, handler] of [
  ['fullscreenButton2', '⛶ Vollbild an/aus', onFullscreen],
  ['rotateButton2', '⟳ Bildschirm drehen', onRotate]
]) {
  const el = document.createElement('button');
  el.type = 'button';
  el.id = id;
  el.className = 'menu-item menu-bar setting-row';
  const label = document.createElement('span');
  label.className = 'setting-label';
  label.textContent = text;
  el.appendChild(label);
  el.addEventListener('click', handler);
  wireHover(el);
  $('settingsList').appendChild(el);
}
function numericValue(def) {
  const v = selection[def.key];
  if (def.key === 'lives' && v === 'Infinity') return 100;
  return Number.isFinite(v) ? v : def.numeric[0];
}
function setNumericSetting(key, value) {
  const def = SETTING_DEFS.find(d => d.key === key);
  if (!def?.numeric) return;
  const [lo, hi] = def.numeric;
  const v = Math.max(lo, Math.min(hi, Math.round(value)));
  selection[key] = key === 'lives' && v >= 100 ? 'Infinity' : v;
  saveSelection();
  refreshSettings();
  if (key === 'botLevel') {
    refreshDifficulty();
    if (screen === 'character' && !difficultyOpen) refreshCharacter();
  }
  if (key === 'musicVolume') {
    try { music.setVolume(v / 100); } catch { /* ignore */ }
    ensureAudio();
  }
}
function refreshSettings() {
  for (const row of settingRows) {
    row.value.textContent = row.def.numeric
      ? row.def.fmt(numericValue(row.def))
      : `◀ ${row.def.fmt(selection[row.def.key])} ▶`;
    if (row.slider) row.slider.value = numericValue(row.def);
  }
}
function adjustSetting(key, dir) {
  const def = SETTING_DEFS.find(d => d.key === key);
  if (!def) return;
  if (def.numeric) {
    setNumericSetting(key, numericValue(def) + dir * (def.step || 1));
  } else {
    const i = def.values.indexOf(selection[key]);
    selection[key] = def.values[(i + dir + def.values.length) % def.values.length];
    saveSelection();
    refreshSettings();
    if (key === 'sound') syncSound(selection[key]);
    if (key === 'touchVisibility') controls.setTouchVisibility(selection[key]);
    if (key === 'zoom') renderer.setZoom?.(selection.zoom);
    if (key === 'graphicsQuality') applyGraphicsQuality();
  }
  ensureAudio();
  playCue('menuSelect');
}
function syncSound(on) {
  soundOn = on;
  selection.sound = on;
  saveSelection();
  $('soundButton').textContent = on ? '🔊 Sound' : '🔇 Stumm';
  if (on) {
    ensureAudio(); // startet/entsperrt das aktuelle Thema
    if (musicTheme && music.current() !== musicTheme) setMusic(musicTheme);
    try { music.setMuted(false); } catch { /* ignore */ }
  } else {
    // Nur stumm schalten, nicht stoppen: Unmute spielt an derselben
    // Stelle weiter statt das Intro neu zu starten (V8.2).
    try { music.setMuted(true); } catch { /* ignore */ }
    if (audio && audio.state === 'running') audio.suspend()?.catch?.(() => {});
  }
  if (screen === 'settings') refreshSettings();
}

// --- Item grid (V8): tap cycles Beide -> Aus -> Nur P1 -> Nur P2 ------------
const ITEM_RULE_CYCLE = ['both', 'off', 'p1', 'p2'];
const ITEM_RULE_LABEL = {
  both: 'Beide', off: 'Aus', p1: 'Nur Spieler 1', p2: 'Nur Spieler 2'
};
const itemCells = (config.ROULETTE_ITEMS || []).map(item => {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'item-cell menu-card rule-both';
  const cv = document.createElement('canvas');
  cv.width = 56; cv.height = 56;
  const name = document.createElement('span');
  name.className = 'item-name';
  name.textContent = config.ITEM_NAMES?.[item] || item;
  const state = document.createElement('span');
  state.className = 'item-state';
  el.appendChild(cv); el.appendChild(name); el.appendChild(state);
  el.addEventListener('click', () => cycleItemRule(item));
  wireHover(el);
  $('itemGrid').appendChild(el);
  return { item, el, canvas: cv, state };
});
function itemRule(item) { return selection.itemRules[item] || 'both'; }
function refreshItems() {
  for (const cell of itemCells) {
    const rule = itemRule(cell.item);
    cell.el.className = `item-cell menu-card rule-${rule}`;
    cell.state.textContent = ITEM_RULE_LABEL[rule];
    drawPreview(cell.canvas, `item:${cell.item}`, 'idle', 0);
  }
}
function itemRulesEditable() {
  if (versus === 'online' && onlineState.connected && !onlineState.isHost) {
    showToast('Der Host stellt die Items ein – du siehst hier seine Regeln.', 2600);
    return false;
  }
  return true;
}
function cycleItemRule(item) {
  if (screen !== 'items' || !itemRulesEditable()) return;
  ensureAudio();
  const next = ITEM_RULE_CYCLE[(ITEM_RULE_CYCLE.indexOf(itemRule(item)) + 1) % 4];
  if (next === 'both') delete selection.itemRules[item];
  else selection.itemRules[item] = next;
  saveSelection();
  refreshItems();
  playCue('menuSelect');
  if (versus === 'online' && onlineState.isHost) {
    onlineSend({ type: 'rules', itemRules: selection.itemRules });
  }
}
const CLASSIC_ITEMS = ['can', 'potion', 'coin', 'shuriken']; // V12.7 Klassiker inkl. Ninja-Stern
function setItemPreset(preset) {
  if (screen !== 'items' || !itemRulesEditable()) return;
  const classic = CLASSIC_ITEMS;
  selection.itemRules = {};
  for (const { item } of itemCells) {
    if (preset === 'none') selection.itemRules[item] = 'off';
    if (preset === 'classic' && !classic.includes(item)) selection.itemRules[item] = 'off';
  }
  saveSelection();
  refreshItems();
  playCue('menuSelect');
  if (versus === 'online' && onlineState.isHost) {
    onlineSend({ type: 'rules', itemRules: selection.itemRules });
  }
}


// --- Player Card screen (V10) ----------------------------------------------
const profilePickButtons = { fav: [], bg: [], banner: [] };
const profileTabButtons = [];
const achievementButtons = [];
function pickButton(label, bgGradient) {
  const el = document.createElement('button');
  el.type = 'button'; el.className = 'profile-pick';
  if (bgGradient) el.style.background =
    `linear-gradient(135deg, ${bgGradient[0]}, ${bgGradient[1]})`;
  el.textContent = label;
  wireHover(el);
  return el;
}
function buildProfileScreen() {
  if (profilePickButtons.fav.length) return;
  const tabsEl = $('profileTabs');
  if (tabsEl) {
    for (let i = 0; i < 4; i++) {
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'profile-tab menu-bar';
      el.dataset.profileIndex = String(i);
      el.setAttribute?.('role', 'tab');
      el.addEventListener('click', () => switchProfile(i));
      wireHover(el);
      tabsEl.appendChild(el);
      profileTabButtons.push(el);
    }
  }
  for (const c of CHARACTERS) {
    const el = pickButton(`${c.name}`, [charColor(c.id), '#141c3f']);
    el.dataset.char = c.id;
    el.addEventListener('click', () => {
      profile.favoriteChar = c.id; saveProfileNow(); refreshProfile();
      playCue('menuSelect');
    });
    $('profileFavGrid').appendChild(el);
    profilePickButtons.fav.push({ id: c.id, el });
  }
  for (const bg of profileLib.CARD_BACKGROUNDS) {
    const el = pickButton(bg.name, bg.gradient);
    el.dataset.bg = bg.id;
    el.addEventListener('click', () => {
      if (bg.unlock && !profile.unlocked.includes(bg.unlock)) {
        const ach = profileLib.ACHIEVEMENTS.find(a => a.id === bg.unlock);
        showToast(`🔒 Hintergrund „${bg.name}“ – schalte „${ach?.name}“ frei!`, 3200);
        return;
      }
      profile.background = bg.id; saveProfileNow(); refreshProfile();
      playCue('menuSelect');
    });
    $('profileBgGrid').appendChild(el);
    profilePickButtons.bg.push({ id: bg.id, el, unlock: bg.unlock });
  }
  for (const bn of profileLib.CARD_BANNERS) {
    const el = pickButton(`${bn.icon} ${bn.name}`, bn.gradient);
    el.dataset.banner = bn.id;
    el.addEventListener('click', () => {
      if (bn.unlock && !profile.unlocked.includes(bn.unlock)) {
        const ach = profileLib.ACHIEVEMENTS.find(a => a.id === bn.unlock);
        showToast(`🔒 Banner „${bn.name}“ – schalte „${ach?.name}“ frei!`, 3200);
        return;
      }
      profile.banner = bn.id; saveProfileNow(); refreshProfile();
      playCue('menuSelect');
    });
    $('profileBannerGrid').appendChild(el);
    profilePickButtons.banner.push({ id: bn.id, el, unlock: bn.unlock });
  }
  const collGrid = $('collectionGrid');
  if (collGrid && config.COLLECTION_SPRITES) {
    for (const c of CHARACTERS) {
      const def = config.COLLECTION_SPRITES[c.id]; if (!def) continue;
      const el = document.createElement('div');
      el.className = 'achievement collection-item'; el.dataset.collection = c.id;
      el.innerHTML = '';
      // V15: detailreiches Canvas-Sprite je Art, Emoji bleibt Fallback.
      const ic = collectionSprite(c.id, def) || (() => {
        const span = document.createElement('span');
        span.textContent = def.icon; span.style.fontSize = '28px';
        return span;
      })();
      const tx = document.createElement('span');
      const t = document.createElement('b'); t.textContent = def.name;
      const d = document.createElement('small'); d.textContent = `${c.name} · ${def.desc}`;
      const m = document.createElement('small'); m.className = 'ach-meta collection-count';
      tx.appendChild(t); tx.appendChild(d); tx.appendChild(m);
      el.appendChild(ic); el.appendChild(tx); collGrid.appendChild(el);
    }
  }
  for (const ach of profileLib.ACHIEVEMENTS) {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'achievement locked';
    el.dataset.achievement = ach.id;
    const text = document.createElement('span');
    const title = document.createElement('b'); title.textContent = ach.name;
    const desc = document.createElement('small'); desc.textContent = ach.desc;
    const meta = document.createElement('small'); meta.className = 'ach-meta';
    text.appendChild(title); text.appendChild(desc); text.appendChild(meta);
    el.appendChild(emblemEl(ach.id)); el.appendChild(text);
    el.addEventListener('click', () => toggleEmblem(ach));
    wireHover(el);
    $('achievementGrid').appendChild(el);
    achievementButtons.push({ ach, el, meta });
  }
}
function toggleEmblem(ach) {
  if (!profile.unlocked.includes(ach.id)) {
    const pr = profileLib.progressFor(profile, ach);
    showToast(`🔒 ${ach.name}: ${pr.value}/${pr.goal} – ${ach.desc}`, 3400);
    return;
  }
  const idx = profile.emblems.indexOf(ach.id);
  if (idx >= 0) profile.emblems[idx] = null;
  else {
    const free = profile.emblems.indexOf(null);
    if (free >= 0) profile.emblems[free] = ach.id;
    else { profile.emblems.shift(); profile.emblems.push(ach.id); }
  }
  saveProfileNow(); refreshProfile(); playCue('menuSelect');
}
function refreshProfile() {
  buildProfileScreen();
  profileTabButtons.forEach((el, i) => {
    el.textContent = `Spieler ${i + 1} · ${profileStore.profiles[i].name}`;
    el.classList.toggle('picked', i === activeProfileIndex);
    el.classList.toggle('selected', i === activeProfileIndex);
    el.setAttribute?.('aria-selected', i === activeProfileIndex ? 'true' : 'false');
  });
  renderPlayerCard($('profileCardSlot'), cardViewOwn());
  const nameInput = $('profileName');
  if (nameInput && document.activeElement !== nameInput) {
    nameInput.value = profile.name;
  }
  for (const b of profilePickButtons.fav) {
    b.el.classList.toggle('picked', b.id === profile.favoriteChar);
  }
  for (const b of profilePickButtons.bg) {
    b.el.classList.toggle('picked', b.id === profile.background);
    b.el.classList.toggle('locked',
      !!(b.unlock && !profile.unlocked.includes(b.unlock)));
  }
  for (const b of profilePickButtons.banner) {
    b.el.classList.toggle('picked', b.id === profile.banner);
    b.el.classList.toggle('locked',
      !!(b.unlock && !profile.unlocked.includes(b.unlock)));
  }
  const collItems = document.querySelectorAll?.('.collection-item') || [];
  let collHave = 0;
  collItems.forEach(el => { const n = profile.stats[`collection:${el.dataset.collection}`] || 0;
    if (n > 0) collHave++;
    el.classList.toggle('locked', n === 0);
    const cv = el.querySelector('.collection-sprite');
    if (cv?.style) cv.style.filter = n > 0 ? '' : 'grayscale(1)';
    const m = el.querySelector('.collection-count'); if (m) m.textContent = n > 0 ? `✓ ${n}× gesammelt` : 'Noch nicht gesammelt'; });
  const ch = $('collectionHead'); if (ch) ch.textContent = `🎨 Sprite-Collection (${collHave}/16 Arten)`;
  $('profileAchHead').textContent =
    `🏅 Achievements (${profile.unlocked.length}/${profileLib.ACHIEVEMENTS.length})`;
  $('profileEmblemHint').textContent =
    `Ausgerüstet: ${profile.emblems.filter(Boolean).length}/3 – ` +
    'freigeschaltetes Achievement antippen zum Ausrüsten/Ablegen.';
  for (const { ach, el, meta } of achievementButtons) {
    const unlocked = profile.unlocked.includes(ach.id);
    const pr = profileLib.progressFor(profile, ach);
    const rarity = rarityOf(ach.rarity);
    el.classList.toggle('locked', !unlocked);
    el.classList.toggle('equipped', profile.emblems.includes(ach.id));
    meta.innerHTML = '';
    const r = document.createElement('span');
    r.className = 'ach-rarity'; r.textContent = rarity.name;
    r.style.color = rarity.color;
    meta.appendChild(r);
    const prog = document.createElement('span');
    prog.textContent = unlocked
      ? ` · ✓ frei${profile.emblems.includes(ach.id) ? ' · ausgerüstet' : ''}`
      : ` · ${pr.value}/${pr.goal}`;
    meta.appendChild(prog);
  }
}
function saveProfileName() {
  const input = $('profileName');
  profile.name = profileLib.sanitizePlayerName(input?.value, profile.name);
  if (input) input.value = profile.name;
  saveProfileNow(); refreshProfile(); updateHud();
  showToast(`🪪 Name gespeichert: ${profile.name}`, 2600);
  playCue('menuSelect');
  if (versus === 'online' && onlineState.connected) sendOnlineCard();
}

// --- Online loading banner with both Player Cards (V10) ---------------------
let onlineLoadingTimer = 0;
function showOnlineLoading(status) {
  const overlayEl = $('onlineLoading');
  const cards = $('onlineLoadingCards');
  if (!overlayEl || !cards) return;
  cards.innerHTML = '';
  const me = document.createElement('div');
  renderPlayerCard(me, cardViewOwn());
  const vs = document.createElement('div');
  vs.className = 'online-loading-vs'; vs.textContent = 'VS';
  const foe = document.createElement('div');
  renderPlayerCard(foe, remoteCard || profileLib.sanitizePublicCard(null));
  cards.appendChild(me); cards.appendChild(vs); cards.appendChild(foe);
  $('onlineLoadingStatus').textContent = status || 'Verbinde …';
  overlayEl.classList.remove('hidden');
  refreshQueueBar();
}
function hideOnlineLoading(delay = 0) {
  clearTimeout(onlineLoadingTimer);
  const hide = () => { $('onlineLoading')?.classList.add('hidden'); refreshQueueBar(); };
  if (delay > 0) onlineLoadingTimer = setTimeout(hide, delay);
  else hide();
}
// V12.7: Warteschlange jederzeit verlassen. Die schwebende Leiste liegt
// über jeder Warteansicht (Online, Lobby, Charakterwahl, Ladebanner),
// damit kein Bildschirm Eingaben blockiert und die Diagnose immer
// anklickbar bleibt (Leons Bericht: Queue nicht verlassbar).
function queueActive() {
  if (onlineState.started) return false;
  const loading = !$('onlineLoading')?.classList.contains('hidden');
  return loading || !!onlineState.session || !!onlineState.pendingStart ||
    onlineState.connected;
}
function refreshQueueBar() {
  const bar = $('queueBar');
  if (!bar) return;
  // Auf dem Online-Screen stehen die Buttons schon groß im Menü; die
  // Leiste ist für alle anderen Warteansichten + Ladebanner da.
  const show = queueActive() &&
    (screen !== 'online' || !$('onlineLoading')?.classList.contains('hidden'));
  bar.classList.toggle('hidden', !show);
}
function leaveQueue() {
  stopOnlineStep();
  onlineState.pendingStart = null;
  onlineState.guestLoaded = false;
  closeOnline(); // Peer schließen, Lobby-Eintrag entfernen, Banner weg
  flow = false;
  versus = selection.mode === 'cpu' ? 'cpu' : 'local';
  chosen = [false, false, false, false];
  refreshQueueBar();
  showScreen('main', 1);
  showToast('Warteschlange verlassen.', 2200);
  playCue('menuBack');
}
async function copyDiagnose() {
  const d = onlineState.session?.diagnostics?.() || onlineState.lastDiagnose || { state: 'keine Session' };
  const net = navigator.connection?.effectiveType || '-';
  const text = 'Sprite n Run Online-Diagnose\n' +
    `Fehlercode: ${d.errorCode || '-'} · Relay: ${d.relay ? 'an' : 'aus'} (erzwungen: ${d.forceRelay ? 'ja' : 'nein'})\n` +
    `Status: ${d.state} · Rolle: ${d.role || '-'} · Code: ${d.code || '-'}\n` +
    `Schritt: ${d.step || '-'} · Fehler: ${d.errorKind || '-'} · Ping: ${d.pingMs ?? '-'} ms\n` +
    `Dauer: ${Math.round((d.elapsedMs || 0) / 100) / 10} s · Zeiten: ${JSON.stringify(d.stepTimes || {})}\n` +
    `Netz: ${navigator.onLine ? 'online' : 'offline'} (${net}) · Gerät: ${navigator.userAgent}\n` +
    `Meldung: ${onlineState.statusText}`;
  try {
    await navigator.clipboard.writeText(text);
    showToast('📋 Diagnose kopiert – einfach an Muse schicken.', 3600);
  } catch {
    showToast(text, 8000);
  }
}
function sendOnlineCard() {
  onlineSend({ type: 'card', card: profileLib.publicCard(profile) });
}

// --- Achievement tracking from match events (V10) ---------------------------
function trackMatchStart(mode) {
  matchStats = matchflow.emptyMatchStats(match.players.length);
  resultState = null;
  clearTimeout(resultTimer); resultTimer = 0;
  profileMatchCounted = true;
  profileRound = { behind: false, lostSprite: false, counted: false };
  trackStat('matches');
  if (mode === 'online') trackStat('onlineMatches');
  const courseId = match.course?.id;
  if (courseId) trackStat(`mapPlays:${courseId}`);
}
function trackMatchEnd(winnerIndex) {
  if (!profileMatchCounted) return;
  profileMatchCounted = false;
  const me = localPlayerIndex();
  const mode = versus === 'online' ? 'online' : selection.mode;
  if (winnerIndex === me) {
    trackStat('wins');
    trackStat(`modeWins:${mode}`);
    if (mode === 'online') trackStat('onlineWins');
    if (mode === 'cpu') trackStat(`botWins:${clampBotLevel(selection.botLevel)}`);
    const courseId = match.course?.id;
    if (courseId) trackStat(`mapWins:${courseId}`);
    trackStat(`charWins:${matchCharacters[me]}`);
    const streak = (profile.stats.winStreakCurrent || 0) + 1;
    profile.stats.winStreakCurrent = streak;
    trackStat('winStreakBest', streak);
  } else {
    trackStat('losses');
    profile.stats.winStreakCurrent = 0;
    saveProfileNow();
  }
}
function trackMatchEvent(ev) {
  if (!ev || !document.body.classList.contains('playing')) return;
  const me = localPlayerIndex();
  const mine = ev.player === me;
  switch (ev.type) {
    case 'starCollect': if (mine) { trackStat('sprites'); const ch = matchCharacters[me]; if (ch) trackStat(`collection:${ch}`); } break;
    case 'coin': if (mine) trackStat('coins'); break;
    case 'stomp':
      if (mine) trackStat(ev.pound ? 'pounds' : 'stomps');
      if (ev.victim === me) profileRound.lostSprite = true;
      break;
    case 'pushHit': if (mine) trackStat('pushes'); break;
    case 'climb': if (mine) trackStat('climbs'); break;
    case 'question': if (mine) trackStat('questionBlocks'); break;
    case 'powerup':
      if (mine) {
        trackStat('itemsUsed');
        if (ev.item === 'can') trackStat('canUses');
        if (ev.item === 'smoke') trackStat('smokeUses');
        if (ev.item === 'glider') trackStat('gliderUses');
        if (ev.item === 'shuriken') trackStat('shurikenPickups');
      }
      break;
    case 'glider': if (mine) trackStat('gliderOpens'); break;
    case 'grenadeHit': if (mine) trackStat('grenadeHits'); break;
    case 'explosion':
      if (mine && Array.isArray(ev.doubleHit) && ev.doubleHit.length) {
        trackStat('grenadeHits');
        trackStat('grenadeDoubleHits');
      }
      break;
    case 'projectileHit':
      if (mine) trackStat(ev.kind === 'frost' ? 'frostHits' : 'shurikenHits');
      break;
    case 'shieldBlock': if (mine) trackStat('shieldBlocks'); break;
    case 'coreHit': if (mine) trackStat('coreHits'); break;
    case 'death': if (mine) { trackStat('deaths'); profileRound.lostSprite = true; } break;
    case 'bite': if (mine) trackStat('portals'); break;
    case 'roundWin': {
      if (mine) {
        trackStat('roundsWon');
        if (!profileRound.lostSprite) trackStat('perfectRounds');
        if (profileRound.behind) trackStat('comebacks');
      }
      profileRound = { behind: false, lostSprite: false, counted: false };
      break;
    }
    case 'matchWin': trackMatchEnd(ev.player); break;
  }
  // Comeback-Erkennung: lag ich in dieser Runde hinten?
  const myScore = match.players[me]?.score ?? 0;
  const oppScore = match.players[1 - me]?.score ?? 0;
  if (oppScore > myScore) profileRound.behind = true;
}

// --- Versus Online (V8): WebRTC P2P, deterministic lockstep -----------------
// Both peers run the identical seeded simulation; only inputs travel.
// Input delay 12 steps (100 ms at 120 Hz) absorbs typical phone latency.
const onlineState = {
  session: null, isHost: false, connected: false, code: '',
  localIndex: 0, localReady: false, remoteReady: false,
  frame: 0, delay: 12, localInputs: new Map(), remoteInputs: new Map(),
  prevInput: [blankInput(), blankInput()], started: false, startSent: false,
  stallToastAt: 0, stallSince: 0, needSentAt: 0, pendingStart: null, pendingStartAt: 0, guestLoaded: false,
  statusText: 'Nicht verbunden.',
  // V12.4: „Relay erzwingen“ bleibt gespeichert (schwierige Netze).
  forceRelay: (() => { try { return localStorage.getItem('snr-force-relay') === '1'; } catch { return false; } })()
};
// true nur, wenn die Nachricht wirklich rausging (Session sendet nur
// im Zustand 'connected') – Aufrufer können so Feedback geben statt
// still zu verlieren (Ready/Start, V8.2).
function onlineSend(obj) {
  try { return onlineState.session?.send(obj) === true; } catch { return false; }
}
function refreshOnline() {
  const diag = onlineState.session?.diagnostics?.();
  const rolePrefix = onlineState.code || onlineState.connected
    ? (onlineState.isHost ? '🏠 Host · ' : '🎮 Gast · ') : '';
  const relayNote = diag?.relay && (onlineState.connected || diag.state === 'connecting' || diag.state === 'waiting')
    ? ' · 🛰️ Relay-Modus' : '';
  $('onlineStatus').textContent = rolePrefix + onlineState.statusText + relayNote +
    (onlineState.connected && onlineState.session?.pingMs?.() != null
      ? ` Ping: ${Math.round(onlineState.session.pingMs())} ms` : '');
  $('onlineCodeBox').classList.toggle('hidden', !(onlineState.isHost && onlineState.code));
  if (onlineState.code) $('onlineCode').textContent = onlineState.code;
  refreshQueueBar();
  const relayLabel = $('onlineRelayLabel');
  if (relayLabel) relayLabel.textContent =
    `🛰️ Relay erzwingen: ${onlineState.forceRelay ? 'An' : 'Aus'}`;
}
function setOnlineStatus(text) {
  onlineState.statusText = text;
  if (screen === 'online') refreshOnline();
}
// V12.3: Verbindungs-Schritte sichtbar machen statt endlos „Verbinde …“.
const ONLINE_STEP_TEXT = {
  start: 'Starte Verbindung …',
  cdn: 'Schritt 1/4: Online-Bibliothek laden …',
  broker: 'Schritt 2/4: Vermittlungs-Server kontaktieren …',
  room: 'Schritt 3/4: Raum gefunden, Direktverbindung aufbauen …',
  waiting: 'Raum offen – warte auf Mitspieler …',
  relay: '🛰️ Relay-Modus: Verbindung über Relay-Server …',
  connected: 'Verbunden! 🎉'
};
let onlineStepTimer = 0;
let onlineStepSince = 0;
let onlineStepBase = '';
function setOnlineStep(step) {
  const base = ONLINE_STEP_TEXT[step] ||
    (String(step).startsWith('ice:') ? `Schritt 4/4: Direktverbindung (${String(step).slice(4)}) …` : null);
  if (!base) return;
  onlineStepBase = base;
  onlineStepSince = Date.now();
  setOnlineStatus(base);
  clearInterval(onlineStepTimer);
  if (step === 'waiting') return; // Warten auf Mitspieler ist kein Laden
  onlineStepTimer = setInterval(() => {
    const st = onlineState.session?.state();
    if (st !== 'connecting') { clearInterval(onlineStepTimer); return; }
    const secs = Math.floor((Date.now() - onlineStepSince) / 1000);
    if (secs >= 2) setOnlineStatus(`${onlineStepBase} (${secs} s)`);
  }, 1000);
}
function stopOnlineStep() { clearInterval(onlineStepTimer); }
// Verlorene Inputs nach Reconnect/Stall erneut anfordern bzw. liefern:
// Beide Seiten behalten ihre letzten Inputs (Fenster in stepOnline),
// 'need' fragt ab Frame X, 'inputs' liefert [[frame, wire], …] gebündelt.
function requestMissingInputs() {
  onlineState.needSentAt = performance.now();
  onlineSend({ type: 'need', from: onlineState.frame });
}
function sendRetainedInputs(from) {
  const start = Math.max(0, Math.floor(from) || 0);
  const batch = [];
  for (const [f, w] of onlineState.localInputs) {
    if (f >= start) batch.push([f, w]);
    if (batch.length >= 900) break;
  }
  if (batch.length) onlineSend({ type: 'inputs', list: batch });
}
function acceptRemoteInput(f, w) {
  if (!Number.isInteger(f) || f < onlineState.frame) return;
  if (f > onlineState.frame + 1200) return; // Fremd-/Fehlerframes kappen
  if (!onlineState.remoteInputs.has(f)) onlineState.remoteInputs.set(f, w | 0);
}
function ensureOnlineSession() {
  if (onlineState.session) return onlineState.session;
  onlineState.session = createOnlineSession({
    forceRelay: onlineState.forceRelay,
    onCall: call => {
      // V13.1: Nur annehmen, wenn Voice an ist UND der Anrufer der
      // verbundene Gegner ist (Peer-ID der Datenverbindung). Fremde
      // Calls an die Raum-Peer-ID werden geschlossen statt beantwortet
      // (vorher: nur-hoerend für jeden, auch bei Voice aus).
      const st = voice.getState();
      const remoteId = onlineState.session?.remotePeerId?.();
      const expected = onlineState.connected && remoteId &&
        call?.peer === remoteId;
      if ((st.state === 'on' || st.state === 'muted') && expected) {
        voice.answerCall(call);
      } else {
        try { call?.close?.(); } catch { /* egal */ }
      }
    },
    onStatus: (status, detail) => {
      if (status === 'connected') {
        stopOnlineStep();
        onlineState.connected = true;
        unpublishLobby(); // Lobby voll: Eintrag entfernen
        maybeStartVoiceCall();
        playCue('menuSelect');
        sendOnlineCard();
        // V13.4 Reconnect-Resync: eigene Wahl/Bereit erneut senden
        if (!onlineState.started && chosen[onlineState.localIndex]) {
          onlineSend({ type: 'char', id: selection.characters[onlineState.localIndex] });
          if (onlineState.localReady) onlineSend({ type: 'ready' });
        }
        if (!onlineState.started) {
          showOnlineLoading('Verbunden! Map und Charaktere wählen …');
          hideOnlineLoading(2600);
        }
        if (onlineState.pendingStart && onlineState.isHost) maybeStartOnline();
        if (onlineState.started) {
          // Reconnect mitten im Match: NICHT in die Map-Wahl springen.
          // Lockstep steht auf beiden Seiten am selben Frame; fehlende
          // Inputs werden per need/inputs nachgeliefert (V8.2).
          setOnlineStatus('Wieder verbunden! 🎉');
          showToast('Wieder verbunden – weiter geht’s!', 2600);
          requestMissingInputs();
          sendRetainedInputs(onlineState.frame);
        } else if (onlineState.isHost) {
          setOnlineStatus('Verbunden! 🎉');
          onlineSend({ type: 'map', course: selection.course });
          onlineSend({ type: 'rules', itemRules: selection.itemRules });
          if (screen === 'online' || screen === 'map') showScreen('map');
        } else {
          setOnlineStatus('Verbunden! Der Host wählt die Map …');
          if (screen === 'online' || screen === 'map') showScreen('map');
        }
      } else if (status === 'waiting') {
        onlineState.code = onlineState.session.code() || onlineState.code;
        setOnlineStatus('Raum offen – gib den Code an deinen Mitspieler weiter.');
        refreshOnline();
        publishLobby(); // temporäre Registrierung (V10.2)
      } else if (status === 'connecting') {
        // V12.3: Schritt-Anzeige; Reconnect-Texte haben Vorrang.
        if (detail?.step && !detail?.message) setOnlineStep(detail.step);
        else setOnlineStatus(detail?.message || 'Verbinde …');
        if (onlineState.started && detail?.attempt) {
          showToast(detail.message, 3200);
        }
        if (screen === 'online') refreshOnline();
      } else if (status === 'closed') {
        stopOnlineStep();
        const wasPlaying = onlineState.started;
        const wasConnected = onlineState.connected;
        onlineState.connected = false; onlineState.started = false;
        onlineState.startSent = false;
        onlineState.localReady = false; onlineState.remoteReady = false;
        if (!wasPlaying) onlineState.code = '';
        setOnlineStatus(detail?.message || 'Verbindung getrennt.');
        if (wasPlaying) {
          showToast('Online-Verbindung getrennt.', 4000);
          goMainMenu();
        } else if (wasConnected && (screen === 'map' || screen === 'character' || screen === 'items')) {
          showToast('Online-Verbindung getrennt.', 4000);
          try { voice.disable(); voicePttHeld = false; } catch { /* Boot */ }
          showScreen('online');
        }
        if (screen === 'online') refreshOnline();
      } else if (status === 'error') {
        stopOnlineStep();
        const wasPlaying = onlineState.started;
        const wasConnected = onlineState.connected;
        onlineState.connected = false;
        if (!wasPlaying) onlineState.code = ''; // alter Code ist tot
        setOnlineStatus(detail?.message || 'Online-Fehler. Internet prüfen und erneut versuchen.');
        if (wasPlaying) {
          // Kein ewiges „Warte auf Gegner“: sauber raus ins Hauptmenü.
          showToast('Online-Verbindung verloren. ' +
            (detail?.message || ''), 5200);
          goMainMenu();
        } else if (wasConnected && (screen === 'map' || screen === 'character' || screen === 'items')) {
          onlineState.localReady = false; onlineState.remoteReady = false;
          showScreen('online');
        }
        if (screen === 'online') refreshOnline();
      }
    },
    onMessage: msg => handleOnlineMessage(msg)
  });
  return onlineState.session;
}
function handleOnlineMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  switch (msg.type) {
    case 'map':
      if (!onlineState.isHost && screen === 'result' &&
          (msg.course === 'random' || courseById(msg.course))) {
        selection.course = msg.course; saveSelection();
        pendingAfterResult = 'character';
        break;
      }
      if (!onlineState.isHost && (msg.course === 'random' || courseById(msg.course))) {
        selection.course = msg.course; saveSelection();
        if (screen === 'map') refreshMap();
      }
      break;
    case 'rules':
      if (!onlineState.isHost && msg.itemRules) {
        selection.itemRules = sanitizeItemRules(msg.itemRules);
  for(const k of ['coinCount','enemyCount']) if(Number.isFinite(msg[k])) selection[k]=Math.max(0,Math.min(50,Math.round(msg[k]))); saveSelection();
        if (screen === 'items') refreshItems();
      }
      break;
    case 'mods':
      // Host-autoritativ: Gast uebernimmt die Spielregeln (V14).
      if (!onlineState.isHost && msg.mods) {
        matchflow.applyMods(selection, matchflow.sanitizeMods(msg.mods, matchflow.modsFromSelection(selection, config.ROULETTE_ITEMS || [])), config.ROULETTE_ITEMS || []);
        saveSelection(); refreshModsPanels();
        if (screen === 'character') refreshCharacter();
      }
      break;
    case 'resultConfirm':
      if (resultState && versus === 'online') {
        confirmResultPlayer(1 - onlineState.localIndex, { remote: true });
      }
      break;
    case 'toCharacter':
      if (!onlineState.isHost && !onlineState.started) {
        if (screen === 'result') { pendingAfterResult = 'character'; break; }
        chosen = [false, false, false, false];
        resetDifficulty();
        onlineState.localReady = false; onlineState.remoteReady = false;
        showScreen('character');
      }
      break;
    case 'char':
      if (!onlineState.started && CHARACTERS.some(c => c.id === msg.id)) {
        selection.characters[1 - onlineState.localIndex] = msg.id;
        chosen[1 - onlineState.localIndex] = true;
        onlineState.remoteReady = false;
        saveSelection();
        if (screen === 'character') {
          refreshCharacter();
          if (chosen[0] && chosen[1]) focusCharacterTarget($('startBar'));
        }
      }
      break;
    case 'unchar':
      // Gegner hat seine Wahl mit B zurückgenommen (V9).
      if (!onlineState.started) {
        chosen[1 - onlineState.localIndex] = false;
        onlineState.remoteReady = false;
        if (screen === 'character') refreshCharacter();
      }
      break;
    case 'unready':
      if (!onlineState.started) {
        onlineState.remoteReady = false;
        if (screen === 'character') updateStartBar();
      }
      break;
    case 'ready':
      if (!onlineState.started) {
        // Ready darf vor der eigenen Wahl eintreffen; gestartet wird
        // erst, wenn beide gewählt UND beide bereit sind (maybeStart).
        onlineState.remoteReady = true; onlineState.guestLoaded = true;
        if (screen === 'character') updateStartBar();
        maybeStartOnline();
      }
      break;
    case 'voiceReady':
      // V13.3: Gegner hat Voice (nachträglich) eingeschaltet. Gast ruft
      // an; Host antwortet mit eigenem voiceReady, falls er schon an ist.
      if (onlineState.isHost) {
        const vst = voice.getState();
        if (vst.state === 'on' || vst.state === 'muted') onlineSend({ type: 'voiceReady' });
      } else maybeStartVoiceCall();
      break;
    case 'card':
      remoteCard = profileLib.sanitizePublicCard(msg.card);
      if (!$('onlineLoading').classList.contains('hidden')) {
        showOnlineLoading($('onlineLoadingStatus').textContent);
      }
      updateHud();
      break;
    case 'startPending':
      // V13.4: kein modales Banner beim Gast (Deadlock) - nur Hinweis,
      // Charakterwahl bleibt bedienbar.
      if (!onlineState.isHost) showToast('Host ist bereit – wähle deinen Charakter und tippe Start!', 4200);
      break;
    case 'startCancel':
      hideOnlineLoading();
      showToast('Host hat den Start zurückgenommen.', 3200);
      break;
    case 'start':
      // Doppeltes/verspätetes Start darf ein laufendes Match nie resetten.
      if (!onlineState.isHost && !onlineState.started) startOnlineMatch(msg);
      break;
    case 'in':
      if (onlineState.started) acceptRemoteInput(msg.f, msg.w);
      break;
    case 'need':
      if (onlineState.started) sendRetainedInputs(msg.from);
      break;
    case 'inputs':
      if (onlineState.started && Array.isArray(msg.list)) {
        for (const entry of msg.list.slice(0, 1200)) {
          if (Array.isArray(entry)) acceptRemoteInput(entry[0], entry[1]);
        }
      }
      break;
    case 'pause':
      // Expliziter Zielzustand statt Toggle: gleichzeitiges Pausieren
      // beider Spieler hebt sich nicht mehr gegenseitig auf (V8.2).
      // Alte Clients ohne Feld: Toggle wie bisher.
      if (onlineState.started) {
        const wantPaused = typeof msg.paused === 'boolean' ? msg.paused : !paused;
        if (wantPaused && !paused) openPause();
        else if (!wantPaused && paused) resumeGame();
      }
      break;
  }
}
function maybeStartOnline() {
  if (!onlineState.isHost || onlineState.started || onlineState.startSent ||
      !chosen[0] || !onlineState.localReady) return;
  if (!onlineState.connected || !onlineState.remoteReady || !chosen[1]) {
    // Host may start anytime: queue start, guest loads in afterwards.
    onlineState.pendingStart = true;
    onlineState.pendingStartAt = Date.now();
    showToast('Start vorgemerkt – warte auf Mitspieler … B nimmt zurück.', 4200); onlineSend({type:'startPending'});
    setOnlineStatus('Start vorgemerkt – Spiel beginnt, sobald beide verbunden & bereit sind.');
    return;
  }
  onlineState.pendingStart = null;
  const msg = {
    type: 'start',
    seed: (Math.random() * 0xffffffff) >>> 0,
    course: selection.course,
    characters: [...selection.characters],
    starsToWin: selection.starsToWin, roundsToWin: selection.roundsToWin,
    lives: selection.lives, rouletteRate: selection.rouletteRate,
    customMoves: selection.customMoves, itemRules: { ...selection.itemRules }, coinCount: selection.coinCount, enemyCount: selection.enemyCount,
    mods: matchflow.modsFromSelection(selection, config.ROULETTE_ITEMS || []),
    botLevel: clampBotLevel(selection.botLevel)
  };
  if (!onlineSend(msg)) {
    showToast('Start konnte nicht gesendet werden – Verbindung prüfen und erneut „Start Game?“ tippen.', 4200);
    onlineState.localReady = false;
    updateStartBar();
    return;
  }
  onlineState.startSent = true;
  startOnlineMatch(msg);
}
function startOnlineMatch(msg) {
  if (onlineState.started) return;
  // Fremde/kaputte Startdaten sanieren wie localStorage (V8.2).
  const characters = [0, 1].map(i =>
    CHARACTERS.some(c => c.id === msg.characters?.[i])
      ? msg.characters[i] : selection.characters[i]);
  selection.course = msg.course === 'random' || courseById(msg.course)
    ? msg.course : selection.course;
  selection.characters = characters;
  selection.starsToWin = clampCount99(msg.starsToWin, selection.starsToWin);
  selection.roundsToWin = clampCount99(msg.roundsToWin, selection.roundsToWin);
  selection.lives = msg.lives === 'Infinity' || msg.lives === Infinity
    ? 'Infinity' : clampCount99(msg.lives, 5);
  selection.rouletteRate = [4.5, 7, 10].includes(msg.rouletteRate)
    ? msg.rouletteRate : 7;
  selection.customMoves = msg.customMoves === true;
  selection.botLevel = clampBotLevel(msg.botLevel);
  selection.itemRules = sanitizeItemRules(msg.itemRules);
  for(const k of ['coinCount','enemyCount']) if(Number.isFinite(msg[k])) selection[k]=Math.max(0,Math.min(50,Math.round(msg[k])));
  if (msg.mods) matchflow.applyMods(selection, matchflow.sanitizeMods(msg.mods, matchflow.modsFromSelection(selection, config.ROULETTE_ITEMS || [])), config.ROULETTE_ITEMS || []);
  saveSelection();
  versus = 'online';
  matchCharacters = [...characters];
  match = createMatch(matchOptions('online', {
    localPlayerIndex: onlineState.localIndex,
    characters: [...characters],
    seed: Number.isFinite(msg.seed) ? msg.seed >>> 0 : 1,
    course: selection.course
  }));
  onlineState.frame = 0;
  onlineState.localInputs.clear(); onlineState.remoteInputs.clear();
  onlineState.prevInput = [blankInput(), blankInput()];
  onlineState.stallSince = 0;
  for (let f = 0; f < onlineState.delay; f++) {
    onlineState.localInputs.set(f, 0);
    onlineState.remoteInputs.set(f, 0);
  }
  onlineState.started = true;
  refreshQueueBar();
  trackMatchStart('online');
  showOnlineLoading('Match startet … Viel Glück!');
  hideOnlineLoading(2200);
  paused = false; flow = false;
  document.body.classList.add('playing');
  showScreen(null);
  controls.setFaceToFace?.(false);
  document.body.classList.remove('face-to-face');
  controls.setLocalMode(false);
  controls.releaseAllInputs?.('start');
  controls.resetEdges?.();
  fitCanvas();
  setMusic(match.course?.id || 'menu');
  try { music.jingle('start'); } catch { /* ignore */ }
  updateHud();
  const [c1, c2] = matchCharacters.map(characterById);
  showToast(`Online: ${c1.name} vs. ${c2.name} auf ${match.course?.name || ''} – viel Glück!`, 3000);
}
function closeOnline() {
  // V13.1: Queue-/Online-Ausstieg schaltet Voice ab (Mikrofon darf
  // nicht nach dem Verlassen weiterlaufen/verbunden bleiben).
  try { voice.disable(); voicePttHeld = false; } catch { /* Boot-Phase */ }
  // Zustand VOR session.close() zurücksetzen: Der synchrone
  // 'closed'-Callback darf dann kein „Verbindung getrennt“ + Menü-
  // Wechsel mehr auslösen, wenn der Spieler selbst geht (V8.2).
  const session = onlineState.session;
  try { onlineState.lastDiagnose = session?.diagnostics?.() || onlineState.lastDiagnose; } catch { /* egal */ }
  onlineState.session = null;
  remoteCard = null;
  hideOnlineLoading();
  onlineState.connected = false; onlineState.started = false;
  onlineState.startSent = false; onlineState.pendingStart = null;
  onlineState.guestLoaded = false; stopOnlineStep();
  onlineState.code = ''; onlineState.localReady = false; onlineState.remoteReady = false;
  try { session?.close(); } catch { /* ignore */ }
  unpublishLobby();
  setOnlineStatus('Nicht verbunden.');
  refreshQueueBar();
}
function readLocalInput() {
  const inputs = [blankInput(), blankInput()];
  readKeyboard(inputs);
  controls.readInputs(inputs);
  return inputs[0];
}
function withEdges(input, playerIndex) {
  const prev = onlineState.prevInput[playerIndex];
  input.jumpPressed = input.jump && !prev.jump;
  input.actionPressed = input.action && !prev.action;
  input.itemPressed = input.item && !prev.item;
  input.pushPressed = input.push && !prev.push;
  input.poundPressed = input.pound && !prev.pound;
  // V13.1: Wire trägt die *Pressed schon; Edge zusätzlich ableiten,
  // damit alte Clients (ohne die neuen Bits) sie nicht verlieren.
  input.longJumpPressed = !!input.longJumpPressed ||
    (input.longJump && !prev.longJump);
  input.mapPreviewPressed = !!input.mapPreviewPressed ||
    (input.mapPreview && !prev.mapPreview);
  onlineState.prevInput[playerIndex] = { ...input };
  return input;
}
function stepOnline() {
  const f = onlineState.frame;
  // Produce + send our input for f+delay.
  const future = f + onlineState.delay;
  if (!onlineState.localInputs.has(future)) {
    const localIn = readLocalInput();
    updateVoicePtt(localIn.pushToTalk);
    renderer.setLook?.(onlineState.localIndex,
      localIn.lookLeft, localIn.lookRight, localIn.lookUp, localIn.lookDown);
    const wire = inputToWire(localIn);
    onlineState.localInputs.set(future, wire);
    onlineSend({ type: 'in', f: future, w: wire });
  }
  if (!onlineState.remoteInputs.has(f) || !onlineState.localInputs.has(f)) {
    const now = performance.now();
    if (!onlineState.stallSince) onlineState.stallSince = now;
    // Verlorene Pakete aktiv nachfordern statt ewig zu warten (V8.2).
    if (now - onlineState.stallSince > 1200 && now - onlineState.needSentAt > 1000) {
      requestMissingInputs();
    }
    if (now - onlineState.stallToastAt > 4000) {
      onlineState.stallToastAt = now;
      showToast('Warte auf Gegner-Daten …', 1800);
    }
    return false;
  }
  onlineState.stallSince = 0;
  const wires = [0, 0];
  wires[onlineState.localIndex] = onlineState.localInputs.get(f);
  wires[1 - onlineState.localIndex] = onlineState.remoteInputs.get(f);
  const inputs = wires.map((w, i) => withEdges({ ...blankInput(), ...wireToInput(w) }, i));
  // V13.1: Map-Preview + Schauen auch online aus dem Wire-Input
  // übernehmen (wie im lokalen Zweig), sonst sieht nur der Sender sie.
  inputs.forEach((inp, i) => {
    const pl = match.players[i];
    if (!pl) return;
    if (selection.mapPreviewMode === 'toggle') {
      if (inp.mapPreviewPressed) pl.mapPreview = !pl.mapPreview;
    } else pl.mapPreview = !!inp.mapPreview;
    if (i === onlineState.localIndex) {
      renderer.setLook?.(i, inp.lookLeft, inp.lookRight, inp.lookUp, inp.lookDown);
    }
  });
  updateMatch(match, inputs, STEP);
  // Inputs eine Weile behalten, damit der Gegner sie nach einem
  // Reconnect per 'need' nachfordern kann; Fenster begrenzt (V8.2).
  if (f % 120 === 0) {
    for (const key of onlineState.localInputs.keys()) {
      if (key < f - 600) onlineState.localInputs.delete(key);
    }
    for (const key of onlineState.remoteInputs.keys()) {
      if (key < f) onlineState.remoteInputs.delete(key);
    }
  }
  onlineState.frame++;
  return true;
}

// --- Pause ---------------------------------------------------------------------
function refreshPause() {
  const [c1, c2] = matchCharacters.map(characterById);
  $('pauseSummary').textContent =
    `${c1.name} vs. ${c2.name}${match.options.mode === 'cpu' ? ' (CPU)' : ''} · ` +
    `${match.course?.name || ''} · Runde ${match.round}`;
}
function openPause() {
  if (!document.body.classList.contains('playing') || editorOpen || paused) return;
  paused = true;
  $('pauseButton').textContent = '▶ Weiter';
  try { music.pause(); } catch { /* ignore */ }
  showScreen('pause');
}
function resumeGame() {
  if (!paused && screen !== 'pause') return; // kein Doppel-Resume
  paused = false;
  $('pauseButton').textContent = '⏸ Pause';
  showScreen(null);
  controls.releaseAllInputs?.('resume');
  controls.resetEdges?.();
  keys.clear();
  if (soundOn && !document.hidden) {
    ensureAudio(); // V13.3: SFX-Context nach Hintergrund-Pause resumen
    try { music.setMuted(false); music.resume(); } catch { /* ignore */ }
  }
}
function togglePause() {
  // Nur echte Übergänge melden (nicht aus Editor/Menü heraus, wo lokal
  // gar nicht pausiert wird – sonst pausiert nur der Gegner, V8.2).
  if (screen === 'pause' && paused) {
    if (onlineState.started) onlineSend({ type: 'pause', paused: false });
    resumeGame();
  } else if (!screen && !editorOpen &&
      document.body.classList.contains('playing')) {
    if (onlineState.started) onlineSend({ type: 'pause', paused: true });
    openPause();
  }
}
function goMainMenu() {
  exitGamePhoto(false);
  clearTimeout(resultTimer); resultTimer = 0; resultState = null;
  paused = false;
  flow = false;
  panelReturn = null;
  chosen = [false, false, false, false];
  resetDifficulty();
  // V13.1: Toolbar-Menü beendet auch eine wartende/verbindende
  // Session (vorher lief der Raum im Hintergrund weiter).
  if (onlineState.started || onlineState.connected ||
      onlineState.session || onlineState.pendingStart) closeOnline();
  versus = 'local';
  picking = 0;
  controls.setFaceToFace?.(false);
  document.body.classList.remove('face-to-face');
  document.body.classList.remove('playing');
  $('pauseButton').textContent = '⏸ Pause';
  showScreen('main');
}

// --- Match start / HUD -----------------------------------------------------------
let lastMatchStartAt = -10000;
function startMatch(mode) {
  if (onlineState.started) {
    // Neustart-Taste/-Button im Online-Match würde lokal resetten und
    // die Lockstep-Simulation desynchronisieren (V8.2).
    showToast('Neustart geht online nicht – Pause → Hauptmenü beendet das Match.', 3600);
    return;
  }
  const now = performance.now();
  if (now - lastMatchStartAt < 400) return; // Doppel-Tap = kein Reset
  lastMatchStartAt = now;
  ensureAudio();
  versus = 'local';
  selection.mode = mode;
  saveSelection();
  matchCharacters = effectiveCharacters(mode);
  match = createMatch(matchOptions(mode));
  renderer.prewarm3d?.(match.players.map(p => p.character)); // V41 Pose-Cache vorwaermen
  trackMatchStart(mode);
  paused = false;
  flow = false;
  picking = 0;
  resetDifficulty();
  document.body.classList.add('playing');
  showScreen(null);
  const face = mode === 'local' && selection.faceToFace &&
    playerCountOf() === 2;
  controls.setFaceToFace?.(face);
  controls.setLocalMode(mode === 'local' && !face);
  document.body.classList.toggle('face-to-face', face);
  renderer.setZoom?.(selection.zoom);
  if (match.options) match.options.localPlayerIndex = 0;
  controls.releaseAllInputs?.('start');
  controls.resetEdges?.();
  $('pauseButton').textContent = '⏸ Pause';
  updateHud();
  fitCanvas();
  setMusic(match.course?.id || 'menu');
  try { music.jingle('start'); } catch { /* ignore */ }
  showToast(`${match.course?.name || courseName(selection.course)}: ` +
    `${matchCharacters.map(id => characterById(id).name).join(' vs. ')}` +
    `${mode === 'cpu' ? ' (CPU)' : ''} – viel Glück!`, 2600);
}
const hudTextCache = new WeakMap();
function setTextCached(el, text) {
  if (el && hudTextCache.get(el) !== text) { hudTextCache.set(el, text); el.textContent = text; }
}
function updateHud() {
  const inMatch = document.body.classList.contains('playing');
  const chars = inMatch ? matchCharacters : effectiveCharacters(selection.mode);
  const mode = inMatch ? match.options.mode : selection.mode;
  match.players.forEach((p, i) => {
    // BUGFIX (V9): in menus the demo/previous match still holds its
    // old heroes (P1 = Sprite Bro Eins) - the HUD must show the
    // current selection there, the match heroes only while playing.
    const character = characterById(inMatch ? (p.character || chars[i]) : chars[i]);
    setTextCached(scoreEls[i], `${character.label}: ${p.score}/${match.options.starsToWin}`);
    const lives = Number.isFinite(p.lives) ? `♥ ${Math.max(0, p.lives)}` : '♥ ∞';
    setTextCached(metaEls[i], `Siege ${match.wins[i]} · ${lives} · Münzen ${p.coins}`);
    const displayName = versus === 'online' && inMatch
      ? (i === onlineState.localIndex ? profile.name : (remoteCard?.name || 'Gegner'))
      : (i === 0 ? profile.name : null);
    setTextCached(nameEls[i], (displayName ? `${displayName} · ` : '') +
      character.name + (i === 1 && mode === 'cpu' ? ' (CPU)' : ''));
    scoreBoxEls[i].classList.toggle('char-astronaut', character.id === 'astronaut');
    scoreBoxEls[i].classList.toggle('char-ninja', character.id === 'ninja');
    scoreBoxEls[i].dataset.char = character.id;
    scoreBoxEls[i].style.setProperty?.('--char-color', charColor(character.id));
  });
  setTextCached(roundLabel, `${match.course?.name || ''} · Runde ${match.round}`);
}


// --- V14: Gewinner-Screen + Spielregeln in Char/Map-Select ------------------
// Smash-Ablauf: Siegesanimation im Spiel (Konfetti + Win-Pose, ~2,4 s),
// dann Ergebnis-Screen mit Stats. BEIDE Spieler bestaetigen (CPU/Bots
// automatisch, online jeder auf seinem Geraet), danach zurueck in die
// Map-Wahl - kein Umweg ueber Hauptmenue.
let matchStats = matchflow.emptyMatchStats(2);
let resultState = null;
let resultTimer = 0;
let pendingAfterResult = null; // Online-Gast: Host hat schon Map gewaehlt

function scheduleResultScreen(winnerIndex) {
  if (!document.body.classList.contains('playing') || screen) return;
  clearTimeout(resultTimer);
  // Erst die Siegesanimation im Spiel geniessen, dann Stats.
  resultTimer = setTimeout(() => openResultScreen(winnerIndex), 2400);
}
function resultPlayerName(i) {
  const char = characterById(matchCharacters[i] || selection.characters[i]);
  if (versus === 'online') {
    return i === onlineState.localIndex
      ? `${profile.name} · ${char.name}`
      : `${remoteCard?.name || 'Gegner'} · ${char.name}`;
  }
  if (selection.mode === 'cpu' && i === 1) return `CPU · ${char.name}`;
  if (Number.isFinite(selection.slotBots[i]) && i > 0) return `CPU P${i + 1} · ${char.name}`;
  return i === 0 ? `${profile.name} · ${char.name}` : `Spieler ${i + 1} · ${char.name}`;
}
function openResultScreen(winnerIndex) {
  resultTimer = 0;
  if (!document.body.classList.contains('playing')) return;
  const n = match.players.length;
  const required = matchflow.requiredConfirmers({
    mode: selection.mode, playerCount: n,
    slotBots: selection.slotBots, online: versus === 'online'
  });
  resultState = {
    winner: winnerIndex,
    winnerChar: matchCharacters[winnerIndex] || selection.characters[winnerIndex],
    wins: [...match.wins],
    stats: matchStats,
    playerCount: n,
    confirm: matchflow.createConfirmState(required)
  };
  paused = false;
  document.body.classList.remove('playing');
  controls.releaseAllInputs?.('result');
  try { music.jingle('win'); } catch { /* ignore */ }
  showScreen('result');
}
function resultConfirmEls() {
  return [...($('resultConfirms')?.children || [])].filter(el => !el.disabled);
}
function refreshResult() {
  if (!resultState) return;
  const { winner, playerCount: n } = resultState;
  $('resultWinner').textContent = `${characterById(resultState.winnerChar).name} gewinnt!`;
  $('resultSub').textContent =
    `${resultPlayerName(winner)} holt das Match auf ${match.course?.name || courseName(selection.course)} ` +
    `(${resultState.wins.map((w, i) => `P${i + 1}: ${w}`).join(' · ')} Rundensiege).`;
  const box = $('resultStats');
  box.innerHTML = '';
  const cols = `1.4fr repeat(${n}, 1fr)`;
  const head = document.createElement('div');
  head.className = 'result-row result-head';
  head.style.gridTemplateColumns = cols;
  head.innerHTML = '<span class="result-label">Statistik</span>' +
    Array.from({ length: n }, (_, i) =>
      `<span class="result-val${i === winner ? ' is-winner' : ''}">${i === winner ? '👑 ' : ''}${resultPlayerName(i)}</span>`).join('');
  box.appendChild(head);
  for (const row of matchflow.resultRows(resultState.stats, resultState.wins)) {
    const el = document.createElement('div');
    el.className = 'result-row';
    el.style.gridTemplateColumns = cols;
    el.innerHTML = `<span class="result-label">${row.label}</span>` +
      row.values.slice(0, n).map((v, i) =>
        `<span class="result-val${i === winner ? ' is-winner' : ''}">${v}</span>`).join('');
    box.appendChild(el);
  }
  const nav = $('resultConfirms');
  nav.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'result-confirm';
    btn.dataset.player = String(i);
    btn.style.setProperty?.('--char-color', charColor(matchCharacters[i]));
    if (selection.faceToFace && versus !== 'online' && i === 1 && n === 2) {
      btn.classList.add('face-flip');
    }
    const required = resultState.confirm.required.includes(i);
    const done = !!resultState.confirm.confirmed[i];
    if (!required) {
      btn.textContent = `🤖 Spieler ${i + 1} (CPU) ist bereit ✓`;
      btn.disabled = true; btn.classList.add('confirmed');
    } else if (done) {
      btn.textContent = `✓ Spieler ${i + 1} hat bestätigt`;
      btn.disabled = true; btn.classList.add('confirmed');
    } else if (versus === 'online' && i !== onlineState.localIndex) {
      btn.textContent = `⏳ Warte auf Spieler ${i + 1} …`;
      btn.disabled = true;
    } else {
      btn.textContent = `✓ Spieler ${i + 1}: Weiter zur Map-Wahl`;
      btn.addEventListener('click', () => confirmResultPlayer(i));
      wireHover(btn);
    }
    nav.appendChild(btn);
  }
  const pending = matchflow.pendingConfirmers(resultState.confirm);
  $('resultHint').textContent = pending.length
    ? (versus === 'online'
      ? 'Beide bestätigen auf ihrem Gerät (Tippen / A / Enter), dann geht es zurück zur Map-Wahl.'
      : 'Beide Spieler bestätigen (Tippen · Enter = P1 · rechte Umschalttaste = P2 · A am jeweiligen Controller), dann Map-Wahl.')
    : 'Alle bereit – zurück zur Map-Wahl …';
}
function confirmResultPlayer(index, { remote = false } = {}) {
  if (!resultState || screen !== 'result') return;
  if (versus === 'online' && !remote && index !== onlineState.localIndex) return;
  if (!matchflow.confirmPlayer(resultState.confirm, index)) return;
  ensureAudio(); playCue('menuSelect');
  if (versus === 'online' && !remote) onlineSend({ type: 'resultConfirm' });
  refreshResult();
  if (matchflow.allConfirmed(resultState.confirm)) {
    setTimeout(leaveResultToMapSelect, 450);
  }
}
function confirmResultKey(code) {
  if (!resultState) return;
  if (versus === 'online') { confirmResultPlayer(onlineState.localIndex); return; }
  const wanted = code === 'ShiftRight' ? 1 : 0;
  const pending = matchflow.pendingConfirmers(resultState.confirm);
  confirmResultPlayer(pending.includes(wanted) ? wanted : pending[0]);
}
function confirmResultPad(slot) {
  if (!resultState) return;
  if (versus === 'online') { confirmResultPlayer(onlineState.localIndex); return; }
  const pending = matchflow.pendingConfirmers(resultState.confirm);
  confirmResultPlayer(pending.includes(slot) ? slot : pending[0]);
}
function leaveResultToMapSelect() {
  if (!resultState) return;
  resultState = null;
  chosen = [false, false, false, false];
  picking = 0;
  resetDifficulty();
  controls.setFaceToFace?.(false);
  document.body.classList.remove('face-to-face');
  if (versus === 'online') {
    // Session bleibt verbunden: Host waehlt die naechste Map, Gast
    // wartet bzw. springt direkt in die Charakterwahl, wenn der Host
    // schon gewaehlt hat (pendingAfterResult).
    onlineState.started = false;
    onlineState.startSent = false;
    onlineState.pendingStart = null;
    onlineState.localReady = false;
    onlineState.remoteReady = false;
    onlineState.localInputs.clear(); onlineState.remoteInputs.clear();
    flow = false;
    const next = pendingAfterResult === 'character' && !onlineState.isHost
      ? 'character' : 'map';
    pendingAfterResult = null;
    showScreen(next);
    showToast(onlineState.isHost
      ? 'Neue Runde: Wähle die nächste Map!'
      : 'Neue Runde: Der Host wählt die Map …', 3000);
  } else {
    flow = true; // Map -> Charakter -> Start, ohne Hauptmenue
    showScreen('map');
    showToast('Neue Runde: Map wählen! Regeln oben über ⚙️ Spielregeln änderbar.', 3200);
  }
  playCue('menuSelect');
}

// --- Spielregeln/Modifikationen direkt in Charakter- + Map-Select ----------
// Sprites/Leben/Runden/Muenzen/Gegner/Spieler/CPU-Stufe/Items/Custom
// Moves, ohne Hauptmenue-Umweg. Gespeichert wie Einstellungen; online
// stellt nur der Host ein (host-autoritativ), der Gast sieht read-only.
const modsPanels = {}; // suffix -> {open, rows: Map key->{value,minus,plus}}
function modsEditable() { return versus !== 'online' || onlineState.isHost; }
function modsSummaryText() {
  const m = matchflow.modsFromSelection(selection, config.ROULETTE_ITEMS || []);
  return `${m.starsToWin} Sprites · ${m.roundsToWin} Rundensiege · ` +
    `${matchflow.modValueLabel('lives', m.lives)} Leben · ${m.enemyCount} Gegner · ` +
    `${m.coinCount} Münzen · Items ${m.itemsOn ? 'an' : 'aus'}` +
    (versus === 'online' && !onlineState.isHost ? ' · Host stellt ein' : '');
}
function buildModsPanel(suffix) {
  if (modsPanels[suffix]) return modsPanels[suffix];
  const body = $(`modsBody${suffix}`);
  const toggle = $(`modsToggle${suffix}`);
  if (!body || !toggle) return null;
  const panel = { open: false, rows: new Map(), body, toggle };
  for (const def of matchflow.MOD_DEFS) {
    const row = document.createElement('div');
    row.className = 'mods-row';
    row.dataset.mod = def.key;
    const label = document.createElement('span');
    label.className = 'mods-label';
    label.textContent = def.label;
    const minus = document.createElement('button');
    minus.type = 'button'; minus.className = 'mods-step';
    minus.textContent = def.toggle ? '◀' : '−';
    minus.setAttribute('aria-label', `${def.label} weniger`);
    minus.addEventListener('click', () => adjustMod(def.key, -1));
    const value = document.createElement('span');
    value.className = 'mods-value';
    const plus = document.createElement('button');
    plus.type = 'button'; plus.className = 'mods-step';
    plus.textContent = def.toggle ? '▶' : '+';
    plus.setAttribute('aria-label', `${def.label} mehr`);
    plus.addEventListener('click', () => adjustMod(def.key, 1));
    wireHover(minus); wireHover(plus);
    row.appendChild(label); row.appendChild(minus);
    row.appendChild(value); row.appendChild(plus);
    body.appendChild(row);
    panel.rows.set(def.key, { def, value, minus, plus });
  }
  const note = document.createElement('p');
  note.className = 'mods-note';
  note.textContent = 'Wird sofort gespeichert und gilt ab dem nächsten Match. ' +
    'Items fein einstellen geht über 🎒 Items. Online stellt der Host die Regeln ein.';
  body.appendChild(note);
  toggle.addEventListener('click', () => {
    ensureAudio(); playCue('menuMove');
    panel.open = !panel.open;
    body.classList.toggle('hidden', !panel.open);
    toggle.setAttribute('aria-expanded', String(panel.open));
    refreshModsPanels();
    if (screen === 'character' || screen === 'map') {
      const list = focusablesFor(screen);
      setFocusables(list, colsFor(screen), Math.max(0, list.indexOf(toggle)));
    }
  });
  wireHover(toggle);
  modsPanels[suffix] = panel;
  return panel;
}
function modsFocusEls(suffix) {
  const panel = buildModsPanel(suffix);
  if (!panel) return [];
  const els = [panel.toggle];
  if (panel.open) {
    for (const { minus, plus } of panel.rows.values()) {
      if (!minus.disabled) els.push(minus);
      if (!plus.disabled) els.push(plus);
    }
  }
  return els;
}
function refreshModsPanels() {
  const m = matchflow.modsFromSelection(selection, config.ROULETTE_ITEMS || []);
  for (const suffix of ['Char', 'Map']) {
    const panel = buildModsPanel(suffix);
    if (!panel) continue;
    const summary = $(`modsSummary${suffix}`);
    if (summary) summary.textContent = modsSummaryText();
    for (const { def, value, minus, plus } of panel.rows.values()) {
      value.textContent = matchflow.modValueLabel(def.key, m[def.key]);
      let disabled = !modsEditable();
      if (def.key === 'playerCount' &&
          (versus === 'online' || selection.mode === 'cpu')) disabled = true;
      minus.disabled = disabled;
      plus.disabled = disabled;
    }
  }
}
function adjustMod(key, dir) {
  if (!modsEditable()) {
    showToast('Online stellt der Host die Spielregeln ein.', 2400);
    return;
  }
  const def = matchflow.MOD_DEFS.find(d => d.key === key);
  if (!def) return;
  if (key === 'playerCount' && (versus === 'online' || selection.mode === 'cpu')) {
    showToast(selection.mode === 'cpu'
      ? 'Gegen CPU bleibt es 1 gegen 1 – Spielerzahl geht im lokalen Modus.'
      : 'Online bleibt 2 Spieler.', 2600);
    return;
  }
  const mods = matchflow.modsFromSelection(selection, config.ROULETTE_ITEMS || []);
  if (def.toggle) mods[key] = !mods[key];
  else {
    const cur = key === 'lives' && mods.lives === 'Infinity' ? 100 : mods[key];
    mods[key] = Math.max(def.min, Math.min(def.max, cur + dir * def.step));
  }
  matchflow.applyMods(selection, mods, config.ROULETTE_ITEMS || []);
  saveSelection();
  ensureAudio(); playCue('menuSelect');
  refreshModsPanels();
  refreshSettings();
  if (key === 'playerCount') {
    chosen = [false, false, false, false];
    picking = 0;
    if (screen === 'character') refreshCharacter();
  }
  if (key === 'botLevel') refreshDifficulty();
  if (versus === 'online' && onlineState.isHost) {
    onlineSend({ type: 'mods', mods: matchflow.modsFromSelection(selection, config.ROULETTE_ITEMS || []) });
  }
}

// --- Keyboard --------------------------------------------------------------------
const KEYMAP = [
  { left: 'KeyA', right: 'KeyD', jump: 'KeyW', sneak: 'KeyS', run: 'ShiftLeft', action: 'KeyF', item: 'KeyG', push: 'KeyV' },
  { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', sneak: 'ArrowDown', pound: 'ArrowDown', run: 'ShiftRight', action: 'KeyL', item: 'KeyK', push: 'Comma' }
];
const prevKeyboard = [blankInput(), blankInput()];
// Kurze Tastendrücke zwischen zwei Sim-Schritten (120 Hz) dürfen nicht
// verloren gehen: Press wird gepuffert (pendingKeyPresses, oben) und
// beim nächsten Lesen als gehalten + *Pressed geliefert (V8.2).
window.addEventListener('keydown', e => {
  if (gamePhoto.active) { // V55 Foto-Flug statt Spiel-Inputs
    if (e.code === 'Escape' && !e.repeat) { exitGamePhoto(true); return; }
    if ((e.code === 'KeyF' || e.code === 'Enter') && !e.repeat) gamePhotoShot();
    gamePhoto.keys.add(e.code); e.preventDefault(); return;
  }
  // In Eingabefeldern (Raum-Code!) ist Tippen Tippen: A/D/W/S/B/Backspace
  // dürfen weder den Fokus bewegen noch zurücknavigieren (V8.2).
  const target = e.target;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') &&
      target.type !== 'range' && target.type !== 'checkbox') {
    if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      e.preventDefault();
      if (target.id === 'onlineJoinCode') $('onlineJoin').click();
      if (target.id === 'profileName') saveProfileName();
    } else if (e.code === 'Escape') {
      target.blur?.();
    }
    return;
  }
  if (!e.repeat) controls.noteKeyboardActivity?.();
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  if (editorOpen) {
    handleEditorKey(e);
    return;
  }
  if (screen === 'title') {
    if (['Enter', 'NumpadEnter', 'Space'].includes(e.code)) {
      ensureAudio(); playCue('menuSelect'); showScreen('main');
    }
    return;
  }
  if (screen) {
    // Menu navigation: arrows / WASD + Enter/Space, Esc/B back.
    if (e.code === 'Escape' || e.code === 'KeyB' || e.code === 'Backspace') {
      e.preventDefault();
      // V12.7: In der Warteschlange (Ladebanner/Start vorgemerkt)
      // verlässt Esc/B die Queue direkt statt nur eine Wahl zu lösen.
      if (!e.repeat && queueActive() &&
          (!$('onlineLoading')?.classList.contains('hidden') ||
           onlineState.pendingStart)) leaveQueue();
      else if (!e.repeat) goBack();
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') moveFocus(0, -1);
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') moveFocus(0, 1);
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') moveFocus(-1, 0);
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') moveFocus(1, 0);
    else if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && !e.repeat) {
      // Im Schwierigkeits-Fenster bestaetigt Enter die fokussierte
      // Stufe (oder den fokussierten Button), Start gibt es erst danach.
      if (difficultyOpen) activateFocused();
      // Bei „Start Game?“ startet A/Enter direkt, egal wo der
      // Fokus gerade steht; B/Esc nimmt vorher die Wahl zurück.
      else if (screen === 'character' && chosen[0] && chosen[1]) {
        ensureAudio(); playCue('menuSelect'); onStartBar();
      } else activateFocused();
    } else if (screen === 'result' && !e.repeat &&
        ['Enter', 'NumpadEnter', 'Space', 'ShiftRight'].includes(e.code)) {
      e.preventDefault();
      confirmResultKey(e.code);
    } else if (e.code === 'KeyP' && screen === 'pause' && !e.repeat) {
      if (onlineState.started) onlineSend({ type: 'pause', paused: false });
      resumeGame();
    } else if (e.code === 'KeyR' && screen === 'pause' && !e.repeat) startMatch(match.options.mode);
    return;
  }
  // P/Esc = Pause, R = Neustart (Repeat ignorieren: gehaltenes R startete
  // sonst endlos neu). Die Taste wird trotzdem als Spiel-Input registriert,
  // damit einzeln darauf gestapelte Moves (Mehrfachbelegung bis alle
  // Aktionen, V8.2) gleichzeitig feuern statt geschluckt zu werden.
  if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) togglePause();
  if (e.code === 'KeyR' && !e.repeat &&
      document.body.classList.contains('playing')) {
    startMatch(match.options.mode);
  }
  if (!e.repeat) {
    keys.add(e.code);
    pendingKeyPresses.add(e.code);
  }
});
window.addEventListener('keyup', e => {
  gamePhoto.keys.delete(e.code);
  keys.delete(e.code);
  if (screen && e.code === 'Space') e.preventDefault();
});
let kbMapsCache = null, kbMapsAt = 0;
const mouseButtons = new Set(); // V60 MouseLeft/Middle/Right als Inputs
window.addEventListener('mousedown', e => {
  if (!screen) mouseButtons.add(['MouseLeft','MouseMiddle','MouseRight'][e.button] || 'MouseLeft');
});
window.addEventListener('mouseup', e => {
  mouseButtons.delete(['MouseLeft','MouseMiddle','MouseRight'][e.button] || 'MouseLeft');
});
function readKeyboard(inputs) {
  // V12.2: rebuilding bind maps 120x/s allocated heavily; cache 250ms.
  const nowMs = performance.now();
  if (!kbMapsCache || nowMs - kbMapsAt > 250) {
    kbMapsAt = nowMs;
    const keyMap = controls.settings.keyMap || {};
    const p1Map = {};
    for (const [code, value] of Object.entries(keyMap)) {
      for (const action of actionsOf(value)) (p1Map[action] ||= []).push(code);
    }
    kbMapsCache = [p1Map, Object.fromEntries(
      Object.entries(KEYMAP[1]).map(([a, c]) => [a, [c]]))];
  }
  const maps = kbMapsCache;
  maps.forEach((map, i) => {
    const input = inputs[i];
    for (const [action, codes] of Object.entries(map)) {
      if (codes.some(code => keys.has(code) || pendingKeyPresses.has(code) || mouseButtons.has(code))) { // V60 Maus
        input[action] = true;
      }
    }
    if (input.jump && !prevKeyboard[i].jump) input.jumpPressed = true;
    if (input.action && !prevKeyboard[i].action) input.actionPressed = true;
    if (input.item && !prevKeyboard[i].item) input.itemPressed = true;
    if (input.push && !prevKeyboard[i].push) input.pushPressed = true;
    if (input.pound && !prevKeyboard[i].pound) input.poundPressed = true;
    // Climb steering: up/down keys (independent of action binds).
    if (i === 0) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) input.up = true;
      if (keys.has('KeyS') || keys.has('ArrowDown')) input.down = true;
    } else {
      if (keys.has('ArrowUp')) input.up = true;
      if (keys.has('ArrowDown')) input.down = true;
    }
    if (input.sneak) input.down = true;
    Object.assign(prevKeyboard[i], input);
  });
  pendingKeyPresses.clear();
}

// --- Gamepad menu navigation (Nintendo layout: A = button 1, B = button 0) -----
// Stabile Slots aus controls.js (Teil A): [P1-Pad|null, P2-Pad|null].
// Trennt sich P1, wird P2 NICHT promoviert – Menü-Polling folgt den
// Slots statt filter(Boolean)-Indizes. Buttons/Stick-Richtungen, die
// seit einem Gerätewechsel/Capture gehalten werden (suppressed),
// ignoriert die Navigation bis zum Loslassen.
function readPads() {
  const raw = navigator.getGamepads ? [...navigator.getGamepads()] : [];
  try {
    controls.pollGamepads?.();
    const connected = controls.getConnectedGamepads?.();
    if (Array.isArray(connected)) {
      const bySlot = [null, null, null, null];
      for (const info of connected) {
        const pad = raw.find(p => p && p.index === info.index);
        if (pad && info.slot >= 0 && info.slot < 4) bySlot[info.slot] = pad;
      }
      return bySlot;
    }
  } catch { /* controls noch im Boot (Callback) oder API fehlt */ }
  const list = raw.filter(Boolean).slice(0, 2);
  return [list[0] || null, list[1] || null];
}
function suppressedTokens(slot) {
  try {
    return new Set(controls.getSuppressedPadButtons?.(slot) || []);
  } catch { return new Set(); }
}
function seedGamepad() {
  padPrevButtons = readPads().map(pad => pad
    ? new Set(pad.buttons.map((b, i) => b.pressed ? i : -1).filter(i => i >= 0))
    : new Set());
  while (padPrevButtons.length < 4) padPrevButtons.push(new Set());
  padDir = null;
}
function pollMenuGamepad(now) {
  if (editorOpen) { pollEditorGamepad(now); return; }
  if (!screen) return;
  const pads = readPads();
  let confirm = false, startBtn = false, back = false, dx = 0, dy = 0;
  const confirmSlots = [];
  pads.forEach((pad, slot) => {
    if (!pad) { padPrevButtons[slot] = new Set(); return; }
    const sup = suppressedTokens(slot);
    const active = i => !!pad.buttons[i]?.pressed && !sup.has(i);
    if (pad.buttons.some((b, i) => (b.pressed || b.value > 0.3) && !sup.has(i)) ||
        pad.axes.some(a => Math.abs(a) > 0.35)) {
      controls.noteGamepadActivity?.(slot);
    }
    // Bestätigen/Zurück pro Controller-Typ: Switch A(1)/B(0),
    // Xbox A(0)/B(1), PS Kreuz(0)/Kreis(1).
    const typeInfo = controls.getControllerTypeInfo?.(slot);
    const confirmBtn = typeInfo?.confirmButton ?? 1;
    const backBtn = typeInfo?.backButton ?? 0;
    pad.buttons.forEach((btn, i) => {
      if (active(i) && !padPrevButtons[slot].has(i)) {
        if (i === confirmBtn) { confirm = true; confirmSlots.push(slot); }
        if (i === 9) startBtn = true;                 // Plus / Start
        if (i === backBtn || i === 8) back = true;
      }
      if (btn.pressed) padPrevButtons[slot].add(i);
      else padPrevButtons[slot].delete(i);
    });
    const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    if ((ax < -0.55 && !sup.has('axisLeft')) || active(14)) dx = -1;
    if ((ax > 0.55 && !sup.has('axisRight')) || active(15)) dx = 1;
    if ((ay < -0.55 && !sup.has('axisUp')) || active(12)) dy = -1;
    if ((ay > 0.55 && !sup.has('axisDown')) || active(13)) dy = 1;
  });
  if (screen === 'title') {
    if (confirm || startBtn) { ensureAudio(); playCue('menuSelect'); showScreen('main'); }
    return;
  }
  if (screen === 'result') {
    // Jeder Controller bestaetigt seinen eigenen Spieler (V14).
    for (const slot of confirmSlots) confirmResultPad(slot);
    if (startBtn && !confirmSlots.length) confirmResultPad(0);
    return;
  }
  if (back) {
    // V12.7: B verlässt die Warteschlange, wenn das Ladebanner steht.
    if (queueActive() &&
        (!$('onlineLoading')?.classList.contains('hidden') ||
         onlineState.pendingStart)) leaveQueue();
    else goBack(); // Charakterwahl: B deselektiert zuerst
    return;
  }
  if (difficultyOpen && (confirm || startBtn)) {
    // A bestaetigt die fokussierte Stufe, Start die Vorschau-Stufe.
    if (startBtn && !confirm) confirmDifficulty();
    else activateFocused();
    return;
  }
  if (screen === 'character' && chosen[0] && chosen[1] && (confirm || startBtn)) {
    // „Start Game?“: A oder Start-Taste startet.
    ensureAudio(); playCue('menuSelect'); onStartBar();
    return;
  }
  if (confirm || startBtn) { activateFocused(); return; }
  const dir = dx || dy ? `${dx},${dy}` : null;
  if (dir && (dir !== padDir || now >= padDirNextAt)) {
    moveFocus(dx, dy);
    padDirNextAt = now + (dir !== padDir ? 380 : 140);
  }
  padDir = dir;
}


// --- Editor per Controller/Tastatur (V8.2) -----------------------------------
// Der Editor selbst (Layout-Canvas + Mapping) kommt aus controls.js; die
// Navigation darüber liegt hier in der Shell: Kreuz/Stick bewegt den
// sichtbaren Fokus durch Layout-Elemente, Slider, Presets, Mapping-Zellen
// (Button + Mehrfach-Kästchen + rotes ✕) und Reset-Buttons. A (Nintendo-
// Position, Button 1) aktiviert beim LOSLASSEN, damit der Capture-Modus
// von controls.js nicht sofort das noch gehaltene A als neue Belegung
// frisst. B (Button 0) geht zurück bzw. schließt. Menü-Buttons sind fest
// verdrahtet und unabhängig vom Spiel-Mapping: Wer z. B. A im Spiel auf
// „Item“ legt, bestätigt im Menü/Editor trotzdem mit A (Hinweis-Toast
// nach dem Belegen). Während eines Captures pausiert die Navigation
// komplett; danach geht es erst weiter, wenn alle Buttons losgelassen
// sind (kein Durchschlagen der Capture-Eingabe in die Navigation).
const editorFocus = {
  list: [], index: 0, moving: false, pendingActivate: null,
  waitNeutral: false, prevCapture: null
};
function editorCaptureKind() {
  // Echte API aus controls.js (Teil A); Status-Text nur als Fallback.
  try {
    if (controls.isCapturing?.()) {
      return controls.getCaptureState?.().kind || 'pad';
    }
    if (typeof controls.isCapturing === 'function') return null;
  } catch { /* Fallback unten */ }
  const t = editorPanel.querySelector('#edStatus')?.textContent || '';
  if (t.startsWith('Drücke jetzt den Controller') ||
      t.startsWith('Verbinde den Controller') ||
      t.startsWith('Controller verbunden')) return 'pad';
  if (t.startsWith('Tippe jetzt')) return 'touch';
  if (t.startsWith('Drücke jetzt die Taste')) return 'key';
  return null;
}
function editorFocusKey(el) {
  return [el.tagName, el.className, el.id || '', el.dataset?.id || '',
    el.dataset?.mappingKind || '', el.dataset?.mappingAction || '',
    el.dataset?.mappingControl || '',
    el.getAttribute?.('aria-label') || '', el.textContent || ''].join('|');
}
// V9: touch mapping is locked for controller + keyboard navigation
// (marked .mapping-locked in controls.js); pad/key mapping stays
// operable via controller. Touch/pointer may operate everything.
function isLockedEditorControl(el, via = 'pad') {
  const kind = el?.dataset?.mappingKind;
  return !!kind && !mappingEditableVia(kind, via);
}
function editorAncestor(el, cls) {
  let node = el;
  while (node) {
    if (node.classList?.contains?.(cls)) return node;
    node = node.parentElement || node.parentNode || null;
  }
  return null;
}
// V13.1: display:none filtern (Element UND Vorfahren) – syncInputKind
// versteckt Mapping-Spalten/Zeilen per Inline-Style, der Fokus landete
// sonst auf unsichtbaren Controls.
function isVisibleEditorEl(el) {
  let node = el;
  while (node && node !== editorPanel) {
    if (node.classList?.contains?.('hidden')) return false;
    if (node.style?.display === 'none') return false;
    node = node.parentElement || node.parentNode || null;
  }
  try {
    const cs = typeof window !== 'undefined' &&
      typeof window.getComputedStyle === 'function'
      ? window.getComputedStyle(el) : null;
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
  } catch { /* Fake-DOM/alt: Inline-Check oben reicht */ }
  return true;
}
function collectEditorFocusables() {
  const prev = editorFocus.list[editorFocus.index];
  const prevKey = prev ? editorFocusKey(prev) : null;
  const prevIndex = editorFocus.index;
  editorFocus.list = [...editorPanel.querySelectorAll('button, input, .editor-item')]
    .filter(el => !el.disabled &&
      // Ausnahme: gesperrte Touch-Mapping-Controls bleiben per Touch
      // fokussierbar (Sperr-Hinweis, V9); Pad/Tastatur überspringen
      // sie in moveEditorFocus (locked + unsichtbar).
      (isVisibleEditorEl(el) || isLockedEditorControl(el, 'pad') || el.classList?.contains?.('editor-item') || el.dataset?.mappingKind));
  let idx = prevKey
    ? editorFocus.list.findIndex(el => editorFocusKey(el) === prevKey) : -1;
  if (idx < 0) idx = Math.min(prevIndex, Math.max(0, editorFocus.list.length - 1));
  editorFocus.index = Math.max(0, idx);
  paintEditorFocus();
}
let lastEditorFocusRow = null;
let lastEditorFocusCell = null;
function paintEditorFocus() {
  // Immer sichtbarer Fokus (Rahmen/Glow/Scale via Paket B), egal ob
  // Touch, Controller oder Tastatur zuletzt benutzt wurde: Klassen
  // bleiben stehen, bis der Fokus wirklich weiterwandert.
  editorFocus.list.forEach((el, i) => {
    const on = i === editorFocus.index;
    el.classList.toggle('pad-focused', on);
    el.classList.toggle('editor-focus', on);
    el.classList.toggle('is-focused', on);
    el.classList.toggle('pad-moving', on && editorFocus.moving);
    if (on) {
      el.style.setProperty?.('--focus-color', FOCUS_COLOR);
      el.style.outline = 'none';
    }
  });
  const el = editorFocus.list[editorFocus.index];
  const row = el ? editorAncestor(el, 'mapping-row') : null;
  const cell = el ? editorAncestor(el, 'mapping-cell') : null;
  if (lastEditorFocusRow && lastEditorFocusRow !== row) {
    lastEditorFocusRow.classList.remove('focus-row', 'mapping-row--focused');
  }
  if (lastEditorFocusCell && lastEditorFocusCell !== cell) {
    lastEditorFocusCell.classList.remove('focus-cell', 'mapping-cell--focused');
  }
  if (row) row.classList.add('focus-row', 'mapping-row--focused');
  if (cell) cell.classList.add('focus-cell', 'mapping-cell--focused');
  lastEditorFocusRow = row;
  lastEditorFocusCell = cell;
  if (el && typeof el.scrollIntoView === 'function') {
    try { el.scrollIntoView({ block: 'nearest' }); } catch { /* alt */ }
  }
}
function refreshEditorFocus() {
  const cur = editorFocus.list[editorFocus.index];
  if (!cur || cur.disabled || !isVisibleEditorEl(cur) ||
      (typeof editorPanel.contains === 'function' && !editorPanel.contains(cur))) {
    collectEditorFocusables();
  }
}
function moveEditorFocus(delta, via = 'pad') {
  const n = editorFocus.list.length;
  if (!n || !delta) return;
  // Locked touch-mapping controls are skipped by pad/keyboard
  // navigation (they stay marked in the table with the lock hint);
  // if focus currently sits on one (after touch use), the next move
  // leaves it towards the next operable control.
  const step = delta > 0 ? 1 : -1;
  let remaining = Math.abs(delta);
  let idx = editorFocus.index;
  for (let guard = 0; guard < n * (remaining + 1); guard++) {
    idx = ((idx + step) % n + n) % n;
    if (isLockedEditorControl(editorFocus.list[idx], via)) continue;
    if (!isVisibleEditorEl(editorFocus.list[idx]) && !editorFocus.list[idx].classList?.contains?.('editor-item') && !editorFocus.list[idx].dataset?.mappingKind) continue;
    remaining--;
    if (remaining <= 0) break;
  }
  editorFocus.index = idx;
  paintEditorFocus();
  playCue('menuMove');
}
function editorItemPos(el) {
  const layout = controls.settings.layout;
  return el.dataset.id === 'pad' ? layout.pad : layout.buttons[el.dataset.id];
}
function moveEditorItem(el, dx, dy) {
  const pos = editorItemPos(el);
  if (!pos) return;
  pos.x = Math.min(97, Math.max(3, pos.x + dx * 2));
  pos.y = Math.min(95, Math.max(5, pos.y + dy * 2));
  el.style.left = pos.x + '%';
  el.style.top = pos.y + '%';
  controls.applyLayout(); // wirkt sofort im Spiel-Layout
}
// controls.js exponiert kein save(); ein unveränderter Slider-Input löst
// dort save() aus und persistiert damit auch die per Pad bewegte Position.
function persistEditorSettings() {
  const slider = editorPanel.querySelector('#edOpacity');
  if (slider && typeof slider.dispatchEvent === 'function') {
    try { slider.dispatchEvent(new Event('input')); } catch { /* ignore */ }
  }
}
function adjustEditorSlider(el, dir) {
  const step = Number(el.step) || 0.05;
  const min = Number(el.min), max = Number(el.max);
  let v = (Number(el.value) || 0) + dir * step;
  if (Number.isFinite(min)) v = Math.max(min, v);
  if (Number.isFinite(max)) v = Math.min(max, v);
  el.value = String(Math.round(v * 1000) / 1000);
  try { el.dispatchEvent(new Event('input')); } catch { /* ignore */ }
  playCue('menuMove');
}
function activateEditorFocused(via = 'pad') {
  refreshEditorFocus();
  const el = editorFocus.list[editorFocus.index];
  if (!el) return;
  ensureAudio();
  if (isLockedEditorControl(el, via)) {
    playCue('menuBack');
    paintEditorFocus();
    showToast('🔒 Touch-Mapping ist für Controller und Tastatur gesperrt – ' +
      'bitte per Touch ändern. Controller-/Tastatur-Mapping geht mit dem Controller.', 3600);
    return;
  }
  if (el.classList.contains('editor-item')) {
    editorFocus.moving = !editorFocus.moving;
    if (!editorFocus.moving) persistEditorSettings();
    paintEditorFocus();
    showToast(editorFocus.moving
      ? 'Bewegen: Kreuz/Stick verschiebt das Element, Bestätigen/Zurück beendet.'
      : 'Position gespeichert.', 2400);
    playCue('menuSelect');
    return;
  }
  if (el.tagName === 'INPUT' && el.type === 'range') {
    showToast('Regler: ◀ ▶ stellt den Wert ein.', 2000);
    return;
  }
  playCue('menuSelect');
  el.click(); // Button, Mehrfach-Kästchen, ✕, Reset, Fertig, Mapping-Capture
  if (editorOpen) {
    collectEditorFocusables();
    if (editorCaptureKind()) editorFocus.waitNeutral = true;
  }
}
function closeEditorViaNav() {
  editorPanel.querySelector('.editor-close')?.click();
}
function editorBack() {
  if (editorFocus.moving) {
    editorFocus.moving = false;
    persistEditorSettings();
    paintEditorFocus();
    showToast('Position gespeichert.', 1800);
    return;
  }
  closeEditorViaNav();
}
function handleEditorKey(e) {
  const capture = editorCaptureKind();
  if (capture === 'key') return; // controls.js fängt die Taste selbst ab
  if (e.code === 'Escape') {
    if (capture === 'touch') {
      controls.cancelCapture?.('cancel');
      showToast('Touch-Belegung abgebrochen.', 2200);
    } else editorBack();
    return;
  }
  if (capture) return; // Navigation pausiert während Capture
  refreshEditorFocus();
  const el = editorFocus.list[editorFocus.index];
  const dir = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
    ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }[e.code];
  if (dir) {
    e.preventDefault();
    if (editorFocus.moving && el?.classList.contains('editor-item')) {
      moveEditorItem(el, dir[0], dir[1]);
    } else if (el?.tagName === 'INPUT' && el.type === 'range' && dir[0] !== 0) {
      adjustEditorSlider(el, dir[0]);
    } else moveEditorFocus(dir[0] + dir[1], 'keyboard');
  } else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
    e.preventDefault();
    activateEditorFocused('keyboard');
  }
}
function pollEditorGamepad(now) {
  const pads = readPads(); // [P1-Slot, P2-Slot], stabil
  const suppressed = [suppressedTokens(0), suppressedTokens(1)];
  pads.forEach((pad, slot) => {
    if (!pad) return;
    if (pad.buttons.some((b, i) => (b.pressed || b.value > 0.3) &&
          !suppressed[slot].has(i)) ||
        pad.axes.some(a => Math.abs(a) > 0.35)) {
      controls.noteGamepadActivity?.(slot);
    }
  });
  // Für Edges zählen nur nicht-suppressed Buttons; gehaltene Capture-/
  // Wechsel-Buttons feuern erst nach Loslassen + frischem Druck.
  const pressedNow = pads.map((pad, slot) => pad
    ? new Set(pad.buttons.map((b, i) =>
        b.pressed && !suppressed[slot].has(i) ? i : -1).filter(i => i >= 0))
    : new Set());
  const heldNow = pads.map(pad => pad
    ? new Set(pad.buttons.map((b, i) => b.pressed ? i : -1).filter(i => i >= 0))
    : new Set());
  const edge = idx => pressedNow.some((set, slot) =>
    set.has(idx) && !padPrevButtons[slot]?.has(idx));
  // V13.1: Bestätigen/Zurück pro Controller-Typ statt hart Switch:
  // Switch A(1)/B(0), Xbox A(0)/B(1), PS Kreuz(0)/Kreis(1) – wie in
  // pollMenuGamepad. Plus/Menu/Options (9) + Minus/View/Create (8)
  // liegen auf allen Typen gleich.
  const typeBtn = slot => {
    const info = controls.getControllerTypeInfo?.(slot);
    return { confirm: info?.confirmButton ?? 1, back: info?.backButton ?? 0 };
  };
  const edgeKind = kind => pressedNow.some((set, slot) => {
    const idx = typeBtn(slot)[kind];
    return set.has(idx) && !padPrevButtons[slot]?.has(idx);
  });
  const capture = editorCaptureKind();
  if (capture) {
    // Capture frisst die Eingabe; Navigation steht still. Zurück bricht
    // nur Touch-/Tasten-Capture ab (beim Controller-Capture ist der
    // Button eine legitime neue Belegung, controls.js übernimmt ihn).
    if (edgeKind('back') && (capture === 'touch' || capture === 'key')) {
      controls.cancelCapture?.('cancel');
      showToast('Belegung abgebrochen.', 2200);
    }
    editorFocus.waitNeutral = true;
    editorFocus.prevCapture = capture;
    padPrevButtons = heldNow;
    while (padPrevButtons.length < 4) padPrevButtons.push(new Set());
    padDir = null;
    return;
  }
  if (editorFocus.prevCapture) {
    editorFocus.prevCapture = null;
    seedGamepad(); // Capture-Button darf nichts nachfeuern
    collectEditorFocusables(); // Mapping wurde neu gerendert
  }
  const anyPressed = heldNow.some(set => set.size > 0) ||
    pads.some(pad => pad && pad.axes.some(a => Math.abs(a) > 0.35));
  if (editorFocus.waitNeutral) {
    if (anyPressed) {
      padPrevButtons = heldNow;
      while (padPrevButtons.length < 4) padPrevButtons.push(new Set());
      padDir = null;
      return;
    }
    editorFocus.waitNeutral = false;
  }
  refreshEditorFocus();
  const confirmHeld = pressedNow.some((set, slot) =>
    set.has(typeBtn(slot).confirm) || set.has(9));
  if (editorFocus.pendingActivate && !confirmHeld) {
    editorFocus.pendingActivate = null;
    padPrevButtons = heldNow;
    while (padPrevButtons.length < 4) padPrevButtons.push(new Set());
    activateEditorFocused('pad');
    return;
  }
  if (edgeKind('back') || edge(8)) { // Zurück (typabhängig) / Minus
    editorFocus.pendingActivate = null;
    padPrevButtons = heldNow;
    while (padPrevButtons.length < 4) padPrevButtons.push(new Set());
    playCue('menuBack');
    editorBack();
    return;
  }
  if (edgeKind('confirm') || edge(9)) editorFocus.pendingActivate = true;
  if (edge(4)) moveEditorFocus(-8, 'pad'); // L springt eine Gruppe zurück
  if (edge(5)) moveEditorFocus(8, 'pad');  // R springt eine Gruppe vor
  let dx = 0, dy = 0;
  pads.forEach((pad, slot) => {
    if (!pad) return;
    const sup = suppressed[slot];
    const active = i => !!pad.buttons[i]?.pressed && !sup.has(i);
    const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    if ((ax < -0.55 && !sup.has('axisLeft')) || active(14)) dx = -1;
    if ((ax > 0.55 && !sup.has('axisRight')) || active(15)) dx = 1;
    if ((ay < -0.55 && !sup.has('axisUp')) || active(12)) dy = -1;
    if ((ay > 0.55 && !sup.has('axisDown')) || active(13)) dy = 1;
  });
  const dirKey = dx || dy ? `${dx},${dy}` : null;
  if (dirKey && (dirKey !== padDir || now >= padDirNextAt)) {
    const el = editorFocus.list[editorFocus.index];
    if (editorFocus.moving && el?.classList.contains('editor-item')) {
      moveEditorItem(el, dx, dy);
    } else if (el?.tagName === 'INPUT' && el.type === 'range' && dx !== 0 && dy === 0) {
      adjustEditorSlider(el, dx);
    } else {
      moveEditorFocus(dx + dy, 'pad');
    }
    padDirNextAt = now + (dirKey !== padDir ? 340 : 150);
  }
  padDir = dirKey;
  padPrevButtons = heldNow;
  while (padPrevButtons.length < 4) padPrevButtons.push(new Set());
}


// --- Canvas fit: fills the whole phone screen (V8) --------------------------
// Internal resolution keeps world height 720; wider screens (19.5:9)
// show more world horizontally instead of bars. Portrait shows more
// height. Safe areas are handled by HUD/touch layout padding.
function fitCanvas() {
  const rect = stage.getBoundingClientRect();
  const w = Math.max(320, rect.width || window.innerWidth || 1280);
  const h = Math.max(320, rect.height || window.innerHeight || 720);
  // V14: scharfe interne Aufloesung je Plattform/DPR (Desktop bis 2x,
  // schwache Androids gedeckelt), adaptiv unter Frame-Druck reduziert.
  const { vw, vh } = renderSize(w, h, platform,
    window.devicePixelRatio || 1, adaptiveScaler.step);
  // V12.2: iOS visualViewport resize (URL bar) fired constantly and
  // resetting canvas.width = full clear + rebuild = Standbild.
  const cur = renderer.viewport?.();
  if (renderer.setViewport && (!cur || cur.w !== vw || cur.h !== vh)) {
    renderer.setViewport(vw, vh);
  }
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  if (match?.options) {
    match.options.viewW = vw * 720 / vh;
    match.options.viewH = 720;
  }
  controls.applyLayout();
  if (difficultyOpen && focus.cols !== difficultyCols()) {
    setFocusables(focusablesFor('character'), colsFor('character'), focus.index);
  }
}
let fitTimer = 0;
function scheduleFitCanvas() {
  clearTimeout(fitTimer);
  fitTimer = setTimeout(fitCanvas, 40);
  setTimeout(fitCanvas, 320); // Viewport nach Drehen/Vollbild nachziehen
}
window.addEventListener('resize', scheduleFitCanvas);
window.addEventListener('orientationchange', scheduleFitCanvas);
window.visualViewport?.addEventListener?.('resize', scheduleFitCanvas);


// --- Lobby-Liste (V10.2) -----------------------------------------------------
// Temporäre Registrierung statt Repo-Datei: Der Host meldet seine Lobby
// bei einem Directory-Peer an (bekannte Peer-ID, kostenloses PeerJS).
// Heartbeat hält den Eintrag am Leben; schließt der Host oder bleibt der
// Heartbeat aus, läuft der Eintrag automatisch ab. KEINE GitHub-Daten im
// Spiel (jeder könnte sonst das Repo ändern). Beitreten per Code geht
// immer, auch wenn kein Directory erreichbar ist.
const lobbyState = {
  visibility: (() => { try { const v = JSON.parse(localStorage.getItem('sprite-n-run-online-options') || '{}').visibility; return ['public','private','code','friends'].includes(v) ? v : 'public'; } catch { return 'public'; } })(),
  directory: null, directoryMode: null,
  lobbies: [], friends: lobbyLib.loadFriends(localStorage),
  friendsOnly: false, publishedCode: '',
  filtersBuilt: false, presence: [],
  identity: lobbyLib.loadPlayerIdentity?.(localStorage) || null
};
function lobbyVisibilityLabel(v) {
  return lobbyLib.LOBBY_VISIBILITIES?.find(x => x.id === v)?.label ||
    { public: 'Öffentlich', private: 'Privat (Einladung)', code: 'Nur per Code',
      friends: 'Nur Freunde' }[v] || v;
}
function itemPresetOf() {
  // V13.1: gegen die echte Item-Liste prüfen (5 Items). Vorher
  // verlangte 'keine' >= 8 ausgeschaltete Items und 'klassiker'
  // wurde nie erkannt – beides war in der Lobby nicht filterbar.
  const items = config.ROULETTE_ITEMS || [];
  if (!items.length) return 'alle';
  const rule = item => selection.itemRules?.[item] || 'both';
  if (items.every(item => rule(item) === 'both')) return 'alle';
  if (items.every(item => rule(item) === 'off')) return 'keine';
  if (items.every(item => CLASSIC_ITEMS.includes(item)
        ? rule(item) === 'both' : rule(item) === 'off')) return 'klassiker';
  return 'custom';
}
function ownLobby() {
  return {
    code: onlineState.code, hostName: profile.name,
    mapId: selection.course, starsToWin: selection.starsToWin,
    lives: selection.lives, roundsToWin: selection.roundsToWin,
    itemPreset: itemPresetOf(), players: 1, maxPlayers: 2,
    visibility: lobbyState.visibility,
    characterId: selection.characters[0],
    hostFriendCode: lobbyState.identity?.friendCode || '',
    level: profileLib.levelFor(profile).level
  };
}
function ensureDirectory() {
  if (lobbyState.directory) return lobbyState.directory;
  try {
    // V12.3: Default-Factory nutzt den CDN-Loader. Vorher stand hier
    // `new window.Peer(id)` – war PeerJS noch nicht geladen, blieb die
    // Lobby-Liste für immer offline.
    lobbyState.directory = lobbyLib.createLobbyDirectory({});
    lobbyState.directory.onList?.(list => {
      lobbyState.lobbies = list || [];
      if (screen === 'lobby') renderLobbyList();
    });
    lobbyState.directory.setBlockedCodes?.(
      lobbyState.friends.filter(f => f.status === 'blocked').map(f => f.code));
    lobbyState.directory.onPresence?.(list => {
      lobbyState.presence = list || [];
      if (screen === 'lobby') renderFriends();
    });
    lobbyState.directory.onFriendRequest?.(req => {
      if (!req?.from?.friendCode) return;
      if (lobbyLib.isBlocked?.(lobbyState.friends, req.from.friendCode)) return;
      lobbyState.friends = lobbyLib.addFriend(lobbyState.friends, {
        name: req.from.name, code: req.from.friendCode,
        playerId: req.from.playerId, level: req.from.level,
        characterId: req.from.characterId, status: 'pending-in' });
      lobbyLib.saveFriends(localStorage, lobbyState.friends);
      showToast(`⭐ Freundschaftsanfrage von ${req.from.name}! In der Lobby-Liste annehmen.`, 5000);
      playCue('powerup');
      if (screen === 'lobby') renderFriends();
    });
    lobbyState.directory.onFriendResponse?.(res => {
      if (!res?.from?.friendCode) return;
      lobbyState.friends = lobbyLib.setFriendStatus?.(lobbyState.friends,
        res.from.friendCode, res.accepted ? 'friend' : 'blocked') || lobbyState.friends;
      if (!res.accepted) { // abgelehnt: Eintrag entfernen statt blockieren
        lobbyState.friends = lobbyLib.removeFriend(lobbyState.friends, res.from.friendCode);
      }
      lobbyLib.saveFriends(localStorage, lobbyState.friends);
      showToast(res.accepted
        ? `⭐ ${res.from.name} hat deine Anfrage angenommen!`
        : `${res.from.name} hat die Anfrage abgelehnt.`, 4000);
      if (screen === 'lobby') renderFriends();
    });
    lobbyState.directory.onFriendInvite?.(inv => {
      if (!inv?.from?.friendCode || !inv.lobbyCode) return;
      if (lobbyLib.isBlocked?.(lobbyState.friends, inv.from.friendCode)) return;
      showToast(`🎮 ${inv.from.name} lädt dich ein! Code ${inv.lobbyCode} – in der Lobby-Liste beitreten.`, 6000);
      playCue('powerup');
      $('onlineJoinCode').value = inv.lobbyCode;
    });
    if (lobbyState.identity) {
      lobbyState.directory.registerPresence?.({
        friendCode: lobbyState.identity.friendCode, name: profile.name,
        level: profileLib.levelFor(profile).level,
        characterId: selection.characters[0] });
    }
    lobbyState.directory.start()
      .then(mode => { lobbyState.directoryMode = mode; if (screen === 'lobby') refreshLobby(); })
      .catch(() => { lobbyState.directoryMode = 'offline'; });
  } catch { lobbyState.directoryMode = 'offline'; }
  return lobbyState.directory;
}
function publishLobby() {
  if (!onlineState.code || !onlineState.isHost) return;
  if (lobbyState.visibility === 'private' || lobbyState.visibility === 'code') return;
  const dir = ensureDirectory();
  try {
    dir?.publish?.(ownLobby());
    lobbyState.publishedCode = onlineState.code;
  } catch { /* Liste optional, Code geht immer */ }
}
function unpublishLobby() {
  if (!lobbyState.publishedCode) return;
  try { lobbyState.directory?.unpublish?.(lobbyState.publishedCode); } catch { /* ignore */ }
  lobbyState.publishedCode = '';
}
function lobbyFilters() {
  const num = id => { const v = $(id).value; return v === 'any' ? 'any' : Number(v); };
  return {
    mapId: $('lobbyFilterMap').value,
    starsToWin: num('lobbyFilterStars'),
    lives: $('lobbyFilterLives').value === 'any' ? 'any'
      : $('lobbyFilterLives').value === 'Infinity' ? 'Infinity'
      : Number($('lobbyFilterLives').value),
    roundsToWin: num('lobbyFilterRounds'),
    itemPreset: $('lobbyFilterItems').value,
    friendsOnly: lobbyState.friendsOnly,
    friendCodes: lobbyLib.friendCodesOf?.(lobbyState.friends) || lobbyState.friends.map(f => f.code)
  };
}
function buildLobbyFilters() {
  if (lobbyState.filtersBuilt) return;
  lobbyState.filtersBuilt = true;
  const mapSel = $('lobbyFilterMap');
  for (const c of COURSES) {
    const o = document.createElement('option');
    o.value = c.id; o.textContent = c.name; mapSel.appendChild(o);
  }
  const fill = (id, values) => {
    const sel = $(id);
    for (const v of values) {
      const o = document.createElement('option');
      o.value = String(v); o.textContent = v === 'Infinity' ? '∞' : String(v);
      sel.appendChild(o);
    }
  };
  fill('lobbyFilterStars', [3, 5, 7, 10, 15, 20]);
  fill('lobbyFilterLives', [1, 3, 5, 10, 'Infinity']);
  fill('lobbyFilterRounds', [1, 2, 3, 5]);
}
function lobbyCourseName(id) { return COURSES.find(c => c.id === id)?.name || id; }
function renderLobbyList() {
  const box = $('lobbyList');
  box.innerHTML = '';
  const list = lobbyLib.filterLobbies(lobbyState.lobbies, lobbyFilters());
  if (!list.length) {
    const d = document.createElement('div');
    d.className = 'lobby-empty';
    d.textContent = lobbyState.directoryMode === 'offline'
      ? 'Lobby-Liste gerade nicht erreichbar – Beitreten per Code geht trotzdem.'
      : 'Keine offene Lobby passt zu den Filtern. Erstelle selbst eine!';
    box.appendChild(d);
  }
  for (const lob of list) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'menu-item menu-bar lobby-entry';
    b.dataset.code = lob.code;
    const hero = characterById(lob.characterId);
    const friend = lobbyState.friends.some(f => f.code === lob.hostFriendCode);
    const own = onlineState.isHost && onlineState.code && lob.code === onlineState.code;
    const main = document.createElement('span');
    main.textContent = `${own ? '🏠 Dein Raum · ' : friend ? '⭐ ' : ''}${lob.hostName} · Level ${lob.level} · ${hero?.name || ''}`;
    const meta = document.createElement('span');
    meta.className = 'lobby-meta';
    meta.textContent = `${lobbyCourseName(lob.mapId)} · 🔥 ${lob.starsToWin} Sprites · ` +
      `❤️ ${lob.lives === 'Infinity' ? '∞' : lob.lives} Leben · 🏁 ${lob.roundsToWin} Runden · ` +
      `Items: ${lob.itemPreset} · ${lob.players}/${lob.maxPlayers} Spieler · ` +
      lobbyVisibilityLabel(lob.visibility);
    main.appendChild(meta);
    const join = document.createElement('span');
    join.textContent = own ? 'Wartet …' : 'Beitreten ▶';
    b.appendChild(main); b.appendChild(join);
    b.addEventListener('click', () => { if (own) { showToast('Das ist dein eigener Raum – warte auf deinen Mitspieler!', 3000); return; } joinLobbyByCode(lob.code); });
    wireHover(b);
    box.appendChild(b);
  }
  renderFriends();
  if (screen === 'lobby') {
    setFocusables(focusablesFor('lobby'), 1,
      Math.min(focus.index, Math.max(0, focusablesFor('lobby').length - 1)));
  }
}
function myIdentityCard() {
  return { name: profile.name, friendCode: lobbyState.identity?.friendCode || '',
    playerId: lobbyState.identity?.playerId || '',
    level: profileLib.levelFor(profile).level,
    characterId: selection.characters[0] };
}
function saveFriendsNow() {
  lobbyLib.saveFriends(localStorage, lobbyState.friends);
  lobbyState.directory?.setBlockedCodes?.(
    lobbyState.friends.filter(f => f.status === 'blocked').map(f => f.code));
}
function renderFriends() {
  const box = $('lobbyFriends');
  if ($('ownFriendCode') && lobbyState.identity) {
    $('ownFriendCode').textContent =
      lobbyLib.formatFriendCode?.(lobbyState.identity.friendCode) ||
      lobbyState.identity.friendCode;
  }
  box.innerHTML = '';
  const visible = lobbyState.friends.filter(f => f.status !== 'blocked');
  if (!visible.length) {
    const d = document.createElement('div');
    d.className = 'lobby-empty';
    d.textContent = 'Noch keine Freunde. Teile deinen Freundescode oder trage den Code eines Freundes ein.';
    box.appendChild(d);
    return;
  }
  for (const f of visible) {
    const row = document.createElement('div');
    row.className = 'lobby-entry menu-card';
    const label = document.createElement('span');
    const online = lobbyState.presence.some(pr => pr.friendCode === f.code);
    const lobbyOpen = lobbyState.lobbies.some(l =>
      l.hostFriendCode === f.code || l.code === f.code);
    const statusText = f.status === 'pending-in' ? ' · Anfrage erhalten!'
      : f.status === 'pending-out' ? ' · Anfrage gesendet …'
      : online ? ' · 🟢 online' : ' · ⚪ offline';
    label.textContent = `⭐ ${f.name}${f.level ? ` · Level ${f.level}` : ''}${statusText}` +
      (lobbyOpen ? ' · Lobby offen!' : '');
    row.appendChild(label);
    const mkBtn = (text, fn) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'menu-item menu-bar'; b.textContent = text;
      b.addEventListener('click', fn); wireHover(b); row.appendChild(b);
      return b;
    };
    if (f.status === 'pending-in') {
      mkBtn('✓ Annehmen', () => {
        lobbyState.friends = lobbyLib.setFriendStatus?.(lobbyState.friends, f.code, 'friend') || lobbyState.friends;
        saveFriendsNow();
        ensureDirectory()?.respondFriendRequest?.(f.code, myIdentityCard(), true);
        showToast(`⭐ ${f.name} ist jetzt dein Freund!`, 3000);
        renderFriends();
      });
      mkBtn('✕ Ablehnen', () => {
        lobbyState.friends = lobbyLib.removeFriend(lobbyState.friends, f.code);
        saveFriendsNow();
        ensureDirectory()?.respondFriendRequest?.(f.code, myIdentityCard(), false);
        renderFriends();
      });
    }
    if (f.status === 'friend' && onlineState.code && onlineState.isHost) {
      mkBtn('🎮 Einladen', async () => {
        const ok = await ensureDirectory()?.sendFriendInvite?.(
          f.code, myIdentityCard(), onlineState.code);
        showToast(ok ? `Einladung an ${f.name} gesendet!`
          : `${f.name} ist gerade nicht online – teile den Code ${onlineState.code}.`, 3600);
      });
    }
    mkBtn('🚫', () => {
      lobbyState.friends = lobbyLib.blockFriend?.(lobbyState.friends, f.code, f.name) ||
        lobbyLib.removeFriend(lobbyState.friends, f.code);
      saveFriendsNow(); renderFriends();
      showToast(`${f.name} blockiert – keine Anfragen/Einladungen mehr.`, 3200);
    });
    mkBtn('✕', () => {
      lobbyState.friends = lobbyLib.removeFriend(lobbyState.friends, f.code);
      saveFriendsNow(); renderFriends();
    });
    box.appendChild(row);
  }
}
function lobbyFocusEls() {
  return [$('lobbyFilterMap'), $('lobbyFilterStars'), $('lobbyFilterLives'),
    $('lobbyFilterRounds'), $('lobbyFilterItems'), $('lobbyFriendsOnly'),
    $('lobbyRefresh'),
    ...$('lobbyList').querySelectorAll('.lobby-entry'),
    ...$('lobbyFriends').querySelectorAll('button'),
    $('friendName'), $('friendCode'), $('friendAdd')];
}
function refreshLobby() {
  buildLobbyFilters();
  const dir = ensureDirectory();
  if (lobbyState.directoryMode === 'offline') {
    // V12.3: ein Fehlversuch darf die Liste nicht für immer töten.
    lobbyState.directoryMode = null;
    dir?.start?.().then(mode => {
      lobbyState.directoryMode = mode;
      if (screen === 'lobby') refreshLobby();
    }).catch(() => { lobbyState.directoryMode = 'offline'; });
  }
  $('lobbyFriendsOnly').textContent =
    `⭐ Nur Freunde: ${lobbyState.friendsOnly ? 'An' : 'Aus'}`;
  $('lobbyStatus').textContent = lobbyState.directoryMode === 'offline'
    ? 'Liste nicht erreichbar – per Code beitreten geht immer.'
    : 'Öffentliche Lobbys (temporär registriert, verschwinden beim Schließen).';
  renderLobbyList();
  lobbyState.directory?.requestPresence?.()
    .then(list => { if (Array.isArray(list)) { lobbyState.presence = list; renderFriends(); } })
    .catch(() => { /* offline ok */ });
  lobbyState.directory?.requestList?.()
    .then(list => { if (Array.isArray(list)) { lobbyState.lobbies = list; renderLobbyList(); } })
    .catch(() => { /* offline ok */ });
}
function joinLobbyByCode(code) {
  showScreen('online');
  $('onlineJoinCode').value = code;
  $('onlineJoin').click();
}
function refreshVisibilityButton() {
  $('lobbyVisibilityLabel').textContent =
    `👁️ Sichtbarkeit: ${lobbyVisibilityLabel(lobbyState.visibility)}`;
}


// --- Voice Chat (V12) ---------------------------------------------------------
// Mikrofon erst nach Antippen (Einwilligung), P2P-Audio über PeerJS-Call.
const voice = voiceLib.createVoiceChat({
  storage: localStorage,
  onState: () => refreshVoice(),
  onLevel: level => {
    const bar = $('voiceLevelBar');
    if (bar) bar.style.width = `${Math.round(Math.min(1, level) * 100)}%`;
  },
  // V13.3: voice.js besitzt das Remote-Audio-Element allein; ein zweites
  // Element hier spielte die Gegnerstimme doppelt/phasig.
  onRemoteStream: () => {}
});
let voicePttHeld = false;
// V13.1: PTT-Zustand aus dem lokalen Input übernehmen – lokal UND
// online (stepOnline), vorher nur im lokalen Zweig der Frame-Loop.
function updateVoicePtt(held) {
  if (!voice.getState().pushToTalk) return;
  const now = !!held;
  if (now !== voicePttHeld) { voicePttHeld = now; voice.setTalking(now); }
}
function refreshVoice() {
  const st = voice.getState();
  const status = $('voiceStatus');
  if (!status) return;
  status.textContent = st.state === 'on'
    ? (st.speaking ? '🟢 Du sprichst …' : '🎙️ Voice an – Gegner hört dich.')
    : st.state === 'muted' ? '🔇 Voice an, aber stumm.'
    : st.state === 'requesting' ? 'Mikrofon wird angefragt …'
    : st.state === 'error' ? `⚠️ ${st.error || 'Mikrofon nicht verfügbar.'}`
    : 'Aus. Mikrofon wird erst nach Antippen angefragt.';
  status.classList.toggle('voice-speaking', !!st.speaking);
  $('voiceToggle').textContent = st.state === 'off' || st.state === 'error'
    ? '🎙️ Voice an (Mikrofon erlauben)' : '🎙️ Voice aus';
  $('voiceMute').textContent = `🔇 Stumm: ${st.muted ? 'An' : 'Aus'}`;
  $('voicePtt').textContent =
    `🎤 Push-to-Talk: ${st.pushToTalk ? 'An (Taste im Mapping bindbar)' : 'Aus'}`;
  $('voiceHint').textContent =
    `${voiceLib.VOICE_PRIVACY_HINT} ${voiceLib.voiceHintForPlatform(platform.kind)}`;
  const volEl = $('voiceVolume');
  if (volEl && document.activeElement !== volEl) volEl.value = Math.round(st.volume * 100);
  const nameEl = nameEls[1 - onlineState.localIndex];
  if (nameEl) nameEl.classList.toggle('voice-speaking', !!st.remoteSpeaking);
}
async function refreshMicList() {
  const mics = await voice.listMicrophones();
  const sel = $('voiceMic');
  sel.innerHTML = '';
  for (const mic of mics) {
    const o = document.createElement('option');
    o.value = mic.deviceId; o.textContent = mic.label;
    sel.appendChild(o);
  }
  sel.value = [...sel.options].some(o => o.value === voice.getSelectedMicrophone()) ? voice.getSelectedMicrophone() : 'default';
}
function maybeStartVoiceCall() {
  const st = voice.getState();
  if (st.state !== 'on' && st.state !== 'muted') return;
  if (onlineState.connected) onlineSend({ type: 'voiceReady' });
  const session = onlineState.session;
  const peer = session?.peer?.();
  const remoteId = session?.remotePeerId?.();
  if (peer && remoteId && !onlineState.isHost) {
    voice.callPeer(peer, remoteId);
  }
}


// --- Foto-Modus V19: 3D-Modell komplett betrachten (Smash Camera) ---
const photoState = { idx: 1, yaw: .42, pitch: .16, roll: 0, dist: 5.9, fov: 30, // V62: Mittelpunkt-Fokus + Rand (V55: 5.4)
  panX: 0, panY: 0, pose: 'idle', bg: 'kulisse', raf: 0, renderer: null }; // V68: Kulisse rundum als Standard
// V68: Hintergrund = Panorama-Kulisse (Deco), die rundum steht,
// auch hinter der Kamera; Seiten ueberbrueckt, Loop ohne Flackern.
// 'none' bleibt transparent ohne Hintergrund.
const PHOTO_BGS = { none:null, kulisse:'flowers', studio:'cybercity', night:'night', sunset:'desert', grass:'flowers', white:'snow' };
function drawPhotoFrame(now) {
  if (screen !== 'photo') { photoState.raf = 0; return; }
  const cv = $('photo3d');
  if (!photoState.renderer) photoState.renderer = createModel3DRenderer(cv,{photo:true}); // V41 Foto: preserve+MSAA nur hier
  const c = CHARACTERS[photoState.idx % CHARACTERS.length];
  $('photoName').textContent = c.name + ' · 3D';
  const t = now / 1000;
  const phase = ['quick','heavy','heavyUp','dodge'].includes(photoState.pose) ? (t % 1.15) / 1.15 : 0;
  // V68: Panorama-Kulisse auf dem Canvas hinter dem 3D-Modell,
  // gleicher Orbit wie die Figur (Position/Skalierung fest).
  const bgCv = $('photoBg3d');
  if (bgCv) {
    const bgCtx = bgCv.getContext('2d');
    const deco = PHOTO_BGS[photoState.bg];
    if (deco) drawPhotoBackdrop(bgCtx, bgCv.width, bgCv.height, deco,
      photoState.yaw, photoState.pitch, photoState.roll);
    else bgCtx.clearRect(0, 0, bgCv.width, bgCv.height);
  }
  if (photoState.renderer) {
    photoState.renderer.drawPhoto(c.id, { anim: photoState.pose, phase, form: c.id === 'eduard' ? 2 : 0 }, t,
      { yaw: photoState.yaw, pitch: photoState.pitch, roll: photoState.roll,
        dist: photoState.dist, fov: photoState.fov, panX: photoState.panX, panY: photoState.panY,
        bg: null });
  } else {
    const g = cv.getContext('2d'); g.fillStyle = '#0d1220'; g.fillRect(0,0,cv.width,cv.height);
    g.fillStyle = '#fff'; g.font = '800 28px system-ui'; g.textAlign = 'center';
    g.fillText('WebGL nicht verfügbar – 3D-Foto-Modus braucht WebGL.', cv.width/2, cv.height/2);
  }
  photoState.raf = requestAnimationFrame(drawPhotoFrame);
}
function openPhoto() {
  showScreen('photo');
  if (!photoState.raf) photoState.raf = requestAnimationFrame(drawPhotoFrame);
}
function wirePhoto() {
  const cv = $('photo3d'); if (!cv || cv._wired) return; cv._wired = true;
  let drag = null; const pointers = new Map();
  let pinchCentroid = null, pinchAngle = null; // V64 Orbit-Kugel
  const clampPan = () => { photoState.panX = Math.max(-2.2, Math.min(2.2, photoState.panX));
    photoState.panY = Math.max(-2.2, Math.min(2.2, photoState.panY)); };
  cv.addEventListener('pointerdown', e => { pointers.set(e.pointerId, [e.clientX, e.clientY]);
    // V64: Wechsel 1->2 Finger ohne Sprung (Baselines neu setzen), damit
    // man erst den 3D-Winkel bestimmen und dann weiterfahren kann.
    if (pointers.size === 2) { cv._pinch = 0; pinchCentroid = null; pinchAngle = null; }
    drag = { x: e.clientX, y: e.clientY, shift: e.shiftKey }; cv.setPointerCapture?.(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) {
      // V64: Zwei Finger = Kamera wie um eine Kugel bewegen (alle
      // Achsen): Mittelpunkt ziehen = Yaw/Pitch, Finger-Twist = Roll,
      // Pinch-Abstand rein/raus = Zoom wie bisher, alles gleichzeitig.
      const pts = [...pointers.values()];
      const d = Math.hypot(pts[0][0]-pts[1][0], pts[0][1]-pts[1][1]);
      const centroid = [(pts[0][0]+pts[1][0])/2, (pts[0][1]+pts[1][1])/2];
      const angle = Math.atan2(pts[1][1]-pts[0][1], pts[1][0]-pts[0][0]);
      if (pinchCentroid) {
        const o = photoOrbitDelta(centroid[0]-pinchCentroid[0],
          centroid[1]-pinchCentroid[1],
          pinchAngle == null ? 0 : photoTwistDelta(pinchAngle, angle));
        photoState.yaw += o.yaw;
        photoState.pitch = Math.max(-1.35, Math.min(1.35, photoState.pitch + o.pitch));
        photoState.roll += o.roll;
        $('photoRoll').value = Math.max(-30, Math.min(30,
          Math.round(photoState.roll * 180 / Math.PI)));
      }
      pinchCentroid = centroid; pinchAngle = angle;
      if (cv._pinch) photoState.dist = Math.max(2.8, Math.min(9, photoState.dist * cv._pinch / d));
      cv._pinch = d; $('photoZoom').value = Math.round(photoState.dist * 10); return;
    }
    if (!drag) return;
    const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
    // V64: Ein Finger bewegt sich durch den Raum auf X/Y (Figur folgt
    // dem Finger). Shift+Maus bleibt als Desktop-Orbit-Alternative.
    if (drag.shift) { const o = photoOrbitDelta(dx, dy);
      photoState.yaw += o.yaw;
      photoState.pitch = Math.max(-1.35, Math.min(1.35, photoState.pitch + o.pitch)); }
    else { const [px, py] = photoPanDelta(dx, dy, photoState.dist,
        photoState.fov, cv.getBoundingClientRect().height);
      photoState.panX += px; photoState.panY += py; clampPan(); }
  });
  const end = e => { pointers.delete(e.pointerId);
    // V64: 2->1 Finger ohne Sprung: verbleibender Finger faehrt ab
    // seiner aktuellen Position als X/Y-Bewegung weiter (prev bleibt).
    if (pointers.size < 2) { cv._pinch = 0; pinchCentroid = null; pinchAngle = null; }
    if (!pointers.size) drag = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('wheel', e => { e.preventDefault();
    photoState.dist = Math.max(2.8, Math.min(9, photoState.dist + Math.sign(e.deltaY) * .3));
    $('photoZoom').value = Math.round(photoState.dist * 10); }, { passive: false });
  $('photoPrev').addEventListener('click', () => { photoState.idx = (photoState.idx + CHARACTERS.length - 1) % CHARACTERS.length; photoState.panX = 0; photoState.panY = 0; });
  $('photoNext').addEventListener('click', () => { photoState.idx = (photoState.idx + 1) % CHARACTERS.length; photoState.panX = 0; photoState.panY = 0; });
  $('photoPose').addEventListener('change', e => { photoState.pose = e.target.value; });
  $('photoBg').addEventListener('change', e => { photoState.bg = e.target.value; });
  $('photoZoom').addEventListener('input', e => { photoState.dist = Number(e.target.value) / 10; });
  $('photoRoll').addEventListener('input', e => { photoState.roll = Number(e.target.value) * Math.PI / 180; });
  $('photoFov').addEventListener('input', e => { photoState.fov = Number(e.target.value); });
  $('photoReset').addEventListener('click', () => { Object.assign(photoState,
    { yaw:.42, pitch:.16, roll:0, dist:5.9, fov:30, panX:0, panY:0 });
    $('photoZoom').value = 59; $('photoRoll').value = 0; $('photoFov').value = 30; });
  $('photoShot').addEventListener('click', () => {
    const c = CHARACTERS[photoState.idx % CHARACTERS.length];
    const a = document.createElement('a');
    a.download = 'sprite-n-run-3d-' + c.id + '.png';
    // V68: Kulisse + Figur zusammen speichern.
    const shot = document.createElement('canvas');
    shot.width = cv.width; shot.height = cv.height;
    const sg = shot.getContext('2d');
    const bgCv = $('photoBg3d');
    if (bgCv && PHOTO_BGS[photoState.bg]) sg.drawImage(bgCv, 0, 0);
    sg.drawImage(cv, 0, 0);
    a.href = shot.toDataURL('image/png'); a.click();
    showToast('📸 Foto gespeichert: ' + c.name, 2400);
  });
  $('photoBack').addEventListener('click', goBack);
  // V65: Scroll-Hinweis im Rahmen scrollt zum Menue darunter; der Rahmen
  // selbst ist per Wischen scrollbar (touch-action:pan-y im CSS), nur das
  // Canvas behaelt seine Foto-Gesten (touch-action:none).
  $('photoScrollCue')?.addEventListener('click', () => {
    $('photoControls')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
wirePhoto();

// --- V55 Foto-Modus im Spiel: Map pausiert, frei durch die 3D-Welt
// fliegen (Parallax-Layer geben die Tiefe), Fotos speichern.
// Hauptmenue-Foto-Modus bleibt unveraendert daneben bestehen.
const gamePhoto = { active:false, x:0, y:360, zoom:1, yaw:0, pitch:0, roll:0, padPrev:{}, keys:new Set() }; // V64 Orbit-Winkel
function enterGamePhoto() {
  if (!document.body.classList.contains('playing')) return;
  paused = true; // Simulation steht, Welt bleibt sichtbar
  const pl = match.players[0] || { x:0, y:360, w:48, h:72 };
  // V62: Figur-Mittelpunkt ist der Fokus (nicht Kamera-Mitte daneben).
  gamePhoto.x = pl.x + (pl.w||48)/2;
  gamePhoto.y = pl.y + (pl.h||72)/2;
  gamePhoto.zoom = 1; gamePhoto.yaw = 0; gamePhoto.pitch = 0; gamePhoto.roll = 0;
  gamePhoto.active = true; gamePhoto.padPrev = {};
  renderer.setPhotoCamera?.(gamePhoto);
  document.body.classList.add('game-photo');
  $('gamePhotoBar')?.classList.remove('hidden');
  showScreen(null);
  showToast('📷 Foto-Modus: 1 Finger: anvisierten Punkt X/Y · 2 Finger: Kamera nur auf der Kugeloberfläche um deinen Character bewegen (wie im Menü) · Pinch: Kugelradius/Zoom · Kulisse steht rundum und loopt · F = Foto', 3600); // V67
}
function exitGamePhoto(backToPause = true) {
  if (!gamePhoto.active) return;
  gamePhoto.active = false; gamePhoto.keys.clear();
  renderer.setPhotoCamera?.(null);
  document.body.classList.remove('game-photo');
  $('gamePhotoBar')?.classList.add('hidden');
  controls.releaseAllInputs?.('photo-exit'); controls.resetEdges?.(); keys.clear();
  if (backToPause) { paused = true; showScreen('pause'); }
}
function gamePhotoShot() {
  // Naechsten Frame ohne Foto-Leiste/HUD aufnehmen: 2D + 3D-Layer mergen.
  const bar = $('gamePhotoBar'); bar?.classList.add('hidden');
  requestAnimationFrame(() => {
    try {
      const src = $('game'), gl = $('game3d');
      const out = document.createElement('canvas');
      out.width = src.width; out.height = src.height;
      const g = out.getContext('2d');
      g.drawImage(src, 0, 0);
      if (gl) g.drawImage(gl, 0, 0, out.width, out.height);
      const a = document.createElement('a');
      a.download = 'sprite-n-run-foto-' + (match.course?.id || 'map') + '.png';
      a.href = out.toDataURL('image/png'); a.click();
      showToast('📸 Foto gespeichert', 2200);
    } catch { showToast('Foto konnte nicht gespeichert werden.', 2600); }
    if (gamePhoto.active) bar?.classList.remove('hidden');
  });
}
function updateGamePhoto(dt) {
  if (!gamePhoto.active) return;
  const speed = 900 / gamePhoto.zoom;
  let mx = 0, my = 0, mz = 0;
  const k = gamePhoto.keys;
  if (k.has('KeyA') || k.has('ArrowLeft')) mx -= 1;
  if (k.has('KeyD') || k.has('ArrowRight')) mx += 1;
  if (k.has('KeyW') || k.has('ArrowUp')) my -= 1;
  if (k.has('KeyS') || k.has('ArrowDown')) my += 1;
  if (k.has('KeyQ')) mz -= 1;
  if (k.has('KeyE')) mz += 1;
  // Controller: linker Stick fliegt, rechter Stick Y / Trigger zoomen,
  // A (0) = Foto, B (1) = zurueck.
  try {
    const pad = (navigator.getGamepads ? [...navigator.getGamepads()] : [])
      .find(p => p && p.connected !== false);
    if (pad) {
      const dz = v => Math.abs(v || 0) > .18 ? v : 0;
      mx += dz(pad.axes[0]); my += dz(pad.axes[1]);
      mz += -dz(pad.axes[3]);
      if (pad.buttons[7]?.pressed) mz += 1;
      if (pad.buttons[6]?.pressed) mz -= 1;
      const a = !!pad.buttons[0]?.pressed, b = !!pad.buttons[1]?.pressed;
      if (a && !gamePhoto.padPrev.a) gamePhotoShot();
      if (b && !gamePhoto.padPrev.b) { exitGamePhoto(true); return; }
      gamePhoto.padPrev = { a, b };
    }
  } catch { /* kein Pad */ }
  const w = match.course?.width || 3840;
  gamePhoto.x = ((gamePhoto.x + mx * speed * dt) % w + w) % w; // Map loopt
  gamePhoto.y = Math.max(-900, Math.min(900, gamePhoto.y + my * speed * dt));
  gamePhoto.zoom = Math.max(.35, Math.min(2.6,
    gamePhoto.zoom * Math.exp(mz * dt * 1.6)));
  renderer.setPhotoCamera?.(gamePhoto);
}
function wireGamePhoto() {
  const stage = $('stage'); if (!stage || stage._photoWired) return;
  stage._photoWired = true;
  const pointers = new Map(); let pinch = 0, pinchCentroid = null, pinchAngle = null; // V64
  stage.addEventListener('pointerdown', e => {
    if (!gamePhoto.active || e.target.closest?.('button')) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) { pinch = 0; pinchCentroid = null; pinchAngle = null; } // V64 kein Sprung
  });
  stage.addEventListener('pointermove', e => {
    if (!gamePhoto.active || !pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    const rect = stage.getBoundingClientRect();
    const scale = (rect.height / 720) * gamePhoto.zoom || 1;
    if (pointers.size === 2) {
      // V64: Zwei Finger = Kamera wie um eine Kugel um die Welt
      // bewegen (alle Achsen): Mittelpunkt = Yaw/Pitch, Twist = Roll,
      // Pinch-Abstand rein/raus = Zoom wie bisher. Danach faehrt ein
      // Finger im eingestellten Winkel durch den Raum weiter.
      const pts = [...pointers.values()];
      const d = Math.hypot(pts[0][0]-pts[1][0], pts[0][1]-pts[1][1]);
      const centroid = [(pts[0][0]+pts[1][0])/2, (pts[0][1]+pts[1][1])/2];
      const angle = Math.atan2(pts[1][1]-pts[0][1], pts[1][0]-pts[0][0]);
      if (pinchCentroid) {
        const o = photoOrbitDelta(centroid[0]-pinchCentroid[0],
          centroid[1]-pinchCentroid[1],
          pinchAngle == null ? 0 : photoTwistDelta(pinchAngle, angle));
        gamePhoto.yaw += o.yaw;
        gamePhoto.pitch = Math.max(-1.35, Math.min(1.35, gamePhoto.pitch + o.pitch));
        gamePhoto.roll += o.roll;
      }
      pinchCentroid = centroid; pinchAngle = angle;
      if (pinch) gamePhoto.zoom = Math.max(.35, Math.min(2.6,
        gamePhoto.zoom * d / pinch));
      pinch = d;
    } else {
      // V64: Ein Finger bewegt sich durch den Raum auf X/Y.
      gamePhoto.x -= (e.clientX - prev[0]) / scale;
      gamePhoto.y -= (e.clientY - prev[1]) / scale;
      const w = match.course?.width || 3840;
      gamePhoto.x = ((gamePhoto.x % w) + w) % w;
      gamePhoto.y = Math.max(-900, Math.min(900, gamePhoto.y));
    }
    renderer.setPhotoCamera?.(gamePhoto);
  });
  const end = e => { pointers.delete(e.pointerId); if (pointers.size < 2) { pinch = 0; pinchCentroid = null; pinchAngle = null; } }; // V64 2->1 ohne Sprung
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('wheel', e => {
    if (!gamePhoto.active) return;
    e.preventDefault();
    gamePhoto.zoom = Math.max(.35, Math.min(2.6,
      gamePhoto.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
    renderer.setPhotoCamera?.(gamePhoto);
  }, { passive:false });
  $('gamePhotoShot')?.addEventListener('click', gamePhotoShot);
  $('gamePhotoExit')?.addEventListener('click', () => exitGamePhoto(true));
}
wireGamePhoto();

// --- Buttons ---------------------------------------------------------------------
$('versusLocal').addEventListener('click', event => {
  if (screen !== 'main' && screen !== 'title') return;
  ensureAudio(); versus = 'local'; flow = true; showScreen('mode');
});
$('versusOnline').addEventListener('click', event => {
  if (screen !== 'main' && screen !== 'title') return;
  ensureAudio(); versus = 'online'; flow = true; showScreen('online');
});
$('profileButton').addEventListener('click', event => {
  if (screen === 'main' || screen === 'title') { ensureAudio(); showScreen('profile'); }
});
$('profileBack').addEventListener('click', goBack);
$('profileNameSave').addEventListener('click', saveProfileName);
$('photoButton').addEventListener('click', event => {
  if (screen === 'main' || screen === 'title') { ensureAudio(); openPhoto(); }
});
$('settingsButton').addEventListener('click', event => {
  if (screen === 'main' || screen === 'title') { ensureAudio(); showScreen('settings'); }
});
// --- V20.1: Mein Standard -------------------------------------------------
function refreshMyDefaultStatus() {
  const el = $('myDefaultStatus'); if (!el) return;
  const saved = settingsProfile.loadMyDefault(localStorage);
  el.textContent = saved
    ? '⭐ Dein Standard ist gespeichert. Zuletzt Ausgewähltes bleibt beim Start erhalten – Standard nur über „Auf meinen Standard zurücksetzen“.\n' + settingsProfile.snapshotSummary(saved)
    : 'Noch kein eigener Standard gespeichert. Stelle alles so ein, wie du es willst, und tippe dann auf Speichern.';
}
function currentSettingsOverrides() {
  saveSelection(); saveProfileNow();
  try { localStorage.setItem('sprite-n-run-online-options', JSON.stringify({ visibility: lobbyState.visibility })); } catch {}
  try { localStorage.setItem('snr-force-relay', onlineState.forceRelay ? '1' : '0'); } catch {}
  return {};
}
function confirmSettings(text) {
  try { return typeof confirm !== 'function' || confirm(text); } catch { return true; }
}
$('saveMyDefault')?.addEventListener('click', () => {
  const preview = settingsProfile.snapshotSettings(localStorage, currentSettingsOverrides());
  if (!confirmSettings('Diese Einstellungen als deinen Standard speichern?\n\n' + settingsProfile.snapshotSummary(preview) + '\n\nDeine letzte Auswahl bleibt beim Start erhalten. Spielfortschritt und Freunde bleiben unverändert.')) return;
  const saved = settingsProfile.saveMyDefault(localStorage, currentSettingsOverrides());
  refreshMyDefaultStatus();
  showToast(saved ? '⭐ Gespeichert! Dein Standard – letzte Auswahl bleibt trotzdem erhalten.' : '⚠ Speichern nicht möglich (privater Modus?).', 4200);
});
$('resetMyDefault')?.addEventListener('click', () => {
  const saved = settingsProfile.loadMyDefault(localStorage);
  if (!saved) { showToast('Noch kein eigener Standard gespeichert.', 3200); return; }
  if (!confirmSettings('Auf deinen Standard zurücksetzen?\n\n' + settingsProfile.snapshotSummary(saved))) return;
  if (settingsProfile.applySnapshot(localStorage, saved)) location.reload();
});
$('exportMyDefault')?.addEventListener('click', async () => {
  const saved = settingsProfile.loadMyDefault(localStorage) ||
    settingsProfile.snapshotSettings(localStorage, currentSettingsOverrides());
  const code = settingsProfile.encodeSettingsCode(saved);
  if ($('myDefaultCode')) $('myDefaultCode').value = code;
  try { await navigator.clipboard.writeText(code); showToast('📋 Standard-Code kopiert. Damit kannst du ihn sichern oder teilen.', 4200); }
  catch { showToast('📋 Code steht im Feld – bitte manuell kopieren.', 4200); }
});
$('importMyDefault')?.addEventListener('click', () => {
  const imported = settingsProfile.decodeSettingsCode($('myDefaultCode')?.value);
  if (!imported) { showToast('⚠ Code nicht erkannt. Bitte vollständigen SNRSET1-Code einfügen.', 4200); return; }
  if (!confirmSettings('Diesen Code importieren und als deinen Standard setzen?\n\n' + settingsProfile.snapshotSummary(imported))) return;
  try { localStorage.setItem(settingsProfile.DEFAULT_PROFILE_KEY, JSON.stringify(imported)); } catch {}
  if (settingsProfile.applySnapshot(localStorage, imported)) location.reload();
});
$('factoryReset')?.addEventListener('click', () => {
  if (!confirmSettings('Werkseinstellungen?\n\nAlle Einstellungen und dein gespeicherter Standard werden gelöscht. Spielfortschritt, Achievements und Freunde bleiben erhalten.')) return;
  if (settingsProfile.resetToFactory(localStorage)) location.reload();
});
refreshMyDefaultStatus();
$('itemsButton').addEventListener('click', () => {
  if (screen === 'settings') { panelReturn = null; showScreen('items'); }
});
$('helpButton').addEventListener('click', () => {
  if (screen === 'settings') showScreen('help');
});
$('flowCpu').addEventListener('click', () => {
  if (screen !== 'mode') return;
  selection.mode = 'cpu'; selection.playerCount = 2; selection.faceToFace = false; saveSelection(); showScreen('map');
});
$('flowLocal').addEventListener('click', () => {
  if (screen !== 'mode') return;
  selection.mode = 'local'; selection.playerCount = 2; selection.faceToFace = false; saveSelection(); showScreen('map');
});
$('flowFace').addEventListener('click', () => {
  if (screen !== 'mode') return;
  selection.mode = 'local'; selection.playerCount = 2;
  selection.faceToFace = true; selection.slotBots[1] = null;
  saveSelection(); showScreen('map');
});
for (const [id, n] of [['flow3p', 3], ['flow4p', 4]]) {
  $(id).addEventListener('click', () => {
    if (screen !== 'mode') return;
    selection.mode = 'local'; selection.playerCount = n; selection.faceToFace = false;
    // CPU-Auffüllung als Standard für P3/P4, per Slot-Chip änderbar.
    for (let i = 2; i < n; i++) {
      if (selection.slotBots[i] == null) selection.slotBots[i] = clampBotLevel(selection.botLevel);
    }
    saveSelection(); showScreen('map');
  });
}
$('panelMap').addEventListener('click', () => {
  if (screen === 'character' && !difficultyOpen) {
    panelReturn = 'character'; showScreen('map');
  }
});
$('panelItems').addEventListener('click', () => {
  if (screen === 'character' && !difficultyOpen) {
    panelReturn = 'character'; showScreen('items');
  }
});
$('panelControls').addEventListener('click', () => {
  if (screen === 'character' && !difficultyOpen) openControlsHub('character');
});
$('startBar').addEventListener('click', onStartBar);
$('difficultyConfirm').addEventListener('click', () => confirmDifficulty());
$('difficultyBack').addEventListener('click', () => cancelDifficulty());
$('difficultyPopup').addEventListener('click', e => {
  // Tippen auf den abgedunkelten Hintergrund = Abbrechen (wie B).
  if (e.target === $('difficultyPopup')) cancelDifficulty();
});
wireHover($('difficultyConfirm'));
wireHover($('difficultyBack'));
// Touch/pointer syncs the visible focus, so switching back to
// controller/keyboard continues exactly where the finger was (V9).
function syncFocusFromPointer(root, list, apply) {
  root.addEventListener('pointerdown', e => {
    let node = e.target;
    while (node && node !== root) {
      const idx = list().indexOf(node);
      if (idx >= 0) { apply(idx); return; }
      node = node.parentElement || node.parentNode || null;
    }
  });
}
syncFocusFromPointer(overlay, () => focus.list, idx => {
  focus.index = idx;
  paintFocus();
});
syncFocusFromPointer(editorPanel, () => {
  collectEditorFocusables();
  return editorFocus.list;
}, idx => {
  editorFocus.index = idx;
  paintEditorFocus();
});
$('itemsAll').addEventListener('click', () => setItemPreset('all'));
$('itemsNone').addEventListener('click', () => setItemPreset('none'));
$('itemsClassic').addEventListener('click', () => setItemPreset('classic'));
$('itemsBack').addEventListener('click', goBack);
$('onlineHost').addEventListener('click', () => {
  if (screen !== 'online') return;
  ensureAudio();
  if (onlineState.connected) { // schon verbunden: weiter statt Sackgasse
    versus = 'online'; flow = true;
    showToast('Ihr seid schon verbunden – weiter zur Map-Wahl!', 2400);
    showScreen('map');
    return;
  }
  if (onlineState.session?.state() === 'waiting' && onlineState.isHost) {
    showToast(`Raum ${onlineState.code} ist offen – warte auf deinen Mitspieler.`, 3000);
    refreshOnline();
    return;
  }
  versus = 'online'; flow = true;
  onlineState.isHost = true; onlineState.localIndex = 0;
  chosen = [false, false, false, false]; onlineState.localReady = false; onlineState.remoteReady = false;
  onlineState.code = '';
  setOnlineStatus('Raum wird erstellt …');
  refreshOnline();
  try {
    ensureOnlineSession().host().catch(() => {
      if (onlineState.statusText.startsWith('Raum wird erstellt')) {
        setOnlineStatus('Raum konnte nicht erstellt werden. Internet prüfen und erneut versuchen.');
      }
    });
  } catch (e) {
    setOnlineStatus('Raum konnte nicht erstellt werden. Internet prüfen und erneut versuchen.');
  }
});
$('onlineJoin').addEventListener('click', () => {
  if (screen !== 'online') return;
  ensureAudio();
  if (onlineState.connected) {
    versus = 'online'; flow = true;
    showToast('Ihr seid schon verbunden – weiter zur Map-Wahl!', 2400);
    showScreen('map');
    return;
  }
  const raw = ($('onlineJoinCode').value || '').trim();
  const code = normalizeRoomCode(raw);
  if (!code) {
    // Klare Meldung, kein Zustandswechsel (Host-Rolle/Code bleiben heil).
    setOnlineStatus(raw
      ? 'Der Raum-Code stimmt so nicht: 6 Zeichen, Buchstaben/Ziffern ' +
        'ohne 0, 1, I, L und O. Bitte prüfen und erneut tippen.'
      : 'Bitte zuerst den Raum-Code eingeben (6 Zeichen).');
    $('onlineJoinCode').focus?.();
    return;
  }
  unpublishLobby(); // Geister-Lobby vermeiden
  versus = 'online'; flow = true;
  onlineState.isHost = false; onlineState.localIndex = 1;
  chosen = [false, false, false, false]; onlineState.localReady = false; onlineState.remoteReady = false;
  onlineState.code = '';
  setOnlineStatus(`Verbinde mit Raum ${code} …`);
  refreshOnline();
  try {
    ensureOnlineSession().join(code).catch(() => {
      if (onlineState.statusText.startsWith('Verbinde mit Raum')) {
        setOnlineStatus('Beitritt fehlgeschlagen. Code und Internet prüfen.');
      }
    });
  } catch (e) {
    setOnlineStatus('Beitritt fehlgeschlagen. Code und Internet prüfen.');
  }
});
$('onlineBack').addEventListener('click', goBack);
// V12.3: Abbrechen / Erneut versuchen / Diagnose kopieren.
$('onlineCancel')?.addEventListener('click', () => {
  // V12.7: Warteschlange verlassen führt zurück ins Hauptmenü.
  leaveQueue();
});
// V12.7: Queue-Buttons in Ladebanner + schwebender Leiste + Lobby.
for (const id of ['queueLeave', 'queueLeaveLoading', 'lobbyLeaveQueue']) {
  $(id)?.addEventListener('click', leaveQueue);
}
for (const id of ['queueDiagnose', 'queueDiagnoseLoading']) {
  $(id)?.addEventListener('click', copyDiagnose);
}
// Startzustand explizit setzen (nicht nur auf HTML-Klassen verlassen),
// sonst gilt das Ladebanner fälschlich als aktiv und kapert Esc/B.
$('onlineLoading')?.classList.add('hidden');
$('queueBar')?.classList.add('hidden');
// Sicherheitsnetz: Leiste folgt dem Verbindungszustand auch dann, wenn
// ein Übergang keinen refresh ausgelöst hat.
const queueBarTimer = setInterval(refreshQueueBar, 600);
queueBarTimer?.unref?.(); // never keep a host/test process alive
$('onlineRetry')?.addEventListener('click', () => {
  const session = onlineState.session;
  // V13.1: Retry nur aus dem Error-Zustand – während waiting/
  // connecting/connected würde er die laufende Session abreißen.
  if (!session || session.state() !== 'error' || !session.diagnostics?.().code) {
    showToast(session && session.state() !== 'error'
      ? 'Verbindung läuft noch – „Erneut versuchen“ geht erst nach einem Fehler.'
      : 'Noch kein Versuch – erst Raum erstellen oder beitreten.', 2800);
    return;
  }
  setOnlineStatus('Neuer Verbindungsversuch …');
  session.retry().catch(() => {});
});
$('onlineDiagnose')?.addEventListener('click', copyDiagnose);
$('onlineRelay')?.addEventListener('click', () => {
  onlineState.forceRelay = !onlineState.forceRelay;
  try { localStorage.setItem('snr-force-relay', onlineState.forceRelay ? '1' : '0'); } catch { /* egal */ }
  onlineState.session?.setForceRelay?.(onlineState.forceRelay);
  refreshOnline();
  showToast(onlineState.forceRelay
    ? '🛰️ Relay an: Verbindung läuft über den Relay-Server (gut bei Mobilfunk/strenges WLAN).'
    : 'Relay aus: Direktverbindung, bei Hängern wechselt das Spiel automatisch auf Relay.', 4200);
});
$('lobbyVisibility').addEventListener('click', () => {
  const order = ['public', 'private', 'code', 'friends'];
  lobbyState.visibility = order[(order.indexOf(lobbyState.visibility) + 1) % order.length];
  try { localStorage.setItem('sprite-n-run-online-options', JSON.stringify({ visibility: lobbyState.visibility })); } catch {}
  refreshVisibilityButton();
  playCue('menuMove');
  if (onlineState.code && onlineState.isHost) {
    if (lobbyState.visibility === 'private' || lobbyState.visibility === 'code') unpublishLobby();
    else publishLobby();
  }
});
// V13.1: Voice-Buttons EINMALIG verdrahten. Vorher standen diese
// Listener im lobbyVisibility-Handler: Voice ging erst nach einem
// Sichtbarkeits-Tap und jeder weitere Tap stapelte Duplikate
// (Mikrofon mehrfach angefragt, Toggle doppelt = wieder aus).
$('voiceAllow')?.addEventListener('click', async () => {
  showToast('🎙️ Mikrofon wird angefragt – bitte im System-Dialog „Erlauben“ tippen.', 3200);
  const ok = await voice.enable();
  await refreshMicList(); refreshVoice();
  showToast(ok ? '✅ Mikrofon erlaubt – Gerät unten auswählen und Pegel testen.' :
    `⚠️ ${voice.getState().error || 'Mikrofon nicht erlaubt.'} Erneut tippen zum Wiederholen.`, 5200);
  if (ok) maybeStartVoiceCall();
});
$('voiceToggle').addEventListener('click', async () => {
  showToast('🎙️ Voice-Button gedrückt …', 1400);
  const st = voice.getState();
  if (st.state === 'off' || st.state === 'error') {
    await voice.enable();
    await refreshMicList();
    maybeStartVoiceCall();
  } else {
    voice.disable();
  }
  refreshVoice();
});
$('voiceMute').addEventListener('click', () => { voice.toggleMute(); refreshVoice(); showToast(voice.getState().muted?'🔇 Stumm an':'🎙️ Stumm aus',1600); });
$('voicePtt').addEventListener('click', () => {
  voice.setPushToTalk(!voice.getState().pushToTalk); refreshVoice(); showToast(`Push-to-Talk ${voice.getState().pushToTalk?'an':'aus'}`,1600);
});
$('voiceMic').addEventListener('change', async () => {
  voice.selectMicrophone($('voiceMic').value);
  const st = voice.getState();
  if (st.state === 'on' || st.state === 'muted') { await voice.enable(); maybeStartVoiceCall(); }
  refreshVoice();
});
let micTestToken = 0;
$('voiceMicTest').addEventListener('click', async () => {
  const token = ++micTestToken;
  showToast('🎚️ Mikrofon-Test startet …',1800);
  const res = await voice.testMicrophone($('voiceMic').value);
  await refreshMicList();
  if (res && res.ok === false) {
    showToast(`⚠️ ${res.error || voice.getState().error || 'Test fehlgeschlagen'}`, 5200);
    return;
  }
  setTimeout(() => { if (token === micTestToken) voice.stopTestMicrophone(); }, 6000);
  showToast('🎚️ Sprich ins Mikrofon – der Balken zeigt den Pegel (6 Sekunden).', 3600);
});
$('voiceVolume').addEventListener('input', () => {
  voice.setVolume(Number($('voiceVolume').value) / 100);
});
refreshVoice();
// V13.3: kein enumerateDevices ohne Tap (iOS-Erlaubnis); Liste füllt
// sich nach Voice-an / Mikrofon-Test.
$('lobbyOpen').addEventListener('click', () => { ensureAudio(); showScreen('lobby'); });
$('lobbyBack').addEventListener('click', goBack);
$('lobbyRefresh').addEventListener('click', () => refreshLobby());
$('lobbyFriendsOnly').addEventListener('click', () => {
  lobbyState.friendsOnly = !lobbyState.friendsOnly; refreshLobby();
});
for (const id of ['lobbyFilterMap', 'lobbyFilterStars', 'lobbyFilterLives',
                  'lobbyFilterRounds', 'lobbyFilterItems']) {
  $(id).addEventListener('change', renderLobbyList);
}
$('friendAdd').addEventListener('click', async () => {
  const name = $('friendName').value.trim();
  const code = lobbyLib.normalizeFriendCode?.($('friendCode').value.trim()) ||
    normalizeRoomCode($('friendCode').value.trim());
  if (!code) { showToast('Bitte einen gültigen Freundescode eingeben (8 Zeichen).', 3000); return; }
  if (code === lobbyState.identity?.friendCode) {
    showToast('Das ist dein eigener Freundescode. 😉', 2600); return;
  }
  lobbyState.friends = lobbyLib.addFriend(lobbyState.friends,
    { name: name || 'Freund', code, status: 'pending-out' });
  saveFriendsNow();
  $('friendName').value = ''; $('friendCode').value = '';
  renderFriends();
  const delivered = await ensureDirectory()?.sendFriendRequest?.(code, myIdentityCard());
  showToast(delivered
    ? '⭐ Anfrage gesendet! Sobald sie angenommen wird, seid ihr Freunde.'
    : 'Gespeichert. Dein Freund ist gerade nicht online – Anfrage geht raus, sobald ihr beide im Spiel seid, oder er trägt deinen Code ein.', 5200);
});
$('friendCodeShare').addEventListener('click', async () => {
  const code = lobbyState.identity?.friendCode;
  if (!code) return;
  const shown = lobbyLib.formatFriendCode?.(code) || code;
  const link = `${location.origin}${location.pathname}?friend=${code}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Sprite n Run',
        text: `Füge mich als Freund hinzu! Mein Freundescode: ${shown}`, url: link });
      return;
    }
    throw new Error('no share');
  } catch {
    try { await navigator.clipboard.writeText(link); showToast('🔗 Freundes-Link kopiert!', 2600); }
    catch { showToast(`Dein Freundescode: ${shown}`, 5000); }
  }
});
$('lobbyInvite').addEventListener('click', async () => {
  if (!onlineState.code) return;
  const link = lobbyLib.buildInviteLink(location.href, onlineState.code);
  try {
    if (navigator.share) { await navigator.share({ title: 'Sprite n Run', text: `Spiel mit mir! Code ${onlineState.code}`, url: link }); return; }
    throw new Error('no share');
  } catch {
    try { await navigator.clipboard.writeText(link); showToast('🔗 Einladungs-Link kopiert!', 2600); }
    catch { showToast(`Einladung: ${link}`, 5000); }
  }
});
// Einladungs-Link (?lobby=CODE): Code vorbefüllen, Online-Screen öffnen.
// V13.1: deepLinkScreen gewinnt gegen das showScreen('title') am
// Boot-Ende, das den Deep-Link vorher wieder überschrieben hat.
let deepLinkScreen = null;
try {
  const friendParam = new URLSearchParams(location.search).get('friend');
  const friendCodeParam = friendParam &&
    lobbyLib.normalizeFriendCode?.(friendParam);
  if (friendCodeParam) {
    versus = 'online'; flow = true;
    deepLinkScreen = 'lobby';
    showScreen('lobby');
    $('friendCode').value = friendCodeParam;
    showToast('Freundescode eingetragen – tippe auf „Freundschaftsanfrage senden“.', 4200);
  }
  const invite = lobbyLib.parseInviteCode(location.search);
  if (invite) {
    versus = 'online'; flow = true;
    deepLinkScreen = 'online';
    showScreen('online');
    $('onlineJoinCode').value = invite;
    setOnlineStatus(`Einladung zu Raum ${invite} – tippe auf „Raum beitreten“.`);
  }
} catch { /* ignore */ }
refreshVisibilityButton();

$('modeBack').addEventListener('click', goBack);
$('charBack').addEventListener('click', goBack);
$('mapBack').addEventListener('click', goBack);
$('settingsBack').addEventListener('click', goBack);
$('helpBack').addEventListener('click', goBack);
// V12.6 hotfix: Start tap always works on iPhone — pointerup/touchend/
// click on the whole title screen + big START button, instant feedback,
// tap-shield can never eat it, audio failure cannot block it.
let titleStartAt = 0;
function startFromTitle(ev) {
  if (screen !== 'title') return;
  const now = performance.now();
  if (now - titleStartAt < 350) return; // pointerup+click double-fire
  titleStartAt = now;
  ev?.preventDefault?.();
  $('titleStart')?.classList.add('tapped');
  try { ensureAudio(); setMusic('menu'); document.body.dataset.titleMusic='on'; playCue('menuSelect'); } catch { /* ignore */ }
  showScreen('main');
}
for (const type of ['pointerup', 'touchend', 'click']) {
  screenEls.title.addEventListener(type, startFromTitle, { passive: false });
  $('titleStart')?.addEventListener(type, startFromTitle, { passive: false });
}
// V14 Start-Screen: erster Tap irgendwo (ausser START selbst) entsperrt
// Audio und startet die Main-Menue-Musik schon auf dem Titelbildschirm
// (iOS-Regel: Audio nur nach User-Geste). START wechselt dann ins Menue,
// music.start('menu') ist bei gleichem Thema ein No-Op -> kein Neustart,
// die Musik laeuft nahtlos weiter.
let titleMusicStarted = false;
function tryTitleMusic() {
  if (screen !== 'title' && screen !== 'main') return;
  try {
    if (!musicTheme) musicTheme = 'menu';
    ensureAudio();
    setMusic('menu');
    music.unlock?.();
  } catch { /* Audio darf Eingaben nie blockieren */ }
  const running = music.state?.() === 'running';
  if (running && !titleMusicStarted) {
    titleMusicStarted = true;
    const prompt = document.querySelector('.title-prompt');
    if (prompt) prompt.textContent = '🎵 Main Theme läuft – ▶ START drücken';
    document.body.dataset.titleMusic = 'on';
  }
}
// V71: iOS zaehlt pointerdown allein oft nicht als Audio-Geste.
// Darum bei JEDER Geste (down/up/touchend/click/Taste) erneut
// entsperren, bis der Context wirklich 'running' ist.
for (const type of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click', 'keydown']) {
  window.addEventListener(type, () => {
    if (!soundOn) return;
    if (screen === 'title' || screen === 'main') tryTitleMusic();
    else if (musicTheme && music.state?.() !== 'running') {
      try { ensureAudio(); music.unlock?.(); } catch { /* ignore */ }
    }
  }, { passive: true, capture: true });
}
// Expired tap-shield is removed on the next pointerdown even if the
// timer was throttled (iOS background timers).
window.addEventListener('pointerdown', () => {
  if (tapShieldUntil && performance.now() > tapShieldUntil) {
    tapShieldUntil = 0;
    overlay.classList.remove('tap-shield');
    document.body.classList.remove('tap-shield');
  }
}, true);
for (const name of ['main', 'mode', 'online', 'pause', 'help']) {
  focusablesFor(name).forEach(wireHover);
}
wireHover($('charBack')); wireHover($('mapBack')); wireHover($('settingsBack'));
wireHover($('panelMap')); wireHover($('panelControls')); wireHover($('panelItems'));
wireHover($('startBar')); wireHover($('itemsButton')); wireHover($('helpButton'));
wireHover($('profileButton')); wireHover($('profileBack'));
wireHover($('profileNameSave'));

// Pause menu + toolbar.
$('pauseResume').addEventListener('click', () => {
  if (screen !== 'pause') return;
  if (onlineState.started) onlineSend({ type: 'pause', paused: false });
  resumeGame();
});
$('pausePhoto').addEventListener('click', () => {
  if (screen === 'pause') enterGamePhoto();
});
$('pauseRestart').addEventListener('click', () => {
  if (screen === 'pause') startMatch(match.options.mode);
});
$('pauseControls').addEventListener('click', () => {
  if (screen === 'pause') openControlsHub('pause');
});
$('pauseMainMenu').addEventListener('click', () => {
  if (screen === 'pause') goMainMenu();
});
$('menuButton').addEventListener('click', goMainMenu);
$('pauseButton').addEventListener('click', togglePause);
$('restartButton').addEventListener('click', () => startMatch(match.options.mode));
$('soundButton').addEventListener('click', () => syncSound(!soundOn));
let displayActionBusy = false;
async function onFullscreen() {
  if (displayActionBusy) return;
  displayActionBusy = true;
  ensureAudio();
  try {
    const result = await toggleFullscreen(frame);
    showToast(result?.message || 'Vollbild umgeschaltet.');
  } catch {
    showToast('Vollbild ging nicht. Tipp: „Zum Home-Bildschirm hinzufügen“ ' +
      'für den App-Modus ohne Browserleisten.');
  } finally {
    displayActionBusy = false;
    scheduleFitCanvas();
  }
}
async function onRotate() {
  if (displayActionBusy) return;
  displayActionBusy = true;
  try {
    const result = await lockLandscape();
    showToast(result?.message || 'Bildschirm gedreht.');
  } catch {
    showToast('Drehen ging nicht per Knopf – Handy einfach quer halten, ' +
      'das Spiel passt sich sofort an.');
  } finally {
    displayActionBusy = false;
    scheduleFitCanvas();
  }
}
$('fullscreenButton').addEventListener('click', onFullscreen);
$('rotateButton').addEventListener('click', onRotate);
function openEditor(returnScreen, kind = null) {
  if (editorOpen) return;
  if (onlineState.started && !paused) {
    showToast('Steuerung online bitte über Pause ändern – so bleibt ihr synchron.', 3600);
    return;
  }
  editorOpen = true;
  $('startBar').classList.add('hidden');
  controls.releaseAllInputs?.('editor-open');
  keys.clear();
  pendingKeyPresses.clear();
  document.body.classList.add('editor-open');
  renderer.setBackdropEnabled?.(true); // reduced blur only here
  controls.openEditor(editorPanel, () => {
    editorOpen = false;
    editorFocus.list = []; editorFocus.moving = false;
    editorFocus.pendingActivate = null; editorFocus.prevCapture = null;
    document.body.classList.remove('editor-open');
    renderer.setBackdropEnabled?.(false);
    fitCanvas();
    armTapShield();
    controls.releaseAllInputs?.('editor-close');
    seedGamepad();
    updateStartBar();
    if (returnScreen) showScreen(returnScreen);
    else seedGamepad();
    showToast(returnScreen === 'pause'
      ? 'Steuerung gespeichert – gilt sofort, sobald du weiterspielst.'
      : 'Steuerung gespeichert – gilt ab dem nächsten Match.', 2600);
  }, { kind });
  if (!paused && returnScreen !== 'pause') setMusic('settings');
  collectEditorFocusables();
  const firstItem = editorFocus.list.findIndex(el =>
    el.classList.contains('editor-item'));
  if (firstItem >= 0) { editorFocus.index = firstItem; paintEditorFocus(); }
  seedGamepad();
  if (readPads().some(Boolean) ||
      controls.getInputState?.().activeDevice === 'gamepad') {
    showToast('Controller: Kreuz/Stick = Auswahl · A = OK · B = zurück · ' +
      'L/R = Gruppe springen. Layout-Element mit A greifen, dann bewegen.', 5200);
  }
}
$('controlsButton').addEventListener('click', () => {
  if (screen === 'settings') openControlsHub('settings');
});
$('controlsButton2').addEventListener('click', () =>
  openControlsHub(screen === 'pause' ? 'pause' : screen ? screen : 'settings'));
$('mobileSettingsButton')?.addEventListener('click',()=>{if(screen==='controlsHub')openEditor('controlsHub','touch');});
$('controllerSettingsButton')?.addEventListener('click',()=>{if(screen==='controlsHub')openEditor('controlsHub','pad');});
$('keyboardSettingsButton')?.addEventListener('click',()=>{if(screen==='controlsHub')openEditor('controlsHub','key');});
$('controlsHubBack')?.addEventListener('click',goBack);
document.addEventListener('fullscreenchange', scheduleFitCanvas);


// --- Titel-Demo / Attract-Mode (V8.2) ---------------------------------------
// Hinter dem Titel läuft ein echtes Match als Demo: P2 ist die eingebaute
// CPU (mode 'cpu'), P1 steuert eine simple Shell-KI (zum Sprite/Gegner
// laufen, springen, gelegentlich Item/Aktion) – keine Sim-Änderung nötig.
// Gerendert wird wie immer über renderer.draw(match) (Parallax/Licht der
// Map inklusive). Die Demo läuft NUR auf dem Titel-Screen, pausiert bei
// Menü-Interaktion (Screen-Wechsel) und Visibility-Wechsel (rAF steht +
// handleAppHidden), spielt keine Sounds/Haptik und wird beim echten
// Matchstart durch ein frisches Match ersetzt. Performance: max. 6
// Sim-Schritte pro Frame, dt gedeckelt.
let demoKey = '';
let demoTime = 0;
let demoAccumulator = 0;
function ensureDemoMatch() {
  const chars = effectiveCharacters('cpu');
  const key = [selection.course, ...chars, selection.starsToWin,
    selection.roundsToWin, selection.lives].join('|');
  if (demoKey === key && match.options.mode === 'cpu' &&
      match.state !== 'matchEnd') return;
  demoKey = key;
  demoTime = 0;
  demoAccumulator = 0;
  matchCharacters = chars;
  match = createMatch(matchOptions('cpu'));
  match.events.length = 0;
}
function demoInput() {
  const input = blankInput();
  const me = match.players[0];
  const foe = match.players[1];
  if (!me || match.state !== 'playing') return input;
  const width = match.course?.width || 4000;
  const target = match.star?.active ? match.star : foe;
  if (!target) return input;
  // Kürzester Weg auf der Loop-Map.
  let dx = (target.x ?? 0) - me.x;
  if (dx > width / 2) dx -= width;
  if (dx < -width / 2) dx += width;
  if (dx < -26) input.left = true;
  if (dx > 26) input.right = true;
  input.run = Math.abs(dx) > 220;
  const targetAbove = (target.y ?? me.y) < me.y - 70;
  const jumpPhase = demoTime % 1.7;
  const wantJump = (targetAbove && Math.abs(dx) < 260) || jumpPhase < 0.16;
  input.jump = wantJump;
  input.jumpPressed = wantJump && jumpPhase >= 0.16 - STEP && jumpPhase < 0.16 + STEP ||
    (targetAbove && Math.abs(dx) < 120 && me.grounded && demoTime % 0.9 < STEP);
  if (me.storedItem && demoTime % 4.3 < STEP) input.itemPressed = true;
  if (foe && Math.abs((foe.x ?? 0) - me.x) < 90 && demoTime % 2.9 < STEP) {
    input.pushPressed = true;
  }
  input.up = targetAbove && Math.abs(dx) < 60;
  return input;
}
function stepDemo(dt) {
  demoAccumulator += Math.min(dt, 0.05);
  let steps = 0;
  while (demoAccumulator >= STEP && steps < 6) {
    demoTime += STEP;
    updateMatch(match, [demoInput(), blankInput()], STEP);
    demoAccumulator -= STEP;
    steps++;
    if (match.state === 'matchEnd') { demoKey = ''; ensureDemoMatch(); break; }
  }
  if (steps === 6) demoAccumulator = 0;
  match.events.length = 0; // Demo ist stumm, keine Cues/Haptik
}

// --- Main loop: fixed 120 Hz simulation ---------------------------------------
const STEP = 1 / 120;
const frameInputs = [blankInput(), blankInput(), blankInput(), blankInput()];
let accumulator = 0;
let lastTime = performance.now();
let lastFrameAt = performance.now();
function frameLoop(now) {
  requestAnimationFrame(frameLoop);
  // V14 adaptive Qualitaet: Frame-Druck senkt Render-Skalierung +
  // Kulissen-/Partikel-Budget, Headroom hebt sie langsam wieder an.
  if (frameLoop.prevNow != null && adaptiveScaler.sample(now - frameLoop.prevNow)) {
    renderer.setQuality?.(adaptiveScaler.quality);
    fitCanvas();
  }
  lastFrameAt = now;
  let dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  pollMenuGamepad(now);
  if (onlineState.pendingStart && Date.now() - onlineState.pendingStartAt > 120000) {
    onlineState.pendingStart = null; onlineState.localReady = false;
    onlineSend({ type: 'startCancel' });
    hideOnlineLoading(); showToast('Start abgebrochen: Mitspieler nicht rechtzeitig verbunden (Timeout).', 5200);
    updateStartBar();
  }
  if (screen === 'title' && !editorOpen && !document.hidden) {
    stepDemo((now - (frameLoop.prevNow ?? now)) / 1000);
  }
  frameLoop.prevNow = now;
  if (!paused && !editorOpen && !screen && document.body.classList.contains('playing')) {
    if (match.hitstopTimer > 0) {
      // V13.2 Hitlag skaliert mit Schaden/Kombo, aber gedeckelt
      // (max 80 ms bei 0.25x) - spuerbar, kein Standbild.
      match.hitstopTimer = Math.min(match.hitstopTimer, 0.02) - dt; // V52 kein Freeze
      dt *= 0.72;
    } else if (match.slowmoTimer > 0) {
      // K.O.-Moment: kurze Slow-Mo, dann sofort wieder Tempo.
      match.slowmoTimer -= dt;
      dt *= 0.55; // V52 K.O. Slow-Mo ohne Standbild
    }
    accumulator += dt;
    let steps = 0;
    while (accumulator >= STEP && steps < 24) {
      if (onlineState.started) {
        if (!stepOnline()) { accumulator = 0; break; }
      } else {
        const inputs = frameInputs;
        for (const inp of inputs) for (const k in inp) inp[k] = false;
        readKeyboard(inputs);
        controls.readInputs(inputs);
        renderer.setLookInputs?.(inputs);
        inputs.forEach((inp,i)=>{const pl=match.players[i];if(!pl)return;
          if(selection.mapPreviewMode==='toggle'){if(inp.mapPreviewPressed)pl.mapPreview=!pl.mapPreview;}
          else pl.mapPreview=!!inp.mapPreview;});
        updateVoicePtt(inputs[0].pushToTalk);
        updateMatch(match, inputs, STEP);
      }
      accumulator -= STEP;
      steps++;
    }
    if (steps === 24) accumulator = 0;
    let jingle = null;
    playtimeAcc += dt;
    if (playtimeAcc >= 10) {
      const secs = Math.floor(playtimeAcc);
      playtimeAcc -= secs;
      trackStat('playtimeSec', secs);
    }
    let cueBudget = 6; // V12.2: cap audio nodes per frame
    for (const event of match.events.splice(0)) {
      if (cueBudget-- > 0) playCue(event.type, event);
      trackMatchEvent(event);
      matchflow.applyStatEvent(matchStats, event);
      if (event.type === 'matchWin') scheduleResultScreen(event.player);
      if (event.type === 'roundWin' && jingle !== 'win') jingle = 'round';
      if (event.type === 'matchWin') jingle = 'win'; // nur ein Jingle
    }
    if (jingle) { try { music.jingle(jingle); } catch { /* ignore */ } }
    updateHud();
  }
  updateGamePhoto(dt);
  drawPreviews(now);
  renderer.draw(match);
}
// --- Hintergrund-Tab / Blur --------------------------------------------------
// Wegschalten darf nichts kaputt machen: gehaltene Tasten vergessen
// (keyup kommt sonst nie an -> Figur läuft endlos), Spiel sauber
// pausieren (online mit explizitem Pause an den Gegner, Lockstep steht
// dann auf beiden Seiten), Musik/Audio anhalten, und beim Zurückkommen
// kein Zeit-Sprung (Accumulator + lastTime zurückgesetzt).
let musicPausedByVisibility = false;
let appHiddenHandled = false;
function handleAppHidden() {
  if (appHiddenHandled) return; // blur+visibilitychange feuern beide
  appHiddenHandled = true;
  flushProfileSave();
  keys.clear();
  pendingKeyPresses.clear();
  accumulator = 0;
  musicPausedByVisibility = !!(music.current() && !music.isPaused?.());
  try { music.pause(); } catch { /* ignore */ }
  if (audio && audio.state === 'running') audio.suspend()?.catch?.(() => {});
  if (!paused && !screen && !editorOpen &&
      document.body.classList.contains('playing')) {
    if (onlineState.started) onlineSend({ type: 'pause', paused: true });
    openPause();
  }
}
function handleAppVisible() {
  appHiddenHandled = false;
  lastTime = performance.now();
  accumulator = 0;
  scheduleFitCanvas();
  if (soundOn && audio && (audio.state === 'suspended' || audio.state === 'interrupted') && !paused) {
    audio.resume()?.catch?.(() => {});
  }
  if (musicPausedByVisibility && soundOn && !paused && screen !== 'pause') {
    try { music.setMuted(false); music.resume(); } catch { /* ignore */ }
  }
  musicPausedByVisibility = false;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) handleAppHidden();
  else handleAppVisible();
});
window.addEventListener('blur', handleAppHidden);
window.addEventListener('focus', handleAppVisible);

document.body.style.setProperty?.('--focus-color', FOCUS_COLOR);
initNative();
bootDone = true;
window.__snrBooted = true; // disarms the inline boot watchdog
clearTimeout(window.__snrBootWatchdog);
$('bootWatchdog')?.classList.add('hidden');
syncSound(soundOn);
// V14: plattformgerechter Tipp in der Hilfe + PWA-Install (Android/Desktop).
{
  const hintEl = $('platformHint');
  if (hintEl) hintEl.textContent = platform.hint;
  const titleEl = $('platformHintTitle');
  if (titleEl) titleEl.textContent = platform.kind === 'ios' ? '📲 iPhone-Tipp'
    : platform.kind === 'android' ? '📱 Android-Tipp' : '🖥️ Desktop-Tipp';
  let deferredInstall = null;
  const installBtn = $('installButton');
  window.addEventListener('beforeinstallprompt', ev => {
    ev.preventDefault();
    deferredInstall = ev;
    installBtn?.classList.remove('hidden');
  });
  window.addEventListener('appinstalled', () => {
    deferredInstall = null;
    installBtn?.classList.add('hidden');
    showToast('Sprite n Run ist installiert. Viel Spaß!');
  });
  installBtn?.addEventListener('click', async () => {
    ensureAudio();
    if (!deferredInstall) {
      showToast(platform.kind === 'ios'
        ? 'Teilen → „Zum Home-Bildschirm“ installiert die App.'
        : 'Installation über das Browser-Menü: „App installieren“ / „Zum Startbildschirm hinzufügen“.', 5200);
      return;
    }
    try {
      await deferredInstall.prompt();
      const choice = await deferredInstall.userChoice;
      if (choice?.outcome === 'accepted') installBtn.classList.add('hidden');
    } catch { /* Nutzer entscheidet */ }
    deferredInstall = null;
  });
  if (platform.standalone) installBtn?.classList.add('hidden');
}
if (!deepLinkScreen) showScreen('title'); // Deep-Link (Invite/Freund) gewinnt
fitCanvas();
updateHud();
requestAnimationFrame(frameLoop);

// V12.6 freeze watchdog: if frames stop >3s while visible, offer a
// restart. The banner never blocks input (pointer-events: none except
// its button), so a recovered game stays playable underneath.
const freezeWatchdogTimer = setInterval(() => {
  if (document.hidden) { lastFrameAt = performance.now(); return; }
  const el = $('bootWatchdog');
  if (!el) return;
  if (performance.now() - lastFrameAt > 3000) {
    el.classList.add('freeze-watchdog');
    el.classList.remove('hidden');
    const msg = el.querySelector('p');
    if (msg) msg.textContent = '⚠️ Das Spiel reagiert gerade nicht.';
  } else if (bootDone) {
    el.classList.add('hidden');
  }
}, 1000);
freezeWatchdogTimer?.unref?.(); // never keep a host process alive

// PWA offline support (network-first; only where service workers exist).
if ('serviceWorker' in navigator && typeof location !== 'undefined' &&
    location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js')
    .then(reg => reg.update?.().catch?.(() => {}))
    .catch(() => {});
}
