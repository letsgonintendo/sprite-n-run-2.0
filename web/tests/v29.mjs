// V29: Kleinere Bloecke, mehr Realismus, Detailgrad gehalten + gesteigert.
import {readFileSync,existsSync} from 'node:fs';import {inflateSync} from 'node:zlib';import * as m3 from '../src/model3d.js';
let n=0;const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1);}n++;};
const rd=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
ok(rd('index.html').includes('V31')&&rd('sw.js').includes('sprite-n-run-v31'),'V29+Cache');
ok(m3.MODEL3D_STYLE==='slim-anime-voxel-v31'&&m3.MODEL3D_RENDER_DIR==='assets/portraits-v31','Stil V29');
ok(m3.BLOCK_UNIT===0.028&&m3.BLOCK_HALF===0.014&&m3.VOXEL_GRID===0.028,'kleinere Bloecke 0,028/0,014 (vorher 0,04/0,02)');
ok(m3.MODEL3D_OPAQUE===true,'opak, keine Transparenz');
const src=rd('src/model3d.js');
for(const kw of ['Mikro-Detail','Iris-Speichen','Lidlinie','Lippenlinie','Haar-Mikrostraehnen','Stoffwebung','Guertelloecher','Stiefelprofil','Fingernaegel','5 Schichten','Mikro-Detail'])
  ok(src.includes(kw),'V29 '+kw);
// Charakter-Gesichter bleiben: boese/heldenhaft/unscheinbar/muede, weniger glossy, Glow
ok(m3.FACE_DEFS.ninja.mood==='evil'&&m3.FACE_DEFS.piratin.mood==='evil'&&m3.FACE_DEFS.ritter.mood==='hero'&&m3.FACE_DEFS.leon.mood==='hero'&&m3.FACE_DEFS.detektiv.mood==='plain'&&m3.FACE_DEFS.mori.mood==='tired','Archetypen bleiben');
ok(!!m3.FACE_DEFS.leon.glow&&!!m3.FACE_DEFS.ninja.glow&&!m3.FACE_DEFS.detektiv.glow,'Iris leuchtet wo passend');
ok(m3.MODEL3D_DEFS.eduard.hair==='#e83a17','Eduard rote Haare');
function alphaAudit(file){ // unsere PNGs: Filter 0 je Zeile
  const buf=readFileSync(new URL('../'+file,import.meta.url));
  const W=buf.readUInt32BE(16),H=buf.readUInt32BE(20);let off=8;const idat=[];
  while(off<buf.length){const len=buf.readUInt32BE(off),type=buf.toString('ascii',off+4,off+8);
    if(type==='IDAT')idat.push(buf.subarray(off+8,off+8+len));off+=12+len;}
  const raw=inflateSync(Buffer.concat(idat));let semi=0,opaque=0;
  for(let y=0;y<H;y++){ok(raw[y*(1+W*4)]===0,'PNG Filter');for(let x=0;x<W;x++){const a=raw[y*(1+W*4)+1+x*4+3];if(a===255)opaque++;else if(a!==0)semi++;}}
  return {semi,opaque};}
for(const id of m3.MODEL3D_IDS){
  ok(existsSync(new URL(`../assets/portraits-v31/${id}.png`,import.meta.url)),id+' Render V29');
  const aa=alphaAudit(`assets/portraits-v31/${id}.png`);
  ok(aa.semi===0&&aa.opaque>1000,id+' keine teiltransparenten Pixel, opak '+aa.opaque);
  for(const anim of ['idle','run','jump','quick','heavy','win','ko']){
    const g=m3.buildCharacter(id,{anim,phase:.5,form:2},1.2),st=m3.blockStats();
    ok(g.every(Number.isFinite)&&st.blocks>10000,id+' '+anim+' Bloecke '+st.blocks+' (V28: 6500-10900)');
    ok(st.sizes.every(s=>s===1||s===2),id+' nur Einheit/Halbblock');
    ok(g.length/27<9500,id+' Dreiecke '+Math.round(g.length/27)+' (Merge haelt Performance)');
    const cols=new Set();for(let i=6;i<g.length;i+=9)cols.add(g[i].toFixed(2)+','+g[i+1].toFixed(2)+','+g[i+2].toFixed(2));
    ok(cols.size>28,id+' Farb-/Schattierungsvielfalt '+cols.size);
  }
}
for(let f=1;f<=3;f++)ok(existsSync(new URL(`../assets/portraits-v31/eduard-form${f}.png`,import.meta.url)),'Eduard Form '+f);
ok(rd('src/main.js').includes('assets/portraits-v31/')&&rd('src/render.js').includes('assets/portraits-v31/'),'alle Sprites = Render der Figur');
console.log(`V29: ${n} ok`);
