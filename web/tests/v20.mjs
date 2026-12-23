// V20: alle 16 im Leon-Verfahren, Eduard rote Haare, keine transparenten Stellen.
import { readFileSync } from 'node:fs';
import * as m3 from '../src/model3d.js';
let n=0; const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1);}n++;};
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const src=readFileSync(new URL('../src/model3d.js',import.meta.url),'utf8');
ok(index.includes('V20')&&sw.includes("'sprite-n-run-v20'"),'V20 + Cache');
ok(m3.MODEL3D_OPAQUE===true&&src.includes('gl.disable(gl.BLEND)'),'opak, Blend aus bei alpha=1');
ok(m3.MODEL3D_DEFS.eduard.hair==='#c23b22','Eduard rote Haare');
ok(m3.MODEL3D_IDS.length===16,'16 Charaktere');
for(const id of m3.MODEL3D_IDS){
  for(const anim of ['idle','run','jump','fall','crouch','quick','quickUp','quickDown','quickBack','heavy','heavyUp','heavyDown','shield','dodge','hit','ko','win','climb','swim']){
    const d=m3.buildCharacter(id,{anim,phase:.5},1.2);
    ok(d.length>9000&&d.every(Number.isFinite),`${id} ${anim} Geometrie`);
    // Farben opak im Bereich, keine NaN/Transparenz-Werte in Geometrie
    let colOk=true; for(let i=6;i<d.length;i+=9){for(let k=0;k<3;k++){const v=d[i+k]; if(v<0||v>1)colOk=false;}}
    ok(colOk,`${id} ${anim} Farben opak`);
  }
  const tris=m3.MODEL3D_TRIANGLES(id);
  ok(tris>1500&&tris<4200,`${id} Dreiecke ${tris}`);
}
// Animation flüssig: Phase-Schritte klein
let prev=m3.poseFor({anim:'quick',phase:0}).torsoYaw,maxStep=0;
for(let ph=.02;ph<=1;ph+=.02){const y=m3.poseFor({anim:'quick',phase:ph}).torsoYaw;maxStep=Math.max(maxStep,Math.abs(y-prev));prev=y;}
ok(maxStep<.25,'Quick flüssig, kein Frame-Sprung');
console.log(`V20: ${n} ok`);
