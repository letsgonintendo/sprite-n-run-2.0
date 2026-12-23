// V13.1 movement: hold instead of mash + movement fixes.
// Design decisions under test:
// - Punch: holding push auto-punches every 0.34s ONLY with an opponent
//   in punch range and no perfect-block ready. Tap = release punch,
//   charge/shield build while no opponent is near, release after a
//   perfect block still grabs. Holding next to an opponent is offense,
//   not a permanent shield (each auto punch drops the shield window).
// - Shuriken item: holding action refires every 0.30s.
// - Swim: holding jump auto-strokes every 0.42s at -470*swim.
// - Long-jump combo (input.longJump) works without customMoves at
//   speed >= 200; sneak+jump stays the customMoves variant.
// - Backflip: air control locked 0.35s, reduced until landing, so
//   holding forward nets <= 2 tiles instead of the old +8.6 exploit.
// - Momentum: overspeed decay ~180px/s^2 running forward; long-jump
//   landing keeps its speed cap for 0.5s.
// - Glider: dive->climb cycle covers >= neutral distance, but energy
//   still ends the flight (climb drain 16/s + 9/s base = 25/s).
import { readFileSync } from 'node:fs';
import { createMatch, updateMatch, blankInput, eduardStageFor, wrappedDx } from '../src/game.js';
import { PHYS, TILE, CHARACTERS, MOVEMENT_PROFILES } from '../src/config.js';

let passed = 0, failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
};
const DT = 1 / 120;
const inp = o => Object.assign(blankInput(), o);
function playing(opts = {}) {
  const m = createMatch({ mode: 'local', course: 'grassland', seed: 7, lives: Infinity, ...opts });
  m.state = 'playing'; m.countdown = 0; m.enemies = [];
  m.players.forEach(p => { p.spawnProtectTimer = 0; });
  return m;
}
function flatArena(m) {
  m.course = { ...m.course, platforms: [], terrain: [{ x1: 0, x2: m.course.width, y1: 624, y2: 624 }] };
  m.solids = []; m.climbables = [];
  return m;
}
function run(m, sec, fn = () => [blankInput(), blankInput()]) {
  const ev = [];
  for (let i = 0; i < Math.round(sec / DT); i++) {
    updateMatch(m, fn(i * DT, i), DT);
    ev.push(...m.events); m.events.length = 0;
  }
  return ev;
}

console.log('Windows + character band + Eduard thresholds');
check('coyote 0.13 / perfect landing 0.18',
  PHYS.coyoteTime === 0.13 && PHYS.perfectLandingWindow === 0.18);
{
  const game = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
  check('wallTimer set to 0.16 everywhere',
    (game.match(/wallTimer = 0\.16|wallTimer, 0\.16/g) || []).length >= 5 &&
    !game.includes('wallTimer = 0.13'));
}
check('profile compression ritter/mori/magierin/leon',
  MOVEMENT_PROFILES.ritter.jump === 0.97 && MOVEMENT_PROFILES.ritter.gravity === 1.07 &&
  MOVEMENT_PROFILES.mori.jump === 0.95 && MOVEMENT_PROFILES.mori.climb === 0.85 &&
  MOVEMENT_PROFILES.magierin.jump === 1.03 && MOVEMENT_PROFILES.magierin.gravity === 0.92 &&
  MOVEMENT_PROFILES.leon.jump === 1.04);
check('eduard thresholds 0.7/1.4/2.1',
  eduardStageFor(0.69) === 0 && eduardStageFor(0.7) === 1 &&
  eduardStageFor(1.4) === 2 && eduardStageFor(2.1) === 3);
{
  const m = playing({ characters: ['eduard', 'leon'] });
  const a = m.players[0]; a.x = 600; a.y = 400; a.grounded = false;
  m.players[1].x = 2500;
  run(m, DT, () => [inp({ pound: true, poundPressed: true }), blankInput()]);
  check('eduard block window 0.18', a.eduardBlockTimer > 0.15, `${a.eduardBlockTimer}`);
}
function jumpHeight(ch) {
  const m = playing({ characters: [ch, 'ninja'] });
  const p = m.players[0]; m.players[1].x = m.course.width - 200;
  const gy = p.y + p.h; let apex = gy, left = false;
  for (let i = 0; i < 300; i++) {
    updateMatch(m, [inp({ jump: true, jumpPressed: i === 0 }), blankInput()], DT);
    apex = Math.min(apex, p.y + p.h);
    if (!p.grounded) left = true; else if (left) break;
  }
  return (gy - apex) / TILE;
}
{
  const hs = CHARACTERS.map(c => jumpHeight(c.id));
  const lo = Math.min(...hs), hi = Math.max(...hs);
  console.log(`  jump height spread ${lo.toFixed(2)}-${hi.toFixed(2)} tiles (was 2.66-4.07)`);
  check('jump spread compressed (V17 Gewicht)', lo >= 2.7 && hi <= 4.05 && hi - lo < 1.2,
    `${lo.toFixed(2)}-${hi.toFixed(2)}`);
}

console.log('Punch: hold vs mash, tap, charge, perfect-block grab, air combo');
function punchRate(mode, sec = 6) {
  const m = playing({ characters: ['cowboy', 'mori'] });
  const [a, b] = m.players;
  let count = 0;
  for (let i = 0; i < sec / DT; i++) {
    a.x = 600; a.y = 560; a.vx = 0; a.vy = 0; a.grounded = true; a.facing = 1; a.stun = 0;
    b.x = 680; b.y = 560; b.vx = 0; b.vy = 0; b.grounded = true;
    b.size = 'big'; b.tankHits = 99; b.invulnTimer = 0; b.stun = 0; b.lives = 99;
    const input = mode === 'hold'
      ? inp({ push: true, pushPressed: i === 0 })
      : inp({ push: i % 41 === 0, pushPressed: i % 41 === 0 }); // optimal mash, 0.342s cycle
    updateMatch(m, [input, blankInput()], DT);
    count += m.events.filter(e => e.type === 'punch').length;
    m.events.length = 0;
  }
  return count / sec * 60;
}
{
  const hold = punchRate('hold'), mash = punchRate('mash');
  console.log(`  punch hold ${hold.toFixed(0)}/min vs mash ${mash.toFixed(0)}/min (was hold 0)`);
  check('punch hold >= 90% mash', hold >= 0.9 * mash && hold >= 150, `${hold}/${mash}`);
}
{
  // Tap still punches on release, not on press.
  const m = playing({ characters: ['cowboy', 'mori'] });
  const [a, b] = m.players;
  a.x = 600; a.y = 560; a.grounded = true; a.facing = 1;
  b.x = 680; b.y = 560; b.size = 'big'; b.tankHits = 99;
  const ev1 = run(m, DT, () => [inp({ push: true, pushPressed: true }), blankInput()]);
  const ev2 = run(m, 0.15, () => [blankInput(), blankInput()]); // + Quick-Startup
  check('tap: no punch on press, punch on release',
    !ev1.some(e => e.type === 'punch') && ev2.some(e => e.type === 'punch'));
}
{
  // Charge builds with no opponent near; release fires charged punch.
  const m = playing({ characters: ['cowboy', 'mori'] });
  const [a, b] = m.players;
  a.x = 600; a.y = 560; a.grounded = true; a.facing = 1; b.x = 2500; b.y = 560;
  const evHold = run(m, 0.9, i => [inp({ push: true, pushPressed: i === 0 }), blankInput()]);
  check('no auto-punch without opponent in range',
    !evHold.some(e => e.type === 'punch') && a.chargeLevel > 0.9,
    `charge=${a.chargeLevel}`);
  b.x = 680; b.y = 560; b.size = 'big'; b.tankHits = 99; b.invulnTimer = 0; b.stun = 0;
  const evRel = run(m, 0.15, () => [blankInput(), blankInput()]);
  const punch = evRel.find(e => e.type === 'punch');
  check('charged release punch (charge > 0.25)', !!punch && punch.charge > 0.25,
    JSON.stringify(punch));
}
{
  // Perfect-block ready pauses auto-punch; release still grabs.
  const m = playing({ characters: ['cowboy', 'mori'] });
  const [a, b] = m.players;
  a.x = 600; a.y = 560; a.grounded = true; a.facing = 1;
  b.x = 680; b.y = 560; b.size = 'big'; b.tankHits = 99;
  let punches = 0;
  for (let i = 0; i < 0.6 / DT; i++) {
    a.x = 600; a.y = 560; a.grounded = true; a.perfectBlockReady = 0.45;
    b.x = 680; b.y = 560; b.invulnTimer = 0; b.stun = 0;
    updateMatch(m, [inp({ push: true, pushPressed: i === 0 }), blankInput()], DT);
    punches += m.events.filter(e => e.type === 'punch').length;
    m.events.length = 0;
  }
  check('perfect-block ready: no auto-punch', punches === 0, `${punches}`);
  b.x = 750; // inside grab range, outside punch range
  const ev = run(m, DT, () => [blankInput(), blankInput()]);
  check('perfect-block release grabs', ev.some(e => e.type === 'grab'));
}
{
  // Air combo cap still applies to auto-punch.
  const m = playing({ characters: ['cowboy', 'mori'] });
  const [a, b] = m.players;
  let punches = 0;
  for (let i = 0; i < 1.5 / DT; i++) {
    a.x = 600; a.y = 300; a.vx = 0; a.vy = 0; a.grounded = false; a.facing = 1; a.stun = 0;
    b.x = 680; b.y = 300; b.vx = 0; b.vy = 0; b.grounded = false;
    b.size = 'big'; b.tankHits = 99; b.invulnTimer = 0; b.stun = 0;
    updateMatch(m, [inp({ push: true, pushPressed: i === 0 }), blankInput()], DT);
    punches += m.events.filter(e => e.type === 'punch').length;
    m.events.length = 0;
  }
  check('air auto-punch capped at 2', punches === 2, `${punches}`);
}

console.log('Shuriken item: hold vs mash');
function shurikenRate(mode, sec = 3) {
  const m = playing({ characters: ['cowboy', 'mori'] });
  const [a, b] = m.players; b.x = 2500;
  let count = 0;
  for (let i = 0; i < sec / DT; i++) {
    a.x = 600; a.y = 560; a.vx = 0; a.vy = 0; a.grounded = true; a.facing = 1;
    if (a.ability !== 'shuriken') { a.ability = 'shuriken'; a.ammo = 999; }
    const input = mode === 'hold'
      ? inp({ action: true, actionPressed: i === 0 })
      : inp({ action: i % 37 === 0, actionPressed: i % 37 === 0 }); // 0.308s mash cycle
    updateMatch(m, [input, blankInput()], DT);
    count += m.events.filter(e => e.type === 'shuriken' && e.item).length;
    m.events.length = 0; m.projectiles.length = 0;
  }
  return count / sec * 60;
}
{
  const hold = shurikenRate('hold'), mash = shurikenRate('mash');
  console.log(`  shuriken hold ${hold.toFixed(0)}/min vs mash ${mash.toFixed(0)}/min (was hold ~20)`);
  check('shuriken hold >= 90% mash', hold >= 0.9 * mash && hold >= 180, `${hold}/${mash}`);
}

console.log('Swim: hold vs mash + exit');
function swim(mode, sec = 4) {
  const m = playing({ course: 'beach', characters: ['astronaut', 'ninja'] });
  const seg = m.course.terrain.find(s => s.pit && s.water);
  const cx = (seg.x1 + seg.x2) / 2;
  const [a, b] = m.players; b.x = 2500; b.y = 200;
  a.x = cx - 20; a.y = 640; a.vx = 0; a.vy = 0; a.grounded = false; a.coyote = 0;
  let strokes = 0, prevVy = 0, up = 0, prevY = a.y;
  for (let i = 0; i < sec / DT; i++) {
    const input = mode === 'hold'
      ? inp({ jump: true, jumpPressed: i === 0 })
      : inp({ jump: i % 30 < 3, jumpPressed: i % 30 === 0 }); // 240 presses/min
    updateMatch(m, [input, blankInput()], DT);
    m.events.length = 0;
    if (a.vy < -400 && prevVy >= -400) strokes++;
    prevVy = a.vy;
    if (a.y < prevY) up += prevY - a.y;
    prevY = a.y;
    if (Math.abs(a.x - (cx - 20)) > 60) a.x = cx - 20;
    if (a.grounded) { a.y = 640; a.grounded = false; a.vy = 0; prevY = a.y; }
  }
  return { strokesPerMin: strokes / sec * 60, upPerSec: up / sec };
}
{
  const hold = swim('hold'), mash = swim('mash');
  console.log(`  swim hold ${hold.strokesPerMin.toFixed(0)} strokes/min, ${hold.upPerSec.toFixed(0)}px/s up ` +
    `vs mash240 ${mash.upPerSec.toFixed(0)}px/s up`);
  check('swim hold >= 90% mash progress',
    hold.upPerSec >= 0.9 * mash.upPerSec && hold.strokesPerMin >= 100,
    `${hold.upPerSec}/${mash.upPerSec}`);
  // Exit: hold jump + right from pit centre reaches the bank.
  const m = playing({ course: 'beach', characters: ['astronaut', 'ninja'] });
  const seg = m.course.terrain.find(s => s.pit && s.water);
  const [a, b] = m.players; b.x = 2500; b.y = 200;
  a.x = (seg.x1 + seg.x2) / 2 - 20; a.y = 640; a.vx = 0; a.vy = 0; a.grounded = false; a.coyote = 0;
  run(m, 3, i => [inp({ jump: true, jumpPressed: i === 0, right: true, run: true }), blankInput()]);
  check('swim exit onto bank holding jump+right',
    a.x > seg.x2 - 40 && a.y + a.h <= 640, `x=${a.x.toFixed(0)} seg.x2=${seg.x2} y=${a.y.toFixed(0)}`);
}

console.log('Long jump combo / sneak variant / buffer');
function longJumpSetup(opts, vx) {
  const m = flatArena(playing({ characters: ['astronaut', 'ninja'], ...opts }));
  const [a, b] = m.players; b.x = 2500; b.y = 200;
  a.x = 300; a.y = 624 - a.h; a.vx = vx; a.vy = 0; a.grounded = true; a.facing = 1;
  return [m, a];
}
{
  const [m, a] = longJumpSetup({ customMoves: false }, 300);
  const ev = run(m, 0.2, i => [inp({
    right: true, run: true, jump: true, jumpPressed: i === 0,
    longJump: true, longJumpPressed: i === 0
  }), blankInput()]);
  check('combo long jump without customMoves (speed 300)',
    ev.some(e => e.text === 'LONG JUMP!') && a.longJumping && a.vx > 600, `vx=${a.vx}`);
}
{
  const [m, a] = longJumpSetup({ customMoves: false }, 150);
  const ev = run(m, 0.2, i => [inp({
    right: true, run: true, jump: true, jumpPressed: i === 0,
    longJump: true, longJumpPressed: i === 0
  }), blankInput()]);
  check('combo below speed 200 = normal jump',
    !ev.some(e => e.text === 'LONG JUMP!') && !a.longJumping);
}
{
  // Buffered: press combo in the air, release, land within buffer.
  const [m, a] = longJumpSetup({ customMoves: false }, 300);
  a.y = 530; a.vy = 300; a.grounded = false; a.coyote = 0;
  const ev = run(m, 0.4, i => [inp({
    right: true, run: true,
    longJump: i === 0, longJumpPressed: i === 0
  }), blankInput()]);
  check('buffered combo press long-jumps on landing',
    ev.some(e => e.text === 'LONG JUMP!'), ev.map(e => e.text).join(','));
}
{
  const [m, a] = longJumpSetup({ customMoves: true }, 300);
  const ev = run(m, 0.2, i => [inp({ sneak: true, jump: true, jumpPressed: i === 0 }), blankInput()]);
  check('sneak+jump long jump still works with customMoves',
    ev.some(e => e.text === 'LONG JUMP!') && a.longJumping);
}
{
  const [m, a] = longJumpSetup({ customMoves: false }, 0);
  const ev = run(m, 0.2, i => [inp({ sneak: true, jump: true, jumpPressed: i === 0 }), blankInput()]);
  check('no backflip without customMoves', !ev.some(e => e.text === 'BACKFLIP!'));
}

console.log('Backflip exploit');
function backflip(holdDir) {
  const m = playing({ characters: ['astronaut', 'ninja'], customMoves: true });
  const [a, b] = m.players; b.x = 2500; b.y = 200;
  a.x = 300; a.y = 624 - a.h; a.vx = 0; a.grounded = true; a.facing = 1;
  const x0 = a.x, y0 = a.y; let apex = a.y;
  for (let i = 0; i < 240; i++) {
    const input = i === 0
      ? inp({ sneak: true, jump: true, jumpPressed: true })
      : inp({ jump: true, run: true, right: holdDir > 0, left: holdDir < 0 });
    updateMatch(m, [input, blankInput()], DT);
    m.events.length = 0;
    apex = Math.min(apex, a.y);
    if (i > 10 && a.grounded) break;
  }
  return { dxTiles: wrappedDx(m, a.x, x0) / TILE, heightTiles: (y0 - apex) / TILE };
}
{
  const fwd = backflip(1), back = backflip(-1);
  console.log(`  backflip forward-hold net ${fwd.dxTiles.toFixed(2)} tiles (was +7.9), ` +
    `backward-hold ${back.dxTiles.toFixed(2)} tiles, height ${fwd.heightTiles.toFixed(2)}`);
  check('backflip forward exploit <= +2 tiles', fwd.dxTiles <= 2, `${fwd.dxTiles}`);
  check('backflip backward still travels back', back.dxTiles < -2, `${back.dxTiles}`);
  check('backflip still high', fwd.heightTiles > 3.4, `${fwd.heightTiles}`);
}

console.log('Momentum');
{
  const m = flatArena(playing({ characters: ['astronaut', 'ninja'] }));
  const [a, b] = m.players; b.x = 2500; b.y = 200;
  a.x = 120; a.y = 624 - a.h; a.vx = 575; a.grounded = true; a.facing = 1;
  run(m, 0.34, () => [inp({ right: true, run: true }), blankInput()]);
  console.log(`  momentum 575 -> ${a.vx.toFixed(0)} after 0.34s (was 458)`);
  check('overspeed decay ~180px/s^2', a.vx >= 500 && a.vx <= 535, `${a.vx}`);
}
{
  // Long-jump landing keeps cap 0.5s.
  const m = flatArena(playing({ characters: ['astronaut', 'ninja'] }));
  const [a, b] = m.players; b.x = 2500; b.y = 200;
  a.x = 60; a.y = 400; a.vx = 718; a.vy = 500; a.grounded = false;
  a.longJumping = true; a.facing = 1;
  let landVx = null, afterVx = null, landFrame = -1;
  for (let i = 0; i < 240; i++) {
    updateMatch(m, [inp({ right: true, run: true }), blankInput()], DT);
    m.events.length = 0;
    if (landVx === null && a.grounded) { landVx = a.vx; landFrame = i; }
    if (landFrame >= 0 && i === landFrame + 41) { afterVx = a.vx; break; }
  }
  console.log(`  long-jump landing vx ${landVx?.toFixed(0)} -> ${afterVx?.toFixed(0)} after 0.34s`);
  check('long-jump landing momentum kept', afterVx !== null && afterVx >= 620, `${afterVx}`);
}

console.log('Glider cycle vs neutral (flat arena)');
function glider(mode, sec = 14) {
  const m = flatArena(playing({ characters: ['cowboy', 'mori'] }));
  const [a, b] = m.players; b.x = 3000; b.y = 100;
  a.ability = 'glider'; a.gliderEnergy = 100;
  a.x = 200; a.y = 120; a.vx = 345; a.vy = 80; a.grounded = false; a.facing = 1;
  let dist = 0, prevX = a.x, t = 0;
  for (let i = 0; i < sec / DT; i++) {
    t = i * DT;
    let input;
    if (mode === 'neutral') input = inp({ jump: true, right: true, run: true });
    else {
      const ph = t % 1.5; // dive 0.5s, climb 1.0s
      input = ph < 0.5
        ? inp({ jump: true, right: true, run: true, down: true, lookDown: true })
        : inp({ jump: true, right: true, run: true, up: true, lookUp: true });
    }
    updateMatch(m, [input, blankInput()], DT);
    m.events.length = 0;
    let dx = a.x - prevX;
    if (dx < -m.course.width / 2) dx += m.course.width;
    dist += dx; prevX = a.x;
    if (a.grounded) break;
  }
  return { dist, t, energy: a.gliderEnergy, grounded: a.grounded };
}
{
  const neutral = glider('neutral');
  const cycle = glider('cycle');
  const sustain = glider('cycle', 60);
  console.log(`  glider neutral ${neutral.dist.toFixed(0)}px/${neutral.t.toFixed(1)}s, ` +
    `cycle ${cycle.dist.toFixed(0)}px in 14s (energy ${cycle.energy.toFixed(0)}), ` +
    `cycle lands after ${sustain.t.toFixed(1)}s`);
  check('dive-climb cycle >= neutral distance', cycle.dist >= neutral.dist,
    `${cycle.dist}/${neutral.dist}`);
  check('glider flight still energy-limited', sustain.grounded && sustain.t < 30,
    `t=${sustain.t}`);
}

console.log('Lv1 bot climbing');
{
  const m = createMatch({
    mode: 'bot', course: 'grassland', seed: 5, botLevels: [1, null],
    characters: ['astronaut', 'ninja'], lives: Infinity
  });
  m.state = 'playing'; m.countdown = 0; m.enemies = [];
  const [a, b] = m.players; b.x = 3000; b.y = 200;
  const c = m.climbables[0];
  a.x = c.x; a.y = c.y + c.h - 80;
  a.climbing = { x: c.x + (c.w || 24) / 2, topY: c.y, bottomY: c.y + c.h };
  a.grounded = false;
  const y0 = a.y;
  run(m, 1, () => [blankInput(), blankInput()]);
  const dy = y0 - a.y;
  console.log(`  Lv1 climb ${dy.toFixed(0)}px in 1s (was ~15)`);
  check('Lv1 climbs ~205px/s', dy > 180 && dy < 230, `${dy}`);
}

console.log('Eduard crawl-charge');
{
  const m = playing({ characters: ['eduard', 'leon'] });
  const a = m.players[0]; m.players[1].x = 3000;
  a.x = 120; a.y = 624 - a.h; a.vx = 0; a.grounded = true; a.facing = 1;
  const x0 = a.x;
  run(m, 1.0, () => [inp({ action: true, sneak: true, right: true }), blankInput()]);
  console.log(`  eduard crawl charge ${a.eduardCharge.toFixed(2)} stage ${a.eduardStage}, moved ${(a.x - x0).toFixed(0)}px`);
  check('crawl-charge reaches stage 1 while moving',
    a.eduardStage >= 1 && a.x - x0 > 50, `charge=${a.eduardCharge} dx=${a.x - x0}`);
}

console.log(`\nv13-1-movement: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
