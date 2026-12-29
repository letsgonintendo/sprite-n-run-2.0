// Pause-Settings/Grafik/Foto + nahtloser Loop (Leon 25.12.)
import assert from 'node:assert';
import fs from 'node:fs';
import { makeState, step, nearestLoopX, loopDelta, WORLD, UNIT }
  from '../src/basic.js';
const root = new URL('../', import.meta.url).pathname;
const html = fs.readFileSync(root + 'index.html', 'utf8');
const css = fs.readFileSync(root + 'styles.css', 'utf8');
const menus = fs.readFileSync(root + 'src/menus.js', 'utf8');
const basic = fs.readFileSync(root + 'src/basic.js', 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// Pause: Weiter/Foto/Settings/Zurueck Hauptmenue als Balken
for (const id of ['pauseResume','pausePhoto','pauseSettings','pauseMainMenu',
  'pauseMatchSettings','pauseAllSettings','graphicsList','gamePhotoBar','menuBackTop'])
  ok(html.includes(`id="${id}"`), 'id ' + id);
ok(html.includes('data-screen="pauseSettings"') &&
   html.includes('data-screen="graphics"'), 'pause settings screens');
ok(!html.includes('id="pauseControls"') && !html.includes('id="pauseRestart"'),
  'pause ohne Direkt-Steuerung/Neustart');
for (const frag of ["showScreen('pauseSettings')",
  "gameSettingsReturn='pauseSettings'", "settingsReturn='pauseSettings'",
  "showScreen('controlsHub')", "setPhoto(true)", "exitGamePhoto",
  "GRAPHICS_DEFS=SETTING_DEFS.filter(d=>d.graphics)",
  "applyGraphics", "setGraphics"])
  ok(menus.includes(frag), 'menus ' + frag);
ok(css.includes('#screenPauseSettings .cat-bar') &&
   css.includes('.graphics-table-row'), 'pause bars + grafik tabelle css');
// Ausgrauen nur Hauptmenue/Einstellungen/Layout
ok(menus.includes("DIM_SCREENS=new Set(['main','settings'"),
  'dim scope');
ok(css.includes(':not([data-screen="main"])') &&
   css.includes('.screen .menu-dimmed'), 'dim css scope');

// Loop: naechste Kopie, kein Teleport an die andere Seite
ok(nearestLoopX(10, WORLD.w - 10) === WORLD.w + 10, 'copy right of seam');
ok(nearestLoopX(WORLD.w - 10, 10) === -10, 'copy left of seam');
ok(loopDelta(WORLD.w - 30, 30) === 60, 'delta across seam');
ok(loopDelta(30, WORLD.w - 30) === -60, 'delta back across seam');
ok(!basic.includes('WORLD.w - canvas.width'), 'camera not clamped to world');
ok(basic.includes('nearestLoopX(player.x + player.w / 2')&&basic.includes('cameraXForPlayer('), 'camera follows loop copy');
ok(basic.includes('photoCam.x - view.w / 2'), 'photo center no clamp');

// Verhalten: ueber die Naht laufen = Bildschirmposition laeuft weiter
{
  const s = makeState('2p'), p = s.players[0];
  const idle = { left:false,right:true,jump:false,jumpPressed:false,attackPressed:false };
  p.x = WORLD.w - 60; p.y = WORLD.h - UNIT - p.h; p.vx = 330; p.grounded = true;
  let camCenter = p.x + p.w / 2, prevScreenX = p.x + p.w / 2 - (camCenter - 640);
  let maxJump = 0, crossed = false;
  for (let i = 0; i < 120; i++) {
    step(s, [idle, { ...idle, right:false }], 1/120);
    const copyX = nearestLoopX(p.x + p.w / 2, camCenter);
    camCenter += (copyX - camCenter) * 0.22;
    const screenX = copyX - (camCenter - 640);
    maxJump = Math.max(maxJump, Math.abs(screenX - prevScreenX));
    prevScreenX = screenX;
    if (p.x < 200) crossed = true;
  }
  ok(crossed, 'player crossed seam (canonical wrap)');
  ok(maxJump < 40, 'no screen teleport at seam, max jump ' + maxJump.toFixed(1));
  ok(camCenter > WORLD.w, 'camera looped past seam ' + Math.round(camCenter));
}
console.log(`pause-loop tests ${n} ok`);
