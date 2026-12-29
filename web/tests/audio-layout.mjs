// Audio/Mikrofon-Ausrichtung (Leon online-32): Lautstaerke
// und Mikrofon exakt uebereinander, gleiche Kanten.
import assert from 'node:assert';
import fs from 'node:fs';
const root = new URL('../', import.meta.url).pathname;
const css = fs.readFileSync(root + 'styles.css', 'utf8');
const html = fs.readFileSync(root + 'index.html', 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
ok(css.includes('--audio-settings-width:min(680px,100%)'),
  'gemeinsame Audio-Breite iPhone');
ok(css.includes('--audio-settings-width:min(1100px,100%)'),
  'gemeinsame Audio-Breite Desktop');
ok(css.includes('#screenAudio>#audioList,#screenAudio>.voice-box'),
  'Lautstaerke und Mikrofon gleiche Spalte');
ok(/width:var\(--audio-settings-width\);\s*max-width:var\(--audio-settings-width\);\s*margin-inline:auto;align-self:center;box-sizing:border-box/.test(css),
  'gleiche linke/rechte Kante');
ok(html.indexOf('id="audioList"') < html.indexOf('id="voiceAllow"'),
  'Mikrofon unter Lautstaerke');
ok(css.includes('#screenAudio>*{flex:none}'), 'Lautstaerke-Tabelle wird nicht zusammengedrueckt');
console.log(`audio-layout: ${n} checks ok`);
