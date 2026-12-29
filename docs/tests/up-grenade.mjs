// Hoch+Schnell (Leon 2026-12-29): Character selbst wird
// Kontakt-Granate, Boden+Luft exakt eine Characterlaenge hoch.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, DUMMY, ATTACK_SPEC, DAMAGE_SPEC,
  attackKindFor, quickKindFor, specialKindFor, attackHitboxes,
  grenadePose } from '../src/basic.js';
const idle={left:false,right:false,up:false,down:false,jump:false,jumpPressed:false,
 quick:false,quickPressed:false,special:false,specialPressed:false,
 attack:false,attackPressed:false,shield:false,shieldPressed:false,sprintPressed:false};
const upQuick={...idle,up:true,quick:true,quickPressed:true,attack:true,attackPressed:true};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const ground=s=>{for(let i=0;i<40;i++)step(s,[idle,idle],DT);};
const run=(s,inp,k,foeInp=idle)=>{for(let i=0;i<k;i++)step(s,[inp,foeInp],DT);};

ok(ATTACK_SPEC.grenadeRise===DUMMY.h && DAMAGE_SPEC.upgrenade===12,
 'Aufstieg = Characterlaenge, Quick-Schaden 12 %');
{
 const s=makeState('2p',{enemyCount:0}),p=s.players[0]; ground(s);
 p.x=500; s.players[1].x=1500; s.players[1].y=p.y;
 ok(attackKindFor({up:true},p)==='upgrenade','Boden hoch+Schnell = Granate');
 const y0=p.y; step(s,[upQuick,idle],DT);
 ok(p.grenadeForm && p.attackKind==='upgrenade','Character selbst Granatenform');
 const pose=grenadePose(p), box=attackHitboxes(p)[0];
 ok(box.w===pose.r*2 && box.h===pose.ry*2 && box.x===pose.cx-pose.r && box.y===pose.cy-pose.ry,
  'Hitbox exakt sichtbare Granate');
 let minY=p.y;
 for(let i=0;i<45;i++){step(s,[idle,idle],DT);minY=Math.min(minY,p.y);}
 ok(Math.abs((y0-minY)-DUMMY.h)<0.01,'Boden exakt 1 Laenge hoch: '+(y0-minY));
 ok(!p.grenadeForm && s.explosions.length===0,'Hoehepunkt ohne Kontakt: Character, keine Explosion');
 ok((s.moveSoundQueue?.filter(k=>k==='grenade').length||0)>=1,'Granaten-Startsound');
}
{
 const s=makeState('2p',{enemyCount:0}),p=s.players[0]; ground(s);
 p.x=620;p.y-=220;p.grounded=false;p.vy=260;s.players[1].x=1500;
 ok(quickKindFor({up:true},p)==='upgrenade','Luft hoch+Schnell = Granate');
 ok(specialKindFor({up:true},p)==='screw','Hoch+Spezial bleibt Schraube/Fussball');
 const y0=p.y; step(s,[upQuick,idle],DT);
 let minY=p.y;
 for(let i=0;i<45;i++){step(s,[idle,idle],DT);minY=Math.min(minY,p.y);}
 ok(Math.abs((y0-minY)-DUMMY.h)<0.01,'Luft exakt 1 Laenge hoch: '+(y0-minY));
 ok(!p.grenadeForm,'Luft Hoehepunkt wieder Character');
}
{
 const s=makeState('2p',{enemyCount:0}),p=s.players[0],foe=s.players[1]; ground(s);
 p.x=500;p.face=1;foe.x=p.x+26;foe.y=p.y-78;foe.vx=0;foe.vy=0;
 step(s,[upQuick,idle],DT); let sawBoom=0;
 for(let i=0;i<40;i++){step(s,[idle,idle],DT);sawBoom=Math.max(sawBoom,s.explosions.length);}
 ok(foe.percent===138 && !p.grenadeForm && sawBoom>=1,
  'Kontakt explodiert -12 % und verwandelt zurueck');
 ok((s.moveSoundQueue?.filter(k=>k==='explosion').length||0)>=1,'Explosions-Sound');
}
{
 const s=makeState('2p',{enemyCount:0}),p=s.players[0],foe=s.players[1]; ground(s);
 p.x=500;foe.x=900;foe.y=p.y;
 const shield={...idle,shield:true,shieldPressed:true};
 step(s,[idle,shield],DT); run(s,idle,30,{...idle,shield:true});
 foe.x=p.x+40;foe.y=p.y;foe.grounded=true;
 step(s,[upQuick,{...idle,shield:true}],DT); run(s,idle,40,{...idle,shield:true});
 ok(foe.percent===150 && foe.shieldHp<100 && !p.grenadeForm,
  'Schild blockt Explosion, Schildschaden statt Prozent');
}
{
 const s=makeState('2p',{enemyCount:1}),p=s.players[0]; ground(s);
 p.x=500;s.players[1].x=1500;
 const e=s.enemies[0]; e.x=p.x+10;e.y=p.y-70;e.state='walk';e.vx=0;e.vy=0;
 step(s,[upQuick,idle],DT); run(s,idle,40);
 ok(e.state==='dead' && !p.grenadeForm,'Feindkontakt toetet + Explosion');
}
{
 const root=new URL('../',import.meta.url).pathname;
 const basic=fs.readFileSync(root+'src/basic.js','utf8');
 const html=fs.readFileSync(root+'index.html','utf8');
 ok(basic.includes('Character selbst als Kontakt-Granate') &&
    basic.includes("grenade:[300,900"),'Granatenform + Sound verdrahtet');
 ok(html.includes('Kontakt-Granate') && html.includes('eine Characterlänge'),
  'Hilfe erklaert Kontakt-Granate');
}
console.log(`up-grenade tests ${n} ok`);
