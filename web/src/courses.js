// Five battle courses (original layouts) built strictly on the block grid:
// one block = one tile = 48px. All coordinates below are given in TILES and
// converted to pixels here. Every block, ?-block, pipe, platform, coin,
// enemy spawn and Sprite spawn occupies whole cells; hitboxes stay inside
// their cell, so elements can never overlap or clip into each other.
// Ground level is row 13 (y=624); the view is 15 tiles tall.
import { TILE } from './config.js';

const px = t => t * TILE;
// terrain segment from tile x1..x2, surface row y1 -> y2 (slope if different)
const seg = (x1, x2, y1, y2 = y1) => ({ x1: px(x1), x2: px(x2), y1: px(y1), y2: px(y2) });
const pit = (x1, x2, lava = false) => ({ x1: px(x1), x2: px(x2), pit: true, lava });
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
// enemy spawn: hitbox (42px) centered inside its cell
const enemy = (type, tx) => ({ type, x: px(tx) + 3, cx: tx });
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
      ...coinArc(52, 12, 5), ...coinRow(57, 12, 4), ...coinStairs(63, 12, 3),
      ...coinRow(67, 11, 2), ...coinRow(76, 12, 4)
    ],
    enemies: [enemy('walker', 17), enemy('turtle', 30), enemy('walker', 48), enemy('turtle', 64), enemy('walker', 74)],
    starSpawns: [
      spawnPoint(9, 9), spawnPoint(20, 6), spawnPoint(18, 7), spawnPoint(32, 9),
      spawnPoint(38, 6), spawnPoint(44, 8), spawnPoint(54, 9), spawnPoint(59, 12),
      spawnPoint(70, 9), spawnPoint(68, 7), spawnPoint(3, 12), spawnPoint(77, 12)
    ],
    spawns: [px(3) + 4, px(46) + 4]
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
      ...coinRow(2, 12, 4), ...coinRow(18, 10, 5), ...coinArc(28, 12, 5),
      ...coinArc(39, 12, 5), ...coinRow(44, 12, 4), ...coinRow(55, 10, 3),
      ...coinRow(67, 12, 4)
    ],
    enemies: [enemy('walker', 11), enemy('turtle', 23), enemy('walker', 35), enemy('walker', 48), enemy('turtle', 61)],
    starSpawns: [
      spawnPoint(10, 8), spawnPoint(20, 6), spawnPoint(24, 7), spawnPoint(34, 9),
      spawnPoint(41, 9), spawnPoint(49, 8), spawnPoint(59, 8), spawnPoint(60, 6),
      spawnPoint(3, 12), spawnPoint(69, 12)
    ],
    spawns: [px(3) + 4, px(46) + 4]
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
      ...coinRow(34, 12, 3), ...coinArc(44, 12, 6), ...coinRow(50, 12, 3),
      ...coinStairs(58, 12, 3), ...coinRow(62, 10, 4)
    ],
    enemies: [enemy('walker', 13), enemy('turtle', 26), enemy('walker', 41), enemy('walker', 55), enemy('turtle', 68)],
    starSpawns: [
      spawnPoint(12, 8), spawnPoint(22, 6), spawnPoint(26, 7), spawnPoint(38, 9),
      spawnPoint(46, 9), spawnPoint(55, 8), spawnPoint(67, 8), spawnPoint(67, 6),
      spawnPoint(3, 12), spawnPoint(77, 12)
    ],
    spawns: [px(3) + 4, px(50) + 4]
  },
  {
    id: 'pipes', name: 'Röhrenland', width: px(64), ice: false,
    theme: { skyTop: '#5fb8ff', skyBottom: '#d8f4ff', ground: '#8a5a33', groundDark: '#a87347', top: '#37b24d', topLight: '#69db7c', hill: '#51cf66', hillDark: '#37b24d', accent: '#ffd83d', deco: 'flowers', sun: '#fff3b0', dark: false },
    terrain: [seg(0, 64, 13)],
    platforms: [platform(15, 7), platform(31, 6, 5), platform(48, 7)],
    solids: [
      pipe(5, 13, 2), pipe(11, 13, 4), pipe(18, 13, 3), pipe(24, 13, 5),
      pipe(31, 13, 3), pipe(38, 13, 4), pipe(45, 13, 3), pipe(52, 13, 4), pipe(59, 13, 2),
      block(15, 9), block(16, 9, 'brick'), block(48, 9), block(49, 9, 'brick')
    ],
    coins: [
      ...coinArc(10, 8, 5), ...coinRow(15, 6, 3), ...coinArc(23, 7, 5),
      ...coinRow(31, 5, 4), ...coinArc(40, 10, 5), ...coinRow(48, 6, 3),
      ...coinRow(2, 12, 3), ...coinRow(55, 12, 4)
    ],
    enemies: [enemy('walker', 14), enemy('turtle', 28), enemy('walker', 42), enemy('turtle', 56)],
    starSpawns: [
      spawnPoint(12, 8), spawnPoint(16, 6), spawnPoint(25, 7), spawnPoint(33, 5),
      spawnPoint(39, 8), spawnPoint(49, 6), spawnPoint(53, 8), spawnPoint(2, 12),
      spawnPoint(61, 12)
    ],
    spawns: [px(2) + 4, px(34) + 4]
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
      ...coinRow(2, 12, 4), ...coinArc(12, 11, 6), ...coinRow(18, 12, 4),
      ...coinRow(30, 10, 4), ...coinArc(37, 11, 6), ...coinRow(43, 12, 3),
      ...coinRow(55, 10, 4), ...coinRow(67, 12, 4)
    ],
    enemies: [enemy('walker', 10), enemy('turtle', 23), enemy('walker', 34), enemy('walker', 49), enemy('turtle', 60)],
    starSpawns: [
      spawnPoint(7, 9), spawnPoint(14, 9), spawnPoint(23, 8), spawnPoint(34, 6),
      spawnPoint(39, 9), spawnPoint(47, 9), spawnPoint(59, 7), spawnPoint(3, 12),
      spawnPoint(69, 12)
    ],
    spawns: [px(3) + 4, px(43) + 4]
  }
];

export function getCourse(id) {
  return COURSES.find(c => c.id === id) || COURSES[0];
}
