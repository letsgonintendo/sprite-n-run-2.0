// V11 Teil C + Teil F: camera / zoom / 4P presentation tests.
// Run: node tests/v11-camera.mjs
//
// Covers the pure camera logic exported from src/render.js
// (computeCamera, clampZoom, stepLookOffset, playerColor/Label,
// isPlayerAlive) plus a headless renderer smoke test (recording
// canvas stub): 2P split, 4P shared camera, setZoom/getZoom,
// lookahead input consumption, HUD/minimap drawing for 4 players.
// Teil F adds: 4-direction look (up/down), offset limits (player
// always inside the middle 68% / >= 16% edge margin at any zoom),
// dominant-axis filtering, moderate P1 look on the shared camera
// (everyone stays visible), spawn-protection blink/ring.
import { readFileSync } from 'node:fs';

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

const render = await import('../src/render.js');
const {
  computeCamera, clampZoom, stepLookOffset, isPlayerAlive,
  playerColor, playerLabel, dominantLookVector, spawnProtectionState,
  ZOOM_MIN, ZOOM_MAX, ZOOM_DEFAULT,
  SHARED_ZOOM_MIN, LOOK_OFFSET, LOOK_OFFSET_Y, LOOK_SAFE_FRAC,
  SHARED_LOOK_MAX, SHARED_LOOK_MARGIN_PX
} = render;

const VIEW = { w: 1280, h: 720 }; // baseScale 1
const BOUNDS = { width: 3840, top: -720, bottom: 720 };
const P = (cx, cy, extra = {}) => ({ x: cx - 22, y: cy - 28, w: 44, h: 56, lives: 5, ...extra });
const screenFrac = (cam, cx, cy) => ({
  fx: (cx - cam.x) / cam.viewW,
  fy: (cy - cam.y) / cam.viewH
});

console.log('Zoom-Stufen und Klemmung');
check('Konstanten 1.0 / 1.25 / 1.6, Shared-Min 0.55',
  ZOOM_MIN === 1.0 && ZOOM_DEFAULT === 1.25 && ZOOM_MAX === 1.6 && SHARED_ZOOM_MIN === 0.55);
check('clampZoom klemmt unten/oben', clampZoom(0.4) === 1.0 && clampZoom(2.5) === 1.6);
check('clampZoom Stufen unveraendert',
  clampZoom(1.0) === 1.0 && clampZoom(1.25) === 1.25 && clampZoom(1.6) === 1.6);
check('clampZoom NaN -> Default', clampZoom(NaN) === ZOOM_DEFAULT && clampZoom(undefined) === ZOOM_DEFAULT);
for (const [z, viewH] of [[1.0, 720], [1.25, 576], [1.6, 450]]) {
  const cam = computeCamera({ players: [P(1000, 300)], view: VIEW, zoom: z, bounds: BOUNDS });
  check(`Zoom ${z}: sichtbare Welthoehe ${viewH}`, near(cam.viewH, viewH, 0.01) && near(cam.zoom, z));
  check(`Zoom ${z}: Spieler exakt Mitte`, near(cam.centerX, 1000) && near(cam.centerY, 300));
}
check('computeCamera klemmt Zoom 0.5 -> 1.0 und 3 -> 1.6',
  computeCamera({ players: [P(0, 300)], view: VIEW, zoom: 0.5, bounds: BOUNDS }).zoom === 1.0 &&
  computeCamera({ players: [P(0, 300)], view: VIEW, zoom: 3, bounds: BOUNDS }).zoom === 1.6);
check('ohne Zoom-Angabe gilt Standard 1.25',
  computeCamera({ players: [P(0, 300)], view: VIEW, bounds: BOUNDS }).zoom === 1.25);

console.log('Mittelpunkt-Regel: Fall 2000px bleibt im mittleren Drittel');
// Tall bounds so the map boundary cannot mask a lagging camera.
// Ground-pound speed 1210 px/s is the fastest fall in the game.
for (const vy of [985, 1210]) {
  let prev = null, worst = 0, okAll = true;
  const dt = 1 / 60;
  for (let y = -1400; y <= 600; y += vy * dt) {
    const cam = computeCamera({
      players: [P(1000, y)], view: VIEW, zoom: 1.25,
      bounds: { width: 3840, top: -1600, bottom: 720 }, prev, dt
    });
    const { fy } = screenFrac(cam, 1000, y);
    worst = Math.max(worst, Math.abs(fy - 0.5));
    if (fy < 1 / 3 || fy > 2 / 3) okAll = false;
    prev = cam;
  }
  check(`Fall ${vy}px/s ueber 2000px: Screen-Y immer mittleres Drittel (max Abweichung ${(worst * 100).toFixed(1)}%)`,
    okAll && worst < 0.08);
}
// Horizontal at long-jump speed, incl. crossing the wrap seam.
{
  let prev = null, okAll = true, worst = 0;
  const dt = 1 / 60;
  for (let x = 3000; x <= 3000 + 2400; x += 718 * dt) {
    const wx = ((x % 3840) + 3840) % 3840;
    const cam = computeCamera({
      players: [P(wx, 300)], view: VIEW, zoom: 1.6, bounds: BOUNDS, prev, dt
    });
    let dx = wx - cam.centerX;
    if (dx > 1920) dx -= 3840; if (dx < -1920) dx += 3840;
    const fx = 0.5 + dx / cam.viewW;
    worst = Math.max(worst, Math.abs(fx - 0.5));
    if (fx < 1 / 3 || fx > 2 / 3) okAll = false;
    prev = cam;
  }
  check(`Sprint/Longjump 718px/s ueber Wrap-Naht: Screen-X mittleres Drittel (max ${(worst * 100).toFixed(1)}%)`,
    okAll && worst < 0.1);
}
// Teleport / respawn: hard lag clamp pulls the camera next to the player.
{
  const before = computeCamera({ players: [P(500, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS });
  const after = computeCamera({
    players: [P(2500, -500)], view: VIEW, zoom: 1.25, bounds: BOUNDS, prev: before, dt: 1 / 60
  });
  check('Teleport: Kamera sofort am Spieler (Lag <= 56/34px)',
    Math.abs(2500 - after.centerX) <= 56 && Math.abs(-500 - after.centerY) <= 34,
    `lagX=${2500 - after.centerX} lagY=${-500 - after.centerY}`);
}

console.log('Lookahead links/rechts und zurueck');
{
  const base = computeCamera({ players: [P(1000, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS });
  const right = computeCamera({
    players: [P(1000, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS,
    look: { lookRight: true }
  });
  const left = computeCamera({
    players: [P(1000, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS,
    look: { lookLeft: true }
  });
  check(`lookRight verschiebt Kamera +${LOOK_OFFSET}px`, near(right.centerX - base.centerX, LOOK_OFFSET, 0.01));
  check(`lookLeft verschiebt Kamera -${LOOK_OFFSET}px`, near(left.centerX - base.centerX, -LOOK_OFFSET, 0.01));
  check('Spieler bleibt beim Schauen sichtbar (nicht am Rand)',
    screenFrac(right, 1000, 300).fx > 0.15 && screenFrac(left, 1000, 300).fx < 0.85);
  // Smooth blend in and back out through prev/dt chaining.
  let prev = base;
  for (let i = 0; i < 90; i++) {
    prev = computeCamera({
      players: [P(1000, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS,
      look: { lookRight: true }, prev, dt: 1 / 60
    });
  }
  check('Lookahead blendet weich ein (nach 1.5s voll)', near(prev.centerX - base.centerX, LOOK_OFFSET, 2));
  let mid = null;
  for (let i = 0; i < 90; i++) {
    prev = computeCamera({
      players: [P(1000, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS,
      look: { lookLeft: false, lookRight: false }, prev, dt: 1 / 60
    });
    if (i === 6) mid = prev.centerX - base.centerX;
  }
  check('Lookahead blendet weich aus (Zwischenwert, dann zurueck auf Mitte)',
    mid > 40 && mid < LOOK_OFFSET - 40 && near(prev.centerX, base.centerX, 2),
    `mid=${mid} end=${prev.centerX - base.centerX}`);
  let lookState = 0;
  for (let i = 0; i < 120; i++) lookState = stepLookOffset(lookState, -1, 1 / 60);
  check('stepLookOffset: 0 -> +260 Richtung, dt=0 haelt, blendet voll ein',
    stepLookOffset(0, 1, 1 / 60) > 0 && stepLookOffset(120, 0, 0) === 120 &&
    near(lookState, -LOOK_OFFSET, 0.01));
  // Split-screen at max zoom: offset capped, player keeps edge margin.
  const split = computeCamera({
    players: [P(1000, 300)], view: { w: 640, h: 720, baseScale: 0.72 },
    zoom: 1.6, bounds: BOUNDS, look: { lookRight: true }
  });
  check('Split 1.6x: Lookahead gekappt, Spieler >= 15% vom Rand',
    split.appliedLook < LOOK_OFFSET && screenFrac(split, 1000, 300).fx > 0.15,
    `applied=${split.appliedLook.toFixed(0)} fx=${screenFrac(split, 1000, 300).fx.toFixed(2)}`);
}

console.log('4P Shared-Camera: alle im Bild, Zoom-out gedeckelt');
{
  const players = [P(200, 560), P(900, -200), P(1600, 400), P(2000, -500)];
  const cam = computeCamera({ players, view: VIEW, zoom: 1.6, bounds: BOUNDS });
  check('Shared erkannt, Zoom unter User-Wert gefittet, >= 0.55',
    cam.shared && cam.zoom < 1.6 && cam.zoom >= SHARED_ZOOM_MIN, `zoom=${cam.zoom.toFixed(3)}`);
  const cxMean = (200 + 900 + 1600 + 2000) / 4;
  const cyMean = (560 - 200 + 400 - 500) / 4;
  check('Mittelpunkt = Schwerpunkt aller Spieler',
    near(cam.centerX, cxMean, 0.01) && near(cam.centerY, cyMean, 0.01));
  let allIn = true, minMargin = Infinity;
  for (const p of players) {
    const { fx, fy } = screenFrac(cam, p.x + 22, p.y + 28);
    if (fx <= 0 || fx >= 1 || fy <= 0 || fy >= 1) allIn = false;
    minMargin = Math.min(minMargin, fx * VIEW.w, (1 - fx) * VIEW.w, fy * VIEW.h, (1 - fy) * VIEW.h);
  }
  check(`alle 4 Spieler sichtbar (kleinster Randabstand ${minMargin.toFixed(0)}px)`,
    allIn && minMargin >= 40);
  // Clustered players: no zoom-out needed, user zoom applies.
  const close = computeCamera({
    players: [P(1000, 300), P(1100, 320), P(950, 280), P(1050, 260)],
    view: VIEW, zoom: 1.25, bounds: BOUNDS
  });
  check('eng beieinander: User-Zoom bleibt', near(close.zoom, 1.25));
  // Extreme spread hits the 0.55 floor, never below.
  const far = computeCamera({
    players: [P(0, 600), P(1900, -650), P(1000, 0), P(500, 300)],
    view: VIEW, zoom: 1.6, bounds: BOUNDS
  });
  check('extreme Spreizung: Zoom-Boden 0.55', near(far.zoom, SHARED_ZOOM_MIN, 0.001),
    `zoom=${far.zoom}`);
  // Wrap seam: group straddling x=0 stays together, no zoom-out.
  const seam = computeCamera({
    players: [P(3800, 300), P(60, 320), P(3750, 280), P(120, 300)],
    view: VIEW, zoom: 1.25, bounds: BOUNDS
  });
  check('Gruppe ueber Wrap-Naht: kein Zoom-out, Zentrum an der Naht',
    near(seam.zoom, 1.25) && (seam.centerX > 3700 || seam.centerX < 140),
    `zoom=${seam.zoom} cx=${seam.centerX.toFixed(0)}`);
  // Eliminated players do not drag the camera / force zoom-out.
  const elim = computeCamera({
    players: [P(1000, 300), P(1080, 320), P(960, 290),
      P(3200, -600, { eliminated: true, lives: 0 })],
    view: VIEW, zoom: 1.25, bounds: BOUNDS
  });
  check('Ausgeschiedener zaehlt nicht fuer Schwerpunkt/Zoom',
    near(elim.zoom, 1.25) && Math.abs(elim.centerX - 1013) < 30 && elim.focusCount === 3,
    `zoom=${elim.zoom} cx=${elim.centerX.toFixed(0)} n=${elim.focusCount}`);
  // Spreading players: smoothed zoom never leaves anyone outside.
  let prev = computeCamera({
    players: [P(1000, 300), P(1100, 300), P(900, 300), P(1050, 300)],
    view: VIEW, zoom: 1.6, bounds: BOUNDS
  });
  let spreadOk = true;
  for (let i = 1; i <= 120; i++) {
    const spread = i * 9; // players run apart at ~540px/s each way
    const ps = [P(1000 - spread, 300), P(1000 + spread, 300),
      P(1000, 300 - spread * 0.4), P(1000, 300 + spread * 0.4)];
    prev = computeCamera({ players: ps, view: VIEW, zoom: 1.6, bounds: BOUNDS, prev, dt: 1 / 60 });
    for (const p of ps) {
      const { fx, fy } = screenFrac(prev, p.x + 22, p.y + 28);
      if (fx < 0.02 || fx > 0.98 || fy < 0.02 || fy > 0.98) spreadOk = false;
    }
  }
  check('auseinanderlaufende Spieler bleiben waehrend Zoom-out im Bild', spreadOk,
    `endZoom=${prev.zoom.toFixed(3)}`);
}

console.log('Map-Grenzen');
{
  const below = computeCamera({ players: [P(1000, 2000)], view: VIEW, zoom: 1.25, bounds: BOUNDS });
  const above = computeCamera({ players: [P(1000, -3000)], view: VIEW, zoom: 1.25, bounds: BOUNDS });
  check('Kamera-Zentrum respektiert untere/obere Map-Grenze',
    below.centerY === BOUNDS.bottom && above.centerY === BOUNDS.top);
  const ground = computeCamera({ players: [P(1000, 588)], view: VIEW, zoom: 1.6, bounds: BOUNDS });
  check('Spieler am Boden bei Zoom 1.6 exakt Mitte (View darf Map ueberragen)',
    near(ground.centerY, 588) && ground.y + ground.viewH > 720);
  const wrapped = computeCamera({ players: [P(3900, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS });
  check('Kamera-X wrappt in [0, course.width)',
    wrapped.centerX >= 0 && wrapped.centerX < 3840 && near(wrapped.centerX, 60));
  const heightPx = computeCamera({
    players: [P(1000, -3000)], view: VIEW, zoom: 1.25,
    bounds: { width: 3840, heightPx: 1440 }
  });
  check('bounds.heightPx -> top = 720 - heightPx', heightPx.centerY === -720);
}

console.log('Farben / Labels / Alive (P1-P4)');
{
  const colors = [0, 1, 2, 3].map(i => playerColor(i));
  const labels = [0, 1, 2, 3].map(i => playerLabel(i));
  check('4 unterschiedliche Spielerfarben', new Set(colors).size === 4, colors.join(','));
  check('Labels P1-P4', labels.join(',') === 'P1,P2,P3,P4', labels.join(','));
  check('match-Spielerfarbe/-label gewinnt (defensiv)',
    playerColor(0, { players: [{ color: '#123456' }] }) === '#123456' &&
    playerLabel(1, { players: [{}, { label: 'CPU' }] }) === 'CPU');
  check('isPlayerAlive: eliminated/Leben 0 = aus, sonst an',
    !isPlayerAlive({ eliminated: true, lives: 3 }) &&
    !isPlayerAlive({ lives: 0 }) &&
    isPlayerAlive({ lives: 1 }) && isPlayerAlive({ lives: Infinity }) &&
    isPlayerAlive({}) && !isPlayerAlive(null));
}

console.log('Teil F: Look-Up/Down, Offset-Grenzen, dominante Achse');
{
  const base = computeCamera({ players: [P(1000, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS });
  const up = computeCamera({
    players: [P(1000, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS, look: { lookUp: true }
  });
  const down = computeCamera({
    players: [P(1000, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS, look: { lookDown: true }
  });
  // viewH 576 at zoom 1.25: safe cap 0.34*576 = 195.84 < 260.
  check('lookUp verschiebt Kamera hoch (gekappt auf 34% View-Hoehe)',
    near(up.appliedLookY, -195.84, 0.01) && near(up.centerY, base.centerY - 195.84, 0.01) &&
    near(up.centerX, base.centerX, 0.01), `appliedY=${up.appliedLookY}`);
  check('lookDown verschiebt Kamera runter (gekappt auf 34% View-Hoehe)',
    near(down.appliedLookY, 195.84, 0.01) && near(down.centerY, base.centerY + 195.84, 0.01),
    `appliedY=${down.appliedLookY}`);
  check('Spieler bleibt beim Hoch/Runter-Schauen in mittleren 70% (fy 0.16..0.84)',
    screenFrac(up, 1000, 300).fy <= 0.85 && screenFrac(down, 1000, 300).fy >= 0.15);
  // Smooth blend in and back out vertically, like horizontal.
  let prev = base;
  for (let i = 0; i < 90; i++) {
    prev = computeCamera({
      players: [P(1000, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS,
      look: { lookUp: true }, prev, dt: 1 / 60
    });
  }
  check('Look-Up blendet weich ein (nach 1.5s voll gekappt)',
    near(prev.centerY - base.centerY, -195.84, 2), `dy=${(prev.centerY - base.centerY).toFixed(1)}`);
  let midY = null;
  for (let i = 0; i < 90; i++) {
    prev = computeCamera({
      players: [P(1000, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS,
      look: {}, prev, dt: 1 / 60
    });
    if (i === 6) midY = base.centerY - prev.centerY;
  }
  check('Look-Up blendet weich aus (Zwischenwert, dann zurueck auf Mitte)',
    midY > 30 && midY < 195.84 - 30 && near(prev.centerY, base.centerY, 2),
    `mid=${midY && midY.toFixed(0)} end=${(prev.centerY - base.centerY).toFixed(1)}`);

  // Offset clamping at zoom 1.0 and 1.6, both axes: applied offset
  // is min(260, 34% of the visible world size); the player centre
  // always stays inside the middle 70% (in fact 68%: fy/fx in
  // [0.16, 0.84]).
  for (const z of [1.0, 1.6]) {
    for (const [name, look] of [['rechts', { lookRight: true }], ['links', { lookLeft: true }],
        ['hoch', { lookUp: true }], ['runter', { lookDown: true }]]) {
      const cam = computeCamera({ players: [P(1000, 300)], view: VIEW, zoom: z, bounds: BOUNDS, look });
      const { fx, fy } = screenFrac(cam, 1000, 300);
      const capX = Math.min(LOOK_OFFSET, cam.viewW * LOOK_SAFE_FRAC);
      const capY = Math.min(LOOK_OFFSET_Y, cam.viewH * LOOK_SAFE_FRAC);
      check(`Zoom ${z} Look ${name}: Offset geklemmt, Spieler im Bild (fx=${fx.toFixed(2)} fy=${fy.toFixed(2)})`,
        Math.abs(cam.appliedLookX) <= capX + 0.01 && Math.abs(cam.appliedLookY) <= capY + 0.01 &&
        fx >= 0.15 && fx <= 0.85 && fy >= 0.15 && fy <= 0.85);
    }
  }
  // Small viewports (split-screen / portrait phone) clamp harder.
  const splitUp = computeCamera({
    players: [P(1000, 300)], view: { w: 640, h: 720, baseScale: 0.72 },
    zoom: 1.6, bounds: BOUNDS, look: { lookUp: true }
  });
  const portrait = computeCamera({
    players: [P(1000, 300)], view: { w: 720, h: 1560, baseScale: 1560 / 720 },
    zoom: 1.6, bounds: BOUNDS, look: { lookRight: true }
  });
  const portraitDown = computeCamera({
    players: [P(1000, 300)], view: { w: 720, h: 1560, baseScale: 1560 / 720 },
    zoom: 1.6, bounds: BOUNDS, look: { lookDown: true }
  });
  check('Split/Portrait 1.6x: Spieler trotz Look >= 15% vom Rand',
    screenFrac(splitUp, 1000, 300).fy <= 0.85 &&
    screenFrac(portrait, 1000, 300).fx >= 0.15 &&
    screenFrac(portraitDown, 1000, 300).fy >= 0.15,
    `splitFy=${screenFrac(splitUp, 1000, 300).fy.toFixed(2)} ` +
    `portFx=${screenFrac(portrait, 1000, 300).fx.toFixed(2)} ` +
    `portFy=${screenFrac(portraitDown, 1000, 300).fy.toFixed(2)}`);
  // Look held while running against it: look offset + camera lag
  // must never add up past the safe bound (final safety clamp).
  {
    let p2 = computeCamera({
      players: [P(2000, 300)], view: { w: 640, h: 720, baseScale: 0.72 },
      zoom: 1.6, bounds: BOUNDS, look: { lookRight: true }
    });
    let okAll = true, worstFx = 1;
    for (let i = 1; i <= 120; i++) {
      const x = 2000 - i * 718 / 60; // sprint left, still looking right
      p2 = computeCamera({
        players: [P(x, 300)], view: { w: 640, h: 720, baseScale: 0.72 },
        zoom: 1.6, bounds: BOUNDS, look: { lookRight: true }, prev: p2, dt: 1 / 60
      });
      const fx = 0.5 + (x - p2.centerX) / p2.viewW;
      worstFx = Math.min(worstFx, fx);
      if (fx < 0.15 || fx > 0.85) okAll = false;
    }
    check(`Look rechts + Sprint links (Split 1.6x): Spieler bleibt im Bild (min fx=${worstFx.toFixed(2)})`,
      okAll);
  }

  // Dominant axis: larger magnitude wins, other axis forced to 0.
  const domX = computeCamera({
    players: [P(1000, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS,
    look: { lookX: 0.9, lookY: 0.4 }
  });
  check('dominante Achse lookX=0.9/lookY=0.4: nur X (234px, Y=0)',
    near(domX.appliedLookX, 0.9 * LOOK_OFFSET, 0.01) && domX.appliedLookY === 0 &&
    near(domX.centerY, base.centerY, 0.01) && domX.lookY === 0,
    `ax=${domX.appliedLookX} ay=${domX.appliedLookY}`);
  const domY = computeCamera({
    players: [P(1000, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS,
    lookX: 0.3, lookY: -0.8
  });
  check('dominante Achse lookX=0.3/lookY=-0.8 (Top-Level): nur Y, gekappt',
    domY.appliedLookX === 0 && near(domY.appliedLookY, -195.84, 0.01) && domY.lookX === 0,
    `ax=${domY.appliedLookX} ay=${domY.appliedLookY}`);
  const tie = computeCamera({
    players: [P(1000, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS,
    look: { lookRight: true, lookUp: true }
  });
  check('Booleans rechts+hoch (Gleichstand): horizontal gewinnt, kein Diagonal-Look',
    tie.appliedLookX > 0 && tie.appliedLookY === 0);
  const pre = computeCamera({
    players: [P(1000, 300)], view: VIEW, zoom: 1.25, bounds: BOUNDS,
    lookOffsetPx: 100, lookOffsetYPx: -240
  });
  check('vorverblendete Offsets diagonal: Dominanz erzwingt nur Y',
    pre.appliedLookX === 0 && pre.appliedLookY < 0, `ax=${pre.appliedLookX} ay=${pre.appliedLookY}`);
  check('dominantLookVector: Klemmung -1..1 + Achsenwahl',
    dominantLookVector(2, 0.5).x === 1 && dominantLookVector(2, 0.5).y === 0 &&
    dominantLookVector(0.2, -3).y === -1 && dominantLookVector(0.2, -3).x === 0 &&
    dominantLookVector(NaN, undefined).x === 0);
}

console.log('Teil F: Shared-Camera Look (P1, moderat, alle sichtbar)');
{
  const marginPx = (cam, players) => {
    let m = Infinity;
    for (const p of players) {
      const { fx, fy } = screenFrac(cam, p.x + 22, p.y + 28);
      // Player edge margin in screen px (half sprite 22x28 world px).
      m = Math.min(m,
        fx * VIEW.w - 22 * cam.scale, (1 - fx) * VIEW.w - 22 * cam.scale,
        fy * VIEW.h - 28 * cam.scale, (1 - fy) * VIEW.h - 28 * cam.scale);
    }
    return m;
  };
  // Clustered group: full moderate peek (120px), everyone visible.
  const cluster = [P(1000, 300), P(1100, 320), P(950, 280), P(1050, 260)];
  const clusterBase = computeCamera({ players: cluster, view: VIEW, zoom: 1.25, bounds: BOUNDS });
  const clusterLook = computeCamera({
    players: cluster, view: VIEW, zoom: 1.25, bounds: BOUNDS, look: { lookRight: true }
  });
  check(`Shared eng: P1-Look moderat +${SHARED_LOOK_MAX}px, alle sichtbar`,
    near(clusterLook.appliedLookX, SHARED_LOOK_MAX, 0.01) &&
    near(clusterLook.centerX - clusterBase.centerX, SHARED_LOOK_MAX, 0.01) &&
    marginPx(clusterLook, cluster) >= SHARED_LOOK_MARGIN_PX - 1,
    `applied=${clusterLook.appliedLookX} margin=${marginPx(clusterLook, cluster).toFixed(0)}`);
  // Spread group at fit zoom: look only into the remaining slack,
  // every player keeps the 32px margin, both axes.
  const spread = [P(200, 560), P(900, -200), P(1600, 400), P(2000, -500)];
  for (const [name, look] of [['rechts', { lookRight: true }], ['links', { lookLeft: true }],
      ['hoch', { lookUp: true }], ['runter', { lookDown: true }]]) {
    const cam = computeCamera({ players: spread, view: VIEW, zoom: 1.6, bounds: BOUNDS, look });
    check(`Shared gespreizt Look ${name}: alle sichtbar (Rand >= ${SHARED_LOOK_MARGIN_PX}px, ` +
      `applied=${Math.round(cam.appliedLookX)},${Math.round(cam.appliedLookY)})`,
      Math.abs(cam.appliedLookX) <= SHARED_LOOK_MAX && Math.abs(cam.appliedLookY) <= SHARED_LOOK_MAX &&
      marginPx(cam, spread) >= SHARED_LOOK_MARGIN_PX - 1,
      `margin=${marginPx(cam, spread).toFixed(1)}`);
  }
  // Extreme spread (zoom floor, cannot fit everyone): look must not
  // push anyone further out; no slack on Y means no Y shift.
  const extreme = [P(0, 600), P(1900, -650), P(1000, 0), P(500, 300)];
  const extremeBase = computeCamera({ players: extreme, view: VIEW, zoom: 1.6, bounds: BOUNDS });
  const extremeDown = computeCamera({
    players: extreme, view: VIEW, zoom: 1.6, bounds: BOUNDS, look: { lookDown: true }
  });
  check('Shared extrem: kein Slack -> kein Look-Shift (niemand faellt weiter raus)',
    extremeDown.appliedLookY === 0 && near(extremeDown.centerY, extremeBase.centerY, 0.01),
    `appliedY=${extremeDown.appliedLookY}`);
  // Blended shared look through prev/dt stays moderate + visible.
  let prev = clusterBase;
  for (let i = 0; i < 90; i++) {
    prev = computeCamera({
      players: cluster, view: VIEW, zoom: 1.25, bounds: BOUNDS,
      look: { lookUp: true }, prev, dt: 1 / 60
    });
  }
  check('Shared Look-Up blendet weich ein, moderat, alle sichtbar',
    prev.centerY < clusterBase.centerY - 60 &&
    clusterBase.centerY - prev.centerY <= SHARED_LOOK_MAX + 1 &&
    marginPx(prev, cluster) >= SHARED_LOOK_MARGIN_PX - 1,
    `dy=${(prev.centerY - clusterBase.centerY).toFixed(0)} margin=${marginPx(prev, cluster).toFixed(0)}`);
}

console.log('Teil F: Spawn-Protection (defensiv)');
{
  check('ohne Felder: inaktiv, kein Crash',
    !spawnProtectionState({}, 1).active && !spawnProtectionState(null, 1).active &&
    spawnProtectionState({}, 1).alpha === 1);
  const on = spawnProtectionState({ spawnProtectTimer: 1.5 }, 0);
  const off = spawnProtectionState({ spawnProtectTimer: 1.5 }, 0.2);
  check('spawnProtectTimer>0: aktiv, Blink-Alpha 0.5/1 (nie unsichtbar)',
    on.active && on.blinkOn && on.alpha === 0.5 && off.active && !off.blinkOn && off.alpha === 1);
  check('spawnProtectBlink bool/number: aktiv; 0/false: inaktiv',
    spawnProtectionState({ spawnProtectBlink: true }, 0).active &&
    spawnProtectionState({ spawnProtectBlink: 0.3 }, 0).active &&
    !spawnProtectionState({ spawnProtectTimer: 0, spawnProtectBlink: false }, 0).active);
}

console.log('Renderer-Smoke (Canvas-Stub): Split, Shared, Zoom-API, Look');
{
  const grad = { addColorStop() {} };
  const ctxStub = () => new Proxy({}, {
    get(t, prop) {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => grad;
      if (prop === 'measureText') return s => ({ width: String(s).length * 8 });
      if (prop in t) return t[prop];
      return () => {};
    },
    set(t, prop, v) { t[prop] = v; return true; }
  });
  const makeCanvas = () => ({ width: 0, height: 0, style: {}, getContext: () => ctxStub() });
  globalThis.document = { createElement: makeCanvas };
  // Fake clock: each draw() advances 1/60s so camera/look smoothing
  // behaves like at 60fps instead of real elapsed microseconds.
  let fakeNow = 1000;
  const realPerformance = globalThis.performance;
  globalThis.performance = { now: () => (fakeNow += 1000 / 60) };

  const { createMatch } = await import('../src/game.js');
  const renderer = render.createRenderer(makeCanvas(), null);
  check('Renderer-Default-Zoom 1.25', renderer.getZoom() === 1.25);
  check('setZoom klemmt 1.0..1.6 und gibt Wert zurueck',
    renderer.setZoom(0.2) === 1.0 && renderer.setZoom(9) === 1.6 &&
    renderer.setZoom(1.25) === 1.25 && renderer.getZoom() === 1.25);
  check('setZoom(NaN) aendert nichts', renderer.setZoom(NaN) === 1.25);

  // 2P local split-screen: two centre-locked cameras.
  const local = createMatch({ mode: 'local', course: 'grassland' });
  renderer.setViewport(1560, 720);
  renderer.draw(local);
  let cams = renderer.cameras();
  check('2P lokal: Split-Kameras split0/split1',
    !!cams.split0 && !!cams.split1 && !cams.shared);
  const p0 = local.players[0];
  check('Split P1 exakt in seiner Viewport-Mitte',
    Math.abs(cams.split0.centerX - (p0.x + p0.w / 2)) < 60 &&
    Math.abs(cams.split0.centerY - (p0.y + p0.h / 2)) < 40,
    `cam=${cams.split0.centerX.toFixed(0)},${cams.split0.centerY.toFixed(0)} p=${(p0.x + p0.w / 2).toFixed(0)},${(p0.y + p0.h / 2).toFixed(0)}`);

  // Lookahead via match.inputs (controls.js shape) shifts P1 camera.
  const beforeX = cams.split0.centerX;
  local.inputs = [{ lookRight: true }, { lookLeft: true }];
  for (let i = 0; i < 40; i++) renderer.draw(local);
  cams = renderer.cameras();
  check('lookRight (match.inputs) verschiebt Split-Kamera deutlich rechts',
    cams.split0.centerX - beforeX > 100, `dx=${(cams.split0.centerX - beforeX).toFixed(0)}`);
  local.inputs = [{}, {}];
  for (let i = 0; i < 60; i++) renderer.draw(local);
  check('Loslassen: Kamera zurueck auf Spieler-Mitte',
    Math.abs(renderer.cameras().split0.centerX - beforeX) < 25,
    `dx=${(renderer.cameras().split0.centerX - beforeX).toFixed(0)}`);
  // Teil F: lookUp via match.inputs shifts the split camera up,
  // player stays in frame; spawn-protection fields draw safely.
  const beforeY = renderer.cameras().split0.centerY;
  local.inputs = [{ lookUp: true }, { lookDown: true }];
  local.players[0].spawnProtectTimer = 2;
  local.players[0].spawnProtectBlink = true;
  for (let i = 0; i < 40; i++) renderer.draw(local);
  cams = renderer.cameras();
  const p0fy = 0.5 + ((local.players[0].y + local.players[0].h / 2) - cams.split0.centerY) / cams.split0.viewH;
  check('lookUp (match.inputs) verschiebt Split-Kamera hoch, Spieler im Bild',
    beforeY - cams.split0.centerY > 60 && p0fy >= 0.15 && p0fy <= 0.85,
    `dy=${(cams.split0.centerY - beforeY).toFixed(0)} fy=${p0fy.toFixed(2)}`);
  check('Spawn-Protection (Timer+Blink) rendert ohne Fehler', true);
  delete local.players[0].spawnProtectTimer;
  delete local.players[0].spawnProtectBlink;
  local.inputs = [{}, {}];
  for (let i = 0; i < 60; i++) renderer.draw(local);

  // match.options.zoom is adopted when it changes.
  local.options.zoom = 1.5;
  renderer.draw(local);
  check('match.options.zoom wird uebernommen', renderer.getZoom() === 1.5);
  renderer.setZoom(1.25);

  // 4P shared camera + HUD/minimap with an eliminated player.
  const four = createMatch({ mode: 'local', course: 'grassland', playerCount: 4 });
  check('4P-Match hat 4 Spieler (game.js playerCount)', four.players.length === 4,
    `n=${four.players.length}`);
  four.players[0].x = 400; four.players[1].x = 1200;
  four.players[2].x = 2000; four.players[3].x = 2600;
  four.players[3].eliminated = true; four.players[3].lives = 0;
  four.players[1].storedItem = 'can';
  renderer.draw(four);
  cams = renderer.cameras();
  check('3-4P: eine Shared-Camera statt Split', !!cams.shared);
  check('Shared-Zoom <= User-Zoom, >= 0.55',
    cams.shared.zoom <= 1.25 && cams.shared.zoom >= SHARED_ZOOM_MIN,
    `zoom=${cams.shared.zoom.toFixed(3)}`);
  let aliveIn = true;
  for (const p of four.players.slice(0, 3)) {
    const fx = 0.5 + (p.x + p.w / 2 - cams.shared.centerX) / cams.shared.viewW;
    if (fx <= 0 || fx >= 1) aliveIn = false;
  }
  check('alle lebenden Spieler im Shared-Bild', aliveIn);
  // Teil F: P1 look on the shared camera shifts it moderately and
  // nobody leaves the frame; spawn protection draws safely there too.
  const sharedBeforeX = cams.shared.centerX;
  four.inputs = [{ lookRight: true }, { lookLeft: true }, {}, {}];
  four.players[1].spawnProtectTimer = 1;
  for (let i = 0; i < 40; i++) renderer.draw(four);
  cams = renderer.cameras();
  let sharedAliveIn = true;
  for (const p of four.players.slice(0, 3)) {
    const fx = 0.5 + (p.x + p.w / 2 - cams.shared.centerX) / cams.shared.viewW;
    if (fx <= 0.02 || fx >= 0.98) sharedAliveIn = false;
  }
  check('Shared P1-Look rechts: moderater Shift, alle Lebenden bleiben im Bild',
    cams.shared.centerX - sharedBeforeX > 10 &&
    cams.shared.centerX - sharedBeforeX <= SHARED_LOOK_MAX + 1 && sharedAliveIn,
    `dx=${(cams.shared.centerX - sharedBeforeX).toFixed(0)}`);
  delete four.players[1].spawnProtectTimer;
  four.inputs = [{}, {}, {}, {}];
  // Portrait phone viewport must not crash either.
  renderer.setViewport(720, 1560);
  renderer.draw(four);
  renderer.draw(local);
  check('Portrait-Viewport 720x1560 rendert 4P und 2P ohne Fehler', true);
  delete globalThis.document;
  globalThis.performance = realPerformance;
}

console.log('Quelltext-Vertrag');
{
  const src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  check('kein shadowBlur (iPhone-Performance)', !/shadowBlur\s*=/.test(src));
  check('Renderer liest p.cameraX nicht mehr (eigene Kamera)',
    !/\.cameraX/.test(src.replace(/\/\/[^\n]*/g, '')));
  check('setZoom/getZoom exportiert in Renderer-API',
    src.includes('setZoom(z)') && src.includes('getZoom()'));
}

console.log(`\nv11-camera: ${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
