// Headless tests for the DOM-free simulation. Run: node tests/run.mjs
import { createMatch, updateMatch, blankInput, rouletteItemAt, terrainHeightAt, center } from '../src/game.js';
import { COURSES } from '../src/courses.js';
import { TILE, FORM_SIZE, ROULETTE_ITEMS } from '../src/config.js';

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
  const match = createMatch({ mode: 'local', course: 'grassland', seed: 42, ...options });
  match.state = 'playing';
  match.countdown = 0;
  return match;
}

console.log('Grid invariants (one block = one tile, hitboxes inside cells)');
for (const course of COURSES) {
  const aligned = v => Number.isInteger(v / TILE);
  check(`${course.id}: width on grid`, aligned(course.width));
  check(`${course.id}: terrain on grid`, course.terrain.every(s =>
    aligned(s.x1) && aligned(s.x2) && (s.pit || (aligned(s.y1) && aligned(s.y2)))));
  check(`${course.id}: solids cell-aligned`, course.solids.every(s =>
    aligned(s.x) && aligned(s.y) && aligned(s.w) && aligned(s.h)));
  check(`${course.id}: platforms cell-aligned`, course.platforms.every(p =>
    aligned(p.x) && aligned(p.y) && aligned(p.w)));
  check(`${course.id}: coins at cell centers`, course.coins.every(c =>
    ((c.x % TILE)+TILE)%TILE === TILE/2 && ((c.y % TILE)+TILE)%TILE === TILE/2));
  check(`${course.id}: sprite spawns at cell centers`, course.starSpawns.every(s =>
    ((s.x % TILE)+TILE)%TILE === TILE/2 && ((s.y % TILE)+TILE)%TILE === TILE/2));
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  let overlaps = 0;
  for (const s of course.solids) {
    for (const t of course.solids) if (s !== t && overlap(s, t)) overlaps++;
    for (const p of course.platforms) if (overlap(s, p)) overlaps++;
    for (const c of course.coins) if (c.x > s.x && c.x < s.x + s.w && c.y > s.y && c.y < s.y + s.h) overlaps++;
  }
  check(`${course.id}: no element overlaps`, overlaps === 0, `overlaps=${overlaps}`);
  check(`${course.id}: enemy hitbox fits cell`, course.enemies.every(e => e.x % TILE === 3));
}
check('player hitboxes fit cell footprint', Object.entries(FORM_SIZE).every(([form, s]) =>
  form === 'mega' ? (s.w <= TILE * 1.5 && s.h <= TILE * 2) : (s.w < TILE && s.h <= TILE * 1.5)));

console.log('All courses load and simulate');
for (const course of COURSES) {
  const match = playingMatch({ course: course.id });
  run(match, 2, () => {
    const a = blankInput(); a.right = true; a.run = true;
    return [a, blankInput()];
  });
  check(`${course.id}: simulates, players alive`, match.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
}

console.log('?-block roulette gives the displayed item');
{
  let allOk = true;
  for (const elapsed of [0, 0.31, 1.7, 4.25, 9.9]) {
    const match = playingMatch();
    match.elapsed = elapsed;
    const block = match.solids.find(s => s.type === 'question');
    const shown = rouletteItemAt(match, block);
    const p = match.players[0];
    // Place player just under the block, moving up into it.
    p.x = block.x + 4; p.y = block.y + block.h + 6; p.vy = -700; p.vx = 0; p.grounded = false;
    match.players[1].x = 3000;
    const coinsBefore = p.coins;
    updateMatch(match, [blankInput(), blankInput()], DT);
    updateMatch(match, [blankInput(), blankInput()], DT);
    // The display may tick between setup and hit; the contract is that the
    // frozen display item is exactly what comes out.
    if (!block.used || !block.frozenItem) allOk = false;
    else if (block.frozenItem === 'coin') {
      if (!(p.coins >= coinsBefore + 1)) allOk = false; // +1 from block, maybe a field coin too
    } else {
      const spawned = match.powerups[match.powerups.length - 1];
      if (!spawned || spawned.type !== block.frozenItem) allOk = false;
    }
  }
  check('displayed item == spawned item (5 timings)', allOk);
  check('roulette cycles all items', new Set(
    Array.from({ length: 70 }, (_, i) => {
      const m = playingMatch(); m.elapsed = i / 7;
      return rouletteItemAt(m, m.solids.find(s => s.type === 'question'));
    })).size === 3); // V12.2 only can/potion/coin
}

console.log('Sprite collect + 10s respawn');
{
  const match = playingMatch();
  const p = match.players[0];
  match.star = { x: center(p).x, y: center(p).y, active: true, respawnTimer: 0, pulse: 0 };
  run(match, 0.1);
  check('collect increments score', p.score === 1, `score=${p.score}`);
  check('respawn timer is 10s', Math.abs(match.star.respawnTimer - 9.9) < 0.2, `t=${match.star.respawnTimer}`);
  run(match, 10.2);
  check('sprite respawns after 10s', match.star.active === true);
}

console.log('Stomp steals 1, ground pound steals up to 3');
{
  const match = playingMatch();
  const [a, b] = match.players;
  b.score = 3;
  a.x = b.x; a.y = b.y - 70; a.vy = 500; a.grounded = false;
  b.vx = 0; b.vy = 0;
  run(match, 0.05);
  check('stomp drops 1 sprite', b.score === 2 && match.looseStars.length === 1,
    `b=${b.score} loose=${match.looseStars.length}`);
}
{
  const match = playingMatch();
  const [a, b] = match.players;
  b.score = 4;
  a.x = b.x; a.y = b.y - 70; a.vy = 900; a.grounded = false; a.groundPounding = true;
  run(match, 0.05);
  check('ground pound drops 1 sprite (V7: jeder Treffer = 1)', b.score === 3 && match.looseStars.length === 1,
    `b=${b.score} loose=${match.looseStars.length}`);
}

console.log('Movement: run speed, triple jump chain builds speed');
{
  const match = playingMatch();
  const p = match.players[0];
  p.x = 200; p.y = terrainHeightAt(match.course, 220) - p.h;
  let maxVx = 0;
  run(match, 2.5, () => {
    const a = blankInput(); a.right = true; a.run = true;
    maxVx = Math.max(maxVx, Math.abs(p.vx));
    return [a, blankInput()];
  });
  check('reaches run speed', maxVx > 430, `maxVx=${maxVx.toFixed(0)}`);
}
{
  const match = playingMatch();
  match.solids = []; match.enemies = []; match.coins = []; match.climbables = [];
  const p = match.players[0];
  p.x = 200; p.y = terrainHeightAt(match.course, 220) - p.h;
  p.vx = 460; p.grounded = true;
  // Buffered chain jumps: hold right+run, press jump whenever grounded.
  let maxVx = 0, sawStage3 = false, firstJump = true;
  run(match, 4, () => {
    const a = blankInput(); a.right = true; a.run = true; a.jump = true;
    if (p.grounded && (firstJump || p.chainTimer > 0)) { a.jumpPressed = true; firstJump = false; }
    maxVx = Math.max(maxVx, Math.abs(p.vx));
    if (p.currentJumpStage === 3) sawStage3 = true;
    return [a, blankInput()];
  });
  check('triple jump stage reached', sawStage3);
  check('chain jumps build speed beyond run speed', maxVx > 475, `maxVx=${maxVx.toFixed(0)}`);
}

console.log('Corner correction: grazing a block edge does not bonk');
{
  const match = playingMatch();
  const block = match.solids.find(s => s.type === 'brick');
  match.solids = [block]; match.enemies = [];
  const p = match.players[0];
  // Head just under the block's left edge, overlap only a few px.
  p.x = block.x - p.w + 6;
  p.y = block.y + block.h + 4;
  p.vy = -800; p.vx = 0; p.grounded = false;
  match.players[1].x = 3000;
  run(match, 0.12);
  check('player slips past the corner (keeps rising)', p.y + p.h < block.y + block.h,
    `y=${p.y.toFixed(0)} blockBottom=${block.y + block.h}`);
}

console.log('Step assist: running up a small ledge');
{
  const match = playingMatch();
  const pipe = match.solids.find(s => s.type === 'pipe');
  const p = match.players[0];
  // Stand on ground next to a 1-tile-high step made from a brick at feet level.
  match.solids.push({ x: 600, y: 624 - TILE, w: TILE, h: TILE, type: 'brick', used: false, bounceT: 0, phase: 0 });
  p.x = 540; p.y = 624 - p.h; p.vx = 300; p.grounded = true;
  match.players[1].x = 3000;
  run(match, 0.5, () => {
    const a = blankInput(); a.right = true; a.run = true;
    return [a, blankInput()];
  });
  check('player got onto/over the step', p.x > 600, `x=${p.x.toFixed(0)} y=${p.y.toFixed(0)}`);
}

console.log('Coin formations + 8 coins = power-up');
{
  const match = playingMatch();
  const p = match.players[0];
  p.coins = 7;
  const coin = match.coins[0];
  // Isolate the target coin: a neighbouring formation coin collected
  // in the same 0.05s would refill coins to 1 (random-seed flake).
  match.coins.forEach((c, i) => { c.taken = i !== 0; });
  p.x = coin.x - p.w / 2; p.y = coin.y - p.h / 2; p.vx = 0; p.vy = 0;
  match.players[1].x = 3000;
  run(match, 0.05);
  check('8th coin spawns power-up', match.powerups.length >= 1 && p.coins === 0,
    `coins=${p.coins} powerups=${match.powerups.length}`);
}

console.log('CPU mode runs without errors');
{
  const match = createMatch({ mode: 'cpu', course: 'random' });
  match.state = 'playing';
  run(match, 6, () => {
    const a = blankInput(); a.right = true; a.run = true; a.jump = Math.random() < 0.02;
    a.jumpPressed = a.jump;
    return [a, blankInput()];
  });
  check('cpu match simulates 6s', Number.isFinite(match.players[1].x));
}


console.log('V5 Wonder movement: apex hang, variable jump, air control, skid, wall');
{
  // Apex hang: near the top of the jump, gravity is reduced, so the player
  // spends measurable time in the soft-apex band instead of snapping down.
  const match = playingMatch();
  match.solids = []; match.enemies = []; match.coins = []; match.climbables = [];
  const p = match.players[0];
  p.x = 400; p.y = terrainHeightAt(match.course, 420) - p.h; p.vx = 0; p.grounded = true;
  match.players[1].x = 3000;
  let apexTime = 0, peak = p.y, jumped = false;
  run(match, 1.6, () => {
    const a = blankInput(); a.jump = true;
    if (!jumped && p.grounded) { a.jumpPressed = true; jumped = true; }
    if (!p.grounded && Math.abs(p.vy) < 175) apexTime += DT;
    peak = Math.min(peak, p.y);
    return [a, blankInput()];
  });
  check('apex hang: soft band time > 0.12s', apexTime > 0.12, `apex=${apexTime.toFixed(3)}s`);
  check('full jump height ~3+ tiles', (terrainHeightAt(match.course, 420) - p.h) - peak > 145,
    `height=${((terrainHeightAt(match.course, 420) - p.h) - peak).toFixed(0)}px`);
}
{
  // Variable jump height: tapping jump is clearly lower than holding it.
  function jumpHeight(holdSeconds) {
    const match = playingMatch();
    match.solids = []; match.enemies = []; match.coins = []; match.climbables = [];
    const p = match.players[0];
    const startY = terrainHeightAt(match.course, 420) - p.h;
    p.x = 400; p.y = startY; p.vx = 0; p.grounded = true;
    match.players[1].x = 3000;
    let peak = p.y, t = 0, jumped = false;
    run(match, 1.6, () => {
      t += DT;
      const a = blankInput(); a.jump = t <= holdSeconds;
      if (!jumped && p.grounded) { a.jumpPressed = true; jumped = true; }
      peak = Math.min(peak, p.y);
      return [a, blankInput()];
    });
    return startY - peak;
  }
  const tap = jumpHeight(0.05), hold = jumpHeight(0.6);
  check('variable jump: tap << hold', tap < hold * 0.72, `tap=${tap.toFixed(0)} hold=${hold.toFixed(0)}`);
}
{
  // Air control: reversing direction mid-air is fast (Wonder-like).
  const match = playingMatch();
  match.solids = []; match.enemies = []; match.coins = []; match.climbables = [];
  const p = match.players[0];
  p.x = 900; p.y = 300; p.vx = 420; p.vy = -200; p.grounded = false; p.facing = 1;
  match.players[1].x = 3000;
  let reverseTime = null, t = 0;
  run(match, 0.6, () => {
    t += DT;
    const a = blankInput(); a.left = true; a.run = true; a.jump = true;
    if (reverseTime === null && p.vx < -200) reverseTime = t;
    return [a, blankInput()];
  });
  check('air reversal to -200px/s within 0.3s', reverseTime !== null && reverseTime < 0.3,
    `t=${reverseTime && reverseTime.toFixed(3)}`);
}
{
  // Skid: running full speed then pressing opposite triggers skid + dust
  // and bleeds speed quickly without an instant flip.
  const match = playingMatch();
  match.solids = []; match.enemies = []; match.coins = []; match.climbables = [];
  const p = match.players[0];
  p.x = 600; p.y = terrainHeightAt(match.course, 620) - p.h;
  p.vx = 458; p.grounded = true; p.facing = 1;
  match.players[1].x = 3000;
  let sawSkid = false, sawDust = false;
  run(match, 0.35, () => {
    const a = blankInput(); a.left = true; a.run = true;
    if (p.skidding) sawSkid = true;
    if (match.particles.some(pt => pt.kind === 'dust')) sawDust = true;
    return [a, blankInput()];
  });
  check('skid state triggers on hard turn', sawSkid);
  check('skid throws dust particles', sawDust);
  check('skid bleeds speed fast', p.vx < 60, `vx=${p.vx.toFixed(0)}`);
  check('lean tilts into movement', Number.isFinite(p.lean));
}
{
  // Wall slide is capped slow, wall jump launches away from the wall.
  const match = playingMatch();
  const wall = { x: 1000, y: 240, w: TILE, h: TILE * 6, type: 'brick', used: false, bounceT: 0, phase: 0 };
  match.solids = [wall]; match.enemies = []; match.coins = [];
  const p = match.players[0];
  p.x = wall.x - p.w - 2; p.y = 320; p.vx = 260; p.vy = 500; p.grounded = false; p.facing = 1;
  match.players[1].x = 3000;
  let maxSlideVy = 0, sawWallAnim = false;
  run(match, 0.5, () => {
    const a = blankInput(); a.right = true; a.jump = true;
    if (p.wallSliding) { maxSlideVy = Math.max(maxSlideVy, p.vy); if (p.anim.name === 'wall') sawWallAnim = true; }
    return [a, blankInput()];
  });
  check('wall slide caps fall speed', maxSlideVy > 0 && maxSlideVy < 230, `maxSlideVy=${maxSlideVy.toFixed(0)}`);
  check('wall slide pose active', sawWallAnim);
  // Now jump off the wall.
  p.x = wall.x - p.w; p.y = 360; p.vx = 0; p.vy = 120; p.grounded = false;
  p.wallDir = 1; p.wallTimer = 0.13;
  let launched = false;
  run(match, 0.12, (t) => {
    const a = blankInput(); a.jump = true; a.jumpPressed = t === 0;
    if (p.vx < -300 && p.vy < -600) launched = true;
    return [a, blankInput()];
  });
  check('wall jump launches away+up', launched, `vx=${p.vx.toFixed(0)} vy=${p.vy.toFixed(0)}`);
}
{
  // Ground pound: hover spin, then impact ring particle.
  const match = playingMatch();
  match.solids = []; match.enemies = []; match.coins = []; match.climbables = [];
  const p = match.players[0];
  p.x = 600; p.y = 260; p.vx = 200; p.vy = 0; p.grounded = false;
  match.players[1].x = 3000;
  let sawHover = false, sawRing = false;
  run(match, 1.4, (t) => {
    const a = blankInput(); a.pound = t < 0.05; a.poundPressed = t < 0.05;
    if (p.poundHover > 0) sawHover = true;
    if (match.particles.some(pt => pt.kind === 'ring')) sawRing = true;
    return [a, blankInput()];
  });
  check('ground pound hovers first', sawHover);
  check('ground pound impact ring', sawRing);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
