// V26: Gesichter aller 16 mit sehr viel Detail neu.
import {readFileSync,existsSync} from 'node:fs';import * as m3 from '../src/model3d.js';
let n=0;const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1);}n++;};
const rd=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
ok(rd('index.html').includes('V32')&&rd('sw.js').includes('sprite-n-run-v32'),'V26+Cache');
ok(m3.MODEL3D_STYLE==='human-anime-pixel-v32'&&m3.MODEL3D_RENDER_DIR==='assets/portraits-v32','Stil V26');
ok(m3.MODEL3D_OPAQUE===true,'opak');
ok(m3.MODEL3D_DEFS.eduard.hair==='#e83a17','Eduard rote Haare');
const src=rd('src/model3d.js');
for(const kw of ['FACE_DEFS','Iris','Pupille','Wimpern','Brauen','Nasenloecher','Lippen','Wangenknochen','Kinnspalte','Ohrlaeppchen','Schnurrbart','Sommersprossen','Haaransatz'])
  ok(src.includes(kw),'Gesichtsdetail '+kw);
const irises=new Set(),mouths=new Set(),brows=new Set();
for(const id of m3.MODEL3D_IDS){
  const fd=m3.FACE_DEFS[id];ok(fd,id+' FACE_DEF');
  ok(fd.iris&&fd.brow&&fd.mouth&&fd.cheek,id+' individuelle Zuege');
  irises.add(fd.iris);mouths.add(fd.mouth);brows.add(fd.brow);
  ok(existsSync(new URL(`../assets/portraits-v32/${id}.png`,import.meta.url)),id+' Render');
  for(const anim of ['idle','run','jump','crouch','quick','heavy','shield','dodge','win','ko']){
    const g=m3.buildCharacter(id,{anim,phase:.5,form:2},1.2),st=m3.blockStats();
    ok(g.length>3000&&g.every(Number.isFinite),id+' '+anim);
    ok(st.blocks>5500,id+' Detail Bloecke '+st.blocks);
    ok(st.sizes.every(s=>s===1||s===2),id+' nur Einheit/Halbblock');
    ok(g.length/27<21000,id+' Dreiecke '+Math.round(g.length/27));
  }
}
ok(irises.size>=10&&mouths.size>=4&&brows.size>=4,'Gesichter individuell verschieden');
for(let f=1;f<=3;f++)ok(existsSync(new URL(`../assets/portraits-v32/eduard-form${f}.png`,import.meta.url)),'Eduard Form '+f);
ok(rd('src/main.js').includes('assets/portraits-v32/')&&rd('src/render.js').includes('assets/portraits-v32/'),'alle Sprites = Render');
console.log(`V26: ${n} ok`);
