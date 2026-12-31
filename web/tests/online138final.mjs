// online-159 letzte Runde: Stun-/Bound-Anim-State,
// Portal-Loop-Abstand, Sound-Stufen canland/Enemy-
// Telegraph, Bot Clash-Gedaechtnis, Debug Mindmap/Bericht.
import assert from 'node:assert'; import fs from 'node:fs';
import crypto from 'node:crypto'; import path from 'node:path';
import { makePlayer, makeState, step, botInput, animStateFor,
  animProgressFor, portalPairsForMap } from '../src/basic.js';
import { MAPS } from '../src/maps.js';
import { sfxPriorityFor } from '../src/music.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const root = path.resolve(path.dirname(
  new URL(import.meta.url).pathname), '../..');

// --- Animation: eingewickelt/gestunnt = dizzy, kein Idle ---
for (const f of [{ heldBy: 0 }, { clashStunT: 0.05 },
    { canStunT: 0.1 }, { throwStunT: 0.2 },
    { screwStunT: 0.3 }]) {
  const p = { ...makePlayer(0, 100), grounded: true,
    vx: 0, vy: 0, ...f };
  ok(animStateFor(p) === 'dizzy',
    'Stun-State dizzy: ' + Object.keys(f)[0]);
  ok(animProgressFor(p) === 0.5,
    'Stun haelt Struggle-Pose: ' + Object.keys(f)[0]);
}
{
  const p = { ...makePlayer(0, 100), shieldBreakT: 1.5 };
  ok(animStateFor(p) === 'dizzy' &&
     Math.abs(animProgressFor(p) - 0.25) < 1e-9,
     'Schildbruch-Progress weiter Timer');
  const q = { ...makePlayer(0, 100), grounded: true,
    vx: 0, vy: 0 };
  ok(animStateFor(q) === 'idle', 'ohne Stun weiter idle');
}

// --- Sound: Signal/Telegraph ueber Whiff/Bewegung ---
ok(sfxPriorityFor('canland') === 3, 'canland Signal');
for (const k of ['enemyattack', 'enemyghost', 'enemyflap'])
  ok(sfxPriorityFor(k) === 3, k + ' Telegraph-Stufe');
ok(sfxPriorityFor('land') === 1 &&
   sfxPriorityFor('enemyjump') === 1 &&
   sfxPriorityFor('enemyhit') === 6,
   'land/enemyjump/enemyhit unveraendert');

// --- Maps: Portale auch ueber den Loop getrennt ---
for (const m of MAPS) {
  const pairs = portalPairsForMap(m, 5);
  ok(pairs.length === 5, m.id + ' 5 Portal-Paare');
  const pts = pairs.flatMap(p => [p.a, p.b]);
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++) {
      const dx = Math.min(Math.abs(pts[i].tx - pts[j].tx),
        m.width - Math.abs(pts[i].tx - pts[j].tx));
      ok(!(dx < 2 && Math.abs(pts[i].ty - pts[j].ty) < 4),
        m.id + ' keine Wrap-Nachbar-Portale');
    }
}

// --- Bot: Clash-Gedaechtnis bricht Uppercut-Clash-Loop ---
{
  const s = makeState('cpu', { map: 'night', seed: 777,
    enemyCount: 0, portalPairCount: 0, botLevels: [10, 9] });
  s.players[0].clashStunT = 0.05;
  botInput(s, 1 / 60, 0);
  ok(s.players[0]._botClashT > 0, 'Clash wird gemerkt');
}
{
  // Night Seed 777: vorher 4,55 s Stillstand, 6 Clashes,
  // Sprites 0:3 - beide clashen denselben Uppercut.
  const s = makeState('cpu', { map: 'night', seed: 777,
    enemyCount: 0, portalPairCount: 0, botLevels: [10, 9] });
  let last = { x: s.players[0].x, y: s.players[0].y };
  let still = 0, maxStill = 0;
  for (let i = 0; i < 30 * 60 && !s.over; i++) {
    step(s, [botInput(s, 1 / 60, 0),
      botInput(s, 1 / 60, 1)], 1 / 60);
    const p = s.players[0];
    const d = Math.hypot(p.x - last.x, p.y - last.y);
    if (d < 3 && !p.out && !(p.respawnWaitT > 0) &&
        !(p.coffinT > 0) && !(p.heldBy >= 0)) {
      still += 1 / 60; maxStill = Math.max(maxStill, still);
    } else still = 0;
    last = { x: p.x, y: p.y };
  }
  ok(maxStill < 3.5, 'Night 777 Stillstand ' +
    maxStill.toFixed(2) + ' s < 3,5');
  ok((s.clashCount || 0) <= 3,
    'Night 777 Clashes ' + (s.clashCount || 0) + ' <= 3');
}

// --- Debug: Mindmap/Bericht/docs=web ---
const mm = fs.readFileSync(path.join(root, 'mindmap.html'),
  'utf8');
ok(mm.includes('"online138final"'),
  'Mindmap-Knoten online138final');
ok(!mm.includes('Tests 120/120 docs+web. Uncommitted'),
  'online138-Knoten nicht mehr uncommitted');
ok(fs.existsSync(path.join(root,
  'BERICHT-ONLINE-138-FINAL.md')), 'Final-Bericht existiert');
const hash = p => crypto.createHash('sha256')
  .update(fs.readFileSync(p)).digest('hex');
for (const f of fs.readdirSync(path.join(root, 'docs/src'))
    .filter(f => f.endsWith('.js')))
  ok(hash(path.join(root, 'docs/src', f)) ===
     hash(path.join(root, 'web/src', f)), 'docs=web src/' + f);
for (const f of ['index.html', 'sw.js'])
  ok(hash(path.join(root, 'docs', f)) ===
     hash(path.join(root, 'web', f)), 'docs=web ' + f);
console.log('online138final', n, 'ok');
