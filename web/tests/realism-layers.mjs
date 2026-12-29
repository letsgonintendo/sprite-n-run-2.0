// Realismus-Abstufung (Leon 2026-12-29): fern photoreal,
// Mitte semi-real, nah cartoon; Tiefe durch Parallax.
import assert from 'node:assert'; import fs from 'node:fs';
import { REALISM_LAYERS, realismPalette, PHOTO_BG_KINDS, photoTileWidth } from '../src/art.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(REALISM_LAYERS.length>=4,'mind. 4 Tiefen-Ebenen');
for(let i=1;i<REALISM_LAYERS.length;i++){
  ok(REALISM_LAYERS[i].realism<REALISM_LAYERS[i-1].realism,'Realismus nimmt zur Kamera ab '+i);
  ok(REALISM_LAYERS[i].parMul>REALISM_LAYERS[i-1].parMul,'Parallax steigt zur Kamera '+i);
}
ok(REALISM_LAYERS[0].realism===1&&REALISM_LAYERS[0].blur>0,'fern Foto + Luftperspektive');
const near=REALISM_LAYERS.find(l=>l.id==='near-cartoon');
ok(near&&near.maxH<=52,'nah cartoon verdeckt Gameplay nicht (maxH)');
for(const k of PHOTO_BG_KINDS){
  const p=realismPalette(k);
  ok(p.mid&&p.mid2&&p.near&&p.acc&&p.shape,'Palette+Form: '+k);
}
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
for(const s of ['drawMidSemiLayer','drawNearCartoonLayer','farPhoto',
  'saturate(0.82)','pars[2]','pars[3] + 0.18','nur Nebel darf verdecken'])
  ok(art.includes(s),'Layer-Code: '+s);
ok(art.indexOf('drawMidSemiLayer(ctx, decoKind')>
   art.indexOf('drawPhotoTiles(ctx, farPhoto'),'Mitte vor Foto, nah davor');
ok(art.indexOf('drawNearCartoonLayer(ctx, decoKind')>
   art.indexOf('drawMidSemiLayer(ctx, decoKind'),'nah vor Mitte');
// Regression Leon 2026-12-29 15:59: farPhoto-Canvas hat kein
// naturalWidth -> tileW war NaN -> Endlosschleife, START tot.
ok(photoTileWidth({width:960,height:540},540)===960,'Canvas-Foto Kachelbreite endlich');
ok(photoTileWidth({naturalWidth:1600,naturalHeight:900},450)===800,'Image-Foto Kachelbreite');
ok(photoTileWidth({},450)===0&&photoTileWidth(null,450)===0,'kaputtes Bild -> 0 statt NaN');
ok(art.includes('maxTiles'),'Kachel-Schleife hat harte Obergrenze');
console.log('realism-layers:',n,'checks ok');
