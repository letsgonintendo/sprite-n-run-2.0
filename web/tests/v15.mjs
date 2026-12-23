// V15: Realistic Pixel Art style pass (Leon, three references).
// Bright maps lush nature/treehouses/lake, dark maps neon dusk,
// detailed portraits + 16 collection sprites, reference database.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const renderSrc = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
ok((index.match(/V1[56]/g) || []).length >= 3, 'Version in Titel/HUD/Logo');
ok(/sprite-n-run-v1[56]/.test(sw), 'SW-Cache Version');
ok(!/url\(\s*['"]?https?:/i.test(css), 'Menü-CSS ohne externe Bilder');
ok(/V1[56]/.test(css), 'Menüstil vorhanden');
ok(!renderSrc.includes('B7AC4C73') && !renderSrc.includes('C6EA87CE') &&
   !renderSrc.includes('D41BDFF0'), 'Referenzbilder nicht eingebettet');

const { COURSES } = await import('../src/courses.js');
const config = await import('../src/config.js');
const render = await import('../src/render.js');
const V = render.__v9Visual;
ok(V.STYLE_V15 && V.STYLE_V15.crispBake, 'STYLE_V15 Crisp-Cluster-Bake');
ok(COURSES.length === 17, '17 Maps');
const duskIds = new Set(['cybercity', 'night', 'ghosthouse', 'fortress',
  'cave', 'underground', 'volcano']);
for (const course of COURSES) {
  const theme = V.themeOf({ course });
  ok(theme.accent2, `${course.id}: accent2 gesetzt`);
  const info = V.styleV15Info(theme);
  ok(info && info.deco === theme.deco, `${course.id}: Style-Info ${info?.deco}`);
  if (duskIds.has(course.id)) ok(info.dusk, `${course.id}: Neon-Dämmerung`);
  ok(info.features.length >= 5, `${course.id}: Stil-Features`);
}
ok(V.styleV15Info('cybercity').dusk, 'Cyberpunk = düster/neon');
ok(!V.styleV15Info('flowers').dusk, 'Grasland = hell/natürlich');

// Stub canvas/document for portrait + collection bakes and renderer.
const counter = { ops: 0 };
function recordingCtx() {
  const grad = { addColorStop() {} };
  return new Proxy({}, {
    get(t, prop) {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient')
        return () => grad;
      if (prop === 'createImageData')
        return (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
      if (prop === 'measureText') return s => ({ width: String(s).length * 8 });
      if (prop in t) return t[prop];
      return () => { counter.ops++; };
    },
    set(t, prop, v) { t[prop] = v; return true; }
  });
}
const makeCanvas = () => ({ width: 0, height: 0, style: {},
  getContext: () => recordingCtx() });
globalThis.document = { createElement: makeCanvas };
let fakeNow = 1000;
globalThis.performance = { now: () => (fakeNow += 1000 / 60) };

ok(config.CHARACTERS.length === 16, '16 Charaktere');
for (const ch of config.CHARACTERS) {
  const p = V.portraitBake(ch.id, { frame: 'select', crop: 'bust' });
  ok(p && p.width >= 300 && p.height >= 200,
    `${ch.id}: Porträt ${p?.width}x${p?.height}`);
  const c1 = V.collectionSpriteBake(ch.id, 0);
  const c2 = V.collectionSpriteBake(ch.id, 1);
  ok(c1 && c2 && c1 !== c2, `${ch.id}: Collection 2 Frames`);
  ok(V.COLLECTION_V15[ch.id], `${ch.id}: Collection-Art ${V.COLLECTION_V15[ch.id]}`);
  const before = counter.ops;
  V.drawCollectionSprite(recordingCtx(), ch.id, 100, 100, 64, 1.25);
  ok(counter.ops > before, `${ch.id}: Collection zeichnet`);
}
ok(V.portraitBake('gibtsnicht') === null, 'Unbekanntes Porträt = null');
ok(Array.isArray(V.COMBAT_POSES) && V.COMBAT_POSES.length >= 12,
  `Kampf-Posen ${V.COMBAT_POSES?.length}`);
for (const ch of config.CHARACTERS) {
  for (const pose of ['punch1','punch3','up','down','charge','shield',
      'special','hurt','ko','win','crouch']) {
    const before = counter.ops;
    V.drawCombatPose(recordingCtx(), ch.id, pose, 0.48, 100, 220, 150, 1,
      ch.id === 'eduard' ? { form: 3 } : {});
    ok(counter.ops > before, `${ch.id}: Kampfpose ${pose}`);
  }
}
{
  const gameSrc = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
  ok(gameSrc.includes('0.75'), 'Duck-Hitbox 75% Standhöhe');
  ok(!/crouch[^\n]*0\.68|sneak[^\n]*0\.68/.test(gameSrc),
    'Keine alte 68%-Duck-Hitbox');
}
ok(V.collectionCacheSize() <= 40, 'Collection-Cache begrenzt');

// Renderer steady-state ops budget across all 17 maps (after bake warmup).
{
  const { createMatch } = await import('../src/game.js');
  const renderer = render.createRenderer(makeCanvas(), null);
  renderer.setViewport(1280, 720);
  let worst = 0, worstId = '';
  for (const course of COURSES) {
    const match = createMatch({ mode: 'cpu', course: course.id,
      characters: ['leon', 'mori'], seed: 15015 });
    match.state = 'playing'; match.countdown = 0; match.elapsed = 8;
    for (let i = 0; i < 4; i++) { match.elapsed += 1 / 60; renderer.draw(match); }
    const before = counter.ops;
    const t0 = Date.now();
    for (let i = 0; i < 20; i++) { match.elapsed += 1 / 60; renderer.draw(match); }
    const ops = (counter.ops - before) / 20;
    if (ops > worst) { worst = ops; worstId = course.id; }
    ok(ops < 9500, `${course.id}: ${Math.round(ops)} Ops/Frame steady`);
    console.log(`  ${course.id}: ${Math.round(ops)} Ops/Frame, 20 Frames Stub ${Date.now() - t0}ms`);
  }
  console.log(`  Worst-Case: ${worstId} ${Math.round(worst)} Ops/Frame`);
  ok(renderer.setQuality('lite') === 0.45, 'Adaptiver Scaler lite');
}

// Reference database: many references, one variant per map, no embedding.
{
  const db = JSON.parse(readFileSync(
    new URL('../referenzen/index.json', import.meta.url), 'utf8'));
  const text = JSON.stringify(db);
  const urls = text.match(/https?:\/\/[^" ]+/g) || [];
  ok(urls.length >= 200, `Referenz-Datenbank ${urls.length} URLs`);
  const umg = readFileSync(new URL('../referenzen/umgebungen.md', import.meta.url), 'utf8');
  const variantRows = umg.split('\n').filter(l =>
    /^\| (Grasland|Untergrund|Eis|Portal|Schloss|Geisterhaus|Festung|Wolken|Wüste|Dschungel|Strand|Vulkan|Pilzwald|Nacht|Höhle|Cyberpunk|Weihnachtsmarkt)/.test(l));
  ok(variantRows.length === 17, `17 einmalige Map-Varianten (${variantRows.length})`);
  const readme = readFileSync(new URL('../referenzen/README.md', import.meta.url), 'utf8');
  ok(/wiederholung/i.test(readme) && /copyright|urheber/i.test(readme),
    'Anti-Wiederholung + Copyright-Regeln');
}
console.log(`\nV15: ${n} ok`);
