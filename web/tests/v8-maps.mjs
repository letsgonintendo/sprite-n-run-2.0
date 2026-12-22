// V8 map tests: all 15 courses enlarged by ~60-100% in length at
// unchanged height (<= 30 tiles). Run: node tests/v8-maps.mjs
// Imports only courses.js + config.js, so it stays independent of the
// simulation/render code.
import { COURSES, getCourse } from '../src/courses.js';
import { TILE } from '../src/config.js';

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}

// V7 baseline: id, name and width in tiles before the V8 enlargement.
const BASELINE = [
  ['grassland', 'Grasland', 80], ['underground', 'Untergrund', 72],
  ['ice', 'Eiswelt', 80], ['pipes', 'Portalland', 64],
  ['castle', 'Burg', 72], ['ghosthouse', 'Geisterhaus', 72],
  ['fortress', 'Festung', 76], ['sky', 'Wolkenhimmel', 80],
  ['desert', 'Wüste', 72], ['jungle', 'Dschungel', 76],
  ['beach', 'Strand', 72], ['volcano', 'Vulkan', 76],
  ['mushrooms', 'Pilzwald', 72], ['night', 'Nacht', 76],
  ['cave', 'Höhle', 72]
];

// Terrain surface row at a tile position (fractional on slopes),
// Infinity inside a pit.
function terrainRowAt(course, tileX) {
  for (const s of course.terrain) {
    const x1 = s.x1 / TILE, x2 = s.x2 / TILE;
    if (tileX >= x1 && tileX < x2) {
      if (s.pit) return Infinity;
      return (s.y1 + (s.y2 - s.y1) * ((tileX - x1) / (x2 - x1))) / TILE;
    }
  }
  return Infinity;
}
const segmentAt = (course, tileX) =>
  course.terrain.find(s => tileX >= s.x1 / TILE && tileX < s.x2 / TILE);
const overlaps = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const pointIn = (x, y, r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;

console.log('V8 maps: identity, size, structure');
check('16 courses, first 15 ids/names/order unchanged + cybercity',
  COURSES.length === 16 &&
  BASELINE.every(([id, name], i) => COURSES[i].id === id && COURSES[i].name === name) &&
  COURSES[15].id === 'cybercity');
check('getCourse resolves every id and falls back to first',
  BASELINE.every(([id]) => getCourse(id).id === id) && getCourse('nope') === COURSES[0]);

const rows = [];
for (const [id, , oldWidth] of BASELINE) {
  const course = getCourse(id);
  const width = course.width / TILE;
  const boxes = course.solids.filter(s => s.type === 'question').length;
  rows.push([id, `${oldWidth} -> ${width} (+${Math.round((width / oldWidth - 1) * 100)}%)`,
    course.heightTiles, course.coins.length, boxes]);

  // --- Size -------------------------------------------------------------
  check(`${id}: width ${oldWidth} -> ${width} tiles (+60..100%)`,
    width >= Math.ceil(oldWidth * 1.6) && width <= oldWidth * 2);
  check(`${id}: height ${course.heightTiles} tiles <= 30 (2x view)`,
    course.heightTiles > 15 && course.heightTiles <= 30);

  // --- Terrain / loop wraparound ---------------------------------------
  const sorted = [...course.terrain].sort((p, q) => p.x1 - q.x1);
  let cursor = 0, covered = true;
  for (const s of sorted) { if (s.x1 !== cursor) covered = false; cursor = s.x2; }
  check(`${id}: terrain covers the loop without gaps/overlaps`,
    covered && cursor === course.width);
  const seam = Math.abs(sorted[sorted.length - 1].y2 - sorted[0].y1) / TILE;
  check(`${id}: wrap seam height step <= 1 tile`, seam <= 1, `seam=${seam}`);
  const pits = course.terrain.filter(s => s.pit);
  check(`${id}: pits <= 5 tiles wide, each with a platform bridge`,
    pits.every(s => (s.x2 - s.x1) / TILE <= 5 &&
      course.platforms.some(p => p.x < s.x2 && p.x + p.w > s.x1 &&
        p.y / TILE >= 7 && p.y / TILE <= 10)));

  // --- Coins and item boxes ---------------------------------------------
  check(`${id}: coins ${course.coins.length} in 8..15`,
    course.coins.length >= 8 && course.coins.length <= 15);
  check(`${id}: extension segment has its own coin formation (>= 3)`,
    course.coins.filter(c => c.cx >= oldWidth).length >= 3);
  check(`${id}: no coin inside a solid or the terrain`,
    course.coins.every(c =>
      !course.solids.some(s => pointIn(c.x, c.y, s)) &&
      c.cy < terrainRowAt(course, c.cx + 0.5)));
  // ?-blocks, rope-arrow blocks and bricks: >= 2 tiles of clearance
  // between the block underside and the highest surface below it.
  let minGap = Infinity, minWho = '';
  for (const s of course.solids.filter(s => s.type !== 'pipe')) {
    let surface = Infinity;
    for (let x = s.x + 4; x < s.x + s.w; x += 8) {
      const row = terrainRowAt(course, x / TILE);
      if (row !== Infinity && row * TILE >= s.y + s.h) surface = Math.min(surface, row * TILE);
    }
    for (const p of course.platforms) {
      if (p.x < s.x + s.w && p.x + p.w > s.x && p.y >= s.y + s.h) surface = Math.min(surface, p.y);
    }
    if (surface !== Infinity) {
      const gap = (surface - (s.y + s.h)) / TILE;
      if (gap < minGap) { minGap = gap; minWho = `${s.type}@${s.cx},${s.cy}`; }
    }
  }
  check(`${id}: item boxes >= 2 blocks above ground/platform`,
    minGap >= 2, `minGap=${minGap.toFixed(2)} at ${minWho}`);

  // --- No overlapping elements -------------------------------------------
  let overlapCount = 0;
  for (const s of course.solids) {
    for (const t of course.solids) if (s !== t && overlaps(s, t)) overlapCount++;
    for (const p of course.platforms) if (overlaps(s, p)) overlapCount++;
  }
  check(`${id}: no solid/solid or solid/platform overlaps`, overlapCount === 0,
    `overlaps=${overlapCount}`);

  // --- Player spawns -------------------------------------------------------
  const spawnTiles = course.spawns.map(x => (x - 4) / TILE);
  const spawnFree = course.spawns.every(sx => {
    const ground = terrainRowAt(course, (sx - 4) / TILE + 0.5);
    if (!Number.isFinite(ground)) return false; // pit / lava / water
    const box = { x: sx, y: ground * TILE - 72, w: 44, h: 72 }; // big form
    return !course.solids.some(s => overlaps(box, s)) &&
      !course.platforms.some(p => overlaps(box, p));
  });
  check(`${id}: both player spawns on free, solid ground`, spawnFree,
    `tiles=${spawnTiles.join(',')}`);
  const spawnDist = Math.min(
    Math.abs(spawnTiles[0] - spawnTiles[1]),
    width - Math.abs(spawnTiles[0] - spawnTiles[1]));
  check(`${id}: player spawns distributed (loop distance >= 35% of width)`,
    spawnDist >= width * 0.35, `dist=${spawnDist}/${width}`);

  // --- Sprite spawns --------------------------------------------------------
  const upperSpawns = course.starSpawns.filter(s => s.y < 0);
  check(`${id}: sprite spawns ${course.starSpawns.length} total, ${upperSpawns.length} upper (>= 6 / >= 4)`,
    course.starSpawns.length >= 6 && upperSpawns.length >= 4);
  check(`${id}: extension sprite spawns >= 6 incl. upper tier`,
    course.starSpawns.filter(s => s.cx >= oldWidth).length >= 6 &&
    course.starSpawns.some(s => s.cx >= oldWidth && s.y < 0));
  check(`${id}: sprite spawns free (no solid/platform, none over open pit/lava)`,
    course.starSpawns.every(s => {
      if (course.solids.some(r => pointIn(s.x, s.y, r))) return false;
      if (course.platforms.some(r => pointIn(s.x, s.y, r))) return false;
      const seg = segmentAt(course, s.cx + 0.5);
      if (seg && seg.pit) {
        return course.platforms.some(p =>
          s.cx >= p.cx && s.cx < p.cx + p.cw && p.cy > s.cy && p.cy - s.cy <= 5);
      }
      return true;
    }));

  // --- Vertical routes / portals in the extension ---------------------------
  check(`${id}: extension has vine + rope-arrow entries and >= 2 portals`,
    (course.climbables || []).some(c => c.cx >= oldWidth) &&
    course.solids.some(s => s.type === 'ropeArrow' && s.cx >= oldWidth) &&
    course.solids.filter(s => s.type === 'pipe' && s.cx >= oldWidth).length >= 2);
  const extUpper = course.platforms
    .filter(p => p.cx >= oldWidth && p.cy < 0).sort((p, q) => p.cx - q.cx);
  let chainOk = extUpper.length >= 5;
  for (let i = 1; i < extUpper.length; i++) {
    const gap = extUpper[i].cx - (extUpper[i - 1].cx + extUpper[i - 1].cw);
    const rise = extUpper[i - 1].cy - extUpper[i].cy;
    if (gap < 0 || gap > 4 || rise > 3) chainOk = false;
  }
  check(`${id}: extension upper chain reachable (gap <= 4, rise <= 3)`, chainOk,
    `platforms=${extUpper.length}`);

  // --- Enemies ----------------------------------------------------------------
  check(`${id}: extension enemies >= 5 (ground + air + theme extra)`,
    course.enemies.filter(e => e.cx >= oldWidth).length >= 5);
  check(`${id}: enemy spawns valid (ground not in pit, plant on portal, lavaBubble in lava, air inside map)`,
    course.enemies.every(e => {
      const seg = segmentAt(course, e.cx + 0.5);
      if (['walker', 'turtle', 'spiky'].includes(e.type)) return seg && !seg.pit;
      if (e.type === 'lavaBubble') return seg && seg.lava;
      if (e.type === 'plant') {
        return course.solids.some(s => s.type === 'pipe' && s.cx === e.cx && s.cy === e.cy);
      }
      if (['flyer', 'ghost'].includes(e.type)) return e.cy >= 15 - course.heightTiles;
      return false;
    }));
}

console.log('\nMap | width old -> new | height | coins | ?-boxes');
for (const r of rows) console.log(r.join(' | '));
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
