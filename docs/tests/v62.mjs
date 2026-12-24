// V62 Foto-FOV (Leon): Figur im Fokus ihres Mittelpunkts statt
// verschobenem FOV, Zwei-Finger-Ziehen bewegt Figur auf X/Y.
import { readFileSync } from 'node:fs';
const m3 = await import('../src/model3d.js');
let ok=0; const t=(c,m)=>{if(!c)throw new Error(m);ok++;};
// Echter Mittelpunkt aller 16: y deutlich ueber altem Ziel .92,
// x/z nahe 0 -> alte Kamera schnitt Kopf ab / verschob Figur.
for (const id of m3.MODEL3D_IDS) {
  const f = m3.characterPhotoFocus(id);
  t(f.center[1] > 0.95 && f.center[1] < 1.45, id+' Mittelpunkt y '+f.center[1].toFixed(2));
  t(Math.abs(f.center[0]) < .2, id+' Mittelpunkt x nahe 0');
  // Standard dist 5.9 / FOV 30: sichtbare Hoehe > Figur + Rand.
  const visH = 2*5.9*Math.tan(30*Math.PI/360);
  t(visH > f.size[1]*1.12, id+' ganz sichtbar mit Rand');
  // Zentriert: halbe Hoehe passt in halbe sichtbare Hoehe.
  t(f.size[1]/2 < visH/2, id+' Mittelpunkt = Bildmitte, nichts abgeschnitten');
}
// Zwei-Finger-Pan: Richtung + Skalierung (Figur folgt Fingern).
{
  const [px,py] = m3.photoPanDelta(100,-50,5.9,30,640);
  t(px>0 && py>0, 'rechts/hoch ziehen bewegt Figur rechts/hoch');
  const [qx,qy] = m3.photoPanDelta(-100,50,5.9,30,640);
  t(qx===-px && qy===-py, 'Gegenrichtung symmetrisch');
  const near = m3.photoPanDelta(100,0,2.8,30,640)[0];
  t(near < px, 'nah dran feiner als weit weg (FOV-skaliert)');
  t(m3.PHOTO_FOCUS_V62.centeredOnFigureMidpoint && m3.PHOTO_FOCUS_V62.twoFingerPanXY,'V62 Flags');
}
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const model=readFileSync(new URL('../src/model3d.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
t(model.includes('T(-c[0],-c[1],-c[2])') && !model.includes('(opts.panY||0)-.92'),
  'Orbit um Figuren-Mittelpunkt, altes .92-Ziel weg');
t(main.includes('pinchCentroid') && main.includes('photoPanDelta(centroid[0]-pinchCentroid[0]'),
  'Hauptmenue-Foto: Zwei-Finger-Ziehen X/Y');
t(main.includes('gamePhoto.x -= (centroid[0]-pinchCentroid[0])'),
  'Ingame-Foto: Zwei-Finger-Ziehen X/Y');
t(main.includes('gamePhoto.x = pl.x + (pl.w||48)/2'),'Ingame Fokus = Spieler-Mittelpunkt');
t(main.includes('dist: 5.9') && html.includes('value="59"'),'Standardabstand 5.9');
t(html.includes('2 Finger ziehen: Figur auf X/Y bewegen'),'Hinweis im Foto-Modus');
t(html.includes('V62') && sw.includes('sprite-n-run-v62'),'Version V62 + Cache');
console.log('v62',ok,'ok');
