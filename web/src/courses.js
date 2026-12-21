// Five battle courses in the spirit of the DS originals (grassland,
// underground, ice, pipe land, castle). Layouts are original designs built
// from the same ingredients: looping terrain, pipes, blocks, coins,
// enemies and fixed big-star spawn points. Coordinates are pixels;
// TILE = 48. Terrain segments define the walkable surface profile.

const seg = (x1, x2, y1, y2 = y1) => ({ x1, x2, y1, y2 });
const pit = (x1, x2, lava = false) => ({ x1, x2, pit: true, lava });
const pipe = (x, groundY, h = 120) => ({ x, y: groundY - h, w: 88, h, type: 'pipe' });
const block = (x, y, type = 'question') => ({ x, y, w: 48, h: 48, type, used: false });
const platform = (x, y, w = 210) => ({ x, y, w, h: 24 });
const coinLine = (x, y, n, dx = 46) => Array.from({ length: n }, (_, i) => ({ x: x + i * dx, y }));
const coinArc = (x, y, n, dx = 48, peak = 56) => Array.from({ length: n }, (_, i) => {
  const t = n === 1 ? 0 : i / (n - 1);
  return { x: x + i * dx, y: y - Math.sin(t * Math.PI) * peak };
});

export const COURSES = [
  {
    id: 'grassland', name: 'Grasland', width: 3840, ice: false,
    theme: { skyTop: '#65bfff', skyBottom: '#dff6ff', ground: '#9b5a2e', groundDark: '#b8733b', top: '#42b84f', topLight: '#65d86c', hill: '#69bd62', hillDark: '#4da653', dark: false },
    terrain: [
      seg(0, 620, 648), seg(620, 760, 648, 560), seg(760, 1180, 560),
      seg(1180, 1320, 560, 648), seg(1320, 1780, 648), seg(1780, 1920, 648, 540),
      seg(1920, 2260, 540), seg(2260, 2380, 540, 648), seg(2380, 2520, 648),
      pit(2520, 2660), seg(2660, 3000, 648), seg(3000, 3140, 648, 576),
      seg(3140, 3480, 576), seg(3480, 3620, 576, 648), seg(3620, 3840, 648)
    ],
    platforms: [platform(820, 408), platform(1760, 372, 220), platform(2452, 516, 276), platform(3220, 392)],
    solids: [
      pipe(420, 648), pipe(1480, 648), pipe(2040, 540, 110), pipe(3320, 576, 110),
      block(920, 392), block(968, 392, 'brick'), block(1016, 392),
      block(1960, 356), block(2860, 500, 'brick'), block(2908, 500), block(2956, 500, 'brick')
    ],
    coins: [
      ...coinLine(120, 590, 5), ...coinArc(620, 560, 5), ...coinLine(800, 500, 4),
      ...coinLine(1360, 590, 5), ...coinArc(1780, 548, 5), ...coinLine(2160, 482, 3),
      ...coinArc(2480, 560, 6, 44, 80), ...coinLine(2720, 590, 4),
      ...coinArc(3000, 562, 5), ...coinLine(3180, 516, 3), ...coinLine(3660, 590, 4)
    ],
    enemies: [
      { type: 'walker', x: 820 }, { type: 'turtle', x: 1420 }, { type: 'walker', x: 2320 },
      { type: 'turtle', x: 3060 }, { type: 'walker', x: 3560 }
    ],
    starSpawns: [
      { x: 464, y: 452 }, { x: 970, y: 478 }, { x: 925, y: 330 }, { x: 1524, y: 452 },
      { x: 1870, y: 300 }, { x: 2084, y: 356 }, { x: 2590, y: 442 }, { x: 2830, y: 566 },
      { x: 3325, y: 318 }, { x: 3364, y: 392 }, { x: 160, y: 566 }, { x: 3680, y: 566 }
    ],
    spawns: [180, 2220]
  },
  {
    id: 'underground', name: 'Untergrund', width: 3456, ice: false,
    theme: { skyTop: '#10131f', skyBottom: '#232946', ground: '#3d4a7a', groundDark: '#4d5d99', top: '#5f74c9', topLight: '#8298e8', hill: '#1b2138', hillDark: '#141a2e', dark: true },
    terrain: [
      seg(0, 700, 648), seg(700, 820, 648, 552), seg(820, 1300, 552),
      seg(1300, 1420, 552, 648), seg(1420, 1900, 648), pit(1900, 2030),
      seg(2030, 2500, 648), seg(2500, 2620, 648, 528), seg(2620, 3050, 528),
      seg(3050, 3170, 528, 648), seg(3170, 3456, 648)
    ],
    platforms: [platform(420, 440), platform(1050, 380), platform(1850, 500, 260), platform(2260, 420), platform(2820, 356)],
    solids: [
      pipe(300, 648, 96), pipe(1560, 648, 144), pipe(2760, 528, 96),
      block(880, 404), block(928, 404, 'brick'), block(976, 404), block(1024, 404, 'brick'),
      block(2140, 452), block(2188, 452, 'brick'), block(2236, 452),
      block(600, 500, 'brick'), block(648, 500), block(696, 500, 'brick')
    ],
    coins: [
      ...coinLine(120, 590, 4), ...coinLine(860, 494, 5), ...coinArc(1420, 580, 5),
      ...coinArc(1880, 560, 5, 44, 72), ...coinLine(2100, 590, 4),
      ...coinLine(2660, 470, 5), ...coinLine(3220, 590, 4)
    ],
    enemies: [
      { type: 'walker', x: 560 }, { type: 'turtle', x: 1100 }, { type: 'walker', x: 1680 },
      { type: 'walker', x: 2320 }, { type: 'turtle', x: 2900 }
    ],
    starSpawns: [
      { x: 525, y: 368 }, { x: 952, y: 322 }, { x: 1155, y: 308 }, { x: 1604, y: 428 },
      { x: 1965, y: 428 }, { x: 2370, y: 348 }, { x: 2804, y: 356 }, { x: 2925, y: 284 },
      { x: 180, y: 566 }, { x: 3300, y: 566 }
    ],
    spawns: [160, 2200]
  },
  {
    id: 'ice', name: 'Eiswelt', width: 3840, ice: true,
    theme: { skyTop: '#8fd0ff', skyBottom: '#eaf9ff', ground: '#bfe6f7', groundDark: '#9fd2ee', top: '#ffffff', topLight: '#ffffff', hill: '#d8f2ff', hillDark: '#b9e2f7', dark: false },
    terrain: [
      seg(0, 760, 648), seg(760, 920, 648, 552), seg(920, 1420, 552),
      seg(1420, 1580, 552, 648), seg(1580, 2140, 648), pit(2140, 2280),
      seg(2280, 2780, 648), seg(2780, 2940, 648, 540), seg(2940, 3400, 540),
      seg(3400, 3560, 540, 648), seg(3560, 3840, 648)
    ],
    platforms: [platform(560, 452), platform(1160, 380), platform(2070, 508, 300), platform(2520, 440), platform(3120, 368)],
    solids: [
      pipe(360, 648, 96), pipe(1760, 648, 120), pipe(3160, 540, 96),
      block(980, 404), block(1028, 404, 'brick'), block(1076, 404),
      block(2400, 500, 'brick'), block(2448, 500), block(2496, 500, 'brick')
    ],
    coins: [
      ...coinLine(140, 590, 5), ...coinArc(760, 560, 5), ...coinLine(980, 494, 4),
      ...coinLine(1640, 590, 4), ...coinArc(2100, 560, 6, 44, 80),
      ...coinLine(2340, 590, 4), ...coinArc(2780, 552, 5), ...coinLine(3000, 482, 4)
    ],
    enemies: [
      { type: 'walker', x: 640 }, { type: 'turtle', x: 1240 }, { type: 'walker', x: 1960 },
      { type: 'walker', x: 2620 }, { type: 'turtle', x: 3260 }
    ],
    starSpawns: [
      { x: 665, y: 380 }, { x: 1028, y: 322 }, { x: 1265, y: 308 }, { x: 1804, y: 452 },
      { x: 2210, y: 436 }, { x: 2625, y: 368 }, { x: 3204, y: 368 }, { x: 3225, y: 296 },
      { x: 180, y: 566 }, { x: 3680, y: 566 }
    ],
    spawns: [180, 2400]
  },
  {
    id: 'pipes', name: 'Röhrenland', width: 3072, ice: false,
    theme: { skyTop: '#5fb8ff', skyBottom: '#d8f4ff', ground: '#8a5a33', groundDark: '#a87347', top: '#37b24d', topLight: '#69db7c', hill: '#51cf66', hillDark: '#37b24d', dark: false },
    terrain: [seg(0, 3072, 648)],
    platforms: [platform(700, 360), platform(1500, 300, 240), platform(2320, 360)],
    solids: [
      pipe(240, 648, 96), pipe(520, 648, 168), pipe(880, 648, 120), pipe(1180, 648, 216),
      pipe(1520, 648, 144), pipe(1860, 648, 192), pipe(2200, 648, 120), pipe(2540, 648, 168),
      pipe(2840, 648, 96),
      block(700, 452), block(748, 452, 'brick'), block(2320, 452), block(2368, 452, 'brick')
    ],
    coins: [
      ...coinArc(430, 470, 5), ...coinLine(760, 302, 3), ...coinArc(1080, 420, 5),
      ...coinLine(1560, 242, 4), ...coinArc(1960, 440, 5), ...coinLine(2380, 302, 3),
      ...coinLine(120, 590, 3), ...coinLine(2680, 590, 4)
    ],
    enemies: [
      { type: 'walker', x: 700 }, { type: 'turtle', x: 1360 },
      { type: 'walker', x: 2040 }, { type: 'turtle', x: 2680 }
    ],
    starSpawns: [
      { x: 564, y: 404 }, { x: 805, y: 288 }, { x: 1224, y: 356 }, { x: 1620, y: 228 },
      { x: 1904, y: 380 }, { x: 2425, y: 288 }, { x: 2584, y: 404 }, { x: 140, y: 566 },
      { x: 2920, y: 566 }
    ],
    spawns: [120, 1660]
  },
  {
    id: 'castle', name: 'Burg', width: 3456, ice: false,
    theme: { skyTop: '#2b2038', skyBottom: '#57405e', ground: '#6b5a6e', groundDark: '#7d6a80', top: '#9a8aa0', topLight: '#b8a8be', hill: '#3d2f45', hillDark: '#2e2436', dark: true },
    terrain: [
      seg(0, 640, 648), pit(640, 790, true), seg(790, 1280, 648),
      seg(1280, 1400, 648, 540), seg(1400, 1840, 540), pit(1840, 1990, true),
      seg(1990, 2460, 648), seg(2460, 2580, 648, 552), seg(2580, 3020, 552),
      seg(3020, 3140, 552, 648), seg(3140, 3456, 648)
    ],
    platforms: [platform(590, 512, 300), platform(1040, 440), platform(1520, 392), platform(1790, 512, 300), platform(2760, 404)],
    solids: [
      pipe(320, 648, 120), pipe(2200, 648, 120),
      block(900, 500, 'brick'), block(948, 500), block(996, 500, 'brick'),
      block(1620, 404, 'brick'), block(1668, 404), block(1716, 404, 'brick'),
      block(2820, 456), block(2868, 456, 'brick')
    ],
    coins: [
      ...coinLine(120, 590, 4), ...coinArc(620, 540, 6, 44, 76), ...coinLine(860, 590, 4),
      ...coinLine(1440, 482, 4), ...coinArc(1820, 540, 6, 44, 76),
      ...coinLine(2060, 590, 4), ...coinLine(2640, 494, 4), ...coinLine(3200, 590, 4)
    ],
    enemies: [
      { type: 'walker', x: 480 }, { type: 'turtle', x: 1080 }, { type: 'walker', x: 1640 },
      { type: 'walker', x: 2320 }, { type: 'turtle', x: 2920 }
    ],
    starSpawns: [
      { x: 364, y: 452 }, { x: 715, y: 440 }, { x: 1145, y: 368 }, { x: 1625, y: 320 },
      { x: 1915, y: 440 }, { x: 2244, y: 452 }, { x: 2865, y: 332 }, { x: 160, y: 566 },
      { x: 3300, y: 566 }
    ],
    spawns: [160, 2080]
  }
];

export function getCourse(id) {
  return COURSES.find(c => c.id === id) || COURSES[0];
}
