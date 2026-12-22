// V11 Teil A: 4-Spieler-Simulation (game.js).
// playerCount 2..4, botLevels pro Slot (null = Mensch), paarweise
// Interaktionen, Ausscheiden/Zuschauer, itemRules p3/p4, Determinismus,
// 2P-Regression. Run: node tests/v11-sim.mjs
import {
  createMatch, updateMatch, blankInput, center, terrainHeightAt,
  matchHash, itemPoolFor, roulettePool, botLevelFor, isBotPlayer,
  alivePlayers, nearestOpponent, PLAYER_COLORS, PLAYER_LABELS
} from '../src/game.js';
import { COURSES } from '../src/courses.js';

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}
const DT = 1 / 120;
function run(match, seconds, inputFn = () => []) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) updateMatch(match, inputFn(i * DT, i), DT);
}
function playing4(options = {}) {
  const match = createMatch({
    playerCount: 4, mode: 'local', course: 'grassland', seed: 42,
    starsToWin: 99, roundsToWin: 99, lives: 5, ...options
  });
  match.state = 'playing'; match.countdown = 0;
  match.enemies.forEach(e => { e.state = 'dead'; e.respawnTimer = 999; });
  match.star.active = false; match.star.respawnTimer = 999;
  match.events.length = 0;
  return match;
}
function place(match, p, x) {
  p.x = x; p.y = terrainHeightAt(match.course, x + 22) - p.h;
  p.vx = 0; p.vy = 0; p.grounded = true; p.invulnTimer = 0;
}
const inp = o => Object.assign(blankInput(), o);
const blanks = n => Array.from({ length: n }, () => blankInput());

console.log('PLAYER_COLORS / PLAYER_LABELS');
{
  check('4 Farben, alle verschieden', PLAYER_COLORS.length === 4 &&
    new Set(PLAYER_COLORS).size === 4, PLAYER_COLORS.join(','));
  check('Labels P1..P4', PLAYER_LABELS.join(',') === 'P1,P2,P3,P4');
}

console.log('4P-Match erzeugen: Spieler, wins, Charaktere, Spawns');
{
  const m = createMatch({ playerCount: 4, mode: 'local', course: 'grassland', seed: 1 });
  check('players.length = 4, wins.length = 4',
    m.players.length === 4 && m.wins.length === 4 && m.wins.every(w => w === 0));
  check('options.playerCount = 4, match.playerCount = 4',
    m.options.playerCount === 4 && m.playerCount === 4);
  check('Default-Roster P1..P4',
    m.options.characters.join(',') === 'leon,mori,eduard,astronaut',
    m.options.characters.join(','));
  check('Spieler tragen Index/Farbe/Label/Spawn',
    m.players.every((p, i) => p.index === i && p.color === PLAYER_COLORS[i] &&
      p.label === PLAYER_LABELS[i] && p.spawnX === m.spawns[i] && !p.eliminated));
  check('P1/P2-Spawns = Kurs-Spawns (2P unveraendert)',
    m.spawns[0] === m.course.spawns[0] && m.spawns[1] === m.course.spawns[1]);
  const custom = createMatch({ playerCount: 4, seed: 1,
    characters: ['cyberpunk', 'ritter', 'magierin', 'samurai'] });
  check('4 eigene Charaktere uebernommen',
    custom.players.map(p => p.character).join(',') === 'cyberpunk,ritter,magierin,samurai');
  const partial = createMatch({ playerCount: 4, seed: 1, characters: ['ninja'] });
  check('fehlende Charaktere = Default-Roster',
    partial.options.characters.join(',') === 'ninja,mori,eduard,astronaut',
    partial.options.characters.join(','));
  check('playerCount geklemmt (99->4, 1->2, NaN->2, 3->3)',
    createMatch({ playerCount: 99, seed: 1 }).players.length === 4 &&
    createMatch({ playerCount: 1, seed: 1 }).players.length === 2 &&
    createMatch({ playerCount: NaN, seed: 1 }).players.length === 2 &&
    createMatch({ playerCount: 3, seed: 1 }).players.length === 3 &&
    createMatch({ playerCount: 3, seed: 1 }).wins.length === 3);
}
{
  // Spawns auf allen Maps: sicherer Boden, nicht ueberlappend, verteilt.
  let allOk = true, detail = '';
  for (const course of COURSES) {
    const m = createMatch({ playerCount: 4, mode: 'local', course: course.id, seed: 1 });
    for (let i = 0; i < 4; i++) {
      const p = m.players[i];
      const ground = terrainHeightAt(course, p.x + 22);
      if (!Number.isFinite(ground) || Math.abs(p.y + p.h - ground) > 0.01) {
        allOk = false; detail = `${course.id} P${i + 1} Boden ${ground}`;
      }
      for (let j = i + 1; j < 4; j++) {
        let d = Math.abs(m.spawns[i] - m.spawns[j]);
        d = Math.min(d, course.width - d);
        if (d < 384) { allOk = false; detail = `${course.id} Abstand P${i + 1}/P${j + 1} ${Math.round(d)}`; }
      }
    }
  }
  check('alle 16 Maps: 4 Spawns auf sicherem Boden, >=384px Abstand', allOk, detail);
}

console.log('botLevels pro Slot / Modus-Defaults');
{
  const m = createMatch({ playerCount: 4, mode: 'local', seed: 1,
    botLevels: [null, 3, undefined, 10] });
  check('botLevels [null,3,undefined,10] normalisiert',
    JSON.stringify(m.options.botLevels) === '[null,3,null,10]',
    JSON.stringify(m.options.botLevels));
  check('isBotPlayer: null/undefined = Mensch, Zahl = CPU',
    m.players.map(p => isBotPlayer(m, p)).join(',') === 'false,true,false,true');
  check('botLevelFor pro Slot',
    m.players.map(p => botLevelFor(m, p)).join(',') === ',3,,10');
  check('botLevels geklemmt (0->1, 99->10)',
    JSON.stringify(createMatch({ playerCount: 4, seed: 1, botLevels: [0, 99, 5, 5] })
      .options.botLevels) === '[1,10,5,5]');
  const cpu = createMatch({ playerCount: 4, mode: 'cpu', botLevel: 6, seed: 1 });
  check("mode 'cpu' ohne botLevels: nur P2 CPU (Stufe botLevel)",
    cpu.players.map(p => isBotPlayer(cpu, p)).join(',') === 'false,true,false,false' &&
    botLevelFor(cpu, cpu.players[1]) === 6);
  const bot = createMatch({ playerCount: 4, mode: 'bot', seed: 1 });
  check("mode 'bot' ohne botLevels: alle CPU",
    bot.players.every(p => isBotPlayer(bot, p)));
  const localBot = createMatch({ playerCount: 4, mode: 'local', seed: 1,
    botLevels: [5, null, null, null] });
  check('explizites botLevels schlaegt Modus (P1 CPU in local)',
    localBot.players.map(p => isBotPlayer(localBot, p)).join(',') === 'true,false,false,false');
}

console.log('4 Bots 60s simulieren (kein Crash/NaN)');
{
  const m = createMatch({ playerCount: 4, mode: 'bot', course: 'grassland',
    seed: 7, botLevels: [1, 4, 7, 10], starsToWin: 99, roundsToWin: 99, lives: 99 });
  m.state = 'playing'; m.countdown = 0;
  const startX = m.players.map(p => p.x);
  const moved = new Set();
  let finite = true, inBounds = true;
  for (let sec = 0; sec < 60; sec++) {
    run(m, 1, () => []);
    m.events.length = 0; // Shell drainiert Events; hier nur Speicher schonen
    for (const p of m.players) {
      if (![p.x, p.y, p.vx, p.vy, p.score, p.lives].every(Number.isFinite)) finite = false;
      if (p.x < 0 || p.x >= m.course.width || p.y < -1100 || p.y > 900) inBounds = false;
      let d = Math.abs(p.x - startX[p.index]);
      d = Math.min(d, m.course.width - d);
      if (d > 200) moved.add(p.index);
    }
  }
  check('60s 4 Bots: alle Werte endlich', finite);
  check('60s 4 Bots: Positionen im Rahmen', inBounds,
    m.players.map(p => `${Math.round(p.x)},${Math.round(p.y)}`).join(' '));
  check('60s 4 Bots: mindestens 3 Bots haben sich bewegt', moved.size >= 3,
    `moved=${[...moved]}`);
  check('60s 4 Bots: Runde laeuft noch, niemand eliminiert',
    m.state === 'playing' && alivePlayers(m).length === 4,
    `state=${m.state} scores=${m.players.map(p => p.score)} lives=${m.players.map(p => p.lives)}`);
}

console.log('Determinismus gleicher Seed (4P)');
{
  const det = () => {
    const m = createMatch({ playerCount: 4, mode: 'bot', course: 'castle',
      seed: 123, botLevels: [9, 3, 6, 1] });
    m.state = 'playing';
    run(m, 15, () => []);
    return matchHash(m) + '|' + m.players.map(p => `${Math.round(p.x)},${Math.round(p.y)},${p.score},${p.lives}`).join(';');
  };
  check('gleicher Seed + gleiche botLevels = identischer Verlauf', det() === det());
}

console.log('Stomp P3 auf P4 stiehlt Sprite (nur Kopf)');
{
  const m = playing4();
  const [, , p3, p4] = m.players;
  place(m, p4, 1200); p4.score = 2;
  place(m, p3, 1200);
  p3.y = p4.y - p3.h + 5; p3.vy = 600; p3.grounded = false;
  run(m, 0.12, () => blanks(4));
  check('P4 verliert genau 1 Sprite', p4.score === 1, `score=${p4.score}`);
  check('loser Sprite fliegt (owner = P4)', m.looseStars.length >= 1 &&
    m.looseStars[0].owner === 3, `loose=${m.looseStars.length}`);
  check('Stomp-Event P3 -> P4', m.events.some(e =>
    e.type === 'stomp' && e.player === 2 && e.victim === 3));
  // Seitenkontakt ist KEIN Stomp: beide verlieren 1 Sprite (Kontaktregel).
  const m2 = playing4();
  const a = m2.players[2], b = m2.players[3];
  place(m2, b, 1200); b.score = 2;
  place(m2, a, 1228); a.score = 2; a.y = b.y;
  run(m2, 0.12, () => blanks(4));
  check('Seitenkontakt P3/P4: beide -1 Sprite, kein Stomp-Event',
    a.score === 1 && b.score === 1 &&
    !m2.events.some(e => e.type === 'stomp'),
    `a=${a.score} b=${b.score}`);
}

console.log('Schubs / Shockwave / Kern / Panzer paarweise (P3/P4)');
{
  const m = playing4();
  const p3 = m.players[2], p4 = m.players[3];
  place(m, p3, 1200); p3.facing = 1;
  place(m, p4, 1260);
  const startX = p4.x;
  run(m, 0.25, (t, i) => [blankInput(), blankInput(),
    i === 0 ? inp({ push: true, pushPressed: true }) : blankInput(), blankInput()]);
  check('Schubs P3 schiebt P4 weg', p4.x > startX + 10, `dx=${Math.round(p4.x - startX)}`);
}
{
  const m = playing4();
  const p3 = m.players[2], p4 = m.players[3];
  place(m, p4, 1300); p4.score = 2;
  place(m, p3, 1200);
  p3.y -= 30; p3.vy = 1000; p3.grounded = false; p3.groundPounding = true;
  run(m, 0.3, () => blanks(4));
  check('Ground-Pound-Shockwave trifft P4 (-1 Sprite)', p4.score === 1,
    `score=${p4.score}`);
}
{
  const m = playing4();
  const p3 = m.players[2], p4 = m.players[3];
  place(m, p4, 1200); p4.score = 2; p4.lives = 3;
  place(m, p3, 1228); p3.y = p4.y; p3.invincibleTimer = 5;
  run(m, 0.15, () => blanks(4));
  check('Kern-Kontakt P3 toetet kleinen P4 (Leben + Sprite weg)',
    p4.lives === 2 && p4.score === 1, `lives=${p4.lives} score=${p4.score}`);
}
{
  const m = playing4();
  const p4 = m.players[3];
  place(m, p4, 1200); p4.score = 2; p4.lives = 3;
  const e = m.enemies[0];
  Object.assign(e, { type: 'turtle', state: 'shellSlide', dir: 1, vx: 420, vy: 0,
    x: p4.x - 130, y: p4.y + p4.h - e.h, grounded: true, frozenTimer: 0, respawnTimer: 0 });
  run(m, 0.6, () => blanks(4));
  check('Rutschender Panzer toetet kleinen P4', p4.lives === 2 && p4.score === 1,
    `lives=${p4.lives} score=${p4.score}`);
}

console.log('Item-Hit toetet kleinen P4 (V10.1-Regel, 4P)');
{
  const m = playing4();
  const p4 = m.players[3];
  place(m, p4, 1200); p4.score = 2; p4.lives = 3; p4.size = 'small'; p4.ability = null;
  m.projectiles.push({ type: 'shuriken', x: center(p4).x - 60, y: center(p4).y,
    w: 26, h: 26, vx: 620, vy: 0, owner: 0, life: 2, bounces: 2, grounded: false });
  run(m, 0.4, () => blanks(4));
  check('Shuriken (P1) auf kleinen P4: Leben + Sprite weg, Respawn',
    p4.lives === 2 && p4.score === 1 && !p4.eliminated,
    `lives=${p4.lives} score=${p4.score}`);
  check('projectileHit-Event mit victim P4', m.events.some(e =>
    e.type === 'projectileHit' && e.player === 0));
}

console.log('Loser Sprite von P4 einsammelbar');
{
  const m = playing4();
  const p4 = m.players[3];
  place(m, p4, 1200);
  const c = center(p4);
  m.looseStars.push({ x: c.x, y: c.y, vx: 0, vy: 0, w: 36, h: 36, grounded: true,
    life: 14, collectDelay: 0, owner: 0, pulse: 0,
    startX: c.x, startY: c.y, targetX: c.x, targetY: c.y,
    flightTimer: 0, flightDuration: 1 });
  run(m, 0.1, () => blanks(4));
  check('P4 sammelt losen Sprite ein', p4.score === 1 && m.lastStarCollector === 3,
    `score=${p4.score}`);
}

console.log('Ausscheiden bei 0 Leben + Runden-Sieger als Letzter');
{
  const m = playing4({ lives: 1 });
  const killSmall = victim => {
    place(m, victim, 1200);
    victim.size = 'small'; victim.ability = null; victim.invulnTimer = 0;
    victim.shieldTimer = 0; victim.invincibleTimer = 0;
    m.projectiles.push({ type: 'shuriken', x: center(victim).x - 60,
      y: center(victim).y, w: 26, h: 26, vx: 620, vy: 0, owner: 0,
      life: 2, bounces: 2, grounded: false });
    run(m, 0.4, () => blanks(4));
  };
  const [p1, p2, p3, p4] = m.players;
  p4.score = 2;
  killSmall(p4);
  check('P4 bei 0 Leben eliminiert, Runde laeuft weiter (3 leben)',
    p4.eliminated && p4.lives === 0 && m.state === 'playing' &&
    alivePlayers(m).length === 3,
    `state=${m.state} alive=${alivePlayers(m).length}`);
  check('eliminated-Event fuer P4', m.events.some(e =>
    e.type === 'eliminated' && e.player === 3));
  check('Zuschauer parkt am eigenen Spawn', p4.x === p4.spawnX,
    `x=${Math.round(p4.x)} spawn=${p4.spawnX}`);
  // Zuschauer: Input bewegt nicht, Collects/Hits prallen ab.
  const parkedX = p4.x, parkedScore = p4.score;
  const c = center(p4);
  m.looseStars.push({ x: c.x, y: c.y, vx: 0, vy: 0, w: 36, h: 36, grounded: true,
    life: 14, collectDelay: 0, owner: 0, pulse: 0,
    startX: c.x, startY: c.y, targetX: c.x, targetY: c.y,
    flightTimer: 0, flightDuration: 1 });
  run(m, 1, () => [blankInput(), blankInput(), blankInput(),
    inp({ right: true, run: true, jumpPressed: true })]);
  check('Zuschauer bewegt sich nicht und sammelt nichts',
    p4.x === parkedX && p4.score === parkedScore,
    `x=${Math.round(p4.x)} score=${p4.score}`);
  m.looseStars.length = 0;
  check('Bot-Gegnerwahl ignoriert Eliminierte',
    nearestOpponent(m, p1) !== p4 && !nearestOpponent(m, p1).eliminated);
  killSmall(p3);
  check('P3 eliminiert, noch 2 leben, Runde laeuft',
    p3.eliminated && m.state === 'playing' && alivePlayers(m).length === 2);
  killSmall(p2);
  check('P2 eliminiert -> P1 Runden-Sieger (Letzter am Leben)',
    p2.eliminated && m.state === 'roundEnd' && m.roundWinner === p1 &&
    m.wins.join(',') === '1,0,0,0',
    `state=${m.state} wins=${m.wins}`);
}

console.log('Runden-/Match-Sieger bei 4P (Sprite-Ziel)');
{
  const m = playing4({ starsToWin: 2, roundsToWin: 2 });
  const collectWinningStar = () => {
    const p3 = m.players[2];
    place(m, p3, 1200);
    p3.score = 1;
    const c = center(p3);
    m.star = { x: c.x, y: c.y, active: true, respawnTimer: 0, pulse: 0 };
    run(m, 0.1, () => blanks(4));
    return p3;
  };
  const p3 = collectWinningStar();
  check('P3 erreicht Sprite-Ziel -> Runden-Sieger, wins[2]=1',
    m.state === 'roundEnd' && m.roundWinner === p3 && m.wins.join(',') === '0,0,1,0',
    `state=${m.state} wins=${m.wins}`);
  run(m, 3.2, () => blanks(4)); // roundEnd -> Runde 2 (Countdown)
  check('Runde 2 startet mit 4 frischen Spielern',
    m.round === 2 && m.players.length === 4 &&
    m.players.every(p => !p.eliminated && p.score === 0),
    `round=${m.round} state=${m.state}`);
  m.state = 'playing'; m.countdown = 0;
  m.enemies.forEach(e => { e.state = 'dead'; e.respawnTimer = 999; });
  const p3b = collectWinningStar();
  check('P3 gewinnt Runde 2 -> wins[2]=2', m.wins.join(',') === '0,0,2,0',
    `wins=${m.wins}`);
  run(m, 3.2, () => blanks(4));
  check('Match-Sieger P3 bei roundsToWin=2',
    m.state === 'matchEnd' && m.matchWinner === p3b,
    `state=${m.state}`);
}

console.log('Gleichstand: gleichzeitiger Collect -> niedrigster Index');
{
  const m = playing4({ starsToWin: 1, roundsToWin: 1 });
  const p2 = m.players[1], p4 = m.players[3];
  place(m, p2, 1200); place(m, p4, 1200);
  p2.invulnTimer = 5; p4.invulnTimer = 5; // kein Kontakt-Hit, nur Collect-Rennen
  const c = center(p2);
  m.looseStars.push({ x: c.x, y: c.y, vx: 0, vy: 0, w: 36, h: 36, grounded: true,
    life: 14, collectDelay: 0, owner: 0, pulse: 0,
    startX: c.x, startY: c.y, targetX: c.x, targetY: c.y,
    flightTimer: 0, flightDuration: 1 });
  run(m, 0.1, () => blanks(4));
  check('P2 (Index 1) gewinnt vor P4 (Index 3), P4 bekommt nichts',
    m.roundWinner === p2 && m.wins.join(',') === '0,1,0,0' &&
    p4.score === 0 && m.lastStarCollector === 1,
    `wins=${m.wins} p4score=${p4.score}`);
}

console.log("itemRules 'p3'/'p4' (alte Werte unveraendert)");
{
  const m = createMatch({ playerCount: 4, mode: 'local', seed: 1, characters:['magierin','detektiv','astronaut','ninja'],
    itemRules: { grenade: 'p3', shuriken: 'p4', can: 'off', frost: 'p1', smoke: 'p2' } });
  const pools = [0, 1, 2, 3].map(i => itemPoolFor(m, i));
  check("grenade 'p3' nur fuer P3",
    pools.map(pool => pool.includes('grenade')).join(',') === 'false,false,true,false');
  check("shuriken 'p4' nur fuer P4",
    pools.map(pool => pool.includes('shuriken')).join(',') === 'false,false,false,true');
  check("can 'off' fuer niemanden, frost 'p1' nur P1, smoke 'p2' nur P2",
    pools.every(pool => !pool.includes('can')) &&
    pools.map(pool => pool.includes('frost')).join(',') === 'true,false,false,false' &&
    pools.map(pool => pool.includes('smoke')).join(',') === 'false,true,false,false');
  check("'both' (Default) fuer alle, Roulette-Pool ohne 'off'",
    pools.every(pool => pool.includes('coin')) &&
    !roulettePool(m).includes('can') && roulettePool(m).includes('grenade'));
}

console.log('Inputs: fehlende Eintraege = blankInput');
{
  const m = playing4();
  let okInputs = true;
  try {
    run(m, 0.5, () => undefined);
    run(m, 0.5, () => [inp({ right: true, run: true })]);
    run(m, 0.5, () => blanks(4));
  } catch (err) { okInputs = false; console.log('   ', err.message); }
  check('updateMatch ohne/kurzem inputs-Array crasht nicht', okInputs &&
    m.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
}

console.log('2P-Regression (Default)');
{
  const m = createMatch({ mode: 'cpu', course: 'grassland', seed: 42 });
  check('Default playerCount=2, 2 Spieler, wins [0,0]',
    m.options.playerCount === 2 && m.players.length === 2 &&
    m.wins.join(',') === '0,0');
  check('Default-Charaktere leon/mori, botLevels null',
    m.options.characters.join(',') === 'leon,mori' &&
    m.options.botLevels === null);
  check('Spawns = Kurs-Spawns, P1 facing rechts, P2 links',
    m.spawns[0] === m.course.spawns[0] && m.spawns[1] === m.course.spawns[1] &&
    m.players[0].facing === 1 && m.players[1].facing === -1);
  check("mode 'cpu': P1 Mensch, P2 CPU",
    !isBotPlayer(m, m.players[0]) && isBotPlayer(m, m.players[1]));
  const det = () => {
    const mm = createMatch({ mode: 'bot', botLevels: [9, 3], course: 'castle', seed: 77 });
    mm.state = 'playing';
    run(mm, 10, () => blanks(2));
    return matchHash(mm);
  };
  check('2P Bot-Match deterministisch', det() === det());
  const local = createMatch({ mode: 'local', course: 'grassland', seed: 42 });
  local.state = 'playing';
  run(local, 2, () => [inp({ right: true, run: true }), blankInput()]);
  check('2P Local laeuft, Positionen endlich',
    local.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
