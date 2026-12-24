// V59 (Leon): Steuerung waehlen immer alle 3 anzeigen, nicht nur
// angeschlossene - ohne Geraet anschliessen pruefbar.
import { readFileSync } from 'node:fs';
let ok=0; const t=(c,m)=>{if(!c)throw new Error(m);ok++;};
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const hub=main.slice(main.indexOf('function refreshControlsHub()'),
  main.indexOf('function openControlsHub'));
t(hub.includes("'mobileSettingsButton','controllerSettingsButton','keyboardSettingsButton'"),
  'alle 3 Steuerungen');
t(hub.includes("classList.remove('hidden')")&&!hub.includes('getConnectedGamepads'),
  'keine Geraete-Pruefung, nichts versteckt');
t(html.includes('id="controllerSettingsButton"')&&html.includes('id="keyboardSettingsButton"'),
  'Buttons vorhanden');
t(html.includes('V59')&&sw.includes('sprite-n-run-v59'),'Version V59 + Cache');
console.log('v59',ok,'ok');
