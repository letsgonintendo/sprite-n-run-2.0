// Block-Ball (Leon 2026-12-29): Kopf erreicht Block ->
// Character wird selbst zum Ball ganz oben an der Hitbox,
// Block geht minimal hoch, Item fliegt in die Hand, Muenze
// wird eingesteckt, Dose wie immer getrunken.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, UNIT, BLOCK_BALL_SPEC, blockBallPose,
  blockBumpOffset, itemFlightPose, pocketPose, catchHandPose,
  itemBoxKind } from '../src/basic.js';
const basic = fs.readFileSync(new URL('../src/basic.js', import.meta.url), 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const idle = {};

// Ball ganz oben an der Hitbox
{
  const s = makeState('2p', { enemyCount: 0 }), p = s.players[0];
  const pose = blockBallPose(p);
  ok(pose.top === p.y && pose.cy - pose.r === p.y,
    'Ball-Oberkante = Hitbox-Oberkante');
  ok(pose.cx === p.x + p.w / 2, 'Ball mittig');
  ok(basic.includes('blockBallPose({ ...p, x, y,'),
    'Zeichnung nutzt Kontakt-Ballpose');
}

// Jeder Blocktyp: Ball + Bump (Item-Box, broeckelig, fest)
function jumpInto(tx, ty, setup) {
  const s = makeState('2p', { enemyCount: 0 }), p = s.players[0];
  setup?.(s, p);
  p.x = tx * UNIT + 6; p.y = (ty + 1) * UNIT + 4;
  p.vy = -700; p.vx = 0; p.grounded = false;
  const x0 = p.x, w0 = p.w, h0 = p.h;
  for (let i = 0; i < 30 && !(p.headBonkBallT > 0); i++)
    step(s, [idle, idle], 1 / 120);
  return { s, p, x0, w0, h0 };
}
{
  // Item-Box Arena 7,6
  const { s, p, w0, h0 } = jumpInto(7, 6);
  ok(p.headBonkBallT > 0, 'Item-Box: Ball');
  ok(blockBumpOffset(s, 7, 6) < 0, 'Item-Box geht minimal hoch');
  ok(Math.abs(blockBumpOffset(s, 7, 6)) <= BLOCK_BALL_SPEC.bumpPx,
    'Bump nur minimal');
  ok(p.w === w0 && p.h === h0, 'Hitbox unveraendert');
  ok(s.moveSoundQueue.includes('headbonk') &&
     s.moveSoundQueue.includes('blockbump'), 'Ball- + Bump-Sound');
}
{
  // Broeckeliger Block Arena 22,10 zerbricht, trotzdem Ball+Bump
  const { s, p } = jumpInto(22, 10);
  ok(p.headBonkBallT > 0, 'Broeckel-Block: Ball');
  ok(s.brokenBlocks.has('22,10'), 'Block zerbricht wie bisher');
  ok(s.blockBumps.has('22,10'), 'Bump auch beim Zerbrechen');
}

// Leon-Korrektur 14:50: kein Boden->Block-Flug. Nur kurz
// Ball direkt am Block, direkt danach wieder normal.
{
  const { s, p } = jumpInto(7, 6);
  ok(!Number.isFinite(p.headBonkGroundY), 'keine Boden-Flugbahn');
  ok(Number.isFinite(p.headBonkBlockBottomY), 'Blockunterseite gespeichert');
  ok(p.headBonkBallDur <= 0.2, 'Ball nur kurz am Block');
  const dur = p.headBonkBallDur;
  for (const frac of [1, 0.5, 0.01]) {
    p.headBonkBallT = dur * frac;
    const pose = blockBallPose(p);
    ok(Math.abs(pose.top - pose.blockBottomY) < 0.01,
      'Ball-Oberkante immer direkt an Blockunterseite');
    ok(pose.lift === 0, 'kein Flug/Lift');
  }
  // Character faellt schon wieder: Ball bleibt am Block verankert
  p.y += 30;
  ok(Math.abs(blockBallPose(p).top - p.headBonkBlockBottomY) < 0.01,
    'Ball bleibt direkt am Block, kein Sprung-Aussehen');
  for (let i = 0; i < 60 && p.headBonkBallT > 0; i++)
    step(s, [idle, idle], 1 / 120);
  ok(p.headBonkBallT === 0, 'direkt danach wieder normaler Character');
}
// Item fliegt in die Hand, dann Dose trinken / Muenzen einstecken
function itemFlight(kindWanted) {
  const s = makeState('2p', { enemyCount: 0 }), p = s.players[0];
  s.t = 0;
  while (itemBoxKind(s, 7, 6) !== kindWanted) s.t += 0.5;
  p.percent = 100;
  p.x = 7 * UNIT + 6; p.y = 7 * UNIT + 4;
  p.vy = -700; p.vx = 0; p.grounded = false;
  for (let i = 0; i < 30 && !s.itemFlights.length; i++)
    step(s, [idle, idle], 1 / 120);
  return { s, p };
}
{
  const { s, p } = itemFlight('dose');
  ok(s.itemFlights.length === 1 && s.itemFlights[0].kind === 'dose',
    'Dose fliegt');
  ok(p.cans === 0 && !(p.drinkT > 0), 'noch nicht getrunken im Flug');
  ok(p.catchT > 0, 'Fanghand bereit');
  ok(s.chestFx.length === 1, 'Schatztruhe oeffnet sich');
  ok(s.moveSoundQueue.includes('chestopen'), 'Truhen-Sound');
  s.itemFlights[0].delay = 0;
  const mid = itemFlightPose(s, s.itemFlights[0]);
  s.itemFlights[0].t = s.itemFlights[0].dur / 2;
  const pose = itemFlightPose(s, s.itemFlights[0]);
  ok(pose.progress === 0.5 && pose.y < mid.y + 40, 'Flugbogen');
  const hand = catchHandPose(p).hand;
  s.itemFlights[0].t = s.itemFlights[0].dur;
  const end = itemFlightPose(s, s.itemFlights[0]);
  ok(Math.abs(end.x - hand.x) < 0.01 && Math.abs(end.y - hand.y) < 0.01,
    'landet exakt in der Hand');
  for (let i = 0; i < 120 && p.cans === 0; i++)
    step(s, [idle, idle], 1 / 120);
  ok(p.cans === 1 && p.percent === 115 && p.drinkT > 0,
    'Dose in Hand -> wie immer getrunken +15 %');
  ok(s.moveSoundQueue.includes('chestopen') &&
     s.moveSoundQueue.includes('itemcatch'), 'Truhen- + Fang-Sound');
}
{
  const { s, p } = itemFlight('coin');
  ok(s.itemFlights.length === 2 &&
     s.itemFlights.every(f => f.kind === 'coin') && p.coins === 0,
    'genau 2 Muenzen, noch nicht eingesteckt');
  ok(s.itemFlights[1].delay > s.itemFlights[0].delay,
    'Muenzen fliegen nacheinander');
  for (let i = 0; i < 240 && p.coins < 2; i++)
    step(s, [idle, idle], 1 / 120);
  ok(p.coins === 2, '+2 Muenzen nach Landung in Hand');
  ok(p.pocketT > 0, 'Einsteck-Animation laeuft');
  const pose = pocketPose(p);
  ok(pose.coinGrip.x === pose.hand.x && pose.coinGrip.y === pose.hand.y,
    'Muenze sitzt in eigener Hand');
  p.pocketT = 0.001;
  const end = pocketPose(p);
  ok(Math.abs(end.hand.x - end.pocket.x) < 2 &&
     Math.abs(end.hand.y - end.pocket.y) < 2,
    'Hand endet an der Tasche');
  ok(s.moveSoundQueue.includes('pocket'), 'Einsteck-Sound');
}
// Sounds haben Specs
for (const kind of ['itemfly', 'itemcatch', 'pocket', 'blockbump', 'headbonk'])
  ok(basic.includes(kind + ':['), 'Sound-Spec: ' + kind);
console.log('block-ball:', n, 'ok');
