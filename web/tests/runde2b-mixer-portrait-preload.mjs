// Runde 2B (online-130): restliche play*-Sounds ueber
// Limiter/Mixer, Eat/Vomit an soundVolume, Portrait-Trim in
// Spielerfarbe + Idle-Bob-t, Preload Atlas/BG der gewaehlten
// Map/Charaktere, Crossfade-Ghosting durch Hold/Steal ersetzt.
import assert from 'node:assert'; import fs from 'node:fs';
import { atlasFrameHoldSteal, ATLAS_HOLD_STEAL, leonFrameBlend,
  matchAssetSrcs, preloadMatchAssets, PLAYER_TRIM, CHAR_ANIM }
  from '../src/art.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const read = f => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const basic = read('basic.js'), art = read('art.js'), menus = read('menus.js');

// --- Limiter/Mixer: kein play*-Sound direkt auf destination ---
ok(!basic.includes('.connect(bellCtx.destination)'),
  'basic: kein Sound direkt auf bellCtx.destination');
ok(!menus.includes('.connect(menuAudioCtx.destination)'),
  'menus: kein Menue-SFX direkt auf destination');
for (const fn of ['playEatSprite','playVomitSprite','playSpinWhoosh',
  'playThud','playBlockBreak','playLimbSwoosh','playChargeCrackle',
  'playChargeFire','playPlaneHits','playKiss','playClashBang',
  'playStartBing','playCountdownBeep','playPointJingle','playKillSmash']) {
  const seg = basic.slice(basic.indexOf('function ' + fn));
  const body = seg.slice(0, seg.indexOf('\n  function ', 10));
  ok(body.includes('sfxOut()'), fn + ' laeuft ueber sfxOut()/Mixer');
}
ok(basic.includes('function sfxOut()') &&
   basic.includes('ensureSfxMixer().input()'),
  'sfxOut = Mixer-Eingang (Limiter dahinter)');
ok(!basic.includes('createDynamicsCompressor'),
  'Kill-Smash ohne eigenen Compressor (Mixer-Limiter reicht)');
for (const fn of ['playMenuSound','playDifficultySound','onlineSound']) {
  const seg = menus.slice(menus.indexOf('function ' + fn));
  const body = seg.slice(0, seg.indexOf('\nfunction ', 10));
  ok(body.includes('menuSfxOut()')||body.includes('playMenuSound'), fn + ' ueber Menue-Mixer/Falten');
}
ok(menus.includes('createSfxMixer({audioContext:menuAudioCtx})'),
  'Menue-Mixer teilt menuAudioCtx');
// Stimmen bleiben Stimmen-Kategorie (voiceGain), kein SFX-Limiter.
ok(menus.includes('src.connect(voiceGain)') &&
   menus.includes('g.connect(voiceGain)'),
  'Voice/TTS weiter ueber voiceGain');

// --- Eat/Vomit an soundVolume, nicht voiceVolume ---
ok(basic.includes('vol = (state.soundVolume ?? 0.7) * 0.5'),
  'Eat-Sound an soundVolume');
ok(basic.includes('vol = (state.soundVolume ?? 0.7) * 0.55'),
  'Vomit-Sound an soundVolume');
const eatVomit = basic.slice(basic.indexOf('function playEatSprite'),
  basic.indexOf('const MOVE_SOUND_SPEC'));
ok(!eatVomit.includes('voiceVolume'),
  'Eat/Vomit ohne voiceVolume');

// --- Hold/Steal statt Crossfade-Ghosting ---
ok(ATLAS_HOLD_STEAL.mode === 'hold-steal' &&
   ATLAS_HOLD_STEAL.crossfade === false &&
   ATLAS_HOLD_STEAL.holdUntil === 0.55, 'Hold/Steal-Spec');
ok(atlasFrameHoldSteal({ frame: 6, next: 7, frac: 0 }) === 6 &&
   atlasFrameHoldSteal({ frame: 6, next: 7, frac: 0.54 }) === 6,
  'Hold: aktuelles Frame bleibt opak stehen');
ok(atlasFrameHoldSteal({ frame: 6, next: 7, frac: 0.55 }) === 7 &&
   atlasFrameHoldSteal({ frame: 6, next: 7, frac: 0.99 }) === 7,
  'Steal: naechstes Frame ab 0.55 voll opak');
ok(atlasFrameHoldSteal(null) === 0 &&
   atlasFrameHoldSteal({ frame: 3, frac: 0.9 }) === 3,
  'Hold/Steal robust ohne next');
{ // Ueber einen Lauf-Zyklus: immer genau ein Frame, nie Blend
  const seen = new Set();
  for (let t = 0; t < 1; t += 1 / 240)
    seen.add(atlasFrameHoldSteal(leonFrameBlend('run', t)));
  ok(seen.size >= 5, 'Laufzyklus zeigt seine Frames einzeln');
}
ok(!art.includes('(bl.frac - 0.55) / 0.45') &&
   art.includes('const frame = _frame;'),
  'Atlas-Zeichnen ohne Crossfade-Alpha, ein Frame');

// --- Portrait: Trim Spielerfarbe + Idle-Bob mit t ---
ok(art.includes("trimSilhouette(d.id + ':atlas', _af, trim, _pf)") &&
   art.includes('PLAYER_TRIM[playerId]'),
  'Render-Portrait mit Trim in Spielerfarbe');
ok(art.includes('const ip = _cp ? {scaleY:1} : idlePose(t)') &&
   art.includes('IDLE_SPEC'),
  'Render-Portrait Idle ruhig online-201 (idlePose, kein Zucken)');
ok(!art.includes('Math.sin(t*3)*1.2'),
  'Generischer Portrait-Bob ersetzt');
ok(PLAYER_TRIM.length === 4 && CHAR_ANIM.leon.idleBob > 0,
  'Spielerfarben + Idle-Werte vorhanden');
ok(menus.includes('performance.now() : Date.now()) / 1000') &&
   menus.includes('onAtlasLoad(done'),
  'portraitCanvas uebergibt t an drawPortrait');
ok(menus.includes('portraitCanvas(p.fav,90,126,activeProfile)') &&
   menus.includes('portraitCanvas(pl.charId,90,126,pl.slot)') &&
   menus.includes('portraitCanvas(pl.charId,90,126,i)'),
  'Spieler-Slot an Portrait uebergeben (Profil + Lobby)');
ok(menus.includes('performance.now():Date.now())/1000);'),
  'Titel-Helden mit t statt Phase 0');

// --- Preload Atlas/BG gewaehlte Map/Charaktere ---
const srcs = matchAssetSrcs('flowers', ['leon', 'mori', 'leon', 'nope']);
ok(srcs.includes('assets/bg/meadow.webp?v=online-201'), 'BG der Map (flowers->meadow)');
ok(srcs.some(s=>s.startsWith('assets/chars/leon-atlas.webp')) &&
   srcs.some(s=>s.startsWith('assets/chars/mori-atlas.webp')) &&
   !srcs.some(s=>/assets\/chars\/(leon|mori)\.webp/.test(s)),
  'nur Atlas, kein Standbild der gewaehlten Charaktere');
ok(srcs.length === 3, 'Preload dedupliziert, Unbekannte raus: ' + srcs);
ok(matchAssetSrcs(null, []).length === 0 &&
   matchAssetSrcs('gibtsnicht', ['can']).length === 1,
  'Random/unbekannte Map: nur Charaktere');
ok(preloadMatchAssets({ deco: 'underground', characters: ['can'] })
  .includes('assets/bg/underground.webp?v=online-201'),
  'preloadMatchAssets liefert BG-Src (Node: kein Laden)');
ok(menus.includes('preloadSelectionAssets(); // gespeicherte Auswahl') &&
   menus.includes('preloadSelectionAssets(cfg.course, chars)'),
  'Preload bei Auswahl/Start + Online-Config');
ok(basic.includes('preloadMatchAssets({ deco: state.map?.theme?.deco') &&
   basic.includes('preloadMatchAssets({ deco: next.theme?.deco'),
  'Preload im Matchstart + naechste Random-Map');
console.log('runde2b-mixer-portrait-preload:', n, 'ok');
