// Lauf/Sprint/Sprung-Animation (Leon 2026-12-29): echte Gangart,
// Sprint-Lean + Jogging-Arme, Sprung-Hocke -> Abstoss -> Landung.
import assert from 'node:assert'; import fs from 'node:fs';
import { gaitLeg, jumpLegPose, LOCOMOTION_SPEC } from '../src/basic.js';
const basic = fs.readFileSync(new URL('../src/basic.js', import.meta.url), 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// Gangzyklus: Beine gegenphasig, Fuss hebt nur in Schwungphase
for (let i = 0; i < 32; i++) {
  const ph = i / 32 * Math.PI * 2;
  const a = gaitLeg(ph, 1, 0), b = gaitLeg(ph, -1, 0);
  ok(Math.abs(a.swing + b.swing) < 1e-9, 'Beine gegenphasig');
  ok(a.footLift >= 0 && b.footLift >= 0, 'Fuss nie unter Boden');
  ok(a.kneeDx > a.footDx * 0.5, 'Knie anatomisch vorne');
}
const strike = gaitLeg(Math.PI / 2, 1, 0);   // Aufsetzen vorne
const swingPh = gaitLeg(0, 1, 0);            // Schwung durch Mitte
const back = gaitLeg(-Math.PI / 2, 1, 0);    // Abstoss hinten
ok(strike.footDx > 15 && strike.footLift < 0.01, 'Aufsetzen vorne am Boden');
ok(swingPh.footLift > 7 && swingPh.kneeLift > 5, 'Schwung: Fuss/Knie heben');
ok(back.footDx < -15, 'Abstoss hinten');
// Sprint: groessere Schritte, mehr Hub
ok(gaitLeg(Math.PI/2,1,1).footDx > strike.footDx + 8, 'Sprint-Schritt groesser');
ok(gaitLeg(0,1,1).footLift > swingPh.footLift + 8, 'Sprint-Hub hoeher');
ok(LOCOMOTION_SPEC.sprintLean >= 10, 'Sprint-Lean deutlich');

// Sprung: Hocke -> Abstoss -> Steigen angezogen -> Fallen bereit
const crouch = jumpLegPose({ vy: -700, jumpT: 0.05, side: 1 });
ok(crouch.crouch > 0.9 && crouch.kneeDx > 16 && crouch.footUp > 10,
  'Hocke beim Absprung: Knie vor, Fuesse unter Koerper');
const push = jumpLegPose({ vy: -600, jumpT: 0.16, side: -1 });
ok(push.push > 0.9 && push.footDx < -18, 'Abstoss: hinteres Bein streckt zurueck');
const rise = jumpLegPose({ vy: -700, jumpT: 0.4, side: 1 });
ok(rise.footUp > 24 && rise.kneeDx > 18, 'Steigen: vorderes Knie angezogen');
const fall = jumpLegPose({ vy: 700, jumpT: 0.8, side: 1 });
ok(fall.footUp < rise.footUp - 15, 'Fallen: Beine Richtung Boden');
ok(jumpLegPose({ vy: 700, jumpT: 0.8, side: -1 }).footUp >= 0, 'Fuss nie unter Bodenlinie');

// Verdrahtung im Draw-Pfad
for (const needle of ['gaitLeg(phase, side, sprintF)', 'pumpGrab', 'pumpCannon',
    'jogArm', '_visSprint', '_visJumpT', 'landCrouch', 'sprintLean',
    'Math.sin(phase) ** 2', 'gaitLeg(runPh, side'])
  ok(basic.includes(needle), 'verdrahtet: ' + needle);
ok(basic.includes('gaitArmPose(pump, sprintF)'), 'Arme offen, Unterarm dreht vor statt hoch');
console.log('locomotion-anim', n, 'checks ok');
