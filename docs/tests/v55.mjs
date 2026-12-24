// V55 Foto-Modus (Leon): Charaktere ganz sehen (Abstand), im Spiel
// Map pausieren + frei durch die Welt fliegen + Fotos machen.
import { readFileSync } from 'node:fs';
const { photoCameraView, PHOTO_CAM_V55 } = await import('../src/render.js');
let ok=0; const t=(c,m)=>{if(!c)throw new Error(m);ok++;};
// Hauptmenue-Foto: Modell ~2.05 hoch, FOV 30 -> sichtbare Hoehe bei
// dist 5.4 muss deutlich groesser sein (vorher 3.4 = 1.82, abgeschnitten).
const visH=d=>2*d*Math.tan(30*Math.PI/360);
t(visH(3.4)<2.05,'alter Abstand schnitt Modell ab (Ursache)');
t(visH(5.4)>2.05*1.3,'neuer Abstand: ganz + Rand sichtbar');
// Freie Foto-Kamera: Mitte, Zoom-Grenzen, View-Groesse.
{
  const v=photoCameraView({x:1000,y:360,zoom:1},1280,720);
  t(v.viewW===1280&&v.viewH===720&&v.x===360&&v.y===0,'Zoom1 = Standardansicht an Position');
  const wide=photoCameraView({x:0,y:0,zoom:.1},1280,720);
  t(wide.zoom===PHOTO_CAM_V55.zoomMin&&wide.viewW>3000,'Zoom raus begrenzt, viel Map sichtbar');
  const near=photoCameraView({x:0,y:0,zoom:99},1280,720);
  t(near.zoom===PHOTO_CAM_V55.zoomMax&&near.viewH<300,'Zoom rein begrenzt, nah dran');
}
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
t(main.includes('dist: 5.4'),'Foto-Standardabstand 5.4');
t(html.includes('id="pausePhoto"')&&html.includes('Foto-Modus'),'Pause-Menue hat Foto-Modus');
t(main.includes('function enterGamePhoto')&&main.includes('paused = true; // Simulation steht'),
  'Im Spiel: Map pausiert');
t(main.includes('renderer.setPhotoCamera?.(gamePhoto)'),'Freie Kamera an Renderer');
t(main.includes("k.has('KeyW')")&&main.includes('pad.axes[0]')&&main.includes('pointers.size === 2'),
  'Fliegen: Tastatur + Controller + Touch/Pinch');
t(main.includes('function gamePhotoShot')&&main.includes("a.download = 'sprite-n-run-foto-'"),
  'Foto aus dem Spiel speichern');
t(main.includes("e.code === 'Escape'")&&main.includes('exitGamePhoto(true)'),'Esc zurueck zur Pause');
t(html.includes('V55')&&sw.includes('sprite-n-run-v55'),'Version V55 + Cache');
console.log('v55',ok,'ok');
