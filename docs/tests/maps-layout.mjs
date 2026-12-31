// Maps P2 (Audit online-119): faire P3/P4-Spawns pro Map,
// Layout-Varianz statt Template, eigenes BG Hoehle/Untergrund.
// Verhaltens-Checks am expandierten Grid, keine String-Checks.
import assert from 'node:assert'; import fs from 'node:fs';
import crypto from 'node:crypto';
import { MAPS, SPAWN_SPEC, LAYOUT_ARCHETYPES, spawnSurfaceRow,
  blockRuleViolations } from '../src/maps.js';
import { makeState, step, UNIT, deathHolesForMap,
  portalPairsForMap } from '../src/basic.js';
const idle = { left: false, right: false, up: false, down: false,
  jump: false, jumpPressed: false };
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const loopDist = (W, a, b) =>
  Math.min(Math.abs(a - b), W - Math.abs(a - b));

ok(MAPS.length === 17, '17 Maps');
ok(SPAWN_SPEC.players === 4 && SPAWN_SPEC.targets.length === 4,
  'Spawn-Spec: 4 Spieler, 4 Viertel-Ziele');

for (const m of MAPS) {
  // --- Faire Spawns P1-P4, pro Map definiert ---
  ok(m.spawns.length === 4, m.name + ' vier definierte Spawns');
  ok(new Set(m.spawns).size === 4, m.name + ' Spawns verschieden');
  const rows = m.spawns.map(x => spawnSurfaceRow(m, x));
  ok(Math.max(...rows) - Math.min(...rows) <=
     SPAWN_SPEC.maxSurfaceSpread,
     m.name + ' Spawn-Hoehen eng beieinander ' + rows.join(','));
  m.spawns.forEach((x, i) => {
    const s = rows[i];
    ok(x >= SPAWN_SPEC.minEdge && x <= m.width - 1 - SPAWN_SPEC.minEdge,
      m.name + ' P' + (i + 1) + ' nicht an der Loop-Kante');
    ok(s >= SPAWN_SPEC.minSurfaceRow && s <= SPAWN_SPEC.surfaceRow &&
       m.grid[s][x] === '#',
       m.name + ' P' + (i + 1) + ' auf Boden (Reihe ' + s + '), ' +
       'nicht auf Box/Pfeiler/Plattform');
    ok((m.grid[s - 1][x] === '.' || m.grid[s - 1][x] === 'L') &&
       (m.grid[s - 2][x] === '.' || m.grid[s - 2][x] === 'L'),
       m.name + ' P' + (i + 1) + ' zwei Reihen frei ueber dem Kopf');
    ok(m.grid[s][x - 1] === '#' && m.grid[s][x + 1] === '#',
      m.name + ' P' + (i + 1) + ' flacher Boden links/rechts');
    ok(loopDist(m.width, x, SPAWN_SPEC.targets[i] * m.width) <=
       m.width / 5,
       m.name + ' P' + (i + 1) + ' in seinem Map-Viertel');
    for (let j = i + 1; j < 4; j++)
      ok(loopDist(m.width, x, m.spawns[j]) >= 12,
        m.name + ' Spawn-Abstand P' + (i + 1) + '/P' + (j + 1));
  });
  // 2P-Gegenueber: P1/P2 mindestens eine Drittels-Map auseinander
  ok(loopDist(m.width, m.spawns[0], m.spawns[1]) >= m.width / 3,
    m.name + ' P1/P2 gegenueber (2P-fair)');
  // 4P startet wirklich auf den vier Tiles und landet
  {
    const s = makeState('4p', { map: m.name, enemyCount: 0 });
    ok(s.players.length === 4, m.name + ' 4P vier Spieler');
    s.players.forEach((p, i) =>
      ok(Math.abs(p.x - (m.spawns[i] * UNIT + 6)) < UNIT,
        m.name + ' P' + (i + 1) + ' startet auf Spawn-Tile ' +
        m.spawns[i]));
    for (let i = 0; i < 90; i++)
      step(s, [idle, idle, idle, idle], 1 / 120);
    ok(s.players.every(p => p.grounded),
      m.name + ' alle vier landen auf dem Boden');
  }
  // --- Regeln bleiben trotz Varianz ---
  ok(blockRuleViolations(m).length === 0,
    m.name + ' Block-Regel eingehalten');
  ok(m.sprites.length === 10 &&
     m.sprites.every(([x, y]) => m.grid[y][x] === '.'),
     m.name + ' 10 Sprite-Spots in freier Zelle');
  let spriteMin = Infinity;
  for (let i = 0; i < m.sprites.length; i++)
    for (let j = i + 1; j < m.sprites.length; j++)
      spriteMin = Math.min(spriteMin, Math.hypot(
        loopDist(m.width, m.sprites[i][0], m.sprites[j][0]),
        m.sprites[i][1] - m.sprites[j][1]));
  ok(spriteMin >= 5, m.name + ' Sprite-Spots Mindestabstand ' +
    spriteMin.toFixed(1));
  ok(m.coins.length >= 40 && m.coins.length <= 62 &&
     m.coins.every(([x, y]) => m.grid[y][x] === '.'),
     m.name + ' Muenzen ' + m.coins.length + ' in freier Zelle');
  const items = [...m.grid.join('')].filter(c => c === '?').length;
  ok(items >= 8, m.name + ' Item-Boxen ' + items);
  for (let y = 0; y < 30; y++) for (let x = 0; x < m.width; x++)
    if (m.grid[y][x] === '?') {
      let sup = 30;
      for (let yy = y + 1; yy < 30; yy++)
        if (m.grid[yy][x] !== '.' && m.grid[yy][x] !== 'L') {
          sup = yy; break;
        }
      ok(sup - y >= 3, m.name + ' Item-Box Abstand ' + x + ',' + y);
    }
  ok(m.ladders.length >= 11, m.name + ' Leitern ' + m.ladders.length);
  for (const top of [2, 5, 8, 11, 14])
    ok(m.ladders.some(l => l.top === top),
      m.name + ' Leiter ab Ebene ' + top);
  // Vier Spawn-Schutzzonen duerfen Todesloecher/Portale
  // nicht verdraengen (Platzierung in basic.js).
  const holes = deathHolesForMap(m, false);
  ok(holes.filter(h => !h.covered).length >= 2 &&
     holes.filter(h => h.covered).length >= 2,
     m.name + ' Todesloecher offen/versperrt trotz 4 Spawns');
  ok(portalPairsForMap(m, 5).length === 5,
    m.name + ' 5 Portalpaare trotz 4 Spawns');
  ok(m.layoutProfile.upperItemTiers.length === 2,
    m.name + ' zwei obere Item-Boxen auf Ebenen ' +
    m.layoutProfile.upperItemTiers.join('+'));
}

// --- Layout-Varianz statt Template ---
{
  const byArchetype = {};
  for (const m of MAPS) {
    ok(LAYOUT_ARCHETYPES.includes(m.layout),
      m.name + ' Layout-Archetyp ' + m.layout);
    ok(m.layoutProfile.archetype === m.layout,
      m.name + ' Profil folgt authored Archetyp');
    byArchetype[m.layout] = (byArchetype[m.layout] || 0) + 1;
  }
  ok(Object.keys(byArchetype).length === 5 &&
     Object.values(byArchetype).every(c => c >= 2),
     'alle 5 Archetypen vertreten ' + JSON.stringify(byArchetype));
  const profiles = new Set(MAPS.map(m =>
    m.layoutProfile.segmentCounts.join('/') + '|' +
    m.layoutProfile.ladderCounts.join('/') + '|' +
    m.layoutProfile.upperItemTiers.join('+')));
  ok(profiles.size >= 12,
    'mindestens 12 verschiedene Layout-Profile, sind ' + profiles.size);
  const segTotals = MAPS.map(m =>
    m.layoutProfile.segmentCounts.reduce((a, b) => a + b, 0));
  ok(Math.max(...segTotals) - Math.min(...segTotals) >= 3,
    'Segmentzahl variiert ' + Math.min(...segTotals) + '-' +
    Math.max(...segTotals));
  const ladderTotals = MAPS.map(m => m.ladders.length);
  ok(Math.max(...ladderTotals) - Math.min(...ladderTotals) >= 4,
    'Leiterzahl variiert ' + Math.min(...ladderTotals) + '-' +
    Math.max(...ladderTotals));
  const boxTierSets = new Set(MAPS.map(m =>
    [...m.layoutProfile.upperItemTiers].sort().join('+')));
  ok(boxTierSets.size >= 3,
    'obere Box-Ebenen variieren ' + [...boxTierSets].join(' '));
  // Grid-Aehnlichkeit (Jaccard der soliden Zellen, obere
  // Haelfte = frueheres Template): vorher Schnitt 43,9 %,
  // Maximum 83 % (castle/beach). Leere Zellen zaehlen nicht,
  // sonst saettigt die Metrik bei ~87 % Leerraum.
  const jac = (a, b, y0, y1) => {
    const W = Math.min(a.width, b.width);
    let inter = 0, union = 0;
    for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) {
      const sa = a.grid[y][x] !== '.', sb = b.grid[y][x] !== '.';
      if (sa && sb) inter++;
      if (sa || sb) union++;
    }
    return union ? inter / union : 1;
  };
  let sum = 0, max = 0, pairs = 0;
  for (let i = 0; i < MAPS.length; i++)
    for (let j = i + 1; j < MAPS.length; j++) {
      const v = jac(MAPS[i], MAPS[j], 0, 15);
      sum += v; max = Math.max(max, v); pairs++;
    }
  ok(sum / pairs < 0.35,
    'obere Haelfte Jaccard-Schnitt ' + (sum / pairs * 100).toFixed(1) +
    ' % < 35 % (vorher 43,9 %)');
  ok(max < 0.70,
    'obere Haelfte Jaccard-Maximum ' + (max * 100).toFixed(1) +
    ' % < 70 % (vorher 83 %)');
}

// --- Eigenes BG pro Map, Hoehle != Untergrund ---
{
  const bgs = MAPS.map(m => m.theme.bg);
  ok(new Set(bgs).size === 17, '17 verschiedene BG-Kinds ' +
    bgs.join(','));
  const cave = MAPS.find(m => m.id === 'cave');
  const under = MAPS.find(m => m.id === 'underground');
  ok(cave.theme.bg === 'crystal' && under.theme.bg === 'underground',
    'Hoehle=crystal, Untergrund=underground (eigenes Foto)');
  for (const kind of bgs) {
    const a = fs.readFileSync(
      new URL(`../assets/bg/${kind}.webp`, import.meta.url));
    const other = fs.existsSync(
      new URL(`../../web/assets/bg/${kind}.webp`, import.meta.url))
      ? `../../web/assets/bg/${kind}.webp`
      : `../../docs/assets/bg/${kind}.webp`;
    const b = fs.readFileSync(new URL(other, import.meta.url));
    ok(a.length > 50000, kind + ' BG-Foto vorhanden (' + a.length + ')');
    ok(crypto.createHash('sha256').update(a).digest('hex') ===
       crypto.createHash('sha256').update(b).digest('hex'),
       kind + ' BG docs/web identisch');
  }
}
console.log('maps-layout ok', n, 'checks');
