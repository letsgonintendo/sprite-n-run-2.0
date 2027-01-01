// Sprite N Run 2.0 – Map-/Charakter-/Mod-Editor (online-199).
// DOM-Overlay, komplett eigenstaendig (Styles kommen aus diesem
// Modul, styles.css bleibt unberuehrt). Die Palette wird live aus
// der Registry in maps.js gebaut: jedes dort registrierte
// Element/Asset erscheint automatisch hier, ohne zweite Liste.
// Mods sind reine Daten/Assets – fremder Code wird nie
// ausgefuehrt (kein eval, kein innerHTML mit Mod-Texten, Bilder
// nur als gepruefte data:image-URLs oder relative Pfade).
import {
  MAPS, mapElementPalette, registerMapElement,
  registerAssetElements, normalizeCustomMap,
  normalizeCustomCharacter, validateModPackage,
  logicalSpawnsForMap, applyMapOptions,
} from './maps.js?v=online-201';

const LS_MAPS = 'snr2-customMaps';
const LS_CHARS = 'snr2-customCharacters';
const LS_MODS = 'snr2-mods';
const LS_DRAFT = 'snr2-editorDraft';
const CELL = 16; // Canvas-Backingstore: Pixel je Tile
// Vorschau-Verhaeltnisse (Leon online-199): oben im
// Viewport, standardmaessig 16:9 gelockt. Manuelle
// Aufloesung wird auf ganze Pixel heruntergerechnet,
// ab .5 nach oben, darunter nach unten (round half up).
export const PREVIEW_RATIOS = Object.freeze([
  '16:9','16:10','4:3','9:16','10:16','3:4']);
export function roundHalfUpPixel(v) {
  return Math.max(1, Math.round(Number(v) || 0));
}
export function previewResolutionFor({ ratio = '16:9',
    width = 1280, height = 720, locked = true,
    availableWidth = 0, availableHeight = 0 } = {}) {
  const r = PREVIEW_RATIOS.includes(ratio) ? ratio : '16:9';
  const [rw, rh] = r.split(':').map(Number);
  let w = roundHalfUpPixel(Math.max(16, Number(width) || 1280));
  let h = locked ? roundHalfUpPixel(w * rh / rw)
    : roundHalfUpPixel(Math.max(16, Number(height) || 720));
  let displayWidth = w, displayHeight = h;
  const aw = Number(availableWidth) || 0;
  const ah = Number(availableHeight) || 0;
  if (aw > 0 && displayWidth > aw) {
    displayWidth = roundHalfUpPixel(aw);
    displayHeight = locked
      ? roundHalfUpPixel(displayWidth * rh / rw)
      : roundHalfUpPixel(h * displayWidth / w);
  }
  if (ah > 0 && displayHeight > ah) {
    displayHeight = roundHalfUpPixel(ah);
    displayWidth = locked
      ? roundHalfUpPixel(displayHeight * rw / rh)
      : roundHalfUpPixel(w * displayHeight / h);
  }
  return { ratio: r, locked: !!locked, width: w, height: h,
    displayWidth, displayHeight };
}
export const EDITOR_DRAW_OVERLAY_SPEC=Object.freeze({
 overlay:true,drawSliders:true,magnifierTapToPlace:true,
 magnifierDragPlace:true,magnifierPinchResize:true,
 symbols:Object.freeze(['draw','erase','switch-object','magnifier']),
 greyedWhileDrawing:true,coloredWhenTapped:true,
 objectListPreview:true,tapObjectThenDraw:true});
export function magnifierPinchSize(startSize,startDist,dist){
 if(!(startDist>0)||!(dist>0))return clamp(Math.round(startSize)||190,110,420);
 return clamp(Math.round(startSize*dist/startDist),110,420);}
const ANIM_SLOTS = [
  ['idle', 'Idle (Stehen)'], ['run', 'Run (Laufen)'],
  ['sprint', 'Sprint'], ['jump', 'Jump (Springen)'],
  ['attack', 'Attack (Angriff)'],
];
const TOOLS = [
  ['select', '🖱 Auswählen / Ziehen'],
  ['tile', '🧱 Tile malen'], ['spawn', '👤 Spawn setzen'],
  ['element', '🌿 Element setzen'],
  ['draw', '✏️ Frei zeichnen'], ['hitbox', '🎯 Hitbox zeichnen'],
  ['physics', '🧲 Physics auftragen'],
  ['effect', '✨ Effekt auftragen'],
  ['erase', '⌫ Radieren'],
];
// Vorhandene Spiel-Physics (basic.js BLOCK_TYPES / Objekte).
// Per Drag&Drop (gedrueckt halten, Maus + Touch) auf Objekte,
// Zeichnungen, Hitboxen oder Tiles ziehen; Stacken moeglich.
const PHYSICS_DEFS = [
  { id: 'none', name: 'Keine Kollision / Deko', icon: '👻',
    char: '.', desc: 'Nur sichtbar, kein Widerstand' },
  { id: 'solid', name: 'Fest / Cube', icon: '🧱', char: '#',
    desc: 'Solider Block, Wand + Boden' },
  { id: 'one-way', name: 'Plattform einseitig', icon: '▬',
    char: '=', desc: 'Von unten durch, von oben stehen' },
  { id: 'breakable', name: 'Bröckel-Block', icon: '▦', char: 'B',
    desc: 'Bricht, erscheint wieder',
    params: { hits: 2, respawn: 8 } },
  { id: 'chest', name: 'Item-Box / Truhe', icon: '?', char: '?',
    desc: 'Fest, gibt Item' },
  { id: 'portal-base', name: 'Portal-Sockel', icon: '🌀',
    char: 'P', desc: 'Fester Portal-Unterbau' },
  { id: 'portal', name: 'Portal (Teleport)', icon: '🌀',
    element: 'portal', desc: 'Paarweise teleportieren',
    params: { pair: 1 } },
  { id: 'death-hole', name: 'Todesloch / Grube', icon: '🕳',
    char: 'H', desc: 'Reinfallen = KO / Respawn' },
  { id: 'ladder', name: 'Leiter (Klettern)', icon: '🪜',
    char: 'L', desc: 'Hoch/runter klettern' },
  { id: 'coin', name: 'Münze (einsammeln)', icon: '🪙',
    element: 'coin', desc: 'Berühren sammelt ein' },
  { id: 'sprite', name: 'Sprite (einsammeln)', icon: '✨',
    element: 'sprite', desc: 'Sammelziel' },
  { id: 'can', name: 'Power-Dose', icon: '🥫', element: 'can',
    desc: 'Trinken / werfen' },
  { id: 'item', name: 'Item', icon: '🎁', element: 'item',
    desc: 'Aufnehmbares Item' },
  { id: 'enemy', name: 'Gegner-Spawn', icon: '👾',
    element: 'enemy', desc: 'Gegner erscheint hier' },
  { id: 'player-spawn', name: 'Spieler-Spawn', icon: '👤',
    element: 'player-spawn', desc: 'Start-/Respawnpunkt' },
  { id: 'gravity', name: 'Schwerkraft-Zone', icon: '🌍',
    desc: 'Gravity-Faktor im Bereich',
    params: { gravityScale: 0.5 } },
  { id: 'friction', name: 'Reibung / Rutschen', icon: '🧊',
    desc: 'Friction-Faktor (klein = rutschig)',
    params: { frictionScale: 0.25 } },
  { id: 'bounce', name: 'Rückstoß / Bounce', icon: '🏀',
    desc: 'Abprallen wie Knockback-Bounce',
    params: { bounce: 1.4 } },
  { id: 'damage', name: 'Schaden / Spike', icon: '💥',
    desc: 'Prozent-Schaden bei Kontakt',
    params: { damage: 10 } },
];
const physicsDef = id =>
  PHYSICS_DEFS.find(d => d.id === id) || PHYSICS_DEFS[0];
// Vorhandene Effekt-Arten des Spiels (Glow/Flash/Sparks/...).
// Effekte lassen sich auf Objekten stacken und einzeln
// entfernen / umsortieren (Reihenfolge = Stack-Reihenfolge).
const EFFECT_DEFS = [
  { id: 'glow', name: 'Glow / Leuchten', icon: '💡' },
  { id: 'flash', name: 'Flash / Blitz', icon: '⚡' },
  { id: 'sparks', name: 'Funken (Sparks)', icon: '✨' },
  { id: 'smoke', name: 'Rauch (Smoke)', icon: '💨' },
  { id: 'ring', name: 'Ring / Schockwelle', icon: '⭕' },
  { id: 'flames', name: 'Flammen', icon: '🔥' },
  { id: 'trail', name: 'Trail / Nachbild', icon: '🌠' },
  { id: 'shake', name: 'Shake / Wackeln', icon: '📳' },
  { id: 'shield-glow', name: 'Schild-Glow', icon: '🛡' },
  { id: 'particles', name: 'Partikel', icon: '🎆' },
];
const effectDef = id =>
  EFFECT_DEFS.find(d => d.id === id) || EFFECT_DEFS[0];
const MAP_MIN_W = 8, MAP_MAX_W = 320;
const MAP_MIN_H = 8, MAP_MAX_H = 120;
// Diese Typen landen beim Speichern/Testen in den klassischen
// Map-Feldern (coins/sprites/spawns), der Rest in elements[].
const LEGACY_TYPES = new Set(['coin', 'sprite', 'player-spawn']);
const BUILTIN_IDS = new Set(mapElementPalette().map(d => d.id));

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const num = (v, d = 0) => {
  const n = Number(v); return Number.isFinite(n) ? n : d;
};
const clone = v => JSON.parse(JSON.stringify(v));
const uid = p => `${p}-${Date.now().toString(36)}-` +
  Math.random().toString(36).slice(2, 7);
const slug = s => String(s || 'element').toLowerCase()
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
  .replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '').slice(0, 40) || 'element';

// Nur Bilder, die normalizeCustomMap/-Character auch behalten
// (data:image bis 2,5 MB Text) oder harmlose relative Pfade.
const SAFE_DATA_IMG =
  /^data:image\/(png|jpeg|webp|gif);base64,[a-zA-Z0-9+/=]+$/;
function safeImageSrc(v) {
  if (typeof v !== 'string' || !v) return '';
  if (SAFE_DATA_IMG.test(v) && v.length <= 2_500_000) return v;
  if (/^[\w][\w./-]*$/.test(v) && !v.includes('..') &&
      v.length <= 500) return v;
  return '';
}

function readStore(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    const parsed = v ? JSON.parse(v) : fallback;
    return parsed ?? fallback;
  } catch { return fallback; }
}
function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    setStatus(`⚠ Speichern fehlgeschlagen (${key}): ` +
      'Speicher voll? Große Bilder verkleinern.', true);
    return false;
  }
}
const readList = key => {
  const v = readStore(key, []);
  return Array.isArray(v) ? v : [];
};

// ---------- Physics / Effekte / Hitboxen / Zeichnungen ----------
// Alle vier liegen als eigene Felder in den Map-Daten
// (map.physics / map.effects / map.hitboxes / map.drawings)
// und zusaetzlich als Stack am jeweiligen Objekt
// (obj.physics, obj.physicsStack, obj.effects), damit Spiel
// und Editor sie ohne Suchen lesen koennen. Nur Daten:
// IDs kommen aus den Listen oben, Zahlen werden geklemmt.
const PARAM_KEYS = ['gravityScale', 'frictionScale', 'bounce',
  'damage', 'respawn', 'hits', 'pair', 'strength', 'start',
  'duration', 'count'];
function sanitizeParams(input = {}) {
  const out = {};
  for (const k of PARAM_KEYS)
    if (input[k] !== undefined)
      out[k] = clamp(num(input[k]), -100, 10000);
  if (/^#[0-9a-f]{6}$/i.test(input.color || ''))
    out.color = input.color;
  return out;
}
const safeId = (v, prefix) =>
  /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(v || '') ? v : uid(prefix);
const safeColor = (v, d = '#ff4f7b') =>
  /^#[0-9a-f]{6}$/i.test(v || '') ? v : d;
function sanitizePoints(points) {
  return (Array.isArray(points) ? points : []).slice(0, 2000)
    .filter(p => p && Number.isFinite(Number(p.x)) &&
      Number.isFinite(Number(p.y)))
    .map(p => ({ x: clamp(num(p.x), -50, 1000),
      y: clamp(num(p.y), -50, 1000) }));
}
function sanitizeShape(s, kind) {
  const shape = ['rect', 'circle', 'polygon', 'free', 'line',
    'pixel'].includes(s?.shape) ? s.shape
    : kind === 'hitbox' ? 'rect' : 'free';
  const out = {
    id: safeId(s?.id, kind === 'hitbox' ? 'hit' : 'draw'),
    name: String(s?.name || (kind === 'hitbox'
      ? 'Hitbox' : 'Zeichnung')).slice(0, 60),
    shape,
    x: clamp(num(s?.x), -50, 1000), y: clamp(num(s?.y), -50, 1000),
    w: clamp(num(s?.w, 2), 0.05, 500),
    h: clamp(num(s?.h, 2), 0.05, 500),
    r: clamp(num(s?.r, 1), 0.05, 250),
    points: sanitizePoints(s?.points),
    color: safeColor(s?.color,
      kind === 'hitbox' ? '#ff4f7b' : '#ffb703'),
    fill: !!s?.fill,
    opacity: clamp(num(s?.opacity, kind === 'hitbox' ? .35 : 1),
      0, 1),
    strokeWidth: clamp(num(s?.strokeWidth, .18), .02, 3),
    pixelSize: clamp(num(s?.pixelSize, .25), .05, 2),
    visible: s?.visible !== false,
    asset: safeImageSrc(s?.asset) || null,
    physics: PHYSICS_DEFS.some(d => d.id === s?.physics)
      ? s.physics : 'none',
  };
  if ((shape === 'polygon' || shape === 'free' ||
      shape === 'line' || shape === 'pixel') &&
      out.points.length) {
    const xs = out.points.map(p => p.x), ys = out.points.map(p => p.y);
    out.x = Math.min(...xs); out.y = Math.min(...ys);
    out.w = Math.max(.05, Math.max(...xs) - out.x);
    out.h = Math.max(.05, Math.max(...ys) - out.y);
  }
  return out;
}
function sanitizeStackEntry(e, kind) {
  const isPhysics = kind === 'physics';
  const defId = isPhysics ? e?.physics : e?.effect;
  const valid = isPhysics
    ? PHYSICS_DEFS.some(d => d.id === defId)
    : EFFECT_DEFS.some(d => d.id === defId);
  if (!valid) return null;
  const def = isPhysics ? physicsDef(defId) : effectDef(defId);
  return {
    id: safeId(e?.id, isPhysics ? 'phys' : 'fx'),
    [isPhysics ? 'physics' : 'effect']: defId,
    name: String(e?.name || def.name).slice(0, 60),
    targetType: ['element', 'drawing', 'hitbox', 'tile', 'map']
      .includes(e?.targetType) ? e.targetType : 'map',
    targetId: String(e?.targetId || '').slice(0, 100),
    x: e?.x === undefined ? null : clamp(num(e.x), -50, 1000),
    y: e?.y === undefined ? null : clamp(num(e.y), -50, 1000),
    params: sanitizeParams(e?.params || def.params || {}),
  };
}
function ensureMapCollections(map) {
  if (!map) return map;
  map.elements = Array.isArray(map.elements) ? map.elements : [];
  for (const e of map.elements) e.uid = e.uid || e.id || uid('el');
  map.drawings = (Array.isArray(map.drawings) ? map.drawings : [])
    .slice(0, 500).map(s => sanitizeShape(s, 'drawing'));
  map.hitboxes = (Array.isArray(map.hitboxes) ? map.hitboxes : [])
    .slice(0, 500).map(s => sanitizeShape(s, 'hitbox'));
  map.physics = (Array.isArray(map.physics) ? map.physics : [])
    .slice(0, 2000).map(e => sanitizeStackEntry(e, 'physics'))
    .filter(Boolean);
  map.effects = (Array.isArray(map.effects) ? map.effects : [])
    .slice(0, 2000).map(e => sanitizeStackEntry(e, 'effect'))
    .filter(Boolean);
  syncObjectStacks(map);
  return map;
}
// Master-Listen -> Stacks an den Objekten spiegeln.
function syncObjectStacks(map = state.map) {
  if (!map) return;
  const groups = [
    ['element', map.elements || [], e => e.uid],
    ['drawing', map.drawings || [], d => d.id],
    ['hitbox', map.hitboxes || [], h => h.id],
  ];
  for (const [type, objs, idOf] of groups)
    for (const obj of objs) {
      obj.physicsStack = (map.physics || [])
        .filter(p => p.targetType === type &&
          p.targetId === idOf(obj));
      obj.physics = obj.physicsStack[0]?.physics || 'none';
      obj.effects = (map.effects || [])
        .filter(p => p.targetType === type &&
          p.targetId === idOf(obj));
    }
}
// normalizeCustomMap kennt die neuen Felder (noch) nicht und
// klemmt die Map-Groesse: Editor-Daten danach wieder
// drueberlegen, damit nichts verloren geht (freie Groesse).
function mergeEditorMapData(target, source) {
  if (!target || !source) return target;
  const keep = ensureMapCollections(clone({
    elements: [], drawings: source.drawings,
    hitboxes: source.hitboxes, physics: source.physics,
    effects: source.effects,
  }));
  target.physics = keep.physics;
  target.effects = keep.effects;
  target.hitboxes = keep.hitboxes;
  target.drawings = keep.drawings;
  if (source.width) target.width = source.width;
  if (source.height) target.height = source.height;
  if (Array.isArray(source.grid)) target.grid = [...source.grid];
  if (Array.isArray(source.elements))
    target.elements = clone(source.elements);
  if (Array.isArray(source.backgroundLayers))
    target.backgroundLayers = clone(source.backgroundLayers);
  for (const e of target.elements || [])
    e.uid = e.uid || e.id || uid('el');
  syncObjectStacks(target);
  return target;
}

// ---------- Datenmodelle ----------
function blankCharacter() {
  return normalizeCustomCharacter({
    id: uid('char'), name: 'Eigener Charakter',
    animations: {}, hitbox: { w: 58, h: 109, offsetX: 0, offsetY: 0 },
  });
}
function characterHasContent(c) {
  return !!(c && (safeImageSrc(c.model) ||
    Object.values(c.animations || {}).some(a => safeImageSrc(a?.src))));
}
function defaultLayers(theme) {
  return [{
    id: uid('layer'), name: 'Himmel', src: '',
    color: theme?.skyTop || '#87ceeb', parallax: 0.2,
    opacity: 1, x: 0, y: 0, scale: 1, visible: true,
  }];
}
function newMap(width = 80, height = 30) {
  width = clamp(Math.round(width) || 80, MAP_MIN_W, MAP_MAX_W);
  height = clamp(Math.round(height) || 30, MAP_MIN_H, MAP_MAX_H);
  const grid = Array.from({ length: height },
    () => Array(width).fill('.'));
  for (let x = 0; x < width; x++) {
    grid[height - 1][x] = '#'; grid[height - 2][x] = '#';
  }
  const mid = Math.floor(width / 2);
  for (let x = mid - 6; x <= mid + 6; x++)
    grid[height - 7][x] = '=';
  const theme = clone(MAPS[0]?.theme || {});
  const map = {
    id: uid('map'), name: 'Eigene Map', width, height,
    grid: grid.map(r => r.join('')), theme,
    themeId: MAPS[0]?.id || '', elements: [],
    backgroundLayers: defaultLayers(theme),
    physics: [], effects: [], hitboxes: [], drawings: [],
    floorOff: false, custom: true,
  };
  applyLogicalSpawns(map, true);
  return ensureMapCollections(map);
}
// Klassische Felder (coins/sprites/spawns) als Editor-Elemente
// darstellen, damit alles einheitlich auswaehlbar/verschiebbar ist.
function legacyToElements(map) {
  const els = [...(map.elements || [])];
  const hasAt = (t, x, y) => els.some(e => e.type === t &&
    Math.round(e.x) === Math.round(x) &&
    (y == null || Math.round(e.y) === Math.round(y)));
  for (const [x, y] of map.coins || [])
    if (!hasAt('coin', x, y)) els.push(makeElement('coin', x, y));
  for (const [x, y] of map.sprites || [])
    if (!hasAt('sprite', x, y))
      els.push(makeElement('sprite', x, y));
  for (const x of map.spawns || [])
    if (!hasAt('player-spawn', x, null))
      els.push(makeElement('player-spawn', x,
        Math.max(0, surfaceRow(map, x) - 1)));
  return els;
}
function surfaceRow(map, x) {
  const g = map.grid || [];
  const xx = clamp(Math.round(x), 0, (map.width || 1) - 1);
  for (let y = 0; y < g.length; y++) {
    const c = g[y]?.[xx];
    if (c && c !== '.' && c !== 'L' && c !== '=') return y;
  }
  return Math.max(0, g.length - 1);
}
function mapFromTemplate(tpl) {
  const src = clone(tpl);
  const map = {
    id: uid('map'), name: `${src.name || 'Map'} (Kopie)`.slice(0, 60),
    width: src.width, height: src.grid?.length || 30,
    grid: [...(src.grid || [])], theme: clone(src.theme || {}),
    themeId: src.id || '', coins: src.coins || [],
    sprites: src.sprites || [], spawns: src.spawns || [],
    elements: [], backgroundLayers: defaultLayers(src.theme),
    physics: src.physics || [], effects: src.effects || [],
    hitboxes: src.hitboxes || [], drawings: src.drawings || [],
    floorOff: false, custom: true,
  };
  map.elements = legacyToElements(map);
  delete map.coins; delete map.sprites; delete map.spawns;
  return ensureMapCollections(map);
}
function mapFromSaved(saved) {
  const n = normalizeCustomMap(clone(saved || {}));
  const map = { ...n, themeId: saved?.themeId || '' };
  // Spielformat -> Editor: Element-Position ist im Spiel der
  // Mittelpunkt (Tile-Einheiten), Rotation in Radiant; im
  // Editor sind es Zell-Koordinaten und Grad.
  map.elements = (map.elements || []).map(e =>
    LEGACY_TYPES.has(e.type) ? { ...e, uid: uid('el') } : {
      ...e, uid: uid('el'), x: e.x - .5, y: e.y - .5,
      rotation: num(e.rotation) * 180 / Math.PI,
    });
  map.elements = legacyToElements(map);
  delete map.coins; delete map.sprites; delete map.spawns;
  delete map.ladders;
  // Freie Groesse + neue Felder aus den Rohdaten retten
  // (normalize klemmt/wirft sie sonst weg).
  if (saved?.width) map.width = clamp(Math.round(saved.width),
    MAP_MIN_W, MAP_MAX_W);
  if (saved?.height) map.height = clamp(Math.round(saved.height),
    MAP_MIN_H, MAP_MAX_H);
  if (Array.isArray(saved?.grid) && saved.grid.length) {
    map.grid = saved.grid.slice(0, map.height)
      .map(r => String(r).padEnd(map.width, '.')
        .slice(0, map.width));
    while (map.grid.length < map.height)
      map.grid.push('.'.repeat(map.width));
  }
  map.physics = saved?.physics || [];
  map.effects = saved?.effects || [];
  map.hitboxes = saved?.hitboxes || [];
  map.drawings = saved?.drawings || [];
  if (Array.isArray(saved?.backgroundLayers))
    map.backgroundLayers = clone(saved.backgroundLayers);
  return ensureMapCollections(map);
}
function deriveLadders(map) {
  const g = map.grid || [], out = [];
  const solid = (x, y) => {
    const c = g[y]?.[x];
    return !!c && c !== '.' && c !== 'L';
  };
  for (let x = 0; x < map.width; x++) {
    let top = -1;
    for (let y = 0; y <= g.length; y++) {
      if (g[y]?.[x] === 'L') { if (top < 0) top = y; continue; }
      if (top >= 0) {
        const bottom = y;
        out.push({
          x, top, bottom,
          topDir: solid(x - 1, top) ? -1 : solid(x + 1, top) ? 1 : 0,
          botDir: solid(x, bottom) ? 0
            : solid(x - 1, bottom) ? -1 : solid(x + 1, bottom) ? 1 : 0,
        });
        top = -1;
      }
    }
  }
  return out;
}
// Editor-Map -> speicher-/spielbares Format (vor normalize).
function prepareMap(map) {
  ensureMapCollections(map);
  const coins = [], sprites = [], spawns = [], elements = [];
  for (const e of map.elements || []) {
    const x = Math.round(e.x), y = Math.round(e.y);
    if (e.type === 'coin') coins.push([x, y]);
    else if (e.type === 'sprite') sprites.push([x, y]);
    else if (e.type === 'player-spawn') spawns.push(x);
    else elements.push({
      // Editor-Zelle -> Spiel-Mittelpunkt, Grad -> Radiant
      // (basic.js zeichnet mit ctx.rotate(e.rotation)).
      id: e.uid, type: e.type, x: e.x + .5, y: e.y + .5,
      scale: e.scale, opacity: e.opacity,
      rotation: num(e.rotation) * Math.PI / 180,
      count: e.count, variant: e.variant || '',
      asset: safeImageSrc(e.asset) || null,
      visible: e.visible !== false,
      flipX: !!e.flipX, flipY: !!e.flipY,
      physics: e.physics || 'none',
      physicsStack: clone(e.physicsStack || []),
      effects: clone(e.effects || []),
    });
  }
  return {
    id: map.id, name: map.name, width: map.width,
    height: map.height, grid: [...map.grid],
    theme: clone(map.theme || {}), themeId: map.themeId || '',
    coins, sprites, spawns, elements,
    ladders: deriveLadders(map),
    backgroundLayers: clone(map.backgroundLayers || []),
    // Leon: Physics/Effekte/Hitboxen/Zeichnungen in Map-Daten.
    physics: clone(map.physics || []),
    effects: clone(map.effects || []),
    hitboxes: clone(map.hitboxes || []),
    drawings: clone(map.drawings || []),
    floorOff: !!map.floorOff, custom: true,
  };
}
function normalizedMap() {
  const prepared = prepareMap(state.map);
  const out = applyMapOptions(
    normalizeCustomMap(clone(prepared)),
    { floorOff: !!state.map.floorOff, reducePlatforms: false });
  // Freie Groesse + neue Felder wieder drueberlegen; Boden-aus
  // auf dem ungeklemmten Grid anwenden.
  const floored = applyMapOptions(clone(prepared),
    { floorOff: !!state.map.floorOff, reducePlatforms: false });
  mergeEditorMapData(out, { ...prepared, grid: floored.grid });
  if (prepared.spawns.length >= 2) out.spawns = prepared.spawns;
  if (prepared.sprites.length) out.sprites = prepared.sprites;
  out.coins = prepared.coins;
  out.ladders = prepared.ladders;
  return out;
}
function applyLogicalSpawns(map, withSprites = false) {
  const logical = logicalSpawnsForMap({
    ...map, grid: map.grid, width: map.width,
  });
  map.elements = (map.elements || [])
    .filter(e => e.type !== 'player-spawn' &&
      !(withSprites && e.type === 'sprite'));
  for (const t of logical.playerTiles || [])
    map.elements.push(makeElement('player-spawn', t.x,
      Math.max(0, t.y - 1)));
  if (withSprites)
    for (const [x, y] of logical.sprites || [])
      map.elements.push(makeElement('sprite', x, y));
  return logical;
}
function paletteDef(id) {
  return mapElementPalette().find(d => d.id === id) || null;
}
function makeElement(type, x, y) {
  const def = paletteDef(type);
  const d = def?.defaults || {};
  return {
    uid: uid('el'), type, x, y,
    scale: clamp(num(d.scale, 1) || 1, 0.1, 8),
    opacity: clamp(num(d.opacity, 1), 0, 1),
    rotation: num(d.rotation, 0),
    count: clamp(Math.round(num(d.count, 1)) || 1, 1, 99),
    variant: String(d.variant || ''),
    asset: safeImageSrc(state.assetData[type]) ||
      safeImageSrc(def?.asset) || null,
  };
}

// ---------- Zustand ----------
let cfg = { onPlay: null, onClose: null, selection: null,
  saveSelection: null };
const state = {
  map: null, character: blankCharacter(),
  tool: 'tile', paletteId: 'ground',
  selectedElement: -1, selectedLayer: 0,
  selectedDrawing: -1, selectedHitbox: -1,
  selectedObject: { kind: 'none', index: -1 },
  activePhysics: 'solid', activeEffect: 'glow',
  draw: { shape: 'free', color: '#ff4f7b', fill: false,
    strokeWidth: .18, opacity: 1, pixelSize: .25,
    physics: 'none', effect: '' },
  hitboxShape: 'rect',
  magnifier: { on: true, shape: 'circle', zoom: 5, size: 190, x: null, y: null, placing: false },
  timeline: { time: 0, playing: false, anim: 'idle',
    duration: 10 },
  polygonDraft: null, shapeDraft: null,
  cursor: { x: 4, y: 4 }, hover: null, hoverPoint: null, zoom: 1,
  preview: { ratio: '16:9', locked: true, width: 1280, height: 720 },
  assetData: {}, customElementDefs: [],
  useCharacter: true, modName: 'Eigene Mod',
};
let root = null, refs = {}, isOpen = false;
let draftTimer = null, padTimer = 0, padPrev = [], padRepeatAt = 0;
const imgCache = new Map();

function imageFor(src) {
  const safe = safeImageSrc(src);
  if (!safe) return null;
  let img = imgCache.get(safe);
  if (!img) {
    img = new Image();
    img.onload = () => { drawMap(); drawPreview(); };
    img.src = safe;
    imgCache.set(safe, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}
function setStatus(text, isError = false) {
  if (!refs.status) return;
  refs.status.textContent = text;
  refs.status.style.color = isError ? '#ff9d9d' : '#bfe8ff';
}
function autosaveDraft() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    const ok = writeStore(LS_DRAFT, {
      map: state.map, character: state.character,
      tool: state.tool, paletteId: state.paletteId,
      assetData: state.assetData,
      customElementDefs: state.customElementDefs,
      draw: state.draw, hitboxShape: state.hitboxShape,
      magnifier: state.magnifier, preview: state.preview,
      activePhysics: state.activePhysics,
      activeEffect: state.activeEffect,
      useCharacter: state.useCharacter, modName: state.modName,
      savedAt: Date.now(),
    });
    if (ok && refs.draftInfo)
      refs.draftInfo.textContent = 'Entwurf automatisch ' +
        'gespeichert ' + new Date().toLocaleTimeString('de-DE');
  }, 400);
}
function loadDraft() {
  const d = readStore(LS_DRAFT, null);
  if (!d?.map?.grid) return false;
  try {
    state.map = mapFromSaved(d.map);
    // mapFromSaved normalisiert; Editor-Elemente des Entwurfs
    // (inkl. coin/sprite/spawn) haben Vorrang:
    if (Array.isArray(d.map.elements))
      state.map.elements = d.map.elements.map(e => ({
        ...makeElement(e.type, e.x, e.y), ...e,
        uid: e.uid || uid('el'),
      }));
    state.map.backgroundLayers =
      clone(d.map.backgroundLayers || state.map.backgroundLayers);
    state.map.floorOff = !!d.map.floorOff;
    ensureMapCollections(state.map);
    if (d.draw) state.draw = { ...state.draw, ...d.draw };
    if (d.magnifier)
      state.magnifier = { ...state.magnifier, ...d.magnifier };
    if (d.preview)
      state.preview = { ...state.preview, ...d.preview };
    state.hitboxShape = d.hitboxShape || state.hitboxShape;
    state.activePhysics = d.activePhysics || state.activePhysics;
    state.activeEffect = d.activeEffect || state.activeEffect;
    state.character = normalizeCustomCharacter(d.character || {});
    state.tool = d.tool || 'tile';
    state.paletteId = d.paletteId || 'ground';
    state.assetData = d.assetData || {};
    state.customElementDefs = d.customElementDefs || [];
    for (const def of state.customElementDefs)
      registerMapElement(def);
    for (const [id, src] of Object.entries(state.assetData))
      if (!paletteDef(id) && safeImageSrc(src))
        registerAssetElements([{ id, name: id, src }]);
    state.useCharacter = d.useCharacter !== false;
    state.modName = d.modName || 'Eigene Mod';
    return true;
  } catch { return false; }
}

// ---------- Styles + Geruest (nur in diesem Modul) ----------
const CSS = `
#snr2MapEditor{position:fixed;inset:0;z-index:9999;display:none;
 background:rgba(4,10,24,.96);color:#eef6ff;overflow:auto;
 font:15px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;
 -webkit-text-size-adjust:100%}
#snr2MapEditor.open{display:block}
#snr2MapEditor *{box-sizing:border-box}
#snr2MapEditor .ed-wrap{max-width:none;margin:0 auto;padding:6px;
 display:flex;flex-direction:column;gap:6px;height:100dvh}
#snr2MapEditor header{display:flex;flex-wrap:wrap;gap:6px;
 align-items:center;padding:6px 8px;background:#2b2b2b;
 border:1px solid #454545;border-radius:6px}
#snr2MapEditor .ed-area-label{font-size:11px;font-weight:700;
 letter-spacing:.08em;text-transform:uppercase;color:#f5a623;
 margin:0 0 6px}
#snr2MapEditor h2{margin:0;font-size:22px;flex:1 1 auto}
#snr2MapEditor h3{margin:4px 0 8px;font-size:16px}
#snr2MapEditor button,#snr2MapEditor select,
#snr2MapEditor input,#snr2MapEditor textarea{
 font:inherit;color:#eef6ff;background:#16324f;
 border:1px solid #3d6b96;border-radius:10px;padding:8px 10px;
 min-height:42px}
#snr2MapEditor button{cursor:pointer;font-weight:600}
#snr2MapEditor button:hover{background:#1e4470}
#snr2MapEditor button.primary{background:#0d7a3e;border-color:#25b765}
#snr2MapEditor button.danger{background:#6e1f2a;border-color:#b23a4a}
#snr2MapEditor button[aria-pressed="true"]{
 background:#b26a00;border-color:#ffb703;color:#fff}
#snr2MapEditor :focus-visible{outline:3px solid #ffb703;
 outline-offset:2px}
#snr2MapEditor .ed-main{display:grid;gap:6px;flex:1 1 auto;
 min-height:0;
 grid-template-columns:300px minmax(0,1fr) 360px;
 grid-template-areas:"outliner viewport properties";
 align-items:stretch}
#snr2MapEditor .ed-outliner{grid-area:outliner;overflow:auto;
 min-height:0}
#snr2MapEditor .ed-viewport{grid-area:viewport;min-width:0;
 overflow:auto;min-height:0}
#snr2MapEditor .ed-side{grid-area:properties;overflow:auto;
 min-height:0}
#snr2MapEditor .ed-timeline{background:#232323;flex:0 0 auto;
 border:1px solid #454545;border-radius:6px;padding:8px}
#snr2MapEditor .ed-panel{background:#2e2e2e;
 border:1px solid #454545;border-radius:6px;padding:10px}
#snr2MapEditor .ed-row{display:flex;flex-wrap:wrap;gap:6px;
 align-items:center;margin:6px 0}
#snr2MapEditor .ed-row>label{flex:1 1 110px}
#snr2MapEditor .ed-row>input,#snr2MapEditor .ed-row>select{
 flex:1 1 90px;min-width:0}
#snr2MapEditor .ed-tools{display:grid;grid-template-columns:1fr 1fr;
 gap:6px;margin-bottom:8px}
#snr2MapEditor .ed-group{margin:10px 0}
#snr2MapEditor .ed-group h4{margin:0 0 5px;font-size:13px;
 text-transform:uppercase;letter-spacing:.06em;color:#9fd0ff}
#snr2MapEditor .ed-palette{display:flex;flex-wrap:wrap;gap:5px}
#snr2MapEditor .ed-pal{display:flex;align-items:center;gap:5px;
 padding:6px 8px;min-height:40px;font-weight:500;font-size:13px}
#snr2MapEditor .ed-pal img{width:22px;height:22px;
 object-fit:contain;border-radius:4px}
#snr2MapEditor .ed-canvas-box{overflow:auto;border:1px solid #2b4f74;
 border-radius:12px;background:#071426;max-height:72vh}
#snr2MapEditor canvas.ed-map{display:block;margin:0 auto;
 touch-action:none;cursor:crosshair}
#snr2MapEditor .ed-preview-bar{position:sticky;top:0;z-index:6;
 display:flex;flex-wrap:wrap;gap:6px;align-items:center;
 background:#2b2b2b;border:1px solid #454545;border-radius:6px;
 padding:6px;margin:6px 0}
#snr2MapEditor .ed-preview-bar input[type=number]{width:92px}
#snr2MapEditor canvas.ed-preview{display:block;margin:6px auto;
 background:#0a1c33;border:1px solid #2b4f74;border-radius:12px;
 max-width:100%;height:auto}
#snr2MapEditor .ed-status{min-height:22px;margin:4px 2px;
 font-weight:600}
#snr2MapEditor .ed-hint{color:#a9c6e2;font-size:13px;margin:4px 0}
#snr2MapEditor details{margin-bottom:10px}
#snr2MapEditor summary{cursor:pointer;font-weight:700;
 padding:8px 4px;min-height:42px}
#snr2MapEditor .ed-list{display:grid;gap:5px;margin:6px 0}
#snr2MapEditor .ed-item{display:flex;gap:5px;align-items:center;
 background:#102a47;border:1px solid #2b4f74;border-radius:10px;
 padding:5px}
#snr2MapEditor .ed-item.sel{border-color:#ffb703}
#snr2MapEditor .ed-item .grow{flex:1 1 auto;min-width:0;
 overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
 text-align:left}
#snr2MapEditor .ed-item button{min-height:38px;padding:5px 8px}
#snr2MapEditor textarea{width:100%;min-height:110px;
 font:12px/1.35 ui-monospace,monospace}
#snr2MapEditor .ed-issues{margin:6px 0;padding-left:20px}
#snr2MapEditor .ed-issues .err{color:#ff9d9d}
#snr2MapEditor .ed-issues .warn{color:#ffd27d}
#snr2MapEditor .ed-issues .ok{color:#8df0ae}
#snr2MapEditor input[type="color"]{padding:2px;min-height:42px}
#snr2MapEditor input[type="range"]{padding:0}
#snr2MapEditor input[type="checkbox"]{width:24px;height:24px;
 min-height:24px;flex:0 0 auto}
#snr2MapEditor .ed-chip-list{display:grid;gap:5px;margin:6px 0}
#snr2MapEditor .ed-chip{display:flex;gap:7px;align-items:center;
 text-align:left;width:100%;background:#3a3a3a;border:1px solid #555;
 border-radius:6px;padding:7px 9px;cursor:grab;touch-action:none;
 user-select:none;-webkit-user-select:none}
#snr2MapEditor .ed-chip:active{cursor:grabbing}
#snr2MapEditor .ed-chip[aria-pressed="true"]{
 background:#7a4a12;border-color:#f5a623}
#snr2MapEditor .ed-chip .chip-name{font-weight:700;flex:1 1 auto}
#snr2MapEditor .ed-chip .chip-desc{display:block;font-weight:400;
 font-size:12px;color:#c8d6e5}
#snr2MapEditor .ed-drag-ghost{position:fixed;z-index:10001;
 pointer-events:none;background:#7a4a12;color:#fff;
 border:2px solid #f5a623;border-radius:8px;padding:8px 12px;
 font-weight:700;transform:translate(-50%,-130%);
 box-shadow:0 8px 24px rgba(0,0,0,.5)}
#snr2MapEditor .ed-viewport-tools{display:flex;flex-wrap:wrap;
 gap:6px;align-items:center;margin:6px 0}
#snr2MapEditor .ed-viewport-tools label{font-size:13px}
#snr2MapEditor .ed-viewport-tools select,
#snr2MapEditor .ed-viewport-tools input{min-height:40px}
#snr2MapEditor .ed-canvas-wrap{position:relative}
#snr2MapEditor canvas.ed-magnifier{position:absolute;right:10px;
 top:10px;pointer-events:auto;touch-action:none;cursor:move;border:3px solid #f5a623;
 background:#071426;image-rendering:pixelated;z-index:5}
#snr2MapEditor canvas.ed-magnifier.circle{border-radius:50%}
#snr2MapEditor canvas.ed-magnifier.rect{border-radius:8px}
#snr2MapEditor .ed-outliner-group{margin:8px 0}
#snr2MapEditor .ed-outliner-group h4{margin:0 0 4px;font-size:12px;
 text-transform:uppercase;letter-spacing:.06em;color:#9fd0ff}
#snr2MapEditor .ed-tree-item{display:flex;gap:4px;align-items:center;
 padding:2px 0 2px 10px;border-left:1px solid #555}
#snr2MapEditor .ed-tree-item .grow{flex:1 1 auto;min-width:0;
 overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
 text-align:left;background:transparent;border:0;min-height:36px}
#snr2MapEditor .ed-tree-item.sel{background:#5a3c10}
#snr2MapEditor .ed-tree-item button{min-height:34px;padding:3px 7px}
#snr2MapEditor .ed-stack-item{background:#383838;
 border:1px solid #555;border-radius:6px;padding:7px;margin:6px 0}
#snr2MapEditor .ed-timeline-track{position:relative;height:64px;
 background:repeating-linear-gradient(90deg,#2b2b2b 0 49px,#3d3d3d 50px);
 border:1px solid #555;border-radius:6px;overflow:hidden}
#snr2MapEditor .ed-clip{position:absolute;height:24px;top:6px;
 background:#7a4a12;border:1px solid #f5a623;border-radius:5px;
 color:#fff;font-size:12px;font-weight:700;overflow:hidden;
 white-space:nowrap;padding:3px 6px;cursor:ew-resize;
 touch-action:none;min-height:24px}
#snr2MapEditor .ed-clip:nth-child(even){top:34px;background:#14532d;
 border-color:#25b765}
#snr2MapEditor .ed-playhead{position:absolute;top:0;bottom:0;
 width:2px;background:#ff4f7b;pointer-events:none}
#snr2MapEditor .ed-draw-overlay{position:absolute;left:10px;top:10px;z-index:7;
 max-width:min(430px,calc(100% - 20px));background:rgba(20,20,20,.88);
 border:1px solid #666;border-radius:12px;padding:8px;display:grid;gap:7px}
#snr2MapEditor .ed-draw-overlay.drawing{filter:grayscale(1);opacity:.45;pointer-events:none}
#snr2MapEditor .ed-overlay-symbols{display:flex;gap:6px;flex-wrap:wrap}
#snr2MapEditor .ed-overlay-symbols button{min-width:52px;min-height:52px;font-size:24px;padding:4px}
#snr2MapEditor .ed-overlay-symbols button[data-tool=draw]{background:#14532d;border-color:#25b765}
#snr2MapEditor .ed-overlay-symbols button[data-tool=erase]{background:#6e1f2a;border-color:#ff6b81}
#snr2MapEditor .ed-overlay-symbols button[data-tool=switch]{background:#5b21b6;border-color:#a78bfa}
#snr2MapEditor .ed-overlay-symbols button[data-tool=magnifier]{background:#7a4a12;border-color:#f5a623}
#snr2MapEditor .ed-overlay-sliders{display:grid;grid-template-columns:auto 1fr auto;gap:5px 8px;align-items:center;font-size:13px}
#snr2MapEditor .ed-object-strip{display:flex;gap:6px;overflow-x:auto;padding-bottom:3px;max-width:100%}
#snr2MapEditor .ed-object-strip button{flex:0 0 auto;display:grid;justify-items:center;gap:2px;min-width:64px;max-width:86px;padding:5px;font-size:11px;background:#16324f}
#snr2MapEditor .ed-object-strip button[aria-pressed=true]{background:#b26a00;border-color:#ffb703;color:#fff}
#snr2MapEditor .ed-object-strip img{width:34px;height:34px;object-fit:contain}
#snr2MapEditor .ed-object-strip .obj-icon{font-size:28px;line-height:34px}
@media (max-width:1180px){
 #snr2MapEditor .ed-main{grid-template-columns:250px minmax(0,1fr);
  grid-template-areas:"outliner viewport" "properties properties"}
 #snr2MapEditor .ed-side{max-height:none}
 #snr2MapEditor .ed-outliner{max-height:calc(100vh - 190px)}}
@media (max-width:720px){
 #snr2MapEditor .ed-wrap{height:auto;min-height:100dvh}
 #snr2MapEditor .ed-main{grid-template-columns:minmax(0,1fr);
  grid-template-areas:"viewport" "outliner" "properties"}
 #snr2MapEditor .ed-outliner,#snr2MapEditor .ed-side{
  max-height:52vh}
 #snr2MapEditor .ed-viewport{overflow:visible}
 #snr2MapEditor .ed-canvas-box{max-height:56vh}
 #snr2MapEditor h2{font-size:19px}
 #snr2MapEditor button,#snr2MapEditor select,
 #snr2MapEditor input{min-height:46px}
 #snr2MapEditor canvas.ed-magnifier{width:130px;height:130px}}
`;

function buildEditor() {
  if (root) return;
  const style = document.createElement('style');
  style.id = 'snr2MapEditorStyle';
  style.textContent = CSS;
  document.head.appendChild(style);
  root = document.createElement('div');
  root.id = 'snr2MapEditor';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Map-Editor');
  // Statisches Geruest ohne Nutzerdaten; dynamische Texte
  // (Namen aus Speicher/Mods) werden per textContent gesetzt.
  root.innerHTML = `
  <div class="ed-wrap">
   <header>
    <h2>🗺 Map-Editor</h2>
    <button type="button" id="edNew">🆕 Neue Map</button>
    <select id="edTemplate" aria-label="Vorlage wählen"></select>
    <button type="button" id="edFromTemplate">Aus Vorlage</button>
    <button type="button" id="edSaveMap">💾 Map speichern</button>
    <button type="button" id="edPlay" class="primary">▶ Testen</button>
    <button type="button" id="edClose" class="danger">✕ Schließen</button>
   </header>
   <p class="ed-status" id="edStatus" role="status" aria-live="polite"></p>
   <div class="ed-main">
    <section class="ed-panel" aria-label="Werkzeuge und Palette">
     <h3>Werkzeuge</h3>
     <div class="ed-tools" id="edTools"></div>
     <p class="ed-hint">Palette kommt automatisch aus der
      Element-Registry – neue Elemente/Assets erscheinen hier
      von selbst. Element antippen = auswählen, ziehen =
      verschieben.</p>
     <div id="edPalette"></div>
     <h3 style="margin-top:14px">Eigenes Element / Asset</h3>
     <div class="ed-row"><label for="edNewElName">Name</label>
      <input id="edNewElName" maxlength="60" placeholder="z. B. Leuchtturm"></div>
     <div class="ed-row"><label for="edNewElIcon">Symbol</label>
      <input id="edNewElIcon" maxlength="4" value="◆"></div>
     <div class="ed-row"><label for="edNewElCat">Kategorie</label>
      <input id="edNewElCat" maxlength="40" value="Eigene"></div>
     <div class="ed-row"><label for="edNewElKind">Art</label>
      <select id="edNewElKind">
       <option value="element">Element / Deko</option>
       <option value="asset">Asset (Bild)</option>
       <option value="spawn">Spawn</option>
       <option value="tile">Tile (Zeichen)</option>
      </select></div>
     <div class="ed-row"><label for="edNewElChar">Tile-Zeichen</label>
      <input id="edNewElChar" maxlength="1" placeholder="# = ? B P H L"></div>
     <div class="ed-row">
      <button type="button" id="edNewElBtn">➕ Element registrieren</button>
      <button type="button" id="edAssetBtn">🖼 Asset-Bild hochladen</button>
     </div>
     <input type="file" id="edAssetFile" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
    </section>
    <section class="ed-panel" aria-label="Map">
     <div class="ed-row">
      <label for="edName">Map-Name</label>
      <input id="edName" maxlength="60">
     </div>
     <div class="ed-row">
      <label for="edWidth">Breite (24–160)</label>
      <input id="edWidth" type="number" min="24" max="160" step="1">
      <label for="edHeight">Höhe (15–40)</label>
      <input id="edHeight" type="number" min="15" max="40" step="1">
      <button type="button" id="edResize">Größe übernehmen</button>
     </div>
     <div class="ed-row">
      <label for="edTheme">Thema / Farben</label>
      <select id="edTheme"></select>
      <label><input type="checkbox" id="edFloorOff">
       Boden aus (nur Plattformen)</label>
     </div>
     <div class="ed-row">
      <button type="button" id="edLogicalSpawns">👤 Spawns logisch setzen</button>
      <label for="edZoom">Zoom</label>
      <input id="edZoom" type="range" min="0.5" max="3" step="0.1" value="1">
      <button type="button" id="edDiscardDraft">Entwurf verwerfen</button>
     </div>
     <div class="ed-canvas-box" id="edCanvasBox">
      <canvas class="ed-map" id="edCanvas" tabindex="0"
       aria-label="Map-Raster. Pfeiltasten bewegen den Cursor, Enter platziert, Entfernen löscht."></canvas>
     </div>
     <p class="ed-hint">Maus/Touch: malen &amp; setzen, Element
      ziehen zum Verschieben, Rechtsklick radiert. Tastatur/
      Controller: Canvas fokussieren, Pfeiltasten = Cursor,
      Enter = platzieren, Entf = löschen. Alle Knöpfe sind
      fokussierbar (Controller: Steuerkreuz + A, B = schließen,
      X = löschen, Y = duplizieren).</p>
     <p class="ed-hint" id="edDraftInfo"></p>
     <h3>Prüfung</h3>
     <ul class="ed-issues" id="edIssues"></ul>
    </section>
    <div class="ed-side">
     <details class="ed-panel" open>
      <summary>🎛 Element-Eigenschaften</summary>
      <div id="edElementProps"></div>
     </details>
     <details class="ed-panel" open>
      <summary>🖼 Hintergrund-Layer</summary>
      <div id="edLayers"></div>
     </details>
     <details class="ed-panel" open>
      <summary>🧍 Eigener Charakter / Modell</summary>
      <div id="edCharacter"></div>
     </details>
     <details class="ed-panel">
      <summary>💾 Gespeicherte Maps</summary>
      <div id="edSavedMaps"></div>
     </details>
     <details class="ed-panel">
      <summary>🧩 Mods (Import / Export)</summary>
      <div id="edMods"></div>
     </details>
    </div>
   </div>
  </div>`;
  document.body.appendChild(root);
  // ---- Blender-Layout: Topbar / Outliner links / Viewport
  // Mitte / Properties rechts / Timeline unten ----
  const main = root.querySelector('.ed-main');
  const left = main.children[0], center = main.children[1],
    side = main.children[2];
  left.classList.add('ed-outliner');
  left.setAttribute('aria-label', 'Outliner');
  center.classList.add('ed-viewport');
  center.setAttribute('aria-label', 'Viewport');
  side.setAttribute('aria-label', 'Properties');
  const areaLabel = text => {
    const p = document.createElement('p');
    p.className = 'ed-area-label'; p.textContent = text;
    return p;
  };
  root.querySelector('header').prepend(areaLabel('Topbar'));
  const outlinerBox = document.createElement('div');
  outlinerBox.id = 'edOutliner';
  left.prepend(areaLabel('Outliner'), outlinerBox);
  const physBox = document.createElement('div');
  physBox.innerHTML = `<h3 style="margin-top:14px">🧲 Physics-Liste</h3>
   <p class="ed-hint">Block gedrückt halten und auf ein Objekt,
    eine Zeichnung, Hitbox oder ein Tile ziehen (Maus + Touch).
    Tippen = Physics-Pinsel. Mehrere Physics stacken.</p>
   <div id="edPhysicsList"></div>
   <h3 style="margin-top:14px">✨ Effekte-Liste</h3>
   <p class="ed-hint">Effekt gedrückt halten und auf ein Objekt
    ziehen. Effekte stacken, einzeln entfernbar.</p>
   <div id="edEffectsList"></div>`;
  left.querySelector('#edPalette').after(physBox);
  center.prepend(areaLabel('Viewport'));
  const previewBar = document.createElement('div');
  previewBar.className = 'ed-preview-bar';
  previewBar.setAttribute('aria-label', 'Vorschau-Verhältnis und Auflösung');
  previewBar.innerHTML = `
   <strong>🖥 Vorschau</strong>
   <label>Verhältnis
    <select id="edPreviewRatio" aria-label="Vorschau-Verhältnis">
     ${PREVIEW_RATIOS.map(r =>
       `<option value="${r}"${r === '16:9' ? ' selected' : ''}>${r}</option>`).join('')}
    </select></label>
   <label><input type="checkbox" id="edPreviewLock" checked>
    🔒 Verhältnis locken</label>
   <label>Auflösung manuell
    <input type="number" id="edPreviewWidth" min="16" max="7680"
     step="1" value="1280" aria-label="Vorschau-Breite in Pixeln">
    ×
    <input type="number" id="edPreviewHeight" min="16" max="7680"
     step="1" value="720" aria-label="Vorschau-Höhe in Pixeln">
    px</label>
   <span id="edPreviewResult" class="ed-hint"></span>`;
  center.querySelector('.ed-area-label').after(previewBar);
  const vpTools = document.createElement('div');
  vpTools.className = 'ed-viewport-tools';
  vpTools.innerHTML = `
   <label>Zeichnen
    <select id="edDrawShape" aria-label="Zeichenform">
     <option value="free">✏️ Frei</option>
     <option value="line">📏 Linie</option>
     <option value="rect">⬜ Viereck</option>
     <option value="circle">⭕ Kreis</option>
     <option value="pixel">🧩 Pixel</option>
    </select></label>
   <label>Farbe <input type="color" id="edDrawColor" value="#ff4f7b"></label>
   <label><input type="checkbox" id="edDrawFill"> Füllen</label>
   <label>Strich <input type="number" id="edStrokeWidth"
     min="0.02" max="3" step="0.02" value="0.18" style="width:76px"></label>
   <label>Pixelgröße <input type="number" id="edPixelSize"
     min="0.05" max="2" step="0.05" value="0.25" style="width:76px"></label>
   <label>Physics für Zeichnung
    <select id="edDrawPhysics"></select></label>
   <label>Effekt
    <select id="edDrawEffect"></select></label>
   <label>Hitbox
    <select id="edHitboxShape" aria-label="Hitbox-Form">
     <option value="rect">⬜ Viereck</option>
     <option value="circle">⭕ Kreis</option>
     <option value="polygon">⬠ Eigene Form (Punkte)</option>
    </select></label>
   <button type="button" id="edFinishPolygon">⬠ Form schließen</button>
   <label><input type="checkbox" id="edMagnifierOn" checked>
    🔍 Lupe</label>
   <label>Lupenform
    <select id="edMagnifierShape">
     <option value="circle">⭕ Kreis</option>
     <option value="rect">⬜ Viereck</option>
    </select></label>
   <label>Lupen-Zoom <input type="range" id="edMagnifierZoom"
     min="2" max="14" step="0.5" value="5" style="width:110px"></label>
   <label>Lupengröße <input type="range" id="edMagnifierSize"
     min="110" max="320" step="10" value="190" style="width:110px"></label>`;
  center.querySelector('.ed-row').before(vpTools);
  const canvasBoxEl = center.querySelector('#edCanvasBox');
  const canvasWrap = document.createElement('div');
  canvasWrap.className = 'ed-canvas-wrap';
  canvasBoxEl.before(canvasWrap);
  canvasWrap.appendChild(canvasBoxEl);
  const magnifier = document.createElement('canvas');
  magnifier.id = 'edMagnifier';
  magnifier.className = 'ed-magnifier circle';
  magnifier.width = 190; magnifier.height = 190;
  magnifier.setAttribute('aria-label', 'Lupe, vergrößerte Pixel');
  canvasWrap.appendChild(magnifier);
  const drawOverlay=document.createElement('div');
  drawOverlay.id='edDrawOverlay';drawOverlay.className='ed-draw-overlay';
  drawOverlay.setAttribute('aria-label','Zeichen-Overlay');
  drawOverlay.innerHTML=`
   <div class="ed-overlay-symbols">
    <button type="button" data-tool="draw" title="Zeichnen" aria-label="Zeichnen">✏️</button>
    <button type="button" data-tool="erase" title="Radieren" aria-label="Radieren">⌫</button>
    <button type="button" data-tool="switch" title="Objekt wechseln" aria-label="Objekt wechseln">⇄</button>
    <button type="button" data-tool="magnifier" title="Lupe antippen, dann Platz antippen" aria-label="Lupe platzieren">🔍</button>
   </div>
   <div class="ed-overlay-sliders">
    <label for="edOverlayStroke">Strich</label><input type="range" id="edOverlayStroke" min="0.02" max="3" step="0.02" value="0.18"><span>✏️</span>
    <label for="edOverlayMagZoom">Lupe +</label><input type="range" id="edOverlayMagZoom" min="2" max="14" step="0.5" value="5"><span>🔍</span>
    <label for="edOverlayMagSize">Lupe groß</label><input type="range" id="edOverlayMagSize" min="110" max="420" step="5" value="190"><span>⤢</span>
   </div>
   <div class="ed-object-strip" id="edObjectStrip" aria-label="Objektliste Vorschau, antippen und zeichnen"></div>`;
  canvasWrap.appendChild(drawOverlay);
  side.prepend(areaLabel('Properties'));
  const shapeDetails = document.createElement('details');
  shapeDetails.className = 'ed-panel'; shapeDetails.open = true;
  shapeDetails.innerHTML =
    '<summary>✏️ Zeichnung / Hitbox</summary><div id="edShapeProps"></div>';
  const objectDetails = document.createElement('details');
  objectDetails.className = 'ed-panel'; objectDetails.open = true;
  objectDetails.innerHTML =
    '<summary>🧲 Physics + ✨ Effekte (Stack)</summary>' +
    '<div id="edObjectProps"></div>';
  side.querySelector('details').before(objectDetails, shapeDetails);
  const timeline = document.createElement('section');
  timeline.className = 'ed-timeline';
  timeline.setAttribute('aria-label', 'Timeline');
  timeline.innerHTML = `
   <p class="ed-area-label">Timeline</p>
   <div class="ed-row">
    <button type="button" id="edTlPlay">▶ Abspielen</button>
    <label for="edTlTime">Zeit</label>
    <input type="range" id="edTlTime" min="0" max="10" step="0.01"
     value="0" style="flex:2 1 180px">
    <span id="edTlLabel">0.00 s</span>
    <label>Animation
     <select id="edTlAnim">
      ${ANIM_SLOTS.map(([k, l]) =>
        `<option value="${k}">${l}</option>`).join('')}
     </select></label>
    <span id="edTlFrame" class="ed-hint"></span>
   </div>
   <div class="ed-timeline-track" id="edTlClips"
    aria-label="Effekt-Clips, ziehen verschiebt Start"></div>
   <p class="ed-hint">Effekt-Clips ziehen = Startzeit ändern.
    Abspielen zeigt Animations-Frame und aktive Effekte.</p>`;
  main.after(timeline);
  // Freie Map-Groesse (Leon): nicht mehr 24-160 x 15-40.
  const widthInput = root.querySelector('#edWidth');
  const heightInput = root.querySelector('#edHeight');
  widthInput.min = MAP_MIN_W; widthInput.max = MAP_MAX_W;
  heightInput.min = MAP_MIN_H; heightInput.max = MAP_MAX_H;
  widthInput.previousElementSibling.textContent =
    `Breite frei (${MAP_MIN_W}–${MAP_MAX_W})`;
  heightInput.previousElementSibling.textContent =
    `Höhe frei (${MAP_MIN_H}–${MAP_MAX_H})`;
  const q = id => root.querySelector('#' + id);
  refs = {
    status: q('edStatus'), tools: q('edTools'),
    palette: q('edPalette'), canvas: q('edCanvas'),
    canvasBox: q('edCanvasBox'), name: q('edName'),
    width: q('edWidth'), height: q('edHeight'),
    theme: q('edTheme'), floorOff: q('edFloorOff'),
    template: q('edTemplate'), zoom: q('edZoom'),
    issues: q('edIssues'), draftInfo: q('edDraftInfo'),
    elementProps: q('edElementProps'), layers: q('edLayers'),
    character: q('edCharacter'), savedMaps: q('edSavedMaps'),
    mods: q('edMods'), outliner: q('edOutliner'),
    physicsList: q('edPhysicsList'),
    effectsList: q('edEffectsList'),
    objectProps: q('edObjectProps'), shapeProps: q('edShapeProps'),
    magnifier: q('edMagnifier'),
    drawShape: q('edDrawShape'), drawColor: q('edDrawColor'),
    drawFill: q('edDrawFill'), strokeWidth: q('edStrokeWidth'),
    pixelSize: q('edPixelSize'), drawPhysics: q('edDrawPhysics'),
    drawEffect: q('edDrawEffect'), hitboxShape: q('edHitboxShape'),
    magnifierOn: q('edMagnifierOn'),
    magnifierShape: q('edMagnifierShape'),
    magnifierZoom: q('edMagnifierZoom'),
    magnifierSize: q('edMagnifierSize'),
    tlPlay: q('edTlPlay'), tlTime: q('edTlTime'),
    tlLabel: q('edTlLabel'), tlAnim: q('edTlAnim'),
    tlFrame: q('edTlFrame'), tlClips: q('edTlClips'),
    previewRatio: q('edPreviewRatio'),
    previewLock: q('edPreviewLock'),
    previewWidth: q('edPreviewWidth'),
    previewHeight: q('edPreviewHeight'),
    previewResult: q('edPreviewResult'),
    drawOverlay: q('edDrawOverlay'), objectStrip: q('edObjectStrip'),
    overlayStroke: q('edOverlayStroke'),
    overlayMagZoom: q('edOverlayMagZoom'),
    overlayMagSize: q('edOverlayMagSize'),
  };
  for (const d of PHYSICS_DEFS) {
    const o = document.createElement('option');
    o.value = d.id; o.textContent = `${d.icon} ${d.name}`;
    refs.drawPhysics.appendChild(o);
  }
  const noFx = document.createElement('option');
  noFx.value = ''; noFx.textContent = 'Kein Effekt';
  refs.drawEffect.appendChild(noFx);
  for (const d of EFFECT_DEFS) {
    const o = document.createElement('option');
    o.value = d.id; o.textContent = `${d.icon} ${d.name}`;
    refs.drawEffect.appendChild(o);
  }
  for (const m of MAPS) {
    for (const sel of [refs.template, refs.theme]) {
      const o = document.createElement('option');
      o.value = m.id; o.textContent = m.name;
      sel.appendChild(o);
    }
  }
  bindEvents(q);
}
function el(tag, text, cls) {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
function btn(text, onClick, cls) {
  const b = el('button', text, cls);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}
function fieldRow(labelText, input) {
  const row = el('div', null, 'ed-row');
  const lab = el('label', labelText);
  if (input.id) lab.htmlFor = input.id;
  row.append(lab, input);
  return row;
}
function numInput(value, min, max, step, onInput) {
  const i = el('input');
  i.type = 'number'; i.min = min; i.max = max; i.step = step;
  i.value = value;
  i.addEventListener('input', () => onInput(num(i.value, value)));
  return i;
}
function pickFile(accept, onFile) {
  const input = el('input');
  input.type = 'file'; input.accept = accept; input.hidden = true;
  root.appendChild(input);
  input.addEventListener('change', () => {
    const f = input.files?.[0];
    input.remove();
    if (f) onFile(f);
  });
  input.click();
}
// Bild -> dataURL, mit den Grenzen der Normalisierung.
function imageFileToDataURL(file, cb) {
  if (!file || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
    setStatus('⚠ Nur Bilder (PNG/JPEG/WebP/GIF) sind erlaubt.', true);
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const src = String(reader.result || '');
    if (!safeImageSrc(src)) {
      setStatus('⚠ Bild zu groß (max. ca. 1,8 MB) – ' +
        'bitte verkleinern.', true);
      return;
    }
    cb(src, file);
  };
  reader.onerror = () =>
    setStatus('⚠ Bild konnte nicht gelesen werden.', true);
  reader.readAsDataURL(file);
}
const pickImage = cb => pickFile(
  'image/png,image/jpeg,image/webp,image/gif',
  f => imageFileToDataURL(f, cb));

// ---------- Werkzeuge + Palette (automatisch aus Registry) ----------
function toolForKind(kind) {
  if (kind === 'tile') return 'tile';
  if (kind === 'spawn') return 'spawn';
  if (kind === 'erase') return 'erase';
  return 'element';
}
function renderTools() {
  refs.tools.textContent = '';
  for (const [id, label] of TOOLS) {
    const b = btn(label, () => setTool(id));
    b.setAttribute('aria-pressed', String(state.tool === id));
    refs.tools.appendChild(b);
  }
}
function setTool(tool) {
  state.tool = tool;
  if (['tile', 'spawn', 'element', 'erase'].includes(tool)) {
    const def = paletteDef(state.paletteId);
    if (!def || toolForKind(def.kind) !== tool) {
      const first = mapElementPalette()
        .find(d => toolForKind(d.kind) === tool);
      if (first) state.paletteId = first.id;
    }
  }
  renderTools(); renderPalette(); renderDrawOverlay(); autosaveDraft();
}
let overlayDrawing=false;
function setOverlayDrawing(on){overlayDrawing=!!on;
 refs.drawOverlay?.classList.toggle('drawing',overlayDrawing);}
function renderDrawOverlay(){
 if(!refs.drawOverlay)return;
 refs.drawOverlay.querySelectorAll('[data-tool]').forEach(b=>{
  const id=b.dataset.tool;
  b.setAttribute('aria-pressed',String(
   id==='magnifier'?!!state.magnifier.placing:state.tool===id));});
 if(refs.overlayStroke)refs.overlayStroke.value=state.draw.strokeWidth;
 if(refs.overlayMagZoom)refs.overlayMagZoom.value=state.magnifier.zoom;
 if(refs.overlayMagSize)refs.overlayMagSize.value=state.magnifier.size;
 if(!refs.objectStrip)return;
 refs.objectStrip.textContent='';
 for(const def of mapElementPalette()){
  const b=el('button',null,'ed-object-preview');b.type='button';
  b.title=def.label+' antippen, dann zeichnen/setzen';
  b.setAttribute('aria-pressed',String(state.paletteId===def.id));
  const src=safeImageSrc(state.assetData[def.id])||safeImageSrc(def.asset);
  if(src){const img=el('img');img.src=src;img.alt='';b.appendChild(img);}
  else b.appendChild(el('span',def.icon||'◆','obj-icon'));
  b.appendChild(el('span',def.label));
  b.addEventListener('click',()=>{selectPalette(def);
   setStatus((def.icon||'')+' '+def.label+' gewählt – jetzt zeichnen/setzen.');});
  refs.objectStrip.appendChild(b);}}
function renderPalette() {
  refs.palette.textContent = '';
  const groups = new Map();
  for (const def of mapElementPalette()) {
    if (!groups.has(def.category)) groups.set(def.category, []);
    groups.get(def.category).push(def);
  }
  for (const [category, defs] of groups) {
    const g = el('div', null, 'ed-group');
    g.appendChild(el('h4', category));
    const box = el('div', null, 'ed-palette');
    for (const def of defs) {
      const b = el('button', null, 'ed-pal');
      b.type = 'button';
      b.title = `${def.label} (${def.kind})`;
      b.setAttribute('aria-pressed',
        String(state.paletteId === def.id));
      const src = safeImageSrc(state.assetData[def.id]) ||
        safeImageSrc(def.asset);
      if (src) {
        const img = el('img');
        img.src = src; img.alt = '';
        b.appendChild(img);
      } else b.appendChild(el('span', def.icon || '◆'));
      b.appendChild(el('span', def.label));
      b.addEventListener('click', () => selectPalette(def));
      box.appendChild(b);
    }
    g.appendChild(box);
    refs.palette.appendChild(g);
  }
}
function selectPalette(def) {
  state.paletteId = def.id;
  if (def.kind === 'layer') {
    addLayer();
    setStatus('🖼 Neuer Hintergrund-Layer angelegt – ' +
      'rechts bei „Hintergrund-Layer“ einstellen.');
  } else {
    state.tool = toolForKind(def.kind);
    setStatus(`${def.icon || ''} ${def.label} gewählt – ` +
      'in die Map tippen/klicken. Physics/Effekt-Block ' +
      'draufziehen geht auch.');
  }
  renderTools(); renderPalette(); renderDrawOverlay(); autosaveDraft();
}

// ---------- Objekte, Physics/Effekt-Stack, Formen ----------
function targetDescriptor(kind, index = -1, x = null, y = null) {
  const map = state.map;
  if (!map) return null;
  if (kind === 'element' && map.elements[index]) {
    const obj = map.elements[index];
    return { kind, index, obj, targetType: 'element',
      targetId: obj.uid, x: obj.x, y: obj.y,
      label: paletteDef(obj.type)?.label || obj.type };
  }
  if (kind === 'drawing' && map.drawings[index]) {
    const obj = map.drawings[index];
    return { kind, index, obj, targetType: 'drawing',
      targetId: obj.id, x: obj.x, y: obj.y, label: obj.name };
  }
  if (kind === 'hitbox' && map.hitboxes[index]) {
    const obj = map.hitboxes[index];
    return { kind, index, obj, targetType: 'hitbox',
      targetId: obj.id, x: obj.x, y: obj.y, label: obj.name };
  }
  if (kind === 'layer' && map.backgroundLayers[index]) {
    const obj = map.backgroundLayers[index];
    return { kind, index, obj, targetType: 'map',
      targetId: obj.id, x: 0, y: 0, label: obj.name };
  }
  if (kind === 'tile') {
    const tx = clamp(Math.round(x ?? state.cursor.x), 0,
      map.width - 1);
    const ty = clamp(Math.round(y ?? state.cursor.y), 0,
      map.height - 1);
    return { kind, index: -1, obj: null, targetType: 'tile',
      targetId: `tile:${tx},${ty}`, x: tx, y: ty,
      label: `Tile (${tx}, ${ty}) „${map.grid[ty]?.[tx] || '.'}“` };
  }
  return { kind: 'map', index: -1, obj: null, targetType: 'map',
    targetId: map.id, x: 0, y: 0, label: `Map „${map.name}“` };
}
function selectedTarget() {
  const s = state.selectedObject;
  if (['element', 'drawing', 'hitbox', 'layer'].includes(s.kind)) {
    const t = targetDescriptor(s.kind, s.index);
    if (t?.obj) return t;
  }
  if (s.kind === 'tile')
    return targetDescriptor('tile', -1, s.x, s.y);
  return null;
}
function selectObject(kind, index = -1, x = null, y = null,
    render = true) {
  state.selectedObject = { kind, index, x, y };
  state.selectedElement = kind === 'element' ? index : -1;
  state.selectedDrawing = kind === 'drawing' ? index : -1;
  state.selectedHitbox = kind === 'hitbox' ? index : -1;
  if (kind === 'layer') state.selectedLayer = index;
  const t = selectedTarget();
  if (t && kind !== 'layer')
    state.cursor = {
      x: clamp(Math.round(t.x), 0, state.map.width - 1),
      y: clamp(Math.round(t.y), 0, state.map.height - 1),
    };
  if (render) {
    drawMap(); renderOutliner(); renderObjectProps();
    renderShapeProps(); renderElementProps(); renderLayers();
  }
  return t;
}
function shapeBounds(s) {
  if (s.shape === 'circle')
    return { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 };
  if (s.points?.length &&
      ['polygon', 'free', 'line', 'pixel'].includes(s.shape)) {
    const xs = s.points.map(p => p.x), ys = s.points.map(p => p.y);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(.1, Math.max(...xs) - x),
      h: Math.max(.1, Math.max(...ys) - y) };
  }
  return { x: s.x, y: s.y, w: s.w, h: s.h };
}
function pointInPolygon(px, py, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length;
      j = i++) {
    const a = points[i], b = points[j];
    if ((a.y > py) !== (b.y > py) &&
        px < (b.x - a.x) * (py - a.y) / (b.y - a.y) + a.x)
      inside = !inside;
  }
  return inside;
}
function distToSegment(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1e-9;
  const t = clamp(((px - a.x) * dx + (py - a.y) * dy) / len2, 0, 1);
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}
function shapeContains(s, px, py, tolerance = .35) {
  if (s.visible === false) return false;
  if (s.shape === 'circle')
    return Math.hypot(px - s.x, py - s.y) <= s.r + tolerance * .3;
  if (s.shape === 'rect')
    return px >= s.x - tolerance * .3 &&
      px <= s.x + s.w + tolerance * .3 &&
      py >= s.y - tolerance * .3 &&
      py <= s.y + s.h + tolerance * .3;
  const pts = s.points || [];
  if (s.shape === 'polygon')
    return pointInPolygon(px, py, pts) ||
      pts.some((p, i) =>
        distToSegment(px, py, p, pts[(i + 1) % pts.length]) <=
          tolerance);
  if (s.shape === 'pixel') {
    const ps = s.pixelSize || .25;
    return pts.some(p => px >= p.x && px <= p.x + ps &&
      py >= p.y && py <= p.y + ps);
  }
  if (pts.length === 1)
    return Math.hypot(px - pts[0].x, py - pts[0].y) <= tolerance;
  return pts.some((p, i) => i > 0 &&
    distToSegment(px, py, pts[i - 1], p) <=
      Math.max(tolerance, (s.strokeWidth || .18) / 2 + .15));
}
function objectAtPoint(px, py) {
  const map = state.map;
  for (let i = map.hitboxes.length - 1; i >= 0; i--)
    if (shapeContains(map.hitboxes[i], px, py))
      return targetDescriptor('hitbox', i);
  for (let i = map.drawings.length - 1; i >= 0; i--)
    if (shapeContains(map.drawings[i], px, py))
      return targetDescriptor('drawing', i);
  const ei = elementAt(px - .5, py - .5);
  if (ei >= 0) return targetDescriptor('element', ei);
  return null;
}
function translateShape(s, dx, dy) {
  s.x += dx; s.y += dy;
  for (const p of s.points || []) { p.x += dx; p.y += dy; }
}
function handlesFor(s) {
  if (!s) return [];
  if (s.shape === 'circle')
    return [{ id: 'center', x: s.x, y: s.y },
      { id: 'radius', x: s.x + s.r, y: s.y }];
  if (s.shape === 'rect')
    return [
      { id: 'nw', x: s.x, y: s.y },
      { id: 'ne', x: s.x + s.w, y: s.y },
      { id: 'sw', x: s.x, y: s.y + s.h },
      { id: 'se', x: s.x + s.w, y: s.y + s.h },
    ];
  return (s.points || []).map((p, i) =>
    ({ id: 'point', index: i, x: p.x, y: p.y }));
}
function handleAt(px, py) {
  const t = selectedTarget();
  if (!t || !['drawing', 'hitbox'].includes(t.kind)) return null;
  for (const h of handlesFor(t.obj))
    if (Math.hypot(px - h.x, py - h.y) <= .45)
      return { ...h, target: t };
  return null;
}
function applyHandle(handle, px, py) {
  const s = handle.target.obj;
  if (handle.id === 'center') { s.x = px; s.y = py; }
  else if (handle.id === 'radius')
    s.r = clamp(Math.hypot(px - s.x, py - s.y), .1, 250);
  else if (handle.id === 'point' && s.points[handle.index]) {
    s.points[handle.index].x = px;
    s.points[handle.index].y = py;
    const b = shapeBounds(s);
    s.x = b.x; s.y = b.y; s.w = b.w; s.h = b.h;
  } else if (['nw', 'ne', 'sw', 'se'].includes(handle.id)) {
    const x2 = s.x + s.w, y2 = s.y + s.h;
    if (handle.id.includes('w')) { s.w = Math.max(.1, x2 - px); s.x = px; }
    if (handle.id.includes('e')) s.w = Math.max(.1, px - s.x);
    if (handle.id.includes('n')) { s.h = Math.max(.1, y2 - py); s.y = py; }
    if (handle.id.includes('s')) s.h = Math.max(.1, py - s.y);
  }
}
function stackEntries(kind, target) {
  if (!target) return [];
  return (kind === 'physics' ? state.map.physics
    : state.map.effects)
    .filter(e => e.targetType === target.targetType &&
      e.targetId === target.targetId);
}
function refreshAfterStackChange(message) {
  syncObjectStacks();
  drawMap(); renderOutliner(); renderObjectProps();
  renderShapeProps(); renderTimeline(); updateIssues();
  autosaveDraft();
  if (message) setStatus(message);
}
function assignPhysics(target, physicsId) {
  if (!target) return null;
  const def = physicsDef(physicsId);
  state.activePhysics = def.id;
  // Element-Physics auf Tile/Map: echtes Objekt erzeugen.
  if (def.element && ['tile', 'map'].includes(target.kind)) {
    const x = target.kind === 'tile' ? target.x : state.cursor.x;
    const y = target.kind === 'tile' ? target.y : state.cursor.y;
    let idx = state.map.elements.findIndex(e =>
      e.type === def.element && Math.round(e.x) === x &&
      Math.round(e.y) === y);
    if (idx < 0) {
      state.map.elements.push(makeElement(def.element, x, y));
      idx = state.map.elements.length - 1;
    }
    target = targetDescriptor('element', idx);
    selectObject('element', idx, null, null, false);
  }
  if (def.char && target.kind === 'tile')
    setTile(target.x, target.y, def.char);
  const stackable = ['gravity', 'friction', 'bounce', 'damage'];
  let entry = !stackable.includes(def.id)
    ? stackEntries('physics', target)
      .find(e => e.physics === def.id) : null;
  if (!entry) {
    entry = sanitizeStackEntry({
      id: uid('phys'), physics: def.id, name: def.name,
      targetType: target.targetType, targetId: target.targetId,
      x: target.x, y: target.y, params: { ...(def.params || {}) },
    }, 'physics');
    state.map.physics.push(entry);
  }
  refreshAfterStackChange(
    `🧲 Physics „${def.name}“ auf ${target.label} gelegt` +
    ` (Stack: ${stackEntries('physics', target).length}).`);
  return entry;
}
function assignEffect(target, effectId) {
  if (!target || !effectId) return null;
  const def = effectDef(effectId);
  state.activeEffect = def.id;
  const entry = sanitizeStackEntry({
    id: uid('fx'), effect: def.id, name: def.name,
    targetType: target.targetType, targetId: target.targetId,
    x: target.x, y: target.y,
    params: { strength: 1, start: state.timeline.time,
      duration: 2, color: '#ffb703' },
  }, 'effect');
  state.map.effects.push(entry);
  refreshAfterStackChange(
    `✨ Effekt „${def.name}“ auf ${target.label} gestackt` +
    ` (Stack: ${stackEntries('effect', target).length}).`);
  return entry;
}
function removeStackEntry(kind, entryId) {
  const list = kind === 'physics' ? state.map.physics
    : state.map.effects;
  const i = list.findIndex(e => e.id === entryId);
  if (i < 0) return;
  const [gone] = list.splice(i, 1);
  if (kind === 'physics' && gone.targetType === 'tile') {
    const rest = list.filter(e => e.targetType === 'tile' &&
      e.targetId === gone.targetId &&
      physicsDef(e.physics).char);
    setTile(gone.x, gone.y,
      rest.length ? physicsDef(rest.at(-1).physics).char : '.');
  }
  refreshAfterStackChange(
    `${kind === 'physics' ? '🧲 Physics' : '✨ Effekt'} ` +
    `„${gone.name}“ entfernt.`);
}
function moveStackEntry(kind, entryId, dir) {
  const list = kind === 'physics' ? state.map.physics
    : state.map.effects;
  const i = list.findIndex(e => e.id === entryId);
  if (i < 0) return;
  const entry = list[i];
  let j = i + dir;
  while (j >= 0 && j < list.length &&
      (list[j].targetType !== entry.targetType ||
       list[j].targetId !== entry.targetId)) j += dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  refreshAfterStackChange('Stack-Reihenfolge geändert.');
}
function duplicateStackEntry(kind, entryId) {
  const list = kind === 'physics' ? state.map.physics
    : state.map.effects;
  const src = list.find(e => e.id === entryId);
  if (!src) return;
  const copy = clone(src);
  copy.id = uid(kind === 'physics' ? 'phys' : 'fx');
  list.splice(list.indexOf(src) + 1, 0, copy);
  refreshAfterStackChange(`⧉ „${src.name}“ im Stack dupliziert.`);
}
function removeStacksForTarget(targetType, targetId) {
  state.map.physics = state.map.physics.filter(e =>
    !(e.targetType === targetType && e.targetId === targetId));
  state.map.effects = state.map.effects.filter(e =>
    !(e.targetType === targetType && e.targetId === targetId));
  syncObjectStacks();
}
function copyStacksForTarget(fromType, fromId, toType, toId) {
  for (const e of state.map.physics.filter(p =>
      p.targetType === fromType && p.targetId === fromId))
    state.map.physics.push({ ...clone(e), id: uid('phys'),
      targetType: toType, targetId: toId });
  for (const e of state.map.effects.filter(p =>
      p.targetType === fromType && p.targetId === fromId))
    state.map.effects.push({ ...clone(e), id: uid('fx'),
      targetType: toType, targetId: toId });
  syncObjectStacks();
}
function createDrawingFromDraft(draft) {
  const drawing = sanitizeShape({
    id: uid('draw'),
    name: `Zeichnung ${state.map.drawings.length + 1}`,
    shape: draft.shape, x: draft.x, y: draft.y,
    w: draft.w, h: draft.h, r: draft.r, points: draft.points,
    color: state.draw.color, fill: state.draw.fill,
    opacity: state.draw.opacity,
    strokeWidth: state.draw.strokeWidth,
    pixelSize: state.draw.pixelSize, visible: true,
  }, 'drawing');
  state.map.drawings.push(drawing);
  const idx = state.map.drawings.length - 1;
  selectObject('drawing', idx, null, null, false);
  const target = targetDescriptor('drawing', idx);
  if (state.draw.physics && state.draw.physics !== 'none')
    assignPhysics(target, state.draw.physics);
  if (state.draw.effect) assignEffect(target, state.draw.effect);
  selectObject('drawing', idx);
  setStatus(`✏️ ${drawing.name} (${drawing.shape}) angelegt` +
    (drawing.physics !== 'none'
      ? ` mit Physics „${physicsDef(drawing.physics).name}“.`
      : '. Physics-Block draufziehen zum Belegen.'));
  autosaveDraft();
  return drawing;
}
function createHitboxFromDraft(draft) {
  const hitbox = sanitizeShape({
    id: uid('hit'),
    name: `Hitbox ${state.map.hitboxes.length + 1}`,
    shape: draft.shape, x: draft.x, y: draft.y,
    w: draft.w, h: draft.h, r: draft.r, points: draft.points,
    color: '#ff4f7b', fill: true, opacity: .35,
    strokeWidth: .12, visible: true,
  }, 'hitbox');
  state.map.hitboxes.push(hitbox);
  selectObject('hitbox', state.map.hitboxes.length - 1);
  setStatus(`🎯 ${hitbox.name} (${hitbox.shape}) angelegt – ` +
    'Punkte/Ecken ziehen zum Bearbeiten, Physics draufziehen.');
  autosaveDraft();
  return hitbox;
}
function finishPolygon() {
  const draft = state.polygonDraft;
  if (!draft || draft.points.length < 3) {
    setStatus('⬠ Eigene Form braucht mindestens 3 Punkte – ' +
      'in die Map tippen/klicken.', true);
    return;
  }
  state.polygonDraft = null;
  if (state.tool === 'draw' && state.draw.shape === 'free') {
    // Freie Form als geschlossene Zeichnung uebernehmen.
    createDrawingFromDraft({ ...draft, shape: 'polygon' });
  } else createHitboxFromDraft({ ...draft, shape: 'polygon' });
}


// ---------- Physics-/Effekte-Liste: Drag&Drop + Touch ----------
function makeDragChip(kind, def) {
  const chip = el('button', null, 'ed-chip');
  chip.type = 'button';
  chip.draggable = true;
  chip.title = `${def.name} gedrückt halten und auf ein Objekt ` +
    'ziehen, oder tippen und dann Objekt antippen';
  chip.setAttribute('aria-pressed', String(
    kind === 'physics' ? state.activePhysics === def.id
      : state.activeEffect === def.id));
  const icon = el('span', def.icon);
  const text = el('span', null, 'chip-name');
  text.append(document.createTextNode(
    `${def.name} · ${kind === 'physics' ? 'Physics' : 'Effekt'}`));
  const desc = el('span', def.desc || 'Auf Objekt ziehen/stacken',
    'chip-desc');
  text.appendChild(desc);
  chip.append(icon, text);
  chip.addEventListener('dragstart', ev => {
    ev.dataTransfer?.setData('text/plain',
      JSON.stringify({ kind, id: def.id }));
    if (ev.dataTransfer) ev.dataTransfer.effectAllowed = 'copy';
  });
  chip.addEventListener('click', () => {
    if (Date.now() - num(chip.dataset.draggedAt) < 350) return;
    if (kind === 'physics') {
      state.activePhysics = def.id;
      setTool('physics');
      setStatus(`🧲 Physics „${def.name}“ als Pinsel – Objekt ` +
        'antippen oder Block gedrückt halten und draufziehen.');
    } else {
      state.activeEffect = def.id;
      setTool('effect');
      setStatus(`✨ Effekt „${def.name}“ als Pinsel – Objekt ` +
        'antippen oder Block gedrückt halten und draufziehen.');
    }
    renderPhysicsList(); renderEffectsList();
  });
  chip.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'mouse') return;
    const startX = ev.clientX, startY = ev.clientY;
    let ghost = null, held = false;
    const holdTimer = setTimeout(() => {
      held = true;
      chip.setAttribute('aria-pressed', 'true');
      setStatus(`✋ „${def.name}“ festhalten und auf ein Objekt ` +
        'ziehen, dann loslassen.');
    }, 220);
    const move = mv => {
      const dist = Math.hypot(mv.clientX - startX,
        mv.clientY - startY);
      if (!held && dist > 14) { cleanup(); return; }
      if (!held) return;
      mv.preventDefault();
      if (!ghost) {
        ghost = el('div', `${def.icon} ${def.name}`,
          'ed-drag-ghost');
        document.body.appendChild(ghost);
      }
      ghost.style.left = mv.clientX + 'px';
      ghost.style.top = mv.clientY + 'px';
    };
    const up = uv => {
      clearTimeout(holdTimer);
      if (ghost) {
        chip.dataset.draggedAt = String(Date.now());
        dropChipAt(kind, def.id, uv.clientX, uv.clientY);
      }
      cleanup();
    };
    const cleanup = () => {
      clearTimeout(holdTimer);
      ghost?.remove();
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', cleanup);
    };
    addEventListener('pointermove', move, { passive: false });
    addEventListener('pointerup', up);
    addEventListener('pointercancel', cleanup);
  });
  return chip;
}
function dropChipAt(kind, id, clientX, clientY) {
  const under = document.elementFromPoint(clientX, clientY);
  const treeItem = under?.closest?.('[data-target-kind]');
  if (treeItem) {
    const target = targetDescriptor(treeItem.dataset.targetKind,
      Number(treeItem.dataset.targetIndex));
    if (target) {
      selectObject(target.kind, target.index, null, null, false);
      if (kind === 'physics') assignPhysics(target, id);
      else assignEffect(target, id);
      return true;
    }
  }
  const r = refs.canvas.getBoundingClientRect();
  if (clientX < r.left || clientX > r.right ||
      clientY < r.top || clientY > r.bottom) {
    setStatus('Losgelassen ausserhalb der Map – nichts belegt.',
      true);
    return false;
  }
  const px = (clientX - r.left) / r.width * state.map.width;
  const py = (clientY - r.top) / r.height * state.map.height;
  const target = objectAtPoint(px, py) ||
    targetDescriptor('tile', -1, Math.floor(px), Math.floor(py));
  selectObject(target.kind, target.index, target.x, target.y, false);
  if (kind === 'physics') assignPhysics(target, id);
  else assignEffect(target, id);
  return true;
}
function renderPhysicsList() {
  if (!refs.physicsList) return;
  refs.physicsList.textContent = '';
  const list = el('div', null, 'ed-chip-list');
  for (const def of PHYSICS_DEFS)
    list.appendChild(makeDragChip('physics', def));
  refs.physicsList.appendChild(list);
}
function renderEffectsList() {
  if (!refs.effectsList) return;
  refs.effectsList.textContent = '';
  const list = el('div', null, 'ed-chip-list');
  for (const def of EFFECT_DEFS)
    list.appendChild(makeDragChip('effect', def));
  refs.effectsList.appendChild(list);
}

// ---------- Outliner (links, Blender) ----------
function renderOutliner() {
  const box = refs.outliner;
  if (!box || !state.map) return;
  box.textContent = '';
  const map = state.map;
  const group = (title, items) => {
    const g = el('div', null, 'ed-outliner-group');
    g.appendChild(el('h4', `${title} (${items.length})`));
    for (const item of items) g.appendChild(item);
    if (!items.length)
      g.appendChild(el('p', '— leer —', 'ed-hint'));
    box.appendChild(g);
  };
  const treeItem = (label, kind, index, obj, onDelete) => {
    const row = el('div', null, 'ed-tree-item' +
      (state.selectedObject.kind === kind &&
       state.selectedObject.index === index ? ' sel' : ''));
    row.dataset.targetKind = kind;
    row.dataset.targetIndex = String(index);
    row.addEventListener('dragover', ev => ev.preventDefault());
    row.addEventListener('drop', ev => {
      ev.preventDefault();
      try {
        const data = JSON.parse(
          ev.dataTransfer?.getData('text/plain') || '{}');
        const target = targetDescriptor(kind, index);
        if (data.kind === 'physics')
          assignPhysics(target, data.id);
        else if (data.kind === 'effect')
          assignEffect(target, data.id);
      } catch {}
    });
    row.appendChild(btn(label, () => selectObject(kind, index),
      'grow'));
    if (obj) row.appendChild(btn(
      obj.visible === false ? '🚫' : '👁', () => {
        obj.visible = obj.visible === false;
        drawMap(); renderOutliner(); autosaveDraft();
      }));
    if (onDelete) row.appendChild(btn('🗑', onDelete, 'danger'));
    return row;
  };
  group('🗺 Map', [treeItem(
    `${map.name} · ${map.width}×${map.height}`, 'map', -1, null)]);
  group('🌿 Elemente / Assets', map.elements.map((e, i) =>
    treeItem(`${paletteDef(e.type)?.icon || '◆'} ` +
      `${paletteDef(e.type)?.label || e.type}` +
      `${e.physics && e.physics !== 'none'
        ? ' · 🧲' + physicsDef(e.physics).name : ''}` +
      `${e.effects?.length ? ' · ✨' + e.effects.length : ''}`,
      'element', i, e, () => {
        removeStacksForTarget('element', e.uid);
        map.elements.splice(i, 1);
        selectObject('none', -1);
        renderAll(); autosaveDraft();
      })));
  group('✏️ Zeichnungen', map.drawings.map((d, i) =>
    treeItem(`✏️ ${d.name} (${d.shape})` +
      `${d.physics !== 'none'
        ? ' · 🧲' + physicsDef(d.physics).name : ''}` +
      `${d.effects?.length ? ' · ✨' + d.effects.length : ''}`,
      'drawing', i, d, () => deleteShape('drawing', i))));
  group('🎯 Hitboxen', map.hitboxes.map((h, i) =>
    treeItem(`🎯 ${h.name} (${h.shape})` +
      `${h.physics !== 'none'
        ? ' · 🧲' + physicsDef(h.physics).name : ''}`,
      'hitbox', i, h, () => deleteShape('hitbox', i))));
  group('🖼 Hintergrund-Layer', map.backgroundLayers.map((l, i) =>
    treeItem(`🖼 ${l.name}`, 'layer', i, l, () => {
      map.backgroundLayers.splice(i, 1);
      selectObject('none', -1);
      renderAll(); autosaveDraft();
    })));
  const stackItem = (kind, entry) => {
    const row = el('div', null, 'ed-tree-item');
    const def = kind === 'physics'
      ? physicsDef(entry.physics) : effectDef(entry.effect);
    row.appendChild(btn(
      `${def.icon} ${entry.name} → ${entry.targetType}` +
      `${entry.x != null ? ` (${Math.round(entry.x)},` +
        `${Math.round(entry.y)})` : ''}`,
      () => {
        const list = entry.targetType === 'element'
          ? map.elements : entry.targetType === 'drawing'
            ? map.drawings : map.hitboxes;
        const idx = list?.findIndex(o =>
          (o.uid || o.id) === entry.targetId);
        if (idx >= 0) selectObject(entry.targetType, idx);
        else if (entry.targetType === 'tile')
          selectObject('tile', -1, entry.x, entry.y);
      }, 'grow'));
    row.appendChild(btn('🗑', () =>
      removeStackEntry(kind, entry.id), 'danger'));
    return row;
  };
  group('🧲 Physics', map.physics.map(e => stackItem('physics', e)));
  group('✨ Effekte', map.effects.map(e => stackItem('effect', e)));
  group('🧍 Charakter', [treeItem(
    `🧍 ${state.character.name}`, 'map', -1, null)]);
}
function deleteShape(kind, index) {
  const list = kind === 'drawing' ? state.map.drawings
    : state.map.hitboxes;
  const obj = list[index];
  if (!obj) return;
  removeStacksForTarget(kind, obj.id);
  list.splice(index, 1);
  selectObject('none', -1);
  renderAll(); autosaveDraft();
  setStatus(`🗑 ${obj.name} gelöscht.`);
}
function duplicateShape(kind, index) {
  const list = kind === 'drawing' ? state.map.drawings
    : state.map.hitboxes;
  const src = list[index];
  if (!src) return;
  const copy = clone(src);
  copy.id = uid(kind === 'drawing' ? 'draw' : 'hit');
  copy.name = (src.name + ' Kopie').slice(0, 60);
  translateShape(copy, 1, 0);
  list.push(copy);
  copyStacksForTarget(kind, src.id, kind, copy.id);
  selectObject(kind, list.length - 1);
  renderAll(); autosaveDraft();
  setStatus(`⧉ ${src.name} dupliziert (inkl. Stack).`);
}

// ---------- Properties: Physics/Effekte-Stack ----------
function stackParamFields(kind, entry) {
  const wrap = el('div');
  const upd = () => {
    syncObjectStacks(); drawMap(); renderTimeline();
    autosaveDraft();
  };
  const keys = kind === 'effect'
    ? [['strength', 'Stärke', 0, 10, .1],
       ['start', 'Start s', 0, 60, .1],
       ['duration', 'Dauer s', 0, 60, .1],
       ['count', 'Anzahl', 0, 500, 1]]
    : [['gravityScale', 'Gravity ×', -3, 5, .05],
       ['frictionScale', 'Reibung ×', 0, 5, .05],
       ['bounce', 'Bounce ×', 0, 5, .05],
       ['damage', 'Schaden %', 0, 999, 1],
       ['hits', 'Treffer bis Bruch', 1, 99, 1],
       ['respawn', 'Respawn s', 0, 120, .5],
       ['pair', 'Portal-Paar', 0, 99, 1]];
  for (const [key, label, lo, hi, step] of keys) {
    if (kind === 'physics' &&
        entry.params[key] === undefined &&
        !['gravityScale', 'frictionScale'].includes(key))
      continue;
    wrap.appendChild(fieldRow(label,
      numInput(entry.params[key] ?? (key.endsWith('Scale') ? 1 : 0),
        lo, hi, step, v => { entry.params[key] = v; upd(); })));
  }
  const color = el('input');
  color.type = 'color';
  color.value = safeColor(entry.params.color, '#ffb703');
  color.addEventListener('input', () => {
    entry.params.color = color.value; upd();
  });
  wrap.appendChild(fieldRow('Farbe', color));
  return wrap;
}
function renderStackSection(box, kind, target) {
  const isPhysics = kind === 'physics';
  box.appendChild(el('h3', isPhysics
    ? '🧲 Physics-Stack' : '✨ Effekte-Stack'));
  const entries = stackEntries(kind, target);
  if (!entries.length)
    box.appendChild(el('p', isPhysics
      ? 'Keine Physics belegt. Block aus der Physics-Liste ' +
        'draufziehen oder unten hinzufügen.'
      : 'Keine Effekte. Effekt-Block draufziehen oder unten ' +
        'hinzufügen (stacken erlaubt).', 'ed-hint'));
  entries.forEach((entry, i) => {
    const def = isPhysics ? physicsDef(entry.physics)
      : effectDef(entry.effect);
    const item = el('div', null, 'ed-stack-item');
    item.appendChild(el('p',
      `${i + 1}. ${def.icon} ${entry.name}` +
      (isPhysics && i === 0 ? ' (primär)' : ''), 'ed-hint'));
    const row = el('div', null, 'ed-row');
    row.append(
      btn('⬆', () => moveStackEntry(kind, entry.id, -1)),
      btn('⬇', () => moveStackEntry(kind, entry.id, 1)),
      btn('⧉', () => duplicateStackEntry(kind, entry.id)),
      btn('🗑 Entfernen', () =>
        removeStackEntry(kind, entry.id), 'danger'),
    );
    item.append(row, stackParamFields(kind, entry));
    box.appendChild(item);
  });
  const select = el('select');
  for (const def of isPhysics ? PHYSICS_DEFS : EFFECT_DEFS) {
    const o = el('option', `${def.icon} ${def.name}`);
    o.value = def.id;
    select.appendChild(o);
  }
  select.value = isPhysics ? state.activePhysics
    : state.activeEffect;
  const row = el('div', null, 'ed-row');
  row.append(select, btn(isPhysics ? '🧲 Physics hinzufügen'
    : '✨ Effekt stacken', () => {
      if (isPhysics) assignPhysics(target, select.value);
      else assignEffect(target, select.value);
    }));
  if (entries.length) row.appendChild(btn('Alle entfernen', () => {
    for (const e of [...entries]) {
      const list = isPhysics ? state.map.physics
        : state.map.effects;
      const i = list.findIndex(x => x.id === e.id);
      if (i >= 0) list.splice(i, 1);
    }
    refreshAfterStackChange(isPhysics
      ? '🧲 Alle Physics vom Objekt entfernt.'
      : '✨ Alle Effekte vom Objekt entfernt.');
  }, 'danger'));
  box.appendChild(row);
}
function renderObjectProps() {
  const box = refs.objectProps;
  if (!box || !state.map) return;
  box.textContent = '';
  const target = selectedTarget() ||
    (state.selectedObject.kind === 'map'
      ? targetDescriptor('map') : null);
  if (!target) {
    box.appendChild(el('p',
      'Kein Objekt ausgewählt. Element, Zeichnung, Hitbox oder ' +
      'Tile antippen – oder Physics/Effekt-Block direkt auf ein ' +
      'Objekt ziehen.', 'ed-hint'));
    const row = el('div', null, 'ed-row');
    row.append(
      btn('Tile am Cursor wählen', () =>
        selectObject('tile', -1,
          state.cursor.x, state.cursor.y)),
      btn('Ganze Map wählen', () => {
        state.selectedObject = { kind: 'map', index: -1 };
        renderObjectProps(); renderOutliner();
      }),
    );
    box.appendChild(row);
    return;
  }
  box.appendChild(el('p', `Ausgewählt: ${target.label}`, 'ed-hint'));
  renderStackSection(box, 'physics', target);
  renderStackSection(box, 'effect', target);
}

// ---------- Properties: Zeichnung / Hitbox ----------
function renderShapeProps() {
  const box = refs.shapeProps;
  if (!box || !state.map) return;
  box.textContent = '';
  const target = selectedTarget();
  if (!target || !['drawing', 'hitbox'].includes(target.kind)) {
    box.appendChild(el('p',
      'Keine Zeichnung/Hitbox ausgewählt. Werkzeug „Frei ' +
      'zeichnen“ oder „Hitbox zeichnen“ nutzen; Punkte/Ecken ' +
      'danach direkt im Viewport ziehen.', 'ed-hint'));
    return;
  }
  const s = target.obj, kind = target.kind;
  const upd = () => {
    drawMap(); renderOutliner(); autosaveDraft();
  };
  const name = el('input');
  name.maxLength = 60; name.value = s.name;
  name.addEventListener('input', () => {
    s.name = name.value; autosaveDraft();
  });
  name.addEventListener('change', renderOutliner);
  box.appendChild(fieldRow('Name', name));
  box.appendChild(el('p',
    `Form: ${s.shape} · Punkte: ${s.points?.length || 0} · ` +
    `Physics: ${physicsDef(s.physics).name} · ` +
    `Effekte: ${s.effects?.length || 0}`, 'ed-hint'));
  const color = el('input');
  color.type = 'color'; color.value = safeColor(s.color);
  color.addEventListener('input', () => {
    s.color = color.value; upd();
  });
  const fill = el('input');
  fill.type = 'checkbox'; fill.checked = !!s.fill;
  fill.addEventListener('change', () => {
    s.fill = fill.checked; upd();
  });
  const visible = el('input');
  visible.type = 'checkbox'; visible.checked = s.visible !== false;
  visible.addEventListener('change', () => {
    s.visible = visible.checked; upd();
  });
  box.append(
    fieldRow('Farbe', color),
    fieldRow('Gefüllt', fill),
    fieldRow('Sichtbar', visible),
    fieldRow('Deckkraft', numInput(s.opacity, 0, 1, .05,
      v => { s.opacity = clamp(v, 0, 1); upd(); })),
    fieldRow('Strichstärke', numInput(s.strokeWidth, .02, 3, .02,
      v => { s.strokeWidth = clamp(v, .02, 3); upd(); })),
  );
  if (s.shape === 'circle') {
    box.append(
      fieldRow('Mitte X', numInput(s.x, -50, 1000, .25,
        v => { s.x = v; upd(); })),
      fieldRow('Mitte Y', numInput(s.y, -50, 1000, .25,
        v => { s.y = v; upd(); })),
      fieldRow('Radius', numInput(s.r, .05, 250, .1,
        v => { s.r = clamp(v, .05, 250); upd(); })),
    );
  } else if (s.shape === 'rect') {
    box.append(
      fieldRow('X', numInput(s.x, -50, 1000, .25,
        v => { s.x = v; upd(); })),
      fieldRow('Y', numInput(s.y, -50, 1000, .25,
        v => { s.y = v; upd(); })),
      fieldRow('Breite', numInput(s.w, .05, 500, .25,
        v => { s.w = clamp(v, .05, 500); upd(); })),
      fieldRow('Höhe', numInput(s.h, .05, 500, .25,
        v => { s.h = clamp(v, .05, 500); upd(); })),
    );
  } else {
    box.appendChild(el('p',
      'Punkte direkt im Viewport ziehen (Lupe hilft).', 'ed-hint'));
    const row = el('div', null, 'ed-row');
    row.append(
      btn('➕ Punkt', () => {
        const b = shapeBounds(s);
        s.points.push({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
        renderShapeProps(); upd();
      }),
      btn('➖ Letzter Punkt', () => {
        if (s.points.length > (s.shape === 'polygon' ? 3 : 1))
          s.points.pop();
        renderShapeProps(); upd();
      }),
    );
    box.appendChild(row);
    if (s.shape === 'pixel')
      box.appendChild(fieldRow('Pixelgröße',
        numInput(s.pixelSize, .05, 2, .05,
          v => { s.pixelSize = clamp(v, .05, 2); upd(); })));
  }
  const row = el('div', null, 'ed-row');
  row.append(
    btn('⧉ Duplizieren', () =>
      duplicateShape(kind, target.index)),
    btn('🗑 Löschen', () => deleteShape(kind, target.index),
      'danger'),
    btn(kind === 'drawing' ? '🎯 Als Hitbox kopieren'
      : '✏️ Als Zeichnung kopieren', () => {
        const copy = clone(s);
        copy.id = uid(kind === 'drawing' ? 'hit' : 'draw');
        copy.name = (s.name + (kind === 'drawing'
          ? ' Hitbox' : ' Zeichnung')).slice(0, 60);
        if (['free', 'pixel', 'line'].includes(copy.shape))
          copy.shape = 'polygon';
        const list = kind === 'drawing' ? state.map.hitboxes
          : state.map.drawings;
        list.push(sanitizeShape(copy,
          kind === 'drawing' ? 'hitbox' : 'drawing'));
        selectObject(kind === 'drawing' ? 'hitbox' : 'drawing',
          list.length - 1);
        renderAll(); autosaveDraft();
      }),
  );
  box.appendChild(row);
  if (kind === 'drawing') {
    const imgRow = el('div', null, 'ed-row');
    imgRow.append(
      btn(s.asset ? '🖼 Bild ersetzen' : '🖼 Bild in Form legen',
        () => pickImage(src => {
          s.asset = src; upd(); renderShapeProps();
          setStatus('🖼 Bild in Zeichnung gelegt.');
        })),
      btn('Bild entfernen', () => {
        s.asset = null; upd(); renderShapeProps();
      }),
    );
    box.appendChild(imgRow);
  }
}

// ---------- Timeline (unten, Blender) ----------
let timelineRaf = 0, timelineLast = 0;
function renderTimeline() {
  if (!refs.tlClips || !state.map) return;
  const tl = state.timeline;
  refs.tlTime.max = tl.duration;
  refs.tlTime.value = tl.time;
  refs.tlLabel.textContent = tl.time.toFixed(2) + ' s';
  refs.tlAnim.value = tl.anim;
  const anim = state.character.animations?.[tl.anim];
  const frames = clamp(Math.round(anim?.frames) || 1, 1, 64);
  const fps = clamp(num(anim?.fps, 12) || 12, 1, 60);
  const frame = Math.floor(tl.time * fps) % frames;
  refs.tlFrame.textContent =
    `${tl.anim}: Frame ${frame + 1}/${frames} @ ${fps} fps`;
  refs.tlPlay.textContent = tl.playing
    ? '⏸ Pause' : '▶ Abspielen';
  const track = refs.tlClips;
  track.textContent = '';
  for (const entry of state.map.effects) {
    const start = clamp(num(entry.params.start), 0, tl.duration);
    const duration = clamp(num(entry.params.duration, 2) || 2,
      .1, tl.duration);
    const clip = el('button',
      `${effectDef(entry.effect).icon} ${entry.name}`,
      'ed-clip');
    clip.type = 'button';
    clip.style.left = (start / tl.duration * 100) + '%';
    clip.style.width =
      Math.max(4, duration / tl.duration * 100) + '%';
    clip.title = 'Ziehen = Startzeit, Tippen = Objekt wählen';
    clip.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      const rect = track.getBoundingClientRect();
      const startX = ev.clientX, start0 = start;
      let moved = false;
      const move = mv => {
        const dt = (mv.clientX - startX) / rect.width *
          tl.duration;
        if (Math.abs(dt) > .02) moved = true;
        entry.params.start = clamp(
          Math.round((start0 + dt) * 20) / 20, 0,
          tl.duration - .1);
        clip.style.left =
          (entry.params.start / tl.duration * 100) + '%';
      };
      const up = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        if (!moved) {
          const list = entry.targetType === 'element'
            ? state.map.elements : entry.targetType === 'drawing'
              ? state.map.drawings : state.map.hitboxes;
          const idx = list?.findIndex(o =>
            (o.uid || o.id) === entry.targetId);
          if (idx >= 0) selectObject(entry.targetType, idx);
        }
        renderTimeline(); renderObjectProps(); autosaveDraft();
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    });
    track.appendChild(clip);
  }
  const head = el('div', null, 'ed-playhead');
  head.style.left = (tl.time / tl.duration * 100) + '%';
  track.appendChild(head);
}
function timelineTick(now) {
  if (!state.timeline.playing || !isOpen) return;
  const dt = Math.min(.1, (now - timelineLast) / 1000 || 0);
  timelineLast = now;
  state.timeline.time =
    (state.timeline.time + dt) % state.timeline.duration;
  renderTimeline();
  drawPreview();
  drawMap();
  timelineRaf = requestAnimationFrame(timelineTick);
}
function setTimelinePlaying(on) {
  state.timeline.playing = on;
  cancelAnimationFrame(timelineRaf);
  if (on) {
    timelineLast = performance.now();
    timelineRaf = requestAnimationFrame(timelineTick);
  }
  renderTimeline();
}
function syncDrawControls() {
  if (!refs.drawShape) return;
  refs.drawShape.value = state.draw.shape;
  refs.drawColor.value = safeColor(state.draw.color);
  refs.drawFill.checked = !!state.draw.fill;
  refs.strokeWidth.value = state.draw.strokeWidth;
  refs.pixelSize.value = state.draw.pixelSize;
  refs.drawPhysics.value = state.draw.physics;
  refs.drawEffect.value = state.draw.effect || '';
  refs.hitboxShape.value = state.hitboxShape;
  refs.magnifierOn.checked = !!state.magnifier.on;
  refs.magnifierShape.value = state.magnifier.shape;
  refs.magnifierZoom.value = state.magnifier.zoom;
  refs.magnifierSize.value = state.magnifier.size;
  refs.zoom.max = 6;
}

// ---------- Formen / Hitboxen / Lupe zeichnen ----------
function shapePath(ctx, s) {
  ctx.beginPath();
  if (s.shape === 'circle') {
    ctx.arc(s.x * CELL, s.y * CELL, s.r * CELL, 0,
      Math.PI * 2);
  } else if (s.shape === 'rect') {
    ctx.rect(s.x * CELL, s.y * CELL, s.w * CELL, s.h * CELL);
  } else if (s.shape === 'pixel') {
    const ps = (s.pixelSize || .25) * CELL;
    for (const p of s.points || [])
      ctx.rect(p.x * CELL, p.y * CELL, ps, ps);
  } else {
    const pts = s.points || [];
    pts.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x * CELL, p.y * CELL);
      else ctx.lineTo(p.x * CELL, p.y * CELL);
    });
    if (s.shape === 'polygon' && pts.length > 2)
      ctx.closePath();
  }
}
function effectActive(entry) {
  const start = num(entry.params?.start);
  const duration = num(entry.params?.duration, 2) || 2;
  return state.timeline.time >= start &&
    state.timeline.time <= start + duration;
}
function drawOneShape(ctx, s, isHitbox, selected) {
  if (s.visible === false && !selected) return;
  ctx.save();
  ctx.globalAlpha = clamp(num(s.opacity, 1), 0, 1);
  const fx = (s.effects || []).filter(effectActive);
  if (fx.some(e => ['glow', 'flash', 'flames',
      'shield-glow'].includes(e.effect))) {
    ctx.shadowColor = fx[0].params?.color || '#ffb703';
    ctx.shadowBlur = 14;
  }
  shapePath(ctx, s);
  if (s.fill || isHitbox) {
    ctx.fillStyle = s.color;
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.strokeStyle = isHitbox ? '#ff4f7b' : s.color;
  ctx.lineWidth = Math.max(1.5,
    (s.strokeWidth || .18) * CELL);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (isHitbox) ctx.setLineDash([6, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  const img = !isHitbox ? imageFor(s.asset) : null;
  if (img) {
    const b = shapeBounds(s);
    ctx.save();
    shapePath(ctx, s);
    ctx.clip();
    ctx.drawImage(img, b.x * CELL, b.y * CELL,
      b.w * CELL, b.h * CELL);
    ctx.restore();
  }
  // Effekt-Marker (Stack sichtbar machen)
  fx.forEach((entry, i) => {
    const b = shapeBounds(s);
    ctx.font = `${CELL}px system-ui`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText(effectDef(entry.effect).icon,
      (b.x + i * .8) * CELL, b.y * CELL);
  });
  if (selected) {
    const b = shapeBounds(s);
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(b.x * CELL - 3, b.y * CELL - 3,
      b.w * CELL + 6, b.h * CELL + 6);
    ctx.setLineDash([]);
    for (const h of handlesFor(s)) {
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#b26a00'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(h.x * CELL, h.y * CELL, 5, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${CELL - 3}px system-ui`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText(s.name, b.x * CELL, b.y * CELL - 4);
  }
  ctx.restore();
}
function drawDrawings(ctx) {
  (state.map.drawings || []).forEach((s, i) =>
    drawOneShape(ctx, s, false,
      state.selectedObject.kind === 'drawing' &&
      state.selectedObject.index === i));
  const draft = state.shapeDraft || state.polygonDraft;
  if (draft) {
    const preview = sanitizeShape({
      ...draft, id: 'draft', name: 'Entwurf',
      color: state.tool === 'hitbox' ? '#ff4f7b'
        : state.draw.color,
      fill: state.draw.fill, opacity: .7,
      strokeWidth: state.draw.strokeWidth,
      pixelSize: state.draw.pixelSize, visible: true,
    }, state.tool === 'hitbox' ? 'hitbox' : 'drawing');
    drawOneShape(ctx, preview, state.tool === 'hitbox', true);
  }
}
function drawHitboxesAndBadges(ctx) {
  (state.map.hitboxes || []).forEach((s, i) =>
    drawOneShape(ctx, s, true,
      state.selectedObject.kind === 'hitbox' &&
      state.selectedObject.index === i));
  // Physics-Badges an Tiles/Objekten
  ctx.save();
  ctx.font = `${CELL - 2}px system-ui`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  for (const entry of state.map.physics || []) {
    if (entry.x == null) continue;
    ctx.fillText(physicsDef(entry.physics).icon,
      entry.x * CELL + 1, entry.y * CELL + 1);
  }
  ctx.restore();
}
function drawMagnifier() {
  const mag = refs.magnifier;
  if (!mag || !refs.canvas || !state.map) return;
  const on = state.magnifier.on && isOpen;
  mag.style.display = on ? 'block' : 'none';
  if (!on) return;
  const size = clamp(Math.round(state.magnifier.size) || 190,
    110, 420);
  if (mag.width !== size) { mag.width = size; mag.height = size; }
  mag.style.width = size + 'px';
  mag.style.height = size + 'px';
  if(Number.isFinite(state.magnifier.x)){
   mag.style.left=state.magnifier.x+'px';mag.style.right='auto';
   mag.style.top=(state.magnifier.y||0)+'px';}
  else{mag.style.left='auto';mag.style.right='10px';mag.style.top='10px';}
  mag.className = 'ed-magnifier ' + state.magnifier.shape;
  const ctx = mag.getContext('2d');
  const center = state.hoverPoint ||
    { x: state.cursor.x + .5, y: state.cursor.y + .5 };
  const zoom = clamp(num(state.magnifier.zoom, 5), 2, 14);
  const srcSize = size / zoom;
  const sx = center.x * CELL - srcSize / 2;
  const sy = center.y * CELL - srcSize / 2;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#071426';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(refs.canvas, sx, sy, srcSize, srcSize,
    0, 0, size, size);
  // Pixel-/Tile-Raster in der Lupe
  ctx.strokeStyle = 'rgba(255,255,255,.35)';
  ctx.lineWidth = 1;
  const step = CELL * zoom;
  const offX = ((-sx * zoom) % step + step) % step;
  const offY = ((-sy * zoom) % step + step) % step;
  ctx.beginPath();
  for (let x = offX; x <= size; x += step) {
    ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, size);
  }
  for (let y = offY; y <= size; y += step) {
    ctx.moveTo(0, y + .5); ctx.lineTo(size, y + .5);
  }
  ctx.stroke();
  ctx.strokeStyle = '#ff4f7b'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size / 2 - 12, size / 2);
  ctx.lineTo(size / 2 + 12, size / 2);
  ctx.moveTo(size / 2, size / 2 - 12);
  ctx.lineTo(size / 2, size / 2 + 12);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui';
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText(`🔍 ${zoom}×`, 6, 5);
}

function applyPreviewSize() {
  if (!refs.canvas) return null;
  const boxW = refs.canvasBox?.clientWidth || 0;
  const res = previewResolutionFor({ ...state.preview,
    availableWidth: boxW > 0 ? boxW * state.zoom : 0 });
  state.preview = { ratio: res.ratio, locked: res.locked,
    width: res.width, height: res.height };
  refs.canvas.style.width = res.displayWidth + 'px';
  refs.canvas.style.height = res.displayHeight + 'px';
  refs.canvas.style.aspectRatio = res.ratio.replace(':', ' / ');
  if (refs.previewRatio) refs.previewRatio.value = res.ratio;
  if (refs.previewLock) refs.previewLock.checked = res.locked;
  if (refs.previewWidth &&
      document.activeElement !== refs.previewWidth)
    refs.previewWidth.value = res.width;
  if (refs.previewHeight &&
      document.activeElement !== refs.previewHeight)
    refs.previewHeight.value = res.height;
  if (refs.previewResult)
    refs.previewResult.textContent =
      `${res.ratio}${res.locked ? ' 🔒' : ''} · ` +
      `${res.width}×${res.height} → ` +
      `${res.displayWidth}×${res.displayHeight} px`;
  return res;
}
function drawMap() {
  if (!refs.canvas || !state.map) return;
  const map = state.map, cv = refs.canvas;
  const W = map.width * CELL, H = map.height * CELL;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  applyPreviewSize();
  const ctx = cv.getContext('2d');
  const theme = map.theme || {};
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, theme.skyTop || '#87ceeb');
  grad.addColorStop(1, theme.skyBottom || '#e8f7ff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Hintergrund-Layer in Reihenfolge (erster = ganz hinten).
  for (const layer of map.backgroundLayers || []) {
    if (layer.visible === false) continue;
    ctx.save();
    ctx.globalAlpha = clamp(num(layer.opacity, 1), 0, 1);
    const img = imageFor(layer.src);
    // Layer-x/y sind im Spiel Pixel (basic.js), hier auf die
    // Vorschau-Breite/-Hoehe heruntergerechnet.
    const ox = num(layer.x) * W / 1280 -
      num(layer.parallax) * W * 0.08;
    const oy = num(layer.y) * H / 720;
    if (img) {
      const cover = Math.max(W / img.naturalWidth,
        H / img.naturalHeight) * clamp(num(layer.scale, 1) || 1, .1, 8);
      const w = img.naturalWidth * cover, h = img.naturalHeight * cover;
      ctx.drawImage(img, ox + (W - w) / 2, oy + (H - h) / 2, w, h);
    } else {
      ctx.fillStyle = layer.color || '#87ceeb';
      const s = clamp(num(layer.scale, 1) || 1, .1, 8);
      ctx.fillRect(ox + W * (1 - s) / 2, oy + H * (1 - s) / 2,
        W * s, H * s);
    }
    ctx.restore();
  }
  // Tiles
  const tileColors = {
    '#': theme.ground || '#8a4f24', '=': theme.top || '#2fbf4a',
    '?': '#f5b301', B: '#a9713f', P: '#7b4fd0',
    H: '#14060a', L: '#c9a227',
  };
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      const ch = map.grid[y]?.[x] || '.';
      if (ch === '.') continue;
      const px = x * CELL, py = y * CELL;
      if (ch === 'L') {
        ctx.strokeStyle = tileColors.L; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px + 3, py); ctx.lineTo(px + 3, py + CELL);
        ctx.moveTo(px + CELL - 3, py);
        ctx.lineTo(px + CELL - 3, py + CELL);
        ctx.moveTo(px + 3, py + CELL / 2);
        ctx.lineTo(px + CELL - 3, py + CELL / 2);
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = tileColors[ch] || '#888';
      ctx.fillRect(px, py, CELL, CELL);
      if (ch === '#' && (map.grid[y - 1]?.[x] || '.') === '.') {
        ctx.fillStyle = theme.top || '#2fbf4a';
        ctx.fillRect(px, py, CELL, 5);
      }
      if (ch === '=') {
        ctx.fillStyle = theme.topLight || '#8ee653';
        ctx.fillRect(px, py, CELL, 4);
      }
      if (ch === '?' || ch === 'P' || ch === 'H') {
        ctx.fillStyle = ch === 'H' ? '#ff4f7b' : '#fff';
        ctx.font = `bold ${CELL - 3}px system-ui`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ch === 'H' ? '✕' : ch,
          px + CELL / 2, py + CELL / 2 + 1);
      }
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1;
      ctx.strokeRect(px + .5, py + .5, CELL - 1, CELL - 1);
    }
  // Raster
  ctx.strokeStyle = 'rgba(255,255,255,.13)';
  ctx.beginPath();
  for (let x = 0; x <= map.width; x++) {
    ctx.moveTo(x * CELL + .5, 0); ctx.lineTo(x * CELL + .5, H);
  }
  for (let y = 0; y <= map.height; y++) {
    ctx.moveTo(0, y * CELL + .5); ctx.lineTo(W, y * CELL + .5);
  }
  ctx.stroke();
  // Freie Zeichnungen ueber Tiles, unter Elementen.
  drawDrawings(ctx);
  // Elemente
  let spawnNo = 0;
  (map.elements || []).forEach((e, i) => {
    if (e.visible === false &&
        i !== state.selectedElement) return;
    const def = paletteDef(e.type);
    const cx = (e.x + .5) * CELL, cy = (e.y + .5) * CELL;
    const size = CELL * 1.5 * clamp(num(e.scale, 1) || 1, .1, 8);
    ctx.save();
    ctx.globalAlpha = clamp(num(e.opacity, 1), 0, 1);
    if ((e.effects || []).some(fx => effectActive(fx) &&
        ['glow', 'flash', 'flames', 'shield-glow']
          .includes(fx.effect))) {
      ctx.shadowColor = e.effects[0].params?.color || '#ffb703';
      ctx.shadowBlur = 14;
    }
    ctx.translate(cx, cy);
    ctx.rotate(num(e.rotation) * Math.PI / 180);
    ctx.scale(e.flipX ? -1 : 1, e.flipY ? -1 : 1);
    const img = imageFor(e.asset) ||
      imageFor(state.assetData[e.type]);
    if (img) ctx.drawImage(img, -size / 2, -size / 2, size, size);
    else {
      ctx.font = `${size}px system-ui`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(def?.icon || '◆', 0, 1);
    }
    ctx.restore();
    if (e.type === 'player-spawn') {
      spawnNo++;
      ctx.fillStyle = '#ffb703';
      ctx.font = `bold ${CELL - 2}px system-ui`;
      ctx.textAlign = 'center';
      ctx.fillText('P' + spawnNo, cx, cy - size / 2 - 2);
    }
    if (e.count > 1) {
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${CELL - 4}px system-ui`;
      ctx.textAlign = 'left';
      ctx.fillText('×' + e.count, cx + size / 3, cy + size / 2);
    }
    if (i === state.selectedElement) {
      ctx.save();
      ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(cx - size / 2 - 3, cy - size / 2 - 3,
        size + 6, size + 6);
      ctx.restore();
    }
  });
  drawHitboxesAndBadges(ctx);
  // Hover + Tastatur-Cursor
  if (state.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1;
    ctx.strokeRect(state.hover.x * CELL + .5,
      state.hover.y * CELL + .5, CELL - 1, CELL - 1);
  }
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.strokeRect(state.cursor.x * CELL + 1,
    state.cursor.y * CELL + 1, CELL - 2, CELL - 2);
  ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
  ctx.strokeRect(state.cursor.x * CELL + 3,
    state.cursor.y * CELL + 3, CELL - 6, CELL - 6);
  drawMagnifier();
}

// ---------- Platzieren / Malen / Auswählen ----------
function setTile(x, y, ch) {
  const map = state.map;
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return;
  const row = [...map.grid[y]];
  if (row[x] === ch) return;
  row[x] = ch;
  map.grid[y] = row.join('');
}
function elementAt(x, y) {
  const els = state.map.elements || [];
  for (let i = els.length - 1; i >= 0; i--) {
    const e = els[i];
    const r = Math.max(.6, clamp(num(e.scale, 1) || 1, .1, 8) * .75);
    if (Math.abs(e.x - x) <= r && Math.abs(e.y - y) <= r) return i;
  }
  return -1;
}
function eraseAt(x, y) {
  setTile(x, y, '.');
  const removed = state.map.elements.filter(e =>
    Math.round(e.x) === x && Math.round(e.y) === y);
  for (const e of removed)
    removeStacksForTarget('element', e.uid);
  state.map.elements = state.map.elements.filter(e =>
    !(Math.round(e.x) === x && Math.round(e.y) === y));
  removeStacksForTarget('tile', `tile:${x},${y}`);
  if (removed.length) selectObject('none', -1, null, null, false);
}
function applyAt(x, y) {
  const map = state.map;
  x = clamp(Math.round(x), 0, map.width - 1);
  y = clamp(Math.round(y), 0, map.height - 1);
  state.cursor = { x, y };
  const px = x + .5, py = y + .5;
  if (state.tool === 'select') {
    const target = objectAtPoint(px, py) ||
      targetDescriptor('tile', -1, x, y);
    selectObject(target.kind, target.index, target.x, target.y);
    setStatus(`🖱 ${target.label} ausgewählt.`);
    return;
  }
  if (state.tool === 'physics' || state.tool === 'effect') {
    const target = objectAtPoint(px, py) ||
      targetDescriptor('tile', -1, x, y);
    selectObject(target.kind, target.index, target.x, target.y,
      false);
    if (state.tool === 'physics')
      assignPhysics(target, state.activePhysics);
    else assignEffect(target, state.activeEffect);
    return;
  }
  if (state.tool === 'draw') {
    if (state.draw.shape === 'pixel')
      createDrawingFromDraft({ shape: 'pixel',
        points: [{ x: Math.floor(px / state.draw.pixelSize) *
          state.draw.pixelSize,
          y: Math.floor(py / state.draw.pixelSize) *
            state.draw.pixelSize }] });
    else if (state.draw.shape === 'circle')
      createDrawingFromDraft({ shape: 'circle',
        x: px, y: py, r: 1.5 });
    else if (state.draw.shape === 'rect')
      createDrawingFromDraft({ shape: 'rect',
        x, y, w: 3, h: 2 });
    else createDrawingFromDraft({ shape: state.draw.shape,
      points: [{ x: px - 1, y: py }, { x: px + 1, y: py }] });
    return;
  }
  if (state.tool === 'hitbox') {
    if (state.hitboxShape === 'polygon') {
      if (!state.polygonDraft)
        state.polygonDraft = { shape: 'polygon', points: [] };
      state.polygonDraft.points.push({ x: px, y: py });
      setStatus(`⬠ Punkt ${state.polygonDraft.points.length} ` +
        'gesetzt – Enter am Startpunkt oder „Form schließen“.');
      drawMap(); autosaveDraft();
    } else if (state.hitboxShape === 'circle')
      createHitboxFromDraft({ shape: 'circle', x: px, y: py, r: 1.5 });
    else createHitboxFromDraft({ shape: 'rect', x, y, w: 3, h: 2 });
    return;
  }
  const def = paletteDef(state.paletteId);
  if (state.tool === 'erase' || def?.kind === 'erase') {
    const target = objectAtPoint(px, py);
    if (target && ['drawing', 'hitbox'].includes(target.kind))
      deleteShape(target.kind, target.index);
    else eraseAt(x, y);
  } else if (state.tool === 'tile' || def?.kind === 'tile') {
    setTile(x, y, def?.char || '#');
  } else if (def?.kind === 'layer') {
    addLayer();
  } else if (def) {
    const existing = map.elements.findIndex(e =>
      e.type === def.id && Math.round(e.x) === x &&
      Math.round(e.y) === y);
    if (existing >= 0) {
      selectObject('element', existing, null, null, false);
      setStatus(`${def.label} ist hier schon – ausgewählt, ` +
        'ziehen zum Verschieben.');
    } else {
      const e = makeElement(def.id, x, y);
      if (def.kind === 'character' &&
          safeImageSrc(state.character.model))
        e.asset = state.character.model;
      map.elements.push(e);
      selectObject('element', map.elements.length - 1,
        null, null, false);
      setStatus(`${def.icon || ''} ${def.label} gesetzt ` +
        `(${x}, ${y}).`);
    }
    renderElementProps(); renderOutliner(); renderObjectProps();
  }
  drawMap(); updateIssues(); autosaveDraft();
}
function deleteSelectedOrAtCursor() {
  const target = selectedTarget();
  if (target && ['drawing', 'hitbox'].includes(target.kind)) {
    deleteShape(target.kind, target.index);
    return;
  }
  let i = state.selectedElement;
  if (i < 0) i = elementAt(state.cursor.x, state.cursor.y);
  if (i >= 0 && state.map.elements[i]) {
    const [gone] = state.map.elements.splice(i, 1);
    removeStacksForTarget('element', gone.uid);
    selectObject('none', -1, null, null, false);
    setStatus(`🗑 ${paletteDef(gone.type)?.label || gone.type} ` +
      'gelöscht.');
  } else {
    eraseAt(state.cursor.x, state.cursor.y);
    setStatus('⌫ Zelle radiert.');
  }
  renderAll(); autosaveDraft();
}
function duplicateSelected() {
  const target = selectedTarget();
  if (target && ['drawing', 'hitbox'].includes(target.kind)) {
    duplicateShape(target.kind, target.index);
    return;
  }
  const e = state.map.elements[state.selectedElement];
  if (!e) { setStatus('Kein Objekt ausgewählt.', true); return; }
  const copy = clone(e);
  copy.uid = uid('el');
  copy.x = clamp(e.x + 1, 0, state.map.width - 1);
  state.map.elements.push(copy);
  copyStacksForTarget('element', e.uid, 'element', copy.uid);
  selectObject('element', state.map.elements.length - 1,
    null, null, false);
  setStatus('⧉ Element dupliziert (inkl. Physics/Effekt-Stack).');
  renderAll(); autosaveDraft();
}
function cellFromEvent(ev) {
  const r = refs.canvas.getBoundingClientRect();
  const map = state.map;
  const px = (ev.clientX - r.left) / r.width * map.width;
  const py = (ev.clientY - r.top) / r.height * map.height;
  return {
    x: clamp(Math.floor(px), 0, map.width - 1),
    y: clamp(Math.floor(py), 0, map.height - 1),
    fx: px - .5, fy: py - .5, px, py,
  };
}
let drag = null;
function startShapeDraft(c) {
  const shape = state.tool === 'hitbox'
    ? state.hitboxShape : state.draw.shape;
  if (shape === 'polygon') {
    if (!state.polygonDraft)
      state.polygonDraft = { shape: 'polygon', points: [] };
    const first = state.polygonDraft.points[0];
    if (first && state.polygonDraft.points.length >= 3 &&
        Math.hypot(c.px - first.x, c.py - first.y) <= .6) {
      finishPolygon();
      return null;
    }
    state.polygonDraft.points.push({ x: c.px, y: c.py });
    setStatus(`⬠ Punkt ${state.polygonDraft.points.length} ` +
      'gesetzt – weiter tippen, Startpunkt antippen oder ' +
      '„Form schließen“.');
    drawMap();
    return null;
  }
  if (shape === 'pixel') {
    const ps = state.draw.pixelSize;
    const point = { x: Math.floor(c.px / ps) * ps,
      y: Math.floor(c.py / ps) * ps };
    state.shapeDraft = { shape, points: [point] };
    return { mode: 'draw-points' };
  }
  if (shape === 'free' || shape === 'line') {
    state.shapeDraft = { shape,
      points: [{ x: c.px, y: c.py }] };
    return { mode: 'draw-points' };
  }
  state.shapeDraft = shape === 'circle'
    ? { shape, x: c.px, y: c.py, r: .1 }
    : { shape, x: c.px, y: c.py, w: .1, h: .1,
        startX: c.px, startY: c.py };
  return { mode: 'draw-shape' };
}
function bindCanvas() {
  const cv = refs.canvas;
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('dragover', ev => {
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy';
  });
  cv.addEventListener('drop', ev => {
    ev.preventDefault();
    try {
      const data = JSON.parse(
        ev.dataTransfer?.getData('text/plain') || '{}');
      if (data.kind === 'physics' || data.kind === 'effect')
        dropChipAt(data.kind, data.id, ev.clientX, ev.clientY);
    } catch {}
  });
  cv.addEventListener('dblclick', ev => {
    if (state.polygonDraft) {
      ev.preventDefault();
      finishPolygon();
    }
  });
  cv.addEventListener('pointerdown', ev => {
    ev.preventDefault();
    if(state.magnifier.placing){
      const wrap=refs.canvasBox.parentElement.getBoundingClientRect();
      const size=clamp(state.magnifier.size||190,110,420);
      state.magnifier.x=clamp(ev.clientX-wrap.left-size/2,0,Math.max(0,wrap.width-size));
      state.magnifier.y=clamp(ev.clientY-wrap.top-size/2,0,Math.max(0,wrap.height-size));
      state.magnifier.placing=false;state.magnifier.on=true;
      renderDrawOverlay();drawMap();autosaveDraft();
      setStatus('🔍 Lupe platziert. Zwei Finger auf der Lupe = kleiner/größer ziehen.');
      return;}
    setOverlayDrawing(true);
    cv.focus();
    const c = cellFromEvent(ev);
    state.cursor = { x: c.x, y: c.y };
    state.hoverPoint = { x: c.px, y: c.py };
    try { cv.setPointerCapture(ev.pointerId); } catch {}
    if (ev.button === 2) {
      drag = { mode: 'erase', last: c };
      eraseAt(c.x, c.y); drawMap(); updateIssues();
      return;
    }
    if (state.tool === 'draw' || state.tool === 'hitbox') {
      drag = startShapeDraft(c);
      drawMap();
      return;
    }
    if (state.tool === 'physics' || state.tool === 'effect' ||
        state.tool === 'select') {
      const handle = handleAt(c.px, c.py);
      if (handle && state.tool === 'select') {
        drag = { mode: 'handle', handle };
        return;
      }
      const target = objectAtPoint(c.px, c.py) ||
        targetDescriptor('tile', -1, c.x, c.y);
      selectObject(target.kind, target.index, target.x, target.y,
        state.tool === 'select');
      if (state.tool === 'physics') {
        assignPhysics(target, state.activePhysics);
        return;
      }
      if (state.tool === 'effect') {
        assignEffect(target, state.activeEffect);
        return;
      }
      if (target.kind === 'element') {
        const e = target.obj;
        drag = { mode: 'move-element', index: target.index,
          dx: e.x - c.fx, dy: e.y - c.fy, moved: false };
      } else if (['drawing', 'hitbox'].includes(target.kind)) {
        drag = { mode: 'move-shape', kind: target.kind,
          index: target.index, lastX: c.px, lastY: c.py,
          moved: false };
      }
      drawMap();
      return;
    }
    if (state.tool === 'erase') {
      const target = objectAtPoint(c.px, c.py);
      if (target && ['drawing', 'hitbox'].includes(target.kind)) {
        deleteShape(target.kind, target.index);
        return;
      }
    }
    const hit = elementAt(c.fx, c.fy);
    if (hit >= 0 && state.tool !== 'tile' && state.tool !== 'erase') {
      selectObject('element', hit, null, null, false);
      const e = state.map.elements[hit];
      drag = { mode: 'move-element', index: hit,
        dx: e.x - c.fx, dy: e.y - c.fy, moved: false };
      renderElementProps(); renderOutliner();
      renderObjectProps(); drawMap();
      return;
    }
    drag = { mode: 'paint', last: c };
    applyAt(c.x, c.y);
  });
  cv.addEventListener('pointermove', ev => {
    const c = cellFromEvent(ev);
    state.hover = { x: c.x, y: c.y };
    state.hoverPoint = { x: c.px, y: c.py };
    if (!drag) { drawMap(); return; }
    if (drag.mode === 'handle') {
      applyHandle(drag.handle, c.px, c.py);
      state.cursor = { x: c.x, y: c.y };
      drawMap();
      return;
    }
    if (drag.mode === 'move-shape') {
      const list = drag.kind === 'drawing'
        ? state.map.drawings : state.map.hitboxes;
      const s = list[drag.index];
      if (s) {
        translateShape(s, c.px - drag.lastX, c.py - drag.lastY);
        drag.lastX = c.px; drag.lastY = c.py; drag.moved = true;
        state.cursor = { x: c.x, y: c.y };
      }
      drawMap();
      return;
    }
    if (drag.mode === 'draw-points' && state.shapeDraft) {
      const pts = state.shapeDraft.points;
      if (state.shapeDraft.shape === 'pixel') {
        const ps = state.draw.pixelSize;
        const point = { x: Math.floor(c.px / ps) * ps,
          y: Math.floor(c.py / ps) * ps };
        if (!pts.some(p => p.x === point.x && p.y === point.y))
          pts.push(point);
      } else if (state.shapeDraft.shape === 'line') {
        pts[1] = { x: c.px, y: c.py };
      } else {
        const last = pts.at(-1);
        if (!last || Math.hypot(c.px - last.x, c.py - last.y) > .12)
          pts.push({ x: c.px, y: c.py });
      }
      drawMap();
      return;
    }
    if (drag.mode === 'draw-shape' && state.shapeDraft) {
      const d = state.shapeDraft;
      if (d.shape === 'circle')
        d.r = Math.max(.1, Math.hypot(c.px - d.x, c.py - d.y));
      else {
        d.x = Math.min(d.startX, c.px);
        d.y = Math.min(d.startY, c.py);
        d.w = Math.max(.1, Math.abs(c.px - d.startX));
        d.h = Math.max(.1, Math.abs(c.py - d.startY));
      }
      drawMap();
      return;
    }
    if (drag.mode === 'move-element') {
      const e = state.map.elements[drag.index];
      if (e) {
        e.x = clamp(Math.round((c.fx + drag.dx) * 2) / 2,
          0, state.map.width - 1);
        e.y = clamp(Math.round((c.fy + drag.dy) * 2) / 2,
          0, state.map.height - 1);
        drag.moved = true;
        state.cursor = { x: Math.round(e.x), y: Math.round(e.y) };
      }
      drawMap();
      return;
    }
    const steps = Math.max(Math.abs(c.x - drag.last.x),
      Math.abs(c.y - drag.last.y), 1);
    for (let s = 1; s <= steps; s++) {
      const x = Math.round(drag.last.x +
        (c.x - drag.last.x) * s / steps);
      const y = Math.round(drag.last.y +
        (c.y - drag.last.y) * s / steps);
      if (drag.mode === 'erase') eraseAt(x, y);
      else if (state.tool === 'tile' || state.tool === 'erase')
        applyAt(x, y);
    }
    drag.last = c;
    drawMap();
  });
  const end = () => {
    setOverlayDrawing(false);
    if (!drag) return;
    const mode = drag.mode;
    drag = null;
    if ((mode === 'draw-points' || mode === 'draw-shape') &&
        state.shapeDraft) {
      const draft = state.shapeDraft;
      state.shapeDraft = null;
      if (state.tool === 'hitbox') createHitboxFromDraft(draft);
      else createDrawingFromDraft(draft);
    } else if (mode === 'handle' || mode === 'move-shape') {
      renderShapeProps(); renderOutliner(); renderObjectProps();
    } else if (mode === 'move-element') {
      renderElementProps(); renderOutliner();
    }
    drawMap(); updateIssues(); autosaveDraft();
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', () => {
    setOverlayDrawing(false);
    drag = null; state.shapeDraft = null; drawMap();
  });
  cv.addEventListener('pointerleave', () => {
    state.hover = null; state.hoverPoint = null; drawMap();
  });
  cv.addEventListener('keydown', ev => {
    const cur = state.cursor, map = state.map;
    const move = (dx, dy) => {
      if (ev.shiftKey) {
        const target = selectedTarget();
        if (target && ['drawing', 'hitbox'].includes(target.kind))
          translateShape(target.obj, dx, dy);
        else if (target?.kind === 'element') {
          target.obj.x = clamp(target.obj.x + dx, 0, map.width - 1);
          target.obj.y = clamp(target.obj.y + dy, 0, map.height - 1);
        }
      }
      cur.x = clamp(cur.x + dx, 0, map.width - 1);
      cur.y = clamp(cur.y + dy, 0, map.height - 1);
      state.hoverPoint = { x: cur.x + .5, y: cur.y + .5 };
      drawMap();
    };
    if (ev.key === 'ArrowLeft') move(-1, 0);
    else if (ev.key === 'ArrowRight') move(1, 0);
    else if (ev.key === 'ArrowUp') move(0, -1);
    else if (ev.key === 'ArrowDown') move(0, 1);
    else if (ev.key === 'Enter' || ev.key === ' ') {
      if (state.polygonDraft &&
          state.polygonDraft.points.length >= 3 &&
          state.tool === 'hitbox' &&
          state.hitboxShape === 'polygon' &&
          ev.key === 'Enter' &&
          state.polygonDraft.points.some(p =>
            Math.round(p.x - .5) === cur.x &&
            Math.round(p.y - .5) === cur.y) &&
          state.polygonDraft.points.length > 3) {
        finishPolygon();
      } else applyAt(cur.x, cur.y);
    }
    else if (ev.key === 'Delete' || ev.key === 'Backspace')
      deleteSelectedOrAtCursor();
    else if (ev.key === 'Escape' && state.polygonDraft) {
      state.polygonDraft = null;
      setStatus('⬠ Form-Entwurf abgebrochen.');
      drawMap();
    }
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  });
}

// ---------- Element-Eigenschaften ----------
function renderElementProps() {
  const box = refs.elementProps;
  if (!box) return;
  box.textContent = '';
  const els = state.map.elements || [];
  const picker = el('select');
  picker.setAttribute('aria-label', 'Element auswählen');
  const none = el('option', `— ${els.length} Elemente —`);
  none.value = '-1';
  picker.appendChild(none);
  els.forEach((e, i) => {
    const o = el('option',
      `${i + 1}. ${paletteDef(e.type)?.label || e.type} ` +
      `(${Math.round(e.x)}, ${Math.round(e.y)})`);
    o.value = String(i);
    picker.appendChild(o);
  });
  picker.value = String(state.selectedElement);
  picker.addEventListener('change', () => {
    const idx = Number(picker.value);
    if (idx >= 0) selectObject('element', idx);
    else {
      selectObject('none', -1, null, null, false);
      renderElementProps(); renderOutliner();
      renderObjectProps(); drawMap();
    }
  });
  box.appendChild(fieldRow('Auswahl', picker));
  const e = els[state.selectedElement];
  if (!e) {
    box.appendChild(el('p',
      'Kein Element ausgewählt. In der Map antippen oder oben ' +
      'aus der Liste wählen.', 'ed-hint'));
    return;
  }
  const def = paletteDef(e.type);
  box.appendChild(el('p',
    `${def?.icon || '◆'} ${def?.label || e.type}` +
    (LEGACY_TYPES.has(e.type)
      ? ' (wird als Spawn/Münze/Sprite gespeichert)' : ''),
    'ed-hint'));
  const upd = () => { drawMap(); autosaveDraft(); };
  box.append(
    fieldRow('X', numInput(e.x, 0, state.map.width - 1, .5,
      v => { e.x = clamp(v, 0, state.map.width - 1); upd(); })),
    fieldRow('Y', numInput(e.y, 0, state.map.height - 1, .5,
      v => { e.y = clamp(v, 0, state.map.height - 1); upd(); })),
    fieldRow('Größe (scale)', numInput(e.scale, .1, 8, .1,
      v => { e.scale = clamp(v || 1, .1, 8); upd(); })),
    fieldRow('Deckkraft (opacity)', numInput(e.opacity, 0, 1, .05,
      v => { e.opacity = clamp(v, 0, 1); upd(); })),
    fieldRow('Drehung ° (rotation)', numInput(e.rotation, -360, 360, 5,
      v => { e.rotation = v; upd(); })),
    fieldRow('Anzahl (count)', numInput(e.count, 1, 99, 1,
      v => { e.count = clamp(Math.round(v) || 1, 1, 99); upd(); })),
  );
  const variant = el('input');
  variant.maxLength = 60; variant.value = e.variant || '';
  variant.placeholder = 'z. B. rot, groß, selten …';
  variant.addEventListener('input', () => {
    e.variant = variant.value; autosaveDraft();
  });
  box.appendChild(fieldRow('Variante (variant)', variant));
  const flipX = el('input');
  flipX.type = 'checkbox'; flipX.checked = !!e.flipX;
  flipX.addEventListener('change', () => {
    e.flipX = flipX.checked; upd();
  });
  const flipY = el('input');
  flipY.type = 'checkbox'; flipY.checked = !!e.flipY;
  flipY.addEventListener('change', () => {
    e.flipY = flipY.checked; upd();
  });
  const visibleEl = el('input');
  visibleEl.type = 'checkbox';
  visibleEl.checked = e.visible !== false;
  visibleEl.addEventListener('change', () => {
    e.visible = visibleEl.checked; upd(); renderOutliner();
  });
  box.append(
    fieldRow('Spiegeln X (flipX)', flipX),
    fieldRow('Spiegeln Y (flipY)', flipY),
    fieldRow('Sichtbar', visibleEl),
  );
  box.appendChild(el('p',
    `Physics: ${physicsDef(e.physics).name} · ` +
    `Effekte im Stack: ${e.effects?.length || 0} ` +
    '(rechts bei Physics + Effekte ändern)', 'ed-hint'));
  const row = el('div', null, 'ed-row');
  row.append(
    btn('⧉ Duplizieren', duplicateSelected),
    btn('🗑 Löschen', deleteSelectedOrAtCursor, 'danger'),
    btn('⬆ Nach vorne', () => moveElementOrder(1)),
    btn('⬇ Nach hinten', () => moveElementOrder(-1)),
  );
  box.appendChild(row);
  const row2 = el('div', null, 'ed-row');
  row2.append(
    btn('🖼 Bild zuweisen', () => pickImage(src => {
      e.asset = src; drawMap(); autosaveDraft();
      setStatus('🖼 Bild am Element gesetzt.');
    })),
    btn('Bild entfernen', () => {
      e.asset = null; drawMap(); autosaveDraft();
    }),
  );
  box.appendChild(row2);
}
function moveElementOrder(dir) {
  const els = state.map.elements;
  const i = state.selectedElement, j = i + dir;
  if (i < 0 || j < 0 || j >= els.length) return;
  [els[i], els[j]] = [els[j], els[i]];
  state.selectedElement = j;
  drawMap(); renderElementProps(); autosaveDraft();
}

// ---------- Hintergrund-Layer (beliebig viele) ----------
function addLayer(src = '') {
  const layer = {
    id: uid('layer'),
    name: `Layer ${(state.map.backgroundLayers?.length || 0) + 1}`,
    src: safeImageSrc(src), color: '#3d6b96',
    parallax: 0.3, opacity: src ? 1 : 0.35,
    x: 0, y: 0, scale: 1, visible: true,
  };
  state.map.backgroundLayers.push(layer);
  state.selectedLayer = state.map.backgroundLayers.length - 1;
  state.selectedObject = { kind: 'layer',
    index: state.selectedLayer };
  renderLayers(); renderOutliner(); drawMap();
  updateIssues(); autosaveDraft();
  return layer;
}
function renderLayers() {
  const box = refs.layers;
  if (!box) return;
  box.textContent = '';
  const layers = state.map.backgroundLayers || [];
  box.appendChild(el('p',
    `${layers.length} Layer (erster = ganz hinten, letzter = ` +
    'vorne). Beliebig viele möglich.', 'ed-hint'));
  const list = el('div', null, 'ed-list');
  layers.forEach((layer, i) => {
    const item = el('div', null,
      'ed-item' + (i === state.selectedLayer ? ' sel' : ''));
    const nameBtn = btn(
      `${layer.visible === false ? '🚫' : '👁'} ${i + 1}. ` +
      `${layer.name}${layer.src ? ' 🖼' : ''}`,
      () => selectObject('layer', i),
      'grow');
    item.append(
      nameBtn,
      btn('⬆', () => moveLayer(i, -1)),
      btn('⬇', () => moveLayer(i, 1)),
      btn('🗑', () => {
        layers.splice(i, 1);
        state.selectedLayer = clamp(state.selectedLayer, 0,
          Math.max(0, layers.length - 1));
        renderLayers(); drawMap(); updateIssues(); autosaveDraft();
      }, 'danger'),
    );
    item.querySelectorAll('button')[1].title = 'Nach hinten (hoch)';
    item.querySelectorAll('button')[2].title = 'Nach vorne (runter)';
    list.appendChild(item);
  });
  box.appendChild(list);
  const addRow = el('div', null, 'ed-row');
  addRow.append(
    btn('➕ Farb-Layer', () => addLayer()),
    btn('🖼 Bild-Layer hochladen', () =>
      pickImage(src => addLayer(src))),
  );
  box.appendChild(addRow);
  const layer = layers[state.selectedLayer];
  if (!layer) return;
  const upd = () => { drawMap(); autosaveDraft(); };
  const name = el('input');
  name.maxLength = 80; name.value = layer.name;
  name.addEventListener('input', () => {
    layer.name = name.value; autosaveDraft();
  });
  name.addEventListener('change', renderLayers);
  const color = el('input');
  color.type = 'color';
  color.value = /^#[0-9a-f]{6}$/i.test(layer.color || '')
    ? layer.color : '#87ceeb';
  color.addEventListener('input', () => {
    layer.color = color.value; upd();
  });
  const visible = el('input');
  visible.type = 'checkbox'; visible.checked = layer.visible !== false;
  visible.addEventListener('change', () => {
    layer.visible = visible.checked;
    renderLayers(); drawMap(); autosaveDraft();
  });
  box.append(
    fieldRow('Name', name),
    fieldRow('Parallax (-1 bis 2)', numInput(layer.parallax, -1, 2, .05,
      v => { layer.parallax = clamp(v, -1, 2); upd(); })),
    fieldRow('Deckkraft (opacity)', numInput(layer.opacity, 0, 1, .05,
      v => { layer.opacity = clamp(v, 0, 1); upd(); })),
    fieldRow('X-Versatz (Pixel)', numInput(layer.x, -4000, 4000, 10,
      v => { layer.x = v; upd(); })),
    fieldRow('Y-Versatz (Pixel)', numInput(layer.y, -4000, 4000, 10,
      v => { layer.y = v; upd(); })),
    fieldRow('Größe (scale)', numInput(layer.scale, .1, 8, .1,
      v => { layer.scale = clamp(v || 1, .1, 8); upd(); })),
    fieldRow('Farbe', color),
    fieldRow('Sichtbar', visible),
  );
  const imgRow = el('div', null, 'ed-row');
  imgRow.append(
    btn(layer.src ? '🖼 Bild ersetzen' : '🖼 Bild hochladen',
      () => pickImage(src => {
        layer.src = src; renderLayers(); drawMap(); autosaveDraft();
        setStatus('🖼 Layer-Bild gesetzt (dataURL).');
      })),
    btn('Bild entfernen', () => {
      layer.src = ''; renderLayers(); drawMap(); autosaveDraft();
    }),
  );
  box.appendChild(imgRow);
}
function moveLayer(i, dir) {
  const layers = state.map.backgroundLayers;
  const j = i + dir;
  if (j < 0 || j >= layers.length) return;
  [layers[i], layers[j]] = [layers[j], layers[i]];
  state.selectedLayer = j;
  renderLayers(); drawMap(); autosaveDraft();
}

// ---------- Charakter / Modell / Animationen / Hitbox ----------
let previewCanvas = null;
function drawPreview() {
  if (!previewCanvas) return;
  const ctx = previewCanvas.getContext('2d');
  const W = previewCanvas.width, H = previewCanvas.height;
  ctx.clearRect(0, 0, W, H);
  // Schachbrett = Transparenz, Bodenlinie unten.
  for (let y = 0; y < H / 16; y++)
    for (let x = 0; x < W / 16; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#122c49' : '#0d233c';
      ctx.fillRect(x * 16, y * 16, 16, 16);
    }
  const groundY = H - 28, cx = W / 2;
  ctx.fillStyle = '#2fbf4a';
  ctx.fillRect(0, groundY, W, 4);
  const c = state.character;
  const tlAnim = c.animations?.[state.timeline.anim];
  const src = safeImageSrc(tlAnim?.src) ||
    safeImageSrc(c.model) ||
    ANIM_SLOTS.map(([k]) => safeImageSrc(c.animations?.[k]?.src))
      .find(Boolean) || '';
  const img = imageFor(src);
  const hb = c.hitbox || { w: 58, h: 109, offsetX: 0, offsetY: 0 };
  const scale = 1.45;
  if (img) {
    // Erstes Frame der Animation zeigen (cols x Reihen-Raster).
    const anim = ANIM_SLOTS
      .map(([k]) => c.animations?.[k])
      .find(a => safeImageSrc(a?.src) === src);
    const cols = clamp(Math.round(anim?.cols) || 1, 1, 16);
    const frames = clamp(Math.round(anim?.frames) || 1, 1, 64);
    const rows = Math.max(1, Math.ceil(frames / cols));
    const fw = img.naturalWidth / cols, fh = img.naturalHeight / rows;
    const fps = clamp(num(anim?.fps, 12) || 12, 1, 60);
    const frame = Math.floor(state.timeline.time * fps) % frames;
    const drawH = Math.max(hb.h * scale, 150);
    const drawW = drawH * fw / Math.max(1, fh);
    ctx.drawImage(img, (frame % cols) * fw,
      Math.floor(frame / cols) * fh, fw, fh,
      cx + hb.offsetX * scale - drawW / 2, groundY - drawH,
      drawW, drawH);
  } else {
    ctx.fillStyle = '#9fd0ff';
    ctx.font = '15px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('Noch kein Modell/Animationsbild', cx, H / 2);
  }
  // Hitbox
  const hw = hb.w * scale, hh = hb.h * scale;
  const hx = cx + hb.offsetX * scale - hw / 2;
  const hy = groundY + hb.offsetY * scale - hh;
  ctx.strokeStyle = '#ff4f7b'; ctx.lineWidth = 2;
  ctx.strokeRect(hx, hy, hw, hh);
  ctx.fillStyle = 'rgba(255,79,123,.15)';
  ctx.fillRect(hx, hy, hw, hh);
  ctx.strokeStyle = '#ffb703';
  ctx.beginPath();
  ctx.moveTo(cx - 8, groundY); ctx.lineTo(cx + 8, groundY);
  ctx.moveTo(cx, groundY - 8); ctx.lineTo(cx, groundY + 8);
  ctx.stroke();
  ctx.fillStyle = '#eef6ff';
  ctx.font = '12px system-ui'; ctx.textAlign = 'left';
  ctx.fillText(`Hitbox ${Math.round(hb.w)}×${Math.round(hb.h)}`,
    6, 16);
}
function renderCharacter() {
  const box = refs.character;
  if (!box) return;
  box.textContent = '';
  const c = state.character;
  const name = el('input');
  name.maxLength = 60; name.value = c.name;
  name.addEventListener('input', () => {
    c.name = name.value; autosaveDraft();
  });
  box.appendChild(fieldRow('Charakter-Name', name));
  const use = el('input');
  use.type = 'checkbox'; use.checked = state.useCharacter;
  use.addEventListener('change', () => {
    state.useCharacter = use.checked; autosaveDraft();
  });
  box.appendChild(fieldRow('Beim Testen verwenden', use));
  const modelRow = el('div', null, 'ed-row');
  modelRow.append(
    btn(c.model ? '🧍 Modell/Bild ersetzen'
      : '🧍 Modell/Bild hochladen', () => pickImage(src => {
        c.model = src;
        renderCharacter(); drawMap(); autosaveDraft();
        setStatus('🧍 Modell gesetzt.');
      })),
    btn('Modell entfernen', () => {
      c.model = ''; renderCharacter(); autosaveDraft();
    }),
    btn('🆕 Neuer Charakter', () => {
      state.character = blankCharacter();
      renderCharacter(); autosaveDraft();
    }),
  );
  box.appendChild(modelRow);
  box.appendChild(el('p',
    'Animationen zuordnen (Sprite-Sheet als Bild; Frames/FPS/' +
    'Spalten je Animation):', 'ed-hint'));
  for (const [key, label] of ANIM_SLOTS) {
    c.animations[key] = c.animations[key] ||
      { src: '', frames: 1, fps: 12, cols: 1 };
    const anim = c.animations[key];
    const row = el('div', null, 'ed-item');
    row.appendChild(el('span',
      `${anim.src ? '✅' : '⬜'} ${label}`, 'grow'));
    row.append(
      btn('⬆ Bild', () => pickImage(src => {
        anim.src = src;
        renderCharacter(); autosaveDraft();
        setStatus(`🎞 Animation „${label}“ zugeordnet.`);
      })),
      btn('✕', () => {
        anim.src = ''; renderCharacter(); autosaveDraft();
      }),
    );
    box.appendChild(row);
    const nums = el('div', null, 'ed-row');
    nums.append(
      el('label', 'Frames'),
      numInput(anim.frames, 1, 64, 1,
        v => { anim.frames = clamp(Math.round(v) || 1, 1, 64);
          drawPreview(); autosaveDraft(); }),
      el('label', 'FPS'),
      numInput(anim.fps, 1, 60, 1,
        v => { anim.fps = clamp(v || 12, 1, 60); autosaveDraft(); }),
      el('label', 'Spalten'),
      numInput(anim.cols, 1, 16, 1,
        v => { anim.cols = clamp(Math.round(v) || 1, 1, 16);
          drawPreview(); autosaveDraft(); }),
    );
    box.appendChild(nums);
  }
  box.appendChild(el('h3', 'Hitbox'));
  const hb = c.hitbox;
  const upd = () => { drawPreview(); autosaveDraft(); };
  box.append(
    fieldRow('Breite (w)', numInput(hb.w, 8, 240, 1,
      v => { hb.w = clamp(v || 58, 8, 240); upd(); })),
    fieldRow('Höhe (h)', numInput(hb.h, 8, 320, 1,
      v => { hb.h = clamp(v || 109, 8, 320); upd(); })),
    fieldRow('Versatz X (offsetX)', numInput(hb.offsetX, -120, 120, 1,
      v => { hb.offsetX = clamp(v, -120, 120); upd(); })),
    fieldRow('Versatz Y (offsetY)', numInput(hb.offsetY, -160, 160, 1,
      v => { hb.offsetY = clamp(v, -160, 160); upd(); })),
  );
  previewCanvas = el('canvas', null, 'ed-preview');
  previewCanvas.width = 260; previewCanvas.height = 300;
  previewCanvas.setAttribute('aria-label',
    'Charakter-Vorschau mit Hitbox');
  box.appendChild(previewCanvas);
  drawPreview();
  const saveRow = el('div', null, 'ed-row');
  saveRow.appendChild(btn('💾 Charakter speichern', saveCharacter));
  box.appendChild(saveRow);
  box.appendChild(el('h3', 'Gespeicherte Charaktere'));
  const list = el('div', null, 'ed-list');
  const chars = readList(LS_CHARS);
  if (!chars.length)
    list.appendChild(el('p', 'Noch keine Charaktere gespeichert.',
      'ed-hint'));
  chars.forEach((saved, i) => {
    const item = el('div', null, 'ed-item');
    item.append(
      el('span', `🧍 ${saved.name || 'Charakter'}`, 'grow'),
      btn('Laden', () => {
        state.character = normalizeCustomCharacter(clone(saved));
        state.useCharacter = true;
        renderCharacter(); drawMap(); autosaveDraft();
        setStatus(`🧍 Charakter „${state.character.name}“ geladen.`);
      }),
      btn('🗑', () => {
        const all = readList(LS_CHARS);
        all.splice(i, 1);
        writeStore(LS_CHARS, all);
        renderCharacter();
        setStatus('Charakter gelöscht.');
      }, 'danger'),
    );
    list.appendChild(item);
  });
  box.appendChild(list);
}
function saveCharacter() {
  const normalized = normalizeCustomCharacter(clone(state.character));
  state.character = normalized;
  const all = readList(LS_CHARS)
    .filter(c => c.id !== normalized.id);
  all.push(normalized);
  if (writeStore(LS_CHARS, all))
    setStatus(`💾 Charakter „${normalized.name}“ gespeichert ` +
      `(${LS_CHARS}).`);
  renderCharacter(); autosaveDraft();
  return normalized;
}

// ---------- Maps speichern / laden / löschen ----------
function saveMap() {
  syncMapMetaFromInputs();
  const prepared = prepareMap(state.map);
  const normalized = normalizeCustomMap(clone(prepared));
  // themeId + physics/effects/hitboxes/drawings + freie
  // Groesse retten (normalize wirft/klemmt sie sonst weg).
  const toStore = mergeEditorMapData(
    { ...normalized, themeId: state.map.themeId || '' }, prepared);
  const all = readList(LS_MAPS).filter(m => m.id !== toStore.id);
  all.push(toStore);
  if (writeStore(LS_MAPS, all))
    setStatus(`💾 Map „${toStore.name}“ gespeichert (${LS_MAPS}).`);
  renderSavedMaps(); autosaveDraft();
  return toStore;
}
function renderSavedMaps() {
  const box = refs.savedMaps;
  if (!box) return;
  box.textContent = '';
  const maps = readList(LS_MAPS);
  if (!maps.length) {
    box.appendChild(el('p', 'Noch keine eigenen Maps gespeichert.',
      'ed-hint'));
    return;
  }
  const list = el('div', null, 'ed-list');
  maps.forEach((saved, i) => {
    const item = el('div', null, 'ed-item');
    item.append(
      el('span', `🗺 ${saved.name || 'Map'} ` +
        `(${saved.width || '?'}×${saved.height || '?'})`, 'grow'),
      btn('Laden', () => loadMapIntoEditor(saved)),
      btn('🗑', () => {
        const all = readList(LS_MAPS);
        all.splice(i, 1);
        writeStore(LS_MAPS, all);
        renderSavedMaps();
        setStatus('Map gelöscht.');
      }, 'danger'),
    );
    list.appendChild(item);
  });
  box.appendChild(list);
}
function loadMapIntoEditor(saved) {
  state.map = mapFromSaved(saved);
  state.selectedElement = -1;
  state.selectedLayer = 0;
  state.selectedDrawing = -1; state.selectedHitbox = -1;
  state.selectedObject = { kind: 'none', index: -1 };
  state.polygonDraft = null; state.shapeDraft = null;
  state.cursor = { x: 4, y: Math.max(0, state.map.height - 4) };
  syncInputsFromMap();
  renderAll();
  setStatus(`🗺 Map „${state.map.name}“ geladen.`);
  autosaveDraft();
}

// ---------- Mods: nur Daten, niemals Code ----------
function buildModPackage() {
  syncMapMetaFromInputs();
  const usedTypes = new Set((state.map.elements || [])
    .map(e => e.type));
  const defs = mapElementPalette().filter(d =>
    !BUILTIN_IDS.has(d.id) &&
    (usedTypes.has(d.id) ||
      state.customElementDefs.some(c => c.id === d.id)));
  const assets = [];
  for (const [id, src] of Object.entries(state.assetData))
    if (safeImageSrc(src))
      assets.push({ id, name: paletteDef(id)?.label || id, src });
  const character = characterHasContent(state.character)
    ? [normalizeCustomCharacter(clone(state.character))] : [];
  return {
    type: 'snr-mod', version: 1, name: state.modName || 'Eigene Mod',
    maps: [prepareMap(state.map)],
    characters: character,
    elements: defs.map(d => ({
      id: d.id, label: d.label, icon: d.icon,
      category: d.category, kind: d.kind, char: d.char,
      defaults: d.defaults, properties: d.properties,
    })),
    assets,
  };
}
function showModMessages(messages) {
  const box = refs.mods?.querySelector('#edModIssues');
  if (!box) return;
  box.textContent = '';
  for (const m of messages) {
    const li = el('li', m.text, m.level);
    box.appendChild(li);
  }
}
function applyModPackage(input, sourceLabel) {
  // Validierung aus maps.js: prueft u. a. type, Groesse und
  // verbietet Code-Felder. Danach wird nur mit den
  // normalisierten Daten weitergearbeitet.
  const result = validateModPackage(input);
  if (!result.ok) {
    showModMessages(result.errors.map(e =>
      ({ level: 'err', text: '❌ ' + e })));
    setStatus('⚠ Mod abgelehnt – siehe Prüfung unten.', true);
    return false;
  }
  const mod = result.mod;
  // physics/effects/hitboxes/drawings + freie Groesse aus dem
  // Rohpaket retten (validate/normalize kennt sie noch nicht).
  (mod.maps || []).forEach((m, i) => {
    if (input.maps?.[i]) mergeEditorMapData(m, input.maps[i]);
  });
  // Assets nur mit sicherer Bild-URL uebernehmen/registrieren.
  const safeAssets = (mod.assets || [])
    .filter(a => safeImageSrc(a?.src));
  if (safeAssets.length) registerAssetElements(safeAssets.map(a => ({
    id: a.id, name: a.name, src: a.src,
  })));
  for (const a of safeAssets)
    if (a.id) state.assetData[a.id] = a.src;
  for (const def of mod.elements || []) {
    if (!state.customElementDefs.some(d => d.id === def.id))
      state.customElementDefs.push(def);
  }
  // In Speicher uebernehmen (Maps/Charaktere zusammenfuehren).
  const maps = readList(LS_MAPS);
  for (const m of mod.maps) {
    const i = maps.findIndex(x => x.id === m.id);
    if (i >= 0) maps[i] = m; else maps.push(m);
  }
  writeStore(LS_MAPS, maps);
  const chars = readList(LS_CHARS);
  for (const c of mod.characters) {
    const i = chars.findIndex(x => x.id === c.id);
    if (i >= 0) chars[i] = c; else chars.push(c);
  }
  writeStore(LS_CHARS, chars);
  const mods = readList(LS_MODS)
    .filter(m => m.name !== mod.name);
  mods.push(mod);
  writeStore(LS_MODS, mods);
  if (mod.maps[0]) loadMapIntoEditor(mod.maps[0]);
  if (mod.characters[0]) {
    state.character = normalizeCustomCharacter(
      clone(mod.characters[0]));
    state.useCharacter = true;
  }
  state.modName = mod.name;
  renderAll();
  showModMessages([{
    level: 'ok',
    text: `✅ Mod „${mod.name}“ aus ${sourceLabel} übernommen: ` +
      `${mod.maps.length} Map(s), ${mod.characters.length} ` +
      `Charakter(e), ${mod.elements.length} Element(e), ` +
      `${safeAssets.length} Asset(s). Kein Code ausgeführt.`,
  }]);
  setStatus(`🧩 Mod „${mod.name}“ importiert und gespeichert ` +
    `(${LS_MODS}).`);
  autosaveDraft();
  return true;
}
function importModText(text, sourceLabel) {
  let parsed;
  try { parsed = JSON.parse(text); }
  catch {
    showModMessages([{ level: 'err',
      text: '❌ Kein gültiges JSON.' }]);
    setStatus('⚠ Import fehlgeschlagen: kein gültiges JSON.', true);
    return;
  }
  applyModPackage(parsed, sourceLabel);
}
function renderMods() {
  const box = refs.mods;
  if (!box) return;
  const oldText = box.querySelector('#edModText')?.value || '';
  box.textContent = '';
  box.appendChild(el('p',
    'Mods sind reine Daten/Assets (Maps, Charaktere, Elemente, ' +
    'Bilder). Fremder Code wird nie ausgeführt; ungültige oder ' +
    'codehaltige Pakete werden abgelehnt.', 'ed-hint'));
  const name = el('input');
  name.maxLength = 80; name.value = state.modName;
  name.addEventListener('input', () => {
    state.modName = name.value; autosaveDraft();
  });
  box.appendChild(fieldRow('Mod-Name', name));
  const text = el('textarea');
  text.id = 'edModText';
  text.placeholder = 'Mod-JSON hier einfügen oder per Export füllen …';
  text.value = oldText;
  text.setAttribute('aria-label', 'Mod-JSON-Text');
  const issues = el('ul', null, 'ed-issues');
  issues.id = 'edModIssues';
  const exportValidated = () => {
    const pkg = buildModPackage();
    const result = validateModPackage(clone(pkg));
    if (!result.ok) {
      showModMessages(result.errors.map(e =>
        ({ level: 'err', text: '❌ Export: ' + e })));
      setStatus('⚠ Mod-Export ungültig – siehe Prüfung.', true);
      return null;
    }
    (result.mod.maps || []).forEach((m, i) => {
      if (pkg.maps?.[i]) mergeEditorMapData(m, pkg.maps[i]);
    });
    showModMessages([{ level: 'ok',
      text: '✅ Mod-Paket gültig (Daten/Assets, kein Code, ' +
        'inkl. physics/effects/hitboxes/drawings).' }]);
    return result.mod;
  };
  const row = el('div', null, 'ed-row');
  row.append(
    btn('⬇ Export als Datei', () => {
      const mod = exportValidated();
      if (!mod) return;
      const blob = new Blob([JSON.stringify(mod, null, 1)],
        { type: 'application/json' });
      const a = el('a');
      a.href = URL.createObjectURL(blob);
      a.download = slug(mod.name) + '.snr-mod.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(a.href); a.remove();
      }, 500);
      const mods = readList(LS_MODS)
        .filter(m => m.name !== mod.name);
      mods.push(mod);
      writeStore(LS_MODS, mods);
      renderMods();
      setStatus(`⬇ Mod „${mod.name}“ exportiert und in ` +
        `${LS_MODS} gespeichert.`);
    }),
    btn('📋 Export als Text', () => {
      const mod = exportValidated();
      if (!mod) return;
      text.value = JSON.stringify(mod);
      text.focus(); text.select();
      setStatus('📋 Mod-JSON steht im Textfeld (kopieren möglich).');
    }),
    btn('Text kopieren', async () => {
      if (!text.value) {
        const mod = exportValidated();
        if (mod) text.value = JSON.stringify(mod);
      }
      try {
        await navigator.clipboard.writeText(text.value);
        setStatus('📋 Mod-JSON kopiert.');
      } catch {
        text.focus(); text.select();
        setStatus('Text markiert – bitte manuell kopieren.');
      }
    }),
  );
  const row2 = el('div', null, 'ed-row');
  row2.append(
    btn('⬆ Import aus Datei', () =>
      pickFile('application/json,.json', async file => {
        if (file.size > 8_000_000) {
          showModMessages([{ level: 'err',
            text: '❌ Datei zu groß (max. 8 MB).' }]);
          return;
        }
        importModText(await file.text(), 'Datei');
      })),
    btn('⬆ Import aus Text', () =>
      importModText(text.value, 'Textfeld')),
  );
  box.append(row, row2, text, issues);
  box.appendChild(el('h3', 'Gespeicherte Mods'));
  const mods = readList(LS_MODS);
  if (!mods.length)
    box.appendChild(el('p', 'Noch keine Mods gespeichert.', 'ed-hint'));
  const list = el('div', null, 'ed-list');
  mods.forEach((mod, i) => {
    const item = el('div', null, 'ed-item');
    item.append(
      el('span', `🧩 ${mod.name || 'Mod'} ` +
        `(${(mod.maps || []).length} Maps, ` +
        `${(mod.characters || []).length} Charaktere)`, 'grow'),
      btn('Laden', () => applyModPackage(clone(mod), 'Speicher')),
      btn('🗑', () => {
        const all = readList(LS_MODS);
        all.splice(i, 1);
        writeStore(LS_MODS, all);
        renderMods();
        setStatus('Mod gelöscht (Maps/Charaktere bleiben).');
      }, 'danger'),
    );
    list.appendChild(item);
  });
  box.appendChild(list);
}

// ---------- Prüfung / Validierung anzeigen ----------
function updateIssues() {
  if (!refs.issues || !state.map) return;
  const map = state.map, issues = [];
  const spawns = map.elements
    .filter(e => e.type === 'player-spawn').length;
  const solid = map.grid.join('')
    .split('').filter(c => c !== '.' && c !== 'L').length;
  if (!map.name.trim())
    issues.push(['err', '❌ Map braucht einen Namen.']);
  if (solid < 10)
    issues.push(['err', '❌ Fast keine festen Tiles – ' +
      'Boden/Plattformen malen.']);
  if (spawns < 2) {
    const logical = logicalSpawnsForMap(map);
    issues.push([logical.players.length >= 2 ? 'warn' : 'err',
      `⚠ Nur ${spawns} Spieler-Spawn(s) gesetzt` +
      (logical.players.length >= 2
        ? ' – beim Testen werden logische Spawns ergänzt. ' +
          'Besser: „Spawns logisch setzen“ oder selbst setzen.'
        : ' und keine logischen Spawn-Flächen gefunden – ' +
          'flachen Boden bauen.')]);
  } else issues.push(['ok', `✅ ${spawns} Spieler-Spawns.`]);
  if ((map.backgroundLayers?.length || 0) > 64)
    issues.push(['warn', '⚠ Über 64 Hintergrund-Layer: ' +
      'beim Speichern/Testen bleiben die ersten 64.']);
  if (!characterHasContent(state.character))
    issues.push(['warn', '⚠ Kein eigener Charakter mit Bild – ' +
      'Testen nutzt den normalen Charakter.']);
  else if (!state.useCharacter)
    issues.push(['warn', '⚠ Eigener Charakter ist fürs Testen ' +
      'abgeschaltet.']);
  else issues.push(['ok',
    `✅ Charakter „${state.character.name}“ bereit.`]);
  issues.push(['ok',
    `ℹ ${map.width}×${map.height} (frei), ${solid} Tiles, ` +
    `${map.elements.length} Elemente, ` +
    `${map.drawings?.length || 0} Zeichnungen, ` +
    `${map.hitboxes?.length || 0} Hitboxen, ` +
    `${map.physics?.length || 0} Physics, ` +
    `${map.effects?.length || 0} Effekte, ` +
    `${map.backgroundLayers?.length || 0} Hintergrund-Layer.`]);
  refs.issues.textContent = '';
  for (const [level, text] of issues)
    refs.issues.appendChild(el('li', text, level));
}

// ---------- Meta-Felder, Größe, Auswahl merken ----------
function syncInputsFromMap() {
  if (!refs.name || !state.map) return;
  refs.name.value = state.map.name;
  refs.width.value = state.map.width;
  refs.height.value = state.map.height;
  refs.floorOff.checked = !!state.map.floorOff;
  if (state.map.themeId) refs.theme.value = state.map.themeId;
  refs.zoom.value = state.zoom;
}
function syncMapMetaFromInputs() {
  if (!refs.name || !state.map) return;
  state.map.name = refs.name.value.trim().slice(0, 60) ||
    'Eigene Map';
  state.map.floorOff = refs.floorOff.checked;
}
function resizeMap(width, height) {
  const map = state.map;
  width = clamp(Math.round(width) || map.width,
    MAP_MIN_W, MAP_MAX_W);
  height = clamp(Math.round(height) || map.height,
    MAP_MIN_H, MAP_MAX_H);
  // Höhe: unten ausrichten, damit der Boden unten bleibt.
  let rows = map.grid.map(r => [...r]);
  while (rows.length < height)
    rows.unshift(Array(map.width).fill('.'));
  while (rows.length > height) rows.shift();
  rows = rows.map(row => {
    const r = row.slice(0, width);
    while (r.length < width) r.push('.');
    return r;
  });
  const dy = height - map.height;
  map.grid = rows.map(r => r.join(''));
  map.width = width; map.height = height;
  for (const e of map.elements) {
    e.x = clamp(e.x, 0, width - 1);
    e.y = clamp(e.y + dy, 0, height - 1);
  }
  for (const s of [...(map.drawings || []),
      ...(map.hitboxes || [])]) {
    translateShape(s, 0, dy);
    s.x = clamp(s.x, -10, width);
    s.y = clamp(s.y, -10, height);
    for (const p of s.points || []) {
      p.x = clamp(p.x, 0, width);
      p.y = clamp(p.y, 0, height);
    }
  }
  for (const entry of [...(map.physics || []),
      ...(map.effects || [])]) {
    if (entry.x != null) entry.x = clamp(entry.x, 0, width - 1);
    if (entry.y != null)
      entry.y = clamp(entry.y + dy, 0, height - 1);
    if (entry.targetType === 'tile')
      entry.targetId = `tile:${Math.round(entry.x)},` +
        `${Math.round(entry.y)}`;
  }
  state.cursor.x = clamp(state.cursor.x, 0, width - 1);
  state.cursor.y = clamp(state.cursor.y + dy, 0, height - 1);
  syncInputsFromMap();
  renderAll(); autosaveDraft();
  setStatus(`↔ Map-Größe frei gesetzt: ${width}×${height} Tiles.`);
}
function rememberSelection(map, character) {
  if (!cfg.selection) return;
  try {
    if (map) {
      cfg.selection.customMap = map;
      cfg.selection.customMapId = map.id;
      cfg.selection.course = map.name;
      cfg.selection.floorOff = !!map.floorOff;
    }
    if (character !== undefined) {
      cfg.selection.customCharacter = character || null;
      cfg.selection.customCharacterId =
        character ? character.id : null;
    }
    cfg.saveSelection?.();
  } catch { /* Auswahl ist optional */ }
}
function renderAll() {
  if (state.map) {
    state.map.drawings ||= [];
    state.map.hitboxes ||= [];
    state.map.physics ||= [];
    state.map.effects ||= [];
    syncObjectStacks();
  }
  syncDrawControls();
  renderTools(); renderPalette(); renderDrawOverlay(); renderPhysicsList();
  renderEffectsList(); renderOutliner(); drawMap();
  renderElementProps(); renderObjectProps(); renderShapeProps();
  renderLayers(); renderCharacter(); renderTimeline();
  renderSavedMaps(); renderMods(); updateIssues();
}

// ---------- Aktionen: Testen / Schließen ----------
function playtest() {
  syncMapMetaFromInputs();
  const map = normalizedMap();
  const character = state.useCharacter &&
    characterHasContent(state.character)
    ? normalizeCustomCharacter(clone(state.character)) : null;
  rememberSelection(map, character);
  autosaveDraft();
  if (typeof cfg.onPlay === 'function') {
    hideEditor();
    cfg.onPlay(map, character);
  } else {
    document.dispatchEvent(new CustomEvent('snr2-editor-play', {
      detail: { map, character },
    }));
    setStatus('▶ Test-Map bereit, aber kein onPlay verbunden ' +
      '(Event snr2-editor-play gesendet).', true);
  }
}
function hideEditor() {
  isOpen = false;
  root?.classList.remove('open');
  stopGamepad();
  setTimelinePlaying(false);
  if (refs.magnifier) refs.magnifier.style.display = 'none';
}
function closeEditor() {
  if (!isOpen) return;
  syncMapMetaFromInputs();
  autosaveDraft();
  hideEditor();
  if (typeof cfg.onClose === 'function') cfg.onClose();
  else document.dispatchEvent(new CustomEvent('snr2-editor-close'));
}

// ---------- Events ----------
function bindEvents(q) {
  bindCanvas();
  const drawChanged = () => {
    state.draw.shape = refs.drawShape.value;
    state.draw.color = refs.drawColor.value;
    state.draw.fill = refs.drawFill.checked;
    state.draw.strokeWidth = clamp(
      num(refs.strokeWidth.value, .18), .02, 3);
    state.draw.pixelSize = clamp(
      num(refs.pixelSize.value, .25), .05, 2);
    state.draw.physics = refs.drawPhysics.value;
    state.draw.effect = refs.drawEffect.value;
    state.hitboxShape = refs.hitboxShape.value;
    autosaveDraft();
  };
  for (const input of [refs.drawShape, refs.drawColor,
      refs.drawFill, refs.strokeWidth, refs.pixelSize,
      refs.drawPhysics, refs.drawEffect, refs.hitboxShape])
    input.addEventListener('input', drawChanged);
  refs.drawShape.addEventListener('change', () => {
    drawChanged(); setTool('draw');
  });
  refs.hitboxShape.addEventListener('change', () => {
    drawChanged(); setTool('hitbox');
  });
  q('edFinishPolygon').addEventListener('click', finishPolygon);
  const magnifierChanged = () => {
    state.magnifier.on = refs.magnifierOn.checked;
    state.magnifier.shape = refs.magnifierShape.value;
    state.magnifier.zoom = clamp(
      num(refs.magnifierZoom.value, 5), 2, 14);
    state.magnifier.size = clamp(
      num(refs.magnifierSize.value, 190), 110, 420);
    drawMap(); autosaveDraft();
  };
  for (const input of [refs.magnifierOn, refs.magnifierShape,
      refs.magnifierZoom, refs.magnifierSize])
    input.addEventListener('input', magnifierChanged);
  refs.magnifierSize.max=420;
  refs.drawOverlay?.querySelectorAll('[data-tool]').forEach(b=>{
   b.addEventListener('click',()=>{
    const id=b.dataset.tool;
    if(id==='draw')setTool('draw');
    else if(id==='erase')setTool('erase');
    else if(id==='switch'){
      const list=mapElementPalette();
      const i=list.findIndex(d=>d.id===state.paletteId);
      selectPalette(list[(i+1)%list.length]);}
    else if(id==='magnifier'){
      state.magnifier.on=true;
      state.magnifier.placing=!state.magnifier.placing;
      if(refs.magnifierOn)refs.magnifierOn.checked=true;
      renderDrawOverlay();drawMap();
      setStatus(state.magnifier.placing?
       '🔍 Lupe antippen: jetzt Stelle in der Map antippen.':
       '🔍 Lupe platzieren aus.');}});});
  refs.overlayStroke?.addEventListener('input',()=>{
   state.draw.strokeWidth=clamp(num(refs.overlayStroke.value,.18),.02,3);
   if(refs.strokeWidth)refs.strokeWidth.value=state.draw.strokeWidth;
   setTool('draw');autosaveDraft();});
  refs.overlayMagZoom?.addEventListener('input',()=>{
   state.magnifier.zoom=clamp(num(refs.overlayMagZoom.value,5),2,14);
   state.magnifier.on=true;
   if(refs.magnifierZoom)refs.magnifierZoom.value=state.magnifier.zoom;
   drawMap();autosaveDraft();});
  refs.overlayMagSize?.addEventListener('input',()=>{
   state.magnifier.size=clamp(num(refs.overlayMagSize.value,190),110,420);
   state.magnifier.on=true;
   if(refs.magnifierSize)refs.magnifierSize.value=state.magnifier.size;
   drawMap();autosaveDraft();});
  // Lupe ziehen + Zwei-Finger kleiner/groesser (Pinch)
  const magPointers=new Map();let magPinch=null,magDrag=null;
  refs.magnifier?.addEventListener('pointerdown',ev=>{
   ev.preventDefault();ev.stopPropagation();
   try{refs.magnifier.setPointerCapture(ev.pointerId);}catch{}
   magPointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
   if(magPointers.size===2){
     const pts=[...magPointers.values()];
     magPinch={dist:Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y),
      size:state.magnifier.size};magDrag=null;}
   else magDrag={x:ev.clientX,y:ev.clientY,
     mx:Number.isFinite(state.magnifier.x)?state.magnifier.x:
       refs.magnifier.offsetLeft,
     my:Number.isFinite(state.magnifier.y)?state.magnifier.y:
       refs.magnifier.offsetTop};});
  refs.magnifier?.addEventListener('pointermove',ev=>{
   if(!magPointers.has(ev.pointerId))return;
   ev.preventDefault();
   magPointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
   if(magPointers.size>=2&&magPinch){
     const pts=[...magPointers.values()];
     const dist=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
     state.magnifier.size=magnifierPinchSize(
       magPinch.size,magPinch.dist,dist);
     if(refs.magnifierSize)refs.magnifierSize.value=state.magnifier.size;
     if(refs.overlayMagSize)refs.overlayMagSize.value=state.magnifier.size;
     drawMap();return;}
   if(magDrag){
     const wrap=refs.canvasBox.parentElement;
     const size=clamp(state.magnifier.size||190,110,420);
     state.magnifier.x=clamp(magDrag.mx+ev.clientX-magDrag.x,0,
       Math.max(0,wrap.clientWidth-size));
     state.magnifier.y=clamp(magDrag.my+ev.clientY-magDrag.y,0,
       Math.max(0,wrap.clientHeight-size));
     drawMap();}});
  const magEnd=ev=>{magPointers.delete(ev.pointerId);
   if(magPointers.size<2)magPinch=null;
   if(!magPointers.size){magDrag=null;autosaveDraft();}};
  refs.magnifier?.addEventListener('pointerup',magEnd);
  refs.magnifier?.addEventListener('pointercancel',magEnd);
  refs.tlPlay.addEventListener('click', () =>
    setTimelinePlaying(!state.timeline.playing));
  refs.tlTime.addEventListener('input', () => {
    state.timeline.time = num(refs.tlTime.value);
    renderTimeline(); drawPreview(); drawMap();
  });
  refs.tlAnim.addEventListener('change', () => {
    state.timeline.anim = refs.tlAnim.value;
    renderTimeline(); drawPreview();
  });
  q('edClose').addEventListener('click', closeEditor);
  q('edPlay').addEventListener('click', playtest);
  q('edSaveMap').addEventListener('click', saveMap);
  q('edNew').addEventListener('click', () => {
    state.map = newMap(num(refs.width.value, 80),
      num(refs.height.value, 30));
    state.selectedElement = -1; state.selectedLayer = 0;
    state.selectedDrawing = -1; state.selectedHitbox = -1;
    state.selectedObject = { kind: 'none', index: -1 };
    state.polygonDraft = null; state.shapeDraft = null;
    syncInputsFromMap(); renderAll(); autosaveDraft();
    setStatus('🆕 Neue eigene Map angelegt.');
  });
  q('edFromTemplate').addEventListener('click', () => {
    const tpl = MAPS.find(m => m.id === refs.template.value) ||
      MAPS[0];
    state.map = mapFromTemplate(tpl);
    state.selectedElement = -1; state.selectedLayer = 0;
    state.selectedDrawing = -1; state.selectedHitbox = -1;
    state.selectedObject = { kind: 'none', index: -1 };
    state.polygonDraft = null; state.shapeDraft = null;
    syncInputsFromMap(); renderAll(); autosaveDraft();
    setStatus(`🗺 Vorlage „${tpl.name}“ als eigene Map kopiert.`);
  });
  q('edResize').addEventListener('click', () =>
    resizeMap(num(refs.width.value), num(refs.height.value)));
  refs.name.addEventListener('input', () => {
    state.map.name = refs.name.value;
    updateIssues(); autosaveDraft();
  });
  refs.theme.addEventListener('change', () => {
    const tpl = MAPS.find(m => m.id === refs.theme.value);
    if (!tpl) return;
    state.map.theme = clone(tpl.theme);
    state.map.themeId = tpl.id;
    drawMap(); autosaveDraft();
    setStatus(`🎨 Thema „${tpl.name}“ übernommen.`);
  });
  refs.floorOff.addEventListener('change', () => {
    state.map.floorOff = refs.floorOff.checked;
    autosaveDraft();
    setStatus(state.map.floorOff
      ? 'Boden aus: nur Plattformen bleiben (beim Testen).'
      : 'Boden wieder an.');
  });
  const previewChanged = source => {
    const ratio = refs.previewRatio.value;
    const locked = refs.previewLock.checked;
    let width = num(refs.previewWidth.value, 1280);
    let height = num(refs.previewHeight.value, 720);
    if (locked && source === 'height') {
      const [rw, rh] = ratio.split(':').map(Number);
      width = roundHalfUpPixel(height * rw / rh);
    }
    state.preview = { ratio, locked, width, height };
    drawMap(); autosaveDraft();
  };
  refs.previewRatio.addEventListener('change', () =>
    previewChanged('ratio'));
  refs.previewLock.addEventListener('change', () =>
    previewChanged('lock'));
  refs.previewWidth.addEventListener('input', () =>
    previewChanged('width'));
  refs.previewHeight.addEventListener('input', () =>
    previewChanged('height'));
  refs.zoom.addEventListener('input', () => {
    state.zoom = clamp(num(refs.zoom.value, 1), .5, 3);
    drawMap();
  });
  q('edLogicalSpawns').addEventListener('click', () => {
    const logical = applyLogicalSpawns(state.map, false);
    state.selectedElement = -1;
    drawMap(); renderElementProps(); updateIssues(); autosaveDraft();
    setStatus(logical.players.length
      ? `👤 ${logical.players.length} logische Spieler-Spawns ` +
        'gesetzt.'
      : '⚠ Keine geeigneten Spawn-Flächen gefunden.', 
      !logical.players.length);
  });
  q('edDiscardDraft').addEventListener('click', () => {
    try { localStorage.removeItem(LS_DRAFT); } catch {}
    state.map = newMap();
    state.character = blankCharacter();
    state.selectedElement = -1; state.selectedLayer = 0;
    state.selectedDrawing = -1; state.selectedHitbox = -1;
    state.selectedObject = { kind: 'none', index: -1 };
    state.polygonDraft = null; state.shapeDraft = null;
    syncInputsFromMap(); renderAll();
    if (refs.draftInfo) refs.draftInfo.textContent = '';
    setStatus('Entwurf verworfen, neue Map angelegt.');
  });
  q('edNewElBtn').addEventListener('click', () => {
    const name = q('edNewElName').value.trim();
    if (!name) {
      setStatus('⚠ Bitte einen Namen für das Element eingeben.',
        true);
      return;
    }
    const kind = q('edNewElKind').value;
    const ch = q('edNewElChar').value.trim();
    if (kind === 'tile' && !'#=?BPHL'.includes(ch)) {
      setStatus('⚠ Tile-Zeichen muss eines von # = ? B P H L ' +
        'sein (nur diese kennt das Spiel).', true);
      return;
    }
    const def = registerMapElement({
      id: slug(name) + '-' + uid('el').slice(3),
      label: name, icon: q('edNewElIcon').value.trim() || '◆',
      category: q('edNewElCat').value.trim() || 'Eigene',
      kind, char: kind === 'tile' ? ch : null,
      defaults: kind === 'spawn' ? { count: 1 }
        : { scale: 1, opacity: 1 },
      properties: ['scale', 'opacity', 'rotation', 'count',
        'variant'],
    });
    if (def) {
      state.customElementDefs.push(def);
      selectPalette(def);
      setStatus(`➕ Element „${def.label}“ registriert und in ` +
        'der Palette.');
    }
    autosaveDraft();
  });
  const assetFile = q('edAssetFile');
  q('edAssetBtn').addEventListener('click', () => assetFile.click());
  assetFile.addEventListener('change', () => {
    const file = assetFile.files?.[0];
    assetFile.value = '';
    if (!file) return;
    imageFileToDataURL(file, src => {
      const label = (q('edNewElName').value.trim() ||
        file.name.replace(/\.[^.]+$/, '')).slice(0, 60);
      const [def] = registerAssetElements([{
        id: 'asset-' + slug(label) + '-' + uid('a').slice(2),
        name: label, src,
        category: q('edNewElCat').value.trim() || 'Assets',
      }]);
      if (def) {
        state.assetData[def.id] = src;
        state.customElementDefs.push(def);
        selectPalette(def);
        setStatus(`🖼 Asset „${label}“ registriert – jetzt in ` +
          'die Map setzen.');
      }
      autosaveDraft();
    });
  });
  root.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      closeEditor();
    } else if ((ev.ctrlKey || ev.metaKey) &&
        ev.key.toLowerCase() === 's') {
      ev.preventDefault();
      saveMap();
    }
  });
}

// ---------- Controller (Gamepad) ----------
// Buttons sind normale fokussierbare DOM-Elemente; hier kommt
// nur die Pad-Steuerung dazu: Steuerkreuz/Stick bewegt Fokus
// bzw. Canvas-Cursor, A = Enter/Klick, B = schließen,
// X = löschen, Y = duplizieren.
function focusables() {
  return [...root.querySelectorAll(
    'button:not([disabled]),select,input,textarea,summary,' +
    'canvas[tabindex]')]
    .filter(n => n.offsetParent !== null && !n.hidden);
}
function moveFocus(dir) {
  const items = focusables();
  if (!items.length) return;
  const cur = document.activeElement;
  const i = items.indexOf(cur);
  if (i < 0) { items[0].focus(); return; }
  const r = cur.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let best = null, bestScore = Infinity;
  for (const n of items) {
    if (n === cur) continue;
    const b = n.getBoundingClientRect();
    const dx = b.left + b.width / 2 - cx;
    const dy = b.top + b.height / 2 - cy;
    const primary = dir === 'left' ? -dx : dir === 'right' ? dx
      : dir === 'up' ? -dy : dy;
    if (primary <= 4) continue;
    const secondary = (dir === 'left' || dir === 'right')
      ? Math.abs(dy) : Math.abs(dx);
    const score = primary + secondary * 2;
    if (score < bestScore) { bestScore = score; best = n; }
  }
  (best || items[(i + 1) % items.length]).focus();
}
function padAction(dir) {
  if (document.activeElement === refs.canvas) {
    const map = state.map;
    if (dir === 'left') state.cursor.x =
      clamp(state.cursor.x - 1, 0, map.width - 1);
    if (dir === 'right') state.cursor.x =
      clamp(state.cursor.x + 1, 0, map.width - 1);
    if (dir === 'up') state.cursor.y =
      clamp(state.cursor.y - 1, 0, map.height - 1);
    if (dir === 'down') state.cursor.y =
      clamp(state.cursor.y + 1, 0, map.height - 1);
    drawMap();
  } else moveFocus(dir);
}
function pollGamepad() {
  if (!isOpen) return;
  const pads = navigator.getGamepads?.() || [];
  const pad = [...pads].find(p => p?.connected);
  if (pad) {
    const pressed = pad.buttons.map(b => !!b?.pressed);
    const edge = i => pressed[i] && !padPrev[i];
    const now = performance.now();
    const dirs = [];
    if (pressed[14] || pad.axes[0] < -0.6) dirs.push('left');
    if (pressed[15] || pad.axes[0] > 0.6) dirs.push('right');
    if (pressed[12] || pad.axes[1] < -0.6) dirs.push('up');
    if (pressed[13] || pad.axes[1] > 0.6) dirs.push('down');
    if (dirs.length && now >= padRepeatAt) {
      padAction(dirs[0]);
      padRepeatAt = now + 220;
    }
    if (edge(0)) { // A
      if (document.activeElement === refs.canvas)
        applyAt(state.cursor.x, state.cursor.y);
      else document.activeElement?.click?.();
    }
    if (edge(1)) closeEditor(); // B
    if (edge(2)) deleteSelectedOrAtCursor(); // X
    if (edge(3)) duplicateSelected(); // Y
    padPrev = pressed;
  }
  padTimer = requestAnimationFrame(pollGamepad);
}
function startGamepad() {
  cancelAnimationFrame(padTimer);
  padPrev = [];
  padTimer = requestAnimationFrame(pollGamepad);
}
function stopGamepad() { cancelAnimationFrame(padTimer); }

// ---------- Öffentliche API ----------
export function initMapEditor(options = {}) {
  cfg = { ...cfg, ...options };
  buildEditor();
  if (!state.map) {
    if (!loadDraft()) {
      const course = cfg.selection?.course;
      const tpl = MAPS.find(m => m.name === course ||
        m.id === course);
      state.map = tpl ? mapFromTemplate(tpl) : newMap();
      if (tpl) state.map.name = 'Eigene Map';
    }
    state.cursor = { x: 4, y: Math.max(0, state.map.height - 4) };
    syncInputsFromMap();
    renderAll();
  }
  return { open: openMapEditor, close: closeEditor };
}
export function openMapEditor(options) {
  if (options) initMapEditor(options);
  else if (!root) initMapEditor();
  buildEditor();
  if (!state.map) initMapEditor();
  syncInputsFromMap();
  renderAll();
  isOpen = true;
  root.classList.add('open');
  drawMap();
  startGamepad();
  setStatus('🗺 Blender-Editor: Outliner links, Viewport Mitte, ' +
    'Properties rechts, Timeline unten. Frei zeichnen, ' +
    'Physics-Block gedrückt halten und auf Objekt ziehen, ' +
    'Effekte stacken, dann ▶ Testen.');
  refs.canvas.focus();
}
export { closeEditor as closeMapEditor };
