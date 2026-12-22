// V10 Profil: Achievements, Sanitize, Level, PublicCard, Persistenz.
import assert from 'node:assert/strict';
import { CHARACTERS } from '../src/config.js';
import { COURSES } from '../src/courses.js';
import {
  RARITIES, ACHIEVEMENTS, CARD_BACKGROUNDS, CARD_BANNERS,
  defaultProfile, sanitizeProfile, sanitizePlayerName,
  recordStat, checkAchievements, progressFor, xpFor, levelFor,
  publicCard, sanitizePublicCard, loadProfile, saveProfile,
  PROFILE_STORAGE_KEY
} from '../src/profile.js';

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };

// --- 100 Achievements, eindeutige IDs, Verteilung -------------------------
ok(ACHIEVEMENTS.length === 103, `exakt 103 Achievements (100+3 neue Helden) (${ACHIEVEMENTS.length})`);
ok(new Set(ACHIEVEMENTS.map(x => x.id)).size === 103, 'IDs eindeutig');
const dist = {};
for (const x of ACHIEVEMENTS) dist[x.rarity] = (dist[x.rarity] || 0) + 1;
assert.deepEqual(dist, { bronze: 30, silber: 25, gold: 23, platin: 13, diamant: 8, legendaer: 4 });
n++;
ok(RARITIES.length === 6 && RARITIES.every(r => r.color && r.glow && r.rare > 0), 'Rarities komplett');
for (const x of ACHIEVEMENTS) {
  ok(x.name && x.desc && x.icon && x.stat && x.goal > 0 && x.xp > 0, `Felder: ${x.id}`);
  ok(RARITIES.some(r => r.id === x.rarity), `Rarity gültig: ${x.id}`);
}
// Seltenheit steigt mit XP
const xpByRarity = Object.fromEntries(RARITIES.map(r =>
  [r.id, ACHIEVEMENTS.find(x => x.rarity === r.id).xp]));
ok(RARITIES.every((r, i) => i === 0 || xpByRarity[r.id] > xpByRarity[RARITIES[i - 1].id]),
  'XP steigt mit Seltenheit');

// --- Abdeckung: Maps, Charaktere, Bot 1..10, Items ------------------------
ok(COURSES.length === 16 && CHARACTERS.length === 16, '16 Maps, 13 Charaktere (Quelle)');
for (const c of COURSES) {
  ok(ACHIEVEMENTS.some(x => x.map === c.id), `Map abgedeckt: ${c.id}`);
}
ok(ACHIEVEMENTS.some(x => x.map === 'cybercity' && x.stat === 'mapWins:cybercity'), 'Cyberpunk-Sieg');
ok(ACHIEVEMENTS.some(x => x.map === 'ghosthouse' && x.stat === 'mapWins:ghosthouse'), 'Geisterhaus-Sieg');
for (const c of CHARACTERS) {
  ok(ACHIEVEMENTS.some(x => x.char === c.id && x.stat === `charWins:${c.id}`),
    `Charakter abgedeckt: ${c.id}`);
}
for (let lvl = 1; lvl <= 10; lvl++) {
  ok(ACHIEVEMENTS.some(x => x.botLevel === lvl && x.stat === `botWins:${lvl}`),
    `Bot Stufe ${lvl} abgedeckt`);
}
for (const stat of ['grenadeDoubleHits', 'shurikenHits', 'frostHits', 'smokeUses',
  'shieldBlocks', 'coreHits', 'canUses', 'climbs', 'coins', 'comebacks',
  'perfectRounds', 'onlineWins', 'matches', 'wins', 'playtimeSec',
  'stomps', 'pounds', 'pushes', 'sprites']) {
  ok(ACHIEVEMENTS.some(x => x.stat === stat), `Stat abgedeckt: ${stat}`);
}

// --- Hintergründe / Banner -------------------------------------------------
ok(CARD_BACKGROUNDS.length >= 12, '>=12 Hintergründe');
ok(CARD_BANNERS.length >= 8, '>=8 Banner');
const achIds = new Set(ACHIEVEMENTS.map(x => x.id));
for (const bg of CARD_BACKGROUNDS) {
  ok(bg.gradient.length === 2 && bg.pattern, `Hintergrund-Felder: ${bg.id}`);
  ok(bg.unlock === null || achIds.has(bg.unlock), `Hintergrund-Unlock gültig: ${bg.id}`);
}
for (const bn of CARD_BANNERS) {
  ok(bn.gradient.length === 2 && bn.icon, `Banner-Felder: ${bn.id}`);
  ok(bn.unlock === null || achIds.has(bn.unlock), `Banner-Unlock gültig: ${bn.id}`);
}
ok(CARD_BACKGROUNDS.some(x => x.unlock) && CARD_BANNERS.some(x => x.unlock), 'freischaltbare Designs');
ok(CARD_BACKGROUNDS.some(x => !x.unlock) && CARD_BANNERS.some(x => !x.unlock), 'freie Designs');

// --- Freischaltung + keine Doppel ------------------------------------------
const p = defaultProfile('Leon');
let fresh = recordStat(p, 'matches');
ok(fresh.some(x => x.id === 'first-match'), 'erstes Match schaltet frei');
ok(p.unlocked.includes('first-match'), 'unlocked gespeichert');
fresh = recordStat(p, 'matches');
ok(!fresh.some(x => x.id === 'first-match'), 'kein Doppel-Unlock');
ok(new Set(p.unlocked).size === p.unlocked.length, 'unlocked ohne Duplikate');
ok(recordStat(p, 'gibts-nicht').length === 0 && !('gibts-nicht' in p.stats), 'fremder Stat ignoriert');
ok(recordStat(p, 'wins', -5).length === 0 && !p.stats.wins, 'negativer Betrag ignoriert');
ok(recordStat(p, 'wins', NaN).length === 0, 'NaN ignoriert');

// Spezial-Stats + abgeleitete Distinct-Zähler
const p2 = defaultProfile();
recordStat(p2, 'mapWins:cybercity');
ok(p2.unlocked.includes('map-win-cybercity'), 'Cyberpunk-Sieg-Achievement');
ok(p2.stats.distinctMapsWon === 1, 'distinctMapsWon automatisch');
recordStat(p2, 'botWins:10');
ok(p2.unlocked.includes('bot-win-10'), 'Bot 10 besiegt (Diamant)');
ok(!p2.unlocked.includes('bot-win-10-x5'), 'Bot 10 x5 noch nicht');
recordStat(p2, 'botWins:10', 4);
ok(p2.unlocked.includes('bot-win-10-x5'), 'Bot 10 x5 (Legendär)');
ok(checkAchievements(p2).length === 0, 'checkAchievements: nichts doppelt');

// Fortschritt
const p3 = defaultProfile();
recordStat(p3, 'sprites', 30);
const prog = progressFor(p3, 'sprites-50');
ok(prog.value === 30 && prog.goal === 50 && prog.done === false, 'Fortschritt 30/50');
recordStat(p3, 'sprites', 100);
const prog2 = progressFor(p3, ACHIEVEMENTS.find(x => x.id === 'sprites-50'));
ok(prog2.done === true && prog2.value === 50 && prog2.raw === 130, 'Fortschritt gedeckelt + raw');

// --- Sanitize: böser Name / HTML / fremde IDs / negative Stats -------------
ok(sanitizePlayerName('<script>alert(1)</script>') === 'scriptalert(1)script'.slice(0, 16),
  'HTML-Zeichen entfernt');
ok(!/[<>&]/.test(sanitizePlayerName('<b>Leon</b> & "Co"')), 'keine HTML-Zeichen übrig');
ok(sanitizePlayerName('A'.repeat(40)).length === 16, 'Name max 16 Zeichen');
ok(sanitizePlayerName('   ') === 'Spieler 1', 'leer -> Fallback');
ok(sanitizePlayerName(null) === 'Spieler 1', 'null -> Fallback');
ok(sanitizePlayerName('Le\u0000on\u202E') === 'Leon', 'Control/Bidi entfernt');
ok(sanitizePlayerName('Leon der Große') === 'Leon der Große', 'Umlaute bleiben');

const dirty = sanitizeProfile({
  name: '<img src=x onerror=alert(1)>',
  favoriteChar: 'mario',
  background: 'bg-cybercity',          // nicht freigeschaltet
  banner: 'banner-legend',             // nicht freigeschaltet
  emblems: ['first-win', 'fremd', 'first-win'],
  stats: { wins: -3, sprites: 12.9, stomps: Infinity, coins: 'viel',
    'mapWins:cybercity': 2, 'mapWins:narnia': 5, hack: 999 },
  unlocked: ['first-win', 'fremd-id', 'first-win', 42]
});
ok(!/[<>&]/.test(dirty.name) && dirty.name.length <= 16, 'Profil-Name sauber');
ok(dirty.favoriteChar === 'astronaut', 'fremder Charakter -> Standard');
ok(dirty.background === CARD_BACKGROUNDS[0].id, 'gesperrter Hintergrund -> Standard');
ok(dirty.banner === CARD_BANNERS[0].id, 'gesperrtes Banner -> Standard');
assert.deepEqual(dirty.emblems, ['first-win', null, null]); n++;
ok(!dirty.stats.wins && dirty.stats.sprites === 12 && !dirty.stats.stomps
  && !dirty.stats.coins && !dirty.stats.hack, 'Stats: nur endliche >= 0, fremde raus');
ok(dirty.stats['mapWins:cybercity'] === 2 && !dirty.stats['mapWins:narnia'],
  'Spezial-Stats nur bekannte Maps');
ok(dirty.stats.distinctMapsWon === 1, 'Distinct aus Spezial-Stats rekonstruiert');
assert.deepEqual(dirty.unlocked, ['first-win']); n++;
assert.deepEqual(sanitizeProfile(null), defaultProfile()); n++;
assert.deepEqual(sanitizeProfile('kaputt'), defaultProfile()); n++;
ok(sanitizeProfile({ stats: { wins: 1e12 } }).stats.wins <= 9_999_999, 'Stats gedeckelt');
// Freigeschaltetes Design bleibt wählbar
const earned = sanitizeProfile({
  background: 'bg-cybercity', banner: 'banner-cyber',
  unlocked: ['map-win-cybercity']
});
ok(earned.background === 'bg-cybercity' && earned.banner === 'banner-cyber',
  'freigeschaltetes Design bleibt');
// Migration alter Feldnamen
const migrated = sanitizeProfile({ playerName: 'Alt', char: 'ninja', achievements: ['first-win'] });
ok(migrated.name === 'Alt' && migrated.favoriteChar === 'ninja'
  && migrated.unlocked.includes('first-win'), 'Migration tolerant');

// --- Level / XP -------------------------------------------------------------
const p4 = defaultProfile();
let lv = levelFor(p4);
ok(lv.level === 1 && lv.xp === 0 && lv.xpNext === 100 && lv.rankName, 'Level 1 Start');
recordStat(p4, 'matches'); recordStat(p4, 'wins'); // 2x Bronze = 20 XP (+ first-round? nein)
ok(xpFor(p4) === 20, `XP aus Achievements (${xpFor(p4)})`);
const maxed = sanitizeProfile({ unlocked: ACHIEVEMENTS.map(x => x.id) });
lv = levelFor(maxed);
ok(lv.xp === ACHIEVEMENTS.reduce((s, x) => s + x.xp, 0), 'Max-XP = Summe aller');
ok(lv.level >= 10 && lv.xpNext > lv.xp, `Max-Level ${lv.level}, Rang ${lv.rankName}`);

// --- PublicCard --------------------------------------------------------------
const p5 = defaultProfile('<b>Leon</b>');
recordStat(p5, 'wins', 7);
recordStat(p5, 'matches', 9);
p5.emblems = ['first-win', null, 'first-match'];
const card = publicCard(p5);
ok(card.name === 'bLeonb' && card.wins === 7 && card.achievementsCount >= 2
  && card.emblems.length === 3 && card.level >= 1, 'PublicCard sicher + komplett');
ok(!('stats' in card) && !('unlocked' in card), 'PublicCard ohne Rohdaten');

const evilCard = sanitizePublicCard({
  name: '<script>x</script>'.repeat(5), favoriteChar: 'bowser',
  background: 'bg-hack', banner: 42,
  emblems: ['first-win', 'first-win', 'fremd'],
  level: 99999, wins: -10, achievementsCount: 5000
});
ok(!/[<>&]/.test(evilCard.name) && evilCard.name.length <= 16, 'Fremde Karte: Name sauber');
ok(evilCard.favoriteChar === 'astronaut' && evilCard.background === CARD_BACKGROUNDS[0].id
  && evilCard.banner === CARD_BANNERS[0].id, 'Fremde Karte: fremde IDs -> Standard');
assert.deepEqual(evilCard.emblems, ['first-win', null, null]); n++;
ok(evilCard.level === 99 && evilCard.wins === 0 && evilCard.achievementsCount === 103,
  'Fremde Karte: Zahlen gedeckelt');
assert.deepEqual(sanitizePublicCard(null).emblems, [null, null, null]); n++;

// --- Persistenz ---------------------------------------------------------------
const store = new Map();
const storage = {
  getItem: k => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v)
};
ok(saveProfile(storage, p5) === true, 'saveProfile ok');
ok(store.has(PROFILE_STORAGE_KEY), 'richtiger Storage-Key');
const loaded = loadProfile(storage);
ok(loaded.name === p5.name && loaded.stats.wins === 7
  && loaded.unlocked.includes('first-win'), 'loadProfile round-trip');
store.set(PROFILE_STORAGE_KEY, '{kaputtes json');
assert.deepEqual(loadProfile(storage), defaultProfile()); n++;
store.set(PROFILE_STORAGE_KEY, JSON.stringify({ playerName: 'Altstand', stats: { wins: 3 } }));
ok(loadProfile(storage).name === 'Altstand', 'alter Stand migriert');
assert.deepEqual(loadProfile(null), defaultProfile()); n++;
ok(saveProfile(null, p5) === false, 'save ohne Storage -> false');

console.log(`v10-profile: ${n} Checks OK · Verteilung`, dist,
  `· Hintergründe ${CARD_BACKGROUNDS.length}, Banner ${CARD_BANNERS.length}`,
  `· Max-XP ${xpFor(maxed)}, Max-Level ${levelFor(maxed).level}`);
