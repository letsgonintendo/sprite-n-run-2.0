// Builds a single self-contained HTML file (for sharing/testing) from the
// modular sources. The modular version remains the source of truth.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const order = ['src/config.js', 'src/assets.js', 'src/pixelart.js', 'src/courses.js', 'src/game.js', 'src/render.js', 'src/controls.js', 'src/native.js', 'src/main.js'];
let bundle = '';
for (const file of order) {
  let src = readFileSync(join(root, file), 'utf8');
  src = src
    .replace(/^import[\s\S]*?;\n/gm, '')
    .replace(/^export\s+(async\s+)?(const|function|class)\s/gm, '$1$2 ')
    .replace(/^export\s*\{[^}]*\};?\n/gm, '');
  bundle += `\n// ---- ${file} ----\n` + src;
}

let html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'styles.css'), 'utf8');
html = html
  .replace('<link rel="manifest" href="manifest.webmanifest">\n  <link rel="icon" href="icon.svg" type="image/svg+xml">\n  <link rel="stylesheet" href="styles.css">',
    `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="src/main.js"></script>',
    `<script>\n(() => {\n'use strict';\n${bundle}\n})();\n</script>`);
const out = process.argv[2] || join(root, 'dist', 'star-battle.html');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log('wrote', out, html.length, 'bytes');
