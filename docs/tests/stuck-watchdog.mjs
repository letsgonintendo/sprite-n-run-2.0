// Stuck-Watchdog (Leon 29.12.): Nach Up Heavy nie wieder
// beide ineinander eingefroren. Landung/Cancel/Ablauf lassen
// das Opfer los und trennen beide, Input geht wieder.
import assert from 'node:assert';
import fs from 'node:fs';
import { makeState, step, releaseScrew, loopDelta }
  from '../src/basic.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const idle = { left:false,right:false,up:false,down:false,jump:false,
  attack:false,special:false,shield:false,grab:false,pound:false,
  ladder:false };
const run = (s, secs, inp = [idle, idle]) => {
  for (let i = 0; i < secs * 60; i++) step(s, inp, 1 / 60);
};
const dist = (a, b) => Math.abs(loopDelta(a.x + a.w/2, b.x + b.w/2));

// 1) Angreifer unterbrochen/gelandet, Opfer gepinnt (Video-Fall)
{
  const s = makeState('2p', { map:'Grasland', enemyCount:0 });
  const [a, b] = s.players;
  a.x = 600; a.y = 900; a.grounded = true; a.football = false; a.vy = 0;
  b.x = 600; b.y = 900; b.grounded = true; b.screwStunT = 1;
  a.screwTarget = 1; a.screwOffsetX = 0; a.screwOffsetY = 0;
  a.screwNextHitT = 0.33; a.screwHitsDone = 1;
  run(s, 0.5, [{ ...idle, right:true }, idle]);
  ok(a.screwTarget === -1 && b.screwStunT === 0,
     'Watchdog laesst Opfer sofort los');
  ok(dist(a, b) > 20, 'beide getrennt statt ineinander');
  const bx = b.x;
  run(s, 1, [idle, { ...idle, right:true }]);
  ok(Math.abs(loopDelta(bx, b.x)) > 30, 'Opfer wieder steuerbar');
}
// 2) Normaler Up-Heavy-Flug: Apex laesst los, beide landen frei
{
  const s = makeState('2p', { map:'Grasland', enemyCount:0 });
  const [a, b] = s.players;
  a.x = 600; a.y = 700; a.grounded = false; a.football = true;
  a.footballApex = false; a.vy = -900; a.attackKind = 'screw';
  b.x = 610; b.y = 700; b.grounded = false; b.screwStunT = 1;
  a.screwTarget = 1; a.screwOffsetX = 10; a.screwOffsetY = 0;
  a.screwNextHitT = 0.33; a.screwHitsDone = 1;
  run(s, 3);
  ok(a.screwTarget === -1 && b.screwStunT === 0, 'Apex/Landung gibt frei');
  ok(dist(a, b) > 15, 'nach Landung getrennt');
}
// 3) Reine Ueberlappung am Boden wird auseinander gedrueckt
{
  const s = makeState('2p', { map:'Grasland', enemyCount:0 });
  const [a, b] = s.players;
  a.x = 600; b.x = 604; a.y = b.y = 900;
  a.grounded = b.grounded = true; a.vx = b.vx = 0; a.vy = b.vy = 0;
  run(s, 1);
  ok(dist(a, b) >= a.w - 8, 'Depenetration trennt Ueberlappung');
}
// 4) releaseScrew direkt + Verdrahtung im Code
{
  const s = makeState('2p', { map:'Grasland', enemyCount:0 });
  const [a, b] = s.players;
  a.screwTarget = 1; b.screwStunT = 1;
  ok(releaseScrew(s, a) === true && b.screwStunT === 0 &&
     a.screwTarget === -1, 'releaseScrew loest + trennt');
  const basic = fs.readFileSync(
    new URL('../src/basic.js', import.meta.url), 'utf8');
  ok(basic.includes('screwAgeT > 1.25'), 'harte Maximaldauer');
  ok(basic.includes('p.screwStunT = Math.max(0, p.screwStunT - dt)'),
     'Stun-Timer laeuft immer ab');
  ok(basic.includes('releaseScrew(state, victim, true)'),
     'Cancel gibt Opfer frei');
}
console.log(`stuck-watchdog: ${n} ok`);
