import {mkdirSync,writeFileSync} from 'node:fs';
import {MODEL3D_IDS} from '../src/model3d.js';
import {render,png} from './gen-v28-renders.mjs';
// Gesichter gross: gross rendern, Kopfbereich (oben Mitte) ausschneiden
const cw=360,ch=360,sheet=new Uint8ClampedArray(cw*4*ch*4*4);
MODEL3D_IDS.forEach((id,i)=>{
  const r=render(id,720,880),ox=(i%4)*cw,oy=Math.floor(i/4)*ch;
  // Kopf liegt oben: x 180..540, y 10..370 im grossen Render (Mori tiefer)
  const sx0=id==='mori'?190:180, sy0=id==='mori'?60:5;
  for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){
    const s=((sy0+y)*720+(sx0+x))*4,d=((oy+y)*cw*4+ox+x)*4;
    sheet.set(r.rgba.subarray(s,s+4),d);}
});
mkdirSync(new URL('../../your_files/star-battle/assets-v28/',import.meta.url),{recursive:true});
writeFileSync(new URL('../../your_files/star-battle/assets-v28/01-gesichter-gross.png',import.meta.url),png(cw*4,ch*4,sheet));
console.log('Gesichter gross fertig');
