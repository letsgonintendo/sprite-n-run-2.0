// V25: viel mehr Detail, lebendig statt blass, Mitte-rechts ignoriert.
import {readFileSync,existsSync} from 'node:fs';import * as m3 from '../src/model3d.js';
let n=0;const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1);}n++;};
const rd=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
ok(rd('index.html').includes('V32')&&rd('sw.js').includes('sprite-n-run-v32'),'V25+Cache');
ok(m3.MODEL3D_STYLE==='human-anime-pixel-v32'&&m3.MODEL3D_RENDER_DIR==='assets/portraits-v32','Stil V25');
ok(m3.BLOCK_UNIT<=0.04&&m3.BLOCK_HALF===m3.BLOCK_UNIT/2,'feinere Bloecke/Halbblock');
ok(m3.MODEL3D_OPAQUE===true,'opak, keine Transparenz');
const sat=h=>{const v=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);return Math.max(...v)-Math.min(...v);};
ok(m3.MODEL3D_DEFS.eduard.hair==='#e83a17'&&sat(m3.MODEL3D_DEFS.eduard.hair)>.7,'Eduard satt rote Haare');
for(const id of m3.MODEL3D_IDS){
  const d=m3.MODEL3D_DEFS[id];
  ok(sat(d.accent)>.55&&sat(d.accent2)>.45,id+' satte Akzente '+d.accent+'/'+d.accent2);
  ok(existsSync(new URL(`../assets/portraits-v32/${id}.png`,import.meta.url)),id+' Render der Figur');
  for(const anim of ['idle','run','jump','crouch','quick','quickUp','heavy','heavyDown','shield','dodge','win','ko']){
    const g=m3.buildCharacter(id,{anim,phase:.5,form:2},1.2),st=m3.blockStats();
    ok(g.length>3000&&g.every(Number.isFinite),id+' '+anim);
    ok(st.blocks>4500,id+' viel Detail Bloecke '+st.blocks);
    ok(st.sizes.every(s=>s===1||s===2),id+' nur Einheit/Halbblock');
    ok(g.length/27<21000,id+' Dreiecke im Budget '+Math.round(g.length/27));
  }
}
for(let f=1;f<=3;f++)ok(existsSync(new URL(`../assets/portraits-v32/eduard-form${f}.png`,import.meta.url)),'Eduard Form '+f);
ok(rd('src/main.js').includes('assets/portraits-v32/')&&rd('src/render.js').includes('assets/portraits-v32/'),'alle Sprites = Render der Figur');
ok(rd('src/model3d.js').includes('1.28')&&rd('src/model3d.js').includes('rim'),'Saettigung+Rim-Light im Shader');
console.log(`V25: ${n} ok`);
