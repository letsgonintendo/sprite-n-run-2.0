import assert from 'node:assert'; import fs from 'node:fs';
import { pauseButtonLayout, spriteCompassLayout,
  wonderHudLayout } from '../src/basic.js';
const root=new URL('../',import.meta.url).pathname;
const html=fs.readFileSync(root+'index.html','utf8');
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const basic=fs.readFileSync(root+'src/basic.js','utf8');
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
// Leon: keine "Sprite N Run"-Anzeige im Spiel, Pause-Knopf genau
// oben mittig zwischen den Spieler-Badges (Vollbild + Split)
const hudBlock=html.slice(html.indexOf('<header class="hud"'),
  html.indexOf('</header>'));
ok(!hudBlock.includes('SPRITE n RUN')&&!hudBlock.includes('roundLabel')&&
   !hudBlock.includes('class="title"'),
   'Gameplay-HUD ohne Sprite-N-Run-Titelanzeige');
ok(html.includes('<h1 class="logo">')&&html.includes('SPRITE')&&
   html.includes('<h2 class="menu-heading">Sprite n Run</h2>'),
   'Menue-/Start-Titel bleibt unveraendert');
ok((html.match(/id="gamePauseButton"/g)||[]).length===1,
   'nur ein Pause-Knopf im Gameplay');
const pauseCss=css.slice(css.indexOf('.game-pause-button{'),
  css.indexOf('body.playing:not(.menu-open):not(.game-photo) .game-pause-button'));
ok(pauseCss.includes('left:50%')&&
   pauseCss.includes('transform:translateX(-50%)')&&
   !pauseCss.includes('right:'),
   'Pause-Knopf CSS exakt horizontal zentriert, nicht oben rechts');
ok(!css.includes('touch-pause-hidden')&&
   css.includes('body.touch-device-hidden .touch-layer'),
   'Pause Ausnahme fuer jeden, Touch-Overlay nur Touch-Spieler');
for(const mode of ['cpu','2p']){
  const btn=pauseButtonLayout(1280,720,mode);
  const badges=wonderHudLayout(1280,720,mode);
  ok(btn.cx===640&&btn.x+btn.w/2===640&&btn.y===10,
     `Pause exakt oben Mitte Gesamtscreen (${mode})`);
  ok(btn.x>=badges[0].x+badges[0].w&&btn.x+btn.w<=badges[1].x,
     `Pause zwischen Badges ohne Ueberlappung (${mode})`);
  ok(badges[0].x===12&&badges[1].x+badges[1].w===1268,
     `Badges aussen links/rechts (${mode})`);
}
ok(html.includes('genau oben in der Mitte zwischen den beiden Spieleranzeigen'),
   'Hilfe nennt zentralen Pause-Knopf');
for(const mode of ['cpu','2p']){
  const btn=pauseButtonLayout(1280,720,mode);
  const needles=spriteCompassLayout(1280,720,mode);
  ok(needles.every(needle=>needle.cy>btn.y+btn.h&&
     needle.pointerEvents==='none'),
     `Kompassnadel unter Pause, Tap nicht blockiert (${mode})`);
}
ok(css.includes('.sprite-compass{')&&css.includes('pointer-events:none'),
   'Nadel hat keine eigene Hitbox ueber Pause');
// Cache-Bust
ok(html.includes('menus.js?v=touch-layout-scale-1')&&html.includes('styles.css?v=touch-layout-scale-1'),'Cache-Bust Assets');
ok(sw.includes('touch-layout-scale-1'),'SW Cache bump');
console.log(`pause-button tests ${n} ok`);
