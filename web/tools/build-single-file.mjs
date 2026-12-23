// Builds a single self-contained HTML file (for sharing/testing) from the
// modular sources. The modular version remains the source of truth.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const order = ['src/config.js', 'src/assets.js', 'src/pixelart.js', 'src/courses.js', 'src/game.js', 'src/model3d.js', 'src/render.js', 'src/platform.js', 'src/matchflow.js', 'src/controls.js', 'src/native.js', 'src/online.js', 'src/music.js', 'src/profile.js', 'src/lobby.js', 'src/voice.js', 'src/main.js'];
let bundle = '';
for (const file of order) {
  let src = readFileSync(join(root, file), 'utf8');
  src = src
    .replace(/^import[\s\S]*?;\n/gm, '')
    .replace(/^export\s+(async\s+)?(const|function|class)\s/gm, '$1$2 ')
    .replace(/^export\s*\{[^}]*\};?\n/gm, '');
  // Name collisions in the shared bundle scope: config CHARACTERS (roster),
  // pixelart CHARACTERS (frames) and main CHARACTERS (merged list).
  if (file === 'src/pixelart.js') {
    src = src.replace('const CHARACTERS =', 'const PIXEL_CHARACTERS =');
  }
  if (file === 'src/render.js') {
    src = src.replace(/\bCHARACTERS\b/g, 'PIXEL_CHARACTERS');
  }
  if (file === 'src/main.js') {
    src = src
      .replace(/pixelart\.CHARACTERS/g, 'PIXEL_CHARACTERS')
      .replace(/config\.CHARACTERS/g, '__CONFIG_CHARS__')
      .replace(/config\.(ROULETTE_ITEMS|ITEM_NAMES)/g, '$1')
      .replace(/pixelart\.(FLAME|PALETTES|ITEM_ICONS)/g, '$1')
      .replace(/profileLib\./g, '')
      .replace(/lobbyLib\./g, '')
      .replace(/voiceLib\./g, '')
      .replace(/config\.BOT_LEVEL_NAMES/g, '__BOT_NAMES__')
      .replace(/\bBOT_LEVEL_NAMES\b/g, 'BOT_LEVEL_NAMES_UI')
      .replace(/__BOT_NAMES__/g, 'BOT_LEVEL_NAMES')
      .replace(/\bCHARACTERS\b/g, 'CHAR_LIST')
      .replace(/__CONFIG_CHARS__/g, 'CHARACTERS');
  }
  bundle += `\n// ---- ${file} ----\n` + src;
}

let html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'styles.css'), 'utf8');
html = html
  .replace(/<link rel="manifest"[^>]*>\n/, '')
  .replace(/<link rel="stylesheet" href="styles.css">/, `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="src/main.js"></script>',
    `<script>\n(() => {\n'use strict';\n${bundle}\n})();\n</script>`);
const vendor = readFileSync(join(root, 'src/vendor/peerjs.min.js'), 'utf8');
html = html.replace('<script>\n(() => {', `<script>\n${vendor}\n</script>\n<script>\n(() => {`);
const out = process.argv[2] || join(root, 'dist', 'sprite-n-run.html');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log('wrote', out, html.length, 'bytes');
