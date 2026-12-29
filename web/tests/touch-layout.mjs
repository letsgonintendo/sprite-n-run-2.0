import assert from 'node:assert'; import fs from 'node:fs';
import { clampTouchLayoutCenter, touchLayoutPreview, touchLayoutRect }
  from '../src/basic.js';
const root=new URL('../',import.meta.url).pathname;
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const css=fs.readFileSync(root+'styles.css','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const near=(a,b,m)=>ok(Math.abs(a-b)<1e-9,`${m}: ${a} != ${b}`);
ok(menus.includes("openTouchLayoutEditor()"),'mobile oeffnet Layout');
const touch=menus.slice(menus.indexOf('function openTouchLayoutEditor'),
  menus.indexOf('// --- Komplette Tastenbelegung'));
ok(touch.includes('touch-layout-canvas'),'Layout-Flaeche');
ok(touch.includes('data-touch-layout'),'ziehbare Buttons');
ok(!touch.includes('mapping-bind')&&!touch.includes('Belegung wählen'),'keine Tabelle/Belegung Touch');
ok(touch.includes('pointermove')&&touch.includes('setPointerCapture'),'Ziehen');
ok(touch.includes('touchSize')&&touch.includes('touchOpacity'),'Groesse Deckkraft');
ok(touch.includes('data-preset')&&touch.includes('touchLayoutReset'),'Presets Reset');
ok(menus.includes("store.set('touchLayouts'")&&menus.includes('applyTouchLayout()'),'gespeichert angewendet');
ok(css.includes('.touch-layout-canvas')&&css.includes('.touch-basic{position:absolute;inset:0'),'CSS Layout');
ok(menus.includes("openEditor('Controller Setting')")&&menus.includes("openEditor('Tastatur Setting')"),'Controller Tastatur unveraendert');
const html=fs.readFileSync(root+'index.html','utf8');
const sw=fs.readFileSync(root+'sw.js','utf8');
ok(html.includes('Nur Layout gestalten – keine Tabelle'),'sichtbar keine Tabelle');
ok(html.includes('menus.js?v=bind-overlay-photo-1')&&html.includes('styles.css?v=bind-overlay-photo-1'),'Cache-Bust Assets');
ok(sw.includes('bind-overlay-photo-1')&&sw.includes("cache:'no-store'"),'SW Cache bump no-store');
ok(menus.includes('Touch-Layout gestalten')&&menus.includes('Buttons direkt ziehen'),'Editor Ueberschrift');

// Leon: Vorschau = exakt dasselbe Bildmass wie im Spiel, nur
// heruntergerechnet. iPhone-Landscape und PC pruefen.
for(const [gw,gh,aw,ah] of [[932,430,650,286],[1920,1080,1010,760],
    [430,932,390,700],[1280,720,800,300]]){
  const p=touchLayoutPreview(gw,gh,aw,ah);
  near(p.width/p.height,gw/gh,`Seitenverhaeltnis ${gw}x${gh}`);
  near(p.width,gw*p.scale,`Breite skaliert ${gw}x${gh}`);
  near(p.height,gh*p.scale,`Hoehe skaliert ${gw}x${gh}`);
  ok(p.width<=aw+1e-9&&p.height<=ah+1e-9,`passt in Fenster ${gw}x${gh}`);
}
// Alle Standard-Elemente: Editor-Rechteck = Spiel-Rechteck x Faktor,
// Prozentposition und relative Groesse bleiben identisch.
const layout={pad:[14,82,116,.62],sprint:[43,82,54,.72],
  shield:[52,82,58,.78],grab:[61,82,58,.78],special:[70,82,60,.78],
  attack:[80,82,64,.78],jump:[91,82,64,.72]};
const preview=touchLayoutPreview(932,430,650,286);
for(const [id,v] of Object.entries(layout)){
  const game=touchLayoutRect(v,932,430,1);
  const editor=touchLayoutRect(v,932,430,preview.scale);
  near(editor.cx,game.cx*preview.scale,`${id} Mitte x skaliert`);
  near(editor.cy,game.cy*preview.scale,`${id} Mitte y skaliert`);
  near(editor.width,game.width*preview.scale,`${id} Breite skaliert`);
  near(editor.height,game.height*preview.scale,`${id} Hoehe skaliert`);
  near(editor.width/preview.width,game.width/932,`${id} relative Breite gleich`);
  near(editor.cx/preview.width,v[0]/100,`${id} Prozentposition gleich`);
}
// Ueberlappung bleibt Ueberlappung, freie Flaeche bleibt frei:
// zwei Knopfe mit Abstand kleiner/groesser als ihre Radien.
const overlap=(a,b,scale)=>{
  const ra=touchLayoutRect(a,932,430,scale);
  const rb=touchLayoutRect(b,932,430,scale);
  return Math.abs(ra.cx-rb.cx)<(ra.width+rb.width)/2;
};
ok(overlap([50,82,64],[55,82,64],1)===
   overlap([50,82,64],[55,82,64],preview.scale),'Ueberlappung gleich');
ok(overlap([50,82,64],[70,82,64],1)===
   overlap([50,82,64],[70,82,64],preview.scale),'freier Abstand gleich');
// Drag-Umrechnung/Klemmung: vollstaendig im Bild, Pad links Mitte.
let [x,y]=clampTouchLayoutCenter('jump',120,-20,64,932,430);
near(x,100-32/932*100,'Jump rechts vollstaendig im Bild');
near(y,32/430*100,'Jump oben vollstaendig im Bild');
[x,y]=clampTouchLayoutCenter('pad',90,120,116,932,430);
near(x,50-58/932*100,'Pad bleibt links der Mitte');
near(y,100-58/430*100,'Pad unten vollstaendig im Bild');
[x,y]=clampTouchLayoutCenter('attack',50,50,64,932,430);
near(x,50,'Drag Mitte x unveraendert'); near(y,50,'Drag Mitte y unveraendert');
// Verdrahtung: echtes Spielmass, ein Faktor, Resize, Ghost-HUD,
// unsichtbar groessere Ziehflaeche, gespeichertes Layout wird beim
// Oeffnen/Render nicht veraendert (kein save() in fit/render).
ok(touch.includes('visualViewport')&&touch.includes('touchLayoutPreview(game.width,game.height'),'echtes Spielmass gemessen');
ok(touch.includes("el.style.width=(v[2]*tf*preview.scale)+'px'"),'Knopfgroesse mit Faktor');
ok(touch.includes("canvas.style.aspectRatio=`${game.width} / ${game.height}`"),'Bildmass Seitenverhaeltnis');
ok(touch.includes("addEventListener('resize',onResize)")&&
   touch.includes("addEventListener('orientationchange',onResize)"),'Resize/Orientierung');
ok(touch.includes('ghost-pause')&&touch.includes('ghost-badge-left')&&
   touch.includes('ghost-percent-left'),'HUD-Orientierung');
ok(css.includes('.touch-layout-item::after')&&css.includes('inset:-9px'),'unsichtbare Ziehflaeche');
ok(css.includes('font-size:calc(28px*var(--touch-scale))'),'Schrift skaliert');
const fitRender=touch.slice(touch.indexOf('function fitCanvas'),
  touch.indexOf("panel.querySelectorAll('[data-player]')"));
ok(!fitRender.includes('save()')&&!fitRender.includes('store.set'),
  'Oeffnen/Resize veraendert gespeichertes Layout nicht');
ok(touch.includes('grabDX')&&touch.includes('clampTouchLayoutCenter(selected'),
  'Drag ohne Sprung mit Klemmung');
console.log(`touch-layout tests ${n} ok`);
