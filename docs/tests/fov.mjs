// FOV je Ausrichtung + Portrait ohne Quetschen + Grafik-Tabelle nur FOV
import assert from 'node:assert'; import fs from 'node:fs';
import { FOV_SPECS, clampFov, fovVisibleWidth, fovOrientation,
  normalizeFovByOrientation, canvasSizeForStage, wonderHudLayout,
  percentHudLayout, pauseButtonLayout, splitScreenViewports,
  cameraForPlayer } from '../src/basic.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');

// Bereiche: horizontal 50-160 Standard125, vertikal 20-160 Standard55
ok(FOV_SPECS.landscape.min===0.5&&FOV_SPECS.landscape.def===1.25,'horizontal 50-160/125');
ok(FOV_SPECS.portrait.min===0.2&&FOV_SPECS.portrait.max===1.6&&FOV_SPECS.portrait.def===0.55,'vertikal 20-160/55');
ok(clampFov(0.2,'portrait')===0.2,'vertikal 20% erreichbar');
ok(clampFov(0.2,'landscape')===0.5&&clampFov(0,'landscape')===0.5,'horizontal min 50');
ok(clampFov(2,'portrait')===1.6&&clampFov(NaN,'portrait')===0.55,'vertikal klemmen/standard');
ok(fovOrientation(430,932)==='portrait'&&fovOrientation(932,430)==='landscape','ausrichtung erkennen');
ok(fovVisibleWidth(591,0.2,'portrait')===2955,'vertikal 20% viel Map sichtbar');
ok(fovVisibleWidth(1280,0.5,'landscape')===2560,'horizontal 50% doppelt');

// Getrennte Speicherung + Dreh-Wechsel ohne Ueberschreiben
let vals=normalizeFovByOrientation({},1.25);
ok(vals.landscape===1.25&&vals.portrait===0.55,'alter Wert = horizontal, vertikal Standard');
vals={landscape:1.25,portrait:0.2};
ok(normalizeFovByOrientation(vals).landscape===1.25,'drehen horizontal zurueck 125');
ok(normalizeFovByOrientation(vals).portrait===0.2,'drehen vertikal zurueck 20');
ok(menus.includes('zoomByOrientation')&&menus.includes('syncFovOrientation'),'menus speichert je ausrichtung');
ok(menus.includes("selection.zoomByOrientation[fovOrientationNow]"),'nur aktive ausrichtung speichern');
ok(menus.includes("addEventListener('resize'")&&menus.includes('snr-orientation'),'drehwechsel verdrahtet');
ok(basic.includes('graphics.zoomByOrientation[size.orientation]'),'spiel wechselt fov beim drehen');

// Kein Quetschen: Canvas-Aspekt = Display-Aspekt, uniformer Faktor
for(const [w,h] of [[430,932],[932,430],[1280,720],[360,640]]){
  const c=canvasSizeForStage(w,h);
  ok(Math.abs(c.width/c.height-w/h)<0.01,`aspekt ${w}x${h} erhalten`);
  ok(Math.abs(w/c.width-h/c.height)<0.01,`uniformer faktor ${w}x${h}`);
}
const portrait=canvasSizeForStage(430,932);
ok(portrait.orientation==='portrait'&&portrait.height===1280,'portrait canvas hoch');
const landscape=canvasSizeForStage(932,430);
ok(landscape.orientation==='landscape'&&landscape.width===1280,'landscape canvas breit');
ok(basic.includes('resizeCanvasToStage')&&basic.includes('ctx.scale(z, z)'),'canvas resize + uniform scale');
ok(!basic.includes('ctx.scale(z, z *'),'kein anisotropes skalieren');

// Portrait HUD: Badges + Pause ohne Ueberlappung, Prozent passt
const badges=wonderHudLayout(portrait.width,portrait.height,'cpu');
const pause=pauseButtonLayout(portrait.width,portrait.height,'cpu');
ok(badges[0].x+badges[0].w<pause.x&&badges[1].x>pause.x+pause.w,'portrait badges lassen pause frei');
const pct=percentHudLayout(portrait.width,portrait.height,'cpu');
ok(pct[0].x>=0&&pct[1].x+pct[1].w<=portrait.width&&pct[0].x+pct[0].w<pct[1].x,'portrait prozent passt nebeneinander');
const splitBadges=wonderHudLayout(portrait.width,portrait.height,'2p');
ok(splitBadges[0].x+splitBadges[0].w<pause.x&&splitBadges[1].x>pause.x+pause.w,'portrait split badges pause frei');
const vps=splitScreenViewports(portrait.width,portrait.height,'2p');
ok(vps[0].w+vps[1].w===portrait.width&&vps.every(v=>v.h===portrait.height),'portrait split nutzbar');
const player={x:500,y:1200,w:36,h:96};
const cam=cameraForPlayer(player,null,vps[0].w,portrait.height,0.55);
ok(Math.abs(player.x+player.w/2-(cam.x+vps[0].w/2))<1e-9,'portrait character mitte x');
ok(Math.abs(player.y+player.h/2-(cam.y+portrait.height/2))<1e-9,'portrait character mitte y');

// Grafik-Tabelle: nur FOV, Hauptmenue + Pause, keine Duplikate
ok(html.includes('id="graphicsButton"')&&html.includes('id="pauseAllSettings"'),'grafik Kategorie, Pause ueber Einstellungen');
ok(html.includes('class="graphics-table" id="graphicsList"'),'grafik tabelle');
ok(menus.includes("graphicsReturn='settings'")&&menus.includes("settingsReturn='pauseSettings'"),'pause ueber Einstellungen gleiche tabelle');
ok(menus.includes('GRAPHICS_DEFS=SETTING_DEFS.filter(d=>d.graphics)'),'grafik registry fuer spaetere zeilen');
ok((menus.match(/,graphics:true,/g)||[]).length===1,'aktuell nur eine grafik-zeile');
ok(menus.includes("key:'zoom'")&&menus.includes('graphics:true'),'nur fov zeile');
ok(!menus.includes("key:'graphicsQuality'")&&!html.includes('Grafik / Performance'),'grafik/performance duplikat entfernt');
ok(!menus.includes("key:'touchVisibility'"),'touch-sichtbarkeit eintrag entfernt');
ok(html.includes('id="controlsButton"')&&html.includes('id="pauseAllSettings"'),'tastenbelegung ueber Steuerung erreichbar');
ok(!html.slice(html.indexOf('id="screenGraphics"'),html.indexOf('id="screenResult"')).includes('Tastenbelegung'),'keine tastaturbelegung in grafik');
ok(menus.includes("slider.id='fovSliderGraphics'"),'fov regler tabellenzeile');
ok(menus.includes('fovRangeNow()')&&menus.includes('row.slider.min=min'),'regler bereich je ausrichtung');
ok(css.includes('.graphics-table-row')&&css.includes('.graphics-table .pad-focused'),'tabelle + fokus css');
ok(menus.includes("el.type==='range'"),'controller links/rechts regler');
ok(html.includes('vertikal von <strong>20–160%</strong>'),'hilfe vertikal fov');
ok(html.includes('bind-overlay-photo-1')&&sw.includes('bind-overlay-photo-1'),'cache bind-overlay-photo-1');
console.log(`fov: ${n} ok`);
