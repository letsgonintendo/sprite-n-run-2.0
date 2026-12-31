// Sound/Map-Runde (online-130 dokumentiert/getestet, Code
// lag bereits im online-123-Commit): Victory-/Defeat-Thema
// + Jingle je nach lokalem Sieger, Menue-Sounds orchestral
// statt Sinus, MAP_SIGNATURES fuer alle 17 Maps.
import assert from 'node:assert'; import fs from 'node:fs';
import { MUSIC_THEMES, MUSIC_GENRES, MUSIC_JINGLES,
  MENU_SOUND_SPEC, MUSIC_INSTRUMENTS, matchEndKindFor,
  themeForCourse } from '../src/music.js';
import { MAPS, MAP_SIGNATURES } from '../src/maps.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// Victory/Defeat: eigene Themen + Genres, langsamer Moll-
// Defeat gegen schnelle Dur-Fanfare.
for (const id of ['victory', 'defeat']) {
  ok(MUSIC_THEMES[id] && MUSIC_GENRES[id], id + ' Thema+Genre');
  ok(themeForCourse(id) === id, id + ' direkt startbar');
}
ok(MUSIC_THEMES.victory.bpm > MUSIC_THEMES.defeat.bpm,
  'Victory schneller als Defeat');
ok(MUSIC_JINGLES.win.join() === MUSIC_JINGLES.victory.join() &&
   MUSIC_JINGLES.lose.join() === MUSIC_JINGLES.defeat.join(),
  'win=victory, lose=defeat Jingle');
ok(MUSIC_JINGLES.victory.at(-1)[0] > MUSIC_JINGLES.victory[0][0],
  'Victory-Jingle steigt');
ok(MUSIC_JINGLES.defeat.at(-1)[0] < MUSIC_JINGLES.defeat[0][0],
  'Defeat-Jingle faellt');

// Wer hoert was: lokaler Sieger Victory, sonst Defeat,
// Zuschauer (keine lokalen Slots) Victory-Fanfare.
ok(matchEndKindFor(0, [0]) === 'victory', 'P1-Sieg lokal Victory');
ok(matchEndKindFor(1, [0]) === 'defeat', 'CPU-Sieg Defeat');
ok(matchEndKindFor(1, [0, 1]) === 'victory', '2P lokal Victory');
ok(matchEndKindFor(1, [1]) === 'victory', 'Online-Gast-Sieg Victory');
ok(matchEndKindFor(0, [1]) === 'defeat', 'Online-Host-Sieg Defeat');
ok(matchEndKindFor(0, []) === 'victory', 'Zuschauer Victory');
ok(matchEndKindFor(0, null) === 'victory', 'keine Slots Victory');

// Menue-Sounds orchestral: jede Art ein Motiv aus echten
// Instrumenten-Samples, kein roher Oszillator.
const kinds = ['nav', 'confirm', 'back', 'pause', 'resume',
  'slider', 'toggle', 'error', 'ready', 'connect', 'start',
  'join', 'leave', 'friend-add', 'friend-remove',
  'friend-block', 'friend-unblock', 'chat-open', 'chat-close',
  'chat-send', 'chat-receive', 'chat-tts'];
for (const kind of kinds) {
  const notes = MENU_SOUND_SPEC[kind];
  ok(Array.isArray(notes) && notes.length >= 1,
    'Menue-Sound ' + kind);
  for (const [midi, delay, dur, inst, gain] of notes)
    ok(midi >= 30 && midi <= 100 && delay >= 0 && dur > 0 &&
       MUSIC_INSTRUMENTS[inst] && gain > 0 && gain <= 1,
      kind + ' Note orchestral: ' + inst);
}
const menus = fs.readFileSync(
  new URL('../src/menus.js', import.meta.url), 'utf8');
ok(menus.includes('matchEndKindFor(w.id,localSlots)') &&
   menus.includes("music.jingle('win')") &&
   menus.includes("music.jingle('defeat')"),
  'Winner Screen Victory/Defeat verdrahtet');
ok(menus.includes('playOrchestralMenuSound'),
  'Menue-Sounds orchestral verdrahtet');

// MapSignatures: alle 17 Maps, Wetter/Mood + 3 Erkennungs-
// Elemente, ins theme und an die Map geschrieben, Karte
// in der Map-Wahl zeigt sie.
ok(MAPS.length === 17, '17 Maps');
ok(Object.keys(MAP_SIGNATURES).length === 17,
  '17 MapSignatures');
const weathers = new Set(['clear', 'rain', 'snow', 'fog']);
const moods = new Set(['day', 'night', 'dark']);
for (const m of MAPS) {
  const sig = MAP_SIGNATURES[m.id];
  ok(sig && m.signature === sig, m.name + ' Signatur an Map');
  ok(weathers.has(sig.weather) && moods.has(sig.mood),
    m.name + ' Wetter/Mood gueltig');
  ok(m.theme.weather === sig.weather &&
     m.theme.mood === sig.mood,
    m.name + ' Wetter/Mood im Theme');
  ok(sig.elements.length === 3 &&
     sig.elements.every(e => typeof e === 'string' && e.length > 3),
    m.name + ' 3 Erkennungs-Elemente');
}
ok(new Set(Object.values(MAP_SIGNATURES)
  .map(s => s.elements.join('|'))).size === 17,
  'Signaturen alle verschieden');
ok(menus.includes('sig.elements.join'),
  'Map-Wahl zeigt Signatur-Elemente');
console.log('sound-map', n, 'ok');
