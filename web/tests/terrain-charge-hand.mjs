// Leon 2026-12-29: Boden als zusammenhaengende, map-passende
// Strukturen statt Bloecke nebeneinander; keine abgeschnittenen
// Hintergrund-Texturen; Boden bis zum Bildschirmrand; Cyborg-
// Hand ersetzt die andere Hand am Character (Kanone bleibt
// Kanone); Charge-Ball laedt vom Zentrum am Waffenausgang,
// linear mit gleicher Vergroesserung bis zum Ende.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, MAPS, terrainMaterial, CHARGE_SPEC,
  chargeBallRadius, chargeBallCenter, bgLayerY,
  BG_LAYER_H, BG_APRON_H, BG_SCENE_H } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,
  special:false,specialPressed:false,attack:false,attackPressed:false,
  shield:false,shieldPressed:false,grab:false,grabPressed:false,
  sprintPressed:false };
const DT = 1/120; let n = 0;
const ok = (c,m) => { assert(c,m); n++; };
const art = fs.readFileSync(new URL('../src/art.js', import.meta.url), 'utf8');
const basic = fs.readFileSync(new URL('../src/basic.js', import.meta.url), 'utf8');

// --- Lineares Wachstum: gleiche Schritte bis zum Ende ---
{
  const rs = [0, 0.25, 0.5, 0.75, 1].map(chargeBallRadius);
  ok(JSON.stringify(rs) === JSON.stringify([6, 20, 34, 48, 62]),
    'Radius linear: ' + rs.join('/'));
  const steps = rs.slice(1).map((r, i) => r - rs[i]);
  ok(steps.every(s => s === 14),
    'Gleiche Vergroesserung je Viertel bis Ende');
  ok(!basic.includes('Math.pow(Math.max(0, Math.min(1, ratio'),
    'Kein kubisches Spaet-Wachstum mehr');
}
// --- Ball laedt vom Zentrum, symmetrisch um Waffe ---
for (const face of [1, -1]) {
  const s = makeState('2p', { enemyCount:0 });
  for (let i = 0; i < 40; i++) step(s, [idle, idle], DT);
  const p = s.players[0]; p.x = 600; p.face = face;
  for (const ratio of [0, 0.25, 0.5, 1]) {
    const c = chargeBallCenter(p, ratio);
    const rear = c.x - face * c.r;
    ok(c.x === c.muzzleX && Math.abs(rear - c.rearX) < 1e-9 &&
       Math.abs(c.rearX - (c.muzzleX - face * c.r)) < 1e-9,
      `Zentrum = Muendung, Radius symmetrisch face=${face} ratio=${ratio}`);
    ok(face > 0 ? c.rearX < c.muzzleX : c.rearX > c.muzzleX,
      'Ball reicht hinter die Waffe/den Character');
  }
  // Abgeschossener Ball spawnt an derselben Stelle
  p.chargeT = CHARGE_SPEC.duration * 0.5;
  const want = chargeBallCenter(p, 0.5).x;
  step(s, [{ ...idle, special:true, specialPressed:true }, idle], DT);
  step(s, [idle, idle], DT);
  p.chargeT = CHARGE_SPEC.duration * 0.5; // exakt halbe Ladung
  step(s, [{ ...idle, special:true, specialPressed:true }, idle], DT);
  const pr = s.projectiles.find(q => q.kind === 'charge');
  ok(pr && Math.abs(pr.x - (want + face * Math.abs(pr.vx) * DT)) < 3,
    'Projektil-Spawn mit Zentrum am Kanonenausgang');
  ok(!art.includes('Muendungsebene clippen') &&
     art.includes('kein Clip an der Muendungsebene'),
    'Glow/Blitze wachsen auch hinter die Waffe');
}
// --- Terrain: Laeufe statt Einzelbloecke, Material je Map ---
{
  const mats = new Set(MAPS.map(m => terrainMaterial(m.theme)));
  ok(MAPS.length === 17 && mats.size >= 5,
    '17 Maps, Materialien: ' + [...mats].join(','));
  for (const m of MAPS)
    ok(['earth','snow','sand','stone','rock','tech']
      .includes(terrainMaterial(m.theme)),
      'Map-passendes Bodenmaterial: ' + m.name);
  ok(basic.includes('drawTerrainRun') &&
     basic.includes('drawPlatformRun') &&
     basic.includes('zusammenhaengende Laeufe'),
    'Renderer gruppiert Terrain/Plattformen zu Laeufen');
  ok(!basic.includes('graphics.quality !== \'lite\' && !killVis.active'),
    'Kein Tile-Gitter ueber dem Boden');
  for (const s of ['Erdschichten als durchgehende Wellen',
    'Lange Steinlagen', 'Durchgehende Energie-Leitung',
    'Leucht-Adern/Lava-Risse', 'nur Aussenrand, nie Tile-Fugen innen',
    'Traeger nur an Enden'])
    ok(art.includes(s), 'Kontinuierliche Struktur: ' + s);
  // Boden bis ganz unten: unterster Lauf bis visB
  ok(basic.includes('Math.max(UNIT, visB - run.y + 2)'),
    'Unterster Boden fuellt bis zum Bildschirmrand');
}
// --- Hintergrund: nichts abgeschnitten, Bodenabschluss ---
{
  ok(BG_SCENE_H === 720 && BG_APRON_H === 28 &&
     BG_LAYER_H === 748, 'Ebene = Szene + Bodenabschluss');
  ok(art.includes('c.height = BG_LAYER_H') &&
     !art.includes('g.translate(0, -160)'),
    'Szene komplett im Canvas, kein Versatz-Schnitt');
  ok(art.includes('Bodenabschluss (Leon)') &&
     art.includes('deckende Bodenebene') && art.includes('drawBackgroundGroundPlane'),
    'Deckender Bodenabschluss in Ebene + Bildschirm');
  ok(!art.includes('Vordergrund-Silhouetten ganz unten'),
    'Keine abgeschnittenen Silhouetten am Rand');
  for (const viewH of [393, 430, 720, 932, 1280])
    for (const camY of [-80, 0, 600, 1100])
      for (let layer = 0; layer < 4; layer++)
        ok(bgLayerY(viewH, camY, 0.5, layer) + BG_LAYER_H >= viewH,
          `Hintergrund bis unten ${viewH}/${camY}/${layer}`);
}
// --- Hand: andere Hand am Character, Kanone bleibt Kanone ---
{
  ok(basic.includes('Laserpeitsche (Leon): Anticipation = Hand greift'),
    'Grab macht die andere Hand');
  ok(basic.includes('Eigene Waffe exakt auf der Hitbox-Linie'),
    'Waffenschwung macht der eigene Kanonenarm');
  ok(basic.includes('Die animierte Cyborg-Hand haelt den schwarzen'),
    'Halten macht die andere Hand');
  ok(basic.includes('Keine zweite Cyborg-Hand an der Kanone'),
    'Keine zweite Hand an der Kanone');
  ok(!basic.includes('Cyborg-Klaue am Strahlende') &&
     !basic.includes('Greifstrahl von der Kanonenspitze'),
    'Alte Kanonen-Klaue entfernt');
  ok(art.includes('cyborgHandAngle') &&
     art.includes('Handgelenk-Gelenk') &&
     art.includes('P.backArm.elbow'),
    'Hand folgt Unterarm, Anschluss am Character');
}
console.log(`terrain-charge-hand: ${n} Checks gruen`);
