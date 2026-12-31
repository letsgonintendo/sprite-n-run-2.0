// Richtungs-Schlaege (Leon): Schlag nach oben, Wirbeltritt nach
// unten in beide Richtungen, weniger Reichweite als Seite,
// Kopf waehrend Wirbeltritt fuer Stomp offen.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, FIGHT, DUMMY, ARM_LENGTH, LEG_LENGTH,
  attackKindFor, attackHitboxes, attackIsActive, shoulderPoint,
  hipPoint, UNIT, WORLD } from '../src/basic.js';
const idle = { left:false, right:false, up:false, down:false, jump:false,
  jumpPressed:false, attackPressed:false, sprintPressed:false };
const DT = 1 / 120;
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const ground = s => { for (let i = 0; i < 40; i++) step(s, [idle, idle], DT); };
const run = (s, inp, steps) => { for (let i = 0; i < steps; i++) step(s, [inp, idle], DT); };
const fullExt = (p, kind) => {
  const cfg = FIGHT.attacks[kind];
  p.attackKind = kind; p.attackT = kind === 'slide' ? cfg.time / 2 : cfg.time - (cfg.windup + cfg.active);
  p.hitDone = false;
};

// Richtung bestimmt Schlag, hoch+runter = Seite
ok(attackKindFor({ up:true }) === 'upswing', 'Boden hoch = Waffenschwung');
ok(attackKindFor({ down:true }) === 'slide', 'runter = Slide (Leon)');
ok(attackKindFor({}) === 'uppercut', 'neutral Boden = Uppercut');
ok(attackKindFor({ up:true, down:true }) === 'uppercut', 'hoch+runter = Uppercut');

// Reichweiten: Wirbeltritt (Bein) kuerzer als Seite (Arm)
ok(LEG_LENGTH === DUMMY.thigh + DUMMY.shin, 'Beinlaenge = Ober+Unterschenkel');
ok(FIGHT.spinReach === LEG_LENGTH && FIGHT.spinReach < ARM_LENGTH,
   'Wirbeltritt weniger Reichweite als Seite ' + FIGHT.spinReach + '<' + ARM_LENGTH);

// Hitbox exakt Glied: Seite waagerecht, oben senkrecht, unten beide
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 500; p.face = 1; p.ducking = false;
  fullExt(p, 'jab2');
  let boxes = attackHitboxes(p), sh = shoulderPoint(p);
  ok(boxes.length === 1 && boxes[0].tipX === sh.x + ARM_LENGTH &&
     boxes[0].h === DUMMY.fistR * 2 + 14, 'Jab2: Armspitze exakt, Box folgt gehobenem Arm');
  fullExt(p, 'dair');
  boxes = attackHitboxes(p);
  const hipUp = hipPoint(p);
  ok(boxes.length === 1 && boxes[0].y + boxes[0].h > hipUp.y + LEG_LENGTH - 12,
     'Dair: Fussspitze Richtung Beinlaenge unter Huefte');
  p.slideDir = 1; fullExt(p, 'slide'); p.attackT = 0.3;
  boxes = attackHitboxes(p);
  ok(boxes.length === 1 && boxes[0].dir === 1,
     'Slide trifft in Blickrichtung');
  ok(boxes[0].y + boxes[0].h >= p.y + DUMMY.h - 2 &&
     boxes[0].y > p.y - 2,
     'Slide-Hitbox = liegende Form, Boden = Fuesse');
  ok(attackIsActive(p), 'Slide aktive Phase');
}

// Schlag nach oben trifft Gegner ueber dem Kopf, Knock nach oben
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 20; p.face = 1;
  foe.x = p.x + 55; foe.y = p.y - 40; foe.vx = 0; foe.vy = 0;
  step(s, [{ ...idle, up:true, attackPressed:true }, idle], DT);
  ok(p.attackKind === 'upswing', 'hoch+Angriff startet Waffenschwung');
  run(s, { ...idle, up:true }, 80);
  ok(foe.percent < 150, 'Waffenschwung trifft ueber Kopf');
  ok(p.percent === 150, 'Gegner oben stompt dabei nicht');
}
// Waffenschwung endet vorne auf dem Boden und trifft dort
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 500; p.face = 1; foe.x = p.x + 70; foe.y = p.y; foe.vx = 0;
  step(s, [{ ...idle, up:true, attackPressed:true }, idle], DT);
  run(s, idle, 80);
  ok(foe.percent < 150, 'Waffenschwung trifft vorne am Boden');
}

// Slide trifft in Blickrichtung, 5 % + vertikal hoch
for (const side of [1]) {
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 500; p.face = 1;
  foe.x = p.x + side * 44; foe.y = p.y; foe.vx = 0;
  step(s, [{ ...idle, down:true, attackPressed:true }, idle], DT);
  ok(p.attackKind === 'slide', 'runter+Angriff startet Slide');
  let thrownVy = 0;
  for (let i = 0; i < 70; i++) { step(s, [idle, idle], DT);
    if (foe.percent < 150 && thrownVy === 0) thrownVy = foe.vy; }
  ok(foe.percent === 145, 'Slide nur -5 %');
  ok(thrownVy < -700, 'Slide wirft vertikal hoch vy=' + thrownVy);
  ok(s.kissCount === 1, 'Kuss-Sound-Trigger beim Slide-Treffer');
}
// Slide-Distanz etwa 3 Character-Laengen
{
  const s = makeState('2p',{enemyCount:0}), p = s.players[0];
  ground(s); p.x = 300; p.face = 1; s.players[1].x = 1500;
  const x0 = p.x;
  step(s, [{ ...idle, down:true, attackPressed:true }, idle], DT);
  run(s, idle, 90);
  ok(Math.abs((p.x - x0) - DUMMY.h * 3) < 45,
     'Slide etwa 3 Laengen: ' + Math.round(p.x - x0));
}
// Verdrahtung: Touch-Pad hoch/runter, Stick/Kreuz, Tastatur, Hilfe, Cache
{
  const root = new URL('../', import.meta.url).pathname;
  const basic = fs.readFileSync(root + 'src/basic.js', 'utf8');
  const html = fs.readFileSync(root + 'index.html', 'utf8');
  const sw = fs.readFileSync(root + 'sw.js', 'utf8');
  ok(basic.includes('touch.up = v.up') && basic.includes('touch.down = v.down'),
     'Touch-Pad hoch/runter verdrahtet');
  ok(basic.includes('ay<-0.55') && basic.includes('Oben:[12]') &&
     basic.includes('ay>0.55') && basic.includes('Unten:[13]'),
     'Controller Stick/Kreuz hoch+runter');
  ok(basic.includes('!attackKey||jumpDistinct') &&
     basic.includes("Oben:['KeyW']") && basic.includes("Oben:['ArrowUp']"),
     'W/Pfeil hoch + Angriff ohne Sprung');
  ok(basic.includes('Slide 💋'), 'HUD zeigt Slide');
  ok(html.includes('Slide') && html.includes('Kuss-Sound'),
     'Hilfe erklaert Slide + Kuss');
  ok(html.includes('online-127') && sw.includes('online-127'), 'Cache-Bust online-127');
}
console.log(`strikes tests ${n} ok`);
