// Cyborg-Sammelhand (Leon, 2026-12-29): artikulierte Hand
// am eigenen Arm, Stil je Character, Finger je Animation.
import assert from 'node:assert'; import fs from 'node:fs';
import { CHAR_IDS, CYBORG_HAND_STYLES, cyborgHandStyle,
  cyborgHandPose, cyborgHandAngle, armDepthOrder, handDorsalSide, charArt } from '../src/art.js';
const art = fs.readFileSync(new URL('../src/art.js', import.meta.url), 'utf8');
const basic = fs.readFileSync(new URL('../src/basic.js', import.meta.url), 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;

ok(CHAR_IDS.length === 19, '19 Charactere');
for (const id of CHAR_IDS) {
  const st = cyborgHandStyle(charArt(id, 0));
  ok(CYBORG_HAND_STYLES[id] && st.kind && st.width > 0.7 &&
     st.length > 0.8, `Hand-Stil fuer ${id}`);
}
ok(new Set(Object.values(CYBORG_HAND_STYLES).map(s => s.kind)).size >= 10,
  'viele verschiedene Hand-Stile');
ok(cyborgHandStyle(charArt('eduard',0)).width >
   cyborgHandStyle(charArt('ninja',0)).width, 'Eduard wuchtiger als Ninja');
ok(cyborgHandStyle(charArt('ninja',0)).claw >
   cyborgHandStyle(charArt('astronaut',0)).claw, 'Ninja Kralle, Astronaut glatt');

const open = cyborgHandPose('open', 0.5, 0);
const fist = cyborgHandPose('fist', 0.5, 0);
ok(open.curls.length === 4 && mean(open.curls) < 0.2 && open.spread === 1,
  'offene Hand: 4 Finger gespreizt');
ok(mean(fist.curls) > 0.9 && fist.thumb > 0.85, 'Faust geschlossen');
ok(mean(cyborgHandPose('catch', 0.1, 0).curls) <
   mean(cyborgHandPose('catch', 1, 0).curls) - 0.5,
  'Fangen: offen entgegen, dann schliessen');
ok(mean(cyborgHandPose('coin', 0.5, 0).curls) >
   mean(cyborgHandPose('coin', 1, 0).curls) + 0.25,
  'Muenze: Pinzette, in Tasche loslassen');
ok(mean(cyborgHandPose('drink', 0.5, 0).curls) > 0.7,
  'Dose fest gegriffen');
ok(mean(cyborgHandPose('throw', 0.2, 0).curls) >
   mean(cyborgHandPose('throw', 0.9, 0).curls) + 0.5,
  'Werfen: greifen, dann Finger aufreissen');
ok(cyborgHandPose('claw', 0.5, 0).spread === 1 &&
   mean(cyborgHandPose('claw', 0.5, 0).curls) > mean(open.curls),
  'Klaue gespreizt und gekruemmt');
const waveA = cyborgHandPose('wave', 0.5, 0).curls.join(',');
const waveB = cyborgHandPose('wave', 0.5, 0.4).curls.join(',');
ok(waveA !== waveB, 'Winken: Fingerwelle bewegt sich mit Zeit');
ok(cyborgHandPose('idle', 0, 0).curls.join(',') !==
   cyborgHandPose('idle', 0, 0.7).curls.join(','),
  'Idle: Finger atmen leicht mit');
for (const a of ['run','slide','climb','shield','hurt','pound','grab','strike'])
  ok(cyborgHandPose(a, 0.5, 1).curls.every(c => c >= 0 && c <= 1),
    `Pose ${a} gueltig`);

// Verdrahtung online-165: Hand steckt im Atlas-Frame,
// Arm-Tiefe-Logik steuert FX/Lasso in basic.js.
ok(!art.includes('drawCyborgHand'),'kein Rig-Hand-Zeichnen mehr');
for (const a of ["action:'coin'","action:'catch'","action:'grip'",
    "action:'climb'","action:'wave'"])
  ok(basic.includes(a), `basic verdrahtet ${a}`);
ok(basic.includes('Laserpeitsche (Leon): Anticipation = Hand greift'),
  'Grab-Hand greift Peitschen-Griff an der Huefte, Ende = Hitbox');
ok(armDepthOrder(1).join() === 'grab,torso,cannon',
  'Blick rechts: Greifarm hinter Torso, Kanone vorne');
ok(armDepthOrder(-1).join() === 'cannon,torso,grab',
  'Blick links: Arme tauschen Tiefe');
ok(handDorsalSide(1) === -1 && handDorsalSide(-1) === 1,
  'Daumen auf Handruecken-Seite je Blickrichtung');
ok(basic.includes('const drawGrabFx') && basic.includes('const drawCannonFx') &&
   basic.indexOf('if (grabBehind) drawGrabFx(); else drawCannonFx();') <
   basic.indexOf('drawCharacterBody(ctx, bodyP)') &&
   basic.indexOf('drawCharacterBody(ctx, bodyP)') <
   basic.indexOf('if (grabBehind) drawCannonFx(); else drawGrabFx();'),
  'Muenze/Kanonen-FX: hinterer Arm hinter, vorderer vor dem Koerper');
ok(basic.includes('drawItemFlights(false)') &&
   basic.includes('drawItemFlights(true)') &&
   basic.indexOf('drawItemFlights(false)') <
   basic.indexOf('drawDummy(pl, camX)') &&
   basic.indexOf('drawDummy(pl, camX)') <
   basic.indexOf('drawItemFlights(true)'),
  'Item-Flug in Fanghand folgt Greifhand-Tiefe');
console.log(`cyborg-hand tests ${n} ok`);
