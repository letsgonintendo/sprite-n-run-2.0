// Paper-Drehung + Dodge-Weiss + grauer Ball (Leon 22:17)
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, PAPER_TURN_SPEC, paperTurnVisual,
  startPaperTurn, dodgeVisual, footballVisual, moveVisualCue,
  tryGrab, gaitLeg, WHOLE_BODY_TURN, wholeBodyTurnProject,
  wholeBodyTurnState } from '../src/basic.js';
import { LEON_TURN_RIG, leonDepthOrder, leonFrontArm } from '../src/art.js';
import { stateChecksum } from '../src/online.js';
const idle={left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,special:false,
  specialPressed:false,attack:false,attackPressed:false,shield:false,
  shieldPressed:false,grab:false,grabPressed:false,sprintPressed:false};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
function setup(){const s=makeState('2p',{enemyCount:0});
  for(let i=0;i<40;i++)step(s,[idle,idle],DT);
  const p=s.players[0],q=s.players[1];
  p.x=400;q.x=1100;p.face=1;q.face=-1;p.vx=p.vy=q.vx=q.vy=0;
  s.sprite.active=false; return {s,p,q};}
// Laufphase beide Richtungen vorwaerts (kein Moonwalk links)
for(const dir of [1,-1]){
  const {s,p}=setup(); p.face=dir; p.vx=dir*300; p.grounded=true;
  const ph0=p.runPhase||0;
  step(s,[dir>0?{...idle,right:true}:{...idle,left:true},idle],DT);
  ok((p.runPhase||0)>ph0,'Laufphase vorwaerts Richtung '+dir);
  // Pose gespiegelt: Fuss vorne = Blickrichtung
  const g=gaitLeg(Math.PI/2,1,0);
  ok(Math.sign(dir*g.footDx)===dir,'Gang gespiegelt '+dir);
}
ok(basic.includes('Math.abs(p.vx) * dt'),'Phase ueber Strecke');
ok(basic.includes("cx+f*(-16+Math.sin(runPh)*10)"),'Mini-Arm gespiegelt');
// Paper-Turn: nie kantenstaendig, Frame uebersprungen
{
  const {p}=setup(); startPaperTurn(p,1,-1); p.face=-1;
  let min=9, skipped=false, prev=null, jumped=false;
  for(let i=0;i<=120;i++){
    p.turnT=PAPER_TURN_SPEC.seconds*(1-i/120);
    const v=paperTurnVisual(p);
    if(v.active){min=Math.min(min,Math.abs(v.scaleX));
      skipped ||= v.frameSkipped;
      if(prev!==null&&Math.sign(v.scaleX)!==Math.sign(prev)&&
         Math.abs(v.scaleX-prev)>0.3)jumped=true;
      prev=v.scaleX;}
  }
  ok(min>=PAPER_TURN_SPEC.minScale-1e-9,'nie unsichtbar min='+min);
  ok(skipped&&jumped,'Kanten-Frame uebersprungen');
}
// Umdrehen im Spiel startet Paper-Turn + Sound
{
  const {s,p}=setup();
  step(s,[{...idle,left:true},idle],DT);
  ok(p.face===-1&&p.turnT>0,'Drehung gestartet');
  ok(s.moveSoundQueue.includes('paperturn'),'Paper-Sound');
  for(let i=0;i<40;i++)step(s,[{...idle,left:true},idle],DT);
  ok(p.turnT===0,'Drehung endet');
}
// Dodge: leicht transparent + fast weiss, nie Kante
{
  const {p}=setup(); p.dodgeKind='roll'; p.dodgeDir=1;
  let maxWhite=0,minScale=9;
  for(let i=0;i<=48;i++){p.dodgeT=0.48*(1-i/48);
    const v=dodgeVisual(p); if(!v.active)continue;
    maxWhite=Math.max(maxWhite,v.whiteFlash);
    minScale=Math.min(minScale,Math.abs(v.scaleX));
    ok(v.alpha<1&&v.alpha>0.6&&v.transparent,'leicht transparent');}
  ok(maxWhite>=0.9,'fast weiss '+maxWhite);
  ok(minScale>=PAPER_TURN_SPEC.minScale-1e-9,'Dodge nie Kante');
  p.dodgeT=0.2; ok(moveVisualCue(p).kind==='dodge-white','Cue Dodge');
}
// Grauer Ball nur fallend nach Oben-B, nicht Doppelsprung
{
  const {p}=setup(); p.football=true;p.doubleBall=false;
  p.footballApex=false;p.vy=-500;
  ok(!footballVisual(p).inert&&footballVisual(p).fill==='#f97316','steigend orange');
  p.footballApex=true;p.vy=300;
  const v=footballVisual(p);
  ok(v.inert&&v.gray&&v.fill==='#6b7280','fallend grau');
  ok(moveVisualCue(p).kind==='football-gray','Cue grauer Ball');
  p.doubleBall=true; ok(!footballVisual(p).inert,'Doppelsprung nicht grau');
  ok(basic.includes("'ballinert'"),'Apex-Sound');
}
// Grab friert exakte Drehposition, Lasso enger
{
  const {s,p,q}=setup();
  q.face=1; startPaperTurn(q,-1,1);
  q.turnT=PAPER_TURN_SPEC.seconds*0.52; // fast Kante, schmal
  const before=paperTurnVisual(q);
  ok(Math.abs(before.scaleX)<0.35,'schmale Drehposition');
  p.x=q.x-120;p.y=q.y;p.face=1;p.grabKind='stand';
  ok(tryGrab(s,p,q),'Grab trifft');
  ok(q.grabTurn&&Math.abs(q.grabTurn.scaleX-before.scaleX)<1e-9,
    'exakte Drehposition eingefroren');
  ok(q.grabTurn.face===1,'Dreh-Gesicht eingefroren');
  const t0=q.turnT;
  for(let i=0;i<30;i++)step(s,[idle,idle],DT);
  ok(q.turnT===t0,'Drehung bleibt eingefroren');
  ok(basic.includes('foeW.grabTurn?.scaleX'),'Lasso passt Breite an');
  const c1=stateChecksum(s); q.grabTurn.scaleX=1;
  ok(stateChecksum(s)!==c1,'Checksum sieht Grab-Drehung');
}
for(const needle of ['leicht transparent','fast weiß','Paper-Drehung',
    'wird der Ball <strong>grau</strong>','exakt in seiner aktuellen Drehposition'])
  ok(html.includes(needle),'Hilfe: '+needle);

// online-122: ganzer Koerper, eine gemeinsame Achse, 2 Seiten
{
  const {p}=setup(); startPaperTurn(p,1,-1); p.face=-1;
  p.turnT=PAPER_TURN_SPEC.seconds*0.8; const a=paperTurnVisual(p);
  p.turnT=PAPER_TURN_SPEC.seconds*0.2; const b=paperTurnVisual(p);
  ok(a.axis==='shared-y'&&a.wholeBody&&!a.localCenterRotation,'gemeinsame Achse, kein lokales Zentrum');
  ok(a.side==='A'&&a.sideFace===1&&a.frontArm==='cannonArm','Seite A: Kanonenarm vorne');
  ok(b.side==='B'&&b.sideFace===-1&&b.mirroredOtherHalf,'Seite B: gespiegelte andere Haelfte');
  ok(b.frontArm==='grabArm'&&b.backArm==='cannonArm','hinterer Arm kommt vorne');
  ok(a.depthOrder[1]==='grabArm'&&b.depthOrder.at(-1)==='grabArm','Tiefenreihenfolge kehrt sich um');
  ok(leonFrontArm(a)==='cannonArm'&&leonFrontArm(b)==='grabArm','Leon Rig Armtausch');
  ok(leonDepthOrder(b)===LEON_TURN_RIG.depthOrder.B,'Leon Seite B Reihenfolge');
  ok(WHOLE_BODY_TURN.depthOrder.A.length===10,'alle Teile in Drehung');
  // Projektion um gemeinsame Achse: hinterer Punkt (z<0)
  // ist nach halber+ Drehung vorne, x wechselt Seite
  const before=wholeBodyTurnProject(0,10,-8);
  const after=wholeBodyTurnProject(1,10,-8);
  ok(!before.front&&after.front,'hinterer Arm wird vorne (Projektion)');
  ok(before.x>0&&after.x<0,'Punkt wandert um Achse auf andere Seite');
  const mid=wholeBodyTurnProject(0.5,10,0);
  ok(Math.abs(mid.x)<1e-9,'an der Kante auf der Achse (Paper)');
  const st=wholeBodyTurnState(0.75,1,-1);
  ok(st.side==='B'&&st.angle>Math.PI/2,'State nach Kante');
}
console.log('paper-turn',n,'checks ok');
