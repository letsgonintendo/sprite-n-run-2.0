// V60 (Leon): Controller-Layout obere Haelfte per Touchscreen tippbar
// einstellen, selbiges Tastatur/Maus-Layout.
import { readFileSync } from 'node:fs';
let ok=0; const t=(c,m)=>{if(!c)throw new Error(m);ok++;};
const c=readFileSync(new URL('../src/controls.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
t(c.includes("layoutTop.className = 'editor-layout-top'")&&
  c.includes('insertBefore(layoutTop, mappingScroll)'),'Layout in oberer Haelfte');
t(c.includes("vizEl.addEventListener('click'")&&
  c.includes("capture?.kind === 'pad'"),'Controller-Buttons tippbar, Belegung per Tipp');
t(c.includes("kbLayout.id = 'edKeyboardLayout'")&&c.includes('MouseLeft')&&
  c.includes("capture?.kind === 'key'"),'Tastatur/Maus-Layout tippbar');
t(html.includes('V60')&&sw.includes('sprite-n-run-v60'),'Version V60 + Cache');
console.log('v60',ok,'ok');
