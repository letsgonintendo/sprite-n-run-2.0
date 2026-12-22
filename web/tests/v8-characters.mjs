// V8 characters: 12 playable heroes (config) with complete pixel-art frame
// sets (pixelart). Run: node tests/v8-characters.mjs
import { CHARACTERS as CONFIG_CHARACTERS } from '../src/config.js';
import { CHARACTERS as ART_CHARACTERS, PALETTES } from '../src/pixelart.js';

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}

// Frame list of the existing heroes (astronaut/ninja) + new V8 select pose.
const EXPECTED_FRAMES = [
  'idle', 'walkA', 'walkB', 'runA', 'runB', 'skid', 'jump', 'fall',
  'spinA', 'spinB', 'wall', 'crouch', 'sneakA', 'sneakB', 'pound',
  'stun', 'win', 'land', 'push', 'drink', 'climb', 'select'
];
const CANVAS_W = 30, CANVAS_H = 36;

console.log('Config: 13 characters with unique ids/names and full fields');
check('exactly 13 characters in config', CONFIG_CHARACTERS.length === 13,
  `got ${CONFIG_CHARACTERS.length}`);
const ids = CONFIG_CHARACTERS.map(c => c.id);
const names = CONFIG_CHARACTERS.map(c => c.name);
check('ids are unique', new Set(ids).size === ids.length, ids.join(','));
check('names are unique', new Set(names).size === names.length, names.join(','));
check('astronaut + ninja stay first (defaults)',
  ids[0] === 'astronaut' && ids[1] === 'ninja', ids.slice(0, 2).join(','));
for (const c of CONFIG_CHARACTERS) {
  check(`${c.id}: id/name/label/role/desc present, label short`,
    Boolean(c.id && c.name && c.label && c.role && c.desc) && c.label.length <= 10,
    JSON.stringify(c));
}
check("astronaut label 'Sprite', ninja label 'Spuraito'",
  CONFIG_CHARACTERS[0].label === 'Sprite' && CONFIG_CHARACTERS[1].label === 'Spuraito');

console.log('Pixel art: same 12 ids, own palette each');
const artIds = Object.keys(ART_CHARACTERS);
check('pixelart has exactly the config ids',
  artIds.length === ids.length && ids.every(id => artIds.includes(id)),
  `art=${artIds.join(',')}`);
for (const c of CONFIG_CHARACTERS) {
  const art = ART_CHARACTERS[c.id];
  check(`${c.id}: palette '${art?.palette}' exists in PALETTES`,
    Boolean(art && PALETTES[art.palette]));
  const palette = PALETTES[art.palette] || {};
  check(`${c.id}: palette colours are hex`,
    Object.values(palette).every(v => /^#[0-9a-f]{6}$/i.test(v)),
    JSON.stringify(palette));
}

console.log('Frames: complete set, same 30x36 canvas, only palette keys');
for (const c of CONFIG_CHARACTERS) {
  const art = ART_CHARACTERS[c.id];
  const palette = PALETTES[art.palette];
  const frameNames = Object.keys(art.frames);
  check(`${c.id}: exactly the ${EXPECTED_FRAMES.length} expected frames`,
    frameNames.length === EXPECTED_FRAMES.length &&
    EXPECTED_FRAMES.every(f => frameNames.includes(f)),
    frameNames.join(','));
  let canvasOk = true, keysOk = true, filledOk = true, detail = '';
  for (const f of EXPECTED_FRAMES) {
    const rows = art.frames[f] || [];
    if (rows.length !== CANVAS_H || rows.some(r => r.length !== CANVAS_W)) {
      canvasOk = false; detail = `${f}: ${rows[0]?.length}x${rows.length}`;
    }
    const used = new Set(rows.join(''));
    used.delete('.');
    const unknown = [...used].filter(k => !(k in palette));
    if (unknown.length) { keysOk = false; detail = `${f}: unknown ${unknown.join('')}`; }
    const filled = rows.join('').replaceAll('.', '').length;
    if (filled < 150) { filledOk = false; detail = `${f}: only ${filled} px`; }
  }
  check(`${c.id}: all frames ${CANVAS_W}x${CANVAS_H}`, canvasOk, detail);
  check(`${c.id}: only palette keys used`, keysOk, detail);
  check(`${c.id}: every frame is a real sprite (>150 px)`, filledOk, detail);
  const same = (a, b) => art.frames[a].join('\n') === art.frames[b].join('\n');
  check(`${c.id}: select/idle, walk, run, sneak, spin poses differ`,
    !same('select', 'idle') && !same('walkA', 'walkB') && !same('runA', 'runB') &&
    !same('sneakA', 'sneakB') && !same('spinA', 'spinB'));
}

console.log('\nRoster:');
for (const c of CONFIG_CHARACTERS) {
  console.log(`  ${c.id.padEnd(14)} ${c.name.padEnd(28)} label=${c.label.padEnd(9)} role=${c.role}`);
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
