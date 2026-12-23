// V32 Menschliche Proportionen, Koerperteile gepixelt (runde Formen, Pixel-Zellen), nicht realistisch, keine Plattform: Render (Foto) jeder Figur, Software-Rasterizer mit glatten Normalen.
// Transparent, ohne Hintergrund/Plattform/Schatten.
import {mkdirSync,writeFileSync} from 'node:fs';import {deflateSync} from 'node:zlib';
import {buildCharacter,MODEL3D_IDS} from '../src/model3d.js';
function crc32(buf){let t=crc32.t;if(!t){t=crc32.t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}}let c=0xFFFFFFFF;for(const b of buf)c=t[(c^b)&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function chunk(type,data){const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const td=Buffer.concat([Buffer.from(type),data]);const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(td));return Buffer.concat([len,td,crc]);}
export function png(W,H,rgba){const raw=Buffer.alloc(H*(1+W*4));for(let y=0;y<H;y++){raw[y*(1+W*4)]=0;Buffer.from(rgba.buffer,rgba.byteOffset+y*W*4,W*4).copy(raw,y*(1+W*4)+1);}
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(W,0);ihdr.writeUInt32BE(H,4);ihdr[8]=8;ihdr[9]=6;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);}
export function render(id,W=288,H=352,state={anim:'idle'}){
 const data=buildCharacter(id,state,0), yaw=28*Math.PI/180, pitch=8*Math.PI/180;
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const pts=[];let minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
 for(let i=0;i<data.length;i+=9){let[x,y,z]=[data[i],data[i+1],data[i+2]];
  let x1=x*cy+z*sy,z1=-x*sy+z*cy,y1=y*cp-z1*sp,z2=y*sp+z1*cp;
  pts.push([x1,y1,z2,data[i+3],data[i+4],data[i+5],data[i+6],data[i+7],data[i+8]]);
  minX=Math.min(minX,x1);maxX=Math.max(maxX,x1);minY=Math.min(minY,y1);maxY=Math.max(maxY,y1);}
 const sc=Math.min((W-16)/(maxX-minX),(H-16)/(maxY-minY));
 const ox=W/2-(minX+maxX)/2*sc, oy=H/2+(minY+maxY)/2*sc;
 const rgba=new Uint8ClampedArray(W*H*4), zb=new Float32Array(W*H).fill(-1e9);
 const L=[-.45,.8,.65],ll=Math.hypot(...L);L.forEach((v,i)=>L[i]=v/ll);
 for(let t=0;t<pts.length;t+=3){const a=pts[t],b=pts[t+1],c=pts[t+2];
  const A=[a[0]*sc+ox,-a[1]*sc+oy],B=[b[0]*sc+ox,-b[1]*sc+oy],C=[c[0]*sc+ox,-c[1]*sc+oy];
  const area=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);if(!area)continue;
  // V32 ordentliche Schattierung wie Shader: weicher Terminator, Fill,
  // Rim, AO, lebendige Farben, Pixel-Zellen; Normalen/Farben interpoliert
  const shadePx=(N,base,x,y)=>{
   const nl=Math.hypot(N[0],N[1],N[2])||1, n=N.map(v=>v/nl);
   const ndl=n[0]*L[0]+n[1]*L[1]+n[2]*L[2];
   const wrap=Math.max(0,Math.min(1,(ndl+.55)/1.55));
   const fill=Math.max(0,Math.min(1,(n[0]*.7+n[1]*.25+n[2]*.45)*.5+.5));
   const ao=.72+.28*Math.max(0,Math.min(1,n[1]*.5+.5));
   const shadow=base.map((v,i)=>v*.72+[.32,.36,.62][i]*.28);
   let col=base.map((v,i)=>(shadow[i]+(v*1.12-shadow[i])*wrap)*(.62+.5*wrap));
   col=col.map((v,i)=>v+fill*[.1,.12,.16][i]);
   const rim=Math.pow(1-Math.abs(n[2]),2.8)*.18;
   col=col.map((v,i)=>(v+rim*[.65,.8,1][i])*ao);
   const lum=col[0]*.299+col[1]*.587+col[2]*.114;
   col=col.map(v=>lum+(v-lum)*1.28);
   let h=(Math.floor(x/4)*374761393+Math.floor(y/4)*668265263)>>>0;h=((h^(h>>13))*1274126177)>>>0;
   col=col.map(v=>v*(.94+(h%1000)/1000*.12)); // Pixel-Zellen gepixelt
   col=col.map(v=>Math.round(Math.max(0,Math.min(1,Math.floor(Math.max(0,Math.min(1,v))*24)/24))*255));
   const outline=Math.abs(n[2])<.12;
   if(outline)col=col.map(v=>Math.round(v*.55+24)); // weiche Kontur
   return col;};
  const x0=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0]))),x1=Math.min(W-1,Math.ceil(Math.max(A[0],B[0],C[0])));
  const y0=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1]))),y1=Math.min(H-1,Math.ceil(Math.max(A[1],B[1],C[1])));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const w0=((B[0]-x)*(C[1]-y)-(B[1]-y)*(C[0]-x))/area,w1=((C[0]-x)*(A[1]-y)-(C[1]-y)*(A[0]-x))/area,w2=1-w0-w1;
   if(w0<0||w1<0||w2<0)continue;const z=w0*a[2]+w1*b[2]+w2*c[2],idx=y*W+x;
   if(z<=zb[idx])continue;zb[idx]=z;
   const N=[0,1,2].map(k=>w0*a[3+k]+w1*b[3+k]+w2*c[3+k]);
   const base=[0,1,2].map(k=>w0*a[6+k]+w1*b[6+k]+w2*c[6+k]);
   const col=shadePx(N,base,x,y);
   rgba.set([col[0],col[1],col[2],255],idx*4);}}
 // V30 Outline-Pass: dezente Kontur um die Figur (1px), keine Plattform, Alpha bleibt 0/255
 const src=new Uint8ClampedArray(rgba);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const idx=y*W+x;if(src[idx*4+3])continue;
  let near=false;for(let dy=-1;dy<=1&&!near;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;
   if(nx>=0&&ny>=0&&nx<W&&ny<H&&src[(ny*W+nx)*4+3]){near=true;break;}}
  if(near)rgba.set([52,44,72,255],idx*4);}
 return {rgba,W,H};}
if(import.meta.url===`file://${process.argv[1]}`){
 mkdirSync(new URL('../assets/portraits-v32/',import.meta.url),{recursive:true});
 for(const id of MODEL3D_IDS){const r=render(id);writeFileSync(new URL(`../assets/portraits-v32/${id}.png`,import.meta.url),png(r.W,r.H,r.rgba));console.log(id);}
 for(let f=1;f<=3;f++){const r=render('eduard',288,352,{anim:'idle',form:f});writeFileSync(new URL(`../assets/portraits-v32/eduard-form${f}.png`,import.meta.url),png(r.W,r.H,r.rgba));}
 // Kontaktbogen 4x4, transparent
 const cw=288,ch=352,sheet=new Uint8ClampedArray(cw*4*ch*4*4);
 MODEL3D_IDS.forEach((id,i)=>{const r=render(id,cw,ch),ox=(i%4)*cw,oy=Math.floor(i/4)*ch;
  for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const s=(y*cw+x)*4,d=((oy+y)*cw*4+ox+x)*4;sheet.set(r.rgba.subarray(s,s+4),d);}});
 mkdirSync(new URL('../../your_files/star-battle/assets-v32/',import.meta.url),{recursive:true});
 writeFileSync(new URL('../../your_files/star-battle/assets-v32/02-alle-16-menschlich-gepixelt.png',import.meta.url),png(cw*4,ch*4,sheet));
 // Gesichter gross: Kopf-Ausschnitt oben aus jedem Render, 4x4
 const fw=288,fh=220,faces=new Uint8ClampedArray(fw*4*fh*4*4);
 MODEL3D_IDS.forEach((id,i)=>{const r=render(id,cw,ch),ox=(i%4)*fw,oy=Math.floor(i/4)*fh;
  for(let y=0;y<fh;y++)for(let x=0;x<fw;x++){const s2=(y*cw+x)*4,d=((oy+y)*fw*4+ox+x)*4;faces.set(r.rgba.subarray(s2,s2+4),d);}});
 writeFileSync(new URL('../../your_files/star-battle/assets-v32/01-gesichter-menschlich.png',import.meta.url),png(fw*4,fh*4,faces));
 console.log('Kontaktbogen fertig');}
