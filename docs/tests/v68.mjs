// V68 (Leon): Foto-Hintergruende behalten Position + Skalierung,
// Kulisse rundum (auch hinter der Kamera / andere Seite), Seiten
// mit Assets/Hintergruenden ueberbrueckt, Loop ohne Flackern.
// Gilt fuer beide Foto-Modi (Menue + im Spiel).
import { readFileSync } from 'node:fs';
import { PHOTO_BG_V68, photoBackdropShift, drawPhotoBackdrop } from '../src/render.js';
let ok=0; const t=(c,m)=>{if(!c)throw new Error(m);ok++;};
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const render=readFileSync(new URL('../src/render.js',import.meta.url),'utf8');
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
t(html.includes('V68')&&sw.includes('sprite-n-run-v68'),'Version V68 + Cache');
t(PHOTO_BG_V68.around&&PHOTO_BG_V68.behindCamera&&PHOTO_BG_V68.sidesBridged,'Kulisse rundum + hinter Kamera + Seiten ueberbrueckt');
t(PHOTO_BG_V68.keepPosition&&PHOTO_BG_V68.keepScale&&PHOTO_BG_V68.noFlicker,'Position/Skalierung fest, kein Flackern');
t(PHOTO_BG_V68.bothPhotoModes&&PHOTO_BG_V68.period===1536,'beide Foto-Modi, Periode STRIP_W');
// Panorama-Mathematik: volle Drehung = exakt eine Periode = Loop.
const W=PHOTO_BG_V68.period;
t(photoBackdropShift(0,0).x===0,'Yaw 0 kein Shift');
// Halbe Drehung: andere Seite (halbe Periode versetzt).
t(Math.abs(Math.abs(photoBackdropShift(Math.PI,0).x)-W/2)<1e-9,'halbe Drehung = andere Seite');
t(Math.abs(Math.abs(photoBackdropShift(-Math.PI,0).x)-W/2)<1e-9,'halbe Drehung rueckwaerts = andere Seite');
// Volle Drehung: exakt zurueck (Loop), auch mehrfach.
for(const turns of [1,2,5,-1,-3]){
  t(Math.abs(photoBackdropShift(turns*Math.PI*2,0).x)<1e-9,'volle Drehung Loop x'+turns);
}
// Kontinuitaet am Loop-Punkt: kein Sprung/Flackern (mod Periode).
const eps=1e-4;
const before=photoBackdropShift(Math.PI*2-eps,0).x, after=photoBackdropShift(eps,0).x;
t(Math.abs(before-after)<1,'Loop-Punkt kontinuierlich');
// Shift immer in (-W/2,W/2], monoton fallend im Hauptbereich.
let prev=Infinity;
for(let yaw=-Math.PI+0.01;yaw<Math.PI;yaw+=0.2){
  const x=photoBackdropShift(yaw,0).x;
  t(x>-W/2&&x<=W/2,'Shift begrenzt '+yaw.toFixed(2));
  t(x<prev,'Shift monoton '+yaw.toFixed(2)); prev=x;
}
// Pitch: nur vertikale Translation, begrenzt, Skala unberuehrt.
t(photoBackdropShift(0,1).y===120&&photoBackdropShift(0,-1).y===-120,'Pitch-Shift');
t(photoBackdropShift(0,99).y===photoBackdropShift(0,1.35).y,'Pitch begrenzt');
// Ingame: Panorama-Kopien links/Mitte/rechts + Gegen-Roll.
t(render.includes('for (const k of [-1, 0, 1])'),'Ingame Seiten-Kopien ueberbruecken');
t(render.includes('photoBackdropShift(photoCam.yaw'),'Ingame Shift aus Orbit-Yaw');
t(render.includes('c.rotate(-(photoCam.roll'),'Ingame Gegen-Roll Bildmitte');
// Menue: Panorama-Canvas hinter Modell, gleicher Orbit, Shot-Merge.
t(html.includes('id="photoBg3d"'),'Menue Panorama-Canvas');
t(html.includes('Kulisse rundum'),'Menue Kulisse Standard-Auswahl');
t(main.includes('drawPhotoBackdrop(bgCtx'),'Menue zeichnet Panorama');
t(main.includes("bg: 'kulisse'"),'Menue Standard Kulisse rundum');
t(main.includes('sg.drawImage(bgCv'),'Foto speichert Kulisse + Figur');
t(css.includes('#photoBg3d{position:absolute;inset:0'),'Panorama gleiche Position/Groesse');
t(typeof drawPhotoBackdrop==='function','drawPhotoBackdrop exportiert');
console.log('v68',ok,'ok');
