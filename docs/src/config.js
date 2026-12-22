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

// ?-block mini display: cycles through all items; the item shown in the
// moment the block is hit from below is the one that comes out.
export const ROULETTE_ITEMS = ['mushroom', 'coin', 'fire', 'mini', 'shell', 'starman', 'mega'];
export const ITEM_NAMES = {
  mushroom: 'Pilz', coin: 'Münze', fire: 'Feuerblume', mini: 'Mini-Pilz',
  shell: 'Blauer Panzer', starman: 'Sprite-Power', mega: 'Mega-Pilz'
};

export const PHYS = {
  gravity: 2100,
  fallGravityMultiplier: 1.16,
  apexGravityMultiplier: 0.64,
  maxFallSpeed: 1080,
  walkSpeed: 302,
  runSpeed: 460,
  sneakSpeed: 120,
  groundAcceleration: 2850,
  airAcceleration: 1850,
  groundFriction: 2550,
  iceFriction: 420,
  iceAcceleration: 950,
  skidAcceleration: 3900,
  jumpVelocity: 828,
  doubleJumpVelocity: 912,
  tripleJumpVelocity: 1086,
  backflipVelocity: 1086, // custom move, only with customMoves enabled
  longJumpVelocityY: 632,
  longJumpVelocityX: 705,
  wallJumpVelocity: 892,
  tripleMinSpeed: 316,
  longJumpMinSpeed: 242,
  coyoteTime: 0.09,
  jumpBufferTime: 0.13,
  chainWindow: 0.32,
  groundPoundHover: 0.16,
  groundPoundSpeed: 1180,
  // V4 momentum: well-timed jump chains build speed instead of losing it.
  chainSpeedBonus: [0, 0, 26, 54],   // extra px/s cap per jump stage
  perfectLandingBoost: 34,           // px/s gained on a buffered chain jump
  perfectLandingWindow: 0.13,        // jump pressed this soon after landing
  maxChainSpeed: 560,                // absolute cap for chain-built speed
  cornerCorrection: 11,              // px of edge forgiveness, no clipping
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
  rouletteRate: 7       // ?-block display items per second (timeable)
};

// Hitboxes: always inside the player's cell footprint (1 tile wide,
// up to 1.5 tiles tall; mega is a clean 1.5 x 2 tiles).
export const FORM_SIZE = {
  small: { w: 40, h: 56 },
  big: { w: 44, h: 72 },
  fire: { w: 44, h: 72 },
  mini: { w: 32, h: 40 },
  mega: { w: 72, h: 96 },
  shell: { w: 44, h: 64 }
};
