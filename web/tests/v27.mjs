// V27: Gesichter mit Charakter, Augen/Mund weniger glossy, Iris darf leuchten.
import {readFileSync,existsSync} from 'node:fs';import * as m3 from '../src/model3d.js';
let n=0;const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1);}n++;};
const rd=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
ok(rd('index.html').includes('V32')&&rd('sw.js').includes('sprite-n-run-v32'),'V27+Cache');
ok(m3.MODEL3D_STYLE==='human-anime-pixel-v32'&&m3.MODEL3D_RENDER_DIR==='assets/portraits-v32','Stil V27');
ok(m3.MODEL3D_OPAQUE===true,'opak, keine Transparenz');
ok(m3.MODEL3D_DEFS.eduard.hair==='#e83a17','Eduard rote Haare');
const src=rd('src/model3d.js');
for(const kw of ['matt statt glossy','Iris-Leuchten','V-Brauen','Augenringe','matte Lippen','Eckzaehne','heroSmile','evilGrin','frown','flat'])
  ok(src.includes(kw),'Charakter-Gesicht '+kw);
ok(!src.includes("lip=C('#c23b4e')")&&!src.includes("C('#e85a6e')"),'kein glossy Pink mehr');
// Archetypen respektvoll: boese / heldenhaft / unscheinbar / muede usw.
const expect={leon:'hero',mori:'tired',eduard:'cocky',astronaut:'hero',ninja:'evil',cowboy:'cocky',
  waldlaeuferin:'calm',piratin:'evil',ritter:'hero',roboter:'plain',magierin:'mystery',
  samurai:'evil',wikingerin:'wild',detektiv:'plain',rennfahrerin:'hero',cyberpunk:'evil'};
const moods=new Set(),mouths=new Set(),brows=new Set();let glow=0,plain=0;
for(const id of m3.MODEL3D_IDS){
  const fd=m3.FACE_DEFS[id];ok(fd,id+' FACE_DEF');
  ok(fd.mood===expect[id],id+' Archetyp '+fd.mood);
  ok(typeof fd.lid==='number'&&fd.lip&&fd.brow&&fd.mouth,id+' lid/lip/brow/mouth');
  moods.add(fd.mood);mouths.add(fd.mouth);brows.add(fd.brow);
  if(fd.glow)glow++; if(fd.mood==='plain'){plain++;ok(!fd.glow||id==='roboter',id+' unscheinbar ohne Gloss');}
  ok(existsSync(new URL(`../assets/portraits-v32/${id}.png`,import.meta.url)),id+' Render V27');
  for(const anim of ['idle','run','jump','crouch','quick','heavy','shield','dodge','win','ko']){
    const g=m3.buildCharacter(id,{anim,phase:.5,form:2},1.2),st=m3.blockStats();
    ok(g.length>3000&&g.every(Number.isFinite),id+' '+anim);
    ok(st.blocks>5500,id+' Detail Bloecke '+st.blocks);
    ok(st.sizes.every(s=>s===1||s===2),id+' nur Einheit/Halbblock');
    ok(g.length/27<21000,id+' Dreiecke '+Math.round(g.length/27));
  }
}
ok(moods.size>=7&&mouths.size>=8&&brows.size>=7,'Gesichter individuell verschieden');
ok(glow>=5&&glow<=8,'Iris leuchtet nur wo passend: '+glow);
ok(plain===2,'unscheinbare Gesichter vorhanden');
for(let f=1;f<=3;f++)ok(existsSync(new URL(`../assets/portraits-v32/eduard-form${f}.png`,import.meta.url)),'Eduard Form '+f);
ok(rd('src/main.js').includes('assets/portraits-v32/')&&rd('src/render.js').includes('assets/portraits-v32/'),'alle Sprites = Render der Figur');
console.log(`V27: ${n} ok`);
