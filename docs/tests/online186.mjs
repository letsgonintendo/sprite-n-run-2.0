import assert from 'node:assert';
import fs from 'node:fs';
import {frameForState,seqForState,portraitFrameFor,CHAR_IDS,
  ASSET_VERSION,IDLE_SPEC,idlePose,LEON_ANIM_FPS,CONFIRM_SPEC,confirmPose,ARMOR_BALL_SPEC,CHAR_ART} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(ASSET_VERSION==='online-192','Version');
// Leon: Idle nur minimal - Arme baumeln langsam, Knie
// minimal hoch/runter, keine Zuckungen/fremden Posen.
ok(IDLE_SPEC.frame===0&&IDLE_SPEC.twitch===false,'Idle Spec');
ok(IDLE_SPEC.period>=2.4&&IDLE_SPEC.period<=3.2,'Idle langsam '+IDLE_SPEC.period);
ok(IDLE_SPEC.kneeScaleYMin>=0.98&&IDLE_SPEC.kneeScaleYMin<1,'Knie minimal');
ok(IDLE_SPEC.swayRad<=0.01,'Arm-Baumeln minimal');
ok(LEON_ANIM_FPS.idle===0,'Idle kein Frame-Takt');
for(const id of CHAR_IDS){
  ok(seqForState(id,'idle').join()==='0',id+' Idle Seq nur 0');
  for(let i=0;i<=40;i++)
    ok(frameForState(id,'idle',i*0.37)===0,id+' Idle t='+(i*0.37));
  ok(portraitFrameFor(id,1.3)===0,id+' Portrait Idle 0');
}
// idlePose: glatt, langsam, begrenzt, periodisch
let prev=idlePose(0);
for(let i=1;i<=280;i++){
  const p=idlePose(i*0.01);
  ok(p.frame===0&&p.scaleY>=IDLE_SPEC.kneeScaleYMin&&p.scaleY<=1,'scaleY Bereich');
  ok(Math.abs(p.rot)<=IDLE_SPEC.swayRad+1e-9,'rot Bereich');
  ok(Math.abs(p.scaleY-prev.scaleY)<0.001,'scaleY glatt kein Zucken');
  ok(Math.abs(p.rot-prev.rot)<0.001,'rot glatt kein Zucken');
  prev=p;
}
ok(Math.abs(idlePose(0).scaleY-1)<1e-9,'oben Start');
ok(Math.abs(idlePose(IDLE_SPEC.period/2).dip-1)<1e-9,'Knie Mitte');
ok(Math.abs(idlePose(IDLE_SPEC.period).scaleY-1)<1e-9,'Periode schliesst');
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
ok(art.includes("if(state==='idle'||state==='respawn')return IDLE_SEQ"),'Idle Seq verdrahtet');
ok(art.includes('const ip=idlePose(t); ctx.rotate(ip.rot)'),'Idle Draw verdrahtet');
// Auswahl-Bestaetigung: Peace + Drehung, Kamera fest
ok(CONFIRM_SPEC.peace&&CONFIRM_SPEC.cameraFixed&&
   CONFIRM_SPEC.rotate==='paper-360','Confirm Spec');
ok(confirmPose(0).scaleX===1&&confirmPose(1).scaleX===1,'Drehung Start/Ende front');
ok(confirmPose(0.5).scaleX<0,'Drehung andere Koerperhaelfte');
ok(Math.abs(confirmPose(0.25).scaleX)>=0.15,'nie ganz Kante');
ok(confirmPose(0.5).peaceAlpha===1,'Peace sichtbar Mitte');
ok(confirmPose(0).peaceAlpha===0&&confirmPose(1).peaceAlpha===1&&confirmPose(1).hold,'Peace bleibt stehen');
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
ok(menus.includes('confirmPortrait(id)'),'Confirm verdrahtet Auswahl');
ok(menus.includes('_confirmStart'),'Confirm Portrait-Ticker');
// Fussball: Metallkugel jeweilige Ruestung, Drehung nur
// Bewegung (ballSpin), keine dedizierte Dreh-Animation
ok(ARMOR_BALL_SPEC.shape==='sphere'&&ARMOR_BALL_SPEC.material==='armor-metal'&&
   ARMOR_BALL_SPEC.perCharacter&&!ARMOR_BALL_SPEC.dedicatedAnim&&
   ARMOR_BALL_SPEC.rotation==='movement-spin-only','Armor Ball Spec');
for(const id of CHAR_IDS){
  ok(frameForState(id,'ball',0,null,0)===78&&
     frameForState(id,'ball',3,null,2.5)===78,id+' Ball ein Frame');
  ok(CHAR_ART[id].armor&&CHAR_ART[id].armor2,id+' Ruestungsfarben');}
ok(art.includes('drawArmorBall')&&art.includes('charArt(charId)'),'Ball je Ruestung');
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
ok(basic.includes('drawArmorBall(ctx, cx0, cy0, r, p.charId, p.ballSpin'),'Ball Drehung ballSpin');
ok(!basic.includes("fill: inert ? '#6b7280' : '#f97316'"),'kein Orange-Ball mehr');
console.log('online186',n,'ok');
