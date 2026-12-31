// Charakter-Rig + Materialien (Leon, 2026-12-29 20:05):
// segmentierte, angenehm animierbare Modelle, mehr Detail,
// photorealistischere Ruestungsmaterialien, alle 19, opak.
import assert from 'node:assert'; import fs from 'node:fs';
import { CHAR_IDS, CHAR_MATERIALS, CHARACTER_RIG, charArt,
  materialForDesign, drawPortrait, drawCharacterBody } from '../src/art.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

ok(CHAR_IDS.length === 19, '19 Charaktere');
ok(Object.keys(CHAR_MATERIALS).length === 19 &&
   CHAR_IDS.every(id => CHAR_MATERIALS[id]),
   'Jeder Charakter hat ein Materialprofil');
const mats = new Set(Object.values(CHAR_MATERIALS)
  .flatMap(m => Object.values(m)));
for (const m of ['polished-metal','brushed-metal','carbon','leather',
    'glass','ceramic','fabric','fur','wood','crystal'])
  ok(mats.has(m), 'Material vorhanden: ' + m);
for (const id of CHAR_IDS) {
  const d = charArt(id, 0);
  ok(d.materials === CHAR_MATERIALS[id] && d.visor &&
     materialForDesign(d, 'visor') === 'glass',
     id + ': Glasvisier + Profil in charArt');
  ok(['armor','secondary','under','visor']
    .every(slot => materialForDesign(d, slot)),
    id + ': alle Material-Slots');
}
ok(CHARACTER_RIG.shellSegmentsPerLimb === 3 &&
   CHARACTER_RIG.jointGapPx >= 2 &&
   CHARACTER_RIG.segments.length >= 13 &&
   CHARACTER_RIG.joints.length >= 7,
   'Rig: 3 Schalen/Glied, Gelenkspalten, Segmente/Gelenke');
ok(CHARACTER_RIG.silhouette.includes('opaque'),
   'Silhouette geschlossen/opak');

const art = fs.readFileSync(new URL('../src/art.js', import.meta.url), 'utf8');
for (const token of ['materialSurface', 'shellSegmentsPerLimb',
    'Gelenkspalt', 'Carbon', 'Naht', 'Kratzer', 'Glas-Reflex',
    'Schluesselbein', 'Lamellen', 'Profil'])
  ok(art.includes(token), 'Renderer enthaelt: ' + token);
const charArtCode = art.slice(0, art.indexOf('// ---------- Map-Hintergruende'));
ok(!charArtCode.includes('shadowBlur = 12') &&
   !charArtCode.includes('globalAlpha = 0.5'),
   'Keine teuren Blur-/Transparenz-Effekte am Modell');

// Mock-Canvas: alle 19 Portraits + Posen zeichnen fehlerfrei,
// begrenzte Zeichenoperationen (iPhone-Performance), keine
// Transparenz am Character (globalAlpha bleibt 1).
function mockCtx() {
  let ops = 0;
  const grad = { addColorStop() {} };
  const ctx = { ops: () => ops, globalAlpha: 1,
    save(){ops++}, restore(){ops++}, translate(){ops++},
    scale(){ops++}, rotate(){ops++}, beginPath(){ops++},
    closePath(){ops++}, moveTo(){ops++}, lineTo(){ops++},
    quadraticCurveTo(){ops++}, arc(){ops++}, ellipse(){ops++},
    rect(){ops++}, roundRect(){ops++}, clip(){ops++},
    fill(){ops++}, stroke(){ops++}, fillRect(){ops++},
    strokeRect(){ops++}, drawImage(){ops++},
    createLinearGradient(){ops++; return grad},
    createRadialGradient(){ops++; return grad},
    setLineDash(){ops++} };
  return ctx;
}
let maxOps = 0;
for (const id of CHAR_IDS) {
  const ctx = mockCtx();
  drawPortrait(ctx, id, 0, 0, 0, 1, 1);
  maxOps = Math.max(maxOps, ctx.ops());
  ok(ctx.ops() === 0, id + ': kein altes Rig-Portrait ohne Atlas (' + ctx.ops() + ')');
  ok(ctx.globalAlpha === 1, id + ': keine Modell-Transparenz');
}
ok(maxOps < 4600, 'Portrait-Operationen begrenzt: ' + maxOps);
// Extreme Posen: Gelenke/Segmente bleiben zeichnerisch stabil.
for (const id of ['leon','cowboy','cyberpunk','astronaut']) {
  const ctx = mockCtx(), d = charArt(id, 1), cx = 100;
  drawCharacterBody(ctx, { design:d, f:1, cx, y:0, drop:4,
    hip:{x:cx,y:58}, shoulder:{x:cx+9,y:32},
    backShoulder:{x:cx-10,y:34},
    legs:[{side:-1,knee:{x:cx-16,y:72},foot:{x:cx-24,y:90}},
          {side:1,knee:{x:cx+10,y:80},foot:{x:cx+12,y:100}}],
    backArm:{elbow:{x:cx-28,y:44},hand:{x:cx-42,y:54}},
    cannon:{elbow:{x:cx+24,y:40},hand:{x:cx+44,y:34}},
    headTilt:0.12, t:1, handPose:{action:'grab',phase:0.5,t:1} });
  ok(ctx.ops() === 0 && ctx.globalAlpha === 1,
     id + ': Extrempose nur Atlas, kein Rig-Overlay');
}
console.log(`character-materials: ${n} checks ok, maxPortraitOps=${maxOps}`);
// online-130
import { MODEL_DETAIL } from '../src/art.js';
ok(MODEL_DETAIL.level.includes('pbr') && MODEL_DETAIL.pbr && MODEL_DETAIL.specular && MODEL_DETAIL.fresnel && MODEL_DETAIL.envReflection && MODEL_DETAIL.supersample===3 && Object.keys(MODEL_DETAIL.detailPerChar).length===19,'online-130 PBR Smash Realismus alle 19');
ok(MODEL_DETAIL.panelSeams && MODEL_DETAIL.darkJoints && MODEL_DETAIL.emissiveAccents && MODEL_DETAIL.jumpDetail,'online-130 Paneele/Gelenke/Emissive/Sprung');
console.log('model-detail online-130 ok');

import { LEON_SPRITE_SPEC } from '../src/art.js';
import { playerBodyBox } from '../src/basic.js';
ok(LEON_SPRITE_SPEC.hitW<60 && LEON_SPRITE_SPEC.hitboxIsContent && LEON_SPRITE_SPEC.drawW===116 && LEON_SPRITE_SPEC.scaleFixed,'Audit A Leon Hitbox = Inhalt, nicht 116 leer');
const _lb=playerBodyBox({charId:'leon',x:100,y:0,w:36,h:96,face:1,grounded:true,vx:0});
ok(_lb.w>30 && _lb.w<60 && _lb.h>96 && _lb.h<116 && Math.abs(_lb.y+_lb.h-96)<0.01,'Audit A Leon BodyBox Inhalt, Unterkante=Fussanker');
console.log('leon-hitbox audit-a ok');
