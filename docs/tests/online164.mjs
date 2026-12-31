import assert from 'node:assert';
import fs from 'node:fs';
import {seqForState,handAnchorFor,CHAR_IDS} from '../src/art.js';
import {upWhirlVisual} from '../src/basic.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
for(const id of ["detektiv", "rennfahrerin", "cyberpunk"]){
 ok(seqForState(id,'idle').length===16&&[0,3,5,8,11,13].map(i=>seqForState(id,'idle')[i]).join()=='0,1,2,3,4,5',id+' Idle');
 ok(seqForState(id,'duck').length===16&&[0,5,11].map(i=>seqForState(id,'duck')[i]).join()=='72,73,74',id+' Duck');
 ok(seqForState(id,'dodge').length===16&&[0,3,5,8,11,13].map(i=>seqForState(id,'dodge')[i]).join()=='78,79,80,81,82,83',id+' Dodge 16 Schritte');
 ok(seqForState(id,'shield').length===16&&[0,5,11].map(i=>seqForState(id,'shield')[i]).join()=='75,76,77',id+' Shield');
 ok(seqForState(id,'victory').length===16&&[0,5,11].map(i=>seqForState(id,'victory')[i]).join()=='90,91,92',id+' Victory');
 ok(seqForState(id,'drink').length===16&&[0,5,11].map(i=>seqForState(id,'drink')[i]).join()=='93,94,95',id+' Drink');
}
// Bohrer-Spin: gerade Pose statt Dodge/Ball 78-83, alle 19
for(const id of CHAR_IDS){
 ok(seqForState(id,'upwhirl').every(f=>f===0),id+' Bohrer gerade');
 ok(seqForState(id,'sidewhirl').every(f=>f===0),id+' Bohrer Seite gerade');
}
// Lasso-Anker je Phase, Roboter/Wikingerin neu
ok(handAnchorFor('roboter',68).dy===-74.8,'Roboter Anker Phase 68');
ok(handAnchorFor('wikingerin',66).dx===34.9,'Wikingerin Anker Phase 66');
ok(handAnchorFor('detektiv',69).dx===28.1,'Detektiv Anker Phase 69');
// Whirl Recovery laeuft aus, keine Treffer-Active
{const p={attackKind:'upwhirl',attackT:0,recoveryT:0.13,recoveryTotal:0.26,
  spinAngleDeg:180,spinSide:0,face:1,charId:'detektiv',x:0,y:0,w:36,h:96};
 const v=upWhirlVisual(p);
 ok(!v.active&&v.visualActive&&v.inRecovery,'Whirl Recovery visual');
 ok(v.armsTucked&&v.legsExtended&&!v.ballForm,'Bohrer Pose Flags');
 ok(v.zDeg>0&&v.zDeg<180,'Z laeuft aus '+v.zDeg);
 ok(Math.abs(v.centerY-(96-103.3/2))<0.6,'Rotationszentrum Sprite-Mitte '+v.centerY);}
// Foto alle 19 + Atlas-Retry + Redraw im Code verdrahtet
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
ok(!menus.includes(')%16')&&menus.includes('CHARACTERS.length'),'Foto %19');
ok(menus.includes("screen==='photo'")&&menus.includes("screen==='result'"),'Foto/Winner Redraw onAtlasLoad');
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
ok(art.includes('retry=')&&art.includes('onerror'),'Atlas bad/error Retry');
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
ok(basic.includes('state.enemies'),'Gegner-Preload');
ok(basic.includes('ix * WORLD.w'),'Wrap 3 Kopien');
console.log('online164',n,'ok');
