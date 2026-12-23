// Sixteen battle courses (original layouts) built strictly on the block
// grid: one block = one tile = 48px. All coordinates below are given in
// TILES and converted to pixels here. Every block, ?-block, pipe, platform,
// coin, enemy spawn and Sprite spawn occupies whole cells; hitboxes stay
// inside their cell, so elements can never overlap or clip into each other.
// Ground level is row 13 (y=624); the view is 15 tiles tall.
//
// Portal naming (V7): the solid type 'pipe' is a Portal-Sockel (portal
// pedestal) and the enemy type 'plant' is the Portal-Wesen (portal creature)
// that rises out of it; ids/types stay 'pipe'/'plant' for code compatibility.
//
// Coins (V7): only 10-15 per course, in 2-3 formations (row / arc / ring /
// arrow / stairs), all on whole cells and never inside solids or portals.
// ?-blocks (V7): always at least 2 tiles of clearance between the block's
// underside and the terrain/platform below it, so players can run under
// them and jump up to hit them.
//
// Enemy spawns: enemy(type, tx, cy?) — cy is only used by plant (tile row
// of the Portal-Sockel top it rises out of) and by flyer/ghost (flight row). Without
// cy the enemy stands on the terrain. lavaBubble spawns inside a lava pit.
// Pits are at most 4 tiles wide, wider pits always have a platform over
// them, so every gap is crossable and every course loops cleanly.
//
// Vertical extension (V7): every course is heightTiles tall (24-30, view =
// 15 tiles), so there is an upper tier on negative rows (-14..-1) above
// the ground row 13. Upper platforms form jump chains (rise <= 3 tiles,
// gap <= 4 tiles) entered via hanging vines (climbables, type 'vine', in
// the edge column of the entry platform, reaching down to the terrain or
// a lower platform) and/or rope-arrow blocks (solid type 'ropeArrow',
// hit from below like a ?-block; the arrow shoots up <= 12 tiles to the
// underside of the upper platform whose edge column the block sits in;
// the rope ends at the block top, so blocks keep exactly ~2 tiles of
// clearance below them and players jump onto the block to start climbing).
// Some courses are vine-only, some rope-only, some have both. Upper
// ?/brick blocks keep the >= 2-tile clearance rule against the platform
// below them, coins stay at 8-15 per course (lower formations were
// trimmed to make room for upper ones), Sprite spawns and flyer/ghost
// enemies also live on the upper tier (ground enemies always spawn on
// the terrain, so they never go up).
import { TILE } from './config.js';

const px = t => t * TILE;
// terrain segment from tile x1..x2, surface row y1 -> y2 (slope if different)
const seg = (x1, x2, y1, y2 = y1) => ({ x1: px(x1), x2: px(x2), y1: px(y1), y2: px(y2) });
const pit = (x1, x2, lava = false) => ({ x1: px(x1), x2: px(x2), pit: true, lava });
const waterPit = (x1, x2) => ({ x1: px(x1), x2: px(x2), pit: true, water: true });
// pipe = Portal-Sockel: 2 tiles wide, h tiles tall, standing on ground row gy
const pipe = (tx, gy, h = 2) => ({ x: px(tx), y: px(gy - h), w: px(2), h: px(h), type: 'pipe', cx: tx, cy: gy - h, cw: 2, ch: h });
// block / ?-block: exactly one cell
const block = (tx, ty, type = 'question') => ({ x: px(tx), y: px(ty), w: TILE, h: TILE, type, used: false, cx: tx, cy: ty, cw: 1, ch: 1 });
// platform: whole tiles wide, half tile thick, top on a grid row
const platform = (tx, ty, w = 4) => ({ x: px(tx), y: px(ty), w: px(w), h: TILE / 2, cx: tx, cy: ty, cw: w });
// coin: center of its cell
const coin = (tx, ty) => ({ x: px(tx) + TILE / 2, y: px(ty) + TILE / 2, cx: tx, cy: ty });
const coinRow = (tx, ty, n) => Array.from({ length: n }, (_, i) => coin(tx + i, ty));
// logical arc: cells stepping up then down over a pit / slope
const coinArc = (tx, ty, n) => Array.from({ length: n }, (_, i) => {
  const t = n === 1 ? 0 : i / (n - 1);
  return coin(tx + i, ty - Math.round(Math.sin(t * Math.PI) * 2));
});
const coinStairs = (tx, ty, n, dir = 1) => Array.from({ length: n }, (_, i) => coin(tx + i, ty - dir * i));
// ring of coins around the empty center cell (cx, cy); r = 1 -> 8 coins,
// r = 2 -> 12 coins. The center is a natural Sprite-spawn spot.
const coinRing = (cx, cy, r = 1) => {
  const offsets = r === 1
    ? [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]
    : [[0, -2], [1, -2], [2, -1], [2, 0], [2, 1], [1, 2], [0, 2], [-1, 2], [-2, 1], [-2, 0], [-2, -1], [-1, -2]];
  return offsets.map(([dx, dy]) => coin(cx + dx, cy + dy));
};
// arrow formation pointing right (dir = 1) or left (dir = -1), 6 coins.
const coinArrow = (tx, ty, dir = 1) =>
  [[0, 0], [1, 0], [2, 0], [3, 0], [2, -1], [2, 1]].map(([dx, dy]) => coin(tx + dir * dx, ty + dy));
// vertical column of coins, rising from (tx, ty) by default.
const coinColumn = (tx, ty, n, dir = -1) => Array.from({ length: n }, (_, i) => coin(tx, ty + dir * i));
// enemy spawn: hitbox (42px) centered inside its cell; cy = Portal-Sockel-top
// row for plant (Portal-Wesen), flight row for flyer/ghost, omitted = terrain.
const enemy = (type, tx, cy) => (cy === undefined ? { type, x: px(tx) + 3, cx: tx } : { type, x: px(tx) + 3, cx: tx, cy });
// Sprite spawn point: center of a cell
const spawnPoint = (tx, ty) => ({ x: px(tx) + TILE / 2, y: px(ty) + TILE / 2, cx: tx, cy: ty });
// vine (Ranke): climbable hanging from the edge column tx of an upper
// platform (top row topTy) down to bottomTy (terrain / lower platform row)
const vine = (tx, topTy, bottomTy) => ({
  x: px(tx), y: px(topTy), w: TILE, h: px(bottomTy - topTy), type: 'vine',
  cx: tx, cy: topTy, cw: 1, ch: bottomTy - topTy
});

// V15 palettes (reference style, own art): day maps = saturated turquoise
// sky, warm cream horizon, lush green hills, rich warm earth; night/dark
// maps stay readable in saturated indigo/violet/teal with warm amber
// window light (accent/accent2). groundDark is the lighter strata patch
// colour and topLight the surface highlight, as render.js uses them.
const BASE_COURSES = [
  {
    id: 'grassland', name: 'Grasland', width: px(80), ice: false, heightTiles: 27,
    theme: { skyTop: '#0fa8dd', skyBottom: '#fff0bd', ground: '#8a4f24', groundDark: '#b06a32', top: '#2fbf4a', topLight: '#8ee653', hill: '#2e9e6b', hillDark: '#1f7a4d', accent: '#ff4f7b', accent2: '#ffb703', deco: 'flowers', sun: '#ffd95e', dark: false },
    terrain: [
      seg(0, 13, 13), seg(13, 16, 13, 11), seg(16, 25, 11), seg(25, 28, 11, 13),
      seg(28, 37, 13), seg(37, 40, 13, 11), seg(40, 47, 11), seg(47, 50, 11, 13),
      seg(50, 53, 13), pit(53, 56), seg(56, 63, 13), seg(63, 66, 13, 12),
      seg(66, 73, 12), seg(73, 76, 12, 13), seg(76, 80, 13)
    ],
    platforms: [platform(22, 8), platform(37, 7), platform(51, 10, 6), platform(67, 8), platform(16, -3, 5), platform(24, -6, 5), platform(32, -8, 5), platform(38, -4, 5), platform(58, -4, 5), platform(66, -7, 5)],
    solids: [
      pipe(8, 13, 3), pipe(31, 13, 3), pipe(43, 11, 2), pipe(69, 12, 2),
      block(19, 8), block(20, 8, 'brick'), block(21, 8),
      block(41, 7), block(59, 10, 'brick'), block(60, 10), block(61, 10, 'brick'),
      block(26, -9), block(34, -11, 'brick'), block(35, -11), block(68, -10), block(42, 8, 'ropeArrow')
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRow(17, 10, 3), ...coinRow(17, -4, 3), ...coinRow(25, -7, 3), ...coinRow(67, -8, 3)
    ],
    enemies: [enemy('walker', 18), enemy('flyer', 24, 6), enemy('turtle', 30), enemy('walker', 48), enemy('turtle', 64), enemy('walker', 74), enemy('flyer', 30, -5), enemy('flyer', 64, -5)],
    starSpawns: [
      spawnPoint(9, 9), spawnPoint(20, 6), spawnPoint(18, 7), spawnPoint(32, 9),
      spawnPoint(38, 6), spawnPoint(44, 8), spawnPoint(54, 8), spawnPoint(62, 12),
      spawnPoint(70, 9), spawnPoint(68, 7), spawnPoint(0, 12), spawnPoint(75, 12),
      spawnPoint(20, -4), spawnPoint(26, -8), spawnPoint(33, -9), spawnPoint(60, -5)
    ],
    climbables: [vine(16, -3, 11), vine(62, -4, 13)],
    spawns: [px(1) + 4, px(46) + 4]
  },
  {
    id: 'underground', name: 'Untergrund', width: px(72), ice: false, heightTiles: 26,
    theme: { skyTop: '#120a38', skyBottom: '#7a2e6e', ground: '#3a4a8f', groundDark: '#5568b8', top: '#6f8dff', topLight: '#a8c6ff', hill: '#18224a', hillDark: '#121a3d', accent: '#38e1ff', accent2: '#ffb85e', deco: 'crystals', sun: '#ffe2a0', dark: true },
    terrain: [
      seg(0, 15, 13), seg(15, 18, 13, 11), seg(18, 27, 11), seg(27, 30, 11, 13),
      seg(30, 40, 13), pit(40, 43), seg(43, 52, 13), seg(52, 55, 13, 11),
      seg(55, 64, 11), seg(64, 67, 11, 13), seg(67, 72, 13)
    ],
    platforms: [platform(9, 9), platform(23, 8), platform(39, 10, 6), platform(47, 9), platform(58, 7), platform(18, -4, 5), platform(26, -7, 5), platform(34, -5, 5), platform(46, -4, 5), platform(54, -7, 5)],
    solids: [
      pipe(6, 13, 2), pipe(33, 13, 3), pipe(58, 11, 2),
      block(19, 8), block(20, 8, 'brick'), block(21, 8), block(22, 8, 'brick'),
      block(45, 10), block(46, 10, 'brick'), block(47, 10),
      block(12, 10, 'brick'), block(13, 10), block(14, 10, 'brick'),
      block(28, -10), block(35, -8, 'brick'), block(36, -8), block(18, 8, 'ropeArrow'), block(50, 6, 'ropeArrow')
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRow(19, -5, 3), ...coinRow(27, -8, 3), ...coinRow(55, -8, 3)
    ],
    enemies: [enemy('walker', 11), enemy('turtle', 23), enemy('walker', 35), enemy('spiky', 38), enemy('walker', 48), enemy('turtle', 61), enemy('ghost', 31, -4), enemy('ghost', 60, -5)],
    starSpawns: [
      spawnPoint(10, 8), spawnPoint(20, 6), spawnPoint(24, 7), spawnPoint(34, 9),
      spawnPoint(41, 9), spawnPoint(49, 8), spawnPoint(59, 8), spawnPoint(60, 6),
      spawnPoint(0, 12), spawnPoint(71, 12),
      spawnPoint(20, -6), spawnPoint(28, -9), spawnPoint(37, -6), spawnPoint(58, -8)
    ],
    spawns: [px(1) + 4, px(51) + 4]
  },
  {
    id: 'ice', name: 'Eiswelt', width: px(80), ice: true, heightTiles: 27,
    theme: { skyTop: '#1aa3e8', skyBottom: '#ffeec2', ground: '#6fb9e6', groundDark: '#9fd8f5', top: '#eefaff', topLight: '#ffffff', hill: '#4fb3d9', hillDark: '#2b84b8', accent: '#ff5a7a', accent2: '#ffb703', deco: 'snow', sun: '#ffd95e', dark: false },
    terrain: [
      seg(0, 16, 13), seg(16, 19, 13, 11), seg(19, 30, 11), seg(30, 33, 11, 13),
      seg(33, 45, 13), pit(45, 48), seg(48, 58, 13), seg(58, 61, 13, 11),
      seg(61, 71, 11), seg(71, 74, 11, 13), seg(74, 80, 13)
    ],
    platforms: [platform(11, 9), platform(24, 8), platform(44, 10, 6), platform(53, 9), platform(65, 7), platform(15, -3, 5), platform(23, -6, 5), platform(31, -8), platform(52, -4, 5), platform(60, -7, 5), platform(68, -5, 5)],
    solids: [
      pipe(7, 13, 2), pipe(37, 13, 3), pipe(66, 11, 2),
      block(21, 8), block(22, 8, 'brick'), block(23, 8),
      block(50, 10, 'brick'), block(51, 10), block(52, 10, 'brick'),
      block(25, -9), block(61, -10, 'brick'), block(62, -10), block(56, 6, 'ropeArrow')
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRow(62, 10, 3), ...coinRow(16, -4, 3), ...coinRow(24, -7, 3), ...coinRow(61, -8, 3)
    ],
    enemies: [enemy('walker', 13), enemy('turtle', 26), enemy('flyer', 35, 7), enemy('walker', 41), enemy('walker', 55), enemy('turtle', 68), enemy('flyer', 36, -5), enemy('flyer', 66, -9)],
    starSpawns: [
      spawnPoint(12, 8), spawnPoint(22, 6), spawnPoint(26, 7), spawnPoint(38, 9),
      spawnPoint(46, 9), spawnPoint(55, 8), spawnPoint(67, 8), spawnPoint(67, 6),
      spawnPoint(0, 12), spawnPoint(77, 12),
      spawnPoint(17, -5), spawnPoint(25, -8), spawnPoint(54, -5), spawnPoint(70, -6)
    ],
    climbables: [vine(19, -3, 11)],
    spawns: [px(1) + 4, px(49) + 4]
  },
  {
    id: 'pipes', name: 'Portalland', width: px(64), ice: false, heightTiles: 27,
    theme: { skyTop: '#0bb5c9', skyBottom: '#fff0bd', ground: '#7c4a26', groundDark: '#a36636', top: '#22b84f', topLight: '#7ee85a', hill: '#1f9e6e', hillDark: '#14734f', accent: '#ffb703', accent2: '#ff4f9a', deco: 'pipes', sun: '#ffd95e', dark: false },
    terrain: [seg(0, 64, 13)],
    platforms: [platform(15, 7), platform(31, 6, 5), platform(48, 7), platform(11, -4, 5), platform(19, -7, 5), platform(3, -6, 5), platform(31, -5, 5), platform(39, -8, 5), platform(47, -6, 5), platform(55, -3, 5)],
    solids: [
      pipe(5, 13, 2), pipe(11, 13, 4), pipe(18, 13, 3), pipe(24, 13, 5),
      pipe(31, 13, 3), pipe(38, 13, 4), pipe(45, 13, 3), pipe(52, 13, 4), pipe(59, 13, 2),
      block(15, 9), block(16, 9, 'brick'), block(36, 9), block(48, 9), block(49, 9, 'brick'),
      block(41, -11), block(48, -9, 'brick'), block(49, -9), block(15, 4, 'ropeArrow'), block(35, 3, 'ropeArrow')
    ],
    coins: [
      ...coinArc(40, 10, 5), ...coinRow(20, -8, 3), ...coinRow(40, -9, 3), ...coinRow(48, -7, 3)
    ],
    enemies: [enemy('walker', 14), enemy('plant', 24, 8), enemy('turtle', 28), enemy('flyer', 36, 6), enemy('walker', 42), enemy('turtle', 56), enemy('flyer', 26, -6), enemy('flyer', 53, -8)],
    starSpawns: [
      spawnPoint(12, 8), spawnPoint(17, 5), spawnPoint(25, 7), spawnPoint(35, 5),
      spawnPoint(39, 8), spawnPoint(51, 6), spawnPoint(53, 8), spawnPoint(0, 12),
      spawnPoint(61, 12),
      spawnPoint(13, -5), spawnPoint(19, -8), spawnPoint(41, -10), spawnPoint(57, -4)
    ],
    spawns: [px(1) + 4, px(34) + 4]
  },
  {
    id: 'castle', name: 'Burg', width: px(72), ice: false, heightTiles: 28,
    theme: { skyTop: '#1c0a38', skyBottom: '#a83a5e', ground: '#5e4a6e', groundDark: '#7d648c', top: '#b39cc4', topLight: '#d8c2e8', hill: '#38224a', hillDark: '#271736', accent: '#ff9a2e', accent2: '#ffd95e', deco: 'torches', sun: '#ffc46b', dark: true },
    terrain: [
      seg(0, 13, 13), pit(13, 16, true), seg(16, 27, 13), seg(27, 30, 13, 11),
      seg(30, 38, 11), pit(38, 41, true), seg(41, 51, 13), seg(51, 54, 13, 11),
      seg(54, 63, 11), seg(63, 66, 11, 13), seg(66, 72, 13)
    ],
    platforms: [platform(12, 10, 6), platform(21, 9), platform(28, 8), platform(37, 10, 6), platform(57, 8), platform(18, -3, 5), platform(26, -6, 5), platform(34, -8, 5), platform(42, -6), platform(52, -4, 5), platform(60, -7, 5)],
    solids: [
      pipe(6, 13, 3), pipe(46, 13, 3),
      block(19, 10, 'brick'), block(20, 10), block(21, 10, 'brick'),
      block(33, 8, 'brick'), block(34, 8), block(35, 8, 'brick'),
      block(61, 8), block(62, 8, 'brick'),
      block(28, -9), block(35, -11, 'brick'), block(36, -11), block(62, -10)
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRow(30, 10, 3), ...coinRow(27, -7, 3), ...coinRow(35, -9, 3), ...coinRow(61, -8, 3)
    ],
    enemies: [enemy('walker', 10), enemy('lavaBubble', 14), enemy('turtle', 23), enemy('walker', 34), enemy('spiky', 44), enemy('walker', 49), enemy('turtle', 60), enemy('ghost', 40, -4), enemy('ghost', 58, -9)],
    starSpawns: [
      spawnPoint(7, 9), spawnPoint(14, 9), spawnPoint(23, 8), spawnPoint(34, 6),
      spawnPoint(39, 9), spawnPoint(47, 9), spawnPoint(59, 7), spawnPoint(0, 12),
      spawnPoint(71, 12),
      spawnPoint(20, -4), spawnPoint(28, -8), spawnPoint(38, -9), spawnPoint(54, -5)
    ],
    climbables: [vine(18, -3, 13), vine(56, -4, 11)],
    spawns: [px(1) + 4, px(42) + 4]
  },
  {
    id: 'ghosthouse', name: 'Geisterhaus', width: px(72), ice: false, heightTiles: 27,
    theme: { skyTop: '#140a3d', skyBottom: '#8a3a72', ground: '#4a3a6e', groundDark: '#63508c', top: '#9a86c8', topLight: '#c4b2e8', hill: '#241a45', hillDark: '#1d1438', accent: '#5eeaff', accent2: '#ffb85e', deco: 'ghost', sun: '#ffe9b8', dark: true },
    terrain: [
      seg(0, 12, 13), pit(12, 15), seg(15, 24, 13), seg(24, 27, 13, 11),
      seg(27, 36, 11), seg(36, 39, 11, 13), seg(39, 48, 13), pit(48, 52),
      seg(52, 61, 13), seg(61, 64, 13, 12), seg(64, 72, 12)
    ],
    platforms: [platform(11, 10, 5), platform(20, 9), platform(30, 7), platform(42, 9), platform(47, 10, 6), platform(66, 8), platform(16, -3, 5), platform(24, -6, 5), platform(36, -4, 5), platform(44, -7, 5), platform(52, -5, 6)],
    solids: [
      pipe(5, 13, 3), pipe(32, 11, 2), pipe(56, 13, 3),
      block(17, 9), block(18, 9, 'brick'), block(19, 9),
      block(40, 10), block(41, 10, 'brick'), block(67, 9),
      block(26, -9), block(45, -10, 'brick'), block(46, -10), block(36, 8, 'ropeArrow')
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRow(65, 11, 3), ...coinRow(17, -4, 3), ...coinRow(25, -7, 3), ...coinRow(45, -8, 3)
    ],
    enemies: [enemy('ghost', 23, 6), enemy('walker', 22), enemy('spiky', 35), enemy('ghost', 45, 6), enemy('walker', 58), enemy('ghost', 68, 6), enemy('ghost', 32, -3), enemy('ghost', 60, -7)],
    starSpawns: [
      spawnPoint(6, 8), spawnPoint(13, 8), spawnPoint(21, 7), spawnPoint(31, 6),
      spawnPoint(38, 10), spawnPoint(43, 8), spawnPoint(50, 8), spawnPoint(57, 8),
      spawnPoint(67, 7), spawnPoint(0, 12), spawnPoint(70, 11),
      spawnPoint(18, -5), spawnPoint(26, -8), spawnPoint(38, -5), spawnPoint(55, -6)
    ],
    climbables: [vine(16, -3, 13)],
    spawns: [px(1) + 4, px(59) + 4]
  },
  {
    id: 'fortress', name: 'Festung', width: px(76), ice: false, heightTiles: 28,
    theme: { skyTop: '#1a0a38', skyBottom: '#b03a52', ground: '#5c4048', groundDark: '#7a5560', top: '#b07a86', topLight: '#d8a8b2', hill: '#331c30', hillDark: '#28152a', accent: '#ff7a2e', accent2: '#ffd95e', deco: 'fortress', sun: '#ffc46b', dark: true },
    terrain: [
      seg(0, 14, 13), pit(14, 18, true), seg(18, 28, 13), seg(28, 31, 13, 11),
      seg(31, 40, 11), pit(40, 43, true), seg(43, 52, 13), seg(52, 55, 13, 11),
      seg(55, 64, 11), seg(64, 67, 11, 13), seg(67, 76, 13)
    ],
    platforms: [platform(13, 10, 6), platform(22, 9), platform(34, 7), platform(39, 9, 5), platform(47, 9), platform(58, 7), platform(69, 9), platform(21, -4, 5), platform(29, -7, 5), platform(37, -9, 5), platform(45, -7), platform(57, -5, 5), platform(65, -8, 5)],
    solids: [
      pipe(6, 13, 3), pipe(24, 13, 2), pipe(60, 11, 2),
      block(19, 10), block(20, 10, 'brick'), block(36, 8),
      block(44, 10, 'brick'), block(45, 10), block(70, 10),
      block(31, -10), block(38, -12, 'brick'), block(39, -12), block(67, -11), block(25, 6, 'ropeArrow'), block(61, 4, 'ropeArrow')
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRow(68, 12, 3), ...coinRow(30, -8, 3), ...coinRow(38, -10, 3), ...coinRow(66, -9, 3)
    ],
    enemies: [enemy('walker', 10), enemy('lavaBubble', 16), enemy('spiky', 21), enemy('plant', 24, 11), enemy('turtle', 37), enemy('lavaBubble', 41), enemy('spiky', 57), enemy('walker', 72), enemy('ghost', 50, -9), enemy('ghost', 63, -6)],
    starSpawns: [
      spawnPoint(7, 8), spawnPoint(16, 6), spawnPoint(23, 8), spawnPoint(36, 5),
      spawnPoint(41, 7), spawnPoint(49, 8), spawnPoint(59, 5), spawnPoint(71, 8),
      spawnPoint(0, 12), spawnPoint(74, 12),
      spawnPoint(23, -5), spawnPoint(31, -9), spawnPoint(41, -10), spawnPoint(59, -6)
    ],
    spawns: [px(1) + 4, px(73) + 4]
  },
  {
    id: 'sky', name: 'Wolkenhimmel', width: px(80), ice: false, heightTiles: 30,
    theme: { skyTop: '#0f9fe8', skyBottom: '#ffeec2', ground: '#6fa8d8', groundDark: '#94c4ec', top: '#f2fbff', topLight: '#ffffff', hill: '#7cc4ec', hillDark: '#4a9ad8', accent: '#ff4f7b', accent2: '#ffb703', deco: 'clouds', sun: '#ffd95e', dark: false },
    terrain: [
      seg(0, 12, 13), pit(12, 16), seg(16, 26, 12), pit(26, 30),
      seg(30, 40, 13), pit(40, 45), seg(45, 55, 11), pit(55, 59),
      seg(59, 69, 12), pit(69, 72), seg(72, 80, 13)
    ],
    platforms: [
      platform(11, 10, 6), platform(20, 8), platform(25, 10, 6), platform(34, 9),
      platform(39, 10, 7), platform(48, 7), platform(54, 9, 6), platform(62, 8),
      platform(68, 10, 5),
      platform(6, -4, 5), platform(14, -7, 5), platform(26, -3, 5), platform(34, -6, 5), platform(42, -8, 5), platform(47, -5, 5), platform(55, -8, 5), platform(63, -10, 5), platform(71, -7, 5)
    ],
    solids: [
      pipe(5, 13, 2), pipe(50, 11, 2),
      block(18, 9), block(19, 9, 'brick'), block(32, 10), block(33, 10, 'brick'),
      block(60, 9), block(61, 9, 'brick'), block(75, 10), block(76, 10, 'brick'),
      block(36, -9), block(43, -11, 'brick'), block(44, -11), block(57, -12), block(51, 4, 'ropeArrow')
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRow(74, 12, 3), ...coinRow(15, -8, 3), ...coinRow(35, -7, 3), ...coinRow(56, -9, 3)
    ],
    enemies: [enemy('flyer', 14, 7), enemy('walker', 22), enemy('flyer', 28, 6), enemy('turtle', 36), enemy('flyer', 42, 7), enemy('spiky', 53), enemy('flyer', 57, 6), enemy('walker', 66), enemy('flyer', 70, 7), enemy('flyer', 22, -6), enemy('flyer', 60, -5)],
    starSpawns: [
      spawnPoint(6, 9), spawnPoint(13, 8), spawnPoint(22, 6), spawnPoint(28, 5),
      spawnPoint(36, 7), spawnPoint(42, 8), spawnPoint(49, 6), spawnPoint(56, 7),
      spawnPoint(64, 6), spawnPoint(70, 8), spawnPoint(0, 12), spawnPoint(78, 12),
      spawnPoint(8, -5), spawnPoint(36, -8), spawnPoint(57, -10), spawnPoint(65, -11)
    ],
    climbables: [vine(10, -4, 13), vine(30, -3, 10)],
    spawns: [px(1) + 4, px(73) + 4]
  },
  {
    id: 'desert', name: 'Wüste', width: px(72), ice: false, heightTiles: 26,
    theme: { skyTop: '#0fa8c9', skyBottom: '#ffe3a3', ground: '#c47a34', groundDark: '#e09a4e', top: '#f7c95e', topLight: '#ffe08a', hill: '#d98e4a', hillDark: '#b06a2e', accent: '#0e9e8a', accent2: '#ff5a3c', deco: 'desert', sun: '#ffdf7e', dark: false },
    terrain: [
      seg(0, 16, 13), seg(16, 20, 13, 10), seg(20, 30, 10), seg(30, 34, 10, 13),
      seg(34, 42, 13), pit(42, 45), seg(45, 54, 13), seg(54, 57, 13, 11),
      seg(57, 65, 11), seg(65, 68, 11, 13), seg(68, 72, 13)
    ],
    platforms: [platform(8, 9), platform(24, 6), platform(37, 9), platform(41, 10, 5), platform(49, 9), platform(60, 7), platform(12, -2, 5), platform(20, -5, 5), platform(28, -7), platform(48, -3, 5), platform(56, -6, 5), platform(64, -4, 5)],
    solids: [
      pipe(5, 13, 3), pipe(27, 10, 2), pipe(47, 13, 2),
      block(12, 10), block(13, 10, 'brick'),
      block(21, 7), block(22, 7, 'brick'), block(23, 7),
      block(39, 10), block(62, 8), block(63, 8, 'brick'),
      block(22, -8), block(29, -10), block(58, -9), block(52, 6, 'ropeArrow')
    ],
    coins: [
      ...coinStairs(16, 11, 4), ...coinRow(58, 10, 3), ...coinRow(21, -6, 3), ...coinRow(57, -7, 3)
    ],
    enemies: [enemy('walker', 11), enemy('flyer', 18, 6), enemy('walker', 25), enemy('spiky', 39), enemy('flyer', 43, 7), enemy('turtle', 52), enemy('spiky', 64), enemy('flyer', 34, -5), enemy('flyer', 62, -8)],
    starSpawns: [
      spawnPoint(6, 8), spawnPoint(10, 7), spawnPoint(25, 5), spawnPoint(29, 4),
      spawnPoint(38, 8), spawnPoint(43, 8), spawnPoint(50, 8), spawnPoint(62, 5),
      spawnPoint(0, 12), spawnPoint(71, 12),
      spawnPoint(14, -3), spawnPoint(22, -7), spawnPoint(50, -4), spawnPoint(66, -5)
    ],
    climbables: [vine(16, -2, 13)],
    spawns: [px(1) + 4, px(66) + 4]
  },
  {
    id: 'jungle', name: 'Dschungel', width: px(76), ice: false, heightTiles: 29,
    theme: { skyTop: '#0bb58a', skyBottom: '#e8f7b8', ground: '#5a3a22', groundDark: '#7c522e', top: '#1fa84f', topLight: '#5ee86a', hill: '#14734f', hillDark: '#0b5238', accent: '#ff5a8a', accent2: '#ffb703', deco: 'jungle', sun: '#ffe27a', dark: false },
    terrain: [
      seg(0, 13, 13), seg(13, 16, 13, 11), seg(16, 25, 11), pit(25, 28),
      seg(28, 37, 12), seg(37, 40, 12, 10), seg(40, 49, 10), seg(49, 52, 10, 13),
      seg(52, 61, 13), pit(61, 65), seg(65, 76, 13)
    ],
    platforms: [platform(6, 9), platform(19, 7), platform(24, 9, 5), platform(32, 8), platform(43, 6), platform(55, 9), platform(60, 10, 6), platform(14, -4, 5), platform(22, -7, 5), platform(30, -9, 5), platform(38, -7, 5), platform(46, -5), platform(52, -3, 5), platform(60, -6, 5), platform(68, -8, 5)],
    solids: [
      pipe(4, 13, 3), pipe(21, 11, 3), pipe(46, 10, 2), pipe(57, 13, 2),
      block(9, 10), block(10, 10, 'brick'), block(30, 9), block(31, 9, 'brick'),
      block(67, 10), block(68, 10, 'brick'), block(69, 10),
      block(24, -10), block(31, -12, 'brick'), block(32, -12), block(62, -9)
    ],
    coins: [
      ...coinRow(17, 10, 3), ...coinRow(66, 12, 3), ...coinRow(23, -8, 3), ...coinRow(31, -10, 3), ...coinRow(61, -7, 3)
    ],
    enemies: [enemy('plant', 4, 10), enemy('walker', 18), enemy('flyer', 26, 5), enemy('turtle', 34), enemy('plant', 46, 8), enemy('spiky', 59), enemy('flyer', 63, 7), enemy('walker', 70), enemy('flyer', 42, -9), enemy('flyer', 64, -4)],
    starSpawns: [
      spawnPoint(8, 7), spawnPoint(20, 6), spawnPoint(27, 7), spawnPoint(34, 6),
      spawnPoint(44, 5), spawnPoint(53, 9), spawnPoint(62, 8), spawnPoint(68, 8),
      spawnPoint(0, 12), spawnPoint(74, 12),
      spawnPoint(16, -5), spawnPoint(24, -9), spawnPoint(54, -4), spawnPoint(70, -9)
    ],
    climbables: [vine(14, -4, 12), vine(52, -3, 13)],
    spawns: [px(1) + 4, px(73) + 4]
  },
  {
    id: 'beach', name: 'Strand', width: px(72), ice: false, heightTiles: 25,
    theme: { skyTop: '#0aa8e0', skyBottom: '#ffe9ae', ground: '#d99a4e', groundDark: '#f0bc6e', top: '#ffe08a', topLight: '#fff0b8', hill: '#1fbfa8', hillDark: '#0e8a7d', accent: '#ff5a3c', accent2: '#ff4f9a', deco: 'beach', sun: '#ffd95e', dark: false },
    terrain: [
      seg(0, 14, 13), waterPit(14, 18), seg(18, 27, 13), seg(27, 30, 13, 11),
      seg(30, 38, 11), waterPit(38, 42), seg(42, 51, 13), seg(51, 54, 13, 12),
      seg(54, 62, 12), waterPit(62, 65), seg(65, 72, 13)
    ],
    platforms: [platform(13, 10, 6), platform(21, 9), platform(33, 7), platform(37, 9, 6), platform(46, 9), platform(57, 8), platform(61, 10, 5), platform(20, -3, 5), platform(28, -6, 5), platform(36, -8), platform(45, -3, 5), platform(53, -6, 5), platform(61, -4, 5)],
    solids: [
      pipe(6, 13, 2), pipe(24, 13, 3), pipe(48, 13, 2),
      block(10, 10), block(11, 10, 'brick'),
      block(31, 8), block(32, 8, 'brick'),
      block(66, 10), block(67, 10, 'brick'),
      block(30, -9), block(55, -9), block(24, 6, 'ropeArrow'), block(49, 6, 'ropeArrow')
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRow(30, 10, 3), ...coinRow(21, -4, 3), ...coinRow(29, -7, 3), ...coinRow(54, -7, 3)
    ],
    enemies: [enemy('turtle', 10), enemy('flyer', 16, 5), enemy('walker', 22), enemy('turtle', 35), enemy('flyer', 40, 5), enemy('walker', 50), enemy('spiky', 60), enemy('turtle', 69), enemy('flyer', 40, -5), enemy('flyer', 58, -9)],
    starSpawns: [
      spawnPoint(7, 9), spawnPoint(16, 7), spawnPoint(22, 7), spawnPoint(34, 6),
      spawnPoint(39, 7), spawnPoint(47, 8), spawnPoint(58, 6), spawnPoint(63, 8),
      spawnPoint(0, 12), spawnPoint(71, 12),
      spawnPoint(22, -5), spawnPoint(30, -8), spawnPoint(47, -4), spawnPoint(63, -5)
    ],
    spawns: [px(1) + 4, px(66) + 4]
  },
  {
    id: 'volcano', name: 'Vulkan', width: px(76), ice: false, heightTiles: 28,
    theme: { skyTop: '#260a30', skyBottom: '#c94a2e', ground: '#4a2a2e', groundDark: '#6b3d3a', top: '#f95d22', topLight: '#ffb03a', hill: '#33161f', hillDark: '#221017', accent: '#ffd23e', accent2: '#ff8a3d', deco: 'volcano', sun: '#ffb03a', dark: true },
    terrain: [
      seg(0, 12, 13), pit(12, 17, true), seg(17, 26, 13), seg(26, 29, 13, 11),
      seg(29, 37, 11), pit(37, 41, true), seg(41, 50, 12), seg(50, 53, 12, 10),
      seg(53, 61, 10), pit(61, 66, true), seg(66, 76, 13)
    ],
    platforms: [
      platform(11, 10, 7), platform(20, 9), platform(32, 7), platform(36, 9, 6),
      platform(44, 8), platform(56, 6), platform(60, 9, 7), platform(70, 9),
      platform(19, -4, 5), platform(27, -7, 5), platform(35, -9, 5), platform(43, -7, 5), platform(55, -6, 5), platform(63, -9, 5), platform(71, -7, 5)
    ],
    solids: [
      pipe(5, 13, 3), pipe(23, 13, 2), pipe(57, 10, 2),
      block(8, 10), block(9, 10, 'brick'),
      block(30, 8), block(31, 8, 'brick'),
      block(45, 9), block(71, 10),
      block(29, -10), block(36, -12, 'brick'), block(37, -12), block(65, -12), block(23, 6, 'ropeArrow'), block(59, 3, 'ropeArrow')
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRow(67, 12, 3), ...coinRow(28, -8, 3), ...coinRow(36, -10, 3), ...coinRow(64, -10, 3)
    ],
    enemies: [enemy('lavaBubble', 14), enemy('walker', 20), enemy('flyer', 33, 5), enemy('lavaBubble', 39), enemy('turtle', 47), enemy('spiky', 59), enemy('lavaBubble', 63), enemy('walker', 73), enemy('flyer', 47, -9), enemy('flyer', 61, -4)],
    starSpawns: [
      spawnPoint(6, 8), spawnPoint(14, 6), spawnPoint(22, 7), spawnPoint(33, 6),
      spawnPoint(39, 7), spawnPoint(46, 7), spawnPoint(58, 4), spawnPoint(63, 6),
      spawnPoint(71, 8), spawnPoint(0, 12), spawnPoint(75, 12),
      spawnPoint(21, -5), spawnPoint(29, -9), spawnPoint(45, -8), spawnPoint(73, -8)
    ],
    spawns: [px(1) + 4, px(66) + 4]
  },
  {
    id: 'mushrooms', name: 'Pilzwald', width: px(72), ice: false, heightTiles: 26,
    theme: { skyTop: '#12a8dd', skyBottom: '#fff0c2', ground: '#7c4a2e', groundDark: '#a3663e', top: '#e83e4f', topLight: '#ff7a6b', hill: '#2e9e5b', hillDark: '#1c7340', accent: '#ffcf3e', accent2: '#ff4f9a', deco: 'mushrooms', sun: '#ffd95e', dark: false },
    terrain: [
      seg(0, 15, 13), seg(15, 18, 13, 11), seg(18, 27, 11), pit(27, 30),
      seg(30, 39, 13), seg(39, 42, 13, 10), seg(42, 51, 10), seg(51, 54, 10, 13),
      seg(54, 63, 13), pit(63, 66), seg(66, 72, 13)
    ],
    platforms: [platform(7, 9), platform(21, 7), platform(26, 10, 5), platform(33, 9), platform(45, 6), platform(57, 9), platform(62, 10, 5), platform(16, -3, 5), platform(24, -6, 5), platform(32, -8), platform(39, -6, 5), platform(47, -4), platform(54, -3, 5), platform(62, -6, 5)],
    solids: [
      pipe(11, 13, 3), pipe(24, 11, 2), pipe(48, 10, 3),
      block(4, 10), block(5, 10, 'brick'),
      block(31, 10), block(32, 10, 'brick'),
      block(55, 10), block(56, 10, 'brick'),
      block(68, 10), block(69, 10, 'brick'),
      block(26, -9), block(64, -9)
    ],
    coins: [
      ...coinRow(42, 9, 3), ...coinRow(67, 12, 3), ...coinRow(17, -4, 3), ...coinRow(25, -7, 3), ...coinRow(63, -7, 3)
    ],
    enemies: [enemy('walker', 13), enemy('turtle', 20), enemy('flyer', 28, 7), enemy('walker', 36), enemy('spiky', 44), enemy('flyer', 50, 3), enemy('turtle', 60), enemy('walker', 70), enemy('flyer', 36, -5), enemy('flyer', 58, -8)],
    starSpawns: [
      spawnPoint(9, 7), spawnPoint(12, 8), spawnPoint(23, 5), spawnPoint(28, 8),
      spawnPoint(34, 8), spawnPoint(46, 5), spawnPoint(59, 7), spawnPoint(64, 8),
      spawnPoint(0, 12), spawnPoint(71, 12),
      spawnPoint(18, -5), spawnPoint(26, -8), spawnPoint(56, -4), spawnPoint(64, -8)
    ],
    climbables: [vine(16, -3, 12), vine(54, -3, 13)],
    spawns: [px(1) + 4, px(66) + 4]
  },
  {
    id: 'night', name: 'Nacht', width: px(76), ice: false, heightTiles: 29,
    theme: { skyTop: '#0d0a45', skyBottom: '#8a3a7d', ground: '#2e4a5e', groundDark: '#40667c', top: '#3f9e8a', topLight: '#7dd8b8', hill: '#16265c', hillDark: '#0f1a42', accent: '#ffb85e', accent2: '#7df0ff', deco: 'night', sun: '#ffe9b8', dark: true },
    terrain: [
      seg(0, 14, 13), seg(14, 17, 13, 11), seg(17, 26, 11), pit(26, 29),
      seg(29, 38, 13), seg(38, 41, 13, 11), seg(41, 50, 11), pit(50, 54),
      seg(54, 63, 12), seg(63, 66, 12, 13), seg(66, 76, 13)
    ],
    platforms: [platform(8, 9), platform(20, 7), platform(25, 10, 5), platform(32, 9), platform(44, 7), platform(49, 10, 6), platform(57, 8), platform(69, 9), platform(14, -4, 5), platform(22, -7, 5), platform(30, -9, 5), platform(38, -7), platform(43, -5, 5), platform(51, -8, 5), platform(59, -6, 5), platform(67, -8, 5)],
    solids: [
      pipe(5, 13, 2), pipe(23, 11, 2), pipe(46, 11, 3),
      block(11, 10), block(12, 10, 'brick'),
      block(30, 10), block(31, 10, 'brick'),
      block(59, 9), block(71, 10),
      block(24, -10), block(31, -12, 'brick'), block(32, -12), block(53, -11), block(47, 4, 'ropeArrow')
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRow(67, 12, 3), ...coinRow(23, -8, 3), ...coinRow(31, -10, 3), ...coinRow(52, -9, 3)
    ],
    enemies: [enemy('ghost', 12, 6), enemy('walker', 19), enemy('ghost', 27, 7), enemy('spiky', 35), enemy('flyer', 43, 5), enemy('ghost', 52, 7), enemy('walker', 60), enemy('ghost', 71, 6), enemy('ghost', 36, -4), enemy('ghost', 63, -9)],
    starSpawns: [
      spawnPoint(10, 7), spawnPoint(22, 3), spawnPoint(27, 8), spawnPoint(33, 8),
      spawnPoint(45, 5), spawnPoint(51, 8), spawnPoint(59, 6), spawnPoint(70, 8),
      spawnPoint(0, 12), spawnPoint(75, 12),
      spawnPoint(16, -5), spawnPoint(24, -9), spawnPoint(45, -6), spawnPoint(69, -9)
    ],
    climbables: [vine(14, -4, 13)],
    spawns: [px(1) + 4, px(74) + 4]
  },
  {
    id: 'cave', name: 'Höhle', width: px(72), ice: false, heightTiles: 28,
    theme: { skyTop: '#0a0a38', skyBottom: '#6e2e6e', ground: '#1f4a52', groundDark: '#2e6b6e', top: '#2ec4a8', topLight: '#7df0d0', hill: '#0a2a36', hillDark: '#08222e', accent: '#4df0ff', accent2: '#ffb85e', deco: 'crystals', sun: '#ffe2a0', dark: true },
    terrain: [
      seg(0, 13, 13), pit(13, 16), seg(16, 25, 12), seg(25, 28, 12, 10),
      seg(28, 37, 10), seg(37, 40, 10, 13), seg(40, 48, 13), pit(48, 52),
      seg(52, 60, 11), seg(60, 63, 11, 13), seg(63, 72, 13)
    ],
    platforms: [platform(6, 9), platform(12, 10, 5), platform(19, 8), platform(31, 6), platform(43, 9), platform(47, 10, 6), platform(53, 7), platform(66, 9), platform(14, -3, 5), platform(22, -6, 5), platform(30, -8, 5), platform(38, -6, 5), platform(46, -5), platform(52, -4, 5), platform(60, -7, 5)],
    solids: [
      pipe(3, 13, 3), pipe(21, 12, 2), pipe(34, 10, 2), pipe(57, 11, 3),
      block(10, 10), block(11, 10, 'brick'),
      block(41, 10), block(42, 10, 'brick'),
      block(64, 10), block(65, 10, 'brick'),
      block(24, -9), block(31, -11, 'brick'), block(32, -11), block(62, -10), block(56, 4, 'ropeArrow')
    ],
    coins: [
      ...coinRow(17, 11, 3), ...coinRow(64, 12, 3), ...coinRow(23, -7, 3), ...coinRow(31, -9, 3), ...coinRow(61, -8, 3)
    ],
    enemies: [enemy('spiky', 11), enemy('walker', 18), enemy('ghost', 24, 6), enemy('spiky', 30), enemy('turtle', 45), enemy('ghost', 50, 7), enemy('plant', 57, 8), enemy('walker', 68), enemy('ghost', 42, -8), enemy('ghost', 58, -3)],
    starSpawns: [
      spawnPoint(8, 7), spawnPoint(14, 8), spawnPoint(20, 7), spawnPoint(33, 4),
      spawnPoint(44, 8), spawnPoint(49, 8), spawnPoint(57, 5), spawnPoint(67, 8),
      spawnPoint(0, 12), spawnPoint(71, 12),
      spawnPoint(16, -4), spawnPoint(24, -8), spawnPoint(54, -5), spawnPoint(62, -9)
    ],
    climbables: [vine(18, -3, 12)],
    spawns: [px(1) + 4, px(69) + 4]
  },
  {
    // Cyberpunk-Stadt (V9): rain-slick night city. Street level (row 13)
    // alternates with rooftops (rows 10-12) and alley pits; the lower
    // platforms are fire-escape landings / billboards reached via the
    // Portal-Sockel, the upper tier is a rooftop chain entered west via
    // a neon cable (vine, edge column 19 down to the row-10 rooftop) and
    // east via a rope-arrow block (edge column 73 of the row -3 rooftop,
    // reached from the fire escape at row 9). Theme fields for render:
    // deco 'cybercity' + weather 'rain' + mood 'night' + dark, neon
    // accent (pink) / accent2 (cyan); all other fields as usual.
    id: 'cybercity', name: 'Cyberpunk-Stadt', width: px(76), ice: false, heightTiles: 29,
    theme: { skyTop: '#160a3d', skyBottom: '#e84a7d', ground: '#23204d', groundDark: '#35306e', top: '#00e5ff', topLight: '#a8fbff', hill: '#180e3d', hillDark: '#120a33', accent: '#ff2ea6', accent2: '#00e5ff', deco: 'cybercity', weather: 'rain', mood: 'night', sun: '#ffb03a', dark: true },
    terrain: [
      seg(0, 13, 13), seg(13, 17, 13, 10), seg(17, 26, 10), pit(26, 29),
      seg(29, 38, 13), seg(38, 41, 13, 11), seg(41, 50, 11), pit(50, 54),
      seg(54, 63, 12), seg(63, 66, 12, 13), seg(66, 76, 13)
    ],
    platforms: [
      platform(7, 8), platform(25, 10, 5), platform(31, 8), platform(42, 7),
      platform(49, 10, 6), platform(56, 7), platform(69, 9),
      platform(15, -4, 5), platform(23, -7, 5), platform(31, -9, 5),
      platform(39, -7, 4), platform(47, -5, 5), platform(55, -8, 5),
      platform(63, -6, 5), platform(69, -3, 5)
    ],
    solids: [
      pipe(5, 13, 3), pipe(22, 10, 2), pipe(46, 11, 2), pipe(70, 13, 2),
      block(11, 10), block(12, 10, 'brick'),
      block(35, 10), block(36, 10, 'brick'),
      block(61, 9), block(62, 9, 'brick'),
      block(25, -10), block(26, -10, 'brick'), block(33, -12), block(57, -11),
      block(73, 6, 'ropeArrow')
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinStairs(13, 12, 3), ...coinRow(30, 12, 3),
      ...coinRow(24, -8, 3), ...coinRow(56, -9, 3)
    ],
    enemies: [
      enemy('walker', 18), enemy('plant', 22, 8), enemy('flyer', 27, 6),
      enemy('turtle', 35), enemy('spiky', 44), enemy('flyer', 52, 6),
      enemy('walker', 60), enemy('walker', 67),
      enemy('flyer', 33, -11), enemy('flyer', 65, -9)
    ],
    starSpawns: [
      spawnPoint(6, 8), spawnPoint(20, 8), spawnPoint(27, 8),
      spawnPoint(44, 5), spawnPoint(52, 8), spawnPoint(59, 5),
      spawnPoint(71, 7), spawnPoint(0, 12), spawnPoint(75, 12),
      spawnPoint(17, -6), spawnPoint(25, -9), spawnPoint(32, -11),
      spawnPoint(57, -10), spawnPoint(65, -8), spawnPoint(71, -5)
    ],
    climbables: [vine(19, -4, 10)],
    spawns: [px(1) + 4, px(66) + 4]
  },
  {
    // Weihnachtsmarkt / Winter-Wunderland (V13.5, Leon): Buden-Daecher als
    // Plateaus, Tannenbaum-Aufstieg, Riesenrad-Silhouette im Hintergrund,
    // Lichterketten, Schnee (ice=false, fair), warme Fenster.
    id: 'christmas', name: 'Weihnachtsmarkt', width: px(76), ice: false, heightTiles: 29,
    theme: { skyTop: '#0a2450', skyBottom: '#2a5a8f', ground: '#6b4028', groundDark: '#8a5636', top: '#f4fbff', topLight: '#ffffff', hill: '#174a5e', hillDark: '#0f3547', accent: '#ffc93e', accent2: '#ff4757', deco: 'christmas', weather: 'snow', mood: 'night', sun: '#ffe2a0', dark: true },
    terrain: [
      seg(0, 14, 13), seg(14, 17, 13, 11), seg(17, 27, 11), pit(27, 30),
      seg(30, 40, 13), seg(40, 43, 13, 11), seg(43, 52, 11), pit(52, 55),
      seg(55, 64, 12), seg(64, 67, 12, 13), seg(67, 76, 13)
    ],
    platforms: [
      platform(8, 9), platform(21, 8), platform(34, 9), platform(46, 8),
      platform(58, 8), platform(69, 9),
      platform(14, -3, 5), platform(22, -6, 5), platform(30, -8, 5),
      platform(38, -6, 5), platform(46, -5, 5), platform(54, -7, 5), platform(62, -4, 5)
    ],
    solids: [
      pipe(5, 13, 2), pipe(33, 13, 3), pipe(60, 12, 2),
      block(18, 8), block(19, 8, 'brick'), block(20, 8),
      block(44, 8), block(45, 8, 'brick'),
      block(74, 9), block(24, -9), block(32, -11, 'brick'), block(56, -10),
      block(64, 6, 'ropeArrow')
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRow(35, 12, 3), ...coinRow(68, 12, 3),
      ...coinRow(23, -7, 3), ...coinRow(55, -8, 3)
    ],
    enemies: [
      enemy('walker', 12), enemy('turtle', 24), enemy('flyer', 36, 7),
      enemy('walker', 48), enemy('turtle', 62), enemy('walker', 72),
      enemy('flyer', 32, -9), enemy('flyer', 60, -8)
    ],
    starSpawns: [
      spawnPoint(9, 7), spawnPoint(22, 6), spawnPoint(28, 9),
      spawnPoint(38, 8), spawnPoint(47, 6), spawnPoint(59, 6),
      spawnPoint(70, 7), spawnPoint(0, 12), spawnPoint(75, 12),
      spawnPoint(16, -5), spawnPoint(24, -8), spawnPoint(48, -7), spawnPoint(64, -6)
    ],
    climbables: [vine(18, -3, 11)],
    spawns: [px(1) + 4, px(66) + 4]
  }
];

// --- V8 eastern extension -------------------------------------------------
// One spec per course: themed pit hazard, optional horizontal mirror,
// which upper-tier entry (vine / rope-arrow) sits at the west end (the
// other one goes to the east end), theme enemies for the new segment and
// how many V7 coins to keep so the total stays within 8-15 (the dropped
// tail is always whole coin formations; see header).
const EXTENSION_SPECS = {
  grassland:  { hazard: 'pit',   mirror: false, vineFirst: true,  ground: ['walker', 'turtle'], air: 'flyer', extra: 'plant',      coinKeep: 12 },
  underground:{ hazard: 'pit',   mirror: true,  vineFirst: false, ground: ['walker', 'spiky'],  air: 'ghost', extra: 'walker',     coinKeep: 12 },
  ice:        { hazard: 'pit',   mirror: true,  vineFirst: true,  ground: ['walker', 'turtle'], air: 'flyer', extra: 'walker',     coinKeep: 12 },
  pipes:      { hazard: 'none',  mirror: false, vineFirst: false, ground: ['walker', 'turtle'], air: 'flyer', extra: 'plant',      coinKeep: 11 },
  castle:     { hazard: 'lava',  mirror: true,  vineFirst: true,  ground: ['walker', 'spiky'],  air: 'ghost', extra: 'lavaBubble', coinKeep: 12 },
  ghosthouse: { hazard: 'pit',   mirror: false, vineFirst: false, ground: ['walker', 'spiky'],  air: 'ghost', extra: 'walker',     coinKeep: 12 },
  fortress:   { hazard: 'lava',  mirror: false, vineFirst: false, ground: ['spiky', 'turtle'],  air: 'ghost', extra: 'lavaBubble', coinKeep: 12 },
  sky:        { hazard: 'pit',   mirror: true,  vineFirst: true,  ground: ['walker', 'spiky'],  air: 'flyer', extra: 'flyer',      coinKeep: 12 },
  desert:     { hazard: 'pit',   mirror: true,  vineFirst: false, ground: ['walker', 'spiky'],  air: 'flyer', extra: 'turtle',     coinKeep: 10 },
  jungle:     { hazard: 'pit',   mirror: false, vineFirst: true,  ground: ['walker', 'turtle'], air: 'flyer', extra: 'plant',      coinKeep: 12 },
  beach:      { hazard: 'water', mirror: true,  vineFirst: false, ground: ['turtle', 'walker'], air: 'flyer', extra: 'turtle',     coinKeep: 12 },
  volcano:    { hazard: 'lava',  mirror: true,  vineFirst: true,  ground: ['walker', 'spiky'],  air: 'flyer', extra: 'lavaBubble', coinKeep: 12 },
  mushrooms:  { hazard: 'pit',   mirror: false, vineFirst: true,  ground: ['walker', 'turtle'], air: 'flyer', extra: 'walker',     coinKeep: 12 },
  night:      { hazard: 'pit',   mirror: true,  vineFirst: false, ground: ['walker', 'spiky'],  air: 'ghost', extra: 'walker',     coinKeep: 12 },
  cave:       { hazard: 'pit',   mirror: false, vineFirst: false, ground: ['spiky', 'walker'],  air: 'ghost', extra: 'plant',      coinKeep: 12 },
  cybercity:  { hazard: 'pit',   mirror: true,  vineFirst: false, ground: ['walker', 'spiky'],  air: 'flyer', extra: 'plant',      coinKeep: 12 },
  christmas:  { hazard: 'pit',   mirror: false, vineFirst: true,  ground: ['walker', 'turtle'], air: 'flyer', extra: 'plant',      coinKeep: 12 }
};

// Terrain surface row at a tile position (fractional on slopes), or
// Infinity inside a pit. Local copy so courses.js stays self-contained.
function terrainRowAt(terrain, tileX) {
  for (const s of terrain) {
    const x1 = s.x1 / TILE, x2 = s.x2 / TILE;
    if (tileX >= x1 && tileX < x2) {
      if (s.pit) return Infinity;
      return (s.y1 + (s.y2 - s.y1) * ((tileX - x1) / (x2 - x1))) / TILE;
    }
  }
  return Infinity;
}

// Mirror an extension bundle horizontally inside [X, X+E). Plant enemies
// keep the left cell of their Portal-Sockel so they stay centered on it.
function mirrorExtension(ext, X, E) {
  const flipSpan = (cx, cw) => X + E - (cx - X) - cw;
  const byPos = (a, b) => a.x - b.x || a.y - b.y;
  return {
    terrain: ext.terrain.map(s => ({
      ...s,
      x1: px(X + E - (s.x2 / TILE - X)), x2: px(X + E - (s.x1 / TILE - X)),
      ...(s.pit ? {} : { y1: s.y2, y2: s.y1 })
    })).sort((a, b) => a.x1 - b.x1),
    platforms: ext.platforms.map(p => ({ ...p, cx: flipSpan(p.cx, p.cw), x: px(flipSpan(p.cx, p.cw)) })).sort(byPos),
    solids: ext.solids.map(s => ({ ...s, cx: flipSpan(s.cx, s.cw), x: px(flipSpan(s.cx, s.cw)) })).sort(byPos),
    coins: ext.coins.map(c => ({ ...c, cx: flipSpan(c.cx, 1), x: px(flipSpan(c.cx, 1)) + TILE / 2 })),
    enemies: ext.enemies.map(e => {
      const cx = e.type === 'plant' ? flipSpan(e.cx, 2) : flipSpan(e.cx, 1);
      return { ...e, cx, x: px(cx) + 3 };
    }),
    starSpawns: ext.starSpawns.map(s => ({ ...s, cx: flipSpan(s.cx, 1), x: px(flipSpan(s.cx, 1)) + TILE / 2 })),
    climbables: ext.climbables.map(c => ({ ...c, cx: flipSpan(c.cx, c.cw), x: px(flipSpan(c.cx, c.cw)) })).sort(byPos)
  };
}

// Safe player-spawn tile nearest the opposite side of the loop from
// player 1: solid, near-flat terrain, no solid/platform overlapping a
// big-form player box (44x72), no enemy within 2 tiles, not next to P1.
function oppositeSpawnTile(course) {
  const total = course.width / TILE;
  const p1Tile = Math.floor(course.spawns[0] / TILE);
  const wrappedDist = (a, b) => Math.min(Math.abs(a - b), total - Math.abs(a - b));
  const candidates = Array.from({ length: total }, (_, t) => t)
    .sort((a, b) => Math.abs(a + 0.5 - total / 2) - Math.abs(b + 0.5 - total / 2) || a - b);
  for (const t of candidates) {
    const ground = terrainRowAt(course.terrain, t + 0.5);
    if (!Number.isFinite(ground)) continue;
    if (Math.abs(terrainRowAt(course.terrain, t + 0.9) - terrainRowAt(course.terrain, t + 0.1)) > 0.5) continue;
    if (wrappedDist(t, p1Tile) < 8) continue;
    const box = { x: px(t) + 4, y: px(ground) - 72, w: 44, h: 72 };
    const overlaps = r => box.x < r.x + r.w && box.x + box.w > r.x && box.y < r.y + r.h && box.y + box.h > r.y;
    if (course.solids.some(overlaps) || course.platforms.some(overlaps)) continue;
    if (course.enemies.some(e => wrappedDist(e.cx, t) <= 2)) continue;
    return t;
  }
  return Math.floor(total / 2);
}

function extendCourse(base) {
  const spec = EXTENSION_SPECS[base.id];
  const X = base.width / TILE;                       // first extension tile
  const E = Math.round(X * 0.75 / 4) * 4;            // +74-78% loop length
  const extra = E - 48, a = extra / 2, b = extra - a; // stretch flats
  const u = n => X + n;                              // local -> absolute tile

  // Terrain (local layout, E=48 base): flat, slope to an 11-plateau,
  // slope down, themed pit (4 wide, platform over it), flat, slope to a
  // 12-plateau, slope back to row 13 so the loop wraps seamlessly.
  const pitSeg = spec.hazard === 'lava' ? pit(u(27 + a), u(31 + a), true)
    : spec.hazard === 'water' ? waterPit(u(27 + a), u(31 + a))
    : spec.hazard === 'pit' ? pit(u(27 + a), u(31 + a))
    : seg(u(27 + a), u(31 + a), 13);                 // Portalland stays flat
  const terrain = [
    seg(u(0), u(10), 13), seg(u(10), u(13), 13, 11), seg(u(13), u(20 + a), 11),
    seg(u(20 + a), u(23 + a), 11, 13), seg(u(23 + a), u(27 + a), 13), pitSeg,
    seg(u(31 + a), u(38 + a + b), 13), seg(u(38 + a + b), u(41 + a + b), 13, 12),
    seg(u(41 + a + b), u(45 + a + b), 12), seg(u(E - 3), u(E), 12, 13)
  ];
  // A base course ending above row 13 (Geisterhaus, row 12) slopes down
  // into the extension instead of stepping. (Its spec is not mirrored.)
  const startRow = base.terrain[base.terrain.length - 1].y2 / TILE;
  if (startRow !== 13) {
    terrain.splice(0, 1, seg(u(0), u(3), startRow, 13), seg(u(3), u(10), 13));
  }

  // Upper-tier chain: 5-6 platforms from tile 11 to E-7, rows -3..-8,
  // rise <= 3 and gap <= 4 between neighbours (jump height ~3.3 tiles).
  const upperCount = E >= 56 ? 6 : 5;
  // Palindromic rows, so mirroring keeps every rise <= 3 in both directions.
  const upperRows = upperCount === 6 ? [-3, -6, -8, -8, -6, -3] : [-3, -6, -8, -6, -3];
  const upper = upperRows.map((row, i) => ({
    u: Math.round(11 + i * ((E - 7 - 11) / (upperCount - 1))), row
  }));

  const platforms = [
    platform(u(7), 10, 4),                 // step up from Portal-Sockel 1
    platform(u(20 + a), 7, 4),             // above the 11-plateau
    platform(u(26 + a), 10, 6),            // bridge over the pit
    platform(u(34 + a), 8, 4),             // chain on from the bridge
    platform(u(E - 9), 9, 4),              // above the 12-plateau
    ...upper.map(p => platform(u(p.u), p.row, 5))
  ];
  if (E >= 60) platforms.push(platform(u(40 + a), 9, 4)); // keep chain gap small

  // Entries to the upper tier, one at each end: a vine hanging from the
  // entry platform's edge column down to the terrain, and a rope-arrow
  // block in the other entry platform's edge column with exactly 2 tiles
  // of clearance below it (jump on top, hit it, climb the rope up).
  const climbables = [];
  const entryBlocks = [];
  if (spec.vineFirst) {
    climbables.push(vine(u(11), -3, 12));
    entryBlocks.push(block(u(E - 3), 9, 'ropeArrow'));
  } else {
    entryBlocks.push(block(u(11), 8, 'ropeArrow'));
    climbables.push(vine(u(E - 3), -3, 12));
  }

  const solids = [
    pipe(u(4), 13, 3), pipe(u(16 + a), 11, 2),
    block(u(8), 7), block(u(9), 7, 'brick'), block(u(10), 7),
    block(u(21 + a), 4),
    block(u(29 + a), 7),
    block(u(E - 6), 6),
    block(u(upper[1].u + 2), -9), block(u(upper[1].u + 3), -9, 'brick'),
    ...entryBlocks
  ];

  const enemies = [
    enemy(spec.ground[0], u(9)),
    enemy(spec.ground[1], u(33 + a)),
    enemy(spec.air, u(25 + a), 5),                       // lower air patrol
    enemy(spec.air, u(upper[3].u + 2), -9),              // upper air patrol
    spec.extra === 'plant' ? enemy('plant', u(4), 10)    // Portal-Wesen, sockel 1
      : spec.extra === 'lavaBubble' ? enemy('lavaBubble', u(29 + a))
      : spec.extra === 'flyer' ? enemy('flyer', u(E - 14), 5)
      : enemy(spec.extra, u(E - 6))                      // ground, 12-plateau
  ];

  const ext = {
    terrain, platforms, solids, enemies, climbables,
    coins: coinRow(u(upper[2].u + 1), -9, 3),            // above highest platform
    starSpawns: [
      spawnPoint(u(5), 8), spawnPoint(u(17 + a), 7), spawnPoint(u(28 + a), 8),
      spawnPoint(u(37 + a + b), 11), spawnPoint(u(E - 4), 10),
      spawnPoint(u(upper[1].u + 1), -8),
      spawnPoint(u(upper[upperCount - 2].u + 1), upper[upperCount - 2].row - 2)
    ]
  };
  const add = spec.mirror ? mirrorExtension(ext, X, E) : ext;

  const course = {
    ...base,
    width: px(X + E),
    terrain: [...base.terrain, ...add.terrain],
    platforms: [...base.platforms, ...add.platforms],
    solids: [...base.solids, ...add.solids],
    coins: [...base.coins.slice(0, spec.coinKeep), ...add.coins],
    enemies: [...base.enemies, ...add.enemies],
    starSpawns: [...base.starSpawns, ...add.starSpawns],
    climbables: [...(base.climbables || []), ...add.climbables],
    spawns: [base.spawns[0], base.spawns[1]]
  };
  course.spawns = [base.spawns[0], px(oppositeSpawnTile(course)) + 4];
  return course;
}

export const COURSES = BASE_COURSES.map(extendCourse);

export function getCourse(id) {
  return COURSES.find(c => c.id === id) || COURSES[0];
}

// V12: compact 2P arena = the original (pre-extension) course, fewer
// platforms and constant encounters; 3-4P keeps the extended loop.
export function courseForPlayers(course, playerCount = 2) {
  if (playerCount > 2) return course;
  const base = BASE_COURSES.find(c => c.id === course.id) || course;
  const compact = { ...base, compact: true,
    platforms: base.platforms }; // keep authored routing; smaller loop = encounters
  compact.spawns = [base.spawns[0], px(oppositeSpawnTile(compact)) + 4];
  return compact;
}
export function getCourseForPlayers(id, playerCount = 2) {
  return courseForPlayers(getCourse(id), playerCount);
}
