// Wonder-HUD + Sprite-Kompass (Leon, 27.12.): einfache orange
// Kompassnadel fest direkt unter dem Pause-Knopf, kein Kreis /
// weisser Hintergrund / Flamme, dreht sich nur um ihren Pivot
// frei nach X/Y zur Sprite (Loop-Naht kuerzester Weg).
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, collectCoin, collectSprite, hurt,
  spriteArrowFor, spriteTargetFor, spriteCompassLayout,
  pauseButtonLayout, wonderHudLayout,
  wonderHudSegments, hudPlayerValues, hudPopScale,
  percentHudLayout, HUD_SPEC, WORLD } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,
  special:false,specialPressed:false,attack:false,attackPressed:false,
  shield:false,shieldPressed:false,grab:false,grabPressed:false,
  sprintPressed:false };
let n = 0;
const ok = (c,m) => { assert(c,m); n++; };
const near = (a,b,e=1e-9) => Math.abs(a-b) < e;
const playerAt = (cx, cy) => ({ x: cx - 18, y: cy - 48, w: 36, h: 96 });

// Pfeilwinkel in alle Richtungen (X- und Y-Achse, atan2)
{
  const p = playerAt(960, 360);
  const cases = [
    [{x:1160,y:360}, 0, 'rechts'],
    [{x:760,y:360}, Math.PI, 'links'],
    [{x:960,y:160}, -Math.PI/2, 'oben'],
    [{x:960,y:560}, Math.PI/2, 'unten'],
    [{x:1160,y:160}, -Math.PI/4, 'rechts-oben diagonal'],
    [{x:760,y:560}, Math.PI*3/4, 'links-unten diagonal'],
  ];
  for (const [target, angle, label] of cases) {
    const a = spriteArrowFor(p, target);
    ok(a.visible && near(a.angle, angle), `Pfeil zeigt ${label}`);
  }
  const diag = spriteArrowFor(p, { x: 1060, y: 460 });
  ok(diag.dx === 100 && diag.dy === 100 && near(diag.distance, Math.hypot(100,100)),
     'Pfeil nutzt dx/dy und echte Distanz');
}

// Loop-Naht: kuerzeste Richtung statt durch die ganze Map
{
  const nearRightEdge = playerAt(WORLD.w - 40, 360);
  const a = spriteArrowFor(nearRightEdge, { x: 60, y: 360 });
  ok(a.dx === 100 && near(a.angle, 0),
     'Sprite hinter rechter Naht: Pfeil rechts ueber die Naht');
  const nearLeftEdge = playerAt(40, 360);
  const b = spriteArrowFor(nearLeftEdge, { x: WORLD.w - 60, y: 260 });
  ok(b.dx === -100 && b.dy === -100 && near(b.angle, -Math.PI*3/4),
     'Sprite hinter linker Naht oben: Pfeil links-oben ueber die Naht');
}

// Zielwahl: aktive Sprite, sonst fallengelassene, immer sichtbar
{
  const s = makeState('2p');
  const [p] = s.players;
  s.sprite = { x: p.x + 400, y: p.y, r: 22, active: true, respawnT: 0 };
  let t = spriteTargetFor(s, p);
  ok(t.target.kind === 'active' && t.arrow.visible && t.arrow.dx > 0,
     'Pfeil zielt auf aktive Sprite');
  s.sprite.active = false;
  s.droppedSprites = [{ x: p.x - 200, y: p.y + 20, r: 18 }];
  t = spriteTargetFor(s, p);
  ok(t.target.kind === 'dropped' && t.arrow.dx < 0,
     'Keine aktive Sprite: Pfeil zur fallengelassenen Sprite');
  s.droppedSprites = [];
  t = spriteTargetFor(s, p);
  ok(t.arrow.visible, 'Pfeil bleibt immer im Bild, auch im Respawn-Fenster');
}

// Feste Nadel direkt unter Pause: Position nie von Character,
// Kamera oder FOV abhaengig, nur Rotation aendert sich
{
  const pause = pauseButtonLayout(1280, 720, 'cpu');
  const full = spriteCompassLayout(1280, 720, 'cpu');
  ok(full.length === 1 && full[0].player === 0 &&
     full[0].cx === pause.cx && full[0].cy === pause.y + pause.h + 24,
     'Vollbild: eine Nadel exakt mittig direkt unter Pause');
  const split = spriteCompassLayout(1280, 720, '2p');
  ok(split.length === 2 && split[0].player === 0 &&
     split[1].player === 1 && split[0].cx === 320 &&
     split[1].cx === 960 && split[0].cy === split[1].cy &&
     split[0].cy === pause.y + pause.h + 24,
     'Split: Nadel je Spieler unter seiner Pause');
  for (const needle of [...full, ...split])
    ok(needle.color === '#ff7a00' && needle.background === 'transparent' &&
       needle.circle === false && needle.pointerEvents === 'none',
       'Orange Nadel ohne Kreis/Hintergrund, blockiert keine Taps');
  const s = makeState('cpu');
  const before = spriteCompassLayout(1280, 720, s.mode);
  s.players[0].x += 900; s.players[0].y -= 300;
  s.sprite = { x: s.players[0].x + s.players[0].w / 2 - 200,
    y: s.players[0].y + s.players[0].h / 2 + 200,
    r: 22, active: true, respawnT: 0 };
  const after = spriteCompassLayout(1280, 720, s.mode);
  ok(JSON.stringify(before) === JSON.stringify(after) &&
     near(spriteTargetFor(s, s.players[0]).arrow.angle, Math.PI * 3 / 4),
     'Pivot fix trotz Character-Bewegung, nur Winkel rotiert');
}

// Badge-Layout Split + Vollbild, Segmente im Panel
{
  const split = wonderHudLayout(1280, 720, '2p');
  ok(split[0].x === 12 && split[1].x === 1280 - split[1].w - 12 &&
     split[0].x + split[0].w <= 640 && split[1].x + split[1].w <= 1280,
     'Split: Badges aussen auf eigener Haelfte, Mitte frei fuer Pause');
  const full = wonderHudLayout(1280, 720, 'cpu');
  ok(full[0].x === 12 && full[1].x + full[1].w === 1268 && full[0].y === 12,
     'Vollbild: P1 oben links, P2 oben rechts, beide sichtbar');
  for (const box of [...split, ...full]) {
    const segs = wonderHudSegments(box);
    for (const seg of Object.values(segs))
      ok(seg.x >= box.x && seg.y >= box.y &&
         seg.x + seg.w <= box.x + box.w && seg.y + seg.h <= box.y + box.h,
         'Leben/Muenzen/Sprite-Segmente liegen im Badge-Panel');
  }
  const pctSplit = percentHudLayout(1280, 720, '2p');
  ok(pctSplit[0].cx === 320 && pctSplit[1].cx === 960,
     'Prozent bleibt unten mittig je Haelfte');
}

// Zaehler live je Spieler: Muenzen, Sprites, Leben, Prozent
{
  const s = makeState('2p', { lives: 5, spritesToWin: 5 });
  const [a, b] = s.players;
  let va = hudPlayerValues(s, a), vb = hudPlayerValues(s, b);
  ok(va.lives === 5 && va.coins === 0 && va.sprites === 0 &&
     va.spritesToWin === 5 && va.percent === 150,
     'Startwerte im HUD: 5 Leben, 0 Muenzen, 0/5 Sprites, 500 %');
  collectCoin(s, a); collectCoin(s, a); collectCoin(s, b);
  collectSprite(s, a);
  va = hudPlayerValues(s, a); vb = hudPlayerValues(s, b);
  ok(va.coins === 2 && va.sprites === 1 && vb.coins === 1 && vb.sprites === 0,
     'Muenzen/Sprites zaehlen live und getrennt je Spieler');
  for (let i = 0; i < 40; i++) step(s, [idle, idle], 1/120);
  b.invuln = 0;
  hurt(s, a, b, 1, { percentDamage: 20 });
  vb = hudPlayerValues(s, b);
  ok(vb.percent === 130 && vb.lives === 5,
     'Prozent sinkt im HUD, Leben unveraendert bis K.O.');
  const inf = makeState('cpu', { lives: 100 });
  ok(hudPlayerValues(inf, inf.players[0]).lives === '∞',
     'Unendlich Leben als ∞ im Badge');
}

// Pop-Animation beim Aendern
{
  ok(hudPopScale(-1) === 1 && hudPopScale(0) === 1 &&
     hudPopScale(HUD_SPEC.popTime / 2) > 1.15 &&
     hudPopScale(HUD_SPEC.popTime + 0.1) === 1,
     'Pop: ruhig, Mitte gross, danach wieder normal');
}

// Zeichnung/Hilfe/Cache/Touch-Regel unverletzt
{
  const root = new URL('../', import.meta.url).pathname;
  const basic = fs.readFileSync(root + 'src/basic.js', 'utf8');
  const html = fs.readFileSync(root + 'index.html', 'utf8');
  const css = fs.readFileSync(root + 'styles.css', 'utf8');
  const sw = fs.readFileSync(root + 'sw.js', 'utf8');
  ok(basic.includes('drawSpriteCompasses') &&
     basic.includes('drawWonderHud') &&
     basic.includes('drawCoinIcon') && basic.includes('drawHeartIcon') &&
     basic.includes('drawSpriteIcon') && basic.includes('atan2'),
     'Kompassnadel + Wonder-Badges gezeichnet');
  ok(!basic.includes('drawSpriteArrow') && !basic.includes('arrowRadius'),
     'Alter Orbit-Pfeil um den Character ist entfernt');
  const compassStart = basic.indexOf('const compassEls');
  const compass = basic.slice(compassStart,
    basic.indexOf('// Prozent-Anzeige unten mittig', compassStart));
  // Regression 27.12.: Canvas-Nadel lag auf dem iPhone hinter dem
  // DOM-Pause-Knopf (Canvas 1280x720 wird gestaucht). Die Nadel
  // ist jetzt ein DOM-Element in CSS-Pixeln unter dem Knopf.
  ok(compass.includes("getElementById('spriteCompass'+i)") &&
     compass.includes('rotate(${arrow.angle') &&
     compass.includes('translate(-50%,-50%)') &&
     !compass.includes('ctx.') && !compass.includes('drawSpriteIcon'),
     'DOM-Nadel rotiert um festen Pivot, nicht ins Canvas gezeichnet');
  ok(html.includes('id="spriteCompass1"') &&
     html.includes('id="spriteCompass2"') &&
     html.includes('fill="#ff7a00"') && !html.includes('<circle'),
     'Orange Pfeil-Elemente im DOM, kein Kreis');
  ok(css.includes('.sprite-compass{display:none;position:absolute;z-index:14') &&
     css.includes('top:calc(100px + env(safe-area-inset-top,0px))') &&
     css.includes('width:60px;height:60px;background:transparent') &&
     css.includes('pointer-events:none') &&
     css.includes('body.playing:not(.menu-open):not(.game-photo) .sprite-compass{display:block}'),
     'Nadel 60px, transparent, unter Pause, im Gameplay sichtbar');
  ok(basic.includes("safeDraw('wonder-hud', drawWonderHud)") &&
     basic.includes("safeDraw('compass', drawSpriteCompasses)"),
     'Nadel wird jeden Frame als festes HUD aktualisiert');
  ok(basic.includes('Touch-Elemente bleiben nur fuer Touch-Spieler') &&
     css.includes('body.touch-device-hidden .touch-layer'),
     'Touch-Regel erhalten: HUD/Pfeil fuer alle, Controls nur Touch');
  ok(html.includes('orange Kompassnadel direkt unter dem Pause-Knopf') &&
     html.includes('fest an ihrem Punkt gelockt') &&
     !html.includes('kleine Pfeil mit Sprite-Flamme') &&
     html.includes('runde Badges') && html.includes('Münzen'),
     'Hilfe erklaert feste Kompassnadel und Badges');
  ok(html.includes('online-131') && sw.includes('online-131') &&
     basic.includes('online-130'), 'Cache-Bust online-130');
  ok(basic.includes('drawSpeakingRing') &&
     basic.includes('voiceHudState'),
     'In-Game Sprech-Ring gruen blinkend');
  ok(basic.includes('🔇') && basic.includes('voiceHud.muted'),
     'Stumm-Symbol im HUD');
}
console.log(`hud-wonder tests ${n} ok`);
