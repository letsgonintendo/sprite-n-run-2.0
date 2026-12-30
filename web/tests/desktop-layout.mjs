// Desktop-Overlay (Leon online-101): grosse Bildschirme fuellen
// Breite/Hoehe, iPhone-Layout unveraendert.
import assert from 'node:assert';
import fs from 'node:fs';
const root = new URL('../', import.meta.url).pathname;
const css = fs.readFileSync(root + 'styles.css', 'utf8');
const html = fs.readFileSync(root + 'index.html', 'utf8');
const sw = fs.readFileSync(root + 'sw.js', 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const block = css.slice(css.indexOf('Desktop-Overlay (Leon online-41)'));
ok(block.includes('@media (min-width:1024px) and (min-height:600px)'),
  'desktop media query excludes iPhone landscape height');
ok(/\.screen\{[^}]*max-width:min\(1500px,100%\)[^}]*height:100%/.test(block),
  'screen fills desktop height and width');
ok(block.includes('.screen-wide{max-width:min(1760px,100%)}'), 'wide screens');
ok(/\.fly-menu\{[^}]*width:min\(1500px,100%\)[^}]*flex:1 1 auto/.test(block),
  'category menu fills');
ok(/\.fly-item,\.cat-bar\{[^}]*width:100%[^}]*flex:1 1 0/.test(block),
  'bars full width and distributed height');
ok(block.includes('.online-players{grid-template-columns:repeat(4,1fr)'),
  'lobby four spots side by side');
ok(block.includes('minmax(195px,1fr)') && block.includes('minmax(265px,1fr)'),
  'character and map grids use area');
ok(block.includes('.editor-card{max-width:min(1760px,100%)'), 'editor wide');
ok(block.includes('.screen--photo{width:100%'), 'photo wide');
ok(html.includes('online-101') && sw.includes('online-101'), 'cache bust');
console.log(`desktop-layout: ${n} checks ok`);
