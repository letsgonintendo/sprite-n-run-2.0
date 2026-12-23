// V21: 3D-Pixel-Art-Aequivalent, Voxel-Raster, Palette, keine Transparenz.
import {readFileSync} from 'node:fs'; import * as m3 from '../src/model3d.js';
let n=0;const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1);}n++;};
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const src=readFileSync(new URL('../src/model3d.js',import.meta.url),'utf8');
ok(index.includes('V31')&&sw.includes('sprite-n-run-v31'),'V21+Cache');
ok(m3.VOXEL_GRID>0&&src.includes('palQ')&&src.includes('feine Pastell-Stufen'),'Voxel+Palette+Nearest');
ok(m3.MODEL3D_DEFS.eduard.hair==='#e83a17','Eduard rote Haare');
for(const id of m3.MODEL3D_IDS)for(const anim of ['idle','run','quick','heavyUp','shield','win']){
 const d=m3.buildCharacter(id,{anim,phase:.5},1.2);
 ok(d.length>6000&&d.every(Number.isFinite),id+' '+anim);
 let colOk=true;
 for(let i=0;i<d.length;i+=9){
  for(let k=0;k<3;k++){const v=d[i+6+k]*11;if(Math.abs(v-Math.round(v))>1e-4)colOk=false;}}
 ok(m3.blockStats().sizes.every(x=>x===1||x===2),id+' Block-Raster');ok(colOk,id+' Palette');
}
console.log(`V21: ${n} ok`);
