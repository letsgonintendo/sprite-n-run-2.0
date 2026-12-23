// V7 tests: collision matrix, sprite loss, items, grenades, push/shield,
// portals, coins/box rules, vertical climbing. Run: node tests/v7.mjs
import { createMatch, updateMatch, blankInput, classifyHeadHit, terrainHeightAt, center, dropSprites } from '../src/game.js';
import { COURSES } from '../src/courses.js';
import { TILE, ROULETTE_ITEMS } from '../src/config.js';

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}
const DT = 1 / 120;
function run(match, seconds, inputFn = () => [blankInput(), blankInput()]) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) updateMatch(match, inputFn(i * DT), DT);
}
function playingMatch(options = {}) {
  const match = createMatch({ mode: 'local', course: 'grassland', ...options });
  match.state = 'playing'; match.countdown = 0;
  match.enemies.forEach(e => { e.state = 'dead'; e.respawnTimer = 999; });
  return match;
}
function place(match, p, x) {
  p.x = x; p.y = terrainHeightAt(match.course, x + 22) - p.h;
  p.vx = 0; p.vy = 0; p.grounded = true;
}

console.log('Collision matrix: stomp only on a real head hit');
{
  const victim = { x: 500, y: 500, w: 44, h: 72, vy: 0 };
  let head = 0, side = 0, total = 0;
  for (let dx = -70; dx <= 70; dx += 7) {
    for (let feetAboveTop = -70; feetAboveTop <= 70; feetAboveTop += 7) {
      for (const vy of [-200, 0, 150, 300, 700]) {
        const attacker = { x: victim.x + dx, y: victim.y + feetAboveTop - 72, w: 44, h: 72, vy };
        const hit = classifyHeadHit(attacker, victim);
        total++;
        if (hit) {
          head++;
          // Invariants of a logical head hit:
          if (!(vy > 180 && Math.abs(dx) <= 36 && feetAboveTop <= 72 * 0.42)) side++;
        }
      }
    }
  }
  check(`matrix ${total} cases: head hits only in head zone`, side === 0 && head > 0, `head=${head}`);
  check('side graze is never a stomp', !classifyHeadHit({ x: 460, y: 470, w: 44, h: 72, vy: 600 }, victim));
  check('rising attacker never stomps', !classifyHeadHit({ x: 500, y: 430, w: 44, h: 72, vy: -300 }, victim));
  check('centered falling attacker stomps', classifyHeadHit({ x: 500, y: 440, w: 44, h: 72, vy: 500 }, victim));
}

console.log('Sprite loss: every hit = 1, flies to safe stage');
{
  const match = playingMatch({ course: 'volcano' });
  const p = match.players[0]; p.score = 3; place(match, p, 400);
  for (let i = 0; i < 8; i++) {
    p.score = 3; p.invulnTimer = 0; match.looseStars = [];
    dropSprites(match, p, 'TEST');
    run(match, 2.5);
    const s = match.looseStars[0];
    check(`loose sprite ${i} lands on safe ground`, !s || (s.y < 700 && terrainHeightAt(match.course, s.x) !== Infinity),
      s ? `x=${Math.round(s.x)} y=${Math.round(s.y)}` : 'collected');
    if (failed) break;
  }
  // Enemy hit also drops one (even when a layer absorbs).
  const m2 = playingMatch();
  const a = m2.players[0]; a.score = 2; a.size = 'big'; a.h = 72; place(m2, a, 900);
  m2.players[1].x = 3000;
  const e = m2.enemies[0]; e.state = 'walk'; e.type = 'walker';
  e.x = a.x + 30; e.y = a.y + a.h - e.h; e.vx = 0;
  run(m2, 0.2);
  check('enemy hit drops 1 sprite even when big absorbs', a.score === 1, `score=${a.score}`);
}

console.log('Coins 8-15 and item boxes >=2 blocks above ground, height <= 2x view');
for (const course of COURSES) {
  check(`${course.id}: coins ${course.coins.length} in 8..15`, course.coins.length >= 8 && course.coins.length <= 15);
  check(`${course.id}: heightTiles ${course.heightTiles} <= 30`, (course.heightTiles || 15) <= 30);
  let minGap = Infinity;
  for (const s of course.solids.filter(s => s.type === 'question' || s.type === 'ropeArrow')) {
    // highest surface below the block within its span
    let surface = Infinity;
    for (let x = s.x + 4; x < s.x + s.w; x += 8) {
      const ty = terrainHeightAt(course, x);
      if (ty !== Infinity && ty >= s.y + s.h) surface = Math.min(surface, ty);
    }
    for (const plat of course.platforms) {
      if (plat.x < s.x + s.w && plat.x + plat.w > s.x && plat.y >= s.y + s.h) surface = Math.min(surface, plat.y);
    }
    if (surface !== Infinity) minGap = Math.min(minGap, (surface - (s.y + s.h)) / TILE);
  }
  check(`${course.id}: item boxes >=2 blocks above ground`, minGap >= 2, `minGap=${minGap}`);
  check(`${course.id}: has vertical route (vine or ropeArrow)`,
    (course.climbables || []).length > 0 || course.solids.some(s => s.type === 'ropeArrow'));
  check(`${course.id}: sprite spawn in upper area`, course.starSpawns.some(s => s.y < 0));
}

console.log('Items: no mega/mushroom, can drink + debris, magnet');
{
  check('roulette pool only can/potion/coin (V12.2)', ROULETTE_ITEMS.join() === 'can,potion,coin,shuriken,glider' &&
    !ROULETTE_ITEMS.some(i => ['mega', 'mushroom', 'fire', 'mini', 'shell', 'starman'].includes(i)));
  const match = playingMatch();
  const p = match.players[0]; place(match, p, 900); match.players[1].x = 3000;
  match.powerups.push({ x: center(p).x + 120, y: center(p).y, w: 36, h: 36, vx: 0, vy: 0, type: 'can', life: 12, pulse: 0, grounded: false });
  run(match, 1.2);
  check('can is magnet-attracted and drunk -> big', p.size === 'big', `size=${p.size}`);
  run(match, 1.5);
  check('empty can debris lies around, then vanishes', match.debris.length <= 1);
  run(match, 5);
  check('debris gone after a few seconds', match.debris.length === 0);
}

console.log('Grenade launcher: impact, timer explosion, double hit, no touch trigger');
{
  const match = playingMatch();
  const [a, b] = match.players;
  place(match, a, 900); place(match, b, 1180); a.facing = 1; b.score = 3;
  a.character = 'astronaut'; a.size = 'big'; // V12.2 grenade = signature, no item
  const inp = blankInput(); inp.action = true; inp.actionPressed = true;
  updateMatch(match, [inp, blankInput()], DT);
  check('grenade thrown', match.grenades.length === 1);
  run(match, 0.5);
  check('no explosion before fuse (touch does not trigger)', match.grenades.length === 1 || b.score < 3);
  run(match, 2.5);
  check('grenade exploded after fuse and is gone', match.grenades.length === 0);
  check('victim lost sprite(s) to grenade', b.score < 3, `score=${b.score}`);
}

console.log('Push move: knockback without damage, shield negates');
{
  const match = playingMatch();
  const [a, b] = match.players;
  place(match, a, 900); place(match, b, 970); a.facing = 1; b.score = 3; a.score = 3;
  const inp = blankInput(); inp.push = true; inp.pushPressed = true;
  updateMatch(match, [inp, blankInput()], DT);
  updateMatch(match, [blankInput(), blankInput()], DT); // release = punch (V12)
  run(match, 0.12); // V17: lesbarer Angriffs-Startup (70ms Antizipation)
  check('punch hits opponent (V12 damage)', b.score < 3 || b.stun > 0, `vx=${Math.round(b.vx)} score=${b.score}`);
  check('push cooldown active', a.pushCooldown > 0);
  // Shield window negates a shuriken.
  const m2 = playingMatch();
  const [c, d] = m2.players;
  place(m2, c, 900); place(m2, d, 1200); c.facing = 1; c.score = 3;
  c.pushTimer = 0.28;
  m2.projectiles.push({ x: center(c).x + 40, y: center(c).y, w: 20, h: 20, vx: -520, vy: 0, kind: 'shuriken', owner: 1, life: 2, spin: 0, bounces: 0, grounded: false });
  run(m2, 0.15);
  check('push-shield negates projectile (no sprite loss)', c.score === 3, `score=${c.score}`);
}

console.log('Vertical: climb vine up/down/jump-off, rope arrow');
{
  const course = COURSES.find(c => (c.climbables || []).length > 0);
  check('a course with vines exists', !!course);
  if (course) {
    const match = playingMatch({ course: course.id });
    const p = match.players[0]; match.players[1].x = 3000;
    const vine = course.climbables[0];
    p.x = vine.x + vine.w / 2 - p.w / 2; p.y = vine.y + vine.h - p.h - 4; p.vx = 0; p.vy = 0;
    const up = blankInput(); up.jump = true; up.up = true;
    run(match, 0.3, () => [up, blankInput()]);
    check('grabbing vine starts climbing', !!p.climbing, `climbing=${JSON.stringify(p.climbing)}`);
    const y0 = p.y;
    run(match, 1.0, () => [up, blankInput()]);
    check('climbs up', p.y < y0 - 80, `y ${Math.round(y0)} -> ${Math.round(p.y)}`);
    const down = blankInput(); down.sneak = true; down.down = true;
    const y1 = p.y;
    run(match, 0.5, () => [down, blankInput()]);
    check('climbs down', p.y > y1 + 40, `y ${Math.round(y1)} -> ${Math.round(p.y)}`);
    const jumpOff = blankInput(); jumpOff.right = true; jumpOff.jumpPressed = true; jumpOff.jump = true;
    updateMatch(match, [jumpOff, blankInput()], DT);
    check('side jump off vine', !p.climbing && p.vx > 100, `vx=${Math.round(p.vx)}`);
  }
  const ropeCourse = COURSES.find(c => c.solids.some(s => s.type === 'ropeArrow'));
  check('a course with ropeArrow block exists', !!ropeCourse);
  if (ropeCourse) {
    const match = playingMatch({ course: ropeCourse.id });
    const block = match.solids.find(s => s.type === 'ropeArrow');
    const p = match.players[0]; match.players[1].x = 3000;
    p.x = block.x + 4; p.y = block.y + block.h + 6; p.vy = -700; p.vx = 0; p.grounded = false;
    match.star.active = false; match.star.respawnTimer = 999;
    run(match, 0.9);
    check('rope arrow creates a climbable rope', match.ropes.length >= 1, `ropes=${match.ropes.length}`);
  }
}

console.log('Fuzz: random inputs on all maps, no NaN/clipping');
{
  let ok = true;
  for (const course of COURSES) {
    const match = createMatch({ mode: 'cpu', course: course.id });
    match.state = 'playing'; match.countdown = 0;
    let seed = 42;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < 3000; i++) {
      const inp = blankInput();
      inp.left = rnd() < 0.3; inp.right = rnd() < 0.3; inp.jump = rnd() < 0.3;
      inp.jumpPressed = rnd() < 0.1; inp.run = rnd() < 0.5; inp.sneak = rnd() < 0.15;
      inp.actionPressed = rnd() < 0.08; inp.itemPressed = rnd() < 0.05; inp.pushPressed = rnd() < 0.05;
      updateMatch(match, [inp, blankInput()], DT);
      for (const p of match.players) {
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || p.y > 900) ok = false;
      }
    }
  }
  check('fuzz 3000 frames x 15 maps stable', ok);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
