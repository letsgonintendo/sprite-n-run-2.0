import {buildCharacter,MODEL3D_IDS,MODEL3D_DEFS,MODEL3D_STYLE,MODEL3D_RENDER_DIR,VOXEL_GRID} from '../src/model3d.js';
import {existsSync,readFileSync} from 'node:fs';let ok=0;const t=(c,m)=>{if(!c)throw new Error(m);ok++};
t(MODEL3D_STYLE.includes('v37'),'style');t(MODEL3D_RENDER_DIR.endsWith('v37'),'renderdir');t(VOXEL_GRID<=.01,'kleine Voxel');
for(const id of MODEL3D_IDS){t(MODEL3D_DEFS[id].build[0]<.95,id+' duenn');t(existsSync(new URL(`../assets/portraits-v37/${id}.png`,import.meta.url)),id+' render');
 for(const a of ['idle','run','jump','quick','heavy','win']){const d=buildCharacter(id,{anim:a,phase:.5},.4);t(d.length/27>5000,id+a);t([...d].every(Number.isFinite),id+a+' finite');}}
t(MODEL3D_DEFS.eduard.hair==='#e83a17','Eduard rote Haare');
for(let f=1;f<=3;f++)t(existsSync(new URL(`../assets/portraits-v37/eduard-form${f}.png`,import.meta.url)),'form'+f);
const idle=buildCharacter('leon'),run=buildCharacter('leon',{anim:'run'},.4);t(idle.some((v,i)=>Math.abs(v-run[i])>.01),'Rig bewegt sich');
t(readFileSync(new URL('../index.html',import.meta.url),'utf8').includes('V37'),'title');
t(readFileSync(new URL('../sw.js',import.meta.url),'utf8').includes('sprite-n-run-v37'),'cache');
console.log('v37',ok,'ok');
