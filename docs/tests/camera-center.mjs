// Kamera (Leon): folgt jedem Spieler, Character immer exakt in
// der Mitte seines Screens (Vollbild + Split-Haelfte), horizontal
// und vertikal, ohne Nachlauf, Loop-Naht und FOV-sicher.
import assert from 'node:assert'; import fs from 'node:fs';
import { cameraForPlayer, cameraXForPlayer, cameraYForPlayer,
  splitScreenViewports, clampFov, makeState, WORLD } from '../src/basic.js';
const root = new URL('../', import.meta.url).pathname;
const basic = fs.readFileSync(root + 'src/basic.js', 'utf8');
const html = fs.readFileSync(root + 'index.html', 'utf8');
const sw = fs.readFileSync(root + 'sw.js', 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const eq = (a, b, m) => ok(Math.abs(a - b) < 1e-9, `${m}: ${a} != ${b}`);

// Bildschirmposition des Character-Mittelpunkts unter der echten
// Transform-Mathe aus drawWorld: Mitte + FOV*(Zeichenpunkt-Mitte-camY)
function screenPos(player, cam, viewW, viewH, fov) {
  const z = clampFov(fov);
  const dx = (player.x + player.w / 2) - cam.x; // Zeichen-X
  const dy = player.y + player.h / 2;           // Zeichen-Y
  return { x: viewW / 2 + z * (dx - viewW / 2),
           y: viewH / 2 + z * (dy - viewH / 2 - cam.y) };
}

const st = makeState('2p');
const [p1, p2] = st.players;
// Mitte-Tests in Map-Mitte (Arena 720 hoch): an Ober-/Unter-
// kante klemmt die Kamera (eigene Tests unten).
p1.y = 312; p2.y = 312; // Character-Mitte = 360 = Map-Mitte

// Vollbild (gegen CPU): P1 exakt Mitte, jedes FOV
for (const fov of [0.5, 0.75, 1, 1.25, 1.6]) {
  const cam = cameraForPlayer(p1, null, 1280, 720);
  const s = screenPos(p1, cam, 1280, 720, fov);
  eq(s.x, 640, `vollbild mitte x fov ${fov}`);
  eq(s.y, 360, `vollbild mitte y fov ${fov}`);
}
// Split: jeder exakt Mitte seiner Haelfte (640 breit)
const vps = splitScreenViewports(1280, 720, '2p');
for (const [i, p] of [p1, p2].entries()) {
  const cam = cameraForPlayer(p, null, vps[i].w, vps[i].h);
  const s = screenPos(p, cam, vps[i].w, vps[i].h, 1.25);
  eq(s.x, vps[i].w / 2, `split p${i + 1} mitte eigene haelfte x`);
  eq(s.y, 360, `split p${i + 1} mitte y`);
  eq(vps[i].x + s.x, i === 0 ? 320 : 960, `split p${i + 1} absolute mitte`);
}
// Kein Nachlauf: grosse Bewegung = Kamera sofort exakt drauf,
// nicht nur 22% Glaettung wie vorher (FOV 1.25, ungeklemmter
// Bereich der Arena: camY zwischen -72 und 72)
p1.x += 900; p1.y += 48; // rennen + fallen
let cam = cameraForPlayer(p1, 0, 1280, 720, 1.25);
eq(cam.x + 640, p1.x + p1.w / 2, 'kein nachlauf horizontal');
eq(cam.y + 360, p1.y + p1.h / 2, 'kein nachlauf vertikal');
eq(cameraXForPlayer(p1, 0, 1280), cam.x, 'cameraX exakt');
eq(cameraYForPlayer(p1, 720, 1.25), cam.y, 'cameraY exakt');
// Fallen/Landen: Mitte bleibt in jeder Hoehe
for (const y of [700, 900, 1200]) {
  p1.y = y;
  const c = cameraForPlayer(p1, cam.x, 1280, 720, 0.5);
  eq(screenPos(p1, c, 1280, 720, 0.5).y, 360, `mitte bei y=${y}`);
}
// Oberes Map-Ende (Leon): Kamera klemmt, schaut nie ueber die
// Map, Character steht ueber der Mitte - jedes FOV, Split auch.
for (const fov of [0.2, 0.5, 1, 1.25, 1.6]) {
  p1.y = 0;
  const c = cameraForPlayer(p1, cam.x, 1280, 720, fov);
  const top = 360 + c.y - 720 / (2 * clampFov(fov));
  ok(top >= -1e-9, `kein Blick ueber Map fov ${fov}: top=${top}`);
  ok(screenPos(p1, c, 1280, 720, fov).y < 360,
     `character ueber mitte oben fov ${fov}`);
  const cs = cameraForPlayer(p1, cam.x, 640, 360, fov);
  ok(180 + cs.y - 360 / (2 * clampFov(fov)) >= -1e-9,
     `split kein Blick ueber Map fov ${fov}`);
}
p1.y = -200; // Sprung ueber Map-Oberkante: Kamera bleibt geklemmt
eq(cameraYForPlayer(p1, 720, 1.25),
   cameraYForPlayer({ ...p1, y: 0 }, 720, 1.25),
   'kamera folgt oben nicht weiter');
// Unteres Map-Ende (Leon 16:47): Kamera auf unterster Hoehe
// ohne Spielbereich zu verlassen, Character unter der Mitte;
// im Todesloch faellt er raus, Kamera macht nichts.
for (const fov of [1, 1.25, 1.6]) {
  p1.y = WORLD.h - 144; // auf dem unteren Boden
  const c = cameraForPlayer(p1, cam.x, 1280, 720, fov);
  const bottom = 360 + c.y + 720 / (2 * clampFov(fov));
  ok(bottom <= WORLD.h + 1e-9,
     `kein Blick unter Map fov ${fov}: bottom=${bottom}`);
  ok(screenPos(p1, c, 1280, 720, fov).y > 360,
     `character unter mitte unten fov ${fov}`);
  eq(cameraYForPlayer({ ...p1, y: WORLD.h + 96 }, 720, fov),
     c.y, `kamera bleibt im loch stehen fov ${fov}`);
}
// Loop-Naht: ueber die Naht laeuft die Kamera weiter, Character
// bleibt Mitte, kein Sprung auf die andere Seite
p1.x = WORLD.w - 30; p1.y = 400;
cam = cameraForPlayer(p1, null, 640, 720);
const before = cam.x;
p1.x = 20; // Naht ueberquert (Position wrappt in der Sim)
cam = cameraForPlayer(p1, before, 640, 720);
ok(cam.x > before && cam.x - before < 200, 'kamera laeuft ueber naht weiter');
eq((p1.x + WORLD.w + p1.w / 2) - cam.x, 320, 'mitte auch nach naht');
// Unabhaengig: P2 bewegt sich, P1-Kamera bleibt exakt
const c1 = cameraForPlayer(p1, null, 640, 720);
p2.x += 500; p2.y -= 180;
eq(cameraForPlayer(p1, c1.x, 640, 720).x, c1.x, 'p1 kamera unbewegt');
const c2 = cameraForPlayer(p2, null, 640, 720);
eq(screenPos(p2, c2, 640, 720, 1.6).x, 320, 'p2 mitte nach bewegung');
ok(screenPos(p2, c2, 640, 720, 1.6).y <= 360, 'p2 mitte oder oben geklemmt');

// Verdrahtung: Draw nutzt cameraForPlayer je Viewport + camY
for (const frag of ['cameraForPlayer(state.players[vp.player]',
  'camYs[vp.player] = c.y', 'drawWorld(cam, camYv)',
  'Math.max(kc.centerY, view.h / (2 * z))', 'immer exakt Mitte'])
  ok(basic.includes(frag), 'basic ' + frag);
ok(!basic.includes('(target - current) * 0.22'), 'keine kamera-glaettung mehr');
ok(html.includes('immer exakt in der Mitte seines Screens') ||
   html.includes('immer exakt in der Mitte seiner Hälfte'), 'hilfe mitte');
ok(html.includes('online-144') && sw.includes('online-144') &&
   basic.includes('online-130'), 'cache online-144');
console.log(`camera-center ${n} ok`);
