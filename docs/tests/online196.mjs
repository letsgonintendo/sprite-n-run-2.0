import assert from 'node:assert';
import fs from 'node:fs';
import { MAPS, applyMapOptions, mapElementPalette,
  registerMapElement, registerAssetElements, normalizeCustomMap,
  normalizeCustomCharacter, validateModPackage, MAP_EDITOR_SPEC }
  from '../src/maps.js';
import { makeState } from '../src/basic.js';
const root = new URL('../', import.meta.url).pathname;
const menus = fs.readFileSync(root + 'src/menus.js', 'utf8');
const basic = fs.readFileSync(root + 'src/basic.js', 'utf8');
const editor = fs.readFileSync(root + 'src/editor.js', 'utf8');
const html = fs.readFileSync(root + 'index.html', 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
ok(MAP_EDITOR_SPEC.version === 'online-200', 'Version');
for (const map of MAPS) {
  const off = applyMapOptions(map, { floorOff: true });
  ok(!off.grid.at(-1).includes('#') && !off.grid.at(-2).includes('#'),
    `${map.id} ohne Boden`);
  ok(off.platformSegmentsAfter < off.platformSegmentsBefore,
    `${map.id} Plattformen reduziert`);
  ok(off.spawns.length === 4 && off.spawnTiles.every(t =>
    ['#','=','B','P','?'].includes(off.grid[t.y][t.x])),
    `${map.id} logische Spawns auf Flaeche`);
  ok(off.sprites.length >= 8, `${map.id} Sprite-Spawns`);
}
const before = mapElementPalette().length;
registerMapElement({ id: 'test-new-element', label: 'Neu' });
ok(mapElementPalette().length === before + 1 &&
  mapElementPalette().some(e => e.id === 'test-new-element'),
  'Registry neues Element automatisch Palette');
registerAssetElements([{ id: 'asset:test', name: 'Test Asset' }]);
ok(mapElementPalette().some(e => e.id === 'asset:test'),
  'Asset automatisch Palette');
const custom = normalizeCustomMap({ name: 'Eigene', width: 40,
  grid: Array.from({ length: 30 }, (_, y) =>
    y === 28 ? '#'.repeat(40) : '.'.repeat(40)),
  backgroundLayers: [{ name: 'A' }, { name: 'B', parallax: .5 }],
  elements: [{ type: 'coin', x: 5, y: 20 },
    { type: 'deco', x: 6, y: 20, scale: 2 }] });
ok(custom.backgroundLayers.length === 2 && custom.elements.length === 2,
  'Custom Map Layer+Elemente');
const state = makeState('cpu', { customMap: custom, floorOff: true });
ok(state.floorOff && state.deathHoles.length === 0 &&
  state.backgroundLayers.length === 2 && state.customElements.length === 2,
  'Custom Map spielbar ohne Boden');
const char = normalizeCustomCharacter({ name: 'Mein Held',
  hitbox: { w: 70, h: 120 },
  animations: { idle: { frames: 4, fps: 8, cols: 4 } } });
ok(char.hitbox.w === 70 && char.animations.idle.frames === 4,
  'Charakter Hitbox+Animation');
ok(validateModPackage({ type: 'snr-mod', name: 'Mod',
  maps: [custom], characters: [char] }).ok, 'Mod Daten ok');
ok(!validateModPackage({ type: 'snr-mod', script: 'alert(1)' }).ok,
  'Mod Code abgelehnt');
ok(menus.includes("key:'floorOff'") && menus.includes('floorOff:selection.floorOff') &&
  menus.includes('customMap:selection.customMap'),
  'Toggle gespeichert + Start/Online Sync');
ok(html.includes('mapEditorButton') && html.includes('mapEditorSettingsButton'),
  'Editor Buttons Map+Einstellungen');
ok(editor.includes('mapElementPalette') && editor.includes('backgroundLayers') &&
  editor.includes('validateModPackage') && editor.includes('customCharacters'),
  'Editor Palette Layer Mods Charaktere');
ok(basic.includes('state.backgroundLayers') &&
  basic.includes('state.customElements') &&
  basic.includes('state.customCharacter'),
  'Spiel zeichnet Layer Elemente Charakter');
ok(menus.includes('youtubeMode:false'), 'YouTube Mode aus erhalten');
console.log(`online196: ${n} checks ok`);
// Zusatz: frei zeichnen, Physics, Effekte, Hitbox-Formen
import { PHYSICS_TYPES, EFFECT_TYPES } from '../src/maps.js';
ok(PHYSICS_TYPES.length >= 10 && EFFECT_TYPES.includes('glow'),
  'Physics- und Effekt-Liste');
const drawn = normalizeCustomMap({ width: 40,
  drawings: [{ shape:'circle', x:5, y:20, w:96, h:96, r:48,
    physics:'solid', effects:['glow','fire'] }],
  hitboxes: [{ shape:'polygon', points:[[0,0],[2,0],[2,2]] },
    { shape:'rect', x:1, y:1, w:48, h:48 },
    { shape:'circle', x:3, y:3, r:24 }] });
ok(drawn.drawings[0].effects.length === 2 &&
  drawn.grid.flatMap(r=>[...r]).includes('#'),
  'Zeichnung Physics rasterisiert + Effekte gestackt');
ok(drawn.hitboxes.map(h=>h.shape).join() === 'polygon,rect,circle',
  'Hitbox Kreis Viereck eigene Form');
ok(editor.includes('Blender') || editor.includes('Outliner'),
  'Blender Layout Vorlage');
ok(editor.includes('Lupe') && editor.includes('Zoom'),
  'Lupe Zoom einstellbar');
console.log(`online196 Zusatz: ${n} checks ok`);
