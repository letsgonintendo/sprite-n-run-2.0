import assert from 'node:assert';
import fs from 'node:fs';
const root=new URL('../',import.meta.url).pathname;
const html=fs.readFileSync(root+'index.html','utf8');
const basic=fs.readFileSync(root+'src/basic.js','utf8');
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const sw=fs.readFileSync(root+'sw.js','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
// Watchdog darf nur bei echtem Boot-Haenger zeigen: Boot-Abschluss
// setzt Flag, loescht Timer und versteckt eine schon gezeigte Meldung.
ok(html.includes('window.__snrMarkBooted = function'),'markBooted definiert');
ok(html.includes('window.__snrBooted = true'),'booted Flag');
ok(html.includes('clearTimeout(window.__snrBootWatchdog)'),'Timer geloescht');
ok(html.includes("el.classList.add('hidden')"),'Meldung wieder versteckt');
ok(html.includes('if (window.__snrBooted) return;'),'Watchdog prueft Flag');
// Spiel-Loop und Menues melden Boot-Abschluss (2.0 hatte das vergessen,
// darum kam die Lademeldung immer, obwohl das Spiel lief).
ok(basic.includes('window.__snrMarkBooted?.()'),'basic meldet Boot');
ok(menus.includes("showScreen('title');\nwindow.__snrMarkBooted?.();"),'menus meldet Boot nach Titel');
ok(sw.includes('sprite-n-run-2-watchdog-1'),'SW Cache gebumpt');
console.log(`watchdog tests ${n} ok`);
