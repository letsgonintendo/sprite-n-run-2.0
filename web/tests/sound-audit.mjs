// Sound-Audit (Leon, 2026-12-29): jede Interaktion/Animation
// loest ihren eigenen Sound aus, inkl. Muenzen (einzeln, +3 aus
// Item-Box, 8-Muenzen-Dose), Item-Box, Dose/Trinken, Gegner.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, collectCoin, giveDose, killEnemy }
  from '../src/basic.js';
const basic = fs.readFileSync(new URL('../src/basic.js', import.meta.url), 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// Alle Sound-Arten haben eine Abspiel-Spezifikation
for (const kind of ['step','sprintstep','jump','triple','doublejump',
  'walljump','land','slide','ladder','ladderoff','duck','shield','grab',
  'poundcancel','coin','coin3','coindose','itembox','chestopen','dose','drink',
  'enemy','enemycoin','dodge','shieldbreak','football','pound',
  'shieldblock','parry','explosion','tank'])
  ok(basic.includes(kind + ':['), 'Sound-Spec fehlt: ' + kind);
// Bestehende Zaehler-Sounds bleiben verdrahtet
for (const c of ['bellCount','eatCount','vomitCount','kissCount',
  'thudCount','limbSwooshCount','chargeFireCount','clashCount',
  'killCount','spinWhooshCount','planeHitCount'])
  ok(basic.includes(c + 'Seen') || basic.includes(c), 'Zaehler: ' + c);

const st = makeState({ players: 2 });
const p = st.players[0];
// Einzelne Muenze
let before = st.moveSoundCount || 0;
collectCoin(st, p);
ok(st.moveSoundCount > before && st.moveSoundKind === 'coin',
  'Coin-Sound beim Einsammeln');
// 8 Muenzen = Dose: Coin+Dose hoerbar
p.coins = 7; before = st.moveSoundCount;
collectCoin(st, p);
ok(st.moveSoundKind === 'coindose' && st.moveSoundCount >= before + 2,
  '8-Muenzen-Dose: coindose');
// Dose direkt
before = st.moveSoundCount; giveDose(st, p);
ok(st.moveSoundCount > before && st.moveSoundKind === 'dose',
  'Dosen-Sound');
// Gegner besiegt (mit Coin)
const e = (st.enemies || [])[0];
if (e) { before = st.moveSoundCount; killEnemy(st, e, p);
  ok(st.moveSoundCount > before && st.moveSoundKind === 'enemycoin',
    'Gegner+Coin-Sound'); }
// Item-Box / +3-Muenzen im Code verdrahtet
ok(basic.includes("bumpMoveSound(state, 'chestopen')"), 'Schatztruhen-Sound');
ok(basic.includes("bumpMoveSound(state, 'pocket')"), 'Muenze-wegstecken-Sound');
ok(basic.includes("bumpMoveSound(state, 'dodge')"), 'Dodge-Sound');
ok(basic.includes("bumpMoveSound(state, 'shieldbreak')"), 'Schildbruch-Sound');

for (const kind of ['shieldblock','parry','explosion','tank'])
  ok(basic.includes("bumpMoveSound(state, '" + kind + "')"),
     'Sound verdrahtet: ' + kind);
console.log('sound-audit:', n, 'ok');

// Countdown-Sounds (Leon online-122): 3,2,1 mit Fall,
// Landung und Jiggle; Start! nur ein Bing, keine Stimme.
for (const marker of ['Fall-Whoosh','Landungs-Thud','Jiggle-Tick',
  'playStartBing','1567.98','nur ein klarer Bing-Sound'])
  ok(basic.includes(marker), 'Countdown-Sound: ' + marker);
ok(!basic.includes('Schtarteru') && !basic.includes('playStartVoice'),
  'Keine Schtarteru-/Japaner-Stimme mehr');
ok(/if \(go\) \{[\s\S]{0,320}snr-game-start[\s\S]{0,160}playStartBing\(\)/.test(basic),
  'Start spielt ausschliesslich den Bing');
console.log('sound-audit countdown ok');

// --- online-122: Respawn-Cooldown, Material-Sounds, Audit ---
{
  const m = await import('../src/basic.js');
  const menus = fs.readFileSync(
    new URL('../src/menus.js', import.meta.url), 'utf8');
  // Countdown: jede Zahl exakt 1 s, Sound jede Sekunde
  ok(m.COUNTDOWN_SECONDS === 3 && m.COUNTDOWN_SLOT_SECONDS === 1,
    'Countdown 3x1s');
  ok(m.countdownNumber({ countdownT: 2.5 }) === 3 &&
     m.countdownNumber({ countdownT: 1.5 }) === 2 &&
     m.countdownNumber({ countdownT: 0.5 }) === 1,
    'Countdown-Zahlen je Sekunde');
  const cs = m.makeState('cpu', { map: 'Grasland' });
  m.startCountdown(cs);
  const beeps0 = cs.countdownBeep;
  for (let i = 0; i < 200; i++) m.step(cs, [{}, null], 1 / 60);
  ok(cs.countdownBeep >= beeps0 + 3,
    'Countdown-Sound jede Sekunde inkl. Start');
  // Respawn: 3 s Cooldown, Anzeige, Tick je Sekunde
  const s = m.makeState('cpu', { map: 'Grasland' });
  s.countdownT = 0; s.goT = 0;
  const victim = s.players[0], foe = s.players[1];
  const lives0 = victim.lives;
  m.handleKO(s, foe, victim);
  ok(victim.respawnWaitT === 3 && victim.respawnShown === 3,
    'Respawn-Cooldown 3s startet');
  ok(victim.lives === lives0 - 1, 'Leben abgezogen');
  ok(s.moveSoundKind === 'respawntick', 'Tick bei 3');
  ok(m.respawnShownNumber(2.4) === 3 &&
     m.respawnShownNumber(1.4) === 2 &&
     m.respawnShownNumber(0.4) === 1 &&
     m.respawnShownNumber(0) === 0, 'Anzeige 3/2/1');
  // Nicht steuerbar/treffbar waehrend Cooldown
  const x0 = victim.x;
  ok(m.hurt(s, foe, victim, 1,
    { percentDamage: 10, x: 300, y: -200 }) === false,
    'im Cooldown nicht treffbar');
  const ticks = [];
  let lastKind = '';
  for (let i = 0; i < 60; i++) {
    m.step(s, [{ right: true }, null], 1 / 60);
    if (s.moveSoundKind !== lastKind) {
      lastKind = s.moveSoundKind; ticks.push(lastKind);
    }
  }
  ok(victim.x === x0 && victim.respawnWaitT > 1.9 &&
     victim.respawnWaitT < 2.1, 'nach 1s noch Cooldown, unbewegt');
  for (let i = 0; i < 130; i++) {
    m.step(s, [{ right: true }, null], 1 / 60);
    if (s.moveSoundKind !== lastKind) {
      lastKind = s.moveSoundKind; ticks.push(lastKind);
    }
  }
  ok(victim.respawnWaitT === 0, 'nach 3s wieder da');
  ok((s.moveSoundQueue||[]).includes('respawntick') && (s.moveSoundQueue||[]).includes('respawn'),
    'Ticks + Respawn-Sound: ' + ticks.join(','));
  ok(victim.invuln > 0, 'Invuln nach Respawn');
  // Material-Sounds: alle 16 Materialien, Phasen hit<crack<break
  const kinds = Object.keys(m.BLOCK_MATERIAL_SOUND);
  ok(kinds.length === 16, '16 Block-Materialien');
  for (const k of kinds) {
    const hit = m.blockMaterialSound(k, 'hit');
    const crack = m.blockMaterialSound(k, 'crack');
    const brk = m.blockMaterialSound(k, 'break');
    ok(hit.gain < crack.gain && crack.gain < brk.gain &&
       hit.duration < crack.duration &&
       crack.duration < brk.duration,
      'Phasen-Staffelung ' + k);
  }
  ok(m.blockMaterialSound('ice', 'break').family === 'glass' &&
     m.blockMaterialSound('cyber', 'break').family === 'metal' &&
     m.blockMaterialSound('meadow', 'break').family === 'wood' &&
     m.blockMaterialSound('castle', 'break').family === 'stone' &&
     m.blockMaterialSound('desert', 'break').family === 'soft',
    'Material-Familien');
  ok(basic.includes("playBlockBreak(state.blockHitKind, false, 'hit')"),
    'Dagegen-Schlagen verdrahtet');
  ok(basic.includes('playBlockBreak(state.blockCrackKind, false, true)'),
    'Anbrechen verdrahtet');
  ok(basic.includes("playBlockBreak(state.blockRespawnKind, false, 'respawn')"),
    'Block-Respawn verdrahtet');
  // Audit-Register: jede Interaktion hat Spec oder Zaehler
  const counterKinds = new Set(['blockhit','blockcrack','blockbreak',
    'blockrespawn']);
  for (const [interaction, kind] of Object.entries(m.SOUND_AUDIT)) {
    if (counterKinds.has(kind)) continue;
    ok(basic.includes(kind + ':[') || basic.includes(kind + ': ['),
      'Audit-Spec ' + interaction + ' -> ' + kind);
  }
  ok(Object.keys(m.SOUND_AUDIT).length >= 90,
    'Audit deckt >=90 Interaktionen ab');
  // Neue Verdrahtungen im Code
  for (const kind of ['dropthrough','pummel','grabrelease',
    'spritesteal','spritespawn','spritedrop','coinrespawn',
    'enemyrespawn','canland','canexpire','chestempty',
    'respawntick','respawn','projectilewall','bombbounce',
    'wallbump','shieldready'])
    ok(basic.includes("'" + kind + "'"), 'Verdrahtet: ' + kind);
  ok(menus.includes("playMenuSound('slider')") &&
     menus.includes("playMenuSound('toggle')"),
    'Menue Slider/Schalter-Sounds');
  console.log('sound-audit online-122 ok');
}

// --- online-122 Zusatz: Death Zone + Stichflamme ---
{
  const m = await import('../src/basic.js');
  const s = m.makeState('cpu', { map: 'Grasland' });
  s.countdownT = 0; s.goT = 0;
  const p = s.players[0];
  // Unten: ganzer Character unter Bildschirmrand
  p.y = m.WORLD.h - 1;
  ok(m.deathZoneFor(p) === null, 'noch 1px sichtbar: lebt');
  p.y = m.WORLD.h;
  ok(m.deathZoneFor(p) === 'bottom', 'ganz unten raus: Death Zone');
  // Oben: 5 Characterlaengen ausserhalb
  p.y = -5 * m.DUMMY.h - p.h + 1;
  ok(m.deathZoneFor(p) === null, 'knapp unter 5 Laengen oben: lebt');
  p.y = -5 * m.DUMMY.h - p.h;
  ok(m.deathZoneFor(p) === 'top', '5 Laengen oben raus: Death Zone');
  // Tod unten: Flamme halbe Map, geneigt entgegen Laufrichtung
  const s2 = m.makeState('cpu', { map: 'Grasland' });
  s2.countdownT = 0; s2.goT = 0;
  const v = s2.players[0]; const lives0 = v.lives;
  v.y = m.WORLD.h + 10; v.vx = 400; v.face = 1;
  m.updateDeathZones(s2, 1 / 60);
  ok(v.lives === lives0 - 1 && v.respawnWaitT === 3,
    'Death Zone unten: Leben weg + 3s Cooldown');
  ok(s2.deathFlames.length === 1 &&
     s2.deathFlames[0].edge === 'bottom', 'Stichflamme unten');
  const pose = m.deathFlamePose(s2.deathFlames[0]);
  ok(pose.height === m.WORLD.h / 2, 'Flamme halbe Map hoch');
  ok(pose.tipDx < 0, 'geneigt entgegen Laufrichtung (rechts)');
  ok(s2.moveSoundQueue.includes('deathflame'), 'Flammen-Sound');
  // Tod oben
  const s3 = m.makeState('cpu', { map: 'Grasland' });
  s3.countdownT = 0; s3.goT = 0;
  const v3 = s3.players[1];
  v3.y = -5 * m.DUMMY.h - v3.h - 5; v3.vx = -400; v3.face = -1;
  m.updateDeathZones(s3, 1 / 60);
  ok(s3.deathFlames.length === 1 &&
     s3.deathFlames[0].edge === 'top', 'Stichflamme oben');
  ok(m.deathFlamePose(s3.deathFlames[0]).tipDx > 0,
    'oben geneigt entgegen Laufrichtung (links)');
  ok(basic.includes('deathFlamePose(fx)'), 'Flamme gezeichnet');
  console.log('sound-audit death-zone ok');
}
