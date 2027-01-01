// online-165 Frame-Phasen Recovery Atlas: Startup=Lead(0-1),
// Active=Key(2-3), Recovery=Follow(4-5) bis Recovery-Ende
// (cooldown), nicht nur bis cfg.time. Hurtbox = derselbe Frame.
import assert from 'node:assert';
import {FIGHT,animStateFor,animProgressFor,attackPhaseProgress,
 attackRecoverySeconds,playerBodyBox,modelBoxFor} from '../src/basic.js';
import {LEON_ATLAS,GRAB_POSE_SPEC,frameForState,leonFrameBlend,
 atlasFrameHoldSteal,CHAR_FRAME_BOX,seqForState} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++;};
const TOT={missile:0.42,bomb:0,screw:0.08};
const mk=(kind,age,extra={})=>{const c=FIGHT.attacks[kind];
 const tot=TOT[kind]??attackRecoverySeconds(kind);
 const rec0=kind==='missile'?0.70:kind==='bomb'?c.windup+c.active
  :kind==='screw'?c.time:c.cooldown;
 return {charId:'leon',x:100,y:100,w:36,h:96,face:1,grounded:true,
  vx:0,vy:0,attackKind:kind,attackT:Math.max(0,c.time-age),
  recoveryT:Math.max(0,rec0-age),recoveryTotal:tot,_frameT:0,...extra};};
const idxOf=(p)=>{const st=animStateFor(p),pr=animProgressFor(p);
 const seq=seqForState(p.charId,st);
 const f=frameForState(p.charId,st,0,pr,p.ballSpin);
 // online-165: Sequenzen duerfen Frames wiederholen
 // (fragmentfreie Leon-Grab-Pose), Index = naechste
 // Position zum Progress statt erster Fundstelle.
 const cand=seq.map((v,i)=>v===f?i:-1).filter(i=>i>=0);
 const i=cand.length?cand.reduce((a,b)=>
   Math.abs(b-(pr??0)*(seq.length-1))<Math.abs(a-(pr??0)*(seq.length-1))?b:a):-1;
 return {st,pr,f,i};};
for(const kind of Object.keys(FIGHT.attacks)){
 const c=FIGHT.attacks[kind],actEnd=c.windup+c.active;
 const tot=TOT[kind]??attackRecoverySeconds(kind);
 const _len=seqForState('leon',animStateFor(mk(kind,0))).length;
 const ph=_len/3;
 // online-200: 16 Schritte Phasen 5/6/5 (Grenzen 4|5,10|11)
 const B=_len===16?[4,5,10,11,15]:[ph-1,ph,2*ph-1,2*ph,3*ph-1];
 if(c.windup>0){const a=idxOf(mk(kind,c.windup*0.25));
  ok(a.i===(_len>=12?1:0),kind+' startup lead/Zwischenbild '+a.i);
  const b=idxOf(mk(kind,c.windup*0.98));
  ok(kind==='screw'?b.i<=5:b.i===B[0],kind+' startup-end lead-end (kein Key-Steal) '+b.i);}
 const act=idxOf(mk(kind,c.windup+0.001));
 const whirl=kind==='upwhirl'||kind==='sidewhirl';
 if(whirl)ok(act.f===0&&act.pr<0.1,kind+' Bohrer Active-Start '+act.pr);
 else ok(act.i===B[1],kind+' active-start key-start '+act.i+' '+act.st);
 const actE=idxOf(mk(kind,actEnd-0.001));
 if(whirl)ok(actE.f===0&&actE.pr>0.9,kind+' Bohrer Active-Ende '+actE.pr);
 else ok(actE.i===B[2],kind+' active-end key-end (kein Follow-Steal) '+actE.i);
 if(tot>0){const rec=idxOf(mk(kind,actEnd+0.001));
  // Screw/Ball: Frame folgt ballSpin, Sequenz hat Duplikate;
  // Phase wird ueber den Progress geprueft.
  if(kind==='screw')ok(rec.pr>=2/3&&rec.pr<1,'screw recovery Progress-Drittel '+rec.pr);
  else if(whirl)ok(rec.f===0&&rec.pr===1,kind+' Bohrer Recovery laeuft aus');
  else ok(rec.i===(kind==='grab'?10:B[3]),kind+' recovery-start follow-start '+rec.i);
  // Nach cfg.time (attackT um), Recovery laeuft noch:
  const lateAge=Math.min(actEnd+tot-0.01,Math.max(c.time+0.01,actEnd+tot*0.6));
  if(lateAge>c.time&&lateAge<actEnd+tot){const late=idxOf(mk(kind,lateAge));
   ok(late.st===act.st&&(whirl?late.f===0:late.i>=B[3]),
    kind+' recovery nach cfg.time kein Idle '+late.st+'/'+late.i);}
  const end=idxOf(mk(kind,actEnd+tot-0.01));
  if(whirl)ok(end.f===0,kind+' Bohrer Recovery-Ende gerade Pose');
  else if(kind!=='screw')ok(end.i===B[4],kind+' recovery-end follow-end '+end.i);
  const done=mk(kind,actEnd+tot+0.01);
  ok(animStateFor(done)==='idle',kind+' nach Recovery idle');}
}
// Bombe: keine Sperre, Follow nur visuell bis cfg.time
{const b=idxOf(mk('bomb',0.30));ok(b.i>=4,'bomb follow visuell '+b.i);
 ok(animStateFor(mk('bomb',0.40))==='idle','bomb danach idle');}
// Grab-Variante Dash: Recovery laenger als cfg.time/cooldown
{const p=mk('grab',0.70,{recoveryT:0.86-0.70,recoveryTotal:0.86-0.23});
 const a=idxOf(p);ok(a.st==='grab'&&a.i>=13&&a.f===71,'dash-grab recovery follow-end 16 Schritte '+a.st+'/'+a.i);}
// Hold-Steal: innerhalb Phase ja, ueber Grenze nein
// online-200: 16 Schritte (Phasen 5/6/5) mit Zwischenbildern
ok(frameForState('leon','ftilt',0,0.13)===110,'steal innerhalb Lead eigene Pose');
ok(frameForState('leon','ftilt',0,0.32)===30,'kein steal lead->key');
ok(frameForState('leon','ftilt',0,0.65)===32,'kein steal key->follow');
ok(frameForState('leon','ftilt',0,0.80)===33,'follow eigene Pose vor Idle-Auslauf');
ok(atlasFrameHoldSteal(leonFrameBlend('ftilt',0,0.32))===30,'blend kein Grenz-Steal');
// Hurtbox folgt exakt dem gezeichneten Frame (alle Phasen,
// Stichprobe Moves x Charaktere, ohne Slide/Whirl/Ball-Formen)
for(const kind of ['ftilt','uppercut','grab','dair','upswing','charge']){
 const c=FIGHT.attacks[kind];
 for(const age of [c.windup*0.5,c.windup+c.active*0.5,
   c.windup+c.active+attackRecoverySeconds(kind)*0.8]){
  for(const id of ['leon','piratin','ritter','waldlaeuferin']){
   const p=mk(kind,age,{charId:id});
   const {st,pr,f}=idxOf(p),box=playerBodyBox(p);
   const m=modelBoxFor(id,st,f);
   ok(box.w>m.w*0.85&&box.w<m.w*1.45&&box.h>m.h*0.85&&box.h<m.h*1.45,
    `${kind}/${id}@${age.toFixed(2)} hurtbox=frame${f} ${box.w}/${m.w}`);
   const fb=CHAR_FRAME_BOX[id][f];
   ok(Math.abs(m.w-fb[0])<1e-9,'frame-box gemessen '+id+' f'+f);
  }}}
// Fremder State bekommt keinen Angriffs-Progress
{const p=mk('ftilt',0.10,{hitAnimT:0.2});
 ok(animStateFor(p)==='hurt'&&Math.abs(animProgressFor(p)-(1-0.2/0.30))<1e-9,'hurt eigener Timer-Progress, kein Angriffs-Progress');}
ok(attackPhaseProgress(mk('ftilt',0.051))>=1/3,'progress active Drittel');
console.log('online133',n,'ok');
