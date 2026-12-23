// V22: Voxel-Stil Referenz, ohne Hintergrund/Plattform/Schatten, keine Transparenz.
import {readFileSync} from 'node:fs'; import * as m3 from '../src/model3d.js';
let n=0;const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1);}n++;};
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const src=readFileSync(new URL('../src/model3d.js',import.meta.url),'utf8');
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
ok(index.includes('V22')&&sw.includes('sprite-n-run-v22'),'V22+Cache');
ok(src.includes('Voxel-Ball')&&src.includes('Voxel-Prisma')&&src.includes('Voxel-Kopf'),'Voxel-Primitiven');
ok(src.includes('gl_FragColor=vec4(col,alpha)')&&!src.includes('Palettegl'),'Shader gueltig');
ok(main.includes("bg: 'none'")&&index.includes('Ohne (transparent)'),'Foto ohne Hintergrund');
ok(m3.MODEL3D_OPAQUE===true&&m3.MODEL3D_DEFS.eduard.hair==='#c23b22','opak + Eduard rote Haare');
for(const id of m3.MODEL3D_IDS)for(const anim of ['idle','run','jump','crouch','quick','quickUp','heavy','heavyDown','shield','dodge','win','ko']){
 const d=m3.buildCharacter(id,{anim,phase:.5,form:2},1.2);
 ok(d.length>3000&&d.every(Number.isFinite),id+' '+anim);
 let snapOk=true;for(let i=0;i<d.length;i+=9)for(let k=0;k<3;k++){const v=d[i+k]/m3.VOXEL_GRID;if(Math.abs(v-Math.round(v))>1e-4)snapOk=false;}
 ok(snapOk,id+' Voxel-Raster');
}
console.log(`V22: ${n} ok`);
