import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, MOVE, FIGHT, FASTFALL_SPEC,
  fastfallReady, airQuickActive, animStateFor, gaitLeg,
  wholeBodyTurnState, paperTurnVisual, startPaperTurn,
  playerBodyBox } from '../src/basic.js';
import { ASSET_VERSION, GAIT_LEG_LAYERS, gaitLegLayersFor,
  TURN_SPEC, turnFrameFor, CHAR_FRAME_BOX, modelBoxFor }
  from '../src/art.js';
const idle={left:false,right:false,up:false,down:false,jump:false,
 jumpPressed:false,quick:false,quickPressed:false,special:false,
 specialPressed:false,attack:false,attackPressed:false,shield:false,
 shieldPressed:false,grab:false,grabPressed:false,sprintPressed:false};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
function setup(){const s=makeState('2p',{enemyCount:0});
 for(let i=0;i<40;i++)step(s,[idle,idle],DT);
 const p=s.players[0]; p.x=400;p.face=1;p.vx=p.vy=0;
 s.players[1].x=1100;s.sprite.active=false;return{s,p};}
ok(ASSET_VERSION==='online-197','Version online-197');
ok(FASTFALL_SPEC.quickDelayFrames===4&&
 Math.abs(FASTFALL_SPEC.quickDelaySeconds-4/60)<1e-12,
 'Fastfall-Fenster exakt 4 Frames bei 60 Hz');
ok(FASTFALL_SPEC.quickVerticalSlowFactor===0.92&&
 MOVE.fastFallFactor===3.5,'minimal x0,92, Fastfall 3,5x');
// Normal: kein Fastfall im Aufstieg, ab Hoehepunkt immer
{
 const {s,p}=setup();p.y-=300;p.grounded=false;p.vy=-500;
 step(s,[{...idle,down:true},idle],DT);
 ok(!p.fastFalling&&!fastfallReady(p),'Aufstieg: kein Fastfall');
 step(s,[idle,idle],DT);p.vy=0;
 ok(fastfallReady(p),'Hoehepunkt: bereit');
 step(s,[{...idle,down:true},idle],DT);
 ok(p.fastFalling&&p.vy>0,'Hoehepunkt: Fastfall');
}
// Luft-Quick: minimal langsamer, erst nach 4 Frames Fastfall
// auch vor Hoehepunkt, Angriff laeuft waehrend Fastfall weiter
{
 const {s,p}=setup();p.y-=340;p.grounded=false;p.vy=-600;
 step(s,[{...idle,quick:true,quickPressed:true},idle],DT);
 const expected=(-600+MOVE.gravity*DT)*0.92;
 ok(p.attackKind==='jab'&&p.attackStartedAirborne&&
  airQuickActive(p),'Luft-Neutral-Quick aktiv');
 ok(Math.abs(p.vy-expected)<0.01,
  'Sprung nur minimal verlangsamt vy='+p.vy);
 step(s,[{...idle,down:true},idle],DT);
 ok(!p.fastFalling,'nicht sofort nach Knopfdruck fastfallen');
 for(let i=0;i<7;i++)step(s,[idle,idle],DT);
 ok(p.vy<0&&fastfallReady(p),
  'nach 4 Frames vor Hoehepunkt bereit, vy='+p.vy);
 step(s,[{...idle,down:true},idle],DT);
 ok(p.fastFalling&&p.attackT>0&&p.attackKind==='jab',
  'Fastfall waehrend Angriff weiterlaeuft');
 ok(p.vy>40&&p.vy<MOVE.maxFall,'Fastfall startet runter');
}
// Jede Luft-Quick-Richtung: Fenster + Landung cancelt ohne Stun
for(const [name,extra] of [['neutral',{}],['seite',{right:true}],
    ['oben',{up:true}],['unten',{down:true}],
    ['diagonal-unten',{right:true,down:true}]]){
 const {s,p}=setup();p.y-=340;p.grounded=false;p.vy=-520;
 step(s,[{...idle,...extra,quick:true,quickPressed:true},idle],DT);
 ok(p.attackStartedAirborne&&p.attackT>0,'Luft-Quick '+name+' '+p.attackKind);
 for(let i=0;i<8;i++)step(s,[idle,idle],DT);
 ok(p.vy<0&&fastfallReady(p),'Fenster vor Apex '+name);
 step(s,[{...idle,down:true},idle],DT);
 ok(p.fastFalling&&p.attackT>0,'Fastfall+Angriff '+name);
 // Landung: Angriff sofort weg, Landeanimation, kein Stun
 p.y+=260;p.vy=900;
 for(let i=0;i<30&&!p.grounded;i++)step(s,[idle,idle],DT);
 ok(p.grounded&&p.attackT===0&&p.recoveryT===0&&
  p.attackCd===0&&p.landingLag===0,
  'Landung cancelt ohne Stun '+name);
 ok(p.landPulse>0.05&&animStateFor(p)==='land',
  'Landeanimation '+name+' state='+animStateFor(p));
 step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
 ok(!p.grounded,'sofort wieder Kontrolle/Sprung '+name);
}
// Boden-Quick wird nicht durch Landungs-Cancel geloescht
{
 const {s,p}=setup();
 step(s,[{...idle,quick:true,quickPressed:true},idle],DT);
 ok(p.grounded&&p.attackT>0&&!p.attackStartedAirborne,
  'Boden-Quick bleibt');
}
// Neutral Quick bleibt 2,5x schneller
ok(Math.abs(FIGHT.attacks.jab.time-0.78/2.5)<1e-9&&
 Math.abs(FIGHT.attacks.uppercut.time-0.42/2.5)<1e-9,
 'Neutral Quick 2,5x unveraendert');
// Beine: gleiche Animation, halber Zyklus versetzt,
// vorne Aussenseite, hinten Innenseite/Tiefenordnung
for(const state of ['run','sprint']){
 const l=gaitLegLayersFor('leon',state,0,1);
 ok(l.frontLeg.surface==='outside'&&l.frontLeg.layer==='background'&&
  l.rearLeg.surface==='inside'&&l.rearLeg.layer==='foreground',
  state+' Aussen/Innen');
 ok(Math.abs(((l.rearLeg.phase-l.frontLeg.phase+1)%1)-0.5)<1e-9,
  state+' halber Zyklus versetzt');
 ok(l.depthOrder.indexOf('frontLegOutside')<
  l.depthOrder.indexOf('torso')&&
  l.depthOrder.indexOf('rearLegInside')>
  l.depthOrder.indexOf('torso')&&
  l.rearLeg.depth>l.frontLeg.depth,
  state+' hinteres Innenbein vor vorderem Aussenbein');
}
ok(GAIT_LEG_LAYERS.sameAnimation&&
 GAIT_LEG_LAYERS.phaseOffset===0.5,'gleiche Bein-Animation');
const gf=gaitLeg(Math.PI/2,1,0),gr=gaitLeg(Math.PI/2,-1,0);
ok(gf.surface==='outside'&&gr.depth>gf.depth&&
 gr.surface==='inside'&&gr.phaseOffset===Math.PI,
 'gaitLeg vorne aussen, hinten innen davor +PI');
// Umdrehen: gemeinsamer Achse/Paper, Armwechsel an Kante,
// richtiger Arm vorne in beiden Richtungen, diagonal
{
 const a=wholeBodyTurnState(0.25,1,-1),b=wholeBodyTurnState(0.75,1,-1);
 ok(a.frontArm==='grabArm'&&b.frontArm==='cannonArm'&&
  a.axis==='shared-y'&&b.mirroredOtherHalf&&
  b.armDiagonalToLegs,'rechts->links Armwechsel');
 const c=wholeBodyTurnState(0.25,-1,1),d=wholeBodyTurnState(0.75,-1,1);
 ok(c.frontArm==='cannonArm'&&d.frontArm==='grabArm',
  'links->rechts Armwechsel');
 ok(TURN_SPEC.frontArmRight==='grabArm'&&
  TURN_SPEC.frontArmLeft==='cannonArm'&&
  TURN_SPEC.generated===false,'Dreh-Spec ehrlich');
 ok(turnFrameFor('leon','run',0.25,1)===102&&
  turnFrameFor('leon','run',0.75,-1)===103&&
  turnFrameFor('leon','idle',0.75,-1)===101,'Drehframes');
 for(const f of [100,101,102,103])
  ok(CHAR_FRAME_BOX.leon[f][0]>30&&
   CHAR_FRAME_BOX.leon[f][3]===4.5,'Hitbox Drehframe '+f);
 const {p}=setup();p.charId='leon';p.face=-1;
 startPaperTurn(p,1,-1);p.turnT=0.04;
 const v=paperTurnVisual(p);
 ok(v.sideFace===-1&&v.frontArm==='cannonArm','Paper-Turn Arm');
 const box=playerBodyBox(p),model=modelBoxFor('leon','idle',101);
 ok(box.w<=model.w&&box.w>0,'Hurtbox folgt Dreh-Sprite');
}
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
ok(html.includes('ab dem Höhepunkt')&&html.includes('4 Frames')&&
 html.includes('kein Stun'),'Hilfe Fastfall/Landung');
console.log('online191-fastfall-gait-turn',n,'ok');
