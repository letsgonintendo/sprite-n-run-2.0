// V16.1: Hintergruende weg, Mara dicht, Mori Ganzkoerper, Kampf-Animationen
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
let n=0; const ok=(c,m)=>{assert.ok(c,m);n++;};
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const render=readFileSync(new URL('../src/render.js',import.meta.url),'utf8');
ok(index.includes('V16.1'),'V16.1 Titel');
ok(sw.includes("'sprite-n-run-v16-1'"),'Cache v16-1');
ok(render.includes('V16.1 Kampf-Animationen auch fuer V16'),'Kampf fuer V16 aktiv');
ok(!render.includes('combat && !img._v16'),'Kampf nicht mehr fuer V16 deaktiviert');
ok(render.includes('seatedSprite'),'Mori ohne doppelte Beine');
// PNG Alpha pruefen (IHDR color type 6 = RGBA, IDAT via zlib)
import { inflateSync } from 'node:zlib';
function pngPixels(path){
  const buf=readFileSync(path); let off=8,w=0,h=0; const idat=[];
  while(off<buf.length){const len=buf.readUInt32BE(off),type=buf.toString('ascii',off+4,off+8);
    if(type==='IHDR'){w=buf.readUInt32BE(off+8);h=buf.readUInt32BE(off+12);}
    if(type==='IDAT')idat.push(buf.subarray(off+8,off+8+len));
    off+=12+len;}
  const raw=inflateSync(Buffer.concat(idat)); const stride=w*4+1; const px=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++){const f=raw[y*stride];
    for(let x=0;x<w*4;x++){const a=x>=4?px[y*w*4+x-4]:0,b=y>0?px[(y-1)*w*4+x]:0,c=(x>=4&&y>0)?px[(y-1)*w*4+x-4]:0;
      let v=raw[y*stride+1+x];
      if(f===1)v=(v+a)&255;else if(f===2)v=(v+b)&255;else if(f===3)v=(v+((a+b)>>1))&255;
      else if(f===4){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);
        v=(v+(pa<=pb&&pa<=pc?a:pb<=pc?b:c))&255;}
      px[y*w*4+x]=v;}}
  return {w,h,px};
}
const ids=['leon','mori','eduard','astronaut','ninja','cowboy','waldlaeuferin','piratin','ritter','roboter','magierin','samurai','wikingerin','detektiv','rennfahrerin','cyberpunk'];
for(const id of ids){
  const {w,h,px}=pngPixels(new URL(`../assets/portraits/${id}.png`,import.meta.url));
  ok(w===144&&h===176,`${id} 144x176`);
  ok(px[3]===0&&px[(w-1)*4+3]===0,`${id} Hintergrund transparent (Ecken)`);
  let opaque=0,semi=0; for(let i=3;i<px.length;i+=4){if(px[i]===255)opaque++;else if(px[i]>0)semi++;}
  ok(opaque>2500,`${id} Koerper vorhanden (${opaque})`);
  ok(semi===0,`${id} keine teiltransparenten Pixel`);
}
// Mara: rotes Kleid dicht (viele opake Rot-Pixel)
const mara=pngPixels(new URL('../assets/portraits/piratin.png',import.meta.url));
let red=0; for(let i=0;i<mara.px.length;i+=4){const[r,g,b,a]=[mara.px[i],mara.px[i+1],mara.px[i+2],mara.px[i+3]];
  if(a===255&&r>90&&r>g+30&&r>b+30)red++;}
ok(red>250,`Mara rotes Kleid opak (${red} Rot-Pixel)`);
// Mori Ganzkoerper: Sprite breit (Schreibtisch) und hoch (Beine/Rollen)
const mori=pngPixels(new URL('../assets/sprites-v16/mori.png',import.meta.url));
ok(mori.w>100&&mori.h>140,`Mori Ganzkoerper ${mori.w}x${mori.h}`);
console.log(`\nV16.1: ${n} ok`);
