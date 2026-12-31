// Hoch+Schnell ersetzt (Leon 22:49): Boden Waffenschwung,
// Luft 145-Grad-Wirbel mit 4 Drehungen a 3,5 %.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, ATTACK_SPEC, DAMAGE_SPEC, FIGHT,
  attackKindFor, quickKindFor, specialKindFor, attackHitboxes,
  playerBodyBox, upSwingPose, upWhirlVisual, moveVisualCue,
  botInput, spinStartFor, updateSpinOrientation,
  rightStickQuickDirection } from '../src/basic.js';
import { stateChecksum } from '../src/online.js';
const idle={left:false,right:false,up:false,down:false,jump:false,
 jumpPressed:false,quick:false,quickPressed:false,special:false,
 specialPressed:false,attack:false,attackPressed:false,shield:false,
 shieldPressed:false,grab:false,grabPressed:false,sprintPressed:false};
const upQuick={...idle,up:true,quick:true,quickPressed:true,
 attack:true,attackPressed:true};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
function setup(){const s=makeState('2p',{enemyCount:0});
 for(let i=0;i<40;i++)step(s,[idle,idle],DT);
 const [p,foe]=s.players;p.x=720;foe.x=1500;foe.y=p.y;
 p.face=1;p.vx=p.vy=0;foe.vx=foe.vy=0;s.sprite.active=false;
 return{s,p,foe};}
ok(DAMAGE_SPEC.upswing===12&&DAMAGE_SPEC.upwhirl===3.5,
 'Boden 12%, Luft exakt 3,5% je Drehung');
ok(ATTACK_SPEC.upWhirlRotations===4&&ATTACK_SPEC.upWhirlZDeg===145,
 '4 Y-Drehungen, 145 Grad Z');
// Boden: erst hoch dann Quick, Ausholen -> ueber Kopf -> Boden
{
 const {s,p,foe}=setup(); foe.x=p.x+58;foe.y=p.y;
 ok(attackKindFor({up:true},p)==='upswing','Boden hoch+Quick = Waffenschwung');
 ok(specialKindFor({up:true},p)==='screw','Hoch+Spezial bleibt Fussball');
 step(s,[upQuick,idle],DT);
 ok(p.attackKind==='upswing'&&upSwingPose(p).phase==='windup',
  'volles Ausholen startet sofort');
 ok(!s.projectiles.some(q=>q.kind==='upenergy'),'keine Energiekugel mehr');
 p.attackT=FIGHT.attacks.upswing.time-
  (FIGHT.attacks.upswing.windup+FIGHT.attacks.upswing.active*0.35);
 const overhead=upSwingPose(p);
 ok(Math.abs(overhead.angleDeg)<=14&&overhead.tip.y<p.y-35,
  'Schwung genau ueber Character angle='+overhead.angleDeg);
 p.attackT=FIGHT.attacks.upswing.time-
  (FIGHT.attacks.upswing.windup+FIGHT.attacks.upswing.active*0.9);
 const slam=upSwingPose(p);
 ok(slam.groundSlam&&Math.abs(slam.tip.y-(p.y+p.h))<8,
  'Waffe schlaegt auf Boden tipY='+slam.tip.y+' ground='+(p.y+p.h));
 const box=attackHitboxes(p)[0];
 ok(box.tipX===slam.tip.x&&box.tipY===slam.tip.y,
  'Hitbox folgt exakt der Waffe bis zur Muendung');
}
{
 const {s,p,foe}=setup(); foe.x=p.x+58;foe.y=p.y;foe.percent=45;
 step(s,[upQuick,idle],DT);
 let hitVy=null;
 for(let i=0;i<70;i++){const before=foe.percent;
  step(s,[idle,idle],DT);
  if(foe.percent<before){hitVy=foe.vy;break;}}
 ok(hitVy!==null&&foe.percent<45,'Bodenschwung trifft');
 ok(Math.abs(hitVy-ATTACK_SPEC.upSwingLaunchVy)<25,
  'automatisch ca. 2 Characterlaengen hoch vy='+hitVy);
 ok(foe.knockFlightT===0,'fester 2-Laengen-Wurf, kein Flammenflug');
 ok(s.moveSoundQueue.includes('upswing'),'Aushol-/Schwung-Sound');
 for(let i=0;i<50;i++)step(s,[idle,idle],DT);
 ok(s.moveSoundQueue.includes('upswingslam'),'Boden-Schlag-Sound');
}
// Schild blockt Bodenschwung
{
 const {s,p,foe}=setup();foe.x=p.x+58;foe.y=p.y;
 foe.shielding=true;foe.shieldAge=1;foe.shieldHp=100;
 step(s,[upQuick,{...idle,shield:true}],DT);
 for(let i=0;i<60;i++)step(s,[idle,{...idle,shield:true}],DT);
 ok(foe.percent===150&&foe.shieldHp<100,'Schild blockt Waffenschwung');
}
// Luft: sofort 145 Grad, keine Zwischenbilder, danach gerade
{
 const {s,p,foe}=setup();p.y-=240;p.grounded=false;p.vy=-420;
 foe.x=p.x;foe.y=p.y;foe.grounded=false;
 ok(quickKindFor({up:true},p)==='upwhirl','Luft hoch+Quick = Wirbel');
 step(s,[upQuick,idle],DT);
 const vis=upWhirlVisual(p);
 ok(p.attackKind==='upwhirl'&&vis.active&&vis.zDeg===180&&vis.vertical,
  'gerade hoch naechster Frame exakt 180 Grad vertikal');
 ok(vis.armsTucked&&vis.legsExtended&&!vis.ballForm&&vis.instant180&&
  vis.vortexAngle===vis.zAngle&&vis.vortexScaleX===vis.scaleX,
  'Bohrer: Arme angelegt, Beine gestreckt, keine Kugel, 180 sofort');
 const box=attackHitboxes(p)[0],body=playerBodyBox(p);
 ok(Math.abs(box.w-body.w)<0.01&&Math.abs(box.h-body.h)<0.01,
  'Hitbox folgt gedrehtem Character-Modell');
 ok(moveVisualCue(p).kind==='upwhirl','Visual-Cue Wirbel');
 // Kontakt je Drehung halten: exakt 4 x 3,5, final Sweetspot
 for(let i=0;i<160&&p.attackT>0;i++){ // +Hitstop je Drehung
   foe.x=p.x;foe.y=p.y;foe.invuln=Math.min(foe.invuln,0.01);
   step(s,[idle,idle],DT);}
 ok(foe.percent===136,'4 Drehungen exakt -14% percent='+foe.percent);
 ok(p.upWhirlHitsDone===4&&p.upWhirlHitMask===15,'alle 4 Drehungen getroffen');
 ok(foe.vx>250,'letzter Sweetspot schleudert weg vx='+foe.vx);
 ok(!upWhirlVisual(p).active&&
  (!upWhirlVisual(p).visualActive||upWhirlVisual(p).inRecovery),
  'danach keine Treffer-Active, Rotation laeuft in Recovery aus');
 ok(s.moveSoundQueue.filter(k=>k==='upwhirl').length>=3,
  'Wirbel-Sounds je Drehung');
 ok(s.moveSoundQueue.includes('upwhirlfinisher'),'Finisher-Sound');
}
// Letzter Hit ohne Sweetspot: nur hochdruecken, nicht schleudern
{
 const {s,p,foe}=setup();p.y-=240;p.grounded=false;p.vy=0;
 step(s,[{...upQuick,right:true},idle],DT);
 p.attackT=FIGHT.attacks.upwhirl.time-0.42;
 p.upWhirlHitMask=0b0111;p.upWhirlHitsDone=3;p.hitDone=true;
 foe.x=p.x+66;foe.y=p.y;foe.grounded=false;foe.vx=foe.vy=0;foe.invuln=0;
 const before=foe.percent;step(s,[idle,idle],DT);
 ok(before-foe.percent===3.5,'letzte Drehung exakt 3,5%');
 ok(foe.vx===0&&foe.vy<=-330,
  'ohne Sweetspot nur nach oben gedrueckt vx='+foe.vx+' vy='+foe.vy);
}
// Input-Reihenfolge Luft egal: Quick -> hoch
{
 const {s,p}=setup();p.y-=240;p.grounded=false;
 step(s,[{...idle,quick:true,quickPressed:true},idle],DT);
 ok(p.attackKind==='jab','erst Quick startet Luft-Spin-Kick');
 step(s,[{...idle,up:true},idle],DT);
 ok(p.attackKind==='upwhirl'&&upWhirlVisual(p).active,
  'dann hoch im Puffer = Wirbel');
}
// Input-Reihenfolge Luft egal: hoch antippen -> Quick
{
 const {s,p}=setup();p.y-=240;p.grounded=false;
 step(s,[{...idle,up:true},idle],DT);
 step(s,[{...idle,quick:true,quickPressed:true},idle],DT);
 ok(p.attackKind==='upwhirl','erst hoch, dann Quick = Wirbel');
}
// Bot nutzt neuen Anti-Air-Move als legitimen Input
{
 const s=makeState('cpu',{enemyCount:0,botLevel:9});
 for(let i=0;i<40;i++)step(s,[idle,idle],DT);
 const bot=s.players[1],foe=s.players[0];
 bot.x=720;bot.face=1;s.sprite.active=false;foe.x=760;foe.y=bot.y-90;foe.grounded=false;
 bot.attackCd=0;bot.attackT=0;bot._botT=0;
 let saw=false;
 for(let i=0;i<30;i++){const inp=botInput(s,DT,1);
   if(inp.up&&inp.quickPressed){saw=true;break;}}
 ok(saw,'Bot waehlt hoch+Quick gegen Gegner oben');
}
// Online-Checksum sieht Wirbelzustand
{
 const {s,p}=setup();const a=stateChecksum(s);
 p.attackKind='upwhirl';p.attackT=0.3;p.upWhirlHitMask=3;
 ok(stateChecksum(s)!==a,'Checksum enthaelt Up-Quick-Zustand');
}
{
 const root=new URL('../',import.meta.url).pathname;
 const basic=fs.readFileSync(root+'src/basic.js','utf8');
 const html=fs.readFileSync(root+'index.html','utf8');
 ok(!basic.includes("kind === 'upenergy'")&&
  basic.includes('ctx.rotate(whirlVis.zAngle)')&&
  basic.includes('Beide Arme gerade am Koerper'),
  'Render: 145-Grad-Drehung + gerade Arme, keine Kugel');
 ok(html.includes('Waffenschwung über Kopf')&&
  html.includes('145°')&&html.includes('3,5 %')&&
  html.includes('Hitbox folgt immer dem Character-Modell'),
  'Hilfe erklaert neue Moves + Hitbox-Regel');
}
console.log(`up-quick tests ${n} ok`);
// Seite Luft = diagonal-hoch-Wirbel, genau horizontal (Leon 30.12.)
{
 const {s,p,foe}=setup(); p.y-=240; p.grounded=false; p.face=1;
 foe.x=p.x+54; foe.y=p.y; foe.grounded=false; foe.invuln=0;
 step(s,[{...idle,right:true,quick:true,quickPressed:true},idle],DT);
 ok(p.attackKind==='sidewhirl','Seite Luft = sidewhirl');
 const vis=upWhirlVisual(p);
 ok(vis.active&&vis.horizontal&&Math.abs(vis.zDeg)===90,
   'genau horizontal z='+vis.zDeg);
 ok(vis.rotations===4&&vis.damagePerRotation===3.5,'4x3,5 wie diagonal hoch');
 ok(vis.bounds.w>vis.bounds.h,'Modell horizontal: breiter als hoch');
 const boxes=attackHitboxes(p);
 ok(boxes.length===1&&Math.abs(boxes[0].w-vis.bounds.w)<0.01,
   'Hitbox = horizontales Modell');
 ok((s.moveSoundQueue||[]).includes('upwhirl')||s.moveSoundKind==='upwhirl',
   'Wirbel-Sound');
 const before=foe.percent;
 for(let i=0;i<70&&foe.percent>=before;i++){foe.x=p.x+50;foe.y=p.y;foe.invuln=0;step(s,[idle,idle],DT);}
 ok(foe.percent<before,'Wirbel trifft pct='+foe.percent);
 // Boden Seite bleibt Ueberkopfhieb
 const g=setup();
 step(g.s,[{...idle,right:true,quick:true,quickPressed:true},idle],DT);
 ok(g.p.attackKind==='ftilt','Boden Seite bleibt Ueberkopfhieb');
 // Diagonal hoch bleibt 145
 const d=setup(); d.p.y-=240; d.p.grounded=false;
 step(d.s,[{...idle,up:true,right:true,quick:true,quickPressed:true},idle],DT);
 ok(d.p.attackKind==='upwhirl'&&Math.abs(upWhirlVisual(d.p).zDeg)===145,
   'diagonal hoch bleibt 145');
 console.log('sidewhirl extra ok');
}

// online-130 Spin-Ausrichtung
{
 const diag=setup();diag.p.y-=240;diag.p.grounded=false;
 step(diag.s,[{...idle,up:true,right:true,quick:true,quickPressed:true},idle],DT);
 ok(diag.p.spinAngleDeg===145&&diag.p.spinSide===1&&upWhirlVisual(diag.p).zDeg===-145,
  'diagonal nur diagonal 145 rechts');
 for(let i=0;i<30;i++)step(diag.s,[{...idle,right:true},idle],DT);
 ok(diag.p.spinAngleDeg===90,'diagonal bis horizontal steuerbar '+diag.p.spinAngleDeg);
 for(let i=0;i<30;i++)step(diag.s,[{...idle,up:true},idle],DT);
 ok(diag.p.spinAngleDeg===180,'horizontal bis vertikal steuerbar');
 for(let i=0;i<30;i++)step(diag.s,[{...idle,left:true},idle],DT);
 ok(diag.p.spinSide===1&&diag.p.spinAngleDeg===180,
  'entgegen gelockter Seite ignoriert');
 const vert=setup();vert.p.y-=240;vert.p.grounded=false;
 step(vert.s,[{...idle,up:true,quick:true,quickPressed:true},idle],DT);
 ok(vert.p.spinAngleDeg===180&&vert.p.spinSide===0,'vertikal Seite offen');
 step(vert.s,[{...idle,left:true},idle],DT);
 ok(vert.p.spinSide===-1,'erste Seitenwahl entscheidet links');
 for(let i=0;i<40;i++)step(vert.s,[{...idle,right:true},idle],DT);
 ok(vert.p.spinSide===-1,'Seite bleibt bis Animationsende');
 const side=setup();side.p.y-=240;side.p.grounded=false;
 step(side.s,[{...idle,left:true,quick:true,quickPressed:true},idle],DT);
 ok(side.p.spinAngleDeg===90&&side.p.spinSide===-1,'Seite horizontal links');
 for(let i=0;i<30;i++)step(side.s,[{...idle,up:true,left:true},idle],DT);
 ok(side.p.spinAngleDeg===145,'Seite bis diagonal steuerbar');
 ok(spinStartFor({up:true},'upwhirl').angleDeg===180&&
  spinStartFor({up:true,left:true},'upwhirl').angleDeg===145,
  'spinStartFor gerade/diagonal');
 const flick=rightStickQuickDirection(.72,-.72,'',.15);
 ok(flick.pressed==='up'&&flick.diagonalSide===1,'rechter Stick diagonal hoch erkannt');
 const straight=rightStickQuickDirection(0,-1,'',.15);
 ok(straight.pressed==='up'&&!straight.diagonalSide,'rechter Stick gerade hoch vertikal');
 const cs=setup();cs.p.y-=240;cs.p.grounded=false;
 step(cs.s,[{...idle,quick:true,quickPressed:true,cstickUp:true,cstickRight:true},idle],DT);
 ok(cs.p.spinAngleDeg===145&&cs.p.spinSide===1,'C-Stick diagonal startet 145');
 const held=setup();held.p.y-=240;held.p.grounded=false;
 step(held.s,[{...idle,up:true,quick:true,quickPressed:true},idle],DT);
 step(held.s,[{...idle,cstickRight:true,cstickHeld:true},idle],DT);
 ok(held.p.spinSide===1&&held.p.spinAngleDeg<180,'C-Stick gehalten steuert Spin');
 const sumA=stateChecksum(held.s);held.p.spinAngleDeg=123;
 ok(stateChecksum(held.s)!==sumA,'Checksum enthaelt Spin-Winkel/Seite');
 console.log('spin-orientation extra ok');
}

// online-130 Spin bis 45 Grad unter horizontal
{
 ok(ATTACK_SPEC.spinDownDiagonalDeg===45&&
  ATTACK_SPEC.spinDownBufferDeg===44,'45 Grad runter, 44 Puffer');
 // Diagonal-unten Quick startet Spin 45 unter horizontal
 const dd=setup();dd.p.y-=240;dd.p.grounded=false;
 step(dd.s,[{...idle,down:true,right:true,quick:true,quickPressed:true},idle],DT);
 ok(dd.p.attackKind==='sidewhirl'&&dd.p.spinAngleDeg===45&&
  dd.p.spinSide===1,'diagonal-unten startet Spin 45 rechts');
 const vis=upWhirlVisual(dd.p);
 ok(vis.diagonalDown&&vis.belowHorizontal&&vis.zDeg===-45&&
  vis.vortexAngle===vis.zAngle,'Modell/Vortex 45 unter horizontal');
 const hb=attackHitboxes(dd.p)[0];
 ok(Math.abs(hb.w-vis.bounds.w)<0.01&&
  Math.abs(hb.h-vis.bounds.h)<0.01,'Hitbox folgt 45-Grad-Modell');
 // Bis vertikal variieren und zurueck bis 45
 dd.p.attackT=0.48;dd.p.y-=300;dd.p.grounded=false;dd.p.vy=0;for(let i=0;i<40;i++)step(dd.s,[{...idle,up:true},idle],DT);
 ok(dd.p.spinAngleDeg===180,'45 bis vertikal variierbar');
 // Reines Runter steuert nicht weiter (Stomp-Pufferzone)
 for(let i=0;i<10;i++)step(dd.s,[{...idle,down:true},idle],DT);
 ok(dd.p.spinAngleDeg===180,'reines Runter = Puffer, kein Steuern');
 ok(!dd.p.fastFalling,'Runter-Steuern loest kein Fastfall aus');
 dd.p.attackT=0.48;dd.p.y-=300;dd.p.grounded=false;dd.p.vy=0;for(let i=0;i<40;i++)step(dd.s,[{...idle,down:true,right:true},idle],DT);
 ok(dd.p.spinAngleDeg===45,'diagonal-unten zurueck auf 45');
 // Entgegen gelockter Seite diagonal-unten ignoriert
 dd.p.attackT=0.48;dd.p.y-=300;dd.p.grounded=false;dd.p.vy=0;for(let i=0;i<20;i++)step(dd.s,[{...idle,up:true,right:true},idle],DT);
 const before=dd.p.spinAngleDeg;
 for(let i=0;i<20;i++)step(dd.s,[{...idle,down:true,left:true},idle],DT);
 ok(dd.p.spinSide===1&&dd.p.spinAngleDeg>=before-0.01,
  'Gegenseite diagonal-unten ignoriert '+dd.p.spinAngleDeg);
 // Gerade runter bleibt Spike-Tritt
 const spike=setup();spike.p.y-=240;spike.p.grounded=false;
 step(spike.s,[{...idle,down:true,quick:true,quickPressed:true},idle],DT);
 ok(spike.p.attackKind==='dair','gerade runter bleibt Spike');
 ok(quickKindFor({down:true,left:true},{grounded:false})==='sidewhirl'&&
  quickKindFor({down:true},{grounded:false})==='dair',
  'quickKindFor diagonal-unten vs gerade runter');
 ok(spinStartFor({down:true,left:true},'sidewhirl').angleDeg===45&&
  spinStartFor({down:true,left:true},'sidewhirl').side===-1,
  'spinStartFor diagonal-unten links');
 // Rechter Stick: diagonal-unten Flick vs gerade runter
 const flickD=rightStickQuickDirection(.72,.72,'',.15);
 ok(flickD.pressed==='down'&&flickD.diagonalDownSide===1,
  'Stick diagonal-unten erkannt');
 const straightD=rightStickQuickDirection(0,1,'',.15);
 ok(straightD.pressed==='down'&&!straightD.diagonalDownSide,
  'Stick gerade runter bleibt Spike-Zone');
 const csd=setup();csd.p.y-=240;csd.p.grounded=false;
 step(csd.s,[{...idle,quick:true,quickPressed:true,
  cstickDown:true,cstickLeft:true},idle],DT);
 ok(csd.p.attackKind==='sidewhirl'&&csd.p.spinAngleDeg===45&&
  csd.p.spinSide===-1,'C-Stick diagonal-unten startet 45 links');
 // Vertikal-Start: erste Wahl diagonal-unten entscheidet Seite
 const vert=setup();vert.p.y-=240;vert.p.grounded=false;
 step(vert.s,[{...idle,up:true,quick:true,quickPressed:true},idle],DT);
 vert.p.attackT=0.48;vert.p.y-=300;vert.p.grounded=false;vert.p.vy=0;for(let i=0;i<40;i++)step(vert.s,[{...idle,down:true,left:true},idle],DT);
 ok(vert.p.spinSide===-1&&vert.p.spinAngleDeg===45,
  'vertikal bis 45 unter horizontal links variierbar');
 console.log('spin-down-45 extra ok');
}
console.log(`up-quick tests ok (${n})`);
