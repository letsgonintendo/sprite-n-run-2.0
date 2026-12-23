// V12.2: debugging (Standbilder), movement profiles per character,
// items only can/potion/coin, signatures innate with cooldown.
import { readFileSync } from 'node:fs';
import { createMatch, updateMatch, blankInput, itemPoolFor, roulettePool,
  movementProfileFor, center } from '../src/game.js';
import { CHARACTERS, ROULETTE_ITEMS, MOVEMENT_PROFILES, SIGNATURE_COOLDOWNS } from '../src/config.js';
let passed = 0, failed = 0;
const check = (n, c, e = '') => { if (c) { passed++; console.log('  ok  ', n); }
  else { failed++; console.log('  FAIL', n, e); } };
const DT = 1 / 120;
const inp = o => Object.assign(blankInput(), o);
function playing(opts = {}) {
  const m = createMatch({ mode: 'local', course: 'grassland', seed: 7, ...opts });
  m.state = 'playing'; m.countdown = 0;
  m.players.forEach(p => p.spawnProtectTimer = 0);
  return m;
}
function run(m, sec, fn = () => [blankInput(), blankInput()]) {
  for (let i = 0; i < sec / DT; i++) updateMatch(m, fn(i * DT, i), DT);
}

console.log('Items only can/potion/coin');
check('roulette items exactly 5', ROULETTE_ITEMS.join() === 'can,potion,coin,shuriken,glider');
for (const c of CHARACTERS) {
  const m = playing({ characters: [c.id, 'astronaut'] });
  check(c.id + ' pool', itemPoolFor(m, 0).join() === 'can,potion,coin,shuriken,glider');
  check(c.id + ' roulette pool', roulettePool(m).every(i => ROULETTE_ITEMS.includes(i)));
}
{
  // Legacy powerup type in the world must never grant an ability.
  const m = playing({ characters: ['ninja', 'astronaut'] });
  const p = m.players[0];
  m.powerups.push({ x: center(p).x - 18, y: center(p).y - 18, w: 36, h: 36,
    vx: 0, vy: 0, type: 'grenade', life: 12, pulse: 0, grounded: false });
  run(m, 0.5);
  check('legacy grenade powerup grants no ability', !p.ability && !p.storedItem);
}
{
  const m = playing({ itemRules: { can: 'off', potion: 'p2', coin: 'both' } });
  check('rules per player', itemPoolFor(m, 0).join() === 'coin,shuriken,glider' &&
    itemPoolFor(m, 1).join() === 'potion,coin,shuriken,glider');
  const m2 = playing({ itemRules: { can: 'off', potion: 'off', coin: 'off', shuriken: 'off', glider: 'off' } });
  check('empty pool falls back to coin', roulettePool(m2).join() === 'coin');
}

console.log('Signatures innate for all 16 (no item needed)');
for (const c of CHARACTERS) {
  const m = playing({ characters: [c.id, 'astronaut'] });
  const p = m.players[0]; p.x = 900; p.y = 300; p.facing = 1;
  m.players[1].x = 1500; m.players[1].y = 300;
  if (c.id === 'eduard') {
    run(m, 0.4, () => [inp({ action: true }), blankInput()]);
    run(m, DT, () => [blankInput(), blankInput()]);
  } else {
    run(m, DT, () => [inp({ action: true, actionPressed: true }), blankInput()]);
  }
  const fired = m.projectiles.length + m.grenades.length + m.nukes.length +
    m.chains.length > 0 || p.shieldTimer > 0 || p.invincibleTimer > 0 ||
    p.smokeTimer > 0 || Math.abs(p.vx) > 300 || p.signatureCooldown > 0;
  check(c.id + ' signature fires (' + c.signature + ')', fired,
    `proj=${m.projectiles.length} cd=${p.signatureCooldown}`);
  check(c.id + ' cooldown set', p.signatureCooldown > 0 ||
    c.id === 'eduard', `cd=${p.signatureCooldown}`);
}
check('cooldowns for all signatures',
  CHARACTERS.every(c => SIGNATURE_COOLDOWNS[c.signature] > 0));

console.log('Movement profiles');
check('16 profiles + strengths', CHARACTERS.every(c =>
  c.move && c.strengths && MOVEMENT_PROFILES[c.id] === c.move));
check('fair band', CHARACTERS.every(c => {
  const v = c.move;
  return v.speed >= 0.88 && v.speed <= 1.15 && v.jump >= 0.88 && v.jump <= 1.08 &&
    v.weight >= 0.8 && v.weight <= 1.35 && v.gravity >= 0.85 && v.gravity <= 1.15;
}));
check('distinct profiles', new Set(CHARACTERS.map(c =>
  JSON.stringify([c.move.speed, c.move.jump, c.move.weight]))).size >= 14);
function measureRun(id) {
  const m = playing({ characters: [id, 'astronaut'] });
  const p = m.players[0]; p.x = 600; p.y = 500;
  let max = 0;
  run(m, 1.6, () => { max = Math.max(max, Math.abs(p.vx));
    return [inp({ right: true, run: true }), blankInput()]; });
  return max;
}
check('Nina faster than Eduard', measureRun('rennfahrerin') > measureRun('eduard') + 40,
  `${measureRun('rennfahrerin')} vs ${measureRun('eduard')}`);
check('Mori rolls fast but accelerates slow',
  movementProfileFor('mori').speed > 1 && movementProfileFor('mori').accel < 0.9);
function measureJump(id) {
  const m = playing({ characters: [id, 'astronaut'] });
  const p = m.players[0]; p.x = 600; p.y = 500;
  run(m, 0.3);
  const y0 = p.y; let minY = y0;
  run(m, 1.2, (t, i) => { minY = Math.min(minY, p.y);
    return [inp({ jump: true, jumpPressed: i === 0 }), blankInput()]; });
  return y0 - minY;
}
check('Luna jumps higher than Mori', measureJump('magierin') > measureJump('mori') + 25,
  `${measureJump('magierin')} vs ${measureJump('mori')}`);
check('Ninja climbs fastest, Mori slowest',
  movementProfileFor('ninja').climb > movementProfileFor('waldlaeuferin').climb &&
  movementProfileFor('mori').climb < movementProfileFor('eduard').climb);
check('Piratin swims best, Roboter worst',
  movementProfileFor('piratin').swim > 1.3 && movementProfileFor('roboter').swim < 0.7);
check('Ritter heaviest, Ninja light',
  movementProfileFor('ritter').weight > movementProfileFor('eduard').weight &&
  movementProfileFor('ninja').weight < 0.9);

console.log('Balance sample: bot7 vs astronaut baseline, 2 maps x 20s');
{
  let worst = 0, worstId = '';
  for (const c of CHARACTERS) {
    let diff = 0;
    for (const course of ['grassland', 'cybercity']) {
      const m = createMatch({ mode: 'bot', course, seed: 11, botLevels: [7, 7],
        characters: [c.id, 'astronaut'], lives: 99, starsToWin: 99 });
      m.state = 'playing'; m.countdown = 0;
      for (let i = 0; i < 20 / DT; i++)
        updateMatch(m, [blankInput(), blankInput()], DT);
      diff += m.players[0].score - m.players[1].score;
    }
    if (Math.abs(diff) > Math.abs(worst)) { worst = diff; worstId = c.id; }
  }
  check('no dominator (|diff|<=5)', Math.abs(worst) <= 5, `${worstId} ${worst}`);
}

console.log('Performance / freeze guards');
{
  const m = createMatch({ mode: 'bot', course: 'grassland', seed: 3,
    playerCount: 4, botLevels: [10, 10, 10, 10], coinCount: 50, enemyCount: 50,
    characters: ['leon', 'mori', 'eduard', 'ninja'], lives: 99, starsToWin: 99 });
  m.state = 'playing'; m.countdown = 0;
  const times = []; let maxParticles = 0, maxFloaters = 0;
  for (let i = 0; i < 15 / DT; i++) {
    const t0 = performance.now();
    updateMatch(m, [blankInput(), blankInput(), blankInput(), blankInput()], DT);
    times.push(performance.now() - t0);
    maxParticles = Math.max(maxParticles, m.particles.length);
    maxFloaters = Math.max(maxFloaters, m.floaters.length);
    m.events.length = 0;
  }
  times.sort((a, b) => a - b);
  const p50 = times[Math.floor(times.length * 0.5)];
  const p95 = times[Math.floor(times.length * 0.95)];
  console.log(`    worst-case step p50=${p50.toFixed(3)}ms p95=${p95.toFixed(3)}ms ` +
    `maxParticles=${maxParticles} maxFloaters=${maxFloaters}`);
  check('sim step p95 < 3ms worst case', p95 < 3, `p95=${p95}`);
  check('particle budget capped', maxParticles <= 460, `${maxParticles}`);
  check('floater budget capped', maxFloaters <= 20, `${maxFloaters}`);
}
{
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  check('canvas resize guard (no reset on same size)',
    main.includes('cur.w !== vw || cur.h !== vh'));
  check('profile save debounced', main.includes('saveProfileSoon'));
  check('hitstop softened', main.includes('dt *= 0.3'));
  check('inputs reused per step', main.includes('frameInputs'));
  check('preview throttle', main.includes('lastPreviewAt'));
  const music = readFileSync(new URL('../src/music.js', import.meta.url), 'utf8');
  check('audio nodes disconnect on ended', music.includes('osc.onended'));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  check('V12.2 title + help items', html.includes('V23.1') &&
    html.includes('nur noch <strong>Power-Dose</strong>'));
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
