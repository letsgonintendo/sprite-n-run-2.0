import assert from 'node:assert';
import fs from 'node:fs';
import {frameForState,seqForState,CHAR_IDS,ASSET_VERSION,modelBoxFor,
  shieldTrimFor,PLAYER_TRIM,atlasLimbSeg,PORTRAIT_RIM} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(ASSET_VERSION==='online-200','Version');
// Mehr Bilder: Duck/Shield nicht mehr 1 Frame, alle 19 animiert
for(const id of CHAR_IDS){
  for(const st of ['duck','shield']){
    const seq=seqForState(id,st);
    ok(seq.length===16&&new Set(seq).size===1,id+' '+st+' Hold-Sequenz '+seq);
    const seen=new Set([0,.15,.3,.45,.6,.75,.9,1.05].map(t=>frameForState(id,st,t)));
    ok(seen.size===1,id+' '+st+' Pose gehalten kein Flackern '+[...seen]);
    for(const fr of seq) ok(modelBoxFor(id,st,fr).h>30,id+' '+st+fr+' Box/Hitbox');
  }
  // Bohrer bleibt gerade Pose, keine Kugel
  ok(frameForState(id,'upwhirl',0,0.5)===0,id+' Bohrer gerade');
}
// Schwache Duck-Frames mit Fragmenten ausgeschlossen
ok(seqForState('piratin','duck').includes(73),'Piratin Duck73 neu generiert (online-170)');
ok(!seqForState('bollec','duck').includes(73),'Bollec Duck73 Fragment raus');
ok(!seqForState('mori','duck').includes(73),'Mori Duck73 Schwebe raus');
ok(!seqForState('ritter','duck').includes(74),'Ritter Duck74 Fragment raus');
// Shield-Farbe P3/P4 eigene Trim, alle vier verschieden
ok(new Set([0,1,2,3].map(shieldTrimFor)).size===4,'Shield Trim 4 Farben');
ok(shieldTrimFor(2)===PLAYER_TRIM[2]&&shieldTrimFor(3)===PLAYER_TRIM[3],'P3/P4 Trim');
// Smear/Trail am Atlas-Glied: Tip an Frame-Kante/Hand-Anker
for(const id of CHAR_IDS){
  const seg=atlasLimbSeg(id,'ftilt',33,100,200,1);
  const m=modelBoxFor(id,'ftilt',33);
  ok(Math.abs(seg.tip.x-(100+m.cxOff+m.w/2))<0.01,id+' Smear Tip=Frame-Kante');
  const kick=atlasLimbSeg(id,'jab',51,100,200,1);
  ok(kick.tip.x>100&&kick.tip.y<200,id+' Kick-Smear am Bein');
}
ok(PORTRAIT_RIM.uniform&&PORTRAIT_RIM.perFrameSilhouette&&!PORTRAIT_RIM.stretch,'Rim uniform');
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../styles.css',import.meta.url),'utf8');
ok(art.includes("trimSilhouette(d.id + ':atlas', _af, trim, _pf)"),'Rim Silhouette je Frame');
ok(!art.includes('S + rim * 2'),'Rim keine Streckung');
ok(basic.includes('atlasLimbSeg(p.charId, kind, _fr'),'Smear Atlas-Glied');
ok(!basic.includes("segs.push([shoulder, elbow, hand])"),'Smear kein Rig-Geist');
ok(basic.includes('shieldTrimFor(p.id)'),'Shield Trim im Draw');
ok(!basic.includes("p.id === 0 ? 'rgba(56,189,248"),'Shield nicht nur P1/P2');
ok(basic.includes('drawPortrait(ctx, pl.charId, box.player'),'HUD Charakter-Sprite');
ok(basic.includes('!pl.out && !state.roundIntermission'),'Intermission keine Doppel-Figur');
ok(css.includes('calc(100%/19)'),'Backdrop 19er Breite');
ok(!css.includes('width:6.25%'),'Backdrop nicht 1/16');
ok(basic.includes("if (st === 'duck' || st === 'shield') return null;"),'Duck/Shield Zeit-Anim');
// Idle-Strip: WebP vorhanden, Wikingerin-Hoehe im Atlas-Mass
const strip=fs.readFileSync(new URL('../assets/chars/idle-strip.webp',import.meta.url));
ok(strip.length>10000&&strip.subarray(0,4).toString()==='RIFF','Idle-Strip Datei');
console.log('online166',n,'ok');
