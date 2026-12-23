// V30: Anime Pixel Art Style statt Realismus.
import {readFileSync,existsSync} from 'node:fs';import {inflateSync} from 'node:zlib';import * as m3 from '../src/model3d.js';
let n=0;const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1);}n++;};
const rd=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
ok(rd('index.html').includes('V30')&&rd('sw.js').includes('sprite-n-run-v30'),'V30+Cache');
ok(m3.MODEL3D_STYLE==='anime-pixel-art-v30'&&m3.MODEL3D_RENDER_DIR==='assets/portraits-v30','Anime-Stil V30');
ok(m3.BLOCK_UNIT===0.028&&m3.BLOCK_HALF===0.014,'kleine Bloecke gehalten');
ok(m3.MODEL3D_OPAQUE===true,'opak, keine Transparenz');
const src=rd('src/model3d.js');
for(const kw of ['Anime Pixel Art','grosse Anime-Augen','Anime-Lichtpunkte','Wimpernlinie','spitze Anime-Haare','Ahoge','Cel-Shading','Cel-Baender','klare dunkle Outline','grobe Pixel-Palette','8 Stufen','satte lebendige Anime-Farben','winzige Anime-Nase','kleiner Anime-Mund','groesserer Anime-Kopf'])
  ok(src.includes(kw),'V30 '+kw);
ok(!src.includes("MODEL3D_STYLE='realismus"),'Realismus vergessen');
ok(m3.FACE_DEFS.ninja.mood==='evil'&&m3.FACE_DEFS.piratin.mood==='evil'&&m3.FACE_DEFS.ritter.mood==='hero'&&m3.FACE_DEFS.leon.mood==='hero'&&m3.FACE_DEFS.detektiv.mood==='plain'&&m3.FACE_DEFS.mori.mood==='tired','Charakter boese/heldenhaft/unscheinbar bleibt');
ok(m3.MODEL3D_DEFS.eduard.hair==='#e83a17','Eduard rote Haare');
function alphaAudit(file){const buf=readFileSync(new URL('../'+file,import.meta.url));
  const W=buf.readUInt32BE(16),H=buf.readUInt32BE(20);let off=8;const idat=[];
  while(off<buf.length){const len=buf.readUInt32BE(off),type=buf.toString('ascii',off+4,off+8);
    if(type==='IDAT')idat.push(buf.subarray(off+8,off+8+len));off+=12+len;}
  const raw=inflateSync(Buffer.concat(idat));let semi=0,opaque=0,sat=0,cnt=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const o=y*(1+W*4)+1+x*4,a=raw[o+3];
    if(a===255){opaque++;const r=raw[o]/255,g=raw[o+1]/255,b=raw[o+2]/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b);sat+=mx? (mx-mn)/mx:0;cnt++;}
    else if(a!==0)semi++;}
  return {semi,opaque,sat:cnt?sat/cnt:0};}
for(const id of m3.MODEL3D_IDS){
  ok(existsSync(new URL(`../assets/portraits-v30/${id}.png`,import.meta.url)),id+' Anime-Render');
  const aa=alphaAudit(`assets/portraits-v30/${id}.png`);
  ok(aa.semi===0&&aa.opaque>1000,id+' keine teiltransparenten Pixel');
  ok(aa.sat>0.25,id+' lebendige Farben Saettigung '+aa.sat.toFixed(2));
  for(const anim of ['idle','run','jump','quick','heavy','win','ko']){
    const g=m3.buildCharacter(id,{anim,phase:.5,form:2},1.2),st=m3.blockStats();
    ok(g.every(Number.isFinite)&&st.blocks>12000,id+' '+anim+' Detail/Bloecke '+st.blocks);
    ok(st.sizes.every(s=>s===1||s===2),id+' nur Einheit/Halbblock');
    ok(g.length/27<9500,id+' Dreiecke '+Math.round(g.length/27));
  }
}
for(let f=1;f<=3;f++)ok(existsSync(new URL(`../assets/portraits-v30/eduard-form${f}.png`,import.meta.url)),'Eduard Form '+f);
ok(rd('src/main.js').includes('assets/portraits-v30/')&&rd('src/render.js').includes('assets/portraits-v30/'),'alle Sprites = Anime-Render der Figur');
ok(Object.keys(m3.ANIME_DESIGNS).length===16&&m3.MODEL3D_IDS.every(id=>m3.ANIME_DESIGNS[id].length>20),'jedes eigene coole Anime-Design');
ok(rd('tools/gen-v30-renders.mjs').includes('Outline-Pass'),'Render Outline-Pass');
console.log(`V30: ${n} ok`);
