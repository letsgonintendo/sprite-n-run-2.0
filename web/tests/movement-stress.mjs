// V6 movement stress test: measures the Wonder-feel target corridors and
// fuzzes random inputs on every map. Run: node tests/movement-stress.mjs
import { createMatch, updateMatch, blankInput, terrainHeightAt } from '../src/game.js';
import { COURSES } from '../src/courses.js';
import { TILE } from '../src/config.js';

const DT = 1 / 120;
let passed = 0, failed = 0;
const rows = [];
function measure(name, value, unit, lo, hi) {
  const ok = value >= lo && value <= hi;
  rows.push({ name, value, unit, lo, hi, ok });
  if (ok) passed++; else failed++;
}
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}
function fresh(course = 'grassland') {
  const m = createMatch({ mode: 'local', course, lives: Infinity, characters: ['astronaut','ninja'] }); // baseline profile
  m.state = 'playing'; m.countdown = 0;
  m.enemies = []; // isolate movement
  m.players[1].x = m.course.width - 200;
  return m;
}
function step(m, input) { updateMatch(m, [input, blankInput()], DT); }
function inp(o = {}) { return Object.assign(blankInput(), o); }

// --- Jump metrics (hold) ---
{
  const m = fresh(); const p = m.players[0];
  const groundY = p.y + p.h; let apex = groundY, apexT = 0, hang = 0, airT = 0, left = false;
  for (let i = 0; i < 240; i++) {
    step(m, inp({ jump: true, jumpPressed: i === 0 }));
    apex = Math.min(apex, p.y + p.h);
    if (!p.grounded) { left = true; airT += DT; if (Math.abs(p.vy) < 175) hang += DT; if (p.vy >= 0 && apexT === 0) apexT = airT; }
    else if (left) break;
  }
  measure('Sprunghöhe (Hold)', (groundY - apex) / TILE, 'Tiles', 3.0, 3.9);
  measure('Zeit bis Apex', apexT, 's', 0.30, 0.54); // V17 mehr Gewicht/Hangzeit
  measure('Apex-Hang (|vy|<175)', hang, 's', 0.10, 0.30);
  measure('Luftzeit gesamt (Hold)', airT, 's', 0.62, 0.95);
}
// --- Tap vs Hold ---
{
  const heights = [];
  for (const holdFrames of [8, 240]) {
    const m = fresh(); const p = m.players[0];
    const groundY = p.y + p.h; let apex = groundY;
    for (let i = 0; i < 240; i++) {
      step(m, inp({ jump: i < holdFrames, jumpPressed: i === 0 }));
      apex = Math.min(apex, p.y + p.h);
    }
    heights.push((groundY - apex) / TILE);
  }
  measure('Sprunghöhe (Tap)', heights[0], 'Tiles', 0.8, 2.2);
  measure('Tap/Hold-Verhältnis', heights[0] / heights[1], 'x', 0.30, 0.72);
}
// --- Run acceleration + distance ---
{
  const m = fresh(); const p = m.players[0];
  let t90 = 0; const x0 = p.x;
  for (let i = 0; i < 240 && t90 === 0; i++) {
    step(m, inp({ right: true, run: true }));
    if (p.vx >= 458 * 0.9) t90 = (i + 1) * DT;
  }
  measure('Beschleunigung 0→90% Run-Speed', t90, 's', 0.08, 0.30);
  measure('Anlaufstrecke bis 90%', (p.x - x0) / TILE, 'Tiles', 0.3, 2.0);
}
// --- Skid distance ---
{
  const m = fresh(); const p = m.players[0];
  p.x = 200; p.y = terrainHeightAt(m.course, 220) - p.h; p.vx = 458; p.grounded = true;
  const x0 = p.x; let skidT = 0;
  for (let i = 0; i < 240; i++) {
    step(m, inp({ left: true, run: true }));
    if (p.vx <= 0) { skidT = (i + 1) * DT; break; }
  }
  measure('Skid-Zeit bis Stillstand', skidT, 's', 0.05, 0.22);
  measure('Skid-Distanz', Math.abs(p.x - x0) / TILE, 'Tiles', 0.2, 1.2);
}
// --- Air reversal ---
{
  const m = fresh(); const p = m.players[0];
  p.x = 200; p.y = terrainHeightAt(m.course, 220) - p.h; p.vx = 458; p.grounded = true;
  step(m, inp({ right: true, run: true, jump: true, jumpPressed: true }));
  let t = 0;
  for (let i = 0; i < 120; i++) {
    step(m, inp({ left: true, run: true, jump: true }));
    if (p.vx <= -200) { t = (i + 1) * DT; break; }
  }
  measure('Luft-Umkehr +Run→−200px/s', t, 's', 0.08, 0.32);
}
// --- Jump distance at run speed ---
{
  const m = fresh(); const p = m.players[0];
  p.x = 120; p.y = terrainHeightAt(m.course, 140) - p.h; p.vx = 458; p.grounded = true;
  const x0 = p.x; let landed = false;
  for (let i = 0; i < 300; i++) {
    step(m, inp({ right: true, run: true, jump: true, jumpPressed: i === 0 }));
    if (i > 5 && p.grounded) { landed = true; break; }
  }
  measure('Sprungweite bei Run-Speed', landed ? (p.x - x0) / TILE : 0, 'Tiles', 4.5, 8.5);
}
// --- Triple jump chain speed ---
{
  const m = fresh(); const p = m.players[0];
  let maxVx = 0, jumps = 0;
  for (let i = 0; i < 120 * 6; i++) {
    const wantJump = p.grounded && p.vx > 300;
    if (wantJump) jumps++;
    step(m, inp({ right: true, run: true, jump: true, jumpPressed: wantJump }));
    maxVx = Math.max(maxVx, p.vx);
    if (jumps >= 3 && p.grounded && i > 60) break;
  }
  measure('Triple-Chain Max-Speed', maxVx, 'px/s', 470, 600);
}
// --- Ground pound time ---
{
  const m = fresh(); const p = m.players[0];
  step(m, inp({ jump: true, jumpPressed: true }));
  for (let i = 0; i < 40; i++) step(m, inp({ jump: true }));
  let t = 0;
  for (let i = 0; i < 240; i++) {
    step(m, inp({ down: true, actionPressed: i === 0, action: true }));
    if (i > 3 && p.grounded) { t = (i + 1) * DT; break; }
  }
  measure('Ground-Pound bis Aufprall', t, 's', 0.15, 0.65);
}
// --- Wall slide speed ---
{
  const m = fresh('fortress'); const p = m.players[0];
  const pipeSolid = m.solids.find(s => s.type === 'pipe') || m.solids[0];
  p.x = pipeSolid.x - p.w - 1; p.y = pipeSolid.y - 40; p.vx = 0; p.vy = 600; p.grounded = false;
  let slideVy = 0;
  for (let i = 0; i < 90; i++) {
    step(m, inp({ right: true }));
    if (p.wallSliding) slideVy = Math.max(slideVy, p.vy);
  }
  measure('Wall-Slide Sinkgeschwindigkeit', slideVy, 'px/s', 60, 220);
}

console.log('\nMovement-Zielwerte (Wonder-Korridore):');
for (const r of rows) {
  console.log(`  ${r.ok ? 'ok  ' : 'FAIL'} ${r.name}: ${r.value.toFixed(2)} ${r.unit} (Ziel ${r.lo}–${r.hi})`);
}

// --- Fuzz: random inputs, all maps, invariants ---
console.log('\nFuzz-Stresstest (Zufalls-Eingaben, alle Maps):');
let seed = 1234567;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
COURSES.forEach((course, ci) => {
  // Fixed seed per map: the fuzz must be reproducible (a random seed
  // made rare clipping flakes impossible to replay/debug).
  const m = createMatch({ mode: 'cpu', course: course.id, lives: Infinity,
    seed: 4242 + ci });
  m.state = 'playing'; m.countdown = 0;
  let bad = '';
  const FRAMES = 120 * 25;
  for (let i = 0; i < FRAMES && !bad; i++) {
    const a = blankInput();
    if (i % 7 === 0) {
      a.left = rnd() < 0.3; a.right = !a.left && rnd() < 0.8;
      a.run = rnd() < 0.8; a.down = rnd() < 0.15;
      a.jump = rnd() < 0.5; a.jumpPressed = a.jump && rnd() < 0.5;
      a.action = rnd() < 0.2; a.actionPressed = a.action && rnd() < 0.5;
      a.item = rnd() < 0.05; a.itemPressed = a.item;
      m._fuzz = a;
    }
    updateMatch(m, [m._fuzz || a, blankInput()], DT);
    if (m.state !== 'playing') { m.state = 'playing'; m.countdown = 0; }
    for (const p of m.players) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.vx) || !Number.isFinite(p.vy)) bad = 'NaN';
      else if (p.y > 900) bad = `durchgefallen y=${p.y.toFixed(0)}`;
      else if (p.x < -80 || p.x > course.width + 80) bad = `aus Welt x=${p.x.toFixed(0)}`;
      // not embedded deep inside a solid
      else {
        for (const s of m.solids) {
          const ox = Math.min(p.x + p.w, s.x + s.w) - Math.max(p.x, s.x);
          const oy = Math.min(p.y + p.h, s.y + s.h) - Math.max(p.y, s.y);
          if (ox > 14 && oy > 14) { bad = `in Solid ${s.type} ox=${ox.toFixed(0)} oy=${oy.toFixed(0)}`; break; }
        }
      }
      if (bad) break;
    }
    for (const e of m.enemies) {
      if (!Number.isFinite(e.x) || !Number.isFinite(e.y)) { bad = `Gegner NaN ${e.type}`; break; }
      if (e.type !== 'ghost' && e.state !== 'dead' && e.y > 900) { bad = `Gegner durchgefallen ${e.type}`; break; }
    }
    for (const pu of m.powerups) {
      if (!Number.isFinite(pu.x) || !Number.isFinite(pu.y)) { bad = 'Item NaN'; break; }
    }
  }
  check(`${course.id}: ${FRAMES} Frames ohne Clipping/NaN/Durchfallen`, !bad, bad);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
