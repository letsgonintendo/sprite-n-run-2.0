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

// Verdrahtung: Sammelhand am eigenen Arm, kein Overlay
ok(art.includes('drawCyborgHand(ctx, P.backArm.hand') ||
   art.includes('gauntlet(ctx, P.backArm.hand, f, d, P.handPose'),
  'Hand am eigenen Arm');
ok(art.includes("action:'drink'") && art.includes("action:'slide'"),
  'Trinken/Slide Fingerposen');
for (const a of ["action:'coin'","action:'catch'","action:'grip'",
    "action:'climb'","action:'claw'","action:'wave'","action:'throw'"])
  ok(basic.includes(a), `basic verdrahtet ${a}`);
ok(basic.includes('drawCyborgHand(ctx, { x: hand.x - f * 15') ||
   basic.includes('Greifklaue ist die andere Cyborg-Hand'),
  'Grab-Klaue artikuliert, Spitzen am Hitbox-Ende');
ok(!art.includes('Finger-Fugen'), 'alte Scheiben-Hand entfernt');
// Anatomie (Leon 2026-12-29): Hand folgt dem Unterarm
for (const [ex, ey, hx, hy] of [[0,0,20,0],[0,0,0,20],[0,0,-14,14],
    [10,50,30,38],[0,0,-6,-22],[5,5,5,-15]]) {
  const want = Math.atan2(hy - ey, hx - ex);
  ok(Math.abs(cyborgHandAngle({x:ex,y:ey},{x:hx,y:hy}) - want) < 1e-9,
    `Hand in Unterarm-Achse ${ex},${ey}->${hx},${hy}`);
}
ok(Math.abs(cyborgHandAngle({x:0,y:0},{x:20,y:0}, 2) - 0.55) < 1e-9,
  'Handgelenk-Biegung anatomisch begrenzt');
ok(Math.abs(cyborgHandAngle({x:0,y:0},{x:20,y:0}, -2) + 0.55) < 1e-9,
  'Handgelenk-Biegung andere Seite begrenzt');
ok(art.includes('P.backArm.elbow') && art.includes('P.drinkArm.elbow') &&
   art.includes('S.topElbow'), 'Alle Hand-Posen mit Ellenbogen');
ok(!basic.includes('handAngle('), 'Keine festen Hand-Winkel mehr');
ok(art.includes('Handgelenk-Gelenk'), 'Handgelenk-Anschluss gezeichnet');
// Arm-Tiefe (Leon 2026-12-29): Greifarm hinter Koerper,
// Kanone vorne; Umdrehen tauscht die Tiefe beider Arme.
ok(armDepthOrder(1).join() === 'grab,torso,cannon',
  'Blick rechts: Greifarm hinter Torso, Kanone vorne');
ok(armDepthOrder(-1).join() === 'cannon,torso,grab',
  'Blick links: Arme tauschen Tiefe');
ok(armDepthOrder(1)[0] !== armDepthOrder(-1)[0] &&
   armDepthOrder(1)[2] !== armDepthOrder(-1)[2],
  'Hinterer Arm wird vorne und umgekehrt');
const direct = art.slice(art.indexOf('function drawCharacterBodyDirect'));
ok(direct.indexOf('if (grabBehind) { drawGrabArm(); drawDrinkArm(); }') <
   direct.indexOf('drawTorso(ctx, P)') &&
   direct.indexOf('drawTorso(ctx, P)') <
   direct.indexOf('if (grabBehind) drawCannonArm();'),
  'Zeichenreihenfolge: hinterer Arm, Torso, vorderer Arm');
ok(direct.includes('else drawCannonArm();') &&
   direct.includes('else { drawGrabArm(); drawDrinkArm(); }'),
  'Beide Blickrichtungen verdrahtet, Trinkarm = Greifarm-Tiefe');
// Handruecken statt Hand-Innenseite (Leon)
ok(handDorsalSide(1) === -1 && handDorsalSide(-1) === 1,
  'Daumen auf Handruecken-Seite je Blickrichtung');
ok(art.includes('Sehnen-Kabeln') && art.includes('Knoechel-Panzer') &&
   !art.includes('Handflaechen-Kern in der Mitte') === false,
  'Handruecken-Platten mit Sehnen zu den Knoecheln');
ok(!art.includes('disc(ctx, -0.6, 0, 3.1 * W'),
  'Kein Handflaechen-Kern mehr');
// Arm-Animationen in Arm-Tiefe (Leon 2026-12-29 15:44):
// hinterer Arm hinter Koerper, vorderer vor Koerper -
// auch Slide, Muenze in Greifhand, Kanonen-FX, Item-Flug.
const slide = art.slice(art.indexOf('function drawSlideBody'),
  art.indexOf('function drawCharacterBodyDirect'));
ok(slide.includes("armDepthOrder(f)[0] === 'grab'") &&
   slide.indexOf('if (grabBehind) drawTopArm(); else drawSupportArm();') <
   slide.indexOf('drawHead(ctx') &&
   slide.indexOf('drawHead(ctx') <
   slide.indexOf('if (grabBehind) drawSupportArm(); else drawTopArm();'),
  'Slide: hinterer Arm vor Torso/Kopf, vorderer danach, Tausch je Blick');
ok(basic.includes('const drawGrabFx') && basic.includes('const drawCannonFx') &&
   basic.indexOf('if (grabBehind) drawGrabFx(); else drawCannonFx();') <
   basic.indexOf('drawCharacterBody(ctx, {') &&
   basic.indexOf('drawCharacterBody(ctx, {') <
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
