// Hoch+Schnell (Leon 2026-12-29): kleine Energiekugel gerade
// nach oben werfen, faellt runter, Kontakt/Boden explodiert -10%.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, ATTACK_SPEC, DAMAGE_SPEC,
  attackKindFor, quickKindFor, specialKindFor, attackHitboxes,
  upEnergyPose } from '../src/basic.js';
const idle={left:false,right:false,up:false,down:false,jump:false,jumpPressed:false,
 quick:false,quickPressed:false,special:false,specialPressed:false,
 attack:false,attackPressed:false,shield:false,shieldPressed:false,sprintPressed:false};
const upQuick={...idle,up:true,quick:true,quickPressed:true,attack:true,attackPressed:true};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const ground=s=>{for(let i=0;i<40;i++)step(s,[idle,idle],DT);};
const run=(s,inp,k,foeInp=idle)=>{for(let i=0;i<k;i++)step(s,[inp,foeInp],DT);};

ok(ATTACK_SPEC.upEnergyR===12 && DAMAGE_SPEC.upenergy===10,
 'kleine Kugel, exakt 10 % Schaden');
{
 const s=makeState('2p',{enemyCount:0}),p=s.players[0]; ground(s);
 p.x=720; s.players[1].x=1500; s.players[1].y=p.y;
 ok(attackKindFor({up:true},p)==='upenergy','Boden hoch+Schnell = Energiekugel');
 const y0=p.y, vy0=p.vy; step(s,[upQuick,idle],DT);
 ok(p.attackKind==='upenergy' && !p.grenadeForm && p.y===y0 && p.vy===vy0,
  'Character normal, bewegt sich nicht nach oben, keine Granate');
 ok(attackHitboxes(p).length===0,'keine Nahkampf-Hitbox, Kugel ist Hitbox');
 const pr=s.projectiles.find(q=>q.kind==='upenergy');
 ok(pr && pr.vx===0 && pr.vy<0 && upEnergyPose(pr).r===pr.r,
  'Kugel gerade hoch, sichtbar = Hitbox');
 const x0=pr.x; let minY=pr.y, sawBoom=0;
 for(let i=0;i<180;i++){step(s,[idle,idle],DT);
   if(s.projectiles[0]) minY=Math.min(minY,s.projectiles[0].y);
   sawBoom=Math.max(sawBoom,s.explosions.length);}
 ok(pr.x===x0 && minY<pr.y-100,'steigt und faellt auf gleicher X-Linie');
 ok(s.projectiles.length===0 && sawBoom>=1,'explodiert auf dem Boden');
 ok((s.moveSoundQueue?.filter(k=>k==='upenergy').length||0)>=1,'Wurf-Sound');
 ok((s.moveSoundQueue?.filter(k=>k==='explosion').length||0)>=1,'Explosions-Sound');
}
{
 const s=makeState('2p',{enemyCount:0}),p=s.players[0]; ground(s);
 p.x=620;p.y-=220;p.grounded=false;p.vy=260;s.players[1].x=1500;
 ok(quickKindFor({up:true},p)==='upenergy','Luft hoch+Schnell = Energiekugel');
 ok(specialKindFor({up:true},p)==='screw','Hoch+Spezial bleibt Schraube/Fussball');
 const vy0=p.vy; step(s,[upQuick,idle],DT);
 ok(p.vy>vy0 && p.vy<vy0+20,'Luft: kein Aufwaerts-Impuls durch Wurf');
}
{
 const s=makeState('2p',{enemyCount:0}),p=s.players[0],foe=s.players[1]; ground(s);
 p.x=720;p.face=1;foe.x=p.x+10;foe.y=p.y-110;foe.vx=0;foe.vy=0;
 step(s,[upQuick,idle],DT); let sawBoom=0;
 for(let i=0;i<60;i++){step(s,[idle,idle],DT);sawBoom=Math.max(sawBoom,s.explosions.length);}
 ok(foe.percent===140 && sawBoom>=1,'Gegnerkontakt explodiert -10 %');
}
{
 const s=makeState('2p',{enemyCount:0}),p=s.players[0],foe=s.players[1]; ground(s);
 p.x=720;foe.x=900;foe.y=p.y;
 const shield={...idle,shield:true,shieldPressed:true};
 step(s,[idle,shield],DT); run(s,idle,30,{...idle,shield:true});
 foe.x=p.x+10;foe.y=p.y-96;foe.grounded=true;foe.vy=0;
 step(s,[upQuick,{...idle,shield:true}],DT); run(s,idle,60,{...idle,shield:true});
 ok(foe.percent===150 && foe.shieldHp<100,
  'Schild blockt Explosion, Schildschaden statt Prozent');
}
{
 const s=makeState('2p',{enemyCount:0}),p=s.players[0],foe=s.players[1]; ground(s);
 p.x=720;foe.x=p.x+10;foe.y=p.y-110;foe.dodgeT=1;foe.dodgeKind='air';
 step(s,[upQuick,idle],DT); run(s,idle,60);
 ok(foe.percent===150,'Dodge: kein Prozent durch Energiekugel');
}
{
 const s=makeState('2p',{enemyCount:1}),p=s.players[0]; ground(s);
 p.x=720;s.players[1].x=1500;
 const e=s.enemies[0]; e.x=p.x+10;e.y=p.y-100;e.state='walk';e.vx=0;e.vy=0;
 step(s,[upQuick,idle],DT); run(s,idle,60);
 ok(e.state==='dead','Feindkontakt toetet + Explosion');
}
{
 // Leon: durch Plattformen hoch/runter, Block/Boden explodiert.
 const mk=(x,y,vy)=>{const s=makeState('2p',{enemyCount:0});ground(s);
   s.players[0].x=120;s.players[1].x=1500;
   const pr={kind:'upenergy',owner:0,x,y,prevX:x,prevY:y,vx:0,vy,r:12,life:2.2,percentDamage:10};
   s.projectiles.push(pr);return[s,pr];};
 // Plattform tx10-14, ty11 (y=528): von unten hoch hindurch
 let[s,pr]=mk(600,580,-760);let crossed=false;
 for(let i=0;i<60;i++){step(s,[idle,idle],DT);
   if(s.projectiles.includes(pr)&&pr.y+pr.r<528)crossed=true;}
 ok(crossed,'Kugel fliegt nach oben durch Plattform');
 // von oben runter hindurch (keine Explosion auf Plattform)
 [s,pr]=mk(600,470,300);crossed=false;let boomOnPlat=false;
 for(let i=0;i<60;i++){step(s,[idle,idle],DT);
   if(s.projectiles.includes(pr)&&pr.y-pr.r>528+48)crossed=true;
   if(!crossed&&s.explosions.length)boomOnPlat=true;}
 ok(crossed&&!boomOnPlat,'Kugel faellt durch Plattform, keine Explosion darauf');
 // solider Block tx17, ty8 (y=384): Explosion
 [s,pr]=mk(17*48+24,340,300);
 for(let i=0;i<60;i++)step(s,[idle,idle],DT);
 ok(!s.projectiles.includes(pr),'Kugel explodiert an solidem Block');
 // Boden ty14 (y=672): Explosion
 [s,pr]=mk(720,620,300);
 for(let i=0;i<60;i++)step(s,[idle,idle],DT);
 ok(!s.projectiles.includes(pr),'Kugel explodiert auf Boden');
}
{
 const root=new URL('../',import.meta.url).pathname;
 const basic=fs.readFileSync(root+'src/basic.js','utf8');
 const html=fs.readFileSync(root+'index.html','utf8');
 ok(basic.includes('Die andere Cyborg-Hand wirft die Energiekugel') &&
    basic.includes("upenergy:[520,1180"),'Wurf-Arm + Sound verdrahtet');
 ok(!basic.includes('grenadeForm') && html.includes('Energiekugel') &&
    html.includes('−10 %'),'keine Granatenform, Hilfe erklaert Kugel');
}
console.log(`up-energy tests ${n} ok`);
