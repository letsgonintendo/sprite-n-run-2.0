// Fifteen battle courses (original layouts) built strictly on the block
// grid: one block = one tile = 48px. All coordinates below are given in
// TILES and converted to pixels here. Every block, ?-block, pipe, platform,
// coin, enemy spawn and Sprite spawn occupies whole cells; hitboxes stay
// inside their cell, so elements can never overlap or clip into each other.
// Ground level is row 13 (y=624); the view is 15 tiles tall.
//
// Enemy spawns: enemy(type, tx, cy?) — cy is only used by plant (tile row
// of the pipe top it grows out of) and by flyer/ghost (flight row). Without
// cy the enemy stands on the terrain. lavaBubble spawns inside a lava pit.
// Pits are at most 4 tiles wide, wider pits always have a platform over
// them, so every gap is crossable and every course loops cleanly.
import { TILE } from './config.js';

const px = t => t * TILE;
// terrain segment from tile x1..x2, surface row y1 -> y2 (slope if different)
const seg = (x1, x2, y1, y2 = y1) => ({ x1: px(x1), x2: px(x2), y1: px(y1), y2: px(y2) });
const pit = (x1, x2, lava = false) => ({ x1: px(x1), x2: px(x2), pit: true, lava });
const waterPit = (x1, x2) => ({ x1: px(x1), x2: px(x2), pit: true, water: true });
// pipe: 2 tiles wide, h tiles tall, standing on ground row gy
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
// enemy spawn: hitbox (42px) centered inside its cell; cy = pipe-top row
// for plant, flight row for flyer/ghost, omitted = stands on the terrain.
const enemy = (type, tx, cy) => (cy === undefined ? { type, x: px(tx) + 3, cx: tx } : { type, x: px(tx) + 3, cx: tx, cy });
// Sprite spawn point: center of a cell
const spawnPoint = (tx, ty) => ({ x: px(tx) + TILE / 2, y: px(ty) + TILE / 2, cx: tx, cy: ty });

export const COURSES = [
  {
    id: 'grassland', name: 'Grasland', width: px(80), ice: false,
    theme: { skyTop: '#65bfff', skyBottom: '#dff6ff', ground: '#9b5a2e', groundDark: '#b8733b', top: '#42b84f', topLight: '#65d86c', hill: '#69bd62', hillDark: '#4da653', accent: '#ff6b9d', deco: 'flowers', sun: '#fff3b0', dark: false },
    terrain: [
      seg(0, 13, 13), seg(13, 16, 13, 11), seg(16, 25, 11), seg(25, 28, 11, 13),
      seg(28, 37, 13), seg(37, 40, 13, 11), seg(40, 47, 11), seg(47, 50, 11, 13),
      seg(50, 53, 13), pit(53, 56), seg(56, 63, 13), seg(63, 66, 13, 12),
      seg(66, 73, 12), seg(73, 76, 12, 13), seg(76, 80, 13)
    ],
    platforms: [platform(22, 8), platform(37, 7), platform(51, 10, 6), platform(67, 8)],
    solids: [
      pipe(8, 13, 3), pipe(31, 13, 3), pipe(43, 11, 2), pipe(69, 12, 2),
      block(19, 8), block(20, 8, 'brick'), block(21, 8),
      block(41, 7), block(59, 10, 'brick'), block(60, 10), block(61, 10, 'brick')
    ],
    coins: [
      ...coinRow(2, 12, 5), ...coinStairs(13, 12, 3), ...coinRow(17, 10, 4),
      ...coinRow(28, 12, 3), ...coinStairs(37, 12, 3), ...coinRow(45, 10, 2),
      ...coinRow(53, 11, 3), ...coinRing(54, 8), ...coinRow(57, 12, 4),
      ...coinStairs(63, 12, 3), ...coinRow(67, 11, 2), ...coinRow(76, 12, 4)
    ],
    enemies: [enemy('walker', 18), enemy('flyer', 24, 6), enemy('turtle', 30), enemy('walker', 48), enemy('turtle', 64), enemy('walker', 74)],
    starSpawns: [
      spawnPoint(9, 9), spawnPoint(20, 6), spawnPoint(18, 7), spawnPoint(32, 9),
      spawnPoint(38, 6), spawnPoint(44, 8), spawnPoint(54, 8), spawnPoint(62, 12),
      spawnPoint(70, 9), spawnPoint(68, 7), spawnPoint(0, 12), spawnPoint(75, 12)
    ],
    spawns: [px(1) + 4, px(46) + 4]
  },
  {
    id: 'underground', name: 'Untergrund', width: px(72), ice: false,
    theme: { skyTop: '#10131f', skyBottom: '#232946', ground: '#3d4a7a', groundDark: '#4d5d99', top: '#5f74c9', topLight: '#8298e8', hill: '#1b2138', hillDark: '#141a2e', accent: '#7dd7ff', deco: 'crystals', sun: '#bdeaff', dark: true },
    terrain: [
      seg(0, 15, 13), seg(15, 18, 13, 11), seg(18, 27, 11), seg(27, 30, 11, 13),
      seg(30, 40, 13), pit(40, 43), seg(43, 52, 13), seg(52, 55, 13, 11),
      seg(55, 64, 11), seg(64, 67, 11, 13), seg(67, 72, 13)
    ],
    platforms: [platform(9, 9), platform(23, 8), platform(39, 10, 6), platform(47, 9), platform(58, 7)],
    solids: [
      pipe(6, 13, 2), pipe(33, 13, 3), pipe(58, 11, 2),
      block(19, 8), block(20, 8, 'brick'), block(21, 8), block(22, 8, 'brick'),
      block(45, 10), block(46, 10, 'brick'), block(47, 10),
      block(12, 10, 'brick'), block(13, 10), block(14, 10, 'brick')
    ],
    coins: [
      ...coinRow(2, 12, 4), ...coinRow(18, 10, 5), ...coinArc(28, 11, 5),
      ...coinArrow(30, 8), ...coinRow(40, 11, 3), ...coinColumn(41, 8, 2),
      ...coinRow(44, 12, 4), ...coinRow(55, 10, 3), ...coinRow(67, 12, 4)
    ],
    enemies: [enemy('walker', 11), enemy('turtle', 23), enemy('walker', 35), enemy('spiky', 38), enemy('walker', 48), enemy('turtle', 61)],
    starSpawns: [
      spawnPoint(10, 8), spawnPoint(20, 6), spawnPoint(24, 7), spawnPoint(34, 9),
      spawnPoint(41, 9), spawnPoint(49, 8), spawnPoint(59, 8), spawnPoint(60, 6),
      spawnPoint(0, 12), spawnPoint(71, 12)
    ],
    spawns: [px(1) + 4, px(51) + 4]
  },
  {
    id: 'ice', name: 'Eiswelt', width: px(80), ice: true,
    theme: { skyTop: '#8fd0ff', skyBottom: '#eaf9ff', ground: '#bfe6f7', groundDark: '#9fd2ee', top: '#ffffff', topLight: '#ffffff', hill: '#d8f2ff', hillDark: '#b9e2f7', accent: '#3ec6ff', deco: 'snow', sun: '#ffffff', dark: false },
    terrain: [
      seg(0, 16, 13), seg(16, 19, 13, 11), seg(19, 30, 11), seg(30, 33, 11, 13),
      seg(33, 45, 13), pit(45, 48), seg(48, 58, 13), seg(58, 61, 13, 11),
      seg(61, 71, 11), seg(71, 74, 11, 13), seg(74, 80, 13)
    ],
    platforms: [platform(11, 9), platform(24, 8), platform(44, 10, 6), platform(53, 9), platform(65, 7)],
    solids: [
      pipe(7, 13, 2), pipe(37, 13, 3), pipe(66, 11, 2),
      block(21, 8), block(22, 8, 'brick'), block(23, 8),
      block(50, 10, 'brick'), block(51, 10), block(52, 10, 'brick')
    ],
    coins: [
      ...coinRow(2, 12, 5), ...coinStairs(16, 12, 3), ...coinRow(20, 10, 4),
      ...coinRow(34, 12, 3), ...coinRow(45, 11, 3), ...coinRing(46, 7),
      ...coinRow(50, 12, 3), ...coinStairs(58, 12, 3), ...coinRow(62, 10, 4)
    ],
    enemies: [enemy('walker', 13), enemy('turtle', 26), enemy('flyer', 35, 7), enemy('walker', 41), enemy('walker', 55), enemy('turtle', 68)],
    starSpawns: [
      spawnPoint(12, 8), spawnPoint(22, 6), spawnPoint(26, 7), spawnPoint(38, 9),
      spawnPoint(46, 9), spawnPoint(55, 8), spawnPoint(67, 8), spawnPoint(67, 6),
      spawnPoint(0, 12), spawnPoint(77, 12)
    ],
    spawns: [px(1) + 4, px(49) + 4]
  },
  {
    id: 'pipes', name: 'Röhrenland', width: px(64), ice: false,
    theme: { skyTop: '#5fb8ff', skyBottom: '#d8f4ff', ground: '#8a5a33', groundDark: '#a87347', top: '#37b24d', topLight: '#69db7c', hill: '#51cf66', hillDark: '#37b24d', accent: '#ffd83d', deco: 'pipes', sun: '#fff3b0', dark: false },
    terrain: [seg(0, 64, 13)],
    platforms: [platform(15, 7), platform(31, 6, 5), platform(48, 7)],
    solids: [
      pipe(5, 13, 2), pipe(11, 13, 4), pipe(18, 13, 3), pipe(24, 13, 5),
      pipe(31, 13, 3), pipe(38, 13, 4), pipe(45, 13, 3), pipe(52, 13, 4), pipe(59, 13, 2),
      block(15, 9), block(16, 9, 'brick'), block(36, 9), block(48, 9), block(49, 9, 'brick')
    ],
    coins: [
      ...coinArc(10, 8, 5), ...coinRow(15, 6, 3), ...coinArc(23, 7, 5),
      ...coinRow(31, 5, 4), ...coinColumn(27, 10, 3), ...coinArc(40, 10, 5),
      ...coinRow(48, 6, 3), ...coinRow(2, 12, 3), ...coinRow(55, 12, 4)
    ],
    enemies: [enemy('walker', 14), enemy('plant', 24, 8), enemy('turtle', 28), enemy('flyer', 36, 6), enemy('walker', 42), enemy('turtle', 56)],
    starSpawns: [
      spawnPoint(12, 8), spawnPoint(17, 5), spawnPoint(25, 7), spawnPoint(35, 5),
      spawnPoint(39, 8), spawnPoint(51, 6), spawnPoint(53, 8), spawnPoint(0, 12),
      spawnPoint(61, 12)
    ],
    spawns: [px(1) + 4, px(34) + 4]
  },
  {
    id: 'castle', name: 'Burg', width: px(72), ice: false,
    theme: { skyTop: '#2b2038', skyBottom: '#57405e', ground: '#6b5a6e', groundDark: '#7d6a80', top: '#9a8aa0', topLight: '#b8a8be', hill: '#3d2f45', hillDark: '#2e2436', accent: '#ff9800', deco: 'torches', sun: '#ffb74d', dark: true },
    terrain: [
      seg(0, 13, 13), pit(13, 16, true), seg(16, 27, 13), seg(27, 30, 13, 11),
      seg(30, 38, 11), pit(38, 41, true), seg(41, 51, 13), seg(51, 54, 13, 11),
      seg(54, 63, 11), seg(63, 66, 11, 13), seg(66, 72, 13)
    ],
    platforms: [platform(12, 10, 6), platform(21, 9), platform(28, 8), platform(37, 10, 6), platform(57, 8)],
    solids: [
      pipe(6, 13, 3), pipe(46, 13, 3),
      block(19, 10, 'brick'), block(20, 10), block(21, 10, 'brick'),
      block(33, 8, 'brick'), block(34, 8), block(35, 8, 'brick'),
      block(58, 9), block(59, 9, 'brick')
    ],
    coins: [
      ...coinRow(2, 12, 4), ...coinRow(13, 11, 3), ...coinColumn(14, 8, 2), ...coinRow(18, 12, 4),
      ...coinRow(30, 10, 4), ...coinRow(38, 11, 3), ...coinColumn(39, 8, 2), ...coinRow(43, 12, 3),
      ...coinArrow(52, 9), ...coinRow(55, 10, 4), ...coinRow(67, 12, 4)
    ],
    enemies: [enemy('walker', 10), enemy('lavaBubble', 14), enemy('turtle', 23), enemy('walker', 34), enemy('spiky', 44), enemy('walker', 49), enemy('turtle', 60)],
    starSpawns: [
      spawnPoint(7, 9), spawnPoint(14, 9), spawnPoint(23, 8), spawnPoint(34, 6),
      spawnPoint(39, 9), spawnPoint(47, 9), spawnPoint(59, 7), spawnPoint(0, 12),
      spawnPoint(71, 12)
    ],
    spawns: [px(1) + 4, px(42) + 4]
  },
  {
    id: 'ghosthouse', name: 'Geisterhaus', width: px(72), ice: false,
    theme: { skyTop: '#17122b', skyBottom: '#33264d', ground: '#4a3f5e', groundDark: '#5d4f73', top: '#7a6a94', topLight: '#9a88b5', hill: '#241a38', hillDark: '#1a1229', accent: '#b8f1ff', deco: 'ghost', sun: '#e8e4ff', dark: true },
    terrain: [
      seg(0, 12, 13), pit(12, 15), seg(15, 24, 13), seg(24, 27, 13, 11),
      seg(27, 36, 11), seg(36, 39, 11, 13), seg(39, 48, 13), pit(48, 52),
      seg(52, 61, 13), seg(61, 64, 13, 12), seg(64, 72, 12)
    ],
    platforms: [platform(11, 10, 5), platform(20, 9), platform(30, 7), platform(42, 9), platform(47, 10, 6), platform(66, 8)],
    solids: [
      pipe(5, 13, 3), pipe(32, 11, 2), pipe(56, 13, 3),
      block(17, 9), block(18, 9, 'brick'), block(19, 9),
      block(40, 10), block(41, 10, 'brick'), block(67, 10)
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRow(12, 11, 3), ...coinRing(21, 7),
      ...coinStairs(24, 12, 3), ...coinRow(28, 10, 3), ...coinColumn(44, 12, 3),
      ...coinArrow(45, 7), ...coinRow(53, 12, 3), ...coinStairs(61, 12, 2),
      ...coinRow(65, 11, 3)
    ],
    enemies: [enemy('ghost', 23, 6), enemy('walker', 22), enemy('spiky', 35), enemy('ghost', 45, 6), enemy('walker', 58), enemy('ghost', 68, 6)],
    starSpawns: [
      spawnPoint(6, 8), spawnPoint(13, 8), spawnPoint(21, 7), spawnPoint(31, 6),
      spawnPoint(38, 10), spawnPoint(43, 8), spawnPoint(50, 8), spawnPoint(57, 8),
      spawnPoint(67, 7), spawnPoint(0, 12), spawnPoint(70, 11)
    ],
    spawns: [px(1) + 4, px(59) + 4]
  },
  {
    id: 'fortress', name: 'Festung', width: px(76), ice: false,
    theme: { skyTop: '#241a2e', skyBottom: '#4a2c3a', ground: '#5e4a52', groundDark: '#715a62', top: '#8a7078', topLight: '#a88a92', hill: '#33222e', hillDark: '#261824', accent: '#ff7043', deco: 'fortress', sun: '#ffb74d', dark: true },
    terrain: [
      seg(0, 14, 13), pit(14, 18, true), seg(18, 28, 13), seg(28, 31, 13, 11),
      seg(31, 40, 11), pit(40, 43, true), seg(43, 52, 13), seg(52, 55, 13, 11),
      seg(55, 64, 11), seg(64, 67, 11, 13), seg(67, 76, 13)
    ],
    platforms: [platform(13, 10, 6), platform(22, 9), platform(34, 7), platform(39, 9, 5), platform(47, 9), platform(58, 7), platform(69, 9)],
    solids: [
      pipe(6, 13, 3), pipe(24, 13, 2), pipe(60, 11, 2),
      block(19, 10), block(20, 10, 'brick'), block(36, 9),
      block(44, 10, 'brick'), block(45, 10), block(70, 11)
    ],
    coins: [
      ...coinRow(2, 12, 4), ...coinRow(14, 11, 4), ...coinColumn(16, 8, 2),
      ...coinRow(31, 10, 3), ...coinStairs(28, 12, 3), ...coinRing(36, 5),
      ...coinArrow(44, 7), ...coinRow(48, 12, 3), ...coinStairs(52, 12, 3),
      ...coinRow(56, 10, 3), ...coinRing(59, 5), ...coinRow(68, 12, 4)
    ],
    enemies: [enemy('walker', 10), enemy('lavaBubble', 16), enemy('spiky', 21), enemy('plant', 24, 11), enemy('turtle', 37), enemy('lavaBubble', 41), enemy('spiky', 57), enemy('walker', 72)],
    starSpawns: [
      spawnPoint(7, 8), spawnPoint(16, 6), spawnPoint(23, 8), spawnPoint(36, 5),
      spawnPoint(41, 7), spawnPoint(49, 8), spawnPoint(59, 5), spawnPoint(71, 8),
      spawnPoint(0, 12), spawnPoint(74, 12)
    ],
    spawns: [px(1) + 4, px(73) + 4]
  },
  {
    id: 'sky', name: 'Wolkenhimmel', width: px(80), ice: false,
    theme: { skyTop: '#4db8ff', skyBottom: '#e3f7ff', ground: '#8fb8d8', groundDark: '#a8cbe8', top: '#ffffff', topLight: '#ffffff', hill: '#bfe6ff', hillDark: '#9fd2f2', accent: '#ffd83d', deco: 'clouds', sun: '#fff3b0', dark: false },
    terrain: [
      seg(0, 12, 13), pit(12, 16), seg(16, 26, 12), pit(26, 30),
      seg(30, 40, 13), pit(40, 45), seg(45, 55, 11), pit(55, 59),
      seg(59, 69, 12), pit(69, 72), seg(72, 80, 13)
    ],
    platforms: [
      platform(11, 10, 6), platform(20, 8), platform(25, 10, 6), platform(34, 9),
      platform(39, 10, 7), platform(48, 7), platform(54, 9, 6), platform(62, 8),
      platform(68, 10, 5)
    ],
    solids: [
      pipe(5, 13, 2), pipe(50, 11, 2),
      block(18, 9), block(19, 9, 'brick'), block(32, 10), block(33, 10, 'brick'),
      block(60, 9), block(61, 9, 'brick'), block(75, 10), block(76, 10, 'brick')
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRow(12, 11, 4), ...coinRow(17, 11, 3),
      ...coinRing(22, 6), ...coinRow(26, 11, 4), ...coinColumn(28, 8, 2),
      ...coinRow(31, 12, 4), ...coinRing(36, 7), ...coinRow(40, 11, 5),
      ...coinStairs(46, 10, 3), ...coinRow(52, 10, 3), ...coinRow(55, 10, 4),
      ...coinRow(60, 11, 4), ...coinRing(64, 6), ...coinRow(69, 11, 3),
      ...coinRow(74, 12, 4)
    ],
    enemies: [enemy('flyer', 14, 7), enemy('walker', 22), enemy('flyer', 28, 6), enemy('turtle', 36), enemy('flyer', 42, 7), enemy('spiky', 53), enemy('flyer', 57, 6), enemy('walker', 66), enemy('flyer', 70, 7)],
    starSpawns: [
      spawnPoint(6, 9), spawnPoint(13, 8), spawnPoint(22, 6), spawnPoint(28, 5),
      spawnPoint(36, 7), spawnPoint(42, 8), spawnPoint(49, 6), spawnPoint(56, 7),
      spawnPoint(64, 6), spawnPoint(70, 8), spawnPoint(0, 12), spawnPoint(78, 12)
    ],
    spawns: [px(1) + 4, px(73) + 4]
  },
  {
    id: 'desert', name: 'Wüste', width: px(72), ice: false,
    theme: { skyTop: '#ffb74d', skyBottom: '#fff3d6', ground: '#d9a05b', groundDark: '#e8b877', top: '#f2d492', topLight: '#ffe9b0', hill: '#e0aa6e', hillDark: '#c98f4e', accent: '#e65100', deco: 'desert', sun: '#fff8e1', dark: false },
    terrain: [
      seg(0, 16, 13), seg(16, 20, 13, 10), seg(20, 30, 10), seg(30, 34, 10, 13),
      seg(34, 42, 13), pit(42, 45), seg(45, 54, 13), seg(54, 57, 13, 11),
      seg(57, 65, 11), seg(65, 68, 11, 13), seg(68, 72, 13)
    ],
    platforms: [platform(8, 9), platform(24, 6), platform(37, 9), platform(41, 10, 5), platform(49, 9), platform(60, 7)],
    solids: [
      pipe(5, 13, 3), pipe(27, 10, 2), pipe(47, 13, 2),
      block(12, 10), block(13, 10, 'brick'),
      block(21, 7), block(22, 7, 'brick'), block(23, 7),
      block(39, 11), block(62, 9), block(63, 9, 'brick')
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRing(10, 7), ...coinStairs(16, 12, 4),
      ...coinRow(21, 9, 3), ...coinColumn(29, 7, 3), ...coinStairs(30, 9, 4, -1),
      ...coinArrow(35, 7), ...coinRow(42, 11, 3), ...coinRow(50, 12, 3),
      ...coinStairs(54, 12, 3), ...coinRow(58, 10, 3), ...coinRing(62, 5),
      ...coinRow(68, 12, 3)
    ],
    enemies: [enemy('walker', 11), enemy('flyer', 18, 6), enemy('walker', 25), enemy('spiky', 39), enemy('flyer', 43, 7), enemy('turtle', 52), enemy('spiky', 64)],
    starSpawns: [
      spawnPoint(6, 8), spawnPoint(10, 7), spawnPoint(25, 5), spawnPoint(29, 4),
      spawnPoint(38, 8), spawnPoint(43, 8), spawnPoint(50, 8), spawnPoint(62, 5),
      spawnPoint(0, 12), spawnPoint(71, 12)
    ],
    spawns: [px(1) + 4, px(66) + 4]
  },
  {
    id: 'jungle', name: 'Dschungel', width: px(76), ice: false,
    theme: { skyTop: '#2e7d5b', skyBottom: '#c8f2d8', ground: '#5d4037', groundDark: '#795548', top: '#2fa84f', topLight: '#57cc6e', hill: '#1e6b45', hillDark: '#155236', accent: '#ffeb3b', deco: 'jungle', sun: '#fff9c4', dark: false },
    terrain: [
      seg(0, 13, 13), seg(13, 16, 13, 11), seg(16, 25, 11), pit(25, 28),
      seg(28, 37, 12), seg(37, 40, 12, 10), seg(40, 49, 10), seg(49, 52, 10, 13),
      seg(52, 61, 13), pit(61, 65), seg(65, 76, 13)
    ],
    platforms: [platform(6, 9), platform(19, 7), platform(24, 9, 5), platform(32, 8), platform(43, 6), platform(55, 9), platform(60, 10, 6)],
    solids: [
      pipe(4, 13, 3), pipe(21, 11, 3), pipe(46, 10, 2), pipe(57, 13, 2),
      block(9, 10), block(10, 10, 'brick'), block(30, 9), block(31, 9, 'brick'),
      block(67, 10), block(68, 10, 'brick'), block(69, 10)
    ],
    coins: [
      ...coinRow(2, 12, 2), ...coinRing(8, 7), ...coinStairs(13, 12, 3),
      ...coinRow(17, 10, 3), ...coinColumn(26, 7, 2), ...coinRow(29, 11, 3),
      ...coinRing(34, 6), ...coinStairs(37, 11, 3), ...coinRow(41, 9, 3),
      ...coinArrow(52, 7), ...coinRow(61, 11, 4), ...coinRow(66, 12, 4),
      ...coinColumn(72, 11, 3)
    ],
    enemies: [enemy('plant', 4, 10), enemy('walker', 18), enemy('flyer', 26, 5), enemy('turtle', 34), enemy('plant', 46, 8), enemy('spiky', 59), enemy('flyer', 63, 7), enemy('walker', 70)],
    starSpawns: [
      spawnPoint(8, 7), spawnPoint(20, 6), spawnPoint(27, 7), spawnPoint(34, 6),
      spawnPoint(44, 5), spawnPoint(53, 9), spawnPoint(62, 8), spawnPoint(68, 8),
      spawnPoint(0, 12), spawnPoint(74, 12)
    ],
    spawns: [px(1) + 4, px(73) + 4]
  },
  {
    id: 'beach', name: 'Strand', width: px(72), ice: false,
    theme: { skyTop: '#29b6f6', skyBottom: '#e0f7ff', ground: '#e8c87a', groundDark: '#f2d894', top: '#ffe9a8', topLight: '#fff3c4', hill: '#7fd4c1', hillDark: '#4fb3a0', accent: '#ff7043', deco: 'beach', sun: '#fff8e1', dark: false },
    terrain: [
      seg(0, 14, 13), waterPit(14, 18), seg(18, 27, 13), seg(27, 30, 13, 11),
      seg(30, 38, 11), waterPit(38, 42), seg(42, 51, 13), seg(51, 54, 13, 12),
      seg(54, 62, 12), waterPit(62, 65), seg(65, 72, 13)
    ],
    platforms: [platform(13, 10, 6), platform(21, 9), platform(33, 7), platform(37, 9, 6), platform(46, 9), platform(57, 8), platform(61, 10, 5)],
    solids: [
      pipe(6, 13, 2), pipe(24, 13, 3), pipe(48, 13, 2),
      block(10, 10), block(11, 10, 'brick'),
      block(31, 8), block(32, 8, 'brick'),
      block(66, 10), block(67, 10, 'brick')
    ],
    coins: [
      ...coinRow(2, 12, 4), ...coinRow(14, 11, 4), ...coinRing(16, 7),
      ...coinRing(22, 7), ...coinStairs(27, 12, 3), ...coinRow(30, 10, 3),
      ...coinRow(38, 10, 4), ...coinColumn(40, 7, 2), ...coinArrow(43, 8),
      ...coinRow(43, 12, 3), ...coinStairs(51, 12, 2), ...coinRing(58, 6),
      ...coinRow(62, 11, 3), ...coinRow(68, 12, 3)
    ],
    enemies: [enemy('turtle', 10), enemy('flyer', 16, 5), enemy('walker', 22), enemy('turtle', 35), enemy('flyer', 40, 5), enemy('walker', 50), enemy('spiky', 60), enemy('turtle', 69)],
    starSpawns: [
      spawnPoint(7, 9), spawnPoint(16, 7), spawnPoint(22, 7), spawnPoint(34, 6),
      spawnPoint(39, 7), spawnPoint(47, 8), spawnPoint(58, 6), spawnPoint(63, 8),
      spawnPoint(0, 12), spawnPoint(71, 12)
    ],
    spawns: [px(1) + 4, px(66) + 4]
  },
  {
    id: 'volcano', name: 'Vulkan', width: px(76), ice: false,
    theme: { skyTop: '#3e2723', skyBottom: '#8d4a2f', ground: '#4e342e', groundDark: '#6d4c41', top: '#ff7043', topLight: '#ffab91', hill: '#2b1a16', hillDark: '#1d110e', accent: '#ffd54f', deco: 'volcano', sun: '#ffcc80', dark: true },
    terrain: [
      seg(0, 12, 13), pit(12, 17, true), seg(17, 26, 13), seg(26, 29, 13, 11),
      seg(29, 37, 11), pit(37, 41, true), seg(41, 50, 12), seg(50, 53, 12, 10),
      seg(53, 61, 10), pit(61, 66, true), seg(66, 76, 13)
    ],
    platforms: [
      platform(11, 10, 7), platform(20, 9), platform(32, 7), platform(36, 9, 6),
      platform(44, 8), platform(56, 6), platform(60, 9, 7), platform(70, 9)
    ],
    solids: [
      pipe(5, 13, 3), pipe(23, 13, 2), pipe(57, 10, 2),
      block(8, 10), block(9, 10, 'brick'),
      block(30, 8), block(31, 8, 'brick'),
      block(45, 10), block(71, 11)
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRow(12, 11, 5), ...coinColumn(14, 8, 2),
      ...coinRing(22, 7), ...coinStairs(26, 12, 3), ...coinRow(29, 10, 3),
      ...coinRow(37, 10, 4), ...coinArrow(42, 6), ...coinRow(42, 11, 3),
      ...coinStairs(50, 11, 3), ...coinRing(58, 4), ...coinRow(61, 10, 5),
      ...coinColumn(63, 8, 2), ...coinRow(67, 12, 4), ...coinRow(72, 12, 3)
    ],
    enemies: [enemy('lavaBubble', 14), enemy('walker', 20), enemy('flyer', 33, 5), enemy('lavaBubble', 39), enemy('turtle', 47), enemy('spiky', 59), enemy('lavaBubble', 63), enemy('walker', 73)],
    starSpawns: [
      spawnPoint(6, 8), spawnPoint(14, 6), spawnPoint(22, 7), spawnPoint(33, 6),
      spawnPoint(39, 7), spawnPoint(46, 7), spawnPoint(58, 4), spawnPoint(63, 6),
      spawnPoint(71, 8), spawnPoint(0, 12), spawnPoint(75, 12)
    ],
    spawns: [px(1) + 4, px(66) + 4]
  },
  {
    id: 'mushrooms', name: 'Pilzwald', width: px(72), ice: false,
    theme: { skyTop: '#64b5f6', skyBottom: '#e3f2fd', ground: '#8d6e63', groundDark: '#a1887f', top: '#ef5350', topLight: '#ff8a80', hill: '#66bb6a', hillDark: '#43a047', accent: '#ffee58', deco: 'mushrooms', sun: '#fff3b0', dark: false },
    terrain: [
      seg(0, 15, 13), seg(15, 18, 13, 11), seg(18, 27, 11), pit(27, 30),
      seg(30, 39, 13), seg(39, 42, 13, 10), seg(42, 51, 10), seg(51, 54, 10, 13),
      seg(54, 63, 13), pit(63, 66), seg(66, 72, 13)
    ],
    platforms: [platform(7, 9), platform(21, 7), platform(26, 10, 5), platform(33, 9), platform(45, 6), platform(57, 9), platform(62, 10, 5)],
    solids: [
      pipe(11, 13, 3), pipe(24, 11, 2), pipe(48, 10, 3),
      block(4, 10), block(5, 10, 'brick'),
      block(31, 10), block(32, 10, 'brick'),
      block(55, 10), block(56, 10, 'brick'),
      block(68, 10), block(69, 10, 'brick')
    ],
    coins: [
      ...coinRow(2, 12, 2), ...coinRing(9, 7), ...coinStairs(15, 12, 3),
      ...coinRow(18, 10, 3), ...coinRing(23, 5), ...coinRow(27, 11, 3),
      ...coinArrow(30, 7), ...coinRow(34, 12, 3), ...coinStairs(39, 12, 3),
      ...coinRow(42, 9, 3), ...coinColumn(50, 6, 3), ...coinStairs(51, 9, 3, -1),
      ...coinRing(59, 7), ...coinRow(63, 11, 3), ...coinRow(67, 12, 4)
    ],
    enemies: [enemy('walker', 13), enemy('turtle', 20), enemy('flyer', 28, 7), enemy('walker', 36), enemy('spiky', 44), enemy('flyer', 50, 3), enemy('turtle', 60), enemy('walker', 70)],
    starSpawns: [
      spawnPoint(9, 7), spawnPoint(12, 8), spawnPoint(23, 5), spawnPoint(28, 8),
      spawnPoint(34, 8), spawnPoint(46, 5), spawnPoint(59, 7), spawnPoint(64, 8),
      spawnPoint(0, 12), spawnPoint(71, 12)
    ],
    spawns: [px(1) + 4, px(66) + 4]
  },
  {
    id: 'night', name: 'Nacht', width: px(76), ice: false,
    theme: { skyTop: '#0d1440', skyBottom: '#2a3a7a', ground: '#37474f', groundDark: '#455a64', top: '#5c7c8a', topLight: '#7fa3b3', hill: '#1a2440', hillDark: '#121a30', accent: '#ffe082', deco: 'night', sun: '#f5f3ce', dark: true },
    terrain: [
      seg(0, 14, 13), seg(14, 17, 13, 11), seg(17, 26, 11), pit(26, 29),
      seg(29, 38, 13), seg(38, 41, 13, 11), seg(41, 50, 11), pit(50, 54),
      seg(54, 63, 12), seg(63, 66, 12, 13), seg(66, 76, 13)
    ],
    platforms: [platform(8, 9), platform(20, 7), platform(25, 10, 5), platform(32, 9), platform(44, 7), platform(49, 10, 6), platform(57, 8), platform(69, 9)],
    solids: [
      pipe(5, 13, 2), pipe(23, 11, 2), pipe(46, 11, 3),
      block(11, 10), block(12, 10, 'brick'),
      block(30, 10), block(31, 10, 'brick'),
      block(59, 10), block(71, 11)
    ],
    coins: [
      ...coinRow(2, 12, 3), ...coinRing(10, 7), ...coinStairs(14, 12, 3),
      ...coinRow(17, 10, 3), ...coinColumn(22, 5, 2), ...coinRow(26, 11, 3),
      ...coinArrow(29, 7), ...coinRow(33, 12, 3), ...coinStairs(38, 12, 3),
      ...coinRow(41, 10, 3), ...coinRing(45, 5), ...coinRow(50, 11, 4),
      ...coinRow(55, 11, 3), ...coinRing(59, 6), ...coinRow(67, 12, 4),
      ...coinColumn(73, 11, 2)
    ],
    enemies: [enemy('ghost', 12, 6), enemy('walker', 19), enemy('ghost', 27, 7), enemy('spiky', 35), enemy('flyer', 43, 5), enemy('ghost', 52, 7), enemy('walker', 60), enemy('ghost', 71, 6)],
    starSpawns: [
      spawnPoint(10, 7), spawnPoint(22, 3), spawnPoint(27, 8), spawnPoint(33, 8),
      spawnPoint(45, 5), spawnPoint(51, 8), spawnPoint(59, 6), spawnPoint(70, 8),
      spawnPoint(0, 12), spawnPoint(75, 12)
    ],
    spawns: [px(1) + 4, px(74) + 4]
  },
  {
    id: 'cave', name: 'Höhle', width: px(72), ice: false,
    theme: { skyTop: '#0a1622', skyBottom: '#14313d', ground: '#2e4a52', groundDark: '#3d6068', top: '#4fa3a5', topLight: '#7fd1c8', hill: '#10242e', hillDark: '#0a1a22', accent: '#80ffdb', deco: 'crystals', sun: '#b2fff2', dark: true },
    terrain: [
      seg(0, 13, 13), pit(13, 16), seg(16, 25, 12), seg(25, 28, 12, 10),
      seg(28, 37, 10), seg(37, 40, 10, 13), seg(40, 48, 13), pit(48, 52),
      seg(52, 60, 11), seg(60, 63, 11, 13), seg(63, 72, 13)
    ],
    platforms: [platform(6, 9), platform(12, 10, 5), platform(19, 8), platform(31, 6), platform(43, 9), platform(47, 10, 6), platform(53, 7), platform(66, 9)],
    solids: [
      pipe(3, 13, 3), pipe(21, 12, 2), pipe(34, 10, 2), pipe(57, 11, 3),
      block(10, 10), block(11, 10, 'brick'),
      block(41, 10), block(42, 10, 'brick'),
      block(64, 10), block(65, 10, 'brick')
    ],
    coins: [
      ...coinRow(2, 12, 1), ...coinRing(8, 7), ...coinRow(13, 11, 3),
      ...coinRow(17, 11, 3), ...coinColumn(23, 9, 3), ...coinStairs(25, 11, 3),
      ...coinRow(28, 9, 3), ...coinRing(33, 4), ...coinStairs(37, 9, 3, -1),
      ...coinArrow(40, 7), ...coinRow(48, 11, 4), ...coinRow(53, 10, 3),
      ...coinRing(57, 5), ...coinStairs(60, 10, 3, -1), ...coinRow(64, 12, 4),
      ...coinColumn(70, 11, 2)
    ],
    enemies: [enemy('spiky', 11), enemy('walker', 18), enemy('ghost', 24, 6), enemy('spiky', 30), enemy('turtle', 45), enemy('ghost', 50, 7), enemy('plant', 57, 8), enemy('walker', 68)],
    starSpawns: [
      spawnPoint(8, 7), spawnPoint(14, 8), spawnPoint(20, 7), spawnPoint(33, 4),
      spawnPoint(44, 8), spawnPoint(49, 8), spawnPoint(57, 5), spawnPoint(67, 8),
      spawnPoint(0, 12), spawnPoint(71, 12)
    ],
    spawns: [px(1) + 4, px(69) + 4]
  }
];

export function getCourse(id) {
  return COURSES.find(c => c.id === id) || COURSES[0];
}
