// online-163: Grab-Anim-Hold, Sound-Stufen Projectilewall/
// Spikebounce/Canexpire + SFX-Spec-Abdeckung, Maps-
// Invarianten, Bot Schild-Gedaechtnis, Debug Mindmap/
// Bericht/docs=web.
import assert from 'node:assert'; import fs from 'node:fs';
import crypto from 'node:crypto'; import path from 'node:path';
import { makePlayer, makeState, step, botInput, animStateFor,
  animProgressFor, portalPairsForMap, UNIT } from '../src/basic.js';
import { frameForState } from '../src/art.js';
import { MAPS } from '../src/maps.js';
import { sfxPriorityFor, SFX_EXTRA_SPEC } from '../src/music.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const base = (over = {}) => ({ ...makePlayer(0, 100), y: 400,
  grounded: true, vx: 0, vy: 0, face: 1, charId: 'leon', ...over });
const root = path.resolve(path.dirname(
  new URL(import.meta.url).pathname), '../..');

// --- Animation: Gegner-Grab haelt Pose statt Weltzeit-Loop ---
{
  const p = base({ holdingEnemy: 1, holding: false });
  ok(animStateFor(p) === 'grab', 'grab-enemy state');
  ok(animProgressFor(p) === 0.5, 'grab-enemy haelt Pose 0,5');
  const f0 = frameForState('leon', 'grab', 0, animProgressFor(p));
  const f1 = frameForState('leon', 'grab', 0.37, animProgressFor(p));
  ok(f0 === f1, 'grab-enemy Frame zeitunabhaengig');
  ok(animProgressFor(base({ holdingEnemy: 1,
    pummelAnimT: 0.12 })) === 0.5, 'grab-enemy Pummel-Progress');
  ok(animProgressFor(base({ holding: true })) === 0.5,
    'grab-item unveraendert');
}

// --- Sound: Stufen + jede emittierte Art hat eine Spec ---
ok(sfxPriorityFor('projectilewall') === 6, 'projectilewall Hit');
ok(sfxPriorityFor('spikebounce') === 6, 'spikebounce Hit');
ok(sfxPriorityFor('canexpire') === 3, 'canexpire Signal');
ok(sfxPriorityFor('whiff') === 2 && sfxPriorityFor('jump') === 1,
  'Whiff/Jump unveraendert');
{
  const basic = fs.readFileSync(path.join(root,
    'web/src/basic.js'), 'utf8');
  const used = new Set([...basic.matchAll(
    /bumpMoveSound\(state, '([a-z0-9]+)'\)|_moveSound = '([a-z0-9]+)'/g)]
    .map(m => m[1] || m[2]));
  const specSrc = basic.slice(basic.indexOf('const MOVE_SOUND_SPEC'),
    basic.indexOf('};', basic.indexOf('const MOVE_SOUND_SPEC')));
  const spec = new Set([...specSrc.matchAll(/([a-z0-9]+):\[/g)]
    .map(m => m[1]));
  ok(used.size >= 90, 'SFX-Arten emittiert: ' + used.size);
  for (const k of used)
    ok(spec.has(k) || SFX_EXTRA_SPEC[k] || k === 'charge',
      'SFX-Spec vorhanden: ' + k);
}

// --- Maps: Invarianten alle 17 ---
const SOLID = new Set(['#', '=', '?', 'B', 'P']);
for (const m of MAPS) {
  ok(m.grid.length === 30 &&
     m.grid.every(r => r.length === m.width),
     m.id + ' Grid-Masse');
  ok(new Set(m.spawns).size === m.spawns.length,
     m.id + ' Spawns eindeutig');
  const spriteSet = new Set(m.sprites.map(s => s.join(',')));
  for (const c of m.coins) {
    const [x, y] = Array.isArray(c) ? c : [c.x, c.y];
    ok(!spriteSet.has(x + ',' + y),
       m.id + ' Coin/Sprite keine Ueberlappung ' + x + ',' + y);
  }
  for (let y = 0; y < 30; y++)
    for (let x = 0; x < m.width; x++)
      if (m.grid[y][x] === '?')
        ok(y + 1 < 30 && !SOLID.has(m.grid[y + 1][x]),
           m.id + ' ?-Block von unten frei ' + x + ',' + y);
}

// Portale: 1-3 Paare je Map, nie in solidem Block.
for (const m of MAPS)
  for (const cnt of [1, 2, 3]) {
    const pairs = portalPairsForMap(m, cnt);
    ok(pairs.length === cnt, m.id + ' Portal-Paare ' + cnt);
    for (const pr of pairs) for (const e of [pr.a, pr.b]) {
      const tx = Math.floor(e.x / UNIT), ty = Math.floor(e.y / UNIT);
      const ch = m.grid[ty]?.[((tx % m.width) + m.width) % m.width];
      ok(!['#', '?', 'B', 'P'].includes(ch),
         m.id + ' Portal nicht in Solid');
    }
  }

// --- Bot: Schild-Gedaechtnis Stufe >=8 ---
{
  const s = makeState('cpu', { map: 'grassland', seed: 4,
    enemyCount: 0, portalPairCount: 0, botLevels: [10, 9] });
  for (let i = 0; i < 120; i++) step(s, [{}, {}], 1 / 60);
  const me = s.players[0], foe = s.players[1];
  foe.x = me.x + 60; foe.y = me.y; foe.vx = 0; foe.vy = 0;
  foe.grounded = true; foe.shielding = true; foe.attackT = 0;
  s.sprite.active = false; me.attackT = 0; me.attackCd = 0;
  me._botGrabCd = 9; me.grounded = true; me.face = 1;
  me.charging = false;
  botInput(s, 1 / 60, 0);
  ok(me._botFoeShieldT > 0.8, 'Schild-Gedaechtnis gesetzt');
  foe.shielding = false; me.attackT = 0; me.attackCd = 0;
  me._botGrabCd = 0; me._botLastPressT = -9;
  me._botComboChaseT = 0;
  const inp = botInput(s, 1 / 60, 0);
  ok(inp.grabPressed && !inp.quickPressed,
     'Grab statt Quick-Wiederholung');
  ok(me._botFoeShieldT === 0, 'Gedaechtnis verbraucht');
}
// Integration Pipes Seed 7: kein 5x-Quick-Standoff mehr.
{
  const s = makeState('cpu', { map: 'pipes', seed: 7,
    enemyCount: 0, portalPairCount: 0, botLevels: [10, 9] });
  let quicks = 0, firstGrab = Infinity;
  for (let f = 0; f < 19 * 60; f++) {
    const t = f / 60;
    const inp = [botInput(s, 1 / 60, 0), botInput(s, 1 / 60, 1)];
    if (t >= 16 && t < 19 && inp[0].quickPressed) quicks++;
    if (t >= 16 && inp[0].grabPressed)
      firstGrab = Math.min(firstGrab, t);
    step(s, inp, 1 / 60);
  }
  ok(firstGrab < 17.2, 'Pipes7 Grab frueh: ' + firstGrab);
  ok(quicks <= 2, 'Pipes7 keine Quick-Wiederholung: ' + quicks);
}

// --- Debug: Mindmap/Berichte/docs=web ---
const mm = fs.readFileSync(path.join(root, 'mindmap.html'), 'utf8');
ok(mm.includes('"online136"'), 'Mindmap-Knoten online136');
ok(mm.includes('"online137"'), 'Mindmap-Knoten online137');
ok(fs.existsSync(path.join(root, 'BERICHT-ONLINE-136.md')),
   'Bericht online-136 existiert');
ok(fs.existsSync(path.join(root, 'BERICHT-ONLINE-137.md')),
   'Bericht online-163 existiert');
const hash = p => crypto.createHash('sha256')
  .update(fs.readFileSync(p)).digest('hex');
for (const f of fs.readdirSync(path.join(root, 'docs/src'))
    .filter(f => f.endsWith('.js')))
  ok(hash(path.join(root, 'docs/src', f)) ===
     hash(path.join(root, 'web/src', f)), 'docs=web src/' + f);
for (const f of ['index.html', 'sw.js'])
  ok(hash(path.join(root, 'docs', f)) ===
     hash(path.join(root, 'web', f)), 'docs=web ' + f);
const html = fs.readFileSync(path.join(root, 'docs/index.html'),
  'utf8');
ok(html.includes('online-163'), 'Cache-Version online-163');
console.log('online137', n, 'ok');
