// V8.1 tests: climb leap-off anywhere + up/down steering, pound as own
// mappable/deletable action. Run: node tests/v8-1.mjs
import assert from 'node:assert';
import { createMatch, updateMatch, blankInput } from '../src/game.js';
import { COURSES } from '../src/courses.js';

const store = new Map();
globalThis.localStorage = {
  getItem: k => store.has(k) ? store.get(k) : null,
  setItem: (k, v) => store.set(k, String(v))
};
const {
  assignBind, deleteBind, duplicateActions, actionsOf, loadSettings,
  DEFAULT_TOUCH_MAP, DEFAULT_PAD_MAP, DEFAULT_KEY_MAP, DEFAULT_ALLOW_MULTI, ACTIONS
} = await import('../src/controls.js');

let n = 0;
const ok = (c, m, extra = '') => { assert.ok(c, m + ' ' + extra); n++; console.log('  ok  ', m); };
const DT = 1 / 120;
function run(match, seconds, inputFn = () => [blankInput(), blankInput()]) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) updateMatch(match, inputFn(i * DT), DT);
}
function playingMatch(options = {}) {
  const match = createMatch({ mode: 'local', course: 'grassland', ...options });
  match.state = 'playing'; match.countdown = 0;
  match.enemies.forEach(e => { e.state = 'dead'; e.respawnTimer = 999; });
  match.star.active = false; match.star.respawnTimer = 999;
  return match;
}
const inp = patch => Object.assign(blankInput(), patch);

console.log('Climbing: up/down steering, leap off anywhere');
{
  const course = COURSES.find(c => (c.climbables || []).length > 0);
  const vine = course.climbables[0];
  // Grab + steer up/down with up/down only (no jump/sneak involved).
  for (const frac of [0.15, 0.5, 0.85]) {
    const match = playingMatch({ course: course.id });
    const p = match.players[0]; match.players[1].x = 3000;
    p.x = vine.x + vine.w / 2 - p.w / 2;
    p.y = vine.y + vine.h * frac; p.vx = 0; p.vy = 0; p.grounded = false;
    updateMatch(match, [inp({ up: true }), blankInput()], DT);
    ok(!!p.climbing, `grab vine at ${Math.round(frac * 100)}% height`);
    const y0 = p.y;
    run(match, 0.4, () => [inp({ up: true }), blankInput()]);
    ok(p.y < y0 - 40, `up steers up from ${Math.round(frac * 100)}%`, `y ${Math.round(y0)}->${Math.round(p.y)}`);
    const y1 = p.y;
    run(match, 0.4, () => [inp({ down: true }), blankInput()]);
    ok(p.y > y1 + 40, `down steers down from ${Math.round(frac * 100)}%`, `y ${Math.round(y1)}->${Math.round(p.y)}`);
    // Neutral leap: straight up, no sideways velocity.
    updateMatch(match, [inp({ jump: true, jumpPressed: true }), blankInput()], DT);
    ok(!p.climbing && p.vy < -600 && Math.abs(p.vx) < 1,
      `neutral leap off vine at ${Math.round(frac * 100)}%`, `vx=${Math.round(p.vx)} vy=${Math.round(p.vy)}`);
    // Grace: holding up right after leaping must not re-grab instantly.
    run(match, 0.25, () => [inp({ up: true }), blankInput()]);
    ok(!p.climbing, 'no instant re-grab during grace period');
  }
  // Directional leaps left/right.
  for (const dir of [-1, 1]) {
    const match = playingMatch({ course: course.id });
    const p = match.players[0]; match.players[1].x = 3000;
    p.x = vine.x + vine.w / 2 - p.w / 2;
    p.y = vine.y + vine.h * 0.5; p.vx = 0; p.vy = 0; p.grounded = false;
    updateMatch(match, [inp({ up: true }), blankInput()], DT);
    updateMatch(match, [inp({
      jump: true, jumpPressed: true, left: dir < 0, right: dir > 0
    }), blankInput()], DT);
    ok(!p.climbing && Math.sign(p.vx) === dir && Math.abs(p.vx) > 300 && p.vy < -600,
      `leap off vine to the ${dir < 0 ? 'left' : 'right'}`, `vx=${Math.round(p.vx)} vy=${Math.round(p.vy)}`);
  }
  // Rope: same leap-off behaviour.
  const match = playingMatch({ course: course.id });
  const p = match.players[0]; match.players[1].x = 3000;
  match.ropes = [{ x: vine.x + vine.w / 2, topY: vine.y, bottomY: vine.y + vine.h, life: 999 }];
  match.climbables = [];
  p.x = vine.x + vine.w / 2 - p.w / 2;
  p.y = vine.y + vine.h * 0.6; p.vx = 0; p.vy = 0; p.grounded = false;
  updateMatch(match, [inp({ down: true }), blankInput()], DT);
  ok(!!p.climbing, 'grab rope with down');
  updateMatch(match, [inp({ jump: true, jumpPressed: true, left: true }), blankInput()], DT);
  ok(!p.climbing && p.vx < -300 && p.vy < -600, 'leap off rope to the left');
  run(match, 0.25, () => [inp({ up: true }), blankInput()]);
  ok(!p.climbing, 'no instant re-grab on rope');
  // Jump alone next to a vine does not grab it (jump stays jump).
  const m2 = playingMatch({ course: course.id });
  const q = m2.players[0]; m2.players[1].x = 3000;
  q.x = vine.x + vine.w / 2 - q.w / 2;
  q.y = vine.y + vine.h * 0.5; q.vx = 0; q.vy = 0; q.grounded = false;
  updateMatch(m2, [inp({ jump: true }), blankInput()], DT);
  ok(!q.climbing, 'holding jump alone does not grab vine');
}

console.log('Pound: own action, no hidden trigger');
{
  // Unbound: sneak/down in the air never pounds.
  const match = playingMatch();
  match.solids = []; match.enemies = []; match.coins = []; match.climbables = [];
  const p = match.players[0];
  p.x = 600; p.y = 260; p.vx = 0; p.vy = 0; p.grounded = false;
  match.players[1].x = 3000;
  run(match, 0.5, () => [inp({ sneak: true, down: true }), blankInput()]);
  ok(p.poundHover <= 0 && !p.groundPounding, 'sneak/down alone does not pound (unbound)');
  // Bound action input pounds.
  const m2 = playingMatch();
  m2.solids = []; m2.enemies = []; m2.coins = []; m2.climbables = [];
  const q = m2.players[0];
  q.x = 600; q.y = 260; q.vx = 0; q.vy = 0; q.grounded = false;
  m2.players[1].x = 3000;
  updateMatch(m2, [inp({ pound: true, poundPressed: true }), blankInput()], DT);
  ok(q.poundHover > 0, 'pound action triggers hover');
  // Held pound without edge (prevPound) does not retrigger after landing cycle:
  run(m2, 1.2, () => [inp({ pound: true }), blankInput()]);
  ok(!q.groundPounding && q.poundHover <= 0, 'held pound does not retrigger');
}

console.log('Pound mapping: defaults, multi checkbox, red-X delete, migration');
{
  ok(ACTIONS.some(a => a.id === 'pound'), 'pound is a mappable action');
  ok(DEFAULT_TOUCH_MAP.PAD_DOWN === 'pound', 'default touch: pad down = pound');
  ok(DEFAULT_PAD_MAP.stickDown === 'pound' && DEFAULT_PAD_MAP[13] === 'pound',
    'default pad: stick down + Kreuz down = pound');
  ok(duplicateActions(DEFAULT_PAD_MAP, DEFAULT_ALLOW_MULTI.pad).size === 0,
    'default pad pound duplicate pre-allowed by checkbox');
  ok(actionsOf(DEFAULT_KEY_MAP.KeyS).includes('sneak') &&
     actionsOf(DEFAULT_KEY_MAP.KeyS).includes('pound'),
    'default keyboard: S = sneak + pound');
  // Double bind without checkbox prevented, with checkbox allowed.
  const r1 = assignBind({ stickDown: 'pound' }, 'X', 'pound', false);
  ok(!r1.ok && r1.conflictInput === 'stickDown', 'pound double bind prevented without checkbox');
  const r2 = assignBind({ stickDown: 'pound' }, 'X', 'pound', true);
  ok(r2.ok && r2.map.X === 'pound' && r2.map.stickDown === 'pound',
    'pound multi bind allowed with checkbox');
  // Red-X delete removes pound everywhere, keeps sneak on KeyS.
  const del = deleteBind({ KeyS: ['sneak', 'pound'], KeyC: 'pound' }, 'pound');
  ok(del.KeyS === 'sneak' && del.KeyC === null, 'delete pound keeps sneak, clears other binds');
  // Migration: old settings (no version) gain pound on KeyS once.
  store.clear();
  store.set('sprite-n-run-v8-settings', JSON.stringify({
    touchMap: { A: 'jump' }, padMap: { 1: 'jump' }, keyMap: { KeyS: 'sneak', KeyW: 'jump' }
  }));
  const migrated = loadSettings();
  ok(actionsOf(migrated.keyMap.KeyS).includes('pound'), 'old settings migrate pound onto S');
  ok(migrated.touchMap.PAD_DOWN === 'pound' && migrated.padMap.stickDown === 'pound',
    'old settings migrate pad/stick-down pound defaults');
  // Deleted pound (version 2) stays deleted after reload.
  migrated.touchMap = deleteBind(migrated.touchMap, 'pound');
  migrated.padMap = deleteBind(migrated.padMap, 'pound');
  migrated.keyMap = deleteBind(migrated.keyMap, 'pound');
  store.set('sprite-n-run-v8-settings', JSON.stringify(migrated));
  const reloaded = loadSettings();
  const anyPound = [reloaded.touchMap, reloaded.padMap, reloaded.keyMap]
    .some(map => Object.values(map).some(v => actionsOf(v).includes('pound')));
  ok(!anyPound, 'deleted pound stays deleted (no re-migration)');
  ok(reloaded.keyMap.KeyS === 'sneak', 'sneak survives pound deletion after reload');
}

console.log(`\nV8.1 OK (${n} assertions)`);

console.log('Musik: lange Tracks, nahtloser Loop, Main Theme');
{
  const { MUSIC_THEMES, nextMusicStep } = await import('../src/music.js');
  for (const theme of Object.values(MUSIC_THEMES)) {
    ok(theme.bars >= 34 && theme.loopBars >= 32 && theme.loopStartStep === 16,
      `${theme.id}: ${theme.bars} Takte, Loop ${theme.loopBars} Takte nach Intro`);
    ok(nextMusicStep(theme, theme.totalSteps - 1) === theme.loopStartStep,
      `${theme.id}: Loop springt zum Loop-Punkt (Intro nicht wiederholt)`);
    ok(nextMusicStep(theme, 0) === 1 && nextMusicStep(theme, theme.loopStartStep) === theme.loopStartStep + 1,
      `${theme.id}: Scheduler-Schritte lückenlos`);
    // A/B variation: B section (bars 10-17) differs from A (bars 2-9).
    const a = theme.lead.slice(16, 80).join(',');
    const b = theme.lead.slice(80, 144).join(',');
    ok(a !== b, `${theme.id}: B-Teil variiert gegenüber A`);
    ok(theme.lead.slice(0, 16).every(n => n === null), `${theme.id}: Intro ohne Lead`);
  }
  const menu = MUSIC_THEMES.menu;
  ok(menu.bpm >= 128 && menu.name === 'Main Theme', 'Main Theme peppig (134 BPM)');
  const hook = menu.lead.slice(16, 48).join(',');
  ok(menu.lead.slice(48, 80).join(',') !== hook, 'Hook wiederholt sich mit Variation');
}
console.log(`V8.1 Musik OK (${n} assertions gesamt)`);
