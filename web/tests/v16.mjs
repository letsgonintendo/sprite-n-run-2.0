// V16: Alle 16 Charaktere im bestaetigten Mori-Stil (144x176, 48 Farben,
// minimalistische Pixel-Art, realistische Koerpermasse).
import assert from 'node:assert';
import { readFileSync, existsSync, statSync } from 'node:fs';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const renderSrc = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
ok((index.match(/V18/g) || []).length >= 3, 'V17 in Titel/HUD/Logo');
ok(sw.includes("'sprite-n-run-v18-1'"), 'SW-Cache v17-1');
const render = await import('../src/render.js');
ok(render.V16_CHARACTER_IDS.length === 16, '16 V16-Charaktere');
for (const id of render.V16_CHARACTER_IDS) {
  const portrait = new URL(`../assets/portraits/${id}.png`, import.meta.url);
  const sprite = new URL(`../assets/sprites-v16/${id}.png`, import.meta.url);
  ok(existsSync(portrait) && statSync(portrait).size > 5000, `${id}: Portraet vorhanden`);
  ok(existsSync(sprite) && statSync(sprite).size > 3000, `${id}: Sprite-Cutout vorhanden`);
  const buf = readFileSync(portrait);
  ok(buf.readUInt32BE(16) >= 144 && buf.readUInt32BE(20) >= 176, `${id}: Portraet 144x176 + Rand (V17 Audit)`);
}
ok(renderSrc.includes('assets/sprites-v16/'), 'Render nutzt V16-Sprites');
ok(mainSrc.includes('assets/portraits/'), 'Menue nutzt V16-Portraets');
console.log(`\nV16: ${n} ok`);
