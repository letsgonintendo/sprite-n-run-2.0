// V9 Paket B visual tests: background strip seams (pixel-exact pad
// columns in headless Chrome when available), tile coverage, fragile
// brick crack stages, Nova (cyberpunk) frames, and the CSS contract
// (category/pause bars, pixel-flame start bar, compact character
// select, mapping table, neon-orange indicator, no dashed outlines).
import assert from 'node:assert';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };

// --- pure logic: tile coverage + brick stages (no DOM needed) --------
const { __v9Visual } = await import('../src/render.js');
const { STRIP_W, STRIP_PAD, stripTilePositions, brickStage } = __v9Visual;
ok(STRIP_W === 1536 && STRIP_PAD >= 4, 'strip geometry');
for (const factor of [0.06, 0.16, 0.36, 0.62, 1.22]) {
  for (const camX of [0, 1, 137.37, 1535.9, 1536, 4000.5, 12345.678]) {
    for (const viewW of [640, 1280, 1920]) {
      const xs = stripTilePositions(camX, factor, viewW);
      ok(xs.length >= 2, 'tiles exist');
      ok(xs[0] - STRIP_PAD <= camX, `left coverage f=${factor} cam=${camX}`);
      ok(xs[xs.length - 1] + STRIP_W + STRIP_PAD >= camX + viewW, 'right coverage');
      for (let i = 1; i < xs.length; i++) {
        ok(Math.abs(xs[i] - xs[i - 1] - STRIP_W) < 1e-9, 'tile spacing exactly STRIP_W');
      }
    }
  }
}
ok(brickStage(null) === 0 && brickStage({}) === 0, 'brick stage default');
ok(brickStage({ crack: 0 }) === 0 && brickStage({ crack: 0.3 }) === 1 &&
   brickStage({ crack: 0.9 }) === 2 && brickStage({ crack: 2 }) === 2, 'brick crack 0..1/stage');
ok(brickStage({ hp: 3, maxHp: 3 }) === 0 && brickStage({ hp: 2, maxHp: 3 }) === 1 &&
   brickStage({ hp: 1, maxHp: 3 }) === 2 && brickStage({ hp: 0 }) === 2, 'brick hp stages');
ok(brickStage({ cracked: true }) === 1, 'brick cracked flag');

// --- pixel art: fragile brick + Nova ----------------------------------
const pixelart = await import('../src/pixelart.js');
for (const name of ['brick', 'brickCrack1', 'brickCrack2']) {
  const f = pixelart.TILES.frames[name];
  ok(f && f.length === 16 && f.every(r => r.length === 16), `${name} 16x16`);
}
ok(JSON.stringify(pixelart.TILES.frames.brick) !==
   JSON.stringify(pixelart.TILES.frames.brickCrack1), 'crack1 differs');
ok(JSON.stringify(pixelart.TILES.frames.brickCrack1) !==
   JSON.stringify(pixelart.TILES.frames.brickCrack2), 'crack2 differs');
const nova = pixelart.CHARACTERS.cyberpunk;
ok(nova && nova.palette === 'cyberpunk' && pixelart.PALETTES.cyberpunk, 'nova palette');
const frameNames = ['idle','walkA','walkB','runA','runB','skid','jump','fall',
  'spinA','spinB','wall','crouch','sneakA','sneakB','pound','stun','win',
  'land','push','drink','climb','select'];
for (const name of frameNames) {
  const f = nova.frames[name];
  ok(f && f.length === 36 && f.every(r => r.length === 30), `nova ${name} 30x36`);
  ok(f.join('').split('').some(ch => ch !== '.'), `nova ${name} not empty`);
}
ok(new Set(frameNames.map(name => nova.frames[name].join('|'))).size === 22,
  'nova frames all distinct');
ok(Object.keys(pixelart.CHARACTERS).length >= 13, '13 characters in pixelart');

// --- CSS contract ------------------------------------------------------
const css = readFileSync(join(root, 'styles.css'), 'utf8');
const cssChecks = [
  ['--indicator: #ff7a00', 'neon-orange indicator variable'],
  ['--indicator-hot: #ff8c1a', 'indicator hot variant'],
  ['.cat-bar', 'category bars'],
  ['grayscale(.94)', 'unselected bars grey/BW'],
  ['cat-sheen', 'selected bar sheen animation'],
  ['#screenPause .menu-item', 'pause menu bars'],
  ['.start-flame-bar', 'start flame bar class'],
  ['flame-lick-up', 'pixel flame tongues up'],
  ['steps(3)', 'stepped pixel flame animation'],
  ['.char-card--compact', 'compact character cards'],
  ['--char-color', 'per-character colour variable'],
  ['nth-child(13)', '13th character (Nova) colour'],
  ['char-cyberpunk', 'cyberpunk card colour'],
  ['char-pop', 'fat select pop animation'],
  ['char-sparkles', 'select sparkle particles'],
  ['.mapping-table', 'mapping table'],
  ['.mapping-row.focus-row', 'mapping focus row'],
  ['.mapping-head', 'mapping head row'],
  ['nth-child(even)', 'mapping zebra rows'],
  ['.bind-delete', 'red X delete'],
  ['.bot-level-bar', 'bot level bar'],
  ['no dashed outline frames', 'dashed-outline removal block'],
];
for (const [needle, msg] of cssChecks) ok(css.includes(needle), `css: ${msg}`);
// Focus indicator must be orange, not gold, in the V9 block.
const v9css = css.slice(css.indexOf('V9 Paket B'));
ok(!/outline:[^;]*#ffd83d/.test(v9css), 'no gold focus outline in V9 css');
ok((v9css.match(/var\(--indicator\)/g) || []).length >= 12, 'indicator used throughout');

// --- render.js contract -------------------------------------------------
const renderSrc = readFileSync(join(root, 'src/render.js'), 'utf8');
for (const [needle, msg] of [
  ['STRIP_PAD', 'padded strips'],
  ['STRIP_OVERFLOW', 'overflow-wrap seam fix'],
  ["'cybercity'", 'cybercity deco'],
  ['neonGlyphs', 'neon sign glyphs'],
  ["kind: 'rain'", 'rain particles'],
  ['brickCrack2', 'brick crack stages drawn'],
  ["base === 'cyberpunk'", 'nova neon trail'],
]) ok(renderSrc.includes(needle), `render: ${msg}`);
ok(!/shadowBlur\s*=/.test(renderSrc), 'no shadowBlur (iPhone performance)');

// --- headless-Chrome pixel seam test ------------------------------------
// Renders every course's strips and checks the pad columns are pixel-
// identical copies of the opposite edge, plus edge continuity.
function findChrome() {
  const candidates = [process.env.CHROME_BIN, '/opt/meta-chromium/chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  return candidates.find(c => c && existsSync(c)) || null;
}
const chrome = findChrome();
async function seamStructureTest() {
  // Recording canvas stub verifies the triple-paint offsets and the
  // wrapped pad-column copies per layer.
  const calls = [];
  const grad = { addColorStop() {} };
  const ctxStub = () => new Proxy({}, {
    get(t, prop) {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => grad;
      if (prop === 'measureText') return () => ({ width: 10 });
      if (prop in t) return t[prop];
      return (...args) => { calls.push([prop, ...args]); };
    },
    set(t, prop, v) { t[prop] = v; return true; }
  });
  globalThis.document = {
    createElement: () => ({ width: 0, height: 0, getContext: () => ctxStub() })
  };
  const { stripsFor, moodOf, themeOf } = __v9Visual;
  const { COURSES } = await import('../src/courses.js');
  for (const course of COURSES) {
    calls.length = 0;
    const theme = themeOf({ course });
    const strips = stripsFor(theme, theme.deco, moodOf(theme));
    ok(Object.keys(strips).length === 5, `${course.id}: 5 strips`);
    const translates = calls.filter(c => c[0] === 'translate').map(c => c[1]);
    ok(translates.filter(v => v === 640).length >= 5,
      `${course.id}: painter offset by STRIP_OVERFLOW for every layer`);
    const wrapCopies = calls.filter(c => c[0] === 'drawImage' && c.length === 10 &&
      (c[6] === 0 || c[6] === STRIP_W - 640));
    ok(wrapCopies.length >= 10, `${course.id}: overflow wrapped to opposite edge`);
    const padCopies = calls.filter(c => c[0] === 'drawImage' && c.length === 10);
    ok(padCopies.length >= 10, `${course.id}: wrapped pad columns copied`);
  }
  console.log('v9-visual seam: recording-stub structure test ' +
    '(pixel test runs where Chrome is available)');
}
if (!chrome) {
  await seamStructureTest();
} else {
  const dir = mkdtempSync(join(tmpdir(), 'v9-seam-'));
  const harness = join(dir, 'seam.html');
  const renderUrl = pathToFileURL(join(root, 'src/render.js')).href;
  const coursesUrl = pathToFileURL(join(root, 'src/courses.js')).href;
  writeFileSync(harness, `<!doctype html><meta charset="utf-8"><body><pre id="out">RUNNING</pre>
<script type="module">
import { __v9Visual } from '${renderUrl}';
import { COURSES } from '${coursesUrl}';
const { STRIP_W, STRIP_PAD, stripsFor, moodOf, themeOf } = __v9Visual;
const results = [];
for (const course of COURSES) {
  const theme = themeOf({ course });
  const strips = stripsFor(theme, theme.deco, moodOf(theme));
  for (const [layer, img] of Object.entries(strips)) {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const data = g.getImageData(0, 0, img.width, img.height).data;
    const px = (x, y) => { const i = (y * img.width + x) * 4;
      return [data[i], data[i+1], data[i+2], data[i+3]]; };
    let padMismatch = 0, maxEdgeJump = 0, edgeJumpSum = 0;
    for (let y = 0; y < img.height; y++) {
      for (let k = 0; k < STRIP_PAD; k++) {
        const l = px(k, y), r = px(STRIP_PAD + STRIP_W - STRIP_PAD + k, y);
        const rr = px(STRIP_PAD + STRIP_W + k, y), ll = px(STRIP_PAD + k, y);
        if (l.join() !== r.join() || rr.join() !== ll.join()) padMismatch++;
      }
      const a = px(STRIP_PAD + STRIP_W - 1, y), b = px(STRIP_PAD, y);
      const jump = Math.abs(a[0]-b[0]) + Math.abs(a[1]-b[1]) +
                   Math.abs(a[2]-b[2]) + Math.abs(a[3]-b[3]);
      maxEdgeJump = Math.max(maxEdgeJump, jump); edgeJumpSum += jump;
    }
    results.push({ course: course.id, deco: theme.deco, layer,
      w: img.width, padMismatch, maxEdgeJump,
      meanEdgeJump: +(edgeJumpSum / img.height).toFixed(2) });
  }
}
document.getElementById('out').textContent =
  'SEAMJSON:' + JSON.stringify(results);
</script></body>`);
  let dom = '';
  try {
    dom = execFileSync(chrome, [
    '--headless=new', '--disable-gpu', '--no-sandbox',
    '--allow-file-access-from-files', '--virtual-time-budget=20000',
    '--dump-dom', pathToFileURL(harness).href
    ], { encoding: 'utf8', timeout: 60000 });
  } catch (e) {
    console.log('v9-visual: Chrome present but not runnable here, ' +
      'falling back to seam structure test');
    dom = '';
    await seamStructureTest();
  }
  if (dom) {
  const m = dom.match(/SEAMJSON:(\[.*?\])</s) || dom.match(/SEAMJSON:(\[.*\])/s);
  ok(m, 'chrome seam harness produced results');
  const results = JSON.parse(m[1].replace(/&quot;/g, '"'));
  ok(results.length >= 75, `strips rendered for all maps (${results.length})`);
  const decos = new Set(results.map(r => r.deco));
  ok(decos.has('cybercity'), 'cybercity strips included');
  for (const r of results) {
    ok(r.w === STRIP_W + STRIP_PAD * 2, `${r.course}/${r.layer} padded width`);
    ok(r.padMismatch === 0,
      `${r.course}/${r.layer} pad columns pixel-identical (mismatch=${r.padMismatch})`);
  }
  const worst = results.reduce((a, b) => b.meanEdgeJump > a.meanEdgeJump ? b : a);
  console.log(`v9-visual seam: ${results.length} strips, ${decos.size} decos, ` +
    `pad mismatches 0, worst mean edge jump ${worst.meanEdgeJump} ` +
    `(${worst.course}/${worst.layer})`);
  }
}

console.log(`v9-visual: ${n} assertions passed`);

// --- V9 animation pose transitions (headless logic tests) -------------
{
  const { createPoseState, stepPose } = __v9Visual;
  const P = over => ({ index: 0, facing: 1, vx: 0, vy: 0, grounded: true, ...over });
  const run = (seq) => {
    const st = createPoseState(); const out = [];
    seq.forEach(([t, over]) => out.push(stepPose(st, P(over), t)));
    return out;
  };
  // idle -> walk -> run with hysteresis (no flicker at thresholds)
  let o = run([[0, {}], [0.1, { vx: 120 }], [0.2, { vx: 420 }],
    [0.3, { vx: 320 }], [0.4, { vx: 200 }], [0.5, { vx: 20 }], [0.6, { vx: 0 }]]);
  ok(o.map(x => x.pose).join() === 'idle,walk,run,run,walk,walk,idle',
    'locomotion hysteresis: ' + o.map(x => x.pose).join());
  // jump -> apex -> fall sequence, apex held around vy=0
  o = run([[0, { grounded: false, vy: -700 }], [0.15, { grounded: false, vy: -200 }],
    [0.3, { grounded: false, vy: -40 }], [0.4, { grounded: false, vy: 60 }],
    [0.5, { grounded: false, vy: 420 }], [0.65, { grounded: true, landTimer: 0.18 }],
    [0.72, { grounded: true, landTimer: 0.1 }], [0.9, { grounded: true }]]);
  ok(o.map(x => x.pose).join() === 'jump,jump,apex,apex,fall,land,land,idle',
    'jump/apex/fall/land: ' + o.map(x => x.pose).join());
  ok(o[5].events.includes('land'), 'land event fired');
  ok(o[5].squashY < 1 && o[0].squashY > 1, 'land squash vs jump stretch');
  ok(o[2].blendFrom === 'jump' && o[2].blendAlpha > 0, 'pose crossfade blend');
  // pound hover -> pound -> cancel into jump
  o = run([[0, { grounded: false, poundHover: 0.2, vy: 0 }],
    [0.2, { grounded: false, groundPounding: true, vy: 900 }],
    [0.35, { grounded: false, vy: -650 }]]);
  ok(o.map(x => x.pose).join() === 'poundHover,pound,jump', 'pound sequence');
  ok(o[2].events.includes('poundCancel'), 'pound-cancel event');
  // wall slide, climb, swim, skid, crouch/sneak, push, drink, stun, win
  const singles = [
    [{ grounded: false, wallSliding: true, wallDir: 1, vy: 160 }, 'wall'],
    [{ climbing: true, grounded: false, vy: -120 }, 'climb'],
    [{ inWater: true, grounded: false, vx: 90 }, 'swim'],
    [{ skidding: true, vx: -260 }, 'skid'],
    [{ crouching: true, vx: 0 }, 'crouch'],
    [{ crouching: true, vx: 90 }, 'sneak'],
    [{ pushTimer: 0.2 }, 'push'],
    [{ consumeTimer: 0.4 }, 'drink'],
    [{ pickupTimer: 0.2 }, 'pickup'],
    [{ stun: 0.8, vx: 400 }, 'stun'],
    [{ winPose: true }, 'win'],
    [{ grounded: false, flipTimer: 0.3, vy: -300 }, 'spin'],
  ];
  for (const [over, want] of singles) {
    const st = createPoseState();
    ok(stepPose(st, P(over), 0).pose === want, `pose ${want}`);
  }
  // frame timing coupled to speed: faster run flips frames more often
  const flips = (vx) => {
    const st = createPoseState(); let last = null, count = 0;
    for (let i = 0; i <= 60; i++) {
      const r = stepPose(st, P({ vx }), i / 60);
      if (last && r.frame !== last) count++;
      last = r.frame;
    }
    return count;
  };
  ok(flips(620) > flips(380), 'run frame rate scales with speed');
  ok(flips(200) >= 3, 'walk frames advance');
  console.log('v9-visual pose transitions: ok');
}
