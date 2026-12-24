// V70 (Leon): Profil/Spielername ueber Updates gespeichert, zuletzt
// Ausgewaehltes uebernommen, eigenes Profil je Spieler statt allgemein.
import { readFileSync } from 'node:fs';
const profileLib = await import('../src/profile.js');
const sp = await import('../src/settings-profile.js');
let ok = 0; const t = (c, m) => { if (!c) throw new Error(m); ok++; };
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
t(html.includes('V70') && sw.includes('sprite-n-run-v70'), 'Version V70 + Cache');
t(html.includes('id="profileTabs"') && main.includes('function switchProfile'),
  'Profil-Tabs Spieler 1-4');
const fake = () => { const m = new Map(); return {
  getItem: k => m.has(k) ? m.get(k) : null,
  setItem: (k, v) => m.set(k, String(v)),
  removeItem: k => m.delete(k), _m: m }; };
// Migration: altes Einzel-Profil -> Spieler 1, andere eigenstaendig.
const s1 = fake();
s1.setItem(profileLib.PROFILE_STORAGE_KEY, JSON.stringify({
  name: 'Leon', favoriteChar: 'eduard', stats: { wins: 7 }, unlocked: [] }));
let store = profileLib.loadProfiles(s1);
t(store.profiles.length === 4, '4 eigene Profile');
t(store.profiles[0].name === 'Leon' && store.profiles[0].stats.wins === 7,
  'altes Profil in Spieler 1 migriert');
t(store.profiles[1].name === 'Spieler 2' && !store.profiles[1].stats.wins,
  'Spieler 2 eigenes leeres Profil');
t(!!s1.getItem(profileLib.PROFILES_STORAGE_KEY), 'Migration festgeschrieben');
// Eigenes Profil: Aenderung an P2 laesst P1 unveraendert, active bleibt.
store.profiles[1].name = 'MoriFan';
store.profiles[1].favoriteChar = 'mori';
store.active = 1;
profileLib.saveProfiles(s1, store);
store = profileLib.loadProfiles(s1);
t(store.active === 1, 'zuletzt gewaehltes Profil uebernommen');
t(store.profiles[1].name === 'MoriFan' && store.profiles[0].name === 'Leon',
  'Profile getrennt, nicht allgemein');
// Boot: Standard ueberschreibt vorhandene letzte Auswahl NICHT.
const s2 = fake();
sp.saveMyDefault(s2, {
  'sprite-n-run-v8-menu': JSON.stringify({ course: 'grassland', characters: ['astronaut'] }),
  'sprite-n-run-v10-profile': JSON.stringify({ name: 'StandardName' })
});
s2.setItem('sprite-n-run-v8-menu', JSON.stringify({ course: 'cybercity' }));
s2.setItem('sprite-n-run-v10-profile', JSON.stringify({ name: 'Leon' }));
t(sp.applyMyDefaultAtBoot(s2) === false, 'Boot ueberschreibt nicht');
t(JSON.parse(s2.getItem('sprite-n-run-v8-menu')).course === 'cybercity',
  'zuletzt gewaehlte Map bleibt');
t(JSON.parse(s2.getItem('sprite-n-run-v10-profile')).name === 'Leon',
  'Spielername bleibt ueber Updates');
// Frische Installation: Standard greift weiterhin.
const s3 = fake();
sp.saveMyDefault(s3, {
  'sprite-n-run-v8-menu': JSON.stringify({ course: 'grassland' }) });
t(sp.applyMyDefaultAtBoot(s3) === true &&
  JSON.parse(s3.getItem('sprite-n-run-v8-menu')).course === 'grassland',
  'frisch: Standard angewendet');
// Seed ueberschreibt vorhandene Daten nicht.
const s4 = fake();
s4.setItem('sprite-n-run-v10-profile', JSON.stringify({ name: 'Leon' }));
sp.seedBuiltinDefault(s4);
t(JSON.parse(s4.getItem('sprite-n-run-v10-profile')).name === 'Leon',
  'Seed laesst vorhandenes Profil');
// Snapshot: Card je Spieler, Stats bleiben beim Anwenden.
const s5 = fake();
const st5 = profileLib.loadProfiles(s5);
st5.profiles[2].name = 'EduardFan'; st5.profiles[2].stats = { wins: 3 };
st5.active = 2; profileLib.saveProfiles(s5, st5);
const snap = sp.snapshotSettings(s5);
const cardRaw = snap.values[profileLib.PROFILES_STORAGE_KEY];
t(cardRaw && JSON.parse(cardRaw).profiles[2].name === 'EduardFan' &&
  !cardRaw.includes('wins'), 'Snapshot nur Card-Felder je Spieler');
const s6 = fake();
const st6 = profileLib.loadProfiles(s6);
st6.profiles[2].stats = { wins: 9 }; profileLib.saveProfiles(s6, st6);
sp.applySnapshot(s6, snap);
const after = profileLib.loadProfiles(s6);
t(after.profiles[2].name === 'EduardFan' && after.profiles[2].stats.wins === 9,
  'Anwenden: Name je Spieler, Fortschritt bleibt');
t(after.active === 2, 'aktives Profil im Snapshot');
console.log('v70', ok, 'ok');
