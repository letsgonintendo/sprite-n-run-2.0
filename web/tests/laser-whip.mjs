// Laserpeitsche-Grab (Leon 2026-12-29 20:34): Hueft-Coil
// blau + schwarzer Carbon-Griff, Hand wirft aus, Blitze,
// Peitschenhieb-Sound bei Treffer, wabbelig -> straff,
// Wicklung um Koerper/Arme + Zappeln, Heranziehen.
// Gleiche Distanz + Schild-Counter/Strikes/Wuerfe wie bisher.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, tryGrab, GRAB_VARIANTS, grabReach,
  LASER_WHIP_SPEC, LASER_WHIP_ART, whipPullDuration,
  laserWhipPose, CHAR_IDS } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,special:false,
  specialPressed:false,attack:false,attackPressed:false,shield:false,
  shieldPressed:false,grab:false,grabPressed:false,sprintPressed:false };
const grab = { ...idle, grab:true, grabPressed:true };
const holdShield = { ...idle, shield:true };
const DT = 1/120; let n = 0;
const ok = (c,m) => { assert(c,m); n++; };
const ground = s => { for (let i=0;i<40;i++) step(s,[idle,idle],DT); };
const run = (s,i0,k,i1=idle) => { for (let i=0;i<k;i++) step(s,[i0,i1],DT); };

// Spec: blau, schwarzer Carbon-Griff, Wicklungen, Pull-Zeit
ok(LASER_WHIP_SPEC.color === '#38bdf8' &&
   LASER_WHIP_SPEC.grip === '#111827' &&
   LASER_WHIP_ART.coil === '#38bdf8' &&
   LASER_WHIP_ART.grip === '#111827' &&
   LASER_WHIP_SPEC.wrapTurns === 3, 'Blau + schwarzer Griff + 3 Wicklungen');
ok(whipPullDuration(0) === LASER_WHIP_SPEC.pullMin &&
   whipPullDuration(10000) === LASER_WHIP_SPEC.pullMax &&
   whipPullDuration(150) > whipPullDuration(50),
   'Pull-Dauer nach Distanz begrenzt');
// Gleiche Distanz wie bisher (alle Varianten unveraendert)
const expected = { stand:156, shield:156, dash:192, boostgrab:208,
  boostpivot:216, pivot:220, rollcancel:224, tomahawk:168 };
for (const [kind, reach] of Object.entries(expected))
  ok(GRAB_VARIANTS[kind].reach === reach &&
     grabReach({ grabKind:kind }) === reach,
     `Gleiche Distanz ${kind}: ${reach}`);
ok(CHAR_IDS.length === 19, 'Alle 19 Charaktere (Coil ueberall)');

// Wurf: Hand/Peitsche ausgeworfen, wabbelig, Throw-Sound
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 400; p.face = 1; foe.x = 900;
  ok(laserWhipPose(p).state === 'coil', 'Ruhe: zusammengerollt an Huefte');
  step(s,[grab,idle],DT);
  ok(s.moveSoundQueue.includes('whipthrow'), 'Auswurf-Sound');
  run(s,idle,14);
  const pose = laserWhipPose(p);
  ok(pose.state === 'thrown' && pose.wobble > 0,
     'Ausgeworfen + wabbelig');
  ok(!p.holding && !foe.whipBound, 'Whiff: niemand eingewickelt');
}
// Treffer durchs Schild: Crack-Sound, straff, Wicklung, Pull
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 400; p.face = 1; foe.x = 540; foe.face = -1;
  step(s,[idle,{...idle,shield:true,shieldPressed:true}],DT);
  run(s,idle,5,holdShield);
  ok(foe.shielding, 'Gegner im Schild');
  const dist0 = foe.x - p.x;
  step(s,[grab,holdShield],DT);
  let crackAt = -1;
  for (let i=0;i<30;i++) { step(s,[idle,holdShield],DT);
    if (p.holding) { crackAt = i; break; } }
  ok(crackAt >= 0 && p.holding && foe.heldBy === 0 && !foe.shielding,
     'Peitsche greift durchs Schild');
  ok(s.whipCrackCount === 1 &&
     s.moveSoundQueue.includes('whipcrack'),
     'Peitschenhieb-Sound genau beim Treffer');
  ok(foe.whipBound && p.whipPullT > 0 &&
     laserWhipPose(p).state === 'pull' &&
     laserWhipPose(p).taut === 1,
     'Sofort straff + eingewickelt + Pull laeuft');
  const xMid = foe.x;
  run(s,idle,10,holdShield);
  ok(foe.x < xMid && foe.x > p.x, 'Gegner wird herangezogen');
  // Waehrend Pull noch kein Strike/Wurf
  const pct = foe.percent;
  step(s,[grab,idle],DT);
  ok(foe.percent === pct && p.pummelCount === 0,
     'Kein Strike waehrend Heranziehen');
  run(s,idle,60);
  ok(p.whipPullT === 0 && Math.abs(foe.x - (p.x + p.face * (p.w + 6))) < 2,
     'Herangezogen bis neben den Greifer');
  ok(foe.x - p.x < dist0, 'Distanz deutlich kleiner als Trefferpunkt');
  ok(p.holdT > 1.5 && p.holdT <= 2, '2-s-Fenster erst nach Pull');
  // Strikes + Wurf wie bisher, Wicklung loest sich
  step(s,[grab,idle],DT);
  ok(foe.percent === pct - 10 && p.pummelCount === 1 && foe.whipBound,
     'Strike 1 exakt -10 %, weiter eingewickelt');
  run(s,idle,40);
  step(s,[{...idle,right:true},idle],DT);
  ok(!p.holding && foe.heldBy === -1 && !foe.whipBound &&
     foe.vx > 300, 'Vorwaertswurf loest Wicklung');
}
// Dodge weicht aus, kein Crack
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 400; p.face = 1; foe.x = 470; foe.dodgeT = 0.3;
  ok(tryGrab(s,p,foe) === false && !foe.whipBound &&
     !(s.whipCrackCount > 0), 'Dodge: kein Treffer, kein Crack');
}
// Verdrahtung: Coil in art.js (alle Anzeigeorte), Blitze,
// Wicklung/Zappeln, Sounds, Hilfe
{
  const basic = fs.readFileSync(new URL('../src/basic.js', import.meta.url),'utf8');
  const art = fs.readFileSync(new URL('../src/art.js', import.meta.url),'utf8');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url),'utf8');
  ok(art.includes('drawLaserWhipCoil') &&
     art.includes("P.whipState !== 'thrown'") &&
     art.includes('Carbon-Griff'), 'Coil an Huefte in Character-Body');
  ok(basic.includes('Kleine Blitze ueberall an der Peitsche') &&
     basic.includes('Ende wickelt sich um Koerper + Arme') &&
     basic.includes('Eingewickelt (Leon)') &&
     basic.includes('zappelt dagegen an'),
     'Blitze + Wicklung + Zappeln verdrahtet');
  ok(basic.includes("bumpMoveSound(state, 'whipcrack')") &&
     basic.includes("bumpMoveSound(state, 'whipthrow')") &&
     basic.includes('whipcrack:[') && basic.includes('Peitschenhieb'),
     'Wurf- + Peitschenhieb-Sound verdrahtet');
  ok(html.includes('Laserpeitsche') &&
     html.includes('zusammengerollt blau leuchtend an deiner Hüfte') &&
     html.includes('Peitschenhieb-Sound') &&
     html.includes('wickelt sich exakt in seiner aktuellen Drehposition um Körper und Arme'),
     'Hilfe erklaert Laserpeitsche');
}
console.log(`laser-whip: ${n} ok`);
