// Central tuning. Every value that defines how the game feels lives here,
// so playtest comparisons against the reference only ever touch this file.
export const TILE = 48;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const MINIMAP_H = 76;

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
  groundPoundSpeed: 1180
};

// Match rules mirroring the DS battle mode options.
export const DEFAULT_OPTIONS = {
  mode: 'cpu',          // 'cpu' | 'local'
  course: 'grassland',  // course id or 'random'
  starsToWin: 5,        // 3 | 5 | 10 (original default: 5)
  roundsToWin: 2,       // 1 | 2 | 3 (original default: 2)
  lives: 5,             // 3 | 5 | Infinity
  starRespawnDelay: 10, // seconds, like the original
  customMoves: false    // long jump + sneak backflip (Leon's additions)
};

export const FORM_SIZE = {
  small: { w: 44, h: 58 },
  big: { w: 50, h: 72 },
  fire: { w: 50, h: 72 },
  mini: { w: 34, h: 42 },
  mega: { w: 78, h: 104 },
  shell: { w: 48, h: 64 }
};
