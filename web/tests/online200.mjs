import {readFileSync} from 'node:fs';
import {ASSET_VERSION,CHAR_LEON_LEVEL_START,ALL_CHAR_ANIM_SPEC,
 seqForState,turnFrameFor,confirmPose,CHAR_FRAME_BOX} from '../src/art.js';
import {normalizeCustomMap,editorPhysicsZones,EDITOR_PHYSICS_SPEC,
 normalizePhysicsId} from '../src/maps.js';
import {MENU_SOUND_POLICY,menuSoundForScreen} from '../src/music.js';
let n=0;const ok=(c,m)=>{n++;if(!c)throw new Error(m)};
ok(ASSET_VERSION==='online-201','Version');
ok(ALL_CHAR_ANIM_SPEC.characters===19&&ALL_CHAR_ANIM_SPEC.oneBody,'spec');
const ids=Object.keys(CHAR_LEON_LEVEL_START);
ok(ids.length===18,'18 andere');
for(const id of ids){
 const st=CHAR_LEON_LEVEL_START[id];
 const run=seqForState(id,'run'),spr=seqForState(id,'sprint');
 ok(run.length===32&&run.includes(st)&&run.includes(st+1),id+' run gegenphase');
 ok(spr.length===32&&spr.includes(st+2)&&spr.includes(st+3),id+' sprint gegenphase');
 ok(seqForState(id,'uppercut').includes(st+5),id+' uppercut key');
 ok(seqForState(id,'ftilt').includes(st+7),id+' side key');
 ok(seqForState(id,'upswing').includes(st+8),id+' upswing key');
 ok(seqForState(id,'neutralkick').includes(st+9),id+' kick key');
 ok(seqForState(id,'dair').includes(st+10),id+' dair key');
 ok(seqForState(id,'grab').includes(st+11),id+' grab key');
 ok(turnFrameFor(id,'idle',0,1)===st+12&&turnFrameFor(id,'idle',0,-1)===st+13,id+' turn idle');
 ok(turnFrameFor(id,'run',0,1)===st+14&&turnFrameFor(id,'run',0,-1)===st+15,id+' turn run');
 ok(confirmPose(1,id).frame===st+12&&confirmPose(1,id).hold,id+' peace hold');
 ok(CHAR_FRAME_BOX[id].length>=st+16,id+' frame boxen');
 ok(CHAR_FRAME_BOX[id][st][0]>20&&CHAR_FRAME_BOX[id][st][1]>60,id+' hitbox gemessen');
}
// Objekt-Physics echte Spielphysik
ok(EDITOR_PHYSICS_SPEC.version==='online-201','physics spec');
ok(normalizePhysicsId('one-way')==='platform','alias one-way');
ok(normalizePhysicsId('death-hole')==='death','alias death');
ok(normalizePhysicsId('portal-base')==='portal','alias portal');
const map=normalizeCustomMap({name:'T',w:20,h:12,
 elements:[{uid:'e1',type:'block',x:2,y:8,physics:'gravity',
   physicsParams:{gravityScale:2},
   physicsStack:[{id:'friction',params:{frictionScale:0.2}},
     {id:'damage',params:{damage:7}}]}],
 drawings:[{id:'d1',x:5,y:5,w:2,h:1,physics:'bounce',
   physicsParams:{bounce:0.8},points:[{x:0,y:0},{x:2,y:0},{x:2,y:1}]}],
 hitboxes:[{id:'h1',x:8,y:5,w:2,h:2,shape:'rect',physics:'gravity',
   physicsParams:{gravityScale:0.5}}],
 physics:[{x:12,y:5,w:2,h:2,physics:'damage',params:{damage:3}}]});
ok(map.elements[0].uid==='e1','uid bleibt');
ok(map.elements[0].physicsStack.length===2,'stack bleibt');
ok(map.drawings[0].points.length===3,'punkte objekte');
const zones=editorPhysicsZones(map);
ok(zones.some(z=>z.physics==='gravity'&&z.params.gravityScale===2),'gravity zone');
ok(zones.some(z=>z.physics==='friction'&&z.params.frictionScale===0.2),'friction zone');
ok(zones.some(z=>z.physics==='damage'&&z.params.damage===7),'damage stack');
ok(zones.some(z=>z.physics==='bounce'),'bounce zeichnung');
ok(zones.some(z=>z.target==='hitbox'),'hitbox zone');
ok(zones.some(z=>z.target==='tile'),'tile zone');
const basic=readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
for(const t of ['applyEditorPhysics(state, p, input, dt)','editorBounceCount',
 'editorDamageCount','gravityScale - 1','frictionScale'])
 ok(basic.includes(t),'basic '+t);
// Sound-Checks selbst
ok(MENU_SOUND_POLICY.inGameButtonPress===null,'kein button sound spiel');
ok(menuSoundForScreen('main')==='confirm','hauptmenu confirm');
ok(menuSoundForScreen('settings')==='page-fold','andere menues fold');
ok(menuSoundForScreen(null)===null,'spiel still');
ok(MENU_SOUND_POLICY.keyBinding==='bind-triad','keybind dreiton');
ok(MENU_SOUND_POLICY.pageFold.lowpassTo<200,'dumpf');
// Map Editor Checks
const menus=readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
const editor=readFileSync(new URL('../src/editor.js',import.meta.url),'utf8');
ok(menus.includes('Map Editor'),'editor hauptmenu');
for(const t of ['16:9','16:10','4:3','9:16','Math.round'])
 ok(editor.includes(t),'editor preview '+t);
console.log('online200-alle-charaktere-physics',n,'ok');
