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
  p.attackKind = kind; p.attackT = cfg.time - (cfg.windup + cfg.active);
  p.hitDone = false;
};

// Richtung bestimmt Schlag, hoch+runter = Seite
ok(attackKindFor({ up:true }) === 'up', 'hoch = Schlag nach oben');
ok(attackKindFor({ down:true }) === 'down', 'runter = Wirbeltritt');
ok(attackKindFor({}) === 'side', 'neutral = Seite');
ok(attackKindFor({ up:true, down:true }) === 'side', 'hoch+runter = Seite');

// Reichweiten: Wirbeltritt (Bein) kuerzer als Seite (Arm)
ok(LEG_LENGTH === DUMMY.thigh + DUMMY.shin, 'Beinlaenge = Ober+Unterschenkel');
ok(FIGHT.spinReach === LEG_LENGTH && FIGHT.spinReach < ARM_LENGTH,
   'Wirbeltritt weniger Reichweite als Seite ' + FIGHT.spinReach + '<' + ARM_LENGTH);

// Hitbox exakt Glied: Seite waagerecht, oben senkrecht, unten beide
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 500; p.face = 1; p.ducking = false;
  fullExt(p, 'side');
  let boxes = attackHitboxes(p), sh = shoulderPoint(p);
  ok(boxes.length === 1 && boxes[0].tipX === sh.x + ARM_LENGTH &&
     boxes[0].h === DUMMY.fistR * 2, 'Seite: Armspitze exakt');
  fullExt(p, 'up');
  boxes = attackHitboxes(p);
  ok(boxes.length === 1 && boxes[0].tipY === sh.y - ARM_LENGTH &&
     boxes[0].w === DUMMY.fistR * 2 && boxes[0].x === sh.x - DUMMY.fistR,
     'Oben: Arm senkrecht, Spitze exakt Armlaenge ueber Schulter');
  p.ducking = true; fullExt(p, 'down');
  boxes = attackHitboxes(p);
  const hip = hipPoint(p);
  ok(boxes.length === 2 && boxes[0].dir === -1 && boxes[1].dir === 1,
     'Wirbeltritt trifft beide Richtungen');
  ok(boxes[0].tipX === hip.x - LEG_LENGTH && boxes[1].tipX === hip.x + LEG_LENGTH,
     'Wirbeltritt: Fussspitzen exakt Beinlaenge links/rechts');
  ok(boxes.every(b => b.y > p.y + DUMMY.h / 2),
     'Wirbeltritt nur auf Beinhoehe, Kopf/Torso offen');
  ok(attackIsActive(p), 'Wirbeltritt aktive Phase');
}

// Schlag nach oben trifft Gegner ueber dem Kopf, Knock nach oben
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 20; p.face = 1;
  foe.x = shoulderPoint(p).x - foe.w / 2; foe.y = p.y - 150; foe.vx = 0; foe.vy = 0;
  step(s, [{ ...idle, up:true, attackPressed:true }, idle], DT);
  ok(p.attackKind === 'up', 'hoch+Angriff startet Schlag nach oben');
  run(s, { ...idle, up:true }, 40);
  ok(foe.hp === FIGHT.hp - 1, 'Schlag nach oben trifft ueber Kopf');
  ok(p.hp === FIGHT.hp, 'Gegner oben stompt dabei nicht');
}
// Schlag nach oben trifft nicht zur Seite
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 500; p.face = 1; foe.x = p.x + 70; foe.y = p.y; foe.vx = 0;
  step(s, [{ ...idle, up:true, attackPressed:true }, idle], DT);
  run(s, idle, 50);
  ok(foe.hp === FIGHT.hp, 'oben schlaegt nicht zur Seite');
}

// Wirbeltritt trifft rechts und links, Knock jeweils weg
for (const side of [1, -1]) {
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 500; p.face = 1;
  foe.x = p.x + side * 44; foe.y = p.y; foe.vx = 0;
  step(s, [{ ...idle, down:true, attackPressed:true }, idle], DT);
  ok(p.attackKind === 'down', 'runter+Angriff startet Wirbeltritt');
  let knocked = 0;
  for (let i = 0; i < 70; i++) { step(s, [idle, idle], DT);
    if (foe.hp < FIGHT.hp && knocked === 0) knocked = foe.vx; }
  ok(foe.hp === FIGHT.hp - 1, 'Wirbeltritt trifft ' + (side > 0 ? 'rechts' : 'links'));
  ok(Math.sign(knocked) === side, 'Wirbel-Knock weg vom Zentrum ' + side);
}
// Wirbeltritt kuerzer als Seite: Gegner zwischen Bein- und Armspitze
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 500; p.face = 1;
  foe.x = hipPoint(p).x + LEG_LENGTH + 4; foe.y = p.y; foe.vx = 0;
  step(s, [{ ...idle, down:true, attackPressed:true }, idle], DT);
  run(s, idle, 70);
  ok(foe.hp === FIGHT.hp, 'hinter Fussspitze kein Wirbel-Treffer');
  foe.x = hipPoint(p).x + LEG_LENGTH + 4; foe.y = p.y; foe.vx = 0; foe.invuln = 0;
  p.attackCd = 0;
  step(s, [{ ...idle, attackPressed:true }, idle], DT);
  run(s, idle, 50);
  ok(foe.hp === FIGHT.hp - 1, 'Seitenschlag erreicht dieselbe Stelle (Arm laenger)');
}
// Tiefe Pose bleibt waehrend Wirbeltritt, auch wenn unten losgelassen
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  step(s, [{ ...idle, down:true, attackPressed:true }, idle], DT);
  run(s, idle, 12);
  ok(p.attackT > 0 && p.ducking === true, 'Wirbel-Pose bleibt tief');
}

// Kopf offen: Stomp von oben trifft waehrend aktivem Wirbeltritt,
// Bein trifft den Stomper nicht vorher, Wirbel wird unterbrochen
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 20; p.face = 1; p.ducking = true;
  const cfg = FIGHT.attacks.down;
  p.attackKind = 'down';
  p.attackT = cfg.time - (cfg.windup + cfg.active * 0.8); // aktive Phase
  p.attackCd = cfg.cooldown; p.hitDone = false;
  ok(attackIsActive(p), 'Wirbel aktiv vor Stomp');
  foe.x = p.x; foe.y = p.y - foe.h + 12; foe.vx = 0; foe.vy = 520;
  step(s, [idle, idle], DT);
  ok(p.hp === FIGHT.hp - 1, 'Stomp auf Kopf trifft waehrend Wirbeltritt');
  ok(foe.hp === FIGHT.hp, 'Bein schuetzt Kopf nicht / trifft Stomper nicht');
  ok(foe.vy < 0, 'Stomper prallt ab');
  ok(p.attackT === 0, 'Stomp unterbricht Wirbeltritt');
}

// Verdrahtung: Touch-Pad hoch/runter, Stick/Kreuz, Tastatur, Hilfe, Cache
{
  const root = new URL('../', import.meta.url).pathname;
  const basic = fs.readFileSync(root + 'src/basic.js', 'utf8');
  const html = fs.readFileSync(root + 'index.html', 'utf8');
  const sw = fs.readFileSync(root + 'sw.js', 'utf8');
  ok(basic.includes('touch.up = v.up') && basic.includes('touch.down = v.down'),
     'Touch-Pad hoch/runter verdrahtet');
  ok(basic.includes('ay < -0.55') && basic.includes('buttons?.[12]') &&
     basic.includes('ay > 0.55') && basic.includes('buttons?.[13]'),
     'Controller Stick/Kreuz hoch+runter');
  ok(basic.includes("keys.has('KeyW') && !attackKey") &&
     basic.includes("keys.has('ArrowUp') && !attackKey"),
     'W/Pfeil hoch + Angriff ohne Sprung');
  ok(basic.includes('Wirbeltritt – Kopf offen'), 'HUD zeigt Kopf offen');
  ok(html.includes('Schlag nach oben') && html.includes('Wirbeltritt in beide Richtungen') &&
     html.includes('Kopf offen'), 'Hilfe erklaert Richtungs-Schlaege');
  ok(html.includes('strikes-1') && sw.includes('strikes-1'), 'Cache-Bust strikes-1');
}
console.log(`strikes tests ${n} ok`);
