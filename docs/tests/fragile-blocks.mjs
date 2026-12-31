// Zerstoerbare Bloecke (Leon 2026-12-29 15:35): fragile
// Steinmauer/Holzkasten/Map-Material, photorealistisch,
// Risse erkennbar, Partikel + Material-Sound, Todesloch-
// Abdeckung integriert.
import assert from 'node:assert'; import fs from 'node:fs';
import { FRAGILE_BLOCK_KINDS, FRAGILE_BLOCK_MATERIALS,
  FRAGILE_BLOCK_SHARDS, fragileBlockKind, breakBlock,
  makeState, setActiveMap, blockAt, deathHolesForMap }
  from '../src/basic.js';
import { MAPS } from '../src/maps.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(FRAGILE_BLOCK_KINDS.length===16,'16 Foto-Materialien');
ok(new Set(FRAGILE_BLOCK_KINDS).size===16,'Materialien eindeutig');
for(const kind of FRAGILE_BLOCK_KINDS){
  ok(FRAGILE_BLOCK_MATERIALS[kind]?.length>5,kind+' Materialname');
  ok(FRAGILE_BLOCK_SHARDS[kind]?.length===3,kind+' Splitterfarben');
}
for(const map of MAPS){
  const kind=fragileBlockKind(map.theme);
  ok(FRAGILE_BLOCK_KINDS.includes(kind),map.id+' Thema '+kind);
  setActiveMap(map);
  const cov=deathHolesForMap(map).find(h=>h.covered);
  if(cov) ok(blockAt(cov.tx,cov.ty)?.deathCover,
    map.id+' Todesloch-Abdeckung zerstörbar');
}
// Untergrund (Kristallhoehle) nutzt die Kristall-Kachel des
// 4x4-Atlas statt Nacht-Ziegel-Fallback.
ok(fragileBlockKind(MAPS.find(m=>m.id==='underground').theme)==='crystal',
  'Untergrund = Kristall-Kachel');
ok(FRAGILE_BLOCK_MATERIALS.underground?.length>5&&
   FRAGILE_BLOCK_SHARDS.underground?.length===3,
  'Untergrund Material+Splitter');
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
ok(art.includes("assets/blocks/fragile.webp"),'Foto-Atlas geladen');
ok(art.includes('drawFragilePhotoBlock'),'Foto-Block gezeichnet');
ok(art.includes('Risse klar erkennbar'),'Risse fragil erkennbar');
ok(basic.includes('FRAGILE_BLOCK_SHARDS[fx.kind]'),'Material-Partikel');
ok(basic.includes('function playBlockBreak'),'Zerstörungs-Sound');
ok(basic.includes('Holz splittert'),'Holz-Soundvariante');
ok(basic.includes('Stein/Eis/Kristall klirrt'),'Stein/Eis-Soundvariante');
for(const root of ['../assets/blocks/fragile.webp']){
  const p=new URL(root,import.meta.url);
  ok(fs.existsSync(p)&&fs.statSync(p).size>50000,'Atlas-Datei vorhanden');
}
// Zerstörung erzeugt FX mit Material + Sound-Zähler
{
  const s=makeState('2p',{mapId:'grassland',lives:5});
  const cov=s.deathHoles.find(h=>h.covered);
  const b=blockAt(cov.tx,cov.ty);
  const before=s.blockBreakCount||0;
  ok(breakBlock(s,b,s.players[0]),'Abdeckung bricht');
  ok(s.blockBreakCount===before+1,'Sound-Zähler steigt');
  ok(s.blockBreakKind==='meadow','Grasland = Holzkasten');
  ok(s.blockBreakDeathCover===true,'Todesloch-Abdeckung markiert');
  ok(s.blockBreakFx.at(-1)?.kind==='meadow','Partikel-Material gesetzt');
  ok(s.blockBreakFx.at(-1)?.t===0.75,'Partikel-Dauer');
}
console.log('fragile-blocks ok',n);
