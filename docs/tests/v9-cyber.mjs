// V9 Cyberpunk tests: 16th course 'cybercity' (Cyberpunk-Stadt) with
// neon/rain theme fields for render, plus its synthwave music track.
// Same grid/coin/box/spawn rules as tests/v8-maps.mjs, applied to the
// new course, plus music loop structure. Run: node tests/v9-cyber.mjs
import { COURSES, getCourse } from '../src/courses.js';
import { TILE } from '../src/config.js';
import { MUSIC_THEMES, themeForCourse, nextMusicStep } from '../src/music.js';

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}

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

const course = getCourse('cybercity');
const width = course.width / TILE;
const BASE_WIDTH = 76; // base layout before the eastern extension

console.log('V9 cybercity: identity, theme, size');
check('16 courses, cybercity is the new 16th',
  COURSES.length === 16 && COURSES[15].id === 'cybercity' &&
  course === COURSES[15] && course.name === 'Cyberpunk-Stadt');
check('theme fields for render: deco/weather/mood/dark + neon accents',
  course.theme.deco === 'cybercity' && course.theme.weather === 'rain' &&
  course.theme.mood === 'night' && course.theme.dark === true &&
  course.theme.accent === '#ff2ea6' && course.theme.accent2 === '#00e5ff');
check('theme has the full standard field set',
  ['skyTop', 'skyBottom', 'ground', 'groundDark', 'top', 'topLight',
   'hill', 'hillDark', 'accent', 'deco', 'sun', 'dark']
    .every(k => course.theme[k] !== undefined));
check(`width ${width} tiles in 112..140 (like the other large maps)`,
  width >= 112 && width <= 140);
check(`height ${course.heightTiles} tiles <= 30, upper tier above row 0`,
  course.heightTiles > 15 && course.heightTiles <= 30 &&
  course.platforms.some(p => p.cy < 0));

console.log('V9 cybercity: terrain, loop, grid');
const sorted = [...course.terrain].sort((p, q) => p.x1 - q.x1);
let cursor = 0, covered = true;
for (const s of sorted) { if (s.x1 !== cursor) covered = false; cursor = s.x2; }
check('terrain covers the loop without gaps/overlaps',
  covered && cursor === course.width);
const seam = Math.abs(sorted[sorted.length - 1].y2 - sorted[0].y1) / TILE;
check('wrap seam height step <= 1 tile (loop)', seam <= 1, `seam=${seam}`);
const pits = course.terrain.filter(s => s.pit);
check(`pits ${pits.length} (alley gaps), each <= 5 wide with a platform bridge`,
  pits.length >= 2 && pits.every(s => (s.x2 - s.x1) / TILE <= 5 &&
    course.platforms.some(p => p.x < s.x2 && p.x + p.w > s.x1 &&
      p.y / TILE >= 7 && p.y / TILE <= 10)));
const onGrid = r => Number.isInteger(r.cx) && Number.isInteger(r.cy) &&
  r.x === r.cx * TILE && r.y === r.cy * TILE;
check('all solids/platforms/climbables on whole grid cells',
  course.solids.every(onGrid) && course.platforms.every(onGrid) &&
  (course.climbables || []).every(onGrid));
check('coins/star spawns centered in whole cells, enemies on cells',
  course.coins.every(c => c.x === c.cx * TILE + TILE / 2 && c.y === c.cy * TILE + TILE / 2) &&
  course.starSpawns.every(s => s.x === s.cx * TILE + TILE / 2 && s.y === s.cy * TILE + TILE / 2) &&
  course.enemies.every(e => Number.isInteger(e.cx) && e.x === e.cx * TILE + 3));
check('everything inside the loop width and height',
  [...course.solids, ...course.platforms, ...(course.climbables || [])]
    .every(r => r.cx >= 0 && r.cx + (r.cw || 1) <= width &&
      r.cy >= 15 - course.heightTiles) &&
  course.coins.every(c => c.cx >= 0 && c.cx < width && c.cy >= 15 - course.heightTiles));

console.log('V9 cybercity: coins and item boxes');
check(`coins ${course.coins.length} in 8..15, lower + upper formations`,
  course.coins.length >= 8 && course.coins.length <= 15 &&
  course.coins.filter(c => c.cy >= 0).length >= 3 &&
  course.coins.filter(c => c.cy < 0).length >= 3 &&
  course.coins.filter(c => c.cx >= BASE_WIDTH).length >= 3);
check('coin cells unique, none inside a solid or the terrain',
  new Set(course.coins.map(c => c.cx + ',' + c.cy)).size === course.coins.length &&
  course.coins.every(c =>
    !course.solids.some(s => pointIn(c.x, c.y, s)) &&
    c.cy < terrainRowAt(course, c.cx + 0.5)));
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
check(`item boxes >= 2 blocks above ground/platform (min ${minGap.toFixed(2)} at ${minWho})`,
  minGap >= 2);
check(`?-boxes ${course.solids.filter(s => s.type === 'question').length} (>= 6, lower + upper)`,
  course.solids.filter(s => s.type === 'question').length >= 6 &&
  course.solids.some(s => s.type === 'question' && s.cy < 0));
let overlapCount = 0;
for (const s of course.solids) {
  for (const t of course.solids) if (s !== t && overlaps(s, t)) overlapCount++;
  for (const p of course.platforms) if (overlaps(s, p)) overlapCount++;
}
for (const p of course.platforms) {
  for (const q of course.platforms) if (p !== q && overlaps(p, q)) overlapCount++;
}
check('no solid/solid, solid/platform or platform/platform overlaps',
  overlapCount === 0, `overlaps=${overlapCount}`);

console.log('V9 cybercity: spawns');
const spawnTiles = course.spawns.map(x => (x - 4) / TILE);
const spawnFree = course.spawns.every(sx => {
  const ground = terrainRowAt(course, (sx - 4) / TILE + 0.5);
  if (!Number.isFinite(ground)) return false;
  const box = { x: sx, y: ground * TILE - 72, w: 44, h: 72 }; // big form
  return !course.solids.some(s => overlaps(box, s)) &&
    !course.platforms.some(p => overlaps(box, p));
});
check(`both player spawns on free, solid ground (tiles ${spawnTiles.join(',')})`,
  spawnFree);
const spawnDist = Math.min(
  Math.abs(spawnTiles[0] - spawnTiles[1]),
  width - Math.abs(spawnTiles[0] - spawnTiles[1]));
check(`player spawns distributed (loop distance ${spawnDist} >= 35% of ${width})`,
  spawnDist >= width * 0.35);
const upperSpawns = course.starSpawns.filter(s => s.y < 0);
check(`sprite spawns ${course.starSpawns.length} total, ${upperSpawns.length} upper, lower + upper present`,
  course.starSpawns.length >= 6 && upperSpawns.length >= 4 &&
  course.starSpawns.some(s => s.y >= 0));
check('sprite spawns free (no solid/platform, none over open pit)',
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

console.log('V9 cybercity: vertical routes, portals, enemies');
const edgePlatform = (cx, cy) => course.platforms.find(p =>
  p.cy === cy && (cx === p.cx || cx === p.cx + p.cw - 1));
const vines = course.climbables || [];
check(`neon cables (vines) ${vines.length} >= 2, hanging from an upper platform edge to the terrain`,
  vines.length >= 2 && vines.every(v =>
    edgePlatform(v.cx, v.cy) &&
    Math.abs((v.cy + v.ch) - terrainRowAt(course, v.cx + 0.5)) <= 1));
const ropes = course.solids.filter(s => s.type === 'ropeArrow');
check(`rope-arrow blocks ${ropes.length} >= 2, in an upper platform edge column, arrow reach <= 12`,
  ropes.length >= 2 && ropes.every(s => {
    const p = course.platforms.find(q => q.cy < 0 &&
      (s.cx === q.cx || s.cx === q.cx + q.cw - 1));
    return p && s.cy - p.cy >= 1 && s.cy - p.cy <= 12;
  }));
for (const [label, lo, hi] of [['base', 0, BASE_WIDTH], ['extension', BASE_WIDTH, width]]) {
  const chain = course.platforms
    .filter(p => p.cy < 0 && p.cx >= lo && p.cx < hi)
    .sort((p, q) => p.cx - q.cx);
  let chainOk = chain.length >= 5;
  for (let i = 1; i < chain.length; i++) {
    const gap = chain[i].cx - (chain[i - 1].cx + chain[i - 1].cw);
    const rise = chain[i - 1].cy - chain[i].cy;
    if (gap < 0 || gap > 4 || rise > 3) chainOk = false;
  }
  check(`${label} rooftop chain reachable (${chain.length} platforms, gap <= 4, rise <= 3)`,
    chainOk);
}
const portals = course.solids.filter(s => s.type === 'pipe');
check(`portals ${portals.length} >= 2 (base + extension)`,
  portals.length >= 2 &&
  portals.some(s => s.cx < BASE_WIDTH) && portals.some(s => s.cx >= BASE_WIDTH));
check(`enemies ${course.enemies.length}: ground + drones (flyer) + portal creature, upper air patrols`,
  course.enemies.length >= 10 &&
  course.enemies.some(e => e.type === 'flyer' && e.cy < 0) &&
  course.enemies.some(e => e.type === 'plant') &&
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

console.log('V9 cybercity: synthwave music');
const theme = MUSIC_THEMES.cybercity;
check('track exists, map -> track assignment (not generic)',
  !!theme && theme.id === 'cybercity' && theme.name === 'Cyberpunk-Stadt' &&
  themeForCourse('cybercity') === 'cybercity');
check('all 16 course ids map to a real (non-generic) track',
  COURSES.every(c => MUSIC_THEMES[themeForCourse(c.id)] &&
    themeForCourse(c.id) !== 'generic'));
check(`34 bars: 2 intro + 32 loop (bars=${theme.bars}, loopBars=${theme.loopBars}, loopStartStep=${theme.loopStartStep})`,
  theme.bars === 34 && theme.loopBars === 32 &&
  theme.loopStartStep === 16 && theme.totalSteps === 272);
check('patterns full length, valid degrees, no empty voice (lead/bass/arp/drums)',
  ['lead', 'bass', 'arp'].every(k =>
    theme[k].length === theme.totalSteps &&
    theme[k].every(n => n === null || (Number.isInteger(n) && n >= -14 && n <= 24)) &&
    theme[k].some(n => n !== null)) &&
  ['kick', 'hat', 'snare'].every(k =>
    theme[k].length === theme.totalSteps &&
    theme[k].every(n => n === 0 || n === 1) &&
    theme[k].some(n => n === 1)));
check(`synthwave meta: ${theme.bpm} BPM, minor, saw lead/bass + square arp`,
  theme.bpm >= 100 && theme.bpm <= 130 && theme.scaleName === 'minor' &&
  theme.waves.lead === 'sawtooth' && theme.waves.bass === 'sawtooth' &&
  theme.waves.arp === 'square');
check('intro (2 bars): no lead, pad arp + sparse bass already playing',
  theme.lead.slice(0, theme.loopStartStep).every(n => n === null) &&
  theme.arp.slice(0, theme.loopStartStep).every(n => n !== null) &&
  theme.bass.slice(0, theme.loopStartStep).some(n => n !== null));
const loop = k => theme[k].slice(theme.loopStartStep);
check('loop voices dense: driving bass, continuous arp, lead present',
  loop('bass').filter(n => n !== null).length >= 200 &&
  loop('arp').every(n => n !== null) &&
  loop('lead').filter(n => n !== null).length >= 80);
check('four-on-the-floor kick + offbeat hats + snare in the loop',
  loop('kick').filter(n => n === 1).length >= 60 &&
  loop('hat').filter(n => n === 1).length >= 60 &&
  loop('snare').filter(n => n === 1).length >= 30);
check('seamless loop: end wraps to loop point, turnaround resolves to first lead note',
  nextMusicStep(theme, theme.totalSteps - 1) === theme.loopStartStep &&
  nextMusicStep(theme, theme.loopStartStep) === theme.loopStartStep + 1 &&
  theme.lead[theme.totalSteps - 1] ===
    theme.lead.slice(theme.loopStartStep).find(n => n !== null));

console.log(`\ncybercity | ${width} tiles | height ${course.heightTiles} | coins ${course.coins.length} | ` +
  `?-boxes ${course.solids.filter(s => s.type === 'question').length} | portals ${portals.length} | ` +
  `vines ${vines.length} | rope ${ropes.length} | enemies ${course.enemies.length} | ` +
  `sprite spawns ${course.starSpawns.length} (${upperSpawns.length} upper) | ` +
  `music ${theme.bpm} BPM ${theme.bars} bars/${theme.loopBars} loop`);
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
