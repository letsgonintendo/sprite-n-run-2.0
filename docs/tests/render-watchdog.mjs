import assert from 'node:assert';
import fs from 'node:fs';
import { canvasSizeForStage, sanitizeStageSize, viewportMismatch,
  renderWatchdogDecision, sanitizePlayerForRender, WORLD, triggerHeadBonkBall,
  HEAD_BONK_BALL_SECONDS }
  from '../src/basic.js';
import { speakingLevelDecision } from '../src/online.js';
import { germanPhonemes, synthesizeGerman, TTS_VOICE }
  from '../src/live-tts.js';
const root = new URL('../', import.meta.url).pathname;
const basic = fs.readFileSync(root + 'src/basic.js', 'utf8');
const menus = fs.readFileSync(root + 'src/menus.js', 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
// Rotation/Resize-Stress: 300x horizontal<->vertikal, iOS-Zwischenwerte
for (let i = 0; i < 300; i++) {
  const land = i % 2 === 0;
  const s = sanitizeStageSize(land ? 932 : 0, land ? 430 : NaN,
    land ? 932 : 430, land ? 430 : 932, 932, 430);
  const c = canvasSizeForStage(s.width, s.height);
  ok(c.width >= 80 && c.height >= 80 && Number.isFinite(c.width),
    'canvas finite ' + i);
  ok(c.orientation === (land ? 'landscape' : 'portrait'),
    'orientation ' + i);
}
ok(sanitizeStageSize(0, 0, 0, 0, 0, 0).width === 1280, 'fallback size');
ok(renderWatchdogDecision(1000, 1200) === 'ok', 'watchdog ok');
ok(renderWatchdogDecision(1000, 2000) === 'repair', 'watchdog repair');
ok(renderWatchdogDecision(1000, 99999, { visible: false }) === 'hidden',
  'hidden no repair');
// Leon 22:01: Breite/Hoehe nie aus verschiedenen Quellen mischen
{
  const mixed = sanitizeStageSize(852, NaN, 393, 852, 852, 393);
  ok(mixed.width === 393 && mixed.height === 852 &&
    mixed.source === 'visualViewport',
    'kein Quellen-Mix: Paar aus visualViewport');
  const stage = sanitizeStageSize(852, 393, 393, 852, 393, 852);
  ok(stage.width === 852 && stage.height === 393 &&
    stage.source === 'stage', 'Stage-Paar gewinnt komplett');
  const inner = sanitizeStageSize(0, 0, NaN, NaN, 393, 852);
  ok(inner.source === 'inner' && inner.height === 852,
    'inner-Paar als letzter Fallback');
}
// Watchdog misst selbst: Abweichung ohne Event erkennen
ok(viewportMismatch({width:852,height:393},{width:393,height:852}),
  'Rotation ohne Event = Mismatch');
ok(viewportMismatch({width:393,height:852},{width:393,height:700}),
  'Toolbar/Tastatur-Hoehe = Mismatch');
ok(!viewportMismatch({width:393,height:852},{width:394,height:851}),
  '1px Rundung kein Mismatch');
ok(viewportMismatch(null,{width:393,height:852}),
  'nichts angewendet = Mismatch');
// RAF laeuft, aber draw wirft dauerhaft: trotzdem reparieren
ok(renderWatchdogDecision(1900, 2000, { lastDrawOkAt: 1000 }) ===
  'repair', 'RAF frisch + Draw alt = repair');
ok(renderWatchdogDecision(1900, 2000, { lastDrawOkAt: 1950 }) ===
  'ok', 'RAF + Draw frisch = ok');
const p = { x: NaN, y: Infinity, w: NaN, h: undefined, vx: NaN,
  vy: NaN, face: 7 };
ok(sanitizePlayerForRender(p, 0), 'player repaired');
ok(Number.isFinite(p.x) && p.x >= 0 && p.x < WORLD.w, 'x in world');
ok(Number.isFinite(p.y) && p.face === 1, 'y/face finite');
// Watchdog/Recovery verdrahtet
for (const s of ['repairRender', 'contextlost', 'contextrestored',
  'pageshow', 'visualViewport', "repairRender('visible')",
  "repairRender('frame-error')", 'setInterval',
  // Leon 22:01 endgueltig: kein Event muss ankommen
  'ResizeObserver', 'viewportMismatch(appliedStageSize',
  'resizePending', 'lastDrawOkAt', 'safeDraw',
  'Bild wird repariert', 'scrollTo(0, 0)'])
  ok(basic.includes(s), 'basic ' + s);
for (const s of ['refreshViewportUi', 'viewportSizeNow',
  "visualViewport?.addEventListener?.('resize',refreshViewportUi)",
  "addEventListener('snr-orientation'"])
  ok(menus.includes(s), 'menus ' + s);
{
  const css = fs.readFileSync(root + 'styles.css', 'utf8');
  ok(css.includes('100dvh') && css.includes('100dvw'),
    'dvh/dvw folgt iOS-Toolbar');
}
// Leerzeichen im Textfeld bleiben (Live-TTS)
ok(basic.includes('isContentEditable'), 'editable guard');
ok(/INPUT.*TEXTAREA.*SELECT/.test(basic), 'input guard');
// Stimme freundlich + Pausen
ok(TTS_VOICE.pitch >= 135 && TTS_VOICE.fricative >= 0.5 && TTS_VOICE.nasal <= 0.4, 'warm voice');
const ph = germanPhonemes('Hallo Leon, wir reden jetzt. Moin moin!');
ok(ph.some(x => x.p === 'pause-short' && x.dur >= 160 && x.dur <= 220), 'comma pause');
ok(ph.some(x => x.p === 'pause-long' && x.dur >= 280 && x.dur <= 380), 'sentence pause');
ok(ph.some(x => x.p === 'pause-word' && x.dur <= 30), 'word pause');
const samples = synthesizeGerman(
  'Hallo Leon, wir reden jetzt live miteinander.');
ok(samples.length > 16000 * 2, 'tts audio length');
ok(samples.every(Number.isFinite), 'tts finite');
// Resync-Eskalation statt Endlos-Hang
for (const s of ['onlineStallCount', 'snapshot-request',
  'setOnlineAbsentRemote?.(true)', 'Epoche auseinander'])
  ok(menus.includes(s), 'menus ' + s);
ok(speakingLevelDecision(0.012, 0.002).speaking, 'quiet voice speaks');
ok(!speakingLevelDecision(0.004, 0.002).speaking, 'silence no speak');
ok(speakingLevelDecision(0.05, 0.01).speaking, 'voice over floor');
ok(menus.includes('voiceNoiseFloor'), 'adaptive floor wired');
ok(menus.includes('Voice direkt mit anschalten') ||
  menus.includes('Voice an – sprich los'), 'mic allow starts capture');
const bonkState = {}; const bonkP = { face: 1, w: 36, h: 96 };
ok(triggerHeadBonkBall(bonkState, bonkP), 'head bonk ball triggers');
ok(bonkP.headBonkBallT === HEAD_BONK_BALL_SECONDS, 'ball timer');
ok(bonkState.moveSoundKind === 'headbonk', 'head bonk sound');
ok(bonkP.w === 36 && bonkP.h === 96, 'hitbox unchanged');
console.log(`render-watchdog tests ${n} ok`);
