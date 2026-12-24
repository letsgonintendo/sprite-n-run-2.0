// V58 (Leon): Touch ohne Tastatur/Controller-Belegung, Controller ohne
// Touch/Tastatur, Tastatur ohne Touch/Controller.
import { readFileSync } from 'node:fs';
let ok=0; const t=(c,m)=>{if(!c)throw new Error(m);ok++;};
const c=readFileSync(new URL('../src/controls.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
t(c.includes('for (const kind of [editorInputKind()])'),'nur eigene Belegung wird erzeugt');
t(c.includes('el.remove()'),'fremde Kopf-Spalten entfernt');
t(c.includes("show('.ed-stick-controls',kind==='pad')"),'Sticks nur im Controller-Menue');
t(html.includes('V58')&&sw.includes('sprite-n-run-v58'),'Version V58 + Cache');
console.log('v58',ok,'ok');
