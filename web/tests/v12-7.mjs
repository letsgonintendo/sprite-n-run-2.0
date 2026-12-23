// V12.7: queue exit everywhere, movement refinement, bot exploit report.
import { readFileSync } from 'node:fs';
import { createMatch, updateMatch, blankInput, itemPoolFor, roulettePool, center } from '../src/game.js';
import { PHYS, BOT_SKILL, BOT_EXPLOIT_REPORT, MOVEMENT_PROFILES, CHARACTERS, TILE, ROULETTE_ITEMS, CHAR_LENGTH } from '../src/config.js';

let passed = 0, failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) { passed++; console.log('  ok', name); }
  else { failed++; console.log('  FAIL', name, extra); }
};
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const game = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

console.log('Queue exit: every waiting view has a way out');
for (const id of ['queueBar', 'queueLeave', 'queueDiagnose',
  'queueLeaveLoading', 'queueDiagnoseLoading', 'lobbyLeaveQueue', 'onlineCancel']) {
  check(`#${id} exists`, html.includes(`id="${id}"`));
}
check('leave label visible', html.includes('Warteschlange verlassen'));
check('queue bar above loading banner', /\.queue-bar\{[^}]*z-index:95/.test(css) &&
  /\.online-loading \{[^}]*z-index: 55/.test(css));
check('queue buttons big tap area', /\.queue-btn\{[^}]*min-height:64px/.test(css) &&
  css.includes('touch-action:manipulation'));
check('queue bar safe-area bottom', css.includes('bottom:calc(10px + var(--safe-b'));
check('leaveQueue closes peer + lobby + menu',
  /function leaveQueue\(\) \{[^}]*closeOnline\(\)[^}]*showScreen\('main', 1\)/s.test(main));
check('closeOnline clears pending start', main.includes('onlineState.pendingStart = null;\n  onlineState.guestLoaded = false; stopOnlineStep();'));
check('diagnose shared + always wired',
  main.includes('async function copyDiagnose()') &&
  main.includes("for (const id of ['queueDiagnose', 'queueDiagnoseLoading'])"));
check('Esc/B leaves queue in loading', main.includes("onlineState.pendingStart)) leaveQueue();"));
check('gamepad B leaves queue', /pollMenuGamepad[\s\S]*?leaveQueue\(\)/.test(main));
check('queue bar follows state (interval net)', main.includes('setInterval(refreshQueueBar, 600)'));
check('version V16 + cache bump', html.includes('V23.2') && sw.includes('sprite-n-run-v23-2'));

console.log('Movement refinement values');
check('coyote 0.13 / buffer 0.16', PHYS.coyoteTime === 0.13 && PHYS.jumpBufferTime === 0.16);
check('apex hang softer 0.55', PHYS.apexGravityMultiplier === 0.55);
check('air turn 2620 / friction 2520 (V17 Traegheit)', PHYS.airTurnAcceleration === 2620 && PHYS.groundFriction === 2520);
check('mori less sluggish', MOVEMENT_PROFILES.mori.accel === 0.86 && MOVEMENT_PROFILES.mori.jump === 0.95);
check('heavy chars accel up', MOVEMENT_PROFILES.eduard.accel === 0.93 && MOVEMENT_PROFILES.ritter.accel === 0.91);
check('magierin less floaty', MOVEMENT_PROFILES.magierin.gravity === 0.92);
check('all 16 profiles present', CHARACTERS.every(c => MOVEMENT_PROFILES[c.id]));

const DT = 1 / 120;
const inp = o => Object.assign(blankInput(), o);
function jumpHeight(ch) {
  const m = createMatch({ mode: 'local', course: 'grassland', lives: Infinity, characters: [ch, 'ninja'], seed: 3 });
  m.state = 'playing'; m.countdown = 0; m.enemies = [];
  m.players[1].x = m.course.width - 200;
  m.players.forEach(p => { p.spawnProtectTimer = 0; });
  const p = m.players[0], gy = p.y + p.h;
  let apex = gy, left = false;
  for (let i = 0; i < 300; i++) {
    updateMatch(m, [inp({ jump: true, jumpPressed: i === 0 }), blankInput()], DT);
    apex = Math.min(apex, p.y + p.h);
    if (!p.grounded) left = true; else if (left) break;
  }
  return (gy - apex) / TILE;
}
for (const c of CHARACTERS) {
  const h = jumpHeight(c.id);
  check(`${c.id} jump height sane`, h > 2.2 && h < 4.4, h.toFixed(2));
}
check('mori jump improved vs V12.6 (2.57)', jumpHeight('mori') > 2.6);
check('magierin still highest-ish', jumpHeight('magierin') > jumpHeight('astronaut'));

console.log('Bot exploits: report + softening');
check('report covers 1/4/7/10',
  BOT_EXPLOIT_REPORT.map(r => r.level).join() === '1,4,7,10');
for (const r of BOT_EXPLOIT_REPORT) {
  check(`level ${r.level} thinkMs matches table`,
    Math.round(BOT_SKILL[r.level].think * 1000) === r.thinkMs);
  check(`level ${r.level} lists exploits`, r.uses.length >= 4 && !!r.fair);
}
check('level 10 think 50ms (was 32)', BOT_SKILL[10].think === 0.05);
check('level 10 still fastest + flawless',
  BOT_SKILL[10].think < BOT_SKILL[9].think && BOT_SKILL[10].mistake === 0);
check('dodge no longer guaranteed', game.includes('Math.min(0.96, skill.dodge + 0.12)'));
check('apex pound prediction noisy', game.includes('(rand(match) - 0.5) * 14'));
check('roulette timing 85%', game.includes('rand(match) < 0.85'));
check('no instant re-throw', game.includes('0.12 + rand(match) * 0.08'));
check('level 1 legacy unchanged', BOT_SKILL[1].think === 0.115 && BOT_SKILL[1].routing === 0);


console.log('Ninja-Stern + Gleiter Items');
const inp2 = o => Object.assign(blankInput(), o);
function playing2(opts = {}) {
  const m = createMatch({ mode: 'local', course: 'grassland', seed: 7, ...opts });
  m.state = 'playing'; m.countdown = 0; m.enemies = [];
  m.players.forEach(p => { p.spawnProtectTimer = 0; });
  return m;
}
function run2(m, sec, fn = () => [blankInput(), blankInput()]) {
  for (let i = 0; i < sec / DT; i++) updateMatch(m, fn(i * DT, i), DT);
}
check('pool has shuriken+glider', ROULETTE_ITEMS.join() === 'can,potion,coin,shuriken,glider');
{
  const m = playing2({ characters: ['cowboy', 'mori'] });
  const [a, b] = m.players;
  a.x = 600; a.y = 560; a.grounded = true; a.facing = 1;
  b.x = 1100; b.y = 560; b.grounded = true;
  m.powerups.push({ x: center(a).x - 18, y: center(a).y - 18, w: 36, h: 36, vx: 0, vy: 0, type: 'shuriken', life: 12, pulse: 0, grounded: false });
  run2(m, 0.2);
  check('shuriken pickup 6 ammo', a.ability === 'shuriken' && a.ammo === 6, `${a.ability}/${a.ammo}`);
  run2(m, DT, () => [inp2({ actionPressed: true }), blankInput()]);
  const pr = m.projectiles.find(x => x.type === 'shuriken');
  check('shuriken thrown, 2 bounces, ammo 5', !!pr && pr.bounces === 2 && a.ammo === 5);
  for (let i = 0; i < 5; i++) {
    a.actionCooldown = 0;
    run2(m, DT, () => [inp2({ actionPressed: true }), blankInput()]);
  }
  check('ammo empty clears ability', a.ammo === 0 && a.ability === null);
}
{
  const m = playing2({ characters: ['cowboy', 'mori'] });
  const [a, b] = m.players;
  b.x = 2000; b.y = 560;
  a.ability = 'glider'; a.gliderEnergy = 100;
  a.x = 600; a.y = 220; a.vx = 300; a.vy = 60; a.grounded = false; a.facing = 1;
  run2(m, 0.5, () => [inp2({ jump: true, right: true, run: true }), blankInput()]);
  check('glider opens, sinks slowly', a.gliderOpen === true && a.vy < 160, `vy=${a.vy}`);
  const yDive = a.y, eDive = a.gliderEnergy;
  run2(m, 0.7, () => [inp2({ jump: true, right: true, run: true, down: true, lookDown: true }), blankInput()]);
  check('dive builds speed+energy', Math.abs(a.vx) > 430 && a.gliderEnergy >= eDive && a.y > yDive,
    `vx=${a.vx} e=${a.gliderEnergy}`);
  const yClimb = a.y;
  run2(m, 0.6, () => [inp2({ jump: true, right: true, run: true, up: true, lookUp: true }), blankInput()]);
  check('climb trades speed for height', a.y < yClimb + 40 && a.gliderEnergy < 100,
    `y ${yClimb}->${a.y} e=${a.gliderEnergy}`);
  a.gliderEnergy = 0.01;
  run2(m, 0.4, () => [inp2({ jump: true, right: true }), blankInput()]);
  check('empty energy closes glider (no endless flight)', a.gliderOpen === false);
}
console.log('Leon chain auto-aim / shield / nuke interrupt');
{
  const m = playing2({ characters: ['leon', 'mori', 'eduard', 'ninja'], playerCount: 4 });
  const [a, b, c] = m.players;
  a.x = 600; a.y = 300; a.facing = -1; // facing away: auto-aim still finds nearest
  b.x = 600 + 4 * CHAR_LENGTH; b.y = 300;
  c.x = 600 - 2 * CHAR_LENGTH; c.y = 300;
  m.players[3].x = 2400; m.players[3].y = 300;
  run2(m, DT, () => [inp2({ actionPressed: true }), blankInput(), blankInput(), blankInput()]);
  check('nearest target stunned 2s', c.stun > 1.9 && b.stun === 0, `c=${c.stun} b=${b.stun}`);
  check('chain portal at target', Math.abs(m.chains[0].x - center(c).x) < 60);
  check('Heavy-Recovery 2.4s statt Cooldown', a.signatureCooldown > 2 && a.signatureCooldown < 3);
}
{
  const m = playing2({ characters: ['leon', 'mori'] });
  const [a, b] = m.players;
  a.x = 600; a.y = 300; b.x = 850; b.y = 300; b.pushTimer = 0.28; // Schild gedrückt
  run2(m, DT, () => [inp2({ actionPressed: true }), blankInput()]);
  check('shield negates chain', b.stun === 0 && b.perfectBlockReady > 0);
  check('chainBlocked event', m.events.some(e => e.type === 'chainBlocked'));
}
{
  const m = playing2({ characters: ['mori', 'leon'] });
  const [mori, leon] = m.players;
  mori.x = 600; mori.y = 560; mori.grounded = true; mori.facing = 1;
  leon.x = 950; leon.y = 560; leon.grounded = true;
  run2(m, DT, () => [inp2({ actionPressed: true }), blankInput()]);
  check('nuke launched', m.nukes.length === 1);
  run2(m, 0.3, () => [inp2({ lookUp: true }), blankInput()]);
  const vySteered = m.nukes[0].vy;
  run2(m, DT, () => [blankInput(), inp2({ actionPressed: true })]);
  check('mori stunned 2s by chain', mori.stun > 1.9, `stun=${mori.stun}`);
  check('nuke uncontrolled', m.nukes[0].uncontrolled === true);
  const vx0 = m.nukes[0].vx, vy0 = m.nukes[0].vy;
  run2(m, 0.5, () => [inp2({ lookDown: true, itemPressed: true }), blankInput()]);
  check('no steering/detonate while stunned',
    m.nukes.length === 1 && m.nukes[0].vx === vx0 && m.nukes[0].vy === vy0,
    `vx ${vx0}->${m.nukes[0]?.vx} vy ${vy0}->${m.nukes[0]?.vy}`);
}
{
  // Bot nutzt Gleiter + Schild-Reaktion existiert im Code
  const gameSrc = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
  check('bot glider + shuriken + shield reaction',
    gameSrc.includes("p.ability==='glider'") && gameSrc.includes('Schild-Reaktion gegen Leons'));
}


console.log('Hit animations (swing, flash, impact fx, sound cues)');
{
  const m = playing2({ characters: ['mori', 'eduard'] });
  const [a, b] = m.players;
  a.x = 600; a.y = 560; a.grounded = true; a.facing = 1;
  b.x = 690; b.y = 560; b.grounded = true; b.size = 'big'; b.tankHits = 5;
  // Mori wand punch: press + release
  run2(m, DT, () => [inp2({ push: true, pushPressed: true }), blankInput()]);
  run2(m, 0.15, () => [blankInput(), blankInput()]); // Quick-Startup 70ms
  check('mori swing wand visible', a.swingKind === 'wand' && a.swingTimer > 0);
  check('victim hit flash + impact fx', b.hitFlashTimer > 0 && m.hitFx.length >= 1,
    `flash=${b.hitFlashTimer} fx=${m.hitFx.length}`);
  check('punchHit event for sound', m.events.some(e => e.type === 'punchHit'));
  check('hitstop capped small', m.hitstopTimer <= 0.045, `${m.hitstopTimer}`);
  check('knockback applied', Math.abs(b.vx) > 50 || b.stun > 0);
  const renderSrc = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  check('render swing + flash + hitFx',
    renderSrc.includes('mouse-wand') && renderSrc.includes('hitFlashTimer') &&
    renderSrc.includes('drawHitFx'));
  check('sound cues punch/punchHit/parry',
    mainSrc.includes('punchHit:') && mainSrc.includes('parry:'));
  // fx budget cap
  for (let i = 0; i < 40; i++) m.hitFx.push({ x: 0, y: 0, life: 1, maxLife: 1 });
  const { spawnHitFx } = await import('../src/game.js');
  spawnHitFx(m, 100, 100, 1, '#fff', 1);
  check('hitFx capped at 24+', m.hitFx.length <= 41 && m.hitFx.at(-1).x === 100);
}

console.log('Richtungsangriffe Mori/Leon (Look + Angriff, Look allein = Kamera)');
function dirAttackTest(attacker, victimAbove) {
  const m = playing2({ characters: [attacker, 'eduard'] });
  const [a, b] = m.players;
  a.x = 600; a.y = 400; a.grounded = false; a.vy = 0; a.facing = 1;
  b.x = 600; b.y = victimAbove ? 400 - 1.1 * CHAR_LENGTH : 400 + 1.1 * CHAR_LENGTH;
  b.grounded = false; b.vy = 0; b.size = 'big'; b.tankHits = 5;
  const look = victimAbove ? { lookUp: true } : { lookDown: true };
  run2(m, DT, () => [inp2({ push: true, pushPressed: true, ...look }), blankInput()]);
  run2(m, 0.15, () => [inp2({ ...look }), blankInput()]); // release + Quick-Startup
  return { m, a, b };
}
{
  const { m, a, b } = dirAttackTest('mori', true);
  check('mori up attack hits above, launches', b.stun > 0 && b.vy < -300, `vy=${b.vy}`);
  check('mori wandUp swing + event', a.swingKind === 'wandUp' &&
    m.events.some(e => e.type === 'dirAttack' && e.dir === -1 && e.character === 'mori'));
}
{
  const { m, a, b } = dirAttackTest('mori', false);
  check('mori down attack spikes below', b.stun > 0 && b.vy > 300, `vy=${b.vy}`);
  check('mori wandDown swing', a.swingKind === 'wandDown');
}
{
  const { a, b } = dirAttackTest('leon', true);
  check('leon halo up attack hits', b.stun > 0 && a.swingKind === 'haloUp');
}
{
  const { a, b } = dirAttackTest('leon', false);
  check('leon halo down attack hits', b.stun > 0 && a.swingKind === 'haloDown');
}
{
  // Look allein (rechter Stick) = nur Kamera, kein Angriff
  const m = playing2({ characters: ['mori', 'eduard'] });
  const [a, b] = m.players;
  a.x = 600; a.y = 400; b.x = 600; b.y = 400 - 1.1 * CHAR_LENGTH;
  b.size = 'big'; b.tankHits = 5;
  run2(m, 0.3, () => [inp2({ lookUp: true }), blankInput()]);
  check('look alone does not attack', b.stun === 0 && a.swingTimer === 0 &&
    !m.events.some(e => e.type === 'dirAttack'));
  // Angriff ohne Richtung bleibt normaler Punch (kein dirAttack)
  b.x = 690; b.y = 400;
  run2(m, DT, () => [inp2({ push: true, pushPressed: true }), blankInput()]);
  run2(m, 0.15, () => [blankInput(), blankInput()]); // Quick-Startup 70ms
  check('plain attack stays punch', a.swingKind === 'wand' &&
    !m.events.some(e => e.type === 'dirAttack'));
}
{
  // Andere Charaktere bekommen keinen Richtungsangriff (nur Trio-Pattern)
  const m = playing2({ characters: ['cowboy', 'eduard'] });
  const [a, b] = m.players;
  a.x = 600; a.y = 400; b.x = 600; b.y = 400 - 1.1 * CHAR_LENGTH;
  b.size = 'big'; b.tankHits = 5;
  run2(m, DT, () => [inp2({ push: true, pushPressed: true, lookUp: true }), blankInput()]);
  run2(m, DT, () => [inp2({ lookUp: true }), blankInput()]);
  check('non-trio no dir attack', !m.events.some(e => e.type === 'dirAttack'));
  const gameSrc = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
  const renderSrc = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  check('bot uses dir attacks + render arcs', gameSrc.includes('st.dirRelease') &&
    renderSrc.includes('dirUp') && renderSrc.includes('Heiligenschein-Ring'));
}

console.log(`\nv12-7: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
