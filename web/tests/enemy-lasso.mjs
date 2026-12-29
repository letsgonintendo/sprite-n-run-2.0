// Gegner-Lasso + Standards AUS (Leon 30.12.)
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, clampPortalPairCount,
  findEnemyLassoTarget, enemyHpForLevel } from '../src/basic.js';
import { stateChecksum } from '../src/online.js';
const idle={left:false,right:false,up:false,down:false,jump:false,
 jumpPressed:false,quick:false,quickPressed:false,special:false,
 specialPressed:false,attack:false,attackPressed:false,shield:false,
 shieldPressed:false,grab:false,grabPressed:false,sprintPressed:false};
const grab={...idle,grab:true,grabPressed:true};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
// Standards AUS
{
 const s=makeState('2p',{map:'Grasland'});
 ok(s.enemyCount===0&&s.enemies.length===0,'Gegner Standard AUS');
 ok(s.portalPairCount===0&&s.portals.length===0,'Portale Standard AUS');
 ok(clampPortalPairCount()===0,'Portal-Default 0');
 const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
 ok(menus.includes('enemyCount:0')&&menus.includes('portalPairCount:0'),
   'Menue-Standards AUS');
 ok(menus.includes('portalsEnemiesOffMigrated'),'Migration alte Standards');
 // eigene Einstellung bleibt
 const s2=makeState('2p',{map:'Grasland',enemyCount:6,portalPairCount:3});
 ok(s2.enemies.length===6&&s2.portals.length===3,'eigene Einstellung respektiert');
}
function setup(level){
 const s=makeState('2p',{map:'Grasland',enemyCount:6,enemyLevel:level});
 for(let i=0;i<40;i++)step(s,[idle,idle],DT);
 const [p,foe]=s.players; p.x=400; p.face=1; foe.x=1500; foe.y=p.y;
 s.sprite.active=false;
 const e=s.enemies.find(x=>x.type!=='portal')||s.enemies[0];
 e.x=p.x+220; e.y=p.y+p.h-e.h; e.vx=0; e.vy=0; e.state='walk';
 e.hitInvuln=0; e.stunT=0;
 for(const o of s.enemies) if(o!==e){o.x=2500;o.y=100;}
 return {s,p,foe,e};
}
async function grabEnemy(s,p){
 step(s,[grab,idle],DT);
 for(let i=0;i<120&&!(p.holding&&p.whipPullT<=0);i++)
   step(s,[idle,idle],DT);
}
// HP1: Grab-Schlag toetet (1 Treffer)
{
 const {s,p,e}=setup(4);
 ok(enemyHpForLevel(4)===1&&e.hp===1,'HP1 Stufe4');
 ok(findEnemyLassoTarget(s,p,'stand'),'Gegner in Lasso-Reichweite');
 await grabEnemy(s,p);
 ok(p.holding&&p.holdingEnemy>=0&&e.heldBy===p.id,'Gegner eingewickelt');
 ok(s.moveSoundQueue.includes('whipcrack'),'Whip-Sound');
 step(s,[grab,idle],DT);
 ok(e.state==='dead'&&!p.holding,'Grab-Schlag = 1 Treffer = tot HP1');
}
// HP2: Schlag ueberlebt, Wurf toetet (je 1 Treffer)
{
 const {s,p,e}=setup(6);
 ok(e.hp===2&&e.maxHp===2,'HP2 Stufe6');
 await grabEnemy(s,p);
 step(s,[grab,idle],DT);
 ok(e.state!=='dead'&&e.hp===1&&p.holding,'Schlag 1 Treffer, ueberlebt');
 for(let i=0;i<40;i++)step(s,[idle,idle],DT);
 step(s,[{...idle,right:true},idle],DT);
 ok(e.state==='dead'&&!p.holding,'Wurf 1 Treffer = tot HP2');
}
// HP3: Wurf allein ueberlebt
{
 const {s,p,e}=setup(9);
 ok(e.hp===3,'HP3 Stufe9');
 await grabEnemy(s,p);
 step(s,[{...idle,right:true},idle],DT);
 ok(e.state!=='dead'&&e.hp===2&&!p.holding&&e.heldBy<0,
   'Wurf 1 Treffer, HP3 ueberlebt hp='+e.hp);
 ok(Math.abs(e.vx)>100,'Wurf-Animation/Flug vx='+e.vx);
}
// Checksum enthaelt Gegner-Grab
{
 const {s,p,e}=setup(4); const a=stateChecksum(s);
 e.heldBy=p.id; p.holdingEnemy=0;
 ok(stateChecksum(s)!==a,'Checksum Gegner-Lasso');
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
 ok(html.includes('Grab-Schlag und Wurf zählen je genau 1 Treffer'),
   'Hilfe Gegner-Lasso');
 ok(html.includes('Standard: aus'),'Hilfe Standards aus');
}
console.log('enemy-lasso',n,'ok');
