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
