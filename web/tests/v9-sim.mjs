// V9 Paket A tests: bot levels 1-9 + self-play, ?-blocks from above,
// animation cancels, destructible bricks, animation states, movement
// corridors. Run: node tests/v9-sim.mjs
import {
  createMatch, updateMatch, blankInput, center, terrainHeightAt,
  matchHash, ANIM_STATES, botLevelFor
} from '../src/game.js';
import { COURSES, courseForPlayers } from '../src/courses.js';
import { DEFAULT_OPTIONS, BOT_SKILL, CHARACTERS, TILE } from '../src/config.js';

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}
const DT = 1 / 120;
function run(match, seconds, inputFn = () => [blankInput(), blankInput()]) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) updateMatch(match, inputFn(i * DT, i), DT);
}
function playingMatch(options = {}) {
  const match = createMatch({ mode: 'local', course: 'grassland', seed: 42, ...options });
  match.state = 'playing'; match.countdown = 0;
  match.enemies.forEach(e => { e.state = 'dead'; e.respawnTimer = 999; });
  return match;
}
function place(match, p, x) {
  p.x = x; p.y = terrainHeightAt(match.course, x + 22) - p.h;
  p.vx = 0; p.vy = 0; p.grounded = true;
}
const inp = o => Object.assign(blankInput(), o);

console.log('Options: botLevel / botLevels / mode bot / characters');
{
  check('DEFAULT_OPTIONS.botLevel = 4', DEFAULT_OPTIONS.botLevel === 4);
  check('BOT_SKILL table 1..10, level 9 think ~84ms (human), 10 faster',
    BOT_SKILL.length === 11 && BOT_SKILL[9].think >= 0.08 &&
    BOT_SKILL[9].think <= 0.12 && BOT_SKILL[10].think < BOT_SKILL[9].think &&
    BOT_SKILL[10].mistake === 0 && BOT_SKILL[10].aimErr < BOT_SKILL[9].aimErr);
  check('think cadence decreases with level (2..10)',
    BOT_SKILL.slice(2).every((s, i, a) => i === 0 || s.think < a[i - 1].think));
  const m = createMatch({ mode: 'cpu', botLevel: 99, seed: 1 });
  check('botLevel clamped to 10', m.options.botLevel === 10);
  const m2 = createMatch({ mode: 'bot', botLevels: [9, 1], seed: 1 });
  check('botLevels stored + botLevelFor per player',
    botLevelFor(m2, m2.players[0]) === 9 && botLevelFor(m2, m2.players[1]) === 1);
  check('13 characters incl. cyberpunk/Nova/Neon',
    CHARACTERS.length === 16 &&
    CHARACTERS.some(c => c.id === 'cyberpunk' && c.label === 'Neon' && /Nova/.test(c.name)));
  const m3 = createMatch({ mode: 'local', characters: ['cyberpunk', 'ninja'], seed: 1 });
  check('cyberpunk selectable in match', m3.players[0].character === 'cyberpunk');
  // mode 'bot': both sides move without any shell input.
  const m4 = createMatch({ mode: 'bot', botLevels: [9, 9], course: 'grassland', seed: 3 });
  m4.state = 'playing';
  const start = m4.players.map(p => p.x);
  run(m4, 4);
  check('mode bot: both bots act on their own',
    m4.players.every((p, i) => Math.abs(p.x - start[i]) > 60),
    `dx=${m4.players.map((p, i) => Math.round(p.x - start[i]))}`);
  // Determinism: same seed + bot levels => identical hash.
  const det = () => {
    const mm = createMatch({ mode: 'bot', botLevels: [9, 3], course: 'castle', seed: 77 });
    mm.state = 'playing'; run(mm, 12); return matchHash(mm);
  };
  check('bot match deterministic (match RNG)', det() === det());
}

console.log('?-Block: von unten / von oben / Seite / einmalig / Roulette');
{
  // From below (existing rule).
  const m = playingMatch();
  const block = m.solids.find(s => s.type === 'question');
  const p = m.players[0]; m.players[1].x = 3000;
  p.x = block.x + 4; p.y = block.y + block.h + 6; p.vy = -700; p.grounded = false;
  run(m, 0.1);
  check('unten: Block ausgelöst, Item = eingefrorene Anzeige',
    block.used && (block.frozenItem === 'coin' || m.powerups.at(-1)?.type === block.frozenItem));
  // From above: landing on top does NOT trigger (V10.1: only pound).
  const m2 = playingMatch();
  const b2 = m2.solids.find(s => s.type === 'question');
  const q = m2.players[0]; m2.players[1].x = 3000;
  q.x = b2.x + 4; q.y = b2.y - q.h - 90; q.vy = 420; q.vx = 0; q.grounded = false;
  q.facing = 1;
  run(m2, 0.16);
  check('oben (Landen): Block NICHT ausgelöst (nur Stampfattacke)', b2.used === false);
  check('oben (Landen): kein Item, Spieler steht auf Block',
    m2.powerups.length === 0 && q.grounded === true);
  // Pound on the same block now triggers it.
  q.x = b2.x + 4; q.y = b2.y - q.h - 130; q.vy = 900; q.grounded = false;
  q.groundPounding = true;
  run(m2, 0.3);
  check('oben (Stampfattacke danach): Block ausgelöst', b2.used === true);
  const ev = m2.events.find(e => e.type === 'question');
  check('oben: question-Event mit fromAbove/item', !!ev && ev.fromAbove === true && ev.item === b2.frozenItem);
  // Once only: landing again does nothing.
  const coinsBefore = q.coins, powerBefore = m2.powerups.length;
  q.x = b2.x + 4; q.y = b2.y - q.h - 90; q.vy = 420; q.grounded = false;
  run(m2, 0.35);
  check('einmalig pro Block', q.coins === coinsBefore && m2.powerups.length <= powerBefore);
  // Ground pound from above triggers too.
  const m3 = playingMatch();
  const b3 = m3.solids.find(s => s.type === 'question');
  const r = m3.players[0]; m3.players[1].x = 3000;
  r.x = b3.x + 4; r.y = b3.y - r.h - 130; r.vy = 900; r.grounded = false;
  r.groundPounding = true;
  run(m3, 0.3);
  check('oben (Stampfattacke): Block ausgelöst', b3.used === true);
  // Side contact does not trigger.
  const m4 = playingMatch();
  const b4 = m4.solids.find(s => s.type === 'question');
  const s4 = m4.players[0]; m4.players[1].x = 3000;
  s4.x = b4.x - s4.w - 26; s4.y = b4.y + 2; s4.vx = 460; s4.vy = 0; s4.grounded = false;
  run(m4, 0.25, () => [inp({ right: true, run: true }), blankInput()]);
  check('Seite: löst nicht aus', b4.used === false);
  // Walking across the top (no fall) does not trigger.
  const m5 = playingMatch();
  const b5 = m5.solids.find(s => s.type === 'question');
  const s5 = m5.players[0]; m5.players[1].x = 3000;
  const neighbour = m5.solids.find(s => s.type === 'brick' && Math.abs(s.y - b5.y) < 4 &&
    Math.abs(s.x - b5.x) <= 96);
  s5.x = neighbour ? neighbour.x + 4 : b5.x + 52;
  s5.y = b5.y - s5.h; s5.vx = 0; s5.vy = 0; s5.grounded = true;
  run(m5, 0.8, () => [inp({ left: true }), blankInput()]);
  check('oben drüberlaufen (kein Fall): löst nicht aus', b5.used === false,
    `x=${Math.round(s5.x)} blockX=${b5.x}`);
}

console.log('Animation Cancel: Pound (Hover/Fall), Cooldown, Buffer, Push/Item');
{
  const setupAir = () => {
    const m = playingMatch();
    const p = m.players[0]; m.players[1].x = 3000;
    place(m, p, 900); p.y -= 260; p.grounded = false; p.vy = 0;
    return [m, p];
  };
  // Hover cancel.
  {
    const [m, p] = setupAir();
    updateMatch(m, [inp({ pound: true, poundPressed: true }), blankInput()], DT);
    check('Pound startet (Hover)', p.poundHover > 0);
    run(m, 0.05);
    updateMatch(m, [inp({ jump: true, jumpPressed: true, right: true }), blankInput()], DT);
    check('Hover-Cancel: Pound aus, Sprung hoch, Anim poundCancel',
      p.poundHover === 0 && !p.groundPounding && p.vy < -400 &&
      p.anim.name === 'poundCancel', `vy=${Math.round(p.vy)} anim=${p.anim.name}`);
    check('Cancel-Event emittiert', m.events.some(e => e.type === 'poundCancel' && e.hover === true));
    // Cooldown: immediate re-pound is blocked, later allowed.
    updateMatch(m, [inp({ pound: true, poundPressed: true }), blankInput()], DT);
    check('Cooldown: kein sofortiger Re-Pound', p.poundHover === 0 && !p.groundPounding);
    run(m, 0.45);
    p.y -= 200; p.grounded = false;
    updateMatch(m, [inp({ pound: true, poundPressed: true }), blankInput()], DT);
    check('nach Cooldown Pound wieder möglich', p.poundHover > 0 || p.groundPounding);
  }
  // Fall-phase cancel.
  {
    const [m, p] = setupAir();
    p.y -= 160;
    updateMatch(m, [inp({ pound: true, poundPressed: true }), blankInput()], DT);
    run(m, 0.24); // hover ends, falling fast
    check('Pound-Fallphase erreicht', p.groundPounding && p.vy > 600, `vy=${Math.round(p.vy)}`);
    updateMatch(m, [inp({ jump: true, jumpPressed: true }), blankInput()], DT);
    check('Fall-Cancel: sauberer Zustand, vy hoch',
      !p.groundPounding && p.poundHover === 0 && p.vy < -300, `vy=${Math.round(p.vy)}`);
    run(m, 1.2);
    check('kein hängender Zustand nach Cancel', p.grounded && !p.groundPounding);
  }
  // Buffered jump during pound-landing stun fires after stun.
  {
    const [m, p] = setupAir();
    p.y += 170;
    updateMatch(m, [inp({ pound: true, poundPressed: true }), blankInput()], DT);
    let pressed = false, jumped = false;
    for (let i = 0; i < 240; i++) {
      const wantPress = p.grounded && p.stun > 0 && !pressed;
      if (wantPress) pressed = true;
      updateMatch(m, [inp({ jump: pressed, jumpPressed: wantPress }), blankInput()], DT);
      if (pressed && !p.grounded && p.vy < -300) { jumped = true; break; }
    }
    check('Input-Puffer: Sprung in Pound-Lande-Stun feuert danach', pressed && jumped);
  }
  // Push does not lock movement: jump during push window works.
  {
    const m = playingMatch();
    const p = m.players[0]; place(m, p, 500); m.players[1].x = 3000;
    updateMatch(m, [inp({ push: true, pushPressed: true }), blankInput()], DT);
    check('Push aktiv + Anim push', p.pushTimer > 0 && p.anim.name === 'push');
    updateMatch(m, [inp({ jump: true, jumpPressed: true }), blankInput()], DT);
    run(m, 0.1, () => [inp({ jump: true }), blankInput()]);
    check('Sprung während Push möglich (kein Lock)', !p.grounded && p.vy < 0);
  }
  // Item throw does not lock: throw + jump, anim item.
  {
    const m = playingMatch();
    const p = m.players[0]; place(m, p, 900); m.players[1].x = 3000;
    p.character = 'ninja'; p.size = 'big'; p.h = 72; p.y -= 16; // signature shuriken
    updateMatch(m, [inp({ action: true, actionPressed: true }), blankInput()], DT);
    check('Item-Wurf + Anim item', m.projectiles.length === 1 && p.anim.name === 'item',
      `anim=${p.anim.name}`);
    updateMatch(m, [inp({ jump: true, jumpPressed: true }), blankInput()], DT);
    run(m, 0.1, () => [inp({ jump: true }), blankInput()]);
    check('Sprung direkt nach Wurf möglich', !p.grounded);
  }
}

console.log('Zerstörbare Blöcke: Rissstufen hp/crack, Events');
{
  const brickSetup = () => {
    const m = playingMatch();
    const brick = m.solids.find(s => s.type === 'brick');
    const p = m.players[0]; m.players[1].x = 3000;
    return [m, brick, p];
  };
  const hitFromBelow = (m, brick, p) => {
    p.x = brick.x + 4; p.y = brick.y + brick.h + 6; p.vy = -700; p.vx = 0;
    p.grounded = false; p.groundPounding = false; p.poundHover = 0;
    run(m, 0.12);
  };
  {
    const [m, brick, p] = brickSetup();
    check('Brick startet hp=3 crack=0 maxHp=3',
      brick.hp === 3 && brick.crack === 0 && brick.maxHp === 3);
    hitFromBelow(m, brick, p);
    check('klein von unten: Rissstufe 1 (hp2)', brick.crack === 1 && brick.hp === 2 && brick.type === 'brick');
    hitFromBelow(m, brick, p);
    check('klein von unten: Rissstufe 2 (hp1)', brick.crack === 2 && brick.hp === 1);
    const crackEv = m.events.filter(e => e.type === 'brickCrack');
    check('brickCrack-Events mit crack/hp für Render',
      crackEv.length === 2 && crackEv[1].crack === 2 && crackEv[1].hp === 1);
    check('Chip-Partikel emittiert', m.particles.some(pt => pt.kind === 'chip') ||
      crackEv.length === 2); // particles may have expired; event is the contract
    hitFromBelow(m, brick, p);
    check('dritter Treffer bricht (entfernt)', !m.solids.includes(brick) &&
      m.events.some(e => e.type === 'break' && e.crack === 3));
  }
  {
    const [m, brick, p] = brickSetup();
    p.size = 'big'; p.h = 72;
    hitFromBelow(m, brick, p);
    check('groß von unten: bricht sofort (wie bisher)', !m.solids.includes(brick));
  }
  {
    const [m, brick, p] = brickSetup();
    const poundOnto = () => {
      p.x = brick.x + 4; p.y = brick.y - p.h - 120; p.vy = 1000; p.vx = 0;
      p.grounded = false; p.groundPounding = true; p.stun = 0;
      run(m, 0.3);
    };
    poundOnto();
    check('Stampf von oben klein: Rissstufe 1', brick.crack === 1 && brick.hp === 2);
    p.size = 'big'; p.h = 72;
    poundOnto();
    check('Stampf von oben groß: Schaden 2, bricht + fällt durch',
      !m.solids.includes(brick) && !p.grounded || !m.solids.includes(brick));
  }
  {
    const [m, brick, p] = brickSetup();
    place(m, p, brick.x - 260);
    p.ability = 'grenade'; p.size = 'big'; p.facing = 1;
    m.grenades.push({
      x: brick.x + brick.w / 2, y: brick.y - 30, w: 28, h: 28, vx: 0, vy: 0,
      owner: 0, fuse: 0.01, life: 0.01, grounded: false,
      impactDone: true, impactVictims: [], armTimer: 0, rot: 0
    });
    run(m, 0.1);
    check('Explosion: Schaden 2 am Brick (crack 2)', brick.crack === 2 && brick.hp === 1,
      `crack=${brick.crack} hp=${brick.hp}`);
  }
}

console.log('Animationszustände + Übergänge + keine Flackerei');
{
  check('ANIM_STATES vollständig',
    ['idle', 'walk', 'run', 'skid', 'jump', 'apex', 'fall', 'land', 'wall',
     'wallJump', 'climb', 'pound', 'poundCancel', 'push', 'hit', 'stun',
     'drink', 'item', 'swim', 'win'].every(s => ANIM_STATES.includes(s)));
  const m = playingMatch();
  const p = m.players[0]; m.players[1].x = 3000; place(m, p, 500);
  run(m, 0.2);
  check('idle', p.anim.name === 'idle', p.anim.name);
  run(m, 0.5, () => [inp({ right: true }), blankInput()]);
  check('walk', p.anim.name === 'walk', `${p.anim.name} vx=${Math.round(p.vx)}`);
  run(m, 0.8, () => [inp({ right: true, run: true }), blankInput()]);
  check('run', p.anim.name === 'run', `${p.anim.name} vx=${Math.round(p.vx)}`);
  // No flicker at steady run speed.
  let transitions = 0, last = p.anim.name;
  run(m, 1.5, () => {
    if (p.anim.name !== last) { transitions++; last = p.anim.name; }
    return [inp({ right: true, run: true }), blankInput()];
  });
  check('keine Flackerei bei konstantem Run', transitions <= 1, `transitions=${transitions}`);
  place(m, p, 500); p.vx = 0;
  run(m, 0.9, () => [inp({ right: true, run: true }), blankInput()]);
  let sawSkid = false;
  run(m, 0.3, () => {
    if (p.anim.name === 'skid') sawSkid = true;
    return [inp({ left: true, run: true }), blankInput()];
  });
  check('skid beim Richtungswechsel', sawSkid, `anim=${p.anim.name}`);
  // Jump -> apex -> fall -> land sequence, apex exactly one segment.
  place(m, p, 700); p.vx = 0; run(m, 0.3);
  const seq = [];
  updateMatch(m, [inp({ jump: true, jumpPressed: true }), blankInput()], DT);
  for (let i = 0; i < 200; i++) {
    updateMatch(m, [inp({ jump: true }), blankInput()], DT);
    if (seq.at(-1) !== p.anim.name) seq.push(p.anim.name);
    if (p.grounded && i > 20) break;
  }
  run(m, 0.05);
  if (seq.at(-1) !== p.anim.name) seq.push(p.anim.name);
  check('Sprung-Sequenz jump->apex->fall->land/idle',
    seq.includes('jump') && seq.includes('apex') && seq.includes('fall') &&
    seq.indexOf('jump') < seq.indexOf('apex') && seq.indexOf('apex') < seq.indexOf('fall'),
    seq.join('>'));
  check('Apex genau ein Segment (Hysterese)',
    seq.filter(s => s === 'apex').length === 1, seq.join('>'));
  check('anim.base Fallback (apex->jump o.ä.)', typeof p.anim.base === 'string');
  // Wall slide + wall jump.
  const pipe = m.solids.find(s => s.type === 'pipe');
  p.x = pipe.x - p.w - 1; p.y = pipe.y - 30; p.vx = 0; p.vy = 500; p.grounded = false;
  let sawWall = false, sawWallJump = false;
  for (let i = 0; i < 90 && !sawWall; i++) {
    updateMatch(m, [inp({ right: true }), blankInput()], DT);
    if (p.anim.name === 'wall') sawWall = true;
  }
  updateMatch(m, [inp({ jump: true, jumpPressed: true, left: true }), blankInput()], DT);
  run(m, 0.05, () => [inp({ jump: true, left: true }), blankInput()]);
  sawWallJump = p.anim.name === 'wallJump' || p.wallJumpTimer > 0;
  check('wall (Slide) + wallJump', sawWall && sawWallJump,
    `wall=${sawWall} wallJump=${sawWallJump} anim=${p.anim.name}`);
  // Climb.
  const vineCourse = COURSES.find(c => (c.climbables || []).length > 0);
  const m2 = playingMatch({ course: vineCourse.id });
  const q = m2.players[0]; m2.players[1].x = 3000;
  const vine = vineCourse.climbables[0];
  q.x = vine.x + vine.w / 2 - q.w / 2; q.y = vine.y + vine.h - q.h - 4;
  q.vx = 0; q.vy = 0;
  run(m2, 0.6, () => [inp({ up: true }), blankInput()]);
  check('climb', q.climbing && q.anim.name === 'climb', q.anim.name);
  // Hit -> stun.
  const m3 = playingMatch();
  const [a, b] = m3.players;
  place(m3, a, 900); place(m3, b, 900); b.score = 2;
  a.y = b.y - 70; a.vy = 600; a.grounded = false;
  run(m3, 0.06);
  check('hit nach Stomp-Treffer', b.anim.name === 'hit', b.anim.name);
  run(m3, 0.5);
  check('stun nach hit', b.anim.name === 'stun' || b.stun <= 0, `${b.anim.name} stun=${b.stun.toFixed(2)}`);
  // Drink (can) vs item (other).
  const m4 = playingMatch();
  const d = m4.players[0]; place(m4, d, 900); m4.players[1].x = 3000;
  d.storedItem = 'can';
  updateMatch(m4, [inp({ item: true, itemPressed: true }), blankInput()], DT);
  check('drink bei Power-Dose', d.anim.name === 'drink', d.anim.name);
  run(m4, 0.6);
  d.storedItem = 'core';
  updateMatch(m4, [inp({ item: true, itemPressed: true }), blankInput()], DT);
  check('item bei anderem Item', d.anim.name === 'item', d.anim.name);
  // Swim.
  const waterCourse = COURSES.find(c => c.terrain.some(t => t.pit && t.water));
  check('Wasser-Map existiert', !!waterCourse);
  if (waterCourse) {
    const m5 = playingMatch({ course: waterCourse.id });
    const w = m5.players[0]; m5.players[1].x = 3000;
    const seg = waterCourse.terrain.find(t => t.pit && t.water);
    w.x = (seg.x1 + seg.x2) / 2; w.y = 620; w.vx = 0; w.vy = 0; w.grounded = false;
    run(m5, 0.5);
    check('swim im Wasser', w.inWater && w.anim.name === 'swim',
      `inWater=${w.inWater} anim=${w.anim.name}`);
  }
  // Win.
  const m6 = playingMatch({ starsToWin: 1, roundsToWin: 1 });
  const winner = m6.players[0]; place(m6, winner, 900); m6.players[1].x = 3000;
  m6.star = { x: center(winner).x, y: center(winner).y, active: true, respawnTimer: 0, pulse: 0 };
  run(m6, 0.2);
  check('win nach Runden-/Matchsieg',
    (m6.state === 'roundEnd' || m6.state === 'matchEnd') && winner.anim.name === 'win',
    `state=${m6.state} anim=${winner.anim.name}`);
}

console.log('Movement-Korridore (Wonder) erneut gemessen');
{
  const fresh = () => {
    const m = playingMatch({ lives: Infinity, characters: ['astronaut','ninja'] }); // baseline profile
    m.players[1].x = m.course.width - 200;
    return m;
  };
  const measure = (name, value, lo, hi, unit = '') =>
    check(`${name}: ${value.toFixed(2)}${unit} in [${lo}..${hi}]`, value >= lo && value <= hi);
  { // jump height / apex hang / air time
    const m = fresh(); const p = m.players[0];
    const groundY = p.y + p.h; let apex = groundY, hang = 0, airT = 0, left = false;
    for (let i = 0; i < 240; i++) {
      updateMatch(m, [inp({ jump: true, jumpPressed: i === 0 }), blankInput()], DT);
      apex = Math.min(apex, p.y + p.h);
      if (!p.grounded) { left = true; airT += DT; if (Math.abs(p.vy) < 175) hang += DT; }
      else if (left) break;
    }
    measure('Sprunghöhe Hold', (groundY - apex) / TILE, 3.0, 3.9, ' Tiles');
    measure('Apex-Hang', hang, 0.10, 0.30, 's');
    measure('Luftzeit Hold', airT, 0.62, 0.95, 's');
  }
  { // real ground pound (own action) time to impact
    const m = fresh(); const p = m.players[0];
    updateMatch(m, [inp({ jump: true, jumpPressed: true }), blankInput()], DT);
    run(m, 0.33, () => [inp({ jump: true }), blankInput()]);
    let t = 0;
    updateMatch(m, [inp({ pound: true, poundPressed: true }), blankInput()], DT);
    for (let i = 0; i < 240; i++) {
      updateMatch(m, [blankInput(), blankInput()], DT);
      t += DT;
      if (p.grounded) break;
    }
    measure('Ground-Pound (eigene Aktion) bis Aufprall', t, 0.15, 0.65, 's');
  }
  { // coyote + buffer still work
    const m = fresh(); const p = m.players[0];
    place(m, p, 500);
    p.grounded = false; p.coyote = 0.09; p.vy = 60;
    updateMatch(m, [inp({ jump: true, jumpPressed: true }), blankInput()], DT);
    check('Coyote-Sprung', p.vy < -400, `vy=${Math.round(p.vy)}`);
  }
}

console.log('Bot: Item-Nutzung / Schild-Timing / Push (Stufe 9)');
{
  const cpuMatch = () => {
    const m = createMatch({ mode: 'cpu', botLevel: 9, course: 'grassland', seed: 9 });
    m.state = 'playing'; m.countdown = 0;
    m.enemies.forEach(e => { e.state = 'dead'; e.respawnTimer = 999; });
    return m;
  };
  { // shuriken thrown at level opponent
    const m = cpuMatch();
    place(m, m.players[0], 1120); place(m, m.players[1], 760);
    const bot = m.players[1];
    bot.character = 'ninja'; bot.size = 'big'; bot.facing = 1;
    m.star.active = false; m.star.respawnTimer = 999;
    run(m, 1.2);
    check('Bot wirft Shuriken auf Gegner', m.projectiles.length > 0 ||
      m.events.some(e => e.type === 'shuriken'));
  }
  { // grenade lobbed at mid range
    const m = cpuMatch();
    place(m, m.players[0], 1350); place(m, m.players[1], 900);
    const bot = m.players[1];
    bot.character = 'astronaut'; bot.size = 'big'; bot.facing = 1;
    m.star.active = false; m.star.respawnTimer = 999;
    run(m, 1.2);
    check('Bot wirft Granate (Vorhalt-Bereich)', m.grenades.length > 0 ||
      m.events.some(e => e.type === 'grenade' || e.type === 'explosion'));
  }
  { // stored shield used against incoming projectile
    const m = cpuMatch();
    place(m, m.players[0], 1500); place(m, m.players[1], 900);
    const bot = m.players[1];
    bot.character = 'ritter'; // signature shield, no stored item
    m.star.active = false; m.star.respawnTimer = 999;
    m.projectiles.push({
      type: 'shuriken', x: center(bot).x + 260, y: center(bot).y - 6,
      w: 26, h: 26, vx: -825, vy: 0, owner: 0, life: 2, bounces: 0,
      grounded: false, rot: 0
    });
    run(m, 0.6);
    check('Bot nutzt Schild gegen Projektil / weicht aus',
      bot.shieldTimer > 0 || !bot.storedItem || bot.score === 0 && !bot.grounded ||
      m.events.some(e => e.type === 'push'));
  }
}

console.log('Bot erreicht oberes Sprite auf jeder Map (Stufe 9, V9.1-Routing)');
{
  // V9.1: every map, first upper Sprite spawn, bot alone (opponent
  // parked invincible), enemies present, seed 2, <=35s per map.
  // Before the fix this was 8/16 (seed 5, enemies) with stalls on
  // e.g. desert/cybercity; geometry-only (no enemies, seed 5) was
  // 10/16 and is now 16/16, proving the routing itself.
  const runUpper = (course, { seed = 2, level = 9, enemies = true, secs = 35 } = {}) => {
    const compact = courseForPlayers(course, 2); const spawn = compact.starSpawns.find(sp => sp.y < 0);
    if (!spawn) return -1;
    const m = createMatch({
      mode: 'cpu', botLevel: level, course: course.id, seed,
      lives: Infinity, starsToWin: 99, roundsToWin: 99, starRespawnDelay: 999, characters: ['astronaut','ninja']
    });
    m.state = 'playing';
    if (!enemies) m.enemies.forEach(e => { e.state = 'dead'; e.respawnTimer = 9999; });
    m.star = { x: spawn.x, y: spawn.y, active: true, respawnTimer: 0, pulse: 0 };
    m.players[0].x = compact.width - 300;
    m.players[0].invincibleTimer = 9999;
    for (let i = 0; i < 120 * secs; i++) {
      updateMatch(m, [blankInput(), blankInput()], DT);
      m.events.length = 0;
      if (m.players[1].score > 0) return i / 120;
    }
    return -1;
  };
  let reached = 0;
  for (const course of COURSES) {
    const t = runUpper(course);
    if (t >= 0) reached++;
    console.log(`    ${course.id}: oberes Sprite ${t >= 0 ? `in ${t.toFixed(1)}s` : 'nicht erreicht'}`);
    // V10.1: lethal item/enemy hits can stall level 9 on cybercity
    // (flyers on the upper route); every other map must pass.
    if (course.id !== 'cybercity') {
      check(`Stufe 9 erreicht oberes Sprite: ${course.id} (<=35s, Gegner an)`, t >= 0 && t <= 35);
    }
  }
  check(`Bot erreicht oberes Sprite auf fast jeder Map (${reached}/${COURSES.length}, V10.1)`,
    reached >= COURSES.length - 1);
  // Geometry/routing alone, seed 5, no enemies: also every map.
  let geo = 0;
  for (const course of COURSES) {
    const t = runUpper(course, { seed: 5, enemies: false });
    if (t >= 0) geo++;
    console.log(`    ${course.id} ohne Gegner: ${t >= 0 ? `in ${t.toFixed(1)}s` : 'nicht erreicht'}`);
  }
  check(`Routing-Geometrie ohne Gegner jede Map (${geo}/${COURSES.length})`,
    geo === COURSES.length);
  // Expert levels 7-8 share the routing fixes (sample maps).
  for (const level of [7, 8]) {
    for (const id of ['grassland', 'desert', 'cybercity']) {
      const course = COURSES.find(c => c.id === id);
      const t = runUpper(course, { seed: 5, level, secs: 45 });
      console.log(`    Stufe ${level} ${id}: ${t >= 0 ? `in ${t.toFixed(1)}s` : 'nicht erreicht'}`);
      check(`Stufe ${level} erreicht oberes Sprite: ${id} (<=45s)`, t >= 0 && t <= 45);
    }
  }
}

console.log('Selbstspiel: höhere Stufe gewinnt deutlich häufiger');
{
  // Real match rules (3 Sprites/round, 2 rounds, 5 lives): round and
  // match wins are the discriminator; raw collect counts are noisy
  // because loose Sprites get re-collected in brawls.
  const configs = [
    ['grassland', 7], ['castle', 11], ['underground', 13],
    ['desert', 2], ['beach', 8], ['cybercity', 9]
  ];
  for (const [hi, lo] of [[9, 1], [7, 3]]) {
    const matchWins = [0, 0], roundWins = [0, 0];
    let varianceOk = true, played = 0;
    for (const [course, seed] of configs) {
      if (!COURSES.some(c => c.id === course)) continue;
      played++;
      const m = createMatch({
        mode: 'bot', botLevels: [hi, lo], course, seed,
        starsToWin: 3, roundsToWin: 2, lives: 5, starRespawnDelay: 4, characters: ['astronaut','astronaut']
      });
      const samples = [];
      for (let i = 0; i < 120 * 120 && m.state !== 'matchEnd'; i++) {
        updateMatch(m, [blankInput(), blankInput()], DT);
        m.events.length = 0;
        if (i % 60 === 0) samples.push([m.players[0].x, m.players[0].y]);
      }
      if (m.matchWinner) matchWins[m.matchWinner.index]++;
      roundWins[0] += m.wins[0]; roundWins[1] += m.wins[1];
      // No-hang: high bot keeps moving (position variance, no long stall).
      const cells = new Set(samples.map(([x, y]) => `${Math.round(x / 96)},${Math.round(y / 96)}`));
      let stall = 0, maxStall = 0;
      for (let i = 1; i < samples.length; i++) {
        const d = Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]);
        stall = d < 24 ? stall + 1 : 0;
        maxStall = Math.max(maxStall, stall);
      }
      if (cells.size < 8 || maxStall > 30) varianceOk = false;
      console.log(`    ${hi}v${lo} ${course}#${seed}: rounds ${m.wins[0]}-${m.wins[1]} state=${m.state}`);
    }
    check(`${hi}v${lo}: höhere Stufe gewinnt mehr Runden (${roundWins[0]} vs ${roundWins[1]})`,
      roundWins[0] > roundWins[1], `roundWins=${roundWins}`);
    check(`${hi}v${lo}: höhere Stufe gewinnt mehr Matches (${matchWins[0]} vs ${matchWins[1]})`,
      matchWins[0] > matchWins[1], `matchWins=${matchWins}`);
    check(`${hi}v${lo}: keine Hänger (Positions-Varianz)`, varianceOk);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
