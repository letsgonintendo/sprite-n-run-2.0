// FOV-Regler (Leon): Einstellungen ingame + Hauptmenue, bis 50% runter
import assert from 'node:assert'; import fs from 'node:fs';
import { FOV_SPEC, clampFov, fovVisibleWidth } from '../src/basic.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');

// Spec: 50% Minimum, 160% Maximum, Standard 125% bleibt
ok(FOV_SPEC.min===0.5&&FOV_SPEC.max===1.6&&FOV_SPEC.def===1.25,'FOV 50-160%, Standard 125%');
ok(clampFov(0.5)===0.5,'50% erreichbar');
ok(clampFov(0.2)===0.5&&clampFov(0)===0.5,'unter 50% wird auf 50% geklemmt');
ok(clampFov(2)===1.6,'ueber 160% geklemmt');
ok(clampFov(NaN)===1.25&&clampFov(undefined)===1.25,'kaputter Wert = Standard');
ok(fovVisibleWidth(1280,0.5)===2560,'50% = doppelt so viel Map sichtbar');
ok(fovVisibleWidth(1280,1.25)===1024,'125% wie bisher');
ok(fovVisibleWidth(640,0.5)===1280,'Split-Haelfte 50% = volle Breite sichtbar');

// Hauptmenue-Einstellungen: echter Regler, kein Werte-Tippen mehr
ok(menus.includes("label:'👁 FOV (Kamera)',range:[50,160],step:5"),'FOV-Def Regler 50-160');
ok(!menus.includes("values:[1,1.1,1.25,1.4,1.6]"),'alte Zoom-Tippwerte weg');
ok(menus.includes("slider.id='fovSliderSettings'"),'Regler in Hauptmenue-Einstellungen');
ok(menus.includes('setRange(def.key,Number(slider.value))'),'Regler setzt Wert live');
ok(menus.includes('function setRange(key,percent)'),'setRange vorhanden');
ok(menus.includes('Math.max(def.range[0],Math.min(def.range[1]'),'Regler klemmt 50-160, kein Wrap');
ok(menus.includes("selection.zoom=Math.max(0.5,Math.min(1.6"),'gespeicherter Wert geklemmt');

// Ingame (Pause-Grafik): Regler im Balken
ok(menus.includes("id=\"fovSliderGraphics\""),'Regler ingame Pause-Grafik');
ok(menus.includes('graphics-fov-bar'),'FOV-Balken ingame');
ok(css.includes('#screenGraphics .fov-slider'),'FOV-Slider gestylt, touchbar');
ok(html.includes('FOV-Regler bis 50%'),'Hinweis in Pause-Grafik/Hauptmenue');

// Anwenden: sichtbar mehr Map statt leerer Raender, Split-Mitte
ok(basic.includes('const visW = fovVisibleWidth(view.w, fovZ)'),'sichtbare Breite aus FOV');
ok(basic.includes('Math.floor((camX + visL) / UNIT)'),'Tiles bis zum FOV-Rand gezeichnet');
ok(basic.includes('cx < visL - 40'),'Muenzen bis FOV-Rand');
ok(basic.includes('ex < visL - 80'),'Gegner bis FOV-Rand');
ok(basic.includes('zoom: clampFov(g.zoom ?? graphics.zoom)'),'setGraphics klemmt FOV');

// Controller: links/rechts verstellt den fokussierten Regler,
// Fokus auf Regler waehlt seinen Balken (Ausgrauen nur Balken)
ok(menus.includes("el.closest?.('.cat-bar')"),'Regler-Fokus waehlt Balken');
ok(menus.includes("el.type==='range'"),'Controller links/rechts = Regler');

ok(html.includes('touch-layout-scale-1')&&sw.includes('touch-layout-scale-1'),'Cache-Bust touch-layout-scale-1');
console.log(`fov: ${n} ok`);
