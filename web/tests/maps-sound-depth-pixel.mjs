// Maps/Sound-Runde (Basis online-155): Hintergrund-Tiefe je
// Ebene (eigener Horizont + vertikale Parallax), Level-
// Elemente Untergrund (Kristall statt Nacht-Fallback),
// Sound-Hierarchie als eine Quelle, Pixel-Sounds fuer
// Belohnungs-Arten, tote Sound-Specs entfernt.
import assert from 'node:assert'; import fs from 'node:fs';
import { MAPS } from '../src/maps.js';
import { BG_DEPTH_LAYERS, BG_PARALLAX, BG_SCENE_H, BG_APRON_H,
  bgDepthLayerY, bgComposition, REALISM_LAYERS, decoKind,
  fragileBlockKind, FRAGILE_BLOCK_KINDS, FRAGILE_BLOCK_MATERIALS,
  FRAGILE_BLOCK_SHARDS } from '../src/art.js';
import { soundPriorityFor, sfxPriorityFor as basicSfxPriorityFor,
  SOUND_PRIORITY, SOUND_AUDIT, PIXEL_SOUND_SPEC, pixelSoundPlan,
  blockMaterialSound, BLOCK_MATERIAL_SOUND, bumpMoveSound }
  from '../src/basic.js';
import { sfxPriorityFor, planSfxQueue, SFX_EXTRA_SPEC }
  from '../src/music.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// --- Hintergrund 2D/3D-Tiefe ---
ok(BG_DEPTH_LAYERS.length === 4, '4 Tiefen-Ebenen');
for (let i = 1; i < 4; i++) {
  ok(BG_DEPTH_LAYERS[i].par > BG_DEPTH_LAYERS[i - 1].par,
    'Parallax steigt zur Kamera ' + i);
  ok(BG_DEPTH_LAYERS[i].horizonLift <
     BG_DEPTH_LAYERS[i - 1].horizonLift,
    'Horizont fern hoeher als nah ' + i);
  ok(BG_DEPTH_LAYERS[i].verticalShare >
     BG_DEPTH_LAYERS[i - 1].verticalShare,
    'Vertikal-Anteil steigt zur Kamera ' + i);
}
ok(BG_DEPTH_LAYERS[3].horizonLift === 0, 'naechste Ebene = Bodenlinie');
for (const view of [{ w: 852, h: 393 }, { w: 393, h: 852 },
    { w: 1280, h: 720 }]) {
  for (const camY of [0, 450, 900, 1400]) {
    const comp = bgComposition(view, camY);
    const ys = [0, 1, 2, 3].map(l => bgDepthLayerY(comp, l));
    for (let i = 1; i < 4; i++)
      ok(ys[i] > ys[i - 1],
        `Horizonte gestaffelt ${view.w}x${view.h} camY=${camY} L${i}`);
    // Naechste Ebene bleibt exakt auf der alten Bodenlinie,
    // wenn die Kamera unten ist (Komposition unveraendert).
    if (camY >= 900)
      ok(Math.abs(ys[3] - (comp.groundY - BG_SCENE_H * comp.scale)) < 1e-9,
        'nahe Ebene unveraendert bei Kamera unten');
    // Kein Stretch, keine Luecke: natuerliche Hoehe, und die
    // Unterkante (inkl. Bodenabschluss) bleibt unter der
    // Bodenlinie, Anhebung <= 85 % Apron.
    for (let l = 0; l < 4; l++) {
      const bottom = ys[l] + (BG_SCENE_H + BG_APRON_H) * comp.scale;
      ok(bottom >= comp.groundY,
        `Ebene ${l} Unterkante unter Bodenlinie`);
      const raise = comp.groundY - BG_SCENE_H * comp.scale - ys[l];
      ok(raise <= BG_APRON_H * comp.scale * 0.85 + 1e-9,
        `Ebene ${l} Anhebung gedeckelt`);
    }
  }
  // Vertikale Parallax: Kamera hoch -> ferne Ebene wandert
  // weniger nach unten als die nahe.
  const lo = bgComposition(view, 900), hi = bgComposition(view, 0);
  const farMove = bgDepthLayerY(hi, 0) - bgDepthLayerY(lo, 0);
  const nearMove = bgDepthLayerY(hi, 3) - bgDepthLayerY(lo, 3);
  ok(nearMove > 0 && farMove >= 0 && farMove < nearMove,
    `vertikal fern ${farMove.toFixed(1)} < nah ${nearMove.toFixed(1)}`);
}
// Realismus-Spec deckt jetzt alle 4 alten Ebenen ab.
const oldLayers = REALISM_LAYERS.filter(l => l.id.startsWith('old-scene'));
ok(oldLayers.length === 4, 'REALISM_LAYERS: 4 alte Ebenen');
ok(oldLayers.every((l, i) => l.parMul === BG_PARALLAX.old[i]),
  'Realismus-Parallax = BG_PARALLAX.old');

// --- Level-Elemente: Untergrund ist Kristallhoehle ---
const ug = MAPS.find(m => m.id === 'underground');
ok(decoKind(ug.theme.deco) === 'underground', 'Untergrund-Kind');
ok(fragileBlockKind(ug.theme) === 'crystal',
  'Untergrund-Block = Kristall-Kachel statt Nacht-Ziegel');
ok(FRAGILE_BLOCK_MATERIALS.underground?.includes('Kristall'),
  'Untergrund-Materialname');
ok(FRAGILE_BLOCK_SHARDS.underground?.length === 3,
  'Untergrund-Splitterfarben');
ok(blockMaterialSound('underground', 'break').family === 'glass',
  'Untergrund-Block klirrt (Glas/Kristall)');
ok(blockMaterialSound('underground', 'break').kind === 'underground',
  'kein Nacht-Fallback mehr');
// Jede Map-Kind hat Material-Sound + Fragile-Aufloesung.
for (const m of MAPS) {
  const kind = decoKind(m.theme.deco);
  ok(BLOCK_MATERIAL_SOUND[kind], m.id + ' Material-Sound ' + kind);
  ok(FRAGILE_BLOCK_KINDS.includes(fragileBlockKind(m.theme)),
    m.id + ' Fragile-Kachel vorhanden');
}
ok(Object.keys(BLOCK_MATERIAL_SOUND).length === 17,
  '17 Block-Materialien (alle Map-Kinds)');

// --- Sound-Hierarchie: eine Quelle ---
// basic importiert music.js mit ?v=-Query, Node laedt das als
// zweite Modul-Instanz: Identitaet ueber den Re-Export,
// Verhalten gegen den direkten music-Import pruefen.
ok(soundPriorityFor === basicSfxPriorityFor,
  'basic nutzt die music-Prioritaets-Funktion (keine Kopie)');
for (const [kind, tier] of Object.entries(SOUND_PRIORITY))
  ok(sfxPriorityFor(kind) === tier,
    `Anker ${kind} = Stufe ${tier}`);
// Stufenordnung der Hierarchie.
ok(sfxPriorityFor('bell') > sfxPriorityFor('hit') &&
   sfxPriorityFor('hit') > sfxPriorityFor('missile') &&
   sfxPriorityFor('missile') > sfxPriorityFor('explosion') &&
   sfxPriorityFor('explosion') > sfxPriorityFor('dodge') &&
   sfxPriorityFor('dodge') > sfxPriorityFor('whiff') &&
   sfxPriorityFor('whiff') > sfxPriorityFor('jump'),
  'KO > Hit > Special > Explosion > Dodge > Whiff > Jump');
// Frueher auseinanderlaufende Arten jetzt einheitlich.
ok(sfxPriorityFor('grab') === 3 && sfxPriorityFor('throw') === 3 &&
   sfxPriorityFor('grabhold') === 3 &&
   sfxPriorityFor('airthrowkick') === 3,
  'Grab/Wurf = Dodge-Stufe');
// Slam ist der Treffer selbst (naechste Runde online-155),
// nicht der Wurf-Whiff.
ok(sfxPriorityFor('airthrowdownslam') === 6 &&
   sfxPriorityFor('upswingslam') === 6,
  'Slam = Hit-Stufe');
ok(sfxPriorityFor('hurthead') === 6 &&
   sfxPriorityFor('hurtbody') === 6 &&
   sfxPriorityFor('whipcrack') === 6,
  'Hurt/Peitschen-Treffer = Hit-Stufe');
ok(sfxPriorityFor('ladder') === 1 &&
   sfxPriorityFor('triple') === 1 &&
   sfxPriorityFor('doublejump') === 1,
  'Leiter/Triple = Bewegungs-Stufe');
// Jede registrierte Art hat eine Stufe 1..7.
const allKinds = [...new Set([...Object.values(SOUND_AUDIT),
  ...Object.keys(SFX_EXTRA_SPEC), ...Object.keys(PIXEL_SOUND_SPEC)])];
for (const k of allKinds) {
  const p = sfxPriorityFor(k);
  ok(p >= 1 && p <= 7, 'Stufe fuer ' + k);
  ok(soundPriorityFor(k) === p,
    'basic/music gleiche Stufe fuer ' + k);
}
// Queue-Verdraengung nutzt dieselbe Ordnung: voller Queue
// aus Schritten verdraengt ein Grab (3) einen Schritt (1),
// ein Schritt verdraengt kein Grab.
{
  const st = { moveSoundQueue: Array(32).fill('step') };
  bumpMoveSound(st, 'grab');
  ok(st.moveSoundQueue.includes('grab'),
    'Grab verdraengt Schritt in voller Queue');
  const st2 = { moveSoundQueue: Array(32).fill('grab') };
  bumpMoveSound(st2, 'step');
  ok(!st2.moveSoundQueue.includes('step'),
    'Schritt verdraengt kein Grab');
  const st3 = { moveSoundQueue: Array(32).fill('whiff') };
  bumpMoveSound(st3, 'whipcrack');
  ok(st3.moveSoundQueue.includes('whipcrack'),
    'Peitschen-Treffer verdraengt Whiff');
}
// Plan-Gain folgt derselben Ordnung.
{
  const plan = planSfxQueue(['jump', 'whiff', 'dodge', 'explosion',
    'missile', 'hit', 'bell'], { soundVolume: 0.7 });
  const gain = Object.fromEntries(plan.map(v => [v.kind, v.gain]));
  ok(gain.bell > gain.hit && gain.hit > gain.missile &&
     gain.missile > gain.explosion &&
     gain.explosion > gain.dodge && gain.dodge > gain.whiff &&
     gain.whiff > gain.jump, 'Plan-Gain = Hierarchie');
}

// --- Pixel-Sounds ---
const basic = fs.readFileSync(
  new URL('../src/basic.js', import.meta.url), 'utf8');
ok(basic.includes('pixelSoundPlan(kind)'),
  'Pixel-Sounds in playMoveSound verdrahtet');
for (const [kind, spec] of Object.entries(PIXEL_SOUND_SPEC)) {
  const plan = pixelSoundPlan(kind);
  ok(plan.length === spec.notes.length, kind + ' Stufen');
  ok(plan.every(note => note.type === 'square' && !note.glide),
    kind + ' Square ohne Glide');
  ok(plan.every((note, i) => i === 0 || note.at > plan[i - 1].at),
    kind + ' Stufen nacheinander');
  ok(plan.at(-1).at + plan.at(-1).dur <= 0.45,
    kind + ' kurz (<0,45 s)');
  // Pixel-Arten bleiben Belohnung, nie ueber Hit-Stufe.
  ok(sfxPriorityFor(kind) < sfxPriorityFor('hit'),
    kind + ' unter Hit-Stufe');
}
ok(pixelSoundPlan('smash') === null &&
   pixelSoundPlan('jump') === null,
  'Kampf/Bewegung kein Pixel-Sound');
// Tote Specs (Register seit online-155 bereinigt) auch aus
// der Abspiel-Spec entfernt: kein coin3/itembox/chestclose.
for (const dead of ['coin3', 'itembox', 'chestclose'])
  ok(!basic.includes(dead + ':['), 'tote Spec entfernt: ' + dead);

console.log('maps-sound-depth-pixel', n, 'ok');
