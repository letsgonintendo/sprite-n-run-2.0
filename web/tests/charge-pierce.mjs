// Ladeball-Flug (Leon 2026-12-29 22:00): durch Plattformen
// jeder Groesse, Stopp nur Boden/Itemblock/zerstoerbarer
// Block/Spieler. >30 % schlaegt zerstoerbare Bloecke durch
// und zerstoert sie ohne Schwaechung, <=30 % genau ein
// Angriffs-Treffer am Block und Stopp.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, CHARGE_SPEC, chargePiercesBlocks }
  from '../src/basic.js';
import { stateChecksum } from '../src/online.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,
  special:false,specialPressed:false,attack:false,attackPressed:false,
  shield:false,shieldPressed:false,grab:false,grabPressed:false,
  sprintPressed:false };
const DT = 1/60; let n = 0;
const ok = (c,m) => { assert(c,m); n++; };
function setup(foeX, foeY) {
  const s = makeState('2p');
  for (let i=0;i<40;i++) step(s,[idle,idle],DT);
  const p = s.players[0], foe = s.players[1];
  p.x = 180; p.face = 1; p.vx = 0; p.vy = 0;
  foe.x = foeX; foe.y = foeY; foe.vx = 0; foe.vy = 0;
  foe.percent = 150; foe.invuln = 0; foe.shielding = false;
  s.enemies = [];
  return { s, p, foe };
}
function fire(s, { x, y, r, damage, vx = 600 }) {
  const pr = { kind:'charge', owner:0, x, y, vx, vy:0, r,
    ratio: damage / 60, percentDamage: damage,
    full: damage >= 60, life: 2, originX: x, prevX: x,
    sweptOnce: true };
  s.projectiles.push(pr);
  return pr;
}
const run = (s, frames) => {
  for (let i=0;i<frames;i++) step(s,[idle,idle],DT);
};

ok(CHARGE_SPEC.pierceBlockDamage === 30 &&
   !chargePiercesBlocks({ percentDamage:30 }) &&
   chargePiercesBlocks({ percentDamage:31 }),
   'Durchschlag erst ueber 30 %, nicht bei 30 %');

// Plattform: kleiner und groesster Ball fliegen durch und
// treffen den Spieler dahinter mit vollem Schaden.
for (const [r, damage] of [[6, 8], [62, 60]]) {
  const { s, foe } = setup(950, 168);
  fire(s, { x:560, y:216, r, damage });
  for (let i=0;i<90;i++) { foe.x=950; foe.y=168; foe.vx=0; foe.vy=0;
    step(s,[idle,idle],DT); }
  ok(foe.percent === 150 - damage,
     `Ball r=${r} durch Plattform, Treffer ${damage} %`);
  ok(s.projectiles.length === 0, 'Ball stoppt am Spieler');
}

// <=30 %: genau ein Treffer an gestapelten Bloecken.
{
  const { s, foe } = setup(1500, 576);
  fire(s, { x:650, y:480, r:34, damage:30 });
  run(s, 60);
  const hits = [...s.blockHits.values()]
    .reduce((sum, v) => sum + (v.hits || v), 0);
  ok(hits === 1 && s.brokenBlocks.size === 0,
     '30 %: genau ein Riss-Treffer, kein Durchschlag');
  ok(s.projectiles.length === 0 && foe.percent === 150,
     '30 %: Ball stoppt am zerstoerbaren Block');
  // Zweiter gleicher Ball bricht den angerissenen Block.
  fire(s, { x:650, y:480, r:34, damage:30 });
  run(s, 60);
  ok(s.brokenBlocks.size === 1,
     'Zweiter 30-%-Ball bricht den angerissenen Block');
}

// >30 %: mehrere Bloecke durchschlagen, unveraendert weiter,
// danach Spieler mit vollem Schaden.
{
  const { s, foe } = setup(1200, 456);
  const pr = fire(s, { x:650, y:504, r:40, damage:31 });
  for (let i=0;i<90 && !(s.brokenBlocks.has('17,10') &&
       s.brokenBlocks.has('22,10'));i++) {
    foe.x=1200; foe.y=456; foe.vx=0; foe.vy=0;
    step(s,[idle,idle],DT); }
  ok(s.brokenBlocks.has('17,10') && s.brokenBlocks.has('22,10'),
     '31 % zerstoert zerstoerbare Bloecke im Weg');
  ok(s.projectiles.includes(pr) && pr.percentDamage === 31 &&
     pr.r === 40 && pr.life > 0,
     'Durchschlag schwaecht Ball nicht');
  for (let i=0;i<90;i++) { foe.x=1200; foe.y=456; foe.vx=0; foe.vy=0;
    step(s,[idle,idle],DT); }
  ok(foe.percent === 119 && s.projectiles.length === 0,
     'Nach Durchschlag voller Treffer am Spieler');
}

// Spieler vor dem Block: kein Block dahinter zerstoert.
{
  const { s, foe } = setup(950, 456);
  fire(s, { x:850, y:504, r:40, damage:31 });
  run(s, 60);
  ok(foe.percent === 119 && !s.brokenBlocks.has('22,10'),
     'Stopp am Spieler, Block dahinter bleibt');
}

// Boden stoppt auch >30 %, wird nicht zerstoert.
{
  const { s, foe } = setup(900, 576);
  fire(s, { x:500, y:650, r:40, damage:60 });
  run(s, 30);
  ok(s.projectiles.length === 0 && foe.percent === 150 &&
     s.brokenBlocks.size === 0,
     'Boden stoppt Ladeball, kein Durchschlag');
}

// Itemblock/Truhe: ausloesen und stoppen, Spieler dahinter
// wird nicht getroffen, Truhe nicht zerstoert.
{
  const { s, foe } = setup(520, 264);
  fire(s, { x:220, y:312, r:40, damage:60 });
  run(s, 60);
  ok(s.usedItems.has('7,6') && s.projectiles.length === 0 &&
     foe.percent === 150 && !s.brokenBlocks.has('7,6'),
     'Truhe ausgeloest, Ball gestoppt, Truhe bleibt');
}

// Gegner hinter zerstoerbarem Block wird nicht vor dem
// Block getroffen (geordnete Kollision).
{
  const s = makeState('2p', { enemyCount:1 });
  for (let i=0;i<40;i++) step(s,[idle,idle],DT);
  s.players[0].x = 180; s.players[1].x = 1500;
  const e = s.enemies[0];
  e.x = 1120; e.y = 480; e.stunT = 5; e.hp = 1;
  fire(s, { x:950, y:504, r:34, damage:30 });
  run(s, 60);
  ok(e.state !== 'dead' && s.blockHits.has('22,10') &&
     s.projectiles.length === 0,
     'Block vor Gegner: Riss statt Gegner-Treffer');
}

// Online-Checksum sieht Durchschlag/Riss/Truhe (Lockstep).
{
  const { s } = setup(1200, 456);
  const before = stateChecksum(s);
  fire(s, { x:650, y:504, r:40, damage:31 });
  run(s, 30);
  ok(s.brokenBlocks.size > 0 && stateChecksum(s) !== before,
     'Online-Checksum enthaelt zerstoerte Bloecke');
}

// Hilfe erklaert die Regel.
{
  const root = new URL('../', import.meta.url).pathname;
  const html = fs.readFileSync(root+'index.html','utf8');
  ok(html.includes('durch Plattformen jeder Größe') &&
     html.includes('mehr als 30 % Schaden') &&
     html.includes('ohne schwächer zu werden') &&
     html.includes('bis zu 30 % Schaden'),
     'Hilfe erklaert Plattform/Durchschlag/30-%-Grenze');
}
console.log(`charge-pierce tests ${n} ok`);
