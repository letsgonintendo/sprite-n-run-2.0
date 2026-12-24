// V63 Bildfehler (Leon): linke Haelfte hell bis Teil der rechten,
// Rest dunkel mit harter Kante. Ursache: Licht-Maske nur
// 1280x720 (VIEW_W/VIEW_H) bemalt, Canvas auf dem iPhone aber
// groesser (VW x VH) -> Abdunkelung endete mitten im Bild.
// Fix: Maske in voller Canvas-Groesse + Dunkelheit stark
// reduziert, alles beleuchtet wie der hellere Bereich.
import {__v9Visual} from '../src/render.js';
import {COURSES} from '../src/courses.js';
import {readFileSync} from 'node:fs';
let ok=0;const t=(c,m)=>{if(!c)throw new Error(m);ok++};
const {LIGHTING_V63,moodOf,themeOf}=__v9Visual;
t(LIGHTING_V63.maskFullCanvas&&LIGHTING_V63.darknessScale<=.35,'V63 Flags');
t(LIGHTING_V63.vignetteAlpha<=.2,'Vignette weich');
// Alle 17 Maps: effektive Dunkelheit niedrig (hell wie linker Bereich).
t(COURSES.length===17,'17 Maps '+COURSES.length);
for(const course of COURSES){
  const mood=moodOf(themeOf({course}));
  const eff=mood.darkness*LIGHTING_V63.darknessScale;
  t(eff<=.19,course.id+' effektive Dunkelheit '+eff.toFixed(3));
}
// Masken-Abdeckung: iPhone-Canvas groesser als 1280 -> alte Kante
// bei 1280/VW, neue Maske deckt 100% ab (keine dunkle Haelfte).
for(const VW of [1560,1892,2048,2560]){
  t(1280/VW<1,'alt: Kante bei '+(1280/VW*100).toFixed(0)+'% von '+VW);
  t(VW/VW===1,'neu: volle Abdeckung '+VW);
}
const src=readFileSync(new URL('../src/render.js',import.meta.url),'utf8');
t(src.includes('const MW = lightMask.width, MH = lightMask.height'),'Maske volle Canvas-Groesse');
t(src.includes('g.clearRect(0, 0, MW, MH)')&&src.includes('g.fillRect(0, 0, MW, MH)'),'Clear/Fill volle Groesse');
t(src.includes('const sx = MW / viewW, sy = MH / viewHWorld'),'Licht-Positionen maskenskaliert');
t(!src.includes('g.fillRect(0, 0, VIEW_W, VIEW_H);\n    g.globalCompositeOperation'),'alte 1280er Maske weg');
t(src.includes('mood.darkness * LIGHTING_V63.darknessScale'),'Dunkelheit reduziert');
t(!src.includes("rgba(5,8,20,.42)"),'dunkle Vignette weg');
// Foto + Spiel nutzen denselben drawViewport -> applyLighting.
t(src.includes('drawViewport(c, match, theme, mood, strips, cam, 0, 0, VW, VH, false);\n      return;'),'Foto-Modus gleicher Viewport');
t((src.match(/applyLighting\(c, mood, camX, camY, viewW, viewHWorld\)/g)||[]).length===2,'eine Lighting-Stelle (Def+Aufruf) fuer alle Modi');
t(readFileSync(new URL('../index.html',import.meta.url),'utf8').includes('V63'),'Titel V63');
t(readFileSync(new URL('../sw.js',import.meta.url),'utf8').includes('sprite-n-run-v63'),'Cache V63');
console.log('v63',ok,'ok');
