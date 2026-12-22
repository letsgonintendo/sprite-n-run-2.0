// Central tuning. Every value that defines how the game feels lives here.
//
// V4 grid rule: ONE BLOCK = ONE TILE (48px) is the unit of measure for the
// whole world, like in classic platformers. Every static element (blocks,
// ?-blocks, coins, pipes, platforms, spawn points) sits exactly on tile
// cells, and every hitbox stays inside its own cell footprint (gaps only
// inside the cell), so nothing overlaps or clips into anything else.
export const TILE = 48;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const MINIMAP_H = 76;

export const PLAYER_NAMES = ['Sprite Bro Eins', 'Spuraito Bruo Zuwai'];
// HUD label of the collectible counter per player (Leon's naming):
export const COLLECTIBLE_LABELS = ['Sprite', 'Spuraito'];
export const COLLECTIBLE_NAME = 'Sprites';

// Playable characters (V6 character select). `label` is the collectible
// counter label that belongs to the character: astronaut -> Sprite,
// ninja -> Spuraito. match.options.characters holds one id per player.
export const CHARACTERS = [
  { id: 'astronaut', name: 'Sprite Bro Eins', label: 'Sprite', role: 'Astronaut', desc: 'Freundlicher, cooler Astronaut. Sammelt Sprites.' },
  { id: 'ninja', name: 'Spuraito Bruo Zuwai', label: 'Spuraito', role: 'Ninja', desc: 'Mysteriöser, grimmiger Ninja. Sammelt Spuraitos.' },
  { id: 'cowboy', name: 'Jesse der Cowboy', label: 'Lasso', role: 'Cowboy', desc: 'Hut, Halstuch und ein Lasso, das nie daneben geht. Jesse bleibt auch im größten Getümmel lässig.' },
  { id: 'waldlaeuferin', name: 'Aiyana die Waldläuferin', label: 'Blatt', role: 'Waldläuferin', desc: 'Aiyana kennt jeden Pfad, jeden Bach und jeden Ast der Arena. Mit Bogen und ruhiger Hand findet sie jede Sprite-Flamme.' },
  { id: 'piratin', name: 'Mara die Piratin', label: 'Beute', role: 'Piratin', desc: 'Kapitänin Mara entert jede Arena wie ein Schiff. Ihr Säbel blitzt, und keine Sprite-Flamme ist vor ihr sicher.' },
  { id: 'ritter', name: 'Bruno der Ritter', label: 'Wappen', role: 'Ritter', desc: 'In glänzender Rüstung und mit rotem Helmbusch stürmt Bruno voran. Sein Wappen leuchtet bei jedem Sprung.' },
  { id: 'roboter', name: 'BOLT der Roboter', label: 'Volt', role: 'Roboter', desc: 'BOLT piept, blinkt und düst mit leuchtendem Kern durch die Arena. Seine Antenne findet Sprites wie ein Radar.' },
  { id: 'magierin', name: 'Luna die Magierin', label: 'Mana', role: 'Magierin', desc: 'Lunas Zauberstab sprüht Sternenfunken bei jedem Schritt. Mit spitzem Hut und Mondschein im Blick verzaubert sie die Arena.' },
  { id: 'samurai', name: 'Kenji der Samurai', label: 'Ehre', role: 'Samurai', desc: 'Ruhig, präzise, blitzschnell: Kenji zieht sein Katana nur, wenn es zählt. Jeder Sprung sitzt wie ein Schnitt.' },
  { id: 'wikingerin', name: 'Freya die Wikingerin', label: 'Rune', role: 'Wikingerin', desc: 'Mit Rundschild, Zöpfen und Axt stürmt Freya in die Arena. Sie lacht dem Sturm ins Gesicht.' },
  { id: 'detektiv', name: 'Emil der Detektiv', label: 'Spur', role: 'Detektiv', desc: 'Emil findet jede Spur – und jede versteckte Sprite-Flamme. Seine Lupe ist immer griffbereit.' },
  { id: 'rennfahrerin', name: 'Nina die Rennfahrerin', label: 'Turbo', role: 'Rennfahrerin', desc: 'Helm auf, Visier hoch, Vollgas: Nina ist die Schnellste der Arena. Die Zielflagge hat sie gleich dabei.' }
];

// ?-block mini display: cycles through all items; the item shown in the
// moment the block is hit from below is the one that comes out.
// V7 item set (own inventions, no Mario items): Power-Dose grows you,
// the rest are abilities / instant effects. Ability replaces ability,
// size is a separate layer (the can never overwrites an ability).
export const ROULETTE_ITEMS = ['can', 'coin', 'grenade', 'shuriken', 'core', 'shield', 'smoke', 'frost'];
export const ITEM_NAMES = {
  can: 'Power-Dose', coin: 'Münze', grenade: 'Granatenwerfer',
  shuriken: 'Ninja-Sterne', core: 'Kosmischer Kern', shield: 'Schild-Blase',
  smoke: 'Rauchbombe', frost: 'Frost-Orb'
};

export const PHYS = {
  // V5 Wonder-style feel: weightier and snappier than V4, less floaty,
  // strong momentum, expressive poses. Gravity is higher, jumps start
  // faster, the apex hangs briefly, falls are capped soft.
  gravity: 2350,
  fallGravityMultiplier: 1.28,
  apexGravityMultiplier: 0.52,
  apexWindow: 175,           // |vy| below this = soft apex hang
  maxFallSpeed: 985,
  walkSpeed: 288,
  runSpeed: 458,
  sneakSpeed: 122,
  groundAcceleration: 3450,  // snappy start, clear run-up curve
  airAcceleration: 2350,     // high air control
  airTurnAcceleration: 3300, // reversing in air is quicker than speeding up
  groundFriction: 3050,
  iceFriction: 430,
  iceAcceleration: 980,
  skidAcceleration: 4700,
  skidMinSpeed: 205,
  jumpVelocity: 862,
  doubleJumpVelocity: 942,
  tripleJumpVelocity: 1112,
  backflipVelocity: 1112, // custom move, only with customMoves enabled
  longJumpVelocityY: 648,
  longJumpVelocityX: 718,
  wallJumpVelocity: 902,
  wallJumpVelocityX: 414,
  wallSlideSpeed: 148,      // slow wall slide, easy wall jumps
  jumpCutFactor: 0.44,      // releasing jump keeps 44% upward speed
  jumpCutMinSpeed: -255,
  tripleMinSpeed: 312,
  longJumpMinSpeed: 240,
  coyoteTime: 0.10,
  jumpBufferTime: 0.14,
  chainWindow: 0.34,
  groundPoundHover: 0.17,
  groundPoundSpeed: 1210,
  // Momentum: well-timed jump chains build speed instead of losing it.
  chainSpeedBonus: [0, 0, 28, 58],   // extra px/s cap per jump stage
  perfectLandingBoost: 36,           // px/s gained on a buffered chain jump
  perfectLandingWindow: 0.14,        // jump pressed this soon after landing
  maxChainSpeed: 575,                // absolute cap for chain-built speed
  cornerCorrection: 12,              // px of edge forgiveness, no clipping
  stepAssist: 49                     // one full block: feet glide up 1-tile steps
};

// Match rules mirroring the DS battle mode options.
export const DEFAULT_OPTIONS = {
  mode: 'cpu',          // 'cpu' | 'local'
  course: 'grassland',  // course id or 'random'
  starsToWin: 5,        // Sprites to win a round: 3 | 5 | 10
  roundsToWin: 2,       // 1 | 2 | 3
  lives: 5,             // 3 | 5 | Infinity
  starRespawnDelay: 10, // seconds until the next Sprite appears
  customMoves: false,   // long jump + sneak backflip (Leon's additions)
  characters: ['astronaut', 'ninja'], // character id per player (CHARACTERS)
  rouletteRate: 7       // ?-block display items per second (timeable)
};

// Hitboxes: always inside the player's cell footprint (1 tile wide,
// up to 1.5 tiles tall). V7: only small/big sizes; ability forms
// (grenade/shuriken/frost/shield) use the big measures while active.
export const FORM_SIZE = {
  small: { w: 40, h: 56 },
  big: { w: 44, h: 72 },
  grenade: { w: 44, h: 72 },
  shuriken: { w: 44, h: 72 },
  frost: { w: 44, h: 72 },
  shield: { w: 44, h: 72 }
};
