// V32: Realistische Proportionen wie Mensch, Koerperteile gepixelt, nicht realistisch.
import {readFileSync,existsSync} from 'node:fs';import {inflateSync} from 'node:zlib';import * as m3 from '../src/model3d.js';
let n=0;const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1);}n++;};
const rd=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
ok(rd('index.html').includes('V32')&&rd('sw.js').includes('sprite-n-run-v32'),'V32+Cache');
ok(m3.MODEL3D_STYLE==='human-anime-pixel-v32'&&m3.MODEL3D_RENDER_DIR==='assets/portraits-v32','Menschlich-gepixelt V32');
ok(m3.BLOCK_UNIT===0.028&&m3.BLOCK_HALF===0.014,'Pixel-Zellen gehalten');
ok(m3.MODEL3D_OPAQUE===true,'opak, keine Transparenz');
const src=rd('src/model3d.js');
for(const kw of ['Realistische Proportionen wie ein echter Mensch','gepixelt','runde weiche Formen','keine harten','HUMAN_ANATOMY','Pixel-Zellen','ordentliche Schattierung','Mori sitzend'])
  ok(src.includes(kw),'V32 '+kw);
ok(m3.HUMAN_ANATOMY.headHeights>=6.5&&m3.HUMAN_ANATOMY.legShare>=.45&&m3.HUMAN_ANATOMY.legShare<=.52&&m3.HUMAN_ANATOMY.roundForms&&m3.HUMAN_ANATOMY.pixelCells,'menschliche Anatomie Werte');
ok(m3.FACE_DEFS.ninja.mood==='evil'&&m3.FACE_DEFS.ritter.mood==='hero'&&m3.FACE_DEFS.detektiv.mood==='plain'&&m3.FACE_DEFS.mori.mood==='tired','Anime-Charakter bleibt');
ok(m3.MODEL3D_DEFS.eduard.hair==='#e83a17','Eduard rote Haare');
function alphaAudit(file){const buf=readFileSync(new URL('../'+file,import.meta.url));
  const W=buf.readUInt32BE(16),H=buf.readUInt32BE(20);let off=8;const idat=[];
  while(off<buf.length){const len=buf.readUInt32BE(off),type=buf.toString('ascii',off+4,off+8);
    if(type==='IDAT')idat.push(buf.subarray(off+8,off+8+len));off+=12+len;}
  const raw=inflateSync(Buffer.concat(idat));let semi=0,opaque=0,sat=0,cnt=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const o=y*(1+W*4)+1+x*4,a=raw[o+3];
    if(a===255){opaque++;const r=raw[o]/255,g=raw[o+1]/255,b=raw[o+2]/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b);sat+=mx?(mx-mn)/mx:0;cnt++;}
    else if(a!==0)semi++;}
  return {semi,opaque,sat:cnt?sat/cnt:0};}
for(const id of m3.MODEL3D_IDS){
  ok(existsSync(new URL(`../assets/portraits-v32/${id}.png`,import.meta.url)),id+' Render');
  const aa=alphaAudit(`assets/portraits-v32/${id}.png`);
  ok(aa.semi===0&&aa.opaque>1000,id+' keine teiltransparenten Pixel');
  ok(aa.sat>0.18,id+' lebendige Farben '+aa.sat.toFixed(2));
  for(const anim of ['idle','run','jump','quick','heavy','win','ko']){
    const g=m3.buildCharacter(id,{anim,phase:.5,form:2},1.2),st=m3.blockStats();
    ok(g.every(Number.isFinite)&&st.blocks>8000,id+' '+anim+' Pixel-Zellen '+st.blocks);
    ok(st.sizes.every(s=>s===1||s===2),id+' nur Einheit/Halbblock');
    ok(g.length/27<21000,id+' Dreiecke '+Math.round(g.length/27));
    // Rund statt eckig: kaum achsenparallele Flat-Normalen
    let axis=0,tot=0;for(let i=0;i<g.length;i+=9){tot++;const nx=Math.abs(g[i+3]),ny=Math.abs(g[i+4]),nz=Math.abs(g[i+5]);
      if(nx>.99||ny>.99||nz>.99)axis++;}
    ok(axis/tot<.38,id+' runde Formen, Achsen-Normalen '+(axis/tot).toFixed(2));
  }
}
for(let f=1;f<=3;f++)ok(existsSync(new URL(`../assets/portraits-v32/eduard-form${f}.png`,import.meta.url)),'Eduard Form '+f);
ok(rd('src/main.js').includes('assets/portraits-v32/')&&rd('src/render.js').includes('assets/portraits-v32/'),'alle Sprites = Render der Figur V32');
ok(rd('tools/gen-v32-renders.mjs').includes('keine Plattform')&&rd('tools/gen-v32-renders.mjs').includes('gepixelt'),'Render gepixelt, keine Plattform');
// Menschliche Proportionen messen: Fuesse am Boden, Gesamthoehe plausibel
for(const id of m3.MODEL3D_IDS){const g=m3.buildCharacter(id,{anim:'idle'},0);
  let mny=1e9,mxy=-1e9;for(let i=0;i<g.length;i+=9){mny=Math.min(mny,g[i+1]);mxy=Math.max(mxy,g[i+1]);}
  ok(mny>-.12&&mny<.12,id+' Fuesse am Boden '+mny.toFixed(2));
  ok(mxy-mny>1.7&&mxy-mny<2.85,id+' menschliche Hoehe '+(mxy-mny).toFixed(2));}
console.log(`V32: ${n} ok`);
