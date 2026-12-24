// Renderer V15 style: detailreiche farbintensive Pixel-Art (eigene
// Art, zwei Referenzen interpretiert): helle Maps ueppig-natuerlich
// mit Baeumen/Baumhaeusern/See+Steg/Bergen, duestere Maps Neon-
// Daemmerung mit dunklen Wolkenbaendern + Skyline-Tiefe; crisp
// Cluster-Bake statt Smooth-Painted. Siehe STYLE_V15 / paintSky /
// pxTreehouse / pxLake / pxFarSilhouette. Camera: V12 (Teil C), see
// computeCamera below): player locked to the viewport centre (hard lag
// clamp, so falling can never leave the focus), manual lookLeft/
// lookRight lookahead, user zoom 1.0-1.6 (default 1.25, HUD unzoomed),
// 2P local split-screen, 3-4P shared camera with dynamic zoom-out.
// Based on V9 (Paket B): seamless parallax strips (see stripsFor),
// richer baked backgrounds, fragile destructible blocks with crack
// stages. Based on V7: portals instead of pipes (portal pedestal solids with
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
import { VIEW_W, VIEW_H, MINIMAP_H, TILE, PLAYER_NAMES, COLLECTIBLE_LABELS, COLLECTION_SPRITES, CHARACTERS as CHAR_DEFS } from './config.js';
import * as configModule from './config.js';
import { PALETTES, CHARACTERS, FLAME, TILES, ENEMIES, ITEM_ICONS, PAINT_PROFILES } from './pixelart.js';
import { center, terrainHeightAt, wrappedDx, rouletteItemAt } from './game.js';
// Namespace import so PLAYER_COLORS / PLAYER_LABELS are picked up
// defensively if/when game.js exports them (V11 4P), without a hard
// dependency on them existing yet.
import * as gameModule from './game.js';
import { createModel3DRenderer } from './model3d.js';

// V16: Alle 16 Charaktere im von Leon bestaetigten Stil (Mori-Referenz:
// 144x176 echte Pixel, 48 Farben, minimalistische Pixel-Art,
// realistische Koerpermasse). Transparente Cutouts in assets/sprites-v16/,
// Portraets in assets/portraits/. Lazy geladen, Fallback = alte Sprites.
export const V16_CHARACTER_IDS = ['leon','mori','eduard','astronaut','ninja','cowboy','waldlaeuferin','piratin','ritter','roboter','magierin','samurai','wikingerin','detektiv','rennfahrerin','cyberpunk'];
const _v16Sprites = {};
export function v16Sprite(id) {
  if (!V16_CHARACTER_IDS.includes(id) || typeof Image === 'undefined') return null;
  if (!_v16Sprites[id]) {
    const img = new Image();
    img._v16 = true;
    img.src = `assets/sprites-v16/${id}.png`;
    _v16Sprites[id] = img;
  }
  const img = _v16Sprites[id];
  return img.complete && img.naturalWidth > 0 ? img : null;
}


// V18 Ordentliches Rigging (tools/rig-v18.py + tools/meshwarp.c):
// Die Modelle bleiben EIN zusammenhaengendes Mesh mit Skelett,
// weichen Skinning-Gewichten und Dual-Quaternion-Deformation --
// Beine/Arme biegen sich kontinuierlich, nichts wird zerrissen.
// Animationen sind mit Easing interpoliert (Zwischenframes:
// Lauf x8, Quick/Heavy x7, Idle/Sieg x4, Klettern/Schwimmen x6),
// dazu Laufzeit-Crossfade bei Animationswechsel (keine Spruenge).
export const RIG_ANIMS = { idle: 4, run: 8, jump: 1, fall: 1, crouch: 1,
  punch1: 7, punch2: 7, punch3: 7, up: 7, down: 7, charge: 1, special: 7,
  airpunch: 7, airup: 7, airdown: 7, shield: 1, parry: 1,
  hurt: 1, ko: 1, win: 4, climb: 6, swim: 6, pound: 1, skid: 1,
  wall: 1, land: 1, push: 1, back: 1, side: 1 };
export const RIG_FRAMES = Object.entries(RIG_ANIMS).flatMap(([n, c]) =>
  c > 1 ? Array.from({ length: c }, (_, i) => n + i) : [n]);
export const RIG_FRAME_W = 176, RIG_FRAME_H = 208, RIG_COLS = 8, RIG_ANCHOR_Y = 196;
// V18 Smash-Kamera: seitliche Kamera, leicht erhoeht (Pitch 8 Grad),
// Charaktere als 3D-Modelle 28 Grad zur Kamera gedreht (3/4-Ansicht,
// tools/model3d-v18.py). Welt bekommt dieselbe Perspektive: Terrain
// und Plattformen werden nach hinten-oben extrudiert (Tiefenvektor),
// Hintergrund-Ebenen staerker gestaffelt. Hitboxen bleiben 2D/fair,
// nur die Darstellung bekommt Tiefe.
export const SMASH_CAM = { yawDeg: 20, pitchDeg: 9, depthX: 46, depthY: -30 };
const _rigSheets = {};
export function rigSheet(id) {
  if (!V16_CHARACTER_IDS.includes(id) || typeof Image === 'undefined') return null;
  if (!_rigSheets[id]) {
    const img = new Image();
    img._rig = true;
    img.src = `assets/rig-v18/${id}.png`;
    _rigSheets[id] = img;
  }
  const img = _rigSheets[id];
  return img.complete && img.naturalWidth > 0 ? img : null;
}
export function rigFrameIndex(animName, combat, t = 0, p = {}) {
  const F = n => RIG_FRAMES.indexOf(n);
  if (combat) {
    const ph = combat.phase || 0;
    switch (combat.pose) {
      case 'punch1': case 'punch2': case 'punch3': case 'up': case 'down': case 'special': {
        // 7 easing-interpolierte Frames: Antizipation langsam,
        // Schlag schnell, Recovery ausklingen (Phase linear lesen).
        let base = combat.pose;
        if (p.grounded === false) {
          if (base.startsWith('punch')) base = 'airpunch';
          else if (base === 'up') base = 'airup';
          else if (base === 'down') base = 'airdown';
        }
        return F(base + Math.min(6, Math.floor(ph * 7)));
      }
      case 'win': return F('win' + (Math.floor(t * 3.2 + (p.index || 0)) % 4));
      case 'guard': break;
      default: if (RIG_FRAMES.includes(combat.pose)) return F(combat.pose);
    }
  }
  switch (animName) {
    case 'walk': case 'run': {
      const rate = animName === 'run' ? 13 : 9;
      return F('run' + (Math.floor(t * rate + (p.index || 0) * 2) % 8));
    }
    case 'jump': case 'apex': case 'spin': return F('jump');
    case 'fall': return F('fall');
    case 'crouch': case 'sneak': return F('crouch');
    case 'climb': return F('back'); // Klettern: Rueckseite zur Kamera
    case 'swim': return F('swim' + (Math.floor(t * 5 + (p.index || 0)) % 6));
    case 'pound': case 'poundHover': return F('pound');
    case 'skid': return F('skid');
    case 'wall': return F('wall');
    case 'land': return F('land');
    case 'push': case 'pickup': return F('push');
    case 'drink': return F('charge');
    case 'stun': case 'hurt': return F('hurt');
    case 'win': return F('win' + (Math.floor(t * 3.2 + (p.index || 0)) % 4));
    default: return F('idle' + (Math.floor(t * 2.6 + (p.index || 0)) % 4));
  }
}

const clampR = (v, min, max) => Math.max(min, Math.min(max, v));
const TAU = Math.PI * 2;
// Deterministic 0..1 hash for particles/speckles (no allocation, stable).
const hash01 = (i, seed = 0) => {
  let h = (i * 2654435761 + seed * 40503) >>> 0;
  h ^= h >> 13; h = (h * 1274126177) >>> 0; h ^= h >> 16;
  return (h >>> 0) / 4294967296;
};
const mod = (a, n) => ((a % n) + n) % n;

// --- V11 camera (pure logic, unit-tested in tests/v11-camera.mjs) ------
// Decision 3-4P: ONE shared camera for the whole screen instead of a
// 3/4-way split. Split viewports would shrink each view to a quarter
// (unreadable on a phone, and 4x the draw cost); a shared camera draws
// the world once and zooms out dynamically (down to SHARED_ZOOM_MIN)
// so every living player stays in frame. Centre = centroid
// (Schwerpunkt) of the living players; the fit zoom is computed from
// the farthest player edge relative to that centroid, so centroid
// centring and "everyone visible" hold at the same time. If even
// 0.55x cannot fit everyone (players at opposite ends of a wrap map),
// the zoom stays capped at 0.55x and edge indicators + minimap point
// to the off-screen players.
//
// Centre rule (1P / 2P split): the camera centre target IS the player
// centre (no positional deadzone, no auto lookahead from facing/vx).
// Smoothing is a fast exponential approach (kY=38/s, kX=26/s) plus a
// hard lag clamp (34px vertical, 56px horizontal): however fast the
// player falls (maxFall 985, ground pound 1210 px/s), the rendered
// player centre can never be more than 34 world px from the viewport
// centre, so falling out of the focus is impossible by construction.
// The only exception is the map boundary: the camera centre is
// clamped to the course's vertical extent [top, bottom] (the view may
// overshoot it - necessary at zoom > 1, otherwise a player standing
// on the ground could not be centred at all; the overshoot below the
// course is filled as dark earth in drawViewport). Horizontally the
// course wraps, so there is no boundary, only wrap-aware deltas.
//
// Manual lookahead, 4 directions (V11 Teil F; lookLeft/lookRight/
// lookUp/lookDown booleans or numeric lookX/lookY in -1..1 from
// controls.js, consumed here; lookY +1 = down, -1 = up, world
// coordinates): while held, the camera centre shifts by up to
// LOOK_OFFSET px in that direction, blended smoothly in and out
// (stepLookOffset, same rate both axes). Dominant axis: if both axes
// arrive together (controls should already filter this), only the
// stronger one applies, the other is forced to 0 (tie -> horizontal,
// the legacy axis). Offset limits so the character can NEVER leave
// the gameplay area: the applied offset is capped at LOOK_SAFE_FRAC
// (34%) of the visible world width/height, so the player centre
// always stays inside the middle 68% of the frame (>= 16% of the
// view to every edge) at any zoom / viewport shape, and a final
// safety clamp after smoothing enforces the same bound even while
// the camera is still lagging behind a moving player. (The vertical
// map boundary still wins over lookDown at the course bottom.)
//
// Shared 3-4P camera decision: look is NOT ignored, but only the
// first living player's look (P1 in practice; one camera cannot
// follow four look directions without fighting) and only moderatly:
// capped at SHARED_LOOK_MAX px and further clamped to the slack that
// keeps EVERY living player at least SHARED_LOOK_MARGIN_PX screen px
// inside the frame. Spread-out groups therefore get little or no
// look shift instead of losing a player off-screen; clustered
// groups get a gentle peek. A final all-visible clamp after
// smoothing enforces the margin whenever the fit makes it possible.
export const ZOOM_MIN = 1.0;
export const ZOOM_MAX = 1.6;
export const ZOOM_DEFAULT = 1.25;
export const SHARED_ZOOM_MIN = 0.55;
export const LOOK_OFFSET = 260;
export const LOOK_OFFSET_Y = LOOK_OFFSET;
export const LOOK_SAFE_FRAC = 0.34;
export const SHARED_LOOK_MAX = 120;
export const SHARED_LOOK_MARGIN_PX = 32;
export const FALLBACK_PLAYER_COLORS = ['#3ec6ff', '#ff6b7a', '#ffd83d', '#b388ff'];
export const FALLBACK_PLAYER_LABELS = ['P1', 'P2', 'P3', 'P4'];

// V12.1 face-to-face layout (pure, unit-tested): horizontal split,
// P2 top half rotated 180°, P1 bottom half normal.
export function faceToFaceLayout(vw, vh) {
  const half = Math.floor(vh / 2);
  return {
    p2: { x: 0, y: 0, w: vw, h: half, rotation: Math.PI },
    p1: { x: 0, y: half, w: vw, h: vh - half, rotation: 0 },
    dividerY: half,
    baseScale: Math.max(vw / 1280, half / 720) * 0.72
  };
}
export function clampZoom(z, fallback = ZOOM_DEFAULT) {
  const v = Number(z);
  return Number.isFinite(v) ? clampR(v, ZOOM_MIN, ZOOM_MAX) : fallback;
}

// Player colour/label: match options first, then PLAYER_COLORS /
// PLAYER_LABELS from game.js or config.js if they exist, then the
// local fallback palette (P1/P2 match the pre-V11 minimap colours).
export function playerColor(index, match = null) {
  const i = Math.max(0, Math.floor(index) || 0);
  const c = (match && match.players && match.players[i] && match.players[i].color) ||
    (match && match.options && match.options.playerColors && match.options.playerColors[i]) ||
    (match && match.playerColors && match.playerColors[i]) ||
    (gameModule.PLAYER_COLORS && gameModule.PLAYER_COLORS[i]) ||
    (configModule.PLAYER_COLORS && configModule.PLAYER_COLORS[i]) ||
    FALLBACK_PLAYER_COLORS[i % FALLBACK_PLAYER_COLORS.length];
  return (typeof c === 'string' && c) ? c : FALLBACK_PLAYER_COLORS[i % FALLBACK_PLAYER_COLORS.length];
}
export function playerLabel(index, match = null) {
  const i = Math.max(0, Math.floor(index) || 0);
  const l = (match && match.players && match.players[i] && match.players[i].label) ||
    (match && match.options && match.options.playerLabels && match.options.playerLabels[i]) ||
    (match && match.playerLabels && match.playerLabels[i]) ||
    (gameModule.PLAYER_LABELS && gameModule.PLAYER_LABELS[i]) ||
    (configModule.PLAYER_LABELS && configModule.PLAYER_LABELS[i]) ||
    FALLBACK_PLAYER_LABELS[i % FALLBACK_PLAYER_LABELS.length];
  return (typeof l === 'string' && l) ? l : FALLBACK_PLAYER_LABELS[i % FALLBACK_PLAYER_LABELS.length];
}

// Eliminated players (explicit flags from the 4P simulation, or lives
// exhausted) drop out of the shared-camera centroid and are greyed in
// HUD/minimap. Defensive: unknown shapes count as alive.
export function isPlayerAlive(p) {
  if (!p) return false;
  if (p.alive === false || p.eliminated || p.out || p.dead) return false;
  if (p.state === 'dead' || p.state === 'eliminated' || p.state === 'out') return false;
  if (Number.isFinite(p.lives) && p.lives <= 0) return false;
  return true;
}
export function playerScore(p) {
  if (!p) return 0;
  const v = p.score != null ? p.score : (p.sprites != null ? p.sprites : p.stars);
  return Number.isFinite(v) ? v : 0;
}

// V13.2 (Leon): Cooldown-Anzeige. Reine Logik (unit-getestet):
// Signatur, Schild/Schubs, Item/Ladungen, Charge. frac 0..1 =
// bereit-Anteil, ready = sofort nutzbar.
export const SIGNATURE_ICONS = {
  chain: '⛓', nuke: '☢', dumbbell: '🏋', grenade: '💣', shuriken: '✴',
  lasso: '🪢', leafarrow: '🍃', cannon: '💥', shield: '🛡', core: '🔮',
  frost: '❄', katana: '⚔', axe: '🪓', smoke: '💨', turbo: '⚡', hack: '💻'
};
export function cooldownState(p) {
  if (!p) return [];
  const cds = configModule.SIGNATURE_COOLDOWNS || {};
  const sig = (configModule.SIGNATURE_ITEMS || {})[p.character] || null;
  const out = [];
  // Signatur (Mori: Nuke-CD; Eduard: Form-CD schlaegt Hantel-CD).
  let sigRem = Math.max(0, p.signatureCooldown || 0);
  let sigMax = cds[sig] || 1;
  let sigLabel = 'Heavy';
  if (p.character === 'mori') { sigRem = Math.max(sigRem, p.nukeCooldown || 0); sigMax = 4; sigLabel = 'Nuke'; }
  if (p.character === 'eduard' && (p.eduardFormCooldown || 0) > 0) {
    sigRem = p.eduardFormCooldown;
    const forms = configModule.EDUARD_FORMS || [];
    sigMax = (forms[p.eduardFormPeak || 3] || {}).cooldown || 6;
    sigLabel = 'Pump-Form';
  }
  out.push({ key: 'signature', label: sigLabel, icon: SIGNATURE_ICONS[sig] || '★',
    remaining: sigRem, max: Math.max(sigMax, sigRem, 0.01),
    frac: sigRem <= 0 ? 1 : clampR(1 - sigRem / Math.max(sigMax, sigRem), 0, 1),
    ready: sigRem <= 0 });
  // Schild/Ausweichen (Dodge-Cooldown 0.9s).
  const pushRem = Math.max(0, p.dodgeCooldown || 0);
  out.push({ key: 'shield', label: 'Schild/Ausweichen', icon: '🛡',
    remaining: pushRem, max: 0.9,
    frac: pushRem <= 0 ? 1 : clampR(1 - pushRem / 0.9, 0, 1),
    ready: pushRem <= 0 });
  // Item: gespeichert = bereit, Ninja-Stern-Ladungen, Gleiter-Energie.
  if (p.ability === 'shuriken' && (p.ammo || 0) > 0) {
    out.push({ key: 'item', label: 'Ninja-Sterne', icon: '✴', count: p.ammo,
      remaining: 0, max: 6, frac: clampR(p.ammo / 6, 0, 1), ready: true });
  } else if (p.ability === 'glider') {
    const en = clampR((p.gliderEnergy ?? 100) / 100, 0, 1);
    out.push({ key: 'item', label: 'Gleiter', icon: '🪽',
      remaining: 0, max: 100, frac: en, ready: en > 0.05 });
  } else if (p.storedItem) {
    out.push({ key: 'item', label: 'Item', icon: '🎁', item: p.storedItem,
      remaining: 0, max: 1, frac: 1, ready: true });
  }
  // Charge laeuft gerade (Halten): Fuellstand statt Cooldown.
  if ((p.chargeLevel || 0) > 0.02 || (p.eduardCharge || 0) > 0.02) {
    const frac = p.character === 'eduard' && (p.eduardCharge || 0) > 0
      ? clampR(p.eduardCharge / 2.1, 0, 1) : clampR(p.chargeLevel || 0, 0, 1);
    out.push({ key: 'charge', label: 'Charge', icon: '🔥',
      remaining: 0, max: 1, frac, ready: frac >= 1, charging: true });
  }
  return out;
}

const playerCenterOf = p => ({
  x: Number.isFinite(p.cx) ? p.cx : (Number.isFinite(p.centerX) ? p.centerX : (p.x || 0) + (p.w || 44) / 2),
  y: Number.isFinite(p.cy) ? p.cy : (Number.isFinite(p.centerY) ? p.centerY : (p.y || 0) + (p.h || 56) / 2)
});
const wrapDelta = (dx, width) => {
  if (!width) return dx;
  dx = mod(dx, width);
  return dx > width / 2 ? dx - width : dx;
};
// Dominant axis: larger magnitude wins, the other axis is forced to
// 0 (tie -> horizontal). Inputs are clamped to -1..1 first.
export function dominantLookVector(x, y) {
  const lx = Number.isFinite(x) ? clampR(x, -1, 1) : 0;
  const ly = Number.isFinite(y) ? clampR(y, -1, 1) : 0;
  return Math.abs(lx) >= Math.abs(ly) ? { x: lx, y: 0 } : { x: 0, y: ly };
}
// look input -> {x, y} in -1..1 (y +1 = down). Backward compatible:
// a bare number is the legacy horizontal direction; objects may use
// lookLeft/lookRight/lookUp/lookDown booleans (controls.js), the
// left/right/up/down aliases, numeric lookX/lookY, or the legacy
// numeric lookDir/dir (horizontal). Top-level opts.lookX/lookY
// override the matching axis of opts.look. Dominance is applied.
function lookVector(look, opts = {}) {
  let x = 0, y = 0;
  if (typeof look === 'number') {
    x = Number.isFinite(look) ? look : 0;
  } else if (look && typeof look === 'object') {
    if (Number.isFinite(look.lookX)) x = look.lookX;
    else if (Number.isFinite(look.lookDirX)) x = look.lookDirX;
    else if (Number.isFinite(look.lookDir)) x = look.lookDir;
    else if (Number.isFinite(look.dir)) x = look.dir;
    else x = ((look.lookRight || look.right) ? 1 : 0) - ((look.lookLeft || look.left) ? 1 : 0);
    if (Number.isFinite(look.lookY)) y = look.lookY;
    else if (Number.isFinite(look.lookDirY)) y = look.lookDirY;
    else y = ((look.lookDown || look.down) ? 1 : 0) - ((look.lookUp || look.up) ? 1 : 0);
  }
  if (Number.isFinite(opts.lookX)) x = opts.lookX;
  if (Number.isFinite(opts.lookY)) y = opts.lookY;
  return dominantLookVector(x, y);
}
// Smooth lookahead blend: exponential approach to dir*maxOffset
// (k=6.5/s, ~95% in 0.45s), same rate in and out, both axes.
export function stepLookOffset(current, dir, dt, maxOffset = LOOK_OFFSET) {
  const max = Number.isFinite(maxOffset) && maxOffset > 0 ? maxOffset : LOOK_OFFSET;
  const target = clampR(Number(dir) || 0, -1, 1) * max;
  const cur = Number.isFinite(current) ? current : 0;
  if (!(dt > 0)) return cur;
  const next = cur + (target - cur) * (1 - Math.exp(-6.5 * Math.min(dt, 0.05)));
  return Math.abs(target - next) < 0.5 ? target : next;
}
// Spawn protection (defensive; fields may not exist yet): active
// while p.spawnProtectTimer > 0 or p.spawnProtectBlink is truthy
// (boolean, or a positive number). blinkOn is the ~8Hz blink phase
// (never fully invisible: the sprite only dips to alpha 0.5, and a
// shield ring is drawn around it in drawPlayer).
export function spawnProtectionState(p, t = 0) {
  if (!p) return { active: false, blinkOn: false, alpha: 1 };
  const timer = Number.isFinite(p.spawnProtectTimer) ? p.spawnProtectTimer
    : (Number.isFinite(p.spawnProtectionTimer) ? p.spawnProtectionTimer : 0);
  const blink = p.spawnProtectBlink != null ? p.spawnProtectBlink : p.spawnProtectionBlink;
  const active = timer > 0 || blink === true || (Number.isFinite(blink) && blink > 0);
  if (!active) return { active: false, blinkOn: false, alpha: 1 };
  const phase = Number.isFinite(blink) && blink > 0 && timer <= 0 ? blink : (Number.isFinite(t) ? t : 0);
  const blinkOn = Math.floor(phase * 8) % 2 === 0;
  return { active: true, blinkOn, alpha: blinkOn ? 0.5 : 1 };
}

// Pure camera computation. players = focus set (1 player for
// single/split viewports, all players for the shared camera; shared
// defaults to players.length > 1). view = {w, h, baseScale} in
// renderer px (baseScale defaults to h/720, split-screen passes its
// 0.72 factor). zoom = user zoom (clamped 1.0-1.6; the shared camera
// may fit below it down to 0.55). look = 4-direction look input
// (booleans or lookX/lookY -1..1, dominant axis wins; top-level
// lookX/lookY also accepted); lookOffsetPx / lookOffsetYPx override
// with pre-blended offsets (dominance applied to those too).
// bounds = {width (wrap), top, bottom} or {width, heightPx}.
// prev + dt enable smoothing (prev = previous computeCamera result);
// without prev the camera snaps to the target. Returns top-left
// {x, y} plus centre, effective zoom/scale, visible world size and
// the look state (lookOffset/appliedLook = legacy horizontal,
// lookOffsetX/Y + appliedLookX/Y + dominant lookX/lookY).
// V55 Foto-Modus im Spiel: freie Kamera ueber der pausierten Map.
// x/y = Welt-Mittelpunkt, zoom 0.35 (ganze Map) .. 2.6 (nah dran).
export const PHOTO_CAM_V55={zoomMin:.35,zoomMax:2.6,zoomDefault:1};
// V64: Ingame-Foto-Orbit (Yaw/Pitch/Roll) als Kugel-Kamera-Winkel;
// 1 Finger X/Y, 2 Finger Orbit alle Achsen, Pinch Zoom.
export const PHOTO_ORBIT_V64={oneFinger:'move-xy',twoFinger:'orbit-sphere-all-axes',pinch:'zoom',twist:'roll'};
// V67 (Leon): Orbit im Spiel wie im Menue-Foto um den Character
// (Modell dreht um Figuren-Mittelpunkt), keine Welt-Scherung mehr.
export const PHOTO_ORBIT_V67={aroundCharacter:true,sameAsMenuPhoto:true,worldShear:false};
// V68 (Leon): Hintergruende behalten Position + Skalierung, Kulisse
// steht rundum (auch hinter der Kamera / auf der anderen Seite),
// Seiten werden mit denselben Assets/Hintergruenden ueberbrueckt.
// Die Kulisse ist ein Panorama: eine volle Drehung (Yaw 2*PI) =
// exakt eine Strip-Periode (STRIP_W), halbe Drehung = andere Seite.
// Nur Translation (kein Skalieren/Scheren), Shift modulo Periode,
// alle Layer/Props haben Periode STRIP_W (Spacing teilt STRIP_W,
// Hash modulo) -> nahtloses Loopen, kein Flackern/Springen.
export const PHOTO_BG_V68={style:'panorama-kulisse-rundum-v68',around:true,
  behindCamera:true,sidesBridged:true,keepPosition:true,keepScale:true,
  period:1536,fullTurnPeriods:1,halfTurnOppositeSide:true,
  noFlicker:true,bothPhotoModes:true};
export function photoBackdropShift(yaw=0,pitch=0){
  const raw=-(yaw||0)/(Math.PI*2)*1536; // Kamera dreht rechts, Kulisse links
  const x=raw-Math.round(raw/1536)*1536; // (-768, 768]
  const p=Math.max(-1.35,Math.min(1.35,pitch||0));
  return {x:x===0?0:x,y:p*120,period:1536};
}
export function photoCameraView(cam,VW,VH){
  const zoom=Math.max(PHOTO_CAM_V55.zoomMin,Math.min(PHOTO_CAM_V55.zoomMax,cam?.zoom||1));
  const scale=(VH/720)*zoom, viewW=VW/scale, viewH=VH/scale;
  return {x:(cam?.x||0)-viewW/2,y:(cam?.y||0)-viewH/2,viewW,viewH,scale,centerX:cam?.x||0,centerY:cam?.y||0,zoom};
}
export function computeCamera(opts = {}) {
  const view = opts.view || {};
  const vw = Math.max(1, view.w || view.width || VIEW_W);
  const vh = Math.max(1, view.h || view.height || VIEW_H);
  const baseScale = view.baseScale > 0 ? view.baseScale : vh / VIEW_H;
  const all = (opts.players || []).filter(Boolean);
  const focus = (opts.focus != null && all[opts.focus]) ? [all[opts.focus]] : all;
  const alive = focus.filter(isPlayerAlive);
  const targets = alive.length ? alive : focus;
  const shared = opts.shared != null ? !!opts.shared : targets.length > 1;
  const userZoom = clampZoom(opts.zoom);
  const bounds = opts.bounds || {};
  const width = bounds.width > 0 ? bounds.width : 0;
  const bottom = Number.isFinite(bounds.bottom) ? bounds.bottom
    : (Number.isFinite(bounds.heightPx) ? VIEW_H : Infinity);
  const top = Number.isFinite(bounds.top) ? bounds.top
    : (Number.isFinite(bounds.heightPx) ? VIEW_H - bounds.heightPx : -Infinity);

  const prev = (opts.prev && Number.isFinite(opts.prev.centerX) && Number.isFinite(opts.prev.centerY))
    ? opts.prev : null;
  const dt = Number.isFinite(opts.dt) ? clampR(opts.dt, 0, 0.05) : 0;

  // Centroid of the living focus players, x unwrapped around the
  // previous camera centre (continuity when a group spreads wider
  // than half the course) or the first player, so a group straddling
  // the wrap seam stays together instead of averaging across the map.
  let cx = 0, cy = 0;
  const pts = [];
  if (targets.length) {
    const refX = prev ? prev.centerX : playerCenterOf(targets[0]).x;
    for (const p of targets) {
      const c = playerCenterOf(p);
      const x = width ? refX + wrapDelta(c.x - refX, width) : c.x;
      pts.push({ x, y: c.y, hw: (p.w || 44) / 2, hh: (p.h || 56) / 2 });
      cx += x; cy += c.y;
    }
    cx /= targets.length; cy /= targets.length;
  }

  // Shared camera: fit zoom from the farthest player edge (relative
  // to the centroid), capped at the user zoom above and 0.55 below.
  let fitZoom = userZoom;
  if (shared && pts.length > 1) {
    const margin = Number.isFinite(opts.margin) ? opts.margin : 72;
    let halfW = 0, halfH = 0;
    for (const pt of pts) {
      halfW = Math.max(halfW, Math.abs(pt.x - cx) + pt.hw);
      halfH = Math.max(halfH, Math.abs(pt.y - cy) + pt.hh);
    }
    if (halfW > 0) fitZoom = Math.min(fitZoom, Math.max(1, vw / 2 - margin) / (baseScale * halfW));
    if (halfH > 0) fitZoom = Math.min(fitZoom, Math.max(1, vh / 2 - margin) / (baseScale * halfH));
    fitZoom = clampR(fitZoom, SHARED_ZOOM_MIN, userZoom);
  }

  // Zoom smoothing: out faster than in, and never more than 6% above
  // the fit zoom, so spreading players cannot leave the frame while
  // the zoom is still catching up.
  let zoom = fitZoom;
  if (prev && dt > 0 && Number.isFinite(prev.zoom)) {
    const k = 1 - Math.exp(-(fitZoom < prev.zoom ? 14 : 9) * dt);
    zoom = prev.zoom + (fitZoom - prev.zoom) * k;
    if (shared && fitZoom < zoom) zoom = Math.min(zoom, Math.max(fitZoom, SHARED_ZOOM_MIN) * 1.06);
    zoom = clampR(zoom, shared ? SHARED_ZOOM_MIN : ZOOM_MIN, ZOOM_MAX);
  }
  const scale = baseScale * zoom;
  const viewW = vw / scale, viewH = vh / scale;

  // Manual lookahead, 4 directions, blended in/out on both axes.
  // Shared camera: moderate cap (see header); single/split: full
  // LOOK_OFFSET target, then the safe-frac cap below.
  const look = lookVector(opts.look, opts);
  const lookMax = shared ? SHARED_LOOK_MAX : LOOK_OFFSET;
  const prevLookX = prev ? (Number.isFinite(prev.lookOffsetX) ? prev.lookOffsetX : (prev.lookOffset || 0)) : 0;
  const prevLookY = prev ? (prev.lookOffsetY || 0) : 0;
  let lookOffsetX = 0, lookOffsetY = 0;
  const preX = Number.isFinite(opts.lookOffsetPx) ? opts.lookOffsetPx : null;
  const preY = Number.isFinite(opts.lookOffsetYPx) ? opts.lookOffsetYPx
    : (Number.isFinite(opts.lookOffsetY) ? opts.lookOffsetY : null);
  if (preX != null || preY != null) {
    // Pre-blended offsets: dominance on the offsets themselves, so a
    // diagonal can never be applied even by a direct caller.
    const dom = dominantLookVector(
      clampR(preX != null ? preX : prevLookX, -LOOK_OFFSET, LOOK_OFFSET) / LOOK_OFFSET,
      clampR(preY != null ? preY : prevLookY, -LOOK_OFFSET_Y, LOOK_OFFSET_Y) / LOOK_OFFSET_Y);
    lookOffsetX = dom.x * LOOK_OFFSET;
    lookOffsetY = dom.y * LOOK_OFFSET_Y;
  } else if (prev && dt > 0) {
    lookOffsetX = stepLookOffset(prevLookX, look.x, dt, lookMax);
    lookOffsetY = stepLookOffset(prevLookY, look.y, dt, shared ? SHARED_LOOK_MAX : LOOK_OFFSET_Y);
  } else if (prev) {
    lookOffsetX = prevLookX;
    lookOffsetY = prevLookY;
  } else {
    lookOffsetX = look.x * lookMax;
    lookOffsetY = look.y * (shared ? SHARED_LOOK_MAX : LOOK_OFFSET_Y);
  }
  const lookOffset = lookOffsetX; // legacy horizontal alias

  // Applied offset limits (the "never leaves the gameplay area"
  // guarantee). Single/split: at most LOOK_SAFE_FRAC of the visible
  // world size per axis -> player centre inside the middle 68%.
  // Shared: at most SHARED_LOOK_MAX, and only into the slack that
  // keeps every living player >= SHARED_LOOK_MARGIN_PX inside the
  // frame; no slack (or slack only against the look direction)
  // means no shift on that axis.
  let appliedLookX = 0, appliedLookY = 0;
  if (!shared) {
    appliedLookX = clampR(lookOffsetX, -viewW * LOOK_SAFE_FRAC, viewW * LOOK_SAFE_FRAC);
    appliedLookY = clampR(lookOffsetY, -viewH * LOOK_SAFE_FRAC, viewH * LOOK_SAFE_FRAC);
  } else if (pts.length) {
    const marginW = SHARED_LOOK_MARGIN_PX / scale;
    // Centre-shift interval (relative to centroid) in which every
    // player edge keeps the margin; intersected with the moderate
    // cap and the look direction's sign.
    const slackClamp = (desired, axis) => {
      if (!desired) return 0;
      let lo = -SHARED_LOOK_MAX, hi = SHARED_LOOK_MAX;
      for (const pt of pts) {
        const d = axis === 'x' ? pt.x - cx : pt.y - cy;
        const half = (axis === 'x' ? viewW : viewH) / 2 - marginW - (axis === 'x' ? pt.hw : pt.hh);
        lo = Math.max(lo, d - half);
        hi = Math.min(hi, d + half);
      }
      if (desired > 0) lo = Math.max(lo, 0); else hi = Math.min(hi, 0);
      return lo > hi ? 0 : clampR(desired, lo, hi);
    };
    appliedLookX = slackClamp(clampR(lookOffsetX, -SHARED_LOOK_MAX, SHARED_LOOK_MAX), 'x');
    appliedLookY = slackClamp(clampR(lookOffsetY, -SHARED_LOOK_MAX, SHARED_LOOK_MAX), 'y');
  }
  const appliedLook = appliedLookX; // legacy horizontal alias

  const targetX = cx + appliedLookX;
  const targetY = clampR(cy + appliedLookY, top, bottom);
  let centerX = targetX, centerY = targetY;
  if (prev && dt > 0) {
    const dx = width ? wrapDelta(targetX - prev.centerX, width) : targetX - prev.centerX;
    centerX = prev.centerX + dx * (1 - Math.exp(-26 * dt));
    centerY = prev.centerY + (targetY - prev.centerY) * (1 - Math.exp(-38 * dt));
    // Hard lag clamp: the centre guarantee. Teleports/respawns and
    // terminal-velocity falls alike end up within maxLag of target.
    const maxLagX = shared ? 72 : 56, maxLagY = shared ? 56 : 34;
    const lagX = width ? wrapDelta(targetX - centerX, width) : targetX - centerX;
    if (Math.abs(lagX) > maxLagX) centerX = targetX - Math.sign(lagX) * maxLagX;
    const lagY = targetY - centerY;
    if (Math.abs(lagY) > maxLagY) centerY = targetY - Math.sign(lagY) * maxLagY;
    centerY = clampR(centerY, top, bottom);
  }
  // Final safety clamp (after smoothing/lag): the rendered centre
  // may never sit farther than LOOK_SAFE_FRAC of the view from the
  // player (single/split), resp. outside the all-visible interval
  // (shared, when the fit makes one exist). This closes the gap
  // where look offset + camera lag could otherwise add up past the
  // safe bound while the player moves. Map bounds still win on Y.
  if (pts.length && !shared) {
    const dxC = width ? wrapDelta(centerX - cx, width) : centerX - cx;
    const capX = viewW * LOOK_SAFE_FRAC, capY = viewH * LOOK_SAFE_FRAC;
    if (Math.abs(dxC) > capX) centerX = cx + Math.sign(dxC) * capX;
    if (Math.abs(centerY - cy) > capY) centerY = cy + Math.sign(centerY - cy) * capY;
    centerY = clampR(centerY, top, bottom);
  } else if (pts.length && shared) {
    const marginW = SHARED_LOOK_MARGIN_PX / scale;
    let loX = -Infinity, hiX = Infinity, loY = -Infinity, hiY = Infinity;
    for (const pt of pts) {
      const halfX = viewW / 2 - marginW - pt.hw;
      const halfY = viewH / 2 - marginW - pt.hh;
      loX = Math.max(loX, pt.x - halfX); hiX = Math.min(hiX, pt.x + halfX);
      loY = Math.max(loY, pt.y - halfY); hiY = Math.min(hiY, pt.y + halfY);
    }
    if (loX <= hiX) {
      const unwrapped = cx + (width ? wrapDelta(centerX - cx, width) : centerX - cx);
      centerX = clampR(unwrapped, loX, hiX);
    }
    if (loY <= hiY) centerY = clampR(centerY, loY, hiY);
    centerY = clampR(centerY, top, bottom);
  }
  if (width) centerX = mod(centerX, width);
  return {
    x: centerX - viewW / 2, y: centerY - viewH / 2,
    centerX, centerY, zoom, userZoom, fitZoom, scale,
    viewW, viewH, lookOffset, appliedLook,
    lookOffsetX, lookOffsetY, appliedLookX, appliedLookY,
    lookX: look.x, lookY: look.y, shared,
    focusCount: targets.length
  };
}

// V9 destructible-block damage stage 0|1|2, defensive about which field
// the simulation supplies: s.crack (0..1 or stage int), s.crackStage,
// s.hp (+ s.maxHp/s.hpMax), or boolean s.cracked/s.damaged.
function brickStage(s) {
  if (!s) return 0;
  if (typeof s.crack === 'number' && Number.isFinite(s.crack)) {
    if (s.crack <= 0) return 0;
    return s.crack > 1 ? clampR(Math.round(s.crack), 0, 2) : (s.crack < 0.5 ? 1 : 2);
  }
  if (typeof s.crackStage === 'number' && Number.isFinite(s.crackStage)) {
    return clampR(Math.round(s.crackStage), 0, 2);
  }
  if (typeof s.hp === 'number' && Number.isFinite(s.hp)) {
    const max = s.maxHp || s.hpMax || 3;
    if (s.hp <= 0) return 2;
    const ratio = s.hp / Math.max(1, max);
    return ratio >= 0.99 ? 0 : (ratio > 0.4 ? 1 : 2);
  }
  return (s.cracked || s.damaged) ? 1 : 0;
}

// --- colour helpers (cached; only used while building strips/tints) ---
const _rgbCache = new Map();
function rgb(hex) {
  let v = _rgbCache.get(hex);
  if (!v) {
    const str = String(hex || '#888888');
    // V15: also parse rgb()/rgba() strings so mix()/shade() results can
    // be fed back into rgba()/shade() (before, they silently became
    // grey, e.g. rgba(mix(...)) window/roof tints in the Kulisse).
    const m = str.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (m) {
      v = [+m[1], +m[2], +m[3]];
    } else {
      const s = str.replace('#', '');
      const n = parseInt(s.length === 3 ? s.split('').map(c => c + c).join('') : s, 16);
      v = Number.isNaN(n) ? [136, 136, 136] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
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

// --- V15 pixel-art style (Leon reference interpretation, own art) ------
// Detailreiche, farbintensive Pixel-Art: ueppige Baeume + Baumhaeuser,
// See/Steg mit Spiegelung, ferne leuchtende Berge/Architektur, warmes
// Licht, geschichtete Tiefe, kleine Details ueberall. Fast alles wird
// einmalig in die Parallax-Strips gebacken (null Frame-Kosten); die
// Sprite-Bakes werden crisp Cluster statt Smooth-Painted. Per-Frame
// kommen nur wenige, qualityFactor-gedrosselte Cluster-Details dazu.
const STYLE_V15 = {
  name: 'v15-pixel-cluster',
  pixel: 4,               // base cluster cell (px) for baked detail
  saturation: 0.34,       // colour-intensity lift for strip palettes
  warmLight: '#ffd9a0',   // warm key light (rays, windows, rim)
  features: ['lush-trees', 'treehouses', 'lake-reflection', 'pier',
    'distant-mountains', 'warm-windows', 'god-rays', 'foreground-framing',
    'dither-clusters', 'crisp-sprite-bake', 'layered-depth',
    'portrait-cluster-detail', 'dusk-neon-skyline', 'dark-cloud-bands'],
  // Per-frame additions stay far below the V14 budget (<9000 ops);
  // baked strip detail is free at frame time.
  frameOpsBudget: 9000,
  bakedStrips: true,
  crispBake: true
};
// Per-deco V15 dressing: what the lush equivalent is on each map.
const V15_DECO = {
  flowers:   { tree: 'leaf',    house: 'treehouse', water: 'lake',   far: 'mountains' },
  jungle:    { tree: 'leaf',    house: 'treehouse', water: 'lake',   far: 'mountains' },
  mushrooms: { tree: 'shroom',  house: 'treehouse', water: 'lake',   far: 'mountains' },
  beach:     { tree: 'palm',    house: 'treehouse', water: 'sea',    far: 'mountains' },
  snow:      { tree: 'pine',    house: 'treehouse', water: 'frozen', far: 'mountains' },
  christmas: { tree: 'pine',    house: 'treehouse', water: 'frozen', far: 'mountains' },
  night:     { tree: 'pine',    house: 'treehouse', water: 'lake',   far: 'mountains' },
  pipes:     { tree: 'leaf',    house: 'treehouse', water: 'lake',   far: 'mountains' },
  clouds:    { tree: 'cloud',   house: 'treehouse', water: 'cloudsea', far: 'mountains' },
  desert:    { tree: 'palm',    house: 'none',      water: 'oasis',  far: 'mesa' },
  volcano:   { tree: 'dead',    house: 'none',      water: 'lava',   far: 'spires' },
  crystals:  { tree: 'crystal', house: 'none',      water: 'lake',   far: 'arches' },
  torches:   { tree: 'dead',    house: 'none',      water: 'moat',   far: 'towers' },
  fortress:  { tree: 'dead',    house: 'none',      water: 'moat',   far: 'towers' },
  ghost:     { tree: 'dead',    house: 'treehouse', water: 'pond',   far: 'towers' },
  cybercity: { tree: 'holo',    house: 'none',      water: 'canal',  far: 'towers' }
};
const v15Of = deco => V15_DECO[deco] || V15_DECO.flowers;
// V15 second reference: gloomy maps get the neon-dusk treatment
// (pink-orange dusk sky, dark flat cloud bands, layered skyline,
// cyan/pink/orange windows + signs, haze between depth planes).
// Castle/christmas stay warm-gloomy instead of full neon.
const DUSK_DECOS = new Set(['cybercity', 'night', 'ghost', 'fortress',
  'crystals', 'volcano']);
const WARM_DUSK_DECOS = new Set(['torches', 'christmas']);
const isDusk = (theme, deco, mood) =>
  DUSK_DECOS.has(deco) || WARM_DUSK_DECOS.has(deco) ||
  (mood && mood.darkness > 0.34);
// courses.js provides accent2 on every theme; fall back gracefully.
const accent2Of = theme => (theme && theme.accent2) || (theme && theme.accent) || '#ffd83d';
// Saturation + warmth lift, returns a hex colour (composable).
function saturate(hex, amt = STYLE_V15.saturation, warm = 0) {
  const c = rgb(hex);
  const gray = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const f = 1 + amt;
  const ch = v => clampR(Math.round(gray + (v - gray) * f), 0, 255)
    .toString(16).padStart(2, '0');
  const r = clampR(Math.round(gray + (c[0] - gray) * f + warm * 14), 0, 255);
  const b = clampR(Math.round(gray + (c[2] - gray) * f - warm * 12), 0, 255);
  return '#' + r.toString(16).padStart(2, '0') + ch(c[1]) +
    b.toString(16).padStart(2, '0');
}
// Chunky pixel primitives (bake-time). Coordinates snap to the 4px
// cluster grid so shapes read as pixel art, not vector silhouettes.
const pxSnap = v => Math.round(v / STYLE_V15.pixel) * STYLE_V15.pixel;
function pxRect(g, x, y, w, h, col) {
  g.fillStyle = col;
  g.fillRect(pxSnap(x), pxSnap(y), Math.max(4, pxSnap(w)), Math.max(4, pxSnap(h)));
}
// Stepped ellipse made of horizontal pixel bands.
function pxBlob(g, cx, cy, rx, ry, col) {
  g.fillStyle = col;
  const step = Math.max(6, ry / 5.5);
  for (let dy = -ry; dy < ry; dy += step) {
    const f = Math.sqrt(Math.max(0, 1 - (dy / ry) * (dy / ry)));
    const w = Math.max(8, pxSnap(rx * 2 * f));
    g.fillRect(pxSnap(cx - w / 2), pxSnap(cy + dy), w, Math.ceil(step) + 1);
  }
}
// Deterministic cluster speckles inside a box (dither texture).
function pxSpeckle(g, x, y, w, h, cols, seed, n, cell = 5) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[i % cols.length];
    const sx = x + hash01(seed + i, 1501) * Math.max(4, w - cell);
    const sy = y + hash01(seed + i, 1502) * Math.max(4, h - cell);
    const sz = cell * (0.7 + hash01(seed + i, 1503) * 0.9);
    g.fillRect(pxSnap(sx), pxSnap(sy), pxSnap(sz) || 4, pxSnap(sz * 0.8) || 4);
  }
}
// Checker dither fade band (density 0..1 left->right or top->bottom).
function pxDither(g, x, y, w, h, col, seed, cell = 6) {
  g.fillStyle = col;
  const cols = Math.floor(w / cell), rows = Math.floor(h / cell);
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const density = 1 - j / Math.max(1, rows);
      if (hash01(seed + i * 31 + j, 1511) < density * 0.85)
        g.fillRect(x + i * cell, y + j * cell, cell - 1, cell - 1);
    }
  }
}
// Warm lit window with glow halo, frame, cross bars and sill light.
function warmWindow(g, x, y, w, h, col, seed = 0) {
  g.fillStyle = rgba(col, 0.22);
  g.fillRect(x - 5, y - 5, w + 10, h + 10); // halo pooling on the wall
  g.fillStyle = 'rgba(38,26,20,.92)';
  g.fillRect(x - 2.5, y - 2.5, w + 5, h + 5);
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.75)';
  g.fillRect(x + 1.5, y + 1.5, Math.max(3, w * 0.34), Math.max(3, h * 0.3));
  g.fillStyle = 'rgba(120,70,20,.55)';
  g.fillRect(x, y + h * 0.62, w, h * 0.38); // warm lower shade
  g.strokeStyle = 'rgba(38,26,20,.85)'; g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h);
  g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2);
  g.stroke();
  if (seed % 3 === 0) { // tiny plant / cat silhouette on the sill
    g.fillStyle = 'rgba(38,26,20,.9)';
    g.beginPath(); g.ellipse(x + w * 0.72, y + h - 4, 4.6, 3.4, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(x + w * 0.72 + 4.4, y + h - 8, 2.8, 0, TAU); g.fill();
  }
}

// --- V15 crisp pixel-cluster sprite bake -------------------------------
// The pixel maps in pixelart.js are the design source; here each frame
// is baked ONCE into a larger crisp cluster sprite (heroes 180x216,
// items / enemies / tiles ~112px): every source pixel becomes a solid
// cluster block with a bevel (light top/left, shade bottom/right),
// checker dithering inside the block, form light from the top-left,
// warm highlights / cool shadows, saturation lift, emboss on colour-
// region borders, rim light in the signature colour on the top-left
// silhouette and AO on the bottom-right edge (PAINT_PROFILES). Dark
// ink (outlines, eyes) stays near-original so faces stay readable.
// Bakes are cached by content and hero frames bake lazily on first
// use (see buildSprites), so a match only pays for the heroes playing.
const _paintCache = new Map();
function flatMapCanvas(rows, palette, inkOnly) {
  const w = Math.max(1, ...rows.map(r => r.length));
  const c = document.createElement('canvas');
  c.width = w; c.height = Math.max(1, rows.length);
  const g = c.getContext('2d');
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = palette[row[x]];
      if (!col) continue;
      if (inkOnly) {
        const cc = rgb(col);
        if ((0.2126 * cc[0] + 0.7152 * cc[1] + 0.0722 * cc[2]) / 255 >= 0.17) continue;
      }
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  });
  return c;
}
// Crisp cluster bake: pure ImageData work, no smoothing anywhere.
function clusterBake(rows, palette, profile, ss) {
  const sw = Math.max(1, ...rows.map(r => r.length)), sh = Math.max(1, rows.length);
  const tw = sw * ss, th = sh * ss;
  const canvas = document.createElement('canvas');
  canvas.width = tw; canvas.height = th;
  const g = canvas.getContext('2d');
  let img = null;
  try { img = g.createImageData(tw, th); } catch { img = null; }
  if (!img || !img.data || img.data.length < tw * th * 4) {
    // Stub ctx without ImageData (headless tests): nearest upscale.
    g.imageSmoothingEnabled = false;
    g.drawImage(flatMapCanvas(rows, palette, false), 0, 0, tw, th);
    return canvas;
  }
  const d = img.data;
  const rim = rgb(profile.rim || '#ffe9b0');
  const sat = (profile.sat || 1.15) * 1.12; // V15: extra colour pop
  const gloss = profile.gloss || 0.5;
  const lightAmp = profile.light || 1;
  // Source colour / luminance / alpha fields (emboss, rim, AO read them).
  const cellCol = new Array(sw * sh).fill(null);
  const lumF = new Float32Array(sw * sh), alpF = new Float32Array(sw * sh);
  for (let y = 0; y < sh; y++) {
    const row = rows[y] || '';
    for (let x = 0; x < sw; x++) {
      const col = palette[row[x]];
      if (!col) continue;
      const cc = rgb(col), i = y * sw + x;
      cellCol[i] = cc; alpF[i] = 1;
      lumF[i] = (0.2126 * cc[0] + 0.7152 * cc[1] + 0.0722 * cc[2]) / 255;
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= sw || y >= sh) ? 0 : y * sw + x;
  for (let y = 0; y < sh; y++) {
    const v = sh > 1 ? y / (sh - 1) : 0;
    for (let x = 0; x < sw; x++) {
      const i = y * sw + x, cc = cellCol[i];
      if (!cc) continue;
      const u = sw > 1 ? x / (sw - 1) : 0;
      const L = lumF[i];
      const ink = L < 0.17;
      // Saturation lift + warm highlights / cool shadows.
      let r = L * 255 + (cc[0] - L * 255) * sat;
      let gg = L * 255 + (cc[1] - L * 255) * sat;
      let b = L * 255 + (cc[2] - L * 255) * sat;
      const warm = (L - 0.5) * 26;
      r += warm; gg += warm * 0.35; b -= warm * 0.85;
      // Form light: bright top-left, shaded feet (quantised = cluster feel).
      let light = (1.16 - 0.3 * v + 0.07 * (1 - u)) * lightAmp;
      // Emboss: colour-region borders catch light top-left, shade below.
      const gxL = lumF[at(x + 1, y)] - lumF[at(x - 1, y)];
      const gyL = lumF[at(x, y + 1)] - lumF[at(x, y - 1)];
      light *= 1 + clampR(-(gxL + gyL) * 0.8, -0.2, 0.25);
      light = Math.round(light * 14) / 14; // stepped shading bands
      if (ink) light = 1 + (light - 1) * 0.25; // ink stays ink
      r *= light; gg *= light; b *= light;
      // Material gloss: specular lift on bright upper areas.
      const gl = ink ? 0 : clampR((L - 0.7) * 2.2, 0, 1) * (1 - v) * gloss * 0.4;
      if (gl > 0) { r += (255 - r) * gl; gg += (255 - gg) * gl; b += (255 - b) * gl; }
      // Rim light (signature colour) + AO from the alpha neighbourhood.
      const rimK = (!alpF[at(x - 1, y)] || !alpF[at(x, y - 1)]) && !ink ? 0.42 : 0;
      if (rimK > 0) {
        r = r * (1 - rimK) + rim[0] * rimK;
        gg = gg * (1 - rimK) + rim[1] * rimK;
        b = b * (1 - rimK) + rim[2] * rimK;
      }
      const aoK = (!alpF[at(x + 1, y)] || !alpF[at(x, y + 1)]) ? 0.3 : 0;
      if (aoK > 0) { r *= 1 - aoK; gg *= 1 - aoK; b *= 1 - aoK; }
      // V15 portrait detail (third reference): material-aware fine
      // clusters inside every block — hair strands, skin shading,
      // metal speculars, cloth weave, dark contour, eye glints.
      const warmHue = cc[0] > cc[1] && cc[1] >= cc[2];
      const skin = !ink && warmHue && cc[0] > 150 && L > 0.38 && L < 0.88 &&
        (cc[0] - cc[2]) > 34 && (cc[0] - cc[2]) < 150;
      const hairZone = !ink && v < 0.48 && L < 0.52 &&
        (warmHue || gloss < 0.65);
      const metal = !ink && gloss >= 0.7 && L > 0.3;
      const cloth = !ink && gloss < 0.55 && !skin && !hairZone;
      // 2x2-cell cluster shade variation breaks flat regions up.
      const clusterShade = 1 + (hash01((x >> 1) * 13 + (y >> 1) * 29, 4702) - 0.5) * 0.08
        + (hash01(x * 31 + y * 57, 4701) - 0.5) * 0.035;
      const edgeR = !alpF[at(x + 1, y)], edgeB = !alpF[at(x, y + 1)];
      const eyeGlint = ink && alpF[at(x - 1, y)] && alpF[at(x + 1, y)] &&
        lumF[at(x - 1, y)] > 0.55 && lumF[at(x + 1, y)] > 0.55;
      for (let py = 0; py < ss; py++) {
        for (let px = 0; px < ss; px++) {
          let f = clusterShade;
          let rr = r, gg2 = gg, bb = b;
          if (!ink) {
            if (py === 0) f *= 1.13; else if (py === ss - 1) f *= 0.82;
            if (px === 0) f *= 1.07; else if (px === ss - 1) f *= 0.88;
            f *= ((px >> 1) + (py >> 1)) % 2 ? 0.968 : 1.032; // dither
            // Quantised form gradient inside the block (top-left light).
            const grad = ss > 1 ? ((ss - 1 - px) + (ss - 1 - py)) / (2 * (ss - 1)) : 0.5;
            f *= 0.94 + Math.round(grad * 3) / 3 * 0.12;
            if (hairZone) {
              // Diagonal strand streaks: light + shadow strands.
              if ((px + py + x) % 3 === 0) f *= 1.17;
              else if ((px - py + y) % 4 === 0) f *= 0.87;
              if (py === 0 && px < ss - 1) { // warm crown highlight
                rr = rr * 0.82 + 255 * 0.18; gg2 = gg2 * 0.86 + 217 * 0.14;
              }
            }
            if (skin) {
              // Warm highlight, rosy lower shadow (skin shading).
              rr *= 1 + grad * 0.055;
              bb *= 1 - (1 - grad) * 0.07;
              if (py >= ss * 0.62) { rr *= 1.045; gg2 *= 0.97; }
              if (px === 0 && py < ss * 0.5) { rr *= 1.05; gg2 *= 1.03; }
            }
            if (metal) {
              // Diagonal specular streak (armour / chrome / visor).
              if (Math.abs(px - py) <= 1 && grad > 0.35) {
                const spec = 0.22 * gloss;
                rr += (255 - rr) * spec; gg2 += (255 - gg2) * spec; bb += (255 - bb) * spec;
              }
              if (py === ss - 1) f *= 0.9; // hard metal edge
            }
            if (cloth && ((px & 1) ^ (py & 1))) f *= 0.965; // weave
            // Dark contour on the shadow silhouette edge.
            if (edgeR && px === ss - 1) f *= 0.66;
            if (edgeB && py === ss - 1) f *= 0.62;
          } else if (eyeGlint && px <= 1 && py <= 1) {
            rr = 255; gg2 = 255; bb = 255; f = 1; // eye sparkle
          }
          const p = ((y * ss + py) * tw + x * ss + px) * 4;
          d[p] = clampR(rr * f, 0, 255);
          d[p + 1] = clampR(gg2 * f, 0, 255);
          d[p + 2] = clampR(bb * f, 0, 255);
          d[p + 3] = 255; // crisp silhouette, no semi-transparent fringe
        }
      }
    }
  }
  try { g.putImageData(img, 0, 0); } catch { /* stub ctx */ }
  return canvas;
}
function mapToCanvas(rows, paletteName, profileKey) {
  const palette = PALETTES[paletteName] || {};
  const profile = (PAINT_PROFILES && (PAINT_PROFILES[profileKey] || PAINT_PROFILES[paletteName])) || {};
  const cacheKey = paletteName + '|' + (profileKey || '') + '|' + rows.join('/');
  const hit = _paintCache.get(cacheKey);
  if (hit) return hit;
  const sw = Math.max(1, ...rows.map(r => r.length)), sh = Math.max(1, rows.length);
  // Heroes 6x (180x216); small sprites up to ~112px on the long side.
  const ss = sh >= 30 ? 6 : clampR(Math.round(128 / Math.max(sw, sh)), 4, 6);
  const c = clusterBake(rows, palette, profile, ss);
  if (_paintCache.size > 300) _paintCache.clear(); // hi-res Budget
  _paintCache.set(cacheKey, c);
  return c;
}

// V15 portrait bake hook (Select / Player Card / winner screen):
// same crisp cluster detail at portrait resolution. Returns a canvas
// (full frame or bust crop) or null for unknown characters. Cached;
// the caller draws it with imageSmoothingEnabled=false for pixel read.
const _portraitCache = new Map();
function portraitBake(charId, opts = {}) {
  const def = CHARACTERS[charId];
  if (!def) return null;
  const frame = opts.frame && def.frames[opts.frame] ? opts.frame
    : (def.frames.select ? 'select' : 'idle');
  const ss = clampR(Math.round(opts.scale || 14), 8, 20);
  const crop = opts.crop === 'full' ? 'full' : 'bust';
  const key = `${charId}|${frame}|${ss}|${crop}`;
  const hit = _portraitCache.get(key);
  if (hit) return hit;
  let rows = def.frames[frame];
  if (crop === 'bust') rows = rows.slice(0, Math.ceil(rows.length * 0.64));
  const palette = PALETTES[def.palette] || {};
  const profile = (PAINT_PROFILES && PAINT_PROFILES[charId]) || {};
  const canvas = clusterBake(rows, palette, profile, ss);
  canvas._portrait = { charId, frame, scale: ss, crop,
    width: canvas.width, height: canvas.height };
  if (_portraitCache.size > 40) _portraitCache.clear();
  _portraitCache.set(key, canvas);
  return canvas;
}

// --- V15 Collection-Sprites: 16 eigene Arten, detailreich gebacken --
// Jede Figur sammelt ihre eigene Sprite-Art (COLLECTION_SPRITES in
// config.js): erkennbar eigene Flamme + Emblem (Halo, Maus, Hantel,
// Sternen, Spuraito, Lasso, Blatt, Beute, Wappen, Volt, Mana, Ehren,
// Runen, Spuren, Turbo, Neon), feine Cluster/Highlights/Konturen,
// 2 Flicker-Frames, einmal gebacken + gecacht (160px, HUD-tauglich).
const COLLECTION_V15 = {
  leon: 'halo', mori: 'mouse', eduard: 'dumbbell', astronaut: 'star',
  ninja: 'spuraito', cowboy: 'lasso', waldlaeuferin: 'leaf',
  piratin: 'loot', ritter: 'crest', roboter: 'volt', magierin: 'mana',
  samurai: 'honor', wikingerin: 'rune', detektiv: 'tracks',
  rennfahrerin: 'turbo', cyberpunk: 'neon'
};
const _collectionCache = new Map();
function paintCollectionSprite(g, id, frame = 0) {
  const def = (typeof COLLECTION_SPRITES !== 'undefined' && COLLECTION_SPRITES[id]) || null;
  const kind = COLLECTION_V15[id] || 'star';
  const base = saturate(def ? def.color : '#45d2ff', 0.3, 0.25);
  const dark = shade(base, 0.52), mid = base;
  const light = saturate(shade(base, 1.38), 0.22, 0.5);
  const pale = mix(light, '#ffffff', 0.62);
  const ink = '#221a2e';
  const sway = frame ? 5 : -4;
  const cx = 80;
  // Stepped teardrop flame body: dark contour, outer, mid, inner, core.
  const body = (scale, col, dy = 0) => {
    g.fillStyle = col;
    for (let row = 0; row < 15; row++) {
      const f = row / 14; // 0 tip -> 1 bottom
      const wdt = (10 + Math.sin(Math.min(1, f * 1.12) * Math.PI * 0.72) * 76) * scale;
      const y = 16 + dy + f * 118 * scale;
      const tipX = cx + sway * (1 - f) * (1 - f);
      g.fillRect(pxSnap(tipX - wdt / 2), pxSnap(y), pxSnap(wdt) || 4, 10);
    }
    pxBlob(g, cx, 126 * scale + dy, 40 * scale, 17 * scale, col);
  };
  body(1.07, ink, 3);
  body(1, dark, 2);
  body(0.88, mid, 8);
  body(0.64, light, 26);
  body(0.4, pale, 52);
  pxBlob(g, cx - 4, 112, 17, 13, '#ffffff');
  // Cluster texture + warm rim on the flame.
  pxSpeckle(g, cx - 42, 34, 84, 104,
    [rgba(light, 0.8), rgba(dark, 0.75), 'rgba(255,255,255,.55)'],
    4800 + id.length * 31 + frame * 7, 52, 5);
  g.fillStyle = 'rgba(255,255,255,.75)';
  g.fillRect(pxSnap(cx - 30), 66, 6, 26);
  g.fillRect(pxSnap(cx - 24), 52, 5, 14);
  // Face (variants per kind below may cover it).
  const eyeY = 92;
  const eyes = (angry = false, led = false) => {
    for (const dir of [-1, 1]) {
      g.fillStyle = led ? '#5af0ff' : ink;
      g.beginPath(); g.roundRect(cx + dir * 17 - 6, eyeY - 8, 12, 17, 6); g.fill();
      g.fillStyle = '#ffffff';
      g.fillRect(pxSnap(cx + dir * 17 - 3), eyeY - 5, 4.4, 5.4);
      if (angry) {
        g.strokeStyle = ink; g.lineWidth = 5; g.lineCap = 'round';
        g.beginPath();
        g.moveTo(cx + dir * 26, eyeY - 17); g.lineTo(cx + dir * 8, eyeY - 10);
        g.stroke();
      }
    }
    g.strokeStyle = ink; g.lineWidth = 4.4; g.lineCap = 'round';
    g.beginPath(); g.arc(cx, 106, 10, 0.3, Math.PI - 0.3); g.stroke();
    g.fillStyle = 'rgba(255,130,150,.55)';
    g.beginPath(); g.ellipse(cx - 30, 106, 8, 5, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(cx + 30, 106, 8, 5, 0, 0, TAU); g.fill();
  };
  const star = (x, y, r, col) => {
    g.fillStyle = col;
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.46 : r;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillRect(pxSnap(x - r * 0.3), pxSnap(y - r * 0.42), 4, 4);
  };
  const bolt = (x, y, s, col) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x + 6 * s, y - 18 * s); g.lineTo(x - 9 * s, y + 3 * s);
    g.lineTo(x - 1 * s, y + 3 * s); g.lineTo(x - 6 * s, y + 19 * s);
    g.lineTo(x + 10 * s, y - 4 * s); g.lineTo(x + 1 * s, y - 4 * s);
    g.closePath(); g.fill();
  };
  const coin = (x, y, r) => {
    g.fillStyle = '#c98d1e'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.fillStyle = '#ffd83d'; g.beginPath(); g.arc(x, y - 1.6, r * 0.86, 0, TAU); g.fill();
    g.strokeStyle = '#c98d1e'; g.lineWidth = 2.4;
    g.beginPath(); g.arc(x, y - 1.6, r * 0.58, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.fillRect(pxSnap(x - r * 0.42), pxSnap(y - r * 0.62), 4, 5);
  };
  switch (kind) {
    case 'halo': { // Leon: gold halo + purple portal sparkles + chain
      eyes();
      g.strokeStyle = '#c98d1e'; g.lineWidth = 9;
      g.beginPath(); g.ellipse(cx + sway, 24, 34, 11, -0.08, 0, TAU); g.stroke();
      g.strokeStyle = '#ffe45e'; g.lineWidth = 5.4;
      g.beginPath(); g.ellipse(cx + sway, 22, 34, 11, -0.08, Math.PI * 1.02, Math.PI * 1.98); g.stroke();
      for (const [dx, dy] of [[-52, 52], [52, 44], [-46, 104], [50, 100]])
        star(cx + dx, dy + (frame ? -4 : 3), 9, '#b388ff');
      g.strokeStyle = '#ffd83d'; g.lineWidth = 4.4;
      for (let k = 0; k < 3; k++) {
        g.beginPath(); g.ellipse(cx - 50 + k * 4, 76 + k * 15, 8, 5.4, 0.7, 0, TAU); g.stroke();
      }
      break;
    }
    case 'mouse': { // Mori: gaming mouse + cable tail
      eyes();
      g.strokeStyle = '#ff7a00'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx + 34, 128);
      g.quadraticCurveTo(cx + 74, 116, cx + 64, 80 + (frame ? -8 : 4)); g.stroke();
      g.strokeStyle = ink; g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(cx + 34, 128);
      g.quadraticCurveTo(cx + 74, 116, cx + 64, 80 + (frame ? -8 : 4)); g.stroke();
      g.fillStyle = ink;
      g.beginPath(); g.ellipse(cx + 40, 122, 25, 17, -0.35, 0, TAU); g.fill();
      g.fillStyle = '#ff7a00';
      g.beginPath(); g.ellipse(cx + 38, 119, 21, 14, -0.35, 0, TAU); g.fill();
      g.strokeStyle = ink; g.lineWidth = 3.4;
      g.beginPath(); g.moveTo(cx + 24, 110); g.lineTo(cx + 52, 128); g.stroke();
      g.fillStyle = '#22e6ff';
      g.fillRect(pxSnap(cx + 34), 108, 6, 12); // scroll wheel glow
      g.fillStyle = 'rgba(255,255,255,.9)';
      g.fillRect(pxSnap(cx + 26), 110, 5, 5);
      break;
    }
    case 'dumbbell': { // Eduard: mini dumbbell stemmed overhead
      eyes(true);
      const by = 24 + (frame ? -5 : 2);
      g.fillStyle = ink; g.fillRect(cx - 48, by - 5, 96, 10);
      g.fillStyle = '#8f9bb3'; g.fillRect(cx - 48, by - 5, 96, 3.4);
      for (const dir of [-1, 1]) {
        for (let p = 0; p < 3; p++) {
          g.fillStyle = ['#3a4358', '#525f7a', '#2c3448'][p];
          const px = cx + dir * (30 + p * 11) - 5;
          g.beginPath(); g.roundRect(px, by - 17 + p * 3.4, 10, 34 - p * 6.8, 4); g.fill();
          g.fillStyle = 'rgba(255,255,255,.5)';
          g.fillRect(pxSnap(px + 1.6), pxSnap(by - 14 + p * 3.4), 3.4, 10);
        }
      }
      g.fillStyle = '#7dd7ff'; // sweat drops
      for (const [dx, dy] of [[-54, 58], [54, 52], [-48, 84]])
        { g.beginPath(); g.ellipse(cx + dx, dy + (frame ? 5 : 0), 4.6, 7, 0.3, 0, TAU); g.fill(); }
      break;
    }
    case 'star': { // Astronaut: sunglasses + star dust
      g.fillStyle = ink;
      g.beginPath(); g.roundRect(cx - 36, eyeY - 13, 30, 21, 8); g.fill();
      g.beginPath(); g.roundRect(cx + 6, eyeY - 13, 30, 21, 8); g.fill();
      g.fillRect(cx - 8, eyeY - 9, 16, 6);
      g.fillStyle = 'rgba(125,215,255,.85)';
      g.fillRect(pxSnap(cx - 31), eyeY - 9, 9, 6);
      g.fillRect(pxSnap(cx + 11), eyeY - 9, 9, 6);
      g.strokeStyle = ink; g.lineWidth = 4.4; g.lineCap = 'round';
      g.beginPath(); g.arc(cx, 106, 10, 0.3, Math.PI - 0.3); g.stroke();
      star(cx - 52, 44, 11, '#ffe45e'); star(cx + 54, 58, 8.4, '#ffffff');
      star(cx + 48, 116, 7, '#7dd7ff'); star(cx - 50, 118, 6.4, '#ffffff');
      break;
    }
    case 'spuraito': { // Ninja: red headband tails + shuriken
      eyes(true);
      g.fillStyle = '#e63946';
      g.fillRect(pxSnap(cx - 40), 62, 80, 15);
      g.fillStyle = '#ff6b7a'; g.fillRect(pxSnap(cx - 40), 62, 80, 5);
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(cx, 69.5, 6.4, 0, TAU); g.fill();
      g.fillStyle = '#e63946';
      const tw = frame ? 8 : -3;
      g.beginPath();
      g.moveTo(cx + 38, 66); g.lineTo(cx + 72, 52 + tw); g.lineTo(cx + 66, 72 + tw);
      g.lineTo(cx + 40, 76); g.closePath(); g.fill();
      g.beginPath();
      g.moveTo(cx + 38, 74); g.lineTo(cx + 68, 82 - tw); g.lineTo(cx + 60, 96 - tw);
      g.lineTo(cx + 38, 82); g.closePath(); g.fill();
      // shuriken bottom-left
      g.save(); g.translate(cx - 50, 122); g.rotate(frame ? 0.7 : 0.1);
      g.fillStyle = '#c9d8ee';
      for (let k = 0; k < 4; k++) {
        g.rotate(TAU / 4);
        g.beginPath(); g.moveTo(0, -17); g.lineTo(6, -3); g.lineTo(-6, -3); g.closePath(); g.fill();
      }
      g.fillStyle = ink; g.beginPath(); g.arc(0, 0, 4.4, 0, TAU); g.fill();
      g.restore();
      break;
    }
    case 'lasso': { // Cowboy: hat + circling lasso
      eyes();
      g.fillStyle = '#8a5a33';
      g.beginPath(); g.ellipse(cx, 58, 48, 13, 0, 0, TAU); g.fill();
      g.fillStyle = '#a87347';
      g.beginPath(); g.ellipse(cx, 50, 27, 19, 0, Math.PI, TAU); g.fill();
      g.fillRect(pxSnap(cx - 27), 48, 54, 8);
      g.fillStyle = '#e63946'; g.fillRect(pxSnap(cx - 27), 51, 54, 6);
      g.strokeStyle = '#e8bd85'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath();
      g.ellipse(cx + 52, 42 + (frame ? -6 : 3), 24, 15, frame ? 0.35 : -0.15, 0, TAU);
      g.stroke();
      g.beginPath(); g.moveTo(cx + 36, 54); g.quadraticCurveTo(cx + 30, 82, cx + 40, 104); g.stroke();
      break;
    }
    case 'leaf': { // Waldlaeuferin: leaf crown + arrow sparkles
      eyes();
      for (let k = -2; k <= 2; k++) {
        const lx = cx + k * 19, ly = 44 - Math.abs(k) * -4 - (Math.abs(k) === 0 ? 8 : 0);
        g.fillStyle = k % 2 ? '#35d07a' : '#1e9e57';
        g.beginPath(); g.ellipse(lx, ly, 17, 9.4, k * 0.42, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(16,80,44,.8)'; g.lineWidth = 2.6;
        g.beginPath(); g.moveTo(lx - 13, ly + 4); g.lineTo(lx + 13, ly - 4); g.stroke();
      }
      g.strokeStyle = '#c98d4e'; g.lineWidth = 4.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx - 56, 128); g.lineTo(cx - 30, 102); g.stroke();
      g.fillStyle = '#e8f4ff';
      g.beginPath(); g.moveTo(cx - 24, 96); g.lineTo(cx - 38, 100); g.lineTo(cx - 30, 110); g.closePath(); g.fill();
      g.fillStyle = '#ff8fb3';
      g.beginPath(); g.moveTo(cx - 56, 128); g.lineTo(cx - 66, 118); g.lineTo(cx - 52, 116); g.closePath(); g.fill();
      star(cx + 54, 96, 7.4, '#b8ffc9');
      break;
    }
    case 'loot': { // Piratin: pirate hat + gold coins + gem
      eyes();
      g.fillStyle = ink;
      g.beginPath(); g.ellipse(cx, 54, 47, 15, 0, Math.PI, TAU); g.fill();
      g.fillRect(pxSnap(cx - 47), 50, 94, 9);
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(cx, 40, 10, 0, TAU); g.fill();
      g.fillStyle = ink;
      g.beginPath(); g.arc(cx - 4, 39, 2.8, 0, TAU); g.arc(cx + 4, 39, 2.8, 0, TAU); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx - 12, 52); g.lineTo(cx + 12, 44);
      g.moveTo(cx - 12, 44); g.lineTo(cx + 12, 52); g.stroke();
      coin(cx - 44, 128, 14); coin(cx - 20, 136, 12); coin(cx + 46, 130, 13);
      g.fillStyle = '#51ffb0'; // gem
      g.beginPath();
      g.moveTo(cx + 28, 118); g.lineTo(cx + 40, 130); g.lineTo(cx + 28, 144);
      g.lineTo(cx + 16, 130); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.9)';
      g.fillRect(pxSnap(cx + 23), 124, 4.4, 5.4);
      break;
    }
    case 'crest': { // Ritter: shield crest in front
      eyes();
      const sx = cx, sy = 116;
      g.fillStyle = ink;
      g.beginPath();
      g.moveTo(sx - 27, sy - 24); g.lineTo(sx + 27, sy - 24); g.lineTo(sx + 27, sy + 2);
      g.quadraticCurveTo(sx + 27, sy + 24, sx, sy + 34);
      g.quadraticCurveTo(sx - 27, sy + 24, sx - 27, sy + 2);
      g.closePath(); g.fill();
      g.fillStyle = '#dbe7f5';
      g.beginPath();
      g.moveTo(sx - 22, sy - 19); g.lineTo(sx + 22, sy - 19); g.lineTo(sx + 22, sy + 1);
      g.quadraticCurveTo(sx + 22, sy + 19, sx, sy + 28);
      g.quadraticCurveTo(sx - 22, sy + 19, sx - 22, sy + 1);
      g.closePath(); g.fill();
      g.fillStyle = '#e63946';
      g.fillRect(pxSnap(sx - 22), pxSnap(sy - 19), 22, 24);
      g.fillStyle = '#ffd83d';
      star(sx, sy - 2, 11, '#ffd83d');
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.fillRect(pxSnap(sx - 18), pxSnap(sy - 16), 5, 20);
      break;
    }
    case 'volt': { // Roboter: antenna + bolts + core
      eyes(false, true);
      g.strokeStyle = ink; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx + sway, 30); g.lineTo(cx + sway, 12); g.stroke();
      g.fillStyle = frame ? '#ffe45e' : '#2ed3b7';
      g.beginPath(); g.arc(cx + sway, 10, 8, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.9)';
      g.beginPath(); g.arc(cx + sway - 2.6, 7.4, 2.8, 0, TAU); g.fill();
      bolt(cx - 54, 76, 1, '#ffe45e'); bolt(cx + 56, 96, 0.8, '#5af0ff');
      g.fillStyle = ink; g.beginPath(); g.arc(cx, 128, 13, 0, TAU); g.fill();
      g.fillStyle = '#2ed3b7'; g.beginPath(); g.arc(cx, 128, 9.4, 0, TAU); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx - 3, 124, 3.4, 0, TAU); g.fill();
      break;
    }
    case 'mana': { // Magierin: moon + stars + crystal ball
      eyes();
      g.fillStyle = '#ffe9a8';
      g.beginPath();
      g.arc(cx + 46, 40, 19, 0, TAU);
      g.arc(cx + 57, 33, 16, 0, TAU);
      g.fill('evenodd');
      star(cx - 52, 48, 10, '#dcb4ff'); star(cx - 44, 96, 7.4, '#ffffff');
      star(cx + 54, 108, 7, '#ffe45e');
      g.fillStyle = 'rgba(150,110,255,.9)';
      g.beginPath(); g.arc(cx - 42, 128, 15, 0, TAU); g.fill();
      g.fillStyle = 'rgba(220,200,255,.95)';
      g.beginPath(); g.arc(cx - 47, 122, 6, 0, TAU); g.fill();
      g.fillStyle = '#5d4468'; g.fillRect(pxSnap(cx - 54), 140, 24, 6);
      break;
    }
    case 'honor': { // Samurai: cherry blossoms + katana
      eyes();
      for (const [dx, dy, r] of [[-48, 46, 12], [50, 40, 10], [-54, 92, 9], [54, 118, 11], [-38, 128, 8]]) {
        for (let k = 0; k < 5; k++) {
          const a = k / 5 * TAU + (frame ? 0.4 : 0);
          g.fillStyle = '#ffb7d1';
          g.beginPath();
          g.ellipse(cx + dx + Math.cos(a) * r * 0.55, dy + Math.sin(a) * r * 0.55, r * 0.52, r * 0.36, a, 0, TAU);
          g.fill();
        }
        g.fillStyle = '#fff3b0';
        g.beginPath(); g.arc(cx + dx, dy, 3.4, 0, TAU); g.fill();
      }
      g.strokeStyle = '#dbe7f5'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx + 30, 138); g.lineTo(cx + 62, 104); g.stroke();
      g.strokeStyle = ink; g.lineWidth = 7;
      g.beginPath(); g.moveTo(cx + 22, 146); g.lineTo(cx + 32, 136); g.stroke();
      break;
    }
    case 'rune': { // Wikingerin: horned helm band + glowing runes
      eyes(true);
      g.fillStyle = '#8a5a33'; g.fillRect(pxSnap(cx - 40), 58, 80, 16);
      g.fillStyle = '#c9d8ee';
      for (const dir of [-1, 1]) {
        g.beginPath();
        g.moveTo(cx + dir * 38, 62);
        g.quadraticCurveTo(cx + dir * 68, 54, cx + dir * 72, 30);
        g.quadraticCurveTo(cx + dir * 52, 44, cx + dir * 38, 74);
        g.closePath(); g.fill();
      }
      g.fillStyle = '#ffd83d';
      g.beginPath(); g.arc(cx, 66, 7, 0, TAU); g.fill();
      // rune glyphs (invented strokes) glowing at the sides
      g.strokeStyle = frame ? '#ffe45e' : '#ffb74d'; g.lineWidth = 4.6; g.lineCap = 'round';
      for (const [dx, dy] of [[-56, 104], [56, 104]]) {
        g.beginPath();
        g.moveTo(cx + dx, dy - 14); g.lineTo(cx + dx, dy + 14);
        g.moveTo(cx + dx, dy - 14); g.lineTo(cx + dx + 10, dy - 4);
        g.moveTo(cx + dx, dy - 2); g.lineTo(cx + dx + 10, dy + 8);
        g.stroke();
      }
      break;
    }
    case 'tracks': { // Detektiv: magnifier + footprints
      eyes();
      g.strokeStyle = '#8a5a33'; g.lineWidth = 8; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx + 44, 118); g.lineTo(cx + 62, 140); g.stroke();
      g.fillStyle = 'rgba(190,230,255,.4)';
      g.beginPath(); g.arc(cx + 34, 106, 23, 0, TAU); g.fill();
      g.strokeStyle = '#c98d1e'; g.lineWidth = 6;
      g.beginPath(); g.arc(cx + 34, 106, 23, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.9)';
      g.fillRect(pxSnap(cx + 22), 92, 6, 10);
      g.fillStyle = 'rgba(60,44,30,.85)';
      for (const [dx, dy, r] of [[-52, 126, 0.4], [-34, 140, -0.3], [-58, 104, 0.2]]) {
        g.beginPath(); g.ellipse(cx + dx, dy, 6.4, 9.4, r, 0, TAU); g.fill();
        for (let toe = -1; toe <= 1; toe++) {
          g.beginPath(); g.arc(cx + dx + toe * 6, dy - 11, 2.8, 0, TAU); g.fill();
        }
      }
      break;
    }
    case 'turbo': { // Rennfahrerin: checkered flag + speed lines
      eyes();
      g.strokeStyle = ink; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx + 40, 132); g.lineTo(cx + 40, 58); g.stroke();
      const wave = frame ? 4 : -3;
      for (let r2 = 0; r2 < 3; r2++) for (let c2 = 0; c2 < 4; c2++) {
        g.fillStyle = (r2 + c2) % 2 ? ink : '#ffffff';
        g.fillRect(pxSnap(cx + 42 + c2 * 11), pxSnap(56 + r2 * 11 + Math.sin(c2 * 1.2) * wave * 0.4), 11, 11);
      }
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 5;
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.moveTo(cx - 70, 84 + k * 18); g.lineTo(cx - 44 - (frame ? 8 : 0), 84 + k * 18);
        g.stroke();
      }
      g.fillStyle = '#e63946'; // helmet stripe
      g.fillRect(pxSnap(cx - 9), 30, 18, 30);
      g.fillStyle = 'rgba(255,255,255,.8)';
      g.fillRect(pxSnap(cx - 9), 30, 6, 30);
      break;
    }
    case 'neon': { // Cyberpunk: visor + glitch stripes + circuits
      g.fillStyle = ink;
      g.beginPath(); g.roundRect(cx - 38, eyeY - 14, 76, 23, 10); g.fill();
      g.fillStyle = '#22e6ff'; g.fillRect(pxSnap(cx - 32), eyeY - 8, 26, 7);
      g.fillStyle = '#ff2ea6'; g.fillRect(pxSnap(cx + 4), eyeY - 8, 26, 7);
      g.strokeStyle = ink; g.lineWidth = 4.4; g.lineCap = 'round';
      g.beginPath(); g.arc(cx, 108, 10, 0.3, Math.PI - 0.3); g.stroke();
      const gl = frame ? 7 : -5;
      g.fillStyle = 'rgba(34,230,255,.75)';
      g.fillRect(pxSnap(cx - 52 + gl), 56, 34, 7);
      g.fillStyle = 'rgba(255,46,166,.75)';
      g.fillRect(pxSnap(cx + 20 - gl), 72, 36, 7);
      g.fillStyle = 'rgba(255,228,94,.8)';
      g.fillRect(pxSnap(cx - 58 - gl), 122, 30, 6);
      g.strokeStyle = '#22e6ff'; g.lineWidth = 3.4;
      g.beginPath();
      g.moveTo(cx - 56, 138); g.lineTo(cx - 40, 138); g.lineTo(cx - 40, 126);
      g.moveTo(cx + 56, 138); g.lineTo(cx + 42, 138); g.lineTo(cx + 42, 128);
      g.stroke();
      g.fillStyle = '#ff2ea6';
      g.beginPath(); g.arc(cx - 40, 124, 4, 0, TAU); g.fill();
      g.beginPath(); g.arc(cx + 42, 126, 4, 0, TAU); g.fill();
      break;
    }
    default:
      eyes();
  }
}
function collectionSpriteBake(id, frame = 0) {
  const key = id + '|' + (frame ? 1 : 0);
  let c = _collectionCache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = 160; c.height = 160;
  paintCollectionSprite(c.getContext('2d'), id, frame ? 1 : 0);
  c._collection = { id, kind: COLLECTION_V15[id] || 'star', frame: frame ? 1 : 0 };
  if (_collectionCache.size > 40) _collectionCache.clear();
  _collectionCache.set(key, c);
  return c;
}
// Draw one collection sprite centred at (x, y); size = full height px.
// Animated: 2-frame flicker + orbiting pixel sparkles. Cheap: one
// drawImage + <=4 sparkle rects; readable down to HUD/minimap size.
function drawCollectionSprite(c, id, x, y, size, t = 0) {
  const frame = Math.floor(t * 7) % 2;
  const img = collectionSpriteBake(id, frame);
  const bob = Math.sin(t * 3.2) * size * 0.05;
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(img, x - size / 2, y - size / 2 + bob, size, size);
  c.restore();
  const def = (typeof COLLECTION_SPRITES !== 'undefined' && COLLECTION_SPRITES[id]) || null;
  const col = def ? def.color : '#45d2ff';
  for (let k = 0; k < 3; k++) {
    const a = t * 2.6 + k * TAU / 3;
    const sx = x + Math.cos(a) * size * 0.58, sy = y + bob + Math.sin(a) * size * 0.4;
    c.fillStyle = k % 2 ? '#ffffff' : col;
    const sz = Math.max(2.4, size * 0.055);
    c.fillRect(pxSnap(sx - sz / 2), pxSnap(sy - sz / 2), sz, sz);
  }
  return img;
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
  // V13: hero frames bake lazily on first access (getter + cache), so a
  // match only pays the painted bake for the heroes actually playing;
  // the full 16-hero set never sits in memory at once.
  const lazySet = (makeFrame, frames) => {
    const set = {};
    for (const frame of frames) {
      let baked = null;
      Object.defineProperty(set, frame, {
        enumerable: true,
        get() { if (!baked) baked = makeFrame(frame); return baked; }
      });
    }
    return set;
  };
  for (const [name, def] of Object.entries(CHARACTERS)) {
    sprites[name] = lazySet(
      frame => mapToCanvas(def.frames[frame], def.palette, name),
      Object.keys(def.frames));
  }
  sprites.flame = FLAME.frames.map(rows => mapToCanvas(rows, FLAME.palette, 'flame'));
  for (const [frame, rows] of Object.entries(TILES.frames)) sprites.tiles[frame] = mapToCanvas(rows, TILES.palette, 'blocks');
  for (const [frame, rows] of Object.entries(ENEMIES.frames)) sprites.enemies[frame] = mapToCanvas(rows, ENEMIES.palette, 'enemies');
  for (const [frame, rows] of Object.entries(ITEM_ICONS.frames)) sprites.items[frame] = mapToCanvas(rows, ITEM_ICONS.palette, 'items');
  // V12.6: Eduard transformation forms — same frames, hair recoloured
  // gold (stage 1), brighter + glowing eyes/briefs (2), max glow (3).
  // Procedural hair spikes/aura/lightning are drawn in drawPlayer, so
  // every animation (run/jump/pound/win/...) shows the form.
  const eduardDef = CHARACTERS.eduard;
  if (eduardDef) {
    const recolor = (rows, map) => rows.map(r => [...r].map(ch => map[ch] || ch).join(''));
    const formMaps = [
      { H: 'Y', h: 'y', u: 'I' },
      { H: 'Y', h: 'c', u: 'I', E: 'I', B: 'J' },
      { H: 'I', h: 'Y', u: 'W', E: 'I', B: 'J', S: 'L', A: 'L' }
    ];
    formMaps.forEach((map, i) => {
      sprites['eduardForm' + (i + 1)] = lazySet(
        frame => mapToCanvas(recolor(eduardDef.frames[frame], map), eduardDef.palette, 'eduard'),
        Object.keys(eduardDef.frames));
    });
  }
  // Fire-form tinted copies of every character (warm orange wash),
  // also lazy: tinting a baked painted frame only when first drawn.
  for (const name of Object.keys(CHARACTERS)) {
    const baseSet = sprites[name];
    sprites[name + 'Fire'] = lazySet(
      frame => tinted(baseSet[frame], '#ff6e28', 0.42),
      Object.keys(CHARACTERS[name].frames));
  }
  return sprites;
}

// --- theme / mood -------------------------------------------------------
const KNOWN_DECO = new Set(['flowers', 'crystals', 'snow', 'torches', 'pipes', 'ghost', 'fortress',
  'clouds', 'desert', 'jungle', 'beach', 'volcano', 'mushrooms', 'night', 'cybercity', 'christmas']);
// Deco aliases other packages may use for the cyberpunk city map.
const DECO_ALIASES = { cyber: 'cybercity', neon: 'cybercity', city: 'cybercity', cyberpunk: 'cybercity' };
const DEFAULT_THEME = {
  skyTop: '#65bfff', skyBottom: '#dff6ff', ground: '#9b5a2e', groundDark: '#b8733b',
  top: '#42b84f', topLight: '#65d86c', hill: '#69bd62', hillDark: '#4da653',
  accent: '#ff6b9d', deco: 'flowers', sun: '#fff3b0', dark: false
};
function themeOf(match) {
  const t = (match && match.course && match.course.theme) || {};
  const theme = { ...DEFAULT_THEME, ...t };
  if (DECO_ALIASES[theme.deco]) theme.deco = DECO_ALIASES[theme.deco];
  if (match && match.course && match.course.id === 'cybercity') theme.deco = 'cybercity';
  if (!KNOWN_DECO.has(theme.deco)) theme.deco = 'flowers';
  return theme;
}
// Light mood per deco: how dark the scene is, and the ambient tint.
function moodOfDeco(theme) {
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
    case 'christmas': return { darkness: 0.38, tint: 'rgba(90,50,20,.14)', celestial: 'moon' };
    case 'cybercity': return { darkness: 0.4, tint: 'rgba(70,30,110,.15)', celestial: 'moon' };
    default: return { darkness: theme.dark ? 0.45 : 0, tint: theme.dark ? 'rgba(20,30,80,.14)' : null, celestial: theme.dark ? 'moon' : 'sun' };
  }
}

// Theme weather/mood fields (Paket D) refine the deco mood:
// mood 'night'/'dusk'/'day', weather 'rain' darkens + cools the scene.
function moodOf(theme) {
  const mood = { ...moodOfDeco(theme) };
  if (theme.mood === 'night') {
    mood.darkness = Math.max(mood.darkness, 0.45);
    if (mood.celestial === 'sun') mood.celestial = 'moon';
    mood.tint = mood.tint || 'rgba(20,30,80,.16)';
  } else if (theme.mood === 'dusk') {
    mood.darkness = Math.max(mood.darkness, 0.22);
    if (mood.celestial === 'sun') mood.celestial = 'duskSun';
  } else if (theme.mood === 'day') {
    mood.darkness = Math.min(mood.darkness, 0.08);
    if (mood.celestial === 'moon') mood.celestial = 'sun';
  }
  if (theme.weather === 'rain') {
    mood.darkness = Math.max(mood.darkness, 0.34);
    mood.tint = 'rgba(40,60,110,.16)';
  } else if (theme.weather === 'snow') {
    mood.tint = mood.tint || 'rgba(190,220,255,.10)';
  } else if (theme.weather === 'ash' || theme.weather === 'embers') {
    mood.tint = mood.tint || 'rgba(90,40,20,.14)';
  }
  return mood;
}

// --- parallax layer strips (pre-rendered per theme, tiled) --------------
const STRIP_W = 1536;
// V9 seam fix, two parts:
// 1) Every strip painter runs once into a canvas widened by
//    STRIP_OVERFLOW on both sides; the parts painted beyond the left /
//    right edge are then composited onto the opposite edge. Any shape
//    crossing an edge (rainbow, volcano, tree, star, sparkle, ...) is
//    therefore continued on the other side with identical
//    rasterisation, so strip start/end are pixel-continuous by
//    construction. (Painting three shifted copies into the strip
//    itself does NOT work: opaque full-strip fills like the sky
//    gradient erase the wrap copy painted before them.) Painters must
//    NOT wrap-draw motifs themselves (that double-drew translucent
//    shapes near the seam and bunched extra motifs at the wrap point).
// 2) The cached strip carries STRIP_PAD wrapped columns on both sides
//    (copies of the opposite edge). When tiles are drawn at fractional
//    camera offsets / scaled, the canvas filter samples those wrapped
//    pixels instead of transparency, so no hairline gap or flickering
//    seam column appears between neighbouring tiles.
const STRIP_PAD = 8;
const STRIP_OVERFLOW = 640; // > widest motif half-width (rainbow/volcano)
// World-x origins of the strip tiles covering [camX, camX + viewW].
// Consecutive origins differ by exactly STRIP_W (padded draws overlap
// by 2*STRIP_PAD with identical wrapped content).
function stripTilePositions(camX, factor, viewW) {
  const startX = camX - mod(camX * factor, STRIP_W);
  const xs = [];
  for (let x = startX - STRIP_W; x < camX + viewW + 40; x += STRIP_W) xs.push(x);
  return xs;
}
// V40 Loop-Lock: Hintergrund-Periode entspricht Map-Laenge. Offset
// avanciert pro Map-Runde exakt um cycles*Periode (ganzzahlig), damit
// nach dem Loopen dasselbe Bild steht - kein Flackern/Springen.
// Smoothstep-Korrektur verteilt die Differenz ueber die Runde.
export const FOREGROUND_OBJECTS_V53=false; // Leon: keine Objekte vor der Spielebene (alle Maps)
export const BG_LOOP_V40={style:'loop-locked-3d-deco-v40',stripW:STRIP_W,layers:{sky:.06,far:.10,mid:.28,near:.55,kulisse:.5,depth3d:.68,deco:.62,fore:1.22}};
// V42: Hintergrund ebenfalls 3-dimensional, Layering + Pixel-Art bleiben.
// Extrusion (Front/Top/Seite) wird in die Parallax-Strips gebacken:
// null Frame-Kosten, Loop-Lock/Nahtlosigkeit unveraendert.
export const BG_3D_V43={style:'dense-pixel-city-3d-assets-v43',detail:'windows-lights-reflections',assets3d:true};
// V63: Licht-Maske in voller Canvas-Groesse (keine dunkle Haelfte/
// Kante), Dunkelheit auf 32% reduziert = alles beleuchtet wie der
// hellere Bereich, Vignette weich statt dunkler Raender.
export const LIGHTING_V63={style:'full-canvas-bright-lighting-v63',maskFullCanvas:true,darknessScale:.32,vignetteAlpha:.16};

export const LIFE_V44={style:'living-pixel-3d-life-v44',spacing:256,factor:.62,scenes:{
 flowers:['bike','chess','picnic','dance','eat','run','ball','garden'],
 crystals:['cart','chess','drink','eat','run','dance','read','ball'],
 snow:['ski','sled','skate','drink','chess','dance','run','eat'],
 torches:['carriage','chess','eat','drink','dance','run','ball','smoke'],
 pipes:['bike','swim','dance','chess','eat','run','ball','drink'],
 ghost:['chess','read','smoke','dance','drink','run','ball','eat'],
 fortress:['carriage','chess','eat','drink','dance','run','ball','smoke'],
 clouds:['airship','swim','dance','chess','picnic','run','ball','drink'],
 desert:['car','drink','chess','dance','eat','run','swim','smoke'],
 jungle:['swim','dance','eat','run','ball','boat','chess','drink'],
 beach:['swim','boat','dance','eat','drink','run','ball','bike'],
 volcano:['car','barbecue','drink','chess','dance','run','smoke','ball'],
 mushrooms:['picnic','dance','chess','eat','drink','run','ball','swim'],
 night:['car','smoke','drink','chess','dance','read','run','eat'],
 cybercity:['car','bike','smoke','eat','drink','dance','run','chess'],
 christmas:['sled','skate','drink','eat','dance','chess','run','ball']}};
export const ASSETS_V46={style:'detailed-isometric-voxel-assets-v46',baked:true,house:['windows','frames','curtains','door','knob','steps','roof-tiles','chimney','smoke','balcony','flower-boxes','bricks','sign'],car:['body','cabin','windows','wheels','hubcaps','headlights','taillights','grille','bumpers','mirrors','door-lines','handles','exhaust'],person:['head','hair','face','torso','clothing','arms','legs','shoes','activity-props'],activities:['walk','run','dance','eat','drink','chess','read','ball','garden','wave']};
export const ATMOSPHERE_V47={style:'dense-isometric-voxel-atmosphere-v47',dense:true,spacing:{far:192,mid:128,near:128},animations:{christmas:['string-lights','snow-sparkle','chimney-smoke','lantern-glow','choir-notes','ice-sparkle'],cybercity:['neon-flicker','hologram','drone','rain-reflections','traffic-lights','window-blink'],all:['twinkle-lights','smoke','birds','glow','life']},fill:['house','car','person','tree','bush','lamp','path','props']};
export const BG_HEIGHT_V48={style:'raised-kulisse-thin-ground-v48',raise:96,groundSurface:624,layerBaseY:[560,592,620,VIEW_H+6],depthBaseY:[560,592,620,VIEW_H+6],isoBaseY:[556,588,612],dynamicBaseY:{depth:618,kulisse:614,atmosphere:602,life:632,deco:616},horizon:.84,floorDepth:.16};
export const ITEM_BOX_V49={style:'simple-cube-item-box-v49',cube:true,extrusion:false,platform:false,types:['question','ropeArrow']};
// V50 Proportionen: Haus immer viel groesser als Mensch. Nominale
// Iso-Masse bei sc=1: Haus ~216px hoch, Tuer 48px, Mensch 130px ->
// Mensch x0.30 = ~39px (0.81x Tuer, 0.18x Haus), Auto x0.62 =
// ~84x48px (2.2 Menschenlaengen, 1.2 Menschenhoehen).
export const PROPORTIONS_V50={style:'tiny-background-people-house-scale-v50',isoHouseHeight:216,isoDoorHeight:48,isoPersonScale:.30,isoPersonHeight:39,isoCarScale:.62,isoCarWidth:84,isoCarHeight:48,dynamicPersonScale:.78,dynamicPersonHeight:39,kulisseHouseHeight:172,lifeCarScale:.82};
export const ISO_V45={style:'isometric-voxel-assets-v47',spacing:{far:192,mid:128,near:128},baked:true,assets:{
 flowers:['tree','house','bush','car','person','path'],crystals:['crystal','house','rock','car','person','path'],snow:['pine','house','rock','car','person','path'],
 torches:['tower','house','rock','car','person','path'],pipes:['tree','house','bush','car','person','path'],ghost:['deadtree','house','rock','car','person','path'],
 fortress:['tower','house','rock','car','person','path'],clouds:['tree','house','bush','car','person','path'],desert:['cactus','house','rock','car','person','path'],
 jungle:['tree','house','bush','car','person','path'],beach:['palm','house','bush','car','person','path'],volcano:['rock','house','crystal','car','person','path'],
 mushrooms:['mushroom','house','bush','car','person','path'],night:['pine','house','rock','car','person','path'],cybercity:['tower','house','lamp','car','person','path'],
 christmas:['pine','house','bush','car','person','path']}};
export const BG_3D_V42={style:'layered-pixel-3d-background-v42',baked:true,pixelArt:true,layering:true,depth:{far:[16,-11],mid:[24,-16],near:[34,-22],fore:[44,-28]},spacing:{far:384,mid:256,near:192,fore:384},layers:BG_LOOP_V40.layers};
export function loopCycles(mapW,factor,period=STRIP_W){return Math.max(0,Math.round((mapW||STRIP_W)*factor/period));}
export function loopOffset(camX,mapW,factor,period=STRIP_W){
  if(!mapW||mapW<=0)return camX*factor;
  const delta=loopCycles(mapW,factor,period)*period-mapW*factor;
  const u=camX/mapW,n=Math.floor(u),fr=u-n,sm=fr*fr*(3-2*fr);
  return camX*factor+delta*(n+sm);
}
function stripTilePositionsOffset(camX,offset,viewW){
  const startX=camX-mod(offset,STRIP_W);const xs=[];
  for(let x=startX-STRIP_W;x<camX+viewW+40;x+=STRIP_W)xs.push(x);return xs;
}
const _stripCache = new Map();

function paintSky(g, theme, deco, mood) {
  // V15: saturated pixel sky. Bright maps: lush warm daylight with
  // pixel cloud clusters + god rays. Gloomy maps (second reference):
  // pink-orange dusk gradient over deep indigo, dark flat cloud bands
  // with neon-lit undersides, accent/accent2 glow pooling at the
  // horizon. Painted into the widened strip canvas (stripsFor), so
  // shapes crossing the edge continue pixel-identically: no seam.
  const dark = mood.darkness > 0.3;
  const dusk = isDusk(theme, deco, mood);
  const warmDusk = WARM_DUSK_DECOS.has(deco);
  const accent2 = accent2Of(theme);
  const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
  if (dusk) {
    // Deep indigo zenith -> violet -> pink -> orange dusk band.
    grad.addColorStop(0, saturate(mix(theme.skyTop, '#12082e', 0.55), 0.25));
    grad.addColorStop(0.3, saturate(mix(theme.skyTop, '#3d1a6e', 0.45), 0.3));
    grad.addColorStop(0.47, saturate(mix(theme.accent, '#ff2e88', warmDusk ? 0.18 : 0.42), 0.3));
    grad.addColorStop(0.63, saturate(mix(accent2, '#ff7a2e', warmDusk ? 0.3 : 0.45), 0.32));
    grad.addColorStop(0.82, saturate(mix(theme.skyBottom, '#ffb703', 0.3), 0.25));
    grad.addColorStop(1, saturate(mix(theme.skyBottom, '#ffb703', 0.18), 0.22));
  } else {
    grad.addColorStop(0, saturate(theme.skyTop, 0.3, 0.2));
    grad.addColorStop(0.45, saturate(mix(theme.skyTop, theme.skyBottom, 0.45), 0.26, 0.3));
    grad.addColorStop(0.78, saturate(mix(theme.skyTop, theme.skyBottom, 0.82), 0.2, 0.55));
    grad.addColorStop(1, saturate(theme.skyBottom, 0.16, 0.7));
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, STRIP_W, VIEW_H);
  // Stepped dither bands across the gradient (pixel-art sky, no smooth
  // digital ramp): alternating cluster rows in accent / accent2 tints.
  for (let band = 0; band < 5; band++) {
    const by = 70 + band * 118;
    const col = band % 2 ? accent2 : theme.accent;
    pxDither(g, 0, by, STRIP_W, 24, rgba(col, dusk ? 0.10 : 0.05), 1600 + band * 97, 10);
  }
  // Horizon glow: warm light (bright) or neon accent+accent2 (dusk).
  const glowCol = dusk ? theme.accent : (theme.sun || '#fff3b0');
  const horizon = g.createLinearGradient(0, VIEW_H - 300, 0, VIEW_H);
  horizon.addColorStop(0, rgba(glowCol, 0));
  horizon.addColorStop(0.62, rgba(accent2, dusk ? 0.20 : 0.10));
  horizon.addColorStop(1, rgba(glowCol, dusk ? 0.30 : 0.32));
  g.fillStyle = horizon;
  g.fillRect(0, VIEW_H - 300, STRIP_W, 300);
  // Pixel cluster texture over the whole sky (tiny details everywhere).
  pxSpeckle(g, 0, 0, STRIP_W, VIEW_H * 0.8,
    [rgba('#ffffff', dusk ? 0.05 : 0.09), rgba(accent2, 0.07), rgba(theme.accent, 0.06)],
    1700, 90, 4);
  if (dusk) {
    // Dark flat cloud bands with neon undersides (pink/orange/cyan),
    // three depth rows; stepped pixel edges, deterministic placement.
    const rimCols = [theme.accent, accent2, '#22e6ff', '#ff7a2e'];
    for (let row = 0; row < 3; row++) {
      const baseY = 64 + row * 104;
      const n = 4 + row;
      for (let i = 0; i < n; i++) {
        const cx = (i + 0.5) * (STRIP_W / n) + (hash01(i + row * 9, 1801) - 0.5) * 130;
        const cy = baseY + hash01(i + row * 9, 1802) * 44;
        const w = 230 + hash01(i + row * 9, 1803) * 240 - row * 26;
        const h = 20 + hash01(i + row * 9, 1804) * 16;
        const body = mix('#0d0a26', theme.skyTop, 0.24 + row * 0.1);
        pxBlob(g, cx, cy, w / 2, h, rgba(body, 0.82));
        pxBlob(g, cx - w * 0.22, cy - h * 0.42, w * 0.3, h * 0.72, rgba(body, 0.7));
        // Neon rim light along the underside + dithered falloff.
        const rim = rimCols[(i + row) % rimCols.length];
        g.fillStyle = rgba(rim, 0.5);
        g.fillRect(pxSnap(cx - w * 0.42), pxSnap(cy + h * 0.72), pxSnap(w * 0.84), 4);
        pxDither(g, cx - w * 0.42, cy + h * 0.72 + 5, w * 0.84, 18,
          rgba(rim, 0.16), 1850 + i * 13 + row * 101, 6);
      }
    }
  }
  // Aurora ribbons on cold / night skies (integer sine periods = periodic).
  if (deco === 'night' || deco === 'snow' || deco === 'crystals' || deco === 'ghost') {
    const bands = [['#51ffb0', 0.13, 118, 2, 0], ['#45d2ff', 0.10, 162, 3, 1.7], ['#9775fa', 0.08, 204, 2, 3.4]];
    g.lineCap = 'round';
    for (const [col, alpha, baseY, cycles, phase] of bands) {
      g.strokeStyle = rgba(col, alpha);
      g.lineWidth = 30;
      g.beginPath();
      for (let x = 0; x <= STRIP_W; x += 32) {
        const y = baseY + Math.sin((x / STRIP_W) * TAU * cycles + phase) * 34;
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      g.strokeStyle = rgba(col, alpha * 1.7);
      g.lineWidth = 7;
      g.stroke();
    }
  }
  // Slanted warm god rays on lush / bright maps (periodic spacing),
  // alternating warm gold and accent2 tint, dithered edges.
  if (!dusk) {
    for (let i = 0; i < 4; i++) {
      const x = i * 384 + 90;
      g.fillStyle = i % 2 ? rgba(accent2, 0.05) : 'rgba(255,240,180,.075)';
      g.beginPath();
      g.moveTo(x, -10); g.lineTo(x + 120, -10); g.lineTo(x + 330, VIEW_H); g.lineTo(x + 150, VIEW_H);
      g.closePath(); g.fill();
      pxSpeckle(g, x + 60, 40, 190, VIEW_H - 160,
        ['rgba(255,246,200,.20)', rgba(accent2, 0.14)], 1900 + i * 77, 42, 4);
    }
  }
  if (deco === 'cybercity') {
    // Searchlight beams + neon haze bands over the skyline.
    for (let i = 0; i < 3; i++) {
      const x = i * 512 + 180;
      const beam = g.createLinearGradient(x, VIEW_H, x + 260, 0);
      beam.addColorStop(0, i % 2 ? 'rgba(255,46,136,.14)' : 'rgba(34,230,255,.14)');
      beam.addColorStop(1, 'rgba(34,230,255,0)');
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(x - 16, VIEW_H); g.lineTo(x + 16, VIEW_H);
      g.lineTo(x + 330, -10); g.lineTo(x + 190, -10);
      g.closePath(); g.fill();
    }
    for (const [y, col] of [[470, 'rgba(255,46,136,.10)'], [540, 'rgba(34,230,255,.10)'], [610, 'rgba(123,47,247,.12)']]) {
      g.fillStyle = col;
      g.fillRect(0, y, STRIP_W, 34);
    }
  }
  if (dark || deco === 'night' || deco === 'ghost') {
    // Star field with colour temperature variety + a few cross sparkles
    // (twinkle is added dynamically on top).
    for (let i = 0; i < 170; i++) {
      const x = hash01(i, 11) * STRIP_W, y = hash01(i, 12) * 450;
      const r = hash01(i, 13) < 0.12 ? 2.6 : 1.5;
      const tint = hash01(i, 15);
      g.fillStyle = tint < 0.3 ? `rgba(190,220,255,${0.35 + hash01(i, 14) * 0.6})`
        : tint < 0.45 ? `rgba(255,232,190,${0.35 + hash01(i, 14) * 0.6})`
        : `rgba(255,255,255,${0.35 + hash01(i, 14) * 0.6})`;
      g.fillRect(x, y, r, r);
      if (i % 23 === 0) { // tiny 4-point sparkle
        g.fillRect(x - 4, y + r / 2 - 0.7, 9 + r, 1.4);
        g.fillRect(x + r / 2 - 0.7, y - 4, 1.4, 9 + r);
      }
    }
    if (deco === 'night') {
      // Milky way: soft diagonal band of faint dots.
      for (let i = 0; i < 280; i++) {
        const t = hash01(i, 21);
        const x = t * STRIP_W, y = 60 + t * 300 + (hash01(i, 22) - 0.5) * 90;
        g.fillStyle = `rgba(200,220,255,${0.05 + hash01(i, 23) * 0.16})`;
        g.beginPath(); g.arc(x, y, 1 + hash01(i, 24) * 2.6, 0, TAU); g.fill();
      }
    }
  }
  if (deco === 'clouds' || deco === 'flowers' || deco === 'beach') {
    // Rainbow arcs (soft, behind everything) + pale outer halo arc.
    const cols = ['#ff6b6b', '#ffa53e', '#ffd83d', '#51cf66', '#3ec6ff', '#9775fa'];
    g.globalAlpha = deco === 'clouds' ? 0.5 : 0.28;
    cols.forEach((col, i) => {
      g.strokeStyle = col; g.lineWidth = 17;
      g.beginPath(); g.arc(STRIP_W * 0.72, 700, 560 - i * 18, Math.PI, TAU); g.stroke();
    });
    g.globalAlpha = 0.16;
    g.strokeStyle = '#ffffff'; g.lineWidth = 30;
    g.beginPath(); g.arc(STRIP_W * 0.72, 700, 588, Math.PI, TAU); g.stroke();
    g.globalAlpha = 1;
  }
  if (deco === 'volcano') {
    // Dark smoke banks drifting across the top of the sky.
    for (let i = 0; i < 6; i++) {
      const x = i * 256 + hash01(i, 35) * 110, y = 34 + hash01(i, 36) * 90, sc = 0.9 + hash01(i, 37) * 0.9;
      g.fillStyle = 'rgba(46,32,34,.55)';
      g.beginPath();
      g.ellipse(x, y, 120 * sc, 34 * sc, 0, 0, TAU);
      g.ellipse(x + 84 * sc, y + 12 * sc, 86 * sc, 27 * sc, 0, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,140,70,.14)';
      g.beginPath(); g.ellipse(x + 10, y + 24 * sc, 104 * sc, 15 * sc, 0, 0, Math.PI); g.fill();
    }
  }
  if (!dark) {
    // Pixel cloud clusters: stepped white puffs, blue shade, warm
    // sunlit underside in accent2 tint (baked, deterministic).
    for (let i = 0; i < 7; i++) {
      const x = i * 220 + hash01(i, 31) * 90, y = 62 + hash01(i, 32) * 200;
      const sc = 0.8 + hash01(i, 33) * 0.95;
      pxBlob(g, x, y + 12 * sc, 76 * sc, 20 * sc, 'rgba(120,165,220,.34)');
      pxBlob(g, x, y, 74 * sc, 24 * sc, 'rgba(255,255,255,.88)');
      pxBlob(g, x + 54 * sc, y + 7 * sc, 52 * sc, 18 * sc, 'rgba(255,255,255,.82)');
      pxBlob(g, x - 56 * sc, y + 9 * sc, 46 * sc, 16 * sc, 'rgba(255,255,255,.78)');
      pxBlob(g, x - 18 * sc, y - 14 * sc, 40 * sc, 17 * sc, 'rgba(255,255,255,.92)');
      g.fillStyle = rgba(accent2, 0.20);
      g.fillRect(pxSnap(x - 62 * sc), pxSnap(y + 17 * sc), pxSnap(124 * sc), 5);
      pxSpeckle(g, x - 70 * sc, y - 22 * sc, 150 * sc, 40 * sc,
        ['rgba(255,255,255,.9)', 'rgba(190,220,255,.55)'], 1950 + i * 31, 16, 4);
    }
    // Thin streak clouds as stepped pixel dashes.
    for (let i = 0; i < 9; i++) {
      const x = hash01(i, 38) * STRIP_W, y = 36 + hash01(i, 39) * 240;
      const len = 110 + hash01(i, 40) * 150;
      g.fillStyle = 'rgba(255,255,255,.30)';
      g.fillRect(pxSnap(x), pxSnap(y), pxSnap(len), 6);
      g.fillStyle = rgba(accent2, 0.14);
      g.fillRect(pxSnap(x + 14), pxSnap(y + 7), pxSnap(len * 0.7), 4);
    }
  } else {
    // Enclosed / night maps: darkness pooling at the top + baked dust.
    const topShade = g.createLinearGradient(0, 0, 0, 240);
    topShade.addColorStop(0, 'rgba(4,6,18,.42)');
    topShade.addColorStop(1, 'rgba(4,6,18,0)');
    g.fillStyle = topShade;
    g.fillRect(0, 0, STRIP_W, 240);
    for (let i = 0; i < 60; i++) {
      const x = hash01(i, 43) * STRIP_W, y = hash01(i, 44) * VIEW_H;
      g.fillStyle = `rgba(220,232,255,${0.04 + hash01(i, 45) * 0.09})`;
      g.beginPath(); g.arc(x, y, 1.2 + hash01(i, 46) * 2.4, 0, TAU); g.fill();
    }
  }
}

// Silhouette painters; x is wrapped by caller for seamless tiling.
function silHill(g, x, baseY, r, color) {
  g.fillStyle = color;
  g.beginPath(); g.ellipse(x, baseY, r, r * 0.44, 0, Math.PI, TAU); g.fill();
  g.fillRect(x - r, baseY - 2, r * 2, VIEW_H - baseY + 2);
  // V15: crest light + cluster texture so hills are not flat shapes.
  g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3.4; g.lineCap = 'round';
  g.beginPath(); g.ellipse(x, baseY, r * 0.96, r * 0.42, 0, Math.PI * 1.12, Math.PI * 1.72); g.stroke();
  pxSpeckle(g, x - r * 0.85, baseY - r * 0.4, r * 1.7, r * 0.42,
    ['rgba(255,255,255,.20)', 'rgba(0,0,0,.18)'], Math.round(x) + 2800, 34, 6);
}
function silMountain(g, x, baseY, w, h, color, snowCol) {
  pxMountain(g, x, baseY, w, h, color, 'rgba(255,255,255,.55)', snowCol,
    Math.round(x / 10), '#ffcd6e');
}
function silTree(g, x, baseY, s, color, trunk) {
  // V15 lush cluster tree (bigger canopy than the old 3-circle tree).
  pxTree(g, x, baseY, s * 0.62, {
    leaf: saturate(color, 0.28), leafHi: saturate(shade(color, 1.32), 0.3, 0.5),
    leafDark: shade(color, 0.6), trunk,
    accent: '#ffd83d', accent2: '#ff8fb3'
  }, Math.round(x / 8));
}
function silPine(g, x, baseY, s, color, trunk) {
  pxPine(g, x, baseY, s * 0.78, {
    leaf: saturate(color, 0.26), leafHi: saturate(shade(color, 1.34), 0.3, 0.4),
    leafDark: shade(color, 0.58), trunk, accent: '#ffd83d', accent2: '#ff8fb3'
  }, Math.round(x / 8), false);
}
function silPalm(g, x, baseY, s, color, trunk) {
  g.strokeStyle = trunk; g.lineWidth = 9 * s; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, baseY); g.quadraticCurveTo(x + 14 * s, baseY - 70 * s, x + 34 * s, baseY - 118 * s); g.stroke();
  g.strokeStyle = color; g.lineWidth = 7 * s;
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * (0.04 + i * 0.13);
    g.beginPath(); g.moveTo(x + 34 * s, baseY - 118 * s);
    g.quadraticCurveTo(x + 34 * s + Math.cos(a) * 44 * s, baseY - 118 * s - Math.sin(a) * 30 * s,
      x + 34 * s + Math.cos(a) * 72 * s, baseY - 118 * s - Math.sin(a) * 30 * s + 26 * s);
    g.stroke();
    // Leaf cluster blobs along each frond (pixel palm, not lines only).
    pxBlob(g, x + 34 * s + Math.cos(a) * 52 * s,
      baseY - 118 * s - Math.sin(a) * 30 * s + 12 * s, 12 * s, 7 * s, saturate(color, 0.3));
  }
  // Coconuts + trunk rings.
  g.fillStyle = '#8a5a33';
  for (const [dx, dy] of [[26, -108], [40, -104], [33, -98]]) {
    g.beginPath(); g.arc(x + dx * s, baseY + dy * s, 6.4 * s, 0, TAU); g.fill();
  }
  pxSpeckle(g, x - 6 * s, baseY - 112 * s, 34 * s, 108 * s,
    ['rgba(0,0,0,.26)', 'rgba(255,255,255,.18)'], Math.round(x) + 2900, 18, 5);
}
function silCactus(g, x, baseY, s, color) {
  g.fillStyle = color;
  const w = 20 * s;
  g.beginPath(); g.roundRect(x - w / 2, baseY - 96 * s, w, 96 * s, w / 2); g.fill();
  g.beginPath(); g.roundRect(x - w / 2 - 20 * s, baseY - 72 * s, 13 * s, 40 * s, 7 * s); g.fill();
  g.fillRect(x - w / 2 - 20 * s, baseY - 44 * s, 22 * s, 12 * s);
  g.beginPath(); g.roundRect(x + w / 2 + 8 * s, baseY - 84 * s, 13 * s, 44 * s, 7 * s); g.fill();
  g.fillRect(x + w / 2 - 2 * s, baseY - 52 * s, 22 * s, 12 * s);
  // Ribs, spines, flower crown.
  g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2.2;
  for (const dx of [-0.26, 0, 0.26]) {
    g.beginPath(); g.moveTo(x + w * dx, baseY - 92 * s);
    g.lineTo(x + w * dx, baseY - 6 * s); g.stroke();
  }
  pxSpeckle(g, x - 30 * s, baseY - 96 * s, 60 * s, 92 * s,
    ['rgba(255,255,255,.55)', saturate(color, 0.4)], Math.round(x) + 2950, 22, 4);
  g.fillStyle = '#ff6b9d';
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * TAU;
    g.beginPath(); g.arc(x + Math.cos(a) * 6 * s, baseY - 100 * s + Math.sin(a) * 6 * s, 4.4 * s, 0, TAU); g.fill();
  }
  g.fillStyle = '#ffd83d';
  g.beginPath(); g.arc(x, baseY - 100 * s, 4 * s, 0, TAU); g.fill();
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
  // V15 mushroom house: cap cluster texture, gills, warm window + door.
  pxSpeckle(g, x - 54 * s, baseY - 112 * s, 108 * s, 34 * s,
    ['rgba(255,255,255,.5)', 'rgba(0,0,0,.16)'], Math.round(x) + 3000, 26, 6);
  g.strokeStyle = 'rgba(120,80,50,.55)'; g.lineWidth = 2;
  for (let gx = -44; gx <= 44; gx += 11) {
    g.beginPath(); g.moveTo(x + gx * s, baseY - 80 * s);
    g.lineTo(x + gx * 1.14 * s, baseY - 70 * s); g.stroke();
  }
  if (s > 0.55) {
    warmWindow(g, x - 26 * s, baseY - 58 * s, 17 * s, 20 * s, '#ffcd6e', Math.round(x));
    g.fillStyle = '#7a4a2e';
    g.beginPath();
    g.moveTo(x + 4 * s, baseY); g.lineTo(x + 4 * s, baseY - 34 * s);
    g.arc(x + 14 * s, baseY - 34 * s, 10 * s, Math.PI, TAU);
    g.lineTo(x + 24 * s, baseY); g.closePath(); g.fill();
    g.fillStyle = '#ffd83d';
    g.beginPath(); g.arc(x + 20 * s, baseY - 20 * s, 2.6 * s, 0, TAU); g.fill();
  }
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
  // Facet lines, glow speckles, small satellite shards.
  g.strokeStyle = rgba(hi, 0.75); g.lineWidth = Math.max(1.6, 2.4 * s);
  g.beginPath();
  g.moveTo(x - 12 * s, baseY); g.lineTo(x + 2 * s, baseY - 70 * s);
  g.moveTo(x + 16 * s, baseY); g.lineTo(x + 8 * s, baseY - 96 * s);
  g.stroke();
  pxSpeckle(g, x - 20 * s, baseY - 100 * s, 62 * s, 96 * s,
    ['rgba(255,255,255,.85)', rgba(hi, 0.7)], Math.round(x) + 3100, 20, 4);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x - 34 * s, baseY); g.lineTo(x - 26 * s, baseY - 40 * s);
  g.lineTo(x - 16 * s, baseY); g.closePath(); g.fill();
}
function silTower(g, x, baseY, w, h, color, roof, winCol, seed) {
  g.fillStyle = color;
  g.fillRect(x - w / 2, baseY - h, w, h);
  for (let bx = x - w / 2; bx < x + w / 2 - 8; bx += 20) g.fillRect(bx, baseY - h - 16, 12, 16);
  if (roof) {
    g.fillStyle = roof;
    g.beginPath(); g.moveTo(x - w / 2 - 10, baseY - h - 14); g.lineTo(x, baseY - h - 74); g.lineTo(x + w / 2 + 10, baseY - h - 14); g.closePath(); g.fill();
  }
  pxSpeckle(g, x - w / 2, baseY - h, w, h,
    ['rgba(255,255,255,.14)', 'rgba(0,0,0,.20)'], 3200 + seed * 7, 40, 6);
  if (winCol) {
    for (let i = 0; i < 7; i++) {
      const wx = x - w / 2 + 12 + hash01(seed + i, 41) * Math.max(10, w - 36);
      const wy = baseY - h + 24 + hash01(seed + i, 42) * Math.max(20, h - 66);
      warmWindow(g, wx, wy, 12, 18, i % 3 === 2 ? '#22e6ff' : winCol, seed + i);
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
  pxSpeckle(g, x - 62 * s, baseY - 118 * s, 140 * s, 116 * s,
    ['rgba(255,255,255,.12)', 'rgba(0,0,0,.20)'], 3300 + seed * 7, 36, 6);
  for (let i = 0; i < 7; i++) {
    const wx = x - 50 * s + hash01(seed + i, 51) * 100 * s;
    const wy = baseY - 102 * s + hash01(seed + i, 52) * 70 * s;
    warmWindow(g, wx, wy, 14 * s, 20 * s, i % 4 === 3 ? '#b8f1ff' : winCol, seed + i);
  }
  g.fillStyle = rgba(winCol, 0.3);
  g.beginPath(); g.arc(x + 56 * s, baseY - 168 * s, 17 * s, 0, TAU); g.fill();
  g.fillStyle = winCol;
  g.beginPath(); g.arc(x + 56 * s, baseY - 168 * s, 10 * s, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,.85)';
  g.beginPath(); g.arc(x + 52 * s, baseY - 172 * s, 3.4 * s, 0, TAU); g.fill();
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
  // Hanging warm lanterns + ghostly wisps in the branches.
  for (const [dx, dy, col] of [[-46, -112, '#ffcd6e'], [40, -134, '#b8f1ff'], [-12, -152, '#ff8fb3']]) {
    g.strokeStyle = color; g.lineWidth = 2.2 * s;
    g.beginPath(); g.moveTo(x + dx * s, baseY + dy * s);
    g.lineTo(x + dx * s, baseY + (dy + 14) * s); g.stroke();
    g.fillStyle = rgba(col, 0.28);
    g.beginPath(); g.arc(x + dx * s, baseY + (dy + 22) * s, 13 * s, 0, TAU); g.fill();
    g.fillStyle = col;
    g.fillRect(pxSnap(x + (dx - 4.4) * s), pxSnap(baseY + (dy + 14) * s), 9 * s, 13 * s);
  }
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
  // Rune dots around the ring + pedestal cluster texture.
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU;
    g.fillStyle = k % 2 ? hi : '#ffd83d';
    g.fillRect(pxSnap(x + Math.cos(a) * 46 * s - 3), pxSnap(baseY - 116 * s + Math.sin(a) * 19 * s - 3), 6, 6);
  }
  pxSpeckle(g, x - 28 * s, baseY - 94 * s, 56 * s, 90 * s,
    [rgba(hi, 0.55), 'rgba(0,0,0,.25)'], Math.round(x) + 3400, 22, 5);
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
  // Facet clusters + ember dots + warm rim on the crater.
  pxSpeckle(g, x - w * 0.4, baseY - h * 0.9, w * 0.8, h * 0.85,
    ['rgba(255,140,50,.55)', 'rgba(255,220,110,.7)', 'rgba(0,0,0,.3)'],
    Math.round(x) + 3500, 70, 6);
  g.fillStyle = 'rgba(255,230,150,.9)';
  g.fillRect(pxSnap(x - w * 0.09), pxSnap(baseY - h - 4), pxSnap(w * 0.18), 5);
}

// Abstract neon-sign glyphs: invented stroke characters (no letters,
// no brands) drawn inside a glowing sign board.
function neonGlyphs(g, x, y, w, h, col, seed) {
  g.strokeStyle = col;
  g.lineWidth = 2.6;
  g.lineCap = 'round';
  const n = Math.max(2, Math.floor(w / 17));
  for (let i = 0; i < n; i++) {
    const gx = x + 7 + i * 17, gy = y + 5, gw = 10, gh = h - 10;
    const kind = Math.floor(hash01(seed + i, 801) * 5);
    g.beginPath();
    if (kind === 0) { g.moveTo(gx, gy); g.lineTo(gx + gw, gy); g.moveTo(gx + gw / 2, gy); g.lineTo(gx + gw / 2, gy + gh); g.moveTo(gx, gy + gh); g.lineTo(gx + gw, gy + gh); }
    else if (kind === 1) { g.moveTo(gx, gy + gh); g.lineTo(gx + gw / 2, gy); g.lineTo(gx + gw, gy + gh); g.moveTo(gx + 2, gy + gh * 0.62); g.lineTo(gx + gw - 2, gy + gh * 0.62); }
    else if (kind === 2) { g.arc(gx + gw / 2, gy + gh / 2, gw / 2, 0, TAU); g.moveTo(gx + gw / 2, gy); g.lineTo(gx + gw / 2, gy + gh); }
    else if (kind === 3) { g.moveTo(gx, gy); g.lineTo(gx + gw, gy + gh * 0.4); g.lineTo(gx, gy + gh * 0.7); g.lineTo(gx + gw, gy + gh); }
    else { g.moveTo(gx + gw / 2, gy); g.lineTo(gx + gw, gy + gh / 2); g.lineTo(gx + gw / 2, gy + gh); g.lineTo(gx, gy + gh / 2); g.closePath(); }
    g.stroke();
  }
}
function silBuilding(g, x, baseY, w, h, color, seed, neonCols, layer) {
  g.fillStyle = color;
  g.fillRect(x - w / 2, baseY - h, w, h);
  g.fillRect(x - w / 2 - 4, baseY - h - 7, w + 8, 8); // roof lip
  // Lit windows (deterministic grid, warm + cyan).
  const cols = Math.max(2, Math.floor(w / 26)), rows = Math.max(3, Math.floor(h / 34));
  for (let cxI = 0; cxI < cols; cxI++) {
    for (let ry = 0; ry < rows; ry++) {
      const lit = hash01(seed * 31 + cxI * 7 + ry, 811);
      if (lit < 0.3) continue;
      g.fillStyle = lit > 0.86 ? 'rgba(34,230,255,.92)'
        : lit > 0.74 ? 'rgba(255,122,46,.92)'
        : lit > 0.64 ? 'rgba(255,46,136,.88)' : 'rgba(255,205,110,.9)';
      g.fillRect(x - w / 2 + 8 + cxI * 26, baseY - h + 13 + ry * 34, 13, 17);
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.fillRect(x - w / 2 + 10 + cxI * 26, baseY - h + 15 + ry * 34, 4, 5);
    }
  }
  pxSpeckle(g, x - w / 2, baseY - h, w, h,
    ['rgba(140,120,255,.20)', 'rgba(0,0,0,.28)'], 3600 + seed * 11, 44, 6);
  // Antenna + beacon.
  g.strokeStyle = color; g.lineWidth = 4;
  g.beginPath(); g.moveTo(x + w * 0.28, baseY - h - 6); g.lineTo(x + w * 0.28, baseY - h - 44); g.stroke();
  g.fillStyle = '#ff2e88';
  g.beginPath(); g.arc(x + w * 0.28, baseY - h - 48, 4, 0, TAU); g.fill();
  // Neon sign board on the facade (mid/near layers; far = tiny strip).
  const col = neonCols[Math.abs(seed) % neonCols.length];
  if (layer === 0) {
    g.fillStyle = col;
    g.fillRect(x - w / 2 + 6, baseY - h + 22, 5, Math.min(90, h * 0.4));
  } else {
    const sw = Math.min(w - 16, 96), sh = 30;
    const sx = x - sw / 2, sy = baseY - h + 26 + hash01(seed, 812) * Math.max(10, h * 0.3);
    g.fillStyle = rgba(col, 0.30); // neon halo pooling on the facade
    g.beginPath(); g.roundRect(sx - 9, sy - 9, sw + 18, sh + 18, 10); g.fill();
    g.fillStyle = 'rgba(10,10,26,.92)';
    g.beginPath(); g.roundRect(sx, sy, sw, sh, 6); g.fill();
    g.strokeStyle = col; g.lineWidth = 3;
    g.beginPath(); g.roundRect(sx, sy, sw, sh, 6); g.stroke();
    neonGlyphs(g, sx, sy, sw, sh, col, seed * 3 + layer);
    // Wet-street reflection smear under the sign.
    g.fillStyle = rgba(col, 0.16);
    g.fillRect(sx + 4, baseY - 4, sw - 8, 5);
  }
}



// --- V15 lush nature / architecture painters (baked into strips) -----
// Big layered trees: tapered bark-cluster trunk, branches, stepped
// pixel canopy blobs (dark base, saturated mid, warm-lit top-left),
// fruit/flower dots in accent+accent2, hanging vines + lanterns.
function pxTree(g, x, baseY, s, pal, seed = 0) {
  const trunkH = 134 * s;
  // Roots + tapered trunk with bark clusters.
  g.fillStyle = pal.trunk;
  g.beginPath();
  g.moveTo(x - 26 * s, baseY + 4); g.lineTo(x - 11 * s, baseY - trunkH);
  g.lineTo(x + 11 * s, baseY - trunkH); g.lineTo(x + 26 * s, baseY + 4);
  g.closePath(); g.fill();
  pxSpeckle(g, x - 14 * s, baseY - trunkH, 28 * s, trunkH,
    [rgba('#000000', 0.28), rgba('#ffffff', 0.14), rgba(pal.accent2, 0.10)],
    2000 + seed * 13, Math.round(16 * s), 5);
  g.fillStyle = rgba('#ffffff', 0.16);
  g.fillRect(pxSnap(x - 12 * s), pxSnap(baseY - trunkH), 5, trunkH);
  // Branches into the canopy.
  g.strokeStyle = pal.trunk; g.lineCap = 'round';
  for (const [dx, dy, lw] of [[-62, -196, 13], [58, -204, 12], [-24, -232, 10], [30, -240, 9]]) {
    g.lineWidth = lw * s;
    g.beginPath();
    g.moveTo(x, baseY - trunkH + 18 * s);
    g.quadraticCurveTo(x + dx * 0.5 * s, baseY + (dy + 46) * s, x + dx * s, baseY + dy * s);
    g.stroke();
  }
  // Canopy: dark silhouette blobs, saturated body, warm-lit crown.
  const cy = baseY - 208 * s;
  const blobs = [[0, 0, 92, 76], [-62, 30, 60, 48], [64, 26, 62, 50],
    [-34, -46, 58, 46], [38, -50, 54, 44], [0, 46, 72, 42]];
  for (const [dx, dy, rx, ry] of blobs)
    pxBlob(g, x + dx * s, cy + dy * s + 10 * s, rx * s, ry * s, pal.leafDark);
  for (const [dx, dy, rx, ry] of blobs)
    pxBlob(g, x + dx * s, cy + dy * s, rx * 0.94 * s, ry * 0.92 * s, pal.leaf);
  for (const [dx, dy, rx, ry] of blobs.slice(0, 5))
    pxBlob(g, x + (dx - 16) * s, cy + (dy - 20) * s, rx * 0.58 * s, ry * 0.52 * s, pal.leafHi);
  // Cluster texture + fruit/flower/lantern dots everywhere.
  pxSpeckle(g, x - 102 * s, cy - 86 * s, 204 * s, 168 * s,
    [rgba(pal.leafHi, 0.85), rgba(pal.leafDark, 0.8), rgba('#ffffff', 0.35)],
    2100 + seed * 17, Math.round(54 * s), 6);
  for (let i = 0; i < 16; i++) {
    const fx = x + (hash01(seed + i, 2201) - 0.5) * 184 * s;
    const fy = cy + (hash01(seed + i, 2202) - 0.42) * 168 * s;
    g.fillStyle = i % 3 === 0 ? pal.accent2 : pal.accent;
    g.fillRect(pxSnap(fx), pxSnap(fy), Math.max(4, 7 * s), Math.max(4, 7 * s));
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillRect(pxSnap(fx), pxSnap(fy), 3, 3);
  }
  // Hanging vines with leaf clusters.
  g.strokeStyle = rgba(pal.leafDark, 0.9); g.lineWidth = Math.max(2.4, 4 * s);
  for (let i = 0; i < 5; i++) {
    const vx = x + (-72 + i * 36 + hash01(seed + i, 2211) * 16) * s;
    const len = (46 + hash01(seed + i, 2212) * 62) * s;
    const vy = cy + 62 * s;
    g.beginPath(); g.moveTo(vx, vy);
    g.quadraticCurveTo(vx + 8 * s, vy + len * 0.55, vx - 3 * s, vy + len); g.stroke();
    pxBlob(g, vx, vy + len, 13 * s, 9 * s, pal.leaf);
  }
}
// Detailed pine: stepped tier clusters, snow/neon dusting, trunk.
function pxPine(g, x, baseY, s, pal, seed = 0, snow = false) {
  g.fillStyle = pal.trunk;
  g.fillRect(pxSnap(x - 7 * s), pxSnap(baseY - 42 * s), Math.max(5, 14 * s), 44 * s);
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers;
    const w = (128 - i * 21) * s, y = baseY - (30 + i * 46) * s;
    pxBlob(g, x + 5 * s, y + 8 * s, w / 2, 30 * s, pal.leafDark);
    pxBlob(g, x, y, w / 2, 30 * s, pal.leaf);
    pxBlob(g, x - w * 0.16, y - 12 * s, w * 0.3, 16 * s, pal.leafHi);
    if (snow) pxBlob(g, x - w * 0.1, y - 20 * s, w * 0.34, 9 * s, 'rgba(255,255,255,.92)');
  }
  pxSpeckle(g, x - 58 * s, baseY - 268 * s, 116 * s, 238 * s,
    [rgba(pal.leafHi, 0.8), rgba(pal.leafDark, 0.75),
     snow ? 'rgba(255,255,255,.9)' : rgba(pal.accent, 0.55)],
    2300 + seed * 19, Math.round(44 * s), 5);
}
// Treehouse: giant tree + hut high in the canopy, platform, rope
// ladder, swing, warm windows, hanging lanterns, chimney smoke.
function pxTreehouse(g, x, baseY, s, theme, deco, seed = 0, pale = 0) {
  const K = kulisseOf(deco);
  const accent2 = accent2Of(theme);
  const leafBase = deco === 'ghost' ? '#3d4a5e'
    : deco === 'christmas' || deco === 'snow' ? '#1e6b45'
    : deco === 'mushrooms' ? '#3f9e57' : saturate(theme.top, 0.3);
  const pal = {
    leaf: mix(leafBase, theme.skyBottom, pale * 0.5),
    leafHi: mix(saturate(theme.topLight || '#69db7c', 0.35, 0.4), theme.skyBottom, pale * 0.45),
    leafDark: mix(shade(leafBase, 0.58), theme.skyBottom, pale * 0.4),
    trunk: mix('#7a4a2e', theme.skyBottom, pale * 0.4),
    accent: theme.accent, accent2
  };
  pxTree(g, x, baseY, s, pal, seed);
  if (K.snowCap) {
    pxBlob(g, x - 28 * s, baseY - 278 * s, 66 * s, 18 * s, 'rgba(255,255,255,.9)');
    pxBlob(g, x + 48 * s, baseY - 256 * s, 48 * s, 14 * s, 'rgba(255,255,255,.85)');
  }
  // Platform planks + support struts.
  const platY = baseY - 156 * s, platW = 162 * s;
  g.fillStyle = mix('#8a5a33', theme.skyBottom, pale * 0.35);
  g.fillRect(pxSnap(x - platW / 2), pxSnap(platY), platW, Math.max(6, 11 * s));
  g.fillStyle = 'rgba(0,0,0,.3)';
  for (let px = x - platW / 2 + 12 * s; px < x + platW / 2 - 6; px += 18 * s)
    g.fillRect(pxSnap(px), pxSnap(platY), 3, Math.max(6, 11 * s));
  g.strokeStyle = mix('#6b4226', theme.skyBottom, pale * 0.35);
  g.lineWidth = Math.max(3, 6 * s); g.lineCap = 'round';
  for (const dir of [-1, 1]) {
    g.beginPath();
    g.moveTo(x + dir * platW * 0.44, platY + 8 * s);
    g.lineTo(x + dir * 12 * s, baseY - 96 * s);
    g.stroke();
  }
  // Hut: walls with dither texture, roof, warm windows, door.
  const hw = 134 * s, hh = 104 * s, hx = x - hw / 2, hy = platY - hh;
  const wall = mix(K.walls[Math.abs(seed) % K.walls.length], theme.skyBottom, pale * 0.5);
  const roofCol = mix(K.roofs[Math.abs(seed + 1) % K.roofs.length], theme.skyBottom, pale * 0.42);
  g.fillStyle = wall;
  g.fillRect(pxSnap(hx), pxSnap(hy), hw, hh);
  g.fillStyle = 'rgba(10,14,34,.18)';
  g.fillRect(pxSnap(hx + hw * 0.76), pxSnap(hy), hw * 0.24, hh);
  pxSpeckle(g, hx, hy, hw, hh,
    ['rgba(255,255,255,.16)', 'rgba(0,0,0,.13)', rgba(accent2, 0.10)],
    2400 + seed * 23, Math.round(30 * s), 5);
  g.strokeStyle = 'rgba(38,26,20,.75)'; g.lineWidth = Math.max(2.4, 4 * s);
  g.strokeRect(pxSnap(hx), pxSnap(hy), hw, hh);
  // Roof (cap for mushrooms, gable otherwise) + tile clusters.
  g.fillStyle = roofCol;
  if (K.roof === 'cap') {
    pxBlob(g, x, hy - 8 * s, hw * 0.72, 42 * s, roofCol);
    pxSpeckle(g, hx - 10 * s, hy - 46 * s, hw + 20 * s, 40 * s,
      ['rgba(255,255,255,.9)'], 2450 + seed, 12, 7);
  } else {
    g.beginPath();
    g.moveTo(hx - 14 * s, hy + 4 * s); g.lineTo(x, hy - 56 * s);
    g.lineTo(hx + hw + 14 * s, hy + 4 * s); g.closePath(); g.fill();
    pxSpeckle(g, hx, hy - 50 * s, hw, 48 * s,
      ['rgba(0,0,0,.20)', 'rgba(255,255,255,.18)'], 2460 + seed, Math.round(30 * s), 6);
    if (K.snowCap) {
      g.fillStyle = 'rgba(255,255,255,.95)';
      g.beginPath();
      g.moveTo(hx - 14 * s, hy + 4 * s); g.lineTo(x, hy - 56 * s);
      g.lineTo(hx + hw + 14 * s, hy + 4 * s); g.lineTo(hx + hw - 2 * s, hy + 4 * s);
      g.lineTo(x, hy - 42 * s); g.lineTo(hx + 2 * s, hy + 4 * s);
      g.closePath(); g.fill();
    }
  }
  // Chimney + pixel smoke puffs.
  const chx = hx + hw * 0.76;
  g.fillStyle = shade(wall, 0.66);
  g.fillRect(pxSnap(chx), pxSnap(hy - 52 * s), Math.max(6, 13 * s), 30 * s);
  for (let k = 0; k < 4; k++)
    pxBlob(g, chx + 8 * s + k * 9 * s, hy - 62 * s - k * 15 * s,
      (8 + k * 4) * s, (6 + k * 3) * s, `rgba(240,244,252,${0.4 - k * 0.07})`);
  // Warm windows + arched door + balcony rail.
  warmWindow(g, hx + 13 * s, hy + 20 * s, 24 * s, 30 * s, K.win, seed);
  warmWindow(g, hx + hw - 37 * s, hy + 20 * s, 24 * s, 30 * s, K.win, seed + 1);
  g.fillStyle = mix(K.trim, theme.skyBottom, pale * 0.3);
  g.beginPath();
  g.moveTo(x - 13 * s, platY); g.lineTo(x - 13 * s, platY - 40 * s);
  g.arc(x, platY - 40 * s, 13 * s, Math.PI, TAU);
  g.lineTo(x + 13 * s, platY); g.closePath(); g.fill();
  g.fillStyle = '#ffd83d';
  g.beginPath(); g.arc(x + 7 * s, platY - 24 * s, Math.max(2.4, 3.4 * s), 0, TAU); g.fill();
  g.strokeStyle = 'rgba(38,26,20,.8)'; g.lineWidth = Math.max(2, 3.4 * s);
  g.beginPath();
  g.moveTo(x - platW / 2, platY - 26 * s); g.lineTo(hx - 4 * s, platY - 26 * s);
  g.moveTo(hx + hw + 4 * s, platY - 26 * s); g.lineTo(x + platW / 2, platY - 26 * s);
  g.stroke();
  // Rope ladder down the trunk + swing from a branch.
  g.strokeStyle = 'rgba(90,62,36,.95)'; g.lineWidth = Math.max(2, 3.2 * s);
  const ladX = x + 34 * s;
  for (const dx of [-8, 8]) {
    g.beginPath(); g.moveTo(ladX + dx * s, platY + 8 * s);
    g.lineTo(ladX + dx * s - 6 * s, baseY - 6 * s); g.stroke();
  }
  g.lineWidth = Math.max(2, 3.6 * s);
  for (let ry = platY + 22 * s; ry < baseY - 12 * s; ry += 17 * s) {
    const f = (ry - platY) / Math.max(1, baseY - platY);
    g.beginPath();
    g.moveTo(ladX - 8 * s - 6 * s * f, ry); g.lineTo(ladX + 8 * s - 6 * s * f, ry);
    g.stroke();
  }
  const swX = x - 80 * s, swTop = baseY - 196 * s;
  g.strokeStyle = 'rgba(90,62,36,.9)'; g.lineWidth = Math.max(1.8, 2.8 * s);
  for (const dx of [-11, 11]) {
    g.beginPath(); g.moveTo(swX + dx * s, swTop);
    g.lineTo(swX + dx * s, swTop + 74 * s); g.stroke();
  }
  g.fillStyle = mix('#a87347', theme.skyBottom, pale * 0.3);
  g.fillRect(pxSnap(swX - 17 * s), pxSnap(swTop + 74 * s), 34 * s, Math.max(5, 8 * s));
  // Hanging lanterns in accent / accent2 (warm light points).
  for (let i = 0; i < 4; i++) {
    const lx = x + (-96 + i * 64) * s, ly = platY - 34 * s - (i % 2) * 22 * s;
    const col = i % 2 ? accent2 : theme.accent;
    g.strokeStyle = 'rgba(38,26,20,.85)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(lx, ly - 20 * s); g.lineTo(lx, ly); g.stroke();
    g.fillStyle = rgba(col, 0.26);
    g.beginPath(); g.arc(lx, ly + 7 * s, 15 * s, 0, TAU); g.fill();
    g.fillStyle = col;
    g.fillRect(pxSnap(lx - 5 * s), pxSnap(ly), Math.max(5, 10 * s), Math.max(7, 14 * s));
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.fillRect(pxSnap(lx - 2 * s), pxSnap(ly + 3 * s), 4, 5);
  }
}
// Stepped pixel mountain with facet shading, glowing ridge, snow /
// dither cap and tiny lit dots (windows / trees) on the slopes.
function pxMountain(g, x, baseY, w, h, col, hi, snowCol, seed = 0, glowCol = null) {
  const step = 14;
  for (let dx = -w / 2; dx < w / 2; dx += step) {
    const f = 1 - Math.abs(dx + step / 2) / (w / 2);
    const mh = h * Math.pow(Math.max(0, f), 0.82) *
      (0.92 + hash01(seed + Math.round(dx), 2501) * 0.14);
    g.fillStyle = dx < 0 ? col : shade(col, 0.78);
    g.fillRect(pxSnap(x + dx), pxSnap(baseY - mh), step + 1, mh + 4);
    if (snowCol && mh > h * 0.62) {
      g.fillStyle = snowCol;
      g.fillRect(pxSnap(x + dx), pxSnap(baseY - mh), step + 1,
        Math.max(6, (mh - h * 0.62) * 0.55));
    }
  }
  // Ridge highlight segments + slope cluster texture.
  g.fillStyle = hi;
  for (let dx = -w / 2; dx < 0; dx += step) {
    const f = 1 - Math.abs(dx + step / 2) / (w / 2);
    const mh = h * Math.pow(Math.max(0, f), 0.82);
    g.fillRect(pxSnap(x + dx), pxSnap(baseY - mh), step + 1, 5);
  }
  pxSpeckle(g, x - w * 0.42, baseY - h * 0.72, w * 0.84, h * 0.66,
    [rgba(hi, 0.5), 'rgba(0,0,0,.22)'], 2550 + seed * 7, 40, 6);
  if (glowCol) {
    for (let i = 0; i < 14; i++) {
      const dx = (hash01(seed + i, 2561) - 0.5) * w * 0.8;
      const f = 1 - Math.abs(dx) / (w / 2);
      const dy = hash01(seed + i, 2562) * h * Math.pow(Math.max(0, f), 0.82) * 0.8;
      g.fillStyle = rgba(glowCol, 0.85);
      g.fillRect(pxSnap(x + dx), pxSnap(baseY - 12 - dy), 5, 5);
    }
  }
}
// Lake / sea / oasis / moat / canal band with reflections of the warm
// windows + accent/accent2, pier with lanterns, boat, reeds, lilies.
function pxLake(g, theme, deco, layer, baseY, pale) {
  const kind = v15Of(deco).water;
  const accent2 = accent2Of(theme);
  const topY = baseY - (layer === 1 ? 88 : 94);
  const cols = {
    lake: ['#2fb9e8', '#1477c9', '#0b4a8f'], sea: ['#2fb9e8', '#1477c9', '#0b4a8f'],
    oasis: ['#2fe0c8', '#14a8b9', '#0b6e8f'], frozen: ['#dff4ff', '#a8d8f2', '#7fb8e0'],
    lava: ['#ffb703', '#ff7a2e', '#c22e1e'], moat: ['#3d2a6e', '#2a1a52', '#180f38'],
    pond: ['#4a7a9e', '#2e5578', '#1c3852'], canal: ['#1c2a5e', '#141c44', '#0a0f2e'],
    cloudsea: ['#ffffff', '#d8ecff', '#a8cbe8']
  }[kind] || ['#2fb9e8', '#1477c9', '#0b4a8f'];
  const grad = g.createLinearGradient(0, topY, 0, VIEW_H);
  grad.addColorStop(0, saturate(mix(cols[0], theme.skyBottom, pale * 0.4), 0.3));
  grad.addColorStop(0.4, saturate(mix(cols[1], theme.skyBottom, pale * 0.3), 0.3));
  grad.addColorStop(1, saturate(cols[2], 0.24));
  g.globalAlpha = layer === 1 ? 0.94 : 0.97;
  g.fillStyle = grad;
  g.fillRect(0, topY, STRIP_W, VIEW_H - topY);
  g.globalAlpha = 1;
  // Shoreline: bright foam / snow / glow edge with pixel steps.
  const shoreCol = kind === 'lava' ? '#ffe45e' : kind === 'frozen' || kind === 'cloudsea'
    ? '#ffffff' : 'rgba(255,255,255,.92)';
  g.fillStyle = shoreCol;
  for (let x = 0; x < STRIP_W; x += 28) {
    const wob = Math.sin((x / STRIP_W) * TAU * 6 + layer * 2) * 3;
    g.fillRect(x, pxSnap(topY + wob), 28, 5);
  }
  // Horizontal sparkle dashes (pixel water surface).
  for (let i = 0; i < 92; i++) {
    const x = hash01(i + layer * 40, 2601) * STRIP_W;
    const y = topY + 10 + hash01(i + layer * 40, 2602) * (VIEW_H - topY - 22);
    g.fillStyle = hash01(i, 2603) > 0.72 ? rgba(accent2, 0.55)
      : `rgba(255,255,255,${0.16 + hash01(i, 2604) * 0.4})`;
    g.fillRect(pxSnap(x), pxSnap(y), 10 + hash01(i, 2605) * 30, 3.4);
  }
  // Vertical reflection streaks: warm windows + accent/accent2 neon,
  // wobbling segments that fade with depth (the mirror of the town).
  const reflCols = ['#ffcd6e', theme.accent, accent2, '#ffffff'];
  for (let i = 0; i < 26; i++) {
    const x = (i + 0.5) * (STRIP_W / 26) + (hash01(i + layer * 7, 2611) - 0.5) * 34;
    const col = reflCols[i % reflCols.length];
    const len = 34 + hash01(i, 2612) * 52;
    for (let seg = 0; seg < 6; seg++) {
      const f = seg / 6;
      g.fillStyle = rgba(col, (kind === 'frozen' ? 0.34 : 0.5) * (1 - f * 0.75));
      const wob = Math.sin(seg * 1.7 + i * 2.3) * 5 * f;
      g.fillRect(pxSnap(x + wob - (7 - seg)), pxSnap(topY + 8 + f * len),
        Math.max(4, 14 - seg * 1.7), 5);
    }
  }
  if (kind === 'frozen') { // ice cracks + snow drifts
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2.2; g.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const x = hash01(i, 2621) * STRIP_W, y = topY + 16 + hash01(i, 2622) * 56;
      g.beginPath(); g.moveTo(x, y);
      g.lineTo(x + 26 - hash01(i, 2623) * 52, y + 9);
      g.lineTo(x + 44 - hash01(i, 2624) * 88, y + 20); g.stroke();
    }
  }
  if (kind === 'lava') { // dark crust plates with glowing rims
    for (let i = 0; i < 16; i++) {
      const x = hash01(i, 2631) * STRIP_W, y = topY + 14 + hash01(i, 2632) * 58;
      pxBlob(g, x, y, 26 + hash01(i, 2633) * 30, 8, 'rgba(70,26,22,.92)');
      g.fillStyle = 'rgba(255,220,110,.9)';
      g.fillRect(pxSnap(x - 20), pxSnap(y - 7), 40, 3.4);
    }
  }
  // Reeds / cattails / lily pads on natural water.
  if (kind === 'lake' || kind === 'oasis' || kind === 'pond') {
    for (let i = 0; i < 22; i++) {
      const x = hash01(i + layer * 3, 2641) * STRIP_W;
      const hgt = 26 + hash01(i, 2642) * 30;
      g.strokeStyle = deco === 'ghost' ? 'rgba(90,120,110,.9)' : 'rgba(30,140,80,.95)';
      g.lineWidth = 3.4; g.lineCap = 'round';
      for (let b = -1; b <= 1; b++) {
        g.beginPath(); g.moveTo(x + b * 7, topY + 16);
        g.quadraticCurveTo(x + b * 11, topY + 16 - hgt * 0.6, x + b * 15, topY + 14 - hgt);
        g.stroke();
      }
      g.fillStyle = '#8a5a33';
      g.fillRect(pxSnap(x - 2.4), pxSnap(topY + 8 - hgt), 5, 13);
    }
    if (deco === 'jungle' || deco === 'flowers' || deco === 'mushrooms') {
      for (let i = 0; i < 10; i++) {
        const x = hash01(i, 2651) * STRIP_W, y = topY + 22 + hash01(i, 2652) * 48;
        pxBlob(g, x, y, 17, 6, 'rgba(35,170,90,.95)');
        if (i % 3 === 0) {
          g.fillStyle = theme.accent;
          g.beginPath(); g.arc(x + 6, y - 4, 4.6, 0, TAU); g.fill();
        }
      }
    }
  }
  // Pier / Steg with posts, lanterns and a little boat (near layer).
  if (layer === 2 && kind !== 'lava' && kind !== 'cloudsea') {
    for (const slot of [0.24, 0.74]) {
      const px0 = STRIP_W * slot + (hash01(Math.round(slot * 100), 2661) - 0.5) * 90;
      const deckY = topY + 20, deckW = 190;
      g.fillStyle = 'rgba(10,14,34,.25)';
      g.fillRect(px0 + 6, deckY + 26, deckW, 9); // water shadow
      g.fillStyle = '#6b4226';
      for (let p = 0; p < 5; p++)
        g.fillRect(pxSnap(px0 + 12 + p * 42), deckY, 9, 44);
      g.fillStyle = '#a87347';
      g.fillRect(pxSnap(px0), pxSnap(deckY - 8), deckW, 11);
      g.fillStyle = 'rgba(0,0,0,.28)';
      for (let p = 0; p < 9; p++) g.fillRect(pxSnap(px0 + 10 + p * 21), pxSnap(deckY - 8), 3, 11);
      g.fillStyle = 'rgba(255,255,255,.30)';
      g.fillRect(pxSnap(px0), pxSnap(deckY - 8), deckW, 3);
      // Lantern posts (accent + accent2) with reflection streaks.
      for (const [lx, col] of [[px0 + 14, theme.accent], [px0 + deckW - 14, accent2]]) {
        g.fillStyle = '#4a3220';
        g.fillRect(pxSnap(lx - 3), pxSnap(deckY - 52), 6, 46);
        g.fillStyle = rgba(col, 0.30);
        g.beginPath(); g.arc(lx, deckY - 58, 19, 0, TAU); g.fill();
        g.fillStyle = col;
        g.fillRect(pxSnap(lx - 6), pxSnap(deckY - 66), 12, 16);
        g.fillStyle = 'rgba(255,255,255,.92)';
        g.fillRect(pxSnap(lx - 2.4), pxSnap(deckY - 62), 5, 7);
        for (let seg = 0; seg < 5; seg++) {
          g.fillStyle = rgba(col, 0.5 - seg * 0.09);
          g.fillRect(pxSnap(lx - 7 + Math.sin(seg * 2.1) * 4), pxSnap(deckY + 8 + seg * 11),
            14 - seg * 2, 4.6);
        }
      }
      // Boat tied to the pier: hull, mast, sail, lantern.
      const bx = px0 + deckW + 62, by = deckY + 16;
      g.fillStyle = 'rgba(10,14,34,.30)';
      g.beginPath(); g.ellipse(bx, by + 17, 54, 8, 0, 0, TAU); g.fill();
      g.fillStyle = mix(KULISSE[deco] ? KULISSE[deco].roofs[0] : '#c65d3b', '#000000', 0.12);
      g.beginPath();
      g.moveTo(bx - 52, by - 8); g.lineTo(bx + 52, by - 8);
      g.lineTo(bx + 34, by + 15); g.lineTo(bx - 34, by + 15);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.4)';
      g.fillRect(pxSnap(bx - 52), pxSnap(by - 8), 104, 4);
      g.strokeStyle = '#5d3a24'; g.lineWidth = 4.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(bx, by - 8); g.lineTo(bx, by - 76); g.stroke();
      g.fillStyle = 'rgba(255,250,238,.96)';
      g.beginPath();
      g.moveTo(bx + 4, by - 74); g.lineTo(bx + 4, by - 14); g.lineTo(bx + 42, by - 14);
      g.closePath(); g.fill();
      g.fillStyle = rgba(accent2, 0.85);
      g.beginPath();
      g.moveTo(bx - 4, by - 68); g.lineTo(bx - 4, by - 14); g.lineTo(bx - 30, by - 14);
      g.closePath(); g.fill();
      g.fillStyle = theme.accent;
      g.beginPath();
      g.moveTo(bx, by - 76); g.lineTo(bx + 19, by - 71); g.lineTo(bx, by - 66);
      g.closePath(); g.fill();
    }
  }
}
// Distant depth plane: glowing mountains (bright), layered neon
// skyline (dusk), obsidian spires / cave arches / mesas (thematic).
function pxFarSilhouette(g, theme, deco, layer, baseY, pale) {
  const kind = v15Of(deco).far;
  const accent2 = accent2Of(theme);
  const dusk = isDusk(theme, deco, null) || DUSK_DECOS.has(deco) || WARM_DUSK_DECOS.has(deco);
  if (kind === 'mountains' || kind === 'mesa') {
    const col = mix(saturate(theme.hill, 0.3), theme.skyBottom, 0.52);
    const hi = mix('#ffffff', theme.skyBottom, 0.35);
    const snow = (deco === 'snow' || deco === 'christmas' || deco === 'night')
      ? 'rgba(255,255,255,.95)' : 'rgba(240,248,255,.85)';
    for (let i = 0; i < 4; i++) {
      const x = i * 420 + 130 + hash01(i, 2701) * 120;
      const w = 520 + hash01(i, 2702) * 220;
      const h = (kind === 'mesa' ? 190 : 300) + hash01(i, 2703) * 130;
      if (kind === 'mesa') {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(x - w / 2, baseY + 30); g.lineTo(x - w * 0.3, baseY - h);
        g.lineTo(x + w * 0.3, baseY - h); g.lineTo(x + w / 2, baseY + 30);
        g.closePath(); g.fill();
        g.fillStyle = hi; g.fillRect(pxSnap(x - w * 0.3), pxSnap(baseY - h), w * 0.6, 6);
        pxSpeckle(g, x - w * 0.4, baseY - h + 14, w * 0.8, h * 0.8,
          [rgba(accent2, 0.4), 'rgba(0,0,0,.18)'], 2710 + i * 31, 46, 6);
      } else {
        pxMountain(g, x, baseY + 34, w, h, col, hi, snow, i * 7 + layer,
          dusk ? accent2 : theme.accent);
      }
    }
    return;
  }
  if (kind === 'spires' || kind === 'arches') {
    const col = mix('#241430', theme.skyBottom, 0.3);
    for (let i = 0; i < 6; i++) {
      const x = i * 276 + 90 + hash01(i, 2721) * 90;
      const h = 250 + hash01(i, 2722) * 190, w = 120 + hash01(i, 2723) * 90;
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x - w / 2, baseY + 34); g.lineTo(x - w * 0.14, baseY - h);
      g.lineTo(x + w * 0.14, baseY - h); g.lineTo(x + w / 2, baseY + 34);
      g.closePath(); g.fill();
      // Glowing cracks / crystal veins in accent + accent2.
      g.strokeStyle = rgba(i % 2 ? accent2 : theme.accent, 0.85);
      g.lineWidth = 3.4; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x, baseY - h + 12);
      g.lineTo(x - w * 0.12, baseY - h * 0.55);
      g.lineTo(x + w * 0.08, baseY - h * 0.2);
      g.stroke();
      pxSpeckle(g, x - w * 0.4, baseY - h, w * 0.8, h,
        [rgba(theme.accent, 0.6), rgba(accent2, 0.6), 'rgba(255,255,255,.5)'],
        2730 + i * 37, 30, 5);
    }
    return;
  }
  // Towers / neon skyline: dark blue-violet slabs, lit windows and
  // signs in cyan / pink / orange (accent, accent2, warm), haze-ready.
  const winCols = ['#22e6ff', theme.accent, accent2, '#ffb703', '#ffcd6e'];
  let x = -40, i = layer * 31;
  while (x < STRIP_W + 60) {
    const w = 92 + hash01(i, 2741) * 96;
    const h = 270 + hash01(i, 2742) * 210;
    const body = mix(deco === 'cybercity' ? '#2a1a5e' : '#2c2448',
      theme.skyBottom, 0.34);
    g.fillStyle = body;
    g.fillRect(pxSnap(x), pxSnap(baseY - h), w, h + 34);
    g.fillStyle = 'rgba(255,255,255,.14)';
    g.fillRect(pxSnap(x), pxSnap(baseY - h), 5, h + 34);
    // Roof details: antenna + beacon, water tank, spire.
    g.strokeStyle = body; g.lineWidth = 4; g.lineCap = 'round';
    const ax = x + w * (0.3 + hash01(i, 2743) * 0.4);
    g.beginPath(); g.moveTo(ax, baseY - h); g.lineTo(ax, baseY - h - 38); g.stroke();
    g.fillStyle = winCols[i % winCols.length];
    g.beginPath(); g.arc(ax, baseY - h - 42, 4.4, 0, TAU); g.fill();
    // Lit window grid (pixel clusters).
    const cols = Math.max(2, Math.floor(w / 24)), rows = Math.floor(h / 30);
    for (let cxI = 0; cxI < cols; cxI++) {
      for (let ry = 0; ry < rows; ry++) {
        if (hash01(i * 91 + cxI * 7 + ry, 2751) < 0.32) continue;
        g.fillStyle = rgba(winCols[(i + cxI + ry) % winCols.length], 0.92);
        g.fillRect(pxSnap(x + 10 + cxI * 24), pxSnap(baseY - h + 16 + ry * 30), 11, 15);
      }
    }
    // Vertical neon sign strip on some towers.
    if (i % 3 === 0) {
      const col = winCols[(i + 1) % winCols.length];
      g.fillStyle = rgba(col, 0.28);
      g.fillRect(pxSnap(x + w - 20), pxSnap(baseY - h + 30), 15, Math.min(150, h * 0.5));
      g.fillStyle = col;
      g.fillRect(pxSnap(x + w - 16), pxSnap(baseY - h + 34), 7, Math.min(142, h * 0.5 - 8));
    }
    x += w + 8 + hash01(i, 2744) * 26;
    i++;
  }
}

// --- V14 lebendige Kulisse (Leon): ganze Staedte/Doerfer im Hintergrund
// jeder Map, detailverliebte Pixel-Art-Mikrodetails (Fenster mit
// Vorhaengen/Blumenkaesten/Personen-Silhouetten, Schilder, Markisen,
// Waescheleinen, Girlanden, Schornsteine, Dachziegel, Ranken, Eiszapfen,
// Neon-Shopfronten) — alles einmalig in die Parallax-Strips gebacken,
// also null Frame-Kosten. Die bewegten Mini-Szenen (Fensterputzen,
// Crepes-Stand, Rauch, Katzen, Leute) malt drawKulisseLife dynamisch
// mit hartem Budget obendrauf.
const KULISSE = {
  flowers:   { town: 'Blumendorf', walls: ['#f7e3c3', '#f3d9b8', '#eaf3d8', '#fbe9e7'], roofs: ['#c65d3b', '#a84a32', '#7a9e43'], trim: '#8a5a33', win: '#ffe9a8', signs: ['#ff6b9d', '#ffd83d', '#51cf66'], roof: 'gable', garland: true, laundry: true, vignettes: ['crepe', 'windowLook', 'windowClean', 'walker', 'cat', 'garland'] },
  crystals:  { town: 'Kristallstadt', walls: ['#2c3a5e', '#243254', '#33477a'], roofs: ['#45d2ff', '#9775fa', '#2b6cb0'], trim: '#7dd7ff', win: '#bdeaff', signs: ['#45d2ff', '#9775fa', '#51ffb0'], roof: 'crystal', roundWin: true, vignettes: ['miner', 'windowLook', 'cat', 'walker', 'garland', 'market'] },
  snow:      { town: 'Schneedorf', walls: ['#f4f8ff', '#e8f1fb', '#fdf3e3'], roofs: ['#7a4a2e', '#5d3a24', '#8a5a33'], trim: '#5d3a24', win: '#ffd678', signs: ['#ff6b7a', '#3ec6ff', '#ffd83d'], roof: 'gable', snowCap: true, icicles: true, vignettes: ['chimney', 'windowLook', 'snowSweep', 'walker', 'cat', 'garland'] },
  torches:   { town: 'Burgstadt', walls: ['#8a7a8e', '#7d6a80', '#99879e'], roofs: ['#4a3550', '#5d4468', '#3d2c44'], trim: '#ffb74d', win: '#ffd678', signs: ['#ff9800', '#ffd83d', '#ff6b7a'], roof: 'spire', battlements: true, vignettes: ['forge', 'windowLook', 'walker', 'cat', 'market', 'chimney'] },
  pipes:     { town: 'Portalstadt', walls: ['#dff3e4', '#cdeeda', '#e8f7ff'], roofs: ['#37b24d', '#2b9348', '#9775fa'], trim: '#1e6b45', win: '#fff3b0', signs: ['#7dd7ff', '#9775fa', '#ffd83d'], roof: 'dome', roundWin: true, vignettes: ['portalKeeper', 'windowLook', 'walker', 'cat', 'market', 'garland'] },
  ghost:     { town: 'Geisterdorf', walls: ['#4a3f5e', '#3d3350', '#574a6e'], roofs: ['#241a38', '#1a1229', '#33264d'], trim: '#b8f1ff', win: '#ffd678', signs: ['#b8f1ff', '#9775fa'], roof: 'spire', boarded: true, vines: true, vignettes: ['ghostWindow', 'windowLook', 'cat', 'walker', 'chimney', 'garland'] },
  fortress:  { town: 'Festungsstadt', walls: ['#715a62', '#5e4a52', '#826873'], roofs: ['#33222e', '#4a2c3a', '#261824'], trim: '#ff7043', win: '#ffd678', signs: ['#ff7043', '#ffd83d'], roof: 'battlement', battlements: true, vignettes: ['forge', 'walker', 'windowLook', 'cat', 'market', 'chimney'] },
  clouds:    { town: 'Wolkenstadt', walls: ['#ffffff', '#eef7ff', '#fff7e0'], roofs: ['#ff8fb3', '#3ec6ff', '#ffd83d'], trim: '#5a8ac9', win: '#fff3b0', signs: ['#ff6b9d', '#3ec6ff', '#ffd83d'], roof: 'dome', roundWin: true, garland: true, vignettes: ['cloudPost', 'windowLook', 'cat', 'walker', 'garland', 'crepe'] },
  desert:    { town: 'Oasenstadt', walls: ['#f2d492', '#eac07c', '#f7e3b0'], roofs: ['#c98f4e', '#b57a3a', '#e0aa6e'], trim: '#8a5a2e', win: '#fff3d6', signs: ['#e65100', '#2e9e5b', '#ffd83d'], roof: 'dome', vignettes: ['tea', 'windowLook', 'walker', 'cat', 'market', 'laundry'] },
  jungle:    { town: 'Dschungeldorf', walls: ['#c9a06a', '#b98d54', '#d9b57e'], roofs: ['#2fa84f', '#1e7a3c', '#57cc6e'], trim: '#5d4037', win: '#fff9c4', signs: ['#ffeb3b', '#ff8fb3', '#51ffb0'], roof: 'thatch', vines: true, stilts: true, vignettes: ['market', 'windowLook', 'walker', 'cat', 'laundry', 'musician'] },
  beach:     { town: 'Hafenstadt', walls: ['#fff7e6', '#ffe9d6', '#e6f7ff'], roofs: ['#ff7043', '#29b6f6', '#ffd83d'], trim: '#8a5a33', win: '#fff3b0', signs: ['#ff7043', '#29b6f6', '#ffd83d'], roof: 'gable', stilts: true, garland: true, laundry: true, vignettes: ['fisher', 'crepe', 'windowLook', 'walker', 'cat', 'garland'] },
  volcano:   { town: 'Obsidianstadt', walls: ['#4e342e', '#3e2723', '#5d4037'], roofs: ['#2b1a16', '#1d110e', '#6d4c41'], trim: '#ff8a3d', win: '#ffb74d', signs: ['#ff7043', '#ffd54f'], roof: 'battlement', lava: true, vignettes: ['forge', 'chimney', 'windowLook', 'walker', 'cat', 'market'] },
  mushrooms: { town: 'Pilzstadt', walls: ['#ffe9c9', '#ffdfb0', '#fff3d6'], roofs: ['#ef5350', '#e53935', '#ab47bc'], trim: '#8d6e63', win: '#fff9c4', signs: ['#ffee58', '#9fe8ff', '#ff8fb3'], roof: 'cap', roundWin: true, vines: true, vignettes: ['mushroomDoor', 'windowLook', 'walker', 'cat', 'market', 'garland'] },
  night:     { town: 'Nachtdorf', walls: ['#37474f', '#2c3e50', '#455a64'], roofs: ['#1a2440', '#121a30', '#24304f'], trim: '#ffe082', win: '#ffd678', signs: ['#ffe082', '#9fe8ff'], roof: 'spire', garland: true, vignettes: ['windowLook', 'cat', 'walker', 'chimney', 'garland', 'musician'] },
  cybercity: { town: 'Neonstadt', walls: ['#232038', '#1c1f3a', '#2a2450'], roofs: ['#141033', '#0d0a26'], trim: '#22e6ff', win: '#ffd678', signs: ['#ff2e88', '#22e6ff', '#ffe45e', '#51ffb0'], roof: 'flat', neon: true, vignettes: ['ramen', 'windowLook', 'walker', 'cat', 'garland', 'windowClean'] },
  christmas: { town: 'Weihnachtsmarkt', walls: ['#6f4a34', '#5b3a2a', '#7d563e'], roofs: ['#7a2e2e', '#14532d', '#5d2a3a'], trim: '#ffd83d', win: '#ffcd6e', signs: ['#ffd83d', '#ff4757', '#51ffb0'], roof: 'gable', snowCap: true, garland: true, icicles: true, vignettes: ['crepe', 'choir', 'windowLook', 'chimney', 'garland', 'market'] }
};
const kulisseOf = deco => KULISSE[deco] || KULISSE.flowers;

// Tiny static person silhouette for windows/balconies (head + shoulders).
function kulissePerson(g, x, y, s, shirt, skin, hair) {
  g.fillStyle = shirt;
  g.beginPath(); g.ellipse(x, y + 9 * s, 7.5 * s, 7 * s, 0, Math.PI, TAU); g.fill();
  g.fillStyle = skin;
  g.beginPath(); g.arc(x, y, 5.6 * s, 0, TAU); g.fill();
  g.fillStyle = hair;
  g.beginPath(); g.arc(x, y - 2.2 * s, 5.8 * s, Math.PI * 1.02, Math.PI * 1.98); g.fill();
}

function paintKulisseHouse(g, x, baseY, w, h, K, seed, layer, pale, theme) {
  // V15: saturated walls/roofs (less pale wash), accent2 details.
  const wall = saturate(mix(K.walls[Math.abs(seed) % K.walls.length], theme.skyBottom, pale * 0.38), 0.22, 0.3);
  const roofCol = saturate(mix(K.roofs[Math.abs(seed * 3 + 1) % K.roofs.length], theme.skyBottom, pale * 0.3), 0.3, 0.2);
  const accent2 = accent2Of(theme);
  const trim = mix(K.trim, theme.skyBottom, pale * 0.4);
  const top = baseY - h;
  const rnd = (a, b) => hash01(seed * 17 + a, b);
  // Stilts (beach/jungle) lift the house; shadow grounds it.
  const lift = K.stilts ? 16 : 0;
  g.fillStyle = 'rgba(8,12,28,.20)';
  g.beginPath(); g.ellipse(x + w / 2 + 5, baseY + 5, w * 0.56, 8, 0, 0, TAU); g.fill();
  if (lift) {
    g.strokeStyle = shade(wall, 0.55); g.lineWidth = 5; g.lineCap = 'round';
    for (const fx of [0.14, 0.5, 0.86]) {
      g.beginPath(); g.moveTo(x + w * fx, baseY - lift); g.lineTo(x + w * fx - 4, baseY + 4); g.stroke();
    }
  }
  // V42 3D-Extrusion: Seitenwand + Dach-Tiefe (hinten rechts oben),
  // Pixel-Speckle auf der Seite, Front bleibt Pixel-Art wie bisher.
  const dep=BG_3D_V42.depth[['far','mid','near'][layer]||'mid'];
  const ddx=dep[0], ddy=dep[1], wallTop=top+(K.roof==='cap'?14:0);
  g.fillStyle=shade(wall,0.58); g.beginPath();
  g.moveTo(x+w,wallTop); g.lineTo(x+w+ddx,wallTop+ddy);
  g.lineTo(x+w+ddx,baseY-lift+ddy); g.lineTo(x+w,baseY-lift); g.closePath(); g.fill();
  g.fillStyle=shade(roofCol,0.62); g.beginPath(); // Dach-Rueckkante/Tiefe
  g.moveTo(x-9,top+4); g.lineTo(x+w/2,top-h*0.34); g.lineTo(x+w/2+ddx,top-h*0.34+ddy);
  g.lineTo(x+w+9+ddx,top+4+ddy); g.lineTo(x+w+9,top+4); g.closePath(); g.fill();
  g.fillStyle=rgba(K.win,0.85); // Seitenfenster in der Tiefe
  for(let sy=wallTop+26;sy<baseY-lift-30;sy+=46) g.fillRect(x+w+ddx*0.38,sy+ddy*0.38,7,11);
  pxSpeckle(g,x+w,wallTop+ddy,ddx,h-lift,['rgba(255,255,255,.12)','rgba(0,0,0,.16)'],3900+seed*7,Math.round(ddx*0.7),4);
  // Wall body + side shade + brick/timber micro-texture.
  g.fillStyle = wall;
  g.fillRect(x, top + (K.roof === 'cap' ? 14 : 0), w, h - lift - (K.roof === 'cap' ? 14 : 0));
  g.fillStyle = 'rgba(10,14,34,.16)';
  g.fillRect(x + w * 0.78, top, w * 0.22, h - lift);
  g.fillStyle = 'rgba(255,255,255,.20)';
  g.fillRect(x, top, 4, h - lift);
  g.strokeStyle = 'rgba(60,40,30,.14)'; g.lineWidth = 1.6;
  for (let ry = top + 16; ry < baseY - lift - 8; ry += 15) {
    g.beginPath(); g.moveTo(x + 3, ry); g.lineTo(x + w - 3, ry); g.stroke();
  }
  // Pixel cluster texture + dark outline (crisp pixel-art house).
  pxSpeckle(g, x, top, w, h - lift,
    ['rgba(255,255,255,.15)', 'rgba(0,0,0,.13)', rgba(accent2, 0.10)],
    3700 + seed * 13, Math.round(w * 0.38), 5);
  g.strokeStyle = 'rgba(30,22,34,.55)'; g.lineWidth = 3;
  g.strokeRect(x + 1.5, top + 1.5, w - 3, h - lift - 3);
  if (seed % 3 === 0) { // timber frame beams (Fachwerk)
    g.strokeStyle = rgba(trim, 0.55); g.lineWidth = 4;
    g.strokeRect(x + 3, top + 3, w - 6, h - lift - 6);
    g.beginPath();
    g.moveTo(x + w / 2, top + 3); g.lineTo(x + w / 2, baseY - lift - 3);
    g.moveTo(x + 3, top + h * 0.48); g.lineTo(x + w - 3, top + h * 0.48);
    g.stroke();
  }
  // Roof by type, with tile lines / snow / battlements / cap spots.
  const ry = top + (K.roof === 'cap' ? 16 : 0);
  g.fillStyle = roofCol;
  if (K.roof === 'gable' || K.roof === 'thatch') {
    g.beginPath();
    g.moveTo(x - 9, ry + 4); g.lineTo(x + w / 2, ry - h * 0.34); g.lineTo(x + w + 9, ry + 4);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2;
    for (let k = 1; k <= 3; k++) {
      const f = k / 4;
      g.beginPath();
      g.moveTo(x - 9 + (w / 2 + 9) * f, ry + 4 - h * 0.34 * f);
      g.lineTo(x + w + 9 - (w / 2 + 9) * f, ry + 4 - h * 0.34 * f);
      g.stroke();
    }
    if (K.snowCap) {
      g.fillStyle = 'rgba(255,255,255,.95)';
      g.beginPath();
      g.moveTo(x - 9, ry + 4); g.lineTo(x + w / 2, ry - h * 0.34); g.lineTo(x + w + 9, ry + 4);
      g.lineTo(x + w - 4, ry + 4); g.lineTo(x + w / 2, ry - h * 0.34 + 13); g.lineTo(x + 4, ry + 4);
      g.closePath(); g.fill();
    }
  } else if (K.roof === 'dome' || K.roof === 'cap') {
    g.beginPath(); g.ellipse(x + w / 2, ry + 6, w * 0.62, h * 0.34, 0, Math.PI, TAU); g.fill();
    if (K.roof === 'cap') {
      g.fillStyle = 'rgba(255,255,255,.9)';
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.ellipse(x + w * (0.2 + rnd(k, 71) * 0.6), ry - h * 0.1 - rnd(k, 72) * h * 0.16,
          6 + rnd(k, 73) * 7, 4 + rnd(k, 74) * 4, 0, 0, TAU);
        g.fill();
      }
    }
    g.fillStyle = trim;
    g.beginPath(); g.arc(x + w / 2, ry - h * 0.34 + 2, 4.5, 0, TAU); g.fill();
  } else if (K.roof === 'spire') {
    g.beginPath();
    g.moveTo(x - 7, ry + 4); g.lineTo(x + w / 2, ry - h * 0.52); g.lineTo(x + w + 7, ry + 4);
    g.closePath(); g.fill();
    g.strokeStyle = trim; g.lineWidth = 2.6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + w / 2, ry - h * 0.52); g.lineTo(x + w / 2, ry - h * 0.52 - 13); g.stroke();
    g.fillStyle = K.signs[Math.abs(seed) % K.signs.length];
    g.beginPath();
    g.moveTo(x + w / 2, ry - h * 0.52 - 13); g.lineTo(x + w / 2 + 13, ry - h * 0.52 - 9);
    g.lineTo(x + w / 2, ry - h * 0.52 - 5); g.closePath(); g.fill();
  } else if (K.roof === 'crystal') {
    silCrystal(g, x + w * 0.3, ry + 8, 0.85, rgba(roofCol, 0.85), 'rgba(255,255,255,.9)');
    silCrystal(g, x + w * 0.68, ry + 8, 0.55, rgba(K.signs[1], 0.8), 'rgba(255,255,255,.85)');
    g.fillStyle = roofCol; g.fillRect(x - 5, ry, w + 10, 9);
  } else { // flat / battlement
    g.fillRect(x - 6, ry - 6, w + 12, 11);
    if (K.battlements || K.roof === 'battlement') {
      for (let bx = x - 4; bx < x + w - 6; bx += 19) g.fillRect(bx, ry - 19, 11, 14);
    } else {
      g.fillStyle = shade(wall, 0.72); // rooftop AC / water tank
      g.fillRect(x + w * 0.62, ry - 22, 26, 17);
      g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1.6;
      g.strokeRect(x + w * 0.62 + 3, ry - 19, 20, 11);
    }
  }
  // Roof pixel clusters (tiles / shingles / snow sparkle).
  pxSpeckle(g, x - 6, ry - h * 0.4, w + 12, h * 0.42,
    ['rgba(255,255,255,.20)', 'rgba(0,0,0,.18)', rgba(accent2, 0.12)],
    3800 + seed * 17, Math.round(w * 0.34), 6);
  // Chimney with static smoke curls (dynamic smoke is a vignette).
  if (seed % 2 === 0 && K.roof !== 'flat' && K.roof !== 'crystal') {
    const cx = x + w * (0.22 + rnd(9, 81) * 0.5);
    const cy = ry - h * 0.22;
    g.fillStyle = shade(wall, 0.68);
    g.fillRect(cx - 6, cy - 20, 12, 24);
    g.fillStyle = 'rgba(255,255,255,.9)';
    if (K.snowCap) g.fillRect(cx - 8, cy - 24, 16, 5);
    g.fillStyle = 'rgba(235,240,250,.34)';
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.ellipse(cx + 3 + k * 7, cy - 30 - k * 13, 6 + k * 3.4, 4.4 + k * 2.2, 0, 0, TAU);
      g.fill();
    }
  }
  // Windows: frames, cross bars, curtains, flower boxes, lit/dark,
  // person silhouettes, boarded planks, round windows, neon glow.
  const cols = Math.max(2, Math.min(4, Math.floor(w / 34)));
  const rows = Math.max(1, Math.min(3, Math.floor((h - lift) / 46)));
  for (let ci = 0; ci < cols; ci++) {
    for (let ri = 0; ri < rows; ri++) {
      const wx = x + 10 + ci * ((w - 20) / cols) + 3;
      const wy = ry + 16 + ri * 44;
      const ww = Math.max(6, Math.min(22, (w - 24) / cols - 7)), wh = 27;
      if (wy + wh > baseY - lift - 34) continue;
      const lit = rnd(ci * 7 + ri, 91) > 0.3;
      if (lit) { // warm halo pooling on the wall around lit windows
        g.fillStyle = rgba((ci + ri) % 4 === 3 ? accent2 : K.win, 0.20);
        g.fillRect(wx - 8, wy - 8, ww + 16, wh + 16);
      }
      g.fillStyle = shade(wall, 0.6);
      if (K.roundWin) { g.beginPath(); g.arc(wx + ww / 2, wy + wh / 2, ww * 0.62, 0, TAU); g.fill(); }
      else g.fillRect(wx - 2.5, wy - 2.5, ww + 5, wh + 5);
      g.fillStyle = lit ? rgba((ci + ri) % 4 === 3 ? accent2 : K.win, 0.97) : 'rgba(24,34,58,.88)';
      if (K.roundWin) { g.beginPath(); g.arc(wx + ww / 2, wy + wh / 2, ww * 0.52, 0, TAU); g.fill(); }
      else g.fillRect(wx, wy, ww, wh);
      if (lit && rnd(ci + ri, 92) > 0.55) { // person looking out
        kulissePerson(g, wx + ww / 2, wy + wh * 0.52, 0.95,
          K.signs[(seed + ci + ri) % K.signs.length], '#f2c49b',
          ['#3a2a1e', '#6b4226', '#d9b36a', '#222'][Math.abs(seed + ci) % 4]);
      }
      g.strokeStyle = 'rgba(40,30,24,.65)'; g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh);
      g.moveTo(wx, wy + wh / 2); g.lineTo(wx + ww, wy + wh / 2);
      g.stroke();
      if (rnd(ci * 3 + ri, 93) > 0.6) { // curtains
        g.fillStyle = rgba(K.signs[(seed + ri) % K.signs.length], 0.75);
        g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + ww * 0.42, wy); g.lineTo(wx, wy + wh * 0.55); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(wx + ww, wy); g.lineTo(wx + ww * 0.58, wy); g.lineTo(wx + ww, wy + wh * 0.55); g.closePath(); g.fill();
      }
      if (K.boarded && rnd(ci + ri * 5, 94) > 0.72) { // nailed planks
        g.strokeStyle = '#5d4630'; g.lineWidth = 4.4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(wx - 2, wy + 4); g.lineTo(wx + ww + 2, wy + wh - 6); g.stroke();
        g.beginPath(); g.moveTo(wx - 2, wy + wh - 4); g.lineTo(wx + ww + 2, wy + 6); g.stroke();
      }
      if (rnd(ci * 5 + ri, 95) > 0.62 && !K.neon) { // flower box
        g.fillStyle = '#7a4a2e'; g.fillRect(wx - 2, wy + wh + 2, ww + 4, 6);
        for (let f = 0; f < 4; f++) {
          g.fillStyle = K.signs[(seed + f) % K.signs.length];
          g.beginPath(); g.arc(wx + 3 + f * (ww / 3.4), wy + wh + 1, 3.1, 0, TAU); g.fill();
        }
        g.fillStyle = 'rgba(70,170,90,.9)';
        g.beginPath(); g.ellipse(wx + ww / 2, wy + wh + 3, ww * 0.5, 3.4, 0, 0, TAU); g.fill();
      }
      if (K.icicles) {
        g.fillStyle = 'rgba(220,245,255,.92)';
        for (let ic = 0; ic < 3; ic++) {
          const ix = wx + 3 + ic * (ww / 2.4);
          g.beginPath(); g.moveTo(ix - 2.4, wy - 3); g.lineTo(ix, wy + 6 + rnd(ic, 96) * 7); g.lineTo(ix + 2.4, wy - 3); g.closePath(); g.fill();
        }
      }
    }
  }
  // Door (arch), step, lantern, hanging sign with a painted symbol.
  const dw = 24, dh = 38, dx = x + w * (0.18 + rnd(4, 97) * 0.55);
  g.fillStyle = shade(trim, 0.82);
  g.beginPath();
  g.moveTo(dx, baseY - lift); g.lineTo(dx, baseY - lift - dh + 10);
  g.arc(dx + dw / 2, baseY - lift - dh + 10, dw / 2, Math.PI, TAU);
  g.lineTo(dx + dw, baseY - lift); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,.22)';
  g.fillRect(dx + 3, baseY - lift - dh + 8, 3.4, dh - 10);
  g.fillStyle = '#ffd83d';
  g.beginPath(); g.arc(dx + dw - 6, baseY - lift - 18, 2.8, 0, TAU); g.fill();
  g.fillStyle = 'rgba(10,14,34,.25)';
  g.fillRect(dx - 4, baseY - lift - 3, dw + 8, 4);
  if (seed % 2 === 1) { // lantern beside the door
    const lx = dx + dw + 13, ly = baseY - lift - dh + 6;
    g.strokeStyle = 'rgba(30,26,34,.9)'; g.lineWidth = 2.6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(lx - 8, ly - 8); g.quadraticCurveTo(lx, ly - 12, lx, ly - 4); g.stroke();
    g.fillStyle = rgba(K.win, 0.98);
    g.beginPath(); g.roundRect(lx - 5.5, ly - 4, 11, 14, 3); g.fill();
    g.strokeStyle = 'rgba(30,26,34,.9)'; g.lineWidth = 1.8;
    g.strokeRect(lx - 5.5, ly - 4, 11, 14);
  }
  if (seed % 3 !== 2) { // hanging shop sign: board + symbol (cup/star/leaf/ring)
    const sx = x + w - 20, sy = ry + 30 + rnd(6, 98) * 26;
    g.strokeStyle = 'rgba(30,26,34,.85)'; g.lineWidth = 2.6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(sx + 12, sy - 12); g.lineTo(sx + 12, sy); g.stroke();
    g.fillStyle = K.neon ? 'rgba(10,10,26,.94)' : shade(wall, 0.86);
    g.beginPath(); g.roundRect(sx - 13, sy, 27, 23, 4); g.fill();
    const sc = K.signs[Math.abs(seed * 2) % K.signs.length];
    g.strokeStyle = sc; g.fillStyle = sc; g.lineWidth = 2.4;
    const kind = Math.abs(seed) % 4;
    if (kind === 0) { // cup
      g.beginPath(); g.roundRect(sx - 6, sy + 6, 11, 9, 2); g.stroke();
      g.beginPath(); g.arc(sx + 8, sy + 10.5, 3.6, -1.2, 1.2); g.stroke();
    } else if (kind === 1) { // star
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 3.6 : 8;
        const px = sx + Math.cos(a) * r, py = sy + 11.5 + Math.sin(a) * r;
        if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fill();
    } else if (kind === 2) { // leaf
      g.beginPath(); g.ellipse(sx, sy + 11, 8, 4.6, -0.7, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(20,60,30,.8)';
      g.beginPath(); g.moveTo(sx - 6, sy + 15); g.lineTo(sx + 6, sy + 7); g.stroke();
    } else { // ring / pretzel
      g.beginPath(); g.arc(sx, sy + 11.5, 7, 0, TAU); g.stroke();
      g.beginPath(); g.arc(sx, sy + 11.5, 3, 0, TAU); g.stroke();
    }
    if (K.neon) { g.strokeStyle = sc; g.lineWidth = 2; g.beginPath(); g.roundRect(sx - 13, sy, 27, 23, 4); g.stroke(); }
  }
  // Striped awning over the ground floor on some houses (market feel).
  if (seed % 3 === 0) {
    const aw = w * 0.62, ax = x + w * 0.19, ay = baseY - lift - 52;
    for (let k = 0; k < 6; k++) {
      g.fillStyle = k % 2 ? '#ffffff' : K.signs[Math.abs(seed) % K.signs.length];
      g.beginPath();
      g.moveTo(ax + (aw / 6) * k, ay); g.lineTo(ax + (aw / 6) * (k + 1), ay);
      g.lineTo(ax + (aw / 6) * (k + 1) + 4, ay + 13); g.lineTo(ax + (aw / 6) * k + 4, ay + 13);
      g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(10,14,34,.18)'; g.fillRect(ax + 2, ay + 13, aw + 4, 4);
  }
  // Garland swag with coloured bulbs / bunting flags.
  if (K.garland && seed % 2 === 0) {
    const gy = ry + 12;
    g.strokeStyle = 'rgba(30,60,40,.8)'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(x + 4, gy);
    g.quadraticCurveTo(x + w / 2, gy + 22, x + w - 4, gy); g.stroke();
    for (let k = 0; k <= 8; k++) {
      const f = k / 8;
      const gx = x + 4 + (w - 8) * f;
      const gy2 = gy + Math.sin(f * Math.PI) * 17 + 3;
      g.fillStyle = K.signs[(seed + k) % K.signs.length];
      g.beginPath(); g.arc(gx, gy2, 3.4, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.beginPath(); g.arc(gx - 1, gy2 - 1, 1.2, 0, TAU); g.fill();
    }
  }
  // Laundry line with tiny clothes.
  if (K.laundry && seed % 3 === 1) {
    const ly = ry + 34 + rnd(8, 99) * 20;
    g.strokeStyle = 'rgba(50,50,60,.7)'; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(x + 6, ly);
    g.quadraticCurveTo(x + w / 2, ly + 13, x + w - 6, ly); g.stroke();
    const clothCols = ['#ffffff', K.signs[0], K.signs[1], '#ffd9e8'];
    for (let k = 0; k < 4; k++) {
      const f = 0.14 + k * 0.23;
      const cx = x + 6 + (w - 12) * f, cy = ly + Math.sin(f * Math.PI) * 10;
      g.fillStyle = clothCols[(seed + k) % clothCols.length];
      g.fillRect(cx - 7, cy, 14, 15 + rnd(k, 100) * 6);
      g.fillStyle = 'rgba(10,14,34,.16)'; g.fillRect(cx - 7, cy, 14, 3);
    }
  }
  // Vines / lava cracks / crystal shards: theme micro-detail.
  if (K.vines) {
    for (let k = 0; k < 22; k++) {
      const vx = x + rnd(k, 101) * w, vy = ry + rnd(k, 102) * (h - lift) * 0.8;
      g.fillStyle = `rgba(46,160,80,${0.5 + rnd(k, 103) * 0.45})`;
      g.beginPath(); g.ellipse(vx, vy, 5.5, 3.4, rnd(k, 104) * 3, 0, TAU); g.fill();
    }
  }
  if (K.lava) {
    g.strokeStyle = 'rgba(255,140,50,.95)'; g.lineWidth = 2.6; g.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const lx = x + w * (0.2 + rnd(k, 105) * 0.6);
      g.beginPath(); g.moveTo(lx, ry + 14);
      g.lineTo(lx + 8 - rnd(k, 106) * 16, ry + h * 0.4);
      g.lineTo(lx + 4 - rnd(k, 107) * 10, baseY - lift - 8);
      g.stroke();
    }
  }
  if (K.neon) { // vertical neon strip + cables
    const nc = K.signs[Math.abs(seed) % K.signs.length];
    g.fillStyle = rgba(nc, 0.9);
    g.fillRect(x + 5, ry + 12, 4, Math.min(86, h * 0.55));
    g.strokeStyle = 'rgba(16,14,34,.9)'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(x, ry + 20);
    g.quadraticCurveTo(x + w / 2, ry + 40, x + w, ry + 16); g.stroke();
  }
}

// Whole town row for one parallax layer. Deterministic house sequence;
// the strip overflow-wrap in stripsFor() makes it seamless.
function paintTownRow(g, theme, deco, layer, baseY, pale) {
  const K = kulisseOf(deco);
  const V15 = v15Of(deco);
  // V15: towns/treehouses much taller + more visible (reference:
  // houses high in the canopy, layered depth), still baked once.
  const scale = [0.78, 1.0, 1.16][layer] || 1.0;
  const alpha = [0.78, 0.92, 1][layer] || 0.92;
  g.save();
  g.globalAlpha = alpha;
  let x = -90;
  let i = layer * 40;
  while (x < STRIP_W + 110) {
    const w = (92 + hash01(i, 111) * 82) * scale;
    const h = (138 + hash01(i, 112) * 128) * scale;
    const slot = ((i % 7) + 7) % 7;
    if (V15.house === 'treehouse' && (slot === 1 || slot === 5)) {
      // Baumhaus high in a giant tree (the reference centrepiece).
      const ts = scale * (0.8 + hash01(i, 114) * 0.22);
      pxTreehouse(g, x + 84 * scale, baseY + 6, ts, theme, deco, i, pale);
      x += 208 * scale;
    } else if (slot === 3) {
      // Landmark: clock tower / church / lighthouse-ish, taller.
      const tw = 58 * scale, th = h * 1.62;
      paintKulisseHouse(g, x, baseY, tw, th, K, i + 500, layer, pale, theme);
      const cx = x + tw / 2, cy = baseY - th + 48 * scale;
      g.fillStyle = rgba(accent2Of(theme), 0.3);
      g.beginPath(); g.arc(cx, cy, 24 * scale, 0, TAU); g.fill();
      g.fillStyle = '#fff8e1';
      g.beginPath(); g.arc(cx, cy, 16 * scale, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(40,30,24,.9)'; g.lineWidth = 2.6;
      g.beginPath(); g.arc(cx, cy, 16 * scale, 0, TAU); g.stroke();
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy - 11 * scale); g.stroke();
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 8 * scale, cy + 3 * scale); g.stroke();
      x += tw + 12 * scale;
    } else {
      paintKulisseHouse(g, x, baseY, w, h, K, i, layer, pale, theme);
      // Lush tree / thematic equivalent squeezing between houses.
      if (slot === 0 || slot === 4) {
        const tx = x + w + 24 * scale, ts = scale * (0.58 + hash01(i, 115) * 0.26);
        const pal = {
          leaf: saturate(mix(theme.top, theme.skyBottom, pale * 0.4), 0.3),
          leafHi: saturate(mix(theme.topLight || '#69db7c', theme.skyBottom, pale * 0.35), 0.32, 0.4),
          leafDark: mix(shade(theme.hillDark, 0.72), theme.skyBottom, pale * 0.35),
          trunk: mix('#7a4a2e', theme.skyBottom, pale * 0.35),
          accent: theme.accent, accent2: accent2Of(theme)
        };
        if (V15.tree === 'pine') pxPine(g, tx, baseY + 4, ts * 1.06, pal, i, !!K.snowCap);
        else if (V15.tree === 'palm') silPalm(g, tx, baseY + 4, ts * 1.5, pal.leaf, pal.trunk);
        else if (V15.tree === 'shroom')
          silMushroom(g, tx, baseY + 6, ts * 1.7, saturate(theme.accent, 0.3),
            mix('#ffe9c9', theme.skyBottom, pale * 0.4), 'rgba(255,255,255,.9)');
        else if (V15.tree === 'crystal')
          silCrystal(g, tx, baseY + 6, ts * 1.9, mix('#45d2ff', theme.skyBottom, pale * 0.4),
            'rgba(216,244,255,.95)');
        else if (V15.tree === 'dead') silDeadTree(g, tx, baseY + 4, ts * 1.55, shade(pal.leafDark, 0.8));
        else if (V15.tree === 'holo') {
          // Hologram tree: neon trunk + translucent cyan/pink canopy.
          g.strokeStyle = 'rgba(34,230,255,.85)'; g.lineWidth = 5 * ts; g.lineCap = 'round';
          g.beginPath(); g.moveTo(tx, baseY + 4);
          g.quadraticCurveTo(tx + 10 * ts, baseY - 90 * ts, tx, baseY - 170 * ts); g.stroke();
          pxBlob(g, tx, baseY - 216 * ts, 74 * ts, 58 * ts, 'rgba(34,230,255,.30)');
          pxBlob(g, tx - 30 * ts, baseY - 186 * ts, 48 * ts, 38 * ts, rgba(theme.accent, 0.32));
          pxBlob(g, tx + 34 * ts, baseY - 192 * ts, 44 * ts, 36 * ts, rgba(accent2Of(theme), 0.32));
          pxSpeckle(g, tx - 70 * ts, baseY - 268 * ts, 140 * ts, 110 * ts,
            ['rgba(160,245,255,.9)', rgba(theme.accent, 0.8), rgba(accent2Of(theme), 0.8)],
            3900 + i * 13, 36, 5);
        } else if (V15.tree === 'cloud') {
          pxBlob(g, tx, baseY - 120 * ts, 66 * ts, 42 * ts, 'rgba(255,255,255,.92)');
          pxBlob(g, tx - 20 * ts, baseY - 152 * ts, 46 * ts, 34 * ts, 'rgba(255,255,255,.95)');
          pxSpeckle(g, tx - 60 * ts, baseY - 180 * ts, 120 * ts, 80 * ts,
            [rgba(theme.accent, 0.6), rgba(accent2Of(theme), 0.6), 'rgba(190,220,255,.8)'],
            3950 + i * 13, 28, 5);
        } else pxTree(g, tx, baseY + 4, ts, pal, i);
        x += 52 * scale;
      }
      x += w + (4 + hash01(i, 113) * 16) * scale;
    }
    i++;
  }
  g.restore();
}

// V42: gebackene 3D-Tiefenreihe je Layer (Haeuser/Baeume/Tuerme/
// Kristalle/Boegen als extrudierte Pixel-Sprites: Front hell, Top
// hellste Flaeche, Seite dunkel, Pixel-Dither/Speckle). Spacing teilt
// STRIP_W, Hash modulo => nahtlos + Loop-Lock-kompatibel, kein Flackern.
function paintDepthLayer3D(g, theme, deco, layer) {
  const names=['far','mid','near','fore'], name=names[layer]||'mid';
  const baseY=BG_HEIGHT_V48.depthBaseY[layer], pale=[0.42,0.2,0,0][layer];
  const dep=BG_3D_V42.depth[name], dx=dep[0], dy=dep[1];
  const spacing=BG_3D_V42.spacing[name], K=kulisseOf(deco);
  const front=saturate(mix(theme.hill,theme.skyBottom,pale),0.3,0.2);
  const side=shade(saturate(mix(theme.hillDark,theme.skyBottom,pale),0.28),0.72);
  const topC=saturate(mix(theme.top||theme.hill,theme.skyBottom,pale*0.6),0.3,0.35);
  const acc=theme.accent, acc2=accent2Of(theme);
  const box=(bx,by,w,h,fc,sc,tc)=>{
    bx=pxSnap(bx);by=pxSnap(by);w=pxSnap(w);h=pxSnap(h);
    g.fillStyle=sc;g.beginPath();g.moveTo(bx+w,by-h);g.lineTo(bx+w+dx,by-h+dy);
    g.lineTo(bx+w+dx,by+dy);g.lineTo(bx+w,by);g.closePath();g.fill();
    g.fillStyle=tc;g.beginPath();g.moveTo(bx,by-h);g.lineTo(bx+dx,by-h+dy);
    g.lineTo(bx+w+dx,by-h+dy);g.lineTo(bx+w,by-h);g.closePath();g.fill();
    g.fillStyle=fc;g.fillRect(bx,by-h,w,h);
    g.fillStyle='rgba(255,255,255,.22)';g.fillRect(bx,by-h,w,4);
    g.fillStyle='rgba(0,0,0,.18)';g.fillRect(bx+w-5,by-h,5,h);
  };
  // Gestufte Boden-Terrassen mit Perspektiv-Linien (Pixel-Baender).
  for(let band=0;band<3;band++){
    const yy=baseY+6+band*16;
    g.fillStyle=rgba(band%2?theme.hillDark:theme.hill,0.20-band*0.04);
    g.fillRect(0,yy,STRIP_W,7);
    g.strokeStyle='rgba(255,255,255,.13)';g.lineWidth=2;g.beginPath();
    for(let x=0;x<=STRIP_W;x+=192){g.moveTo(x+band*26,yy);g.lineTo(x+band*26+dx*1.6,yy+13);}
    g.stroke();
  }
  const n=Math.round(STRIP_W/spacing);
  for(let i=0;i<n;i++){
    const hi=mod(i+layer*3,8), x=i*spacing+34+hash01(hi,7201+layer)*56;
    const kind=mod(hi+deco.length+layer,4), sc=[0.72,0.92,1.12,1.3][layer];
    g.fillStyle='rgba(8,12,28,.20)';g.beginPath();
    g.ellipse(x+42*sc,baseY+6,58*sc,8,0,0,TAU);g.fill();
    if(layer===3){ // Vordergrund: dunkle extrudierte Felsen/Balken
      box(x,baseY+4,86*sc,44*sc,shade(front,0.5),shade(side,0.55),shade(topC,0.6));
      box(x+22*sc,baseY-38*sc,40*sc,34*sc,shade(front,0.55),shade(side,0.6),shade(topC,0.65));
      continue;
    }
    if(kind===0){ // Haus mit Dach-Prisma
      const w=76*sc,h=(96+hash01(hi,7202)*42)*sc;
      box(x,baseY,w,h,saturate(mix(K.walls[hi%K.walls.length],theme.skyBottom,pale*0.4),0.22,0.25),side,topC);
      g.fillStyle=shade(K.roofs[hi%K.roofs.length],0.62);g.beginPath();
      g.moveTo(x-8,baseY-h);g.lineTo(x+w/2,baseY-h-36*sc);g.lineTo(x+w/2+dx,baseY-h-36*sc+dy);
      g.lineTo(x+w+8+dx,baseY-h+dy);g.lineTo(x+w+8,baseY-h);g.closePath();g.fill();
      g.fillStyle=saturate(K.roofs[hi%K.roofs.length],0.3,0.15);g.beginPath();
      g.moveTo(x-8,baseY-h);g.lineTo(x+w/2,baseY-h-36*sc);g.lineTo(x+w+8,baseY-h);g.closePath();g.fill();
      g.fillStyle=rgba(K.win,0.95);
      g.fillRect(x+13*sc,baseY-h+24*sc,15*sc,19*sc);g.fillRect(x+44*sc,baseY-h+24*sc,15*sc,19*sc);
      g.fillStyle=rgba(K.win,0.7);g.fillRect(x+w+dx*0.4,baseY-h+24*sc+dy*0.4,7,12);
    }else if(kind===1){ // Baum: Stamm + gestufte Voxel-Krone
      box(x+30*sc,baseY,17*sc,56*sc,'#7a4a2e','#54301a','#96603a');
      for(let k=0;k<3;k++){const w=(98-k*22)*sc;
        box(x+38*sc-w/2,baseY-(50+k*33)*sc,w,29*sc,shade(topC,0.94-k*0.06),shade(side,0.9),saturate(topC,0.2,0.35));}
      g.fillStyle=acc;for(let k=0;k<5;k++)
        g.fillRect(pxSnap(x+8*sc+hash01(hi*9+k,7203)*64*sc),pxSnap(baseY-(132-hash01(hi*9+k,7204)*66)*sc),6,6);
    }else if(kind===2){ // Turm/Saeule mit Zinnen-Tiefe
      const w=52*sc,h=(138+hash01(hi,7205)*52)*sc;
      box(x+12*sc,baseY,w,h,front,side,topC);
      for(let bx=0;bx<3;bx++)box(x+(8+bx*20)*sc,baseY-h,15*sc,17*sc,front,side,topC);
      g.fillStyle=rgba(acc2,0.9);g.fillRect(x+32*sc,baseY-h+30*sc,12*sc,17*sc);
      g.fillStyle=rgba(K.win,0.85);g.fillRect(x+32*sc,baseY-h+66*sc,12*sc,17*sc);
    }else{ // Kristall-/Tor-Prisma
      const h=(112+hash01(hi,7206)*38)*sc;
      g.fillStyle=shade(acc2,0.52);g.beginPath();
      g.moveTo(x+38*sc,baseY-h);g.lineTo(x+38*sc+dx,baseY-h+dy);
      g.lineTo(x+64*sc+dx,baseY+dy);g.lineTo(x+64*sc,baseY);g.closePath();g.fill();
      g.fillStyle=rgba(acc2,0.88);g.beginPath();
      g.moveTo(x+38*sc,baseY-h);g.lineTo(x+64*sc,baseY);g.lineTo(x+12*sc,baseY);g.closePath();g.fill();
      g.fillStyle='rgba(255,255,255,.55)';g.beginPath();
      g.moveTo(x+38*sc,baseY-h);g.lineTo(x+44*sc,baseY);g.lineTo(x+31*sc,baseY);g.closePath();g.fill();
      box(x+2*sc,baseY,74*sc,14*sc,side,shade(side,0.7),topC);
    }
    // V43 Detailgrad (Referenz-Prinzip, eigenes Design): dichte
    // Fenster/Lichter, Neon-Schilder, Antennen, nasse Reflexionen.
    const winCols=[K.win,acc,acc2,'#ffd166','#ffffff'];
    for(let wy=0;wy<6;wy++)for(let wx=0;wx<4;wx++){
      if(hash01(hi*31+wx*7+wy,7401+layer)<0.42)continue;
      g.fillStyle=rgba(winCols[(hi+wx+wy)%winCols.length],0.55+hash01(hi+wx,7402)*0.45);
      g.fillRect(pxSnap(x+(10+wx*19)*sc),pxSnap(baseY-(118-wy*17)*sc),pxSnap(7*sc),pxSnap(9*sc));
    }
    if(hi%2===0){ // vertikales Leuchtschild + Antenne mit Beacon
      g.fillStyle=rgba(acc,0.92);g.fillRect(pxSnap(x+82*sc),pxSnap(baseY-112*sc),pxSnap(8*sc),pxSnap(44*sc));
      g.fillStyle='rgba(255,255,255,.9)';
      for(let k=0;k<4;k++)g.fillRect(pxSnap(x+84*sc),pxSnap(baseY-(106-k*11)*sc),pxSnap(4*sc),pxSnap(6*sc));
      g.strokeStyle='rgba(16,18,36,.85)';g.lineWidth=2.4;g.beginPath();
      g.moveTo(x+40*sc,baseY-132*sc);g.lineTo(x+40*sc,baseY-158*sc);g.stroke();
      g.fillStyle=acc;g.fillRect(pxSnap(x+37*sc),pxSnap(baseY-163*sc),6,6);
    }
    // Reflexionen: gestrichelte Pixel-Saeulen unter den Lichtern
    for(let rx=0;rx<5;rx++){
      const col=winCols[(hi+rx)%winCols.length];
      for(let seg=0;seg<4;seg++){
        g.fillStyle=rgba(col,0.34-seg*0.07);
        g.fillRect(pxSnap(x+(12+rx*17)*sc+((seg%2)?3:-3)),pxSnap(baseY+10+seg*11),pxSnap((13-seg*2.4)*sc),4);
      }
    }
    pxSpeckle(g,x,baseY-150*sc,96*sc,140*sc,
      ['rgba(255,255,255,.14)','rgba(0,0,0,.13)',rgba(acc2,0.10)],7300+hi*13+layer*101,26,5);
  }
}

// V45: Assets als isometrische Voxel-Objekte (Referenz-Prinzip:
// gestapelte Wuerfel, gestufte Kronen, Iso-Boden mit Weg), eigenes
// Design. In Strips gebacken = 0 Frame-Kosten, Spacing teilt STRIP_W,
// Hash modulo + Loop-Lock => nahtlos, kein Flackern, nicht platt.
function paintIsoVoxelLayer(g,theme,deco,layer){
  const names=['far','mid','near'],name=names[layer]||'mid';
  const baseY=BG_HEIGHT_V48.isoBaseY[layer],pale=[0.42,0.2,0][layer];
  const spacing=ISO_V45.spacing[name],sc=[0.72,0.95,1.18][layer],K=kulisseOf(deco);
  const mixP=c=>saturate(mix(c,theme.skyBottom,pale*0.55),0.28,0.18);
  const leaf=mixP(theme.top||theme.hill),leafHi=mixP(theme.topLight||theme.top||theme.hill);
  const leafD=shade(mixP(theme.hillDark),0.78),trunk=mixP('#7a4a2e');
  const acc=theme.accent,acc2=accent2Of(theme);
  const poly=(pts,col)=>{g.fillStyle=col;g.beginPath();pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.fill();};
  // Iso-Wuerfel: Top-Raute hell, links mittel, rechts dunkel.
  const cube=(cx,cy,w,h,col)=>{
    const d=w*0.5;
    poly([[cx-w,cy],[cx,cy+d],[cx,cy+d+h],[cx-w,cy+h]],shade(col,0.82));
    poly([[cx+w,cy],[cx,cy+d],[cx,cy+d+h],[cx+w,cy+h]],shade(col,0.58));
    poly([[cx,cy-d],[cx+w,cy],[cx,cy+d],[cx-w,cy]],saturate(col,0.16,0.22));
    g.fillStyle='rgba(255,255,255,.20)';g.fillRect(pxSnap(cx-w*0.4),pxSnap(cy-d*0.35),Math.max(3,w*0.28),3);
  };
  const stack=(cx,by,levels,w0,colA,colB,seed)=>{
    for(let k=0;k<levels;k++){const w=w0*(1-k*0.17);
      cube(cx+(hash01(seed+k,7501)-0.5)*6*sc,by-k*w0*0.62,w,w*0.72,k%2?colB:colA);}
  };
  const tree=(x,by,seed)=>{cube(x,by-34*sc,11*sc,38*sc,trunk);cube(x-16*sc,by-62*sc,10*sc,24*sc,trunk);cube(x+16*sc,by-70*sc,10*sc,28*sc,trunk);
    stack(x,by-58*sc,5,54*sc,leaf,leafHi,seed);stack(x-34*sc,by-76*sc,3,34*sc,leafD,leaf,seed+4);stack(x+34*sc,by-84*sc,3,32*sc,leafHi,leaf,seed+8);
    g.fillStyle=acc;for(let k=0;k<6;k++)g.fillRect(pxSnap(x+(hash01(seed+k,7502)-0.5)*76*sc),pxSnap(by-(66+hash01(seed+k,7503)*92)*sc),5,5);};
  const pine=(x,by,seed)=>{cube(x,by-26*sc,10*sc,30*sc,trunk);stack(x,by-44*sc,6,48*sc,leafD,leaf,seed);stack(x-28*sc,by-58*sc,3,28*sc,leafD,leaf,seed+3);stack(x+28*sc,by-66*sc,3,26*sc,leaf,leafHi,seed+6);
    if(deco==='snow'||deco==='christmas'){g.fillStyle='rgba(255,255,255,.92)';g.fillRect(pxSnap(x-10*sc),pxSnap(by-176*sc),20*sc,6);}
    if(deco==='christmas')for(let k=0;k<8;k++){g.fillStyle=['#ffd83d','#ff4757','#45d2ff','#51ffb0'][k%4];
      g.fillRect(pxSnap(x+(hash01(seed+k,7504)-0.5)*64*sc),pxSnap(by-(58+hash01(seed+k,7505)*104)*sc),5,5);}};
  const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(pxSnap(x),pxSnap(y),Math.max(2,pxSnap(w)),Math.max(2,pxSnap(h)));};
  const house=(x,by,seed)=>{const wall=mixP(K.walls[seed%K.walls.length]),roof=mixP(K.roofs[seed%K.roofs.length]);
    cube(x,by-8*sc,66*sc,10*sc,shade(wall,0.62)); // foundation / steps base
    cube(x,by-58*sc,58*sc,62*sc,wall);
    // brick courses + corner stones (small pixel detail, baked)
    for(let r=0;r<5;r++)for(let q=0;q<4;q++)rect(x-(44-q*22-(r%2)*8)*sc,by-(22+r*13)*sc,11*sc,3*sc,r%2?'rgba(0,0,0,.13)':'rgba(255,255,255,.16)');
    for(let r=0;r<4;r++){rect(x-55*sc,by-(28+r*16)*sc,7*sc,9*sc,'rgba(255,255,255,.28)');rect(x+48*sc,by-(20+r*16)*sc,7*sc,9*sc,'rgba(0,0,0,.20)');}
    stack(x,by-112*sc,3,66*sc,roof,shade(roof,1.14),seed+9);
    // roof tile rows, ridge, chimney + smoke pixels
    for(let r=0;r<3;r++)for(let q=0;q<6;q++)rect(x-(48-q*17)*sc,by-(126+r*17)*sc,10*sc,3*sc,r%2?'rgba(0,0,0,.18)':'rgba(255,255,255,.22)');
    cube(x+34*sc,by-142*sc,13*sc,30*sc,mixP('#8a5a4a'));rect(x+25*sc,by-158*sc,19*sc,6*sc,shade(roof,.7));
    for(let k=0;k<4;k++)rect(x+(38+k*5)*sc,by-(166+k*11)*sc,(7+k*2)*sc,5*sc,'rgba(235,242,255,.55)');
    const win=(wx,wy,ww,wh,side)=>{rect(wx-3*sc,wy-3*sc,ww+6*sc,wh+6*sc,side?'rgba(30,28,44,.75)':'#fff4dc');
      rect(wx,wy,ww,wh,rgba(K.win,0.96));rect(wx+ww*.42,wy,3*sc,wh,'rgba(40,36,52,.8)');rect(wx,wy+wh*.46,ww,3*sc,'rgba(40,36,52,.8)');
      rect(wx+2*sc,wy+2*sc,ww*.28,wh*.72,rgba(acc,0.55));rect(wx+ww*.68,wy+2*sc,ww*.24,wh*.72,rgba(acc2,0.5));
      rect(wx-4*sc,wy+wh+4*sc,ww+8*sc,5*sc,shade(wall,.62));
      for(let f=0;f<4;f++)rect(wx+(2+f*ww/4),wy+wh+1*sc,4*sc,4*sc,[acc,acc2,'#ff5d8f','#ffd83d'][f]);};
    win(x-42*sc,by-82*sc,17*sc,22*sc);win(x+20*sc,by-74*sc,15*sc,20*sc,1);win(x-38*sc,by-42*sc,14*sc,17*sc);
    // balcony / awning / sign
    rect(x+12*sc,by-48*sc,34*sc,5*sc,shade(roof,.75));
    for(let q=0;q<5;q++)rect(x+(14+q*7)*sc,by-60*sc,3*sc,12*sc,'rgba(35,30,45,.8)');
    rect(x-52*sc,by-104*sc,28*sc,10*sc,acc);rect(x-48*sc,by-101*sc,18*sc,3*sc,'rgba(255,255,255,.9)');
    // door with frame, panels, knob, lamp and steps
    rect(x-11*sc,by-48*sc,24*sc,48*sc,'#fff4dc');rect(x-7*sc,by-44*sc,16*sc,44*sc,shade(roof,.62));
    rect(x-4*sc,by-40*sc,10*sc,14*sc,'rgba(255,255,255,.18)');rect(x-4*sc,by-21*sc,10*sc,14*sc,'rgba(0,0,0,.16)');
    rect(x+5*sc,by-25*sc,4*sc,4*sc,'#ffd83d');rect(x+16*sc,by-46*sc,7*sc,10*sc,rgba(K.win,.95));
    rect(x-16*sc,by-5*sc,34*sc,5*sc,shade(wall,.55));rect(x-11*sc,by,24*sc,4*sc,shade(wall,.72));};
  const carDetailed=(x,by,seed)=>{const body=mixP([acc,acc2,'#e63946','#2a9d8f','#f4a261','#4361ee'][Math.abs(seed)%6]);
    const isoBox=(cx,cy,w,h,col)=>{poly([[cx-w,cy],[cx,cy+w*.32],[cx,cy+w*.32+h],[cx-w,cy+h]],shade(col,.82));
      poly([[cx+w,cy],[cx,cy+w*.32],[cx,cy+w*.32+h],[cx+w,cy+h]],shade(col,.56));
      poly([[cx,cy-w*.32],[cx+w,cy],[cx,cy+w*.32],[cx-w,cy]],saturate(col,.18,.24));};
    isoBox(x,by-30*sc,62*sc,27*sc,body);isoBox(x-4*sc,by-62*sc,38*sc,25*sc,shade(body,1.05));
    // cabin glass, pillars, roof highlight
    rect(x-34*sc,by-66*sc,25*sc,17*sc,'#bdeaff');rect(x+1*sc,by-60*sc,24*sc,16*sc,'#9fdcff');
    rect(x-9*sc,by-68*sc,6*sc,22*sc,shade(body,.72));rect(x-28*sc,by-78*sc,48*sc,5*sc,'rgba(255,255,255,.42)');
    // doors, handles, side stripe, grille/bumpers/lights/mirrors
    rect(x-42*sc,by-39*sc,34*sc,3*sc,'rgba(0,0,0,.28)');rect(x-2*sc,by-34*sc,36*sc,3*sc,'rgba(255,255,255,.34)');
    rect(x-18*sc,by-35*sc,11*sc,3*sc,'#22222e');rect(x+18*sc,by-30*sc,11*sc,3*sc,'#22222e');
    rect(x+48*sc,by-36*sc,13*sc,17*sc,shade(body,.62));rect(x+52*sc,by-31*sc,7*sc,4*sc,'#22222e');rect(x+52*sc,by-24*sc,7*sc,4*sc,'#22222e');
    rect(x+55*sc,by-42*sc,8*sc,8*sc,'#fff3b0');rect(x-64*sc,by-34*sc,7*sc,9*sc,'#ff4757');
    rect(x-68*sc,by-17*sc,16*sc,7*sc,'#d7dee8');rect(x+50*sc,by-13*sc,18*sc,7*sc,'#d7dee8');
    rect(x-42*sc,by-58*sc,10*sc,7*sc,shade(body,.7));rect(x+34*sc,by-52*sc,10*sc,7*sc,shade(body,.7));
    // wheels with tyres, hubcaps, spokes; exhaust puffs
    for(const wx of[-38,38]){g.fillStyle='#11141f';g.beginPath();g.ellipse(x+wx*sc,by-4*sc,15*sc,15*sc,0,0,TAU);g.fill();
      g.fillStyle='#c7d2e0';g.beginPath();g.ellipse(x+wx*sc,by-4*sc,7*sc,7*sc,0,0,TAU);g.fill();
      rect(x+(wx-1)*sc,by-17*sc,3*sc,25*sc,'#5b6779');rect(x+(wx-11)*sc,by-6*sc,22*sc,3*sc,'#5b6779');}
    for(let k=0;k<3;k++)rect(x-(76+k*9)*sc,by-(10+k*4)*sc,(6+k*2)*sc,4*sc,'rgba(230,238,248,.5)');};
  const personDetailed=(x,by,seed)=>{const acts=ASSETS_V46.activities,act=acts[Math.abs(seed)%acts.length];
    const skin=mixP(['#f2c49b','#c68642','#8d5524','#ffdbac'][Math.abs(seed)%4]);
    const cloth=mixP([acc,acc2,'#e63946','#2a9d8f','#ffd166','#4361ee'][Math.abs(seed+2)%6]);
    const pants=mixP(['#26324f','#5d3a24','#31572c','#6d597a'][Math.abs(seed+1)%4]);
    const hair=mixP(['#2b2118','#6b4226','#d9a441','#22222e','#b5651d'][Math.abs(seed+3)%5]);
    const run=act==='run'||act==='walk',dance=act==='dance';
    // legs / shoes in activity pose, torso clothing with belt/buttons
    rect(x-(run?15:10)*sc,by-34*sc,9*sc,31*sc,pants);rect(x+(run?7:2)*sc,by-(run?27:34)*sc,9*sc,31*sc,shade(pants,.82));
    rect(x-(run?19:13)*sc,by-5*sc,15*sc,6*sc,'#22222e');rect(x+(run?5:0)*sc,by-(run?8:5)*sc,15*sc,6*sc,'#f1fa8c');
    cube(x,by-72*sc,19*sc,40*sc,cloth);rect(x-17*sc,by-43*sc,34*sc,6*sc,'#3a2a20');
    for(let q=0;q<3;q++)rect(x-2*sc,by-(66-q*9)*sc,4*sc,4*sc,'#ffffff');
    rect(x-15*sc,by-70*sc,8*sc,18*sc,rgba(acc2,.65));
    // arms/hands posed by activity
    const arm=(ax,ay,w,h,col)=>rect(x+ax*sc,by+ay*sc,w*sc,h*sc,col);
    if(dance||act==='wave'){arm(-27,-96,8,34,cloth);arm(19,-96,8,34,cloth);arm(-28,-104,9,10,skin);arm(20,-104,9,10,skin);}
    else if(act==='eat'||act==='drink'||act==='read'||act==='chess'){arm(-27,-70,8,28,cloth);arm(8,-66,24,8,cloth);arm(29,-68,9,9,skin);}
    else if(run){arm(-28,-66,22,8,cloth);arm(8,-76,22,8,cloth);arm(-32,-68,9,9,skin);arm(28,-78,9,9,skin);}
    else{arm(-27,-72,8,34,cloth);arm(19,-72,8,34,cloth);arm(-28,-40,9,9,skin);arm(20,-40,9,9,skin);}
    // head, hair/hat, face
    cube(x,by-104*sc,17*sc,25*sc,skin);rect(x-17*sc,by-116*sc,34*sc,12*sc,hair);
    rect(x-19*sc,by-106*sc,7*sc,24*sc,hair);if(seed%3===0){rect(x-22*sc,by-118*sc,44*sc,6*sc,acc);rect(x-14*sc,by-130*sc,28*sc,13*sc,acc2);}
    rect(x-9*sc,by-96*sc,4*sc,5*sc,'#161824');rect(x+6*sc,by-96*sc,4*sc,5*sc,'#161824');
    rect(x-3*sc,by-88*sc,8*sc,3*sc,'#9c4a3c');rect(x-14*sc,by-90*sc,6*sc,4*sc,'rgba(255,120,150,.55)');
    // activity props: chess/eat/drink/read/ball/garden/dance notes
    if(act==='chess'){rect(x+24*sc,by-48*sc,42*sc,6*sc,'#8a5a33');for(let r=0;r<3;r++)for(let q=0;q<5;q++)rect(x+(27+q*8)*sc,by-(54+r*3)*sc,7*sc,3*sc,(r+q)%2?'#33415e':'#f7ead2');
      for(let q=0;q<4;q++)rect(x+(29+q*10)*sc,by-64*sc,5*sc,9*sc,q%2?'#fff':'#22222e');}
    else if(act==='eat'){rect(x+24*sc,by-58*sc,24*sc,5*sc,'#fff');rect(x+31*sc,by-66*sc,10*sc,8*sc,'#ff8a3d');}
    else if(act==='drink'){rect(x+28*sc,by-72*sc,11*sc,15*sc,acc2);rect(x+31*sc,by-84*sc,3*sc,12*sc,'#fff');}
    else if(act==='read'){rect(x+18*sc,by-76*sc,30*sc,22*sc,'#fff');rect(x+31*sc,by-76*sc,3*sc,22*sc,'#8d99b0');}
    else if(act==='ball'){g.fillStyle='#fff';g.beginPath();g.ellipse(x+42*sc,by-18*sc,13*sc,13*sc,0,0,TAU);g.fill();rect(x+35*sc,by-25*sc,8*sc,8*sc,acc);}
    else if(act==='garden'){for(let q=0;q<4;q++){rect(x+(28+q*11)*sc,by-24*sc,3*sc,22*sc,'#2e9e5b');rect(x+(25+q*11)*sc,by-32*sc,9*sc,9*sc,[acc,acc2,'#ff5d8f','#ffd83d'][q]);}}
    else if(dance){for(let q=0;q<4;q++)rect(x+(30+q*10)*sc,by-(112+q%2*12)*sc,5*sc,12*sc,[acc,acc2,'#ffd83d','#51ffb0'][q]);}};
  // V50: super kleine Hintergrund-Menschen, proportional zum Haus;
  // Auto passend dazu. Detailzeichnung bleibt, nur Massstab kleiner.
  const car=(x,by,seed)=>{g.save();g.translate(x,by);g.scale(PROPORTIONS_V50.isoCarScale,PROPORTIONS_V50.isoCarScale);carDetailed(0,0,seed);g.restore();};
  const person=(x,by,seed)=>{g.save();g.translate(x,by);g.scale(PROPORTIONS_V50.isoPersonScale,PROPORTIONS_V50.isoPersonScale);personDetailed(0,0,seed);g.restore();};
  const tower=(x,by,seed)=>{stack(x,by-30*sc,4,42*sc,mixP(theme.hill),mixP(theme.hillDark),seed);
    cube(x,by-168*sc,30*sc,20*sc,mixP(K.roofs[seed%K.roofs.length]));
    g.fillStyle=rgba(K.win,0.95);g.fillRect(pxSnap(x-7*sc),pxSnap(by-128*sc),13*sc,17*sc);
    g.fillStyle=acc;g.fillRect(pxSnap(x-3),pxSnap(by-196*sc),6,6);};
  const crystal=(x,by,seed)=>{stack(x,by-18*sc,4,34*sc,mixP(acc2),mixP(acc),seed);
    g.fillStyle='rgba(255,255,255,.75)';g.fillRect(pxSnap(x-4),pxSnap(by-118*sc),5,34*sc);};
  const rock=(x,by,seed)=>{cube(x,by-20*sc,44*sc,26*sc,mixP(theme.hillDark));
    cube(x+24*sc,by-38*sc,28*sc,22*sc,mixP(theme.hill));cube(x-30*sc,by-30*sc,22*sc,16*sc,mixP(theme.hill));};
  const bush=(x,by,seed)=>{cube(x,by-18*sc,36*sc,24*sc,leaf);cube(x+30*sc,by-28*sc,26*sc,20*sc,leafHi);
    cube(x-32*sc,by-26*sc,24*sc,18*sc,leafD);
    g.fillStyle=acc2;for(let k=0;k<5;k++)g.fillRect(pxSnap(x+(hash01(seed+k,7506)-0.5)*72*sc),pxSnap(by-(30+hash01(seed+k,7507)*24)*sc),5,5);};
  const mushroom=(x,by,seed)=>{cube(x,by-30*sc,20*sc,34*sc,mixP('#ffe9c9'));stack(x,by-62*sc,3,54*sc,mixP(acc),mixP(acc2),seed);
    g.fillStyle='rgba(255,255,255,.9)';for(let k=0;k<5;k++)g.fillRect(pxSnap(x+(hash01(seed+k,7508)-0.5)*70*sc),pxSnap(by-(76+hash01(seed+k,7509)*42)*sc),6,5);};
  const cactus=(x,by,seed)=>{stack(x,by-24*sc,4,24*sc,mixP('#1f9e6e'),mixP('#2fbf7a'),seed);
    cube(x-34*sc,by-72*sc,15*sc,30*sc,mixP('#1f9e6e'));cube(x+34*sc,by-92*sc,15*sc,34*sc,mixP('#2fbf7a'));
    g.fillStyle=acc;g.fillRect(pxSnap(x-4),pxSnap(by-148*sc),8,8);};
  const palm=(x,by,seed)=>{for(let k=0;k<4;k++)cube(x+k*7*sc,by-(18+k*26)*sc,12*sc,24*sc,trunk);
    stack(x+30*sc,by-118*sc,3,48*sc,leaf,leafHi,seed);};
  const deadtree=(x,by,seed)=>{stack(x,by-24*sc,4,22*sc,shade(mixP(theme.hillDark),0.7),shade(mixP(theme.hillDark),0.9),seed);
    cube(x-30*sc,by-104*sc,13*sc,26*sc,shade(mixP(theme.hillDark),0.75));
    cube(x+30*sc,by-126*sc,13*sc,30*sc,shade(mixP(theme.hillDark),0.75));};
  const lamp=(x,by,seed)=>{cube(x,by-20*sc,12*sc,64*sc,mixP(theme.hillDark));cube(x,by-96*sc,24*sc,18*sc,mixP(acc));
    g.fillStyle=rgba(acc2,0.5);g.beginPath();g.ellipse(x,by-92*sc,42*sc,16*sc,0,0,TAU);g.fill();};
  const painters={tree,pine,house,car,person,tower,crystal,rock,bush,mushroom,cactus,palm,deadtree,lamp};
  const kinds=(ISO_V45.assets[deco]||ISO_V45.assets.flowers).filter(k=>k!=='path');
  const n=Math.round(STRIP_W/spacing);
  // Iso-Boden: Rauten-Kacheln + Weg (Spacing teilt Strip exakt).
  for(let i=0;i<n;i++)for(let r=0;r<2;r++){
    const cx=i*spacing+spacing/2+(r?spacing/4:-spacing/4),cy=baseY+16+r*22*sc,w=spacing*0.46;
    poly([[cx,cy-w*0.24],[cx+w,cy],[cx,cy+w*0.24],[cx-w,cy]],rgba(r?theme.hillDark:theme.top,0.20));
    poly([[cx,cy-9*sc],[cx+30*sc,cy],[cx,cy+9*sc],[cx-30*sc,cy]],rgba(K.roofs[0],0.34));
  }
  for(let i=0;i<n;i++){
    const hi=mod(i+layer*2,12),x=i*spacing+spacing/2+(hash01(hi,7510+layer)-0.5)*44;
    const by=baseY+8+(hi%2)*14*sc,kind=kinds[mod(hi+layer,kinds.length)];
    g.fillStyle='rgba(8,12,28,.22)';g.beginPath();g.ellipse(x,by+12*sc,62*sc,10*sc,0,0,TAU);g.fill();
    (painters[kind]||tree)(x,by,hi*7+layer*31);
    // V47: ganze Map dicht befuellt - zweite Reihe + Vordergrund,
    // alles gleicher Iso-Voxel-Stil wie Baeume (cube/stack).
    const fx=x+spacing*0.5,fby=by-26*sc;
    const fillKind=kinds[mod(hi+layer+2,kinds.length)];
    (painters[fillKind]||bush)(fx,fby,hi*23+layer*13+5);
    if(i%2===0) car(x+spacing*0.30,by+6*sc,hi*13+layer*7);
    else person(x+spacing*0.32,by+8*sc,hi*17+layer*5);
    person(x-spacing*0.32,by+8*sc,hi*19+layer*3+1);
    person(x+spacing*0.08,by+11*sc,hi*23+layer*7+2); // V50 extra tiny figure
    bush(x-spacing*0.46,by+4*sc,hi*11+3);
    lamp(x+spacing*0.46,by+2*sc,hi*29+layer);
    // Lichterkette / Neon-Girlande zwischen den Assets (gebaken)
    for(let q=0;q<6;q++){const gx=x-spacing*0.42+q*spacing*0.17,gy=by-(118+Math.sin(q*1.1+hi)*10)*sc;
      rect(gx,gy,6*sc,6*sc,[acc,acc2,'#ffd83d','#ff4757','#51ffb0','#45d2ff'][mod(q+hi,6)]);}
    if(deco==='christmas'||deco==='snow')for(let q=0;q<7;q++)rect(x-spacing*0.45+q*spacing*0.15,by+8*sc,16*sc,5*sc,'rgba(255,255,255,.92)');
    if(deco==='cybercity')for(let q=0;q<5;q++)rect(x-spacing*0.4+q*spacing*0.2,by+14*sc,22*sc,4*sc,rgba([acc,acc2,'#ffe45e'][q%3],0.55));
  }
}

function paintLayer(g, theme, deco, layer) {
  // layer: 0 far, 1 mid, 2 near, 3 foreground. Atmospheric perspective:
  // far = pale & blue-shifted, near = saturated & darker.
  const baseY = BG_HEIGHT_V48.layerBaseY[layer];
  // V15: less pale wash, saturated layer colours (far still lighter
  // for atmospheric perspective, but colours stay intense).
  const pale = [0.42, 0.2, 0, 0][layer];
  let col = saturate(mix(theme.hill, theme.skyBottom, pale), 0.3, 0.25);
  let colDark = saturate(mix(theme.hillDark, theme.skyBottom, pale), 0.28, 0.15);
  if (layer === 2) { col = saturate(shade(theme.hill, 0.96), 0.34, 0.3); colDark = saturate(shade(theme.hillDark, 0.92), 0.3, 0.15); }
  if (layer === 3) { col = shade(theme.hillDark, 0.42); colDark = col; }
  if (deco === 'cybercity') {
    // Lift the skyline out of the night: violet far towers, blue mid.
    if (layer === 0) { col = mix(col, '#5a3a9a', 0.55); colDark = mix(colDark, '#3d2670', 0.55); }
    if (layer === 1) { col = mix(col, '#2a2a6a', 0.45); colDark = mix(colDark, '#1d1d4d', 0.45); }
  }
  const trunk = shade(colDark, 0.62);
  const accent = saturate(mix(theme.accent, theme.skyBottom, pale * 0.55), 0.3);
  const accent2 = accent2Of(theme);
  const seed = layer * 100;
  // Edge wrap is handled centrally by stripsFor (triple paint), so a
  // motif is painted exactly once here — no double-drawn alpha at seams.
  const wrap = (x, fn) => fn(x);
  const spacing = [384, 256, 192][layer] || 256;
  const s = [0.95, 1.18, 1.42][layer] || 1; // V15: bigger motifs

  if (layer === 3) { paintForeground(g, theme, deco, col); return; }

  // Ground ridge for the layer (clouds/beach/desert get special bases).
  if (deco === 'clouds') {
    if (layer === 0) pxFarSilhouette(g, theme, deco, layer, baseY, pale);
    g.fillStyle = layer === 2 ? 'rgba(255,255,255,.96)' : mix('#ffffff', theme.skyBottom, pale);
    for (let i = 0; i < STRIP_W / 192; i++) {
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
    // Cloud-sea sparkle + accent/accent2 reflection dashes.
    pxSpeckle(g, 0, baseY - 40, STRIP_W, 84,
      ['rgba(255,255,255,.9)', rgba(theme.accent, 0.5), rgba(accent2, 0.5)],
      4000 + layer * 101, 90, 5);
    paintTownRow(g, theme, deco, layer, baseY + 6, pale); // Wolkenstadt + Baumhaeuser
    return;
  }
  if (deco === 'beach' && layer === 0) {
    // Sea band with static sparkle lines.
    const sea = g.createLinearGradient(0, 448, 0, 620);
    sea.addColorStop(0, mix('#2ea8d8', theme.skyBottom, 0.35));
    sea.addColorStop(1, mix('#1a74c9', theme.skyBottom, 0.15));
    g.fillStyle = sea;
    g.fillRect(0, 456, STRIP_W, 178);
    g.fillStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i < 46; i++) {
      const x = hash01(i, 71) * STRIP_W, y = 544 + hash01(i, 72) * 120;
      g.fillRect(x, y, 22 + hash01(i, 73) * 42, 3);
    }
    // Sun/window reflection streaks on the sea (accent + accent2).
    for (let i = 0; i < 22; i++) {
      const x = (i + 0.5) * (STRIP_W / 22) + (hash01(i, 74) - 0.5) * 30;
      const colr = ['#ffcd6e', theme.accent, accent2, '#ffffff'][i % 4];
      for (let seg = 0; seg < 6; seg++) {
        g.fillStyle = rgba(colr, 0.5 - seg * 0.07);
        g.fillRect(pxSnap(x + Math.sin(seg * 1.8 + i) * 5 - 7 + seg),
          pxSnap(540 + seg * 17), Math.max(4, 15 - seg * 1.8), 5);
      }
    }
  }
  // Rolling ridge base (V9): vertical gradient shading, an extra paler
  // ridge behind the far layer for depth, a rim-light crest line and
  // baked texture speckles. Sine periods divide STRIP_W exactly.
  const ridgeY = (x, dy = 0) => baseY - 26 + dy
    - Math.sin((x / STRIP_W) * TAU * 3 + layer * 1.7) * 22
    - Math.sin((x / STRIP_W) * TAU * 7 + layer) * 8;
  const ridgePath = dy => {
    g.beginPath();
    g.moveTo(0, VIEW_H);
    for (let x = 0; x <= STRIP_W; x += 32) g.lineTo(x, ridgeY(x, dy));
    g.lineTo(STRIP_W, VIEW_H);
    g.closePath();
  };
  if (layer === 0) { // extra distant ridge = one more depth plane
    g.fillStyle = mix(theme.hill, theme.skyBottom, 0.74);
    ridgePath(-58);
    g.fill();
    // V15 distant plane: glowing mountains / neon skyline / spires.
    if (!(deco === 'beach')) pxFarSilhouette(g, theme, deco, layer, baseY, pale);
    else pxFarSilhouette(g, theme, deco, layer, 560, pale);
  }
  if (layer === 1 && (DUSK_DECOS.has(deco) || WARM_DUSK_DECOS.has(deco))) {
    // Second skyline plane behind the mid town (dusk depth + haze).
    g.save();
    g.globalAlpha = 0.82;
    pxFarSilhouette(g, theme, deco, layer, baseY + 8, pale);
    g.restore();
    const haze2 = g.createLinearGradient(0, baseY - 260, 0, baseY + 20);
    haze2.addColorStop(0, rgba(accent2, 0));
    haze2.addColorStop(1, rgba(accent2, 0.16));
    g.fillStyle = haze2;
    g.fillRect(0, baseY - 260, STRIP_W, 280);
  }
  const ridgeGrad = g.createLinearGradient(0, baseY - 80, 0, VIEW_H);
  ridgeGrad.addColorStop(0, shade(col, 1.08));
  ridgeGrad.addColorStop(0.45, col);
  ridgeGrad.addColorStop(1, shade(colDark, 0.68));
  g.fillStyle = ridgeGrad;
  ridgePath(0);
  g.fill();
  // Rim light along the crest.
  g.strokeStyle = layer === 2 ? rgba(theme.accent, 0.35) : 'rgba(255,255,255,.32)';
  g.lineWidth = layer === 2 ? 3.4 : 2.4;
  g.beginPath();
  for (let x = 0; x <= STRIP_W; x += 32) {
    if (x === 0) g.moveTo(x, ridgeY(x)); else g.lineTo(x, ridgeY(x));
  }
  g.stroke();
  // Baked texture: chunky pixel clusters + dither along the crest.
  for (let i = 0; i < 170; i++) {
    const x = hash01(i + seed, 85) * STRIP_W;
    const y = ridgeY(x) + 8 + hash01(i + seed, 86) * Math.max(18, VIEW_H - ridgeY(x) - 16);
    g.fillStyle = hash01(i + seed, 87) > 0.62 ? 'rgba(255,255,255,.16)'
      : hash01(i + seed, 87) > 0.3 ? 'rgba(0,0,0,.17)' : rgba(accent2, 0.13);
    const sz = 4 + hash01(i + seed, 88) * 7;
    g.fillRect(pxSnap(x), pxSnap(y), pxSnap(sz) || 4, pxSnap(sz * 0.7) || 4);
  }
  // Stepped crest highlight segments (pixel rim light).
  g.fillStyle = layer === 2 ? rgba(theme.accent, 0.5) : 'rgba(255,255,255,.45)';
  for (let x = 0; x < STRIP_W; x += 32) {
    if (hash01(x + seed, 90) < 0.3) continue;
    g.fillRect(x, pxSnap(ridgeY(x + 16) - 3), 30, 4.4);
  }
  // V15 ridge cluster strokes: stepped light/shade dashes following
  // the crest + haze wash so far layers melt into the dusk/sky.
  for (let i = 0; i < 80; i++) {
    const bx = hash01(i + seed, 911) * STRIP_W;
    const by = ridgeY(bx) + 10 + hash01(i + seed, 912) * 96;
    const len = 30 + hash01(i + seed, 913) * 86;
    g.fillStyle = hash01(i + seed, 914) > 0.45
      ? `rgba(255,255,255,${0.07 + hash01(i + seed, 915) * 0.09})`
      : `rgba(10,14,34,${0.07 + hash01(i + seed, 915) * 0.10})`;
    g.fillRect(pxSnap(bx), pxSnap(by), pxSnap(len), 5 + hash01(i + seed, 916) * 6);
  }
  if (layer < 2) {
    const haze = g.createLinearGradient(0, baseY - 150, 0, baseY + 30);
    haze.addColorStop(0, rgba(theme.skyBottom, 0));
    haze.addColorStop(0.7, rgba(accent2, layer === 0 ? 0.13 : 0.07));
    haze.addColorStop(1, rgba(theme.skyBottom, layer === 0 ? 0.30 : 0.16));
    g.fillStyle = haze;
    g.fillRect(0, baseY - 150, STRIP_W, 180);
  }
  const dotCols = {
    flowers: [theme.accent, '#ffd83d', '#ffffff'], jungle: ['#ffd83d', '#ff8fb3'],
    mushrooms: ['#9fe8ff', '#ffffff'], snow: ['#ffffff'], crystals: ['#45d2ff', '#9775fa'],
    volcano: ['#ff8a3d', '#ffb703'], night: ['#ffe45e'], ghost: ['#ffd678'],
    fortress: ['#ffb74d'], torches: ['#ffb74d'], pipes: ['#7dd7ff'], desert: ['#fff3d6'],
    beach: ['#ffffff', '#ffd9e8'], cybercity: ['#ff2e88', '#22e6ff', '#ffe45e'], christmas: ['#ffd83d', '#ff4757', '#51ffb0', '#ffffff']
  }[deco];
  if (dotCols) {
    const cols15 = [...dotCols, accent2, theme.accent];
    for (let i = 0; i < 64; i++) {
      const x = hash01(i + seed, 93) * STRIP_W;
      const y = ridgeY(x) + 6 + hash01(i + seed, 94) * 60;
      g.fillStyle = rgba(cols15[i % cols15.length], layer === 0 ? 0.5 : 0.85);
      const sz = 4 + hash01(i + seed, 95) * 5;
      g.fillRect(pxSnap(x), pxSnap(y), sz, sz * 0.85);
      g.fillStyle = 'rgba(255,255,255,.8)';
      g.fillRect(pxSnap(x), pxSnap(y), 2.4, 2.4);
    }
  }
  if (deco === 'desert' || deco === 'beach') {
    // Dune / foam crest lines following the ridge (periodic sines).
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.lineWidth = 2.6;
    for (const dy of [26, 52]) {
      g.beginPath();
      for (let x = 0; x <= STRIP_W; x += 32) {
        const y = ridgeY(x) + dy + Math.sin((x / STRIP_W) * TAU * 5 + dy) * 5;
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  }

  // V14/V15: Stadt/Baumhaus-Kulisse hinter den Motiven (beach far = Meer).
  if (!(deco === 'beach' && layer === 0)) {
    paintTownRow(g, theme, deco, layer, baseY + 4, pale); // V48 Kulisse ueber Boden
  }
  // V15 See/Steg/Spiegelung (mid+near): shoreline in front of the
  // town bases, motifs rise behind/above it. Beach far has its sea.
  if (layer >= 1) pxLake(g, theme, deco, layer, baseY + 4, pale);
  for (let i = 0; i < STRIP_W / spacing; i++) {
    const x = i * spacing + 40 + hash01(i + seed, 81) * (spacing - 80);
    const sc = s * (0.8 + hash01(i + seed, 82) * 0.45);
    const by = baseY - 14 - hash01(i + seed, 83) * 16;
    wrap(x, ox => {
      // Soft baked ground shadow under every motif (grounds the layer).
      g.fillStyle = 'rgba(8,12,28,.16)';
      g.beginPath(); g.ellipse(ox + 6 * sc, by + 18, 58 * sc, 10 * sc, 0, 0, TAU); g.fill();
      switch (deco) {
        case 'flowers':
          silHill(g, ox, by + 16, 150 * sc, colDark);
          if (i % 2 === 0) silTree(g, ox + 30, by + 8, sc * 1.02, colDark, trunk);
          else silTree(g, ox - 40 * sc, by + 12, sc * 0.78, col, trunk);
          break;
        case 'jungle':
          silTree(g, ox, by + 10, sc * 1.18, colDark, trunk);
          if (i % 2 === 0) silTree(g, ox + 92 * sc, by + 14, sc * 0.82, col, trunk);
          break;
        case 'mushrooms':
          silMushroom(g, ox, by + 12, sc * 1.45, accent, mix('#ffe9c9', theme.skyBottom, pale), 'rgba(255,255,255,.85)');
          if (i % 2) silMushroom(g, ox + 92 * sc, by + 14, sc * 0.6, colDark, mix('#ffe9c9', theme.skyBottom, pale), 'rgba(255,255,255,.7)');
          break;
        case 'snow':
          if (layer === 0) silMountain(g, ox, by + 30, 430 * sc, 330 * sc, colDark, 'rgba(255,255,255,.95)');
          else {
            pxPine(g, ox, by + 12, sc * 0.92, { leaf: colDark, leafHi: saturate(shade(colDark, 1.4), 0.3),
              leafDark: shade(colDark, 0.6), trunk, accent: theme.accent, accent2 }, i + seed, true);
            silHill(g, ox + 92, by + 22, 120 * sc, 'rgba(255,255,255,.75)');
          }
          break;
        case 'night':
          if (layer === 0) silMountain(g, ox, by + 30, 460 * sc, 320 * sc, colDark, mix('#cfe4ff', theme.skyBottom, pale));
          else pxPine(g, ox, by + 12, sc * 0.98, { leaf: colDark, leafHi: saturate(shade(colDark, 1.45), 0.3),
            leafDark: shade(colDark, 0.58), trunk, accent: theme.accent, accent2 }, i + seed, false);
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
          silPortal(g, ox, by + 14, sc * 1.3, colDark, mix('#7dd7ff', theme.skyBottom, 0.35));
          if (layer === 0) { g.fillStyle = col; g.fillRect(ox + 70, by - 120 * sc, 150 * sc, 134 * sc); }
          break;
        case 'ghost':
          if (layer === 0 && i % 2 === 0) silHouse(g, ox, by + 16, sc * 1.3, colDark, shade(colDark, 0.7), 'rgba(255,214,120,.95)', i + seed);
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
        case 'cybercity': {
          const neonCols = ['#ff2e88', '#22e6ff', '#ffe45e', '#7b2ff7', '#51ffb0'];
          const bw = (layer === 2 ? 150 : 128) * sc;
          const bh = (layer === 0 ? 440 : layer === 1 ? 335 : 215) * sc * (0.78 + hash01(i + seed, 821) * 0.45);
          silBuilding(g, ox, by + 22, bw, bh, colDark, i + seed, neonCols, layer);
          if (layer === 1) { // elevated track + support pillars
            g.fillStyle = shade(colDark, 0.8);
            g.fillRect(ox - spacing / 2, by - 118 * sc, spacing, 9);
            g.fillRect(ox - 8, by - 110 * sc, 16, 128 * sc);
            g.fillStyle = 'rgba(34,230,255,.75)';
            g.fillRect(ox - spacing / 2, by - 121 * sc, spacing, 3);
          }
          if (layer === 2 && i % 2 === 0) { // rooftop AC box + hologram ring
            g.fillStyle = shade(colDark, 1.18);
            g.fillRect(ox - 44 * sc, by - 150 * sc, 52 * sc, 30 * sc);
            g.strokeStyle = 'rgba(34,230,255,.8)';
            g.lineWidth = 3.4;
            g.beginPath(); g.ellipse(ox + 34 * sc, by - 168 * sc, 30 * sc, 11 * sc, 0, 0, TAU); g.stroke();
          }
          break;
        }
        case 'christmas': {
          // V13.5 Winter-Wunderland: Riesenrad, Buden, Tannenbaum, Lichter
          if (layer === 0) { // Riesenrad-Silhouette mit Gondeln + Lichtern
            const rx = ox, ry = by - 190 * sc, rr = 150 * sc;
            g.strokeStyle = colDark; g.lineWidth = 7 * sc;
            g.beginPath(); g.arc(rx, ry, rr, 0, TAU); g.stroke();
            g.beginPath(); g.arc(rx, ry, rr * 0.62, 0, TAU); g.stroke();
            for (let k = 0; k < 8; k++) { const a = k * TAU / 8;
              g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx + Math.cos(a) * rr, ry + Math.sin(a) * rr); g.stroke();
              g.fillStyle = ['#ffd83d','#ff4757','#51ffb0','#45d2ff'][k % 4];
              g.beginPath(); g.arc(rx + Math.cos(a) * rr, ry + Math.sin(a) * rr + 10 * sc, 11 * sc, 0, TAU); g.fill(); }
            g.strokeStyle = colDark; g.lineWidth = 9 * sc;
            g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - 70 * sc, by + 18); g.moveTo(rx, ry); g.lineTo(rx + 70 * sc, by + 18); g.stroke();
          } else if (i % 2 === 0) { // Weihnachtsbude, warmes Fenster, Schneedach
            g.fillStyle = colDark; g.fillRect(ox - 72 * sc, by - 92 * sc, 144 * sc, 106 * sc);
            g.fillStyle = '#7a2e2e'; g.beginPath(); g.moveTo(ox - 86 * sc, by - 92 * sc); g.lineTo(ox, by - 142 * sc); g.lineTo(ox + 86 * sc, by - 92 * sc); g.closePath(); g.fill();
            g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.moveTo(ox - 86 * sc, by - 92 * sc); g.lineTo(ox, by - 142 * sc); g.lineTo(ox + 86 * sc, by - 92 * sc); g.lineTo(ox + 70 * sc, by - 92 * sc); g.lineTo(ox, by - 128 * sc); g.lineTo(ox - 70 * sc, by - 92 * sc); g.closePath(); g.fill();
            g.fillStyle = 'rgba(255,205,110,.98)'; g.fillRect(ox - 48 * sc, by - 72 * sc, 96 * sc, 46 * sc);
            for (let k = 0; k < 7; k++) { g.fillStyle = ['#ffd83d','#ff4757','#51ffb0','#45d2ff'][k % 4];
              g.beginPath(); g.arc(ox - 66 * sc + k * 22 * sc, by - 96 * sc + Math.sin(k) * 5 * sc, 5.5 * sc, 0, TAU); g.fill(); }
          } else { // geschmueckter Tannenbaum
            silPine(g, ox, by + 14, sc * 1.5, '#14532d', trunk);
            for (let k = 0; k < 12; k++) { g.fillStyle = ['#ffd83d','#ff4757','#45d2ff','#ff8fb3'][k % 4];
              g.beginPath(); g.arc(ox + (hash01(k + i, 55) - 0.5) * 90 * sc, by - 30 * sc - hash01(k + i, 56) * 150 * sc, 5 * sc, 0, TAU); g.fill(); }
            g.fillStyle = '#ffd83d'; g.beginPath(); g.arc(ox, by - 205 * sc, 9 * sc, 0, TAU); g.fill();
          }
          break;
        }
        default:
          silHill(g, ox, by + 16, 150 * sc, colDark);
      }
    });
  }
}

function paintForeground(g, theme, deco, col) {
  // V15 foreground framing (parallax 1.22): dark branches + leaf
  // clusters hanging from the top, rock/leaf mounds at the bottom,
  // hanging lanterns in accent/accent2. Sparse and edge-bound so
  // gameplay stays readable; baked once into the fore strip.
  const accent2 = accent2Of(theme);
  const darkCol = saturate(shade(col, 0.72), 0.22);
  const foreDusk = DUSK_DECOS.has(deco) || WARM_DUSK_DECOS.has(deco);
  const leafCol = foreDusk ? saturate(shade(theme.hillDark, 0.8), 0.24)
    : saturate(shade(theme.hillDark, 0.66), 0.3);
  const leafHi = foreDusk ? saturate(mix(theme.hill, accent2, 0.3), 0.26)
    : saturate(shade(theme.top, 0.8), 0.3, 0.3);
  g.globalAlpha = 0.82;
  for (let i = 0; i < 4; i++) {
    const bx = i * 384 + 70 + hash01(i, 4101) * 120;
    const dir = i % 2 ? -1 : 1;
    // Thick branch sweeping in from the top edge.
    g.strokeStyle = darkCol; g.lineCap = 'round';
    g.lineWidth = 12;
    g.beginPath(); g.moveTo(bx, -14);
    g.quadraticCurveTo(bx + dir * 66, 30, bx + dir * 148, 58 + hash01(i, 4102) * 26);
    g.stroke();
    g.lineWidth = 9;
    g.beginPath(); g.moveTo(bx + dir * 52, 22);
    g.quadraticCurveTo(bx + dir * 96, 52, bx + dir * 128, 96);
    g.stroke();
    // Leaf / crystal / rock clusters along the branch.
    for (let k = 0; k < 6; k++) {
      const f = k / 5;
      const lx = bx + dir * (18 + f * 138), ly = 6 + f * 58 + hash01(i * 7 + k, 4103) * 22;
      const rx = 33 - f * 10, ry = 21 - f * 6;
      if (deco === 'crystals') silCrystal(g, lx, ly + 44, 0.5, 'rgba(125,215,255,.85)', 'rgba(230,250,255,.95)');
      else if (deco === 'cybercity') {
        g.fillStyle = 'rgba(16,14,40,.92)';
        g.fillRect(pxSnap(lx - rx), pxSnap(ly - ry * 0.5), rx * 2, ry);
        g.fillStyle = k % 2 ? theme.accent : accent2;
        g.fillRect(pxSnap(lx - rx), pxSnap(ly + ry * 0.5 - 4), rx * 2, 4.4);
      } else {
        pxBlob(g, lx, ly, rx, ry, leafCol);
        pxBlob(g, lx - 12, ly - 9, rx * 0.55, ry * 0.55, leafHi);
      }
    }
    pxSpeckle(g, bx - 30, -6, 210, 104,
      [rgba(leafHi, 0.8), rgba(theme.accent, 0.65), rgba(accent2, 0.65)],
      4150 + i * 41, 28, 5);
    // Hanging lantern from the branch tip.
    const lx = bx + dir * 148, ly = 64 + hash01(i, 4102) * 26;
    const lcol = i % 2 ? accent2 : theme.accent;
    g.strokeStyle = darkCol; g.lineWidth = 3;
    g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx, ly + 26); g.stroke();
    g.fillStyle = rgba(lcol, 0.30);
    g.beginPath(); g.arc(lx, ly + 36, 20, 0, TAU); g.fill();
    g.fillStyle = lcol;
    g.fillRect(pxSnap(lx - 6.4), pxSnap(ly + 26), 13, 19);
    g.fillStyle = 'rgba(255,255,255,.92)';
    g.fillRect(pxSnap(lx - 2.6), pxSnap(ly + 31), 5.4, 8);
  }
  // Bottom mounds: dark rocks / leaf piles / snow drifts at intervals.
  for (let i = 0; i < 5; i++) {
    const mx = i * 320 + 90 + hash01(i, 4111) * 110;
    const mr = 62 + hash01(i, 4112) * 36, mh = 15 + hash01(i, 4113) * 12; // V48
    const moundCol = deco === 'snow' || deco === 'christmas' ? 'rgba(235,246,255,.94)'
      : deco === 'desert' || deco === 'beach' ? saturate(shade(theme.ground, 0.82), 0.3)
      : darkCol;
    pxBlob(g, mx, VIEW_H + 12, mr, mh, moundCol);
    pxBlob(g, mx - mr * 0.3, VIEW_H - mh * 0.42, mr * 0.5, mh * 0.5,
      deco === 'snow' || deco === 'christmas' ? '#ffffff' : leafCol);
    pxSpeckle(g, mx - mr * 0.8, VIEW_H - mh, mr * 1.6, mh,
      [rgba(leafHi, 0.75), rgba(theme.accent, 0.6), rgba(accent2, 0.6), 'rgba(255,255,255,.5)'],
      4200 + i * 43, 24, 5);
  }
  g.globalAlpha = 0.5;
  g.fillStyle = col;
  g.strokeStyle = col;
  for (let i = 0; i < 24; i++) {
    const x = i * 64 + hash01(i, 101) * 40;
    const h = 26 + hash01(i, 102) * 54;
    for (const ox of [x]) {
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
  if (['jungle', 'mushrooms', 'ghost', 'crystals', 'torches', 'pipes', 'fortress', 'cybercity'].includes(deco)) {
    for (let i = 0; i < 16; i++) {
      const x = i * 96 + hash01(i, 111) * 44;
      const len = 34 + hash01(i, 112) * 84;
      for (const ox of [x]) {
        if (deco === 'cybercity') {
          // Hanging power cables with a tiny neon tag.
          g.lineWidth = 4; g.lineCap = 'round';
          g.beginPath(); g.moveTo(ox, -4); g.quadraticCurveTo(ox + 20, len * 0.6, ox + 6, len); g.stroke();
          g.globalAlpha = 0.9;
          g.fillStyle = i % 2 ? '#ff2e88' : '#22e6ff';
          g.fillRect(ox + 2, len - 3, 9, 6);
          g.globalAlpha = 0.5;
          g.fillStyle = col; g.strokeStyle = col;
        } else if (deco === 'crystals' || deco === 'torches' || deco === 'fortress') {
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
  // V14 micro-details baked into the foreground fringe: tiny flowers,
  // pebbles, shells, crystals, mushrooms, lanterns, signposts.
  g.globalAlpha = 0.85;
  const K = kulisseOf(deco);
  for (let i = 0; i < 42; i++) {
    const x = i * 37 + hash01(i, 1311) * 26;
    const y = VIEW_H - 4 - hash01(i, 1312) * 20;
    const pick = hash01(i, 1313);
    if (pick < 0.34) { // flower / glow dot
      g.strokeStyle = 'rgba(46,160,80,.9)'; g.lineWidth = 2.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, VIEW_H); g.lineTo(x + 2, y); g.stroke();
      g.fillStyle = K.signs[i % K.signs.length];
      for (let k = 0; k < 5; k++) {
        const a = k / 5 * TAU;
        g.beginPath(); g.arc(x + 2 + Math.cos(a) * 4.4, y + Math.sin(a) * 4.4, 3.2, 0, TAU); g.fill();
      }
      g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(x + 2, y, 2.6, 0, TAU); g.fill();
    } else if (pick < 0.58) { // pebble / shell / crystal shard
      g.fillStyle = deco === 'crystals' ? 'rgba(125,215,255,.9)'
        : deco === 'beach' ? 'rgba(255,217,232,.95)' : 'rgba(190,198,214,.9)';
      g.beginPath(); g.ellipse(x, y + 8, 6 + hash01(i, 1314) * 6, 3.6 + hash01(i, 1315) * 3, 0, Math.PI, TAU); g.fill();
    } else if (pick < 0.78) { // tiny mushroom / lantern
      if (deco === 'mushrooms' || deco === 'jungle' || deco === 'flowers') {
        g.fillStyle = '#ffe9c9'; g.fillRect(x - 2.4, y + 2, 4.8, 9);
        g.fillStyle = K.roofs[0];
        g.beginPath(); g.ellipse(x, y + 3, 9, 5.4, 0, Math.PI, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,.9)';
        g.beginPath(); g.arc(x - 3.4, y - 0.4, 1.8, 0, TAU); g.arc(x + 3.6, y + 0.6, 1.4, 0, TAU); g.fill();
      } else {
        g.fillStyle = rgba(K.win, 0.95);
        g.beginPath(); g.roundRect(x - 4.4, y - 4, 8.8, 12, 3); g.fill();
        g.strokeStyle = 'rgba(24,20,30,.9)'; g.lineWidth = 1.8; g.strokeRect(x - 4.4, y - 4, 8.8, 12);
      }
    } else if (i % 6 === 0) { // wooden signpost with painted arrow board
      g.fillStyle = '#6b4226'; g.fillRect(x - 2.6, y - 26, 5.2, 30);
      g.fillStyle = K.signs[i % K.signs.length];
      g.beginPath();
      g.moveTo(x - 13, y - 30); g.lineTo(x + 9, y - 30); g.lineTo(x + 16, y - 24);
      g.lineTo(x + 9, y - 18); g.lineTo(x - 13, y - 18); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.92)';
      g.beginPath(); g.arc(x - 4, y - 24, 3.2, 0, TAU); g.fill();
    }
  }
  g.globalAlpha = 1;
}

function stripsFor(theme, deco, mood) {
  const key = ['v48-raised-kulisse-thin-ground', deco, theme.skyTop, theme.skyBottom, theme.hill, theme.hillDark, theme.accent, theme.accent2, theme.dark, theme.weather, theme.mood].join('|');
  let strips = _stripCache.get(key);
  if (strips) return strips;
  const make = painter => {
    // Paint once into a widened canvas, then wrap the overflow parts
    // onto the opposite edge (alpha compositing: transparent overflow
    // leaves the centre untouched, shapes crossing an edge continue).
    const wide = document.createElement('canvas');
    wide.width = STRIP_W + STRIP_OVERFLOW * 2; wide.height = VIEW_H;
    const wg = wide.getContext('2d');
    wg.save();
    wg.translate(STRIP_OVERFLOW, 0);
    painter(wg);
    wg.restore();
    const base = document.createElement('canvas');
    base.width = STRIP_W; base.height = VIEW_H;
    const bg = base.getContext('2d');
    bg.drawImage(wide, STRIP_OVERFLOW, 0, STRIP_W, VIEW_H, 0, 0, STRIP_W, VIEW_H);
    bg.drawImage(wide, STRIP_OVERFLOW + STRIP_W, 0, STRIP_OVERFLOW, VIEW_H,
      0, 0, STRIP_OVERFLOW, VIEW_H);
    bg.drawImage(wide, 0, 0, STRIP_OVERFLOW, VIEW_H,
      STRIP_W - STRIP_OVERFLOW, 0, STRIP_OVERFLOW, VIEW_H);
    // Compose the padded strip: wrapped edge columns on both sides.
    const c = document.createElement('canvas');
    c.width = STRIP_W + STRIP_PAD * 2; c.height = VIEW_H;
    const g = c.getContext('2d');
    g.drawImage(base, STRIP_PAD, 0);
    g.drawImage(base, STRIP_W - STRIP_PAD, 0, STRIP_PAD, VIEW_H, 0, 0, STRIP_PAD, VIEW_H);
    g.drawImage(base, 0, 0, STRIP_PAD, VIEW_H, STRIP_W + STRIP_PAD, 0, STRIP_PAD, VIEW_H);
    return c;
  };
  strips = {
    sky: make(g => paintSky(g, theme, deco, mood)),
    far: make(g => { paintLayer(g, theme, deco, 0); paintDepthLayer3D(g, theme, deco, 0); paintIsoVoxelLayer(g, theme, deco, 0); }),
    mid: make(g => { paintLayer(g, theme, deco, 1); paintDepthLayer3D(g, theme, deco, 1); paintIsoVoxelLayer(g, theme, deco, 1); }),
    near: make(g => { paintLayer(g, theme, deco, 2); paintDepthLayer3D(g, theme, deco, 2); paintIsoVoxelLayer(g, theme, deco, 2); }),
    fore: make(g => { /* V53 leer: keine Vordergrund-Objekte */ })
  };
  if (_stripCache.size > 6) _stripCache.clear();
  _stripCache.set(key, strips);
  return strips;
}

// V68 Menue-Foto: dieselbe Panorama-Kulisse wie im Spiel hinter
// dem Character - rundum, andere Seite bei halber Drehung, Seiten
// mit denselben Strips ueberbrueckt, feste Position/Skalierung
// (Strip-Hoehe = Canvas-Hoehe, nur Translation/Gegen-Roll),
// Periode = eine volle Drehung -> nahtloses Loop, kein Flackern.
export function drawPhotoBackdrop(c, W, H, deco, yaw = 0, pitch = 0, roll = 0) {
  if (!c || !W || !H || !deco) return false;
  const theme = themeOf({ course: { theme: { deco } } });
  const mood = moodOf(theme);
  const strips = stripsFor(theme, theme.deco, mood);
  const scale = H / VIEW_H; // feste Skalierung, unabhaengig vom Orbit
  const period = STRIP_W * scale;
  const sh = photoBackdropShift(yaw, pitch);
  const shiftX = sh.x * scale, shiftY = sh.y * scale;
  c.save();
  c.clearRect(0, 0, W, H);
  c.translate(W / 2, H / 2); c.rotate(-(roll || 0)); c.translate(-W / 2, -H / 2);
  // Himmel-Fuellung ueber alle Raender (Roll/Pitch ohne Kante).
  const grad = c.createLinearGradient(0, -H * 0.4, 0, H * 1.4);
  grad.addColorStop(0, theme.skyTop); grad.addColorStop(1, theme.skyBottom);
  c.fillStyle = grad; c.fillRect(-W, -H, W * 3, H * 3);
  // Layer in fester Reihenfolge/Position, Kacheln decken links,
  // Mitte, rechts und damit auch hinter der Kamera ab.
  for (const img of [strips.sky, strips.far, strips.mid, strips.near]) {
    const startX = -period + ((shiftX % period) + period) % period - period;
    for (let x = startX; x < W + period; x += period) {
      c.drawImage(img, x - STRIP_PAD * scale, shiftY,
        (STRIP_W + STRIP_PAD * 2) * scale, H);
    }
  }
  // Bodenband unten (Pitch nach oben zeigt Boden statt Leere).
  c.fillStyle = theme.ground || '#9b5a2e';
  c.fillRect(-W, H * 0.94 + shiftY, W * 3, H);
  c.restore();
  return true;
}

// --- V9 animation pose state machine -----------------------------------
// Renderer-side only (never mutates the simulation, so online lockstep
// stays deterministic): desired pose from player fields, with hold
// times + hysteresis so poses never flicker, an apex pose between
// jump and fall, speed-coupled frame phase, smoothed squash/lean/bob
// and a short crossfade (blend) from the previous frame. Works for
// every hero because all 13 share the same frame names.
function createPoseState() {
  return { pose: 'idle', frame: 'idle', prevFrame: null, enteredAt: 0,
    blendStart: -9, phase: 0, lastT: null, squash: 0, lean: 0, bob: 0,
    wasAirborne: false };
}
function poseFrameName(pose, alt) {
  switch (pose) {
    case 'walk': case 'swim': return alt ? 'walkB' : 'walkA';
    case 'run': return alt ? 'runB' : 'runA';
    case 'sneak': return alt ? 'sneakB' : 'sneakA';
    case 'spin': case 'flip': return alt ? 'spinB' : 'spinA';
    case 'apex': case 'jump': return 'jump';
    case 'poundHover': case 'pound': return 'pound';
    case 'hurt': return 'stun';
    case 'pickup': return 'drink';
    case 'wallJump': return 'jump';
    default: return pose; // idle/crouch/fall/skid/wall/land/stun/win/push/drink/climb
  }
}
function desiredPose(p, cur) {
  const vx = Math.abs(p.vx || 0), vy = p.vy || 0;
  if (p.stun > 0) return 'stun';
  if (p.hurtTimer > 0) return 'hurt';
  if (p.winPose || p.winner) return 'win';
  if (p.consumeTimer > 0) return 'drink';
  if (p.pickupTimer > 0 || p.itemTimer > 0) return 'pickup';
  if (p.pushTimer > 0) return 'push';
  if (p.climbing) return 'climb';
  if (p.poundHover > 0) return 'poundHover';
  if (p.groundPounding) return 'pound';
  if (p.inWater) return 'swim';
  if (p.flipTimer > 0) return 'spin';
  if (p.wallSliding) return 'wall';
  if (!p.grounded) {
    // Apex band with hysteresis: jump -> apex -> fall, never flickers
    // back and forth around vy = 0.
    if (vy < -150) return 'jump';
    if (vy > 150) return 'fall';
    return (cur === 'jump' || cur === 'apex' || cur === 'fall') ? 'apex'
      : (vy < 0 ? 'jump' : 'fall');
  }
  if (p.landTimer > 0.04 && vx < 320) return 'land';
  if (p.skidding) return 'skid';
  if (p.crouching) return vx > 24 ? 'sneak' : 'crouch';
  if (vx > 350 || (cur === 'run' && vx > 295)) return 'run';
  if (vx > 28 || ((cur === 'walk' || cur === 'run') && vx > 16)) return 'walk';
  return 'idle';
}
const POSE_HOLD = { land: 0.13, skid: 0.1, apex: 0.07, pickup: 0.18, hurt: 0.16 };
const POSE_SQUASH = { land: 0.3, crouch: 0, sneak: 0, skid: 0.12, // V15: ducken = echte Haltung, kein Schrumpfen
  jump: -0.17, apex: -0.05, fall: 0.05, pound: -0.24, poundHover: 0.16,
  wall: 0.08, swim: 0.05, stun: 0.13, hurt: 0.16, drink: 0.06, push: 0.1,
  climb: 0.04, win: -0.08, pickup: -0.12, spin: -0.06, walk: 0.02, run: 0.03, idle: 0 };
function stepPose(state, p, t) {
  const dt = state.lastT == null ? 0 : clampR(t - state.lastT, 0, 0.05);
  state.lastT = t;
  const events = [];
  let want = desiredPose(p, state.pose);
  const heldFor = t - state.enteredAt;
  // Hold frames: land/skid/apex/pickup/hurt finish their beat unless a
  // clearly stronger pose interrupts (jump, stun, pound, climb, ...).
  const interrupt = ['stun', 'hurt', 'jump', 'pound', 'poundHover', 'climb',
    'wall', 'swim', 'spin', 'drink', 'push', 'win'].includes(want);
  if (want !== state.pose && !interrupt &&
      POSE_HOLD[state.pose] && heldFor < POSE_HOLD[state.pose]) {
    want = state.pose;
  }
  if (want !== state.pose) {
    if ((state.pose === 'pound' || state.pose === 'poundHover') &&
        (want === 'jump' || want === 'apex' || want === 'fall')) {
      events.push('poundCancel');
    }
    if (state.wasAirborne && (want === 'land' || want === 'idle' || want === 'walk')) {
      events.push('land');
    }
    if (want === 'jump' && state.pose !== 'apex') events.push('jump');
    if (want === 'wall') events.push('wallSlide');
    state.prevFrame = state.frame;
    state.blendStart = t;
    state.pose = want;
    state.enteredAt = t;
  }
  state.wasAirborne = !p.grounded && !p.climbing && !p.inWater;
  // Speed-coupled frame phase (stride/climb/swim stroke rate ~ speed).
  const vx = Math.abs(p.vx || 0), vy = Math.abs(p.vy || 0);
  const phaseRate = state.pose === 'run' ? 5.5 + vx * 0.011
    : state.pose === 'walk' ? 3.2 + vx * 0.012
    : state.pose === 'sneak' ? 2.6 + vx * 0.01
    : state.pose === 'climb' ? 2.2 + vy * 0.012 + vx * 0.004
    : state.pose === 'swim' ? 2.8 + Math.hypot(vx, vy) * 0.008
    : state.pose === 'spin' ? 11
    : state.pose === 'win' ? 3.4 : 1.6;
  state.phase += dt * phaseRate;
  const alt = Math.floor(state.phase) % 2 === 1;
  state.frame = poseFrameName(state.pose, alt);
  // Smoothed squash / lean / bob (critically-damped-ish approach).
  const k = Math.min(1, dt * 14 + (dt === 0 ? 0 : 0.08));
  const squashTarget = POSE_SQUASH[state.pose] || 0;
  if (dt === 0 && state.enteredAt === t) state.squash = squashTarget;
  state.squash += (squashTarget - state.squash) * k;
  const facing = p.facing || 1;
  const leanTarget = state.pose === 'run' ? facing * 0.1
    : state.pose === 'skid' ? -facing * 0.14
    : state.pose === 'wall' ? (p.wallDir || -facing) * 0.1
    : state.pose === 'swim' ? facing * 0.32
    : state.pose === 'fall' ? facing * clampR((p.vy || 0) / 5200, 0, 0.12)
    : state.pose === 'jump' ? -facing * 0.05
    : (state.pose === 'crouch' || state.pose === 'sneak') ? facing * 0.10 : 0;
  state.lean += (leanTarget - state.lean) * Math.min(1, dt * 11 + (dt === 0 ? 0 : 0.06));
  const bobTarget = state.pose === 'idle' ? Math.sin(t * 2.6 + (p.index || 0) * 2) * 1.6
    : state.pose === 'win' ? -Math.abs(Math.sin(t * 6.4)) * 9
    : state.pose === 'swim' ? Math.sin(t * 3.4 + (p.index || 0)) * 4.5
    : state.pose === 'poundHover' ? Math.sin(t * 46) * 1.7
    : (state.pose === 'walk' || state.pose === 'run')
      ? -Math.abs(Math.sin(state.phase * Math.PI)) * (state.pose === 'run' ? 5 : 3)
    : state.pose === 'climb' ? -Math.abs(Math.sin(state.phase * Math.PI)) * 3.4
    : 0;
  state.bob += (bobTarget - state.bob) * Math.min(1, dt * 16 + (dt === 0 ? 0 : 0.1));
  const blendP = clampR((t - state.blendStart) / 0.075, 0, 1);
  return {
    pose: state.pose, frame: state.frame, alt, events,
    squashX: 1 + state.squash * 0.72, squashY: 1 - state.squash * 0.62,
    lean: state.lean, bobY: state.bob,
    blendFrom: blendP < 1 ? state.prevFrame : null,
    blendAlpha: blendP < 1 ? (1 - blendP) * 0.55 : 0,
    enteredFor: t - state.enteredAt
  };
}


// --- V15 combat animation: articulated arms/legs over baked sprites ---
// Renderer-only (never mutates the sim). Every pose is keyframed as
// guard -> anticipation (wind-up) -> swing (fast ease-out) ->
// follow-through (overshoot) -> recovery (back to guard), driven by
// real game timers via combatStateFor(). Limbs are segment draws
// (shoulder/elbow/hand, hip/knee/foot) in per-character colours with
// the character's weapon/accessory in the striking hand; the baked
// sprite stays the head/torso, so identity + Eduard pump forms and
// Mori's desk/chair are preserved. ~50-110 canvas ops per fighter,
// only while a combat/crouch state is active.
const COMBAT_POSES = ['punch1', 'punch2', 'punch3', 'up', 'down',
  'charge', 'shield', 'parry', 'special', 'hurt', 'ko', 'win',
  'crouch', 'guard'];
// weapon = accessory in the striking hand; bulk = limb thickness;
// stance = leg spread. Colours default from the hero palette
// (S skin, A sleeve, B pants, D shoe, C/E accent), overrides inline.
const COMBAT_STYLE = {
  leon:          { weapon: 'chain',     bulk: 1.0,  stance: 1.0 },
  mori:          { weapon: 'mouse',     bulk: 0.95, stance: 1.0, seated: true },
  eduard:        { weapon: 'dumbbell',  bulk: 1.22, stance: 1.12 },
  astronaut:     { weapon: 'jetpack',   bulk: 1.08, stance: 1.0, sleeve: '#f7faff', pants: '#1a74c9', shoe: '#173a6e' },
  ninja:         { weapon: 'shuriken',  bulk: 0.88, stance: 1.14, sleeve: '#323d63', pants: '#202743', shoe: '#10131f' },
  cowboy:        { weapon: 'lasso',     bulk: 1.0,  stance: 1.06 },
  waldlaeuferin: { weapon: 'bow',       bulk: 0.92, stance: 1.08 },
  piratin:       { weapon: 'saber',     bulk: 0.98, stance: 1.06 },
  ritter:        { weapon: 'shieldarm', bulk: 1.22, stance: 1.1 },
  roboter:       { weapon: 'robot',     bulk: 1.16, stance: 1.04, skin: '#9fd4ee' },
  magierin:      { weapon: 'staff',     bulk: 0.9,  stance: 0.96 },
  samurai:       { weapon: 'katana',    bulk: 0.96, stance: 1.16 },
  wikingerin:    { weapon: 'axe',       bulk: 1.18, stance: 1.12 },
  detektiv:      { weapon: 'magnifier', bulk: 0.94, stance: 1.0 },
  rennfahrerin:  { weapon: 'turbo',     bulk: 0.94, stance: 1.1 },
  cyberpunk:     { weapon: 'chrome',    bulk: 0.96, stance: 1.08, sleeve: '#ff2e88', pants: '#2a2450' }
};
// Keyframe layout (units of sprite height, y up from the feet, +x =
// facing): [lean, crouch, frontHand, frontElbow, backHand, backElbow,
// frontFoot, frontKnee, backFoot, backKnee] with xy pairs flattened.
const K_GUARD = [0.03, 0.07, .30, .50, .19, .33, .15, .57, .01, .37,
  .21, 0, .17, .16, -.21, 0, -.13, .15];
// [anticipation, strike, follow-through] per pose.
const COMBAT_KEYS = {
  // Jab: front hand snaps straight out, chin tucked behind back fist.
  punch1: [
    [-0.04, 0.10, .20, .52, .12, .34, .16, .58, .02, .38, .20, 0, .16, .16, -.22, 0, -.14, .15],
    [0.13, 0.05, .58, .56, .38, .50, .14, .58, .00, .38, .24, 0, .19, .15, -.24, .02, -.15, .16],
    [0.10, 0.06, .50, .53, .34, .45, .15, .57, .01, .37, .23, 0, .18, .15, -.23, 0, -.14, .15]],
  // Cross: back hand travels long, torso twists, back heel lifts.
  punch2: [
    [-0.10, 0.12, .28, .54, .18, .36, .02, .55, -.10, .36, .19, 0, .15, .16, -.20, 0, -.12, .15],
    [0.16, 0.04, .24, .56, .14, .40, .62, .57, .40, .52, .25, 0, .20, .15, -.26, .07, -.17, .18],
    [0.12, 0.06, .25, .55, .15, .39, .52, .54, .35, .47, .24, 0, .19, .15, -.24, .03, -.15, .16]],
  // Finisher: deep wind-up, overhead haymaker / weapon slash, lunge.
  punch3: [
    [-0.14, 0.24, .10, .78, -.02, .60, .20, .50, .08, .34, .16, 0, .12, .15, -.24, 0, -.16, .16],
    [0.22, 0.10, .64, .42, .44, .52, .18, .44, .04, .30, .34, 0, .27, .14, -.28, .04, -.19, .17],
    [0.18, 0.16, .56, .32, .40, .42, .16, .42, .02, .28, .32, 0, .25, .13, -.26, 0, -.17, .15]],
  // Uppercut: knees load, fist rises from hip to above the head.
  up: [
    [0.02, 0.26, .26, .22, .14, .34, .18, .48, .04, .34, .23, 0, .20, .14, -.23, 0, -.15, .14],
    [0.08, -0.04, .34, .88, .30, .62, .10, .40, -.02, .28, .20, .03, .17, .17, -.20, .05, -.13, .18],
    [0.06, 0.02, .32, .78, .28, .56, .12, .42, .00, .30, .20, 0, .17, .16, -.20, 0, -.13, .15]],
  // Hammer down: both fists up, slam down in front, deep crouch.
  down: [
    [-0.06, 0.06, .16, .86, .06, .66, .02, .82, -.06, .62, .20, 0, .16, .16, -.21, 0, -.13, .15],
    [0.18, 0.30, .48, .16, .36, .32, .40, .20, .28, .34, .27, 0, .24, .13, -.25, 0, -.16, .14],
    [0.15, 0.34, .44, .10, .34, .26, .37, .14, .26, .28, .26, 0, .23, .12, -.24, 0, -.15, .13]],
  // Special/signature: weapon raised high, then thrust/slash forward.
  special: [
    [-0.12, 0.16, .06, .88, -.04, .66, .24, .46, .10, .32, .18, 0, .14, .15, -.24, 0, -.16, .16],
    [0.20, 0.08, .66, .60, .46, .56, .16, .50, .02, .36, .32, 0, .26, .14, -.27, .03, -.18, .16],
    [0.16, 0.12, .58, .52, .42, .48, .17, .48, .03, .34, .30, 0, .24, .14, -.26, 0, -.17, .15]],
  // Hurt: head/torso snap back, arms flail, knees buckle.
  hurt: [
    [-0.16, 0.10, .34, .72, .20, .56, -.24, .68, -.14, .50, .22, 0, .20, .13, -.20, 0, -.12, .13],
    [-0.20, 0.18, .38, .80, .22, .62, -.30, .76, -.18, .56, .24, .02, .22, .12, -.22, 0, -.13, .12],
    [-0.12, 0.20, .30, .62, .18, .48, -.22, .60, -.12, .44, .22, 0, .19, .12, -.20, 0, -.12, .12]],
  // K.O.: sprawl (whole figure tips over in drawCombatPose; Mori
  // slumps over his desk instead and never leaves the chair).
  ko: [
    [-0.10, 0.16, .36, .74, .22, .58, -.28, .72, -.16, .54, .22, 0, .19, .13, -.21, 0, -.13, .13],
    [-0.06, 0.10, .44, .66, .28, .52, -.36, .62, -.22, .48, .26, .04, .20, .15, -.24, .03, -.14, .15],
    [-0.04, 0.08, .42, .60, .27, .48, -.34, .56, -.21, .44, .25, .02, .19, .14, -.23, 0, -.13, .14]]
};
// Held poses: phase = how far into the hold (charge amount, block
// raise, crouch depth, win bounce), guard -> key.
const COMBAT_HOLD = {
  // Charge: sink low, striking fist pulled far back, guard arm up.
  charge: [ -0.08, 0.30, -.16, .44, -.10, .28, .30, .60, .16, .42,
    .24, 0, .21, .13, -.26, 0, -.17, .13],
  // Shield/block: both forearms vertical in front of the face.
  shield: [0.06, 0.20, .34, .62, .34, .40, .26, .58, .26, .38,
    .24, 0, .21, .13, -.24, 0, -.16, .13],
  // Parry: front forearm sweeps across, body slips back then in.
  parry: [0.10, 0.14, .40, .66, .30, .48, .14, .54, .02, .38,
    .22, 0, .18, .14, -.23, .02, -.15, .15],
  // Win: both arms up, one knee lifted (bounce added at draw time).
  win: [0.0, 0.02, .34, .92, .22, .72, -.30, .90, -.18, .70,
    .16, .14, .20, .22, -.14, 0, -.10, .15],
  // True crouch (no shrinking): knees bent wide, hips low, torso
  // leaned forward, head down via the crouch frame + lean, arms low.
  crouch: [0.14, 0.42, .36, .30, .24, .20, .20, .36, .08, .24,
    .30, 0, .34, .15, -.28, 0, -.32, .14],
  guard: K_GUARD
};
const _smooth = t => { t = clampR(t, 0, 1); return t * t * (3 - 2 * t); };
const _easeOut = t => 1 - Math.pow(1 - clampR(t, 0, 1), 3);
function combatKeyAt(pose, phase) {
  const ph = clampR(phase || 0, 0, 1);
  const mixK = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  if (COMBAT_HOLD[pose]) {
    const k = mixK(K_GUARD, COMBAT_HOLD[pose],
      pose === 'charge' ? ph : _smooth(Math.min(1, ph * 1.6)));
    if (pose === 'win') { // celebration bounce, arms stay up
      const b = Math.abs(Math.sin(ph * Math.PI * 2)) * 0.07;
      k[1] += b * 0.6; k[3] += b; k[7] += b;
    }
    if (pose === 'charge') { // tremble grows with the charge
      const tr = Math.sin(ph * 46) * 0.008 * ph;
      k[2] += tr; k[3] += tr * 0.6;
    }
    return k;
  }
  const [wind, strike, follow] = COMBAT_KEYS[pose] || COMBAT_KEYS.punch1;
  if (ph < 0.28) return mixK(K_GUARD, wind, _smooth(ph / 0.28));
  if (ph < 0.55) return mixK(wind, strike, _easeOut((ph - 0.28) / 0.27));
  if (ph < 0.72) return mixK(strike, follow, _smooth((ph - 0.55) / 0.17));
  return mixK(follow, K_GUARD, _smooth((ph - 0.72) / 0.28));
}
function combatStyleOf(charId) {
  const st = COMBAT_STYLE[charId] || COMBAT_STYLE.astronaut;
  const pal = PALETTES[charId] || {};
  return {
    weapon: st.weapon, bulk: st.bulk, stance: st.stance, seated: !!st.seated,
    skin: st.skin || pal.S || '#f2c79b',
    sleeve: st.sleeve || pal.A || pal.C || '#45d2ff',
    pants: st.pants || pal.B || '#2b3a55',
    shoe: st.shoe || pal.D || '#23232e',
    accent: pal.C || pal.E || '#ffd83d',
    ink: pal.K || '#1c2438'
  };
}
// One articulated limb: outline pass + colour pass + joint dots.
// pts = [root, joint, end] in px; cols = [upper, lower].
function drawLimb(g, pts, wdt, cols, ink) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [col, w] of [[ink, wdt + 3.2], [cols[0], wdt]]) {
    g.strokeStyle = col; g.lineWidth = w;
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    g.lineTo(pts[1][0], pts[1][1]); g.stroke();
  }
  for (const [col, w] of [[ink, wdt * 0.86 + 3], [cols[1], wdt * 0.86]]) {
    g.strokeStyle = col; g.lineWidth = w;
    g.beginPath(); g.moveTo(pts[1][0], pts[1][1]);
    g.lineTo(pts[2][0], pts[2][1]); g.stroke();
  }
  g.fillStyle = cols[0];
  g.beginPath(); g.arc(pts[1][0], pts[1][1], wdt * 0.42, 0, TAU); g.fill();
}
function drawShoe(g, foot, size, col, ink) {
  g.fillStyle = ink;
  g.beginPath(); g.ellipse(foot[0] + size * 0.035, foot[1] - size * 0.018,
    size * 0.085, size * 0.042, 0, 0, TAU); g.fill();
  g.fillStyle = col;
  g.beginPath(); g.ellipse(foot[0] + size * 0.04, foot[1] - size * 0.028,
    size * 0.075, size * 0.034, 0, 0, TAU); g.fill();
}
// Weapon/accessory at the striking hand. ang = forearm direction.
function drawWeapon(g, kind, hand, ang, size, st, pose, phase, form) {
  const u = size / 100, big = pose === 'special' || pose === 'punch3';
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const px = -dy, py = dx;
  g.save(); g.lineCap = 'round';
  const line = (x1, y1, x2, y2, col, w) => {
    g.strokeStyle = col; g.lineWidth = w;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  };
  const dot = (x, y, r, col) => {
    g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  };
  switch (kind) {
    case 'chain': { // Leon: gold chain links + morningstar / portal
      for (let i = 1; i <= 4; i++)
        dot(hand[0] + dx * i * 5.5 * u, hand[1] + dy * i * 5.5 * u + i * i * 0.55 * u,
          3.4 * u, i % 2 ? '#ffd83d' : '#b388ff');
      const bx = hand[0] + dx * 27 * u, by = hand[1] + dy * 27 * u + 9 * u;
      dot(bx, by, (big ? 11 : 8) * u, '#7b2ff7');
      dot(bx - 3 * u, by - 3 * u, 3.4 * u, '#e6dcff');
      if (big) { g.strokeStyle = '#ffd83d'; g.lineWidth = 3 * u;
        g.beginPath(); g.ellipse(bx, by, 17 * u, 7 * u, ang, 0, TAU); g.stroke(); }
      break;
    }
    case 'mouse': { // Mori: gaming mouse + cable (desk stays put)
      line(hand[0], hand[1], hand[0] - 26 * u, hand[1] + 16 * u, '#22e6ff', 2.4 * u);
      g.fillStyle = '#141922';
      g.beginPath(); g.ellipse(hand[0] + dx * 5 * u, hand[1] + dy * 5 * u,
        8 * u, 5.6 * u, ang, 0, TAU); g.fill();
      g.strokeStyle = '#ff7a00'; g.lineWidth = 2 * u;
      g.beginPath(); g.ellipse(hand[0] + dx * 5 * u, hand[1] + dy * 5 * u,
        8 * u, 5.6 * u, ang, 0, TAU); g.stroke();
      dot(hand[0] + dx * 10 * u, hand[1] + dy * 10 * u, 2.6 * u, '#22e6ff');
      break;
    }
    case 'dumbbell': { // Eduard: dumbbell grows with pump form
      const s = (1 + (form || 0) * 0.17) * (big ? 1.12 : 1);
      line(hand[0] - px * 13 * u * s, hand[1] - py * 13 * u * s,
        hand[0] + px * 13 * u * s, hand[1] + py * 13 * u * s, '#3a4658', 4.4 * u);
      for (const sgn of [-1, 1]) for (const off of [9, 13]) {
        const cx = hand[0] + px * sgn * off * u * s, cy = hand[1] + py * sgn * off * u * s;
        dot(cx, cy, (off === 9 ? 7 : 5.4) * u * s, off === 9 ? '#23232e' : '#d7263d');
      }
      break;
    }
    case 'katana': case 'saber': case 'chrome': {
      const len = (big ? 52 : 42) * u;
      line(hand[0], hand[1], hand[0] + dx * len, hand[1] + dy * len, '#2a2438', 7 * u);
      line(hand[0], hand[1], hand[0] + dx * len, hand[1] + dy * len,
        kind === 'chrome' ? '#22e6ff' : '#e8f2ff', 4.6 * u);
      line(hand[0], hand[1], hand[0] + dx * len * 0.92, hand[1] + dy * len * 0.92,
        kind === 'chrome' ? '#ff2e88' : '#9fb6cc', 2 * u);
      line(hand[0] - px * 6 * u, hand[1] - py * 6 * u,
        hand[0] + px * 6 * u, hand[1] + py * 6 * u,
        kind === 'saber' ? '#ffd83d' : '#2a2438', 3.4 * u);
      break;
    }
    case 'axe': {
      const hx = hand[0] + dx * 34 * u, hy = hand[1] + dy * 34 * u;
      line(hand[0] - dx * 8 * u, hand[1] - dy * 8 * u, hx, hy, '#7a4a26', 5 * u);
      g.fillStyle = '#c9d6e6';
      g.beginPath();
      g.moveTo(hx, hy);
      g.lineTo(hx + px * 21 * u + dx * 9 * u, hy + py * 21 * u + dy * 9 * u);
      g.lineTo(hx + dx * 22 * u, hy + dy * 22 * u);
      g.lineTo(hx - px * 6 * u + dx * 7 * u, hy - py * 6 * u + dy * 7 * u);
      g.closePath(); g.fill();
      break;
    }
    case 'lasso': {
      g.strokeStyle = '#d9b98a'; g.lineWidth = 3.4 * u;
      const r = (big ? 24 : 18) * u;
      g.beginPath(); g.ellipse(hand[0] + dx * r, hand[1] + dy * r - 6 * u,
        r, r * 0.72, ang + phase * 2.4, 0, TAU); g.stroke();
      line(hand[0], hand[1], hand[0] + dx * r * 0.4, hand[1] + dy * r * 0.4, '#b98d54', 3 * u);
      break;
    }
    case 'bow': { // Aiyana: bow in front hand, string pulled to back
      const bx = hand[0] + dx * 10 * u, by = hand[1] + dy * 10 * u;
      g.strokeStyle = '#7a4a26'; g.lineWidth = 4.4 * u;
      g.beginPath();
      g.moveTo(bx + px * 30 * u, by + py * 30 * u);
      g.quadraticCurveTo(bx + dx * 16 * u, by + dy * 16 * u,
        bx - px * 30 * u, by - py * 30 * u);
      g.stroke();
      line(bx + px * 30 * u, by + py * 30 * u, bx - px * 30 * u, by - py * 30 * u,
        'rgba(255,255,255,.85)', 1.8 * u);
      if (big) line(bx - dx * 12 * u, by - dy * 12 * u,
        bx + dx * 34 * u, by + dy * 34 * u, '#35d07a', 3 * u);
      break;
    }
    case 'shieldarm': { // Bruno: heater shield on the front forearm
      const cx = hand[0] + dx * 8 * u, cy = hand[1] + dy * 8 * u;
      g.fillStyle = '#b9c6d8'; g.strokeStyle = '#5d7488'; g.lineWidth = 3 * u;
      g.beginPath();
      g.moveTo(cx - 15 * u, cy - 20 * u); g.lineTo(cx + 15 * u, cy - 20 * u);
      g.lineTo(cx + 15 * u, cy + 4 * u);
      g.quadraticCurveTo(cx + 14 * u, cy + 20 * u, cx, cy + 27 * u);
      g.quadraticCurveTo(cx - 14 * u, cy + 20 * u, cx - 15 * u, cy + 4 * u);
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#e63946';
      g.fillRect(cx - 3.4 * u, cy - 17 * u, 6.8 * u, 34 * u);
      g.fillRect(cx - 12 * u, cy - 8 * u, 24 * u, 6.8 * u);
      break;
    }
    case 'robot': { // BOLT: ringed metal forearm + claw fingers
      for (let i = 1; i <= 3; i++)
        dot(hand[0] - dx * i * 7 * u, hand[1] - dy * i * 7 * u, 5.4 * u,
          i % 2 ? '#2ed3b7' : '#8fa8bc');
      for (const s of [-0.55, 0, 0.55])
        line(hand[0], hand[1],
          hand[0] + Math.cos(ang + s) * 15 * u,
          hand[1] + Math.sin(ang + s) * 15 * u, '#c9dcea', 4 * u);
      dot(hand[0], hand[1], 4.4 * u, '#45f2ff');
      break;
    }
    case 'staff': { // Luna: star-tipped staff
      const tx = hand[0] + dx * 40 * u, ty = hand[1] + dy * 40 * u;
      line(hand[0] - dx * 14 * u, hand[1] - dy * 14 * u, tx, ty, '#6d3fc0', 4.6 * u);
      dot(tx, ty, (big ? 10 : 7.5) * u, '#ffd83d');
      dot(tx, ty, 3.6 * u, '#fff8ff');
      break;
    }
    case 'magnifier': { // Emil: brass magnifying glass
      const cx = hand[0] + dx * 18 * u, cy = hand[1] + dy * 18 * u;
      line(hand[0], hand[1], cx, cy, '#6b4226', 4.4 * u);
      g.fillStyle = 'rgba(190,240,255,.4)';
      g.beginPath(); g.arc(cx, cy, 13 * u, 0, TAU); g.fill();
      g.strokeStyle = '#d98e00'; g.lineWidth = 4 * u;
      g.beginPath(); g.arc(cx, cy, 13 * u, 0, TAU); g.stroke();
      break;
    }
    case 'turbo': { // Nina: checkered flag / exhaust flame on strike
      if (big || pose === 'punch3') {
        g.fillStyle = '#ff9f2e';
        g.beginPath();
        g.moveTo(hand[0], hand[1] - 8 * u);
        g.lineTo(hand[0] - dx * 34 * u, hand[1] - dy * 34 * u);
        g.lineTo(hand[0], hand[1] + 8 * u);
        g.closePath(); g.fill();
        g.fillStyle = '#ffe45e';
        g.beginPath();
        g.moveTo(hand[0], hand[1] - 4.5 * u);
        g.lineTo(hand[0] - dx * 20 * u, hand[1] - dy * 20 * u);
        g.lineTo(hand[0], hand[1] + 4.5 * u);
        g.closePath(); g.fill();
      }
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        g.fillStyle = (r + c) % 2 ? '#23232e' : '#ffffff';
        g.fillRect(hand[0] + dx * 6 * u + c * 6.4 * u,
          hand[1] - 20 * u + r * 6.4 * u, 6.4 * u, 6.4 * u);
      }
      line(hand[0], hand[1], hand[0] + dx * 6 * u, hand[1] - 20 * u, '#8a8f98', 3 * u);
      break;
    }
    case 'shuriken': {
      const cx = hand[0] + dx * 12 * u, cy = hand[1] + dy * 12 * u;
      g.fillStyle = '#d8e4f2';
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = ang + phase * 9 + i * Math.PI / 4;
        const r = (i % 2 ? 6 : 15) * u;
        const vx = cx + Math.cos(a) * r, vy = cy + Math.sin(a) * r;
        if (i === 0) g.moveTo(vx, vy); else g.lineTo(vx, vy);
      }
      g.closePath(); g.fill();
      dot(cx, cy, 3.2 * u, '#e63946');
      break;
    }
    case 'jetpack': { // Sprite Bro: forearm thruster + flame
      g.fillStyle = '#c9d8ee';
      g.beginPath(); g.ellipse(hand[0] - dx * 8 * u, hand[1] - dy * 8 * u,
        12 * u, 8 * u, ang, 0, TAU); g.fill();
      g.fillStyle = '#45d2ff';
      g.fillRect(hand[0] - dx * 16 * u - 3 * u, hand[1] - dy * 16 * u - 3 * u, 6 * u, 6 * u);
      if (big || pose.startsWith('punch')) {
        g.fillStyle = '#ff9f2e';
        g.beginPath();
        g.moveTo(hand[0] - dx * 14 * u, hand[1] - dy * 14 * u - 6 * u);
        g.lineTo(hand[0] - dx * 40 * u, hand[1] - dy * 40 * u);
        g.lineTo(hand[0] - dx * 14 * u, hand[1] - dy * 14 * u + 6 * u);
        g.closePath(); g.fill();
      }
      break;
    }
    default: break;
  }
  g.restore();
}

// V51 (Leon): Arm/Objekt reicht exakt bis zur Hitbox-Grenze.
// Geometrie kommt aus game.js (attackVisualState), Renderer erfindet
// keine eigene Reichweite. endpoint = Center + Richtung * range *
// reach01; bei reach01=1 ist die Spitze exakt an der Treffergrenze.
function strikeVisualGeometry(p, offset = 0) {
  const v = gameModule.attackVisualState ? gameModule.attackVisualState(p) : null;
  if (!v) return null;
  const cx = p.x + offset + p.w / 2, cy = p.y + p.h / 2;
  const facing = v.facing || p.facing || 1;
  let ux = facing, uy = 0;
  if (v.kind === 'quickBack') ux = -facing;
  if (v.kind === 'quickUp' || v.kind === 'eduardUp' || v.kind === 'heavyUp') { ux = 0; uy = -1; }
  if (v.kind === 'quickDown' || v.kind === 'heavyDown') { ux = 0; uy = 1; }
  const px = -uy, py = ux;
  const sweep = (1 - v.reach01) * v.halfCross * 0.58 *
    (v.phase <= v.activePhase ? -1 : 1);
  const endpoint = {
    x: cx + ux * v.range * v.reach01 + px * sweep,
    y: cy + uy * v.range * v.reach01 + py * sweep,
  };
  const shoulder = {
    x: cx + (ux ? ux * 12 : facing * 10),
    y: cy - 18 + (uy > 0 ? 8 : 0),
  };
  return { ...v, cx, cy, ux, uy, px, py, endpoint, shoulder, facing };
}
function drawStrikeObject(c, p, geo, hand, tip) {
  const st = combatStyleOf(p.character);
  const dx = tip.x - hand.x, dy = tip.y - hand.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len, uy = dy / len, px = -uy, py = ux;
  const line = (x1, y1, x2, y2, col, w) => {
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  };
  const dot = (x, y, r, col) => {
    c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  };
  c.save();
  switch (st.weapon) {
    case 'chain': { // Leon: Kette + Morgenstern, Spitze = Hit-Grenze
      for (let i = 1; i <= 5; i++) {
        const f = i / 6;
        dot(hand.x + dx * f, hand.y + dy * f + Math.sin(f * Math.PI) * 7,
          4.2, i % 2 ? '#ffd83d' : '#b388ff');
      }
      dot(tip.x - ux * 13, tip.y - uy * 13, 14, '#3a4358');
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU;
        line(tip.x - ux * 13 + Math.cos(a) * 10, tip.y - uy * 13 + Math.sin(a) * 10,
          tip.x - ux * 13 + Math.cos(a) * 21, tip.y - uy * 13 + Math.sin(a) * 21,
          '#8f9bb3', 3.4);
      }
      dot(tip.x - ux * 13, tip.y - uy * 13, 5, '#ffd83d');
      break;
    }
    case 'mouse': { // Mori: Maus am Kabel, Mausspitze = Hit-Grenze
      line(hand.x, hand.y, tip.x - ux * 18, tip.y - uy * 18, '#22e6ff', 3.2);
      c.fillStyle = '#141922'; c.strokeStyle = '#ff7a00'; c.lineWidth = 2.6;
      c.beginPath(); c.ellipse(tip.x - ux * 13, tip.y - uy * 13, 15, 10,
        Math.atan2(uy, ux), 0, TAU); c.fill(); c.stroke();
      dot(tip.x - ux * 5, tip.y - uy * 5, 3.4, '#22e6ff');
      break;
    }
    case 'dumbbell': { // Eduard: Hantel/Faust an der Grenze
      const cx = tip.x - ux * 14, cy = tip.y - uy * 14;
      line(cx - px * 22, cy - py * 22, cx + px * 22, cy + py * 22, '#3a4658', 6);
      for (const sgn of [-1, 1]) {
        dot(cx + px * sgn * 17, cy + py * sgn * 17, 12, '#23232e');
        dot(cx + px * sgn * 24, cy + py * sgn * 24, 9, '#d7263d');
      }
      break;
    }
    case 'katana': case 'saber': case 'chrome': case 'staff': case 'axe': {
      line(hand.x, hand.y, tip.x, tip.y, '#2a2438', 9);
      line(hand.x, hand.y, tip.x, tip.y,
        st.weapon === 'chrome' ? '#22e6ff' : st.weapon === 'staff' ? '#8b5cf6' : '#e8f2ff', 5.5);
      if (st.weapon === 'axe') {
        c.fillStyle = '#c9d6e6'; c.beginPath();
        c.moveTo(tip.x, tip.y);
        c.lineTo(tip.x - ux * 24 + px * 22, tip.y - uy * 24 + py * 22);
        c.lineTo(tip.x - ux * 34, tip.y - uy * 34);
        c.lineTo(tip.x - ux * 18 - px * 8, tip.y - uy * 18 - py * 8);
        c.closePath(); c.fill();
      } else if (st.weapon === 'staff') dot(tip.x - ux * 8, tip.y - uy * 8, 9, '#ffd83d');
      break;
    }
    case 'lasso': case 'bow': {
      c.strokeStyle = st.weapon === 'lasso' ? '#d9b98a' : '#7a4a26';
      c.lineWidth = 4.5; c.beginPath();
      c.ellipse(tip.x - ux * 20, tip.y - uy * 20, 21, 15,
        Math.atan2(uy, ux), 0, TAU); c.stroke();
      line(hand.x, hand.y, tip.x - ux * 20, tip.y - uy * 20, '#b98d54', 3.4);
      break;
    }
    case 'shieldarm': {
      const cx = tip.x - ux * 16, cy = tip.y - uy * 16;
      c.fillStyle = '#b9c6d8'; c.strokeStyle = '#5d7488'; c.lineWidth = 3.4;
      c.beginPath(); c.ellipse(cx, cy, 17, 25, Math.atan2(uy, ux), 0, TAU);
      c.fill(); c.stroke();
      c.fillStyle = '#e63946'; c.fillRect(cx - 3.5, cy - 18, 7, 36);
      c.fillRect(cx - 13, cy - 3.5, 26, 7);
      break;
    }
    case 'shuriken': {
      const cx = tip.x - ux * 14, cy = tip.y - uy * 14;
      c.fillStyle = '#d8e4f2'; c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = Math.atan2(uy, ux) + i * Math.PI / 4, r = i % 2 ? 7 : 17;
        const vx = cx + Math.cos(a) * r, vy = cy + Math.sin(a) * r;
        if (i === 0) c.moveTo(vx, vy); else c.lineTo(vx, vy);
      }
      c.closePath(); c.fill(); dot(cx, cy, 3.6, '#e63946');
      break;
    }
    default: { // Faust/Handschuh: vorderste Kante exakt an der Grenze
      dot(tip.x - ux * 13, tip.y - uy * 13, 14.5, st.ink);
      dot(tip.x - ux * 13, tip.y - uy * 13, 12.5, st.skin);
      dot(tip.x - ux * 18, tip.y - uy * 18, 5, st.accent);
      break;
    }
  }
  c.restore();
}
function drawStrikeVisual(c, p, offset = 0) {
  const geo = strikeVisualGeometry(p, offset);
  if (!geo || geo.reach01 <= 0.02) return null;
  const st = combatStyleOf(p.character);
  const alpha = geo.phase > 0.86 ? 1 - (geo.phase - 0.86) / 0.14 : 1;
  c.save(); c.globalAlpha = alpha;
  if (geo.kind === 'heavyWave') {
    // Welle beidseitig: beide Enden exakt bei +/- range.
    const feetY = p.y + p.h - 7;
    for (const sgn of [-1, 1]) {
      const ex = geo.cx + sgn * geo.range * geo.reach01;
      c.strokeStyle = 'rgba(255,216,61,.20)'; c.lineWidth = 34; c.lineCap = 'round';
      c.beginPath(); c.moveTo(geo.cx, feetY); c.lineTo(ex, feetY); c.stroke();
      c.strokeStyle = '#ffd83d'; c.lineWidth = 6;
      c.beginPath(); c.moveTo(geo.cx, feetY); c.lineTo(ex, feetY); c.stroke();
      c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(ex, feetY, 10, 0, TAU); c.fill();
    }
    c.restore(); return geo;
  }
  // Lesbarer Schwungbereich: Bogenradius = range, Breite = halfCross.
  const baseAng = Math.atan2(geo.uy, geo.ux);
  const spread = Math.asin(Math.min(0.92, geo.halfCross / Math.max(1, geo.range)));
  c.strokeStyle = geo.active ? 'rgba(255,216,61,.34)' : 'rgba(255,255,255,.17)';
  c.lineWidth = 22; c.lineCap = 'round';
  c.beginPath(); c.arc(geo.cx, geo.cy, geo.range * geo.reach01,
    baseAng - spread, baseAng + spread); c.stroke();
  // Arm: Schulter -> Ellbogen -> Hand; Objekt endet an endpoint.
  const tip = geo.endpoint;
  const objectLen = Math.min(58, Math.max(30, geo.range * 0.42));
  const hand = { x: tip.x - geo.ux * objectLen, y: tip.y - geo.uy * objectLen };
  const elbow = {
    x: (geo.shoulder.x + hand.x) / 2 + geo.px * 16 * (1 - geo.reach01 * 0.55),
    y: (geo.shoulder.y + hand.y) / 2 + geo.py * 16 * (1 - geo.reach01 * 0.55) + 8,
  };
  drawLimb(c, [[geo.shoulder.x, geo.shoulder.y], [elbow.x, elbow.y], [hand.x, hand.y]],
    13 * st.bulk, [st.sleeve, st.skin], st.ink);
  drawStrikeObject(c, p, geo, hand, tip);
  if (geo.active) sparkle(c, tip.x, tip.y, 9, '#ffffff', 0.95);
  c.restore();
  return geo;
}

// Articulated limbs only (in-game overlay; origin = feet centre,
// facing +x, size = sprite height in px). opts: {form, step, alpha}
function drawCombatLimbs(g, charId, pose, phase, size, opts = {}) {
  const st = combatStyleOf(charId);
  const k = combatKeyAt(pose, phase);
  const form = opts.form || 0;
  const bulk = st.bulk * (charId === 'eduard' ? 1 + form * 0.10 : 1);
  // V16.1: realistische Koerpermasse — Keys (Chibi) auf lange Beine/
  // hohen Schulterpunkt strecken, schmaler und duenner zeichnen.
  const real = !!opts.v16;
  const P = real
    ? (x, y) => [x * size * 0.82, -(0.16 + y * 0.84) * size]
    : (x, y) => [x * size, -y * size];
  const lean = k[0], crouch = k[1];
  const hipY = 0.27 - crouch * 0.12, shoY = 0.55 - crouch * 0.18;
  const hipF = P(lean * 0.35 + 0.045, hipY), hipB = P(lean * 0.35 - 0.045, hipY);
  const shoF = P(lean + 0.075, shoY), shoB = P(lean - 0.075, shoY + 0.012);
  let fHand = P(k[2], k[3]), fElb = P(k[4], k[5]);
  let bHand = P(k[6], k[7]), bElb = P(k[8], k[9]);
  let fFoot = P(k[10] * st.stance * 0.85, k[11]), fKnee = P(k[12] * st.stance * 0.85, k[13]);
  let bFoot = P(k[14] * st.stance * 0.85, k[15]), bKnee = P(k[16] * st.stance * 0.85, k[17]);
  if (pose === 'crouch' && opts.step) { // sneak shuffle, knees stay bent
    const s = Math.sin(opts.step * 9) * 0.045 * size;
    fFoot = [fFoot[0] + s, fFoot[1] - Math.max(0, s) * 0.35];
    bFoot = [bFoot[0] - s, bFoot[1] - Math.max(0, -s) * 0.35];
    fKnee = [fKnee[0] + s * 0.5, fKnee[1]];
    bKnee = [bKnee[0] - s * 0.5, bKnee[1]];
  }
  if (st.seated) { // Mori: legs always on the chair, feet on the rest
    const slump = pose === 'ko' ? 0.10 : pose === 'crouch' ? 0.05 : 0;
    fKnee = P(0.26, 0.27); fFoot = P(0.28, 0.055);
    bKnee = P(0.15, 0.235); bFoot = P(0.13, 0.04);
    if (slump) { fHand = P(k[2] + slump, k[3] - slump * 1.4);
      bHand = P(k[6] + slump, k[7] - slump * 1.4); }
  }
  const armW = size * (real ? 0.058 : 0.082) * bulk, legW = size * (real ? 0.068 : 0.096) * bulk;
  const shadeCol = c => shade(c, 0.78);
  // Back limbs first (darker), then front limbs + weapon on top.
  const seatedSprite = real && st.seated; // Mori Ganzkoerper-Sprite
  if (!seatedSprite) {
    drawLimb(g, [hipB, bKnee, bFoot], legW, [shadeCol(st.pants), shadeCol(st.pants)], st.ink);
    drawShoe(g, bFoot, size, shadeCol(st.shoe), st.ink);
  }
  drawLimb(g, [shoB, bElb, bHand], armW, [shadeCol(st.sleeve), shadeCol(st.skin)], st.ink);
  if (!seatedSprite) {
    drawLimb(g, [hipF, fKnee, fFoot], legW, [st.pants, st.pants], st.ink);
    drawShoe(g, fFoot, size, st.shoe, st.ink);
  }
  // Striking hand: punch2/special cross with the back hand for
  // weapon heroes, everything else leads with the front hand.
  const cross = pose === 'punch2';
  const sHand = cross ? bHand : fHand, sElb = cross ? bElb : fElb;
  const ang = Math.atan2(sHand[1] - sElb[1], sHand[0] - sElb[0]);
  if (pose === 'charge') { // growing charge orb at the pulled fist
    const r = size * (0.05 + phase * 0.11);
    g.save(); g.globalAlpha = 0.35 + phase * 0.5;
    g.fillStyle = st.accent;
    g.beginPath(); g.arc(sHand[0], sHand[1], r, 0, TAU); g.fill();
    g.globalAlpha = 0.9; g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(sHand[0], sHand[1], r * 0.45, 0, TAU); g.fill();
    g.restore();
  }
  if (pose === 'shield' || pose === 'parry') { // guard arc / parry flash
    g.save();
    g.strokeStyle = pose === 'parry' ? '#ffe45e' : '#8fd0ff';
    g.globalAlpha = pose === 'parry' ? 0.95 - phase * 0.5 : 0.75;
    g.lineWidth = size * (pose === 'parry' ? 0.045 : 0.032);
    g.lineCap = 'round';
    g.beginPath();
    g.arc(size * 0.10, -size * 0.46, size * 0.42,
      -1.15 + (pose === 'parry' ? phase * 0.7 : 0),
      1.15 + (pose === 'parry' ? phase * 0.7 : 0));
    g.stroke(); g.restore();
  }
  drawLimb(g, [shoF, fElb, fHand], armW, [st.sleeve, st.skin], st.ink);
  // Gloves/fists (front bigger), then the weapon in the striking hand.
  for (const [hand, r] of [[bHand, 0.052], [fHand, 0.06]]) {
    g.fillStyle = st.ink;
    g.beginPath(); g.arc(hand[0], hand[1], size * r * bulk + 1.6, 0, TAU); g.fill();
    g.fillStyle = st.skin;
    g.beginPath(); g.arc(hand[0], hand[1], size * r * bulk, 0, TAU); g.fill();
  }
  if (!['crouch', 'guard', 'hurt', 'ko', 'win'].includes(pose))
    drawWeapon(g, st.weapon, sHand, ang, size, st, pose, phase, form);
  if (pose === 'hurt' || pose === 'ko') { // circling stars
    g.fillStyle = '#ffe45e';
    for (let i = 0; i < 3; i++) {
      const a = phase * 9 + i * TAU / 3;
      const sx = Math.cos(a) * size * 0.20 + lean * size;
      const sy = -size * (0.82 - crouch * 0.2) + Math.sin(a) * size * 0.045;
      g.beginPath(); g.arc(sx, sy, size * 0.032, 0, TAU); g.fill();
    }
  }
  return k;
}
let _combatSprites = null;
// Contact-sheet hook: full fighter (baked sprite + articulated
// limbs) with feet at (x, y), height `size`, facing ±1, phase 0..1.
// opts: {form: Eduard pump stage 0-3, sprite: false = limbs only,
// step: sneak shuffle clock}. Mori always sits at his desk/chair;
// Eduard forms 1-3 recolour + bulk up in every pose.
function drawCombatPose(g, charId, pose, phase, x, y, size, facing = 1, opts = {}) {
  if (!COMBAT_POSES.includes(pose)) pose = 'guard';
  const ph = clampR(phase || 0, 0, 1);
  const form = charId === 'eduard' ? clampR(opts.form || 0, 0, 3) : 0;
  g.save();
  g.translate(x, y);
  g.scale(facing < 0 ? -1 : 1, 1);
  if (pose === 'ko' && charId !== 'mori') // tip over backwards
    g.rotate(-1.22 * _easeOut(Math.min(1, ph * 1.5)));
  if (opts.sprite !== false) {
    if (!_combatSprites) _combatSprites = buildSprites();
    const set = _combatSprites[form > 0 ? 'eduardForm' + form : charId]
      || _combatSprites.astronaut;
    const frame = pose === 'crouch' ? 'crouch'
      : pose === 'hurt' || pose === 'ko' ? 'stun'
      : pose === 'win' ? 'win'
      : pose === 'special' || pose === 'shield' ? 'push' : 'idle';
    const img = set[frame] || set.idle;
    const w = size * (img.width / img.height);
    const k = combatKeyAt(pose, ph);
    g.save();
    g.rotate(k[0] * 0.55); // torso lean follows the pose keys
    g.translate(0, k[1] * size * 0.10); // hips sink, body never scales
    g.imageSmoothingEnabled = false;
    g.drawImage(img, -w / 2, -size, w, size);
    g.restore();
    if (form > 0) { // pump hair spikes + aura ring, every pose
      g.fillStyle = form >= 3 ? '#ffe98a' : '#ffd83d';
      for (let i = 0; i < 5 + form * 2; i++) {
        const f = i / (4 + form * 2), hx = (f - 0.5) * size * 0.42;
        const hy = -size * (0.94 - combatKeyAt(pose, ph)[1] * 0.16 - (pose === 'crouch' ? 0.22 : 0));
        g.beginPath();
        g.moveTo(hx - size * 0.05, hy);
        g.lineTo(hx + (f - 0.5) * size * 0.12, hy - size * (0.10 + form * 0.05));
        g.lineTo(hx + size * 0.05, hy);
        g.closePath(); g.fill();
      }
      g.strokeStyle = 'rgba(255,183,3,.55)'; g.lineWidth = size * 0.03;
      g.beginPath(); g.ellipse(0, -size * 0.48, size * 0.40, size * 0.52, 0, 0, TAU); g.stroke();
    }
  }
  drawCombatLimbs(g, charId, pose, ph, size, { ...opts, form });
  g.restore();
}
// Map real game state/timers to a combat pose (null = no overlay).
// Uses only existing fields: swingTimer/swingKind/comboCount,
// dirAttackTimer/eduardUpTimer, chargeLevel/eduardCharge,
// pushTimer/blockHeld/shieldTimer/eduardBlockTimer,
// perfectBlockReady (parry), animHitTimer/hitFlashTimer/stun,
// eliminated (K.O.), winPose, crouching/sneakTime.
const SIGNATURE_KINDS = new Set(['chain', 'nuke', 'dumbbell', 'grenade',
  'shuriken', 'lasso', 'leafarrow', 'cannon', 'shield', 'core', 'smoke',
  'turbo', 'frost', 'katana', 'axe', 'hack']);
function combatStateFor(p, t = 0, winPose = false) {
  if (p.eliminated) return { pose: 'ko', phase: 1 };
  if (winPose || p.winPose || p.winner)
    return { pose: 'win', phase: (t * 0.55 + (p.index || 0) * 0.23) % 1 };
  if ((p.animHitTimer || 0) > 0)
    return { pose: 'hurt', phase: clampR(1 - p.animHitTimer / 0.34, 0, 1) };
  if ((p.hitFlashTimer || 0) > 0)
    return { pose: 'hurt', phase: clampR(1 - p.hitFlashTimer / 0.3, 0, 1) * 0.6 };
  if ((p.perfectBlockReady || 0) > 0)
    return { pose: 'parry', phase: clampR(1 - p.perfectBlockReady / 0.45, 0, 1) };
  if ((p.eduardBlockTimer || 0) > 0)
    return { pose: 'parry', phase: clampR(1 - p.eduardBlockTimer / 0.18, 0, 1) };
  const av = gameModule.attackVisualState ? gameModule.attackVisualState(p) : null;
  if (av) { // V51 laengere Animation, Phase = echte Hitbox-Phase
    if (av.kind === 'quickUp' || av.kind === 'eduardUp' || av.kind === 'heavyUp')
      return { pose: 'up', phase: av.phase };
    if (av.kind === 'quickDown' || av.kind === 'heavyDown' || av.kind === 'heavyKick' || av.kind === 'heavyWave')
      return { pose: 'down', phase: av.phase };
    if (av.kind === 'heavySide' || av.kind === 'heavyNeutral') return { pose: 'special', phase: av.phase };
    const combo = Math.max(1, p.comboCount || 1);
    return { pose: 'punch' + (((combo - 1) % 3) + 1), phase: av.phase };
  }
  if ((p.dirAttackTimer || 0) > 0)
    return { pose: p.dirAttackDir < 0 ? 'up' : 'down',
      phase: clampR(1 - p.dirAttackTimer / 0.52, 0, 1) };
  if ((p.eduardUpTimer || 0) > 0)
    return { pose: 'up', phase: clampR(1 - p.eduardUpTimer / 0.52, 0, 1) };
  if ((p.swingTimer || 0) > 0) {
    if (SIGNATURE_KINDS.has(p.swingKind))
      return { pose: 'special', phase: clampR(1 - p.swingTimer / 0.46, 0, 1) };
    const combo = Math.max(1, p.comboCount || 1);
    return { pose: 'punch' + (((combo - 1) % 3) + 1),
      phase: clampR(1 - (p.punchTimer || p.swingTimer) / 0.52, 0, 1) };
  }
  if ((p.eduardCharge || 0) > 0.02)
    return { pose: 'charge', phase: clampR(p.eduardCharge / 2.1, 0, 1) };
  if ((p.chargeLevel || 0) > 0.03 && (p.blockHeld || 0) <= 0.18)
    return { pose: 'charge', phase: clampR(p.chargeLevel, 0, 1) };
  if ((p.shieldTimer || 0) > 0)
    return { pose: 'shield', phase: 0.85 };
  if ((p.blockHeld || 0) > 0.18 || (p.pushTimer || 0) > 0)
    return { pose: (p.chargeLevel || 0) > 0.45 ? 'charge' : 'shield',
      phase: (p.chargeLevel || 0) > 0.45 ? clampR(p.chargeLevel, 0, 1)
        : clampR(0.4 + (p.blockHeld || 0), 0, 1) };
  if (p.stun > 0) return { pose: 'hurt', phase: 0.55 + Math.sin(t * 9) * 0.08 };
  if (p.crouching)
    return { pose: 'crouch', phase: clampR((p.sneakTime || 0) * 7, 0, 1),
      step: Math.abs(p.vx || 0) > 24 ? t : 0 };
  return null;
}

// Test hooks (tests/v9-visual.mjs): strip geometry + painters so the
// seam test can render strips headlessly and compare edge columns.
export const __v9Visual = {
  STRIP_W, STRIP_PAD, STRIP_OVERFLOW, stripTilePositions, BG_LOOP_V40, BG_3D_V42, BG_3D_V43, LIFE_V44, ISO_V45, ASSETS_V46, ATMOSPHERE_V47, BG_HEIGHT_V48, ITEM_BOX_V49, PROPORTIONS_V50, LIGHTING_V63, PHOTO_ORBIT_V64, paintDepthLayer3D, paintIsoVoxelLayer, loopCycles, loopOffset, brickStage,
  paintSky, paintLayer, paintForeground, stripsFor, moodOf, themeOf,
  createPoseState, stepPose, poseFrameName, desiredPose,
  COMBAT_POSES, COMBAT_STYLE, drawCombatPose, drawCombatLimbs, combatStateFor, combatKeyAt, strikeVisualGeometry, drawStrikeVisual,
  // V15 crisp cluster bake (contact sheets / visual checks)
  mapToCanvas, buildSprites, paintCacheSize: () => _paintCache.size,
  KULISSE, kulisseOf, paintTownRow,
  // V15 style hooks for tests: metadata, per-deco dressing, painters.
  STYLE_V15, V15_DECO, DUSK_DECOS, WARM_DUSK_DECOS,
  v15Of, isDusk, accent2Of, saturate,
  pxBlob, pxSpeckle, pxDither, pxTree, pxPine, pxTreehouse,
  pxMountain, pxLake, pxFarSilhouette, warmWindow, clusterBake,
  portraitBake, portraitCacheSize: () => _portraitCache.size,
  COLLECTION_V15, paintCollectionSprite, collectionSpriteBake,
  drawCollectionSprite, collectionCacheSize: () => _collectionCache.size,
  styleV15Info(themeOrDeco, mood = null) {
    const theme = typeof themeOrDeco === 'string'
      ? themeOf({ course: { theme: { deco: themeOrDeco } } })
      : (themeOrDeco && themeOrDeco.deco ? themeOrDeco : themeOf(themeOrDeco));
    const deco = theme.deco;
    const dusk = isDusk(theme, deco, mood || moodOf(theme));
    return {
      style: STYLE_V15.name, deco, dusk,
      warmDusk: WARM_DUSK_DECOS.has(deco),
      tree: v15Of(deco).tree, house: v15Of(deco).house,
      water: v15Of(deco).water, far: v15Of(deco).far,
      accent: theme.accent, accent2: accent2Of(theme),
      features: STYLE_V15.features,
      crispBake: STYLE_V15.crispBake, bakedStrips: STYLE_V15.bakedStrips,
      frameOpsBudget: STYLE_V15.frameOpsBudget
    };
  }
};

export function createRenderer(canvas, backdropCanvas = null, options = {}) {
  const ctx = canvas.getContext('2d');
  // V19: echtes 3D (WebGL) fuer Charaktere, keine Sprites. Overlay-
  // Canvas ueber der 2D-Welt, Gameplay bleibt 2D-Ebene. Fallback:
  // ohne WebGL bleibt der alte Sprite-Pfad aktiv.
  let glCanvas = (typeof document !== 'undefined' && document.getElementById)
    ? document.getElementById('game3d') : null;
  if (!glCanvas && typeof document !== 'undefined' && canvas.parentNode) {
    glCanvas = document.createElement('canvas'); glCanvas.id = 'game3d';
    canvas.parentNode.insertBefore(glCanvas, canvas.nextSibling);
  }
  const renderer3d = glCanvas ? createModel3DRenderer(glCanvas) : null;
  const use3D = !!renderer3d && options.model3d !== false;
  let items3d = [], collect3d = true;
  // V8: dynamic viewport — canvas fills the phone screen, wider aspect
  // shows more world instead of letterbox bars. VW/VH are the internal
  // resolution (height normalised to 720 in landscape).
  let VW = VIEW_W, VH = VIEW_H;
  let backdropEnabled = false; // only in the layout editor (reduced blur)
  // V11: one user zoom for every viewport in the match (fair), HUD and
  // minimap are drawn in screen space and never zoom. Set via
  // setZoom(), the constructor option, or match.options.zoom /
  // cameraZoom (adopted whenever that value changes).
  let userZoom = clampZoom(options && options.zoom);
  let lastOptionZoom; // undefined = not seen yet
  // V11 lookahead inputs, most specific first: setLook() override,
  // setLookInputs() array, match.inputs, match.options.inputs,
  // player.input, lookLeft/Right/Up/Down fields on the player itself.
  let lookInputs = (options && options.lookInputs) || null;
  let photoCam=null; // V55 freie Foto-Kamera (null = normale Kamera)
  const lookOverride = [null, null, null, null];
  // Smoothed camera state per viewport ('single' | 'split0' | 'split1'
  // | 'shared'); reset on match/round change so respawns snap.
  const camStates = {};
  let lastCameras = {};
  let lastDrawAt = 0;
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
    grad.addColorStop(1, `rgba(5,8,20,${LIGHTING_V63.vignetteAlpha})`); // V63 weich
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  const lightMask = document.createElement('canvas');
  lightMask.width = VIEW_W; lightMask.height = VIEW_H;

  function drawImage(c, img, x, y, w, h, flip = false) {
    if (!img) return;
    c.save();
    // V15 crisp cluster sprites: nearest-neighbour keeps pixel blocks.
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
  // V43: Pixel-Art-Asset als 3D-Objekt (gestufte Extrusion nach
  // hinten-rechts-oben, dunkle Rueckseiten-Kopien + Front), nicht platt.
  function drawPixel3D(c, img, x, y, w, h, depth = 9) {
    if (!img) return;
    const steps = qualityFactor > 0.55 ? 3 : 2;
    const back = tinted(img, '#10162e', 0.74);
    c.save(); c.imageSmoothingEnabled = false;
    for (let k = steps; k >= 1; k--) {
      const f = k / steps;
      c.globalAlpha = 0.55 + (1 - f) * 0.3;
      c.drawImage(back, x + depth * f, y - depth * 0.68 * f, w, h);
    }
    c.globalAlpha = 1;
    c.drawImage(img, x, y, w, h);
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
  function drawStrip(c, img, camX, factor, viewW, y = 0, h = VIEW_H, mapW = 0) {
    c.save();
    c.imageSmoothingEnabled = true;
    for (const x of stripTilePositionsOffset(camX, loopOffset(camX, mapW, factor), viewW)) {
      c.drawImage(img, x - STRIP_PAD, y, STRIP_W + STRIP_PAD * 2, h);
    }
    c.restore();
  }

  function drawCelestial(c, match, theme, mood, camX, viewW, camY = 0) {
    if (mood.celestial === 'none') return;
    const t = match.elapsed || 0;
    const sx = camX + viewW * 0.8 - mod(loopOffset(camX, match.course && match.course.width, 0.05, 170), 170);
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
    const factor = 0.62, spacing = 256; const off = loopOffset(camX, match.course && match.course.width, factor);
    const start = Math.floor(off / spacing) - 1;
    const end = start + Math.ceil(viewW / spacing) + 3;
    for (let i = start; i < end; i++) {
      const hi = mod(i, 6); const x = camX + i * spacing - off + hash01(hi, 201) * 70;
      const baseY = BG_HEIGHT_V48.dynamicBaseY.deco + hash01(hi, 202) * 10 + camY * 0.62;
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
      } else if (deco === 'cybercity') {
        // Flickering neon sign post + hologram + steam vent + drone.
        softShadow(c, x, baseY + 4, 40, 0.26);
        const neonCols = ['#ff2e88', '#22e6ff', '#ffe45e', '#51ffb0'];
        const col = neonCols[Math.abs(i) % neonCols.length];
        c.fillStyle = '#232038';
        c.fillRect(x - 4, baseY - 118, 8, 118);
        // Deterministic flicker: mostly on, occasional dropout/stutter.
        const ft = Math.floor(t * 14 + i * 7);
        const flick = hash01(ft, 831) > 0.93 ? 0.25 : 0.82 + Math.sin(t * 23 + i * 3.1) * 0.18;
        const sw = 92, sh = 40, sx = x - sw / 2, sy = baseY - 162;
        drawGlow(c, x, sy + sh / 2, 86, col, 0.42 * flick);
        addLight(x, sy + sh / 2, 200, 0.8 * flick);
        c.fillStyle = 'rgba(10,10,26,.92)';
        c.beginPath(); c.roundRect(sx, sy, sw, sh, 8); c.fill();
        c.save();
        c.globalAlpha = flick;
        c.strokeStyle = col; c.lineWidth = 3.4;
        c.beginPath(); c.roundRect(sx, sy, sw, sh, 8); c.stroke();
        neonGlyphs(c, sx + 4, sy + 4, sw - 8, sh - 8, col, i * 5 + 2);
        c.restore();
        // Puddle reflection of the sign on the wet ground.
        c.save();
        c.globalAlpha = 0.30 * flick;
        c.fillStyle = col;
        for (let k = 0; k < 5; k++) {
          const wob = Math.sin(t * 5 + k * 1.8 + i) * 4;
          c.fillRect(sx + 8 + wob, baseY + 6 + k * 6, sw - 16 - k * 7, 3);
        }
        c.restore();
        if (i % 2 === 0) { // steam vent puffs
          for (let k = 0; k < 3; k++) {
            const ph = mod(t * 0.34 + k / 3 + hash01(i, 841), 1);
            c.fillStyle = `rgba(210,225,245,${0.20 * (1 - ph)})`;
            c.beginPath();
            c.ellipse(x + 52 + Math.sin(ph * 5 + i) * 9, baseY - 8 - ph * 74, 13 + ph * 22, 9 + ph * 13, 0, 0, TAU);
            c.fill();
          }
        } else { // patrol drone with blinking light
          const dx = x + Math.sin(t * 0.9 + i * 2.2) * 34;
          const dy2 = baseY - 196 + Math.sin(t * 2.6 + i) * 8;
          drawGlow(c, dx, dy2, 40, '#22e6ff', 0.35);
          c.fillStyle = '#2a2450';
          c.beginPath(); c.ellipse(dx, dy2, 17, 8, 0, 0, TAU); c.fill();
          c.strokeStyle = 'rgba(200,220,255,.8)'; c.lineWidth = 2.6; c.lineCap = 'round';
          const rot = Math.sin(t * 42 + i) * 13;
          c.beginPath(); c.moveTo(dx - 20, dy2 - 8); c.lineTo(dx - 20 + rot, dy2 - 11); c.stroke();
          c.beginPath(); c.moveTo(dx + 20, dy2 - 8); c.lineTo(dx + 20 - rot, dy2 - 11); c.stroke();
          if (Math.sin(t * 5 + i * 2) > 0.2) {
            c.fillStyle = '#ff2e88';
            c.beginPath(); c.arc(dx, dy2 + 3, 3.4, 0, TAU); c.fill();
          }
          addLight(dx, dy2, 110, 0.45);
        }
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

  // --- V14 lebendige Kulisse: animierte Mini-Szenen in der Stadt -----
  // Budget: spacing 384 @ parallax .5 => max ~5 Szenen im Bild, jede
  // nur wenige Dutzend Canvas-Pfade, keine Allokation, deterministisch
  // per Slot-Hash. qualityFactor (adaptive Scaler) duennt sie aus.
  let qualityFactor = 1;
  function tinyPerson(c, x, y, s, shirt, t, seed, opts = {}) {
    s *= PROPORTIONS_V50.dynamicPersonScale; // V50 super klein vs. Haus
    const bob = opts.walk ? Math.abs(Math.sin(t * 7 + seed)) * 2.2 * s : Math.sin(t * 2 + seed) * 0.8 * s;
    const skin = opts.skin || '#f2c49b';
    const hair = opts.hair || ['#3a2a1e', '#6b4226', '#d9b36a', '#22222e'][Math.abs(seed) % 4];
    c.strokeStyle = opts.pants || '#33415e'; c.lineWidth = 4.6 * s; c.lineCap = 'round';
    const legSwing = opts.walk ? Math.sin(t * 7 + seed) * 7 * s : 3.4 * s;
    c.beginPath(); c.moveTo(x, y - 13 * s - bob); c.lineTo(x - legSwing, y); c.stroke();
    c.beginPath(); c.moveTo(x, y - 13 * s - bob); c.lineTo(x + legSwing, y); c.stroke();
    c.fillStyle = shirt;
    c.beginPath(); c.roundRect(x - 6.4 * s, y - 30 * s - bob, 12.8 * s, 19 * s, 5 * s); c.fill();
    c.fillStyle = 'rgba(255,255,255,.25)';
    c.fillRect(x - 6.4 * s, y - 30 * s - bob, 3.4 * s, 19 * s);
    // arms: opts.arm = angle of the working arm (radians, 0 = down)
    c.strokeStyle = shirt; c.lineWidth = 4.2 * s;
    const aL = opts.armL ?? (opts.walk ? Math.sin(t * 7 + seed) * 0.55 : 0.18);
    const aR = opts.armR ?? (opts.walk ? -Math.sin(t * 7 + seed) * 0.55 : -0.18);
    c.beginPath(); c.moveTo(x - 5.4 * s, y - 27 * s - bob);
    c.lineTo(x - 5.4 * s + Math.sin(aL) * 13 * s, y - 27 * s - bob + Math.cos(aL) * 13 * s); c.stroke();
    c.beginPath(); c.moveTo(x + 5.4 * s, y - 27 * s - bob);
    c.lineTo(x + 5.4 * s + Math.sin(aR) * 13 * s, y - 27 * s - bob + Math.cos(aR) * 13 * s); c.stroke();
    c.fillStyle = skin;
    c.beginPath(); c.arc(x, y - 37 * s - bob, 6.6 * s, 0, TAU); c.fill();
    c.fillStyle = hair;
    c.beginPath(); c.arc(x, y - 39.4 * s - bob, 6.8 * s, Math.PI * 1.02, Math.PI * 1.98); c.fill();
    if (opts.hat) {
      c.fillStyle = opts.hat;
      c.beginPath(); c.ellipse(x, y - 42.4 * s - bob, 10.5 * s, 3 * s, 0, 0, TAU); c.fill();
      c.fillRect(x - 6 * s, y - 50 * s - bob, 12 * s, 8.4 * s);
    }
    if (opts.scarf) {
      c.strokeStyle = opts.scarf; c.lineWidth = 4.4 * s;
      c.beginPath(); c.moveTo(x - 6 * s, y - 31 * s - bob);
      c.quadraticCurveTo(x, y - 28 * s - bob, x + 6 * s, y - 31 * s - bob); c.stroke();
      c.beginPath(); c.moveTo(x + 5 * s, y - 30 * s - bob);
      c.quadraticCurveTo(x + 11 * s, y - 22 * s - bob + Math.sin(t * 3 + seed) * 2.4, x + 9 * s, y - 15 * s - bob); c.stroke();
    }
    return bob;
  }
  function kulisseSteam(c, x, y, t, seed, n = 3, col = 'rgba(240,246,255,') {
    for (let k = 0; k < n; k++) {
      const ph = mod(t * 0.42 + k / n + hash01(seed, 1201), 1);
      c.fillStyle = `${col}${0.42 * (1 - ph)})`;
      c.beginPath();
      c.ellipse(x + Math.sin(ph * 6 + seed + k * 2) * 6, y - ph * 44, 5 + ph * 10, 3.6 + ph * 6.4, 0, 0, TAU);
      c.fill();
    }
  }
  function kulisseCat(c, x, y, s, t, seed, col = '#2c2c38') {
    s *= 0.68; // V50 proportional zum kleinen Menschen
    const tail = Math.sin(t * 2.6 + seed) * 0.5;
    const blink = mod(t * 0.3 + hash01(seed, 1211), 1) > 0.95 ? 0.12 : 1;
    c.fillStyle = col;
    c.beginPath(); c.ellipse(x, y - 8 * s, 13 * s, 8.6 * s, 0, 0, TAU); c.fill(); // body loaf
    c.beginPath(); c.arc(x + 11 * s, y - 15 * s, 7.6 * s, 0, TAU); c.fill(); // head
    for (const e of [-1, 1]) { // ears
      c.beginPath();
      c.moveTo(x + 11 * s + e * 6 * s, y - 20 * s);
      c.lineTo(x + 11 * s + e * 8.4 * s, y - 28 * s);
      c.lineTo(x + 11 * s + e * 1.6 * s, y - 22.4 * s);
      c.closePath(); c.fill();
    }
    c.strokeStyle = col; c.lineWidth = 4.2 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 12 * s, y - 7 * s);
    c.quadraticCurveTo(x - 22 * s, y - 16 * s, x - 19 * s + Math.sin(tail) * 7 * s, y - 27 * s);
    c.stroke();
    c.fillStyle = '#ffe45e';
    c.beginPath(); c.ellipse(x + 8.4 * s, y - 15.4 * s, 1.7 * s, 2.3 * s * blink, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(x + 14.4 * s, y - 15.4 * s, 1.7 * s, 2.3 * s * blink, 0, 0, TAU); c.fill();
  }
  function kulisseGarland(c, x1, y1, x2, y2, t, seed, cols) {
    const sag = 30;
    c.strokeStyle = 'rgba(28,54,38,.85)'; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(x1, y1);
    c.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag * 2, x2, y2); c.stroke();
    for (let k = 0; k <= 10; k++) {
      const f = k / 10;
      const gx = x1 + (x2 - x1) * f;
      const gy = (1 - f) * (1 - f) * y1 + 2 * (1 - f) * f * (Math.max(y1, y2) + sag * 2) + f * f * y2;
      const tw = 0.55 + 0.45 * Math.sin(t * 3.4 + seed + k * 1.7);
      const col = cols[(seed + k) % cols.length];
      drawGlow(c, gx, gy + 5, 15, col, 0.5 * tw);
      c.fillStyle = col;
      c.beginPath(); c.arc(gx, gy + 5, 3.8, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,.9)';
      c.beginPath(); c.arc(gx - 1.1, gy + 3.8, 1.3, 0, TAU); c.fill();
    }
  }
  function kulisseStall(c, x, baseY, t, seed, K, kind) {
    // Market / crepe / ramen / tea stall: counter, striped roof, vendor,
    // steam, crates, hanging sign, a waiting customer.
    const cols = K.signs;
    softShadow(c, x, baseY + 4, 62, 0.22);
    c.fillStyle = '#6b4226';
    c.fillRect(x - 52, baseY - 46, 104, 46); // counter
    c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(x - 52, baseY - 46, 104, 5);
    c.strokeStyle = 'rgba(40,24,14,.5)'; c.lineWidth = 2;
    for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x - 52 + k * 26, baseY - 44); c.lineTo(x - 52 + k * 26, baseY - 3); c.stroke(); }
    c.fillStyle = '#4a2e1a';
    c.fillRect(x - 56, baseY - 108, 7, 64); c.fillRect(x + 49, baseY - 108, 7, 64);
    for (let k = 0; k < 7; k++) { // striped roof
      c.fillStyle = k % 2 ? '#ffffff' : cols[Math.abs(seed) % cols.length];
      c.beginPath();
      c.moveTo(x - 64 + k * 18.3, baseY - 104); c.lineTo(x - 64 + (k + 1) * 18.3, baseY - 104);
      c.lineTo(x - 58 + (k + 1) * 18.3, baseY - 84); c.lineTo(x - 58 + k * 18.3, baseY - 84);
      c.closePath(); c.fill();
    }
    // vendor behind counter, working arm circles (crepe spreader / ladle)
    const work = Math.sin(t * 4.4 + seed) * 0.85;
    tinyPerson(c, x - 14, baseY - 40, 1.02, cols[(seed + 1) % cols.length], t, seed,
      { armR: 1.15 + work * 0.4, armL: 0.5, hat: kind === 'crepe' ? '#ffffff' : cols[0] });
    // hot plate + flipping crepe / steaming pot
    c.fillStyle = '#2c2c38';
    c.beginPath(); c.ellipse(x + 16, baseY - 48, 21, 6.4, 0, 0, TAU); c.fill();
    if (kind === 'crepe') {
      const flip = mod(t * 0.55 + hash01(seed, 1221), 1);
      const fy = baseY - 52 - Math.sin(flip * Math.PI) * 30;
      const fx = x + 16 + Math.sin(flip * Math.PI * 2) * 7;
      c.save(); c.translate(fx, fy); c.rotate(flip * TAU);
      c.fillStyle = '#f7d9a0';
      c.beginPath(); c.ellipse(0, 0, 15, 4.6, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(190,120,60,.75)';
      c.beginPath(); c.ellipse(-3, -0.8, 6, 2, 0, 0, TAU); c.fill();
      c.restore();
    } else {
      c.fillStyle = '#8d99b0';
      c.beginPath(); c.roundRect(x + 2, baseY - 66, 28, 18, 4); c.fill();
      c.fillStyle = '#c7d2e0'; c.fillRect(x, baseY - 69, 32, 5);
    }
    kulisseSteam(c, x + 16, baseY - 56, t, seed, 3);
    // crates with goods + jars on the counter
    for (let k = 0; k < 3; k++) {
      const gx = x - 44 + k * 15;
      c.fillStyle = ['#ff8a3d', '#51cf66', '#ff6b7a'][(seed + k) % 3];
      c.beginPath(); c.arc(gx, baseY - 52, 5.6, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,.55)';
      c.beginPath(); c.arc(gx - 1.8, baseY - 54, 1.8, 0, TAU); c.fill();
    }
    c.fillStyle = '#a86a3a'; c.fillRect(x + 34, baseY - 30, 30, 30);
    c.strokeStyle = 'rgba(60,36,18,.8)'; c.lineWidth = 2.4; c.strokeRect(x + 34, baseY - 30, 30, 30);
    c.beginPath(); c.moveTo(x + 34, baseY - 30); c.lineTo(x + 64, baseY); c.moveTo(x + 64, baseY - 30); c.lineTo(x + 34, baseY); c.stroke();
    // customer waiting, pointing / holding a cup
    tinyPerson(c, x + 84, baseY, 0.98, cols[(seed + 2) % cols.length], t, seed + 7,
      { armL: -1.5 + Math.sin(t * 2.2 + seed) * 0.16, armR: 0.3 });
    if (kind === 'tea' || kind === 'ramen') {
      c.fillStyle = '#ffffff';
      c.fillRect(x + 68, baseY - 34 + Math.sin(t * 2.2 + seed) * 2, 9, 7);
      kulisseSteam(c, x + 72, baseY - 38, t, seed + 3, 2);
    }
  }
  function kulisseWindow(c, x, baseY, t, seed, K, kind) {
    // House facade slice with a big window: looking out / cleaning /
    // ghost peeking. Curtains sway, plant on the sill, cat sometimes.
    const w = 118, h = 132, top = baseY - h;
    softShadow(c, x, baseY + 4, 66, 0.2);
    c.fillStyle = mix(K.walls[Math.abs(seed) % K.walls.length], '#8fa8c8', 0.18);
    c.fillRect(x - w / 2, top, w, h);
    c.fillStyle = 'rgba(10,14,34,.16)'; c.fillRect(x + w * 0.3, top, w * 0.2, h);
    c.fillStyle = K.roofs[Math.abs(seed) % K.roofs.length];
    c.beginPath(); c.moveTo(x - w / 2 - 10, top + 4); c.lineTo(x, top - 40); c.lineTo(x + w / 2 + 10, top + 4); c.closePath(); c.fill();
    if (K.snowCap) {
      c.fillStyle = 'rgba(255,255,255,.95)';
      c.beginPath(); c.moveTo(x - w / 2 - 10, top + 4); c.lineTo(x, top - 40); c.lineTo(x + w / 2 + 10, top + 4);
      c.lineTo(x + w / 2 - 6, top + 4); c.lineTo(x, top - 26); c.lineTo(x - w / 2 + 6, top + 4); c.closePath(); c.fill();
    }
    const wx = x - 34, wy = top + 26, ww = 68, wh = 74;
    c.fillStyle = shade(K.trim, 0.7); c.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
    const warm = c.createLinearGradient(0, wy, 0, wy + wh);
    warm.addColorStop(0, kind === 'ghost' ? '#9fd8e8' : '#ffe2a0');
    warm.addColorStop(1, kind === 'ghost' ? '#4a6a8a' : '#ffb85e');
    c.fillStyle = warm; c.fillRect(wx, wy, ww, wh);
    drawGlow(c, x, wy + wh / 2, 84, kind === 'ghost' ? '#9fe8ff' : '#ffcf7a', 0.34);
    addLight(x, wy + wh / 2, 180, 0.7);
    const sway = Math.sin(t * 1.6 + seed) * 4;
    c.fillStyle = rgba(K.signs[Math.abs(seed) % K.signs.length], 0.82); // curtains
    c.beginPath(); c.moveTo(wx, wy); c.lineTo(wx + 17, wy);
    c.quadraticCurveTo(wx + 10 + sway, wy + wh * 0.5, wx + 3 + sway, wy + wh * 0.72);
    c.lineTo(wx, wy + wh * 0.72); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(wx + ww, wy); c.lineTo(wx + ww - 17, wy);
    c.quadraticCurveTo(wx + ww - 10 - sway, wy + wh * 0.5, wx + ww - 3 - sway, wy + wh * 0.72);
    c.lineTo(wx + ww, wy + wh * 0.72); c.closePath(); c.fill();
    if (kind === 'ghost') {
      const bob = Math.sin(t * 1.8 + seed) * 5;
      c.fillStyle = 'rgba(235,250,255,.94)';
      c.beginPath();
      c.arc(x, wy + 34 + bob, 17, Math.PI, TAU);
      c.lineTo(x + 17, wy + 62 + bob);
      for (let k = 0; k < 4; k++) c.lineTo(x + 17 - (k + 0.5) * 8.5, wy + 54 + bob + (k % 2) * 5);
      c.lineTo(x - 17, wy + 62 + bob); c.closePath(); c.fill();
      c.fillStyle = '#22304a';
      c.beginPath(); c.ellipse(x - 6.4, wy + 32 + bob, 2.8, 4.4, 0, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(x + 6.4, wy + 32 + bob, 2.8, 4.4, 0, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(x, wy + 43 + bob, 3.6, 5, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,160,190,.65)';
      c.beginPath(); c.arc(x - 11, wy + 40 + bob, 3.6, 0, TAU); c.arc(x + 11, wy + 40 + bob, 3.6, 0, TAU); c.fill();
    } else if (kind === 'windowClean') {
      // Person on a ladder outside, arm wiping circles, sparkle + bucket.
      c.strokeStyle = '#7a4a2e'; c.lineWidth = 4.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x + 26, baseY); c.lineTo(x + 38, wy + 6); c.stroke();
      c.beginPath(); c.moveTo(x + 46, baseY); c.lineTo(x + 54, wy + 6); c.stroke();
      for (let k = 0; k < 5; k++) {
        const f = k / 4;
        c.beginPath();
        c.moveTo(x + 26 + 12 * f, baseY - (baseY - wy - 6) * f);
        c.lineTo(x + 46 + 8 * f, baseY - (baseY - wy - 6) * f);
        c.stroke();
      }
      const wipe = t * 3.6 + seed;
      tinyPerson(c, x + 40, wy + 58, 0.98, K.signs[(seed + 1) % K.signs.length], t, seed,
        { armL: -2.2 + Math.cos(wipe) * 0.55, armR: 0.4, hat: '#ffd83d' });
      const hx = x + 40 - 22 + Math.cos(wipe) * 9, hy = wy + 16 + Math.sin(wipe) * 9;
      c.fillStyle = '#ffffff';
      c.beginPath(); c.ellipse(hx, hy, 8, 6, wipe * 0.2, 0, TAU); c.fill();
      if (Math.sin(wipe) > 0.75) sparkle(c, hx + 12, hy - 8, 4.4, '#ffffff', 0.9);
      c.fillStyle = '#3ec6ff';
      c.beginPath(); c.moveTo(x + 52, baseY - 20); c.lineTo(x + 72, baseY - 20);
      c.lineTo(x + 69, baseY); c.lineTo(x + 55, baseY); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,.85)';
      c.beginPath(); c.ellipse(x + 62, baseY - 20, 10, 3.2, 0, 0, TAU); c.fill();
    } else { // windowLook: person leaning out, waving now and then + plant
      const lean = Math.sin(t * 0.9 + seed) * 3;
      const wave = mod(t * 0.22 + hash01(seed, 1231), 1) < 0.3;
      tinyPerson(c, x + lean, wy + wh - 2, 1.06, K.signs[Math.abs(seed) % K.signs.length], t, seed,
        { armR: wave ? -2.7 + Math.sin(t * 9) * 0.5 : 0.9, armL: 0.9 });
      c.fillStyle = '#b85c38'; // plant pot on the sill
      c.beginPath(); c.moveTo(wx + 4, wy + wh - 2); c.lineTo(wx + 20, wy + wh - 2);
      c.lineTo(wx + 17, wy + wh + 9); c.lineTo(wx + 7, wy + wh + 9); c.closePath(); c.fill();
      c.strokeStyle = '#2e9e5b'; c.lineWidth = 2.8; c.lineCap = 'round';
      for (let k = -1; k <= 1; k++) {
        c.beginPath(); c.moveTo(wx + 12, wy + wh - 2);
        c.quadraticCurveTo(wx + 12 + k * 7, wy + wh - 14, wx + 12 + k * 11 + sway * 0.4, wy + wh - 19);
        c.stroke();
      }
      if (seed % 2 === 0) kulisseCat(c, wx + ww - 16, wy + wh + 8, 0.82, t, seed + 4, '#4a3a30');
    }
    c.strokeStyle = 'rgba(40,30,24,.75)'; c.lineWidth = 3;
    c.strokeRect(wx, wy, ww, wh);
    c.beginPath(); c.moveTo(x, wy); c.lineTo(x, wy + wh); c.stroke();
    c.fillStyle = shade(K.trim, 0.75); c.fillRect(wx - 8, wy + wh + 5, ww + 16, 6); // sill
  }
  function drawKulisseLife(c, match, theme, camX, viewW, camY = 0) {
    const deco = theme.deco;
    const K = kulisseOf(deco);
    const t = match.elapsed || 0;
    const factor = 0.5;
    const spacing = qualityFactor < 0.6 ? 512 : 384;
    const off = loopOffset(camX, match.course && match.course.width, factor);
    const start = Math.floor(off / spacing) - 1;
    const end = start + Math.ceil(viewW / spacing) + 3;
    const kinds = K.vignettes;
    for (let i = start; i < end; i++) {
      if (qualityFactor < 0.6 && mod(i,3) === 0) continue; // lite: half the scenes
      const hi = mod(i, Math.round(STRIP_W / spacing));
      const kind = kinds[mod(hi * 2 + Math.floor(hash01(hi, 1301) * kinds.length), kinds.length)];
      const x = camX + i * spacing - off + 90 + hash01(hi, 1302) * 120;
      const baseY = BG_HEIGHT_V48.dynamicBaseY.kulisse + hash01(hi, 1303) * 8 + camY * factor;
      const seed = hi * 13 + deco.length;
      switch (kind) {
        case 'crepe': case 'market': case 'ramen': case 'tea':
          kulisseStall(c, x, baseY, t, seed, K, kind); break;
        case 'windowLook': case 'windowClean': case 'ghostWindow':
          kulisseWindow(c, x, baseY, t, seed, K, kind === 'ghostWindow' ? 'ghost' : kind); break;
        case 'garland': {
          c.fillStyle = '#4a3628';
          c.fillRect(x - 86, baseY - 118, 7, 118); c.fillRect(x + 79, baseY - 118, 7, 118);
          kulisseGarland(c, x - 82, baseY - 116, x + 82, baseY - 116, t, seed, K.signs);
          kulisseGarland(c, x - 82, baseY - 88, x + 82, baseY - 92, t, seed + 5, K.signs);
          tinyPerson(c, x - 24, baseY, 0.96, K.signs[0], t, seed, { armR: -2.4 });
          tinyPerson(c, x + 30, baseY, 0.9, K.signs[1 % K.signs.length], t, seed + 2, { armL: -2.4 });
          break;
        }
        case 'chimney': {
          c.fillStyle = mix(K.walls[0], '#8fa8c8', 0.2);
          c.fillRect(x - 54, baseY - 84, 108, 84);
          c.fillStyle = K.roofs[0];
          c.beginPath(); c.moveTo(x - 64, baseY - 82); c.lineTo(x, baseY - 126); c.lineTo(x + 64, baseY - 82); c.closePath(); c.fill();
          if (K.snowCap) { c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.moveTo(x - 64, baseY - 82); c.lineTo(x, baseY - 126); c.lineTo(x + 64, baseY - 82); c.lineTo(x + 48, baseY - 82); c.lineTo(x, baseY - 112); c.lineTo(x - 48, baseY - 82); c.closePath(); c.fill(); }
          c.fillStyle = '#7a4a3a'; c.fillRect(x + 26, baseY - 128, 17, 34);
          c.fillStyle = 'rgba(255,255,255,.92)'; if (K.snowCap) c.fillRect(x + 23, baseY - 132, 23, 6);
          kulisseSteam(c, x + 34, baseY - 136, t, seed, 5, 'rgba(235,240,250,');
          c.fillStyle = rgba(K.win, 0.98);
          c.fillRect(x - 38, baseY - 62, 24, 30); c.fillRect(x + 14, baseY - 62, 24, 30);
          c.strokeStyle = 'rgba(40,30,24,.8)'; c.lineWidth = 2.6;
          c.strokeRect(x - 38, baseY - 62, 24, 30); c.strokeRect(x + 14, baseY - 62, 24, 30);
          drawGlow(c, x, baseY - 47, 76, '#ffcf7a', 0.3);
          addLight(x, baseY - 47, 170, 0.65);
          break;
        }
        case 'walker': {
          const dir = seed % 2 ? 1 : -1;
          const wx = x + Math.sin(t * 0.24 + seed) * 74;
          c.save(); c.translate(wx, 0); c.scale(dir, 1); c.translate(-wx, 0);
          tinyPerson(c, wx, baseY, 1.0, K.signs[Math.abs(seed) % K.signs.length], t, seed,
            { walk: true, hat: seed % 3 === 0 ? K.signs[0] : null, scarf: K.snowCap ? '#ff4757' : null });
          c.fillStyle = '#a86a3a'; // shopping bag swinging
          const bagSwing = Math.sin(t * 7 + seed) * 5;
          c.fillRect(wx + 13 + bagSwing * 0.4, baseY - 24, 13, 16);
          c.strokeStyle = '#7a4a2e'; c.lineWidth = 2.2;
          c.beginPath(); c.arc(wx + 19.5 + bagSwing * 0.4, baseY - 24, 5, Math.PI, TAU); c.stroke();
          // little dog trotting along
          const dx = wx - 34, dy = baseY - Math.abs(Math.sin(t * 9 + seed)) * 3;
          c.fillStyle = '#c98f5e';
          c.beginPath(); c.ellipse(dx, dy - 10, 13, 7.4, 0, 0, TAU); c.fill();
          c.beginPath(); c.arc(dx + 13, dy - 16, 6.4, 0, TAU); c.fill();
          c.beginPath(); c.ellipse(dx + 10, dy - 21, 3.4, 6, 0.5, 0, TAU); c.fill(); // ear
          c.strokeStyle = '#c98f5e'; c.lineWidth = 3.6; c.lineCap = 'round';
          const lp = Math.sin(t * 11 + seed) * 5;
          c.beginPath(); c.moveTo(dx - 8, dy - 5); c.lineTo(dx - 8 + lp, dy); c.stroke();
          c.beginPath(); c.moveTo(dx + 8, dy - 5); c.lineTo(dx + 8 - lp, dy); c.stroke();
          c.beginPath(); c.moveTo(dx - 13, dy - 13);
          c.quadraticCurveTo(dx - 20, dy - 20, dx - 17 + Math.sin(t * 8 + seed) * 4, dy - 26); c.stroke();
          c.fillStyle = '#22304a'; c.beginPath(); c.arc(dx + 15.4, dy - 17, 1.6, 0, TAU); c.fill();
          c.restore();
          break;
        }
        case 'cat': {
          c.fillStyle = shade(K.walls[0], 0.72);
          c.fillRect(x - 58, baseY - 34, 116, 34); // garden wall
          c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(x - 58, baseY - 34, 116, 5);
          c.strokeStyle = 'rgba(40,30,24,.35)'; c.lineWidth = 2;
          for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x - 58 + k * 29, baseY - 32); c.lineTo(x - 58 + k * 29, baseY - 3); c.stroke(); }
          kulisseCat(c, x - 8, baseY - 34, 1.15, t, seed, ['#2c2c38', '#c98f5e', '#8d99b0'][Math.abs(seed) % 3]);
          // butterfly the cat watches
          const bx = x + 44 + Math.sin(t * 1.1 + seed) * 20, by = baseY - 84 + Math.sin(t * 2.7 + seed) * 11;
          const flap = Math.abs(Math.sin(t * 15 + seed)) * 0.85 + 0.15;
          c.fillStyle = K.signs[0];
          c.beginPath(); c.ellipse(bx - 8 * flap, by, 9 * flap + 2, 6.4, -0.5, 0, TAU); c.fill();
          c.beginPath(); c.ellipse(bx + 8 * flap, by, 9 * flap + 2, 6.4, 0.5, 0, TAU); c.fill();
          break;
        }
        case 'laundry': {
          c.fillStyle = '#4a3628';
          c.fillRect(x - 84, baseY - 104, 6, 104); c.fillRect(x + 78, baseY - 104, 6, 104);
          const sway = Math.sin(t * 1.8 + seed) * 3;
          c.strokeStyle = 'rgba(50,50,60,.75)'; c.lineWidth = 2;
          c.beginPath(); c.moveTo(x - 81, baseY - 100);
          c.quadraticCurveTo(x, baseY - 82 + sway, x + 81, baseY - 100); c.stroke();
          const cols = ['#ffffff', K.signs[0], K.signs[1 % K.signs.length], '#ffd9e8', '#bdeaff'];
          for (let k = 0; k < 5; k++) {
            const f = 0.1 + k * 0.2;
            const cx = x - 81 + 162 * f, cy = baseY - 100 + Math.sin(f * Math.PI) * 15 + sway * Math.sin(f * Math.PI);
            const wave = Math.sin(t * 2.6 + seed + k * 1.4) * 3.4;
            c.fillStyle = cols[(seed + k) % cols.length];
            c.beginPath();
            c.moveTo(cx - 11, cy); c.lineTo(cx + 11, cy);
            c.lineTo(cx + 11 + wave, cy + 24); c.lineTo(cx - 11 + wave, cy + 24);
            c.closePath(); c.fill();
            c.fillStyle = 'rgba(10,14,34,.14)'; c.fillRect(cx - 11, cy, 22, 4);
          }
          tinyPerson(c, x + 52, baseY, 0.96, K.signs[0], t, seed, { armR: -2.6, armL: -2.2 });
          break;
        }
        case 'forge': case 'miner': {
          const swing = Math.sin(t * 3.8 + seed);
          if (kind === 'forge') {
            drawGlow(c, x - 30, baseY - 26, 72, '#ff8a3d', 0.5 + swing * 0.14);
            addLight(x - 30, baseY - 26, 180, 0.85);
            c.fillStyle = '#3a3f4a'; // anvil
            c.beginPath(); c.moveTo(x - 52, baseY - 34); c.lineTo(x - 8, baseY - 34);
            c.lineTo(x - 18, baseY - 22); c.lineTo(x - 24, baseY); c.lineTo(x - 38, baseY);
            c.lineTo(x - 42, baseY - 22); c.closePath(); c.fill();
            c.fillStyle = swing > 0.86 ? '#fff3b0' : '#ffb703'; // glowing workpiece
            c.fillRect(x - 42, baseY - 39, 22, 5.4);
            if (swing > 0.86) for (let k = 0; k < 6; k++) {
              const a = hash01(k + Math.floor(t * 3.8), 1241) * Math.PI - Math.PI;
              c.strokeStyle = 'rgba(255,214,90,.95)'; c.lineWidth = 2.2; c.lineCap = 'round';
              c.beginPath(); c.moveTo(x - 31, baseY - 39);
              c.lineTo(x - 31 + Math.cos(a) * 20, baseY - 39 + Math.sin(a) * 15); c.stroke();
            }
          } else {
            silCrystal(c, x - 34, baseY, 0.95, 'rgba(69,210,255,.78)', 'rgba(216,244,255,.95)');
            drawGlow(c, x - 28, baseY - 46, 66, '#45d2ff', 0.36);
            addLight(x - 28, baseY - 46, 150, 0.6);
            if (swing > 0.88) sparkle(c, x - 30, baseY - 58, 5, '#eaf9ff', 0.95);
          }
          tinyPerson(c, x + 16, baseY, 1.04, '#8a5a33', t, seed,
            { armL: -1.9 + swing * 0.75, armR: -1.7 + swing * 0.75, hat: '#ffd83d' });
          c.strokeStyle = '#6b4226'; c.lineWidth = 4.4; c.lineCap = 'round'; // hammer/pick handle
          const hx = x + 2, hy = baseY - 52 + swing * 13;
          c.beginPath(); c.moveTo(x + 10, baseY - 34); c.lineTo(hx, hy); c.stroke();
          c.fillStyle = '#4a505e'; c.fillRect(hx - 9, hy - 6, 18, 11);
          break;
        }
        case 'musician': case 'choir': {
          const n = kind === 'choir' ? 3 : 1;
          for (let k = 0; k < n; k++) {
            tinyPerson(c, x + (k - (n - 1) / 2) * 40, baseY, 1.0,
              K.signs[(seed + k) % K.signs.length], t, seed + k * 3,
              { armL: -0.7 + Math.sin(t * 2.4 + k) * 0.2, armR: -0.7 - Math.sin(t * 2.4 + k) * 0.2,
                scarf: kind === 'choir' ? '#ff4757' : null });
          }
          if (kind === 'musician') { // lute-ish instrument
            c.fillStyle = '#a86a3a';
            c.beginPath(); c.ellipse(x + 13, baseY - 24, 11, 13, 0.5, 0, TAU); c.fill();
            c.strokeStyle = '#6b4226'; c.lineWidth = 4; c.lineCap = 'round';
            c.beginPath(); c.moveTo(x + 18, baseY - 33); c.lineTo(x + 30, baseY - 46); c.stroke();
          }
          for (let k = 0; k < 4; k++) { // floating notes
            const ph = mod(t * 0.32 + k / 4 + hash01(seed, 1251), 1);
            const nx = x - 30 + k * 20 + Math.sin(ph * 7 + k) * 7;
            const ny = baseY - 58 - ph * 62;
            c.fillStyle = `rgba(255,244,200,${0.9 * (1 - ph)})`;
            c.beginPath(); c.ellipse(nx, ny, 4.6, 3.6, -0.4, 0, TAU); c.fill();
            c.fillRect(nx + 3.8, ny - 15, 2.2, 15);
            c.beginPath(); c.moveTo(nx + 3.8, ny - 15);
            c.quadraticCurveTo(nx + 11, ny - 12, nx + 9, ny - 5);
            c.lineTo(nx + 3.8, ny - 8); c.closePath(); c.fill();
          }
          break;
        }
        case 'fisher': {
          c.fillStyle = '#8a5a33'; c.fillRect(x - 62, baseY - 12, 124, 9); // jetty
          for (const px of [-52, -6, 40]) c.fillRect(x + px, baseY - 12, 8, 20);
          tinyPerson(c, x - 26, baseY - 12, 1.0, '#29b6f6', t, seed, { armR: -1.25, armL: -0.9, hat: '#ffd83d' });
          const bend = Math.sin(t * 1.7 + seed) * 5;
          c.strokeStyle = '#5d4037'; c.lineWidth = 3.2; c.lineCap = 'round';
          c.beginPath(); c.moveTo(x - 14, baseY - 44);
          c.quadraticCurveTo(x + 34, baseY - 84, x + 74, baseY - 78 + bend); c.stroke();
          const bobY = baseY + 16 + Math.sin(t * 2.6 + seed) * 3.4;
          c.strokeStyle = 'rgba(240,248,255,.85)'; c.lineWidth = 1.6;
          c.beginPath(); c.moveTo(x + 74, baseY - 78 + bend); c.lineTo(x + 74, bobY); c.stroke();
          c.fillStyle = '#ff4757'; c.beginPath(); c.arc(x + 74, bobY, 4.6, 0, TAU); c.fill();
          c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 2;
          c.beginPath(); c.ellipse(x + 74, bobY + 4, 13 + Math.sin(t * 2.6 + seed) * 3.4, 3.6, 0, 0, TAU); c.stroke();
          if (mod(t * 0.3 + hash01(seed, 1261), 1) > 0.9) { // fish jumps
            const fp = mod(t * 0.3 + hash01(seed, 1261), 1);
            const fx = x + 96, fy = bobY - Math.sin((fp - 0.9) / 0.1 * Math.PI) * 30;
            c.fillStyle = '#7dd7ff';
            c.beginPath(); c.ellipse(fx, fy, 11, 4.6, -0.7, 0, TAU); c.fill();
            c.beginPath(); c.moveTo(fx - 10, fy + 5); c.lineTo(fx - 17, fy - 2); c.lineTo(fx - 15, fy + 9); c.closePath(); c.fill();
          }
          break;
        }
        case 'snowSweep': {
          tinyPerson(c, x - 18, baseY, 1.0, '#3ec6ff', t, seed,
            { armL: -1.2 + Math.sin(t * 3 + seed) * 0.4, armR: -0.8 + Math.sin(t * 3 + seed) * 0.4, scarf: '#ff4757', hat: '#ff4757' });
          c.strokeStyle = '#7a4a2e'; c.lineWidth = 4; c.lineCap = 'round';
          const bx = x + 16 + Math.sin(t * 3 + seed) * 13;
          c.beginPath(); c.moveTo(x - 6, baseY - 32); c.lineTo(bx, baseY - 4); c.stroke();
          c.fillStyle = '#d9a05b';
          c.beginPath(); c.moveTo(bx - 11, baseY); c.lineTo(bx + 11, baseY); c.lineTo(bx + 4, baseY - 14); c.lineTo(bx - 4, baseY - 14); c.closePath(); c.fill();
          c.fillStyle = 'rgba(255,255,255,.95)';
          c.beginPath(); c.ellipse(x + 52, baseY - 2, 34, 12, 0, Math.PI, TAU); c.fill(); // snow pile
          for (let k = 0; k < 4; k++) {
            const ph = mod(t * 1.4 + k / 4, 1);
            c.fillStyle = `rgba(255,255,255,${0.8 * (1 - ph)})`;
            c.beginPath(); c.arc(bx + ph * 26, baseY - 4 - ph * 13, 2.4, 0, TAU); c.fill();
          }
          break;
        }
        case 'portalKeeper': {
          softShadow(c, x, baseY + 4, 46, 0.2);
          silPortal(c, x, baseY, 0.9, shade(theme.hillDark, 0.9), 'rgba(125,215,255,.55)');
          const ry = baseY - 104;
          drawGlow(c, x, ry, 78, '#9775fa', 0.42 + Math.sin(t * 2.4 + seed) * 0.12);
          addLight(x, ry, 160, 0.6);
          const bob = Math.sin(t * 2 + seed) * 4.4;
          c.fillStyle = '#51cf66'; // three-eyed portal creature waving
          c.beginPath(); c.ellipse(x, ry - 8 + bob, 17, 14, 0, Math.PI, TAU); c.fill();
          c.strokeStyle = '#51cf66'; c.lineWidth = 5; c.lineCap = 'round';
          c.beginPath(); c.moveTo(x + 14, ry - 12 + bob);
          c.quadraticCurveTo(x + 28, ry - 24 + bob, x + 30 + Math.sin(t * 7 + seed) * 5, ry - 36 + bob); c.stroke();
          for (const ex of [-8, 0, 8]) {
            c.strokeStyle = '#2b9348'; c.lineWidth = 3;
            c.beginPath(); c.moveTo(x + ex, ry - 19 + bob); c.lineTo(x + ex * 1.3, ry - 30 + bob); c.stroke();
            c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + ex * 1.3, ry - 32 + bob, 4.6, 0, TAU); c.fill();
            c.fillStyle = '#22304a'; c.beginPath(); c.arc(x + ex * 1.3, ry - 32 + bob, 2, 0, TAU); c.fill();
          }
          tinyPerson(c, x + 66, baseY, 0.96, '#9775fa', t, seed + 2, { armR: -2.6 + Math.sin(t * 7 + seed) * 0.4 });
          break;
        }
        case 'mushroomDoor': {
          silMushroom(c, x, baseY, 1.5, K.roofs[0], '#ffe9c9', 'rgba(255,255,255,.92)');
          const open = 0.5 + 0.5 * Math.sin(t * 0.7 + seed);
          c.fillStyle = '#5d4037';
          c.beginPath(); c.roundRect(x - 15, baseY - 52, 30, 52, 14); c.fill();
          c.fillStyle = `rgba(255,214,120,${0.35 + open * 0.6})`;
          c.fillRect(x + 8 - open * 3, baseY - 50, 3 + open * 5, 48);
          if (open > 0.72) tinyPerson(c, x + 30, baseY, 0.82, '#51cf66', t, seed, { armR: -2.5 + Math.sin(t * 8) * 0.4 });
          drawGlow(c, x, baseY - 96, 84, K.roofs[0], 0.3);
          addLight(x, baseY - 70, 160, 0.55);
          break;
        }
        case 'cloudPost': {
          c.fillStyle = 'rgba(255,255,255,.96)';
          c.beginPath();
          c.ellipse(x, baseY - 16, 78, 30, 0, 0, TAU);
          c.ellipse(x + 52, baseY - 6, 54, 23, 0, 0, TAU);
          c.ellipse(x - 54, baseY - 6, 48, 21, 0, 0, TAU);
          c.fill();
          c.fillStyle = '#e63946'; c.fillRect(x - 14, baseY - 66, 28, 38); // mailbox
          c.beginPath(); c.arc(x, baseY - 66, 14, Math.PI, TAU); c.fill();
          c.fillStyle = '#ffffff'; c.fillRect(x - 9, baseY - 60, 18, 4);
          const flagUp = mod(t * 0.4 + hash01(seed, 1271), 1) < 0.5;
          c.fillStyle = '#ffd83d'; c.fillRect(x + 14, baseY - 66 - (flagUp ? 13 : 0), 4, 15);
          const bx = x + Math.sin(t * 0.8 + seed) * 64, by = baseY - 112 + Math.sin(t * 2.2 + seed) * 9;
          c.strokeStyle = 'rgba(45,70,105,.9)'; c.lineWidth = 3.4; c.lineCap = 'round';
          const flap = Math.sin(t * 11 + seed) * 7;
          c.beginPath(); c.moveTo(bx - 14, by + flap); c.quadraticCurveTo(bx, by - 6, bx + 14, by + flap); c.stroke();
          c.fillStyle = '#ffffff'; c.fillRect(bx - 7, by + 5, 14, 9); // letter
          c.strokeStyle = '#e63946'; c.lineWidth = 1.8; c.strokeRect(bx - 7, by + 5, 14, 9);
          tinyPerson(c, x - 44, baseY - 30, 0.92, '#3ec6ff', t, seed, { armR: -2.5 });
          break;
        }
        default:
          kulisseWindow(c, x, baseY, t, seed, K, 'windowLook');
      }
    }
  }

  // V44 Leben: viel mehr Variationen + kleine Details. Zweite, naehere
  // Lebens-Ebene (Parallax .62, Spacing 256 teilt STRIP_W=1536 exakt,
  // Slot-Hash modulo => Loop-identisch, kein Flackern). Pixel-3D:
  // dunkle Extrusions-Kopie versetzt + Front, Schattenellipse.
  // Budget: ~8 kleine Szenen, qualityFactor duennt aus (kein Lag).
  function px3(c,x,y,w,h,col,dx=5,dy=-4){c.fillStyle='rgba(8,10,28,.38)';c.fillRect(x+dx,y+dy,w,h);c.fillStyle=col;c.fillRect(x,y,w,h);c.fillStyle='rgba(255,255,255,.28)';c.fillRect(x,y,w,2);}
  function lifePerson(c,x,y,s,col,t,seed,opts={}){tinyPerson(c,x,y,s,col,t,seed,opts);}
  function drawLifeScene(c,kind,x,y,t,seed,K){
    const col=K.signs[Math.abs(seed)%K.signs.length],col2=K.signs[(Math.abs(seed)+1)%K.signs.length];
    softShadow(c,x,y+3,52,.20);
    const bob=Math.abs(Math.sin(t*5+seed))*4;
    switch(kind){
      case 'car': case 'cart': case 'carriage': {
        const mx=x+Math.sin(t*.55+seed)*46,dir=Math.cos(t*.55+seed)>=0?1:-1;
        c.save();c.translate(mx,y);c.scale(dir*PROPORTIONS_V50.lifeCarScale,PROPORTIONS_V50.lifeCarScale);
        px3(c,-46,-28,92,24,col,7,-6);px3(c,-28,-46,52,20,shade(col,.82),7,-6);
        c.fillStyle='#bdeaff';c.fillRect(-22,-43,18,13);c.fillRect(2,-43,18,13);
        c.fillStyle='#fff3b0';c.fillRect(40,-22,7,7);drawGlow(c,48,-18,26,'#ffe45e',.45);
        c.fillStyle='#ff4757';c.fillRect(-48,-22,5,7);
        for(const wx of[-28,28]){c.fillStyle='#141824';c.beginPath();c.arc(wx,-3,11,0,TAU);c.fill();c.strokeStyle='#c7d2e0';c.lineWidth=3;c.beginPath();c.moveTo(wx-7,-3);c.lineTo(wx+7,-3);c.moveTo(wx,-10);c.lineTo(wx,4);c.stroke();}
        if(kind!=='car'){c.fillStyle='#8a5a33';c.fillRect(-58,-52,16,12);c.fillStyle='#ffd83d';c.beginPath();c.arc(-50,-56,6,0,TAU);c.fill();}
        c.restore();break;}
      case 'swim': {
        c.fillStyle='rgba(38,150,220,.82)';c.beginPath();c.ellipse(x,y-4,66,17,0,0,TAU);c.fill();
        c.strokeStyle='rgba(220,248,255,.8)';c.lineWidth=2.4;
        for(let k=0;k<3;k++){c.beginPath();c.ellipse(x-28+k*28,y-5+Math.sin(t*3+k+seed)*2,15,4,0,0,TAU);c.stroke();}
        const sx=x+Math.sin(t*.8+seed)*34,sy=y-13+Math.sin(t*3.2+seed)*3;
        c.strokeStyle='#f2c49b';c.lineWidth=5;c.lineCap='round';
        c.beginPath();c.moveTo(sx-14,sy);c.lineTo(sx+16,sy-2);c.stroke();
        c.beginPath();c.moveTo(sx+8,sy-2);c.quadraticCurveTo(sx+24,sy-20+Math.sin(t*5+seed)*7,sx+34,sy-4);c.stroke();
        c.fillStyle='#f2c49b';c.beginPath();c.arc(sx+20,sy-8,7,0,TAU);c.fill();
        c.fillStyle=col;c.beginPath();c.arc(sx+20,sy-11,7.4,Math.PI,TAU);c.fill();
        break;}
      case 'dance': {
        for(let k=0;k<3;k++)lifePerson(c,x-34+k*34,y-bob*(k%2?1:.6),.78,[col,col2,'#ffd83d'][k],t,seed+k,{armL:-2.6+Math.sin(t*6+k)*.7,armR:-2.6-Math.sin(t*6+k)*.7});
        for(let k=0;k<5;k++){c.fillStyle=K.signs[k%K.signs.length];c.fillRect(x-48+k*24,y-72-Math.sin(t*4+k+seed)*6,5,5);}
        break;}
      case 'chess': {
        px3(c,-30,-34,60,8,'#8a5a33',6,-5);c.fillStyle='#5d3a24';c.fillRect(x-24,y-26,7,26);c.fillRect(x+17,y-26,7,26);
        for(let r=0;r<4;r++)for(let q=0;q<6;q++){c.fillStyle=(r+q)%2?'#33415e':'#f7ead2';c.fillRect(x-27+q*9,y-42+r*2.2,8,2);}
        for(let k=0;k<6;k++){c.fillStyle=k%2?'#f7ead2':'#22222e';c.fillRect(x-24+k*9,y-50-(k%3)*2,5,8);}
        lifePerson(c,x-46,y,.74,col,t,seed,{armR:-1.5+Math.sin(t*1.8+seed)*.35});
        lifePerson(c,x+46,y,.74,col2,t,seed+2,{armL:-1.5-Math.sin(t*1.6+seed)*.35});
        break;}
      case 'eat': case 'drink': case 'picnic': case 'barbecue': {
        if(kind==='picnic'){c.fillStyle=col;c.fillRect(x-52,y-8,104,9);c.fillStyle='rgba(255,255,255,.75)';for(let k=0;k<6;k++)c.fillRect(x-52+k*18,y-8,8,9);}
        else px3(c,-34,-30,68,7,'#8a5a33',6,-5);
        lifePerson(c,x-42,y,.76,col,t,seed,{armR:-1.7+Math.sin(t*3+seed)*.3});
        lifePerson(c,x+42,y,.76,col2,t,seed+3,{armL:-1.7-Math.sin(t*2.7+seed)*.3});
        c.fillStyle='#ffffff';c.beginPath();c.ellipse(x-10,y-35,13,4,0,0,TAU);c.fill();c.beginPath();c.ellipse(x+14,y-35,13,4,0,0,TAU);c.fill();
        c.fillStyle='#ff8a3d';c.beginPath();c.arc(x-10,y-37,6,0,TAU);c.fill();c.fillStyle='#51cf66';c.beginPath();c.arc(x+14,y-37,6,0,TAU);c.fill();
        c.fillStyle=col2;c.fillRect(x-2,y-48,9,14);kulisseSteam(c,x+2,y-52,t,seed,2);
        if(kind==='barbecue'){drawGlow(c,x,y-28,42,'#ff8a3d',.5);kulisseSteam(c,x,y-44,t,seed,3,'rgba(200,200,210,');}
        break;}
      case 'smoke': {
        lifePerson(c,x-16,y,.8,col,t,seed,{armR:-2.15,armL:.25});
        c.fillStyle='#ffffff';c.fillRect(x+2,y-43,12,3);c.fillStyle='#ff8a3d';c.fillRect(x+13,y-43,3,3);drawGlow(c,x+15,y-42,15,'#ff9f2e',.55);
        kulisseSteam(c,x+16,y-48,t,seed,4,'rgba(220,228,245,');
        lifePerson(c,x+38,y,.76,col2,t,seed+4,{armL:-.8});
        break;}
      case 'run': {
        const rx=x+Math.sin(t*1.1+seed)*52,dir=Math.cos(t*1.1+seed)>=0?1:-1;
        c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=2.4;
        for(let k=0;k<3;k++){c.beginPath();c.moveTo(rx-dir*(18+k*9),y-34+k*10);c.lineTo(rx-dir*(34+k*9),y-34+k*10);c.stroke();}
        c.save();c.translate(rx,y);c.scale(dir,1);lifePerson(c,0,0,.82,col,t*1.7,seed,{walk:true,hat:col2});c.restore();
        break;}
      case 'ball': {
        lifePerson(c,x-38,y,.78,col,t,seed,{armR:-1.2});
        lifePerson(c,x+38,y-bob,.78,col2,t,seed+2,{armL:-2.2,armR:-2.2});
        const bx=x+Math.sin(t*2.2+seed)*38,by=y-58-Math.abs(Math.sin(t*3.4+seed))*28;
        c.fillStyle='#ffffff';c.beginPath();c.arc(bx,by,10,0,TAU);c.fill();c.fillStyle=col;c.beginPath();c.arc(bx-3,by-2,4,0,TAU);c.fill();c.fillStyle='#22222e';c.beginPath();c.arc(bx+5,by+4,3,0,TAU);c.fill();
        break;}
      case 'bike': {
        const mx=x+Math.sin(t*.7+seed)*42,dir=Math.cos(t*.7+seed)>=0?1:-1;
        c.save();c.translate(mx,y);c.scale(dir,1);
        c.strokeStyle='#22222e';c.lineWidth=3.4;
        for(const wx of[-24,24]){c.beginPath();c.arc(wx,-11,11,0,TAU);c.stroke();}
        c.strokeStyle=col;c.beginPath();c.moveTo(-24,-11);c.lineTo(-4,-30);c.lineTo(18,-30);c.lineTo(24,-11);c.lineTo(0,-11);c.lineTo(-4,-30);c.stroke();
        lifePerson(c,-2,-24,.72,col2,t*1.4,seed,{walk:true,armR:-1.15,armL:-1.0});
        c.restore();break;}
      case 'boat': case 'airship': {
        const bx=x+Math.sin(t*.6+seed)*30,by=y-16+Math.sin(t*2+seed)*3;
        if(kind==='airship'){c.fillStyle=col;c.beginPath();c.ellipse(bx,by-58,52,22,0,0,TAU);c.fill();c.fillStyle=col2;c.fillRect(bx-52,by-62,104,8);px3(c,bx-18,by-38,36,14,'#8a5a33',5,-4);}
        else{c.fillStyle='#8a5a33';c.beginPath();c.moveTo(bx-52,by-14);c.lineTo(bx+52,by-14);c.lineTo(bx+34,by+2);c.lineTo(bx-34,by+2);c.closePath();c.fill();
        c.strokeStyle='#5d3a24';c.lineWidth=4;c.beginPath();c.moveTo(bx,by-14);c.lineTo(bx,by-76);c.stroke();
        c.fillStyle='#ffffff';c.beginPath();c.moveTo(bx+3,by-74);c.lineTo(bx+38,by-18);c.lineTo(bx+3,by-18);c.closePath();c.fill();
        c.fillStyle=col;c.beginPath();c.moveTo(bx-3,by-66);c.lineTo(bx-30,by-18);c.lineTo(bx-3,by-18);c.closePath();c.fill();}
        lifePerson(c,bx+12,by-12,.66,col2,t,seed,{armR:-2.5+Math.sin(t*7+seed)*.4});
        break;}
      case 'ski': case 'sled': case 'skate': {
        const mx=x+Math.sin(t*.9+seed)*48,dir=Math.cos(t*.9+seed)>=0?1:-1;
        c.save();c.translate(mx,y);c.scale(dir,1);
        c.strokeStyle=col;c.lineWidth=4;c.beginPath();c.moveTo(-30,-2);c.lineTo(34,-2);c.stroke();
        if(kind==='sled'){px3(c,-24,-18,48,10,col2,5,-4);lifePerson(c,-4,-14,.7,col,t,seed,{armR:-2.4,armL:-2.4,scarf:'#ff4757'});}
        else lifePerson(c,0,-4,.8,col,t*1.5,seed,{walk:true,scarf:'#ff4757',hat:col2});
        c.restore();break;}
      case 'read': {
        px3(c,-28,-26,56,7,'#6b4226',5,-4);
        lifePerson(c,x-40,y,.76,col,t,seed,{armR:-1.3});
        c.fillStyle='#ffffff';c.fillRect(x-24,y-48,20,15);c.fillRect(x-2,y-48,20,15);c.strokeStyle='#8d99b0';c.lineWidth=1.6;c.strokeRect(x-24,y-48,42,15);
        lifePerson(c,x+42,y,.76,col2,t,seed+2,{armL:-1.3});
        break;}
      case 'garden': {
        for(let k=0;k<7;k++){c.strokeStyle='#2e9e5b';c.lineWidth=2.6;c.beginPath();c.moveTo(x-48+k*16,y);c.lineTo(x-48+k*16,y-18-(k%3)*5);c.stroke();c.fillStyle=K.signs[k%K.signs.length];c.beginPath();c.arc(x-48+k*16,y-22-(k%3)*5,5,0,TAU);c.fill();}
        lifePerson(c,x+34,y,.76,col,t,seed,{armL:-1.4+Math.sin(t*3+seed)*.3,hat:'#ffd83d'});
        break;}
      default: lifePerson(c,x,y,.8,col,t,seed,{walk:true});
    }
  }

  // V47 animierte Atmosphaere: detailverliebte Lichter/Animationen,
  // budgetiert (~12 Slots), Loop-Lock Spacing 128 teilt STRIP_W.
  function drawAtmosphereV47(c,match,theme,camX,viewW,camY=0){
    const deco=theme.deco,t=match.elapsed||0,K=kulisseOf(deco);
    const spacing=qualityFactor<0.6?256:128,factor=.58;
    const off=loopOffset(camX,match.course&&match.course.width,factor);
    const start=Math.floor(off/spacing)-1,end=start+Math.ceil(viewW/spacing)+3;
    const period=Math.round(STRIP_W/spacing);
    for(let i=start;i<end;i++){
      const hi=mod(i,period),x=camX+i*spacing-off+64,y=BG_HEIGHT_V48.dynamicBaseY.atmosphere+camY*factor;
      // Lichterkette mit Twinkle (Winter + alle)
      for(let q=0;q<7;q++){const gx=x-54+q*18,gy=y-150+Math.sin(q*1.05+hi)*9;
        const tw=.45+.55*Math.abs(Math.sin(t*2.6+q*1.3+hi));
        c.globalAlpha=tw;c.fillStyle=K.signs[mod(q+hi,K.signs.length)];c.fillRect(gx,gy,6,6);
        if(deco==='christmas'||deco==='cybercity')drawGlow(c,gx+3,gy+3,20,c.fillStyle,.35*tw);}
      c.globalAlpha=1;
      // Rauch / Dampf steigt
      kulisseSteam(c,x+34,y-168,t,hi*7,3,deco==='cybercity'?'rgba(120,220,255,':'rgba(235,242,255,');
      if(deco==='christmas'||deco==='snow'){
        for(let q=0;q<6;q++){const sx=x-50+mod(q*37+hi*13,110),sy=y-190+mod(t*(26+q*4)+q*53+hi*29,190);
          c.fillStyle='rgba(255,255,255,.92)';c.fillRect(sx+Math.sin(t*2+q)*5,sy,4,4);}
        drawGlow(c,x,y-70,74,'#ffd83d',.20+.08*Math.sin(t*2+hi));
        c.fillStyle='#ffd83d';for(let q=0;q<3;q++)c.fillRect(x-30+q*28,y-118-Math.sin(t*3+q+hi)*7,5,11); // Chor-Noten
      }else if(deco==='cybercity'){
        const flick=(Math.sin(t*17+hi*9)>.82)?.25:1;
        c.globalAlpha=flick;c.fillStyle=K.signs[mod(hi,K.signs.length)];c.fillRect(x-8,y-196,16,58);
        c.fillStyle='rgba(255,255,255,.92)';for(let q=0;q<4;q++)c.fillRect(x-4,y-188+q*14,8,4);c.globalAlpha=1;
        drawGlow(c,x,y-166,62,K.signs[mod(hi,K.signs.length)],.42*flick);
        const dx=x+Math.sin(t*.9+hi)*44,dy=y-218+Math.sin(t*2.4+hi)*7; // Drohne
        c.fillStyle='#d7f6ff';c.fillRect(dx-13,dy,26,7);c.fillStyle='#ff2ea6';c.fillRect(dx-3,dy+7,6,5);
        drawGlow(c,dx,dy+10,30,'#22e6ff',.4);
        for(let q=0;q<4;q++){c.fillStyle=rgba(K.signs[mod(q+hi,K.signs.length)],.5);
          c.fillRect(x-44+q*26,y+18+Math.sin(t*5+q)*2,18,4);} // Regen-Reflexionen
      }else{
        for(let q=0;q<4;q++){const gx=x-42+q*28,gy=y-120+Math.sin(t*2.2+q+hi)*10;
          c.fillStyle=rgba(K.signs[mod(q+hi,K.signs.length)],.75);c.fillRect(gx,gy,5,5);}
        drawGlow(c,x,y-86,54,K.win,.14+.05*Math.sin(t*2+hi));
      }
    }
  }
  function drawLifeV44(c,match,theme,camX,viewW,camY=0){
    const K=kulisseOf(theme.deco),t=match.elapsed||0;
    const kinds=LIFE_V44.scenes[theme.deco]||LIFE_V44.scenes.flowers;
    const spacing=qualityFactor<0.6?384:LIFE_V44.spacing,factor=LIFE_V44.factor;
    const off=loopOffset(camX,match.course&&match.course.width,factor);
    const start=Math.floor(off/spacing)-1,end=start+Math.ceil(viewW/spacing)+3;
    const period=Math.round(STRIP_W/spacing);
    for(let i=start;i<end;i++){
      if(qualityFactor<0.6&&mod(i,2)===0)continue;
      const hi=mod(i,period);
      const kind=kinds[mod(hi*3+Math.floor(hash01(hi,4401)*kinds.length),kinds.length)];
      const x=camX+i*spacing-off+70+hash01(hi,4402)*110;
      const y=BG_HEIGHT_V48.dynamicBaseY.life+hash01(hi,4403)*6+camY*factor;
      drawLifeScene(c,kind,x,y,t,hi*17+theme.deco.length,K);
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
    volcano: { n: 40, kind: 'ash', vx: -17, vy: 24, par: 0.88 },
    cybercity: { n: 74, kind: 'rain', vx: -72, vy: 540, par: 0.92 }
  };
  function drawAmbient(c, match, theme, camX, viewW, camY = 0) {
    const weatherCfg = { rain: AMBIENT.cybercity, snow: AMBIENT.snow,
      ash: AMBIENT.volcano, embers: AMBIENT.torches, petals: AMBIENT.flowers,
      leaves: AMBIENT.jungle, sand: AMBIENT.desert }[theme.weather];
    const cfg = weatherCfg || AMBIENT[theme.deco] || AMBIENT.flowers;
    const t = match.elapsed || 0;
    const W = viewW + 180, H = 780;
    const ambientN = Math.round(cfg.n * qualityFactor);
    for (let i = 0; i < ambientN; i++) {
      const hx = hash01(i, 301), hy = hash01(i, 302), hs = hash01(i, 303);
      const x = camX - 90 + mod(hx * W - loopOffset(camX, match.course && match.course.width, cfg.par, W) + t * cfg.vx * (0.6 + hs), W);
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
        case 'rain': {
          // Slanted rain streaks (two depths by hash size).
          const len = 17 + hs * 22;
          c.strokeStyle = `rgba(175,225,255,${0.28 + hs * 0.4})`;
          c.lineWidth = hs > 0.72 ? 2.4 : 1.6;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(px, y);
          c.lineTo(px - len * 0.16, y + len);
          c.stroke();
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
  }

  function drawSkyLife(c, match, theme, mood, camX, viewW, camY = 0) {
    const t = match.elapsed || 0;
    const deco = theme.deco;
    // Twinkling stars over the baked star field.
    if (mood.darkness > 0.3 || deco === 'night' || deco === 'ghost') {
      for (let i = 0; i < 26; i++) {
        const x = camX + mod(hash01(i, 401) * (viewW + 120) - loopOffset(camX, match.course && match.course.width, 0.12, viewW + 120), viewW + 120) - 60;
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
        const x = camX - 80 + mod(hash01(i, 411) * (viewW + 320) - loopOffset(camX, match.course && match.course.width, 0.24, viewW + 320) + t * speed * (0.7 + hash01(i, 412) * 0.6), viewW + 320);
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
        const x = camX - 260 + mod(hash01(i, 421) * (viewW + 620) - loopOffset(camX, match.course && match.course.width, 0.48, viewW + 620) + t * (9 + i * 2.4), viewW + 620);
        const y = 470 + hash01(i, 422) * 190 + camY * 0.52;
        c.fillStyle = `rgba(205,220,245,${0.05 + hash01(i, 423) * 0.055})`;
        c.beginPath();
        c.ellipse(x, y, 250, 34, 0, 0, TAU);
        c.ellipse(x + 130, y + 14, 180, 26, 0, 0, TAU);
        c.fill();
      }
    }
    // V9 atmosphere extras (bounded counts, hash-deterministic):
    if (deco === 'volcano') { // smoke puffs rising + drifting
      for (let i = 0; i < 9; i++) {
        const ph = mod(t * 0.09 + hash01(i, 431), 1);
        const x = camX - 120 + mod(hash01(i, 432) * (viewW + 300) - loopOffset(camX, match.course && match.course.width, 0.3, viewW + 300) - ph * 190, viewW + 300);
        const y = 300 - ph * 270 + camY * 0.72;
        const r = 26 + ph * 58;
        c.fillStyle = `rgba(58,42,46,${0.30 * (1 - ph)})`;
        c.beginPath(); c.ellipse(x, y, r, r * 0.52, 0, 0, TAU); c.fill();
        c.fillStyle = `rgba(255,150,80,${0.10 * (1 - ph)})`;
        c.beginPath(); c.ellipse(x, y + r * 0.3, r * 0.8, r * 0.24, 0, 0, Math.PI); c.fill();
      }
    } else if (deco === 'beach') { // animated sparkle on the sea band
      for (let i = 0; i < 14; i++) {
        const x = camX + mod(hash01(i, 441) * (viewW + 160) - loopOffset(camX, match.course && match.course.width, 0.16, viewW + 160), viewW + 160) - 80;
        const y = 548 + hash01(i, 442) * 104 + camY * 0.84;
        const tw = Math.sin(t * 3.1 + i * 2.63);
        if (tw > 0.35) sparkle(c, x, y, 3 + tw * 2.6, '#ffffff', (tw - 0.35) * 1.3);
      }
    } else if (deco === 'desert') { // heat shimmer lines near the horizon
      c.strokeStyle = 'rgba(255,240,210,.20)';
      c.lineWidth = 2.4; c.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const x = camX + mod(i * 260 + hash01(i, 451) * 90 - loopOffset(camX, match.course && match.course.width, 0.4, viewW + 320), viewW + 320) - 140;
        const y = 586 + (i % 3) * 26 + Math.sin(t * 2.2 + i * 1.9) * 4 + camY * 0.6;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + 46, y - 7 + Math.sin(t * 3.4 + i) * 3, x + 96, y);
        c.stroke();
      }
    } else if (deco === 'night' || deco === 'snow') { // aurora shimmer veil
      const veil = 0.05 + Math.max(0, Math.sin(t * 0.45)) * 0.05;
      const grad = c.createLinearGradient(0, camY, 0, camY + 300);
      grad.addColorStop(0, `rgba(81,255,176,${veil})`);
      grad.addColorStop(0.6, `rgba(69,210,255,${veil * 0.6})`);
      grad.addColorStop(1, 'rgba(69,210,255,0)');
      c.fillStyle = grad;
      c.fillRect(camX - 4, camY - 4, viewW + 8, 304);
    }
    // Near drifting clouds with faces on bright maps (in front of far layer).
    if (mood.darkness < 0.25 && deco !== 'clouds') {
      c.fillStyle = 'rgba(255,255,255,.92)';
      for (let i = 0; i < 6; i++) {
        const x = camX - 190 + mod(i * 470 + 120 - loopOffset(camX, match.course && match.course.width, 0.3, viewW + 420) + t * 8, viewW + 420);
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

  // V40: 3D-Elemente nur als Schmuck-Sprites (extrudierte Front/Top/
  // Seitenflaechen, isometrisch angedeutet), keine Hitbox/Gameplay.
  // Spacing 384 teilt STRIP_W, Hash mod 4 => Loop-identisch.
  function drawDepthProps3D(c, match, theme, camX, viewW, camY = 0) {
    const deco = theme.deco, t = match.elapsed || 0;
    const factor = 0.68, spacing = 384;
    const off = loopOffset(camX, match.course && match.course.width, factor);
    const start = Math.floor(off / spacing) - 1;
    const end = start + Math.ceil(viewW / spacing) + 3;
    const dx = 26, dy = -18; // Tiefen-Versatz (hinten rechts oben)
    for (let i = start; i < end; i++) {
      const hi = mod(i, 4);
      const x = camX + i * spacing - off + 70 + hash01(hi, 7101) * 150;
      const baseY = BG_HEIGHT_V48.dynamicBaseY.depth + camY * factor;
      const kind = mod(hi + deco.length, 4);
      const front = shade(theme.hill, 0.92), side = shade(theme.hillDark, 0.78),
        top = saturate(theme.top, 0.25, 0.25), acc = theme.accent, acc2 = accent2Of(theme);
      softShadow(c, x + 34, baseY + 5, 62, 0.20);
      const box = (bx, by, w, h, fcol, scol, tcol) => {
        c.fillStyle = scol; c.beginPath();
        c.moveTo(bx + w, by - h); c.lineTo(bx + w + dx, by - h + dy);
        c.lineTo(bx + w + dx, by + dy); c.lineTo(bx + w, by); c.closePath(); c.fill();
        c.fillStyle = tcol; c.beginPath();
        c.moveTo(bx, by - h); c.lineTo(bx + dx, by - h + dy);
        c.lineTo(bx + w + dx, by - h + dy); c.lineTo(bx + w, by - h); c.closePath(); c.fill();
        c.fillStyle = fcol; c.fillRect(bx, by - h, w, h);
        c.fillStyle = 'rgba(255,255,255,.20)'; c.fillRect(bx, by - h, w, 4);
      };
      if (kind === 0) { // Haus/Turm mit Dach-Tiefe + Fenster
        const w = 74, h = 92 + hash01(hi, 7102) * 44;
        box(x, baseY, w, h, front, side, top);
        c.fillStyle = shade(acc, 0.9); c.beginPath();
        c.moveTo(x - 8, baseY - h); c.lineTo(x + w / 2, baseY - h - 38);
        c.lineTo(x + w / 2 + dx, baseY - h - 38 + dy); c.lineTo(x + w + 8 + dx, baseY - h + dy);
        c.lineTo(x + w + 8, baseY - h); c.closePath(); c.fill();
        c.fillStyle = shade(acc, 0.62); c.beginPath();
        c.moveTo(x + w / 2, baseY - h - 38); c.lineTo(x + w + 8, baseY - h);
        c.lineTo(x + w + 8 + dx, baseY - h + dy); c.lineTo(x + w / 2 + dx, baseY - h - 38 + dy);
        c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,214,120,.95)';
        c.fillRect(x + 14, baseY - h + 24, 16, 20); c.fillRect(x + 44, baseY - h + 24, 16, 20);
        c.fillStyle = shade(side, 0.8); c.fillRect(x + 28, baseY - 36, 20, 36);
      } else if (kind === 1) { // Baum: Stamm-Box + gestufte Krone mit Tiefe
        box(x + 26, baseY, 18, 58, '#7a4a2e', '#5a341e', '#96603a');
        for (let k = 0; k < 3; k++) {
          const w = 96 - k * 22, y = baseY - 52 - k * 34;
          box(x + 35 - w / 2, y, w, 30, shade(top, 0.92 - k * 0.05), shade(side, 0.9), saturate(top, 0.2, 0.3));
        }
        c.fillStyle = acc; for (let k = 0; k < 5; k++)
          c.fillRect(x + 8 + hash01(hi * 9 + k, 7103) * 62, baseY - 138 + hash01(hi * 9 + k, 7104) * 70, 6, 6);
      } else if (kind === 2) { // Kristall/Saeule-Prisma
        const h = 118 + hash01(hi, 7105) * 40, sway = Math.sin(t * 1.6 + hi * 2) * 2;
        c.fillStyle = shade(acc2, 0.55); c.beginPath();
        c.moveTo(x + 36, baseY - h); c.lineTo(x + 36 + dx, baseY - h + dy);
        c.lineTo(x + 62 + dx, baseY + dy); c.lineTo(x + 62, baseY); c.closePath(); c.fill();
        c.fillStyle = rgba(acc2, 0.88); c.beginPath();
        c.moveTo(x + 36 + sway, baseY - h); c.lineTo(x + 62, baseY); c.lineTo(x + 10, baseY);
        c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath();
        c.moveTo(x + 36 + sway, baseY - h); c.lineTo(x + 42, baseY); c.lineTo(x + 30, baseY);
        c.closePath(); c.fill();
        drawGlow(c, x + 36, baseY - h * 0.55, 62, acc2, 0.30 + Math.sin(t * 2.2 + hi) * 0.08);
        box(x + 2, baseY, 72, 14, side, shade(side, 0.7), top);
      } else { // Torbogen/Laternen-Paar mit Tiefenbalken
        box(x, baseY, 16, 104, front, side, top);
        box(x + 78, baseY, 16, 104, front, side, top);
        box(x - 8, baseY - 104, 126, 18, shade(acc, 0.95), shade(acc, 0.6), saturate(acc, 0.2, 0.3));
        const lx = x + 47, ly = baseY - 78 + Math.sin(t * 1.8 + hi * 1.7) * 3;
        c.strokeStyle = 'rgba(30,24,20,.8)'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(lx, baseY - 104); c.lineTo(lx, ly - 12); c.stroke();
        drawGlow(c, lx, ly, 44, '#ffcf7a', 0.42);
        c.fillStyle = '#ffd166'; c.fillRect(lx - 10, ly - 12, 20, 26);
        c.fillStyle = shade(acc2, 0.7); c.fillRect(lx + 10, ly - 12, 7, 26);
        c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(lx - 4, ly - 6, 8, 14);
      }
    }
  }

  function drawBackground(c, match, theme, mood, strips, camX, camY, viewW, viewHWorld, panorama=false) {
    // Vertical parallax: a layer with factor f is drawn at world
    // y = camY * (1 - f), so on screen it shifts by -camY * f. The sky
    // gradient fill underneath guarantees no gaps when the camera climbs
    // to camY = -720 (upper course area); ground layers sink below the
    // viewport while sky/celestial/clouds stay with the player.
    const dusk = isDusk(theme, theme.deco, mood);
    const accent2 = accent2Of(theme);
    const skyGrad = c.createLinearGradient(0, camY, 0, camY + viewHWorld);
    skyGrad.addColorStop(0, saturate(theme.skyTop, 0.28, dusk ? 0 : 0.2));
    skyGrad.addColorStop(0.62, saturate(mix(theme.skyTop, dusk ? theme.accent : theme.skyBottom, dusk ? 0.4 : 0.65), 0.26, 0.3));
    skyGrad.addColorStop(1, saturate(mix(theme.skyBottom, accent2, dusk ? 0.3 : 0.12), 0.2, 0.5));
    c.fillStyle = skyGrad;
    // V68 Panorama: Fuellung grosszuegig ueber die Raender, damit
    // Drehung/Roll/Pitch nie eine leere Kante zeigt (Skala gleich).
    const pad = panorama ? STRIP_W : 4;
    c.fillRect(camX - pad, camY - pad, viewW + pad * 2, viewHWorld + pad * 2);
    const layerY = f => camY * (1 - f);
    const mapW = (match.course && match.course.width) || 0;
    drawStrip(c, strips.sky, camX, 0.06, viewW, layerY(0.06), viewHWorld, mapW);
    drawCelestial(c, match, theme, mood, camX, viewW, camY);
    // Animated light rays (warm gold on bright maps, neon accent/
    // accent2 shafts on dusk maps); 3 polygons, quality-gated.
    if (qualityFactor > 0.55) {
      const t = match.elapsed || 0;
      const rayCols = dusk
        ? [rgba(theme.accent, 0.055), rgba(accent2, 0.05), 'rgba(34,230,255,.04)']
        : ['rgba(255,240,180,.07)', rgba(accent2, 0.045), 'rgba(255,246,200,.055)'];
      for (let i = 0; i < 3; i++) {
        const rx = camX + viewW * (0.18 + i * 0.3) + Math.sin(t * 0.14 + i * 2.1) * 46;
        c.fillStyle = rayCols[i];
        c.beginPath();
        c.moveTo(rx, camY - 10); c.lineTo(rx + 92, camY - 10);
        c.lineTo(rx + 300, camY + viewHWorld); c.lineTo(rx + 130, camY + viewHWorld);
        c.closePath(); c.fill();
      }
    }
    drawStrip(c, strips.far, camX, 0.10, viewW, layerY(0.10), viewHWorld, mapW); // V18 Smash-Tiefe
    drawSkyLife(c, match, theme, mood, camX, viewW, camY);
    drawStrip(c, strips.mid, camX, 0.28, viewW, layerY(0.28), viewHWorld, mapW);
    if (dusk) { // neon haze plane between mid and near skyline
      const haze = c.createLinearGradient(0, camY + viewHWorld * 0.42, 0, camY + viewHWorld);
      haze.addColorStop(0, rgba(accent2, 0));
      haze.addColorStop(1, rgba(accent2, 0.13));
      c.fillStyle = haze;
      c.fillRect(camX - 4, camY + viewHWorld * 0.42, viewW + 8, viewHWorld * 0.58);
    }
    drawStrip(c, strips.near, camX, 0.55, viewW, layerY(0.55), viewHWorld, mapW);
    // V18 3D-Welt: Bodenebene in Perspektive hinter der Gameplay-
    // Ebene (Smash-Darstellung: Welt ist 3D, gespielt wird in 2D).
    // Fluchtlinien + Tiefen-Streifen geben Raum, ohne Lesbarkeit
    // oder Hitboxen zu veraendern.
    {
      const horizon = camY + viewHWorld * BG_HEIGHT_V48.horizon; // V48 schmaler Boden, Kulissen frei
      const floorGrad = c.createLinearGradient(0, horizon, 0, camY + viewHWorld);
      floorGrad.addColorStop(0, rgba(theme.ground, 0.10));
      floorGrad.addColorStop(1, rgba(theme.ground, 0.34));
      c.fillStyle = floorGrad;
      c.fillRect(camX - 4, horizon, viewW + 8, viewHWorld * BG_HEIGHT_V48.floorDepth + 4);
      c.strokeStyle = 'rgba(255,255,255,.10)'; c.lineWidth = 2;
      c.beginPath();
      const vanishX = camX + viewW * 0.62;
      for (let i = -6; i <= 6; i++) {
        c.moveTo(vanishX + i * 26, horizon);
        c.lineTo(vanishX + i * 190, camY + viewHWorld + 4);
      }
      c.stroke();
      c.strokeStyle = 'rgba(0,0,0,.14)';
      c.beginPath();
      for (let i = 1; i <= 4; i++) {
        const yy = horizon + Math.pow(i / 4, 1.7) * viewHWorld * BG_HEIGHT_V48.floorDepth;
        c.moveTo(camX - 4, yy); c.lineTo(camX + viewW + 4, yy);
      }
      c.stroke();
    }
    drawDepthProps3D(c, match, theme, camX, viewW, camY); // V40 3D-Schmuck-Sprites
    drawKulisseLife(c, match, theme, camX, viewW, camY); // V14 lebendige Kulisse
    drawAtmosphereV47(c, match, theme, camX, viewW, camY); // V47 Atmosphaere
    drawLifeV44(c, match, theme, camX, viewW, camY); // V44 Leben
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
    // V15 pixel surface: chunky sparkle dashes + warm/accent reflection
    // streaks wobbling under the surface (quality-gated count).
    const theme15 = themeOf(match);
    const reflCols = ['#ffcd6e', theme15.accent, accent2Of(theme15), '#ffffff'];
    const dashN = Math.round((qualityFactor < 0.6 ? 8 : 16) *
      clampR((x2 - x1) / 420, 0.4, 1.6));
    for (let i = 0; i < dashN; i++) {
      const dx = x1 + 12 + hash01(i + Math.floor(x1 / 48), 515) * Math.max(24, x2 - x1 - 24);
      const dy = topY + 10 + hash01(i, 516) * 64;
      const tw = 0.5 + 0.5 * Math.sin(t * 3.6 + i * 1.9 + dx * 0.02);
      c.fillStyle = rgba(reflCols[i % reflCols.length], 0.18 + tw * 0.42);
      c.fillRect(pxSnap(dx), pxSnap(dy), 12 + tw * 22, 3.6);
    }
    if (qualityFactor > 0.55) {
      for (let i = 0; i < 6; i++) {
        const rx = x1 + (i + 0.5) * ((x2 - x1) / 6) + Math.sin(t * 1.4 + i * 2.4) * 6;
        const col = reflCols[i % reflCols.length];
        for (let seg = 0; seg < 4; seg++) {
          c.fillStyle = rgba(col, 0.42 - seg * 0.09);
          c.fillRect(pxSnap(rx - 8 + seg * 1.6 + Math.sin(t * 2.6 + seg * 1.8 + i) * 4),
            pxSnap(topY + 8 + seg * 15), Math.max(4, 16 - seg * 3), 4.6);
        }
      }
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
    // Pixel cluster texture on the lava surface.
    const lavaN = qualityFactor < 0.6 ? 12 : 26;
    for (let i = 0; i < lavaN; i++) {
      const dx = x1 + 10 + hash01(i + Math.floor(x1 / 48), 545) * Math.max(24, x2 - x1 - 20);
      const dy = topY + 8 + hash01(i, 546) * 62;
      c.fillStyle = i % 3 ? 'rgba(255,220,110,.65)' : 'rgba(90,30,20,.7)';
      const sz = 5 + hash01(i, 547) * 7;
      c.fillRect(pxSnap(dx), pxSnap(dy), sz, sz * 0.7);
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
      // V18 Smash-Perspektive: Oberflaeche als Tiefen-Ebene nach
      // hinten-oben extrudiert (man schaut auf die Stage wie bei
      // Smash, Hintergrund bleibt sichtbar/lesbar).
      {
        const dx = SMASH_CAM.depthX * 0.55, dy = SMASH_CAM.depthY * 0.55; // V48 schmalere Boden-Tiefe
        const topGrad = c.createLinearGradient(0, Math.min(seg.y1, seg.y2) + dy, 0, Math.max(seg.y1, seg.y2));
        topGrad.addColorStop(0, saturate(shade(theme.top, 0.82), 0.2));
        topGrad.addColorStop(1, saturate(theme.top, 0.3, 0.18));
        c.fillStyle = topGrad;
        c.beginPath();
        c.moveTo(x1, seg.y1 - 14); c.lineTo(x2, seg.y2 - 14);
        c.lineTo(x2 + dx, seg.y2 - 14 + dy); c.lineTo(x1 + dx, seg.y1 - 14 + dy);
        c.closePath(); c.fill();
        // Hinterkante + Tiefen-Linien (Perspektiv-Flucht)
        c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x1 + dx, seg.y1 - 14 + dy); c.lineTo(x2 + dx, seg.y2 - 14 + dy);
        c.stroke();
        c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = 2;
        c.beginPath();
        for (let x = Math.ceil(x1 / 96) * 96; x < x2; x += 96) {
          c.moveTo(x, yAt(x) - 14); c.lineTo(x + dx, yAt(x) - 14 + dy);
        }
        c.stroke();
        // Rechte Seitenflaeche dunkler (Volumen)
        c.fillStyle = shade(theme.ground, 0.62);
        c.beginPath();
        c.moveTo(x2, seg.y2 - 14); c.lineTo(x2 + dx, seg.y2 - 14 + dy);
        c.lineTo(x2 + dx, seg.y2 + 60 + dy); c.lineTo(x2, seg.y2 + 60);
        c.closePath(); c.fill();
      }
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
      // V13 painted strata: wavy hand-drawn bands with a light lip
      // above each shadow line (periodic sine, no per-frame allocation).
      for (let row = 0; row < 3; row++) {
        for (const [dy, colr, lw] of [[-3, 'rgba(255,255,255,.10)', 3],
                                      [0, `rgba(0,0,0,${0.12 - row * 0.02})`, 3.4]]) {
          c.strokeStyle = colr; c.lineWidth = lw; c.lineCap = 'round';
          c.beginPath();
          for (let x = x1; x <= x2; x += 42) {
            const yy = yAt(x) + 58 + row * 52 + dy
              + Math.sin(x * 0.021 + row * 2.3) * 4.5;
            if (x === x1) c.moveTo(x, yy); else c.lineTo(x, yy);
          }
          c.stroke();
        }
      }
      c.fillStyle = theme.groundDark;
      for (let x = x1 + 16; x < x2 - 26; x += 92) {
        const y = yAt(x);
        c.globalAlpha = 0.75;
        c.beginPath(); c.roundRect(x, y + 36, 42, 13, 6); c.fill();
        c.beginPath(); c.roundRect(x + 48, y + 66, 42, 13, 6); c.fill();
        c.globalAlpha = 1;
      }
      // V15 pixel cluster texture in the earth body (stones, roots,
      // accent/accent2 mineral glints), count thinned by qualityFactor.
      const clusterPerTile = qualityFactor < 0.6 ? 1 : 2;
      for (let tx = Math.floor(x1 / TILE); tx * TILE < x2; tx++) {
        for (let k = 0; k < clusterPerTile; k++) {
          const sx = tx * TILE + 6 + hash01(tx * 3 + k, 551) * 34;
          if (sx < x1 + 4 || sx > x2 - 6) continue;
          const sy = yAt(sx) + 28 + hash01(tx * 3 + k, 552) * 140;
          const pick = hash01(tx * 3 + k, 553);
          c.fillStyle = pick > 0.82 ? rgba(accent2Of(theme), 0.4)
            : pick > 0.68 ? rgba(theme.accent, 0.34)
            : pick > 0.4 ? 'rgba(255,255,255,.15)' : 'rgba(0,0,0,.19)';
          const sz = 5 + hash01(tx * 3 + k, 554) * 8;
          c.fillRect(pxSnap(sx), pxSnap(sy), sz, sz * 0.72);
          if (pick > 0.68) {
            c.fillStyle = 'rgba(255,255,255,.75)';
            c.fillRect(pxSnap(sx), pxSnap(sy), 2.6, 2.6);
          }
        }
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
      if (theme.deco === 'cybercity') {
        // Wet-ground sheen: glossy band just under the surface line.
        const sheen = c.createLinearGradient(0, Math.min(seg.y1, seg.y2) - 18, 0, Math.min(seg.y1, seg.y2) + 42);
        sheen.addColorStop(0, 'rgba(140,220,255,.20)');
        sheen.addColorStop(0.4, 'rgba(255,46,136,.08)');
        sheen.addColorStop(1, 'rgba(140,220,255,0)');
        c.fillStyle = sheen;
        c.beginPath();
        c.moveTo(x1, seg.y1 - 18); c.lineTo(x2, seg.y2 - 18);
        c.lineTo(x2, seg.y2 + 42); c.lineTo(x1, seg.y1 + 42);
        c.closePath(); c.fill();
      }
      // Surface cap: saturated band, bright highlight, darker under-
      // edge, stepped pixel teeth + accent2 rim light segments.
      c.strokeStyle = saturate(shade(theme.top, 0.7), 0.3); c.lineWidth = 22; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x1, seg.y1 - 2); c.lineTo(x2, seg.y2 - 2); c.stroke();
      c.strokeStyle = saturate(theme.top, 0.34, 0.25); c.lineWidth = 17;
      c.beginPath(); c.moveTo(x1, seg.y1 - 6); c.lineTo(x2, seg.y2 - 6); c.stroke();
      c.strokeStyle = saturate(theme.topLight, 0.3, 0.45); c.lineWidth = 6.5;
      c.beginPath(); c.moveTo(x1, seg.y1 - 13); c.lineTo(x2, seg.y2 - 13); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(x1, seg.y1 - 16.5); c.lineTo(x2, seg.y2 - 16.5); c.stroke();
      const toothStep = qualityFactor < 0.6 ? 48 : 32;
      for (let x = Math.ceil(x1 / toothStep) * toothStep; x < x2; x += toothStep) {
        const y = yAt(x);
        c.fillStyle = hash01(Math.round(x / toothStep), 565) > 0.5
          ? rgba(accent2Of(theme), 0.5) : 'rgba(255,255,255,.4)';
        c.fillRect(pxSnap(x), pxSnap(y - 17), 13, 4);
        c.fillStyle = 'rgba(0,0,0,.22)';
        c.fillRect(pxSnap(x + 8), pxSnap(y + 3), 11, 4.4);
      }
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
        } else if (deco === 'cybercity') {
          // Wet asphalt: neon edge light + puddle with shimmering
          // reflection streaks and rain ripples.
          const neon = Math.floor(x / 68) % 2 ? '#ff2e88' : '#22e6ff';
          c.fillStyle = rgba(neon, 0.75);
          c.fillRect(x - 14, y - 15, 44, 3);
          const px = x + 34, py = y - 6;
          c.fillStyle = 'rgba(16,24,54,.88)';
          c.beginPath(); c.ellipse(px, py, 30, 6.5, 0, 0, TAU); c.fill();
          c.save();
          c.beginPath(); c.ellipse(px, py, 30, 6.5, 0, 0, TAU); c.clip();
          for (let k = 0; k < 4; k++) {
            const wob = Math.sin(t * 6 + x * 0.1 + k * 2.1) * 5;
            c.fillStyle = rgba(k % 2 ? '#22e6ff' : '#ff2e88', 0.5 - k * 0.09);
            c.fillRect(px - 20 + wob, py - 4 + k * 3, 40 - k * 6, 2);
          }
          c.restore();
          const rip = mod(t * 0.9 + hash01(Math.floor(x), 851), 1);
          c.strokeStyle = `rgba(190,230,255,${0.55 * (1 - rip)})`;
          c.lineWidth = 1.6;
          c.beginPath(); c.ellipse(px - 8, py, 3 + rip * 13, 1 + rip * 3.4, 0, 0, TAU); c.stroke();
          const rip2 = mod(t * 0.9 + 0.5 + hash01(Math.floor(x), 852), 1);
          c.strokeStyle = `rgba(190,230,255,${0.45 * (1 - rip2)})`;
          c.beginPath(); c.ellipse(px + 13, py + 1, 2 + rip2 * 9, 0.8 + rip2 * 2.4, 0, 0, TAU); c.stroke();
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
    clouds: ['#ffffff', 0.3], cybercity: ['#7b2ff7', 0.3]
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
      const isItemBox = ITEM_BOX_V49.types.includes(s.type); // V49 einfacher Wuerfel, kein Quader
      if (!isItemBox) {
      // Drop shadow + AO strip under the block (grounds it in the scene).
      c.fillStyle = 'rgba(8,12,28,.20)';
      c.beginPath(); c.roundRect(x + 6, y + h - 4, w, 15, 7); c.fill();
      const ao = c.createLinearGradient(0, y + h, 0, y + h + 26);
      ao.addColorStop(0, 'rgba(0,0,0,.26)');
      ao.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = ao;
      c.fillRect(x + 3, y + h, w - 6, 26);
      // V18 3D-Block: Deckflaeche + Seitenflaeche extrudiert
      {
        const dx = SMASH_CAM.depthX * 0.85, dy = SMASH_CAM.depthY * 0.85; // V43 Block-Tiefe
        c.fillStyle = saturate(shade(theme.top, 0.8), 0.18);
        c.beginPath();
        c.moveTo(x, y); c.lineTo(x + w, y);
        c.lineTo(x + w + dx, y + dy); c.lineTo(x + dx, y + dy);
        c.closePath(); c.fill();
        c.fillStyle = shade(theme.ground, 0.55);
        c.beginPath();
        c.moveTo(x + w, y); c.lineTo(x + w + dx, y + dy);
        c.lineTo(x + w + dx, y + h + dy); c.lineTo(x + w, y + h);
        c.closePath(); c.fill();
      }
      }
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
        // Pixel dither texture on the pedestal stone.
        if (qualityFactor > 0.55) {
          for (let k = 0; k < 10; k++) {
            const dx = x + 9 + hash01(Math.round(x / TILE) * 17 + k, 605) * Math.max(10, w - 18);
            const dy = y + 22 + hash01(Math.round(x / TILE) * 17 + k, 606) * Math.max(16, h - 40);
            c.fillStyle = k % 4 === 0 ? rgba(accent2Of(theme), 0.5)
              : k % 2 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.24)';
            c.fillRect(pxSnap(dx), pxSnap(dy), 5.4, 4.4);
          }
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
        drawImage(c, icon, x + (TILE - iw) / 2, y + (TILE - ih) / 2 + bob, iw, ih); // V49 flaches Icon im Wuerfel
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
      } else if (s.type === 'brick' || s.type === 'destructible' ||
                 s.type === 'breakable' || s.type === 'broken') {
        // V9 fragile destructible block: crumbly pixel art with chipped
        // corners, crack stages (brick / brickCrack1 / brickCrack2 from
        // s.crack / s.hp, see brickStage), a nervous wobble while it
        // bounces, crumbs trickling off the bottom edge and a dust halo.
        const stage = s.type === 'broken' ? 2 : brickStage(s);
        const frame = stage === 2 ? 'brickCrack2' : stage === 1 ? 'brickCrack1' : 'brick';
        const img = tileImg(theme, frame);
        const wob = s.bounceT > 0 ? Math.sin(t * 64 + x * 0.7) * 0.045 * (s.bounceT / 0.3) : 0;
        const shakeX = s.bounceT > 0 ? Math.sin(t * 78 + x) * 1.7 * (s.bounceT / 0.3) : 0;
        // Dust halo at the foot (breathes gently, stronger when cracked).
        c.fillStyle = `rgba(232,195,154,${0.10 + stage * 0.05 + Math.sin(t * 2.4 + x * 0.05) * 0.03})`;
        c.beginPath(); c.ellipse(x + TILE / 2, y + TILE + 3, TILE * 0.52, 6.5, 0, 0, TAU); c.fill();
        c.save();
        c.translate(x + TILE / 2 + shakeX, y + TILE / 2);
        c.rotate(wob);
        if (s.type === 'broken') c.globalAlpha = 0.55;
        drawImage(c, img, -TILE / 2, -TILE / 2, TILE, TILE);
        c.restore();
        if (stage > 0) { // extra dark crack veins + pale dust in the cracks
          c.strokeStyle = 'rgba(42,26,18,.75)';
          c.lineWidth = 1.9; c.lineCap = 'round';
          c.beginPath();
          c.moveTo(x + 9, y + 3); c.lineTo(x + 17, y + 14); c.lineTo(x + 13, y + 25);
          if (stage === 2) { c.lineTo(x + 22, y + 37); c.lineTo(x + 18, y + TILE - 3); }
          c.moveTo(x + 35, y + 6); c.lineTo(x + 29, y + 17);
          if (stage === 2) { c.lineTo(x + 37, y + 29); c.lineTo(x + 33, y + TILE - 5); }
          c.stroke();
          c.fillStyle = 'rgba(255,233,201,.5)';
          for (let k = 0; k < 5; k++) {
            const dx = x + 7 + hash01(Math.floor(x / TILE) * 7 + k, 711) * (TILE - 14);
            const dy = y + 6 + hash01(Math.floor(x / TILE) * 7 + k, 712) * (TILE - 12);
            c.fillRect(dx, dy, 2.6, 2.6);
          }
        }
        // Crumbs trickling off the bottom edge (deterministic loop).
        const crumbN = 2 + stage * 2;
        for (let k = 0; k < crumbN; k++) {
          const seedI = Math.floor(x / TILE) * 13 + k;
          const ph = mod(t * (0.32 + hash01(seedI, 721) * 0.25) + hash01(seedI, 722), 1);
          const cx = x + 6 + hash01(seedI, 723) * (TILE - 12);
          const cy = y + TILE - 2 + ph * 26;
          const sz = 2.2 + hash01(seedI, 724) * 3.2;
          c.globalAlpha = (1 - ph) * (0.4 + stage * 0.25);
          c.fillStyle = k % 2 ? '#c98d5a' : '#e8c39a';
          c.save();
          c.translate(cx, cy);
          c.rotate(ph * 5 + k * 1.7);
          c.fillRect(-sz / 2, -sz / 2, sz, sz * 0.78);
          c.restore();
        }
        c.globalAlpha = 1;
        c.fillStyle = 'rgba(255,255,255,.26)';
        c.fillRect(x + 3, y + 2, TILE - 8, 3);
        c.fillStyle = 'rgba(0,0,0,.28)';
        c.fillRect(x + 3, y + TILE - 5, TILE - 8, 3);
        // Corner rivet clusters (pixel bevel read).
        c.fillStyle = 'rgba(255,255,255,.5)';
        c.fillRect(x + 4, y + 4, 4.4, 4.4);
        c.fillStyle = 'rgba(0,0,0,.4)';
        c.fillRect(x + TILE - 8.4, y + TILE - 8.4, 4.4, 4.4);
      } else {
        // Used / unknown type fallback.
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
      // V18 Plattform mit Tiefe: Deckflaeche nach hinten-oben,
      // Seitenflaeche rechts dunkler (Smash-Stage-Volumen).
      {
        const dx = SMASH_CAM.depthX * 0.7, dy = SMASH_CAM.depthY * 0.7;
        c.fillStyle = saturate(shade(theme.top, 0.85), 0.22);
        c.beginPath();
        c.moveTo(x, p.y); c.lineTo(x + p.w, p.y);
        c.lineTo(x + p.w + dx, p.y + dy); c.lineTo(x + dx, p.y + dy);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x + dx, p.y + dy); c.lineTo(x + p.w + dx, p.y + dy); c.stroke();
        c.fillStyle = shade(theme.ground, 0.6);
        c.beginPath();
        c.moveTo(x + p.w, p.y); c.lineTo(x + p.w + dx, p.y + dy);
        c.lineTo(x + p.w + dx, p.y + TILE / 2 + dy); c.lineTo(x + p.w, p.y + TILE / 2);
        c.closePath(); c.fill();
      }
      const img = tileImg(theme, 'platform');
      for (let i = 0; i < p.w / TILE; i++) drawImage(c, img, x + i * TILE, p.y, TILE, TILE / 2);
      c.fillStyle = 'rgba(255,255,255,.42)';
      c.fillRect(x + 2, p.y + 2, p.w - 4, 3.2);
      c.fillStyle = 'rgba(0,0,0,.3)';
      c.fillRect(x + 2, p.y + TILE / 2 - 4.4, p.w - 4, 3.2);
      // Pixel moss/mineral clusters along the platform top edge.
      if (qualityFactor > 0.55) {
        for (let hx = x + 14; hx < x + p.w - 10; hx += 44) {
          const pick = hash01(Math.round(hx / 34), 595);
          c.fillStyle = pick > 0.78 ? rgba(accent2Of(theme), 0.65)
            : pick > 0.45 ? saturate(theme.top, 0.35) : 'rgba(255,255,255,.4)';
          c.fillRect(pxSnap(hx), pxSnap(p.y - 2), 9 + pick * 8, 4.6);
        }
      }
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
    const bob = Math.sin(t * 3.2 + phase) * 5;
    const charId = match.players?.[0]?.character;
    const coll = (typeof COLLECTION_SPRITES !== 'undefined' && COLLECTION_SPRITES[charId]) || null;
    drawGlow(c, x, y + bob, size * 1.05, coll?.color || '#45d2ff', 0.62);
    addLight(x, y + bob, size * 3.6, 0.95);
    // V15: character-own collection sprite (baked, 2-frame flicker)
    // instead of the generic flame + emoji icon.
    if (coll && COLLECTION_V15[charId]) {
      drawCollectionSprite(c, charId, x, y + bob * 0.4, size * 1.22, t + phase);
    } else {
      const frame = sprites.flame[Math.floor(t * 9 + phase) % sprites.flame.length];
      drawPixel3D(c, frame, x - size / 2, y - size / 2 + bob, size, size * 1.08, size * 0.16);
    }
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
    // V13.2: Tod-Animation statt Verschwinden (Squash + Flip + Fade).
    const deathFrac = state === 'dead' ? clampR((e.deathTimer || 0) / 0.45, 0, 1) : 1;
    if (state === 'dead' && deathFrac <= 0) return;
    if (e.type === 'plant' && (e.exposed != null ? e.exposed <= 0.02 : state === 'hidden')) return;
    const ew = e.w || 42, eh = e.h || 42;
    const cx = e.x + offset + ew / 2;
    if (cx < camX - 130 || cx > camX + viewW + 130) return;
    const cyberCity = match.course && match.course.id === 'cybercity';
    const baseImg = sprites.enemies[enemyFrame(e, t)] || sprites.enemies.walkerA;
    const img = cyberCity ? tinted(baseImg, '#7b2ff7', 0.28) : baseImg;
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
    let h = Math.max(54, eh * 1.46); // V13 painted, a touch larger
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
    c.translate(cx, anchorY + bobY - (state === 'dead' ? (1 - deathFrac) * 26 : 0));
    c.rotate(rot + (state === 'dead' ? (1 - deathFrac) * Math.PI * 0.9 : 0));
    if (state === 'dead') c.globalAlpha = alpha * deathFrac;
    c.scale((dir < 0 ? -1 : 1) * (2 - squashY) * (state === 'dead' ? 0.6 + deathFrac * 0.4 : 1),
      squashY * (state === 'dead' ? 0.45 + deathFrac * 0.55 : 1));
    c.imageSmoothingEnabled = false; // V15 crisp cluster enemy
    drawPixel3D(c, img, -w / 2, -h, w, h, Math.min(11, w * 0.16));
    c.restore();
    // Pixel dust puffs / wisps (animation accent, quality-gated).
    if (qualityFactor > 0.55 && state !== 'dead') {
      const moving = Math.abs(e.vx || 0) > 24 || e.type === 'ghost' || e.type === 'flyer';
      if (moving) {
        for (let k = 0; k < 3; k++) {
          const ph = mod(t * 2.2 + at * 0.7 + k / 3, 1);
          const dx = cx - dir * (w * 0.4 + ph * 26);
          const dy = (groundAnchored ? e.y + eh - 4 - ph * 14 : e.y + eh * 0.7 + ph * 20);
          c.fillStyle = e.type === 'ghost' || e.type === 'flyer'
            ? `rgba(190,230,255,${0.4 * (1 - ph)})` : `rgba(255,240,214,${0.42 * (1 - ph)})`;
          const sz = 4.6 + ph * 6;
          c.fillRect(pxSnap(dx), pxSnap(dy), sz, sz * 0.75);
        }
      }
    }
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
  function drawClimbables(c, match, offset, camX, viewW, theme = null) {
    const cyber = (theme || themeOf(match)).deco === 'cybercity';
    const t = match.elapsed || 0;
    for (const v of (match.course && match.course.climbables) || []) {
      if (v.type && v.type !== 'vine') continue;
      const top = v.topY != null ? v.topY : (v.y || 0);
      const bottom = v.bottomY != null ? v.bottomY : top + (v.h || 192);
      const cx = (v.w ? v.x + v.w / 2 : v.x) + offset;
      if (cx < camX - 90 || cx > camX + viewW + 90) continue;
      const len = Math.max(24, bottom - top);
      if (cyber) {
        // Feuerleiter: steel rails + rungs + neon edge light.
        c.strokeStyle = '#3a4470'; c.lineWidth = 6; c.lineCap = 'round';
        for (const dx of [-15, 15]) {
          c.beginPath(); c.moveTo(cx + dx, top - 8); c.lineTo(cx + dx, bottom); c.stroke();
        }
        c.strokeStyle = '#22e6ff'; c.lineWidth = 2.2;
        c.beginPath(); c.moveTo(cx - 19, top - 8); c.lineTo(cx - 19, bottom); c.stroke();
        c.strokeStyle = '#ff2e88';
        c.beginPath(); c.moveTo(cx + 19, top - 8); c.lineTo(cx + 19, bottom); c.stroke();
        c.strokeStyle = '#8fa3c8'; c.lineWidth = 4.4;
        for (let yy = top + 12; yy < bottom; yy += 26) {
          c.beginPath(); c.moveTo(cx - 15, yy); c.lineTo(cx + 15, yy); c.stroke();
        }
        c.fillStyle = '#ffe45e';
        c.beginPath(); c.arc(cx - 15, top - 12, 3.6, 0, TAU); c.arc(cx + 15, top - 12, 3.6, 0, TAU); c.fill();
        addLight(cx, (top + bottom) / 2, 120, 0.4);
        continue;
      }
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
      // Braided rope — in Cybercity a glowing neon cable instead.
      const strands = cyber
        ? [['#1b1738', 8, null, 0], ['#22e6ff', 3.4, [14, 10], -t * 60], ['#ff2e88', 2.2, [14, 10], -t * 60 + 12]]
        : [['#7a4a21', 8, null, 0], ['#c98d4e', 5, [9, 7], 0], ['#e8bd85', 2.6, [9, 7], 8]];
      for (const [col, lw, dash, dashOff] of strands) {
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
      c.strokeStyle = cyber ? '#22e6ff' : '#c98d4e'; c.lineWidth = 5;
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
      drawPixel3D(c, sprites.items.coin, cx - w / 2, coin.y - 17 + bob, w, 34, 6);
      c.fillStyle = 'rgba(255,255,255,.85)';
      c.fillRect(pxSnap(cx - w * 0.26), pxSnap(coin.y - 11 + bob), 4.4, 6.4);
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
      c.imageSmoothingEnabled = true;
      drawPixel3D(c, icon, -23, -23, 46, 46, 8);
      c.restore();
      if (Math.sin(t * 6.4 + (power.pulse || 0) * 9) > 0.72) {
        sparkle(c, ix + 20, iy - 18, 4.6, '#ffffff', 0.95);
      }
      // Orbiting pixel sparkle clusters in glow colour + white.
      if (qualityFactor > 0.55) {
        for (let k = 0; k < 4; k++) {
          const a = t * 2.8 + (power.pulse || 0) * 6 + k * TAU / 4;
          c.fillStyle = k % 2 ? '#ffffff' : glowCol;
          const sz = 4 + Math.sin(t * 7 + k * 2) * 1.4;
          c.fillRect(pxSnap(ix + Math.cos(a) * 31 - sz / 2),
            pxSnap(iy + Math.sin(a) * 17 - sz / 2), sz, sz);
        }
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
      c.imageSmoothingEnabled = true;
      const gd=(gameModule.GRENADE_HIT_RADIUS_V51||15)*2; c.drawImage(sprites.items.grenadeBall, -gd/2, -gd/2, gd, gd); // V51 Durchmesser=Hitbox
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
      const hitR=gameModule.projectileHitRadius?gameModule.projectileHitRadius(pr.type):16;
      if (pr.type === 'frost' || pr.kind === 'frost') {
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
        c.imageSmoothingEnabled = true;
        c.drawImage(sprites.items.frost, -hitR, -hitR, hitR*2, hitR*2); // V51 Durchmesser=Hitbox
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
        c.imageSmoothingEnabled = true;
        c.drawImage(sprites.items[pr.type] || sprites.items.shuriken, -hitR, -hitR, hitR*2, hitR*2); // V51 Durchmesser=Hitbox
        c.restore();
      }
    }
    for (const chain of match.chains || []) {
      // V12.6 Morgenstern-Kette: gold/purple portals open at Leon, a heavy
      // link chain shoots out and the spiked ball head wraps the target.
      const cx=chain.x+offset; if(cx<camX-260||cx>camX+viewW+260)continue;
      const age=(chain.maxLife||0.7)-(chain.life||0);
      const shoot=Math.min(1,age/0.16); // chain shoots out fast
      const fromX=(chain.fromX!=null?chain.fromX:chain.x-(chain.facing||1)*216)+offset;
      const fromY=chain.fromY!=null?chain.fromY:chain.y;
      const headX=fromX+(cx-fromX)*shoot, headY=fromY+(chain.y-fromY)*shoot;
      // Portals at Leon (gold + purple, opening scale) and at the target.
      for(const [px,py,col,sc] of [[fromX,fromY,'#ffd83d',1],[fromX,fromY,'#b388ff',0.72],[cx,chain.y,'#b388ff',0.8]]){
        const open=Math.min(1,age/0.12)*sc;
        drawGlow(c,px,py,52*open,col,0.85);
        c.save();c.strokeStyle=col;c.lineWidth=5;
        c.beginPath();c.ellipse(px,py,17*open,30*open,t*5,0,TAU);c.stroke();
        c.strokeStyle='rgba(255,255,255,.9)';c.lineWidth=2.4;
        c.beginPath();c.ellipse(px,py,10*open,20*open,-t*7,0,TAU);c.stroke();
        c.restore();
      }
      // Heavy chain links from portal to the morningstar head (sagging).
      const dist=Math.hypot(headX-fromX,headY-fromY);
      const links=Math.max(2,Math.floor(dist/17));
      for(let i=0;i<=links;i++){
        const f=i/links;
        const lx=fromX+(headX-fromX)*f;
        const ly=fromY+(headY-fromY)*f+Math.sin(f*Math.PI)*16*(1-shoot*0.4);
        c.save();c.translate(lx,ly);c.rotate(Math.atan2(headY-fromY,headX-fromX)+(i%2?Math.PI/2:0));
        c.strokeStyle=i%2?'#8f9bb3':'#c9d4e8';c.lineWidth=4.2;
        c.beginPath();c.ellipse(0,0,8.5,5.2,0,0,TAU);c.stroke();
        c.strokeStyle='rgba(255,216,61,.75)';c.lineWidth=1.6;
        c.beginPath();c.ellipse(0,0,8.5,5.2,0,Math.PI*0.15,Math.PI*0.85);c.stroke();
        c.restore();
      }
      // Spiked morningstar ball head.
      drawGlow(c,headX,headY,46,'#b388ff',0.8);
      c.save();c.translate(headX,headY);c.rotate(t*9*(chain.facing||1));
      c.fillStyle='#3a4358';
      for(let i=0;i<8;i++){const a=i/8*TAU;
        c.beginPath();
        c.moveTo(Math.cos(a-0.16)*13,Math.sin(a-0.16)*13);
        c.lineTo(Math.cos(a)*27,Math.sin(a)*27);
        c.lineTo(Math.cos(a+0.16)*13,Math.sin(a+0.16)*13);
        c.closePath();c.fill();}
      c.beginPath();c.arc(0,0,16,0,TAU);c.fill();
      c.fillStyle='#5d6b8a';c.beginPath();c.arc(-4,-4,9,0,TAU);c.fill();
      c.fillStyle='#ffd83d';c.beginPath();c.arc(0,0,4.5,0,TAU);c.fill();
      c.restore();
      // Wrapped coils around the stunned target.
      if(chain.hit&&shoot>=1){
        for(let i=0;i<3;i++){
          c.save();c.strokeStyle=i%2?'#8f9bb3':'#ffd83d';c.lineWidth=4.6;
          c.beginPath();
          c.ellipse(cx,chain.y-26+i*26,34,13,Math.sin(t*6+i)*0.14,0,TAU);c.stroke();
          c.restore();
        }
      }
      addLight(headX,headY,150,0.8);
    }
    for (const nuke of match.nukes || []) {
      const cx=nuke.x+offset; if(cx<camX-160||cx>camX+viewW+160)continue;
      drawGlow(c,cx,nuke.y,90,'#ff7a00',0.85);
      c.save();c.strokeStyle='rgba(255,122,0,.38)';c.lineWidth=3;c.setLineDash([12,10]);c.beginPath();c.arc(cx,nuke.y,gameModule.NUKE_BLAST_RADIUS_V51||216,0,TAU);c.stroke();c.restore(); // V51 Gefahrenradius=Hitbox
      c.save();c.translate(cx,nuke.y);c.rotate(nuke.rot||0);
      c.fillStyle='#e8edf5';c.fillRect(-42,-13,72,26);
      c.fillStyle='#ff7a00';c.beginPath();c.moveTo(30,-13);c.lineTo(58,0);c.lineTo(30,13);c.closePath();c.fill();
      c.fillStyle='#26324a';c.fillRect(-48,-24,18,12);c.fillRect(-48,12,18,12);
      c.fillStyle='#ff4757';c.font='900 13px system-ui';c.textAlign='center';c.fillText(Math.ceil(nuke.fuse),-4,5);
      c.restore(); addLight(cx,nuke.y,180,0.9);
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
      c.imageSmoothingEnabled = true;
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

  const poseStates = [createPoseState(), createPoseState(), createPoseState(), createPoseState()];
  // V17 Umdreh-Animation: Facing-Wechsel -> Seite -> Ruecken -> Seite -> Front
  const turnStates = [{}, {}, {}, {}];
  function drawPlayer(c, match, p, offset) {
    const t = match.elapsed || 0;
    const x = p.x + offset;
    const cx = x + p.w / 2;
    const form = p.form || (p.fire ? 'fire' : 'small');
    if (use3D && collect3d && c === ctx) {
      // V19: 3D-Modell statt Sprite, kein Schatten, kein Background.
      const base3 = sprites[p.character] ? p.character : 'astronaut';
      const poseP3 = { ...p, winPose: (match.state === 'roundEnd' && match.roundWinner === p) ||
        (match.state === 'matchEnd' && match.matchWinner === p) };
      const pose3 = stepPose(poseStates[p.index || 0] || poseStates[0], poseP3, t);
      const combat3 = combatStateFor(poseP3, t, poseP3.winPose);
      let anim = pose3.pose, phase = 0;
      if ((p.dodgeTimer || 0) > 0) { anim = 'dodge'; phase = 1 - p.dodgeTimer / 0.18; }
      else if (combat3) {
        phase = combat3.phase || 0;
        const cp = combat3.pose;
        anim = cp === 'special' ? (p.attackVisual?.kind==='heavyNeutral'?'heavyNeutral':p.attackVisual?.kind==='heavySide'?'heavySide':'heavy') : cp === 'up' ? ((p.attackVisual?.kind||'').startsWith('heavy')?'heavyUp':'quickUp') : cp === 'down' ? ((p.attackVisual?.kind||'').startsWith('heavy')?'heavyDown':'quickDown')
          : cp.startsWith('punch') ? 'quick' : cp === 'hurt' ? 'hit' : cp === 'parry' ? 'shield' : cp;
        if (p.attackVisual?.kind === 'quickBack') anim = 'quickBack';
      } else if (anim === 'walk') anim = 'run';
      else if (anim === 'apex' || anim === 'spin') anim = 'jump';
      else if (anim === 'sneak') anim = 'crouch';
      else if (anim === 'poundHover') anim = 'pound';
      else if (!['idle','run','jump','fall','crouch','climb','swim','pound','win'].includes(anim)) anim = 'idle';
      const m = c.getTransform ? c.getTransform() : {a:1,b:0,c:0,d:1,e:0,f:0};
      const feetY = p.y + p.h;
      const sx = m.a * cx + m.c * feetY + m.e, sy = m.b * cx + m.d * feetY + m.f;
      const sc = Math.hypot(m.a, m.b) || 1;
      const formSize3 = (configModule.FORM_SIZE || {})[form];
      const hh = (formSize3 ? formSize3.h : p.h) * 1.52 * sc;
      let alpha3 = isPlayerAlive(p) ? 1 : 0.45;
      if (p.invulnTimer > 0 && Math.floor(t * 16) % 2 === 0) alpha3 = 0.45;
      if (p.smokeTimer > 0) alpha3 = Math.min(alpha3, 0.42);
      items3d.push({ id: base3, x: sx, y: sy, h: hh, flip: (p.facing || 1) < 0,
        orbit: photoCam ? { yaw: photoCam.yaw||0, pitch: photoCam.pitch||0, roll: photoCam.roll||0 } : null, // V67
        rot: Math.atan2(m.b, m.a), t, alpha: alpha3,
        tint: (p.hitFlashTimer || 0) > 0 ? [1, .35, .3] : [1,1,1],
        state: { anim, phase, speed: Math.abs(p.vx || 0),
          form: base3 === 'eduard' ? Math.max(p.eduardForm || 0, p.eduardStage || 0) : 0,
          lean: clampR((p.vx || 0) * 0.00035 * (p.facing || 1), -.16, .16) } });
      // V52: kein Overlay-Arm, der Modell-Arm im Rig schlaegt zu.
      addLight(cx, p.y + p.h / 2, 255, 0.92);
      if ((p.shieldTimer || 0) > 0 || (p.blockHeld || 0) > 0.18) {
        c.save(); c.strokeStyle = 'rgba(150,220,255,.9)'; c.lineWidth = 3;
        c.beginPath(); c.ellipse(cx, p.y + p.h / 2, 46, 58, 0, 0, TAU); c.stroke(); c.restore();
      }
      return;
    }
    const ty = terrainHeightAt(match.course, center(p).x);
    if (ty !== Infinity && ty - (p.y + p.h) < 360) {
      const scale = clampR(1 - (ty - (p.y + p.h)) / 430, 0.32, 1);
      softShadow(c, cx, ty + 5, (form === 'mega' ? 40 : 26) * scale, 0.3 * scale + 0.04);
    }
    addLight(cx, p.y + p.h / 2, form === 'mega' ? 330 : 255, 0.92);
    // V9 fix: use the chosen hero directly (all 13 incl. cyberpunk).
    // The old astronaut/ninja-only fallback made P1 always look like
    // Sprite Bro Eins when another hero was picked.
    const base = sprites[p.character] ? p.character : 'astronaut';
    const eduardFormStage = base === 'eduard'
      ? Math.max(p.eduardForm || 0, (p.eduardCharge || 0) > 0 ? (p.eduardStage || 0) : 0) : 0;
    const set = sprites[(form === 'fire' || p.fire) ? base + 'Fire'
      : eduardFormStage > 0 ? 'eduardForm' + eduardFormStage : base] || sprites.astronaut;
    // V9 pose state machine: hold/hysteresis/apex/blend, speed-coupled
    // frames, smoothed squash/lean/bob for every hero + situation.
    const poseP = { ...p,
      winPose: (match.state === 'roundEnd' && match.roundWinner === p) ||
               (match.state === 'matchEnd' && match.matchWinner === p) };
    const pose = stepPose(poseStates[p.index || 0] || poseStates[0], poseP, t);
    const animName = pose.pose;
    let img = set[pose.frame] || set.idle;
    let blendImg = pose.blendFrom && set[pose.blendFrom] ? set[pose.blendFrom] : null;
    const v16 = v16Sprite(base);
    if (v16) { img = v16; blendImg = null; } // V16 realistischer Sprite
    const rig = rigSheet(base); // V17: geriggtes Ganzkoerper-Sheet
    if (p.slowTimer > 0 && !v16) img = tinted(img, '#7dd7ff', 0.42); // frost tint
    if (!isPlayerAlive(p)) img = tinted(img, '#8a8f98', 0.68); // V11 eliminated: grey spectator
    let alpha = isPlayerAlive(p) ? 1 : 0.45;
    if (p.invulnTimer > 0 && Math.floor(t * 16) % 2 === 0) alpha = 0.45;
    // Spawn protection (defensive: fields may not exist yet): blink
    // dip + dashed shield ring below, never fully invisible.
    const spawnProtect = spawnProtectionState(p, t);
    if (spawnProtect.active && isPlayerAlive(p)) alpha = Math.min(alpha, spawnProtect.alpha);
    if (p.smokeTimer > 0) alpha = Math.min(alpha, 0.42); // smoke transparency
    c.globalAlpha = alpha;
    // Sprite a little larger than the hitbox, anchored at the feet.
    // Mini gets a readability boost, Mega a touch of extra presence.
    const boost = form === 'mini' ? 1.52 : form === 'mega' ? 1.4 : (img._v16 ? 1.52 : 1.34); // V16: realistische Proportionen, groesser
    // V15 ducken ohne Schrumpfen: sprite always at standing height,
    // anchored at the feet; the crouch/sneak frames themselves put
    // head+torso lower and the articulated legs bend (combat overlay).
    const formSize = (configModule.FORM_SIZE || {})[form];
    const h = (formSize ? formSize.h : p.h) * boost;
    const w = h * (img.width / img.height);
    let squashX = (1 + (p.squash || 0) * 0.55) * pose.squashX; // let: Eduard pump/form widening
    const squashY = (1 - (p.squash || 0) * 0.45) * pose.squashY;
    const facing = p.facing || 1;
    const moving = animName === 'walk' || animName === 'run';
    let bobY = pose.bobY, swayX = 0, extraLean = pose.lean;
    if (base === 'mori' && p.crouching) extraLean = facing * 0.05; // ueber den Tisch, Stuhl bleibt
    if (p.eliminated && base !== 'mori') extraLean = -facing * 1.12; // K.O.: umfallen
    if (p.eliminated && base === 'mori') extraLean = facing * 0.14; // K.O.: auf den Tisch sacken
    if (base === 'astronaut' && moving && p.grounded) {
      // Jetpack hopping: springy little bounds instead of a normal run.
      bobY = -Math.abs(Math.sin(t * (animName === 'run' ? 12.5 : 9) + p.index * 2)) * (animName === 'run' ? 8 : 5);
      extraLean = Math.sin(t * (animName === 'run' ? 12.5 : 9) + p.index * 2) * 0.045 * facing;
    } else if (base === 'ninja' && moving && p.grounded) {
      // Crouched glide: low, smooth, leaning into the run.
      bobY = 2.5 + Math.sin(t * 7 + p.index * 2) * 1.4;
      extraLean = facing * 0.13;
    } else if (base === 'mori' && p.grounded && Math.abs(p.vx || 0) > 20) {
      // V12.5: Mori rolls everywhere on his chair at his desk — caster
      // rumble bob + chair tilt into acceleration, desk wobbles along.
      bobY = -Math.abs(Math.sin(t * 17 + p.index * 2)) * 1.6;
      extraLean = Math.max(-0.09, Math.min(0.09, (p.vx || 0) * 0.00016))
        + Math.sin(t * 13 + p.index) * 0.012;
    } else if (base === 'mori' && !p.grounded) {
      // Desk + chair fly with him: gentle tilt by vertical speed.
      extraLean = Math.max(-0.12, Math.min(0.12, (p.vy || 0) * 0.00012)) * facing;
    } else if (base === 'leon' && moving && p.grounded) {
      bobY = -Math.abs(Math.sin(t * 8.5 + p.index * 2)) * 3.2; // robe glide
      extraLean = Math.sin(t * 8.5 + p.index * 2) * 0.03 * facing;
    } else if (animName === 'climb') {
      swayX = Math.sin(t * 6.2 + p.index * 2) * (base === 'ninja' ? 4.5 : 2.6);
      bobY = Math.abs(Math.sin(t * 6.2 + p.index * 2)) * -3;
    } else if (animName === 'drink') {
      bobY += Math.sin(t * 9) * 1.6; // happy gulp bounce
    }
    // Ninja shadow/smoke trail (behind the sprite).
    if (base === 'ninja' && (moving || animName === 'jump' || animName === 'fall' || animName === 'skid' || animName === 'wall' || animName === 'climb')) {
      const ghost = img._v16 ? img : tinted(img, '#141a30', 0.82);
      for (let i = 3; i >= 1; i--) {
        c.save();
        c.globalAlpha = alpha * (0.2 - i * 0.045);
        c.translate(cx - facing * i * 15 - (p.vx || 0) * 0.012 * i, p.y + p.h + bobY + i * 1.6);
        c.scale(facing * squashX, squashY);
        c.imageSmoothingEnabled = true;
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
    // Nova (cyberpunk) neon afterimages: pink/cyan glitch ghosts.
    if (base === 'cyberpunk' && (moving || animName === 'jump' || animName === 'fall' || animName === 'skid' || animName === 'wall' || animName === 'climb')) {
      const ghosts = img._v16 ? [img, img] : [tinted(img, '#ff2e88', 0.55), tinted(img, '#22e6ff', 0.55)];
      for (let i = 2; i >= 1; i--) {
        c.save();
        c.globalAlpha = alpha * (0.30 - i * 0.09);
        const glitch = Math.sin(t * 31 + i * 4.7) > 0.72 ? 3.5 : 0;
        c.translate(cx - facing * i * 16 - (p.vx || 0) * 0.014 * i + glitch, p.y + p.h + bobY);
        c.scale(facing * squashX, squashY);
        c.imageSmoothingEnabled = true;
        c.drawImage(ghosts[i - 1], -w / 2, -h, w, h);
        c.restore();
      }
      drawGlow(c, cx, p.y + p.h - h * 0.45, h * 0.52, '#ff2e88', 0.20);
      addLight(cx, p.y + p.h - h * 0.45, 150, 0.5);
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
    if(base==='eduard'&&(p.groundPounding||p.poundHover>0)) squashX*=1.35;
    if(base==='eduard'){
      const stage=eduardFormStage;
      if(stage>0) squashX*=1+stage*0.07; // bigger muscles per form
      if(stage>0||(p.eduardCharge||0)>0){
        const cols=['#ffe45e','#ffd83d','#ffb703','#ff7a00'];
        const col=cols[Math.min(3,stage)];
        const flick=0.85+Math.sin(t*23+p.index*3)*0.15;
        // Aura flames rising around the body (taller per stage).
        drawGlow(c,cx,p.y+p.h-h*0.5,h*(0.7+stage*0.28)*flick,col,0.6);
        c.save();
        for(let i=0;i<6+stage*4;i++){
          const ph=mod(t*(1.6+stage*0.5)+i/(6+stage*4)+p.index*0.37,1);
          const fx=cx+Math.sin(i*2.4+t*9)*w*(0.55+stage*0.1);
          const fy=p.y+p.h-ph*h*(1.05+stage*0.35);
          c.globalAlpha=alpha*(1-ph)*0.85;
          c.fillStyle=i%3===0?'#fff3b0':col;
          c.beginPath();
          c.moveTo(fx-7-stage*2,fy);
          c.quadraticCurveTo(fx,fy-h*(0.22+stage*0.07),fx+7+stage*2,fy);
          c.quadraticCurveTo(fx,fy+8,fx-7-stage*2,fy);
          c.fill();
        }
        c.restore(); c.globalAlpha=alpha;
        if(stage>=3){ // aura pillar + screen-shake feel via light
          c.save();
          const grad=c.createLinearGradient(0,p.y-h*1.5,0,p.y+p.h);
          grad.addColorStop(0,'rgba(255,216,61,0)');
          grad.addColorStop(1,'rgba(255,150,0,.38)');
          c.fillStyle=grad;
          c.fillRect(cx-w*0.85,p.y-h*1.5,w*1.7,h*1.5+p.h);
          c.restore();
        }
        if(stage>=2){ // lightning arcs + floating rocks, ground cracks
          c.save();c.strokeStyle='#bfeaff';c.lineWidth=2.4;
          for(let i=0;i<3+stage;i++){
            const a=t*11+i*2.1+p.index;
            let lx=cx+Math.cos(a)*w*0.75, ly=p.y+p.h-h*0.5+Math.sin(a)*h*0.55;
            c.beginPath();c.moveTo(lx,ly);
            for(let k=0;k<3;k++){lx+=(Math.sin(a*3+k*7)*22);ly-=16+stage*5;c.lineTo(lx,ly);}
            c.stroke();
          }
          c.fillStyle='#5d4a38';
          for(let i=0;i<4+stage*2;i++){
            const ph=mod(t*0.7+i/7+p.index*0.23,1);
            const rx=cx+Math.sin(i*3.7)*w*1.05, ry=p.y+p.h-ph*h*0.55;
            c.save();c.translate(rx,ry);c.rotate(t*2+i);
            c.fillRect(-4,-3,8,6);c.restore();
          }
          if(p.grounded){c.strokeStyle='rgba(30,20,14,.8)';c.lineWidth=2.4;
            for(let i=-2;i<=2;i++){if(!i)continue;c.beginPath();
              c.moveTo(cx+i*8,p.y+p.h+2);
              c.lineTo(cx+i*(26+stage*9),p.y+p.h+5+Math.abs(i)*2);c.stroke();}}
          c.restore();c.globalAlpha=alpha;
        }
        // Spiky golden hair above the sprite head (longer per stage),
        // glowing eyes, glowing briefs + gold chain at max form.
        const headY=p.y+p.h-h+bobY+h*0.10+(p.crouching?h*0.22:0); // crouch frame: head lower
        c.save();
        const spikes=5+stage*2, hairLen=h*(0.16+stage*0.11);
        for(let i=0;i<spikes;i++){
          const f=spikes===1?0.5:i/(spikes-1);
          const hx=cx+(f-0.5)*w*0.78;
          const lean=(f-0.5)*(14+stage*10)+Math.sin(t*17+i*2.2)*2.4;
          c.fillStyle=i%2?'#ffd83d':'#ffe98a';
          c.beginPath();
          c.moveTo(hx-w*0.11,headY+h*0.06);
          c.lineTo(hx+lean,headY-hairLen*(0.75+0.45*Math.sin(f*Math.PI)));
          c.lineTo(hx+w*0.11,headY+h*0.06);
          c.closePath();c.fill();
        }
        drawGlow(c,cx,headY+h*0.10,h*0.30,'#ffe45e',0.75); // glowing eyes
        if(stage>=3){
          drawGlow(c,cx,p.y+p.h-h*0.30,h*0.34,'#ff4757',0.8); // briefs glow
          drawGlow(c,cx,p.y+p.h-h*0.58,h*0.30,'#ffd83d',0.85); // chain glow
        }
        c.restore();c.globalAlpha=alpha;
        addLight(cx,p.y+p.h-h*0.5,190+stage*70,0.9);
        // Form label + remaining time bar above the head.
        if((p.eduardForm||0)>0){
          c.save();c.textAlign='center';
          c.font='900 14px system-ui';c.fillStyle='#ffd83d';
          c.strokeStyle='rgba(0,0,0,.55)';c.lineWidth=3;
          const label=stage>=3?'MAX-PUMP!':'PUMP-FORM '+stage;
          c.strokeText(label,cx,p.y-h*0.34-((stage)*h*0.10));
          c.fillText(label,cx,p.y-h*0.34-stage*h*0.10);
          const frac=Math.max(0,Math.min(1,(p.eduardFormTimer||0)/[0,7,9,11][stage]));
          c.fillStyle='rgba(0,0,0,.45)';c.fillRect(cx-26,p.y-h*0.34-stage*h*0.10+5,52,5);
          c.fillStyle='#ffd83d';c.fillRect(cx-26,p.y-h*0.34-stage*h*0.10+5,52*frac,5);
          c.restore();
        }
      }
      if(p.groundPounding||p.poundHover>0){ // pump pose: wider, flex glow
        drawGlow(c,cx,p.y+p.h-h*0.5,h*0.8,'#ffd83d',0.5);
        c.save();c.fillStyle='#ffd83d';c.font='900 15px system-ui';c.textAlign='center';c.fillText('💪 PUMP!',cx,p.y-14);c.restore();
      }
      if((p.eduardHairTimer||0)>0){ // hair-sweep side strike swoosh
        c.save();c.strokeStyle='#ffffff';c.lineWidth=4;c.beginPath();
        c.arc(cx+facing*w*0.25,p.y+h*0.18,w*0.55,facing>0?-2.4:-0.7,facing>0?-0.4:1.4,facing<0);c.stroke();c.restore();
      }
      if((p.eduardUpTimer||0)>0 && !rigSheet(base)){
        // Humorous up-punch: oversized fist above, tight-briefs butt presented behind.
        c.save();
        c.fillStyle='#e63946';c.beginPath();c.ellipse(cx-facing*w*0.42,p.y+p.h-h*0.34,w*0.34,h*0.20,0,0,TAU);c.fill();
        c.strokeStyle='#a51f2d';c.lineWidth=3;c.beginPath();c.moveTo(cx-facing*w*0.42,p.y+p.h-h*0.46);c.lineTo(cx-facing*w*0.42,p.y+p.h-h*0.22);c.stroke();
        drawGlow(c,cx,p.y-h*0.28,h*0.5,'#ffd83d',0.65);
        c.fillStyle='#f2c79b';c.beginPath();c.arc(cx,p.y-h*0.30,w*0.52,0,TAU);c.fill();
        c.strokeStyle='#d9a06b';c.lineWidth=3;
        for(let i=-1;i<=1;i++){c.beginPath();c.arc(cx+i*w*0.28,p.y-h*0.38,w*0.16,0,TAU);c.stroke();}
        c.restore();
      }
    }
    if((p.potionTimer||0)>0){drawGlow(c,cx,p.y+8,34,'#7dd7ff',0.8);c.save();c.strokeStyle='#bfeaff';c.lineWidth=2;c.beginPath();c.moveTo(cx-12,p.y+4);c.lineTo(cx-4,p.y-4);c.lineTo(cx+2,p.y+5);c.moveTo(cx+12,p.y+4);c.lineTo(cx+4,p.y-4);c.stroke();c.restore();}
    if(p.ability==='glider'&&p.gliderOpen){
      // V12.7 Gleiter: Flügel klappen auf, Neigung folgt Sturzflug/Steigen.
      const pitch=(p.gliderPitch||0)*0.38, flap=Math.sin(t*9+p.index)*3;
      c.save();c.translate(cx,p.y+h*0.16);c.rotate(pitch*facing);
      c.fillStyle='#3ec6ff';c.strokeStyle='#0b4a6e';c.lineWidth=3;
      for(const s of [-1,1]){c.beginPath();c.moveTo(0,0);
        c.lineTo(s*w*1.55,-h*0.16+flap*s);c.lineTo(s*w*1.25,h*0.10);
        c.lineTo(s*w*0.35,h*0.08);c.closePath();c.fill();c.stroke();}
      c.fillStyle='#ffd83d';c.fillRect(-w*0.30,-4,w*0.60,8);
      c.restore();
      const frac=Math.max(0,Math.min(1,(p.gliderEnergy??100)/100));
      c.save();c.fillStyle='rgba(0,0,0,.45)';c.fillRect(cx-26,p.y-16,52,6);
      c.fillStyle=frac>0.3?'#3ec6ff':'#ff7a00';c.fillRect(cx-26,p.y-16,52*frac,6);c.restore();
    }
    // V13.2: Signatur-Cooldown als schmaler Balken ueber dem Kopf
    // (nur bei laengeren Cooldowns, sonst HUD-Scheiben).
    if((p.signatureCooldown||0)>=0.95){
      const sigMax=(configModule.SIGNATURE_COOLDOWNS||{})[(configModule.SIGNATURE_ITEMS||{})[p.character]]||6;
      const frac=clampR(1-p.signatureCooldown/Math.max(sigMax,p.signatureCooldown),0,1);
      c.save();
      c.fillStyle='rgba(0,0,0,.5)';
      c.beginPath();c.roundRect(cx-24,p.y-22,48,6,3);c.fill();
      c.fillStyle=playerColor(p.index,match);
      if(frac>0){c.beginPath();c.roundRect(cx-24,p.y-22,48*frac,6,3);c.fill();}
      c.restore();
    }
    if(p.ability==='shuriken'&&(p.ammo||0)>0){
      c.save();c.textAlign='center';c.font='900 14px system-ui';c.fillStyle='#eceff1';
      c.strokeStyle='rgba(0,0,0,.55)';c.lineWidth=3;
      c.strokeText('✴️×'+p.ammo,cx,p.y-10);c.fillText('✴️×'+p.ammo,cx,p.y-10);c.restore();
    }
    if(base==='mori'){drawGlow(c,cx,p.y+p.h-h*0.55,h*0.55,p.emotionColor||'#22e6ff',0.28);}
    if(base==='leon'){
      // V12.5: pulsing double halo with gold glow + drifting sparkles.
      const haloY=p.y+p.h-h+bobY+h*0.035, pulse=1+Math.sin(t*4.2+p.index*2)*0.07;
      drawGlow(c,cx,haloY,h*0.42,'#ffd83d',0.55); addLight(cx,haloY,150,0.55);
      c.save();c.globalAlpha=alpha;
      c.strokeStyle='#ffd83d';c.lineWidth=3.4;
      c.beginPath();c.ellipse(cx,haloY,w*0.34*pulse,h*0.045*pulse,0,0,TAU);c.stroke();
      c.strokeStyle='#ff7a00';c.lineWidth=1.8;
      c.beginPath();c.ellipse(cx,haloY,w*0.26*pulse,h*0.034*pulse,0,0,TAU);c.stroke();
      for(let i=0;i<4;i++){const ph=mod(t*0.9+i/4+p.index*0.31,1);
        sparkle(c,cx+Math.cos(ph*TAU)*w*0.42,haloY+Math.sin(ph*TAU)*h*0.07-4-ph*10,3,'#ffe98a',alpha*(1-ph));}
      c.restore();c.globalAlpha=alpha;
    }
    if(base==='eduard'&&((p.eduardCharge||0)>0||p.groundPounding||p.poundHover>0)){
      // V12.5: flex sparkles on the pumped muscles while charging/pounding.
      for(let i=0;i<5;i++){const ph=mod(t*2.6+i/5+p.index*0.37,1);
        sparkle(c,cx+Math.sin(ph*TAU+i)*w*0.52,p.y+p.h-h*(0.35+ph*0.5),3.4,'#ffe98a',alpha*(1-ph));}
      c.globalAlpha=alpha;
    }
    // V16.1 Kampf-Animationen auch fuer V16-Sprites: Koerper lehnt/
    // lungt mit der Pose (Antizipation zurueck, Schlag nach vorn).
    const combat = combatStateFor(poseP, t, poseP.winPose);
    const combatKey = combat ? combatKeyAt(combat.pose, combat.phase) : null;
    c.save();
    c.translate(cx + swayX + (combatKey ? facing * combatKey[0] * h * (rig ? 0.05 : 0.16) : 0),
      p.y + p.h + bobY + (combatKey ? combatKey[1] * h * 0.05 : 0));
    c.rotate(extraLean + (combatKey ? facing * combatKey[0] * (rig ? 0.08 : 0.30) : 0));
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
    c.imageSmoothingEnabled = false; // V15 crisp cluster hero
    if (blendImg && pose.blendAlpha > 0.02) {
      // Crossfade from the previous pose frame (no pose pop).
      c.save();
      c.globalAlpha = alpha * pose.blendAlpha;
      c.drawImage(blendImg, -w / 2, -h, w, h);
      c.restore();
    }
    if (rig) {
      const ts = turnStates[p.index || 0] || (turnStates[p.index || 0] = {});
      if (ts.facing !== undefined && ts.facing !== facing && p.grounded && !combat)
        ts.start = t;
      ts.facing = facing;
      const turnPh = ts.start !== undefined ? (t - ts.start) / 0.24 : 1;
      let fi = rigFrameIndex(animName, combat, t, p);
      if (turnPh < 1 && p.grounded && !combat)
        fi = RIG_FRAMES.indexOf(turnPh < 0.34 || turnPh >= 0.67 ? 'side' : 'back');
      const FH = h * RIG_FRAME_H / 176, FW = FH * RIG_FRAME_W / RIG_FRAME_H;
      const drawRigFrame = (idx, a) => {
        c.save(); c.globalAlpha = alpha * a;
        c.drawImage(rig, (idx % RIG_COLS) * RIG_FRAME_W,
          Math.floor(idx / RIG_COLS) * RIG_FRAME_H, RIG_FRAME_W, RIG_FRAME_H,
          -FW / 2, -FH * RIG_ANCHOR_Y / RIG_FRAME_H, FW, FH);
        c.restore();
      };
      // V18 Crossfade: Animationswechsel blenden 90ms ueber statt
      // zu springen (innerhalb einer Animation sind die gebackenen
      // Zwischenframes schon fluessig).
      const group = (RIG_FRAMES[fi] || '').replace(/\d+$/, '');
      if (ts.rigGroup !== undefined && ts.rigGroup !== group && ts.rigFi !== undefined) {
        ts.rigPrev = ts.rigFi; ts.rigPrevT = t;
      }
      ts.rigGroup = group; ts.rigFi = fi;
      const fade = ts.rigPrevT !== undefined ? 1 - (t - ts.rigPrevT) / 0.09 : 0;
      if (fade > 0 && ts.rigPrev !== undefined && ts.rigPrev !== fi)
        drawRigFrame(ts.rigPrev, fade * 0.85);
      drawRigFrame(fi, 1);
    } else drawPixel3D(c, img, -w / 2, -h, w, h, Math.min(11, w * 0.16));
    if (base === 'mori' && !img._v16) {
      // V12.5: monitor screen flickers gently in the emotion colour
      // (sprite coords: monitor x 1..9/30, y 15..22/36), caster spokes
      // rotate with travelled distance so the rolling reads in motion.
      const flick = 0.16 + 0.10 * (0.5 + 0.5 * Math.sin(t * 7.3 + p.index * 2));
      c.save();
      c.globalAlpha = alpha * flick;
      c.fillStyle = p.emotionColor || '#22e6ff';
      c.fillRect(-w / 2 + w * (1 / 30), -h + h * (15 / 36), w * (9 / 30), h * (8 / 36));
      c.restore();
      if (p.grounded && Math.abs(p.vx || 0) > 20) {
        c.save();
        c.strokeStyle = '#22e6ff'; c.lineWidth = 1.6; c.globalAlpha = alpha * 0.85;
        const ang = (p.x || 0) / 7;
        for (const wx of [4, 15, 25]) {
          const px = -w / 2 + w * (wx / 30), py = -h + h * (34.5 / 36);
          for (let k = 0; k < 3; k++) {
            const a = ang + k * TAU / 3;
            c.beginPath(); c.moveTo(px, py);
            c.lineTo(px + Math.cos(a) * w * 0.045, py + Math.sin(a) * h * 0.04); c.stroke();
          }
        }
        c.restore();
      }
    }
    // V15 combat animation: articulated arms/legs + weapon over the
    // baked sprite, driven by real timers (combatStateFor). Local
    // coords: origin at the feet, facing already applied by scale().
    // V17: Mit Rig-Sheet kaempft der Koerper selbst — kein Overlay.
    if (combat && !rig) drawCombatLimbs(c, base, combat.pose, combat.phase, h,
      { form: eduardFormStage, step: combat.step || 0, v16: !!img._v16 });
    // V12.7 swing: visible arc in front (Mori: mouse-wand with trail
    // stars, others: fist/weapon swoosh), progress from swingTimer.
    if (false && (p.swingTimer || 0) > 0) { // V52 kein drueber animierter Schwung/Arm
      const prog = clampR(1 - p.swingTimer / (p.attackVisual?.duration || 0.52), 0, 1);
      const wand = (p.swingKind || '').startsWith('wand') || base === 'mori';
      const dirUp = (p.swingKind || '').endsWith('Up');
      const dirDown = (p.swingKind || '').endsWith('Down');
      c.save();
      c.globalAlpha = alpha * (1 - prog * 0.55);
      c.strokeStyle = wand ? '#22e6ff' : '#ffd83d';
      c.lineWidth = wand ? 5 : 7; c.lineCap = 'round';
      const r = w * (wand ? 1.05 : 0.85);
      // Richtungsangriff: Bogen über/unter dem Charakter statt vorne.
      const arcX = (dirUp || dirDown) ? 0 : w * 0.18;
      const arcY = dirUp ? -h * 1.02 : dirDown ? h * 0.02 : -h * 0.55;
      const a0 = dirUp ? -2.6 + prog * 2.2 : dirDown ? 0.5 + prog * 2.2 : -1.9 + prog * 2.2;
      c.beginPath(); c.arc(arcX, arcY, r, a0, a0 + 1.15); c.stroke();
      if ((dirUp || dirDown) && !wand) { // Leon: Heiligenschein-Ring
        c.strokeStyle = '#b388ff'; c.lineWidth = 3;
        c.beginPath(); c.ellipse(0, arcY, r * 0.72, r * 0.26, 0, 0, TAU); c.stroke();
      }
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.4;
      c.beginPath(); c.arc(arcX, arcY, r * 0.92, a0 + 0.12, a0 + 1.05); c.stroke();
      if (wand) {
        const tx = arcX + Math.cos(a0 + 1.15) * r;
        const ty = arcY + Math.sin(a0 + 1.15) * r;
        c.fillStyle = '#22e6ff';
        c.beginPath(); c.arc(tx, ty, 6, 0, TAU); c.fill();
        sparkle(c, tx, ty, 9, '#bfeaff', alpha);
        c.strokeStyle = '#e8f6ff'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(w * 0.30, -h * 0.48); c.lineTo(tx, ty); c.stroke();
      }
      c.restore();
    }
    // V12.7 hit flash: victim flashes white/red briefly.
    if ((p.hitFlashTimer || 0) > 0) {
      c.save();
      c.globalAlpha = alpha * Math.min(0.75, p.hitFlashTimer / 0.22) * 0.75;
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = '#ff5a3c';
      c.beginPath(); c.ellipse(0, -h / 2, w * 0.62, h * 0.54, 0, 0, TAU); c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath(); c.ellipse(0, -h / 2, w * 0.40, h * 0.36, 0, 0, TAU); c.fill();
      c.restore();
    }
    c.restore();
    // Pose-synced visual particles (deterministic, renderer-only):
    if ((pose.pose === 'run' || pose.pose === 'walk') && p.grounded) {
      // V13: soft foot dust puffs timed to the stride phase.
      for (let i = 0; i < 3; i++) {
        const ph = mod(t * (pose.pose === 'run' ? 5.2 : 3.4) + i / 3 + (p.index || 0) * 0.37, 1);
        c.save();
        c.globalAlpha = alpha * 0.26 * (1 - ph);
        c.fillStyle = '#e8dcc4';
        c.beginPath();
        c.ellipse(cx - facing * (8 + ph * 30), p.y + p.h - 2 - ph * 9,
          6 + ph * 10, 3.5 + ph * 5, 0, 0, TAU);
        c.fill();
        c.restore();
      }
    }
    if (pose.pose === 'skid' || pose.pose === 'land') {
      const n = pose.pose === 'land' ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const ph = mod(t * 3.2 + i / n + (p.index || 0) * 0.37, 1);
        c.save();
        c.globalAlpha = alpha * 0.4 * (1 - ph);
        c.fillStyle = '#e8dcc4';
        c.beginPath();
        c.ellipse(cx - facing * (10 + ph * 34) + (i - 1) * 9,
          p.y + p.h - 3 - ph * 13, 7 + ph * 11, 4 + ph * 6, 0, 0, TAU);
        c.fill();
        c.restore();
      }
    } else if (pose.pose === 'wall') {
      for (let i = 0; i < 3; i++) { // slide sparks at the wall side
        const ph = mod(t * 4.4 + i / 3, 1);
        sparkle(c, cx + (p.wallDir || facing) * w * 0.46,
          p.y + p.h * (0.3 + ph * 0.55), 3 + ph * 2.4, '#ffe45e', alpha * (1 - ph));
      }
    } else if (pose.pose === 'swim') {
      for (let i = 0; i < 4; i++) { // bubbles + splash droplets
        const ph = mod(t * 1.5 + i / 4 + (p.index || 0) * 0.31, 1);
        c.save();
        c.globalAlpha = alpha * 0.75 * (1 - ph);
        c.strokeStyle = '#bfeaff'; c.lineWidth = 2;
        c.beginPath();
        c.arc(cx + Math.sin(ph * 9 + i * 2.2) * w * 0.42,
          p.y + p.h * 0.55 - ph * h * 0.62, 2.6 + ph * 4, 0, TAU);
        c.stroke();
        c.restore();
      }
    } else if (pose.pose === 'pound') {
      c.save(); // wind streaks rushing past the pound dive
      c.strokeStyle = 'rgba(220,240,255,.65)'; c.lineWidth = 3; c.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        const yy = p.y + mod(t * 900 + i * 47, Math.max(40, h));
        c.beginPath();
        c.moveTo(cx + i * w * 0.52, yy - 34);
        c.lineTo(cx + i * w * 0.52, yy);
        c.stroke();
      }
      c.restore();
    }
    if (pose.events.includes('poundCancel')) {
      sparkle(c, cx, p.y + p.h * 0.4, 9, '#bdeaff', 0.95);
      drawGlow(c, cx, p.y + p.h * 0.4, 54, '#45d2ff', 0.5);
    }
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
    // V52: kein Overlay-Arm (Modell/Rig-Arm), nur Status-Effekte.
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
    if (spawnProtect.active && isPlayerAlive(p)) {
      // Spawn-protection shield ring: dashed, rotating, pulsing;
      // gold-white so it reads apart from the blue shield bubble.
      const pulse = 1 + Math.sin(t * 9 + (p.index || 0) * 2) * 0.045;
      const rx = w * 0.78 * pulse, ry = h * 0.62 * pulse;
      const cyb = feetY - h * 0.48;
      drawGlow(c, cx, cyb, rx * 1.2, '#ffd83d', spawnProtect.blinkOn ? 0.22 : 0.34);
      c.save();
      c.globalAlpha = spawnProtect.blinkOn ? 0.55 : 0.95;
      c.strokeStyle = '#ffe45e'; c.lineWidth = 3.6; c.lineCap = 'round';
      if (c.setLineDash) { c.setLineDash([13, 9]); c.lineDashOffset = -t * 46; }
      c.beginPath(); c.ellipse(cx, cyb, rx, ry, 0, 0, TAU); c.stroke();
      if (c.setLineDash) c.setLineDash([]);
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.8;
      c.beginPath(); c.ellipse(cx, cyb, rx * 0.93, ry * 0.93, 0, Math.PI * 1.05, Math.PI * 1.45); c.stroke();
      for (let k = 0; k < 4; k++) {
        const a = t * 3.2 + k * (TAU / 4) + (p.index || 0);
        sparkle(c, cx + Math.cos(a) * rx, cyb + Math.sin(a) * ry, 3.4, '#fff3b0', 0.9);
      }
      c.restore();
      addLight(cx, cyb, 160, 0.5);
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
    // Name tag with soft shadow. V11: player colour + P1-P4 label;
    // the classic 2P names stay, 3-4P use the short label so tags
    // stay readable on the shared camera. Eliminated = grey.
    c.font = '700 15px system-ui, sans-serif';
    c.textAlign = 'center';
    const idx = p.index || 0;
    const many = match.players && match.players.length > 2;
    const label = many ? playerLabel(idx, match)
      : (PLAYER_NAMES[idx] || playerLabel(idx, match));
    const tw = c.measureText(label).width + 14;
    c.fillStyle = 'rgba(8,12,28,.35)';
    c.beginPath(); c.roundRect(cx - tw / 2, p.y - h - 27, tw, 21, 10); c.fill();
    c.fillStyle = isPlayerAlive(p) ? rgba(playerColor(idx, match), 0.85) : 'rgba(110,116,128,.85)';
    c.beginPath(); c.roundRect(cx - tw / 2, p.y - h - 30, tw, 21, 10); c.fill();
    c.fillStyle = '#fff';
    c.fillText(label, cx, p.y - h - 15);
  }

  // V12.7 impact starbursts at the victim (capped list in sim).
  function drawHitFx(c, match, offset, camX = -1e9, viewW = 1e9) {
    for (const fx of match.hitFx || []) {
      const x = fx.x + offset;
      if (x < camX - 90 || x > camX + viewW + 90) continue;
      const tt = clampR(fx.life / Math.max(0.01, fx.maxLife), 0, 1);
      const grow = 1 - tt;
      const R = (26 + 34 * grow) * (fx.power || 1);
      // V13 painted impact: soft glow core, tapered brush strokes
      // (thick at the base, thin at the tip) and drifting sparkles.
      drawGlow(c, x, fx.y, R * 1.25, fx.color || '#ffd83d', 0.5 * tt);
      c.save();
      c.globalAlpha = tt;
      c.strokeStyle = fx.color || '#ffd83d';
      c.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = (fx.seed || 0) + i * TAU / 8;
        const ca = Math.cos(a), sa = Math.sin(a);
        c.lineWidth = 6.5 * tt + 1.5;
        c.beginPath();
        c.moveTo(x + ca * R * 0.32, fx.y + sa * R * 0.32);
        c.lineTo(x + ca * R * 0.72, fx.y + sa * R * 0.72);
        c.stroke();
        c.lineWidth = 2.6 * tt + 0.8;
        c.beginPath();
        c.moveTo(x + ca * R * 0.7, fx.y + sa * R * 0.7);
        c.lineTo(x + ca * R * 1.08, fx.y + sa * R * 1.08);
        c.stroke();
        if (i % 2 === 0)
          sparkle(c, x + ca * R * 1.18, fx.y + sa * R * 1.18,
            4.5 * tt + 1, '#fff3b0', tt);
      }
      c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.4;
      c.beginPath(); c.arc(x, fx.y, R * 0.55, 0, TAU); c.stroke();
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(x, fx.y, 7 * tt + 2, 0, TAU); c.fill();
      c.restore();
    }
  }
  function drawParticles(c, match, offset, camX = -1e9, viewW = 1e9) {
    const t = match.elapsed || 0;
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
      } else if (p.kind === 'debris' || p.kind === 'chunk' ||
                 p.kind === 'crumb' || p.kind === 'shard') {
        // Tumbling rubble chunk (block-break debris): lit top face,
        // dark underside, dust trail fading with life.
        const sz = p.size * 1.7;
        c.save();
        c.translate(x, p.y);
        c.rotate((p.rot != null ? p.rot : t * 7 + i * 1.93));
        c.globalAlpha = tt;
        c.fillStyle = p.color || '#b85c38';
        c.beginPath();
        c.moveTo(-sz / 2, -sz * 0.32); c.lineTo(sz * 0.18, -sz / 2);
        c.lineTo(sz / 2, sz * 0.1); c.lineTo(sz * 0.1, sz / 2);
        c.lineTo(-sz * 0.42, sz * 0.34);
        c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,233,201,.55)';
        c.beginPath();
        c.moveTo(-sz / 2, -sz * 0.32); c.lineTo(sz * 0.18, -sz / 2);
        c.lineTo(sz * 0.3, -sz * 0.08); c.lineTo(-sz * 0.2, sz * 0.02);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(42,26,18,.6)';
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(-sz / 2, -sz * 0.32); c.lineTo(sz * 0.18, -sz / 2);
        c.lineTo(sz / 2, sz * 0.1); c.lineTo(sz * 0.1, sz / 2);
        c.lineTo(-sz * 0.42, sz * 0.34); c.closePath(); c.stroke();
        c.restore();
        c.globalAlpha = tt * 0.35;
        c.fillStyle = '#e8c39a';
        c.beginPath(); c.ellipse(x, p.y + sz * 0.5, sz * 0.55, sz * 0.24, 0, 0, TAU); c.fill();
      } else if (p.kind === 'dust') {
        c.beginPath(); c.ellipse(x, p.y, p.size, p.size * 0.62, 0, 0, TAU); c.fill();
      } else if (p.kind === 'ring') {
        c.strokeStyle = p.color; c.lineWidth = 5 * tt + 1;
        c.beginPath();
        if (p.maxRadius) c.arc(x, p.y, p.size, 0, TAU); // V51 Ring=Blastradius
        else c.ellipse(x, p.y, p.size, p.size * 0.3, 0, 0, TAU);
        c.stroke();
      } else if (p.kind === 'spark') {
        sparkle(c, x, p.y, p.size, p.color, tt);
      } else if (p.kind === 'line') {
        c.fillRect(x - p.size / 2, p.y - 1.6, p.size, 3.2);
      } else {
        // Generic burst particle as a small tumbling chunk (reads as
        // rubble/sparks flying, e.g. when a fragile block breaks).
        c.save();
        c.translate(x, p.y);
        c.rotate(t * 8 + i * 1.71);
        c.beginPath(); c.roundRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.8, p.size * 0.28); c.fill();
        c.fillStyle = 'rgba(255,255,255,.45)';
        c.beginPath(); c.ellipse(-p.size * 0.14, -p.size * 0.26, p.size * 0.3, p.size * 0.16, -0.4, 0, TAU); c.fill();
        c.restore();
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

  // V63 Bildfehler (Leon): Die Maske wurde nur VIEW_W x VIEW_H
  // (1280x720) bemalt, das Canvas ist auf dem iPhone aber groesser
  // (VW x VH). Dadurch endete die Abdunkelung mit harter senkrechter
  // Kante mitten im Bild (linke Haelfte + Teil der rechten anders
  // beleuchtet als der Rest). Jetzt: Maske immer in voller
  // Canvas-Groesse bemalen (keine Kante, auf allen Maps, Foto +
  // Spiel, auch Split) und die Dunkelheit stark zuruecknehmen,
  // damit alles gleichmaessig beleuchtet ist wie der hellere
  // Bereich - Stimmung bleibt, dunkle Haelfte ist weg.
  // Darkness mask with radial light cutouts (cached glow sprite, no blur).
  function applyLighting(c, mood, camX, camY, viewW, viewHWorld) {
    const darkness = mood.darkness * LIGHTING_V63.darknessScale;
    if (darkness <= 0.01) return;
    const MW = lightMask.width, MH = lightMask.height;
    const g = lightMask.getContext('2d');
    g.save();
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, MW, MH);
    g.fillStyle = `rgba(6,9,28,${darkness})`;
    g.fillRect(0, 0, MW, MH);
    g.globalCompositeOperation = 'destination-out';
    const sx = MW / viewW, sy = MH / viewHWorld;
    const glow = glowSprite('#ffffff');
    for (let i = 0; i < lightCount; i++) {
      const L = lights[i];
      const mx = (L.x - camX) * sx, my = (L.y - camY) * sy;
      const mr = L.r * sx;
      if (mx < -mr || mx > MW + mr || my < -mr || my > MH + mr) continue;
      g.globalAlpha = clampR(L.s, 0, 1);
      g.drawImage(glow, mx - mr, my - mr, mr * 2, mr * 2);
    }
    g.restore();
    c.drawImage(lightMask, camX, camY, viewW, viewHWorld);
  }

  // V11: cam is a computeCamera() result (renderer-owned camera; the
  // simulation's p.cameraX/cameraY are no longer read here).
  function drawViewport(c, match, theme, mood, strips, cam, vx, vy, vw, vh, shared = false) {
    const scale = cam.scale;
    const viewW = cam.viewW, viewHWorld = cam.viewH;
    const camX = cam.x, camY = cam.y;
    lightCount = 0;
    for (const pl of match.players) {
      const px = camX + viewW / 2 + wrappedDx(match, center(pl).x, camX + viewW / 2);
      addLight(px, pl.y + pl.h / 2, pl.form === 'mega' ? 340 : 262, 0.95);
    }
    c.save();
    c.beginPath(); c.rect(vx, vy, vw, vh); c.clip();
    // V13.2 Kamera-Punch + Trauma-Shake (Smash-Feedback): Zoom stoesst
    // bei entscheidenden Treffern kurz rein, Shake skaliert quadratisch
    // mit der Trauma und klingt weich ab - kein Standbild-Gefuehl.
    const punch = 1 + 0.055 * clampR(match.zoomPunch || 0, 0, 1);
    const trauma = clampR(match.shakePower || 0, 0, 1);
    const tShake = (match.elapsed || 0) * 91;
    const shX = trauma * trauma * 13 * Math.sin(tShake * 1.31);
    const shY = trauma * trauma * 10 * Math.cos(tShake * 1.73);
    c.translate(vx + vw / 2 + shX, vy + vh / 2 + shY);
    c.scale(scale * punch, scale * punch);
    c.translate(-vw / (2 * scale), -vh / (2 * scale));
    c.translate(-camX, -camY);
    if (photoCam) {
      // V68: Kulisse rundum - Panorama-Shift aus dem Orbit-Yaw,
      // Kopien links/rechts ueberbruecken die Seiten und stehen
      // auch hinter der Kamera (andere Seite bei halber Drehung).
      // Nur Translation + Gegen-Roll um die Bildmitte: Position
      // und Skalierung der Hintergruende bleiben exakt erhalten,
      // Periode STRIP_W = volle Drehung -> Loop ohne Flackern.
      const sh = photoBackdropShift(photoCam.yaw || 0, photoCam.pitch || 0);
      c.save();
      c.translate(camX + viewW / 2, camY + viewHWorld / 2);
      c.rotate(-(photoCam.roll || 0));
      c.translate(-(camX + viewW / 2), -(camY + viewHWorld / 2));
      c.translate(sh.x, sh.y);
      for (const k of [-1, 0, 1]) {
        c.save(); c.translate(k * STRIP_W, 0);
        drawBackground(c, match, theme, mood, strips, camX, camY, viewW, viewHWorld, true);
        c.restore();
      }
      c.restore();
    } else {
      drawBackground(c, match, theme, mood, strips, camX, camY, viewW, viewHWorld);
    }
    // V11 centre rule: at zoom > 1 the view overshoots the course
    // bottom (VIEW_H) while the player stands on the ground. Fill the
    // overshoot as dark earth (one rect, terrain/pits draw over it)
    // instead of showing sky under the ground.
    if (camY + viewHWorld > VIEW_H) {
      c.fillStyle = shade(theme.ground || '#9b5a2e', 0.32);
      c.fillRect(camX - 4, VIEW_H, viewW + 8, camY + viewHWorld - VIEW_H + 4);
    }
    const width = match.course.width || viewW;
    for (const offset of [-width, 0, width]) {
      if (offset + width < camX - 140 || offset > camX + viewW + 140) continue;
      drawTerrain(c, match, theme, offset, camX, viewW);
      drawSolids(c, match, theme, offset, camX, viewW);
      drawClimbables(c, match, offset, camX, viewW, theme);
      drawEntities(c, match, offset, camX, viewW);
      for (const pl of match.players) {
        const pcx = pl.x + offset + pl.w / 2;
        if (pcx > camX - 160 && pcx < camX + viewW + 160) drawPlayer(c, match, pl, offset);
      }
      drawParticles(c, match, offset, camX, viewW);
      drawHitFx(c, match, offset, camX, viewW);
    }
    // V53: keine Objekte vor der Spielebene (irritieren, haesslich).
    applyLighting(c, mood, camX, camY, viewW, viewHWorld);
    c.restore();
    // Screen-space mood tint + vignette for this viewport.
    c.save();
    c.beginPath(); c.rect(vx, vy, vw, vh); c.clip();
    if (mood.tint) { c.fillStyle = mood.tint; c.fillRect(vx, vy, vw, vh); }
    // V15 warm light wash (bright) / neon dusk wash (gloomy), accent2.
    const wash = c.createLinearGradient(vx, vy, vx + vw * 0.4, vy + vh);
    const duskWash = isDusk(theme, theme.deco, mood);
    wash.addColorStop(0, duskWash ? rgba(theme.accent, 0.05) : 'rgba(255,214,140,.06)');
    wash.addColorStop(0.55, 'rgba(0,0,0,0)');
    wash.addColorStop(1, rgba(accent2Of(theme), duskWash ? 0.07 : 0.045));
    c.fillStyle = wash;
    c.fillRect(vx, vy, vw, vh);
    c.globalAlpha = mood.darkness > 0.3 ? 0.55 : 0.4; // V63: keine dunklen Raender
    c.drawImage(vignette, vx, vy, vw, vh);
    c.restore();
    // V11 shared camera: if the 0.55x zoom cap still cannot fit a
    // living player, mark them at the screen edge in their colour
    // (cheap circles, only in 3-4P shared view).
    if (shared) {
      match.players.forEach((pl, i) => {
        if (!isPlayerAlive(pl)) return;
        const pc = center(pl);
        const sx = vx + vw / 2 + wrappedDx(match, pc.x, cam.centerX) * scale;
        const sy = vy + vh / 2 + (pc.y - cam.centerY) * scale;
        const ex = clampR(sx, vx + 26, vx + vw - 26);
        const ey = clampR(sy, vy + 26, vy + vh - MINIMAP_H - 24);
        if (Math.abs(ex - sx) < 1 && Math.abs(ey - sy) < 1) return;
        c.save();
        c.globalAlpha = 0.92;
        c.fillStyle = playerColor(i, match);
        c.beginPath(); c.arc(ex, ey, 15, 0, TAU); c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.stroke();
        c.fillStyle = '#fff';
        c.font = '800 12px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(playerLabel(i, match), ex, ey + 4);
        c.restore();
      });
    }
  }


  // V13.2: Radial-Cooldown-Scheiben (Signatur gross, Rest kleiner).
  // Bereit = gruener Ring + kurzes Aufblitzen beim Bereitwerden.
  const cdReadyFlash = new Map();
  function drawCooldowns(c, match, p, i, x, y, align = 1) {
    if (!isPlayerAlive(p)) return;
    const t = match.elapsed || 0;
    const entries = cooldownState(p);
    let cx = x;
    entries.forEach((en, k) => {
      const r = k === 0 ? 17 : 13;
      const key = i + ':' + en.key;
      const prev = cdReadyFlash.get(key);
      if (prev && !prev.ready && en.ready && en.key === 'signature') {
        cdReadyFlash.set(key, { ready: true, flashUntil: t + 0.7 });
      } else if (!prev || prev.ready !== en.ready) {
        cdReadyFlash.set(key, { ready: en.ready, flashUntil: prev ? prev.flashUntil : 0 });
      }
      const flash = en.ready && (cdReadyFlash.get(key)?.flashUntil || 0) > t;
      const pulse = flash ? 1 + Math.sin(t * 26) * 0.14 : 1;
      c.save();
      c.translate(cx + align * r, y);
      c.scale(pulse, pulse);
      c.fillStyle = 'rgba(8,12,26,.78)';
      c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
      // Fuellring: Anteil bereit, Signatur in Spielerfarbe.
      c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 3.4;
      c.beginPath(); c.arc(0, 0, r - 2.4, 0, TAU); c.stroke();
      c.strokeStyle = en.ready ? '#8dff6b' : (k === 0 ? playerColor(i, match) : '#ffd83d');
      c.lineCap = 'round';
      c.beginPath();
      c.arc(0, 0, r - 2.4, -Math.PI / 2, -Math.PI / 2 + TAU * clampR(en.frac, 0, 1));
      c.stroke();
      if (flash) drawGlow(c, 0, 0, r * 2.1, '#8dff6b', 0.75);
      c.globalAlpha = en.ready ? 1 : 0.55;
      c.font = `${k === 0 ? 16 : 12}px system-ui, sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(en.icon, 0, 1);
      c.globalAlpha = 1;
      if (!en.ready && en.remaining >= 0.95) {
        c.font = '900 12px system-ui, sans-serif';
        c.fillStyle = '#fff';
        c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 3;
        const txt = String(Math.ceil(en.remaining));
        c.strokeText(txt, 0, r + 9); c.fillText(txt, 0, r + 9);
      }
      if (en.count != null) {
        c.font = '900 11px system-ui, sans-serif'; c.fillStyle = '#fff';
        c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 3;
        c.strokeText('×' + en.count, 0, r + 8); c.fillText('×' + en.count, 0, r + 8);
      }
      c.restore();
      cx += align * (r * 2 + 7);
    });
  }

  // V13.2: Spieler-Icon fuer Minimap/Map-Preview - Mini-Held im
  // farbigen Ring, Blickrichtung als kleine Spitze, eigener Spieler
  // groesser + weisser Aussenring.
  // V28: Minimap/HUD-Icon = Render (Foto) der jeweiligen Figur.
  const _renderImgs = {};
  function figureRender(id) {
    if (typeof Image === 'undefined') return null;
    if (!_renderImgs[id]) { const im = new Image(); im.src = `assets/portraits-v39/${id}.png`; _renderImgs[id] = im; }
    const im = _renderImgs[id];
    return im.complete && im.naturalWidth > 0 ? im : null;
  }
  function drawPlayerIcon(c, match, p, i, x, y, r, own = false) {
    const alive = isPlayerAlive(p);
    const col = alive ? playerColor(i, match) : '#6e7480';
    c.save();
    if (!alive) c.globalAlpha = 0.45;
    if (own) drawGlow(c, x, y, r * 2.6, col, 0.65);
    c.fillStyle = 'rgba(8,14,28,.85)';
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    const set = sprites[p.character] || sprites.astronaut;
    const img = figureRender(p.character) || (set && (set.idle || set.runA || set.select));
    if (img) {
      c.save();
      c.beginPath(); c.arc(x, y, r - 1.6, 0, TAU); c.clip();
      const ih = r * 2.15, iw = ih * (img.width / img.height);
      if ((p.facing || 1) < 0) { c.translate(x, y); c.scale(-1, 1); c.translate(-x, -y); }
      c.imageSmoothingEnabled = true;
      c.drawImage(img, x - iw / 2, y - ih * 0.42, iw, ih);
      c.restore();
    }
    c.strokeStyle = col; c.lineWidth = own ? 3.2 : 2.4;
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
    if (own) {
      c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.6;
      c.beginPath(); c.arc(x, y, r + 3.4, 0, TAU); c.stroke();
    }
    // Blickrichtung.
    const fx = (p.facing || 1) >= 0 ? 1 : -1;
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x + fx * (r + 6), y);
    c.lineTo(x + fx * (r - 1), y - 4.6);
    c.lineTo(x + fx * (r - 1), y + 4.6);
    c.closePath(); c.fill();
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
    // V11: 3-4P get two stacked HUD panels per side (P1/P2 left,
    // P3/P4 right) and a narrower map; 1-2P keep the classic layout.
    const playerCount = match.players.length;
    const panelW = playerCount > 2 ? Math.min(196, Math.round(VW * 0.27)) : 0;
    const mapX = playerCount > 2 ? panelW + 14 : 150;
    const mapW = VW - mapX * 2;
    const toX = wx => mapX + (wx / match.course.width) * mapW;
    // Height mapping: the full vertical course (upper area down to
    // y = -760, ground view bottom y = 720) fits the minimap strip, so
    // player/star/enemy dots stay correct above y = 0.
    const MAP_TOP = -760, MAP_BOTTOM = 720;
    const toY = wy => y + 5 + clampR((wy - MAP_TOP) / (MAP_BOTTOM - MAP_TOP), 0, 1) * (MINIMAP_H - 12);
    // V13.2 (Leon): minimalistisch + schoen. Nur duenne Terrain-
    // Linie (keine Plattformen/Muenzen/Items/Gegner-Punkte), Ranken,
    // Seil-Arrow-Blitz, Sprite-Flamme und Spieler-Icons.
    c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1;
    c.setLineDash([3, 7]);
    c.beginPath(); c.moveTo(mapX, toY(0)); c.lineTo(mapX + mapW, toY(0)); c.stroke();
    c.setLineDash([]);
    // Terrain as one clean silhouette line with a soft fill below.
    c.beginPath();
    let pen = false;
    for (let x = 0; x <= match.course.width; x += TILE / 2) {
      const ty = terrainHeightAt(match.course, Math.min(x, match.course.width - 1));
      if (ty === Infinity) { pen = false; continue; }
      if (!pen) { c.moveTo(toX(x), toY(ty)); pen = true; }
      else c.lineTo(toX(x), toY(ty));
    }
    c.strokeStyle = rgba(theme.top, 0.95); c.lineWidth = 2.4; c.lineJoin = 'round';
    c.stroke();
    c.strokeStyle = 'rgba(81,207,102,.75)'; c.lineWidth = 2; c.lineCap = 'round';
    for (const v of match.course.climbables || []) {
      const vx = v.w ? v.x + v.w / 2 : v.x;
      const vTop = v.topY != null ? v.topY : (v.y || 0);
      const vBot = v.bottomY != null ? v.bottomY : vTop + (v.h || 192);
      c.beginPath(); c.moveTo(toX(vx), toY(vTop)); c.lineTo(toX(vx), toY(vBot)); c.stroke();
    }
    c.strokeStyle = 'rgba(232,189,133,.9)';
    for (const sol of match.solids || []) if (sol.type === 'ropeArrow' && sol.used) {
      const flash = Math.sin(t * 10) > 0 ? 1 : 0.25;
      c.save(); c.globalAlpha = flash; c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(toX(sol.x + 24), toY(sol.y)); c.lineTo(toX(sol.x + 24), toY(sol.y - 384)); c.stroke();
      c.setLineDash([]); c.fillStyle = '#ffe1a8';
      c.font = '800 11px system-ui, sans-serif'; c.textAlign = 'center';
      c.fillText('▲', toX(sol.x + 24), toY(sol.y - 384));
      c.restore();
    }
    for (const r of match.ropes || []) {
      c.beginPath(); c.moveTo(toX(r.x), toY(r.topY || 0)); c.lineTo(toX(r.x), toY(r.bottomY || 0)); c.stroke();
    }
    if (match.star && match.star.active) {
      const pulse = 1 + Math.sin(t * 5) * 0.14;
      const sy = clampR(toY(match.star.y), y + 14, y + MINIMAP_H - 12);
      drawGlow(c, toX(match.star.x), sy, 24 * pulse, '#45d2ff', 0.7);
      const mmChar = match.players?.[0]?.character;
      if (mmChar && COLLECTION_V15[mmChar])
        drawCollectionSprite(c, mmChar, toX(match.star.x), sy, 30 * pulse, match.elapsed || 0);
      else
        drawImage(c, sprites.flame[0], toX(match.star.x) - 13 * pulse, sy - 13.5 * pulse, 26 * pulse, 27 * pulse);
    } else if (match.state === 'playing') {
      c.font = '800 20px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillStyle = '#7dd7ff';
      c.fillText(`${Math.ceil(match.star ? match.star.respawnTimer : 0)}s`, mapX + mapW / 2, y + 30);
    }
    const starsToWin = (match.options && match.options.starsToWin) || 5;
    const livesText = p => (p.lives === Infinity ? '∞' : String(Math.max(0, p.lives || 0)));
    match.players.forEach((p, i) => {
      const alive = isPlayerAlive(p);
      const col = alive ? playerColor(i, match) : '#6e7480';
      // V13.2: Spieler-Icon (Mini-Held) statt Punkt; eigener Spieler
      // groesser mit weissem Ring, Gegner kleiner.
      const x = toX(center(p).x);
      const py = clampR(toY(center(p).y), y + 15, y + MINIMAP_H - 13);
      const localIdx = clampR((match.options && match.options.localPlayerIndex) || 0, 0, playerCount - 1);
      drawPlayerIcon(c, match, p, i, x, py, i === localIdx ? 13 : 11, i === localIdx);
      if (alive && center(p).y < 0) { // height label while in the upper area
        c.font = '800 11px system-ui, sans-serif';
        c.fillStyle = '#bdeaff';
        c.textAlign = 'center';
        c.fillText(`${Math.ceil(-center(p).y / TILE)}▲`, x, py - 13);
      }
      if (playerCount > 2) {
        // Compact 4P panel: P1/P2 stacked left, P3/P4 stacked right.
        // Colour bar + label, Sprites and lives, stored item, grey
        // when eliminated. Screen space: never zoomed.
        const left = i < 2;
        const px = left ? 8 : VW - 8 - panelW;
        const rowH = (MINIMAP_H - 10) / 2;
        const pyTop = y + 5 + (i % 2) * rowH;
        c.save();
        if (!alive) c.globalAlpha = 0.55;
        c.fillStyle = 'rgba(255,255,255,.07)';
        c.beginPath(); c.roundRect(px, pyTop, panelW, rowH - 3, 7); c.fill();
        c.fillStyle = col;
        c.fillRect(left ? px : px + panelW - 5, pyTop + 3, 5, rowH - 9);
        const tx = left ? px + 12 : px + panelW - 12;
        c.textAlign = left ? 'left' : 'right';
        c.font = '800 14px system-ui, sans-serif';
        c.fillStyle = col;
        c.fillText(playerLabel(i, match), tx, pyTop + rowH - 9);
        const labelW = c.measureText(playerLabel(i, match)).width + 8;
        c.font = '700 14px system-ui, sans-serif';
        c.fillStyle = '#fff';
        c.fillText(`★ ${playerScore(p)}/${starsToWin}  ♥ ${livesText(p)}${p.character==='eduard'&&(p.eduardForm||0)>0?' 🔥'+p.eduardForm:''}`,
          left ? tx + labelW : tx - labelW, pyTop + rowH - 9);
        if (p.storedItem && sprites.items[p.storedItem]) {
          const ix = left ? px + panelW - 30 : px + 6;
          drawImage(c, sprites.items[p.storedItem], ix, pyTop + 3, 24, 21);
        }
        if (!alive) {
          c.font = '800 12px system-ui, sans-serif';
          c.fillStyle = '#c8ccd4';
          c.textAlign = 'center';
          c.fillText('✕', px + panelW / 2, pyTop + rowH - 9);
        }
        c.restore();
        // V13.2: Cooldowns kompakt ueber der Leiste, pro Seite gestapelt.
        drawCooldowns(c, match, p, i, left ? 14 : VW - 14,
          y - 22 - (i % 2) * 40, left ? 1 : -1);
        return;
      }
      // V13.2 Cooldown-Scheiben ueber der Minimap-Leiste (links P1,
      // rechts P2), lesbar und nicht im Spielfeld-Weg.
      drawCooldowns(c, match, p, i, i === 0 ? 16 : VW - 16, y - 24, i === 0 ? 1 : -1);
      // Classic 1-2P HUD: item slot + P-label chip, Sprites, lives.
      const slotX = i === 0 ? 18 : VW - 18 - 52;
      c.save();
      if (!alive) c.globalAlpha = 0.55;
      if (p.storedItem) drawGlow(c, slotX + 26, y + 36, 38, '#ffd83d', 0.4 + Math.sin(t * 4) * 0.12);
      c.fillStyle = 'rgba(255,255,255,.08)';
      c.beginPath(); c.roundRect(slotX, y + 10, 52, 52, 9); c.fill();
      c.strokeStyle = col;
      c.lineWidth = 2.4;
      c.stroke();
      if (p.storedItem && sprites.items[p.storedItem]) {
        drawImage(c, sprites.items[p.storedItem], slotX + 7, y + 20, 38, 34);
      }
      c.fillStyle = col;
      c.beginPath(); c.roundRect(slotX, y + 10, 30, 17, 6); c.fill();
      c.fillStyle = '#fff';
      c.font = '800 12px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText(playerLabel(i, match), slotX + 15, y + 23);
      c.fillStyle = '#fff';
      c.font = '700 15px system-ui, sans-serif';
      c.textAlign = i === 0 ? 'left' : 'right';
      c.fillText(`${charLabel(p.character)}: ${playerScore(p)}/${starsToWin}`, i === 0 ? 80 : VW - 80, y + 34);
      c.fillStyle = 'rgba(255,255,255,.75)';
      c.font = '600 13px system-ui, sans-serif';
      c.fillText(`${charName(p.character)} · ♥ ${livesText(p)}${p.character==='eduard'&&(p.eduardForm||0)>0?' · 🔥 FORM '+p.eduardForm+' '+Math.ceil(p.eduardFormTimer||0)+'s':''}`, i === 0 ? 80 : VW - 80, y + 54);
      c.restore();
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
      c.translate(VW / 2, VH / 2);
      c.scale(pop, pop);
      const cdSize = Math.max(44, Math.min(110, VW * 0.16, VH * 0.2));
      c.font = `900 ${cdSize}px system-ui, sans-serif`;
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
        const centerY = VH * 0.42;
        c.save();
        c.translate(VW / 2, centerY);
        c.rotate(t * 0.35);
        c.fillStyle = 'rgba(255,232,150,.16)';
        for (let i = 0; i < 12; i++) {
          c.rotate(TAU / 12);
          const ray = Math.max(VW, VH) * 0.62;
          c.beginPath(); c.moveTo(0, 0); c.lineTo(ray, -26); c.lineTo(ray, 26); c.closePath(); c.fill();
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
        drawFlame(c, match, VW / 2, centerY, Math.min(110, VW * 0.16));
        // Fit the winner text into the viewport (portrait VW is only
        // 720 world px): shrink the font, then wrap name / verdict.
        const lines = [charName(winner.character),
          match.state === 'matchEnd' ? 'gewinnt das Match!' : 'gewinnt die Runde!'];
        let size = Math.min(64, VH * 0.09);
        const fitFont = () => { c.font = `900 ${size}px system-ui, sans-serif`; };
        fitFont();
        while (size > 24 && lines.some(l => c.measureText(l).width > VW - 48)) {
          size -= 4; fitFont();
        }
        c.lineWidth = Math.max(4, size / 8);
        c.strokeStyle = 'rgba(0,0,0,.55)';
        c.fillStyle = '#fff';
        lines.forEach((line, i) => {
          const y = centerY + Math.min(110, VW * 0.16) * 0.95 + size * (i + 0.4);
          c.strokeText(line, VW / 2, y);
          c.fillText(line, VW / 2, y);
        });
      }
    }
  }

  // Lookahead input for one player (see lookInputs note above).
  // 4 directions: lookLeft/lookRight/lookUp/lookDown booleans or
  // numeric lookX/lookY (legacy lookDir = horizontal). Dominance
  // and offset limits are applied inside computeCamera.
  function lookFor(match, i) {
    if (lookOverride[i]) return lookOverride[i];
    const p = match.players[i] || {};
    const sources = [
      lookInputs && lookInputs[i],
      match.inputs && match.inputs[i],
      match.options && match.options.inputs && match.options.inputs[i],
      p.input, p
    ];
    for (const s of sources) {
      if (s && (s.lookLeft || s.lookRight || s.lookUp || s.lookDown ||
          Number.isFinite(s.lookX) || Number.isFinite(s.lookY) ||
          Number.isFinite(s.lookDir))) {
        return {
          left: !!s.lookLeft, right: !!s.lookRight,
          up: !!s.lookUp, down: !!s.lookDown,
          lookX: s.lookX, lookY: s.lookY, dir: s.lookDir
        };
      }
    }
    return null;
  }

  // Smoothed camera for one viewport; snaps on match/round change.
  function cameraFor(match, key, players, vw, vh, baseScale, shared, look, dt) {
    let st = camStates[key];
    if (!st || st.match !== match || st.round !== match.round) {
      st = camStates[key] = { match, round: match.round, prev: null };
    }
    const course = match.course || {};
    const heightPx = course.heightPx || (course.heightTiles ? course.heightTiles * TILE : 1440);
    const cam = computeCamera({
      players, view: { w: vw, h: vh, baseScale }, zoom: userZoom, look,
      bounds: { width: course.width || 0, top: VIEW_H - heightPx, bottom: VIEW_H },
      prev: st.prev, dt, shared
    });
    st.prev = cam;
    lastCameras[key] = cam;
    return cam;
  }

  function drawScene(c, match) {
    const theme = themeOf(match);
    const mood = moodOf(theme);
    const strips = stripsFor(theme, theme.deco, mood);
    // Adopt match.options.zoom/cameraZoom whenever it changes (the
    // shell may own the setting); setZoom() wins between changes.
    const optZoom = match.options &&
      (match.options.zoom != null ? match.options.zoom : match.options.cameraZoom);
    if (optZoom != null && optZoom !== lastOptionZoom) {
      lastOptionZoom = optZoom;
      if (Number.isFinite(Number(optZoom))) userZoom = clampZoom(optZoom);
    }
    const now = (typeof performance !== 'undefined' && performance.now)
      ? performance.now() : Date.now();
    const dt = lastDrawAt ? clampR((now - lastDrawAt) / 1000, 0, 0.05) : 0;
    lastDrawAt = now;
    c.clearRect(0, 0, VW, VH);
    const n = match.players.length;
    if (photoCam) { // V55: pausierte Map, frei fliegen, keine HUD/Minimap
      const cam=photoCameraView(photoCam,VW,VH); lastCameras.photo=cam;
      // V67: Kein Welt-Scheren mehr. Der Zwei-Finger-Orbit dreht die
      // 3D-Charaktere selbst um ihren Mittelpunkt (drawPlayer gibt
      // photoCam als item.orbit weiter) - exakt wie im Menue-Foto.
      drawViewport(c, match, theme, mood, strips, cam, 0, 0, VW, VH, false);
      return;
    }
    const face = n === 2 && match.options &&
      match.options.mode === 'local' && !!match.options.faceToFace;
    if (n >= 3) {
      // V11 3-4P: shared camera, dynamic zoom-out (see computeCamera).
      // Look: only the first living player's (P1), moderate and
      // clamped so everyone stays in frame (computeCamera).
      const lookIdx = match.players.findIndex(isPlayerAlive);
      const cam = cameraFor(match, 'shared', match.players, VW, VH, VH / 720, true,
        lookFor(match, lookIdx >= 0 ? lookIdx : 0), dt);
      drawViewport(c, match, theme, mood, strips, cam, 0, 0, VW, VH, true);
    } else if (face) {
      // V12.1 face-to-face: P1 bottom normal, P2 top rotated 180°.
      const lay = faceToFaceLayout(VW, VH);
      const focusOf = i => match.nukes?.find(nk => nk.owner === i)
        ? { ...match.players[i], x: match.nukes.find(nk => nk.owner === i).x - 24,
            y: match.nukes.find(nk => nk.owner === i).y - 36 }
        : match.players[i];
      const cam1 = cameraFor(match, 'face1', [focusOf(0)],
        lay.p1.w, lay.p1.h, lay.baseScale, false, lookFor(match, 0), dt);
      drawViewport(c, match, theme, mood, strips, cam1,
        lay.p1.x, lay.p1.y, lay.p1.w, lay.p1.h, false);
      const cam2 = cameraFor(match, 'face2', [focusOf(1)],
        lay.p2.w, lay.p2.h, lay.baseScale, false, lookFor(match, 1), dt);
      c.save();
      c.translate(VW / 2, lay.p2.h / 2); c.rotate(Math.PI);
      c.translate(-VW / 2, -lay.p2.h / 2);
      drawViewport(c, match, theme, mood, strips, cam2,
        lay.p2.x, lay.p2.y, lay.p2.w, lay.p2.h, false);
      c.restore();
      c.fillStyle = 'rgba(255,255,255,.85)';
      c.fillRect(0, lay.dividerY - 2, VW, 4);
    } else if (n === 2 && match.options && match.options.mode === 'local') {
      // 2P local split-screen, each camera centre-locked on its player.
      const baseScale = (VH / 720) * 0.72;
      for (let i = 0; i < 2; i++) {
        const cam = cameraFor(match, 'split' + i, [match.nukes?.find(nk=>nk.owner===i) ? {...match.players[i],x:match.nukes.find(nk=>nk.owner===i).x-24,y:match.nukes.find(nk=>nk.owner===i).y-36} : match.players[i]],
          VW / 2, VH, baseScale, false, lookFor(match, i), dt);
        drawViewport(c, match, theme, mood, strips, cam, i * VW / 2, 0, VW / 2, VH, false);
      }
      c.fillStyle = 'rgba(255,255,255,.85)';
      c.fillRect(VW / 2 - 2, 0, 4, VH);
    } else {
      // Single view (CPU / online): follow the local player.
      const focus = clampR(
        (match.options && (match.options.localPlayerIndex != null
          ? match.options.localPlayerIndex : match.options.focusPlayer)) || 0,
        0, n - 1);
      const cam = cameraFor(match, 'single', [match.nukes?.find(nk=>nk.owner===focus) ? {...match.players[focus],x:match.nukes.find(nk=>nk.owner===focus).x-24,y:match.nukes.find(nk=>nk.owner===focus).y-36} : match.players[focus]],
        VW, VH, VH / 720, false, lookFor(match, focus), dt);
      drawViewport(c, match, theme, mood, strips, cam, 0, 0, VW, VH, false);
    }
    // V13.2 Combo-Zaehler: poppt oben mittig, eskaliert mit der Serie.
    if (match.comboFx && match.comboFx.life > 0) {
      const fx = match.comboFx;
      const age = 1 - fx.life / fx.maxLife;
      const pop = 1 + Math.max(0, 0.45 - age * 2.2);
      c.save();
      c.translate(VW / 2, 64);
      c.scale(pop, pop);
      c.globalAlpha = clampR(fx.life / 0.45, 0, 1);
      c.font = `900 ${30 + Math.min(22, fx.count * 3)}px system-ui, sans-serif`;
      c.textAlign = 'center';
      c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.55)';
      const txt = fx.count + '× KOMBO!';
      c.strokeText(txt, 0, 0);
      c.fillStyle = fx.count >= 5 ? '#ff4757' : fx.count >= 3 ? '#ff7a00' : '#ffd83d';
      c.fillText(txt, 0, 0);
      c.restore();
    }
    if (face) {
      drawFaceHud(c, match, theme, 0, false);
      drawFaceHud(c, match, theme, 1, true);
    } else {
      drawMinimap(c, match, theme);
    }
    // V12 per-player Map Preview: transparent, own colour, symbols only.
    // V13.2 (Leon): eingeblendete Map minimalistisch + schoen -
    // abgerundetes transparentes Panel in eigener Spielerfarbe,
    // duenne Terrain-Linie (keine Plattformen), Ranken + Seil-Arrow,
    // Sprite-Flamme, Gegner nur als winzige Punkte, Spieler als
    // Mini-Held-Icons (du gross mit Ring, Gegner kleiner).
    const drawMapPreviews = onlyIndex => match.players.forEach((pl,i)=>{
      if(!pl.mapPreview)return;
      if (onlyIndex != null && i !== onlyIndex) return;
      const col=playerColor(i, match);
      const w=Math.min(VW*0.78,820),h=Math.min(VH*0.60,380),x=(VW-w)/2,y=(VH-h)/2-26;
      const tx=wx=>x+26+(wx/match.course.width)*(w-52);
      const ty=wy=>y+34+clampR((wy+760)/1480,0,1)*(h-58);
      c.save();
      const grad=c.createLinearGradient(0,y,0,y+h);
      grad.addColorStop(0,'rgba(14,22,42,.72)');
      grad.addColorStop(1,'rgba(8,12,26,.78)');
      c.fillStyle=grad;
      c.beginPath(); c.roundRect(x,y,w,h,20); c.fill();
      c.strokeStyle=col; c.lineWidth=2.6; c.stroke();
      c.save();
      c.beginPath(); c.roundRect(x,y,w,h,20); c.clip();
      // Terrain silhouette line only.
      c.beginPath();
      let pen=false;
      for(let wx=0;wx<=match.course.width;wx+=TILE/2){
        const th=terrainHeightAt(match.course,Math.min(wx,match.course.width-1));
        if(th===Infinity){pen=false;continue;}
        if(!pen){c.moveTo(tx(wx),ty(th));pen=true;}else c.lineTo(tx(wx),ty(th));
      }
      c.strokeStyle=rgba(theme.top,0.95); c.lineWidth=3; c.lineJoin='round'; c.stroke();
      // Vines + deployed rope (flashing arrow), nothing else static.
      c.strokeStyle='rgba(81,207,102,.85)'; c.lineWidth=3; c.lineCap='round';
      for(const v of match.course.climbables||[]){
        const vx=v.w?v.x+v.w/2:v.x;
        const vTop=v.topY!=null?v.topY:(v.y||0);
        const vBot=v.bottomY!=null?v.bottomY:vTop+(v.h||192);
        c.beginPath();c.moveTo(tx(vx),ty(vTop));c.lineTo(tx(vx),ty(vBot));c.stroke();
      }
      c.strokeStyle='rgba(232,189,133,.95)';
      for(const sol of match.solids||[])if(sol.type==='ropeArrow'&&sol.used){
        c.save();c.globalAlpha=Math.sin((match.elapsed||0)*10)>0?1:.3;c.setLineDash([5,5]);
        c.beginPath();c.moveTo(tx(sol.x+24),ty(sol.y));c.lineTo(tx(sol.x+24),ty(sol.y-384));c.stroke();
        c.setLineDash([]);c.fillStyle='#ffe1a8';c.font='900 15px system-ui';c.textAlign='center';
        c.fillText('▲',tx(sol.x+24),ty(sol.y-384));c.restore();
      }
      for(const r of match.ropes||[]){
        c.beginPath();c.moveTo(tx(r.x),ty(r.topY||0));c.lineTo(tx(r.x),ty(r.bottomY||0));c.stroke();
      }
      // Enemies: tiny quiet dots only.
      c.fillStyle='rgba(255,110,110,.75)';
      for(const e of match.enemies||[])if(e.state!=='dead'){
        c.beginPath();c.arc(tx(e.x+21),ty(e.y+21),3,0,TAU);c.fill();
      }
      // Sprite flame.
      if(match.star?.active){
        const pulse=1+Math.sin((match.elapsed||0)*5)*0.14;
        drawGlow(c,tx(match.star.x),ty(match.star.y),34*pulse,'#45d2ff',0.75);
        drawImage(c,sprites.flame[0],tx(match.star.x)-17*pulse,ty(match.star.y)-18*pulse,34*pulse,36*pulse);
      }
      // Players as hero icons: you big + ring + DU, opponents smaller.
      match.players.forEach((o,j)=>{
        if(o.eliminated)return;
        drawPlayerIcon(c,match,o,j,tx(center(o).x),ty(center(o).y),j===i?21:16,j===i);
        c.font='900 12px system-ui';c.textAlign='center';
        c.fillStyle=j===i?'#ffffff':playerColor(j,match);
        c.strokeStyle='rgba(0,0,0,.65)';c.lineWidth=3;
        const label=j===i?'DU':playerLabel(j,match);
        c.strokeText(label,tx(center(o).x),ty(center(o).y)-(j===i?30:25));
        c.fillText(label,tx(center(o).x),ty(center(o).y)-(j===i?30:25));
      });
      c.restore();
      c.fillStyle=col;c.font='900 15px system-ui';c.textAlign='left';
      c.fillText('🗺 MAP · '+playerLabel(i,match),x+18,y+24);
      c.restore();
    });
    if (face) {
      // Preview + overlays per half in each player's orientation.
      const fullH = VH;
      VH = fullH - Math.floor(fullH / 2);
      c.save(); c.translate(0, Math.floor(fullH / 2));
      drawMapPreviews(0); drawOverlays(c, match); c.restore();
      VH = Math.floor(fullH / 2);
      c.save();
      c.translate(VW / 2, VH / 2); c.rotate(Math.PI); c.translate(-VW / 2, -VH / 2);
      drawMapPreviews(1); drawOverlays(c, match); c.restore();
      VH = fullH;
    } else {
      drawMapPreviews(null);
      drawOverlays(c, match);
    }
  }

  // V12.1 per-half HUD/minimap strip in the player's own orientation
  // (P2 strip drawn rotated 180° at the physical top edge).
  function drawFaceHud(c, match, theme, i, rotated) {
    const half = Math.floor(VH / 2);
    const stripH = Math.max(34, Math.min(54, half * 0.22));
    c.save();
    if (rotated) {
      c.translate(VW / 2, half / 2); c.rotate(Math.PI);
      c.translate(-VW / 2, -half / 2);
    } else {
      c.translate(0, half);
    }
    const y = (rotated ? half : VH - half) - stripH;
    c.fillStyle = 'rgba(10,16,30,.88)';
    c.fillRect(0, y, VW, stripH);
    const pl = match.players[i];
    const col = playerColor(i, match);
    c.fillStyle = col;
    c.font = '900 15px system-ui, sans-serif';
    c.textAlign = 'left';
    const starsToWin = (match.options && match.options.starsToWin) || 5;
    const lives = pl.lives === Infinity ? '∞' : String(Math.max(0, pl.lives || 0));
    c.fillText(`${playerLabel(i, match)} ${charLabel(pl.character)} ` +
      `★ ${playerScore(pl)}/${starsToWin} ♥ ${lives}`, 12, y + stripH / 2 + 5);
    // Compact minimap: course-width line with star + player dots.
    const mapX = Math.min(240, VW * 0.34), mapW = VW - mapX - 14;
    const toX = wx => mapX + (wx / (match.course.width || 1)) * mapW;
    c.strokeStyle = 'rgba(255,255,255,.35)';
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(mapX, y + stripH / 2);
    c.lineTo(mapX + mapW, y + stripH / 2); c.stroke();
    if (match.star && match.star.active) {
      drawGlow(c, toX(match.star.x), y + stripH / 2, 20, '#45d2ff', 0.8);
      c.fillStyle = '#45d2ff';
      c.beginPath(); c.arc(toX(match.star.x), y + stripH / 2, 5, 0, TAU); c.fill();
    }
    match.players.forEach((o, j) => {
      if (!isPlayerAlive(o)) return;
      drawPlayerIcon(c, match, o, j, toX(center(o).x), y + stripH / 2, j === i ? 11 : 9, j === i);
    });
    // V13.2 Cooldowns in eigener Haelfte, ueber der Leiste.
    drawCooldowns(c, match, pl, i, 14, y - 22, 1);
    c.restore();
  }

  return {
    setViewport(w, h) {
      VW = Math.max(320, Math.round(w)); VH = Math.max(320, Math.round(h));
      canvas.width = VW; canvas.height = VH;
      vignette.width = VW; vignette.height = VH;
      const g = vignette.getContext('2d');
      const grad = g.createRadialGradient(VW / 2, VH / 2, VH * 0.42, VW / 2, VH / 2, VH * 0.95);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(5,8,20,${LIGHTING_V63.vignetteAlpha})`); // V63 weich
      g.fillStyle = grad; g.fillRect(0, 0, VW, VH);
      lightMask.width = VW; lightMask.height = VH;
    },
    viewport() { return { w: VW, h: VH }; },
    // V11 zoom: one setting for all viewports (fair), clamped
    // 1.0-1.6, default 1.25. HUD/touch are screen-space, unzoomed.
    // The 3-4P shared camera may zoom out below this to fit everyone.
    setZoom(z) {
      if (Number.isFinite(Number(z))) userZoom = clampZoom(z);
      return userZoom;
    },
    getZoom() { return userZoom; },
    // V11 lookahead feeding, 4 directions (alternatives:
    // match.inputs[i] / player.input / player.lookLeft|Right|Up|Down
    // or lookX/lookY, read live each frame). Shared 3-4P camera uses
    // the first living player's look, moderately clamped.
    setLookInputs(inputs) { lookInputs = Array.isArray(inputs) ? inputs : null; },
    setPhotoCamera(cam) { photoCam = cam ? {...cam} : null; return photoCam; }, // V55
    photoCamera() { return photoCam ? {...photoCam} : null; },
    setLook(playerIndex, left, right, up = false, down = false) {
      const i = Math.floor(playerIndex) || 0;
      if (i >= 0 && i < lookOverride.length) {
        lookOverride[i] = (left || right || up || down)
          ? { left: !!left, right: !!right, up: !!up, down: !!down } : null;
      }
    },
    // Last computed camera per viewport (debug / integration).
    cameras() { return { ...lastCameras }; },
    setBackdropEnabled(on) { backdropEnabled = !!on; },
    // V14 adaptive quality (Desktop/Android/iOS): thins ambient
    // particles + kulisse vignettes under frame pressure.
    setQuality(q) {
      qualityFactor = q === 'lite' ? 0.45 : q === 'balanced' ? 0.75 : 1;
      return qualityFactor;
    },
    quality() { return qualityFactor; },
    use3D() { return use3D; },
    prewarm3d(ids) { if (renderer3d) renderer3d.prewarm(ids); }, // V41 Lag-Fix
    draw(match) {
      if (!match || !match.course || !match.players || !match.players.length) return;
      items3d = []; collect3d = true;
      drawScene(ctx, match);
      if (use3D) renderer3d.draw(items3d, VW, VH);
      collect3d = false;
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
