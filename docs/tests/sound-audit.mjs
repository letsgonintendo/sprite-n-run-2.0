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

// Countdown-Sounds (Leon online-86): 3,2,1 mit Fall,
// Landung und Jiggle; Start! nur ein Bing, keine Stimme.
for (const marker of ['Fall-Whoosh','Landungs-Thud','Jiggle-Tick',
  'playStartBing','1567.98','nur ein klarer Bing-Sound'])
  ok(basic.includes(marker), 'Countdown-Sound: ' + marker);
ok(!basic.includes('Schtarteru') && !basic.includes('playStartVoice'),
  'Keine Schtarteru-/Japaner-Stimme mehr');
ok(/if \(go\) \{[\s\S]{0,320}snr-game-start[\s\S]{0,160}playStartBing\(\)/.test(basic),
  'Start spielt ausschliesslich den Bing');
console.log('sound-audit countdown ok');
