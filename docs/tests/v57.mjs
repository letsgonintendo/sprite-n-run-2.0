// V57 (Leon): Inputs im Menue falsch gelesen durch Zoom-Anzeigen ->
// an Buehne klein/gross angepasst (klein: kaum schrumpfen, grosse
// Trefferflaechen; gross: bisheriger Fly-Look).
import { readFileSync } from 'node:fs';
let ok=0; const t=(c,m)=>{if(!c)throw new Error(m);ok++;};
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
t(main.includes("const smallStage = stageH < 540 || stageW < 760"),'Buehne klein/gross erkannt');
t(main.includes("dist === 1 ? '0.94' : '0.88'"),'kleine Buehne: Punkte bleiben gross lesbar');
t(main.includes("dist === 1 ? '0.78' : '0.64'"),'grosse Buehne: Fly-Look wie bisher');
t(css.includes('.fly-item,.cat-bar{min-height:56px'),'Mindest-Trefferflaeche 56px');
t(html.includes('V57')&&sw.includes('sprite-n-run-v57'),'Version V57 + Cache');
console.log('v57',ok,'ok');
