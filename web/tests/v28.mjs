// V28: Ordentliche Schattierung Gesicht/Koerper, Licht/Schatten, Tiefe.
import {readFileSync,existsSync} from 'node:fs';import * as m3 from '../src/model3d.js';
let n=0;const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1);}n++;};
const rd=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
ok(rd('index.html').includes('V32')&&rd('sw.js').includes('sprite-n-run-v32'),'V28+Cache');
ok(m3.MODEL3D_STYLE==='human-anime-pixel-v32'&&m3.MODEL3D_RENDER_DIR==='assets/portraits-v32','Stil V28');
ok(m3.MODEL3D_OPAQUE===true,'opak, keine Transparenz');
const src=rd('src/model3d.js');
for(const kw of ['Key-Licht','Fill','Rim-Licht','AO','weicher Terminator','kuehler Schatten','Haarschatten Stirn','Kiefer-/Halsschatten','Torso Schattenseite','AO unter Guertel','Falten-Schatten','Achsel-AO'])
  ok(src.includes(kw),'Schattierung '+kw);
// V27 Charakter-Gesichter bleiben
ok(m3.FACE_DEFS.ninja.mood==='evil'&&m3.FACE_DEFS.ritter.mood==='hero'&&m3.FACE_DEFS.detektiv.mood==='plain'&&m3.FACE_DEFS.mori.mood==='tired','Archetypen bleiben');
ok(m3.MODEL3D_DEFS.eduard.hair==='#e83a17','Eduard rote Haare');
for(const id of m3.MODEL3D_IDS){
  ok(existsSync(new URL(`../assets/portraits-v32/${id}.png`,import.meta.url)),id+' Render V28');
  for(const anim of ['idle','run','jump','quick','heavy','win','ko']){
    const g=m3.buildCharacter(id,{anim,phase:.5,form:2},1.2),st=m3.blockStats();
    ok(g.every(Number.isFinite)&&st.blocks>5500,id+' '+anim+' Bloecke '+st.blocks);
    ok(st.sizes.every(s=>s===1||s===2),id+' nur Einheit/Halbblock');
    ok(g.length/27<21000,id+' Dreiecke '+Math.round(g.length/27));
    // Schattierung braucht Farbvielfalt (Licht/Schatten-Abstufungen)
    const cols=new Set();for(let i=6;i<g.length;i+=9)cols.add(g[i].toFixed(2)+','+g[i+1].toFixed(2)+','+g[i+2].toFixed(2));
    ok(cols.size>28,id+' Farb-/Schattierungsvielfalt '+cols.size);
  }
}
for(let f=1;f<=3;f++)ok(existsSync(new URL(`../assets/portraits-v32/eduard-form${f}.png`,import.meta.url)),'Eduard Form '+f);
ok(rd('src/main.js').includes('assets/portraits-v32/')&&rd('src/render.js').includes('assets/portraits-v32/'),'alle Sprites = Render der Figur');
console.log(`V28: ${n} ok`);
