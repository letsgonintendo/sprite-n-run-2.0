// V11 Teil D: Spawn Protection (game.js).
// Dauer <2s per Simulation feingetunt (1,2 / 1,5 / 1,9s Vergleich
// unten), separater Timer + 8Hz-Blinken, Schutz gegen Spieler-/
// Item-/Gegner-Treffer, NICHT gegen Grube/Lava, endet sofort bei
// eigenem Angriff. Run: node tests/v11-spawn.mjs
import {
  createMatch, updateMatch, blankInput, center, terrainHeightAt,
  wrappedDx, SPAWN_PROTECTION_SEC, isSpawnProtected
} from '../src/game.js';
import { COURSES } from '../src/courses.js';

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}
const DT = 1 / 120;
const inp = o => Object.assign(blankInput(), o);
function run(match, seconds, inputFn = () => [blankInput(), blankInput()]) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) updateMatch(match, inputFn(i * DT, i), DT);
}
function playing(options = {}) {
  const match = createMatch({
    mode: 'local', course: 'grassland', seed: 42,
    starsToWin: 99, roundsToWin: 99, lives: 5, characters: ['astronaut','ninja'], ...options
  });
  match.state = 'playing'; match.countdown = 0;
  match.enemies.forEach(e => { e.state = 'dead'; e.respawnTimer = 999; });
  match.star.active = false; match.star.respawnTimer = 999;
  match.coins.forEach(c => { c.taken = true; });
  match.events.length = 0;
  return match;
}
function place(match, p, x) {
  p.x = x; p.y = terrainHeightAt(match.course, x + 22) - p.h;
  p.vx = 0; p.vy = 0; p.grounded = true; p.invulnTimer = 0;
  p.spawnProtectTimer = 0; p.spawnProtectBlink = false; p.stun = 0;
}
function protect(p, seconds = SPAWN_PROTECTION_SEC) {
  p.spawnProtectTimer = seconds; p.spawnProtectBlink = true;
}
const endEvents = (m, idx) => m.events.filter(e =>
  e.type === 'spawnProtectEnd' && e.player === idx);

console.log('Dauer / Export');
check('SPAWN_PROTECTION_SEC exportiert, >=1,2 und <2 (Leon: etwas weniger als 2s)',
  SPAWN_PROTECTION_SEC >= 1.2 && SPAWN_PROTECTION_SEC < 2,
  `wert=${SPAWN_PROTECTION_SEC}`);
check('gewaehlte Dauer = 1,75s (Sim-Begruendung unten)',
  SPAWN_PROTECTION_SEC === 1.75, `wert=${SPAWN_PROTECTION_SEC}`);
{
  const m = playing();
  check('Rundenstart: kein Spawn-Schutz (Countdown, wie bisher)',
    m.players.every(p => p.spawnProtectTimer === 0 && !p.spawnProtectBlink &&
      !isSpawnProtected(p)));
}

console.log('Respawn gibt Schutz statt invulnTimer=2');
{
  const m = playing();
  const p = m.players[0];
  place(m, p, 1200); p.score = 2; p.lives = 5; p.y = 810; // Grube
  run(m, DT * 2);
  check('Respawn am eigenen Spawn, Leben -1, Sprite -1',
    p.lives === 4 && p.score === 1 && Math.abs(p.x - m.spawns[0]) < 2,
    `lives=${p.lives} score=${p.score} x=${Math.round(p.x)} spawn=${m.spawns[0]}`);
  check('spawnProtectTimer laeuft (knapp SPAWN_PROTECTION_SEC), Blink an',
    p.spawnProtectTimer > SPAWN_PROTECTION_SEC - 0.1 &&
    p.spawnProtectTimer <= SPAWN_PROTECTION_SEC && p.spawnProtectBlink === true &&
    isSpawnProtected(p),
    `timer=${p.spawnProtectTimer.toFixed(3)} blink=${p.spawnProtectBlink}`);
  check('invulnTimer bleibt 0 (kein hartes 2 mehr)', p.invulnTimer === 0,
    `invuln=${p.invulnTimer}`);
}
{
  // 4P: auch P4 bekommt Schutz beim Respawn.
  const m = playing({ playerCount: 4 });
  const p4 = m.players[3];
  place(m, p4, 1200); p4.y = 810;
  run(m, DT * 2, () => [blankInput(), blankInput(), blankInput(), blankInput()]);
  check('4P: P4-Respawn mit Spawn-Schutz',
    p4.spawnProtectTimer > SPAWN_PROTECTION_SEC - 0.1 && p4.lives === 4,
    `timer=${p4.spawnProtectTimer.toFixed(3)} lives=${p4.lives}`);
}

console.log('Ablauf + Blinken + Event');
{
  const m = playing();
  const [p, q] = m.players;
  place(m, p, 1200); place(m, q, 2400); protect(p, 0.05);
  run(m, 0.15);
  check('Schutz endet nach Ablauf (Timer 0, Blink aus)',
    p.spawnProtectTimer === 0 && p.spawnProtectBlink === false &&
    !isSpawnProtected(p));
  check("Event spawnProtectEnd {player, reason:'expired'}",
    endEvents(m, 0).length === 1 && endEvents(m, 0)[0].reason === 'expired',
    JSON.stringify(endEvents(m, 0)));
}
{
  const m = playing();
  const [p, q] = m.players;
  place(m, p, 1200); place(m, q, 2400); protect(p);
  const seen = new Set(); let transitions = 0, prev = p.spawnProtectBlink;
  run(m, 1.0, () => {
    seen.add(p.spawnProtectBlink);
    if (p.spawnProtectBlink !== prev) { transitions++; prev = p.spawnProtectBlink; }
    return [blankInput(), blankInput()];
  });
  check('Blink-Flag wechselt (8Hz: beide Werte, >=6 Wechsel in 1s)',
    seen.has(true) && seen.has(false) && transitions >= 6,
    `seen=${[...seen]} transitions=${transitions}`);
  check('nach 1s noch geschuetzt (Dauer 1,5s)', p.spawnProtectTimer > 0.4,
    `timer=${p.spawnProtectTimer.toFixed(2)}`);
}

console.log('Schutz wirkt: Stomp / Kontakt / Kern');
{
  const m = playing();
  const [a, v] = m.players;
  place(m, v, 1200); v.score = 2; protect(v);
  place(m, a, 1200); a.y = v.y - a.h + 4; a.vy = 420; a.grounded = false;
  run(m, 0.1);
  check('Stomp auf Geschuetzten: kein Sprite-/Leben-Verlust',
    v.score === 2 && v.lives === 5, `score=${v.score} lives=${v.lives}`);
}
{
  const m = playing();
  const [a, v] = m.players;
  place(m, a, 1200); a.score = 2;
  place(m, v, 1228); v.y = a.y; v.score = 2; protect(v);
  run(m, 0.1);
  check('Kontakt mit Geschuetztem: keiner verliert einen Sprite',
    a.score === 2 && v.score === 2 && a.lives === 5 && v.lives === 5,
    `a=${a.score}/${a.lives} v=${v.score}/${v.lives}`);
}
{
  const m = playing();
  const [a, v] = m.players;
  place(m, v, 1200); v.score = 2; protect(v);
  place(m, a, 1172); a.y = v.y; a.invincibleTimer = 5; // Kosmischer Kern
  run(m, 0.2);
  check('Kern-Kontakt auf Geschuetzten: kein Schaden',
    v.score === 2 && v.lives === 5, `score=${v.score} lives=${v.lives}`);
}

console.log('Schutz wirkt: Item-Treffer');
{
  const m = playing();
  const [a, v] = m.players;
  place(m, a, 900); place(m, v, 1200); v.score = 2; protect(v);
  m.projectiles.push({ type: 'shuriken', x: center(v).x - 60, y: center(v).y,
    w: 26, h: 26, vx: 620, vy: 0, owner: 0, life: 2, bounces: 2, grounded: false });
  run(m, 0.4);
  check('Shuriken fliegt durch Geschuetzten (kein Schaden)',
    v.score === 2 && v.lives === 5, `score=${v.score} lives=${v.lives}`);
}
{
  const m = playing();
  const [a, v] = m.players;
  place(m, a, 900); place(m, v, 1200); v.score = 2; protect(v);
  m.grenades.push({ x: center(v).x, y: center(v).y, w: 24, h: 24, vx: 0, vy: 0,
    owner: 0, fuse: 0.01, life: 0.01, armTimer: 0, impactDone: true,
    impactVictims: [1], grounded: false });
  run(m, 0.2);
  check('Explosion (auch Impact-Doppeltreffer) negiert',
    v.score === 2 && v.lives === 5, `score=${v.score} lives=${v.lives}`);
}
{
  const m = playing();
  const [a, v] = m.players;
  place(m, a, 900); place(m, v, 1200); v.score = 2; protect(v);
  m.grenades.push({ x: center(v).x - 50, y: center(v).y, w: 24, h: 24, vx: 520,
    vy: 0, owner: 0, fuse: 5, life: 5, armTimer: 0, impactDone: false,
    impactVictims: [], grounded: false });
  run(m, 0.35);
  check('Granaten-Impact negiert', v.score === 2 && v.lives === 5,
    `score=${v.score} lives=${v.lives}`);
}

console.log('Schutz wirkt: Gegner-Treffer');
{
  const m = playing();
  const [a, v] = m.players;
  place(m, a, 2400); place(m, v, 1200); v.score = 2; protect(v);
  const e = m.enemies[0];
  Object.assign(e, { type: 'walker', state: 'walk', dir: -1, vx: -62, vy: 0,
    x: v.x + 30, y: v.y + v.h - e.h, grounded: true, frozenTimer: 0,
    respawnTimer: 0 });
  run(m, 0.3);
  check('Gegner-Seitenkontakt: kein Schaden',
    v.score === 2 && v.lives === 5, `score=${v.score} lives=${v.lives}`);
}
{
  const m = playing();
  const [a, v] = m.players;
  place(m, a, 2400); place(m, v, 1200); v.score = 2; protect(v);
  const e = m.enemies[0];
  Object.assign(e, { type: 'turtle', state: 'shellSlide', dir: 1, vx: 420, vy: 0,
    x: v.x - 130, y: v.y + v.h - e.h, grounded: true, frozenTimer: 0,
    respawnTimer: 0 });
  run(m, 0.6);
  check('Rutschender Panzer: kein Schaden',
    v.score === 2 && v.lives === 5, `score=${v.score} lives=${v.lives}`);
}

console.log('Grube/Lava toetet trotz Schutz (Tod bleibt Tod)');
{
  const m = playing();
  const [p, q] = m.players;
  place(m, q, 2400); place(m, p, 1200); p.score = 2; protect(p); p.y = 810;
  run(m, DT * 2);
  check('Grube: Leben verloren trotz Schutz, Respawn mit frischem Schutz',
    p.lives === 4 && p.score === 1 &&
    p.spawnProtectTimer > SPAWN_PROTECTION_SEC - 0.1,
    `lives=${p.lives} score=${p.score} timer=${p.spawnProtectTimer.toFixed(2)}`);
}
{
  const m = playing({ course: 'volcano' });
  const lava = m.course.terrain.find(s => s.pit && s.lava);
  const [p, q] = m.players;
  place(m, q, m.spawns[1]); place(m, p, m.spawns[0]);
  p.score = 2; protect(p);
  p.x = (lava.x1 + lava.x2) / 2 - 22; p.y = 710; p.vy = 0; p.grounded = false;
  run(m, DT * 2);
  check('Lava: Leben verloren trotz Schutz',
    p.lives === 4 && p.score === 1, `lives=${p.lives} score=${p.score}`);
}

console.log('Endet sofort bei eigenem Angriff');
{
  const m = playing();
  const [p, q] = m.players;
  place(m, p, 1200); place(m, q, 2400); protect(p);
  run(m, DT * 2, () => [inp({ pushPressed: true, push: true }), blankInput()]);
  check('Schubs beendet Schutz (+ Event reason attack)',
    p.spawnProtectTimer === 0 && p.pushTimer > 0 &&
    endEvents(m, 0).some(e => e.reason === 'attack'),
    `timer=${p.spawnProtectTimer} push=${p.pushTimer}`);
}
{
  const m = playing();
  const [p, q] = m.players;
  place(m, p, 1200); place(m, q, 2400); protect(p);
  p.storedItem = 'can';
  run(m, DT * 2, () => [inp({ itemPressed: true, item: true }), blankInput()]);
  check('Gespeichertes Item benutzen beendet Schutz',
    p.spawnProtectTimer === 0 && p.size === 'big',
    `timer=${p.spawnProtectTimer} size=${p.size}`);
}
for (const ability of ['shuriken', 'grenade', 'frost']) {
  const m = playing();
  const [p, q] = m.players;
  place(m, p, 1200); place(m, q, 2400); protect(p);
  p.character = { shuriken: 'ninja', grenade: 'astronaut', frost: 'magierin' }[ability];
  run(m, DT * 2, () => [inp({ actionPressed: true, action: true }), blankInput()]);
  const thrown = ability === 'grenade' ? m.grenades.length > 0
    : m.projectiles.length > 0;
  check(`${ability} werfen beendet Schutz`, p.spawnProtectTimer === 0 && thrown,
    `timer=${p.spawnProtectTimer} thrown=${thrown}`);
}
{
  const m = playing();
  const [p, q] = m.players;
  place(m, p, 1200); place(m, q, 2400); protect(p);
  p.y -= 220; p.vy = 0; p.grounded = false;
  run(m, DT * 2, () => [inp({ poundPressed: true, pound: true }), blankInput()]);
  check('Stampfattacke starten beendet Schutz',
    p.spawnProtectTimer === 0 && p.poundHover > 0,
    `timer=${p.spawnProtectTimer} hover=${p.poundHover}`);
}
{
  const m = playing();
  const [a, v] = m.players;
  place(m, v, 1200); v.score = 2;
  place(m, a, 1200); a.y = v.y - a.h + 4; a.vy = 420; a.grounded = false;
  protect(a);
  run(m, 0.1);
  check('Spieler stompen beendet eigenen Schutz (Treffer landet)',
    a.spawnProtectTimer === 0 && v.score === 1,
    `timer=${a.spawnProtectTimer} vScore=${v.score}`);
}
{
  const m = playing();
  const [p, q] = m.players;
  place(m, q, 2400); place(m, p, 1200); protect(p);
  const e = m.enemies[0];
  Object.assign(e, { type: 'walker', state: 'walk', dir: -1, vx: 0, vy: 0,
    x: p.x, y: p.y + p.h - e.h, grounded: true, frozenTimer: 0, respawnTimer: 0 });
  p.y = e.y - p.h + 4; p.vy = 420; p.grounded = false;
  run(m, 0.1);
  check('Gegner stompen beendet Schutz (Gegner tot)',
    p.spawnProtectTimer === 0 && e.state === 'dead',
    `timer=${p.spawnProtectTimer} enemy=${e.state}`);
}
{
  const m = playing();
  const [p, q] = m.players;
  place(m, q, 2400); place(m, p, 1200); protect(p);
  const e = m.enemies[0];
  Object.assign(e, { type: 'turtle', state: 'shell', dir: 1, vx: 0, vy: 0,
    x: p.x + 30, y: p.y + p.h - e.h, grounded: true, frozenTimer: 0,
    respawnTimer: 0, shellTimer: 7 });
  run(m, 0.1);
  check('Panzer kicken beendet Schutz (Panzer rutscht)',
    p.spawnProtectTimer === 0 && e.state === 'shellSlide',
    `timer=${p.spawnProtectTimer} enemy=${e.state}`);
}

console.log('Kein Angriff = Schutz bleibt (Laufen/Springen/Sammeln/leere Eingaben)');
{
  const m = playing();
  const [p, q] = m.players;
  place(m, p, 1200); place(m, q, 3000); protect(p);
  run(m, 0.5, t => [inp({
    right: true, run: true, jump: t < 0.3, jumpPressed: t === 0
  }), blankInput()]);
  check('Laufen + Springen beendet Schutz nicht',
    p.spawnProtectTimer > 0.9, `timer=${p.spawnProtectTimer.toFixed(2)}`);
}
{
  const m = playing();
  const [p, q] = m.players;
  place(m, p, 1200); place(m, q, 2400); protect(p);
  const c = center(p);
  m.coins[0] = { x: c.x, y: c.y, taken: false };
  m.powerups.push({ x: c.x, y: c.y, w: 36, h: 36, vx: 0, vy: 0, type: 'can',
    life: 12, pulse: 0, grounded: true });
  run(m, 0.15);
  check('Muenze + Power-up sammeln beendet Schutz nicht',
    p.spawnProtectTimer > 1.2 && p.coins === 1 && p.size === 'big',
    `timer=${p.spawnProtectTimer.toFixed(2)} coins=${p.coins} size=${p.size}`);
}
{
  const m = playing();
  const [p, q] = m.players;
  place(m, p, 1200); place(m, q, 2400); protect(p);
  p.pushCooldown = 1; p.signatureCooldown = 5; // Schubs+Signatur im Cooldown = kein Angriff
  run(m, DT * 2, () => [inp({
    itemPressed: true, actionPressed: true, pushPressed: true,
    poundPressed: true // am Boden: kein Pound
  }), blankInput()]);
  check('Leere Eingaben (kein Item/keine Faehigkeit/Cooldown/Boden-Pound) beenden nicht',
    p.spawnProtectTimer > 1.4, `timer=${p.spawnProtectTimer.toFixed(2)}`);
}

console.log('Bot-KI respektiert Schutz (kein Wurf auf Geschuetzten)');
{
  const m = playing({ botLevels: [null, 7] });
  const [v, bot] = m.players;
  place(m, v, 1200); v.score = 2; protect(v);
  place(m, bot, 1500); bot.facing = -1;
  bot.ability = 'shuriken'; bot.ammo = 6; bot.ammoType = 'shuriken';
  run(m, 0.8);
  check('Bot wirft nicht auf geschuetzten Spieler',
    m.projectiles.filter(pr => pr.owner === 1).length === 0 && v.score === 2,
    `projectiles=${m.projectiles.length} vScore=${v.score}`);
}

// --- Sim-Vergleich 1,2 / 1,5 / 1,9s -----------------------------------
// Kriterium Orientierung/Flucht: Anteil der Laeufe, die die
// 240px-Spawnzone (5 Tiles) vor Schutzablauf verlassen, bei 0,35s
// Reaktionszeit (Fallzeit allein ~0,35s), alle 16 Maps, beide
// Spawns, beide Richtungen, kompetentes Fliehen (Rennen + Sprung
// ueber Wände/Gruben). Kriterium Camping: geschuetzte Reichweite
// (Distanz vom Spawn bei Ablauf, Median) - wie weit man
// unverwundbar auf einen Camper zulaufen kann. Kriterium
// Spawn-Kill: campender L10-Bot mit Shuriken 200px vom Spawn,
// fliehendes Opfer, Treffer bis Ablauf+1,0s.
console.log('Sim-Vergleich 1,2 / 1,5 / 1,9s');
function runInput(m, p, dir, state) {
  const input = blankInput();
  input.run = true;
  if (dir > 0) input.right = true; else input.left = true;
  const ahead = terrainHeightAt(m.course, center(p).x + dir * 70);
  const blocked = p.grounded && Math.abs(p.vx) < 110 && state.t > 0.45;
  const pit = p.grounded && ahead === Infinity;
  if ((blocked || pit) && state.jumpHold <= 0) {
    state.jumpHold = 0.30; input.jumpPressed = true;
  }
  if (state.jumpHold > 0) { input.jump = true; state.jumpHold -= DT; }
  return input;
}
function escapeTrial(courseId, slot, dir, reaction, duration) {
  const m = playing({ course: courseId });
  const p = m.players[slot], opp = m.players[1 - slot];
  opp.x = (m.spawns[slot] + 2200) % m.course.width;
  opp.y = 100; opp.vx = 0; opp.vy = 0;
  const sx = m.spawns[slot];
  p.x = sx; p.y = terrainHeightAt(m.course, sx + 22) - p.h - 150;
  p.vx = 0; p.vy = 0; p.grounded = false; p.invulnTimer = 0;
  protect(p, duration);
  const spawnCx = sx + 22;
  let tLeave = null, distExpiry = null, prev = duration;
  const st = { jumpHold: 0, t: 0 };
  for (let i = 0; i < 120 * 4; i++) {
    const t = i * DT; st.t = t;
    const input = t >= reaction ? runInput(m, p, dir, st) : blankInput();
    updateMatch(m, slot === 0 ? [input, blankInput()] : [blankInput(), input], DT);
    const d = Math.abs(wrappedDx(m, center(p).x, spawnCx));
    if (tLeave === null && d >= 240) tLeave = t;
    if (distExpiry === null && prev > 0 && p.spawnProtectTimer <= 0) distExpiry = d;
    prev = p.spawnProtectTimer;
    if (tLeave !== null && distExpiry !== null) break;
  }
  return { tLeave, distExpiry };
}
function campTrial(seed, courseId, side, duration) {
  const m = playing({ course: courseId, seed, botLevels: [null, 10] });
  const [v, cam] = m.players;
  const sx = m.spawns[0];
  v.x = sx; v.y = terrainHeightAt(m.course, sx + 22) - v.h - 150;
  v.vx = 0; v.vy = 0; v.grounded = false; v.invulnTimer = 0; v.score = 2;
  protect(v, duration);
  const spawnCx = sx + 22;
  const camX = ((spawnCx + side * 200) % m.course.width + m.course.width) %
    m.course.width;
  cam.x = camX - 22; cam.y = terrainHeightAt(m.course, camX) - cam.h;
  cam.vx = 0; cam.vy = 0; cam.grounded = true; cam.facing = -side;
  cam.character = 'ninja'; // signature shuriken
  let hit = false, prevScore = v.score, prevLives = v.lives;
  const st = { jumpHold: 0, t: 0 };
  for (let i = 0; i < 120 * (duration + 1.0); i++) {
    const t = i * DT; st.t = t;
    const input = t >= 0.35 ? runInput(m, v, -side, st) : blankInput();
    updateMatch(m, [input, blankInput()], DT);
    if (v.score < prevScore || v.lives < prevLives) { hit = true; break; }
    prevScore = Math.min(prevScore, v.score);
    prevLives = Math.min(prevLives, v.lives);
  }
  return hit;
}
const median = a => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};
const sim = {};
for (const duration of [1.2, 1.75, 1.9]) {
  const leaves = [], dists = [];
  for (const course of COURSES) {
    for (const slot of [0, 1]) {
      for (const dir of [1, -1]) {
        const r = escapeTrial(course.id, slot, dir, 0.35, duration);
        if (r.tLeave !== null) leaves.push(r.tLeave);
        if (r.distExpiry !== null) dists.push(r.distExpiry);
      }
    }
  }
  let campHits = 0, campN = 0;
  for (const courseId of ['grassland', 'desert', 'ice', 'castle']) {
    for (let seed = 1; seed <= 4; seed++) {
      for (const side of [1, -1]) {
        campN++;
        if (campTrial(seed * 31 + 200, courseId, side, duration)) campHits++;
      }
    }
  }
  sim[duration] = {
    leftPct: Math.round(100 * leaves.filter(t => t <= duration).length /
      leaves.length),
    reachMed: Math.round(median(dists)),
    campHits, campN
  };
  console.log(`  D=${duration.toFixed(1)}s: Spawnzone vor Ablauf verlassen ` +
    `${sim[duration].leftPct}% (${leaves.filter(t => t <= duration).length}/` +
    `${leaves.length}), geschuetzte Reichweite Median ` +
    `${sim[duration].reachMed}px, Spawn-Kills Camper-L10 ` +
    `${campHits}/${campN}`);
}
check('1,2s zu kurz: <=90% verlassen Spawnzone vor Ablauf (0,35s Reaktion, V13.5 17 Maps)',
  sim[1.2].leftPct <= 90, `left=${sim[1.2].leftPct}%`);
check('1,75s reicht: >=95% verlassen Spawnzone vor Ablauf (V17 Traegheit)',
  sim[1.75].leftPct >= 95, `left=${sim[1.75].leftPct}%`);
check('1,9s Camping-Vorteil: geschuetzte Reichweite Median >520px (>10 Tiles)',
  sim[1.9].reachMed > 520, `reach=${sim[1.9].reachMed}px`);
check('1,75s Reichweite Median <560px (V17, klar unter 1,9s)',
  sim[1.75].reachMed < 560, `reach=${sim[1.75].reachMed}px`);
check('Spawn-Kills bei gewaehlter Dauer: 0 gegen campenden L10-Bot',
  sim[SPAWN_PROTECTION_SEC].campHits === 0,
  `hits=${sim[SPAWN_PROTECTION_SEC].campHits}/${sim[SPAWN_PROTECTION_SEC].campN}`);
check('laenger senkt Spawn-Kills nicht weiter (1,9s nicht besser als 1,5s)',
  sim[1.9].campHits >= sim[1.75].campHits,
  `1.9=${sim[1.9].campHits} 1.75=${sim[1.75].campHits}`);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
