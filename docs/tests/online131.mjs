import assert from 'node:assert';import fs from 'node:fs';
import {makeState,step,botInput,hudElementBox,wonderHudLayout,foeFor,attackHitboxes} from '../src/basic.js';
import {modelBoxFor,handAnchorFor} from '../src/art.js';
import {stateChecksum,speakingLevelDecision} from '../src/online.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++;};
// Voice floor simulation online-165 logic
{let floor=null,loud=0;for(let i=0;i<3000;i++){const lvl=0.08;const pre=speakingLevelDecision(lvl,floor??0);
 if(floor===null)floor=Math.min(lvl,0.02);else if(!pre.speaking)floor=Math.min(0.05,Math.max(0.002,floor*0.98+lvl*0.02));
 if(speakingLevelDecision(lvl,floor).speaking)loud++;}
 ok(loud>2700,'Dauersprechen Gate bleibt offen '+loud);}
// Bot charge gate: held cleared
{const s=makeState('cpu',{enemyCount:0,portalPairCount:0,seed:5});s.botLevels=[10,10];
 for(let i=0;i<60;i++)step(s,[{},{}],1/120);
 const bot=s.players[0];bot.charging=true;bot._botCharge=0;bot._botLastPressT=s.t;
 const inp=botInput(s,1/120,0);
 ok(!inp.specialPressed,'Gate schluckt Press');
 ok(!inp.special,'Held special geloescht kein Charge-Hang');}
// HUD clamp 4P small
{for(const b of wonderHudLayout(320,568,'4p'))ok(b.x>=0&&b.x+b.w<=320,'Badge im Viewport '+JSON.stringify(b));
 const b=hudElementBox({x:160,y:284,w:160,h:284},{badge:{x:2,y:98,scale:2,opacity:1}},'badge',3,'4p');
 ok(b.x>=160&&b.x+b.w<=320&&b.y+b.h<=568,'Custom HUD geklemmt');}
// foeFor leader
{const s=makeState('4p',{enemyCount:0,seed:1});const p=s.players[0];p.x=500;
 s.players[1].x=560;s.players[1].sprites=0;s.players[1].percent=150;
 s.players[2].x=900;s.players[2].sprites=4;s.players[2].percent=40;
 s.players[3].x=1200;s.players[3].sprites=0;
 ok(foeFor(s,p).id===2,'Bot jagt Fuehrenden');}
// checksum blind spots
{const s=makeState('cpu',{seed:1});const a=stateChecksum(s);s.players[0].reconnectT=1;
 ok(stateChecksum(s)!==a,'Checksum reconnectT');}
// transport queue retention strings
{const on=fs.readFileSync(new URL('../src/online.js',import.meta.url),'utf8');
 ok(on.includes('Batch nicht verwerfen'),'MQTT Queue retain');
 ok(on.includes('letzte Nachricht vor Idle'),'CF Queue retain');
 const wk=fs.readFileSync(new URL('../../server/cloudflare/src/worker.js',import.meta.url),'utf8');
 ok(wk.includes('stale Same-Role ersetzen'),'Worker replace stale');
 ok(wk.includes('RATE_PER_SEC = 120'),'Worker rate burst');}
console.log('online131',n,'ok');

// Charge-Deadlock wrongWay Stufe10 speichert
{const s=makeState('cpu',{enemyCount:0,portalPairCount:0,seed:5});s.botLevels=[10,10];
 for(let i=0;i<60;i++)step(s,[{},{}],1/120);
 const bot=s.players[0],foe=s.players[1];bot.x=600;bot.face=1;foe.x=300;foe.y=bot.y;
 bot.charging=true;bot._botCharge=0;bot._botLastPressT=-9;
 const inp=botInput(s,1/120,0);ok(inp.shieldPressed,'Charge wrongWay speichert kein Deadlock');}
// Waffen-Spitze im Sprite
{const s=makeState('cpu',{seed:1});const p=s.players[0];p.charId='leon';p.attackKind='ftilt';p.attackT=0.1;p.face=1;
 const hb=attackHitboxes(p);const cap=modelBoxFor('leon','ftilt').w/2+2;
 if(hb.length)ok(hb[0].tipX<=p.x+p.w/2+cap+0.01,'Tip im Sprite '+hb[0].tipX);}
ok(handAnchorFor('roboter').dy===-62.3,'Lasso-Anker Roboter neu gemessen');
ok(handAnchorFor('wikingerin',69).dy===-65.7,'Lasso-Anker Wikingerin Phase 69');
console.log('online131-extra ok');
