// V23.1: Block-Modellierung, symmetrische Einheits-/Halbbloecke, gemeinsames Raster.
import {readFileSync} from 'node:fs'; import * as m3 from '../src/model3d.js';
let n=0;const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1);}n++;};
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const src=readFileSync(new URL('../src/model3d.js',import.meta.url),'utf8');
ok(index.includes('V23.1')&&sw.includes('sprite-n-run-v23-1'),'V23.1+Cache');
ok(m3.BLOCK_HALF===m3.BLOCK_UNIT/2,'Halbblock = halbe Einheit');
ok(src.includes('Block-Modellierung')&&src.includes('segments('),'Block-Prinzip');
ok(m3.MODEL3D_OPAQUE===true&&m3.MODEL3D_DEFS.eduard.hair==='#c23b22','opak + Eduard rote Haare');
for(const id of m3.MODEL3D_IDS)for(const anim of ['idle','run','jump','crouch','quick','quickUp','heavy','heavyDown','shield','dodge','win','ko']){
 const d=m3.buildCharacter(id,{anim,phase:.5,form:2},1.2);
 const st=m3.blockStats();
 ok(d.length>3000&&d.every(Number.isFinite),id+' '+anim);
 ok(st.blocks>300,id+' Bloecke '+st.blocks);
 ok(st.sizes.every(s=>s===1||s===2),id+' nur Einheit/Halbblock '+st.sizes);
 ok(st.unitBlocks>0&&st.halfBlocks>0,id+' Einheit+Halbblock vorhanden');
 ok(st.unit===m3.BLOCK_UNIT&&st.half===m3.BLOCK_HALF,id+' gemeinsames Raster');
}
console.log(`V23.1: ${n} ok`);
