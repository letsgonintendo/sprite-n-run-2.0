// Renderer V7: portals instead of pipes (portal pedestal solids with
// animated energy swirl, portal creature instead of the plant), new item
// icons/effects (can/grenade/shuriken/core/shield/smoke/frost), hero
// push/drink/climb poses, jetpack flames + ninja shadow trail, vines/
// ropes/rope arrows, vertical parallax (cameraY down to -720) and a
// height-aware minimap. Based on the V6 layered scene:
// draws the simulation with the original pixel art from
// pixelart.js, wrapped in a layered, lit scene so it reads as a spatial
// game rather than a drawing on paper:
//
//   sky (cached strip: gradient, stars, milky way, rainbow)
//   -> far silhouettes (parallax .16, pale/blue = atmospheric perspective)
//   -> mid silhouettes (parallax .36, softer)
//   -> near ridge + animated deco props (parallax .62, saturated)
//   -> world (terrain, tiles, entities; contact shadows, AO, highlights)
//   -> foreground silhouettes (parallax 1.22, dark, sparse)
//   -> lighting: darkness mask with radial light cutouts on dark maps
//      (players, Sprite flame, torches, ?-blocks, lava), mood tint,
//      vignette. Glow uses cached radial sprites, never shadowBlur.
//
// Parallax strips are pre-rendered once per theme into offscreen canvases
// and tiled; ambient particles are deterministic (hash-based, no per-frame
// allocation, bounded counts) so iPhone Safari stays smooth. Unknown enemy
// types / deco values / item icons fall back gracefully instead of crashing.
// Also renders a low-resolution copy into the backdrop canvas, which CSS
// blurs behind the dashed frame.
import { VIEW_W, VIEW_H, MINIMAP_H, TILE, PLAYER_NAMES, COLLECTIBLE_LABELS, CHARACTERS as CHAR_DEFS } from './config.js';
import { PALETTES, CHARACTERS, FLAME, TILES, ENEMIES, ITEM_ICONS } from './pixelart.js';
import { center, terrainHeightAt, wrappedDx, rouletteItemAt } from './game.js';

const clampR = (v, min, max) => Math.max(min, Math.min(max, v));
const TAU = Math.PI * 2;
// Deterministic 0..1 hash for particles/speckles (no allocation, stable).
const hash01 = (i, seed = 0) => {
  let h = (i * 2654435761 + seed * 40503) >>> 0;
  h ^= h >> 13; h = (h * 1274126177) >>> 0; h ^= h >> 16;
  return (h >>> 0) / 4294967296;
};
const mod = (a, n) => ((a % n) + n) % n;

// --- colour helpers (cached; only used while building strips/tints) ---
const _rgbCache = new Map();
function rgb(hex) {
  let v = _rgbCache.get(hex);
  if (!v) {
    const s = String(hex || '#888888').replace('#', '');
    const n = parseInt(s.length === 3 ? s.split('').map(c => c + c).join('') : s, 16);
    v = Number.isNaN(n) ? [136, 136, 136] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    _rgbCache.set(hex, v);
  }
  return v;
}
const mix = (a, b, t) => {
  const A = rgb(a), B = rgb(b);
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)},${Math.round(A[1] + (B[1] - A[1]) * t)},${Math.round(A[2] + (B[2] - A[2]) * t)})`;
};
const shade = (hex, f) => mix(hex, f < 1 ? '#000000' : '#ffffff', Math.abs(f - 1));
const rgba = (hex, a) => { const c = rgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };

function mapToCanvas(rows, paletteName) {
  const palette = PALETTES[paletteName] || {};
  const w = Math.max(1, ...rows.map(r => r.length));
  const c = document.createElement('canvas');
  c.width = w; c.height = Math.max(1, rows.length);
  const g = c.getContext('2d');
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = palette[row[x]];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

// Cached tinted copy of a sprite (theme-tinted tiles, fire heroes, glows).
const _tintCache = new Map();
function tinted(img, color, alpha) {
  const key = `${img.width}x${img.height}|${color}|${alpha}|${img._tid || (img._tid = Math.random())}`;
  let c = _tintCache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = rgba(color, alpha);
  g.fillRect(0, 0, c.width, c.height);
  if (_tintCache.size > 160) _tintCache.clear();
  _tintCache.set(key, c);
  return c;
}

// Soft radial glow sprite (white core -> transparent), tinted per colour.
let _glowBase = null;
function glowSprite(color) {
  if (!_glowBase) {
    _glowBase = document.createElement('canvas');
    _glowBase.width = _glowBase.height = 128;
    const g = _glowBase.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  return color === '#ffffff' ? _glowBase : tinted(_glowBase, color, 0.85);
}

function buildSprites() {
  const sprites = { astronaut: {}, ninja: {}, flame: [], tiles: {}, enemies: {}, items: {} };
  for (const [name, def] of Object.entries(CHARACTERS)) {
    sprites[name] = sprites[name] || {};
    for (const [frame, rows] of Object.entries(def.frames)) sprites[name][frame] = mapToCanvas(rows, def.palette);
  }
  sprites.flame = FLAME.frames.map(rows => mapToCanvas(rows, FLAME.palette));
  for (const [frame, rows] of Object.entries(TILES.frames)) sprites.tiles[frame] = mapToCanvas(rows, TILES.palette);
  for (const [frame, rows] of Object.entries(ENEMIES.frames)) sprites.enemies[frame] = mapToCanvas(rows, ENEMIES.palette);
  for (const [frame, rows] of Object.entries(ITEM_ICONS.frames)) sprites.items[frame] = mapToCanvas(rows, ITEM_ICONS.palette);
  // Fire-form tinted copies of both characters (warm orange wash).
  for (const name of ['astronaut', 'ninja']) {
    sprites[name + 'Fire'] = {};
    for (const [frame, img] of Object.entries(sprites[name] || {})) sprites[name + 'Fire'][frame] = tinted(img, '#ff6e28', 0.42);
  }
  return sprites;
}

// --- theme / mood -------------------------------------------------------
const KNOWN_DECO = new Set(['flowers', 'crystals', 'snow', 'torches', 'pipes', 'ghost', 'fortress',
  'clouds', 'desert', 'jungle', 'beach', 'volcano', 'mushrooms', 'night']);
const DEFAULT_THEME = {
  skyTop: '#65bfff', skyBottom: '#dff6ff', ground: '#9b5a2e', groundDark: '#b8733b',
  top: '#42b84f', topLight: '#65d86c', hill: '#69bd62', hillDark: '#4da653',
  accent: '#ff6b9d', deco: 'flowers', sun: '#fff3b0', dark: false
};
function themeOf(match) {
  const t = (match && match.course && match.course.theme) || {};
  const theme = { ...DEFAULT_THEME, ...t };
  if (!KNOWN_DECO.has(theme.deco)) theme.deco = 'flowers';
  return theme;
}
// Light mood per deco: how dark the scene is, and the ambient tint.
function moodOf(theme) {
  switch (theme.deco) {
    case 'night': return { darkness: 0.52, tint: 'rgba(20,30,80,.16)', celestial: 'moon' };
    case 'ghost': return { darkness: 0.55, tint: 'rgba(30,40,70,.18)', celestial: 'moon' };
    case 'fortress': return { darkness: 0.46, tint: 'rgba(50,30,60,.16)', celestial: 'moon' };
    case 'crystals': return { darkness: 0.48, tint: 'rgba(20,40,90,.15)', celestial: 'none' };
    case 'torches': return { darkness: 0.5, tint: 'rgba(60,30,50,.16)', celestial: 'none' };
    case 'pipes': return { darkness: 0.34, tint: 'rgba(20,50,50,.14)', celestial: 'none' };
    case 'volcano': return { darkness: 0.38, tint: 'rgba(90,30,10,.16)', celestial: 'duskSun' };
    case 'desert': return { darkness: 0.1, tint: 'rgba(255,150,60,.13)', celestial: 'duskSun' };
    case 'beach': return { darkness: 0.04, tint: 'rgba(255,190,90,.10)', celestial: 'sun' };
    case 'mushrooms': return { darkness: 0.2, tint: 'rgba(80,40,110,.14)', celestial: 'duskSun' };
    case 'jungle': return { darkness: 0.12, tint: 'rgba(20,90,50,.10)', celestial: 'sun' };
    default: return { darkness: theme.dark ? 0.45 : 0, tint: theme.dark ? 'rgba(20,30,80,.14)' : null, celestial: theme.dark ? 'moon' : 'sun' };
  }
}

// --- parallax layer strips (pre-rendered per theme, tiled) --------------
const STRIP_W = 1536;
const _stripCache = new Map();

function paintSky(g, theme, deco, mood) {
  const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, theme.skyTop);
  grad.addColorStop(0.62, mix(theme.skyTop, theme.skyBottom, 0.65));
  grad.addColorStop(1, theme.skyBottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, STRIP_W, VIEW_H);
  const dark = mood.darkness > 0.3;
  if (dark || deco === 'night' || deco === 'ghost') {
    // Star field (twinkle is added dynamically on top).
    for (let i = 0; i < 150; i++) {
      const x = hash01(i, 11) * STRIP_W, y = hash01(i, 12) * 430;
      const r = hash01(i, 13) < 0.12 ? 2.4 : 1.4;
      g.fillStyle = `rgba(255,255,255,${0.35 + hash01(i, 14) * 0.6})`;
      g.fillRect(x, y, r, r);
      if (x < 4) g.fillRect(x + STRIP_W, y, r, r);
    }
    if (deco === 'night') {
      // Milky way: soft diagonal band of faint dots.
      for (let i = 0; i < 260; i++) {
        const t = hash01(i, 21);
        const x = t * STRIP_W, y = 60 + t * 300 + (hash01(i, 22) - 0.5) * 90;
        g.fillStyle = `rgba(200,220,255,${0.05 + hash01(i, 23) * 0.16})`;
        g.beginPath(); g.arc(x, y, 1 + hash01(i, 24) * 2.6, 0, TAU); g.fill();
      }
    }
  }
  if (deco === 'clouds' || deco === 'flowers' || deco === 'beach') {
    // Rainbow arcs (soft, behind everything).
    const cols = ['#ff6b6b', '#ffa53e', '#ffd83d', '#51cf66', '#3ec6ff', '#9775fa'];
    g.globalAlpha = deco === 'clouds' ? 0.5 : 0.28;
    cols.forEach((col, i) => {
      g.strokeStyle = col; g.lineWidth = 17;
      g.beginPath(); g.arc(STRIP_W * 0.72, 700, 560 - i * 18, Math.PI, TAU); g.stroke();
    });
    g.globalAlpha = 1;
  }
  if (!dark) {
    // Distant pale cloud banks baked into the sky strip.
    g.fillStyle = 'rgba(255,255,255,.55)';
    for (let i = 0; i < 7; i++) {
      const x = i * 256 + hash01(i, 31) * 90, y = 70 + hash01(i, 32) * 190, s = 0.8 + hash01(i, 33) * 0.9;
      for (const ox of [x, x - STRIP_W, x + STRIP_W]) {
        g.beginPath();
        g.ellipse(ox, y, 74 * s, 22 * s, 0, 0, TAU);
        g.ellipse(ox + 52 * s, y + 6 * s, 52 * s, 17 * s, 0, 0, TAU);
        g.ellipse(ox - 54 * s, y + 8 * s, 46 * s, 15 * s, 0, 0, TAU);
        g.fill();
      }
    }
  }
}

// Silhouette painters; x is wrapped by caller for seamless tiling.
function silHill(g, x, baseY, r, color) {
  g.fillStyle = color;
  g.beginPath(); g.ellipse(x, baseY, r, r * 0.44, 0, Math.PI, TAU); g.fill();
  g.fillRect(x - r, baseY - 2, r * 2, VIEW_H - baseY + 2);
}
function silMountain(g, x, baseY, w, h, color, snowCol) {
  g.fillStyle = color;
  g.beginPath(); g.moveTo(x - w / 2, baseY); g.lineTo(x, baseY - h); g.lineTo(x + w / 2, baseY); g.closePath(); g.fill();
  if (snowCol) {
    g.fillStyle = snowCol;
    g.beginPath(); g.moveTo(x - w * 0.14, baseY - h * 0.72); g.lineTo(x, baseY - h); g.lineTo(x + w * 0.14, baseY - h * 0.72);
    g.lineTo(x + w * 0.05, baseY - h * 0.64); g.lineTo(x, baseY - h * 0.7); g.lineTo(x - w * 0.05, baseY - h * 0.64);
    g.closePath(); g.fill();
  }
}
function silTree(g, x, baseY, s, color, trunk) {
  g.fillStyle = trunk;
  g.fillRect(x - 5 * s, baseY - 52 * s, 10 * s, 52 * s);
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, baseY - 92 * s, 44 * s, 0, TAU);
  g.arc(x - 36 * s, baseY - 66 * s, 30 * s, 0, TAU);
  g.arc(x + 36 * s, baseY - 66 * s, 30 * s, 0, TAU);
  g.fill();
}
function silPine(g, x, baseY, s, color, trunk) {
  g.fillStyle = trunk;
  g.fillRect(x - 4 * s, baseY - 26 * s, 8 * s, 26 * s);
  g.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    const w = (52 - i * 13) * s, y = baseY - (22 + i * 34) * s;
    g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x, y - 52 * s); g.lineTo(x + w / 2, y); g.closePath(); g.fill();
  }
}
function silPalm(g, x, baseY, s, color, trunk) {
  g.strokeStyle = trunk; g.lineWidth = 9 * s; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, baseY); g.quadraticCurveTo(x + 14 * s, baseY - 70 * s, x + 34 * s, baseY - 118 * s); g.stroke();
  g.strokeStyle = color; g.lineWidth = 7 * s;
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (0.08 + i * 0.17);
    g.beginPath(); g.moveTo(x + 34 * s, baseY - 118 * s);
    g.quadraticCurveTo(x + 34 * s + Math.cos(a) * 44 * s, baseY - 118 * s - Math.sin(a) * 30 * s,
      x + 34 * s + Math.cos(a) * 72 * s, baseY - 118 * s - Math.sin(a) * 30 * s + 26 * s);
    g.stroke();
  }
}
function silCactus(g, x, baseY, s, color) {
  g.fillStyle = color;
  const w = 20 * s;
  g.beginPath(); g.roundRect(x - w / 2, baseY - 96 * s, w, 96 * s, w / 2); g.fill();
  g.beginPath(); g.roundRect(x - w / 2 - 20 * s, baseY - 72 * s, 13 * s, 40 * s, 7 * s); g.fill();
  g.fillRect(x - w / 2 - 20 * s, baseY - 44 * s, 22 * s, 12 * s);
  g.beginPath(); g.roundRect(x + w / 2 + 8 * s, baseY - 84 * s, 13 * s, 44 * s, 7 * s); g.fill();
  g.fillRect(x + w / 2 - 2 * s, baseY - 52 * s, 22 * s, 12 * s);
}
function silMushroom(g, x, baseY, s, cap, stem, spot) {
  g.fillStyle = stem;
  g.beginPath();
  g.moveTo(x - 13 * s, baseY); g.quadraticCurveTo(x - 9 * s, baseY - 56 * s, x - 16 * s, baseY - 78 * s);
  g.lineTo(x + 16 * s, baseY - 78 * s); g.quadraticCurveTo(x + 9 * s, baseY - 56 * s, x + 13 * s, baseY);
  g.closePath(); g.fill();
  g.fillStyle = cap;
  g.beginPath(); g.ellipse(x, baseY - 80 * s, 58 * s, 34 * s, 0, Math.PI, TAU); g.fill();
  g.fillRect(x - 58 * s, baseY - 82 * s, 116 * s, 5 * s);
  g.fillStyle = spot;
  g.beginPath();
  g.ellipse(x - 28 * s, baseY - 98 * s, 11 * s, 7 * s, -0.4, 0, TAU);
  g.ellipse(x + 16 * s, baseY - 108 * s, 13 * s, 8 * s, 0.3, 0, TAU);
  g.ellipse(x + 38 * s, baseY - 90 * s, 8 * s, 5 * s, 0.5, 0, TAU);
  g.fill();
}
function silCrystal(g, x, baseY, s, color, hi) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x - 18 * s, baseY); g.lineTo(x - 6 * s, baseY - 86 * s); g.lineTo(x + 8 * s, baseY - 104 * s);
  g.lineTo(x + 20 * s, baseY); g.closePath(); g.fill();
  g.beginPath();
  g.moveTo(x + 12 * s, baseY); g.lineTo(x + 30 * s, baseY - 58 * s); g.lineTo(x + 42 * s, baseY); g.closePath(); g.fill();
  g.fillStyle = hi;
  g.beginPath();
  g.moveTo(x - 2 * s, baseY); g.lineTo(x + 6 * s, baseY - 92 * s); g.lineTo(x + 12 * s, baseY); g.closePath(); g.fill();
}
function silTower(g, x, baseY, w, h, color, roof, winCol, seed) {
  g.fillStyle = color;
  g.fillRect(x - w / 2, baseY - h, w, h);
  for (let bx = x - w / 2; bx < x + w / 2 - 8; bx += 20) g.fillRect(bx, baseY - h - 16, 12, 16);
  if (roof) {
    g.fillStyle = roof;
    g.beginPath(); g.moveTo(x - w / 2 - 10, baseY - h - 14); g.lineTo(x, baseY - h - 74); g.lineTo(x + w / 2 + 10, baseY - h - 14); g.closePath(); g.fill();
  }
  if (winCol) {
    g.fillStyle = winCol;
    for (let i = 0; i < 4; i++) {
      const wx = x - w / 2 + 14 + hash01(seed + i, 41) * (w - 34);
      const wy = baseY - h + 26 + hash01(seed + i, 42) * (h - 70);
      g.beginPath(); g.roundRect(wx, wy, 11, 17, 5); g.fill();
    }
  }
}
function silHouse(g, x, baseY, s, color, roof, winCol, seed) {
  g.fillStyle = color;
  g.fillRect(x - 62 * s, baseY - 118 * s, 124 * s, 118 * s);
  g.fillRect(x + 34 * s, baseY - 196 * s, 44 * s, 196 * s); // crooked tower
  g.fillStyle = roof;
  g.beginPath(); g.moveTo(x - 76 * s, baseY - 112 * s); g.lineTo(x - 6 * s, baseY - 196 * s); g.lineTo(x + 48 * s, baseY - 112 * s); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(x + 26 * s, baseY - 190 * s); g.lineTo(x + 56 * s, baseY - 258 * s); g.lineTo(x + 86 * s, baseY - 190 * s); g.closePath(); g.fill();
  g.fillStyle = winCol;
  for (let i = 0; i < 5; i++) {
    const wx = x - 48 * s + hash01(seed + i, 51) * 104 * s;
    const wy = baseY - 100 * s + hash01(seed + i, 52) * 74 * s;
    g.fillRect(wx, wy, 13 * s, 19 * s);
  }
  g.beginPath(); g.arc(x + 56 * s, baseY - 168 * s, 10 * s, 0, TAU); g.fill(); // round tower window
}
function silDeadTree(g, x, baseY, s, color) {
  g.strokeStyle = color; g.lineCap = 'round';
  g.lineWidth = 11 * s;
  g.beginPath(); g.moveTo(x, baseY); g.quadraticCurveTo(x + 6 * s, baseY - 60 * s, x - 4 * s, baseY - 112 * s); g.stroke();
  g.lineWidth = 6 * s;
  const branch = (bx, by, dx, dy) => { g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + dx * 0.5, by + dy * 0.7, bx + dx, by + dy); g.stroke(); };
  branch(x - 2 * s, baseY - 84 * s, -52 * s, -34 * s);
  branch(x - 4 * s, baseY - 108 * s, 46 * s, -40 * s);
  branch(x - 4 * s, baseY - 112 * s, -16 * s, -48 * s);
  branch(x + 30 * s, baseY - 128 * s, 26 * s, -22 * s);
  branch(x - 38 * s, baseY - 104 * s, -24 * s, -26 * s);
}
function silPortal(g, x, baseY, s, color, hi) {
  // Portal pedestal silhouette: tapered stone base + floating energy ring.
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x - 30 * s, baseY); g.lineTo(x - 20 * s, baseY - 96 * s);
  g.lineTo(x + 20 * s, baseY - 96 * s); g.lineTo(x + 30 * s, baseY);
  g.closePath(); g.fill();
  g.fillRect(x - 38 * s, baseY - 14 * s, 76 * s, 14 * s);
  g.fillStyle = hi;
  g.fillRect(x - 14 * s, baseY - 92 * s, 7 * s, 80 * s);
  g.strokeStyle = color; g.lineWidth = 11 * s;
  g.beginPath(); g.ellipse(x, baseY - 116 * s, 46 * s, 19 * s, 0, 0, TAU); g.stroke();
  g.strokeStyle = hi; g.lineWidth = 4 * s;
  g.beginPath(); g.ellipse(x, baseY - 116 * s, 38 * s, 14 * s, 0, Math.PI * 1.05, Math.PI * 1.8); g.stroke();
}
function silVolcano(g, x, baseY, w, h, color, lavaCol) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x - w / 2, baseY); g.quadraticCurveTo(x - w * 0.18, baseY - h * 0.72, x - w * 0.09, baseY - h);
  g.lineTo(x + w * 0.09, baseY - h); g.quadraticCurveTo(x + w * 0.18, baseY - h * 0.72, x + w / 2, baseY);
  g.closePath(); g.fill();
  g.fillStyle = lavaCol;
  g.beginPath(); g.ellipse(x, baseY - h, w * 0.1, 9, 0, 0, TAU); g.fill();
  g.strokeStyle = lavaCol; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - 6, baseY - h + 4);
  g.quadraticCurveTo(x - w * 0.08, baseY - h * 0.55, x - w * 0.16, baseY - h * 0.2); g.stroke();
  g.beginPath(); g.moveTo(x + 10, baseY - h + 4);
  g.quadraticCurveTo(x + w * 0.12, baseY - h * 0.5, x + w * 0.2, baseY - h * 0.16); g.stroke();
}

function paintLayer(g, theme, deco, layer) {
  // layer: 0 far, 1 mid, 2 near, 3 foreground. Atmospheric perspective:
  // far = pale & blue-shifted, near = saturated & darker.
  const baseY = [656, 688, 716, VIEW_H + 6][layer];
  const pale = [0.58, 0.3, 0, 0][layer];
  let col = mix(theme.hill, theme.skyBottom, pale);
  let colDark = mix(theme.hillDark, theme.skyBottom, pale);
  if (layer === 2) { col = shade(theme.hill, 0.94); colDark = shade(theme.hillDark, 0.9); }
  if (layer === 3) { col = shade(theme.hillDark, 0.42); colDark = col; }
  const trunk = shade(colDark, 0.62);
  const accent = mix(theme.accent, theme.skyBottom, pale * 0.8);
  const seed = layer * 100;
  const wrap = (x, fn) => { fn(x); if (x < 340) fn(x + STRIP_W); if (x > STRIP_W - 340) fn(x - STRIP_W); };
  const spacing = [384, 256, 192][layer] || 256;
  const s = [0.85, 1.05, 1.3][layer] || 1;

  if (layer === 3) { paintForeground(g, theme, deco, col); return; }

  // Ground ridge for the layer (clouds/beach/desert get special bases).
  if (deco === 'clouds') {
    g.fillStyle = layer === 2 ? 'rgba(255,255,255,.96)' : mix('#ffffff', theme.skyBottom, pale);
    for (let i = 0; i < STRIP_W / 192 + 1; i++) {
      const x = i * 192 + hash01(i + seed, 61) * 60;
      wrap(x, ox => {
        g.beginPath();
        g.ellipse(ox, baseY - 26 * s, 130 * s, 44 * s, 0, 0, TAU);
        g.ellipse(ox + 90 * s, baseY - 8 * s, 100 * s, 36 * s, 0, 0, TAU);
        g.fill();
        g.fillRect(ox - 130 * s, baseY - 26 * s, 320 * s, VIEW_H - baseY + 30 * s);
      });
    }
    if (layer === 2) { // soft shadow under near cloud ridge
      g.fillStyle = 'rgba(90,130,190,.18)';
      g.fillRect(0, baseY + 16, STRIP_W, 26);
    }
    return;
  }
  if (deco === 'beach' && layer === 0) {
    // Sea band with static sparkle lines.
    const sea = g.createLinearGradient(0, 520, 0, 680);
    sea.addColorStop(0, mix('#2ea8d8', theme.skyBottom, 0.35));
    sea.addColorStop(1, mix('#1a74c9', theme.skyBottom, 0.15));
    g.fillStyle = sea;
    g.fillRect(0, 528, STRIP_W, 190);
    g.fillStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i < 46; i++) {
      const x = hash01(i, 71) * STRIP_W, y = 544 + hash01(i, 72) * 120;
      g.fillRect(x, y, 22 + hash01(i, 73) * 42, 3);
    }
  }
  // Rolling ridge base.
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(0, VIEW_H);
  for (let x = 0; x <= STRIP_W; x += 48) {
    const y = baseY - 26 - Math.sin((x / STRIP_W) * TAU * 3 + layer * 1.7) * 22 - Math.sin((x / STRIP_W) * TAU * 7 + layer) * 8;
    g.lineTo(x, y);
  }
  g.lineTo(STRIP_W, VIEW_H);
  g.closePath(); g.fill();

  for (let i = 0; i < STRIP_W / spacing + 1; i++) {
    const x = i * spacing + 40 + hash01(i + seed, 81) * (spacing - 80);
    const sc = s * (0.8 + hash01(i + seed, 82) * 0.45);
    const by = baseY - 14 - hash01(i + seed, 83) * 16;
    wrap(x, ox => {
      switch (deco) {
        case 'flowers':
          silHill(g, ox, by + 16, 150 * sc, colDark);
          if (i % 2 === 0) silTree(g, ox + 30, by + 8, sc, colDark, trunk);
          break;
        case 'jungle':
          silTree(g, ox, by + 10, sc * 1.25, colDark, trunk);
          silTree(g, ox + 74 * sc, by + 14, sc * 0.8, col, trunk);
          break;
        case 'mushrooms':
          silMushroom(g, ox, by + 12, sc * 1.15, accent, mix('#ffe9c9', theme.skyBottom, pale), 'rgba(255,255,255,.85)');
          if (i % 2) silMushroom(g, ox + 92 * sc, by + 14, sc * 0.6, colDark, mix('#ffe9c9', theme.skyBottom, pale), 'rgba(255,255,255,.7)');
          break;
        case 'snow':
          if (layer === 0) silMountain(g, ox, by + 30, 430 * sc, 300 * sc, colDark, 'rgba(255,255,255,.95)');
          else { silPine(g, ox, by + 12, sc, colDark, trunk); silHill(g, ox + 80, by + 22, 120 * sc, 'rgba(255,255,255,.75)'); }
          break;
        case 'night':
          if (layer === 0) silMountain(g, ox, by + 30, 460 * sc, 280 * sc, colDark, mix('#cfe4ff', theme.skyBottom, pale));
          else silPine(g, ox, by + 12, sc * 1.1, colDark, trunk);
          break;
        case 'crystals': case 'torches': {
          // Cave: stalactites from the top + pillars / crystals.
          g.fillStyle = colDark;
          for (let k = 0; k < 3; k++) {
            const sx = ox - 90 + k * 84 + hash01(i * 3 + k + seed, 91) * 30;
            const len = (90 + hash01(i * 3 + k + seed, 92) * 130) * sc;
            g.beginPath(); g.moveTo(sx - 26 * sc, -6); g.lineTo(sx, len); g.lineTo(sx + 26 * sc, -6); g.closePath(); g.fill();
          }
          if (deco === 'crystals') silCrystal(g, ox, by + 14, sc * 1.2, mix('#45d2ff', theme.skyBottom, pale * 0.7), 'rgba(216,244,255,.9)');
          else { g.fillStyle = colDark; g.fillRect(ox - 20 * sc, by - 190 * sc, 40 * sc, 204 * sc); }
          break;
        }
        case 'pipes':
          silPortal(g, ox, by + 14, sc, colDark, mix('#7dd7ff', theme.skyBottom, 0.35));
          if (layer === 0) { g.fillStyle = col; g.fillRect(ox + 70, by - 120 * sc, 150 * sc, 134 * sc); }
          break;
        case 'ghost':
          if (layer === 0 && i % 2 === 0) silHouse(g, ox, by + 16, sc * 1.05, colDark, shade(colDark, 0.7), 'rgba(255,214,120,.95)', i + seed);
          else if (i % 2 === 0) silDeadTree(g, ox, by + 12, sc, shade(colDark, 0.75));
          else { // gravestones + fence
            g.fillStyle = mix('#9aa7bd', theme.skyBottom, pale);
            g.beginPath(); g.roundRect(ox - 16 * sc, by - 44 * sc, 32 * sc, 56 * sc, 14 * sc); g.fill();
            g.beginPath(); g.roundRect(ox + 34 * sc, by - 32 * sc, 24 * sc, 44 * sc, 11 * sc); g.fill();
            g.fillStyle = shade(colDark, 0.7);
            for (let fx = -70; fx <= 70; fx += 28) g.fillRect(ox + fx * sc, by - 30 * sc, 5 * sc, 42 * sc);
            g.fillRect(ox - 74 * sc, by - 20 * sc, 152 * sc, 5 * sc);
          }
          break;
        case 'fortress':
          silTower(g, ox, by + 16, 120 * sc, (layer === 0 ? 300 : 210) * sc, colDark, layer === 0 ? shade(accent, 0.85) : null,
            'rgba(255,214,120,.95)', i + seed);
          if (layer > 0) { g.fillStyle = col; g.fillRect(ox + 52 * sc, by - 96 * sc, 150 * sc, 112 * sc); }
          break;
        case 'desert':
          if (layer === 0 && i % 2 === 0) { // mesa
            g.fillStyle = colDark;
            g.beginPath();
            g.moveTo(ox - 150 * sc, by + 20); g.lineTo(ox - 104 * sc, by - 118 * sc);
            g.lineTo(ox + 104 * sc, by - 118 * sc); g.lineTo(ox + 150 * sc, by + 20);
            g.closePath(); g.fill();
          } else if (i % 2 === 0) silCactus(g, ox, by + 12, sc, colDark);
          else silHill(g, ox, by + 24, 170 * sc, colDark);
          break;
        case 'beach':
          if (layer === 0) silHill(g, ox, by - 66, 190 * sc, colDark);
          else silPalm(g, ox, by + 12, sc, colDark, trunk);
          break;
        case 'volcano':
          if (layer === 0 && i % 2 === 0) silVolcano(g, ox, by + 34, 620 * sc, 360 * sc, colDark, 'rgba(255,120,40,.95)');
          else if (layer === 1) silVolcano(g, ox, by + 20, 330 * sc, 190 * sc, colDark, 'rgba(255,120,40,.8)');
          else { // dark rocks + glowing cracks
            g.fillStyle = colDark;
            g.beginPath(); g.moveTo(ox - 70 * sc, by + 14); g.lineTo(ox - 26 * sc, by - 44 * sc);
            g.lineTo(ox + 30 * sc, by - 30 * sc); g.lineTo(ox + 74 * sc, by + 14); g.closePath(); g.fill();
            g.strokeStyle = 'rgba(255,140,50,.9)'; g.lineWidth = 3;
            g.beginPath(); g.moveTo(ox - 20 * sc, by - 30 * sc); g.lineTo(ox + 4 * sc, by - 6 * sc); g.stroke();
          }
          break;
        default:
          silHill(g, ox, by + 16, 150 * sc, colDark);
      }
    });
  }
}

function paintForeground(g, theme, deco, col) {
  // Sparse dark fringe scrolling faster than the world (parallax 1.22).
  // Kept at the very bottom/top edges so gameplay stays readable.
  g.globalAlpha = 0.5;
  g.fillStyle = col;
  g.strokeStyle = col;
  for (let i = 0; i < 26; i++) {
    const x = i * 64 + hash01(i, 101) * 40;
    const h = 26 + hash01(i, 102) * 54;
    for (const ox of [x, x - STRIP_W, x + STRIP_W]) {
      if (deco === 'jungle' || deco === 'flowers' || deco === 'mushrooms' || deco === 'beach') {
        // big leaf / grass blades
        g.lineWidth = 7; g.lineCap = 'round';
        for (let b = -1; b <= 1; b++) {
          g.beginPath(); g.moveTo(ox + b * 12, VIEW_H + 4);
          g.quadraticCurveTo(ox + b * 20, VIEW_H - h * 0.6, ox + b * 30, VIEW_H - h);
          g.stroke();
        }
      } else if (deco === 'clouds') {
        g.beginPath(); g.ellipse(ox, VIEW_H + 16, 92, 40, 0, 0, TAU); g.fill();
      } else if (deco === 'crystals' || deco === 'snow' || deco === 'night') {
        g.beginPath(); g.moveTo(ox - 20, VIEW_H + 4); g.lineTo(ox, VIEW_H - h); g.lineTo(ox + 20, VIEW_H + 4); g.closePath(); g.fill();
      } else {
        // rocks / rubble / dune lip
        g.beginPath(); g.ellipse(ox, VIEW_H + 8, 44 + hash01(i, 103) * 30, h * 0.55, 0, Math.PI, TAU); g.fill();
      }
    }
  }
  // Hanging silhouettes from the top on enclosed / lush maps.
  if (['jungle', 'mushrooms', 'ghost', 'crystals', 'torches', 'pipes', 'fortress'].includes(deco)) {
    for (let i = 0; i < 18; i++) {
      const x = i * 92 + hash01(i, 111) * 44;
      const len = 34 + hash01(i, 112) * 84;
      for (const ox of [x, x - STRIP_W, x + STRIP_W]) {
        if (deco === 'crystals' || deco === 'torches' || deco === 'fortress') {
          g.beginPath(); g.moveTo(ox - 15, -4); g.lineTo(ox, len); g.lineTo(ox + 15, -4); g.closePath(); g.fill();
        } else {
          g.lineWidth = 6; g.lineCap = 'round';
          g.beginPath(); g.moveTo(ox, -4); g.quadraticCurveTo(ox + 14, len * 0.55, ox + 4, len); g.stroke();
          g.beginPath(); g.ellipse(ox + 8, len * 0.62, 17, 9, 0.7, 0, TAU); g.fill();
          g.beginPath(); g.ellipse(ox - 4, len * 0.85, 14, 8, -0.6, 0, TAU); g.fill();
        }
      }
    }
  }
  g.globalAlpha = 1;
}

function stripsFor(theme, deco, mood) {
  const key = [deco, theme.skyTop, theme.skyBottom, theme.hill, theme.hillDark, theme.accent, theme.dark].join('|');
  let strips = _stripCache.get(key);
  if (strips) return strips;
  const make = painter => {
    const c = document.createElement('canvas');
    c.width = STRIP_W; c.height = VIEW_H;
    painter(c.getContext('2d'));
    return c;
  };
  strips = {
    sky: make(g => paintSky(g, theme, deco, mood)),
    far: make(g => paintLayer(g, theme, deco, 0)),
    mid: make(g => paintLayer(g, theme, deco, 1)),
    near: make(g => paintLayer(g, theme, deco, 2)),
    fore: make(g => paintLayer(g, theme, deco, 3))
  };
  if (_stripCache.size > 6) _stripCache.clear();
  _stripCache.set(key, strips);
  return strips;
}

export function createRenderer(canvas, backdropCanvas = null) {
  const ctx = canvas.getContext('2d');
  // V8: dynamic viewport — canvas fills the phone screen, wider aspect
  // shows more world instead of letterbox bars. VW/VH are the internal
  // resolution (height normalised to 720 in landscape).
  let VW = VIEW_W, VH = VIEW_H;
  let backdropEnabled = false; // only in the layout editor (reduced blur)
  const charName = id => (CHAR_DEFS.find(c => c.id === id) || {}).name || id;
  const charLabel = id => (CHAR_DEFS.find(c => c.id === id) || {}).label || 'Sprite';
  const sprites = buildSprites();
  let backdropTick = 0;
  // Light sources collected while drawing a viewport (pooled, reused).
  const lights = [];
  let lightCount = 0;
  function addLight(x, y, r, strength) {
    if (lightCount >= 42) return;
    const L = lights[lightCount] || (lights[lightCount] = { x: 0, y: 0, r: 0, s: 0 });
    L.x = x; L.y = y; L.r = r; L.s = strength;
    lightCount++;
  }
  // Vignette + light-mask canvases (reused every frame).
  const vignette = document.createElement('canvas');
  vignette.width = VIEW_W; vignette.height = VIEW_H;
  {
    const g = vignette.getContext('2d');
    const grad = g.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(5,8,20,.42)');
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  const lightMask = document.createElement('canvas');
  lightMask.width = VIEW_W; lightMask.height = VIEW_H;

  function drawImage(c, img, x, y, w, h, flip = false) {
    if (!img) return;
    c.save();
    c.imageSmoothingEnabled = false;
    if (flip) {
      c.translate(x + w, y);
      c.scale(-1, 1);
      c.drawImage(img, 0, 0, w, h);
    } else {
      c.drawImage(img, x, y, w, h);
    }
    c.restore();
  }
  function drawGlow(c, x, y, r, color, alpha) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = alpha;
    c.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    c.restore();
  }
  function sparkle(c, x, y, r, color, alpha = 1) {
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, y - r * 2); c.lineTo(x + r * 0.55, y - r * 0.55); c.lineTo(x + r * 2, y);
    c.lineTo(x + r * 0.55, y + r * 0.55); c.lineTo(x, y + r * 2); c.lineTo(x - r * 0.55, y + r * 0.55);
    c.lineTo(x - r * 2, y); c.lineTo(x - r * 0.55, y - r * 0.55);
    c.closePath(); c.fill();
    c.restore();
  }
  function softShadow(c, x, y, rx, alpha = 0.26) {
    c.fillStyle = `rgba(10,14,30,${alpha})`;
    c.beginPath(); c.ellipse(x, y, rx, rx * 0.24, 0, 0, TAU); c.fill();
    c.fillStyle = `rgba(10,14,30,${alpha * 0.55})`;
    c.beginPath(); c.ellipse(x, y, rx * 0.62, rx * 0.15, 0, 0, TAU); c.fill();
  }
  function drawStrip(c, img, camX, factor, viewW, y = 0, h = VIEW_H) {
    const startX = camX - mod(camX * factor, STRIP_W);
    for (let x = startX - STRIP_W; x < camX + viewW + 40; x += STRIP_W) {
      c.drawImage(img, x, y, STRIP_W, h);
    }
  }

  function drawCelestial(c, match, theme, mood, camX, viewW, camY = 0) {
    if (mood.celestial === 'none') return;
    const t = match.elapsed || 0;
    const sx = camX + viewW * 0.8 - mod(camX * 0.05, 170);
    if (mood.celestial === 'moon') {
      const sy = 104 + camY * 0.9;
      drawGlow(c, sx, sy, 150, '#bdeaff', 0.5);
      c.fillStyle = theme.sun || '#eaf6ff';
      if (theme.deco === 'ghost') { // crescent via even-odd fill (no hole in sky)
        c.beginPath();
        c.arc(sx, sy, 34, 0, TAU);
        c.arc(sx + 21, sy - 10, 29, 0, TAU);
        c.fill('evenodd');
      } else {
        c.beginPath(); c.arc(sx, sy, 34, 0, TAU); c.fill();
        c.fillStyle = 'rgba(160,190,220,.55)';
        c.beginPath(); c.arc(sx - 11, sy - 7, 7, 0, TAU); c.arc(sx + 13, sy + 12, 5.5, 0, TAU); c.arc(sx + 4, sy - 18, 4, 0, TAU); c.fill();
      }
    } else {
      const dusk = mood.celestial === 'duskSun';
      const sy = (dusk ? 300 : 104) + camY * 0.9;
      const r = dusk ? 62 : 42;
      drawGlow(c, sx, sy, r * 3.4, dusk ? '#ff9f2e' : '#fff3b0', dusk ? 0.65 : 0.55);
      // Slowly rotating soft rays (day only).
      if (!dusk) {
        c.save();
        c.translate(sx, sy); c.rotate(t * 0.05);
        c.fillStyle = 'rgba(255,236,150,.35)';
        for (let i = 0; i < 8; i++) {
          c.rotate(TAU / 8);
          c.beginPath(); c.moveTo(r + 8, -7); c.lineTo(r + 34, 0); c.lineTo(r + 8, 7); c.closePath(); c.fill();
        }
        c.restore();
      }
      c.fillStyle = theme.sun || '#fff3b0';
      c.beginPath(); c.arc(sx, sy, r, 0, TAU); c.fill();
      c.fillStyle = dusk ? 'rgba(255,140,50,.5)' : 'rgba(255,214,90,.65)';
      c.beginPath(); c.arc(sx, sy + r * 0.32, r * 0.92, 0.15, Math.PI - 0.15); c.fill();
      if (!dusk) { // friendly face
        c.fillStyle = 'rgba(180,120,20,.85)';
        c.beginPath(); c.arc(sx - 14, sy - 6, 4.2, 0, TAU); c.arc(sx + 14, sy - 6, 4.2, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(180,120,20,.85)'; c.lineWidth = 4; c.lineCap = 'round';
        c.beginPath(); c.arc(sx, sy + 4, 16, 0.25, Math.PI - 0.25); c.stroke();
        c.fillStyle = 'rgba(255,150,150,.55)';
        c.beginPath(); c.arc(sx - 24, sy + 8, 6, 0, TAU); c.arc(sx + 24, sy + 8, 6, 0, TAU); c.fill();
      }
    }
  }

  // Animated near-layer props (parallax .62): the living set dressing.
  function drawDecoProps(c, match, theme, camX, viewW, camY = 0) {
    const deco = theme.deco;
    const t = match.elapsed || 0;
    const factor = 0.62, spacing = 232;
    const start = Math.floor((camX * factor) / spacing) - 1;
    const end = start + Math.ceil(viewW / spacing) + 3;
    for (let i = start; i < end; i++) {
      const x = camX + i * spacing - camX * factor + hash01(i, 201) * 70;
      const baseY = 700 + hash01(i, 202) * 16 + camY * 0.62;
      const sway = Math.sin(t * 1.7 + i * 1.31) * 3.4;
      if (deco === 'flowers' || deco === 'jungle') {
        softShadow(c, x, baseY + 4, 30, 0.18);
        c.strokeStyle = shade(theme.top, 0.8); c.lineWidth = 6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, baseY); c.quadraticCurveTo(x + sway, baseY - 30, x + sway * 1.7, baseY - 54); c.stroke();
        // leaf
        c.fillStyle = theme.top;
        c.beginPath(); c.ellipse(x + 14 + sway * 0.5, baseY - 26, 16, 8, -0.6, 0, TAU); c.fill();
        const fx = x + sway * 1.7, fy = baseY - 62;
        const petalCols = [theme.accent, '#ff8fb3', '#9775fa', '#ffa53e'];
        c.fillStyle = petalCols[Math.abs(i) % petalCols.length];
        for (let k = 0; k < 6; k++) {
          const a = k / 6 * TAU + Math.sin(t * 0.9 + i) * 0.14;
          c.beginPath(); c.ellipse(fx + Math.cos(a) * 16, fy + Math.sin(a) * 16, 12, 9, a, 0, TAU); c.fill();
        }
        c.fillStyle = '#fff3b0';
        c.beginPath(); c.arc(fx, fy, 11, 0, TAU); c.fill();
        c.fillStyle = 'rgba(120,80,10,.9)';
        c.beginPath(); c.arc(fx - 3.6, fy - 2, 2, 0, TAU); c.arc(fx + 3.6, fy - 2, 2, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(120,80,10,.9)'; c.lineWidth = 2.2;
        c.beginPath(); c.arc(fx, fy + 2, 5.5, 0.3, Math.PI - 0.3); c.stroke();
        if (deco === 'jungle' && i % 2 === 0) { // butterfly
          const bx = x + 52 + Math.sin(t * 0.8 + i * 2) * 26, by = baseY - 110 + Math.sin(t * 2.3 + i) * 12;
          const flap = Math.abs(Math.sin(t * 16 + i)) * 0.9 + 0.15;
          c.fillStyle = '#45d2ff';
          c.beginPath(); c.ellipse(bx - 9 * flap, by, 10 * flap + 2, 7, -0.5, 0, TAU); c.fill();
          c.beginPath(); c.ellipse(bx + 9 * flap, by, 10 * flap + 2, 7, 0.5, 0, TAU); c.fill();
          c.fillStyle = '#22304a';
          c.beginPath(); c.ellipse(bx, by + 2, 2.6, 7, 0, 0, TAU); c.fill();
        }
      } else if (deco === 'crystals') {
        softShadow(c, x + 12, baseY + 4, 36, 0.22);
        silCrystal(c, x, baseY, 1.05, 'rgba(69,210,255,.72)', 'rgba(216,244,255,.95)');
        silCrystal(c, x + 44, baseY, 0.62, 'rgba(151,117,250,.66)', 'rgba(230,220,255,.9)');
        drawGlow(c, x + 8, baseY - 52, 74, '#45d2ff', 0.32 + Math.sin(t * 2 + i * 1.7) * 0.1);
        addLight(x + 8, baseY - 52, 150, 0.55);
        const tw = Math.sin(t * 3.4 + i * 2.3);
        if (tw > 0.55) sparkle(c, x + 6, baseY - 96, 5 + tw * 3, '#eaf9ff', (tw - 0.55) * 2);
      } else if (deco === 'snow') {
        softShadow(c, x, baseY + 4, 38, 0.16);
        if (i % 3 === 0) { // snowman
          c.fillStyle = '#ffffff';
          c.beginPath(); c.arc(x, baseY - 22, 24, 0, TAU); c.arc(x, baseY - 58, 17, 0, TAU); c.fill();
          c.fillStyle = 'rgba(160,200,240,.5)';
          c.beginPath(); c.arc(x + 8, baseY - 16, 17, 0.2, 1.7); c.fill();
          c.fillStyle = '#22304a';
          c.beginPath(); c.arc(x - 6, baseY - 62, 2.6, 0, TAU); c.arc(x + 6, baseY - 62, 2.6, 0, TAU); c.fill();
          c.fillStyle = '#ff9f2e';
          c.beginPath(); c.moveTo(x, baseY - 58); c.lineTo(x + 17, baseY - 54); c.lineTo(x, baseY - 51); c.closePath(); c.fill();
          c.strokeStyle = theme.accent; c.lineWidth = 7; c.lineCap = 'round';
          c.beginPath(); c.moveTo(x - 14, baseY - 44); c.quadraticCurveTo(x, baseY - 38, x + 14, baseY - 44); c.stroke();
          c.strokeStyle = '#6b4226'; c.lineWidth = 4;
          c.beginPath(); c.moveTo(x - 20, baseY - 34); c.lineTo(x - 42, baseY - 54 + sway); c.stroke();
          c.beginPath(); c.moveTo(x + 20, baseY - 34); c.lineTo(x + 42, baseY - 58 - sway); c.stroke();
        } else {
          silPine(c, x, baseY, 1.15, shade(theme.hillDark, 0.85), '#5a4632');
          c.fillStyle = 'rgba(255,255,255,.9)';
          c.beginPath(); c.ellipse(x, baseY + 2, 46, 13, 0, Math.PI, TAU); c.fill();
        }
      } else if (deco === 'torches' || deco === 'fortress') {
        softShadow(c, x, baseY + 4, 26, 0.24);
        c.fillStyle = '#4a3628';
        c.fillRect(x - 5, baseY - 74, 10, 74);
        c.fillStyle = '#2e2119';
        c.beginPath(); c.moveTo(x - 15, baseY - 74); c.lineTo(x + 15, baseY - 74); c.lineTo(x + 8, baseY - 56); c.lineTo(x - 8, baseY - 56); c.closePath(); c.fill();
        const flick = Math.sin(t * 11 + i * 2.13) * 4 + Math.sin(t * 23 + i) * 1.6;
        drawGlow(c, x, baseY - 92, 86 + flick * 2, '#ff9f2e', 0.55);
        addLight(x, baseY - 92, 215, 0.95);
        c.fillStyle = '#ff8a3d';
        c.beginPath(); c.ellipse(x + flick * 0.45, baseY - 92, 11, 21 + flick, flick * 0.02, 0, TAU); c.fill();
        c.fillStyle = '#ffc94d';
        c.beginPath(); c.ellipse(x + flick * 0.3, baseY - 88, 7, 14 + flick * 0.7, 0, 0, TAU); c.fill();
        c.fillStyle = '#fff3b0';
        c.beginPath(); c.ellipse(x, baseY - 82, 3.6, 7.5, 0, 0, TAU); c.fill();
        if (deco === 'fortress' && i % 2 === 0) { // waving banner on the pole
          const wave = Math.sin(t * 3.2 + i * 1.4) * 6;
          c.fillStyle = theme.accent;
          c.beginPath();
          c.moveTo(x + 5, baseY - 70);
          c.quadraticCurveTo(x + 34, baseY - 66 + wave, x + 52, baseY - 58 + wave * 1.4);
          c.quadraticCurveTo(x + 34, baseY - 46 + wave, x + 5, baseY - 42);
          c.closePath(); c.fill();
          c.fillStyle = 'rgba(255,255,255,.85)';
          c.beginPath(); c.arc(x + 20, baseY - 57 + wave * 0.5, 5.5, 0, TAU); c.fill();
        }
      } else if (deco === 'pipes') {
        // Decorative portal: pedestal, swirling energy ring, rising motes.
        softShadow(c, x, baseY + 4, 44, 0.22);
        silPortal(c, x, baseY, 0.82, shade(theme.hillDark, 0.9), 'rgba(125,215,255,.5)');
        const ry = baseY - 95;
        drawGlow(c, x, ry, 74, '#9775fa', 0.4 + Math.sin(t * 2.4 + i * 1.7) * 0.12);
        c.save();
        c.beginPath(); c.ellipse(x, ry, 34, 13, 0, 0, TAU); c.clip();
        c.fillStyle = 'rgba(38,20,80,.85)';
        c.fillRect(x - 36, ry - 15, 72, 30);
        for (let k = 0; k < 3; k++) {
          c.strokeStyle = ['rgba(125,215,255,.9)', 'rgba(201,184,255,.85)', 'rgba(255,255,255,.75)'][k];
          c.lineWidth = 3.4 - k * 0.7;
          const a0 = t * (2.1 + k * 0.55) + i + k * 2.1;
          c.beginPath(); c.ellipse(x, ry, 30 - k * 8, 11 - k * 3, 0, a0, a0 + 2.4); c.stroke();
        }
        c.restore();
        for (let k = 0; k < 4; k++) {
          const ph = mod(t * 0.4 + k / 4 + hash01(i, 211), 1);
          c.fillStyle = `rgba(170,225,255,${0.75 * (1 - ph)})`;
          c.beginPath();
          c.arc(x + Math.sin(ph * 6 + i + k * 2) * 22, ry - 6 - ph * 74, 2.6 + ph * 2.4, 0, TAU);
          c.fill();
        }
        addLight(x, ry, 150, 0.6);
      } else if (deco === 'ghost') {
        softShadow(c, x, baseY + 4, 30, 0.24);
        // lantern post with cold flickering light
        c.fillStyle = '#232838';
        c.fillRect(x - 4, baseY - 96, 8, 96);
        c.fillRect(x - 15, baseY - 118, 30, 6);
        const flick = 0.75 + Math.sin(t * 13 + i * 3.1) * 0.14 + (hash01(i, Math.floor(t * 9)) > 0.93 ? -0.3 : 0);
        drawGlow(c, x, baseY - 100, 80, '#9fe8ff', 0.4 * flick);
        addLight(x, baseY - 100, 190, 0.8 * flick);
        c.fillStyle = `rgba(190,240,255,${0.9 * flick})`;
        c.beginPath(); c.roundRect(x - 10, baseY - 112, 20, 24, 5); c.fill();
        c.strokeStyle = '#141a28'; c.lineWidth = 3;
        c.strokeRect(x - 10, baseY - 112, 20, 24);
        if (i % 2 === 0) { // gravestone beside it
          c.fillStyle = '#8d99b0';
          c.beginPath(); c.roundRect(x + 34, baseY - 48, 34, 50, 15); c.fill();
          c.fillStyle = 'rgba(30,40,60,.55)';
          c.fillRect(x + 46, baseY - 38, 10, 4); c.fillRect(x + 46, baseY - 29, 10, 4);
        }
      } else if (deco === 'clouds') {
        const cy = 470 + hash01(i, 221) * 150 + Math.sin(t * 0.7 + i * 1.9) * 9 + camY * 0.7;
        c.fillStyle = 'rgba(255,255,255,.94)';
        c.beginPath();
        c.ellipse(x, cy, 66, 27, 0, 0, TAU);
        c.ellipse(x + 48, cy + 7, 48, 21, 0, 0, TAU);
        c.ellipse(x - 50, cy + 9, 42, 18, 0, 0, TAU);
        c.fill();
        c.fillStyle = 'rgba(120,165,220,.28)';
        c.beginPath(); c.ellipse(x + 4, cy + 17, 58, 13, 0, 0, Math.PI); c.fill();
        if (i % 3 === 0) { // sleepy face
          c.strokeStyle = 'rgba(90,130,170,.8)'; c.lineWidth = 3; c.lineCap = 'round';
          c.beginPath(); c.arc(x - 15, cy - 3, 7.5, 0.15, Math.PI - 0.15); c.stroke();
          c.beginPath(); c.arc(x + 15, cy - 3, 7.5, 0.15, Math.PI - 0.15); c.stroke();
          c.beginPath(); c.arc(x, cy + 5, 8, 0.3, Math.PI - 0.3); c.stroke();
        }
      } else if (deco === 'desert') {
        softShadow(c, x, baseY + 4, 34, 0.2);
        if (i % 2 === 0) {
          silCactus(c, x, baseY, 1.0, shade('#2e9e5b', 0.9));
          c.fillStyle = theme.accent;
          c.beginPath(); c.arc(x, baseY - 100, 7, 0, TAU); c.fill();
        } else { // bleached bones / rocks
          c.fillStyle = '#f3e9d2';
          c.beginPath(); c.ellipse(x, baseY - 8, 34, 12, 0, Math.PI, TAU); c.fill();
          c.strokeStyle = '#f3e9d2'; c.lineWidth = 6; c.lineCap = 'round';
          for (let k = 0; k < 3; k++) {
            c.beginPath(); c.arc(x - 16 + k * 16, baseY - 12, 15, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
          }
        }
      } else if (deco === 'beach') {
        softShadow(c, x, baseY + 4, 42, 0.18);
        if (i % 2 === 0) silPalm(c, x, baseY, 1.1, shade(theme.hillDark, 0.9), '#8a5a33');
        else { // beach umbrella
          c.strokeStyle = '#e8e2d4'; c.lineWidth = 6; c.lineCap = 'round';
          c.beginPath(); c.moveTo(x, baseY); c.lineTo(x + 12, baseY - 92); c.stroke();
          for (let k = 0; k < 6; k++) {
            c.fillStyle = k % 2 ? '#ffffff' : theme.accent;
            c.beginPath();
            c.moveTo(x + 12, baseY - 96);
            c.arc(x + 12, baseY - 92, 62, Math.PI + k * Math.PI / 6, Math.PI + (k + 1) * Math.PI / 6);
            c.closePath(); c.fill();
          }
        }
      } else if (deco === 'volcano') {
        softShadow(c, x, baseY + 4, 38, 0.26);
        c.fillStyle = shade(theme.hillDark, 0.8);
        c.beginPath();
        c.moveTo(x - 46, baseY); c.lineTo(x - 18, baseY - 52); c.lineTo(x + 16, baseY - 40); c.lineTo(x + 48, baseY);
        c.closePath(); c.fill();
        const pulse = 0.6 + Math.sin(t * 2.6 + i * 2.1) * 0.4;
        c.strokeStyle = `rgba(255,${120 + Math.floor(pulse * 70)},40,.95)`; c.lineWidth = 4; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x - 12, baseY - 42); c.lineTo(x + 2, baseY - 16); c.lineTo(x - 6, baseY - 2); c.stroke();
        drawGlow(c, x, baseY - 24, 66, '#ff7a2e', 0.34 * pulse);
        addLight(x, baseY - 24, 165, 0.7 * pulse);
      } else if (deco === 'mushrooms') {
        softShadow(c, x, baseY + 4, 44, 0.22);
        silMushroom(c, x, baseY, 1.05, theme.accent, '#ffe9c9', 'rgba(255,255,255,.9)');
        const pulse = 0.5 + Math.sin(t * 2.2 + i * 1.8) * 0.5;
        drawGlow(c, x, baseY - 86, 78, theme.accent, 0.26 + pulse * 0.16);
        addLight(x, baseY - 86, 155, 0.55);
        if (pulse > 0.82) sparkle(c, x + 30, baseY - 116, 4.5, '#ffffff', (pulse - 0.82) * 4);
      } else if (deco === 'night') {
        softShadow(c, x, baseY + 4, 36, 0.24);
        silPine(c, x, baseY, 1.2, shade(theme.hillDark, 0.85), '#2c2438');
        if (i % 3 === 0) { // owl eyes in the pine
          const blink = mod(t * 0.24 + hash01(i, 231), 1) > 0.94 ? 0.15 : 1;
          c.fillStyle = '#ffe45e';
          c.beginPath(); c.ellipse(x - 8, baseY - 104, 4.4, 4.4 * blink, 0, TAU); c.fill();
          c.beginPath(); c.ellipse(x + 8, baseY - 104, 4.4, 4.4 * blink, 0, TAU); c.fill();
        }
      }
    }
  }

  // Bounded deterministic ambient particles per atmosphere.
  const AMBIENT = {
    flowers: { n: 26, kind: 'petal', vx: -16, vy: 15, par: 0.85 },
    jungle: { n: 34, kind: 'leaf', vx: -22, vy: 19, par: 0.85 },
    mushrooms: { n: 34, kind: 'spore', vx: -8, vy: -11, par: 0.85 },
    snow: { n: 46, kind: 'snow', vx: -13, vy: 34, par: 0.85 },
    night: { n: 30, kind: 'firefly', vx: -6, vy: 4, par: 0.85 },
    ghost: { n: 22, kind: 'dust', vx: -9, vy: 5, par: 0.8 },
    fortress: { n: 24, kind: 'ember', vx: -12, vy: -17, par: 0.85 },
    crystals: { n: 28, kind: 'spore', vx: -7, vy: -8, par: 0.85 },
    torches: { n: 26, kind: 'ember', vx: -10, vy: -21, par: 0.85 },
    pipes: { n: 20, kind: 'dust', vx: -14, vy: 7, par: 0.8 },
    clouds: { n: 18, kind: 'petal', vx: -26, vy: 9, par: 0.8 },
    desert: { n: 38, kind: 'sand', vx: -95, vy: 8, par: 0.9 },
    beach: { n: 30, kind: 'spray', vx: -34, vy: -13, par: 0.88 },
    volcano: { n: 40, kind: 'ash', vx: -17, vy: 24, par: 0.88 }
  };
  function drawAmbient(c, match, theme, camX, viewW, camY = 0) {
    const cfg = AMBIENT[theme.deco] || AMBIENT.flowers;
    const t = match.elapsed || 0;
    const W = viewW + 180, H = 780;
    for (let i = 0; i < cfg.n; i++) {
      const hx = hash01(i, 301), hy = hash01(i, 302), hs = hash01(i, 303);
      const x = camX - 90 + mod(hx * W - camX * cfg.par + t * cfg.vx * (0.6 + hs), W);
      const y = -30 + mod(hy * H + t * cfg.vy * (0.6 + hs * 0.8), H) + camY * cfg.par;
      const swayX = Math.sin(t * (1.1 + hs) + i * 1.7) * (cfg.kind === 'sand' ? 3 : 15);
      const px = x + swayX;
      switch (cfg.kind) {
        case 'snow':
          c.fillStyle = `rgba(255,255,255,${0.55 + hs * 0.45})`;
          c.beginPath(); c.arc(px, y, 2 + hs * 3.2, 0, TAU); c.fill();
          break;
        case 'leaf': case 'petal': {
          c.save();
          c.translate(px, y); c.rotate(t * (1 + hs * 2) + i);
          c.fillStyle = cfg.kind === 'leaf' ? `rgba(70,190,90,${0.5 + hs * 0.4})` : `rgba(255,160,190,${0.55 + hs * 0.4})`;
          c.beginPath(); c.ellipse(0, 0, 7 + hs * 5, 3.6 + hs * 2.4, 0, 0, TAU); c.fill();
          c.restore();
          break;
        }
        case 'ember': {
          const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 3 + i * 2.4));
          c.fillStyle = `rgba(255,${150 + Math.floor(hs * 70)},60,${a})`;
          c.beginPath(); c.arc(px, y, 1.8 + hs * 2.4, 0, TAU); c.fill();
          break;
        }
        case 'ash':
          c.fillStyle = `rgba(190,185,195,${0.3 + hs * 0.45})`;
          c.beginPath(); c.arc(px, y, 1.6 + hs * 2.8, 0, TAU); c.fill();
          if (i % 3 === 0) { // glowing ember mixed into the ash
            c.fillStyle = `rgba(255,140,50,${0.4 + 0.5 * Math.abs(Math.sin(t * 2.6 + i))})`;
            c.beginPath(); c.arc(px + 9, y + 14, 2, 0, TAU); c.fill();
          }
          break;
        case 'firefly': case 'spore': {
          const pulse = Math.max(0, Math.sin(t * 1.6 + i * 2.7));
          if (pulse < 0.08) break;
          const col = cfg.kind === 'firefly' ? '#ffe45e' : '#9fe8ff';
          drawGlow(c, px, y + Math.sin(t * 0.9 + i * 3) * 12, 13 + hs * 9, col, pulse * 0.75);
          c.fillStyle = `rgba(255,255,235,${pulse})`;
          c.beginPath(); c.arc(px, y + Math.sin(t * 0.9 + i * 3) * 12, 2.1, 0, TAU); c.fill();
          break;
        }
        case 'sand':
          c.strokeStyle = `rgba(255,220,160,${0.22 + hs * 0.3})`;
          c.lineWidth = 2.4; c.lineCap = 'round';
          c.beginPath(); c.moveTo(px, y); c.quadraticCurveTo(px + 26, y - 7 + hs * 12, px + 58, y - 2); c.stroke();
          break;
        case 'spray':
          c.fillStyle = `rgba(235,250,255,${0.35 + hs * 0.5})`;
          c.beginPath(); c.arc(px, y, 1.7 + hs * 2.6, 0, TAU); c.fill();
          break;
        default: // dust motes
          c.fillStyle = `rgba(220,228,245,${0.16 + hs * 0.3})`;
          c.beginPath(); c.arc(px, y, 1.6 + hs * 2.6, 0, TAU); c.fill();
      }
    }
    // A few big soft foreground motes drifting faster than the world.
    for (let i = 0; i < 7; i++) {
      const x = camX - 90 + mod(hash01(i, 311) * W - camX * 1.18 + t * cfg.vx * 1.6, W);
      const y = 90 + hash01(i, 312) * 560 + Math.sin(t * 0.8 + i * 2) * 16 + camY * 0.9;
      c.fillStyle = 'rgba(255,255,255,.10)';
      c.beginPath(); c.arc(x, y, 9 + hash01(i, 313) * 13, 0, TAU); c.fill();
    }
  }

  function drawSkyLife(c, match, theme, mood, camX, viewW, camY = 0) {
    const t = match.elapsed || 0;
    const deco = theme.deco;
    // Twinkling stars over the baked star field.
    if (mood.darkness > 0.3 || deco === 'night' || deco === 'ghost') {
      for (let i = 0; i < 26; i++) {
        const x = camX + mod(hash01(i, 401) * (viewW + 120) - camX * 0.12, viewW + 120) - 60;
        const y = 26 + hash01(i, 402) * 330 + camY * 0.88;
        const tw = Math.sin(t * 2.6 + i * 2.39);
        if (tw > 0.45) sparkle(c, x, y, 2.6 + tw * 2.2, '#ffffff', (tw - 0.45) * 1.5);
      }
      if (deco === 'night') { // occasional shooting star
        const cycle = mod(t, 8.5);
        if (cycle < 0.75) {
          const p = cycle / 0.75;
          const sx = camX + viewW * 0.82 - p * 340, sy = 70 + p * 150 + camY * 0.88;
          const grad = c.createLinearGradient(sx, sy, sx + 110, sy - 48);
          grad.addColorStop(0, 'rgba(255,255,255,.95)');
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          c.strokeStyle = grad; c.lineWidth = 3.4; c.lineCap = 'round';
          c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + 110, sy - 48); c.stroke();
          sparkle(c, sx, sy, 4, '#ffffff', 0.95);
        }
      }
    }
    // Birds by day, bats by night.
    const bats = deco === 'ghost' || deco === 'night' || deco === 'fortress';
    const birds = !bats && mood.darkness < 0.3 && deco !== 'crystals' && deco !== 'torches' && deco !== 'pipes';
    if (birds || bats) {
      const n = bats ? 6 : 5;
      for (let i = 0; i < n; i++) {
        const speed = bats ? 64 : 30;
        const x = camX - 80 + mod(hash01(i, 411) * (viewW + 320) - camX * 0.24 + t * speed * (0.7 + hash01(i, 412) * 0.6), viewW + 320);
        const y = 84 + hash01(i, 413) * 170 + Math.sin(t * (bats ? 2.6 : 1.3) + i * 2.1) * (bats ? 22 : 9) + camY * 0.76;
        const flap = Math.sin(t * (bats ? 15 : 9) + i * 1.83) * (bats ? 9 : 6);
        c.strokeStyle = bats ? 'rgba(18,20,38,.9)' : 'rgba(45,70,105,.75)';
        c.lineWidth = bats ? 3.6 : 3; c.lineCap = 'round';
        c.beginPath();
        c.moveTo(x - 15, y + flap);
        c.quadraticCurveTo(x - 6, y - 5 - flap * 0.4, x, y);
        c.quadraticCurveTo(x + 6, y - 5 - flap * 0.4, x + 15, y + flap);
        c.stroke();
        if (bats) { c.fillStyle = 'rgba(18,20,38,.9)'; c.beginPath(); c.ellipse(x, y + 2, 4.4, 6, 0, 0, TAU); c.fill(); }
      }
    }
    // Drifting fog banks on eerie / enclosed maps.
    if (deco === 'ghost' || deco === 'crystals' || deco === 'torches' || deco === 'mushrooms') {
      for (let i = 0; i < 6; i++) {
        const x = camX - 260 + mod(hash01(i, 421) * (viewW + 620) - camX * 0.48 + t * (9 + i * 2.4), viewW + 620);
        const y = 470 + hash01(i, 422) * 190 + camY * 0.52;
        c.fillStyle = `rgba(205,220,245,${0.05 + hash01(i, 423) * 0.055})`;
        c.beginPath();
        c.ellipse(x, y, 250, 34, 0, 0, TAU);
        c.ellipse(x + 130, y + 14, 180, 26, 0, 0, TAU);
        c.fill();
      }
    }
    // Near drifting clouds with faces on bright maps (in front of far layer).
    if (mood.darkness < 0.25 && deco !== 'clouds') {
      c.fillStyle = 'rgba(255,255,255,.92)';
      for (let i = 0; i < 6; i++) {
        const x = camX - 190 + mod(i * 470 + 120 - camX * 0.3 + t * 8, viewW + 420);
        const y = 58 + (i % 3) * 46 + Math.sin(t * 0.5 + i * 1.7) * 5 + camY * 0.7;
        const s = 0.72 + (i % 3) * 0.17;
        c.beginPath();
        c.ellipse(x, y, 58 * s, 23 * s, 0, 0, TAU);
        c.ellipse(x + 42 * s, y + 5 * s, 43 * s, 19 * s, 0, 0, TAU);
        c.ellipse(x - 44 * s, y + 7 * s, 39 * s, 17 * s, 0, 0, TAU);
        c.fill();
        c.fillStyle = 'rgba(120,165,220,.22)';
        c.beginPath(); c.ellipse(x + 3, y + 15 * s, 48 * s, 11 * s, 0, 0, Math.PI); c.fill();
        c.fillStyle = 'rgba(255,255,255,.92)';
        if (i % 3 === 0) {
          c.strokeStyle = 'rgba(90,130,170,.75)'; c.lineWidth = 3; c.lineCap = 'round';
          c.beginPath(); c.arc(x - 14 * s, y - 2, 7 * s, 0.15, Math.PI - 0.15); c.stroke();
          c.beginPath(); c.arc(x + 14 * s, y - 2, 7 * s, 0.15, Math.PI - 0.15); c.stroke();
          c.beginPath(); c.arc(x, y + 6 * s, 8 * s, 0.3, Math.PI - 0.3); c.stroke();
        }
      }
    }
  }

  function drawBackground(c, match, theme, mood, strips, camX, camY, viewW, viewHWorld) {
    // Vertical parallax: a layer with factor f is drawn at world
    // y = camY * (1 - f), so on screen it shifts by -camY * f. The sky
    // gradient fill underneath guarantees no gaps when the camera climbs
    // to camY = -720 (upper course area); ground layers sink below the
    // viewport while sky/celestial/clouds stay with the player.
    const skyGrad = c.createLinearGradient(0, camY, 0, camY + viewHWorld);
    skyGrad.addColorStop(0, theme.skyTop);
    skyGrad.addColorStop(0.62, mix(theme.skyTop, theme.skyBottom, 0.65));
    skyGrad.addColorStop(1, theme.skyBottom);
    c.fillStyle = skyGrad;
    c.fillRect(camX - 4, camY - 4, viewW + 8, viewHWorld + 8);
    const layerY = f => camY * (1 - f);
    drawStrip(c, strips.sky, camX, 0.06, viewW, layerY(0.06), viewHWorld);
    drawCelestial(c, match, theme, mood, camX, viewW, camY);
    drawStrip(c, strips.far, camX, 0.16, viewW, layerY(0.16), viewHWorld);
    drawSkyLife(c, match, theme, mood, camX, viewW, camY);
    drawStrip(c, strips.mid, camX, 0.36, viewW, layerY(0.36), viewHWorld);
    drawStrip(c, strips.near, camX, 0.62, viewW, layerY(0.62), viewHWorld);
    drawDecoProps(c, match, theme, camX, viewW, camY);
    drawAmbient(c, match, theme, camX, viewW, camY);
  }

  // --- terrain ----------------------------------------------------------
  function drawWater(c, match, x1, x2, topY) {
    const t = match.elapsed || 0;
    const grad = c.createLinearGradient(0, topY, 0, VIEW_H + 60);
    grad.addColorStop(0, 'rgba(64,196,255,.88)');
    grad.addColorStop(0.35, 'rgba(26,116,201,.92)');
    grad.addColorStop(1, 'rgba(11,61,145,.97)');
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(x1, VIEW_H + 60);
    for (let x = x1; x <= x2; x += 16) {
      c.lineTo(x, topY + Math.sin(t * 2.6 + x * 0.045) * 4.5 + Math.sin(t * 4.1 + x * 0.11) * 2);
    }
    c.lineTo(x2, VIEW_H + 60);
    c.closePath(); c.fill();
    // Second translucent wave layer for depth.
    c.fillStyle = 'rgba(160,230,255,.30)';
    c.beginPath();
    c.moveTo(x1, VIEW_H + 60);
    for (let x = x1; x <= x2; x += 16) c.lineTo(x, topY + 15 + Math.sin(t * 2 + x * 0.06 + 2) * 5);
    c.lineTo(x2, VIEW_H + 60);
    c.closePath(); c.fill();
    // Foam caps drifting along the surface + shore foam.
    c.fillStyle = 'rgba(255,255,255,.9)';
    for (let x = x1 + 10; x < x2 - 6; x += 34) {
      const fx = x + Math.sin(t * 1.8 + x * 0.2) * 5;
      const fy = topY + Math.sin(t * 2.6 + fx * 0.045) * 4.5 - 2;
      c.beginPath(); c.ellipse(fx, fy, 11, 3.6, 0, 0, TAU); c.fill();
    }
    for (const ex of [x1 + 7, x2 - 7]) {
      c.beginPath(); c.ellipse(ex, topY + 3 + Math.sin(t * 3.4) * 2.4, 13, 5, 0, 0, TAU); c.fill();
    }
    // Rising bubbles + sun glints.
    for (let i = 0; i < 9; i++) {
      const bx = x1 + 14 + hash01(i + Math.floor(x1), 501) * Math.max(20, x2 - x1 - 28);
      const ph = mod(t * 0.24 + hash01(i, 502), 1);
      c.strokeStyle = `rgba(220,245,255,${0.65 * (1 - ph)})`; c.lineWidth = 1.8;
      c.beginPath(); c.arc(bx + Math.sin(t * 3 + i * 2) * 3, topY + 66 - ph * 58, 2.4 + ph * 3.4, 0, TAU); c.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const gx = x1 + 20 + hash01(i + Math.floor(x1), 511) * Math.max(20, x2 - x1 - 40);
      const tw = Math.sin(t * 3.2 + i * 2.5);
      if (tw > 0.5) sparkle(c, gx, topY + 12 + hash01(i, 512) * 30, 3.4, '#ffffff', (tw - 0.5) * 1.6);
    }
  }

  function drawLava(c, match, x1, x2, topY) {
    const t = match.elapsed || 0;
    drawGlow(c, (x1 + x2) / 2, topY + 6, Math.max(90, (x2 - x1) * 0.62), '#ff7a2e', 0.42 + Math.sin(t * 2.4) * 0.08);
    addLight((x1 + x2) / 2, topY, Math.max(190, (x2 - x1) * 0.85), 0.95);
    const grad = c.createLinearGradient(0, topY, 0, VIEW_H + 60);
    grad.addColorStop(0, '#ffb703');
    grad.addColorStop(0.3, '#ff7a2e');
    grad.addColorStop(1, '#c22e1e');
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(x1, VIEW_H + 60);
    for (let x = x1; x <= x2; x += 16) c.lineTo(x, topY + Math.sin(t * 2.1 + x * 0.05) * 3.6);
    c.lineTo(x2, VIEW_H + 60);
    c.closePath(); c.fill();
    // Drifting dark crust plates with glowing rims.
    for (let i = 0; i < 7; i++) {
      const span = Math.max(60, x2 - x1 - 70);
      const cx = x1 + 36 + mod(hash01(i + Math.floor(x1), 521) * span + t * (5 + i), span);
      const cy = topY + 14 + hash01(i, 522) * 44;
      const w = 30 + hash01(i, 523) * 42;
      c.fillStyle = 'rgba(70,26,22,.92)';
      c.beginPath(); c.ellipse(cx, cy, w / 2, 8.5, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,190,70,.95)'; c.lineWidth = 2.6;
      c.beginPath(); c.ellipse(cx, cy - 1.5, w / 2, 8.5, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    }
    // Bubbles that swell and pop.
    for (let i = 0; i < 8; i++) {
      const bx = x1 + 16 + hash01(i + Math.floor(x1), 531) * Math.max(24, x2 - x1 - 32);
      const ph = mod(t * 0.42 + hash01(i, 532), 1);
      const r = 3 + ph * 10;
      c.fillStyle = `rgba(255,214,90,${0.9 - ph * 0.55})`;
      c.beginPath(); c.arc(bx, topY + 8 + Math.sin(t * 2.1 + bx * 0.05) * 3.6, r, Math.PI, TAU); c.fill();
      if (ph > 0.9) sparkle(c, bx, topY - 4, 4, '#ffd65a', (ph - 0.9) * 8);
    }
    // Rising embers above the surface.
    for (let i = 0; i < 10; i++) {
      const ex = x1 + 12 + hash01(i + Math.floor(x1), 541) * Math.max(24, x2 - x1 - 24);
      const ph = mod(t * 0.3 + hash01(i, 542), 1);
      c.fillStyle = `rgba(255,${150 + Math.floor(hash01(i, 543) * 70)},60,${0.85 * (1 - ph)})`;
      c.beginPath(); c.arc(ex + Math.sin(t * 2.6 + i * 2.2) * 9, topY - 6 - ph * 84, 2.2, 0, TAU); c.fill();
    }
  }

  function drawTerrain(c, match, theme, offset, camX, viewW) {
    const t = match.elapsed || 0;
    for (const seg of match.course.terrain || []) {
      const x1 = seg.x1 + offset, x2 = seg.x2 + offset;
      if (x2 < camX - 90 || x1 > camX + viewW + 90) continue;
      if (seg.pit) {
        const topY = (seg.y1 != null ? seg.y1 : 648) + 8;
        // Deep shadowed pit walls behind the fill.
        const pitGrad = c.createLinearGradient(0, topY - 30, 0, VIEW_H + 60);
        pitGrad.addColorStop(0, 'rgba(8,10,24,.88)');
        pitGrad.addColorStop(1, 'rgba(4,5,14,.98)');
        c.fillStyle = pitGrad;
        c.fillRect(x1, topY - 34, x2 - x1, VIEW_H - topY + 94);
        c.fillStyle = 'rgba(0,0,0,.4)';
        c.fillRect(x1, topY - 34, 13, VIEW_H - topY + 94);
        c.fillRect(x2 - 13, topY - 34, 13, VIEW_H - topY + 94);
        if (seg.lava) drawLava(c, match, x1, x2, topY + 8);
        else if (seg.water) drawWater(c, match, x1, x2, topY);
        continue;
      }
      const yAt = x => seg.y1 + (seg.y2 - seg.y1) * ((x - x1) / Math.max(1, x2 - x1));
      // Body with vertical shading (lighter near surface, darker deep).
      const body = c.createLinearGradient(0, Math.min(seg.y1, seg.y2), 0, VIEW_H + 60);
      body.addColorStop(0, theme.ground);
      body.addColorStop(0.55, shade(theme.ground, 0.86));
      body.addColorStop(1, shade(theme.ground, 0.58));
      c.fillStyle = body;
      c.beginPath();
      c.moveTo(x1, seg.y1); c.lineTo(x2, seg.y2);
      c.lineTo(x2, VIEW_H + 60); c.lineTo(x1, VIEW_H + 60);
      c.closePath(); c.fill();
      // Strata bands + block-grid lines + speckles (deterministic per tile).
      c.strokeStyle = 'rgba(0,0,0,.13)';
      c.lineWidth = 2;
      c.beginPath();
      for (let x = Math.ceil(x1 / TILE) * TILE; x < x2; x += TILE) {
        c.moveTo(x, yAt(x) + 20); c.lineTo(x, VIEW_H + 40);
      }
      c.stroke();
      for (let row = 0; row < 3; row++) {
        c.strokeStyle = `rgba(0,0,0,${0.1 - row * 0.02})`;
        c.beginPath();
        c.moveTo(x1, seg.y1 + 58 + row * 52);
        c.lineTo(x2, seg.y2 + 58 + row * 52);
        c.stroke();
      }
      c.fillStyle = theme.groundDark;
      for (let x = x1 + 16; x < x2 - 26; x += 92) {
        const y = yAt(x);
        c.globalAlpha = 0.75;
        c.beginPath(); c.roundRect(x, y + 36, 42, 13, 6); c.fill();
        c.beginPath(); c.roundRect(x + 48, y + 66, 42, 13, 6); c.fill();
        c.globalAlpha = 1;
      }
      for (let tx = Math.floor(x1 / TILE); tx * TILE < x2; tx++) {
        const sx = tx * TILE + 8 + hash01(tx, 551) * 30;
        if (sx < x1 + 4 || sx > x2 - 6) continue;
        const sy = yAt(sx) + 30 + hash01(tx, 552) * 130;
        c.fillStyle = hash01(tx, 553) > 0.5 ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.16)';
        c.beginPath(); c.ellipse(sx, sy, 4 + hash01(tx, 554) * 6, 3 + hash01(tx, 555) * 3.4, 0, 0, TAU); c.fill();
      }
      // Ambient occlusion just under the surface lip.
      const ao = c.createLinearGradient(0, Math.min(seg.y1, seg.y2) + 8, 0, Math.min(seg.y1, seg.y2) + 46);
      ao.addColorStop(0, 'rgba(0,0,0,.34)');
      ao.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = ao;
      c.beginPath();
      c.moveTo(x1, seg.y1 + 8); c.lineTo(x2, seg.y2 + 8);
      c.lineTo(x2, seg.y2 + 46); c.lineTo(x1, seg.y1 + 46);
      c.closePath(); c.fill();
      // Surface cap: main band, bright top highlight, darker under-edge.
      c.strokeStyle = shade(theme.top, 0.72); c.lineWidth = 22; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x1, seg.y1 - 2); c.lineTo(x2, seg.y2 - 2); c.stroke();
      c.strokeStyle = theme.top; c.lineWidth = 17;
      c.beginPath(); c.moveTo(x1, seg.y1 - 6); c.lineTo(x2, seg.y2 - 6); c.stroke();
      c.strokeStyle = theme.topLight; c.lineWidth = 6.5;
      c.beginPath(); c.moveTo(x1, seg.y1 - 13); c.lineTo(x2, seg.y2 - 13); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(x1, seg.y1 - 16.5); c.lineTo(x2, seg.y2 - 16.5); c.stroke();
      // Surface dressing per atmosphere.
      const deco = theme.deco;
      for (let x = x1 + 24; x < x2 - 10; x += 68) {
        const y = yAt(x);
        const sway = Math.sin(t * 2.2 + x * 0.05) * 2.6;
        if (deco === 'snow') {
          const tw = Math.sin(t * 3 + x * 0.3);
          if (tw > 0.4) sparkle(c, x, y - 15, 3, '#ffffff', (tw - 0.4) * 1.4);
          c.fillStyle = 'rgba(255,255,255,.85)';
          c.beginPath(); c.ellipse(x + 22, y - 12, 17, 5.5, 0, Math.PI, TAU); c.fill();
        } else if (deco === 'desert' || deco === 'beach') {
          c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2.6; c.lineCap = 'round';
          c.beginPath(); c.arc(x, y - 11, 15, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
          if (deco === 'beach' && hash01(Math.floor(x), 561) > 0.6) { // shell
            c.fillStyle = '#ffd9e8';
            c.beginPath(); c.arc(x + 26, y - 13, 6, Math.PI, TAU); c.fill();
          }
        } else if (deco === 'volcano') {
          const pulse = 0.5 + Math.sin(t * 2.8 + x * 0.11) * 0.5;
          c.strokeStyle = `rgba(255,${110 + Math.floor(pulse * 80)},40,${0.55 + pulse * 0.4})`;
          c.lineWidth = 3; c.lineCap = 'round';
          c.beginPath(); c.moveTo(x, y - 13); c.lineTo(x + 13, y - 9); c.lineTo(x + 24, y - 13); c.stroke();
        } else if (deco === 'crystals') {
          silCrystal(c, x, y - 11, 0.34, 'rgba(125,215,255,.8)', 'rgba(230,250,255,.95)');
        } else if (deco === 'clouds') {
          c.fillStyle = 'rgba(255,255,255,.95)';
          c.beginPath();
          c.ellipse(x, y - 13, 25, 11, 0, 0, TAU);
          c.ellipse(x + 24, y - 10, 18, 9, 0, 0, TAU);
          c.fill();
        } else if (deco === 'fortress' || deco === 'ghost' || deco === 'pipes' || deco === 'torches') {
          c.fillStyle = 'rgba(255,255,255,.16)';
          c.fillRect(x, y - 15, 30, 3);
          c.fillStyle = 'rgba(0,0,0,.22)';
          c.fillRect(x, y - 9, 30, 3);
        } else { // grass tufts (flowers/jungle/mushrooms/night)
          c.strokeStyle = theme.topLight; c.lineWidth = 3.6; c.lineCap = 'round';
          c.beginPath();
          c.moveTo(x, y - 13); c.lineTo(x - 6 + sway, y - 27);
          c.moveTo(x + 7, y - 13); c.lineTo(x + 8 + sway, y - 30);
          c.moveTo(x + 14, y - 13); c.lineTo(x + 20 + sway, y - 26);
          c.stroke();
          if ((deco === 'flowers' || deco === 'mushrooms') && hash01(Math.floor(x / 68), 571) > 0.55) {
            c.fillStyle = theme.accent;
            for (let k = 0; k < 5; k++) {
              const a = k / 5 * TAU;
              c.beginPath(); c.arc(x + 30 + Math.cos(a) * 5.5, y - 21 + Math.sin(a) * 5.5, 4.4, 0, TAU); c.fill();
            }
            c.fillStyle = '#fff3b0';
            c.beginPath(); c.arc(x + 30, y - 21, 3.6, 0, TAU); c.fill();
          }
        }
      }
    }
  }

  // --- solids / tiles ---------------------------------------------------
  const TILE_TINTS = {
    ghost: ['#7d8fd0', 0.34], fortress: ['#8a7aa8', 0.3], night: ['#5f74c9', 0.3],
    crystals: ['#45d2ff', 0.26], torches: ['#b8733b', 0.22], pipes: ['#2ed3b7', 0.2],
    snow: ['#bfe6f7', 0.38], desert: ['#f2c879', 0.34], beach: ['#7dd7c8', 0.24],
    volcano: ['#5a3436', 0.42], mushrooms: ['#9775fa', 0.24], jungle: ['#35d07a', 0.18],
    clouds: ['#ffffff', 0.3]
  };
  function tileImg(theme, name) {
    const img = sprites.tiles[name] || sprites.tiles.brick;
    const tint = TILE_TINTS[theme.deco];
    return tint ? tinted(img, tint[0], tint[1]) : img;
  }
  function drawSolids(c, match, theme, offset, camX, viewW) {
    const t = match.elapsed || 0;
    for (const s of match.solids || []) {
      const x = s.x + offset;
      if (x < camX - 130 || x > camX + viewW + 130) continue;
      const bounce = s.bounceT > 0 ? -Math.sin((1 - s.bounceT / 0.3) * Math.PI) * 11 : 0;
      const y = s.y + bounce;
      const w = s.w || TILE, h = s.h || TILE;
      // Drop shadow + AO strip under the block (grounds it in the scene).
      c.fillStyle = 'rgba(8,12,28,.20)';
      c.beginPath(); c.roundRect(x + 6, y + h - 4, w, 15, 7); c.fill();
      const ao = c.createLinearGradient(0, y + h, 0, y + h + 26);
      ao.addColorStop(0, 'rgba(0,0,0,.26)');
      ao.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = ao;
      c.fillRect(x + 3, y + h, w - 6, 26);
      if (s.type === 'pipe') {
        // Portal (V7): stone/metal pedestal (still wall-jumpable, pure
        // optics) with an upward-open energy ring: ellipse, animated
        // swirl, glow, runes and a plinth. The portal creature rises
        // out of the ring (drawEnemy, type 'plant').
        const cxp = x + w / 2;
        const pulse = 0.5 + Math.sin(t * 2.6 + x * 0.01) * 0.5;
        drawGlow(c, cxp, y + 6, w * 0.85, '#9775fa', 0.34 + pulse * 0.16);
        addLight(cxp, y + 4, 190, 0.75);
        // Pedestal body with vertical shading + tapered silhouette.
        const bodyGrad = c.createLinearGradient(x, y, x + w, y);
        bodyGrad.addColorStop(0, '#4a4470');
        bodyGrad.addColorStop(0.28, '#6a6396');
        bodyGrad.addColorStop(0.55, '#55507e');
        bodyGrad.addColorStop(1, '#332f52');
        c.fillStyle = bodyGrad;
        c.beginPath();
        c.moveTo(x + 7, y + 14); c.lineTo(x + w - 7, y + 14);
        c.lineTo(x + w - 2, y + h); c.lineTo(x + 2, y + h);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(16,14,36,.85)'; c.lineWidth = 3;
        c.stroke();
        // Panel seams + glowing rune strip down the middle.
        c.strokeStyle = 'rgba(16,14,36,.45)'; c.lineWidth = 2.4;
        for (let ry = y + 52; ry < y + h - 8; ry += 42) {
          c.beginPath(); c.moveTo(x + 8, ry); c.lineTo(x + w - 8, ry); c.stroke();
        }
        c.fillStyle = `rgba(125,215,255,${0.5 + pulse * 0.4})`;
        for (let ry = y + 30; ry < y + h - 16; ry += 30) {
          c.save();
          c.translate(cxp, ry); c.rotate(Math.PI / 4);
          c.fillRect(-4.4, -4.4, 8.8, 8.8);
          c.restore();
        }
        // Side pylons with cyan crystals.
        for (const sx of [x + 3, x + w - 3]) {
          c.fillStyle = '#3d3860';
          c.beginPath(); c.roundRect(sx - 8, y + 18, 16, Math.max(24, h - 30), 6); c.fill();
          c.fillStyle = '#7dd7ff';
          c.beginPath();
          c.moveTo(sx, y + 8); c.lineTo(sx + 7, y + 24); c.lineTo(sx, y + 38); c.lineTo(sx - 7, y + 24);
          c.closePath(); c.fill();
          c.fillStyle = 'rgba(255,255,255,.85)';
          c.beginPath(); c.moveTo(sx, y + 12); c.lineTo(sx + 3.4, y + 23); c.lineTo(sx, y + 30); c.closePath(); c.fill();
        }
        // Plinth at the foot.
        c.fillStyle = '#2c2850';
        c.beginPath(); c.roundRect(x - 5, y + h - 15, w + 10, 15, 5); c.fill();
        c.fillStyle = 'rgba(201,184,255,.5)';
        c.fillRect(x - 5, y + h - 15, w + 10, 3);
        // Energy swirl inside the ring (clipped ellipse, rotating arcs).
        const ringY = y + 8, rx = w / 2 + 3, ry2 = 17;
        c.save();
        c.beginPath(); c.ellipse(cxp, ringY, rx - 5, ry2 - 3, 0, 0, TAU); c.clip();
        const swirlGrad = c.createRadialGradient(cxp, ringY, 2, cxp, ringY, rx);
        swirlGrad.addColorStop(0, '#1b0f3d');
        swirlGrad.addColorStop(0.55, '#3d2470');
        swirlGrad.addColorStop(1, '#6a3fb5');
        c.fillStyle = swirlGrad;
        c.fillRect(cxp - rx, ringY - ry2, rx * 2, ry2 * 2);
        for (let k = 0; k < 3; k++) {
          c.strokeStyle = ['rgba(125,215,255,.95)', 'rgba(201,184,255,.9)', 'rgba(255,255,255,.8)'][k];
          c.lineWidth = 4.2 - k * 0.9; c.lineCap = 'round';
          const a0 = t * (2.4 + k * 0.7) + k * 2.1 + x * 0.01;
          c.beginPath();
          c.ellipse(cxp, ringY, (rx - 9) * (1 - k * 0.24), (ry2 - 5) * (1 - k * 0.24), 0, a0, a0 + 2.5);
          c.stroke();
        }
        c.restore();
        // Pixel-art ring sprite on top (runes, shading) + rim light.
        drawImage(c, sprites.tiles.portal, x - 9, y - 20, w + 18, 56);
        c.strokeStyle = `rgba(216,244,255,${0.45 + pulse * 0.4})`; c.lineWidth = 2.6;
        c.beginPath(); c.ellipse(cxp, ringY, rx, ry2, 0, Math.PI * 1.08, Math.PI * 1.72); c.stroke();
        // Energy motes spiralling up out of the portal.
        for (let k = 0; k < 5; k++) {
          const ph = mod(t * 0.45 + k / 5 + hash01(Math.floor(x), 601 + k), 1);
          const mx = cxp + Math.sin(ph * 7 + k * 2.4) * (rx * (1 - ph * 0.55));
          c.fillStyle = `rgba(170,225,255,${0.85 * (1 - ph)})`;
          c.beginPath(); c.arc(mx, ringY - 4 - ph * 62, 2.4 + ph * 2, 0, TAU); c.fill();
        }
        softShadow(c, cxp, y + h + 5, w * 0.58, 0.2);
      } else if (s.type === 'ropeArrow') {
        // Rope-arrow block: arrow + coiled rope icon, dimmed when used.
        const used = !!s.used;
        const pulse = 0.5 + Math.sin(t * 3.4 + (s.phase || 0) * TAU) * 0.5;
        if (!used) {
          drawGlow(c, x + TILE / 2, y + TILE / 2, 50 + pulse * 10, '#2ed3b7', 0.34 + pulse * 0.18);
          addLight(x + TILE / 2, y + TILE / 2, 115, 0.55);
        }
        drawImage(c, tileImg(theme, used ? 'used' : 'questionFrame'), x, y, TILE, TILE);
        c.save();
        c.globalAlpha = used ? 0.38 : 1;
        c.translate(x + TILE / 2, y + TILE / 2 + (used ? 0 : Math.sin(t * 4 + (s.phase || 0) * TAU) * 1.6));
        // coiled rope
        c.strokeStyle = '#c98d4e'; c.lineWidth = 3.6;
        for (let k = 0; k < 3; k++) {
          c.beginPath(); c.ellipse(-7, 9 - k * 3.4, 9 - k * 1.6, 4.6 - k * 0.7, 0, 0, TAU); c.stroke();
        }
        // arrow pointing up-right
        c.strokeStyle = '#8a5a33'; c.lineWidth = 4.4; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-11, 12); c.lineTo(9, -10); c.stroke();
        c.fillStyle = '#dfe9f5';
        c.beginPath(); c.moveTo(14, -15); c.lineTo(4, -13); c.lineTo(11, -5); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(20,26,44,.8)'; c.lineWidth = 1.8; c.stroke();
        c.fillStyle = '#e63946';
        c.beginPath(); c.moveTo(-11, 12); c.lineTo(-16, 6); c.lineTo(-7, 6); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(-11, 12); c.lineTo(-5, 16); c.lineTo(-6, 8); c.closePath(); c.fill();
        c.restore();
        if (!used && pulse > 0.86) sparkle(c, x + TILE - 5, y + 5, 4.4, '#b8fff0', (pulse - 0.86) * 6);
      } else if (s.type === 'question' && !(s.used && s.freezeT <= 0)) {
        // Mini display: pulsing glow, roulette icon, gloss sweep.
        const pulse = 0.5 + Math.sin(t * 3.4 + (s.phase || 0) * TAU) * 0.5;
        drawGlow(c, x + TILE / 2, y + TILE / 2, 52 + pulse * 12, '#ffb703', 0.4 + pulse * 0.22);
        addLight(x + TILE / 2, y + TILE / 2, 128, 0.65);
        drawImage(c, tileImg(theme, 'questionFrame'), x, y, TILE, TILE);
        const frozen = s.used && s.freezeT > 0;
        if (frozen) {
          c.fillStyle = 'rgba(255,255,255,.55)';
          c.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
        }
        let item = null;
        try { item = rouletteItemAt(match, s); } catch (e) { item = null; }
        const icon = sprites.items[item] || sprites.items.coin;
        const scale = frozen ? 1 + Math.sin(s.freezeT * 22) * 0.09 : 1 + pulse * 0.05;
        const iw = 34 * scale, ih = 30 * scale;
        const bob = Math.sin(t * 4 + (s.phase || 0) * TAU) * 1.6;
        drawImage(c, icon, x + (TILE - iw) / 2, y + (TILE - ih) / 2 + bob, iw, ih);
        // Gloss sweep: diagonal shine travelling across the display.
        c.save();
        c.beginPath(); c.rect(x + 2, y + 2, TILE - 4, TILE - 4); c.clip();
        const sweep = mod(t * 0.5 + (s.phase || 0), 1.7);
        if (sweep < 1) {
          const bx = x - 34 + sweep * (TILE + 68);
          const shine = c.createLinearGradient(bx, y, bx + 30, y + TILE);
          shine.addColorStop(0, 'rgba(255,255,255,0)');
          shine.addColorStop(0.5, 'rgba(255,255,255,.42)');
          shine.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = shine;
          c.fillRect(bx - 6, y, 44, TILE);
        }
        c.fillStyle = 'rgba(255,255,255,.35)';
        c.fillRect(x + 2, y + 2, TILE - 4, 3);
        c.restore();
        if (pulse > 0.86) sparkle(c, x + TILE - 5, y + 5, 4.4, '#fff3b0', (pulse - 0.86) * 6);
      } else {
        // Brick / used / unknown type fallback.
        const name = s.type === 'question' ? 'used' : 'brick';
        drawImage(c, tileImg(theme, name), x, y, TILE, TILE);
        c.fillStyle = 'rgba(255,255,255,.34)';
        c.fillRect(x + 2, y + 2, TILE - 4, 3.4);
        c.fillStyle = 'rgba(0,0,0,.26)';
        c.fillRect(x + 2, y + TILE - 5.4, TILE - 4, 3.4);
      }
    }
    for (const p of match.course.platforms || []) {
      const x = p.x + offset;
      if (x + p.w < camX - 90 || x > camX + viewW + 90) continue;
      // Soft shadow cast below the platform.
      c.fillStyle = 'rgba(8,12,28,.17)';
      c.beginPath(); c.roundRect(x + 8, p.y + TILE / 2 + 12, p.w - 8, 15, 7); c.fill();
      const img = tileImg(theme, 'platform');
      for (let i = 0; i < p.w / TILE; i++) drawImage(c, img, x + i * TILE, p.y, TILE, TILE / 2);
      c.fillStyle = 'rgba(255,255,255,.42)';
      c.fillRect(x + 2, p.y + 2, p.w - 4, 3.2);
      c.fillStyle = 'rgba(0,0,0,.3)';
      c.fillRect(x + 2, p.y + TILE / 2 - 4.4, p.w - 4, 3.2);
      // Hanging dressing: vines / icicles / moss per atmosphere.
      const deco = theme.deco;
      for (let hx = x + 20; hx < x + p.w - 8; hx += 44) {
        const len = 13 + hash01(Math.floor(hx), 581) * 17 + Math.sin(t * 1.9 + hx * 0.08) * 2;
        if (deco === 'snow' || deco === 'crystals' || deco === 'night') {
          c.fillStyle = 'rgba(200,238,255,.85)';
          c.beginPath(); c.moveTo(hx - 5, p.y + TILE / 2); c.lineTo(hx, p.y + TILE / 2 + len); c.lineTo(hx + 5, p.y + TILE / 2); c.closePath(); c.fill();
        } else if (deco === 'jungle' || deco === 'flowers' || deco === 'mushrooms' || deco === 'beach') {
          c.strokeStyle = shade(theme.top, 0.75); c.lineWidth = 3.6; c.lineCap = 'round';
          c.beginPath(); c.moveTo(hx, p.y + TILE / 2);
          c.quadraticCurveTo(hx + 6, p.y + TILE / 2 + len * 0.6, hx + Math.sin(t * 2 + hx) * 4, p.y + TILE / 2 + len);
          c.stroke();
          c.fillStyle = theme.top;
          c.beginPath(); c.ellipse(hx + 6, p.y + TILE / 2 + len * 0.55, 7.5, 4.4, 0.6, 0, TAU); c.fill();
        }
      }
    }
  }

  // --- entities ---------------------------------------------------------
  function drawFlame(c, match, x, y, size, phase = 0) {
    const t = match.elapsed || 0;
    const frame = sprites.flame[Math.floor(t * 9 + phase) % sprites.flame.length];
    const bob = Math.sin(t * 3.2 + phase) * 5;
    drawGlow(c, x, y + bob, size * 1.05, '#45d2ff', 0.62);
    addLight(x, y + bob, size * 3.6, 0.95);
    drawImage(c, frame, x - size / 2, y - size / 2 + bob, size, size * 1.08);
    for (let i = 0; i < 3; i++) {
      const a = t * 2.6 + phase + i * (TAU / 3);
      sparkle(c, x + Math.cos(a) * size * 0.62, y + bob + Math.sin(a) * size * 0.4,
        3 + Math.sin(t * 6 + i * 2) * 1.3, '#bdeaff', 0.95);
    }
  }

  function enemyFrame(e, t) {
    const at = e.animTime || 0;
    const alt = Math.floor(at * 2.6) % 2 === 1;
    switch (e.type) {
      case 'turtle': return (e.state === 'shell' || e.state === 'shellSlide') ? 'shell' : (alt ? 'turtleB' : 'turtleA');
      case 'ghost': return e.state === 'frozen' ? 'ghostFrozen' : (e.state === 'chase' ? 'ghostA' : 'ghostB');
      case 'spiky': return alt ? 'spikyB' : 'spikyA';
      case 'flyer': return Math.floor(t * 9 + at) % 2 ? 'flyerB' : 'flyerA';
      case 'plant': return (e.exposed > 0.72 && Math.sin(t * 7 + at * 3) > 0.15) ? 'portalCreatureB' : 'portalCreatureA';
      case 'lavaBubble': return Math.floor(t * 5.5 + at) % 2 ? 'lavaBubbleB' : 'lavaBubbleA';
      case 'walker': default: return alt ? 'walkerB' : 'walkerA';
    }
  }

  function drawEnemy(c, match, e, offset, camX, viewW) {
    const t = match.elapsed || 0;
    const state = e.state || 'walk';
    if (state === 'dead') return;
    if (e.type === 'plant' && (e.exposed != null ? e.exposed <= 0.02 : state === 'hidden')) return;
    const ew = e.w || 42, eh = e.h || 42;
    const cx = e.x + offset + ew / 2;
    if (cx < camX - 130 || cx > camX + viewW + 130) return;
    const img = sprites.enemies[enemyFrame(e, t)] || sprites.enemies.walkerA;
    const at = e.animTime || 0;
    const dir = e.dir != null ? e.dir : -1;
    // Ground shadow (flyers/ghosts cast a softer, smaller one).
    const ty = terrainHeightAt(match.course, e.x + ew / 2);
    if (ty !== Infinity && e.type !== 'plant') {
      const air = clampR(1 - Math.max(0, ty - (e.y + eh)) / 380, 0.3, 1);
      softShadow(c, cx, ty + 5, (e.type === 'turtle' ? 34 : 27) * air,
        (e.type === 'ghost' || e.type === 'flyer' ? 0.15 : 0.27) * air + 0.05);
    }
    // Draw size: a bit larger than the hitbox, anchored per type.
    let h = Math.max(50, eh * 1.38);
    if (e.type === 'turtle' && state !== 'shell' && state !== 'shellSlide') h = Math.max(46, eh * 1.18);
    if (state === 'shell' || state === 'shellSlide') h = Math.max(38, eh * 0.98);
    if (e.type === 'plant') h = Math.max(84, eh * 1.5);
    if (e.type === 'ghost' || e.type === 'flyer') h = Math.max(58, eh * 1.42);
    const w = h * (img.width / img.height);
    let bobY = 0, squashY = 1, rot = 0, alpha = 1;
    if (state === 'respawn') alpha = 0.35 + Math.abs(Math.sin(t * 10)) * 0.45;
    switch (e.type) {
      case 'walker': case 'spiky': case 'turtle':
        if (state === 'shellSlide') { rot = Math.sin(at * 9) * 0.16; }
        else if (state === 'shell') { rot = Math.sin(t * 16) * 0.045; } // about-to-wake wobble
        else { bobY = -Math.abs(Math.sin(at * 5.2)) * 3.4; squashY = 1 + Math.sin(at * 10.4) * 0.045; }
        break;
      case 'ghost':
        alpha *= state === 'frozen' ? 1 : 0.88;
        if (state !== 'frozen') {
          bobY = Math.sin(t * 2.7 + at) * 6;
          squashY = 1 + Math.sin(t * 5.4 + at) * 0.05;
          rot = clampR(dir * 0.07 + Math.sin(t * 2.2 + at) * 0.04, -0.14, 0.14);
        }
        break;
      case 'flyer':
        bobY = Math.sin(t * 6.4 + at * 2) * 5;
        rot = Math.sin(t * 3.1 + at) * 0.09;
        break;
      case 'plant': {
        // Portal creature: peers out, snaps when fully exposed.
        const exposed = e.exposed != null ? e.exposed : 1;
        rot = Math.sin(t * 2.3 + at) * 0.06;
        squashY = 1 + Math.sin(t * 6 + at) * 0.035 + (exposed > 0.72 ? Math.max(0, Math.sin(t * 7 + at * 3)) * 0.07 : 0);
        drawGlow(c, cx, e.y + eh * 0.4, 66, '#9775fa', 0.32 + exposed * 0.25);
        addLight(cx, e.y + eh * 0.4, 165, 0.65);
        break;
      }
      case 'lavaBubble':
        bobY = Math.sin(t * 3.4 + at) * 4;
        squashY = 1 + Math.sin(t * 7 + at) * 0.07;
        drawGlow(c, cx, e.y + eh / 2 + bobY, 64, '#ff7a2e', 0.55);
        addLight(cx, e.y + eh / 2, 175, 0.9);
        break;
      default:
        bobY = -Math.abs(Math.sin(at * 5.2)) * 3;
    }
    const groundAnchored = !(e.type === 'ghost' || e.type === 'flyer' || e.type === 'lavaBubble');
    const anchorY = groundAnchored ? e.y + eh : e.y + eh / 2 + h / 2;
    c.save();
    c.globalAlpha = alpha;
    // Portal creature is clipped at the portal surface, so it truly
    // rises out of (and sinks back into) the ring: eyes peek first.
    if (e.type === 'plant') {
      const surfaceY = e.spawnY != null ? e.spawnY + eh : e.y + eh;
      c.beginPath();
      c.rect(cx - w, surfaceY - h - 60, w * 2, h + 60 + 9);
      c.clip();
    }
    c.translate(cx, anchorY + bobY);
    c.rotate(rot);
    c.scale((dir < 0 ? -1 : 1) * (2 - squashY), squashY);
    c.imageSmoothingEnabled = false;
    c.drawImage(img, -w / 2, -h, w, h);
    c.restore();
    // State extras.
    if (e.type === 'ghost' && state === 'frozen') {
      c.save();
      c.globalAlpha = 0.5;
      c.fillStyle = '#aee6ff';
      c.beginPath(); c.roundRect(cx - w * 0.46, e.y + eh / 2 - h * 0.52 + bobY, w * 0.92, h * 1.02, 16); c.fill();
      c.globalAlpha = 0.85;
      c.strokeStyle = '#e6f7ff'; c.lineWidth = 3;
      c.stroke();
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(cx - w * 0.3, e.y + eh / 2 - h * 0.4);
      c.lineTo(cx - w * 0.08, e.y + eh / 2 - h * 0.12);
      c.lineTo(cx - w * 0.24, e.y + eh / 2 + h * 0.2);
      c.moveTo(cx + w * 0.26, e.y + eh / 2 - h * 0.3);
      c.lineTo(cx + w * 0.1, e.y + eh / 2 + h * 0.05);
      c.stroke();
      c.restore();
      sparkle(c, cx + w * 0.34, e.y + eh / 2 - h * 0.44, 4.4, '#ffffff', 0.9);
    }
    if (state === 'shellSlide') { // speed lines
      c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 3.4; c.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const ly = e.y + 8 + i * 13;
        const lx = cx - dir * (w * 0.62 + Math.sin(t * 24 + i * 2) * 5);
        c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx - dir * 30, ly); c.stroke();
      }
    }
    if (state === 'respawn') sparkle(c, cx, e.y - 12 + Math.sin(t * 6) * 4, 5, '#bdeaff', 0.9);
  }

  // Hanging vines (course.climbables, type 'vine'), ropes
  // (match.ropes {x, topY, bottomY}) and flying rope arrows
  // (match.ropeArrows {x, y}). All sway gently; pure optics here.
  function drawClimbables(c, match, offset, camX, viewW) {
    const t = match.elapsed || 0;
    for (const v of (match.course && match.course.climbables) || []) {
      if (v.type && v.type !== 'vine') continue;
      const top = v.topY != null ? v.topY : (v.y || 0);
      const bottom = v.bottomY != null ? v.bottomY : top + (v.h || 192);
      const cx = (v.w ? v.x + v.w / 2 : v.x) + offset;
      if (cx < camX - 90 || cx > camX + viewW + 90) continue;
      const len = Math.max(24, bottom - top);
      const phase = (v.x || 0) * 0.013;
      const swayAt = yy => Math.sin(t * 1.35 + phase + (yy - top) * 0.012) * 9 * ((yy - top) / len);
      // anchor leaf cluster at the top
      c.fillStyle = '#1e8a4c';
      for (let k = -1; k <= 1; k++) {
        c.beginPath();
        c.ellipse(cx + k * 17, top + 2, 19, 10, k * 0.55, 0, TAU);
        c.fill();
      }
      c.fillStyle = '#35d07a';
      c.beginPath(); c.ellipse(cx, top - 3, 22, 11, 0, 0, TAU); c.fill();
      // wavy stem (dark under-stroke, light core)
      for (const [col, lw, dx] of [['#14532d', 9, 0], ['#2ea85e', 5.5, -1.4], ['#8df0a8', 2.2, -2.6]]) {
        c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round';
        c.beginPath();
        c.moveTo(cx + dx, top);
        for (let yy = top + 24; yy <= bottom; yy += 24) {
          c.quadraticCurveTo(cx + swayAt(yy - 12) + dx, yy - 12, cx + swayAt(yy) + dx, yy);
        }
        c.stroke();
      }
      // alternating leaves along the vine
      const leafN = Math.floor(len / 44);
      for (let i = 0; i < leafN; i++) {
        const yy = top + 34 + i * 44;
        const dir = i % 2 === 0 ? 1 : -1;
        const lx = cx + swayAt(yy);
        const flutter = Math.sin(t * 2.2 + phase + i * 1.7) * 0.16;
        c.save();
        c.translate(lx, yy);
        c.rotate(dir * (0.65 + flutter));
        c.fillStyle = i % 3 === 2 ? '#35d07a' : '#2ea85e';
        c.beginPath(); c.ellipse(dir * 15, 0, 16, 8, 0, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(20,83,45,.8)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(dir * 28, 0); c.stroke();
        c.restore();
        if (i % 4 === 3) { // occasional small flower
          c.fillStyle = '#ff8fb3';
          for (let k = 0; k < 5; k++) {
            const a = k / 5 * TAU;
            c.beginPath(); c.arc(lx - dir * 13 + Math.cos(a) * 5, yy + 10 + Math.sin(a) * 5, 4.2, 0, TAU); c.fill();
          }
          c.fillStyle = '#fff3b0';
          c.beginPath(); c.arc(lx - dir * 13, yy + 10, 3.4, 0, TAU); c.fill();
        }
      }
      // curled tendril at the bottom tip
      const tipX = cx + swayAt(bottom);
      c.strokeStyle = '#2ea85e'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath();
      c.arc(tipX + 7, bottom + 7, 8, Math.PI * 0.9, Math.PI * 2.5);
      c.stroke();
    }
    for (const r of match.ropes || []) {
      const cx = r.x + offset;
      if (cx < camX - 90 || cx > camX + viewW + 90) continue;
      const top = r.topY || 0, bottom = r.bottomY != null ? r.bottomY : top + 192;
      const len = Math.max(24, bottom - top);
      const sway = Math.sin(t * 1.15 + r.x * 0.01) * 7;
      const xAt = yy => cx + sway * Math.pow((yy - top) / len, 1.6);
      // anchor ring / knot at the top
      c.strokeStyle = '#aebbd2'; c.lineWidth = 4;
      c.beginPath(); c.arc(cx, top - 4, 8, 0, TAU); c.stroke();
      c.fillStyle = '#8a5a33';
      c.beginPath(); c.ellipse(cx, top + 7, 9, 7, 0, 0, TAU); c.fill();
      // braided rope: base stroke + dashed highlight strands
      for (const [col, lw, dash, dashOff] of [['#7a4a21', 8, null, 0], ['#c98d4e', 5, [9, 7], 0], ['#e8bd85', 2.6, [9, 7], 8]]) {
        c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round';
        c.setLineDash(dash || []);
        c.lineDashOffset = dashOff;
        c.beginPath();
        c.moveTo(cx, top + 4);
        for (let yy = top + 32; yy <= bottom; yy += 32) {
          c.quadraticCurveTo(xAt(yy - 16), yy - 16, xAt(yy), yy);
        }
        c.lineTo(xAt(bottom), bottom);
        c.stroke();
      }
      c.setLineDash([]);
      // loop + frayed end at the bottom
      const bx = xAt(bottom);
      c.strokeStyle = '#c98d4e'; c.lineWidth = 5;
      c.beginPath(); c.ellipse(bx, bottom + 11, 10, 13, sway * 0.01, 0, TAU); c.stroke();
      c.strokeStyle = '#e8bd85'; c.lineWidth = 2.4;
      for (let k = -1; k <= 1; k++) {
        c.beginPath();
        c.moveTo(bx + k * 4, bottom + 22);
        c.quadraticCurveTo(bx + k * 7, bottom + 30, bx + k * 9, bottom + 36);
        c.stroke();
      }
    }
    for (const a of match.ropeArrows || []) {
      const cx = a.x + offset;
      if (cx < camX - 120 || cx > camX + viewW + 120) continue;
      const ang = (a.vx || a.vy) ? Math.atan2(a.vy || 0, a.vx || 0) : -Math.PI / 2;
      // trailing rope curving behind the arrow
      c.strokeStyle = '#c98d4e'; c.lineWidth = 4.4; c.lineCap = 'round';
      c.beginPath();
      c.moveTo(cx - Math.cos(ang) * 16, a.y - Math.sin(ang) * 16);
      c.quadraticCurveTo(cx - Math.cos(ang) * 52, a.y - Math.sin(ang) * 52 + 26,
        cx - Math.cos(ang) * 88, a.y - Math.sin(ang) * 88 + 74 + Math.sin(t * 9 + a.x) * 5);
      c.stroke();
      c.save();
      c.translate(cx, a.y);
      c.rotate(ang);
      drawGlow(c, 6, 0, 30, '#2ed3b7', 0.35);
      c.strokeStyle = '#8a5a33'; c.lineWidth = 5;
      c.beginPath(); c.moveTo(-20, 0); c.lineTo(14, 0); c.stroke();
      c.fillStyle = '#dfe9f5';
      c.beginPath(); c.moveTo(26, 0); c.lineTo(10, -7); c.lineTo(10, 7); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(20,26,44,.8)'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#e63946';
      c.beginPath(); c.moveTo(-20, 0); c.lineTo(-30, -10); c.lineTo(-16, -8); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-20, 0); c.lineTo(-30, 10); c.lineTo(-16, 8); c.closePath(); c.fill();
      c.restore();
    }
  }

  function drawEntities(c, match, offset, camX, viewW) {
    const t = match.elapsed || 0;
    for (const coin of match.coins || []) {
      if (coin.taken) continue;
      const cx = coin.x + offset;
      if (cx < camX - 70 || cx > camX + viewW + 70) continue;
      const spin = Math.abs(Math.cos(t * 4.4 + coin.x * 0.02));
      const w = 10 + spin * 23;
      const bob = Math.sin(t * 3 + coin.x * 0.04) * 2.6;
      drawGlow(c, cx, coin.y + bob, 26, '#ffd83d', 0.3 + spin * 0.18);
      drawImage(c, sprites.items.coin, cx - w / 2, coin.y - 17 + bob, w, 34);
      if (spin > 0.9) sparkle(c, cx + 8, coin.y - 11 + bob, 5, '#ffffff', (spin - 0.9) * 9);
    }
    if (match.star && match.star.active) drawFlame(c, match, match.star.x + offset, match.star.y, 58);
    for (const loose of match.looseStars || []) {
      if (loose.collectDelay > 0 && Math.floor(t * 14) % 2 === 0) continue;
      drawFlame(c, match, loose.x + offset, loose.y, 42, loose.pulse || 0);
    }
    const ITEM_GLOW = {
      can: '#2ed3b7', coin: '#ffd83d', grenade: '#51cf66', shuriken: '#c9d8ee',
      core: '#9775fa', shield: '#45d2ff', smoke: '#aebbd2', frost: '#7dd7ff'
    };
    for (const power of match.powerups || []) {
      const cx = power.x + offset;
      if (cx < camX - 90 || cx > camX + viewW + 90) continue;
      if (power.life != null && power.life < 1.6 && Math.floor(t * 10) % 2 === 0) continue;
      const glowCol = ITEM_GLOW[power.type] || '#ffffff';
      const bob = Math.sin((power.pulse || 0) * 6 + t * 2.2) * 4.5;
      // Magnet streaks + slight pull toward a nearby player (optics only).
      let pullX = 0, pullY = 0;
      for (const pl of match.players || []) {
        const dx = (pl.x + offset + pl.w / 2) - cx;
        const dy = (pl.y + pl.h / 2) - power.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 30 && dist < 210) {
          const strength = 1 - dist / 210;
          pullX = dx / dist * strength * 13;
          pullY = dy / dist * strength * 13;
          c.save();
          c.strokeStyle = glowCol;
          c.lineCap = 'round';
          for (let k = 0; k < 3; k++) {
            const ph = mod(t * 2.6 + k / 3, 1);
            const sx = cx + dx * ph * 0.72, sy = power.y + bob + dy * ph * 0.72;
            c.globalAlpha = (1 - ph) * 0.75 * strength + 0.12;
            c.lineWidth = 3.4 - ph * 1.8;
            c.beginPath();
            c.moveTo(sx, sy);
            c.lineTo(sx + dx / dist * 17, sy + dy / dist * 17);
            c.stroke();
          }
          c.restore();
          break;
        }
      }
      const ix = cx + pullX, iy = power.y + bob + pullY;
      drawGlow(c, ix, iy, 44 + Math.sin(t * 5 + (power.pulse || 0) * 6) * 6, glowCol, 0.5);
      // Orbit ring + sparkles.
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2.6;
      c.beginPath(); c.ellipse(ix, iy + 25, 23 + Math.sin(t * 5) * 3, 6.5, 0, 0, TAU); c.stroke();
      c.strokeStyle = glowCol; c.globalAlpha = 0.75;
      const orbA = t * 3.2 + (power.pulse || 0) * 6;
      c.beginPath(); c.ellipse(ix, iy, 30, 11, -0.35, orbA, orbA + 1.7); c.stroke();
      c.globalAlpha = 1;
      const icon = sprites.items[power.type] || sprites.items.can;
      const spin = power.type === 'shuriken' ? t * 2.4
        : power.type === 'core' ? Math.sin(t * 2.6) * 0.24
        : Math.sin(t * 3.1 + (power.pulse || 0) * 6) * 0.13;
      const scale = 1 + Math.sin(t * 5.2 + (power.pulse || 0) * 6) * 0.07;
      c.save();
      c.translate(ix, iy);
      c.rotate(spin);
      c.scale(scale, scale);
      c.imageSmoothingEnabled = false;
      c.drawImage(icon, -23, -23, 46, 46);
      c.restore();
      if (Math.sin(t * 6.4 + (power.pulse || 0) * 9) > 0.72) {
        sparkle(c, ix + 20, iy - 18, 4.6, '#ffffff', 0.95);
      }
      addLight(ix, iy, 115, 0.55);
    }
    // Thrown grenades: spinning, fuse blinking faster as it burns down.
    for (const gr of match.grenades || []) {
      const cx = gr.x + offset;
      if (cx < camX - 80 || cx > camX + viewW + 80) continue;
      const fuse = gr.fuse != null ? gr.fuse : 1;
      const blinkHz = 3 + Math.max(0, 1.6 - fuse) * 13;
      const blink = Math.sin(t * blinkHz * TAU) > 0.25;
      // smoke trail behind the flight direction
      const spd = Math.hypot(gr.vx || 0, gr.vy || 0) || 1;
      for (let i = 1; i <= 3; i++) {
        c.fillStyle = `rgba(190,200,215,${0.34 - i * 0.09})`;
        c.beginPath();
        c.arc(cx - (gr.vx || 0) / spd * i * 15, gr.y - (gr.vy || 0) / spd * i * 15 - i * 2, 5 + i * 2.6, 0, TAU);
        c.fill();
      }
      if (blink) {
        drawGlow(c, cx, gr.y - 14, 34, '#ff4757', 0.75);
        sparkle(c, cx + 9, gr.y - 17, 5, '#ffe45e', 1);
      }
      drawGlow(c, cx, gr.y, 30, '#51cf66', 0.3);
      c.save();
      c.translate(cx, gr.y);
      c.rotate(t * 7 * Math.sign(gr.vx || 1) + (gr.spin || 0));
      c.imageSmoothingEnabled = false;
      c.drawImage(sprites.items.grenadeBall, -18, -18, 36, 36);
      c.restore();
      if (blink) { // warning ring closing in
        c.strokeStyle = 'rgba(255,71,87,.8)'; c.lineWidth = 3;
        c.beginPath(); c.arc(cx, gr.y, 24 + Math.sin(t * blinkHz * TAU) * 3, 0, TAU); c.stroke();
      }
      addLight(cx, gr.y, 95, blink ? 0.8 : 0.4);
    }
    // Shuriken / frost projectiles.
    for (const pr of match.projectiles || []) {
      const cx = pr.x + offset;
      if (cx < camX - 90 || cx > camX + viewW + 90) continue;
      const spd = Math.hypot(pr.vx || 0, pr.vy || 0) || 1;
      const ux = (pr.vx || 0) / spd, uy = (pr.vy || 0) / spd;
      if (pr.kind === 'frost') {
        drawGlow(c, cx, pr.y, 46, '#45d2ff', 0.65);
        for (let i = 1; i <= 4; i++) { // icy crystal trail
          const tx = cx - ux * i * 16, ty = pr.y - uy * i * 16 + Math.sin(t * 14 + i * 2) * 4;
          c.save();
          c.translate(tx, ty); c.rotate(t * 5 + i * 1.4);
          c.globalAlpha = 0.75 - i * 0.15;
          c.fillStyle = '#aee6ff';
          c.beginPath();
          c.moveTo(0, -8 + i); c.lineTo(4.5, 0); c.lineTo(0, 8 - i); c.lineTo(-4.5, 0);
          c.closePath(); c.fill();
          c.restore();
        }
        c.save();
        c.translate(cx, pr.y);
        c.rotate(Math.sin(t * 4.2) * 0.3);
        c.imageSmoothingEnabled = false;
        c.drawImage(sprites.items.frost, -21, -21, 42, 42);
        c.restore();
        sparkle(c, cx + 13, pr.y - 14, 4.4, '#ffffff', 0.95);
        addLight(cx, pr.y, 130, 0.75);
      } else { // shuriken
        drawGlow(c, cx, pr.y, 34, '#c9d8ee', 0.4);
        c.strokeStyle = 'rgba(220,235,255,.65)'; c.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          c.lineWidth = 3.2 - i * 0.8;
          const off = (i - 1) * 9;
          c.beginPath();
          c.moveTo(cx - ux * 20 - uy * off, pr.y - uy * 20 + ux * off);
          c.lineTo(cx - ux * (46 + i * 9) - uy * off, pr.y - uy * (46 + i * 9) + ux * off);
          c.stroke();
        }
        c.save();
        c.translate(cx, pr.y);
        c.rotate(pr.spin != null ? pr.spin : t * 22);
        c.imageSmoothingEnabled = false;
        c.drawImage(sprites.items.shuriken, -20, -20, 40, 40);
        c.restore();
      }
    }
    // Empty cans (debris) lying around, fading out at the end.
    for (const d of match.debris || []) {
      const cx = d.x + offset;
      if (cx < camX - 70 || cx > camX + viewW + 70) continue;
      const fade = d.life != null && d.life < 0.7 ? clampR(d.life / 0.7, 0, 1) : 1;
      softShadow(c, cx, d.y + 13, 22, 0.2 * fade);
      c.save();
      c.globalAlpha = fade;
      c.translate(cx, d.y);
      c.rotate(clampR((d.vx || 0) * 0.0006, -0.24, 0.24) + Math.sin((d.x || 0) * 0.05) * 0.08);
      c.imageSmoothingEnabled = false;
      c.drawImage(sprites.items.canEmpty, -24, -24, 48, 48);
      c.restore();
    }
    for (const f of match.fireballs || []) {
      const cx = f.x + offset;
      drawGlow(c, cx, f.y, 34, '#ff9f2e', 0.75);
      addLight(cx, f.y, 120, 0.8);
      const vx = f.vx || 200;
      for (let i = 1; i <= 3; i++) {
        c.fillStyle = `rgba(255,${140 - i * 22},50,${0.5 - i * 0.13})`;
        c.beginPath(); c.arc(cx - Math.sign(vx) * i * 13, f.y + Math.sin(t * 22 + i * 2) * 2.4, 9 - i * 2, 0, TAU); c.fill();
      }
      c.fillStyle = '#ff8a3d';
      c.beginPath(); c.arc(cx, f.y, 11.5, 0, TAU); c.fill();
      c.fillStyle = '#ffe45e';
      c.beginPath(); c.arc(cx, f.y, 6.4, 0, TAU); c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(cx - 2, f.y - 2, 2.8, 0, TAU); c.fill();
    }
    for (const e of match.enemies || []) drawEnemy(c, match, e, offset, camX, viewW);
  }

  // --- players ----------------------------------------------------------
  function playerFrame(p, set) {
    const name = (p.anim && p.anim.name) || 'idle';
    const alt = ((p.anim && p.anim.frame) || 0) % 2 === 1;
    let frame;
    switch (name) {
      case 'walk': frame = alt ? 'walkB' : 'walkA'; break;
      case 'run': frame = alt ? 'runB' : 'runA'; break;
      case 'sneak': frame = alt ? 'sneakB' : 'sneakA'; break;
      case 'crouch': frame = 'crouch'; break;
      case 'jump': frame = 'jump'; break;
      case 'fall': frame = 'fall'; break;
      case 'skid': frame = 'skid'; break;
      case 'wall': frame = 'wall'; break;
      case 'land': frame = 'land'; break;
      case 'pound': frame = 'pound'; break;
      case 'spin': case 'flip': frame = alt ? 'spinB' : 'spinA'; break;
      case 'stun': frame = 'stun'; break;
      case 'win': frame = 'win'; break;
      case 'push': frame = 'push'; break;
      case 'drink': frame = 'drink'; break;
      case 'climb': frame = 'climb'; break;
      default: frame = 'idle';
    }
    return set[frame] ? frame : 'idle';
  }

  function drawPlayer(c, match, p, offset) {
    const t = match.elapsed || 0;
    const x = p.x + offset;
    const cx = x + p.w / 2;
    const form = p.form || (p.fire ? 'fire' : 'small');
    const ty = terrainHeightAt(match.course, center(p).x);
    if (ty !== Infinity && ty - (p.y + p.h) < 360) {
      const scale = clampR(1 - (ty - (p.y + p.h)) / 430, 0.32, 1);
      softShadow(c, cx, ty + 5, (form === 'mega' ? 40 : 26) * scale, 0.3 * scale + 0.04);
    }
    addLight(cx, p.y + p.h / 2, form === 'mega' ? 330 : 255, 0.92);
    const base = (p.character === 'ninja' || p.character === 'astronaut')
      ? p.character : (p.index === 0 ? 'astronaut' : 'ninja');
    const set = sprites[(form === 'fire' || p.fire) ? base + 'Fire' : base] || sprites.astronaut;
    // Timer-driven poses win over the locomotion anim (push/drink).
    const animName = p.consumeTimer > 0 ? 'drink'
      : p.pushTimer > 0 ? 'push'
      : ((p.anim && p.anim.name) || 'idle');
    let img = set[playerFrame({ ...p, anim: { ...(p.anim || {}), name: animName } }, set)] || set.idle;
    if (p.slowTimer > 0) img = tinted(img, '#7dd7ff', 0.42); // frost tint
    let alpha = 1;
    if (p.invulnTimer > 0 && Math.floor(t * 16) % 2 === 0) alpha = 0.45;
    if (p.smokeTimer > 0) alpha = Math.min(alpha, 0.42); // smoke transparency
    c.globalAlpha = alpha;
    // Sprite a little larger than the hitbox, anchored at the feet.
    // Mini gets a readability boost, Mega a touch of extra presence.
    const boost = form === 'mini' ? 1.42 : form === 'mega' ? 1.3 : 1.22;
    const h = p.h * boost;
    const w = h * (img.width / img.height);
    const squashX = 1 + (p.squash || 0) * 0.55;
    const squashY = 1 - (p.squash || 0) * 0.45;
    const facing = p.facing || 1;
    const moving = animName === 'walk' || animName === 'run';
    let bobY = 0, swayX = 0, extraLean = 0;
    if (base === 'astronaut' && moving && p.grounded) {
      // Jetpack hopping: springy little bounds instead of a normal run.
      bobY = -Math.abs(Math.sin(t * (animName === 'run' ? 12.5 : 9) + p.index * 2)) * (animName === 'run' ? 8 : 5);
      extraLean = Math.sin(t * (animName === 'run' ? 12.5 : 9) + p.index * 2) * 0.045 * facing;
    } else if (base === 'ninja' && moving && p.grounded) {
      // Crouched glide: low, smooth, leaning into the run.
      bobY = 2.5 + Math.sin(t * 7 + p.index * 2) * 1.4;
      extraLean = facing * 0.13;
    } else if (animName === 'climb') {
      swayX = Math.sin(t * 6.2 + p.index * 2) * (base === 'ninja' ? 4.5 : 2.6);
      bobY = Math.abs(Math.sin(t * 6.2 + p.index * 2)) * -3;
    } else if (animName === 'drink') {
      bobY = Math.sin(t * 9) * 1.6; // happy gulp bounce
    }
    // Ninja shadow/smoke trail (behind the sprite).
    if (base === 'ninja' && (moving || animName === 'jump' || animName === 'fall' || animName === 'skid' || animName === 'wall' || animName === 'climb')) {
      const ghost = tinted(img, '#141a30', 0.82);
      for (let i = 3; i >= 1; i--) {
        c.save();
        c.globalAlpha = alpha * (0.2 - i * 0.045);
        c.translate(cx - facing * i * 15 - (p.vx || 0) * 0.012 * i, p.y + p.h + bobY + i * 1.6);
        c.scale(facing * squashX, squashY);
        c.imageSmoothingEnabled = false;
        c.drawImage(ghost, -w / 2, -h, w, h);
        c.restore();
      }
      for (let i = 0; i < 3; i++) { // drifting smoke wisps
        const ph = mod(t * 1.7 + i / 3 + p.index * 0.37, 1);
        c.save();
        c.globalAlpha = alpha * 0.32 * (1 - ph);
        c.fillStyle = '#8d99b0';
        c.beginPath();
        c.ellipse(cx - facing * (18 + ph * 44), p.y + p.h - h * (0.24 + ph * 0.3), 9 + ph * 13, 6 + ph * 8, 0, 0, TAU);
        c.fill();
        c.restore();
      }
      c.globalAlpha = alpha;
    }
    // Astronaut jetpack flames (jump/fall strong, run/climb supportive).
    if (base === 'astronaut' && (animName === 'jump' || animName === 'fall' || animName === 'climb' || (moving && p.grounded))) {
      const power = animName === 'jump' ? 1 : animName === 'fall' ? 0.72 : animName === 'climb' ? 0.62 : 0.42;
      const flick = 0.82 + Math.sin(t * 34 + p.index * 3) * 0.18 + Math.sin(t * 57) * 0.08;
      const flameLen = h * 0.52 * power * flick;
      const nozzleX = cx - facing * w * 0.34;
      const nozzleY = p.y + p.h + bobY - h * 0.34;
      drawGlow(c, nozzleX - facing * flameLen * 0.3, nozzleY + flameLen * 0.32, flameLen * 0.85, '#ff9f2e', 0.5 * power);
      addLight(nozzleX, nozzleY + flameLen * 0.3, 150, 0.55 * power);
      for (const [col, lenF, widF] of [['#ff6b35', 1, 0.3], ['#ffa53e', 0.74, 0.21], ['#ffe45e', 0.48, 0.13], ['#ffffff', 0.26, 0.07]]) {
        c.save();
        c.globalAlpha = alpha * 0.92;
        c.fillStyle = col;
        c.beginPath();
        const tipX = nozzleX - facing * flameLen * 0.34 * lenF;
        const tipY = nozzleY + flameLen * lenF;
        const wid = h * widF * (0.8 + power * 0.3);
        c.moveTo(nozzleX - wid, nozzleY - 3);
        c.quadraticCurveTo(nozzleX - wid * 0.4 - facing * flameLen * 0.2 * lenF, nozzleY + flameLen * 0.55 * lenF, tipX, tipY);
        c.quadraticCurveTo(nozzleX + wid * 0.55 - facing * flameLen * 0.14 * lenF, nozzleY + flameLen * 0.5 * lenF, nozzleX + wid, nozzleY - 3);
        c.closePath(); c.fill();
        c.restore();
      }
      c.globalAlpha = alpha;
    }
    c.save();
    c.translate(cx + swayX, p.y + p.h + bobY);
    c.rotate(extraLean);
    if (!(p.flipTimer > 0)) c.rotate(p.lean || 0);
    if (p.anim && p.anim.name === 'idle' && p.grounded) {
      const breathe = 1 + Math.sin(t * 2.6 + p.index * 2) * 0.018;
      c.scale(2 - breathe, breathe);
    }
    if (p.flipTimer > 0) {
      const ft = 1 - p.flipTimer / Math.max(0.01, p.flipDuration || 0.4);
      c.translate(0, -h / 2);
      c.rotate((p.flipDirection || 1) * ft * TAU);
      c.translate(0, h / 2);
    }
    if (p.invincibleTimer > 0) {
      c.filter = `hue-rotate(${Math.floor(t * 540) % 360}deg) saturate(1.6)`;
      drawGlow(c, 0, -h / 2, h * 0.85, '#ffe45e', 0.4);
    }
    // Shell form: blue shell worn on the back, behind the hero.
    if (form === 'shell' && sprites.items.shell) {
      const shellImg = sprites.items.shell;
      const sw = w * 1.18, sh = sw * (shellImg.height / shellImg.width);
      c.save();
      c.translate(-(p.facing || 1) * w * 0.16, -h * 0.3);
      if (p.shellDashTimer > 0) c.rotate(Math.sin(t * 26) * 0.14);
      c.imageSmoothingEnabled = false;
      c.drawImage(shellImg, -sw / 2, -sh / 2, sw, sh);
      c.restore();
    }
    c.scale((p.facing || 1) * squashX, squashY);
    c.imageSmoothingEnabled = false;
    c.drawImage(img, -w / 2, -h, w, h);
    c.restore();
    c.globalAlpha = 1;
    if (form === 'fire' || p.fire) { // ember sparkles around fire form
      for (let i = 0; i < 3; i++) {
        const a = t * 3.4 + i * (TAU / 3) + p.index;
        sparkle(c, cx + Math.cos(a) * w * 0.55, p.y + p.h * 0.45 + Math.sin(a) * h * 0.34, 3.2, '#ffb74d', 0.85);
      }
    }
    if (p.stun > 0) {
      for (let i = 0; i < 3; i++) {
        const a = t * 7 + i * (TAU / 3);
        sparkle(c, cx + Math.cos(a) * 26, p.y - h * 0.92 + Math.sin(a) * 7, 4.6, '#ffe45e', 1);
      }
    }
    // Status effects: shield bubble, push arc, frost crystals, smoke.
    const feetY = p.y + p.h + bobY;
    if (p.shieldTimer > 0) {
      const pulse = 1 + Math.sin(t * 6 + p.index * 2) * 0.035;
      const rx = w * 0.72 * pulse, ry = h * 0.58 * pulse;
      const cyb = feetY - h * 0.48;
      drawGlow(c, cx, cyb, rx * 1.25, '#45d2ff', 0.3);
      c.save();
      c.fillStyle = 'rgba(125,215,255,.16)';
      c.beginPath(); c.ellipse(cx, cyb, rx, ry, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(190,240,255,.9)'; c.lineWidth = 3.4;
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2.2;
      c.beginPath(); c.ellipse(cx, cyb, rx * 0.94, ry * 0.94, 0, Math.PI * 1.08, Math.PI * 1.52); c.stroke();
      for (let k = 0; k < 3; k++) {
        const a = t * 2.6 + k * (TAU / 3) + p.index;
        sparkle(c, cx + Math.cos(a) * rx, cyb + Math.sin(a) * ry, 3.6, '#d8f4ff', 0.9);
      }
      c.restore();
      addLight(cx, cyb, 175, 0.55);
    }
    if (p.pushTimer > 0) {
      // Push shield arc in facing direction, expanding with the shove.
      const col = base === 'ninja' ? '#ff6b81' : '#45d2ff';
      const r = h * 0.66 + Math.sin(t * 26) * 3;
      const cyb = feetY - h * 0.46;
      const a0 = facing > 0 ? -1.05 : Math.PI - 1.05;
      const a1 = facing > 0 ? 1.05 : Math.PI + 1.05;
      drawGlow(c, cx + facing * r * 0.8, cyb, r * 0.75, col, 0.4);
      c.save();
      c.lineCap = 'round';
      c.strokeStyle = col; c.globalAlpha = 0.34; c.lineWidth = 17;
      c.beginPath(); c.arc(cx, cyb, r, a0, a1, facing < 0); c.stroke();
      c.globalAlpha = 0.95; c.lineWidth = 5.5;
      c.beginPath(); c.arc(cx, cyb, r, a0, a1, facing < 0); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 2.4;
      c.beginPath(); c.arc(cx, cyb, r - 7, a0 + 0.18, a1 - 0.18, facing < 0); c.stroke();
      for (let k = -1; k <= 1; k++) { // chevrons pushing outward
        const a = (facing > 0 ? 0 : Math.PI) + k * 0.62;
        const px2 = cx + Math.cos(a) * (r + 13), py2 = cyb + Math.sin(a) * (r + 13);
        c.strokeStyle = col; c.lineWidth = 4.4;
        c.beginPath();
        c.moveTo(px2 - Math.cos(a + 0.7) * 11, py2 - Math.sin(a + 0.7) * 11);
        c.lineTo(px2, py2);
        c.lineTo(px2 - Math.cos(a - 0.7) * 11, py2 - Math.sin(a - 0.7) * 11);
        c.stroke();
      }
      c.restore();
    }
    if (p.slowTimer > 0) { // frost crystals at the feet + cold sparkles
      c.save();
      c.fillStyle = 'rgba(174,230,255,.92)';
      for (let k = -2; k <= 2; k++) {
        const fx = cx + k * 15, fh = 15 - Math.abs(k) * 3 + Math.sin(t * 5 + k * 2) * 2;
        c.beginPath();
        c.moveTo(fx - 6, feetY + 2); c.lineTo(fx, feetY - fh); c.lineTo(fx + 6, feetY + 2);
        c.closePath(); c.fill();
      }
      c.restore();
      sparkle(c, cx + Math.sin(t * 4.4 + p.index) * w * 0.5, feetY - h * 0.78, 4, '#d8f4ff', 0.95);
    }
    if (p.smokeTimer > 0) { // extra smoke puffs swirling around
      for (let i = 0; i < 4; i++) {
        const ph = mod(t * 0.9 + i / 4 + p.index * 0.29, 1);
        c.save();
        c.globalAlpha = 0.4 * (1 - ph);
        c.fillStyle = '#aebbd2';
        c.beginPath();
        c.ellipse(cx + Math.sin(ph * 9 + i * 2.4) * w * 0.42, feetY - ph * h * 0.95, 13 + ph * 17, 9 + ph * 11, 0, 0, TAU);
        c.fill();
        c.restore();
      }
    }
    if (animName === 'drink') { // fizzy bubbles while drinking
      for (let i = 0; i < 3; i++) {
        const ph = mod(t * 1.6 + i / 3, 1);
        c.save();
        c.globalAlpha = 0.85 * (1 - ph);
        c.strokeStyle = '#b8fff0'; c.lineWidth = 2;
        c.beginPath();
        c.arc(cx + facing * w * 0.4 + Math.sin(ph * 8 + i) * 6, feetY - h * 0.86 - ph * 34, 3 + ph * 4, 0, TAU);
        c.stroke();
        c.restore();
      }
    }
    // Ammo display: small item icons + pips above the name tag.
    const ammoEntries = [];
    if (typeof p.ammo === 'number' && p.ammo > 0) ammoEntries.push([p.ammoType || 'grenade', p.ammo]);
    else if (p.ammo && typeof p.ammo === 'object') {
      for (const [kind, count] of Object.entries(p.ammo)) {
        if (count > 0) ammoEntries.push([kind, count]);
      }
    }
    if (ammoEntries.length) {
      const totalW = ammoEntries.reduce((sum, [, n]) => sum + 26 + Math.min(n, 6) * 9, 8);
      let ax = cx - totalW / 2;
      const ay = p.y - h - 58 + bobY;
      c.fillStyle = 'rgba(8,12,28,.55)';
      c.beginPath(); c.roundRect(ax - 5, ay - 4, totalW + 10, 30, 9); c.fill();
      for (const [kind, count] of ammoEntries) {
        const icon = sprites.items[kind] || sprites.items.grenade;
        drawImage(c, icon, ax, ay, 22, 22);
        ax += 26;
        for (let i = 0; i < Math.min(count, 6); i++) {
          c.fillStyle = i < count ? '#ffd83d' : 'rgba(255,255,255,.3)';
          c.beginPath(); c.arc(ax + 4, ay + 11, 3.6, 0, TAU); c.fill();
          ax += 9;
        }
        ax += 4;
      }
    }
    // Name tag with soft shadow.
    c.font = '700 15px system-ui, sans-serif';
    c.textAlign = 'center';
    const label = PLAYER_NAMES[p.index] || '';
    const tw = c.measureText(label).width + 14;
    c.fillStyle = 'rgba(8,12,28,.35)';
    c.beginPath(); c.roundRect(cx - tw / 2, p.y - h - 27, tw, 21, 10); c.fill();
    c.fillStyle = p.index === 0 ? 'rgba(22,104,180,.82)' : 'rgba(165,31,45,.82)';
    c.beginPath(); c.roundRect(cx - tw / 2, p.y - h - 30, tw, 21, 10); c.fill();
    c.fillStyle = '#fff';
    c.fillText(label, cx, p.y - h - 15);
  }

  function drawParticles(c, match, offset, camX = -1e9, viewW = 1e9) {
    const list = match.particles || [];
    const n = Math.min(list.length, 240);
    for (let i = 0; i < n; i++) {
      const p = list[i];
      const tt = clampR(p.life / Math.max(0.01, p.maxLife), 0, 1);
      c.globalAlpha = tt;
      c.fillStyle = p.color;
      const x = p.x + offset;
      if (x < camX - 70 || x > camX + viewW + 70) continue;
      if (p.kind === 'flame') {
        // Flickering teardrop flame (additive core).
        const flick = 0.85 + Math.sin((match.elapsed || 0) * 36 + i * 2.7) * 0.22;
        const fh = p.size * 2.1 * flick, fw = p.size * 0.95;
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = tt * 0.9;
        c.fillStyle = p.color || '#ff8a3d';
        c.beginPath();
        c.moveTo(x - fw, p.y + fh * 0.32);
        c.quadraticCurveTo(x - fw * 0.35, p.y - fh * 0.3, x + Math.sin(i * 3.1) * 3, p.y - fh * 0.68);
        c.quadraticCurveTo(x + fw * 0.4, p.y - fh * 0.28, x + fw, p.y + fh * 0.32);
        c.quadraticCurveTo(x, p.y + fh * 0.52, x - fw, p.y + fh * 0.32);
        c.fill();
        c.globalAlpha = tt;
        c.fillStyle = '#ffe45e';
        c.beginPath(); c.ellipse(x, p.y + fh * 0.08, fw * 0.48, fh * 0.3, 0, 0, TAU); c.fill();
        c.fillStyle = '#ffffff';
        c.beginPath(); c.ellipse(x, p.y + fh * 0.18, fw * 0.24, fh * 0.16, 0, 0, TAU); c.fill();
        c.restore();
      } else if (p.kind === 'smoke') {
        // Soft growing smoke puff.
        const grow = 1 + (1 - tt) * 1.5;
        c.save();
        c.globalAlpha = tt * 0.42;
        c.fillStyle = p.color || '#aebbd2';
        c.beginPath(); c.ellipse(x, p.y, p.size * grow, p.size * 0.78 * grow, 0, 0, TAU); c.fill();
        c.globalAlpha = tt * 0.3;
        c.beginPath(); c.ellipse(x - p.size * 0.5 * grow, p.y + p.size * 0.22, p.size * 0.62 * grow, p.size * 0.48 * grow, 0, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(x + p.size * 0.52 * grow, p.y + p.size * 0.18, p.size * 0.58 * grow, p.size * 0.44 * grow, 0, 0, TAU); c.fill();
        c.restore();
      } else if (p.kind === 'frost' || p.kind === 'ice') {
        c.save();
        c.translate(x, p.y);
        c.rotate((match.elapsed || 0) * 4 + i * 1.37);
        c.globalAlpha = tt;
        c.fillStyle = p.color || '#aee6ff';
        c.beginPath();
        c.moveTo(0, -p.size); c.lineTo(p.size * 0.42, 0); c.lineTo(0, p.size); c.lineTo(-p.size * 0.42, 0);
        c.closePath(); c.fill();
        c.restore();
      } else if (p.kind === 'dust') {
        c.beginPath(); c.ellipse(x, p.y, p.size, p.size * 0.62, 0, 0, TAU); c.fill();
      } else if (p.kind === 'ring') {
        c.strokeStyle = p.color; c.lineWidth = 5 * tt + 1;
        c.beginPath(); c.ellipse(x, p.y, p.size, p.size * 0.3, 0, 0, TAU); c.stroke();
      } else if (p.kind === 'spark') {
        sparkle(c, x, p.y, p.size, p.color, tt);
      } else if (p.kind === 'line') {
        c.fillRect(x - p.size / 2, p.y - 1.6, p.size, 3.2);
      } else {
        c.fillRect(x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    c.globalAlpha = 1;
    c.font = '800 21px system-ui, sans-serif';
    c.textAlign = 'center';
    for (const f of match.floaters || []) {
      if (f.x + offset < camX - 90 || f.x + offset > camX + viewW + 90) continue;
      c.globalAlpha = clampR(f.life / 0.6, 0, 1);
      c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.55)';
      c.strokeText(f.text, f.x + offset, f.y);
      c.fillStyle = f.color;
      c.fillText(f.text, f.x + offset, f.y);
    }
    c.globalAlpha = 1;
  }

  // Darkness mask with radial light cutouts (cached glow sprite, no blur).
  function applyLighting(c, mood, camX, camY, viewW, viewHWorld) {
    if (mood.darkness <= 0.03) return;
    const g = lightMask.getContext('2d');
    g.save();
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, VIEW_W, VIEW_H);
    g.fillStyle = `rgba(6,9,28,${mood.darkness})`;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.globalCompositeOperation = 'destination-out';
    const sx = VIEW_W / viewW, sy = VIEW_H / viewHWorld;
    const glow = glowSprite('#ffffff');
    for (let i = 0; i < lightCount; i++) {
      const L = lights[i];
      const mx = (L.x - camX) * sx, my = (L.y - camY) * sy;
      const mr = L.r * sx;
      if (mx < -mr || mx > VIEW_W + mr || my < -mr || my > VIEW_H + mr) continue;
      g.globalAlpha = clampR(L.s, 0, 1);
      g.drawImage(glow, mx - mr, my - mr, mr * 2, mr * 2);
    }
    g.restore();
    c.drawImage(lightMask, camX, camY, viewW, viewHWorld);
  }

  function drawViewport(c, match, theme, mood, strips, playerIndex, vx, vy, vw, vh, scale) {
    const p = match.players[playerIndex] || match.players[0];
    const viewW = vw / scale, viewHWorld = vh / scale;
    const camX = p.cameraX || 0, camY = p.cameraY || 0;
    lightCount = 0;
    for (const pl of match.players) {
      const px = camX + viewW / 2 + wrappedDx(match, center(pl).x, camX + viewW / 2);
      addLight(px, pl.y + pl.h / 2, pl.form === 'mega' ? 340 : 262, 0.95);
    }
    c.save();
    c.beginPath(); c.rect(vx, vy, vw, vh); c.clip();
    c.translate(vx, vy);
    c.scale(scale, scale);
    c.translate(-camX, -camY);
    drawBackground(c, match, theme, mood, strips, camX, camY, viewW, viewHWorld);
    const width = match.course.width || viewW;
    for (const offset of [-width, 0, width]) {
      if (offset + width < camX - 140 || offset > camX + viewW + 140) continue;
      drawTerrain(c, match, theme, offset, camX, viewW);
      drawSolids(c, match, theme, offset, camX, viewW);
      drawClimbables(c, match, offset, camX, viewW);
      drawEntities(c, match, offset, camX, viewW);
      for (const pl of match.players) {
        const pcx = pl.x + offset + pl.w / 2;
        if (pcx > camX - 160 && pcx < camX + viewW + 160) drawPlayer(c, match, pl, offset);
      }
      drawParticles(c, match, offset, camX, viewW);
    }
    // Foreground silhouettes scroll faster than the world.
    c.save();
    c.translate(0, -camY * 0.22);
    drawStrip(c, strips.fore, camX, 1.22, viewW, 0, viewHWorld);
    c.restore();
    applyLighting(c, mood, camX, camY, viewW, viewHWorld);
    c.restore();
    // Screen-space mood tint + vignette for this viewport.
    c.save();
    c.beginPath(); c.rect(vx, vy, vw, vh); c.clip();
    if (mood.tint) { c.fillStyle = mood.tint; c.fillRect(vx, vy, vw, vh); }
    c.globalAlpha = mood.darkness > 0.3 ? 1 : 0.72;
    c.drawImage(vignette, vx, vy, vw, vh);
    c.restore();
  }

  function drawMinimap(c, match, theme) {
    const t = match.elapsed || 0;
    const y = VH - MINIMAP_H;
    const panel = c.createLinearGradient(0, y, 0, VH);
    panel.addColorStop(0, 'rgba(16,24,44,.86)');
    panel.addColorStop(1, 'rgba(8,12,26,.92)');
    c.fillStyle = panel;
    c.fillRect(0, y, VW, MINIMAP_H);
    c.strokeStyle = 'rgba(255,255,255,.35)';
    c.setLineDash([7, 6]);
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, y + 1); c.lineTo(VW, y + 1); c.stroke();
    c.setLineDash([]);
    const mapX = 150, mapW = VW - 300;
    const toX = wx => mapX + (wx / match.course.width) * mapW;
    // Height mapping: the full vertical course (upper area down to
    // y = -760, ground view bottom y = 720) fits the minimap strip, so
    // player/star/enemy dots stay correct above y = 0.
    const MAP_TOP = -760, MAP_BOTTOM = 720;
    const toY = wy => y + 5 + clampR((wy - MAP_TOP) / (MAP_BOTTOM - MAP_TOP), 0, 1) * (MINIMAP_H - 12);
    // Upper-area tint + dashed ground-view boundary (y = 0).
    c.fillStyle = 'rgba(125,215,255,.13)';
    c.fillRect(mapX, y + 4, mapW, toY(0) - y - 4);
    c.strokeStyle = 'rgba(255,255,255,.4)';
    c.setLineDash([5, 5]); c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(mapX, toY(0)); c.lineTo(mapX + mapW, toY(0)); c.stroke();
    c.setLineDash([]);
    c.fillStyle = 'rgba(190,240,255,.85)';
    c.font = '800 11px system-ui, sans-serif';
    c.textAlign = 'left';
    c.fillText('▲', mapX + 3, y + 15);
    // Terrain profile (columns from surface to map bottom).
    c.fillStyle = rgba(theme.top, 0.55);
    for (let x = 0; x < match.course.width; x += TILE) {
      const ty = terrainHeightAt(match.course, x + TILE / 2);
      if (ty === Infinity) continue;
      c.fillRect(toX(x), toY(ty), mapW / (match.course.width / TILE) - 1, y + MINIMAP_H - 6 - toY(ty));
    }
    // Platforms, portal pedestals, vines and ropes as height markers.
    c.fillStyle = 'rgba(255,255,255,.75)';
    for (const plat of match.course.platforms || []) {
      c.fillRect(toX(plat.x), toY(plat.y), Math.max(3, (plat.w / match.course.width) * mapW), 2.6);
    }
    c.fillStyle = 'rgba(201,184,255,.9)';
    for (const sol of match.solids || []) {
      if (sol.type === 'pipe') c.fillRect(toX(sol.x), toY(sol.y), Math.max(3, ((sol.w || 96) / match.course.width) * mapW), Math.max(3, toY(sol.y + (sol.h || 96)) - toY(sol.y)));
    }
    c.strokeStyle = 'rgba(81,207,102,.85)'; c.lineWidth = 2;
    for (const v of match.course.climbables || []) {
      const vx = v.w ? v.x + v.w / 2 : v.x;
      const vTop = v.topY != null ? v.topY : (v.y || 0);
      const vBot = v.bottomY != null ? v.bottomY : vTop + (v.h || 192);
      c.beginPath(); c.moveTo(toX(vx), toY(vTop)); c.lineTo(toX(vx), toY(vBot)); c.stroke();
    }
    c.strokeStyle = 'rgba(232,189,133,.9)';
    for (const r of match.ropes || []) {
      c.beginPath(); c.moveTo(toX(r.x), toY(r.topY || 0)); c.lineTo(toX(r.x), toY(r.bottomY || 0)); c.stroke();
    }
    // Enemy dots at their real height.
    c.fillStyle = 'rgba(255,120,120,.85)';
    for (const e of match.enemies || []) {
      if (e.state === 'dead') continue;
      c.beginPath(); c.arc(toX(e.x + (e.w || 42) / 2), toY(e.y + (e.h || 42) / 2), 3, 0, TAU); c.fill();
    }
    if (match.star && match.star.active) {
      const pulse = 1 + Math.sin(t * 5) * 0.14;
      const sy = clampR(toY(match.star.y), y + 14, y + MINIMAP_H - 12);
      drawGlow(c, toX(match.star.x), sy, 24 * pulse, '#45d2ff', 0.7);
      drawImage(c, sprites.flame[0], toX(match.star.x) - 13 * pulse, sy - 13.5 * pulse, 26 * pulse, 27 * pulse);
    } else if (match.state === 'playing') {
      c.font = '800 20px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillStyle = '#7dd7ff';
      c.fillText(`${Math.ceil(match.star ? match.star.respawnTimer : 0)}s`, VW / 2, y + 30);
    }
    match.players.forEach((p, i) => {
      const x = toX(center(p).x);
      const py = clampR(toY(center(p).y), y + 13, y + MINIMAP_H - 11);
      c.fillStyle = i === 0 ? '#3ec6ff' : '#e63946';
      c.beginPath(); c.arc(x, py, 9.5, 0, TAU); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 2.2; c.stroke();
      c.fillStyle = '#fff';
      c.font = '800 12px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText(i === 0 ? '1' : '2', x, py + 4);
      if (center(p).y < 0) { // height label while in the upper area
        c.font = '800 11px system-ui, sans-serif';
        c.fillStyle = '#bdeaff';
        c.fillText(`${Math.ceil(-center(p).y / TILE)}▲`, x, py - 13);
      }
      const slotX = i === 0 ? 18 : VW - 18 - 52;
      if (p.storedItem) drawGlow(c, slotX + 26, y + 36, 38, '#ffd83d', 0.4 + Math.sin(t * 4) * 0.12);
      c.fillStyle = 'rgba(255,255,255,.08)';
      c.beginPath(); c.roundRect(slotX, y + 10, 52, 52, 9); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.6)';
      c.lineWidth = 2;
      c.stroke();
      if (p.storedItem && sprites.items[p.storedItem]) {
        drawImage(c, sprites.items[p.storedItem], slotX + 7, y + 16, 38, 34);
      }
      c.fillStyle = '#fff';
      c.font = '700 15px system-ui, sans-serif';
      c.textAlign = i === 0 ? 'left' : 'right';
      c.fillText(`${charLabel(p.character)}: ${p.score}/${match.options.starsToWin}`, i === 0 ? 80 : VW - 80, y + 34);
      c.fillStyle = 'rgba(255,255,255,.75)';
      c.font = '600 13px system-ui, sans-serif';
      c.fillText(charName(p.character), i === 0 ? 80 : VW - 80, y + 54);
    });
  }

  function drawOverlays(c, match) {
    const t = match.elapsed || 0;
    c.textAlign = 'center';
    if (match.state === 'countdown') {
      const n = Math.ceil(match.countdown);
      const frac = match.countdown - Math.floor(match.countdown);
      const pop = match.countdown > 3 ? 1 : 1 + frac * 0.24;
      c.save();
      c.translate(VW / 2, 320);
      c.scale(pop, pop);
      c.font = '900 110px system-ui, sans-serif';
      c.lineWidth = 10; c.strokeStyle = 'rgba(0,0,0,.5)';
      const text = match.countdown > 3 ? 'Bereit?' : String(Math.max(1, n));
      c.strokeText(text, 0, 0);
      c.fillStyle = '#fff';
      c.fillText(text, 0, 0);
      c.restore();
    } else if (match.state === 'roundEnd' || match.state === 'matchEnd') {
      const winner = match.state === 'matchEnd' ? match.matchWinner : match.roundWinner;
      if (winner) {
        c.fillStyle = 'rgba(8,12,22,.45)';
        c.fillRect(0, 0, VW, VH);
        // Rotating celebration rays + confetti.
        c.save();
        c.translate(VW / 2, 250);
        c.rotate(t * 0.35);
        c.fillStyle = 'rgba(255,232,150,.16)';
        for (let i = 0; i < 12; i++) {
          c.rotate(TAU / 12);
          c.beginPath(); c.moveTo(0, 0); c.lineTo(430, -26); c.lineTo(430, 26); c.closePath(); c.fill();
        }
        c.restore();
        const confCols = ['#ff6b9d', '#ffd83d', '#45d2ff', '#51cf66', '#9775fa', '#ffa53e'];
        for (let i = 0; i < 70; i++) {
          const cx = hash01(i, 601) * VW + Math.sin(t * 2 + i) * 16;
          const cy = mod(hash01(i, 602) * VH + t * (46 + hash01(i, 603) * 60), VH);
          c.save();
          c.translate(cx, cy); c.rotate(t * 3 + i * 1.7);
          c.fillStyle = confCols[i % confCols.length];
          c.fillRect(-5, -2.6, 10, 5.2);
          c.restore();
        }
        drawFlame(c, match, VW / 2, 250, 110);
        c.font = '900 64px system-ui, sans-serif';
        c.lineWidth = 8; c.strokeStyle = 'rgba(0,0,0,.55)';
        const text = match.state === 'matchEnd'
          ? `${charName(winner.character)} gewinnt das Match!`
          : `${charName(winner.character)} gewinnt die Runde!`;
        c.strokeText(text, VW / 2, 420);
        c.fillStyle = '#fff';
        c.fillText(text, VW / 2, 420);
      }
    }
  }

  function drawScene(c, match) {
    const theme = themeOf(match);
    const mood = moodOf(theme);
    const strips = stripsFor(theme, theme.deco, mood);
    c.clearRect(0, 0, VW, VH);
    if (match.options && match.options.mode === 'local') {
      const sc = (VH / 720) * 0.72;
      drawViewport(c, match, theme, mood, strips, 0, 0, 0, VW / 2, VH, sc);
      drawViewport(c, match, theme, mood, strips, 1, VW / 2, 0, VW / 2, VH, sc);
      c.fillStyle = 'rgba(255,255,255,.85)';
      c.fillRect(VW / 2 - 2, 0, 4, VH);
    } else {
      drawViewport(c, match, theme, mood, strips, 0, 0, 0, VW, VH, VH / 720);
    }
    drawMinimap(c, match, theme);
    drawOverlays(c, match);
  }

  return {
    setViewport(w, h) {
      VW = Math.max(320, Math.round(w)); VH = Math.max(320, Math.round(h));
      canvas.width = VW; canvas.height = VH;
      vignette.width = VW; vignette.height = VH;
      const g = vignette.getContext('2d');
      const grad = g.createRadialGradient(VW / 2, VH / 2, VH * 0.42, VW / 2, VH / 2, VH * 0.95);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(5,8,20,.42)');
      g.fillStyle = grad; g.fillRect(0, 0, VW, VH);
      lightMask.width = VW; lightMask.height = VH;
    },
    viewport() { return { w: VW, h: VH }; },
    setBackdropEnabled(on) { backdropEnabled = !!on; },
    draw(match) {
      if (!match || !match.course || !match.players || !match.players.length) return;
      drawScene(ctx, match);
      // V8: blurred backdrop ONLY while designing the control layout.
      if (backdropEnabled && backdropCanvas && (backdropTick++ % 3 === 0)) {
        const b = backdropCanvas.getContext('2d');
        b.save();
        b.scale(backdropCanvas.width / VW, backdropCanvas.height / VH);
        drawScene(b, match);
        b.restore();
      }
    }
  };
}
