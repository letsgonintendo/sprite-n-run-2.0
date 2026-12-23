// V24: Stil Mitte rechts, alle Sprites = Render der jeweiligen Figur.
import {readFileSync,existsSync} from 'node:fs';import * as m3 from '../src/model3d.js';
let n=0;const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1);}n++;};
const rd=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
ok(rd('index.html').includes('V32')&&rd('sw.js').includes('sprite-n-run-v32'),'V24+Cache');
ok(m3.MODEL3D_STYLE==='human-anime-pixel-v32'&&m3.MODEL3D_RENDER_DIR==='assets/portraits-v32','Stil lebendig Detail V25');
ok(m3.MODEL3D_OPAQUE===true&&m3.MODEL3D_DEFS.eduard.hair==='#e83a17','opak + Eduard rote Haare');
ok(rd('src/main.js').includes('assets/portraits-v32/'),'Select/Card/Titel/Gewinner Render');
ok(rd('src/render.js').includes('assets/portraits-v32/')&&rd('src/render.js').includes('figureRender'),'Minimap/HUD Render');
for(const id of m3.MODEL3D_IDS){
 ok(existsSync(new URL(`../assets/portraits-v32/${id}.png`,import.meta.url)),id+' Render-Datei');
 for(const anim of ['idle','run','jump','crouch','quick','quickUp','heavy','heavyDown','shield','dodge','win','ko']){
  const d=m3.buildCharacter(id,{anim,phase:.5,form:2},1.2),st=m3.blockStats();
  ok(d.length>3000&&d.every(Number.isFinite),id+' '+anim);
  ok(st.sizes.every(s=>s===1||s===2),id+' nur Einheit/Halbblock');
 }
}
for(let f=1;f<=3;f++)ok(existsSync(new URL(`../assets/portraits-v32/eduard-form${f}.png`,import.meta.url)),'Eduard Form '+f+' Render');
console.log(`V24: ${n} ok`);
