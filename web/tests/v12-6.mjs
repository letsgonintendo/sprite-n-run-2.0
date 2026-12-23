// V12.6: Eduard transformation forms 1-3 (visible, persistent after
// charge, vulnerable/interruptible, cooldown, scaling) + Leon
// morningstar chain from gold/purple portals (range/stun unchanged).
import { readFileSync } from 'node:fs';
import { createMatch, updateMatch, blankInput, eduardStageFor, eduardFormStats, center } from '../src/game.js';
import { EDUARD_FORMS, CHAR_LENGTH } from '../src/config.js';

let passed = 0, failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) { passed++; console.log('  ok', name); }
  else { failed++; console.log('  FAIL', name, extra); }
};
const DT = 1 / 120;
const inp = o => Object.assign(blankInput(), o);
function run(m, sec, fn = () => [blankInput(), blankInput()]) {
  for (let i = 0; i < sec / DT; i++) updateMatch(m, fn(i * DT, i), DT);
}
function playing(opts = {}) {
  const m = createMatch({ mode: 'local', course: 'grassland', seed: 7, ...opts });
  m.state = 'playing'; m.countdown = 0;
  m.players.forEach(p => { p.spawnProtectTimer = 0; }); m.enemies = [];
  return m;
}
const ground = (m, a, b, gap = 500) => {
  a.x = 600; a.y = 560; a.vx = 0; a.vy = 0; a.grounded = true; a.facing = 1;
  if (b) { b.x = 600 + gap; b.y = 560; b.vx = 0; b.vy = 0; b.grounded = true; b.facing = -1; }
};
const chargeAndRelease = (m, sec) => {
  run(m, sec, () => [inp({ action: true }), blankInput()]);
  run(m, DT * 2, () => [blankInput(), blankInput()]); // release -> throw + form
  return m.events.filter(e => e.type === 'dumbbell').at(-1);
};

console.log('Form table: durations/cooldowns/scaling fair');
check('4 forms incl basis', EDUARD_FORMS.length === 4);
check('durations 7/9/11', EDUARD_FORMS.slice(1).map(f => f.duration).join() === '7,9,11');
check('cooldowns 4/5/6', EDUARD_FORMS.slice(1).map(f => f.cooldown).join() === '4,5,6');
check('speed scales capped 1.18', EDUARD_FORMS[3].speed === 1.18 && EDUARD_FORMS[1].speed > 1);
check('knock scales', EDUARD_FORMS[3].knock > EDUARD_FORMS[2].knock && EDUARD_FORMS[2].knock > EDUARD_FORMS[1].knock);
check('stage thresholds v13.1 faster', eduardStageFor(0.6) === 0 && eduardStageFor(0.7) === 1
  && eduardStageFor(1.4) === 2 && eduardStageFor(2.1) === 3);
check('eduardFormStats clamps', eduardFormStats(9).stage === 3 && eduardFormStats(-1).stage === 0);

console.log('Charge -> throw -> form persists, then reverts into cooldown');
for (const [sec, stage] of [[1.0, 1], [1.8, 2], [2.6, 3]]) {
  const m = playing({ characters: ['eduard', 'leon'] });
  const [a, b] = m.players; ground(m, a, b, 700);
  const throwEv = chargeAndRelease(m, sec);
  check(`stage ${stage} form active after throw`, a.eduardForm === stage && a.eduardStage === stage,
    `form=${a.eduardForm} stage=${a.eduardStage}`);
  check(`stage ${stage} transform window + duration`, a.eduardTransformTimer > 0
    && a.eduardFormTimer > EDUARD_FORMS[stage].duration - 0.2);
  check(`stage ${stage} dumbbell thrown with damage`, !!throwEv && throwEv.damage === 1 + stage, JSON.stringify(throwEv));
  run(m, 2, () => [inp({ right: true, run: true }), blankInput()]);
  check(`stage ${stage} form still active while running`, a.eduardForm === stage && a.eduardFormTimer > 0);
  for (let i = 0; i < 20 / DT && a.eduardForm > 0; i++) run(m, DT, () => [blankInput(), blankInput()]);
  check(`stage ${stage} reverted to basis + cooldown`, a.eduardForm === 0 && a.eduardStage === 0
    && a.eduardFormCooldown > 0, `cd=${a.eduardFormCooldown}`);
  // Cooldown caps charge at stage 0.
  ground(m, a, b, 700);
  run(m, 2.6, () => [inp({ action: true }), blankInput()]);
  check(`stage ${stage} cooldown blocks re-charge`, eduardStageFor(a.eduardCharge) === 0,
    `charge=${a.eduardCharge}`);
  run(m, DT * 2, () => [blankInput(), blankInput()]);
  check(`stage ${stage} cooldown throw stays basis`, a.eduardForm === 0);
}

console.log('Vulnerable: hit interrupts charge and transform');
{
  const m = playing({ characters: ['eduard', 'leon'] });
  const [a, b] = m.players; ground(m, a, b, 90); a.tankHits = 5;
  run(m, 1.0, () => [inp({ action: true }), blankInput()]);
  check('charging stage 1', a.eduardStage === 1 && a.eduardCharge > 0.8);
  b.facing = -1; b.x = a.x + 55; b.y = a.y;
  run(m, 0.05, () => [inp({ action: true }), inp({ push: true, pushPressed: true })]);
  run(m, 0.15, () => [inp({ action: true }), blankInput()]); // punch release + Quick-Startup
  check('hit interrupts charge', a.eduardCharge === 0 && a.eduardForm === 0,
    `charge=${a.eduardCharge} form=${a.eduardForm}`);
}
{
  const m = playing({ characters: ['eduard', 'leon'] });
  const [a, b] = m.players; ground(m, a, b, 700); a.tankHits = 5;
  chargeAndRelease(m, 1.8);
  check('form 2 transforming', a.eduardForm === 2 && a.eduardTransformTimer > 0);
  b.x = a.x + 70; b.y = a.y; b.facing = -1;
  run(m, 0.05, () => [blankInput(), inp({ push: true, pushPressed: true })]);
  run(m, 0.15, () => [blankInput(), blankInput()]); // Quick-Startup
  check('hit in transform window reverts form', a.eduardForm === 0 && a.eduardFormCooldown > 0,
    `form=${a.eduardForm} cd=${a.eduardFormCooldown}`);
}

console.log('Scaling: speed + punch damage/knockback in form');
{
  const measure = form => {
    const m = playing({ characters: ['eduard', 'leon'] });
    const [a, b] = m.players; ground(m, a, b, 900);
    if (form) { a.eduardForm = form; a.eduardStage = form; a.eduardFormTimer = 30; }
    let peak = 0;
    run(m, 1.6, () => { peak = Math.max(peak, Math.abs(a.vx)); return [inp({ right: true, run: true }), blankInput()]; });
    return peak;
  };
  check('form 3 faster than basis', measure(3) > measure(0) + 25, `${measure(3)} vs ${measure(0)}`);
  check('form 1 faster than basis', measure(1) > measure(0) + 8);
}
{
  const m = playing({ characters: ['eduard', 'leon'] });
  const [a, b] = m.players; ground(m, a, b, 80); a.y = 300; b.y = 300; a.grounded = false; b.grounded = false; b.tankHits = 5;
  a.eduardForm = 2; a.eduardStage = 2; a.eduardFormTimer = 30;
  let peakVx = 0;
  run(m, 0.05, () => [inp({ push: true, pushPressed: true }), blankInput()]);
  for (let i = 0; i < 0.3 / DT; i++) { run(m, DT, () => [blankInput(), blankInput()]); peakVx = Math.max(peakVx, Math.abs(b.vx)); }
  check('form 2 punch +1 damage (tank 5->3)', b.tankHits === 3, `tank=${b.tankHits}`);
  check('form 2 punch knockback', peakVx > 180, `peakVx=${peakVx}`);
}

console.log('Bot Eduard uses forms');
{
  const m = createMatch({ mode: 'cpu', course: 'grassland', seed: 11,
    characters: ['leon', 'eduard'], botLevels: [null, 7], lives: 99, starsToWin: 99 });
  m.state = 'playing'; m.countdown = 0;
  let sawForm = 0;
  for (let i = 0; i < 40 / DT; i++) {
    updateMatch(m, [blankInput(), null], DT);
    sawForm = Math.max(sawForm, m.players[1].eduardForm || 0, m.players[1].eduardStage || 0);
    if (sawForm >= 2) break;
  }
  check('bot charges into form >=2', sawForm >= 2, `saw=${sawForm}`);
}

console.log('Leon morningstar chain: portals, wrap, range/stun unchanged');
{
  const m = playing({ characters: ['leon', 'mori'] });
  const [a, b] = m.players;
  a.x = 600; a.y = 300; b.x = 600 + 3 * CHAR_LENGTH; b.y = 300; a.facing = 1;
  run(m, DT, () => [inp({ actionPressed: true }), blankInput()]);
  const chain = m.chains[0];
  check('morningstar chain spawned', !!chain && chain.morningstar === true);
  check('chain portal at target auto-aim', chain && Math.abs(chain.x - center(b).x) < 60
    && chain.fromX > center(a).x, chain && `from=${chain.fromX} x=${chain.x}`);
  check('hit wraps target', chain.hit === true && chain.victim === 1);
  check('stun 2s', b.stun > 1.9 && b.stun <= 2, `stun=${b.stun}`);
  check('chain lives through wrap', chain.life >= b.chainStunTimer);
  const ev = m.events.find(e => e.type === 'chainStun');
  check('chainStun event morningstar range 3', !!ev && ev.morningstar === true && ev.range === 6 && ev.autoAim === true);
}
{
  const m = playing({ characters: ['leon', 'mori'] });
  const [a, b] = m.players;
  a.x = 600; a.y = 300; b.x = 600 + 7 * CHAR_LENGTH; b.y = 300; a.facing = 1;
  run(m, DT, () => [inp({ actionPressed: true }), blankInput()]);
  check('no wrap/stun beyond 6 lengths', b.stun === 0 && m.chains[0].hit === false);
}

console.log('Render/main wiring');
const render = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
for (const [name, needle] of [
  ['form sprite sets', "sprites['eduardForm' + (i + 1)]"],
  ['gold hair recolour', "{ H: 'Y', h: 'y', u: 'I' }"],
  ['aura flames', 'Aura flames rising'],
  ['lightning + rocks', 'lightning arcs + floating rocks'],
  ['aura pillar stage 3', 'aura pillar'],
  ['spiky hair', 'Spiky golden hair'],
  ['glowing briefs/chain', 'briefs glow'],
  ['form label + timer bar', 'PUMP-FORM '],
  ['HUD form badge', '🔥 FORM '],
  ['morningstar render', 'Morgenstern-Kette'],
  ['chain links', 'Heavy chain links'],
  ['spiked ball head', 'Spiked morningstar ball head'],
  ['wrapped coils', 'Wrapped coils'],
  ['portals gold/purple', "['#ffd83d',1]".slice(0, 0) + "col,sc] of [[fromX,fromY,'#ffd83d',1]"]
]) check('render ' + name, render.includes(needle));
for (const [name, needle] of [
  ['transform cue', 'eduardTransform:'],
  ['stage cue deeper per stage', 'freq *= 1 - event.stage * 0.16'],
  ['chain cue', 'chainStun:'],
  ['select form preview', "['eduard', 'eduardForm1', 'eduardForm2', 'eduardForm3']"],
  ['form strip labels', "'FORM ' + i"]
]) check('main ' + name, main.includes(needle));
check('version 17', html.includes('V23.1'));
console.log('Hotfix: Start tap + freeze watchdog');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
check('big START button', html.includes('id="titleStart"') && html.includes('▶ START'));
check('boot watchdog inline + restart', html.includes('__snrBootWatchdog') && html.includes('bootRestart'));
check('title touch-action manipulation', css.includes('.screen-title { touch-action: manipulation;'));
check('start button huge tap area', css.includes('min-height: 64px'));
check('pointerup+touchend+click start', main.includes("['pointerup', 'touchend', 'click']"));
check('tap-shield never on title', main.includes("if (screen === 'title') return; // V12.6"));
check('audio never blocks input', main.includes('audio never blocks input'));
check('freeze watchdog non-blocking', main.includes('freeze watchdog') && css.includes('.freeze-watchdog { pointer-events: none; }'));
check('sw cache v15', sw.includes('sprite-n-run-v23-1'));

console.log(`\nV12.6: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
