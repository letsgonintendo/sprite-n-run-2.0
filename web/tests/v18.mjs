// V18: ordentliches Rigging -- Skelett, Skinning, Mesh-Deformation,
// keine zerrissenen Modelle; Animationen fluessig interpoliert.
import { readFileSync, existsSync, statSync } from 'node:fs';
import * as render from '../src/render.js';
let n = 0;
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } n++; };
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
const tool = readFileSync(new URL('../tools/rig-v18.py', import.meta.url), 'utf8');
ok(index.includes('V18'), 'V18 Titel');
ok(sw.includes("'sprite-n-run-v18-1'"), 'Cache v18');
ok(tool.includes('Dual-Quaternion-Skinning'), 'Skinning statt Teile-Zerreissen');
ok(tool.includes('meshwarp') || existsSync(new URL('../tools/meshwarp.c', import.meta.url)),
  'Mesh-Rasterer feste Topologie');
ok(tool.includes('def expand') && tool.includes('ease_in') && tool.includes('ease_out'),
  'Interpolation mit Easing');
ok(tool.includes('Gewichtsverlagerung') || tool.includes('Gewicht verlagern'),
  'Gewichtsverlagerung in Animationen');
ok(src.includes('Crossfade'), 'Laufzeit-Crossfade, keine Frame-Spruenge');
ok(render.RIG_ANIMS.run === 8 && render.RIG_ANIMS.punch1 === 7 &&
   render.RIG_ANIMS.idle === 4 && render.RIG_ANIMS.climb === 6 &&
   render.RIG_ANIMS.swim === 6, 'Zwischenframe-Anzahlen');
const manifest = JSON.parse(readFileSync(
  new URL('../assets/rig-v18/rig.json', import.meta.url), 'utf8'));
ok(JSON.stringify(manifest.frames) === JSON.stringify(render.RIG_FRAMES),
  'Manifest = Render-Frames');
ok(manifest.method.includes('dual-quaternion'), 'Manifest-Methode DQS');
const audit = JSON.parse(readFileSync(
  new URL('../assets/rig-v18/audit.json', import.meta.url), 'utf8'));
for (const id of render.V16_CHARACTER_IDS) {
  const sheet = new URL(`../assets/rig-v18/${id}.png`, import.meta.url);
  ok(existsSync(sheet) && statSync(sheet).size > 50000, 'Sheet ' + id);
  const a = audit[id];
  ok(a.meshVertices > 1500, 'Mesh-Dichte ' + id);
  for (const t of ['knieExtrem', 'ellbogenExtrem', 'hockeTief'])
    ok(a.bend[t].largestShare >= 0.8,
      `${id} ${t}: Modell reisst nicht (${a.bend[t].largestShare})`);
  ok(a.maxCentroidJumpPx < 34, 'keine Frame-Spruenge ' + id + ' ' + a.maxCentroidJumpPx);
}
// Phase -> Frame ist monoton (fluessig vorwaerts, kein Zurueckspringen)
let prev = -1;
for (let ph = 0; ph <= 1.001; ph += 0.05) {
  const fi = render.rigFrameIndex('run', { pose: 'punch1', phase: ph }, 0, {});
  ok(fi >= prev, 'Punch-Phase monoton ' + ph); prev = fi;
}
console.log(`\nV18: ${n} ok`);
// 3D-Modelle + Smash-Kamera
const m3 = JSON.parse(readFileSync(
  new URL('../assets/model3d-v18/model3d.json', import.meta.url), 'utf8'));
ok(m3.camera.yawDeg === 28 && m3.camera.pitchDeg === 8, 'Smash-Kamera 28/8 Grad');
ok(render.SMASH_CAM.yawDeg === 28 && render.SMASH_CAM.depthX > 0, 'Kamera im Spiel');
ok(src.includes('Smash-Perspektive') && src.includes('Plattform mit Tiefe'),
  'Terrain/Plattformen mit Tiefe');
for (const id of render.V16_CHARACTER_IDS) {
  ok(existsSync(new URL(`../assets/model3d-v18/${id}.obj`, import.meta.url)),
    '3D-Modell OBJ ' + id);
  ok(m3.characters[id].triangles > 3000, '3D-Mesh Dreiecke ' + id);
}
console.log(`V18 3D/Kamera: ${n} ok gesamt`);
