// Realismus-Abstufung (Leon 2026-12-29): fern photoreal,
// Mitte semi-real, nah cartoon; Tiefe durch Parallax.
import assert from 'node:assert'; import fs from 'node:fs';
import { REALISM_LAYERS, realismPalette, PHOTO_BG_KINDS, photoTileWidth, bgComposition } from '../src/art.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(REALISM_LAYERS.length>=4,'mind. 4 Tiefen-Ebenen');
for(let i=1;i<REALISM_LAYERS.length;i++){
  ok(REALISM_LAYERS[i].realism<REALISM_LAYERS[i-1].realism,'Realismus nimmt zur Kamera ab '+i);
  ok(REALISM_LAYERS[i].parMul>REALISM_LAYERS[i-1].parMul,'Parallax steigt zur Kamera '+i);
}
ok(REALISM_LAYERS[0].realism===1&&REALISM_LAYERS[0].blur>0,'fern Foto + Luftperspektive');
ok(REALISM_LAYERS[0].id==='far-photo'&&REALISM_LAYERS[1].id==='photo-sky','Foto+Himmel ganz hinten');
ok(REALISM_LAYERS.some(l=>l.id==='old-scene-far')&&REALISM_LAYERS.some(l=>l.id==='old-scene-near'),'alte Elemente zwischen Realismus und Spiel');
for(const v of [{w:852,h:393},{w:393,h:852},{w:1280,h:720}]){
 const c=bgComposition(v,900);
 ok(c.groundRatio>0.52&&c.groundRatio<0.62,'Hintergrundboden Bildmitte '+v.w+'x'+v.h+' '+c.groundRatio);
 ok(c.oldLayers===4&&c.photoBack&&c.skyPhoto&&c.opaque,'Komposition Foto/Sky/alt/deckend');
 ok(c.period>200&&c.scale>=0.44&&c.scale<=0.72,'Szene skaliert ohne Cut');
}
for(const k of PHOTO_BG_KINDS){
  const p=realismPalette(k);
  ok(p.mid&&p.mid2&&p.near&&p.acc&&p.shape,'Palette+Form: '+k);
}
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
for(const s of ['drawOldSceneLayers','drawBackgroundGroundPlane','farPhoto',
  'saturate(0.82)','drawBgLife','nur Nebel darf leicht verdecken',
  'alte Elemente deckend, nie transparent','Sternenhimmel, Polarlichter'])
  ok(art.includes(s),'Layer-Code: '+s);
ok(!art.includes('drawMidSemiLayer')&&!art.includes('drawNearCartoonLayer'),'generische Ersatz-Layer entfernt');
const bd=art.slice(art.indexOf('export function drawBackdrop'));
ok(bd.indexOf('drawPhotoTiles')<bd.indexOf('drawSky(ctx'),'Foto ganz hinten vor Himmel');
ok(bd.indexOf('drawSky(ctx')<bd.indexOf('drawOldSceneLayers(ctx'),'Himmel vor alten Elementen');
ok(bd.indexOf('drawOldSceneLayers(ctx')<bd.indexOf('drawPhotoWeather(ctx'),'Wetter vor alter Szene');
// Regression Leon 2026-12-29 15:59: farPhoto-Canvas hat kein
// naturalWidth -> tileW war NaN -> Endlosschleife, START tot.
ok(photoTileWidth({width:960,height:540},540)===960,'Canvas-Foto Kachelbreite endlich');
ok(photoTileWidth({naturalWidth:1600,naturalHeight:900},450)===800,'Image-Foto Kachelbreite');
ok(photoTileWidth({},450)===0&&photoTileWidth(null,450)===0,'kaputtes Bild -> 0 statt NaN');
ok(art.includes('maxTiles'),'Kachel-Schleife hat harte Obergrenze');
console.log('realism-layers:',n,'checks ok');
