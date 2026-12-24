// Sprite n Run V10: Spielerprofil, Achievements, Karten-Design, Level.
//
// Stats-Schlüssel (profile.stats, alles Zähler >= 0, gedeckelt):
//   Basis:      matches, wins, losses, roundsWon, onlineMatches,
//               onlineWins, sprites, stomps, pounds, pushes, coins,
//               climbs, portals, questionBlocks, itemsUsed, canUses,
//               grenadeHits, grenadeDoubleHits, shurikenHits, frostHits,
//               smokeUses, shieldBlocks, coreHits, comebacks,
//               perfectRounds, deaths, playtimeSec
//   Spezial:    mapPlays:<courseId>    z. B. 'mapPlays:cybercity'
//               mapWins:<courseId>     z. B. 'mapWins:ghosthouse'
//               charWins:<characterId> z. B. 'charWins:cyberpunk'
//               botWins:<1..10>        z. B. 'botWins:10'
//               modeWins:<mode>        mode = cpu | local | online
//   Abgeleitet (automatisch aus den Spezial-Schlüsseln gepflegt, nicht
//   selbst zählen): distinctMapsPlayed, distinctMapsWon,
//               distinctCharsWon, distinctBotLevelsBeaten
//   Bestwerte:  Schlüssel, die auf 'Best' enden (z. B. winStreakBest),
//               speichern bei recordStat das Maximum statt der Summe.
//
// Ablauf im Spiel: recordStat(profile, 'stomps') bei jedem Ereignis,
// Rückgabe = neu freigeschaltete Achievements (für Toast/Emblem-Auswahl).
// checkAchievements(profile) prüft alles (z. B. nach dem Laden/Migrieren).
import { CHARACTERS, BOT_LEVEL_NAMES } from './config.js';
import { COURSES } from './courses.js';

export const PROFILE_STORAGE_KEY = 'sprite-n-run-v10-profile';
// V70 (Leon): eigenes Profil je Spieler (1-4), nicht ein allgemeines
// fuer jeden. Zuletzt gewaehltes Profil bleibt ausgewaehlt (active),
// alles bleibt ueber Updates gespeichert (eigener Key, Migration
// vom alten Einzel-Profil in Spieler 1, alter Key bleibt als Backup).
export const PROFILES_STORAGE_KEY = 'sprite-n-run-profiles-v2';
export const PROFILE_COUNT = 4;
const MAX_STAT = 9_999_999;
const MAX_NAME = 16;

export const RARITIES = [
  { id: 'bronze',    name: 'Bronze',    color: '#cd7f32', glow: 'rgba(205,127,50,.45)',  rare: 1 },
  { id: 'silber',    name: 'Silber',    color: '#c0c8d4', glow: 'rgba(192,200,212,.5)',  rare: 2 },
  { id: 'gold',      name: 'Gold',      color: '#ffd83d', glow: 'rgba(255,216,61,.6)',   rare: 3 },
  { id: 'platin',    name: 'Platin',    color: '#7df9ff', glow: 'rgba(125,249,255,.7)',  rare: 4 },
  { id: 'diamant',   name: 'Diamant',   color: '#6ee7ff', glow: 'rgba(110,231,255,.9)',  rare: 5 },
  { id: 'legendaer', name: 'Legendär',  color: '#ff2ea6', glow: 'rgba(255,46,166,1)',    rare: 6 }
];
const RARITY_XP = { bronze: 10, silber: 25, gold: 50, platin: 100, diamant: 250, legendaer: 500 };

export const STAT_KEYS = [
  'matches', 'wins', 'losses', 'roundsWon', 'onlineMatches', 'onlineWins',
  'sprites', 'stomps', 'pounds', 'pushes', 'coins', 'climbs', 'portals',
  'questionBlocks', 'itemsUsed', 'canUses', 'grenadeHits',
  'grenadeDoubleHits', 'shurikenHits', 'frostHits', 'gliderUses', 'gliderOpens', 'shurikenPickups', 'smokeUses',
  'shieldBlocks', 'coreHits', 'comebacks', 'perfectRounds', 'deaths',
  'playtimeSec', 'distinctMapsPlayed', 'distinctMapsWon',
  'distinctCharsWon', 'distinctBotLevelsBeaten', 'distinctCollection', 'winStreakBest', 'winStreakCurrent'
];
const MODES = ['cpu', 'local', 'online'];
const CHAR_IDS = CHARACTERS.map(c => c.id);
const COURSE_IDS = COURSES.map(c => c.id);

function isKnownStatKey(key) {
  if (typeof key !== 'string') return false;
  if (STAT_KEYS.includes(key)) return true;
  const m = /^(mapPlays|mapWins|charWins|botWins|modeWins|collection):(.+)$/.exec(key);
  if (!m) return false;
  const [, kind, arg] = m;
  if (kind === 'mapPlays' || kind === 'mapWins') return COURSE_IDS.includes(arg);
  if (kind === 'charWins' || kind === 'collection') return CHAR_IDS.includes(arg);
  if (kind === 'botWins') return /^[1-9]$|^10$/.test(arg);
  return MODES.includes(arg);
}

// --- Achievements ---------------------------------------------------------
const a = (id, name, desc, icon, rarity, stat, goal, extra = {}) =>
  ({ id, name, desc, icon, rarity, stat, goal, xp: RARITY_XP[rarity], ...extra });

const MAP_ICONS = {
  grassland: '🌿', underground: '💎', ice: '❄️', pipes: '🌀', castle: '🏰',
  ghosthouse: '👻', fortress: '🛡️', sky: '☁️', desert: '🏜️', jungle: '🌴',
  beach: '🏖️', volcano: '🌋', mushrooms: '🍄', night: '🌙', cave: '🦇',
  cybercity: '🌆', christmas: '🎄'
};
const mapPlay = COURSES.map(c => a(
  `map-play-${c.id}`, `Willkommen: ${c.name}`,
  `Spiele ein Match auf der Map ${c.name}.`, MAP_ICONS[c.id] || '🗺️',
  'bronze', `mapPlays:${c.id}`, 1, { map: c.id }));
// Erste 6 Maps Bronze, restliche 10 Silber (Seltenheit steigt).
mapPlay.forEach((ach, i) => {
  if (i >= 6) { ach.rarity = 'silber'; ach.xp = RARITY_XP.silber; }
});

const CHAR_ICONS = {
  astronaut: '🚀', ninja: '🥷', cowboy: '🤠', waldlaeuferin: '🏹',
  piratin: '🏴‍☠️', ritter: '⚔️', roboter: '🤖', magierin: '🪄',
  samurai: '🗡️', wikingerin: '🪓', detektiv: '🔍', rennfahrerin: '🏎️',
  cyberpunk: '🦾'
};
const charWin = CHARACTERS.map(c => a(
  `char-win-${c.id}`, `Sieg mit ${c.name}`,
  `Gewinne ein Match als ${c.name}.`, CHAR_ICONS[c.id] || '⭐',
  'bronze', `charWins:${c.id}`, 1, { char: c.id }));
charWin.forEach((ach, i) => {
  if (i >= 9) { ach.rarity = 'gold'; ach.xp = RARITY_XP.gold; }
  else if (i >= 4) { ach.rarity = 'silber'; ach.xp = RARITY_XP.silber; }
});

const botWin = Array.from({ length: 10 }, (_, i) => i + 1).map(level => a(
  `bot-win-${level}`,
  level === 10 ? 'Das Unmögliche geschafft' : `Bot Stufe ${level} besiegt`,
  `Besiege den Bot auf Stufe ${level} (${BOT_LEVEL_NAMES[level]}).`,
  level >= 9 ? '👑' : '🤖',
  level <= 3 ? 'bronze' : level <= 6 ? 'silber' : level <= 8 ? 'gold'
    : level === 9 ? 'platin' : 'diamant',
  `botWins:${level}`, 1, { botLevel: level, mode: 'cpu' }));
botWin.forEach(ach => { ach.xp = RARITY_XP[ach.rarity]; });

const BRONZE = [
  a('first-match', 'Erste Schritte', 'Spiele dein erstes Match.', '👣', 'bronze', 'matches', 1),
  a('first-win', 'Erster Sieg', 'Gewinne dein erstes Match.', '🏆', 'bronze', 'wins', 1),
  a('first-round', 'Runde gewonnen', 'Gewinne deine erste Runde.', '🎯', 'bronze', 'roundsWon', 1),
  a('first-sprite', 'Erste Sprite-Flamme', 'Sammle deine erste Sprite-Flamme.', '🔥', 'bronze', 'sprites', 1),
  a('sprites-10', 'Sprite-Sammler', 'Sammle insgesamt 10 Sprite-Flammen.', '✨', 'bronze', 'sprites', 10),
  a('first-stomp', 'Kopf drauf!', 'Triff einen Gegner mit einem Stomp auf den Kopf.', '👟', 'bronze', 'stomps', 1),
  a('stomps-10', 'Stomp-Anfänger', 'Lande insgesamt 10 Stomps.', '🦶', 'bronze', 'stomps', 10),
  a('first-pound', 'Bodenstampfer', 'Triff einen Gegner mit einem Ground Pound.', '💥', 'bronze', 'pounds', 1),
  a('first-push', 'Weg da!', 'Schubse einen Gegner mit dem Push-Move weg.', '🖐️', 'bronze', 'pushes', 1),
  a('coins-10', 'Münzsammler', 'Sammle insgesamt 10 Münzen.', '🪙', 'bronze', 'coins', 10),
  a('first-climb', 'Hoch hinaus', 'Klettere an einer Ranke oder einem Seilpfeil nach oben.', '🧗', 'bronze', 'climbs', 1),
  a('first-item', 'Item-Zeit', 'Benutze dein erstes Item.', '🎁', 'bronze', 'itemsUsed', 1),
  a('can-5', 'Power-Dose!', 'Trinke insgesamt 5 Power-Dosen und werde groß.', '🥤', 'bronze', 'canUses', 5),
  a('question-5', 'Was ist da drin?', 'Öffne insgesamt 5 ?-Blöcke.', '❓', 'bronze', 'questionBlocks', 5),
  a('first-portal', 'Durchs Portal', 'Begegne deinem ersten Portal-Wesen.', '🌀', 'bronze', 'portals', 1),
  a('first-online-match', 'Hallo, Internet!', 'Spiele dein erstes Online-Match.', '🌐', 'bronze', 'onlineMatches', 1, { mode: 'online' }),
  a('playtime-10min', 'Warmgespielt', 'Spiele insgesamt 10 Minuten.', '⏱️', 'bronze', 'playtimeSec', 600),
  ...mapPlay.slice(0, 6),
  ...charWin.slice(0, 4),
  ...botWin.slice(0, 3)
];

const SILBER = [
  a('sprites-50', 'Flammenjäger', 'Sammle insgesamt 50 Sprite-Flammen.', '🔥', 'silber', 'sprites', 50),
  a('coins-100', 'Münzregen', 'Sammle insgesamt 100 Münzen.', '💰', 'silber', 'coins', 100),
  a('grenade-hits-10', 'Granatenwerfer', 'Triff Gegner insgesamt 10-mal mit Granaten.', '💣', 'silber', 'grenadeHits', 10),
  a('shuriken-hits-10', 'Sternenwerfer', 'Triff Gegner insgesamt 10-mal mit Ninja-Sternen.', '✴️', 'silber', 'shurikenHits', 10),
  a('frost-hits-10', 'Eiskalt erwischt', 'Friere Gegner insgesamt 10-mal mit dem Frost-Orb ein.', '🧊', 'silber', 'frostHits', 10),
  a('smoke-10', 'Nebelmaschine', 'Zünde insgesamt 10 Rauchbomben.', '💨', 'silber', 'smokeUses', 10),
  a('shield-blocks-10', 'Schild-Blase hält', 'Blocke insgesamt 10 Treffer mit der Schild-Blase.', '🫧', 'silber', 'shieldBlocks', 10),
  ...mapPlay.slice(6),
  ...charWin.slice(4, 9),
  ...botWin.slice(3, 6)
];

const GOLD = [
  a('map-win-grassland', 'König des Graslands', 'Gewinne ein Match auf der Map Grasland.', '🌿', 'gold', 'mapWins:grassland', 1, { map: 'grassland' }),
  a('map-win-ghosthouse', 'Geisterjäger', 'Gewinne ein Match im Geisterhaus.', '👻', 'gold', 'mapWins:ghosthouse', 1, { map: 'ghosthouse' }),
  a('map-win-cybercity', 'Neon-Legende', 'Gewinne ein Match in der Cyberpunk-Stadt.', '🌆', 'gold', 'mapWins:cybercity', 1, { map: 'cybercity' }),
  a('grenade-double-hit', 'Doppel-Bumm!', 'Triff mit einer einzigen Granate zweimal (Doppel-Hit).', '💥', 'gold', 'grenadeDoubleHits', 1),
  a('core-hits-10', 'Kosmische Kraft', 'Triff Gegner insgesamt 10-mal mit dem Kosmischen Kern.', '🌌', 'gold', 'coreHits', 10),
  a('pounds-25', 'Erdbeben', 'Lande insgesamt 25 Ground Pounds auf Gegnern.', '🌍', 'gold', 'pounds', 25),
  a('pushes-25', 'Schubskönig', 'Schubse Gegner insgesamt 25-mal weg.', '🖐️', 'gold', 'pushes', 25),
  a('stomps-100', 'Stomp-Profi', 'Lande insgesamt 100 Stomps.', '👟', 'gold', 'stomps', 100),
  a('sprites-250', 'Sprite-Magnet', 'Sammle insgesamt 250 Sprite-Flammen.', '🧲', 'gold', 'sprites', 250),
  a('coins-500', 'Schatzkammer', 'Sammle insgesamt 500 Münzen.', '👑', 'gold', 'coins', 500),
  a('climbs-100', 'Klettermaxe', 'Klettere insgesamt 100-mal an Ranken oder Seilen.', '🧗', 'gold', 'climbs', 100),
  a('online-wins-10', 'Online-Held', 'Gewinne 10 Online-Matches.', '🌐', 'gold', 'onlineWins', 10, { mode: 'online' }),
  a('comeback-1', 'Comeback!', 'Gewinne eine Runde, in der du schon zurücklagst.', '↩️', 'gold', 'comebacks', 1),
  a('perfect-round-1', 'Perfekte Runde', 'Gewinne eine Runde, ohne eine Sprite-Flamme zu verlieren.', '💯', 'gold', 'perfectRounds', 1),
  ...charWin.slice(9),
  ...botWin.slice(6, 8)
];

const PLATIN = [
  a('all-maps-played', 'Weltenbummler', 'Spiele auf allen 17 Maps mindestens ein Match.', '🗺️', 'platin', 'distinctMapsPlayed', 17),
  a('all-chars-won', 'Jeder kann siegen', 'Gewinne mit jedem der 16 Charaktere mindestens ein Match.', '🎭', 'platin', 'distinctCharsWon', 16),
  a('maps-won-8', 'Halbe Welt erobert', 'Gewinne auf 8 verschiedenen Maps.', '🚩', 'platin', 'distinctMapsWon', 8),
  a('wins-100', 'Hundert Siege', 'Gewinne insgesamt 100 Matches.', '🏆', 'platin', 'wins', 100),
  a('matches-250', 'Dauerbrenner', 'Spiele insgesamt 250 Matches.', '🎮', 'platin', 'matches', 250),
  a('sprites-1000', 'Tausend Flammen', 'Sammle insgesamt 1.000 Sprite-Flammen.', '🔥', 'platin', 'sprites', 1000),
  a('stomps-250', 'Stomp-Meister', 'Lande insgesamt 250 Stomps.', '🥾', 'platin', 'stomps', 250),
  a('online-wins-50', 'Online-Champion', 'Gewinne 50 Online-Matches.', '🌐', 'platin', 'onlineWins', 50, { mode: 'online' }),
  a('perfect-rounds-10', 'Fehlerfrei', 'Schaffe 10 perfekte Runden.', '💯', 'platin', 'perfectRounds', 10),
  a('comebacks-10', 'Niemals aufgeben', 'Schaffe 10 Comeback-Siege.', '↩️', 'platin', 'comebacks', 10),
  a('grenade-double-hits-10', 'Doppel-Bumm-Meister', 'Lande 10 Granaten-Doppel-Hits.', '💥', 'platin', 'grenadeDoubleHits', 10),
  a('playtime-10h', 'Zehn Stunden Arena', 'Spiele insgesamt 10 Stunden.', '⏰', 'platin', 'playtimeSec', 36000),
  botWin[8] // Bot Stufe 9
];

const DIAMANT = [
  a('all-maps-won', 'Meister aller Maps', 'Gewinne auf allen 17 Maps mindestens ein Match.', '🌍', 'diamant', 'distinctMapsWon', 17),
  a('wins-500', 'Fünfhundert Siege', 'Gewinne insgesamt 500 Matches.', '🏆', 'diamant', 'wins', 500),
  a('online-wins-200', 'Online-Legende', 'Gewinne 200 Online-Matches.', '🌐', 'diamant', 'onlineWins', 200, { mode: 'online' }),
  a('sprites-5000', 'Flammenmeer', 'Sammle insgesamt 5.000 Sprite-Flammen.', '🌊', 'diamant', 'sprites', 5000),
  a('stomps-1000', 'Tausend Köpfe', 'Lande insgesamt 1.000 Stomps.', '👟', 'diamant', 'stomps', 1000),
  a('perfect-rounds-25', 'Unantastbar', 'Schaffe 25 perfekte Runden.', '💎', 'diamant', 'perfectRounds', 25),
  a('climbs-500', 'Gipfelstürmer', 'Klettere insgesamt 500-mal an Ranken oder Seilen.', '🏔️', 'diamant', 'climbs', 500),
  botWin[9] // Bot Stufe 10 „Unbesiegbar"
];

const LEGENDAER = [
  a('bot-win-10-x5', 'Unbesiegbar? Von wegen!', 'Besiege den Bot auf Stufe 10 (Unbesiegbar) insgesamt 5-mal.', '👑', 'legendaer', 'botWins:10', 5, { botLevel: 10, mode: 'cpu' }),
  a('wins-1000', 'Tausend Siege', 'Gewinne insgesamt 1.000 Matches.', '🏆', 'legendaer', 'wins', 1000),
  a('sprites-10000', 'Zehntausend Flammen', 'Sammle insgesamt 10.000 Sprite-Flammen.', '☀️', 'legendaer', 'sprites', 10000),
  a('playtime-100h', 'Hundert Stunden Sprite n Run', 'Spiele insgesamt 100 Stunden.', '🌟', 'legendaer', 'playtimeSec', 360000)
];

const COLLECTION_ACH = [
  a('collection-first', 'Erste Sammlung', 'Sammle deine erste charakter-eigene Sprite-Art.', '✨', 'bronze', 'distinctCollection', 1),
  a('collection-8', 'Halbe Sammlung', 'Sammle 8 verschiedene Charakter-Sprite-Arten.', '🎨', 'gold', 'distinctCollection', 8),
  a('collection-all', 'Komplette Collection', 'Sammle alle 16 Charakter-Sprite-Arten.', '🌈', 'platin', 'distinctCollection', 16),
  a('map-win-christmas', 'Winter-Wunderland', 'Gewinne ein Match auf dem Weihnachtsmarkt.', '🎄', 'gold', 'mapWins:christmas', 1, { map: 'christmas' })
];
export const ACHIEVEMENTS = [...BRONZE, ...SILBER, ...GOLD, ...PLATIN, ...DIAMANT, ...LEGENDAER, ...COLLECTION_ACH];
const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENTS.map(x => [x.id, x]));

// --- Karten-Design --------------------------------------------------------
// Ein Hintergrund pro Map (Farben aus dem Map-Theme). Die ersten vier sind
// frei, der Rest wird durch Spielen/Gewinnen der Map freigeschaltet.
export const CARD_BACKGROUNDS = COURSES.map((c, i) => ({
  id: `bg-${c.id}`,
  name: c.name,
  gradient: [c.theme.skyTop, c.theme.accent],
  pattern: c.theme.deco,
  unlock: i < 4 ? null
    : (c.id === 'ghosthouse' || c.id === 'cybercity')
      ? `map-win-${c.id}` : `map-play-${c.id}`
}));

export const CARD_BANNERS = [
  { id: 'banner-sprite',   name: 'Sprite-Flamme',   gradient: ['#ff9a3d', '#ffd83d'], icon: '🔥', unlock: null },
  { id: 'banner-ninja',    name: 'Schatten-Ninja',  gradient: ['#232946', '#7dd7ff'], icon: '🥷', unlock: null },
  { id: 'banner-cowboy',   name: 'Wilder Westen',   gradient: ['#d9a05b', '#e65100'], icon: '🤠', unlock: 'char-win-cowboy' },
  { id: 'banner-ghost',    name: 'Geisterhaus',     gradient: ['#33264d', '#b8f1ff'], icon: '👻', unlock: 'map-win-ghosthouse' },
  { id: 'banner-cyber',    name: 'Neon-City',       gradient: ['#ff2ea6', '#00e5ff'], icon: '🌆', unlock: 'map-win-cybercity' },
  { id: 'banner-collector',name: 'Flammensammler',  gradient: ['#ff7043', '#ffee58'], icon: '✨', unlock: 'sprites-1000' },
  { id: 'banner-perfect',  name: 'Fehlerfrei',      gradient: ['#7df9ff', '#ffffff'], icon: '💯', unlock: 'perfect-rounds-10' },
  { id: 'banner-online',   name: 'Online-Held',     gradient: ['#29b6f6', '#7c4dff'], icon: '🌐', unlock: 'online-wins-10' },
  { id: 'banner-bot9',     name: 'Bot-Bezwinger',   gradient: ['#455a64', '#ffd83d'], icon: '🤖', unlock: 'bot-win-9' },
  { id: 'banner-legend',   name: 'Unbesiegbar-Besieger', gradient: ['#ff2ea6', '#ffd83d'], icon: '👑', unlock: 'bot-win-10-x5' }
];

// --- Name / Sanitize ------------------------------------------------------
export function sanitizePlayerName(name, fallback = 'Spieler 1') {
  const clean = (typeof name === 'string' ? name : '')
    // Control-, Bidi- und Zero-Width-Zeichen raus, HTML-Sonderzeichen raus.
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '')
    .replace(/[<>&"'`\\/|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const cut = [...clean].slice(0, MAX_NAME).join('').trim();
  if (cut) return cut;
  const fb = typeof fallback === 'string' && fallback.trim() ? fallback : 'Spieler 1';
  return [...fb.replace(/[<>&"'`\\/|]/g, '').trim()].slice(0, MAX_NAME).join('') || 'Spieler 1';
}

const clampStat = v => (typeof v === 'number' && Number.isFinite(v) && v > 0)
  ? Math.min(Math.floor(v), MAX_STAT) : 0;

function syncDistinct(stats) {
  const count = prefix => Object.keys(stats)
    .filter(k => k.startsWith(prefix) && stats[k] > 0).length;
  stats.distinctMapsPlayed = Math.max(stats.distinctMapsPlayed || 0, count('mapPlays:'));
  stats.distinctMapsWon = Math.max(stats.distinctMapsWon || 0, count('mapWins:'));
  stats.distinctCharsWon = Math.max(stats.distinctCharsWon || 0, count('charWins:'));
  stats.distinctBotLevelsBeaten = Math.max(stats.distinctBotLevelsBeaten || 0, count('botWins:'));
  stats.distinctCollection = Math.max(stats.distinctCollection || 0, count('collection:'));
  return stats;
}

export function defaultProfile(name) {
  return {
    version: 1,
    name: sanitizePlayerName(name),
    favoriteChar: 'astronaut',
    background: CARD_BACKGROUNDS[0].id,
    banner: CARD_BANNERS[0].id,
    emblems: [null, null, null],
    stats: {},
    unlocked: []
  };
}

// Robust gegen kaputte/fremde Daten; migriert alte Feldnamen tolerant
// (playerName/char/achievements/badges/backgroundId/bannerId).
export function sanitizeProfile(raw) {
  const p = defaultProfile();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return p;
  p.name = sanitizePlayerName(raw.name ?? raw.playerName);
  const fav = raw.favoriteChar ?? raw.char ?? raw.character;
  if (CHAR_IDS.includes(fav)) p.favoriteChar = fav;

  const stats = {};
  if (raw.stats && typeof raw.stats === 'object' && !Array.isArray(raw.stats)) {
    for (const [k, v] of Object.entries(raw.stats)) {
      if (!isKnownStatKey(k)) continue;
      const n = clampStat(v);
      if (n > 0) stats[k] = n;
    }
  }
  p.stats = syncDistinct(stats);

  const rawUnlocked = raw.unlocked ?? raw.achievements;
  p.unlocked = Array.isArray(rawUnlocked)
    ? [...new Set(rawUnlocked.filter(id => ACHIEVEMENT_BY_ID.has(id)))] : [];
  const unlockedSet = new Set(p.unlocked);
  const usable = item => item && (!item.unlock || unlockedSet.has(item.unlock));

  const bg = CARD_BACKGROUNDS.find(x => x.id === (raw.background ?? raw.backgroundId));
  if (usable(bg)) p.background = bg.id;
  const bn = CARD_BANNERS.find(x => x.id === (raw.banner ?? raw.bannerId));
  if (usable(bn)) p.banner = bn.id;

  const rawEmblems = raw.emblems ?? raw.badges;
  p.emblems = [0, 1, 2].map(i => {
    const id = Array.isArray(rawEmblems) ? rawEmblems[i] : null;
    return (typeof id === 'string' && unlockedSet.has(id)
      && !(Array.isArray(rawEmblems) && rawEmblems.indexOf(id) < i)) ? id : null;
  });
  return p;
}

// --- Fortschritt / Freischaltung ------------------------------------------
export function progressFor(profile, achievement) {
  const ach = typeof achievement === 'string'
    ? ACHIEVEMENT_BY_ID.get(achievement) : achievement;
  if (!ach) return { value: 0, goal: 0, done: false, raw: 0 };
  const raw = clampStat(profile?.stats?.[ach.stat]);
  return {
    value: Math.min(raw, ach.goal), goal: ach.goal,
    done: raw >= ach.goal, raw
  };
}

export function checkAchievements(profile) {
  if (!profile || typeof profile !== 'object') return [];
  if (!profile.stats || typeof profile.stats !== 'object') profile.stats = {};
  if (!Array.isArray(profile.unlocked)) profile.unlocked = [];
  syncDistinct(profile.stats);
  const have = new Set(profile.unlocked);
  const fresh = [];
  for (const ach of ACHIEVEMENTS) {
    if (have.has(ach.id)) continue;
    if (clampStat(profile.stats[ach.stat]) >= ach.goal) {
      profile.unlocked.push(ach.id);
      have.add(ach.id);
      fresh.push(ach);
    }
  }
  return fresh;
}

export function recordStat(profile, key, amount = 1) {
  if (!profile || typeof profile !== 'object' || !isKnownStatKey(key)) return [];
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return [];
  if (!profile.stats || typeof profile.stats !== 'object') profile.stats = {};
  const cur = clampStat(profile.stats[key]);
  profile.stats[key] = key.endsWith('Best')
    ? Math.min(Math.max(cur, Math.floor(amount)), MAX_STAT)
    : Math.min(cur + Math.floor(amount), MAX_STAT);
  return checkAchievements(profile);
}

// --- XP / Level ------------------------------------------------------------
const RANK_NAMES = [
  [1, 'Neuling'], [2, 'Sprite-Sammler'], [3, 'Sprungtalent'],
  [4, 'Arena-Kämpfer'], [5, 'Sprite-Profi'], [6, 'Flammenmeister'],
  [8, 'Arena-Legende'], [10, 'Sprite-Champion'], [12, 'Unbesiegbar']
];
// Kumulierte XP-Schwelle für Level L (L>=2): 50*L*(L-1) -> 100,300,600,...
const xpThreshold = level => 50 * level * (level - 1);

export function xpFor(profile) {
  const ids = Array.isArray(profile?.unlocked) ? profile.unlocked : [];
  return [...new Set(ids)].reduce(
    (sum, id) => sum + (ACHIEVEMENT_BY_ID.get(id)?.xp || 0), 0);
}

export function levelFor(profile) {
  const xp = xpFor(profile);
  let level = 1;
  while (xp >= xpThreshold(level + 1)) level++;
  const rankName = [...RANK_NAMES].reverse().find(([min]) => level >= min)[1];
  return {
    level, xp, xpNext: xpThreshold(level + 1), rankName,
    xpIntoLevel: xp - xpThreshold(level),
    xpForNext: xpThreshold(level + 1) - xp
  };
}

// --- Öffentliche Karte (Online) -------------------------------------------
export function publicCard(profile) {
  const p = sanitizeProfile(profile);
  return {
    name: p.name,
    favoriteChar: p.favoriteChar,
    background: p.background,
    banner: p.banner,
    emblems: [...p.emblems],
    level: levelFor(p).level,
    wins: clampStat(p.stats.wins),
    achievementsCount: p.unlocked.length
  };
}

export function sanitizePublicCard(raw) {
  const card = publicCard(defaultProfile());
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return card;
  card.name = sanitizePlayerName(raw.name, 'Gegner');
  if (CHAR_IDS.includes(raw.favoriteChar)) card.favoriteChar = raw.favoriteChar;
  // Fremde Karte: Unlocks nicht prüfbar, aber nur bekannte IDs zulassen.
  if (CARD_BACKGROUNDS.some(x => x.id === raw.background)) card.background = raw.background;
  if (CARD_BANNERS.some(x => x.id === raw.banner)) card.banner = raw.banner;
  const seen = new Set();
  card.emblems = [0, 1, 2].map(i => {
    const id = Array.isArray(raw.emblems) ? raw.emblems[i] : null;
    if (typeof id === 'string' && ACHIEVEMENT_BY_ID.has(id) && !seen.has(id)) {
      seen.add(id); return id;
    }
    return null;
  });
  const int = (v, max) => (typeof v === 'number' && Number.isFinite(v))
    ? Math.max(0, Math.min(Math.floor(v), max)) : 0;
  card.level = Math.max(1, int(raw.level, 99));
  card.wins = int(raw.wins, MAX_STAT);
  card.achievementsCount = int(raw.achievementsCount, ACHIEVEMENTS.length);
  return card;
}

// --- Persistenz -------------------------------------------------------------
export function loadProfile(storage) {
  try {
    const rawText = storage?.getItem
      ? storage.getItem(PROFILE_STORAGE_KEY) : storage?.[PROFILE_STORAGE_KEY];
    if (!rawText) return defaultProfile();
    return sanitizeProfile(typeof rawText === 'string' ? JSON.parse(rawText) : rawText);
  } catch {
    return defaultProfile();
  }
}

export function defaultProfileFor(index) {
  const i = Math.max(0, Math.min(PROFILE_COUNT - 1, Math.floor(index) || 0));
  return { ...defaultProfile(), name: `Spieler ${i + 1}` };
}
export function sanitizeProfiles(raw, legacyRaw = null) {
  const list = Array.isArray(raw?.profiles) ? raw.profiles
    : Array.isArray(raw) ? raw : [];
  const profiles = [0, 1, 2, 3].map(i => {
    const src = list[i] ?? (i === 0 ? legacyRaw : null);
    if (!src || typeof src !== 'object') return defaultProfileFor(i);
    const p = sanitizeProfile(src);
    if (!src.name && !src.playerName) p.name = `Spieler ${i + 1}`;
    return p;
  });
  const active = Number.isFinite(raw?.active)
    ? Math.max(0, Math.min(PROFILE_COUNT - 1, Math.floor(raw.active))) : 0;
  return { version: 2, active, profiles };
}
const readKey = (storage, key) => {
  try {
    const raw = storage?.getItem ? storage.getItem(key) : storage?.[key];
    return typeof raw === 'string' ? JSON.parse(raw) : raw ?? null;
  } catch { return null; }
};
export function loadProfiles(storage) {
  const raw = readKey(storage, PROFILES_STORAGE_KEY);
  const legacy = readKey(storage, PROFILE_STORAGE_KEY);
  const store = sanitizeProfiles(raw, legacy);
  // Migration einmalig festschreiben, damit Updates nichts verlieren.
  if (!raw && legacy) saveProfiles(storage, store);
  return store;
}
export function saveProfiles(storage, store) {
  try {
    const clean = sanitizeProfiles(store);
    const text = JSON.stringify(clean);
    if (storage?.setItem) {
      storage.setItem(PROFILES_STORAGE_KEY, text);
      // Alter Einzel-Key = Spieler 1 (Backup / aeltere Versionen).
      storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(clean.profiles[0]));
    } else if (storage && typeof storage === 'object') {
      storage[PROFILES_STORAGE_KEY] = text;
      storage[PROFILE_STORAGE_KEY] = JSON.stringify(clean.profiles[0]);
    } else return false;
    return true;
  } catch { return false; }
}

export function saveProfile(storage, profile) {
  try {
    const text = JSON.stringify(sanitizeProfile(profile));
    if (storage?.setItem) storage.setItem(PROFILE_STORAGE_KEY, text);
    else if (storage && typeof storage === 'object') storage[PROFILE_STORAGE_KEY] = text;
    else return false;
    return true;
  } catch {
    return false;
  }
}
