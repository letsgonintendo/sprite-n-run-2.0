// Asset manifest — the swap point for final art.
//
// The renderer looks up every visual by ID here. If `sheet` points to a
// sprite sheet that loads, frames are drawn from it; otherwise a vector
// placeholder is drawn. To replace the placeholder art for release:
//   1. Drop PNG sprite sheets into /assets (see assets/README.md).
//   2. Set `sheet` to the file path.
//   3. Adjust frame size / animation frame lists if your sheet differs.
// No game code changes are needed.
//
// Animation names are the contract between gameplay and art. Frame lists
// are indices into the sheet (left-to-right, top-to-bottom); `fps` is the
// playback rate, `loop` whether it repeats.

export const ASSETS = {
  hero1: {
    sheet: null, // e.g. 'assets/hero1.png'
    frameW: 64, frameH: 64,
    placeholder: { cap: '#e63b32', shirt: '#e63b32', overalls: '#2456c8', skin: '#ffcf9e', hair: '#5a3418', label: '1' },
    animations: {
      idle:   { frames: [0, 1], fps: 3, loop: true },
      walk:   { frames: [2, 3, 4, 5], fps: 10, loop: true },
      run:    { frames: [2, 3, 4, 5], fps: 16, loop: true },
      skid:   { frames: [6], fps: 1, loop: false },
      jump:   { frames: [7], fps: 1, loop: false },
      fall:   { frames: [8], fps: 1, loop: false },
      crouch: { frames: [9], fps: 1, loop: false },
      sneak:  { frames: [9, 10], fps: 6, loop: true },
      pound:  { frames: [11], fps: 1, loop: false },
      flip:   { frames: [12, 13, 14, 15], fps: 18, loop: true },
      stun:   { frames: [16], fps: 1, loop: false },
      win:    { frames: [17, 18], fps: 6, loop: true }
    }
  },
  hero2: {
    sheet: null,
    frameW: 64, frameH: 64,
    placeholder: { cap: '#1faa4d', shirt: '#1faa4d', overalls: '#2456c8', skin: '#f2c79b', hair: '#3a2410', label: '2' },
    animations: {
      idle:   { frames: [0, 1], fps: 3, loop: true },
      walk:   { frames: [2, 3, 4, 5], fps: 10, loop: true },
      run:    { frames: [2, 3, 4, 5], fps: 16, loop: true },
      skid:   { frames: [6], fps: 1, loop: false },
      jump:   { frames: [7], fps: 1, loop: false },
      fall:   { frames: [8], fps: 1, loop: false },
      crouch: { frames: [9], fps: 1, loop: false },
      sneak:  { frames: [9, 10], fps: 6, loop: true },
      pound:  { frames: [11], fps: 1, loop: false },
      flip:   { frames: [12, 13, 14, 15], fps: 18, loop: true },
      stun:   { frames: [16], fps: 1, loop: false },
      win:    { frames: [17, 18], fps: 6, loop: true }
    }
  },
  walker: {
    sheet: null, frameW: 48, frameH: 48,
    placeholder: { body: '#c98a5a', belly: '#ffe3c2', feet: '#8a5a33' },
    animations: { walk: { frames: [0, 1], fps: 7, loop: true }, squashed: { frames: [2], fps: 1, loop: false } }
  },
  turtle: {
    sheet: null, frameW: 48, frameH: 56,
    placeholder: { shell: '#1e9e46', shellDark: '#0f6b2d', skin: '#ffe3a3' },
    animations: { walk: { frames: [0, 1], fps: 6, loop: true }, shell: { frames: [2], fps: 1, loop: false } }
  },
  bigStar: {
    sheet: null, frameW: 64, frameH: 64,
    placeholder: { fill: '#ffd83d', stroke: '#e07b00' },
    animations: { idle: { frames: [0, 1, 2, 3], fps: 8, loop: true } }
  },
  coin: {
    sheet: null, frameW: 32, frameH: 32,
    placeholder: { fill: '#ffd83d', stroke: '#d98e00' },
    animations: { spin: { frames: [0, 1, 2, 3], fps: 10, loop: true } }
  },
  tiles: {
    sheet: null, frameW: 48, frameH: 48,
    placeholder: {},
    animations: {}
  }
};

// Sound cues are named events; the audio layer synthesizes placeholders.
// Replace with sampled audio by mapping cue -> file in AUDIO_FILES.
export const AUDIO_FILES = {
  jump: null, doubleJump: null, tripleJump: null, coin: null, stomp: null,
  groundPound: null, starSpawn: null, starCollect: null, powerup: null,
  fireball: null, hurt: null, kick: null, countdown: null, go: null,
  roundWin: null, matchWin: null
};
