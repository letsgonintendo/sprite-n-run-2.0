// V15 contact sheets from the real game code (sprites, renderer, menus).
// Usage: node tools/gen-v15-contact.mjs [outDir]
// Serves the project locally, renders three harness pages in headless
// Chrome and screenshots them. No reference artwork is used or embedded.
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const outDir = process.argv[2] ||
  join(root, '..', 'your_files', 'star-battle', 'assets-v15');
await mkdir(outDir, { recursive: true });

const harness = `<!doctype html><html lang="de"><head><meta charset="utf-8">
<link rel="stylesheet" href="/styles.css">
<style>
  *{box-sizing:border-box} body{margin:0;font-family:system-ui,sans-serif;
    background:linear-gradient(180deg,#0a7fb8,#19b8a6 45%,#0d5c46);color:#fff}
  h1{margin:0;padding:26px 34px 6px;font-size:44px;letter-spacing:.02em;
    text-shadow:0 3px 0 rgba(0,0,0,.35)}
  .sub{padding:0 34px 18px;font-size:20px;opacity:.92}
  .grid{display:grid;gap:18px;padding:0 28px 30px}
  .card{background:linear-gradient(180deg,rgba(10,38,64,.88),rgba(8,24,48,.94));
    border:4px solid #5a3a1e;border-radius:18px;padding:12px;
    box-shadow:0 8px 0 rgba(0,0,0,.28),inset 0 0 0 3px rgba(255,190,90,.55)}
  .card h2{margin:2px 4px 8px;font-size:21px}
  canvas{display:block;width:100%;height:auto;image-rendering:pixelated;
    border-radius:10px;background:#123}
  .frames{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
  .frames canvas{background:linear-gradient(180deg,#35c4e8,#a8ecff 55%,#3fae4a 56%,#1d6b35)}
  iframe{width:100%;aspect-ratio:16/9;border:0;border-radius:10px;background:#123}
</style></head><body>
<h1 id="title">Sprite n Run V15</h1><div class="sub" id="sub"></div>
<div class="grid" id="grid"></div>
<script type="module">
import { createMatch } from '/src/game.js';
import { createRenderer, __v9Visual } from '/src/render.js';
import { COURSES } from '/src/courses.js';
import * as config from '/src/config.js';
const sheet = new URLSearchParams(location.search).get('sheet') || 'maps';
const grid = document.getElementById('grid');
const card = (title) => {
  const el = document.createElement('section'); el.className = 'card';
  el.innerHTML = '<h2></h2>'; el.querySelector('h2').textContent = title;
  grid.appendChild(el); return el;
};
if (sheet === 'characters') {
  document.getElementById('title').textContent = 'V15 Charaktere';
  document.getElementById('sub').textContent =
    'Alle 16 Helden im detailreichen Pixel-Art-Stil: Auswahl, Lauf, Sprung, Sieg';
  grid.style.gridTemplateColumns = 'repeat(4,1fr)';
  const sprites = __v9Visual.buildSprites();
  for (const ch of config.CHARACTERS) {
    const el = card(ch.name);
    const row = document.createElement('div'); row.className = 'frames';
    el.appendChild(row);
    const frames = sprites[ch.id] || {};
    const portrait = __v9Visual.portraitBake(ch.id, { frame: 'select', crop: 'bust' });
    const shots = [portrait, frames.runA, frames.jump, frames.win];
    for (const img of shots) {
      const cv = document.createElement('canvas'); cv.width = 180; cv.height = 216;
      const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
      const src = img || frames.idle || frames.select;
      if (src) {
        const sc = Math.min(180 / src.width, 216 / src.height);
        c.drawImage(src, (180 - src.width * sc) / 2, 216 - src.height * sc,
          src.width * sc, src.height * sc);
      }
      row.appendChild(cv);
    }
  }
} else if (sheet === 'collection') {
  document.getElementById('title').textContent = 'V15 Collection-Sprites';
  document.getElementById('sub').textContent =
    'Alle 16 Arten detailreich neu gezeichnet: groß, klein und Minimap-Größe';
  grid.style.gridTemplateColumns = 'repeat(4,1fr)';
  for (const ch of config.CHARACTERS) {
    const def = config.COLLECTION_SPRITES[ch.id];
    const el = card(def.name + ' · ' + ch.name);
    const cv = document.createElement('canvas'); cv.width = 360; cv.height = 220;
    el.appendChild(cv);
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    const bg = c.createLinearGradient(0, 0, 0, 220);
    bg.addColorStop(0, '#1b2a5e'); bg.addColorStop(1, '#0d3b4a');
    c.fillStyle = bg; c.fillRect(0, 0, 360, 220);
    __v9Visual.drawCollectionSprite(c, ch.id, 105, 105, 190, 0.4);
    __v9Visual.drawCollectionSprite(c, ch.id, 255, 70, 72, 1.1);
    __v9Visual.drawCollectionSprite(c, ch.id, 320, 165, 40, 1.8);
  }
} else if (sheet === 'combat') {
  document.getElementById('title').textContent = 'V15 Kampf-Animationen';
  document.getElementById('sub').textContent =
    'Artikulierte Arme/Beine: Jab, Cross, Finisher, oben, unten, Charge, Schild, Spezial, Treffer, K.O., Sieg, Ducken';
  grid.style.gridTemplateColumns = 'repeat(2,1fr)';
  const poses = ['punch1','punch2','punch3','up','down','charge','shield',
    'parry','special','hurt','ko','win','crouch'];
  for (const ch of config.CHARACTERS) {
    const el = card(ch.name);
    const cv = document.createElement('canvas'); cv.width = 1560; cv.height = 300;
    el.appendChild(cv);
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    const bg = c.createLinearGradient(0, 0, 0, 300);
    bg.addColorStop(0, '#35c4e8'); bg.addColorStop(0.72, '#a8ecff');
    bg.addColorStop(0.73, '#3fae4a'); bg.addColorStop(1, '#1d6b35');
    c.fillStyle = bg; c.fillRect(0, 0, 1560, 300);
    poses.forEach((pose, i) => {
      const x = 72 + i * 118;
      __v9Visual.drawCombatPose(c, ch.id, pose, 0.48, x, 258, 132, 1,
        ch.id === 'eduard' ? { form: 3 } : {});
      c.fillStyle = 'rgba(6,24,40,.85)'; c.font = '700 13px system-ui';
      c.textAlign = 'center'; c.fillText(pose, x, 284);
    });
  }
} else if (sheet === 'menus') {
  document.getElementById('title').textContent = 'V15 Menüs, Start & Gewinner';
  document.getElementById('sub').textContent =
    'Üppige Natur, Holz und See mit Neon-Dämmerung: echte Spieloberflächen';
  grid.style.gridTemplateColumns = 'repeat(2,1fr)';
  const html = await (await fetch('/index.html')).text();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const views = [['Start-Screen','screenTitle'], ['Hauptmenü','screenMain'],
    ['Charakter-Auswahl','screenCharacter'], ['Gewinner-Screen','screenResult']];
  for (const [name, id] of views) {
    const el = card(name);
    const shot = document.createElement('div');
    shot.style.cssText = 'position:relative;height:620px;overflow:hidden;border-radius:10px;' +
      'background:linear-gradient(180deg,#19a8d8,#7fe0c8 55%,#1d7a46)';
    el.appendChild(shot);
    const sec = doc.getElementById(id).cloneNode(true);
    sec.classList.remove('hidden');
    sec.style.cssText += ';position:absolute;inset:0;margin:auto;max-height:100%;overflow:hidden';
    shot.appendChild(sec);
    if (id === 'screenCharacter') {
      const gridEl = sec.querySelector('#charCards') || sec;
      for (const ch of config.CHARACTERS.slice(0, 8)) {
        const b = document.createElement('button');
        b.className = 'char-card char-card--compact';
        b.style.setProperty('--char-color', ch.color || '#ffd83d');
        const cv = document.createElement('canvas');
        cv.className = 'char-sprite'; cv.width = 120; cv.height = 144;
        const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
        const img = __v9Visual.portraitBake(ch.id, { frame: 'select', crop: 'full' });
        if (img) g.drawImage(img, 0, 0, 120, 144);
        const nm = document.createElement('span');
        nm.className = 'char-name'; nm.textContent = ch.name;
        b.append(cv, nm); gridEl.appendChild(b);
      }
    }
    for (const cv of sec.querySelectorAll('canvas:not(.char-sprite)')) {
      const g = cv.getContext('2d'); if (!g) continue;
      g.imageSmoothingEnabled = false;
      const who = cv.id.includes('Hero2') ? 'mori'
        : cv.id.includes('Hero3') ? 'eduard' : 'leon';
      if (cv.id === 'titleFlame') {
        __v9Visual.drawCollectionSprite(g, 'leon', cv.width/2, cv.height/2, 110, 0.4);
      } else {
        const img = __v9Visual.portraitBake(who, { frame: 'win', crop: 'full' });
        if (img) g.drawImage(img, 0, 0, cv.width, cv.height);
      }
    }
    if (id === 'screenResult') {
      const w = sec.querySelector('#resultWinner');
      if (w) w.textContent = 'Leon gewinnt!';
      const st = sec.querySelector('#resultStats');
      if (st) st.textContent = 'Sprites 5 · K.O.s 3 · Zeit 1:24';
    }
    const sum = sec.querySelector('#menuSummary');
    if (sum) sum.textContent = 'Leon · Level 7 · Leon vs. Mori · Grasland';
  }
} else {
  document.getElementById('title').textContent = 'V15 Maps';
  document.getElementById('sub').textContent =
    'Helle Maps üppig-natürlich, düstere Maps in Neon-Dämmerung – echte Renderer-Bilder';
  grid.style.gridTemplateColumns = 'repeat(3,1fr)';
  for (const course of COURSES) {
    const el = card(course.name);
    const cv = document.createElement('canvas'); cv.style.aspectRatio = '16/9';
    el.appendChild(cv);
    const renderer = createRenderer(cv, null);
    renderer.setViewport(640, 360);
    renderer.setZoom(1.25);
    const match = createMatch({ mode: 'cpu', course: course.id,
      characters: ['leon', 'mori'], seed: 15015 });
    match.state = 'playing'; match.elapsed = 8.5; match.countdown = 0;
    renderer.draw(match);
    match.elapsed = 8.6; renderer.draw(match);
  }
}
document.title = 'READY ' + sheet;
</script></body></html>`;

const MIME = { '.html': 'text/html', '.js': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/__v15_contact.html') {
      res.writeHead(200, { 'content-type': 'text/html' });
      return res.end(harness);
    }
    const path = normalize(join(root, decodeURIComponent(url.pathname)));
    if (!path.startsWith(root)) { res.writeHead(403); return res.end(); }
    const body = await readFile(path);
    res.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const chrome = process.env.CHROME || '/opt/meta-chromium/chrome';
const onlySheet = process.argv[3];
const sheets = [
  ['characters', '01-charaktere-v15.png', 1680, 980],
  ['maps', '02-maps-v15.png', 1800, 3400],
  ['collection', '03-collection-v15.png', 1680, 1500],
  ['combat', '04-kampf-animationen-v15.png', 1800, 3450],
  ['menus', '05-menues-start-gewinner-v15.png', 1680, 1500],
];
try {
  for (const [sheet, file, w, h] of sheets.filter(x => !onlySheet || x[0] === onlySheet)) {
    const out = join(outDir, file);
    await new Promise((resolve, reject) => execFile(chrome, [
      '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
      '--disable-dev-shm-usage', '--no-first-run', '--mute-audio',
      '--force-device-scale-factor=1', `--window-size=${w},${h}`,
      `--virtual-time-budget=${sheet === 'menus' ? 3500 : 9000}`, `--screenshot=${out}`,
      `http://127.0.0.1:${port}/__v15_contact.html?sheet=${sheet}`,
    ], { timeout: 60000 }, (err, stdout, stderr) =>
      err ? reject(new Error(stderr || err.message)) : resolve(stdout)));
    const s = await stat(out);
    console.log(file, s.size, 'bytes');
  }
} finally { server.close(); }
