// Touch-Elemente im Gameplay sichtbar (Leon): Pad/Angriff/Sprung/Pause
// nicht raten muessen, gespeichertes off/unsichtbares Layout migriert.
import assert from 'node:assert'; import fs from 'node:fs';
const root=new URL('../',import.meta.url).pathname;
const html=fs.readFileSync(root+'index.html','utf8');
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const css=fs.readFileSync(root+'styles.css','utf8');
const sw=fs.readFileSync(root+'sw.js','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(html.includes('id="touchPad"')&&html.includes('data-touch="attack"')&&
   html.includes('data-touch="special"')&&
   html.includes('data-touch="jump"')&&html.includes('id="gamePauseButton"'),
   'Pad Schnell Spezial Sprung Pause im Markup');
ok(html.includes('<small>Schnell</small>')&&html.includes('<small>Spezial</small>')&&
   html.includes('<small>Sprung</small>'),
   'Zwei Angriffsknoepfe beschriftet');
ok(css.includes('Touch-Elemente im Gameplay immer sichtbar'),'sichtbar Override');
ok(css.includes('body.playing:not(.menu-open):not(.game-photo) .touch-layer')&&
   css.includes('opacity:1!important'),'Touch-Layer im Gameplay opacity 1');
ok(css.includes('.touch-basic button{display:flex'),'Buttons stark gezeichnet');
ok(menus.includes("touchDeviceFix1")&&menus.includes("selection.touchVisibility='auto'"),
   'Auto: Controller/Tastatur blendet Touch-Layout aus');
ok(menus.includes('Math.max(.55,Math.min(1'),'Deckkraft mindestens .55');
ok(menus.includes('Math.max(56,Math.min(170'),'Groesse mindestens 56');
ok(menus.includes("if(!name){ applyGraphics(); applyTouchLayout(); }"),
   'beim Gameplay-Start neu angewendet');
ok(html.includes('stampf-musik-gegner-1')&&sw.includes('stampf-musik-gegner-1'),'Cache-Bust');
console.log(`touch-visible tests ${n} ok`);
