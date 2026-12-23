// V19: echtes 3D statt Sprites, Foto-Modus, Smash-Kamera.
import { readFileSync } from 'node:fs';
import * as m3 from '../src/model3d.js';
let n=0; const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1);}n++;};
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const render=readFileSync(new URL('../src/render.js',import.meta.url),'utf8');
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
ok(index.includes('V19')&&sw.includes("'sprite-n-run-v19'"),'V19 + Cache');
ok(sw.includes('src/model3d.js'),'model3d im SW');
ok(index.includes('id="game3d"')&&index.includes('id="screenPhoto"')&&index.includes('Foto-Modus'),'3D-Canvas + Foto-Modus UI');
ok(render.includes('createModel3DRenderer')&&render.includes('kein Schatten'),'WebGL-Charaktere, kein Schatten');
ok(main.includes('drawPhoto')&&main.includes('photoShot'),'Foto-Modus Logik + Screenshot');
ok(m3.SMASH_CAMERA.yawDeg===28&&m3.SMASH_CAMERA.fovDeg===30,'Smash-Kamera 28 Grad / FOV 30');
ok(m3.MODEL3D_IDS.length===16,'16 Charaktere');
for(const id of m3.MODEL3D_IDS){
  for(const anim of ['idle','run','jump','quick','heavy','heavyUp','shield','dodge','win','crouch']){
    const data=m3.buildCharacter(id,{anim,phase:.5},1.2);
    ok(data.length>9000&&data.every(Number.isFinite),`${id} ${anim} 3D-Geometrie`);
  }
  const tris=m3.MODEL3D_TRIANGLES(id);
  ok(tris>1400&&tris<3200,`${id} Dreiecke ${tris}`);
}
// Pose fluessig: Quick-Phase monoton in Torso-Drehung (Antizipation->Schlag)
let prev=-9,mono=true;
for(let ph=.3;ph<=.55;ph+=.05){const y=m3.poseFor({anim:'quick',phase:ph}).torsoYaw;if(y<prev-.001)mono=false;prev=y;}
ok(mono,'Quick-Animation fluessig/monoton');
console.log(`V19: ${n} ok`);
