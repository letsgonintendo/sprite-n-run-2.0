// Hand-defined pixel-art maps (original art). Each character is a palette
// key; '.' is transparent. The renderer turns these into offscreen canvases
// once and draws them with nearest-neighbour scaling, so the art stays
// crisp at any size. tools/gen-sprites.py exports the same maps as PNG
// sprite sheets into assets/sprites/ for use outside the browser.
//
// Why not Blender? Blender is a 3D tool; for 2D pixel sprites, hand-placed
// pixels give far cleaner, more readable results than rendering 3D models
// down. These maps are the source of truth and can be swapped per sprite.

export const PALETTES = {
  astronaut: {
    K: '#1b2436', W: '#f4f7fb', w: '#c3d2e6', B: '#3ec6ff', b: '#1668b4',
    R: '#ff4757', r: '#c22e3e', G: '#8fa3bd', g: '#5d7089', Y: '#ffd83d',
    O: '#ff9f43', T: '#2ed3b7'
  },
  ninja: {
    K: '#141824', N: '#2b3350', n: '#1d2338', S: '#f2c79b', s: '#d9a06b',
    R: '#e63946', r: '#a51f2d', W: '#f4f7fb', G: '#9aa7bd', g: '#5d7089',
    B: '#3ec6ff', Y: '#ffd83d'
  },
  flame: {
    K: '#10233f', W: '#ffffff', C: '#bfeaff', B: '#3ec6ff', b: '#1668b4',
    D: '#0b3d91', Y: '#ffe45e'
  },
  blocks: {
    K: '#2a1a12', O: '#e08a3c', o: '#b85c38', d: '#7a3a1e', L: '#ffc46b',
    Q: '#ffb703', q: '#fb8500', W: '#fff3d6', G: '#8d99ae', g: '#5d7089',
    P: '#2fbf71', p: '#1e8a4c', l: '#7be495', S: '#c98a5a', s: '#8a5a33',
    E: '#ffe3c2', T: '#1e9e46', t: '#0f6b2d', Y: '#ffe3a3'
  },
  items: {
    K: '#26221f', R: '#e63946', r: '#a51f2d', W: '#fff8ec', S: '#f2c79b',
    O: '#ff9f43', o: '#e07b00', Y: '#ffd83d', y: '#d98e00', G: '#2fbf71',
    g: '#1e8a4c', B: '#3ec6ff', b: '#1668b4', P: '#c77dff', C: '#bfeaff'
  }
};

// --- Sprite Bro Eins, the astronaut (24x28) --------------------------------
// Torso rows are shared; leg/arm rows vary per animation frame.
const ASTRO_HEAD = [
  '......KKKKKKKKKK......',
  '....KKWWWWWWWWWWKK....',
  '...KWWWWBBBBBBBBWWK...',
  '..KWWKBBBBBBBBBBBBKWK..',
  '..KWKBBWWBBBBBBBBbKWK..',
  '..KWKBBWWBBBBBBbbbKWK..',
  '..KWWKBBBBBBBBbbbKWK...',
  '...KWWKKbbbbbbKKWWK....',
  '....KKWWWWWWWWWWKK.....',
  '.....KKKWWWWWWKKK......'
];
const ASTRO_BODY = [
  '..KKKWWWWWWWWWWKKK....',
  '.KWWWKRRWWWWRRKWWWK...',
  '.KWWKWWKBBBBKWWKWWK...',
  '.KWwKWWKBYYBKWWKwWK...',
  '..KKKWWKBBBBKWWKKK....',
  '....KWWWWWWWWWWK......',
  '....KwWWKKKKKKwWK.....',
  '....KWWKggggggKWWK....',
  '.....KKKKKKKKKKKK.....'
];
const ASTRO_LEGS = {
  stand: [
    '....KWWWK..KWWWK......',
    '....KWWWK..KWWWK......',
    '....KwWWK..KwWWK......',
    '....KWWWK..KWWWK......',
    '...KRRRRK..KRRRRK.....',
    '..KRRRRRK..KRRRRRK....',
    '..KKKKKKK..KKKKKKK....'
  ],
  stepA: [
    '...KWWWK....KWWWK.....',
    '..KWWWK......KwWWK....',
    '..KwWWK.......KWWWK...',
    '.KWWWK.........KWWWK..',
    '.KRRRK..........KRRRK.',
    'KRRRRK...........KRRRK',
    'KKKKKK............KKKK'
  ],
  stepB: [
    '.....KWWKKWWK.........',
    '.....KWWKKWWK.........',
    '....KwWWKKwWWK........',
    '....KWWK..KWWK........',
    '...KRRRK..KRRRK.......',
    '...KRRRK..KRRRK.......',
    '...KKKKK..KKKKK.......'
  ],
  jump: [
    '...KWWWK...KWWWK......',
    '..KWWWK.....KwWWK.....',
    '..KRRRK......KRRRK....',
    '.KRRRRK.......KRRRK...',
    '.KKKKKK........KKKKK..',
    '......................',
    '......................'
  ],
  fall: [
    '....KWWWK..KWWWK......',
    '...KWWWK....KWWWK.....',
    '...KwWWK....KwWWK.....',
    '..KRRRK......KRRRK....',
    '.KRRRRK......KRRRRK...',
    '.KKKKKK......KKKKKK...',
    '......................'
  ],
  crouch: [
    '..KWWWWK....KWWWWK....',
    '.KWWWWWK....KWWWWWK...',
    '.KRRRRRK....KRRRRRK...',
    'KRRRRRRK....KRRRRRRK..',
    'KKKKKKKK....KKKKKKKK..',
    '......................',
    '......................'
  ]
};
const astro = legs => [...ASTRO_HEAD, ...ASTRO_BODY, ...ASTRO_LEGS[legs]];

// --- Spuraito Bruo Zuwai, the ninja (24x28) --------------------------------
const NINJA_HEAD = [
  '......KKKKKKKKKK......',
  '....KKNNNNNNNNNNKK..R.',
  '...KNNNNNNNNNNNNK.RR..',
  '..KNNKKKKKKKKKKNNKR....',
  '..KNKSSSSSSSSSSKNK.....',
  '..KNKSKKSSSSKK SKNK....',
  '..KNKSSSSSSSSSSKNK.....',
  '...KNNKKKKKKKKNNK......',
  '....KKNNNNNNNNKK.......',
  '.....KKKRRRRRKKK.......'
];
const NINJA_BODY = [
  '..KKKNNNNNNNNNNKKK....',
  '.KNNNKNNRRRRNNKNNNK...',
  '.KNNKNNNKNNKNNNKNNK...',
  '.KnNKNNNKYYKNNNKnNK...',
  '..KKKNNNNNNNNNNKKK....',
  '....KNNNRRRRNNNK......',
  '....KnNNKKKKKNNnK.....',
  '....KNNKrrrrrrKNNK....',
  '.....KKKKKKKKKKKK.....'
];
const NINJA_LEGS = {
  stand: [
    '....KNNNK..KNNNK......',
    '....KNNNK..KNNNK......',
    '....KnNNK..KnNNK......',
    '....KNNNK..KNNNK......',
    '...KKKKKK..KKKKKK.....',
    '..KRRRRRK..KRRRRRK....',
    '..KKKKKKK..KKKKKKK....'
  ],
  stepA: [
    '...KNNNK....KNNNK.....',
    '..KNNNK......KnNNK....',
    '..KnNNK.......KNNNK...',
    '.KNNNK.........KNNNK..',
    '.KKKKK..........KKKKK.',
    'KRRRRK...........KRRRK',
    'KKKKKK............KKKK'
  ],
  stepB: [
    '.....KNNKKNNK.........',
    '.....KNNKKNNK.........',
    '....KnNNKKnNNK........',
    '....KNNK..KNNK........',
    '...KKKKK..KKKKK.......',
    '...KRRRK..KRRRK.......',
    '...KKKKK..KKKKK.......'
  ],
  jump: [
    '...KNNNK...KNNNK......',
    '..KNNNK.....KnNNK.....',
    '..KKKKK......KKKKK....',
    '.KRRRRK.......KRRRK...',
    '.KKKKKK........KKKKK..',
    '......................',
    '......................'
  ],
  fall: [
    '....KNNNK..KNNNK......',
    '...KNNNK....KNNNK.....',
    '...KnNNK....KnNNK.....',
    '..KKKKK......KKKKK....',
    '.KRRRRK......KRRRRK...',
    '.KKKKKK......KKKKKK...',
    '......................'
  ],
  crouch: [
    '..KNNNNK....KNNNNK....',
    '.KNNNNNK....KNNNNNK...',
    '.KKKKKKK....KKKKKKK...',
    'KRRRRRRK....KRRRRRRK..',
    'KKKKKKKK....KKKKKKKK..',
    '......................',
    '......................'
  ]
};
const ninja = legs => [...NINJA_HEAD, ...NINJA_BODY, ...NINJA_LEGS[legs]];

export const CHARACTERS = {
  astronaut: {
    palette: 'astronaut',
    frames: {
      idle: astro('stand'), walkA: astro('stepA'), walkB: astro('stepB'),
      jump: astro('jump'), fall: astro('fall'), crouch: astro('crouch'),
      sneakA: astro('crouch'), sneakB: astro('stepB'), skid: astro('stepA'),
      pound: astro('crouch'), stun: astro('stand'), win: astro('jump')
    }
  },
  ninja: {
    palette: 'ninja',
    frames: {
      idle: ninja('stand'), walkA: ninja('stepA'), walkB: ninja('stepB'),
      jump: ninja('jump'), fall: ninja('fall'), crouch: ninja('crouch'),
      sneakA: ninja('crouch'), sneakB: ninja('stepB'), skid: ninja('stepA'),
      pound: ninja('crouch'), stun: ninja('stand'), win: ninja('jump')
    }
  }
};

// --- The collectible: white-blue flame with sunglasses (20x24) -------------
const FLAME_BASE = [
  '..........KK........',
  '.........KWWK.......',
  '.........KWWCK......',
  '........KWWCCK......',
  '.......KWWCCCK......',
  '......KWWCCCCK..KK..',
  '.....KWWCCCCCK.KWWK.',
  '....KWWCCCCCCKKWWCK.',
  '...KWWCCCCCCCCCCCK..',
  '..KWWCCCCCCCCCCCCK..',
  '..KWCCCCCCCCCCCCCK..',
  '.KWCCKKKKKKKKKKCCK..',
  '.KWCKKKKKKKKKKKKCK..',
  '.KWCKWWKKKKKWWKKCK..',
  '.KCCKKKKKKKKKKKCCK..',
  '.KCCCCCCCCCCCCCCCK..',
  'KCCCCBBBBBBBBBBBCCK.',
  'KCBBBBBBBBBBBBBBBK..',
  'KBBBBbbbbbbbbbbBK...',
  '.KBbbbbbbbbbbbbK....',
  '.KKbbbbbbbbbbKK.....',
  '...KKKKKKKKKK.......'
];
export const FLAME = {
  palette: 'flame',
  frames: [
    FLAME_BASE,
    FLAME_BASE.map((row, i) => i < 5 ? row.split('').reverse().join('') : row),
    FLAME_BASE.map((row, i) => i < 3 ? row.replace('KWWK', 'KWK.').replace('KWWWWK', 'KWWK..') : row),
    FLAME_BASE.map((row, i) => i < 5 ? row.split('').reverse().join('') : row)
  ]
};

// --- Blocks & tiles (16x16, drawn at 3x = one 48px tile) --------------------
export const TILES = {
  palette: 'blocks',
  frames: {
    brick: [
      'KKKKKKKKKKKKKKKK',
      'KOOoOOOOKOOoOOOK',
      'KOOoOOOOKOOoOOOK',
      'KKKKKKKKKKKKKKKK',
      'KOoOOOKOOoOOOKOo',
      'KOoOOOKOOoOOOKOo',
      'KKKKKKKKKKKKKKKK',
      'KOOoOOOOKOOoOOOK',
      'KOOoOOOOKOOoOOOK',
      'KKKKKKKKKKKKKKKK',
      'KOoOOOKOOoOOOKOo',
      'KOoOOOKOOoOOOKOo',
      'KKKKKKKKKKKKKKKK',
      'KdddddKdddddKddd',
      'KddddddddddddddK',
      'KKKKKKKKKKKKKKKK'
    ],
    questionFrame: [
      'KKKKKKKKKKKKKKKK',
      'KQQQQQQQQQQQQQQK',
      'KQWWQQQQQQQQWWQK',
      'KQWKKKKKKKKKKWQK',
      'KQK..........KQK',
      'KQK..........KQK',
      'KQK..........KQK',
      'KQK..........KQK',
      'KQK..........KQK',
      'KQK..........KQK',
      'KQK..........KQK',
      'KQK..........KQK',
      'KQWKKKKKKKKKKWQK',
      'KQWWQQQQQQQQWWQK',
      'KqqqqqqqqqqqqqqK',
      'KKKKKKKKKKKKKKKK'
    ],
    used: [
      'KKKKKKKKKKKKKKKK',
      'KooooooooooooooK',
      'KoKKooooooooKKoK',
      'KooooooooooooooK',
      'KoooKKKKKKKKoooK',
      'KooKddddddddKooK',
      'KooKd......dKooK',
      'KooKd..KK..dKooK',
      'KooKd..KK..dKooK',
      'KooKd......dKooK',
      'KooKddddddddKooK',
      'KoooKKKKKKKKoooK',
      'KooooooooooooooK',
      'KoKKooooooooKKoK',
      'KddddddddddddddK',
      'KKKKKKKKKKKKKKKK'
    ],
    pipeTop: [
      'KKKKKKKKKKKKKKKK',
      'KllPPPPPPPPPPppK',
      'KlPPPPPPPPPPPPpK',
      'KlPPPPPPPPPPPPpK',
      'KlPPPPPPPPPPPPpK',
      'KlPPPPPPPPPPPPpK',
      'KlPPPPPPPPPPPPpK',
      'KlPPPPPPPPPPPPpK',
      'KlPPPPPPPPPPPPpK',
      'KlPPPPPPPPPPPPpK',
      'KlPPPPPPPPPPPPpK',
      'KlPPPPPPPPPPPPpK',
      'KlPPPPPPPPPPPPpK',
      'KlPPPPPPPPPPPPpK',
      'KlpPPPPPPPPPPPppK',
      'KKKKKKKKKKKKKKKK'
    ],
    pipeBody: [
      '.KKKKKKKKKKKKKK.',
      '.KllPPPPPPPPppK.',
      '.KlPPPPPPPPPPpK.',
      '.KlPPPPPPPPPPpK.',
      '.KlPPPPPPPPPPpK.',
      '.KlPPPPPPPPPPpK.',
      '.KlPPPPPPPPPPpK.',
      '.KlPPPPPPPPPPpK.',
      '.KlPPPPPPPPPPpK.',
      '.KlPPPPPPPPPPpK.',
      '.KlPPPPPPPPPPpK.',
      '.KlPPPPPPPPPPpK.',
      '.KlPPPPPPPPPPpK.',
      '.KlPPPPPPPPPPpK.',
      '.KlpPPPPPPPPPppK.',
      '.KKKKKKKKKKKKKK.'
    ],
    platform: [
      'KKKKKKKKKKKKKKKK',
      'KWWWWWWWWWWWWWWK',
      'KggggggggggggggK',
      'KGGGGGGGGGGGGGGK',
      'KGKKGGGGGGGGKKGK',
      'KGGGGGGGGGGGGGGK',
      'KggggggggggggggK',
      'KKKKKKKKKKKKKKKK'
    ]
  }
};

// --- Enemies -----------------------------------------------------------------
export const ENEMIES = {
  palette: 'blocks',
  frames: {
    walkerA: [
      '....KKKKKKKK....',
      '..KKSSSSSSSSKK..',
      '.KSSSSSSSSSSSSK.',
      '.KSKKSSSSSSKKSK.',
      'KSSKKSSSSSSKKSSK',
      'KSSSSSSSSSSSSSSK',
      'KSSSSKKKKKKSSSSK',
      '.KSEEEEEEEEEE SK.',
      '.KSEEEEEEEEEE SK.',
      '..KSEEEEEEEE SK..',
      '...KKKKKKKKKK...',
      '..KsssK..KsssK..',
      '.KssssK..KssssK.',
      '.KKKKKK..KKKKKK.'
    ],
    walkerB: [
      '....KKKKKKKK....',
      '..KKSSSSSSSSKK..',
      '.KSSSSSSSSSSSSK.',
      '.KSKKSSSSSSKKSK.',
      'KSSKKSSSSSSKKSSK',
      'KSSSSSSSSSSSSSSK',
      'KSSSSKKKKKKSSSSK',
      '.KSEEEEEEEEEE SK.',
      '.KSEEEEEEEEEE SK.',
      '..KSEEEEEEEE SK..',
      '...KKKKKKKKKK...',
      '....KsssKKsssK..',
      '...KssssKKssssK.',
      '...KKKKKKKKKKKK.'
    ],
    turtleA: [
      '..........KKKK..',
      '.........KYYYYK.',
      '.........KYKYYK.',
      '..KKKKKK.KYYYYK.',
      '.KTTTTTTKKKKKK..',
      'KTttTTTTTTTTTTK.',
      'KTtKTTTTTTKTTTK.',
      'KTtTTTTTTTTTTTK.',
      'KTtKTTTTTTKTTTK.',
      '.KTTTTTTTTTTTK..',
      '..KKKKKKKKKKKK..',
      '..KYYK....KYYK..',
      '.KYYYK....KYYYK.',
      '.KKKKK....KKKKK.'
    ],
    turtleB: [
      '..........KKKK..',
      '.........KYYYYK.',
      '.........KYKYYK.',
      '..KKKKKK.KYYYYK.',
      '.KTTTTTTKKKKKK..',
      'KTttTTTTTTTTTTK.',
      'KTtKTTTTTTKTTTK.',
      'KTtTTTTTTTTTTTK.',
      'KTtKTTTTTTKTTTK.',
      '.KTTTTTTTTTTTK..',
      '..KKKKKKKKKKKK..',
      '....KYYKKYYK....',
      '...KYYYKYYYK....',
      '...KKKKKKKKK....'
    ],
    shell: [
      '................',
      '................',
      '....KKKKKKKK....',
      '..KKTTTTTTTTKK..',
      '.KTttTTTTTTTTTK.',
      'KTtKTTTTTTTTKTTK',
      'KTtTTTTKKTTTTTTK',
      'KTtKTTKWWKTTKTTK',
      '.KTTTTKWWKTTTTK.',
      '..KTTTTKKTTTTK..',
      '...KKKKKKKKKK...',
      '................',
      '................',
      '................'
    ]
  }
};

// --- Item icons (14x14) for the ?-block display, HUD and power-ups ----------
export const ITEM_ICONS = {
  palette: 'items',
  frames: {
    mushroom: [
      '....KKKKKK....',
      '..KKRRRRRRKK..',
      '.KRRWWRRWWRRK.',
      '.KRWWRRRRWWRK.',
      'KRRRRWWWWRRRRK',
      'KRRRRWWWWRRRRK',
      '.KKRRRRRRRRKK.',
      '...KSSSSSSK...',
      '...KSKSSKSK...',
      '...KSSSSSSK...',
      '....KKKKKK....'
    ],
    mega: [
      '....KKKKKK....',
      '..KKOOOOOOKK..',
      '.KOOWWOOWWOOK.',
      '.KOWWOOOOWWOK.',
      'KOOOOOYYOOOOOK',
      'KOOOOOYYOOOOOK',
      '.KKOOOOOOOOKK.',
      '...KSSSSSSK...',
      '...KSKSSKSK...',
      '...KSSSSSSK...',
      '....KKKKKK....'
    ],
    mini: [
      '..............',
      '..............',
      '....KKKKKK....',
      '...KBBBBBBK...',
      '..KBWWBBWWBK..',
      '..KBBBBBBBBK..',
      '...KKBBBBKK...',
      '....KSSSSK....',
      '....KSKKSK....',
      '....KSSSSK....',
      '.....KKKK.....'
    ],
    fire: [
      '.....KKKK.....',
      '....KOOOO K...',
      '...KOYYYYOK...',
      '..KOYKKKKYOK..',
      '..KOYKYYKYOK..',
      '..KOYYYYYYOK..',
      '...KOYYYYOK...',
      '....KOOOO K...',
      '.....KGGK.....',
      '..KGGKGGKGGK..',
      '.KGGGKGGKGGGK.'
    ],
    starman: [
      '......KK......',
      '.....KYYK.....',
      '.....KYYK.....',
      '..KKKYYYYKKK..',
      '.KYYYYYYYYYYK.',
      '..KYYKYYKYYK..',
      '...KYYYYYYK...',
      '..KYYKYYKYYK..',
      '.KYYK....KYYK.',
      '.KKK......KKK.'
    ],
    shell: [
      '....KKKKKK....',
      '..KKBBBBBBKK..',
      '.KBbbBBBBbbBK.',
      'KBbKBBBBBBKbBK',
      'KBBBBKKKKBBBBK',
      'KBBBKWWWWKBBBK',
      '.KBBKWWWWKBBK.',
      '..KBBKKKKBBK..',
      '...KKKKKKKK...'
    ],
    coin: [
      '....KKKKKK....',
      '..KKYYYYYYKK..',
      '.KYyYYYYYYyYK.',
      '.KYyYKYYKYyYK.',
      'KYyYKYYYYKYyYK',
      'KYyYKYYYYKYyYK',
      'KYyYKYYYYKYyYK',
      'KYyYKYYYYKYyYK',
      '.KYyYKYYKYyYK.',
      '.KYyYYYYYYyYK.',
      '..KKYYYYYYKK..',
      '....KKKKKK....'
    ]
  }
};
