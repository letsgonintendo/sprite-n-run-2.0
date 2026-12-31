// KEY Great Fighting Game: Motion/Input/Bild Einheit,
// Elasticity, Smearing, Realismus-Grenzen, Move Data,
// Whiff/Block Feedback + Punish.
import assert from 'node:assert'; import fs from 'node:fs';
import { FIGHT,MOVE_DATA,moveDataFor,attackPhaseAt,attackPose,
 blockPunishWindow,makeState,step,hurt } from '../src/basic.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const idle={left:false,right:false,up:false,down:false,jump:false,
 jumpPressed:false,quick:false,quickPressed:false,special:false,
 specialPressed:false,shield:false,shieldPressed:false,grab:false,
 grabPressed:false,pound:false,poundPressed:false,sprintPressed:false};
for(const [kind,cfg] of Object.entries(FIGHT.attacks)){
 const d=MOVE_DATA[kind];
 ok(d.startup===cfg.windup&&d.active===cfg.active,kind+' MoveData=Timing');
 ok(d.recovery>0&&d.total===cfg.cooldown,kind+' Recovery/Total');
 ok(d.startupFrames===Math.round(cfg.windup*60),kind+' Startup Frames');
 ok(attackPhaseAt(kind,0)===((kind==='upwhirl'||kind==='sidewhirl'||kind==='jab')?'active':'startup'),kind+' Phase '+(kind==='upwhirl'?'sofort Active (Leon, keine Zwischenbilder)':'Startup'));
 ok(attackPhaseAt(kind,d.startup+d.active/2)==='active',kind+' Phase Active');
 ok(attackPhaseAt(kind,d.startup+d.active+0.01)==='recovery',kind+' Phase Recovery');
 const anti=attackPose({attackKind:kind,attackT:cfg.time-cfg.windup*0.9});
 const key=attackPose({attackKind:kind,attackT:cfg.time-cfg.windup-cfg.active*0.85});
 if(kind!=='upwhirl'&&kind!=='sidewhirl'&&kind!=='jab') ok(anti.elasticY<1&&anti.elasticX>1,kind+' Anticipation Squash');
 ok(key.elasticY>1&&key.elasticX<1&&key.ext===1,kind+' Key Stretch');
 ok(key.elasticY<=1.06&&anti.elasticY>=0.92,kind+' Realismus-Grenze Elasticity');
}
ok(moveDataFor('jab').strength==='light','Jab leicht kommuniziert');
ok(moveDataFor('dair').strength==='heavy','Dair schwer kommuniziert');
ok(moveDataFor('dair').recovery>moveDataFor('jab').recovery,'Schwer laenger offen');
ok(blockPunishWindow('jab3',0.1)>0.12,'Block Jab3 punishable');
ok(blockPunishWindow('jab',0.32)===0,'Block Jab sicher bei ShieldStun');
// Regression Debug-Audit: kind-lose Treffer (Gegner-Kontakt,
// Stomp, Dosen-Kick) duerfen bei Schild nicht crashen.
ok(moveDataFor(undefined)===MOVE_DATA.ftilt&&moveDataFor('')===MOVE_DATA.ftilt,
 'moveDataFor Fallback existiert');
ok(blockPunishWindow(undefined,0.1)>=0&&attackPhaseAt('',0)==='startup',
 'kind-loser Block kein Crash');
{
 const s=makeState('2p',{enemyCount:0}),[,foe]=s.players;
 for(let i=0;i<50;i++)step(s,[idle,idle],1/120);
 foe.shielding=true;foe.shieldAge=1;foe.shieldHp=100;
 const res=hurt(s,{name:'Gegner',isEnemy:true,attackCd:0},foe,1,
   {x:320,y:-300,shieldDamage:10,percentDamage:10});
 ok(res==='blocked'&&foe.percent===150,'Gegner-Kontakt am Schild geblockt statt Crash');
}
// Whiff: leerer Jab erzeugt Feedback + Recovery bleibt
{
 const s=makeState('2p',{enemyCount:0}),[p,foe]=s.players;
 for(let i=0;i<50;i++)step(s,[idle,idle],1/120);
 p.x=300;foe.x=900;foe.y=p.y;
 step(s,[{...idle,quick:true,quickPressed:true},idle],1/120);
 for(let i=0;i<140&&!s.whiffCount;i++)step(s,[idle,idle],1/120);
 ok(s.whiffCount===1&&p.lastMoveOutcome==='whiff','Whiff Feedback');
 ok((s.moveSoundQueue||[]).includes('whiff'),'Whiff Sound');
}
// Block: Feedback, Punish-Fenster, Angreifer offen
{
 const s=makeState('2p',{enemyCount:0}),[p,foe]=s.players;
 for(let i=0;i<50;i++)step(s,[idle,idle],1/120);
 p.x=300;foe.x=390;foe.y=p.y;foe.shielding=true;foe.shieldAge=1;foe.shieldHp=100;
 p.attackKind='jab3';
 const res=hurt(s,p,foe,1,{kind:'jab3',percentDamage:12,shieldDamage:9});
 ok(res==='blocked'&&p.blockedT>0&&foe.blockFxT>0,'Block Feedback');
 ok(s.lastBlockPunishWindow>0.12&&/Punish/.test(s.message),'Block Punish kommuniziert');
}
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
ok(basic.includes('MOVE_DATA ist die einzige'),'MoveData Einheit dokumentiert');
ok(basic.includes("p.whiffT>0?0.55"),'Whiff Smear eigenes Glied');
console.log('key-fighter',n,'ok');
