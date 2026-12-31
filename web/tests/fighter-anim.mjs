// Leon Video 2026-12-29: 2D-Fighter-Animation - sofortiger
// Input, Anticipation, Key-Extreme halten, Overshoot/
// Follow-through, Smear/Multiples, wenige klare Frames.
import assert from 'node:assert'; import fs from 'node:fs';
import { FIGHT, attackPose, attackExtension, dairPose,
  slideBlend } from '../src/basic.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const root=new URL('../',import.meta.url).pathname;
const basic=fs.readFileSync(root+'src/basic.js','utf8');
const mk=(kind,age)=>({attackKind:kind,
  attackT:FIGHT.attacks[kind].time-age, face:1});
for (const kind of Object.keys(FIGHT.attacks)) {
  const cfg=FIGHT.attacks[kind];
  const first=attackPose(mk(kind,1/60));
  // Luftwirbel (Leon): keine Zwischenbilder, sofort aktiv.
  if (kind === 'upwhirl' || kind === 'sidewhirl' || kind === 'jab') {
    ok(first.phase !== 'anticipation',
      kind+' Input-Frame sofort aktiv, keine Anticipation');
    continue;
  }
  ok(first.phase==='anticipation' && first.ext<-0.08,
    kind+' Input-Frame sofort Anticipation '+first.ext.toFixed(2));
  const anti=attackPose(mk(kind,cfg.windup*0.98));
  ok(anti.ext<-0.42 && anti.body<-0.9,kind+' Anticipation deutlich');
  const mid=attackPose(mk(kind,cfg.windup+cfg.active*0.36));
  ok(mid.ext>0.72,kind+' Strike schnell '+mid.ext.toFixed(2));
  const key=attackPose(mk(kind,cfg.windup+cfg.active*0.85));
  ok(key.phase==='key' && key.ext===1 && key.key===1,
    kind+' Key-Extreme gehalten');
  const recAge=cfg.windup+cfg.active+(cfg.time-cfg.windup-cfg.active)*0.3;
  const rec=attackPose(mk(kind,recAge));
  ok(rec.phase==='recover' && rec.followThrough>0.25,
    kind+' Overshoot/Follow-through');
  ok(attackExtension(mk(kind,cfg.windup+cfg.active*0.85))===1,
    kind+' Extension=Hitbox-Maximum');
  // Wenige klare Frames: monoton Strike, kein Wackeln
  let prev=-1, mono=true;
  for(let i=0;i<=10;i++){const e=attackPose(mk(kind,
    cfg.windup+cfg.active*i/10)).ext; if(e<prev-1e-9)mono=false; prev=e;}
  ok(mono,kind+' Strike monoton klar');
}
// Down-Spike: Beine anziehen -> Schnapp-Key -> halten
{
  const cfg=FIGHT.attacks.dair;
  const tuck=dairPose(mk('dair',cfg.windup*0.9));
  ok(tuck.phase==='tuck' && tuck.tuck>0.9,'Dair Beine angezogen');
  const key=dairPose(mk('dair',cfg.windup+cfg.active*0.6));
  ok(key.extension===1 && key.key===1,'Dair Spike-Key gehalten');
}
// Slide sofort im Extreme
ok(slideBlend(mk('slide',0.05))>0.95,'Slide sofort Extreme');
// Smear = eigenes Glied, keine Hitbox-Indikatoren zurueck
ok(basic.includes('Smear/Multiples'),'Smear im Draw');
ok(basic.includes('anim.smear'),'Smear an Strike gekoppelt');
ok(!basic.includes('setLineDash([5, 5])'),'keine gestrichelte Hitbox-Linie');
console.log('fighter-anim',n,'ok');
// online-130 Charakter-Animationen wie Smash (Sakurai):
// alle 19 eigene Persoenlichkeit, Idle stabil, Squash/
// Stretch Volumenerhalt, Stepped statt Interpolation.
import { CHAR_IDS, CHAR_ANIM, charAnimFor, characterAnimPose,
  CHARACTER_ANIM_SPEC, setDamagePose } from '../src/basic.js';
ok(CHAR_IDS.length===19,'19 Charaktere');
ok(Object.keys(CHAR_ANIM).length===19,'19 Anim-Persoenlichkeiten');
const styles=new Set(CHAR_IDS.map(id=>charAnimFor(id).style));
ok(styles.size===19,'jeder Stil eigen');
for (const id of CHAR_IDS) {
  const idle=characterAnimPose({charId:id,face:1,grounded:true,vx:0},{t:1.25});
  ok(idle.state==='idle' && idle.bob<=CHARACTER_ANIM_SPEC.idleBobMaxPx+1e-9,id+' Idle stabil');
  ok(Math.abs(idle.volume-1)<1e-9,id+' Volumen erhalten');
  ok(idle.stepped && idle.legSpread>0.8,id+' Stepped+Stand');
  const run=characterAnimPose({charId:id,face:1,grounded:true,vx:380,runPhase:1.2},{t:1});
  ok(run.state==='run' && run.lean>idle.lean,id+' Run Lean');
  const jump=characterAnimPose({charId:id,face:1,grounded:false,vy:-600},{t:1});
  const fall=characterAnimPose({charId:id,face:1,grounded:false,vy:700},{t:1});
  ok(jump.state==='jump' && fall.state==='fall',id+' Jump/Fall');
  ok(fall.squashY>=jump.squashY,id+' Fall Stretch');
  const atk=characterAnimPose({charId:id,face:1,grounded:true,
    attackKind:'ftilt',attackT:FIGHT.attacks.ftilt.time-0.01},{t:1});
  ok(atk.state==='windup' && atk.silhouette>0.6,id+' Lead-in Frame1 extrem');
  const key=characterAnimPose({charId:id,face:1,grounded:true,
    attackKind:'ftilt',attackT:FIGHT.attacks.ftilt.time-
    (FIGHT.attacks.ftilt.windup+FIGHT.attacks.ftilt.active*0.85)},{t:1});
  ok(key.state==='attack' && key.silhouette>=0.99,id+' Attack Silhouette');
  const victim={charId:id,face:1,grounded:true,x:0,y:0,w:44,h:92};
  setDamagePose(victim,{x:22,y:10},20,1); victim.hitPoseT=0.20;
  const dmg=characterAnimPose(victim,{t:1});
  ok(dmg.state==='damage' && dmg.silhouette>0.8,id+' Damage 3x3 Pose');
  ok(Math.abs(dmg.volume-1)<1e-9,id+' Damage Volumen');
}
ok(basic.includes('charAnim') && basic.includes('characterAnimPose(p'),'Draw nutzt Char-Anim');
console.log('char-anim online-130',n,'ok');
// online-130 Render-Sprites wie Bild 1 + Stoff/Haar/Ruestungs-Physik
import { RENDER_SPRITES, CLOTH_PHYSICS, ARMOR_PHYSICS } from '../src/art.js';
import fs2 from 'node:fs';
ok(Object.keys(RENDER_SPRITES).length===19,'19 Render-Sprites');
for (const id of CHAR_IDS) {
  ok(fs2.existsSync(root+RENDER_SPRITES[id].split('?')[0]),id+' Render-Datei');
  ok(CLOTH_PHYSICS.perChar[id],id+' Stoff-Physik');
  ok(ARMOR_PHYSICS.weight[id]>0,id+' Ruestungs-Gewicht');
}
ok(CLOTH_PHYSICS.solver==='verlet' && CLOTH_PHYSICS.windFromMotion,'Verlet Stoff+Wind');
ok(ARMOR_PHYSICS.weightLag && ARMOR_PHYSICS.jointGaps,'Ruestung Lag+Gelenke');
console.log('render online-130',n,'ok');
// online-130 Leon: nur Koerper-Animation, keine Effekte,
// mehrere Bilder pro Move, ganzes Frame (Arm nicht getrennt)
import { LEON_ATLAS, fxForState, leonFrameFor } from '../src/art.js';
ok(LEON_ATLAS.frames===96 && LEON_ATLAS.bodyOnly && !LEON_ATLAS.effects,'Leon 96 Koerper-Frames ohne Effekte');
ok(LEON_ATLAS.wholeFrame,'ganzes Frame kein Band-Slicing');
for (const m of ['idle','run','sprint','neutralkick','ftilt','uppercut','upswing','upwhirl','slide','pound','grab','dodge'])
  ok(LEON_ATLAS.anims[m].length>=6,m+' mindestens 6 Bilder');
for (const st of ['upwhirl','neutralkick','ftilt','uppercut','upswing','pound','grab','sprint'])
  ok(fxForState(st)===null,st+' kein Effekt-Asset');
ok(new Set([0,.06,.12,.18,.24,.3].map(t=>leonFrameFor('neutralkick',t))).size>=5,'Neutralkick fluessig mehrere Frames');
ok(fs2.existsSync(root+LEON_ATLAS.src.split('?')[0]),'Leon Atlas Datei');
console.log('leon-body-only online-130',n,'ok');
// online-130 Einzel-Audit: jeder Move eigene Sequenz+Phase
import { LEON_MOVE_AUDIT, leonFrameBlend } from '../src/art.js';
for (const kind of Object.keys(FIGHT.attacks)) {
  ok(LEON_MOVE_AUDIT[kind]?.phaseDriven, kind+' auditiert phasengetrieben');
  ok(LEON_ATLAS.anims[LEON_MOVE_AUDIT[kind].anim]?.length>=3, kind+' eigene Sequenz');
  const anim=LEON_MOVE_AUDIT[kind].anim;
  const a=leonFrameBlend(anim,99,0), b=leonFrameBlend(anim,99,0.5), c=leonFrameBlend(anim,99,0.99);
  // Bohrer-Spin: bewusst eine gerade Pose, Drehung macht whirlVis
  ok((kind==='upwhirl'||kind==='sidewhirl' ? a.frame===0&&c.frame===0 : a.frame!==c.frame) && b.phaseDriven, kind+' Lead-in/Key/Follow verschieden');
}
ok(basic.includes('animStateFor(p, state)'),'Draw nutzt zentrale AnimState-Prioritaeten');
ok(!basic.includes(": kind ? 'side'"),'kein Sammel-side mehr');
console.log('leon-move-audit online-130',n,'ok');
