import assert from 'node:assert'; import fs from 'node:fs';
const root=new URL('../',import.meta.url).pathname;
const html=fs.readFileSync(root+'index.html','utf8');
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const css=fs.readFileSync(root+'styles.css','utf8');
const sw=fs.readFileSync(root+'sw.js','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
// Pause-Knopf im Spiel vorhanden und verdrahtet
ok(html.includes('id="gamePauseButton"')&&html.includes('❚❚'),'Pause-Knopf im Spielfeld');
ok(menus.includes("$('gamePauseButton')?.addEventListener('click',pauseGame)"),'Knopf oeffnet Pause');
ok(css.includes('body.playing:not(.menu-open):not(.game-photo) .game-pause-button{display:block}'),'nur im Spiel sichtbar');
ok(css.includes('.game-pause-button{display:none'),'in Menues versteckt');
// Touch-Layout-Elemente wie im Spiel, keine braunen Boxen
ok(menus.includes('touch-layout-${id}')&&menus.includes('touch-pad-knob'),'Pad im Layout wie Spiel-Pad (Knopf+Pfeile)');
const block=css.slice(css.indexOf('Touch-Layout-Elemente exakt wie im Spiel'));
ok(block.includes('background:rgba(255,255,255,.16)!important'),'Buttons wie Spiel (durchscheinend weiss)');
ok(block.includes('border-radius:50%!important'),'rund wie Spiel, keine Boxen');
ok(!block.includes('v16-wood')&&!block.includes('#8a5527'),'kein Braun/Holz im Layout');
ok(block.includes('.touch-layout-canvas{background:linear-gradient(180deg,#16263f,#0e1626)'),'Layout-Flaeche dunkel wie Spiel');
// Cache-Bust
ok(html.includes('menus.js?v=stampf-musik-gegner-1')&&html.includes('styles.css?v=stampf-musik-gegner-1'),'Cache-Bust Assets');
ok(sw.includes('stampf-musik-gegner-1'),'SW Cache bump');
console.log(`pause-button tests ${n} ok`);
