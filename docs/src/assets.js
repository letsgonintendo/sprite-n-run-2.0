// Asset manifest — the swap point for final art.
//
// V4 art is original pixel art defined as pixel maps in src/pixelart.js and
// rendered by the shell into offscreen canvases (nearest-neighbour). The
// same maps are exported as PNG sprite sheets in assets/sprites/ via
// tools/gen-sprites.py. To replace a sprite, edit its pixel map or point
// `sheet` at a PNG and teach the renderer to load it; gameplay code only
// ever references these IDs and animation names.

export const ASSETS = {
  astronaut: { // Sprite Bro Eins
    sheet: 'assets/sprites/astronaut.png', frameW: 23, frameH: 26,
    animations: ['idle', 'walkA', 'walkB', 'jump', 'fall', 'crouch', 'sneakA', 'sneakB', 'skid', 'pound', 'stun', 'win']
  },
  ninja: { // Spuraito Bruo Zuwai
    sheet: 'assets/sprites/ninja.png', frameW: 23, frameH: 26,
    animations: ['idle', 'walkA', 'walkB', 'jump', 'fall', 'crouch', 'sneakA', 'sneakB', 'skid', 'pound', 'stun', 'win']
  },
  flame: { // the collectible "Sprite": white-blue flame with sunglasses
    sheet: 'assets/sprites/flame.png', frameW: 21, frameH: 22,
    animations: ['flicker0', 'flicker1', 'flicker2', 'flicker3']
  },
  tiles: {
    sheet: 'assets/sprites/tiles.png', frameW: 17, frameH: 16,
    animations: ['brick', 'questionFrame', 'used', 'pipeTop', 'pipeBody', 'platform']
  },
  enemies: {
    sheet: 'assets/sprites/enemies.png', frameW: 17, frameH: 14,
    animations: ['walkerA', 'walkerB', 'turtleA', 'turtleB', 'shell']
  },
  items: {
    sheet: 'assets/sprites/items.png', frameW: 14, frameH: 12,
    animations: ['mushroom', 'mega', 'mini', 'fire', 'starman', 'shell', 'coin']
  }
};

// Sound cues are named events; the audio layer synthesizes placeholders.
// Replace with sampled audio by mapping cue -> file in AUDIO_FILES.
export const AUDIO_FILES = {
  jump: null, doubleJump: null, tripleJump: null, coin: null, stomp: null,
  groundPound: null, starSpawn: null, starCollect: null, powerup: null,
  fireball: null, hurt: null, kick: null, countdown: null, go: null,
  roundWin: null, matchWin: null, question: null, bump: null, break: null,
  perfect: null
};
