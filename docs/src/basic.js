// Sprite N Run 2.0 — Movement-Aufbau auf Basic-Basis.
// Keine Texturen. Eigener Power-Suit (Samus-Prinzip, keine
// kopierten Nintendo-Assets) + Cube-Bloecke.
// Movement nach Leons Spec 25.12. (Frame-Werte bei 60 fps):
// Triple Jump Fenster 12 Frames, Instant Wall Jump Frames 0-6,
// Slide-Wall-Jump ab Slide-Frame 10, Doppelsprung, Momentum-Lenkung.
// Vormerkung Kampf: echte Mid-Air-Richtungswechsel spaeter nur ueber
// Angriffe / spezielle Manoever.
import { MAPS, mapByName, blockRuleViolations, LADDER_CHAR, applyMapOptions, normalizeCustomMap, logicalSpawnsForMap, mapElementPalette, editorPhysicsZones, EDITOR_PHYSICS_SPEC } from './maps.js?v=online-203';
import { CHAR_ART, CHAR_IDS, PLAYER_TRIM, charArt, charAnimFor, CHAR_ANIM, drawCharacterBody,
  drawBackdrop, drawBlock, drawTerrainRun, drawPlatformRun, drawLadderTile,
  terrainMaterial, drawChargeBall, drawSoulSprite, bgParallax, bgLayerY, decoKind, BG_PARALLAX, bgScreenOffset,
  BG_PERIOD, BG_SCENE_H, BG_APRON_H, BG_LAYER_H,
  CYBORG_HAND_STYLES, cyborgHandStyle, cyborgHandPose,
  armDepthOrder,
  FRAGILE_BLOCK_KINDS, FRAGILE_BLOCK_MATERIALS, FRAGILE_BLOCK_SHARDS,
  fragileBlockKind, lightState, drawCastShadowBand,
  drawContactShadow, shadowBandPose, shadowSlopeForCaster,
  contactShadowPose, chestLidAngle, chestLidPose, LIGHT_BY_KIND,
  celestialState, weatherState, WEATHER_BY_KIND,
  preloadMatchAssets, matchAssetSrcs, atlasFrameHoldSteal,
  CELESTIAL_PER_MAP, BAKED_CELESTIAL_REMOVED, LASER_WHIP_ART,
  drawLaserWhipCoil, modelBoxFor, frameForState, gaitFrameTime, gaitBobFor, GAIT_ARM_SPEC, gaitArmPose,
  drawPortrait, shieldTrimFor, atlasLimbSeg, drawArmorBall, ARMOR_BALL_SPEC,
  seqForState, turnFrameFor, attackPoseFor, CHAR_POSE_SEQ, CHAR_MODEL_BOX, LEON_STATE_BOX,
  CHAR_STATE_BOX, CHAR_STATE_ORDER, HAND_ANCHOR, HAND_ANCHOR_PHASE, handAnchorFor,
  MODEL_BOX_SPEC }
  from './art.js?v=online-203';
export { CHAR_ART, CHAR_IDS, PLAYER_TRIM, charArt, charAnimFor, CHAR_ANIM, bgParallax, bgLayerY, decoKind, BG_PARALLAX, bgScreenOffset,
  BG_PERIOD, BG_SCENE_H, BG_APRON_H, BG_LAYER_H,
  terrainMaterial,
  CYBORG_HAND_STYLES, cyborgHandStyle, cyborgHandPose,
  FRAGILE_BLOCK_KINDS, FRAGILE_BLOCK_MATERIALS, FRAGILE_BLOCK_SHARDS,
  fragileBlockKind, lightState, shadowBandPose, shadowSlopeForCaster, contactShadowPose,
  chestLidAngle, chestLidPose, LIGHT_BY_KIND, celestialState, weatherState,
  WEATHER_BY_KIND, CELESTIAL_PER_MAP, BAKED_CELESTIAL_REMOVED,
  preloadMatchAssets, matchAssetSrcs, atlasFrameHoldSteal,
  LASER_WHIP_ART, drawLaserWhipCoil, modelBoxFor, frameForState,
  drawPortrait, shieldTrimFor, atlasLimbSeg, drawArmorBall, ARMOR_BALL_SPEC,
  gaitFrameTime, gaitBobFor, GAIT_ARM_SPEC, gaitArmPose, seqForState, turnFrameFor, attackPoseFor, CHAR_POSE_SEQ, CHAR_MODEL_BOX,
  LEON_STATE_BOX, CHAR_STATE_BOX, CHAR_STATE_ORDER, HAND_ANCHOR,
  HAND_ANCHOR_PHASE, handAnchorFor, MODEL_BOX_SPEC };
export { MAPS, blockRuleViolations, LADDER_CHAR, applyMapOptions, normalizeCustomMap, logicalSpawnsForMap, mapElementPalette, editorPhysicsZones, EDITOR_PHYSICS_SPEC };
import { createLockstep, inputToWire, wireToInput, stateChecksum }
  from './online.js?v=online-203';
import { directPad } from './direct-controller.js?v=online-203';
import { planSfxQueue, createSfxMixer, SFX_EXTRA_SPEC,
  bellGainFor, sfxPriorityFor } from './music.js?v=online-203';
export { planSfxQueue, createSfxMixer, SFX_EXTRA_SPEC, bellGainFor,
  sfxPriorityFor };
export const UNIT = 48;
export const WORLD = { w: 40 * UNIT, h: 15 * UNIT };
export const FPS = 60;
export const MOVE = Object.freeze({
  // Traegheit wie New Super Mario Bros (Prinzip, Leon): Sprint ist
  // nicht sofort auf Max, sondern braucht einen Ansprintweg.
  // Sprint-Accel faellt mit dem Tempo ab (starker Antritt, dann
  // Ausrollen Richtung Max): 0 -> ~95% Sprint in ca. 0,65 s /
  // ca. 3-4 Bloecken Weg. Nicht zu traege, aber spuerbar.
  maxSpeed: 330, sprintSpeed: 475, accel: 1700, sprintAccel: 920,
  sprintAccelTaper: 0.45, skidDecel: 2000, friction: 1700,
  duckFriction: 2400, // Ducken bremst aus, kein Weiterlaufen
   gravity: 1900, jumpCut: 0.45, maxFall: 1050, fastFallFactor: 3.5,
  coyote: 0.08, jumpBuffer: 0.10,
  // Triple Jump: Sprung 1/2/3, Fenster nach Landung
  // Jede Stufe deutlich hoeher, solange das Timing sitzt (Leon):
  // Hoehen ca. 177 / 238 / 313 px. Aber nur im Sprint (Leon):
  // Sprint-Toggle an UND echtes Sprint-Tempo (ueber Lauf-Max),
  // im Stand / im normalen Lauf gibt es keine Kette.
  jumpSpeeds: Object.freeze([820, 950, 1090]),
  tripleWindowFrames: 12, tripleMinSpeed: 360, tripleBoost: 70,
  // Doppelsprung (einmal pro Luftphase, auch nach Sprung 3)
  doubleJumpSpeed: 760,
  // Wall Slide / Wall Jump
  wallSlideSpeed: 175, wallInstantFrames: 6, wallSlideReadyFrames: 10,
  wallJumpSpeed: 850, wallJumpAway: 365, wallJumpMinimalAway: 135,
  // Momentum-Lenkung in der Luft
  airAccelBase: 420, airAccelMomentum: 720, airReverseDecel: 780,
  headBonkDown: 300,
});
export const tripleWindow = MOVE.tripleWindowFrames / FPS;
// Fastfall (Leon online-199): normal erst ab Hoehepunkt
// (vy >= 0). Luft-Quick bremst die Vertikalbewegung nur
// minimal (x0,92), zaehlt danach als Fall: nach 4 Frames
// (60 Hz) darf frisch Runter auch vor dem Hoehepunkt den
// Fastfall starten, waehrend der Angriff weiterlaeuft.
// Bodenkontakt cancelt jede Luft-Quick mit Landeanimation
// ohne Stun/Landing-Lag, sofort wieder Kontrolle.
export const FASTFALL_SPEC = Object.freeze({
  apexVy: 0, quickDelayFrames: 4,
  quickDelaySeconds: 4 / FPS,
  quickVerticalSlowFactor: 0.92,
  landingPulse: 0.85 });
// FOV-Regler (Leon): Kamera-Zoom je Ausrichtung getrennt
// gespeichert. Horizontal wie bisher 50-160% (Standard 125%),
// vertikal/Portrait 20-160% (Standard 55%, damit man aehnlich
// viel Map-Breite sieht wie horizontal). Drehen schaltet auf den
// gespeicherten Wert der jeweiligen Ausrichtung zurueck, ohne
// den anderen zu ueberschreiben. Das Bild wird nie gequetscht:
// das Canvas bekommt das echte Seitenverhaeltnis des Displays
// (canvasSizeForStage), FOV aendert nur den sichtbaren Ausschnitt.
export const FOV_SPECS = Object.freeze({
  landscape: Object.freeze({ min:0.5, max:1.6, step:0.05, def:1.25 }),
  portrait: Object.freeze({ min:0.2, max:1.6, step:0.05, def:0.55 }),
});
export const FOV_SPEC = FOV_SPECS.landscape;
export const fovOrientation = (width, height) =>
  height > width ? 'portrait' : 'landscape';
export const clampFov = (z, orientation = 'landscape') => {
  const spec = FOV_SPECS[orientation] || FOV_SPECS.landscape;
  return Math.max(spec.min,
    Math.min(spec.max, Number.isFinite(z) ? z : spec.def));
};
export function normalizeFovByOrientation(values = {}, legacyZoom) {
  return {
    landscape: clampFov(values.landscape ?? legacyZoom, 'landscape'),
    portrait: clampFov(values.portrait, 'portrait'),
  };
}
// Canvas-Seitenverhaeltnis = Display-Seitenverhaeltnis, lange
// Seite 1280 logische Pixel. Dadurch skaliert die Anzeige in X
// und Y mit demselben Faktor: Character/Bloecke behalten ihre
// Proportionen, Portrait zeigt ueber das FOV mehr Map statt
// ein gestauchtes 1280x720-Bild.
export function canvasSizeForStage(stageW, stageH) {
  const w = Math.max(1, stageW || 1280), h = Math.max(1, stageH || 720);
  const longSide = 1280;
  if (w >= h) return { width: longSide,
    height: Math.max(1, Math.round(longSide * h / w)),
    orientation: 'landscape', aspect: w / h };
  return { width: Math.max(1, Math.round(longSide * w / h)),
    height: longSide, orientation: 'portrait', aspect: w / h };
}
// Sichtbare Weltbreite bei gegebenem FOV: kleiner = mehr Map
export const fovVisibleWidth = (viewW, zoom, orientation) =>
  viewW / clampFov(zoom, orientation);
// Render-Watchdog (Leon online-41, Mobile-Standbild): Audio lief,
// Bild fror ein, Character weg, Drehen reparierte. Ursachenklasse:
// iOS-Resize/visualViewport setzt Canvas zurueck (Kontext/Transform/
// Clip verloren) oder ein Draw-Fehler wiederholt sich jeden Frame.
// Reine Entscheidungen hier, testbar ohne Browser.
export function sanitizeStageSize(stageW, stageH, vvW, vvH,
    innerW, innerH) {
  // Leon 2026-12-29 22:01 (Bugs nur per Drehen behebbar):
  // Breite/Hoehe NIE aus verschiedenen Quellen mischen. Die
  // alte Auswahl nahm z. B. die neue Stage-Breite mit der
  // alten visualViewport-Hoehe und erzeugte ein falsches
  // Seitenverhaeltnis, das erst die naechste Rotation heilte.
  // Jetzt gewinnt die erste Quelle mit BEIDEN gueltigen
  // Werten als zusammengehoeriges Paar.
  const valid = v => Number.isFinite(v) && v >= 80;
  for (const [w, h, source] of [
      [stageW, stageH, 'stage'], [vvW, vvH, 'visualViewport'],
      [innerW, innerH, 'inner']])
    if (valid(w) && valid(h))
      return { width: Math.min(4096, w),
        height: Math.min(4096, h), source };
  return { width: 1280, height: 720, source: 'fallback' };
}
// Weicht die tatsaechliche Stage von der zuletzt aufs Canvas
// angewendeten Groesse ab? Der Watchdog misst das alle
// 250 ms selbst, statt sich auf Resize-Events zu verlassen,
// die iOS bei Toolbar/Miniplayer/Tastatur verlieren kann.
export function viewportMismatch(applied, current,
    tolerancePx = 2) {
  if (!applied || !current) return true;
  const { width: aw, height: ah } = applied;
  const { width: cw, height: ch } = current;
  if (![aw, ah, cw, ch].every(v => Number.isFinite(v) && v >= 80))
    return true;
  return Math.abs(aw - cw) > tolerancePx ||
    Math.abs(ah - ch) > tolerancePx ||
    fovOrientation(aw, ah) !== fovOrientation(cw, ch);
}
export function renderWatchdogDecision(lastFrameAt, now,
    { visible = true, thresholdMs = 700, lastDrawOkAt = null } = {}) {
  if (!visible) return 'hidden';
  if (!Number.isFinite(lastFrameAt) || lastFrameAt <= 0)
    return 'repair';
  if (now - lastFrameAt > thresholdMs) return 'repair';
  // RAF allein beweist kein Bild: wirft draw() jeden Frame,
  // lief RAF weiter und das Standbild blieb fuer immer.
  // Entscheidend ist der letzte ERFOLGREICH fertig gezeichnete
  // Frame.
  if (lastDrawOkAt !== null &&
      (!Number.isFinite(lastDrawOkAt) || lastDrawOkAt <= 0 ||
       now - lastDrawOkAt > thresholdMs))
    return 'repair';
  return 'ok';
}
export function sanitizePlayerForRender(p, index = 0) {
  if (!p) return false;
  let fixed = false;
  const num = (key, fallback) => {
    if (!Number.isFinite(p[key])) { p[key] = fallback; fixed = true; }
  };
  num('x', 120 + index * 240); num('y', WORLD.h - 180);
  num('w', DUMMY.w); num('h', DUMMY.h);
  num('vx', 0); num('vy', 0); num('face', 1);
  p.x = wrapFiniteX(p.x);
  p.y = Math.max(-(DEATH_ZONE_SPEC.topLengths + 1) * DUMMY.h,
    Math.min(WORLD.h + 2 * UNIT, p.y)); // Todesfall darf unter die Map fallen
  if (p.face !== -1 && p.face !== 1) { p.face = 1; fixed = true; }
  return fixed;
}
const wrapFiniteX = x => ((x % WORLD.w) + WORLD.w) % WORLD.w;
export const wallInstantWindow = MOVE.wallInstantFrames / FPS;
export const wallSlideReady = MOVE.wallSlideReadyFrames / FPS;

// Power-Suit, normale menschliche Anatomie (Seitenansicht, ~7 Kopfhoehen
// auf 96 px). Armmasse sind die einzige Quelle fuer Animation + Hitbox.
export const DUMMY = Object.freeze({
  w: 36, h: 96, headR: 11, neck: 5,
  shoulderY: 30, hipY: 56,
  upperArm: 28, forearm: 26, fistR: 9,
  thigh: 24, shin: 22,
});
export const ARM_LENGTH = DUMMY.upperArm + DUMMY.forearm; // 54
export const LEG_LENGTH = DUMMY.thigh + DUMMY.shin; // 46

// Lauf-/Sprint-/Sprung-Animation (Leon 2026-12-29): echte
// Gangart statt Bein-Wackeln. Fuss setzt auf, rollt ab, hebt
// in der Schwungphase mit gebeugtem Knie ab und schwingt nach
// vorne; Arme schwingen gegenlaeufig zum gleichseitigen Bein,
// beim Sprinten angewinkelt (Jogging) mit Oberkoerper-Lean.
export const LOCOMOTION_SPEC = Object.freeze({
  strideRun: 19, strideSprint: 30, liftRun: 9, liftSprint: 20,
  sprintLean: 12, jumpCrouchSeconds: 0.10,
});
export function gaitLeg(phase, side, sprintF = 0) {
  const s = Math.max(0, Math.min(1, sprintF));
  const ph = phase + (side > 0 ? 0 : Math.PI);
  const swing = Math.sin(ph);            // +1 Fuss vorne (Aufsetzen)
  const lift = Math.pow(Math.max(0, Math.cos(ph)), 1.15); // Schwungphase
  const stride = LOCOMOTION_SPEC.strideRun +
    (LOCOMOTION_SPEC.strideSprint - LOCOMOTION_SPEC.strideRun) * s;
  const stridePosition=swing>0.45?'front':swing<-0.45?'back':'passing';
  const rear=stridePosition==='back';
  return {
    // Leon online-199: hinteres Bein (Innenseite) ist vor
    // dem vorderen Bein (Aussenseite) sichtbar. Tiefe und
    // Surface folgen der Schrittposition. Auf der X-Achse
    // nimmt jedes Bein die Anfangsposition des anderen
    // ein (side>0 startet +X/vorne, side<0 -X/hinten).
    identity: side > 0 ? 'legA' : 'legB',
    startX: side > 0 ? 1 : -1,
    x: swing,
    xAxisStartSwapped: Math.sign(swing|| (side>0?1:-1))!==(side>0?1:-1),
    layer: rear ? 'foreground' : 'background',
    surface: rear ? 'inside' : 'outside',
    depth: rear ? 3 : 1,
    fixedDepthIdentity:false, depthByStridePosition:true,
    depthSwapsWithStride:true,
    rearInsideInFrontOfFrontOutside:true,
    rearInsideOccludesFrontOutside:true,
    stridePosition,
    strideSegment: Math.cos(ph)>=0
      ?'swing-back-to-front':'stance-front-to-back',
    phaseOffset: side > 0 ? 0 : Math.PI,
    swing, lift,
    footDx: swing * stride,
    footLift: lift * (LOCOMOTION_SPEC.liftRun +
      (LOCOMOTION_SPEC.liftSprint - LOCOMOTION_SPEC.liftRun) * s),
    // Knie immer anatomisch vor der Hueft-Fuss-Linie, in der
    // Schwungphase stark gebeugt (Fuss zieht unter dem Koerper durch)
    kneeDx: swing * stride * 0.5 + 6 + lift * (7 + 5 * s),
    kneeLift: lift * (6 + 6 * s) + Math.max(0, swing) * 2,
  };
}
// Sprungpose: Hocke beim Absprung -> Beine strecken (Abstoss)
// -> Steigen Knie angezogen -> Fallen Beine Richtung Boden
// vorbereiten. Rueckgabe relativ zu Huefte/Bodenlinie.
export function jumpLegPose({ vy = 0, jumpT = 9, side = 1 } = {}) {
  const rise = Math.max(0, Math.min(1, -vy / 700));
  const fall = Math.max(0, Math.min(1, vy / 700));
  const crouch = jumpT < LOCOMOTION_SPEC.jumpCrouchSeconds
    ? Math.sin(Math.PI * jumpT / LOCOMOTION_SPEC.jumpCrouchSeconds) : 0;
  const push = jumpT >= 0.06 && jumpT < 0.26
    ? Math.sin(Math.PI * (jumpT - 0.06) / 0.20) : 0;
  const front = side > 0;
  let footDx = front ? 9 + 7 * rise - 3 * fall
    : -11 - 11 * push + 7 * fall;
  let footUp = front ? 15 + 15 * rise - 11 * fall
    : 5 + 13 * rise - 2 * fall - 4 * push;
  let kneeDx = front ? 15 + 6 * rise : -2 + 8 * fall - 6 * push;
  let kneeDy = front ? DUMMY.thigh - 9 - 7 * rise + 5 * fall
    : DUMMY.thigh - 2 - 4 * rise + 3 * fall;
  if (crouch > 0) { // Hocke: Knie vor, Fuesse unter dem Koerper
    footDx = footDx * (1 - crouch) + side * 3 * crouch;
    footUp = footUp * (1 - crouch) + 13 * crouch;
    kneeDx = kneeDx * (1 - crouch) + 19 * crouch;
    kneeDy = kneeDy * (1 - crouch) + (DUMMY.thigh - 11) * crouch;
  }
  return { footDx, footUp: Math.max(0, footUp), kneeDx, kneeDy, crouch, push };
}
// Ducken (Leon): nach unten lenken. Echtes Ducken (Knie gebeugt,
// Oberkoerper/Kopf tiefer), kein Schrumpfen. Schulter/Hitbox
// wandern exakt mit der sichtbaren Armposition nach unten.
export const DUCK_DROP = 44;
// Duck-Hitbox-Oberkante (Leon): so tief, dass Projektile auf
// gleicher Ebene darueber hinweggehen (Rakete Unterkante
// y+38, ungeladener Ball Unterkante y+36, Kopf y+42).
export const DUCK_TOP = 42;
// Dynamisches Touch-Pad (Leon): Finger setzt Pad, Knopf folgt dem Finger,
// Pad-Mitte bleibt immer links der Bildschirmmitte (nie ueber die Mitte).
export function clampTouchPadCenter(x, y, stageW, stageH, radius) {
  return {
    x: Math.max(radius, Math.min(stageW / 2 - radius, x)),
    y: Math.max(radius, Math.min(stageH - radius, y)),
  };
}
export function touchPadVector(dx, dy, travel) {
  const dist = Math.hypot(dx, dy);
  const scale = dist > travel && dist > 0 ? travel / dist : 1;
  const kx = dx * scale, ky = dy * scale;
  const nx = travel > 0 ? kx / travel : 0;
  const ny = travel > 0 ? ky / travel : 0;
  return { knobX: kx, knobY: ky, nx, ny,
    left: nx < -0.25, right: nx > 0.25,
    // Ducken erst bei deutlichem Runterlenken, damit diagonales
    // Laufen nicht aus Versehen duckt
    down: ny > 0.45, up: ny < -0.45 };
}
export const FIGHT = Object.freeze({
  attackTime: 0.34, attackWindup: 0.09, attackActive: 0.13,
  attackCooldown: 0.46, reach: ARM_LENGTH, height: DUMMY.fistR * 2,
  knockX: 360, knockY: -260, invuln: 0.45, winKOs: 3,
  // Richtungs-Schlaege (Leon): Seite = Arm, oben = Arm gerade hoch,
  // unten = Wirbeltritt mit dem Bein in beide Richtungen. Der
  // Wirbeltritt hat bewusst weniger Reichweite als der Seitenschlag:
  // Beinlaenge 46 < Armlaenge 54, und er trifft nur auf Beinhoehe –
  // der Kopf bleibt offen, ein Stomp von oben trifft waehrenddessen.
  spinReach: LEG_LENGTH, spinHeight: 12,
  // Schild wie in Smash (Prinzip, eigene Umsetzung, Leon):
  // Blase halten = Angriffe/Projektile/Stomp blocken. Sie hoert
  // nach einem Treffer NICHT auf: sie wird kleiner und bleibt
  // oben, solange man haelt (Shield-Stun sperrt nur Aktionen).
  // Beim Halten wird sie langsam kleiner, regeneriert sonst.
  // Komplett kaputt = kurz ausgeknockt, gratis Hit moeglich,
  // danach (Hit oder Zeit um) wieder normal.
  // Treffer kurz nach dem Hochziehen = Parry (kein Schaden/Stun).
  // Schild + Seite = Rolle, Schild + runter = Spot-Dodge,
  // Schild in der Luft = Air-Dodge (einmal pro Luftphase).
  shield: Object.freeze({ max: 100, drain: 8, regen: 9,
    parryWindow: 5 / 60, dropLag: 0.12, breakStun: 2.0, // Smash Parry: 5f Fenster
    // Schild-Glow (Leon): Ein geblockter Treffer zeigt KEINE
    // separate Getroffen-Animation am Character. Stattdessen
    // fliesst die verlorene Schildenergie sichtbar aus der
    // Blase - staerkerer Schlag = staerkeres/laengeres Glow -
    // bis die Blase auf die Groesse geschrumpft ist, die der
    // Hit verursacht hat.
    glowMin: 0.20, glowPerDamage: 0.014, glowMax: 0.62,
    rollTime: 0.48, spotTime: 0.42, airTime: 0.42 }),
  // Suit-Moveset nach Samus-Prinzip (eigene Umsetzung/Namen),
  // ZWEI Knoepfe, strikt getrennt (Leon):
  // Schnellangriff (⚔) = Uppercut/Jab-Kombo, Ueberkopfhieb,
  // Dash, Slide, Upswing; Luft Neutral-Spin-Kick, Seiten-/
  // Hoch-Wirbel, Spike. Niemals ein Spezial. (Tote Alt-Moves
  // side/up/nair/fair/bair/uair entfernt, Audit A.)
  // Spezialangriff (✦) = Ladungsschuss (Toggle: drücken lädt,
  // erneut drücken feuert, Schild speichert den Fortschritt),
  // Rakete (Seite), Schraubenwirbel (hoch), Bombe (runter).
  // Niemals ueber den Schnellangriff-Knopf.
  attacks: Object.freeze({
    jab: Object.freeze({ time: 0.312, windup: 0, active: 0.288, cooldown: 0.38 }), // Neutral LUFT: Spin-Kick 2 Paper-Tritte
    uppercut: Object.freeze({ time: 0.168, windup: 0.04, active: 0.064, cooldown: 0.248 }), // Neutral BODEN: Uppercut diagonal
    jab2: Object.freeze({ time: 0.30, windup: 0.07, active: 0.11, cooldown: 0.46 }),
    jab3: Object.freeze({ time: 0.42, windup: 0.12, active: 0.16, cooldown: 0.72 }),
    ftilt: Object.freeze({ time: 0.30, windup: 0.05, active: 0.12, cooldown: 0.48 }), // Seiten-Quick: kurzer schneller Ueberkopfhieb
    dash: Object.freeze({ time: 0.36, windup: 0.05, active: 0.16, cooldown: 0.60 }), // laufend: Fast-Attack-Ueberkopfhieb
    // Hoch+Schnell ersetzt (Leon 22:49): Boden = Waffe mit
    // voller Wucht ausholen, Schwung genau ueber dem Character,
    // Waffe auf den Boden schlagen. Luft = sofort 145 Grad
    // Z-Drehung + ca. 4 schnelle Y-Drehungen mit Wirbel.
    upswing: Object.freeze({ time: 0.58, windup: 0.16, active: 0.24, cooldown: 0.84 }),
    upwhirl: Object.freeze({ time: 0.48, windup: 0, active: 0.48, cooldown: 0.74 }),
    // Seite Luft (Leon 30.12.): exakt wie diagonal hoch
    // (Luftwirbel), nur genau horizontal ausgerichtet.
    sidewhirl: Object.freeze({ time: 0.48, windup: 0, active: 0.48, cooldown: 0.74 }),
    slide: Object.freeze({ time: 0.58, windup: 0.04, active: 0.46, cooldown: 0.88 }),
    // Luft Runter+Schnell (Leon 2026-12-29): Spike-Tritt.
    // Boden Runter+Schnell bleibt der Slide. Beine erst
    // deutlich anziehen (Windup), dann nach unten treten.
    dair: Object.freeze({ time: 0.48, windup: 0.14, active: 0.17, cooldown: 0.76 }),
    // Spezialangriffe (✦), eigener Knopf, eigene Cooldowns
    charge: Object.freeze({ time: 0.30, windup: 0.05, active: 0.12, cooldown: 0.48 }),
    // Rakete (Seite+Spezial, Leon): Animation/Freeze exakt 0,7 s,
    // Character faellt dabei deutlich langsamer genau vertikal.
    missile: Object.freeze({ time: 0.70, windup: 0.14, active: 0.14, cooldown: 0.84 }),
    // Hoch+Spezial (Leon): orangener Fussball, Angriff nur bis
    // zum Hoehepunkt, bis zu 3 Hits in regelmaessigen Abstaenden.
    screw: Object.freeze({ time: 1.0, windup: 0.08, active: 0.84, cooldown: 1.10 }),
    bomb: Object.freeze({ time: 0.38, windup: 0.08, active: 0.12, cooldown: 0.52 }),
    // Greifen (eigener Knopf, Leon): geht DURCH das Schild,
    // dafuer Whiff = lange offen (punishable wie in Smash).
    grab: Object.freeze({ time: 0.52, windup: 0.09, active: 0.14, cooldown: 0.78 }),
  }),
});
export const attackTiming = p => FIGHT.attacks[p.attackKind] || FIGHT.attacks.ftilt;
// Recovery/Konterfenster (Leon 2026-12-29): Nach der aktiven
// Phase ist man kurze Frames festgelegt (kein Schild/Dodge/
// Sprung/Greifen/neuer Angriff, nur Jab-Kombo darf gepuffert
// werden). Leichte Angriffe oeffnen kurz, schwere/Grab/Slide
// deutlich laenger - wer den Whiff liest, landet den Konter
// garantiert, wer blind drueckt, wird selbst bestraft.
export const attackRecoverySeconds = kind => {
  const cfg = FIGHT.attacks[kind] || FIGHT.attacks.ftilt;
  return Math.max(0, cfg.cooldown - cfg.windup - cfg.active);
};
export function attackRecoveryRemaining(p) {
  if (!p || !(p.recoveryT > 0)) return 0;
  const total = p.recoveryTotal ?? attackRecoverySeconds(p.attackKind);
  return p.recoveryT <= total + 1e-9 ? p.recoveryT : 0;
}
export const inAttackRecovery = p => attackRecoveryRemaining(p) > 0;
// online-136 Frame-Phasen Atlas: Angriffs-Alter aus der echten
// Phase, nicht aus cfg.time. cfg.time (attackT) endet vor der
// Recovery (cooldown = Startup+Active+Recovery, MOVE_DATA):
// vorher fiel die Animation/Hurtbox mitten in der Recovery
// auf Idle zurueck und Active startete noch im Lead-Frame,
// Recovery noch im Key-Frame (linear ueber cfg.time).
// Recovery-Alter aus recoveryT/recoveryTotal (deckt Grab-
// Varianten, Rakete 0,42, Screw 0,08 exakt ab).
export function attackAgeSeconds(p) {
  if (!p || !FIGHT.attacks[p.attackKind]) return null;
  const cfg = attackTiming(p);
  const rem = attackRecoveryRemaining(p);
  if (rem > 0) {
    const total = p.recoveryTotal ??
      attackRecoverySeconds(p.attackKind);
    return cfg.windup + cfg.active + Math.max(0, total - rem);
  }
  if (p.attackT > 0) return Math.max(0, cfg.time - p.attackT);
  return null;
}
// Progress 0..1 in drei Phasen-Dritteln fuer die 6-Frame-
// Atlas-Sequenz: Startup -> Lead (Frame 0-1), Active -> Key
// (2-3), Recovery -> Follow (4-5), bis Recovery-Ende.
export function attackPhaseProgress(p) {
  const age = attackAgeSeconds(p);
  if (age == null) return null;
  const cfg = attackTiming(p);
  const actEnd = cfg.windup + cfg.active;
  const total = p.recoveryTotal;
  // Bombe: keine Recovery-Sperre (total 0), Follow laeuft
  // nur visuell bis cfg.time aus.
  const follow = total > 0 ? total
    : Math.max(0.001, cfg.time - actEnd);
  if (age < cfg.windup) return (age / cfg.windup) / 3;
  if (age < actEnd)
    return (1 + (age - cfg.windup) / cfg.active) / 3;
  return Math.min(0.999,
    (2 + Math.min(1, (age - actEnd) / follow)) / 3);
}
// Angriffs-Spec (Leon): Schnell Boden Reihenfolge entscheidet,
// Spezial setzt immer die Geschwindigkeit zurueck. Raketen-Freeze
// 0,7 s mit langsamem Vertikalfall, Hoch-Spezial = orangener
// Fussball (ca. 1/3 Character, nur Ball-Hitbox), bis zu 3 Hits
// im regelmaessigen Abstand, Sarg mit Kreuz + Glocke nur bei 0 %.
// GEWOLLTE MECHANIK (Leon, 2026-12-28, frueherer Fehler): Der
// Hoehepunkt ist das Ende des Angriffs. Ab dem Apex macht der
// Ball keinen Schaden/Stun mehr und zieht niemanden mit; man
// bleibt einfach Ball und kann nichts tun, bis man auf einer
// Oberflaeche landet (Lenken beim Fallen geht). Einzige
// Cancel-Regel Oben-B (Leon, 2026-12-28): Nur ein Schlag, der
// STAERKER ist als ein einzelner Oben-B-Treffer (max. 20 %,
// also > 20 % Schaden) UND aus einer Reichweite kommt, bei der
// der Angreifer selbst nicht vom Ball getroffen wuerde
// (Projektil/weit ausserhalb der Ball-Hitbox), cancelt die
// Oben-B. Schwaechere/gleich starke Schlaege und Nahkampf in
// Ball-Reichweite canceln nicht (Schaden ja, Unterbrechung
// nein, Angreifer wird vom Ball getroffen). Ball-Hitbox etwas
// erweitert (Radius 16 -> 20, sichtbarer Ball waechst mit,
// sichtbar = Hitbox), damit man sich leicht in jemanden
// hineinstellen und ihn vom Boden mit der Oben-B treffen kann.
// Treffer-Sound: viele kleine Hits eines drehenden Objekts,
// wie ein Hobel auf Holz (synthetisiert), plus Spin-Whoosh.
// Ausnahme: ein noch ungenutzter Doppelsprung geht aus dem
// Ball heraus. Doppelsprung (Leon, 2026-12-28): verwandelt
// kurzzeitig in einen Fussball, bis der Hoehepunkt des
// Doppelsprungs erreicht ist, dann wieder Character. Der Ball
// dreht sich in JEDER Animation (Hoch-Spezial, Dodge-Rolle,
// Doppelsprung) in die Richtung, in die er fliegt/rollt,
// Drehgeschwindigkeit proportional zur Geschwindigkeit, mit
// Spin-Whoosh-Sound. Ball = Character selbst, kein Overlay.
export const ATTACK_SPEC = Object.freeze({
  runAttackSpeed: 180, missileFreeze: 0.70, missileFall: 110,
  footballR: 20, footballHitR: 24, footballJump: 1180, screwHitGap: 0.33,
  // Up-Heavy-Hitbox (Leon, 2026-12-28): Radius 24 statt
  // sichtbarer 20 px (48 statt 40 px Durchmesser, +4 px je
  // Seite), trifft schon minimal bevor Ball und Gegner sich
  // beruehren/clippen wuerden. Ausdrueckliche Ausnahme zur
  // sichtbar=Hitbox-Regel nur hier.
  screwCancelDamage: 20, // Cancel nur bei > 20 % (Leon)
  upSwingReach: 70, upSwingDamage: 12,
  upSwingLaunchHeight: DUMMY.h * 2,
  upSwingLaunchVy: -Math.sqrt(2 * MOVE.gravity * DUMMY.h * 2),
  upWhirlDamage: 3.5, upWhirlRotations: 4,
  upWhirlSeconds: 0.48, upWhirlZDeg: 145,
  spinVerticalDeg: 180, spinDiagonalDeg: 145,
  spinHorizontalDeg: 90, spinSteerDegPerSec: 600,
  // Leon online-97: Spin bis 45 Grad unter horizontal
  // (Winkel 45), reines Runter bleibt Stomp/Spike-Zone
  // mit 44 Grad Puffer zur Diagonal-unten-Eingabe.
  spinDownDiagonalDeg: 45, spinDownBufferDeg: 44,
  upWhirlPushVy: -380, upWhirlFinalVx: 460,
  upWhirlFinalVy: -780, upQuickInputBuffer: 0.18,
  sideChopReach: 62,
  neutralKickReach: 1.5, neutralKickPeak: 2,
  neutralRearFactor: 0.5,
  screwHits: 3, screwPercentDamages: Object.freeze([14, 16, 20]),
  coffinTime: 1.25, hitstop: 0.045,
  playerClip: 4, playerPush: 150,
});
// Respawn-Cooldown (Leon online-99): Nach jedem Tod 3 s
// Wartezeit am Spawn (Anzeige 3/2/1, jede Sekunde Sound),
// erst dann wieder spielbar (+1,5 s unverwundbar wie bisher).
export const RESPAWN_SPEC = Object.freeze({ seconds: 3,
  invulnAfter: 1.5 });
// Death Zone (Leon online-99): Unten stirbt, wer ganz unter
// den Bildschirm-/Map-Rand faellt (ganzer Character nicht
// mehr sichtbar, Oberkante >= Map-Unterkante). Oben stirbt,
// wer 5 Characterlaengen ausserhalb des Bildschirms ist
// (Unterkante <= -5 Laengen). Riesige Stichflamme bis zur
// halben Map symbolisiert den Tod, unten wie oben, leicht
// geneigt entgegen der Laufrichtung (aus der Richtung, aus
// der man kam), mit eigenem Sound.
export const DEATH_ZONE_SPEC = Object.freeze({
  topLengths: 5, flameHeightFactor: 0.5,
  flameSeconds: 0.9, tiltRad: 0.18 });
export function deathZoneFor(p) {
  if (!p || p.out || p.away || p.coffinT > 0 ||
      p.respawnWaitT > 0) return null;
  if (p.y >= WORLD.h) return 'bottom';
  if (p.y + p.h <= -DEATH_ZONE_SPEC.topLengths * DUMMY.h)
    return 'top';
  return null;
}
export function deathFlamePose(fx) {
  const height = WORLD.h * DEATH_ZONE_SPEC.flameHeightFactor;
  const dir = fx.dir || 1;
  // Spitze geneigt entgegen der Laufrichtung
  const tipDx = -dir * Math.sin(DEATH_ZONE_SPEC.tiltRad) * height;
  return { height, tipDx, tilt: -dir * DEATH_ZONE_SPEC.tiltRad,
    baseY: fx.edge === 'top' ? 0 : WORLD.h,
    tipY: fx.edge === 'top' ? height : WORLD.h - height };
}
export const respawnShownNumber = t =>
  t > 0 ? Math.max(1, Math.min(3, Math.ceil(t))) : 0;
// Block-Material-Sounds (Leon online-99): je Map-Material
// eigenes Klangprofil fuer Dagegen-Schlagen (hit), Anbrechen
// (crack) und Brechen (break) + Wiedererscheinen (respawn).
// family: wood=splittert, glass=klirrt, stone=knackt dumpf,
// metal=metallisch, soft=weich/erdig.
export const BLOCK_MATERIAL_SOUND = Object.freeze({
  christmas:{family:'wood',freq:820,q:0.9,ticks:5},
  cyber:{family:'metal',freq:1450,q:2.6,ticks:4},
  jungle:{family:'wood',freq:700,q:0.8,ticks:5},
  meadow:{family:'wood',freq:900,q:0.9,ticks:5},
  ice:{family:'glass',freq:2900,q:3.2,ticks:7},
  desert:{family:'soft',freq:480,q:0.7,ticks:4},
  beach:{family:'wood',freq:760,q:0.8,ticks:5},
  volcano:{family:'stone',freq:380,q:1.2,ticks:5},
  castle:{family:'stone',freq:520,q:1.4,ticks:5},
  ghost:{family:'wood',freq:620,q:0.7,ticks:4},
  fortress:{family:'stone',freq:440,q:1.3,ticks:5},
  crystal:{family:'glass',freq:3400,q:3.6,ticks:8},
  portal:{family:'glass',freq:2400,q:3.0,ticks:6},
  sky:{family:'stone',freq:980,q:1.8,ticks:5},
  mushroom:{family:'soft',freq:560,q:0.8,ticks:4},
  night:{family:'stone',freq:600,q:1.4,ticks:5},
  // Untergrund = Kristallhoehle, klirrt wie crystal statt
  // Nacht-Stein-Fallback (Maps/Sound-Runde).
  underground:{family:'glass',freq:3100,q:3.4,ticks:8},
});
export function blockMaterialSound(kind, phase = 'break') {
  const base = BLOCK_MATERIAL_SOUND[kind] ||
    BLOCK_MATERIAL_SOUND.night;
  const scale = phase === 'hit' ? 0.45
    : phase === 'crack' ? 0.7 : phase === 'respawn' ? 0.5 : 1;
  return { ...base, kind: BLOCK_MATERIAL_SOUND[kind] ? kind : 'night',
    phase, freq: Math.round(base.freq * (phase === 'respawn' ? 1.6 : 1)),
    duration: phase === 'hit' ? 0.12 : phase === 'crack' ? 0.20
      : phase === 'respawn' ? 0.22 : 0.44,
    gain: 0.34 * scale,
    ticks: phase === 'hit' ? 1 : phase === 'crack' ? 2
      : phase === 'respawn' ? 3 : base.ticks };
}
// Sound-Audit-Register (Leon online-99): jede Interaktion im
// Spiel -> Sound-Art. Test prueft Verdrahtung + Abspiel-Spec.
export const SOUND_AUDIT = Object.freeze({
  laufen:'step', sprinten:'sprintstep', sprung:'jump',
  triple:'triple', doppelsprung:'doublejump',
  wandsprung:'walljump', wandrutschen:'wallslide',
  wandstoss:'wallbump', landen:'land', rutschen:'slide',
  leiter:'ladder', leiterAb:'ladderoff', ducken:'duck',
  plattformRunter:'dropthrough', sprintAn:'sprinton',
  sprintAus:'sprintoff', papierDrehung:'paperturn',
  fastfall:'fastfall', flammenflug:'flameflight',
  ballCancel:'ballcancel', ballTraege:'ballinert',
  schildAn:'shield', schildBlock:'shieldblock',
  schildBereit:'shieldready', parry:'parry',
  schildbruch:'shieldbreak', dodge:'dodge',
  grabWurfPeitsche:'whipthrow', grabTreffer:'whipcrack',
  grabHalten:'grab', grabSchlag:'pummel',
  grabLoslassen:'grabrelease', wurf:'throw',
  kantenLasso:'edgelasso', kantenHang:'ledgehang',
  kantenAufstieg:'ledgeclimb', kantenRolle:'ledgeroll',
  kantenAbfall:'ledgedrop',
  luftwurfTritt:'airthrowkick', luftwurfHoch:'airthrowup',
  luftwurfBall:'airthrowball', luftwurfRunterHeben:'airthrowdownlift',
  luftwurfRunterSlam:'airthrowdownslam',
  pound:'pound', poundCancel:'poundcancel',
  seitenhieb:'sidechop', neutralTritt:'neutralkick',
  uppercut:'uppercut', hochSchwung:'upswing',
  hochSlam:'upswingslam', wirbel:'upwhirl',
  wirbelFinisher:'upwhirlfinisher', wirbelBohrTreffer:'drillhit', spike:'dair',
  spikeBounce:'spikebounce', smash:'smash', whiff:'whiff',
  rakete:'missile', bombe:'bomb', bombenAbpraller:'bombbounce',
  explosion:'explosion', ladungSpeichern:'chargestore',
  fussball:'football', dose:'dose', trinken:'drink',
  dosenTritt:'cankick', dosenStun:'canstun',
  dosenLandung:'canland', dosenVerfall:'canexpire',
  tankTreffer:'tank', muenze:'coin',
  muenzenDose:'coindose', muenzeRespawn:'coinrespawn',
  // Item-Box = Schatztruhe (chestopen); Truhe bleibt offen
  // stehen (CHEST_SPEC.stayOpen), kein truheZu/coin3 mehr.
  itemBox:'chestopen', truheAuf:'chestopen',
  truheLeer:'chestempty',
  itemFlug:'itemfly', itemFangen:'itemcatch',
  muenzeEinstecken:'pocket', kopfstoss:'headbonk',
  blockBump:'blockbump', blockDagegen:'blockhit',
  blockAnbrechen:'blockcrack', blockBrechen:'blockbreak',
  blockRespawn:'blockrespawn', portal:'portal',
  portalSaugen:'portalsuck', portalWaechter:'portalpeek',
  spriteSpawn:'spritespawn', spriteDiebstahl:'spritesteal',
  spriteDropLandung:'spritedrop',
  gegnerTreffer:'enemyhit', gegnerAngriff:'enemyattack',
  gegnerSprung:'enemyjump', gegnerFlattern:'enemyflap',
  gegnerGeist:'enemyghost', gegnerBesiegt:'enemy',
  gegnerMuenze:'enemycoin', gegnerRespawn:'enemyrespawn',
  todesfall:'deathfall', todesFlamme:'deathflame',
  respawnTick:'respawntick',
  respawn:'respawn', projektilWand:'projectilewall',
});
// Prozent-System (Leon): Jedes Leben startet mit 500 %, Schaden
// zieht Prozent ab (500 % -> 0 %), Anzeige unten mittig wie in
// Smash. Kein Trefferereignis macht mehr als 50 % Schaden; bei
// 0 % kommt der Sarg mit Kreuz + Glockenturm, dann Leben/Respawn.
// maxDamage 60 erreicht nur der voll geladene Charge-Ball
// (Leon); alle anderen Treffer bleiben <= 30 %.
export const PERCENT_SPEC = Object.freeze({ max: 150, maxDamage: 60,
  startDefault: 150, startMax: 999 });
// Knockback (Leon 22:37): Je weniger Restprozent, desto
// weiter/hoeher schleudert derselbe Schlag. 150 % = bisherige
// Staerke, darunter waechst sie stetig, darueber sinkt sie.
// Unter 50 % (nach dem Schaden) = Flammenflug: ca. 1 s mit
// exakt 5x Sprint-Maximalgeschwindigkeit in Schlagrichtung,
// keine Steuerung, Flammen + Flammensound. Danach Kontrolle
// zurueck; das Momentum klingt logisch/angenehm ab und ist ab
// dann wieder normal veraenderbar. Spike bleibt Ausnahme:
// seine Richtung ist der Boden/Bounce, er skaliert nur.
export const KNOCKBACK_SPEC = Object.freeze({
  flameBelowPercent: 50, flameSeconds: 1,
  flameSpeedFactor: 5, recoverSeconds: 0.85,
  // Leon 30.12.: Weggeschleuderte fliegen NIE weiter als eine
  // Characterlaenge aus dem Sichtbereich des anderen heraus -
  // Maximum fuer alle Geschwindigkeiten. Referenz-Sichtbereich
  // (deterministisch/online gleich): Standard-FOV, Angreifer in
  // Bildmitte, halbe sichtbare Breite/Hoehe. Geschwindigkeit
  // bleibt, die Flugdauer wird entsprechend verkuerzt, danach
  // Kontrolle + Decay.
  viewHalfW: 512, viewHalfH: 288, beyondView: DUMMY.h,
});
export const knockbackCapDistance = () => ({
  x: KNOCKBACK_SPEC.viewHalfW + KNOCKBACK_SPEC.beyondView,
  y: KNOCKBACK_SPEC.viewHalfH + KNOCKBACK_SPEC.beyondView });
// Sekunden, bis das Opfer bei vx/vy die Cap-Grenze relativ zum
// Angreifer erreicht (Angreifer als Bezug, Opfer-Mitte).
export function knockbackCapSeconds(attacker, victim, vx, vy) {
  if (!attacker || !victim) return Infinity;
  const cap = knockbackCapDistance();
  const relX = loopDelta(attacker.x + attacker.w / 2,
    victim.x + victim.w / 2);
  const relY = (victim.y + victim.h / 2) -
    (attacker.y + attacker.h / 2);
  let t = Infinity;
  if (vx > 0) t = Math.min(t, (cap.x - relX) / vx);
  else if (vx < 0) t = Math.min(t, (-cap.x - relX) / vx);
  if (vy > 0) t = Math.min(t, (cap.y - relY) / vy);
  else if (vy < 0) t = Math.min(t, (-cap.y - relY) / vy);
  return Math.max(0, t);
}
// Harte Grenze waehrend Flug/Decay: nie ueber Sichtbereich+1
// Laenge hinaus, Auswärts-Komponente endet an der Grenze.
export function enforceKnockbackCap(state, p) {
  if (!(p.knockCapT > 0) && !(p.knockFlightT > 0) &&
      !(p.knockRecoverT > 0)) return false;
  const by = p.knockCapBy >= 0 ? state.players[p.knockCapBy] : null;
  const cx = by ? by.x + by.w / 2 : p.knockCapX;
  const cy = by ? by.y + by.h / 2 : p.knockCapY;
  if (!Number.isFinite(cx) || !Number.isFinite(cy)) return false;
  const cap = knockbackCapDistance();
  const relX = loopDelta(cx, p.x + p.w / 2);
  const relY = (p.y + p.h / 2) - cy;
  let hit = false;
  // Nur in Schleuder-Richtung: spaeteres normales Fallen/
  // Laufen aus dem Bild ist kein Knockback mehr.
  if (p.knockCapDirX > 0 && relX > cap.x) {
    p.x = wrapX(cx + cap.x - p.w / 2);
    if (p.vx > 0) p.vx = 0; hit = true; }
  else if (p.knockCapDirX < 0 && relX < -cap.x) {
    p.x = wrapX(cx - cap.x - p.w / 2);
    if (p.vx < 0) p.vx = 0; hit = true; }
  if (p.knockCapDirY > 0 && relY > cap.y) {
    p.y = cy + cap.y - p.h / 2;
    if (p.vy > 0) p.vy = 0; hit = true; }
  else if (p.knockCapDirY < 0 && relY < -cap.y) {
    p.y = cy - cap.y - p.h / 2;
    if (p.vy < 0) p.vy = 0; hit = true; }
  if (hit && p.knockFlightT > 0) {
    p.knockFlightT = 0;
    p.knockRecoverT = Math.max(p.knockRecoverT || 0,
      KNOCKBACK_SPEC.recoverSeconds);
  }
  return hit;
}
// Sakurai Knockback: Base-Knockback (prozentunabhaengig) +
// Knockback-Growth (Multiplikator mit sinkendem Restprozent)
// getrennt ausgewiesen; Ergebnis identisch zur bisherigen
// Skalierung (150 % = 1,0), Mechanik unveraendert.
export function knockbackPartsForPercent(percent) {
  const pct = Math.max(0, Number.isFinite(percent) ? percent : 150);
  const total = Math.max(0.6, Math.min(1.8, 1 + (150 - pct) / 125));
  const base = 0.6;
  return { base, growth: total - base, total,
    multiplier: total / base };
}
export const knockbackScaleForPercent = percent =>
  knockbackPartsForPercent(percent).total;
export function knockbackVisual(p) {
  const active = (p?.knockFlightT || 0) > 0;
  return { active, flames: active,
    progress: active ? Math.max(0, Math.min(1,
      1 - p.knockFlightT / KNOCKBACK_SPEC.flameSeconds)) : 0,
    speed: active ? Math.hypot(p.knockFlightVx || 0,
      p.knockFlightVy || 0) : 0,
    label: active ? '🔥 Flammenflug – unter 50 %, keine Steuerung' : '' };
}
export function cancelFastfall(p) {
  if (!p?.fastFalling) return false;
  p.fastFalling = false; return true;
}
export function airQuickActive(p) {
  return !!p && !p.grounded && !!p.attackStartedAirborne &&
    QUICK_KINDS.includes(p.attackKind) &&
    (p.attackT > 0 || inAttackRecovery(p));
}
export function fastfallReady(p) {
  if (!p || p.grounded || p.fastFalling) return false;
  if ((p.vy || 0) >= FASTFALL_SPEC.apexVy) return true;
  return airQuickActive(p) &&
    (p.airQuickAgeT || 0) >=
      FASTFALL_SPEC.quickDelaySeconds - 1e-9;
}
// Start-Prozent pro Leben (Leon, 2026-12-28): Regler in den
// Match-Einstellungen, 0 = "ohne Prozent" (ein schadenmachender
// Treffer = tot), bis 999 %. Standard ab 2026-12-29: 150 % (Leon).
export const clampStartPercent = v => {
  const n = Math.round(Number(v));
  return Number.isFinite(n)
    ? Math.max(0, Math.min(PERCENT_SPEC.startMax, n))
    : PERCENT_SPEC.startDefault;
};
export const startPercentOf = state =>
  clampStartPercent(state?.startPercent ?? PERCENT_SPEC.startDefault);
// Kill-Inszenierung (Leon, 2026-12-28): Genau in dem Moment,
// in dem der Schaden berechnet wird und 0 % = Tod eintritt,
// gleichzeitig kurzer Zoom auf den Kill (Angreifer fuehrt den
// Angriff aus, Opfer im Bild) + Slow Motion fuer alles +
// Smash-Sound + orangerote Anime-Blitze um beide Charactere
// (fette weisse Fueller-Outlines, variable Strichstaerke) +
// Map komplett schwarz mit Hintergrund-Flackern wie bei einem
// Blitzeinschlag + realistischer Blitz von oben direkt auf
// den gestorbenen Character. Danach Sarg/Glocke wie bisher.
// Blitze/Schwarz/Zoom sind Effekte/Kamera, keine Character-
// Animation (stehende Regel bleibt).
// Kill-Inszenierung (Leon, 2026-12-28): KEIN Zoom, KEINE
// Slow Motion. Nur ein kurzes Standbild (Hitstop 0,15 s)
// exakt beim Tod, als stecke die Faust durch den heftigen
// Schlag am Gegner fest. Kamera bleibt Character-Mitte/FOV.
// Danach Blitz-Einschlag + roter Blitz-Nebel + Sarg/Glocke.
export const KILL_SPEC = Object.freeze({
  duration: 0.95, freezeTime: 0.15, zoomInTime: 0.07,
  zoomOutTime: 0.28,
});
const smooth01 = t => { t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t); };
export function killFxEnvelope(fx) {
  if (!fx) return 0;
  const t = fx.t || 0, dur = fx.duration || KILL_SPEC.duration;
  return Math.min(smooth01(t / KILL_SPEC.zoomInTime),
    1 - smooth01((t - (dur - KILL_SPEC.zoomOutTime)) /
      KILL_SPEC.zoomOutTime));
}
export function killTimeScale(state) {
  const fx = state?.killFx;
  if (!fx) return 1;
  // Standbild: Welt steht 0,15 s still (Faust steckt fest),
  // danach sofort Normaltempo, keine Slow Motion (Leon).
  return (fx.t || 0) < KILL_SPEC.freezeTime ? 0 : 1;
}
export function killFxVisual(state) {
  const fx = state?.killFx;
  if (!fx) return { active:false, progress:0, envelope:0,
    flicker:0, black:0 };
  const t = fx.t || 0, dur = fx.duration || KILL_SPEC.duration;
  // Hintergrund-Flackern wie Blitzeinschlag: kurze Pulse,
  // nicht dauerhaft grell.
  let flicker = 0;
  for (const at of [0, 0.07, 0.16, 0.30, 0.48, 0.68])
    flicker = Math.max(flicker,
      Math.exp(-Math.abs(t - at) * 26) * (at === 0 ? 0.42 : 0.30));
  return { active:true, progress:Math.min(1, t / dur),
    envelope:killFxEnvelope(fx), flicker,
    black:Math.min(1, t / 0.05) *
      (1 - smooth01((t - (dur - 0.22)) / 0.22)) };
}
// Zoom-Mitte zwischen Angreifer und Opfer, Loop-Seam-sicher
// (naechste Kopie), Zoom so, dass beide im Bild sind.
// Leichter Camera Shake waehrend des Standbilds (Leon):
// Amplitude klein und abklingend, danach exakt Mitte.
export function killShakeOffset(state) {
  const fx = state?.killFx;
  if (!fx || (fx.t || 0) >= KILL_SPEC.freezeTime)
    return { x:0, y:0 };
  const u = 1 - (fx.t || 0) / KILL_SPEC.freezeTime;
  const amp = 6 * u;
  return { x: Math.sin((fx.t || 0) * 95) * amp,
    y: Math.cos((fx.t || 0) * 117) * amp * 0.7 };
}
export function killCamera(state, viewW, viewH, baseZoom) {
  // Kein Kill-Zoom mehr (Leon): Kamera bleibt exakt auf
  // Character-Mitte/FOV des Spielers.
  return { active:false, zoomFactor:1, zoom:baseZoom,
    centerX:0, centerY:0, dist:0 };
}
export function killSoundParams(volume = 0.7) {
  return { duration:1.15, gain:0.85 * volume,
    bassFrom:150, bassTo:32, thunderGain:0.5 * volume };
}
// Power-Dose (Leon): jede Dose gibt sofort +15 % zurueck,
// gedeckelt bei 500 % (nie darueber), und tankt zusaetzlich
// die naechsten 2 Treffer.
export const DOSE_SPEC = Object.freeze({ heal: 15, tankHits: 2, tankTime: 20,
  drinkTime: 0.45, emptyLife: 5, emptyStun: 0.2,
  kickVx: 430, kickVy: -260 });
// STEHENDE ANIMATION-REGEL (Leon, 2026-12-28): Jede Animation,
// die ein Objekt oder einen Character betrifft, wird von dem
// Objekt/Character SELBST ausgefuehrt (Rig-Arm, Bein, Kopf,
// das Objekt in der Hand). Es wird niemals etwas darueber
// animiert (kein Overlay-Arm, keine schwebende Dose), ausser
// Leon verlangt es ausdruecklich. Effekte wie Schild-Glow,
// +15-%-Text und Partikel sind keine Character-Animationen.
// Trink-Pose des eigenen Gauntlet-Arms: Arm unten mit Dose in
// der Hand -> Dose an den Mund, Kopf neigt sich zurueck ->
// Arm schwingt vor und wirft die leere Dose weg. Die Dose
// sitzt die ganze Zeit in der Hand (canGrip === hand).
export function drinkPose(p) {
  const f = p.face || 1, cx = p.x + p.w / 2;
  const prog = Math.max(0, Math.min(1,
    1 - (p.drinkT || 0) / DOSE_SPEC.drinkTime));
  const smooth = t => { t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  // Schluesselposen (x relativ zur Mitte in Blickrichtung,
  // y relativ zu p.y): unten / am Mund / Wegwerfen.
  const keys = [
    { elbow: [0, 54], hand: [18, 74], tilt: 0, head: 0 },
    { elbow: [-4, 50], hand: [13, 21], tilt: -1.85, head: 1 },
    { elbow: [14, 40], hand: [40, 50], tilt: -0.4, head: 0 },
  ];
  let a, b, t, phase;
  if (prog < 0.35) { a = keys[0]; b = keys[1];
    t = smooth(prog / 0.35); phase = 'lift'; }
  else if (prog < 0.72) { a = keys[1]; b = keys[1];
    t = 0; phase = 'drink'; }
  else { a = keys[1]; b = keys[2];
    t = smooth((prog - 0.72) / 0.28); phase = 'throw'; }
  const bob = phase === 'drink'
    ? Math.sin((prog - 0.35) / 0.37 * Math.PI * 2) * 1.5 : 0;
  const hand = { x: cx + f * lerp(a.hand[0], b.hand[0], t),
    y: p.y + lerp(a.hand[1], b.hand[1], t) + bob };
  return {
    progress: prog, phase,
    shoulder: { x: cx - f * 10, y: p.y + DUMMY.shoulderY + 2 +
      (p.ducking ? DUCK_DROP : 0) },
    elbow: { x: cx + f * lerp(a.elbow[0], b.elbow[0], t),
      y: p.y + lerp(a.elbow[1], b.elbow[1], t) },
    hand,
    canGrip: { ...hand }, // Dose sitzt in der Hand des Arms
    canAngle: f * lerp(a.tilt, b.tilt, t),
    headTilt: -f * 0.38 * lerp(a.head, b.head, t),
  };
}
export const DAMAGE_SPEC = Object.freeze({
  jab: 6, jab2: 7, jab3: 12, uppercut: 11, ftilt: 10, dash: 13, upswing: 12, upwhirl: 3.5, sidewhirl: 3.5,
  slide: 5, dair: 14,
  missile: 20, bomb: 20, stomp: 10,
  poundHead: 24, poundShock: 12, pummel: 10,
  throwUp: 14, throwDown: 16, throwBack: 18, throwForward: 16,
  // Mini-Gegner-Kontakt = Jab-Staerke; hurt() halbiert sie
  // fuer Mini-Gegner (halb so stark wie ein Character, Leon).
  enemy: Object.freeze({ ground: 6, flyer: 6, ghost: 6, portal: 6 }),
});
export const clampPercentDamage = v => Math.max(0,
  Math.min(PERCENT_SPEC.maxDamage,
    Math.round((Number.isFinite(v) ? v : 0) * 2) / 2));
export const percentDamageFor = kind =>
  clampPercentDamage(DAMAGE_SPEC[kind] ?? DAMAGE_SPEC.ftilt);
// KEY / Great Fighting Game (Leon Video 2026-12-29): Motion,
// Input und Bild sind EINE Einheit. MOVE_DATA ist die einzige
// Wahrheit fuer Startup/Active/Recovery/Staerke - Animation,
// Hitbox, Bot-Konter und Feedback lesen dieselben Zahlen.
// Staerke wird kommuniziert: leicht = schnell/kurz offen,
// schwer = langsamer/laenger offen und auf Block punishable.
export const MOVE_DATA = Object.freeze(Object.fromEntries(
  Object.entries(FIGHT.attacks).map(([kind,cfg])=>{
    const damage=percentDamageFor(kind);
    const recovery=attackRecoverySeconds(kind);
    const strength=kind==='grab'?'grab':(kind==='upwhirl'||kind==='sidewhirl')?'medium':damage>=14?'heavy':
      damage>=9?'medium':'light';
    return [kind,Object.freeze({kind,damage,strength,
      startup:cfg.windup,active:cfg.active,recovery,
      total:cfg.cooldown,
      startupFrames:Math.round(cfg.windup*60),
      activeFrames:Math.round(cfg.active*60),
      recoveryFrames:Math.round(recovery*60),
      punishable:recovery>=0.24,
      blockUnsafe:recovery>=0.30})];
  })));
// Fallback muss ein existierender Move sein: Gegner-Kontakt/
// Stomp/Dosen-Kick rufen hurt() ohne attackKind (kind=undefined),
// MOVE_DATA.side existiert nicht -> Crash in blockPunishWindow
// sobald das Opfer schildet (Debug-Audit 2026-12-31).
export const moveDataFor = kind => MOVE_DATA[kind] || MOVE_DATA.ftilt;
export function attackPhaseAt(kind,age){
  const d=moveDataFor(kind);
  if(!(age>=0)) return 'idle';
  if(age<d.startup) return 'startup';
  if(age<d.startup+d.active) return 'active';
  if(age<d.total) return 'recovery';
  return 'done';
}
export const blockPunishWindow=(kind,shieldStun=0)=>
  Math.max(0,moveDataFor(kind).recovery-Math.max(0,shieldStun));
// online-203 Sprite-Takt (Leons Auftrag: Fighting-Game-
// Prinzipien herausziehen, kein Spiel kopieren, Smash-
// Movement hat Prioritaet). Eigene Identitaet statt
// uebernommener Systeme:
// 1) Schilddruck skaliert mit Schlagstaerke: leichter Quick
//    ist auf Schild fast sicher, macht aber wenig Schild-
//    schaden; schwerer Move drueckt die Blase stark, bleibt
//    dafuer offen. Vorher war Shield-Stun fast flach (~10f
//    fuer 5 % wie fuer 20 %), Risiko/Belohnung war verzerrt.
// 2) Out-of-Shield ist eine echte Tabelle (schnellste
//    Antwort entscheidet Sicherheit, nicht Recovery allein).
// 3) Treffer-Bestaetigung: leichter Quick bekommt bei HIT
//    (nicht Block/Whiff) wenige Recovery-Frames zurueck -
//    Angriffen lohnt sich, Movement wird nie langsamer.
// 4) Dodge-Ermuedung nur gegen Spam: erster Dodge exakt wie
//    bisher (volle Unverwundbarkeit, gleiches Tempo/Distanz),
//    Ketten-Dodges verlieren nur Unverwundbarkeits-Anteil,
//    nie Geschwindigkeit. Weiss-Flickern endet exakt mit
//    der Unverwundbarkeit (lesbar, Leon-Regel).
// 5) Parry gibt echte Antwort: kein Shield-Drop-Lag im
//    Parry-Fenster, sonst frass Drop-Lag den +3-Vorteil.
// NICHT umgesetzt (hinderlich fuer Smash-Movement): kein
// Jumpsquat, kein Landing-Lag fuer Luft-Quick, keine
// Blockstun-Ketten, kein Meter, keine Motion-Inputs.
export const SPRITE_TAKT_SPEC = Object.freeze({
  version:'online-203', movementPriority:true,
  jumpsquatFrames:0, landingLagAirQuick:0,
  shieldStunBaseFrames:6, shieldStunPerDamage:0.55,
  shieldStunMinFrames:8, shieldStunMaxFrames:18,
  shieldDamageBase:4, shieldDamagePerDamage:0.55,
  hitConfirmTrimFrames:Object.freeze({ uppercut:4, ftilt:4,
    jab:4, jab2:4, dash:2, upswing:2, dair:2 }),
  dodgeFatigueWindow:1.2, dodgeFatigueReset:1.5,
  dodgeInvulnShare:Object.freeze([1, 0.75, 0.55, 0.4]),
  parryAnswerWindow:0.35 });
export const shieldStunFramesFor = damage =>
  Math.max(SPRITE_TAKT_SPEC.shieldStunMinFrames,
    Math.min(SPRITE_TAKT_SPEC.shieldStunMaxFrames,
      Math.round(SPRITE_TAKT_SPEC.shieldStunBaseFrames +
        Math.max(0, damage || 0) *
        SPRITE_TAKT_SPEC.shieldStunPerDamage)));
export const shieldDamageFor = damage => damage > 0
  ? SPRITE_TAKT_SPEC.shieldDamageBase +
    damage * SPRITE_TAKT_SPEC.shieldDamagePerDamage : 3;
// Schnellste Antworten aus dem Schild (Frames bis aktive
// Hitbox bzw. bis frei): Grab und Hoch-Quick ohne Drop-Lag,
// Neutral-Quick erst nach Drop-Lag, Sprung/Rolle = Flucht.
export const OUT_OF_SHIELD = Object.freeze([
  Object.freeze({ option:'grab', startupFrames:
    MOVE_DATA.grab.startupFrames, kind:'punish' }),
  Object.freeze({ option:'upswing', startupFrames:
    MOVE_DATA.upswing.startupFrames, kind:'punish' }),
  Object.freeze({ option:'uppercut', startupFrames:
    Math.round(FIGHT.shield.dropLag * FPS) +
    MOVE_DATA.uppercut.startupFrames, kind:'punish' }),
  Object.freeze({ option:'jump', startupFrames:0,
    kind:'escape' }),
  Object.freeze({ option:'roll', startupFrames:0,
    kind:'escape' }),
  Object.freeze({ option:'spot', startupFrames:0,
    kind:'escape' })]);
// Sicherheits-Tabelle: Block-Advantage = Shield-Stun minus
// Recovery des Angreifers (negativ = Verteidiger zuerst
// frei). Punish nur, wenn eine OoS-Antwort in das Fenster
// passt UND die Reichweite stimmt (Spacing bleibt Skill).
export function moveSafetyTable() {
  // Echte Recovery-Ausnahmen aus startMove (Leon-Regeln):
  // Bombe sofort lenkbar, Fussball erst nach Landung,
  // Rakete Freeze 0,7 s mit 0,42 s Sperre am Ende.
  const effRecovery = { bomb:0, screw:5, missile:25 };
  return Object.values(MOVE_DATA).map(d => {
    const rec = effRecovery[d.kind] ?? d.recoveryFrames;
    const stun = shieldStunFramesFor(d.damage);
    const window = rec - stun;
    const punish = OUT_OF_SHIELD.filter(o =>
      o.kind === 'punish' && o.startupFrames <= window)
      .map(o => o.option);
    return { kind:d.kind, damage:d.damage,
      startupFrames:d.startupFrames,
      activeFrames:d.activeFrames,
      recoveryFrames:rec,
      context:d.kind === 'grab' ? 'whiff' : 'block',
      shieldStunFrames:stun,
      shieldDamage:Math.round(shieldDamageFor(d.damage)*10)/10,
      blockAdvantageFrames:stun - rec,
      punishWindowFrames:Math.max(0, window), punish };
  });
}
export const dodgeInvulnShareFor = chain =>
  SPRITE_TAKT_SPEC.dodgeInvulnShare[Math.min(chain || 0,
    SPRITE_TAKT_SPEC.dodgeInvulnShare.length - 1)];
export const dodgeInvulnerable = p => !!p &&
  ((p.dodgeInvulnT || 0) > 0 ||
   // Erster Dodge (Kette 0) ist immer voll unverwundbar;
   // nur Ketten-Dodges haben einen treffbaren Schwanz.
   ((p.dodgeChain || 0) === 0 && (p.dodgeT || 0) > 0));
// Sakurai/Smash-Prinzipien (Leon 2026-12-30, Kanal
// @sora_sakurai_en): "Stop for Big Moments" + "Eight Hit
// Stop Techniques": Hitstop fuer BEIDE gleich lang, steigt
// mit Schaden, Sweetspot/Tipper laenger, Projektile weniger,
// Elektro/Ladung mehr, bei vielen Spielern kuerzer, gedeckelt.
// "Damage Animations": 3x3 (oben/mitte/unten x klein/mittel/
// gross). "Attack Poses"/"Breaking Down Attack Animations":
// Motion in 4 Teilen Idle->Wind-up sofort extrem->Attack-Pose
// (Silhouette absolut)->Follow-through lang. "Too Much is
// Just Right"/"Exaggerate": Uebertreiben ist genau richtig.
// "Say No to Slow": kein Jumpsquat-Delay, Sprung bleibt sofort
// (Lead-in nur visuell), Buffer 6 Frames (jumpBuffer 0,10 s).
export const SAKURAI_SPEC = Object.freeze({
  hitstopBaseFrames: 2, hitstopPerDamage: 0.22,
  hitstopMinFrames: 2, hitstopMaxFrames: 9,
  projectileFactor: 0.6, electricFactor: 1.3,
  // Ken (Smash): Freeze/Hitlag-Multiplikator ~1,8x macht
  // Treffer maechtig, ohne Schaden/Recovery zu aendern.
  drillFactor: 1.8, drillFinalFactor: 2.2, heavyFactor: 1.35,
  sweetspotBonusFrames: 1, crowdFactor: 0.7,
  bufferFrames: 6, jumpsquatFrames: 0,
  damagePoseSeconds: 0.28,
  // online-115 (Sakurai Videos gesehen): Vibration Opfer >
  // Angreifer, Hurtbox stabil (nur Bild), Boden horizontal /
  // Luft vertikal, Amplitude klingt ab + kameraabhaengig,
  // Angreifer kriecht minimal weiter, 4f-Blend in Damage-Pose.
  victimVibeAmp: 5.5, attackerVibeAmp: 2.2,
  attackerCreepPx: 3, damageBlendFrames: 4,
  parryWindowFrames: 5, parryFreezeAttackerFrames: 11,
  parryFreezeDefenderFrames: 8,
  // online-115 (Sakurai Visuals genau): Frame 1 springt
  // schon 78 % in die Lead-in-Pose (Pose-Skip, Input sofort
  // sichtbar), Treffer bei 1/5-1/3 der Gesamtzeit, Rest
  // Follow-Through, Cancel-Fenster vor Idle (Eingabe wird
  // gepuffert, Recovery-Frames bleiben exakt gleich),
  // Posen halten/UEbergaenge stehlen statt Interpolation,
  // Effekte laufen im Hitstop weiter, Shake schwach nur
  // vertikal, mittel +horizontal, stark beide Achsen.
  leadInFrame1Share: 0.78, contactRatioMin: 0.2,
  contactRatioMax: 1 / 3, cancelWindowSeconds: 0.12,
  followHoldShare: 0.35, shakeWeakMaxAmp: 5,
  shakeMidMaxAmp: 8.5 });
export function hitstopFramesFor(damage = 0, opts = {}) {
  if (!(damage > 0)) return 0;
  let f = SAKURAI_SPEC.hitstopBaseFrames +
    damage * SAKURAI_SPEC.hitstopPerDamage;
  if (opts.projectile) f *= SAKURAI_SPEC.projectileFactor;
  if (opts.electric) f *= SAKURAI_SPEC.electricFactor;
  if (opts.drill) f *= opts.drillFinal
    ? SAKURAI_SPEC.drillFinalFactor : SAKURAI_SPEC.drillFactor;
  else if (opts.heavy) f *= SAKURAI_SPEC.heavyFactor;
  if (opts.sweetspot) f += SAKURAI_SPEC.sweetspotBonusFrames;
  if ((opts.players || 2) > 2) f *= SAKURAI_SPEC.crowdFactor;
  return Math.max(SAKURAI_SPEC.hitstopMinFrames,
    Math.min(SAKURAI_SPEC.hitstopMaxFrames, Math.round(f)));
}
export const hitstopSecondsFor = (damage, opts) =>
  hitstopFramesFor(damage, opts) / FPS;
export function applyHitstop(state, damage, opts = {}) {
  const sec = hitstopSecondsFor(damage,
    { players: state?.players?.length, ...opts });
  if (sec > 0) {
    state.hitstopT = Math.max(state.hitstopT || 0, sec);
    // Vibrations-Info: wer vibriert wie (rein visuell,
    // Hurtbox/Physik bleiben exakt stabil).
    state.hitstopFx = { t: sec, total: sec, damage,
      dir: opts.dir < 0 ? -1 : 1,
      grounded: opts.grounded !== false,
      attackerId: opts.attackerId ?? -1,
      victimId: opts.victimId ?? -1 };
  }
  return sec;
}
// Sakurai Hitstop-Vibration: Opfer staerker als Angreifer,
// Boden = horizontal, Luft = vertikal, Amplitude klingt ab
// und skaliert mit Kamera-Zoom (naeher = staerker sichtbar,
// gedeckelt). Angreifer kriecht minimal in Schlagrichtung.
export function hitstopVibration(state, player, zoom = 1) {
  const fx = state?.hitstopFx;
  if (!fx || !(state.hitstopT > 0) || !player)
    return { x:0, y:0, creep:0, role:'none', amp:0 };
  const role = player.id === fx.victimId ? 'victim'
    : player.id === fx.attackerId ? 'attacker' : 'none';
  if (role === 'none') return { x:0, y:0, creep:0, role, amp:0 };
  const u = Math.max(0, Math.min(1,
    state.hitstopT / Math.max(0.001, fx.total)));
  const cam = Math.max(0.6, Math.min(1.6, zoom || 1));
  const base = role === 'victim'
    ? SAKURAI_SPEC.victimVibeAmp : SAKURAI_SPEC.attackerVibeAmp;
  const amp = base * (0.5 + Math.min(1, fx.damage / 30)) * u * cam;
  const ph = (fx.total - state.hitstopT) * 130;
  const vib = Math.sin(ph) * amp;
  const creep = role === 'attacker'
    ? fx.dir * SAKURAI_SPEC.attackerCreepPx * (1 - u) : 0;
  return fx.grounded
    ? { x: vib + creep, y: 0, creep, role, amp }
    : { x: creep, y: vib, creep, role, amp };
}
// 4-Frame-Blend in die Damage-Pose (Sakurai): Pose baut sich
// ueber 4 Frames auf statt hart zu springen.
export function damagePoseBlend(p) {
  if (!p || !(p.hitPoseT > 0)) return 0;
  const age = SAKURAI_SPEC.damagePoseSeconds - p.hitPoseT;
  return Math.max(0, Math.min(1,
    age / (SAKURAI_SPEC.damageBlendFrames / FPS)));
}
// Bild-Wackeln NUR bei echtem Treffer (Leon online-115):
// Whiff/Block/Clash setzen nie Shake. Deterministisch,
// Richtung = Schlagrichtung, Amplitude nach Schaden.
export const HIT_SHAKE_SPEC = Object.freeze({
  seconds: 0.22, baseAmp: 2.5, perDamage: 0.22, maxAmp: 11,
  drillBonus: 3, heavyBonus: 2.5 });
export function triggerHitShake(state, damage, dir = 1, opts = {}) {
  if (!state || !(damage > 0)) return 0;
  const amp = Math.min(HIT_SHAKE_SPEC.maxAmp,
    HIT_SHAKE_SPEC.baseAmp + damage * HIT_SHAKE_SPEC.perDamage +
    (opts.drill ? HIT_SHAKE_SPEC.drillBonus : 0) +
    (opts.heavy || opts.sweetspot || opts.spike
      ? HIT_SHAKE_SPEC.heavyBonus : 0));
  state.hitShakeT = HIT_SHAKE_SPEC.seconds;
  state.hitShakeAmp = Math.max(state.hitShakeAmp || 0, amp);
  state.hitShakeDir = dir < 0 ? -1 : 1;
  state.hitShakeCount = (state.hitShakeCount || 0) + 1;
  return amp;
}
export function hitShakeOffset(state) {
  const t = state?.hitShakeT || 0;
  if (!(t > 0)) return { x:0, y:0 };
  const u = Math.min(1, t / HIT_SHAKE_SPEC.seconds);
  const amp = (state.hitShakeAmp || 0) * u * u;
  // Sakurai: Shake-Muster statt nur Skalierung - kurze
  // Richtungsstoesse (Hauptachse Schlagrichtung, Nebenachse
  // versetzt), Amplitude klingt ab.
  const age = HIT_SHAKE_SPEC.seconds - t;
  const step = Math.floor(age * 60);
  const pat = [1, -0.72, 0.48, -0.30, 0.16, -0.08];
  const k = pat[Math.min(pat.length - 1, step)] || 0;
  const k2 = pat[Math.min(pat.length - 1, step + 1)] || 0;
  // Sakurai Shake-Muster: schwach NUR vertikal, mittel
  // horizontal dazu, stark beide Achsen voll. Stufe aus
  // Anfangs-Amplitude, Abklingen bleibt gleich.
  const tier = (state.hitShakeAmp || 0) <=
      SAKURAI_SPEC.shakeWeakMaxAmp ? 'weak'
    : (state.hitShakeAmp || 0) <=
      SAKURAI_SPEC.shakeMidMaxAmp ? 'mid' : 'strong';
  if (tier === 'weak') return { x: 0, y: k * amp, tier };
  if (tier === 'mid') return { x: k * amp * (state.hitShakeDir || 1),
    y: k2 * amp * 0.55, tier };
  return { x: k * amp * (state.hitShakeDir || 1),
    y: k2 * amp, tier };
}
// Damage-Pose 3x3 (Sakurai "Damage Animations"): Zone aus
// Trefferhoehe, Groesse aus Schaden. Rein visuell, Hitbox
// und Physik unveraendert, Character selbst reagiert.
export function damagePoseFor(victim, point, damage = 10, dir = 1) {
  const relY = point && victim
    ? (point.y - victim.y) / Math.max(1, victim.h) : 0.42;
  const zone = relY < 0.34 ? 'top' : relY > 0.68 ? 'low' : 'mid';
  const size = damage >= 16 ? 'large' : damage >= 9 ? 'medium' : 'small';
  const amp = size === 'large' ? 1 : size === 'medium' ? 0.65 : 0.38;
  const d = dir < 0 ? -1 : 1;
  return { zone, size, dir: d, amp,
    lean: d * amp * (zone === 'top' ? 10 : zone === 'mid' ? 7 : 4),
    headTilt: d * amp * (zone === 'top' ? 0.42 : 0.24),
    squash: amp * (zone === 'low' ? 0.10 : 0.06),
    shake: 2 + amp * 4 };
}
export function setDamagePose(victim, point, damage, dir) {
  victim.hitPose = damagePoseFor(victim, point, damage, dir);
  victim.hitPoseT = SAKURAI_SPEC.damagePoseSeconds;
  return victim.hitPose;
}
// Motion in 4 Teilen (Sakurai): idle/windup/attack/follow.
export function sakuraiMotionPhase(p) {
  const pose = attackPose(p);
  return pose.phase === 'idle' ? 'idle'
    : pose.phase === 'anticipation' ? 'windup'
    : pose.phase === 'recover' ? 'followThrough' : 'attack';
}
// Sakurai-Zeitverteilung pro Move: Kontakt (Windup-Ende)
// bei 1/5-1/3 der Animationszeit, laengster Teil ist
// Follow-Through (Recovery nach Active), Cancel-Fenster
// oeffnet vor Idle: Eingaben dort werden gepuffert und
// exakt zum bisherigen Recovery-Ende ausgefuehrt - kein
// Frame Schaden/Recovery/Hitbox aendert sich.
export function sakuraiTimingFor(kind) {
  const cfg = FIGHT.attacks[kind] || FIGHT.attacks.ftilt;
  const follow = Math.max(0, cfg.time - cfg.windup - cfg.active);
  return { kind, totalSeconds: cfg.time,
    totalFrames: Math.round(cfg.time * FPS),
    contactRatio: cfg.time > 0 ? cfg.windup / cfg.time : 0,
    followSeconds: follow,
    followRatio: cfg.time > 0 ? follow / cfg.time : 0,
    cancelAtSeconds: Math.max(cfg.windup + cfg.active,
      cfg.time - SAKURAI_SPEC.cancelWindowSeconds) };
}
export function cancelBufferOpen(p) {
  if (!p || !(p.attackT > 0) || !p.attackKind) return false;
  const cfg = attackTiming(p), age = cfg.time - p.attackT;
  return age >= sakuraiTimingFor(p.attackKind).cancelAtSeconds;
}
// Charakter-Animationen wie Smash (Leon online-115, Sakurai
// Vorrang): Idle stabiler Ursprung, Lead-in Frame 1 extrem,
// Attack-Pose Silhouette, Follow-Through erzaehlt, Damage
// 3x3, Squash/Stretch mit Volumenerhalt (scaleX*scaleY ~ 1),
// Posen halten/UEbergaenge stehlen statt schleimiger
// Interpolation (Stepped-Keyframes auf Frame-Raster).
// Alle 19 Figuren eigene Persoenlichkeit (CHAR_ANIM in
// art.js), Figur selbst animiert, kein Overlay, eigene
// Assets. Rein visuell: Schaden/Recovery/Hitboxen gleich.
export const CHARACTER_ANIM_SPEC = Object.freeze({
  idleBobMaxPx: 2.4, idleStable: true, steppedFrames: true,
  squashMax: 0.09, volumePreserved: true,
  states: Object.freeze(['idle','run','jump','fall','land',
    'windup','attack','followThrough','damage','duck']),
});
export function characterAnimPose(p, opts = {}) {
  const pers = charAnimFor(p?.charId);
  const t = Number.isFinite(opts.t) ? opts.t : 0;
  const f = p?.face < 0 ? -1 : 1;
  // Stepped: Zeit aufs 60fps-Frame-Raster quantisieren,
  // Schluesselposen halten statt gleichmaessig zu gleiten.
  const frame = Math.floor(t * FPS);
  const stepped = frame / FPS;
  let state = 'idle', bob = 0, lean = 0, armSwing = 0,
    legSpread = pers.stance, squashY = 1, headTilt = 0,
    silhouette = 0.35;
  if (p?.hitPoseT > 0 && p?.hitPose) {
    state = 'damage';
    const blend = damagePoseBlend(p);
    const amp = p.hitPose.amp * pers.flinch * blend;
    lean = p.hitPose.dir * amp * 7;
    bob = amp * (p.hitPose.zone === 'low' ? 4 : 1.5);
    armSwing = amp * 1.2; legSpread = pers.stance * (1 + amp * 0.18);
    squashY = 1 - Math.min(CHARACTER_ANIM_SPEC.squashMax,
      p.hitPose.squash * pers.squash * blend);
    headTilt = p.hitPose.headTilt * pers.flinch * blend;
    silhouette = 0.55 + amp * 0.45;
  } else if (p?.attackT > 0 && p?.attackKind) {
    const pose = attackPose(p);
    state = pose.phase === 'anticipation' ? 'windup'
      : pose.phase === 'recover' ? 'followThrough' : 'attack';
    const ex = pers.exaggerate;
    lean = f * pose.body * 8 * pers.lean * ex;
    bob = pose.crouch * 5 * pers.squash - pose.key * 3;
    armSwing = Math.abs(pose.ext) * pers.armSwing * ex;
    legSpread = pers.stance * (1 + Math.abs(pose.body) * 0.16);
    squashY = Math.max(1 - CHARACTER_ANIM_SPEC.squashMax,
      Math.min(1 + CHARACTER_ANIM_SPEC.squashMax,
        (pose.elasticY || 1) ** pers.squash));
    headTilt = f * pose.body * 0.16 * ex;
    silhouette = Math.max(0.4, pose.silhouette || Math.abs(pose.ext));
  } else if (p?.ducking) {
    state = 'duck'; bob = 7 * pers.squash;
    legSpread = pers.stance * 1.22; armSwing = 0.3;
    squashY = 1 - 0.055 * pers.squash; silhouette = 0.5;
  } else if ((p?.landPulse || 0) > 0.05 && p?.grounded) {
    state = 'land';
    const k = Math.sin(Math.min(1, p.landPulse) * Math.PI);
    bob = k * 8 * pers.squash; legSpread = pers.stance * (1 + k * 0.2);
    armSwing = k * pers.armSwing;
    squashY = 1 - Math.min(CHARACTER_ANIM_SPEC.squashMax,
      0.07 * pers.squash * k);
    silhouette = 0.55;
  } else if (!p?.grounded) {
    const rising = (p?.vy || 0) < -40;
    state = rising ? 'jump' : 'fall';
    const stretch = Math.max(-0.05, Math.min(0.06,
      (p?.vy || 0) / 9000)) * pers.squash;
    squashY = 1 + stretch;
    lean = f * (rising ? 2.5 : 4) * pers.lean;
    armSwing = pers.armSwing; legSpread = pers.stance * 1.08;
    bob = rising ? -2 : 1; silhouette = 0.65;
  } else if (Math.abs(p?.vx || 0) > 30) {
    state = 'run';
    const phase = p?.runPhase || stepped * 10;
    // Stepped Gait: Bob/Schwung auf Keyframes gerastet.
    const key = Math.round(Math.sin(phase) * 4) / 4;
    bob = Math.abs(key) * (2 + 2.5 * pers.squash);
    lean = f * (3 + Math.min(6, Math.abs(p.vx) / 90)) * pers.lean;
    armSwing = Math.abs(key) * pers.armSwing;
    legSpread = pers.stance * (1 + Math.abs(key) * 0.12);
    squashY = 1 - 0.03 * pers.squash * Math.abs(key);
    silhouette = 0.6;
  } else {
    // Idle: stabiler Ursprung, nur kleine Atmung (Sakurai:
    // Idle ist Nullposition, Abweichung muss lesbar sein).
    const breath = Math.sin(stepped * Math.PI * 2 * pers.idleRate);
    bob = Math.min(CHARACTER_ANIM_SPEC.idleBobMaxPx,
      pers.idleBob) * (0.5 + 0.5 * breath);
    lean = f * 0.8 * pers.lean;
    armSwing = 0.12 * pers.armSwing * breath;
    squashY = 1 - 0.012 * pers.squash * (0.5 + 0.5 * breath);
    silhouette = 0.35;
  }
  // Volumenerhalt: Breite kompensiert Hoehe (Masse bleibt).
  const squashX = 1 / Math.sqrt(Math.max(0.5, squashY));
  return { state, style: pers.style, personality: pers,
    frame, stepped: true, bob, lean, armSwing, legSpread,
    squashY, squashX, volume: squashX * squashX * squashY,
    headTilt, silhouette, exaggerate: pers.exaggerate };
}
// Mini-Gegner (Leon, 2026-12-29): 1:1 unser Moveset, aber nur
// halb so stark wie ein normaler Character. Jeder Moveset-
// Treffer eines Mini-Gegners macht exakt den halben Prozent-
// Schaden (gerundet, mindestens 1) und halben Knockback.
// hurt() skaliert zentral, sobald attacker.isMiniEnemy gesetzt
// ist - egal ob Schlag, Spezial, Projektil, Grab-Wurf oder
// Kontakt. Schild-Schaden folgt automatisch aus dem halbierten
// Prozent-Schaden. One-Hit bleibt: Mini-Gegner haben hp 1.
export const MINI_ENEMY_SPEC = Object.freeze({
  strength: 0.5, hp: 1, botLevel: 4,
});
// Gegner-Hit-Stufen (Leon, 2026-12-29): unter Stufe 6 One-Hit,
// ab Stufe 6 zwei Treffer, ab Stufe 9 drei Treffer. Die Stufe
// ist die Gegner-Schwierigkeit (Standard 4) aus den
// Einstellungen direkt unter der Gegner-Anzahl.
export const clampEnemyLevel = v =>
  Math.max(1, Math.min(10, Math.round(Number.isFinite(+v) ? +v : 4) || 4));
export const enemyHpForLevel = level => {
  const l = clampEnemyLevel(level);
  return l >= 9 ? 3 : l >= 6 ? 2 : 1;
};
export const miniDamageFor = kind => (kind === 'upwhirl' || kind === 'sidewhirl')
  ? DAMAGE_SPEC.upwhirl * MINI_ENEMY_SPEC.strength
  : Math.max(1, Math.round(percentDamageFor(kind) *
      MINI_ENEMY_SPEC.strength));
export const miniScaleDamage = v => v > 0
  ? (Number.isInteger(v) ? Math.max(1,
      Math.round(v * MINI_ENEMY_SPEC.strength))
    : v * MINI_ENEMY_SPEC.strength) : 0;
// Normal-Spezial = Ball aufladen als Toggle (Leon): einmal
// Spezial drücken startet das Laden ohne Halten, während des
// Ladens erneut Spezial drücken feuert im jetzigen Stadium.
// Nur Schild bricht das Laden ab; der Fortschritt bleibt dann
// gespeichert und erneutes Spezial lädt genau dort weiter.
// Am Boden setzt das Laden die Geschwindigkeit auf 0, in der
// Luft auf 10 %. Die bisherige Lade-Dauer bleibt 1,2 s; der
// Prozent-Schaden steigt linear mit der Lade-Dauer, voll sind
// es maximal 50 %. Voll gespeichert feuert ein Neutral-Spezial-
// Druck sofort (kein zweiter Druck, kein Auto-Feuer bei Voll).
// Schild ODER frisches Links/Rechts speichern die Ladung;
// Links/Rechts loest dabei das Ausweichen aus (Leon).
// Charge-Ball (Leon, 2026-12-28/29): viel groesser,
// doppelte Ladezeit 2,4 s, doppelter Schaden max. 60 %.
// Der Radius waechst ab jetzt LINEAR mit derselben
// Vergroesserung bis zum Ende (nicht lange klein und dann
// ploetzlich gross): r = 6 + 56 * Ladeanteil. Voll r=62,
// Unterkante beruehrt den Boden (Schulter y+30 + 62 = y+92).
export const CHARGE_SPEC = Object.freeze({
  duration: 2.4, maxPercentDamage: 60, airSpeedFactor: 0.10,
  radiusMin: 6, radiusMax: 62, duckUnderDamage: 6,
  // Leon 2026-12-29 22:00: Der fliegende Ladeball geht
  // durch Plattformen jeder Groesse. Er stoppt nur an
  // Boden, Itemblock/Truhe (loest sie aus), zerstoerbarem
  // Block oder Spieler. Ueber 30 % Schaden schlaegt er
  // zerstoerbare Bloecke durch und zerstoert sie, ohne
  // schwaecher zu werden, bis Objekt/Spieler ihn stoppt.
  // Bis einschliesslich 30 % zaehlt er an einem
  // zerstoerbaren Block genau einen Angriffs-Treffer
  // (Riss bzw. Bruch beim zweiten) und stoppt dort.
  pierceBlockDamage: 30,
});
export const chargeProjectileDamage = pr =>
  clampPercentDamage(pr?.percentDamage ??
    (pr?.full ? CHARGE_SPEC.maxPercentDamage
      : CHARGE_SPEC.maxPercentDamage * (pr?.ratio || 0)));
export const chargePiercesBlocks = pr =>
  chargeProjectileDamage(pr) > CHARGE_SPEC.pierceBlockDamage;
export const chargeBallRadius = ratio => CHARGE_SPEC.radiusMin +
  (CHARGE_SPEC.radiusMax - CHARGE_SPEC.radiusMin) *
  Math.max(0, Math.min(1, ratio || 0));
export const chargeRatio = chargeT => Math.max(0, Math.min(1,
  (chargeT || 0) / CHARGE_SPEC.duration));
export const chargePercentDamage = chargeT => chargeT > 0
  ? Math.max(1, clampPercentDamage(
      CHARGE_SPEC.maxPercentDamage * chargeRatio(chargeT)))
  : 0;
// Lade-Kugel vom Zentrum aus (Leon, Korrektur
// 2026-12-29 15:29): Mittelpunkt = Waffenausgang, sie waechst
// symmetrisch in alle Richtungen um die Waffe herum - auch
// hinter den Character, wo sie wie vorher treffen kann.
// Gezeichnet wird sie HINTER dem Character, damit sie ihn
// nie ueberdeckt; er bleibt vorne sichtbar. Gespeicherte Ladung
// zeigt KEINEN Ball mehr, sondern blinkt vorne an der Waffe
// (blau = Teil-Ladung, gelb = voll, Tempo/Staerke = Stufe).
export function chargeBallCenter(p, ratio = chargeRatio(p?.chargeT)) {
  const sh = shoulderPoint(p);
  const r = chargeBallRadius(ratio);
  const muzzleX = sh.x + (p.face || 1) * ARM_LENGTH;
  return { x: muzzleX, y: sh.y,
    muzzleX, rearX: muzzleX - (p.face || 1) * r, r, ratio };
}
export function chargeVisual(p, t = 0) {
  const ratio = chargeRatio(p?.chargeT);
  if (!(p?.chargeT > 0)) return { mode:'none', ratio:0, visibleBall:false,
    blink:0, color:'#38bdf8', full:false };
  const full = ratio >= 1;
  const speed = 5 + ratio * 11; // voller = schneller/staerker
  const blink = 0.25 + 0.75 * Math.pow(0.5 + 0.5 *
    Math.sin(t * speed * Math.PI * 2), 2);
  return { mode: p.charging ? 'charging' : 'stored', ratio,
    visibleBall: !!p.charging, blink,
    color: full ? '#facc15' : '#38bdf8', full,
    center: chargeBallCenter(p, ratio) };
}
// Swept-Hitbox fuer ALLE abgeschossenen Projektile (Leon,
// 2026-12-29): Rakete/Ball/sonstige spawnen an der Muendung
// und koennen visuell hinter einem vorne in den Schuetzen
// geclippten Gegner erscheinen. Die Hitbox deckt den ganzen
// Weg vom Schuetzenzentrum bis zur Projektilposition ab,
// kein Verfehlen bei Teil-Clip vorne/innen. Spur wird
// gezeichnet (ehrlich). ABER nicht von hinten: ausser dem
// (voll) aufgeladenen Ball, der wie bisher ein Stueck hinter
// den Schuetzen trifft, endet die Swept-Box rueckwaerts am
// Schuetzenzentrum - klar hinter dem Schuetzen kein Hit.
export function projectileSweptBox(pr) {
  const halfW = pr.kind === 'charge' ? (pr.r || 6)
    : (pr.w ? pr.w / 2 : (pr.r || 9));
  const halfH = pr.kind === 'charge' ? (pr.r || 6)
    : (pr.h ? pr.h / 2 : (pr.r || 9));
  const prev = nearestLoopX(pr.prevX ?? pr.originX ?? pr.x, pr.x);
  let x0 = Math.min(prev, pr.x) - halfW;
  let x1 = Math.max(prev, pr.x) + halfW;
  if (pr.kind !== 'charge' && pr.originX != null) {
    const origin = nearestLoopX(pr.originX, pr.x);
    if ((pr.vx || 0) < 0) x1 = Math.min(x1, origin);
    else x0 = Math.max(x0, origin);
  }
  return { x: x0, y: pr.y - halfH, w: Math.max(0, x1 - x0),
    h: halfH * 2 };
}
export const chargeSweptBox = projectileSweptBox;
// Stampfattacke / Ground Pound (Leon, 2026-12-29): eigener
// bindbarer Knopf "Stampfattacke", NICHT mehr Stick nach unten
// (der gehoert jetzt dem Slide). In der Luft Knopf frisch
// druecken: kurz schweben, dann senkrecht stampfen. Sprung
// bricht in Schwebe/Sturz ab (Pound-Cancel), einmal pro
// Luftphase. Landung = Stosswelle (sichtbarer Ring = Hitbox),
// Kopf-Treffer im Sturz = 24 % Schaden + Abpraller. Runter+
// Schnell = Slide, Runter+Spezial bleibt Bombe.
export const POUND_SPEC = Object.freeze({
  hover: 0.22, fallSpeed: 1450, landingLag: 0.32,
  shockRadius: 84, headPercentDamage: 24, shockPercentDamage: 12, cancelJump: 820, // = Normalsprung (jumpSpeeds[0], Leon)
});
// Slide (Leon, 2026-12-29): Runter+Schnell ist kein Tritt
// mehr, sondern ein Slide am Boden UND in der Luft, etwa
// 3 Character-Laengen nach vorne in Blickrichtung. Treffer =
// nur 5 % Schaden, Gegner direkt vertikal 2 Character-Laengen
// nach oben geworfen, Kuss-Sound. Luft-Slide: erste Laenge
// exakt horizontal, bei Laenge 2 und 3 leicht sinken, insgesamt
// ungefaehr eine Character-Laenge nach unten bis Animationsende.
// Pose exakt wie beschrieben, vom Character selbst ausgefuehrt:
// liegt seitlich, Beine ausgestreckt nach vorne, ein Bein
// angewinkelt mit Fuss auf dem Boden (Oberschenkel hoch,
// Schienbein runter, Fuss auf Boden = Dreieck), Kopf auf einem
// Arm abgestuetzt, Blick zum Spieler, andere Hand auf dem
// Oberschenkel, Ellenbogen Richtung Decke. Hitbox = sichtbare
// Slide-Form/Beine (Bounds der Pose).
export const SLIDE_SPEC = Object.freeze({
  distance: DUMMY.h * 3,           // 288 px
  time: 0.58,
  speed: DUMMY.h * 3 / 0.58,
  damage: 5,
  throwHeight: DUMMY.h * 2,        // 192 px vertikal
  throwVy: -Math.sqrt(2 * MOVE.gravity * DUMMY.h * 2),
  airSink: DUMMY.h,                // ~1 Laenge sinken (Luft)
});
// Sweetspot-Effizienz (Leon 2026-12-29): Jeder Angriff ist
// am effizientesten, wenn sein Kontaktpunkt im Radius um
// Kopf- oder Oberkoerper-Zentrum liegt. Dort gilt exakt der
// maximale Schaden. Weiter aussen faellt die Effizienz
// weich bis 55 % (Schaden, Schildschaden und Knockback),
// statt dass ein Streifschuss wie ein Zentrumstreffer wirkt.
export const SWEETSPOT_SPEC = Object.freeze({
  head: Object.freeze({ dy: 18, r: 19 }),
  torso: Object.freeze({ dy: 43, r: 25 }),
  minEfficiency: 0.55, falloff: 42,
});
export function sweetspotCenters(victim, victimX = victim?.x, state = null) {
  // Zentren/Radien folgen der Modellbox (Audit A): sonst
  // wuerde die breitere sichtbare Hurtbox jeden Frontaltreffer
  // frueher, aber als Streifschuss mit weniger Schaden
  // zaehlen. Torso-Radius deckt die halbe Modellbreite, Kopf
  // sitzt am Modellkopf statt an der Physik-Kapsel.
  const box = victim && !victim.isEnemy && !victim.miniVariant
    ? playerBodyBox(victim, victimX, state)
    : { x:victimX, y:victim?.y || 0,
        w:victim?.w || DUMMY.w, h:victim?.h || DUMMY.h };
  const cx = box.x + box.w / 2;
  return [
    { name:'head', x:cx, y:box.y + box.h * 0.17,
      r:Math.max(SWEETSPOT_SPEC.head.r, box.w * 0.38) },
    { name:'torso', x:cx, y:box.y + box.h * 0.40,
      r:Math.max(SWEETSPOT_SPEC.torso.r, box.w / 2 + 4) },
  ];
}
export function hitEfficiencyForPoint(point, victim, victimX = victim?.x, state = null) {
  if (!point || !victim) return 1;
  let excess = Infinity, zone = '';
  for (const c of sweetspotCenters(victim, victimX, state)) {
    const d = Math.hypot(point.x - c.x, point.y - c.y) - c.r;
    if (d < excess) { excess = d; zone = c.name; }
  }
  if (excess <= 0) return { efficiency:1, sweetspot:true, zone,
    excess:0, point:{...point} };
  const efficiency = 1 - (1 - SWEETSPOT_SPEC.minEfficiency) *
    (1 - Math.exp(-excess / SWEETSPOT_SPEC.falloff));
  return { efficiency, sweetspot:false, zone, excess,
    point:{...point} };
}
export function hitEfficiencyForBox(box, victim, victimX = victim?.x, state = null) {
  if (!box || !victim) return { efficiency:1, sweetspot:true,
    zone:'torso', excess:0, point:null };
  let best = null;
  for (const c of sweetspotCenters(victim, victimX, state)) {
    const point = {
      x: Math.max(box.x, Math.min(box.x + box.w, c.x)),
      y: Math.max(box.y, Math.min(box.y + box.h, c.y)),
    };
    const hit = hitEfficiencyForPoint(point, victim, victimX, state);
    if (!best || hit.efficiency > best.efficiency) best = hit;
  }
  return best;
}
export function hitEfficiencyForCircle(center, radius, victim,
    victimX = victim?.x, state = null) {
  if (!center || !victim) return { efficiency:1, sweetspot:true,
    zone:'torso', excess:0, point:center };
  let best = null;
  for (const c of sweetspotCenters(victim, victimX, state)) {
    const dx = c.x - center.x, dy = c.y - center.y;
    const d = Math.hypot(dx, dy) || 1;
    const reach = Math.min(Math.max(0, radius || 0), d);
    const point = { x:center.x + dx/d*reach,
      y:center.y + dy/d*reach };
    const hit = hitEfficiencyForPoint(point, victim, victimX, state);
    if (!best || hit.efficiency > best.efficiency) best = hit;
  }
  return best;
}
export const efficiencyDamage = (base, efficiency = 1) => {
  const b = clampPercentDamage(base);
  if (!b) return 0;
  const e = Math.max(SWEETSPOT_SPEC.minEfficiency,
    Math.min(1, Number.isFinite(efficiency) ? efficiency : 1));
  return e >= 1 ? b : Math.max(1, Math.round(b * e));
};
// Spike-Tritt (Leon): nur der maximale Sweetspot-Treffer
// spiket mit voller Wucht nach unten. Beim Aufprall prallt
// der Gegner etwa doppelt so hoch zurueck wie die Fallhoehe
// ab dem Treffer und leicht schraeg zu der Seite, aus der er
// kam - so sind Infinite-Kombos deutlich schwerer.
export const DAIR_SPEC = Object.freeze({
  damage: DAMAGE_SPEC.dair, spikeVy: 980, weakVy: 520,
  bounceHeightFactor: 2, minBounceHeight: DUMMY.h,
  bounceSideVx: 285, bounceInvuln: 0.65,
});
export function dairPose(p) {
  if (!p || p.attackKind !== 'dair' || !(p.attackT > 0))
    return { phase:'idle', tuck:0, extension:0 };
  const cfg = FIGHT.attacks.dair, t = cfg.time - p.attackT;
  const smooth = v => { v=Math.max(0,Math.min(1,v));
    return v*v*(3-2*v); };
  if (t < cfg.windup)
    return { phase:'tuck', tuck:1-Math.pow(1-Math.min(1,t/cfg.windup),2),
      extension:0, key:0, smear:0 };
  if (t < cfg.windup + cfg.active) {
    // Schnapp-Tritt: erste 38 % der Active-Phase voll raus,
    // danach sichtbar ausgestreckt halten.
    const k = smooth((t-cfg.windup)/(cfg.active*0.38));
    return { phase:'strike', tuck:1-k, extension:k, key:k>=1?1:0,
      smear:Math.sin(Math.PI*Math.min(1,k)) };
  }
  const k = smooth((t-cfg.windup-cfg.active)/
    Math.max(0.001,cfg.time-cfg.windup-cfg.active));
  return { phase:'recover', tuck:k*0.45, extension:1-k };
}
export function slideBlend(p) {
  if (!p || p.attackKind !== 'slide' || !(p.attackT > 0)) return 0;
  const cfg = FIGHT.attacks.slide;
  const t = cfg.time - p.attackT;
  const smooth = v => { v = Math.max(0, Math.min(1, v));
    return v * v * (3 - 2 * v); };
  // Sofort ins Slide-Extreme (0,05 s), Follow-through laenger.
  return Math.min(1 - Math.pow(1 - Math.min(1, t / 0.05), 2),
    smooth(p.attackT / 0.16));
}
// Slide-Pose (Leon, Korrektur 2026-12-29): Character NICHT
// strecken - dieselbe Laenge wie stehend (96 px), nur
// horizontal statt vertikal, wie um 90 Grad gedreht. Pose-
// Details (Dreieck-Bein, Kopf auf Arm, Hand auf Oberschenkel,
// Ellenbogen zur Decke) innerhalb der normalen Laenge.
// Hitbox = sichtbare Form (Box um die Pose-Punkte).
export function slidePose(p) {
  const f = p.face || 1, cx = p.x + p.w / 2, gy = p.y + p.h;
  const b = slideBlend(p);
  const mix = (stand, slide) => ({ x: stand.x + (slide.x - stand.x) * b,
    y: stand.y + (slide.y - stand.y) * b });
  // Ziel-Pose (Weltkoordinaten, gy = Boden/Fusslinie)
  const hip = mix({ x:cx, y:p.y + DUMMY.hipY },
    { x:cx - f * 2, y:gy - 18 });
  const shoulder = mix({ x:cx + f * 6, y:p.y + DUMMY.shoulderY },
    { x:cx - f * 22, y:gy - 30 });        // obere Schulter
  const supportShoulder = mix({ x:cx - f * 10, y:p.y + DUMMY.shoulderY + 2 },
    { x:cx - f * 26, y:gy - 27 });        // Stuetz-Schulter
  const head = mix({ x:cx + f * 2, y:p.y + 11 },
    { x:cx - f * 33, y:gy - 36 });        // Kopf auf Arm, Blick zum Spieler
  const supportElbow = mix({ x:cx - f * 22, y:p.y + 52 },
    { x:cx - f * 30, y:gy - 5 });         // Ellenbogen am Boden
  const supportHand = mix({ x:cx - f * 26, y:p.y + 72 },
    { x:cx - f * 32, y:gy - 26 });        // Hand stuetzt den Kopf
  const topElbow = mix({ x:cx + f * 16, y:p.y + 52 },
    { x:cx - f * 4, y:gy - 56 });         // Ellenbogen Richtung Decke
  const topHand = mix({ x:cx + f * 28, y:p.y + 70 },
    { x:cx + f * 10, y:gy - 24 });        // Hand auf Oberschenkel
  const bentKnee = mix({ x:cx + 8, y:p.y + 76 },
    { x:cx + f * 18, y:gy - 44 });        // Oberschenkel nach oben
  const bentFoot = mix({ x:cx + 13, y:gy - 3 },
    { x:cx + f * 33, y:gy - 3 });         // Schienbein runter, Fuss auf Boden
  const extKnee = mix({ x:cx - 6, y:p.y + 76 },
    { x:cx + f * 24, y:gy - 10 });        // ausgestrecktes Bein
  const extFoot = mix({ x:cx - 9, y:gy - 3 },
    { x:cx + f * 44, y:gy - 7 });         // Fuss weit vorne
  const pts = [hip, shoulder, supportShoulder, head, supportElbow,
    supportHand, topElbow, topHand, bentKnee, bentFoot, extKnee, extFoot];
  const pad = 13; // Helm-/Glied-Radius um die Pose-Punkte
  const minX = Math.min(...pts.map(q => q.x)) - pad;
  const maxX = Math.max(...pts.map(q => q.x)) + pad;
  const minY = Math.min(...pts.map(q => q.y)) - pad;
  const maxY = Math.max(gy, ...pts.map(q => q.y));
  return { blend:b, f, cx, groundY:gy, hip, shoulder,
    supportShoulder, head, supportElbow, supportHand,
    topElbow, topHand, bentKnee, bentFoot, extKnee, extFoot,
    box:{ x:minX, y:minY, w:maxX - minX, h:maxY - minY } };
}
export const isSliding = p => !!p && p.attackKind === 'slide' &&
  p.attackT > 0;
// Greifen-Varianten nach dem Grab-Guide-Prinzip (eigene Umsetzung):
// Stand schnell/kurz, Dash weiter aber Whiff offener, Pivot beim
// Umdrehen im Lauf weit nach hinten, Tomahawk = leerer Sprung,
// Landung direkt Greifen. Zwei Guide-Techniken exakt (Leon):
// Roll-Cancel-Boost-Grab = aus dem Dash erst Schild, dann
// Schnellangriff im kurzen Fenster (6 Frames), bevor die Rolle
// herauskommt - Greifen am Rollen-Start allein loest das NICHT
// aus, Schild+Schnell gleichzeitig ist nur ein Dash-Grab.
// Boost-Grab = Dash-Angriff in den ersten 3 Frames mit Greifen
// abbrechen, der Schwung geht in den Grab (auch als Pivot).
// Leon: Greifen doppelte Laenge - jede bisherige Reichweite
// exakt x2 (Stand 78->156, Dash 96->192, Roll-Cancel 112->224
// usw.). Sichtbarer Greifstrahl/Klaue = diese Hitbox.
export const GRAB_SPEC = Object.freeze({
  reachFactor: 2, pummelDamage: 10, pummelMax: 3,
  pummelCooldown: 0.28, holdIdleTime: 2.0,
  downBounceDistance: DUMMY.h, // eine Character-Laenge
  downBounceVx: 245, downBounceVy: -385,
});
export const GRAB_VARIANTS = Object.freeze({
  stand:      Object.freeze({ reach: 156, cooldown: 0.64, label: 'Greifen' }),
  shield:     Object.freeze({ reach: 156, cooldown: 0.64, label: 'Shield-Grab' }),
  dash:       Object.freeze({ reach: 192, cooldown: 0.86, label: 'Dash-Grab' }),
  boostgrab:  Object.freeze({ reach: 208, cooldown: 0.88, label: 'Boost-Grab' }),
  boostpivot: Object.freeze({ reach: 216, cooldown: 0.88, label: 'Boost-Pivot-Grab' }),
  pivot:      Object.freeze({ reach: 220, cooldown: 0.80, label: 'Pivot-Grab' }),
  rollcancel: Object.freeze({ reach: 224, cooldown: 0.92, label: 'Roll-Cancel-Boost-Grab' }),
  tomahawk:   Object.freeze({ reach: 168, cooldown: 0.66, label: 'Tomahawk-Grab' }),
  air:        Object.freeze({ reach: 168, cooldown: 0.72, label: 'Luft-Grab' }),
});
export const grabReach = p => (GRAB_VARIANTS[p.grabKind] || GRAB_VARIANTS.stand).reach;
// Laserpeitsche (Leon 2026-12-29 20:34): Der Grab laeuft
// ueber die Peitsche an der Huefte - gleiche Distanz wie
// bisher (GRAB_VARIANTS unveraendert), Schild-Counter,
// 3x10 % und Richtungs-Wuerfe unveraendert. Hand greift
// den schwarzen Carbon-Griff an der Huefte, wirft die blaue
// Peitsche mit kleinen Blitzen aus, Treffer = Peitschenhieb-
// Sound, Schnur wird von wabbelig sofort straff, Ende
// wickelt sich um Koerper + Arme des Gegners (zappelt),
// dann wird er herangezogen.
export const LASER_WHIP_SPEC = Object.freeze({
  color:'#38bdf8', core:'#e0f2fe', deep:'#0369a1',
  grip:'#111827', carbon:'#1f2937',
  pullMin:0.16, pullMax:0.34, wrapTurns:3,
});
// Luft-Grab (Leon 2026-12-29 21:32): Peitsche in der Luft
// auswerfen, Treffer stunnt, Greifer zieht SICH an den Gegner
// heran, beide schweben auf gleicher Hoehe bis zum Wurf.
// Alle vier Luft-Wuerfe exakt 10 % (runter erst beim
// Boden-Aufprall). Boden-Grab unveraendert.
export const AIR_GRAB_SPEC = Object.freeze({
  throwDamage: 10, downLiftSeconds: 0.16, downLiftPx: 38,
  downSpikeVy: 980, downBounceVy: -520,
  animSeconds: 0.36,
});
export function airThrowPose(p) {
  if (!p || !(p.airThrowAnimT > 0) || !p.airThrowDir)
    return { active:false, dir:'', phase:'', progress:0,
      armLift:0, kick:0 };
  const total = p.airThrowAnimDur || AIR_GRAB_SPEC.animSeconds;
  const progress = Math.max(0, Math.min(1, 1 - p.airThrowAnimT / total));
  const wave = Math.sin(Math.PI * progress);
  return { active:true, dir:p.airThrowDir,
    phase:p.airThrowPhase || 'throw', progress,
    armLift:p.airThrowDir === 'up' ? wave
      : p.airThrowDir === 'down'
        ? (p.airThrowPhase === 'downLift' ? progress : -wave)
        : p.airThrowDir === 'back' ? -wave * 0.7 : wave * 0.35,
    kick:p.airThrowDir === 'back' ? wave : 0 };
}
export const whipPullDuration = dist => Math.max(
  LASER_WHIP_SPEC.pullMin, Math.min(LASER_WHIP_SPEC.pullMax,
    LASER_WHIP_SPEC.pullMin + Math.abs(dist || 0) / 850));
// Sprite-Lasso (Leon 2026-12-29 21:57): Greifen sammelt auch
// Sprites ein - Peitsche dafuer doppelt so lang wie der Grab,
// umwickelt die Sprite und zieht sie an den Spieler heran
// (auch in der Luft). Gutgeschrieben erst, wenn sie seine
// Hitbox erreicht; vorher kann ein anderer sie stehlen.
// Gegner in normaler Grab-Reichweite haben Vorrang.
export const SPRITE_LASSO_SPEC = Object.freeze({
  reachFactor: 2, pullSpeed: 720, wrapTurns: 3, maxDy: 170 });
export const spriteLassoReach = p =>
  grabReach(p) * SPRITE_LASSO_SPEC.reachFactor;
export function spriteLassoCandidates(state) {
  const out = [];
  if (state?.sprite?.active)
    out.push({ obj: state.sprite, kind: 'sprite', id: 0 });
  for (const d of state?.droppedSprites || [])
    if (!d.taken) out.push({ obj: d, kind: 'dropped', id: d.id || 0 });
  return out;
}
export function resolveSpriteLassoTarget(state, p) {
  if (!p?.spriteLassoMode) return null;
  return spriteLassoCandidates(state).find(c =>
    c.kind === p.lassoTargetKind && c.id === (p.lassoTargetId || 0)) || null;
}
export function findSpriteLassoTarget(state, p, kind = p.grabKind) {
  const reach = (GRAB_VARIANTS[kind] || GRAB_VARIANTS.stand).reach *
    SPRITE_LASSO_SPEC.reachFactor;
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  let best = null, bestDist = Infinity;
  for (const c of spriteLassoCandidates(state)) {
    if ((c.obj.lassoBy ?? -1) >= 0 && c.obj.lassoBy !== p.id) continue;
    const dx = loopDelta(cx, c.obj.x), dy = c.obj.y - cy;
    if (Math.sign(dx) !== (p.face || 1) || Math.abs(dx) < 24) continue;
    const dist = Math.hypot(dx, dy);
    if (dist <= reach + (c.obj.r || 26) && dist < bestDist) {
      best = { ...c, dx, dy, dist }; bestDist = dist;
    }
  }
  return best;
}
export function opponentInGrabReach(state, p, kind = p.grabKind) {
  const foe = foeFor(state, p);
  if (!foe || foe.out || foe.coffinT > 0 || foe.heldBy >= 0) return false;
  const reach = (GRAB_VARIANTS[kind] || GRAB_VARIANTS.stand).reach;
  const dx = loopDelta(p.x + p.w / 2, foe.x + foe.w / 2);
  return Math.sign(dx) === (p.face || 1) &&
    Math.abs(dx) <= reach + foe.w / 2 &&
    Math.abs((foe.y + foe.h / 2) - (p.y + p.h / 2)) <= 90;
}
// Gegner-Lasso (Leon 30.12.): Mini-Gegner koennen ebenfalls
// mit dem Lasso (doppelte Grab-Laenge) gegriffen werden.
// Grab-Schlag/Wurf = je genau 1 Treffer gegen die HP-Stufe
// (1/2/3 je Schwierigkeit) - staerkere ueberleben ggf.
export function findEnemyLassoTarget(state, p, kind = p.grabKind) {
  const reach = (GRAB_VARIANTS[kind] || GRAB_VARIANTS.stand).reach *
    SPRITE_LASSO_SPEC.reachFactor;
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  let best = null, bestDist = Infinity;
  (state.enemies || []).forEach((e, idx) => {
    if (e.state === 'dead' || (e.heldBy ?? -1) >= 0) return;
    if (e.type === 'portal' && (e.exposed ?? 1) <= 0.35) return;
    const dx = loopDelta(cx, e.x + e.w / 2);
    const dy = (e.y + e.h / 2) - cy;
    if (Math.sign(dx) !== (p.face || 1) || Math.abs(dx) < 24) return;
    if (Math.abs(dy) > SPRITE_LASSO_SPEC.maxDy) return;
    const dist = Math.hypot(dx, dy);
    if (dist <= reach + e.w / 2 && dist < bestDist) {
      best = { enemy: e, idx, dx, dy, dist }; bestDist = dist;
    }
  });
  return best;
}
export function heldEnemy(state, p) {
  if (!p || !(p.holdingEnemy >= 0)) return null;
  const e = (state.enemies || [])[p.holdingEnemy];
  return e && e.state !== 'dead' ? e : null;
}

// Kanten-Lasso (Leon online-99): Lasso auf Plattform-/
// Boden-/Blockkante lockt automatisch magnetisch auf die
// Kante, Character haengt daran. Prioritaet 1 gegnerische
// Spieler (normal immer horizontal; springt einer zwischen
// einen Kanten-/Sprite-Wurf, wird er auch nicht-horizontal
// gegrabt), Sprite magnetisch in Reichweite (auch vertikal),
// dann Gegner/Kante. Am Hang 1 s unverwundbar, keine
// Angriffe; Stick weg = fallen, Stick zur Plattform =
// direkt am Rand draufsteigen, Manoever + Steuern zur
// Plattform = Vorwaertsrolle als Ball bis Plattform-Mitte,
// alles andere normal wie vom Boden, nur von der Kante.
export const EDGE_LASSO_SPEC = Object.freeze({
  reachFactor: 2, invulnSeconds: 1, hangDrop: 8,
  climbInset: 6, rollSeconds: 0.55, rollMaxSeconds: 0.95 });
export function edgeLassoReach(p) {
  return grabReach(p) * EDGE_LASSO_SPEC.reachFactor;
}
let _edgeCache = null;
export function edgeCandidates(state) {
  if (state) setActiveMap(state.map || state.mapId || 'arena');
  syncBrokenBlocks(state);
  const bk = activeBroken.size ? [...activeBroken].join('|') : '';
  if (_edgeCache && _edgeCache.map === activeMap &&
      _edgeCache.grid === MAP && _edgeCache.bk === bk)
    return _edgeCache.out.slice();
  const out = edgeCandidatesScan();
  _edgeCache = { map: activeMap, grid: MAP, bk, out };
  return out.slice();
}
function edgeCandidatesScan() {
  const out = [], W = activeMap.width;
  const topAt = (tx, ty) => {
    const b = blockAt(tx, ty);
    return b && b.solid && !blockAt(tx, ty - 1) ? b : null;
  };
  for (let ty = 0; ty < MAP.length; ty++) {
    let tx = 0;
    while (tx < W) {
      if (!topAt(tx, ty)) { tx++; continue; }
      const tx0 = tx;
      while (tx < W && topAt(tx, ty)) tx++;
      const tx1 = tx - 1, ch = topAt(tx0, ty).ch;
      const runX0 = tx0 * UNIT, runX1 = (tx1 + 1) * UNIT;
      for (const side of [1, -1]) {
        const etx = side > 0 ? tx0 : tx1;
        const edgeX = side > 0 ? runX0 : runX1;
        // Seite muss frei sein (kein hoeherer Block daneben)
        if (blockAt(etx - side, ty) || blockAt(etx - side, ty - 1))
          continue;
        const hang = { x: side > 0 ? edgeX - DUMMY.w - 2
            : edgeX + 2,
          y: ty * UNIT + EDGE_LASSO_SPEC.hangDrop,
          w: DUMMY.w, h: DUMMY.h };
        if (solidsAround(hang).some(b => !b.oneWay &&
            overlap(hang, b))) continue;
        out.push({ x: edgeX, y: ty * UNIT, tx: etx, ty,
          dir: side, runX0, runX1, ch,
          centerX: (runX0 + runX1) / 2,
          kind: ch === '=' ? 'platform' : ty >= MAP.length - 2
            ? 'ground' : 'block' });
      }
    }
  }
  return out;
}
export function findEdgeLassoTarget(state, p, kind = p.grabKind) {
  if (!p || p.grounded) return null;
  const reach = (GRAB_VARIANTS[kind] || GRAB_VARIANTS.stand).reach *
    EDGE_LASSO_SPEC.reachFactor;
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  let best = null, bestScore = Infinity;
  for (const e of edgeCandidates(state)) {
    const dx = loopDelta(cx, e.x), dy = e.y - cy;
    // Nur Kanten, zu denen man schaut und ausserhalb derer
    // man haengt (Spieler auf der Aussenseite der Kante).
    if (Math.sign(dx) !== (p.face || 1) || e.dir !== (p.face || 1))
      continue;
    if (Math.abs(dx) < 18) continue;
    const dist = Math.hypot(dx, dy);
    if (dist > reach) continue;
    const score = dist + Math.abs(dy) * 0.12;
    if (score < bestScore) { best = { ...e, dx, dy, dist };
      bestScore = score; }
  }
  return best;
}
export function clearEdgeLasso(p) {
  if (!p) return;
  p.edgeLassoMode = false; p.edgeTarget = null;
  p.edgePullT = 0; p.ledgeHang = false; p.ledgeEdge = null;
  p.ledgeRollT = 0;
}
export function ledgeHangPose(p) {
  const e = p?.ledgeEdge || p?.edgeTarget;
  if (!p || !e || !(p.ledgeHang || p.edgePullT > 0))
    return { active:false };
  return { active:true, edge:e, hand:{ x:e.x, y:e.y },
    dir:e.dir, sway:Math.sin((p.ledgeT || 0) * 3.2) * 0.05,
    invuln:p.invuln || 0 };
}
export function ledgeRollPose(p) {
  if (!p || !(p.ledgeRollT > 0)) return { active:false };
  const dur = p.ledgeRollDur || EDGE_LASSO_SPEC.rollSeconds;
  const u = Math.max(0, Math.min(1, 1 - p.ledgeRollT / dur));
  return { active:true, progress:u, dir:p.ledgeRollDir || p.face,
    x:p.x + p.w / 2, y:(p.ledgeRollY ?? p.y) + p.h - 24,
    spin:(p.ballSpin || 0) };
}
export function segmentIntersectsBox(a, b, box) {
  // Liang-Barsky: schneidet die Lasso-Linie die Hitbox?
  let t0 = 0, t1 = 1;
  const dx = b.x - a.x, dy = b.y - a.y;
  for (const [pp, qq] of [[-dx, a.x - box.x],
      [dx, box.x + box.w - a.x], [-dy, a.y - box.y],
      [dy, box.y + box.h - a.y]]) {
    if (pp === 0) { if (qq < 0) return false; continue; }
    const r = qq / pp;
    if (pp < 0) { if (r > t1) return false; t0 = Math.max(t0, r); }
    else { if (r < t0) return false; t1 = Math.min(t1, r); }
  }
  return t0 <= t1;
}
// Lasso-Aufleuchten = richtiges Timing (Leon 22:07): leuchtet
// an der Huefte, wenn eine Sprite in Lasso-Reichweite ist bzw.
// der Fastfall nach dem Sprung bereit ist - und bleibt auch
// am ausgefahrenen/ziehenden Lasso sichtbar.
export function lassoTimingGlow(state, p) {
  if (!p) return { active:false, intensity:0, reason:'' };
  if (p.lassoPulling || (p.attackKind === 'grab' && p.spriteLassoMode))
    return { active:true, intensity:1, reason:'lasso' };
  if (!p.holding && findSpriteLassoTarget(state, p,
      p.grounded ? 'stand' : 'air'))
    return { active:true, intensity:0.85, reason:'sprite' };
  if (!p.holding && findEnemyLassoTarget(state, p,
      p.grounded ? 'stand' : 'air'))
    return { active:true, intensity:0.85, reason:'enemy' };
  if (!p.holding && !p.grounded && !p.ledgeHang && p.vy > 40 &&
      findEdgeLassoTarget(state, p, 'air'))
    return { active:true, intensity:0.85, reason:'edge' };
  if (!p.grounded && !p.fastFalling && fastfallReady(p) &&
      !p.poundPhase && !p.climbing && !(p.knockFlightT > 0))
    return { active:true, intensity:0.7, reason:'fastfall' };
  return { active:false, intensity:0, reason:'' };
}
export function clearSpriteLasso(state, p = null) {
  const ownerIds = new Set();
  for (const c of spriteLassoCandidates(state))
    if (!p || c.obj.lassoBy === p.id) {
      if ((c.obj.lassoBy ?? -1) >= 0) ownerIds.add(c.obj.lassoBy);
      c.obj.lassoBy = -1; c.obj.lassoWrapped = false; }
  // Stehlen/Ablauf: auch Vorbesitzer freigeben, sonst bleibt
  // lassoPulling fuer immer haengen (online-125).
  const stillOwned = new Set(spriteLassoCandidates(state)
    .map(c => c.obj.lassoBy).filter(id => id >= 0));
  const players = p ? [p, ...(state?.players || [])
      .filter(pl => pl !== p && (ownerIds.has(pl.id) ||
        (pl.lassoPulling && !stillOwned.has(pl.id))))]
    : (state?.players || []);
  for (const pl of players) {
    pl.spriteLassoMode = false; pl.lassoPulling = false;
    pl.lassoTargetKind = ''; pl.lassoTargetId = 0;
  }
}
export function laserWhipPose(p) {
  if (!p) return { state:'coil', taut:0, wobble:0 };
  if (p.holding && p.whipPullT > 0)
    return { state:'pull', taut:1, wobble:0,
      progress:1 - p.whipPullT / Math.max(0.001, p.whipPullDur || 1) };
  if (p.holding || p.lassoPulling || p.ledgeHang || p.edgePullT > 0) return { state:'holding', taut:1, wobble:0, progress:1 };
  if (p.attackKind === 'grab' && p.attackT > 0) {
    const pose = attackPose(p);
    return { state:'thrown', taut:pose.phase === 'key' ? 0.35 : 0,
      wobble:pose.phase === 'anticipation' ? 0.25 : 1,
      phase:pose.phase, ext:Math.max(0, pose.ext) };
  }
  return { state:'coil', taut:0, wobble:0 };
}
// Sichtbare Blasengroesse = Schild-HP (Leon): voll deckt sie den
// Character, halb ist sie deutlich kleiner, fast leer nur noch
// ein kleiner Kern. Kein fast konstanter Radius mehr.
export const shieldBubbleSize = hp => { const r = Math.max(0, Math.min(1, (hp ?? 100) / FIGHT.shield.max));
  return { rx: 14 + 34 * r, ry: 20 + 44 * r, ratio: r }; };
// Dauer des Schild-Glows nach einem geblockten Treffer: je
// staerker der Schlag (mehr Schildschaden), desto staerker
// und laenger leuchtet das Glow, bis die Zielgroesse erreicht ist.
export const shieldGlowDuration = damage => Math.min(FIGHT.shield.glowMax,
  FIGHT.shield.glowMin + Math.max(0, damage || 0) * FIGHT.shield.glowPerDamage);
// Sichtbarer Schildstand waehrend des Glows: Die logische
// Schild-HP sinkt sofort (Gameplay), die angezeigte Blase
// schrumpft aber erst mit dem Glow von der alten auf die
// neue Groesse. Ohne Glow ist Anzeige = logische HP.
export function shieldGlowVisual(p) {
  const hp = Math.max(0, Math.min(FIGHT.shield.max, p?.shieldHp ?? FIGHT.shield.max));
  if (!p || !(p.shieldGlowT > 0) || !(p.shieldGlowDur > 0))
    return { active: false, displayHp: hp, progress: 1, intensity: 0,
      damage: 0, dir: 0, fromHp: hp, toHp: hp };
  const progress = Math.max(0, Math.min(1, 1 - p.shieldGlowT / p.shieldGlowDur));
  const eased = 1 - Math.pow(1 - progress, 2); // Glow setzt ein, Ziel sanft
  const fromHp = Math.max(0, Math.min(FIGHT.shield.max, p.shieldGlowFrom ?? hp));
  const toHp = Math.max(0, Math.min(FIGHT.shield.max, p.shieldGlowTo ?? hp));
  return { active: true, progress,
    displayHp: fromHp + (toHp - fromHp) * eased,
    intensity: Math.max(0.18, Math.min(1, (p.shieldGlowDamage || 0) / 24)),
    damage: p.shieldGlowDamage || 0, dir: p.shieldGlowDir || 0,
    fromHp, toHp };
}
// Ausweichen (Leon, 2026-12-29): Der Character dreht sich
// nicht mehr auf der X-Achse / als Ball, sondern um seine
// senkrechte Y-Achse in den Raum hinein und flackert dabei
// kurz weiss. Waehrend der ganzen Animation unverwundbar,
// nicht greifbar und durch Spieler hindurch.
export const DODGE_SPEC = Object.freeze({ footballR: 24,
  axis: 'y', turns: 1 });
export function dodgeVisual(p) {
  if (!p || !(p.dodgeT > 0) || !p.dodgeKind)
    return { active: false, form: '', axis: '', progress: 0,
      rotation: 0, rotationY: 0, scaleX: 1, depth: 0,
      invulnerable: false, whiteFlicker: false, whiteFlash: 0, alpha: 1, transparent:false, fatigue:0 };
  const total = p.dodgeKind === 'roll' ? FIGHT.shield.rollTime
    : p.dodgeKind === 'spot' ? FIGHT.shield.spotTime
    : FIGHT.shield.airTime;
  const progress = Math.max(0, Math.min(1, 1 - p.dodgeT / total));
  const form = 'y-spin'; // alte Ball-/Pirouettenform ersetzt
  const dir = p.dodgeDir || p.face || 1;
  // Leon: Jeder Dodge flackert weiss, solange er nicht
  // treffbar ist. Direkt an dodgeT gekoppelt: Das Flackern
  // endet exakt im selben Moment, in dem dodgeT 0 erreicht
  // und der Character wieder getroffen werden kann.
  const elapsed = Math.max(0, total - p.dodgeT);
  // Ermuedungs-Schwanz: Bewegung laeuft gleich schnell
  // weiter, aber treffbar - Flickern/Weiss enden exakt mit
  // der Unverwundbarkeit, damit der Zustand lesbar bleibt.
  const invuln = dodgeInvulnerable(p);
  const whiteFlicker = invuln &&
    Math.floor(elapsed * 18) % 2 === 0;
  // Leon 22:17: leicht transparent + kurz fast weiss
  // aufleuchten, damit Ausweichen sofort erkennbar ist.
  const whiteFlash = whiteFlicker ? 0.92 : 0.55;
  const rotationY = progress * Math.PI * 2 *
    DODGE_SPEC.turns * dir;
  const cosY = Math.cos(rotationY);
  return { active: true, form, axis: DODGE_SPEC.axis, progress,
    invulnerable: invuln, whiteFlicker, whiteFlash,
    fatigue: p.dodgeChain || 0,
    alpha: invuln ? 0.78 : 0.96, transparent: invuln,
    rotation: rotationY, rotationY,
    // Y-Rotation in den Raum: Breite geht gegen die Kante,
    // Rueckseite erscheint gespiegelt, Hoehe bleibt stehen.
    // Nie voll kantenstaendig: Kanten-Frame wird uebersprungen
    scaleX: Math.sign(cosY || 1) *
      Math.max(PAPER_TURN_SPEC.minScale, Math.abs(cosY)),
    depth: Math.sin(rotationY),
    // Dodge dreht den ganzen Koerper um dieselbe Achse:
    // jede halbe Drehung zeigt die andere Koerperhaelfte,
    // hinterer Arm kommt nach vorne (Leon online-125).
    ...wholeBodyTurnState(cosY < 0 ? 0.75 : 0.25, dir, dir),
    axis: DODGE_SPEC.axis };
}
// Paper-Look-Drehung (Leon 22:17): Umdrehen wie beim Dodge
// um die Y-Achse, aber nie voll kantenstaendig/unsichtbar -
// der Frame an der Kante wird uebersprungen (Skala springt
// von +minScale auf -minScale), Character bleibt immer
// teilweise sichtbar. Laufanimation laeuft in beiden
// Richtungen gleich (Phase ueber Strecke, Pose gespiegelt).
export const PAPER_TURN_SPEC = Object.freeze({
  seconds: 0.18, minScale: 0.22 });
// Koerper-Lehnen Laufen/Sprint (Leon online-199): Arme
// gebeugt vor/zurueck (Jogger/Sprinter-Posen), Koerper
// neigt sich in gehaltene Richtung nach vorne, ohne
// Halten langsam zurueck. Schnelles Links/Rechts: Lean
// wandert ueber Zwischenframes nach und nach durch die
// Mitte, nie volle Animation / instant Wechsel.
export const BODY_LEAN_SPEC = Object.freeze({
  runAngle: 0.07, sprintAngle: 0.12,
  towardRate: 5, returnRate: 3,
  armsBent: true, armSwingForeBack: true,
  instantSwitch: false, intermediateFrames: true });
export function updateBodyLean(p, input, dt) {
  if (!p || !(dt > 0)) return p?.leanAngle || 0;
  const held = input ? (input.right ? 1 : 0) - (input.left ? 1 : 0)
    : (Math.abs(p.vx || 0) > 30 ? Math.sign(p.vx) : 0);
  const active = p.grounded && !p.ducking && !p.shielding &&
    !p.climbing && !p.ledgeHang && !(p.attackT > 0) && held;
  const target = active ? held * (p.sprinting
    ? BODY_LEAN_SPEC.sprintAngle : BODY_LEAN_SPEC.runAngle) : 0;
  const cur = p.leanAngle || 0;
  const rate = target && Math.sign(target) === Math.sign(cur || target)
    ? BODY_LEAN_SPEC.towardRate : BODY_LEAN_SPEC.returnRate;
  p.leanAngle = cur + (target - cur) * (1 - Math.exp(-rate * dt));
  if (Math.abs(p.leanAngle) < 0.0005 && !target) p.leanAngle = 0;
  return p.leanAngle;
}
// Ganzer Koerper, eine Achse (Leon online-125): Beim Drehen
// rotieren ALLE Objekte (Beine/Arme/Kopf/Torso/Umhang) um
// dieselbe gemeinsame Y-Achse durch die Koerpermitte - nie
// nur um ihr lokales Zentrum, sonst bliebe der hintere Arm
// immer hinten und der Paper-Look ginge verloren. An der
// Kante (halbe Drehung) wechselt die sichtbare Koerper-
// haelfte: gespiegelte Version = andere Seite (wie beim
// alten Charakter von 2 Seiten), Tiefenreihenfolge kehrt
// sich um, der hintere Arm kommt nach vorne.
export const WHOLE_BODY_TURN = Object.freeze({
  axis:'shared-y', wholeBody:true, localCenterRotation:false,
  sides:Object.freeze(['A','B']),
  // Tiefenreihenfolge hinten->vorne je Seite; Seite B ist
  // die gespiegelte andere Koerperhaelfte (Armtausch).
  // Seite A = Blick rechts: Greifarm (links) kameranah
  // vorne, Kanonenarm hinten. Seite B = Blick links nach
  // der Kante: Kanonenarm (rechts) kameranah vorne,
  // Greifarm hinten. Vorderes Bein Aussenseite, hinteres
  // Innenseite (Leon online-199).
  depthOrder:Object.freeze({
    A:Object.freeze(['cape','cannonArm','legR','hip','torso',
      'pauldronR','legL','helm','pauldronL','grabArm']),
    B:Object.freeze(['cape','grabArm','legL','hip','torso',
      'pauldronL','legR','helm','pauldronR','cannonArm'])})});
export function wholeBodyTurnState(progress, from, to) {
  const crossed = progress >= 0.5; // Kante ueberschritten
  const sideFace = crossed ? to : from;
  const side = sideFace < 0 ? 'B' : 'A';
  return { axis:WHOLE_BODY_TURN.axis, wholeBody:true,
    localCenterRotation:false, angle:Math.PI * progress,
    side, sideFace,
    mirroredOtherHalf: crossed,
    // Richtiger Arm vorne: Blick rechts Greifarm, Blick
    // links Kanonenarm; diagonal zu den Beinen.
    frontArm: sideFace < 0 ? 'cannonArm' : 'grabArm',
    backArm: sideFace < 0 ? 'grabArm' : 'cannonArm',
    frontLegSurface:'outside', rearLegSurface:'inside',
    nearLegIdentity:sideFace<0?'legR':'legL',
    farLegIdentity:sideFace<0?'legL':'legR',
    fixedLegDepthIdentity:false,
    legDepthByStridePosition:true,
    legDepthSwapsWithStride:true,
    rearLegInsideInFrontOfFrontOutside:true,
    rearInsideOccludesFrontOutside:true,
    xAxisStartPositionSwap:true,
    armDiagonalToLegs:true,
    depthOrder: WHOLE_BODY_TURN.depthOrder[side] };
}
// Punkt eines Koerperteils (dx = Abstand zur gemeinsamen
// Achse, dz = Tiefe) um die gemeinsame Y-Achse projizieren:
// x schrumpft zur Achse, Tiefe tauscht das Vorzeichen -
// so wandert der hintere Arm beim Drehen nach vorne.
export function wholeBodyTurnProject(progress, dx, dz = 0) {
  const a = Math.PI * progress, c = Math.cos(a), s = Math.sin(a);
  return { x: dx * c + dz * s, z: -dx * s + dz * c,
    front: (-dx * s + dz * c) > 0 };
}
export function paperTurnVisual(p) {
  if (!p || !(p.turnT > 0))
    return { active:false, progress:0, scaleX:1, depth:0,
      from:p?.face || 1, to:p?.face || 1, frameSkipped:false,
      ...wholeBodyTurnState(1, p?.face || 1, p?.face || 1) };
  const progress = Math.max(0, Math.min(1,
    1 - p.turnT / PAPER_TURN_SPEC.seconds));
  const raw = -Math.cos(Math.PI * progress); // -1 alt -> +1 neu
  const skipped = Math.abs(raw) < PAPER_TURN_SPEC.minScale;
  const from = p.turnFrom || -(p.face || 1);
  const to = p.turnTo || p.face || 1;
  return { active:true, progress,
    scaleX: skipped ? Math.sign(raw || 1) * PAPER_TURN_SPEC.minScale : raw,
    depth: Math.sin(Math.PI * progress), from, to,
    frameSkipped: skipped,
    ...wholeBodyTurnState(progress, from, to) };
}
export function startPaperTurn(p, from, to) {
  if (!p || !from || !to || from === to) return false;
  p.turnFrom = from; p.turnTo = to;
  p.turnT = PAPER_TURN_SPEC.seconds;
  return true;
}
// Fallender Ball nach Oben-B (Leon 22:17): grau statt orange,
// symbolisiert "keine Treffer mehr" (Angriff endete am Apex).
export function footballVisual(p) {
  const inert = !!p?.football && !p.doubleBall &&
    (!!p.footballApex || (p.vy || 0) >= 0);
  const d = charArt(p?.charId);
  return { inert, gray: inert, material:'armor-metal',
    fill: inert ? '#6b7280' : d.armor,
    patch: inert ? '#374151' : d.armor2,
    stroke: inert ? '#1f2937' : d.under,
    label: inert ? '⚽ Graue Metallkugel – keine Treffer mehr, Landung abwarten'
      : '⚽ Metallkugel in Rüstung – Landung zum Angriff' };
}
// Stehende Regel (Leon 22:17): Visuelle Effekte verdeutlichen
// jeden Move, der sonst nicht erkennbar ist.
export function moveVisualCue(p) {
  if (!p) return { kind:'', label:'' };
  if (p.knockFlightT > 0) return { kind:'knockback-flames',
    label:knockbackVisual(p).label };
  if (p.attackKind === 'upwhirl' && p.attackT > 0)
    return { kind:'upwhirl', label:'🌀 Luft-Spin – 180° vertikal bis 45° unter horizontal steuerbar (135°), diagonal nur diagonal, 4 Drehungen à 3,5 %' };
  if (p.attackKind === 'sidewhirl' && p.attackT > 0)
    return { kind:'sidewhirl', label:'🌀 Luft-Spin – 45° unter horizontal bis 180° vertikal steuerbar, Seite bleibt, 4 Drehungen à 3,5 %' };
  if (p.attackKind === 'upswing' && p.attackT > 0)
    return { kind:'upswing', label:'⚔ Boden-Hoch-Schnell – Waffe über Kopf auf Boden, Gegner 2 Längen hoch' };
  if ((p.attackKind === 'ftilt' || p.attackKind === 'dash') && p.attackT > 0)
    return { kind:'sidechop', label:'⚔ Seiten-Quick – kurzer schneller Überkopfhieb' };
  if (p.attackKind === 'uppercut' && p.attackT > 0)
    return { kind:'uppercut', label:'🥊 Neutral Boden – Uppercut, Gegner diagonal 1 Characterlänge weg (prozentbedingt weiter)' };
  if (p.attackKind === 'jab' && p.attackT > 0)
    return { kind:'neutralkick', label:'🔵 Neutral Luft – Spin-Kick, 2 Paper-Tritte, blaue Sohlenflammen 1,5 Beinlängen (Peak 2), hinten halb' };
  if (p.dodgeT > 0) return { kind:'dodge-white',
    label:'🌀 Ausweichen – fast weiß/transparent = unverwundbar' };
  if (footballVisual(p).inert) return { kind:'football-gray',
    label:footballVisual(p).label };
  if (p.turnT > 0) return { kind:'paper-turn',
    label:'🗞 Paper-Drehung' };
  if (p.fastFalling && !p.grounded) return { kind:'fastfall',
    label:'⬇⬇ Fastfall 3,5×' };
  return { kind:'', label:'' };
}
// AnimState-Prioritaeten (Audit A): EINE testbare Quelle
// fuer Draw + Hurtbox-State. Reihenfolge ist die Korrektur:
// screw wird nicht mehr von ball maskiert, charge zeigt den
// Ladestand, fire ist das Feuern, grab-hold haelt die Grab-
// Pose, hurt schlaegt Laden/Ducken/Schild, land/dizzy/
// victory/launch/respawn sind erreichbar, jab (Luft-Neutral)
// zeigt den Spin-Kick statt Jab-Punch, missile die Rakete.
export function animStateFor(p, state = null) {
  if (!p) return 'idle';
  // Recovery haelt den Angriffs-State (Follow-Frames +
  // Hurtbox), auch wenn attackT (cfg.time) schon um ist.
  const kind = (p.attackT > 0 || inAttackRecovery(p))
    ? p.attackKind : '';
  if ((p.victoryT || 0) > 0 ||
      (state?.roundIntermission &&
        state.roundIntermission.winnerId === p.id) ||
      (state?.over && state.winner && state.winner.id === p.id))
    return 'victory';
  if (p.coffinT > 0) return 'ko';
  if (p.shieldBreakT > 0) return 'dizzy';
  // Letzte Runde online-164: Eingewickelt/Gestunnt hatte
  // keinen State - Grab-Opfer (vx=vy=0) stand in Idle-Pose,
  // Clash-/Can-/Throw-/Screw-Stun lief in Run/Fall weiter,
  // obwohl keine Aktion moeglich ist. Dizzy = betaeubt.
  if ((p.heldBy ?? -1) >= 0 || (p.clashStunT || 0) > 0 ||
      (p.canStunT || 0) > 0 || (p.throwStunT || 0) > 0 ||
      (p.screwStunT || 0) > 0) return 'dizzy';
  if (kind === 'slide') return 'slide';
  if (kind === 'screw') return 'screw'; // vor football!
  // online-164: Kanten-Vorwaertsrolle wird als Ball
  // gezeichnet (r=footballR), State war aber 'run' -
  // Online-Peer sah Lauf-Sprite, Hurtbox war Modellbox.
  if (p.football || p.doubleBall || p.ledgeRollT > 0)
    return 'ball';
  if (p.dodgeT > 0) return 'dodge';
  if ((p.knockFlightT || 0) > 0) return 'launch';
  if (p.hitAnimT > 0 || p.damageTintT > 0) return 'hurt';
  if (p.holding || (p.holdingEnemy ?? -1) >= 0) return 'grab';
  if (p.climbing) return 'ladder';
  if (p.ledgeHang || p.edgePullT > 0) return 'edge';
  if ((p.drinkT || 0) > 0) return 'drink';
  if ((p.eatT || 0) > 0) return 'eat';
  if (p.charging) return 'charge';
  if (kind) return kind === 'jab' ? 'neutralkick'
    : kind === 'missile' ? 'rocket'
    : kind === 'charge' ? 'fire' : kind;
  if (p.poundPhase) return 'pound';
  if (p.shielding) return 'shield';
  if (p.ducking) return 'duck';
  if (p.wallSliding) return 'wall';
  if ((p.respawnWaitT || 0) > 0) return 'respawn';
  if (p.grounded && ((p.landPulse || 0) > 0.05 ||
      (p.landingLag || 0) > 0)) return 'land';
  if (!p.grounded) return p.vy < -40 ? 'jump' : 'fall';
  if (Math.abs(p.vx || 0) > 30)
    return p.sprinting ? 'sprint' : 'run';
  return 'idle';
}
// Fortschritt 0..1 fuer phasengetriebene Sequenzen: Laden
// folgt dem Ladestand (voll = letztes Frame), Feuern/Angriff
// der Angriffszeit, Dodge seiner echten Dauer (Roll 0,48 s,
// Spot/Air 0,42 s), Grab-Hold dem Pummel, Land/Dizzy/Victory
// ihren Timern. null = Weltzeit-Loop (Idle/Run/...).
export function animProgressFor(p, state = null) {
  if (!p) return null;
  const st = animStateFor(p, state);
  const clamp01 = v => Math.max(0, Math.min(1, v));
  if (st === 'charge') return chargeRatio(p.chargeT);
  if (st === 'dodge') {
    const total = p.dodgeKind === 'roll' ? FIGHT.shield.rollTime
      : p.dodgeKind === 'spot' ? FIGHT.shield.spotTime
      : FIGHT.shield.airTime;
    return clamp01(1 - p.dodgeT / total);
  }
  // online-137: auch Gegner-Grab (holdingEnemy) haelt die
  // Grab-Pose (0,5) bzw. folgt dem Pummel - vorher fiel er
  // auf den Weltzeit-Loop und flackerte 68<->70, waehrend
  // der Item-Grab (holding) korrekt hielt.
  if (st === 'grab' && (p.holding ||
      (p.holdingEnemy ?? -1) >= 0))
    return p.pummelAnimT > 0
      ? clamp01(1 - p.pummelAnimT / 0.24) : 0.5;
  if (st === 'land') return clamp01(1 - (p.landPulse || 0));
  // online-136: Zustands-Progress statt Weltzeit-Loop.
  // Sprung/Fall/Wand folgen vy (Pose haelt am Apex statt
  // 14-fps-Zyklus durch 3 Frames), Hurt/Trinken/Essen ihren
  // Timern (einmal Lead->Key->Follow), Pound Schwebe->Sturz
  // (vorher rotierten alle 6 Frames inkl. Liegepose im
  // Schweben), Ducken/Schild/Kante halten ihre Pose.
  if (st === 'jump') return clamp01(1 + (p.vy || 0) / 900);
  if (st === 'fall') return clamp01((p.vy || 0) / 900);
  // Wand (online-136): vy ist auf wallSlideSpeed (175)
  // gedeckelt, vy/900 = max. 0,19 - der 2. Wall-Frame war
  // nie sichtbar. Progress an der echten Rutsch-Skala.
  if (st === 'wall')
    return clamp01((p.vy || 0) / MOVE.wallSlideSpeed);
  // KO/Launch/Respawn/Kante/Victory-Intermission (online-136):
  // bisher Weltzeit-Loop (14 fps durch die Sequenz, Respawn
  // flackerte Idle-Frames), jetzt einmal Lead->Key->Follow
  // an den echten Timern, Victory haelt die Endpose.
  if (st === 'ko') return clamp01(1 -
    (p.coffinT || 0) / ATTACK_SPEC.coffinTime);
  if (st === 'launch') return (p.knockFlightTotal || 0) > 0
    ? clamp01(1 - (p.knockFlightT || 0) / p.knockFlightTotal)
    : clamp01(Math.abs(p.vy || 0) / 900);
  if (st === 'respawn') return clamp01(1 -
    (p.respawnWaitT || 0) / RESPAWN_SPEC.seconds);
  if (st === 'edge') return (p.edgePullT || 0) > 0
    ? clamp01(1 - p.edgePullT / Math.max(0.001, p.edgePullDur || 1))
    : 0;
  if (st === 'hurt') return clamp01(1 -
    Math.max(p.hitAnimT || 0, p.damageTintT || 0) / 0.30);
  if (st === 'drink') return clamp01(1 -
    (p.drinkT || 0) / DOSE_SPEC.drinkTime);
  if (st === 'eat') return clamp01(1 - (p.eatT || 0) / 0.6);
  if (st === 'pound') return p.poundPhase === 'hover'
    ? clamp01(1 - (p.poundT || 0) / POUND_SPEC.hover) / 3 : 0.5;
  // online-173: Duck/Shield 16 Schritte zyklisch per Zeit
  // statt eingefrorener Einzelpose (Progress 0).
  if (st === 'duck' || st === 'shield') return null;
  if (st === 'dizzy')
    // Schildbruch folgt seinem Timer; Grab-/Clash-/Can-/
    // Throw-/Screw-Stun haelt die Struggle-Pose (0,5),
    // statt mit shieldBreakT=0 auf Progress 1 zu springen.
    return p.shieldBreakT > 0
      ? clamp01(1 - p.shieldBreakT / FIGHT.shield.breakStun)
      : 0.5;
  if (st === 'victory') return (p.victoryT || 0) > 0
    ? clamp01(1 - p.victoryT / ROUND_ANIM_SECONDS) : 1;
  // Nur wenn der State wirklich der Angriff ist: Hurt/
  // Dodge/Ball/Hold haben eigene Progress-Quellen oben bzw.
  // Weltzeit-Loop, kein Angriffs-Progress im fremden State.
  const atkState = p.attackKind === 'jab' ? 'neutralkick'
    : p.attackKind === 'missile' ? 'rocket'
    : p.attackKind === 'charge' ? 'fire' : p.attackKind;
  // Whirl-Progress ueber volle Active (+Recovery-Auslauf),
  // nicht nur mittleres Phasen-Drittel.
  if (st === 'upwhirl' || st === 'sidewhirl') {
    const v = upWhirlVisual(p);
    return v.active ? v.progress
      : v.inRecovery ? 1 : attackPhaseProgress(p); }
  if (st === atkState) return attackPhaseProgress(p);
  return null;
}
// Sichtbare Form = Hitbox (Audit A): Hurtbox ist die
// gemessene Modellbox des Charakters im aktuellen State
// (modelBoxFor, art.js) - fuer alle 19 gleich abgeleitet,
// Leon nicht 116 leer, andere auf sichtbarer Breite. Unter-
// kante = Physik-Unterkante (Fussanker), Ducken oben bei
// y+DUCK_TOP. Ball/Whirl/Slide behalten ihre eigenen Formen,
// Dodge schrumpft mit der Y-Spin-Skala wie das Bild.
// Eine Frame-Zeit fuer Draw UND Hurtbox (online-136):
// Lauf/Sprint aus der Distanz-Phase (runPhase), Leiter aus
// climbT, Idle je Spieler versetzt (kein Gleichschritt),
// Rest Weltzeit. _frameT traegt weiter die Weltzeit.
export function animFrameTimeFor(p, t = 0, st = animStateFor(p)) {
  if (st === 'run' || st === 'sprint')
    return gaitFrameTime(st, p.runPhase || 0, p.charId);
  if (st === 'ladder') return p.climbT || 0;
  if (st === 'idle' || st === 'respawn')
    return t + (p.id || 0) * 0.37;
  return t;
}
export function playerBodyBox(pl, x = pl.x, state = null) {
  // online-164: Ledge-Roll-Ball = sichtbarer Ball (r=20),
  // nicht die 59x107-Modellbox des Lauf-States.
  if (pl.ledgeRollT > 0 && !pl.football) {
    const r = ATTACK_SPEC.footballR;
    return { x: x + pl.w / 2 - r, y: pl.y + pl.h / 2 - r,
      w: r * 2, h: r * 2 };
  }
  if (pl.football) {
    const r = ATTACK_SPEC.footballHitR; // Hitbox, s. ATTACK_SPEC
    return { x: x + pl.w / 2 - r, y: pl.y + pl.h / 2 - r,
      w: r * 2, h: r * 2 };
  }
  const whirl = upWhirlVisual(pl);
  if (whirl.visualActive) return {
    x: x + pl.w / 2 - whirl.bounds.w / 2,
    y: whirl.centerY - whirl.bounds.h / 2,
    w: whirl.bounds.w, h: whirl.bounds.h };
  if (isSliding(pl)) { const b = slidePose({ ...pl, x }).box; return b; }
  // State mitgeben (naechste Runde online-136): Draw nutzt
  // animStateFor(p, state) - Victory-Intermission zeigte die
  // Endpose, die Hurtbox rechnete ohne State Idle. Sprite =
  // Hurtbox gilt auch in der Intermission.
  const _st=animStateFor(pl, state);
  const _turnVis = (pl.turnT || 0) > 0
    ? paperTurnVisual(pl) : null;
  const _turnFrame = _turnVis
    ? turnFrameFor(pl.charId, _st, _turnVis.progress,
        _turnVis.sideFace) : null;
  const model = modelBoxFor(pl.charId, _st, _turnFrame ??
    frameForState(pl.charId,_st,animFrameTimeFor(pl,pl._frameT||0,_st),
      animProgressFor(pl, state),pl.ballSpin));
  let w = model.w;
  if (pl.dodgeT > 0)
    w *= Math.max(PAPER_TURN_SPEC.minScale,
      Math.abs(dodgeVisual(pl).scaleX));
  // Paper-Drehung + Neutralkick-Y-Drehung: Bild wird schmal,
  // Hurtbox schrumpft exakt mit (Hitbox = Sprite).
  else if ((pl.turnT || 0) > 0)
    w *= Math.max(PAPER_TURN_SPEC.minScale,
      Math.abs(paperTurnVisual(pl).scaleX));
  else if (pl.attackKind === 'jab' && pl.attackT > 0)
    w *= Math.max(PAPER_TURN_SPEC.minScale,
      Math.abs(neutralKickPose(pl).scaleX));
  const cx = x + pl.w / 2 + (_turnVis ? modelBoxFor(pl.charId,'idle',0).cxOff : model.cxOff) * (pl.face || 1);
  // Lean-Rotation um Fussanker: Hurtbox = rotiertes Sprite
  // (AABB), Mitte wandert mit der Neigung (Hitbox=Sprite).
  const la = (_st === 'run' || _st === 'sprint')
    ? (pl.leanAngle || 0) : 0;
  // online-199 Hurtbox folgt Gang-Bob (Down-Sink/Flug).
  const gb = gaitBobFor(_st,
    animFrameTimeFor(pl,pl._frameT||0,_st));
  const bh = model.h * gb.scaleY, bdy = gb.dy;
  if (la) {
    const c = Math.abs(Math.cos(la)), sn = Math.abs(Math.sin(la));
    const rw = w * c + bh * sn, rh = bh * c + w * sn;
    const rcx = cx + Math.sin(la) * bh / 2;
    return { x: rcx - rw / 2, y: pl.y + pl.h - rh + bdy, w: rw, h: rh };
  }
  // online-199 Hurtbox folgt Angriffs-Twist/Overshoot
  // exakt wie Draw (attackPoseFor, Fussanker-Rotation).
  const _apose=attackPoseFor(pl.charId,_st,
    animProgressFor(pl,state));
  if(_apose.phase!=='none'){
    const aw=w*_apose.sx, ah=bh*_apose.sy;
    const c=Math.abs(Math.cos(_apose.rot)),
      sn=Math.abs(Math.sin(_apose.rot));
    const rw=aw*c+ah*sn, rh=ah*c+aw*sn;
    const rcx=cx+(pl.face||1)*(_apose.dx+
      Math.sin(_apose.rot)*ah/2);
    const bottom=pl.y+pl.h+bdy+_apose.dy;
    return {x:rcx-rw/2,y:bottom-ah/2-rh/2,w:rw,h:rh};}
  return { x: cx - w / 2, y: pl.y + pl.h - bh + bdy, w, h: bh };
}
// Ball-Drehung (Leon): immer in die Richtung, in die der Ball
// fliegt/rollt. Rechts = vorwaerts (positiv), links = rueck-
// waerts, Tempo proportional zur Geschwindigkeit (vx / Radius).
// Fast senkrechter Flug dreht in Blickrichtung mit, gedaempft
// nach Vertikaltempo. Gilt fuer Hoch-Spezial, Dodge-Rolle/Spot
// und Doppelsprung-Ball. Ausweichen ist kein Ball mehr.
export function isBallForm(p) {
  return !!p && !!p.football;
}
export function ballSpinVelocity(p) {
  if (!isBallForm(p)) return 0;
  const r = ATTACK_SPEC.footballR;
  let vel = (p.vx || 0) / r;
  if (Math.abs(p.vx || 0) < 120)
    vel += (p.face || 1) * Math.min(14, Math.abs(p.vy || 0) / r) * 0.25;
  return Math.max(-28, Math.min(28, vel));
}
export function updateBallSpin(state, p, dt) {
  p.spinWhooshCd = Math.max(0, (p.spinWhooshCd || 0) - dt);
  if (!isBallForm(p)) { p.ballSpinVel = 0; return 0; }
  const vel = ballSpinVelocity(p);
  p.ballSpinVel = vel;
  p.ballSpin = (p.ballSpin || 0) + vel * dt;
  return vel;
}
// Spin-Whoosh (Leon): eigener synthetisierter Sound, der dem
// Drehen Charakter verleiht. Ausgeloest bei Doppelsprung,
// Hoch-Spezial und Dodge-Rolle, Pegel/Tonhoehe nach Dreh-
// tempo, Cooldown pro Spieler gegen Dauer-Nerven. Browser
// spielt ihn nur, wenn Sound in den Einstellungen an ist.
export function triggerSpinWhoosh(state, p, level) {
  if ((p.spinWhooshCd || 0) > 0) return false;
  p.spinWhooshCd = 0.35;
  state.spinWhooshCount = (state.spinWhooshCount || 0) + 1;
  state.spinWhooshLevel = Math.max(0.2, Math.min(1, level));
  return true;
}
// Hobel-Treffer-Sound (Leon): ganz viele kleine Hits eines
// drehenden Objekts, wie ein Hobel auf Holz. Jeder Oben-B-
// Treffer loest eine schnelle Folge rauer Schabe-Bursts aus.
export function triggerPlaneHits(state, level = 1) {
  state.planeHitCount = (state.planeHitCount || 0) + 1;
  state.planeHitLevel = Math.max(0.3, Math.min(1, level));
  return state.planeHitCount;
}
export function planeHitParams(level, volume = 0.7) {
  const l = Math.max(0.3, Math.min(1, level || 1));
  return { bursts: 14, duration: 0.30, gain: 0.20 * l * volume,
    freqFrom: 2400, freqTo: 850, q: 2.5 };
}
export function spinWhooshParams(level, volume = 0.7) {
  const l = Math.max(0.2, Math.min(1, level || 0.5));
  return { duration: 0.22 + 0.14 * l, gain: 0.16 * l * volume,
    freqFrom: 380 + 300 * l, freqTo: 1200 + 1400 * l, q: 6 };
}
// Prozent-Anzeige unten mittig (Leon, Smash-Prinzip): Vollbild
// beide nebeneinander unten in der Mitte, Split-Screen unten
// mittig auf der eigenen Haelfte.
export function percentHudLayout(width, height, mode, hudByPlayer) {
  const count=playerCountForMode(mode);
  const vps=splitScreenViewports(width,height,mode,count);
  if(mode==='cpu'||mode==='online'||!vps.length||vps.length===1&&count===2){
    const h=92,y=height-h-10;
    const w=Math.min(196,Math.floor(width/2)-16);
    const off=width>=760?112:w/2+8;
    return [0,1].map(player=>{
      const cfg=hudByPlayer?.[player];
      const box=hudElementBox({x:0,y:0,w:width,h:height},cfg,'percent',player,'cpu');
      if(box.custom||box.scale!==1||box.opacity!==1)
        return {...box,y:box.cy-box.h/2};
      const cx=width/2+(player===0?-off:off);
      return {player,cx,x:cx-w/2,y,w,h,opacity:box.opacity,scale:1};
    });
  }
  return vps.map(vp=>{
    const box=hudElementBox(vp,hudByPlayer?.[vp.player],'percent',vp.player,mode);
    if(box.custom||box.scale!==1||box.opacity!==1) return box;
    const w=Math.min(196,Math.max(120,vp.w*0.30)),h=Math.min(92,Math.max(58,vp.h*0.30));
    const cx=vp.x+vp.w/2,y=vp.y+vp.h-h-10;
    return {player:vp.player,cx,x:cx-w/2,y,w,h,opacity:1,scale:1};
  });
}
// Wonder-HUD (Leon): fröhliche runde Badges oben fuer Leben,
// Muenzen und Sprites. Dazu eine einfache orange Kompassnadel
// fest direkt unter dem Pause-Knopf: kein Kreis, kein weisser
// Hintergrund, keine Flamme; sie dreht sich nur um ihren festen
// Mittelpunkt und zeigt frei nach X-/Y-Achse zur aktiven Sprite.
export const HUD_SPEC = Object.freeze({
  arrowLength: 56, arrowColor: '#ff7a00',
  arrowOutline: '#7c2d12', badgeW: 320, badgeH: 74, popTime: 0.38,
});
// HUD konfigurieren (Leon): pro Spieler eigenes Settings-Menue,
// jedes Element (Spieler-Anzeige, Prozente, Pause) frei auf dem
// eigenen Screen positionierbar, Groesse + Deckkraft pro Element.
// x/y = Element-Mitte in Prozent des eigenen Screens/Haelfte/
// Drittels/Viertels. null = Standardposition wie bisher.
export const HUD_ELEMENTS = Object.freeze([
  { id:'badge', label:'Spieler-Anzeige' },
  { id:'percent', label:'Prozente' },
  { id:'pause', label:'Pause' },
  { id:'chatButton', label:'Chat-Knopf' },
  { id:'chatFeed', label:'Chat-Feed' },
]);
export const HUD_PLAYER_COLORS = Object.freeze(
  ['#2563eb','#dc2626','#16a34a','#9333ea']);
export function defaultHudConfig() {
  return Object.fromEntries(HUD_ELEMENTS.map(e =>
    [e.id, { x:null, y:null, scale:1, opacity:1 }]));
}
const clampHudNum=(v,a,b,d)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):d;
export function normalizeHudConfig(cfg) {
  const out=defaultHudConfig();
  for(const {id} of HUD_ELEMENTS){
    const c=cfg?.[id]||(id==='chatFeed'?cfg?.chat:null)||{}; // alte Chat-Konfig -> Feed
    out[id]={ x:c.x==null?null:clampHudNum(c.x,2,98,null),
      y:c.y==null?null:clampHudNum(c.y,2,98,null),
      scale:clampHudNum(c.scale,0.5,2,1),
      opacity:clampHudNum(c.opacity,0.1,1,1) };
  }
  return out;
}
export function normalizeHudByPlayer(list) {
  return [0,1,2,3].map(i=>normalizeHudConfig(list?.[i]));
}
// Standard-Mitte (Prozent des eigenen Screens) je Element/Spieler
export function hudStandardCenter(element, player=0, mode='cpu') {
  // Chat (Leon online-41): Knopf Standard oben links
  // (im Game neben Pause), Feed/Panel unten links.
  if(element==='chatButton') return {x:8,y:6};
  if(element==='chatFeed'||element==='chat') return {x:18,y:80};
  if(element==='pause') return {x:50,y:mode==='cpu'?6:10};
  if(element==='percent')
    return mode==='cpu' ? {x:player===0?41:59,y:92} : {x:50,y:84};
  return mode==='cpu'
    ? {x:player===0?18:82,y:7}
    : {x:player%2===0?21:79,y:12};
}
export function hudElementCenter(cfg, element, player=0, mode='cpu') {
  const c=normalizeHudConfig(cfg)[element];
  const std=hudStandardCenter(element,player,mode);
  return { x:c.x??std.x, y:c.y??std.y, scale:c.scale,
    opacity:c.opacity, custom:c.x!=null||c.y!=null };
}
// Box eines HUD-Elements im eigenen Viewport (Canvas-Pixel)
export function hudElementBox(viewport, cfg, element, player=0, mode='cpu') {
  const c=hudElementCenter(cfg,element,player,mode);
  const base=element==='badge'
    ? {w:Math.min(320,Math.max(150,viewport.w*0.38)),h:74}
    : element==='chatButton' ? {w:118,h:48}
    : element==='chatFeed'||element==='chat'
      ? {w:Math.min(440,Math.max(240,viewport.w*0.36)),h:160}
    : element==='percent'
      ? {w:Math.min(196,Math.max(120,viewport.w*0.30)),
         h:Math.min(92,Math.max(58,viewport.h*0.30))}
      : {w:64,h:56};
  const w=Math.min(base.w*c.scale,Math.max(40,viewport.w-16));
  const h=Math.min(base.h*c.scale,Math.max(32,viewport.h-16));
  const cx=Math.min(viewport.x+viewport.w-w/2-4,
    Math.max(viewport.x+w/2+4,viewport.x+viewport.w*c.x/100));
  const cy=Math.min(viewport.y+viewport.h-h/2-4,
    Math.max(viewport.y+h/2+4,viewport.y+viewport.h*c.y/100));
  return {player,element,cx,cy,x:cx-w/2,y:cy-h/2,w,h,
    scale:c.scale,opacity:c.opacity,custom:c.custom,
    halfX:viewport.x,halfW:viewport.w};
}
export function playerCountForMode(mode, options={}) {
  if(mode==='3p') return 3;
  if(mode==='4p') return 4;
  if(mode==='2p'||mode==='online') return 2;
  return Math.max(2,Math.min(4,options.playerCount||2));
}
export function foeFor(state, p) {
  const foes=(state?.players||[]).filter(pl=>pl.id!==p.id&&!pl.out&&!(pl.respawnWaitT>0));
  if(!foes.length) return state?.players?.find(pl=>pl.id!==p.id)||p;
  const px=p.x+p.w/2;
  // online-136: Ziel-Scoring statt nur naechster Gegner:
  // Sprite-Fuehrung und niedrige Prozent zaehlen mit.
  const score=pl=>Math.abs(loopDelta(px,pl.x+pl.w/2))
    +Math.abs((pl.y||0)-(p.y||0))*0.35
    -(pl.sprites||0)*260+(pl.percent??150)*0.6;
  return foes.reduce((best,pl)=>score(pl)<score(best)?pl:best,foes[0]);
}
export function spriteArrowFor(player, target) {
  const px = player.x + (player.w || 0) / 2;
  const py = player.y + (player.h || 0) / 2;
  // Kuerzeste Richtung ueber die Loop-Naht, nicht durch die Map
  let dx = (target?.x ?? px) - px;
  dx -= Math.round(dx / WORLD.w) * WORLD.w;
  const dy = (target?.y ?? py) - py;
  const distance = Math.hypot(dx, dy);
  return { visible: true, dx, dy, distance,
    angle: distance < 1 ? -Math.PI / 2 : Math.atan2(dy, dx) };
}
export function spriteTargetFor(state, player) {
  const candidates = [];
  if (state?.sprite?.active) candidates.push({ ...state.sprite, kind: 'active' });
  for (const drop of state?.droppedSprites || [])
    candidates.push({ ...drop, kind: 'dropped' });
  if (!candidates.length && state?.sprite)
    candidates.push({ ...state.sprite, kind: 'next' });
  let best = null;
  for (const target of candidates) {
    const arrow = spriteArrowFor(player, target);
    if (!best || arrow.distance < best.arrow.distance)
      best = { target, arrow };
  }
  return best || { target: { x: player.x, y: player.y, kind: 'next' },
    arrow: spriteArrowFor(player, player) };
}
export function wonderHudLayout(width, height, mode, hudByPlayer) {
  const count=playerCountForMode(mode);
  const vps=splitScreenViewports(width,height,mode,count);
  if(mode==='cpu'||mode==='online'){
    const pauseSafe=Math.floor((width-64-36)/2);
    const w=Math.max(150,Math.min(HUD_SPEC.badgeW,pauseSafe,width-24));
    return [0,1].map(player=>{
      const box=hudElementBox({x:0,y:0,w:width,h:height},
        hudByPlayer?.[player],'badge',player,'cpu');
      if(box.custom||box.scale!==1||box.opacity!==1) return box;
      return {player,x:player===0?12:width-w-12,y:12,w,h:HUD_SPEC.badgeH,
        halfX:0,halfW:width,opacity:1,scale:1};
    });
  }
  return vps.map(vp=>{
    const box=hudElementBox(vp,hudByPlayer?.[vp.player],'badge',vp.player,mode);
    if(box.custom||box.scale!==1||box.opacity!==1) return box;
    const w=Math.max(80,Math.min(HUD_SPEC.badgeW,vp.w-24,
      Math.max(80,Math.floor((vp.w-64-36)/2))));
    const x=vp.player%2===0?vp.x+12:vp.x+vp.w-w-12;
    return {player:vp.player,x,y:vp.y+12,w,h:HUD_SPEC.badgeH,
      halfX:vp.x,halfW:vp.w,opacity:1,scale:1};
  });
}
// Zentraler Pause-Knopf (Leon): exakt oben in der Mitte des
// Gesamtscreens zwischen den beiden Spieler-Badges, wo frueher
// die "Sprite N Run"-Anzeige stand. Ein Knopf fuer Vollbild und
// Split (nicht je Haelfte), FOV-unabhaengig als DOM-HUD; die
// CSS-Regel .game-pause-button nutzt dieselben Masse.
export function pauseButtonLayout(width, height, mode, hudByPlayer, player=0) {
  const count=playerCountForMode(mode);
  const vps=splitScreenViewports(width,height,mode,count,player);
  const vp=(mode==='cpu'||mode==='online')?{x:0,y:0,w:width,h:height}
    :(vps[player]||vps[0]);
  const box=hudElementBox(vp,hudByPlayer?.[player],'pause',player,mode);
  if(box.custom||box.scale!==1||box.opacity!==1)
    return {...box,mode:mode||'cpu'};
  if(mode==='cpu'||mode==='online')
    return {x:width/2-32,y:10,w:64,h:56,cx:width/2,opacity:1,scale:1,mode:mode||'cpu'};
  const cx=vp.x+vp.w/2;
  return {x:cx-32,y:vp.y+10,w:64,h:56,cx,cy:vp.y+38,
    opacity:1,scale:1,mode:mode||'cpu',player};
}
export function pauseButtonLayouts(width, height, mode, hudByPlayer, localPlayer=0) {
  if(mode==='online') return [{player:localPlayer,
    ...pauseButtonLayout(width,height,mode,hudByPlayer,localPlayer)}];
  const count=mode==='cpu'?1:playerCountForMode(mode);
  return Array.from({length:count},(_,player)=>
    ({player,...pauseButtonLayout(width,height,mode,hudByPlayer,player)}));
}
// Kompass folgt der Pause-Position des Spielers (Leon): fest
// direkt unter seinem Pause-Knopf, dreht um festen Mittelpunkt.
export function spriteCompassLayout(width, height, mode, hudByPlayer, localPlayer=0) {
  if(mode==='online'){
    const pause=pauseButtonLayout(width,height,mode,hudByPlayer,localPlayer);
    return [{player:localPlayer,cx:pause.cx??pause.x+pause.w/2,
      cy:pause.y+pause.h+24,length:HUD_SPEC.arrowLength,
      color:HUD_SPEC.arrowColor,outline:HUD_SPEC.arrowOutline,
      background:'transparent',circle:false,pointerEvents:'none'}];
  }
  const count=mode==='cpu'?1:playerCountForMode(mode);
  return Array.from({length:count},(_,player)=>{
    const pause=pauseButtonLayout(width,height,mode,hudByPlayer,player);
    return {player,cx:pause.cx??pause.x+pause.w/2,
      cy:pause.y+pause.h+24,length:HUD_SPEC.arrowLength,
      color:HUD_SPEC.arrowColor,outline:HUD_SPEC.arrowOutline,
      background:'transparent',circle:false,pointerEvents:'none'};
  });
}
export function wonderHudSegments(box) {
  const pad = 10, gap = 8, rowY = box.y + 38, rowH = 28;
  const segW = (box.w - pad * 2 - gap) / 2;
  const livesW = Math.min(82, Math.max(64, box.w - 150));
  return {
    lives: { x: box.x + box.w - livesW - 10, y: box.y + 7, w: livesW, h: 28 },
    coins: { x: box.x + pad, y: rowY, w: segW, h: rowH },
    sprites: { x: box.x + pad + segW + gap, y: rowY, w: segW, h: rowH },
  };
}
export function hudPlayerValues(state, pl) {
  const infinite = (state?.livesSetting ?? pl?.lives) >= 100;
  return {
    lives: infinite ? '∞' : (pl?.lives ?? state?.livesSetting ?? 5),
    livesInfinite: infinite,
    coins: pl?.coins || 0,
    sprites: pl?.sprites || 0,
    spritesToWin: state?.spritesToWin || 5,
    percent: Math.max(0, Math.ceil(pl?.percent ?? PERCENT_SPEC.max)),
    percentLabel: startPercentOf(state) === 0 && (pl?.percent ?? 0) <= 0 &&
        !(pl?.coffinT > 0) && !pl?.out
      ? '1 Treffer' : `${Math.max(0, Math.ceil(pl?.percent ?? PERCENT_SPEC.max))}%`,
    roundWins: pl?.roundWins || 0,
    powerHits: pl?.powerHits || 0,
  };
}
export function hudPopScale(age) {
  if (!(age >= 0) || age > HUD_SPEC.popTime) return 1;
  return 1 + 0.22 * Math.sin(Math.PI * age / HUD_SPEC.popTime);
}
export const MOVE_NAMES = Object.freeze({
  jab:'Neutral-Luft Spin-Kick', uppercut:'Neutral-Boden Uppercut',
  jab2:'Jab 2', jab3:'Jab-Finisher',
  ftilt:'Überkopfhieb', dash:'Fast-Attack-Überkopfhieb',
  upswing:'Waffenschwung über Kopf', upwhirl:'Luft-Spin vertikal/diagonal', sidewhirl:'Luft-Spin horizontal',
  slide:'Slide 💋', dair:'Spike-Tritt',
  charge:'Ladungsschuss', missile:'Rakete',
  screw:'Orangener Fußball', bomb:'Bombe', grab:'Greifen',
  pound:'Stampfattacke',
});
// ZWEI Knoepfe, strikt getrennt (Leon): Schnellangriff macht
// nur Schnellangriffe, Spezialangriff nur Spezialangriffe.
// Richtung + Boden/Luft bestimmen den Move innerhalb des Knopfs.
export const QUICK_KINDS = Object.freeze(['jab','uppercut','jab2','jab3','ftilt',
  'dash','upswing','upwhirl','sidewhirl','slide','dair']);
export const SPECIAL_KINDS = Object.freeze(['charge','missile','screw','bomb']);
export function quickKindFor(input, p = null) {
  const dir = (input?.right ? 1 : 0) - (input?.left ? 1 : 0);
  if (p && !p.grounded) {
    // Diagonal-unten Luft = Spin 45 Grad unter horizontal
    // (Leon online-97); reines Runter bleibt Spike/Stomp.
    if (input?.down && !input?.up && dir) return 'sidewhirl';
    if (input?.down && !input?.up) return 'dair'; // Luft: Spike-Tritt, Boden bleibt Slide (Leon)
    if (input?.up && !input?.down) return 'upwhirl'; // Luft: gerade=180°, diagonal=145°
    // Seite Luft = exakt diagonal-hoch-Wirbel, nur
    // genau horizontal (Leon 30.12.). Boden bleibt Chop.
    if (dir) return 'sidewhirl';
    return 'jab'; // Neutral LUFT = Spin-Kick Sohlenflammen
  }
  if (input?.down && !input?.up) return 'slide'; // Boden-Slide (Leon)
  if (input?.up && !input?.down) return 'upswing'; // Boden: erst hoch, dann Schnell
  if (!p) return dir ? 'ftilt' : 'uppercut';
  // Reihenfolge am Boden (Leon, nur Schnellangriff): erst in
  // eine Richtung laufen und dann schlagen = Fast Attack
  // (Dash-Schulter), auch ohne Sprint-Tempo. Erst schlagen und
  // dann lenken = normaler Schlag, der den Character sofort
  // stoppt (siehe stepPlayer) und sich nicht verwandelt.
  if (Math.abs(p.vx) >= ATTACK_SPEC.runAttackSpeed &&
      (!dir || Math.sign(p.vx) === dir)) return 'dash';
  if (dir) return 'ftilt';
  return 'uppercut'; // Neutral BODEN = Uppercut diagonal
}
// Rechter Stick = Quick Attack in Flick-Richtung (Leon
// 22:59): exakt dieselben Richtungen wie Richtung+Quick,
// in der Luft ohne jede Abweichung (gerade hoch = 180°-Spin, diagonal = 145°,
// runter = Spike, Seite = Fair in Flick-Richtung).
// Flick mit Hysterese: Ausloesen ab Schwelle, danach kein
// Dauerfeuer beim Halten; erst nahe Neutral (< Release)
// wird der naechste Flick wieder scharf. Diagonale =
// dominante Achse, Neutral = keine Attacke.
export const CSTICK_SPEC = Object.freeze({
  trigger: 0.62, release: 0.35 });
export function rightStickQuickDirection(x, y, prev = '',
    deadzone = 0.15) {
  const trigger = Math.max(CSTICK_SPEC.trigger, deadzone + 0.22);
  const release = Math.max(CSTICK_SPEC.release, deadzone + 0.05);
  const mag = Math.hypot(x || 0, y || 0);
  const ax = Math.abs(x || 0), ay = Math.abs(y || 0);
  // Diagonal hoch ist eine eigene Eingabe (Leon online-97):
  // nur so startet der Spin diagonal (145°). Gerade hoch
  // bleibt exakt vertikal (180°), Seite exakt horizontal.
  const diagonal = y < -0.45 && ax > 0.45 &&
    ax / Math.max(ay, 0.001) > 0.45 &&
    ax / Math.max(ay, 0.001) < 2.2;
  // Diagonal-unten (Leon online-97): eigene Spin-Eingabe
  // 45 Grad unter horizontal. Reines Runter (innerhalb
  // des 44-Grad-Puffers zur Vertikalen) bleibt Spike.
  const diagonalDown = y > 0.45 && ax > 0.45 &&
    ax / Math.max(ay, 0.001) > 0.45 &&
    ax / Math.max(ay, 0.001) < 2.2;
  const heldDir = mag < release ? ''
    : diagonal ? 'up' : diagonalDown ? 'down'
    : ax >= ay ? (x < 0 ? 'left' : 'right')
    : (y < 0 ? 'up' : 'down');
  const heldSide = (diagonal || diagonalDown)
    ? (x < 0 ? -1 : 1) : 0;
  if (mag < release)
    return { dir:'', pressed:'', state:'', heldDir:'', heldSide:0 };
  if (prev) return { dir:prev, pressed:'', state:prev,
    heldDir, heldSide };
  if (Math.max(ax, ay) < trigger)
    return { dir:'', pressed:'', state:'', heldDir, heldSide };
  const dir = heldDir;
  return { dir, pressed:dir, state:dir, heldDir, heldSide,
    diagonalSide: diagonal ? heldSide : 0,
    diagonalDownSide: diagonalDown ? heldSide : 0 };
}
export function cstickDirectionOf(input) {
  return input?.cstickUp ? 'up' : input?.cstickDown ? 'down'
    : input?.cstickLeft ? 'left' : input?.cstickRight ? 'right' : '';
}
export function cstickSideOf(input) {
  return input?.cstickRight ? 1 : input?.cstickLeft ? -1 : 0;
}
// Luft-Spin-Ausrichtung (Leon online-96/97): Winkel 90°
// horizontal bis 180° vertikal invertiert, diagonal 145°.
// Die zuerst gewaehlte Seite bleibt bis Animationsende;
// exakt vertikal darf die erste Seitenwahl noch entscheiden.
export function spinStartFor(input, kind, bufferedSide = 0) {
  const side = cstickSideOf(input) ||
    ((input?.right ? 1 : 0) - (input?.left ? 1 : 0)) ||
    bufferedSide || 0;
  // Diagonal-unten startet 45 Grad unter horizontal.
  if ((input?.down || input?.cstickDown) && side &&
      !input?.up && !input?.cstickUp)
    return { angleDeg: ATTACK_SPEC.spinDownDiagonalDeg, side };
  if (kind === 'sidewhirl')
    return { angleDeg: ATTACK_SPEC.spinHorizontalDeg,
      side: side || 1 };
  if (side) return { angleDeg: ATTACK_SPEC.spinDiagonalDeg, side };
  return { angleDeg: ATTACK_SPEC.spinVerticalDeg, side: 0 };
}
export function updateSpinOrientation(p, input, dt) {
  if (!p || !(p.attackT > 0) ||
      (p.attackKind !== 'upwhirl' && p.attackKind !== 'sidewhirl'))
    return null;
  if (!Number.isFinite(p.spinAngleDeg))
    p.spinAngleDeg = p.attackKind === 'sidewhirl'
      ? ATTACK_SPEC.spinHorizontalDeg : ATTACK_SPEC.spinVerticalDeg;
  if (!p.spinSide) p.spinSide = 0;
  const cSide = cstickSideOf(input);
  const side = cSide ||
    ((input?.right ? 1 : 0) - (input?.left ? 1 : 0));
  const up = !!input?.up || !!input?.cstickUp;
  const down = !!input?.down || !!input?.cstickDown;
  let target = null;
  if (side && !p.spinSide) p.spinSide = side; // erste Wahl entscheidet
  if (side && side === p.spinSide)
    target = up ? ATTACK_SPEC.spinDiagonalDeg
      : down ? ATTACK_SPEC.spinDownDiagonalDeg
      : ATTACK_SPEC.spinHorizontalDeg;
  else if (up && !side) target = ATTACK_SPEC.spinVerticalDeg;
  // Reines Runter ohne Seite = Stomp-Pufferzone: steuert
  // den Spin nicht weiter, Winkel bleibt stehen.
  // Entgegen der gelockten Seite wird ignoriert: kein
  // Durchdrehen auf die andere Seite bis Animationsende.
  if (target !== null) {
    const maxStep = ATTACK_SPEC.spinSteerDegPerSec *
      Math.max(0, dt || 0);
    const delta = target - p.spinAngleDeg;
    p.spinAngleDeg += Math.max(-maxStep,
      Math.min(maxStep, delta));
    p.spinAngleDeg = Math.max(ATTACK_SPEC.spinDownDiagonalDeg,
      Math.min(ATTACK_SPEC.spinVerticalDeg, p.spinAngleDeg));
  }
  if (p.spinSide) p.face = p.spinSide;
  return { angleDeg:p.spinAngleDeg, side:p.spinSide, target };
}
// Move fuer einen Stick-Flick. Boden-Reihenfolge (Leon):
// nicht laufen = erst Quick, dann Laufen (Ftilt, stoppt);
// laufen = erst Laufen, dann Quick (Fast Attack/Dash in
// Flick-Richtung). Luft exakt wie Richtung+Quick.
export function cstickQuickKindFor(dir, p, wasRunning,
    diagonalSide = 0) {
  if (!dir || !p) return '';
  if (!p.grounded)
    // Diagonal-unten-Flick = Spin 45 Grad unter horizontal,
    // reines Runter bleibt Spike-Tritt (Leon online-97).
    return dir === 'up' ? 'upwhirl'
      : dir === 'down' ? (diagonalSide ? 'sidewhirl' : 'dair')
      : 'sidewhirl';
  if (dir === 'up') return 'upswing';
  if (dir === 'down') return 'slide';
  return wasRunning ? 'dash' : 'ftilt';
}
// Optional Heavy statt Quick auf rechtem Stick (Leon):
// exakt gleiche Richtungen/Reihenfolge, Luft exakt wie
// Richtung+Heavy: hoch = Fussball, runter = Bombe,
// Seite = Rakete in Flick-Richtung. Neutral = nichts
// (kein Ladungsschuss ueber Neutral-Stick).
export function cstickHeavyKindFor(dir) {
  return dir === 'up' ? 'screw' : dir === 'down' ? 'bomb'
    : (dir === 'left' || dir === 'right') ? 'missile' : '';
}
// Je Richtung individuell Quick/Heavy (Leon online-99):
// Stick-Attacks sind nicht entbindbar und stehen nicht in
// der Tastenbelegung; nur das Panel ueber der Belegung
// stellt jede Richtung per Switch um (Auto-Save je Spieler).
export const RSTICK_DIRS = ['up','down','left','right'];
export function rstickModeForDir(dirs, dir) {
  return dirs?.[dir] === 'heavy' ? 'heavy' : 'quick';
}
export function normalizeRstickDirs(raw, legacyMode) {
  const base = legacyMode === 'heavy' ? 'heavy' : 'quick';
  const out = {};
  for (const d of RSTICK_DIRS)
    out[d] = raw?.[d] === 'heavy' || raw?.[d] === 'quick'
      ? raw[d] : base;
  return out;
}
export function specialKindFor(input, p = null) {
  const dir = (input?.right ? 1 : 0) - (input?.left ? 1 : 0);
  if (input?.up && !input?.down) return 'screw'; // Recovery nur Spezial
  if (input?.down && !input?.up) return 'bomb';
  if (dir) return 'missile';
  return 'charge'; // neutral: Toggle laden / erneut drücken feuern
}
// Kompatibilitaet: attackKindFor liest, welcher Knopf gedrueckt ist.
// Ohne Spezial-Signal immer Schnellangriff, nie ein Spezial.
export function attackKindFor(input, p = null) {
  return (input?.special || input?.specialPressed)
    ? specialKindFor(input, p) : quickKindFor(input, p);
}

// Schulterpunkt des Schlagarms (Weltkoordinaten)
export function shoulderPoint(p) {
  return { x: p.x + p.w / 2 + p.face * 6,
    y: p.y + DUMMY.shoulderY + (p.ducking ? DUCK_DROP : 0) };
}
// Hitbox = exakt der ausgestreckte Arm: Schulter bis Fingerspitze,
// Hoehe = Faustdurchmesser. Was man sieht, ist das, was trifft.
export function armHitbox(p) {
  const s = shoulderPoint(p);
  return {
    x: p.face > 0 ? s.x : s.x - ARM_LENGTH,
    y: s.y - DUMMY.fistR, w: ARM_LENGTH, h: DUMMY.fistR * 2,
    tipX: s.x + p.face * ARM_LENGTH, shoulderX: s.x, shoulderY: s.y,
  };
}
// Hueftpunkt des Wirbeltritt-Beins (Weltkoordinaten), wandert mit
// der Duck-Pose exakt wie die sichtbare Huefte.
export function hipPoint(p) {
  return { x: p.x + p.w / 2,
    y: p.y + DUMMY.hipY + (p.ducking ? DUCK_DROP * 0.8 : 0) };
}
// Kampf-Animation nach 2D-Fighter-Prinzipien (Leon Video
// 2026-12-29): Input wirkt SOFORT (Anticipation startet im
// ersten Frame schnell entgegen der Schlagrichtung), wenige
// klare Key-Extreme statt gleichmaessiger Interpolation,
// Strike schnellt ins Extreme und HAELT es kurz (Key-Hold,
// dort sitzt der Treffer), Recovery mit Overshoot/
// Follow-through des Koerpers. Smear/Multiples zeichnet das
// eigene Glied selbst (siehe Draw), kein Overlay-Objekt und
// keine Hitbox-Anzeige. Ausstreckung bleibt <= 1, damit das
// sichtbare Glied exakt die Hitbox bleibt.
export function attackPose(p) {
  if (!p || !(p.attackT > 0) || !p.attackKind)
    return { phase:'idle', ext:0, key:0, body:0, crouch:0,
      smear:0, followThrough:0, anticipation:0, elasticY:1, elasticX:1,
      silhouette:0, limbCrossMid:false, contactAfterSwing:false,
      steppedExt:0 };
  const cfg = attackTiming(p), t = cfg.time - p.attackT;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  if (t < cfg.windup) { // Anticipation: Sakurai Pose-Skip
    const u = clamp01(t / Math.max(0.001, cfg.windup));
    // Frame 1 springt schon 78 % ins Extreme (Input sofort
    // bestaetigt), Rest wird gehalten/verdichtet statt
    // gleichmaessig interpoliert (Posen halten).
    const e = t > 0 ? SAKURAI_SPEC.leadInFrame1Share +
      (1 - SAKURAI_SPEC.leadInFrame1Share) * u * u : 0;
    return { phase:'anticipation', ext:-0.62 * e, key:0, silhouette:e,
      limbCrossMid:false, contactAfterSwing:false,
      steppedExt: Math.round(-0.62 * e * 4) / 4,
      body:-e, crouch:e, smear:0, followThrough:0,
      anticipation:e, elasticY:1-0.055*e, elasticX:1+0.035*e };
  }
  const a = cfg.windup + cfg.active;
  if (t < a) { // Strike: schnell ins Key-Extreme, dann halten
    const u = clamp01((t - cfg.windup) / Math.max(0.001, cfg.active));
    const ext = u >= 0.72 ? 1 : 1 - Math.pow(1 - u / 0.72, 2.4);
    return { phase: u >= 0.72 ? 'key' : 'strike', ext, silhouette:ext,
      // Sakurai Attack-Pose: Glied kreuzt Koerpermitte in der
      // Silhouette, Kontakt erst nach Durchschwingen (ext
      // nahe Key), keine weiche Interpolation (Stepped-Posen).
      limbCrossMid: ext > 0.55, contactAfterSwing: ext > 0.8,
      steppedExt: Math.round(ext * 4) / 4,
      key: u >= 0.72 ? 1 : 0, body:ext, crouch:1 - ext,
      smear: u < 0.8 ? Math.sin(Math.PI * u / 0.8) : 0,
      followThrough:0, anticipation:0,
      elasticY:1+0.045*ext, elasticX:1-0.028*ext };
  }
  const u = clamp01((t - a) / Math.max(0.001, cfg.time - a));
  const smooth = u * u * (3 - 2 * u);
  const over = Math.sin(Math.PI * Math.min(1, u * 1.35)) * (1 - u);
  // Follow-Through haelt das Extreme lange (Sakurai: diese
  // Phase erzaehlt den Angriff), Rueckweg nicht auf
  // derselben Bahn, kein leeres Blenden nach Idle.
  const held = 1 - smooth * smooth * smooth;
  return { phase:'recover', ext:held, key:0, silhouette:held,
    limbCrossMid: held > 0.55,
    contactAfterSwing: false,
    steppedExt: Math.round(held * 4) / 4,
    body:(1 - u) + over * 0.4, crouch:over * 0.5, smear:0,
    followThrough:over, anticipation:0,
    elasticY:1-0.035*over, elasticX:1+0.022*over };
}
export const attackExtension = p => attackPose(p).ext;
export const attackIsActive = p => {
  if (p.attackT <= 0) return false;
  const cfg = attackTiming(p);
  const t = cfg.time - p.attackT;
  // Greifen trifft, sobald die Klaue ausfaehrt (ganze Active-Phase)
  if (['grab','slide','dair','upswing','upwhirl','sidewhirl','jab','ftilt','dash'].includes(p.attackKind))
    return t >= cfg.windup && t <= cfg.windup + cfg.active;
  return t >= cfg.windup + cfg.active * 0.55 && t <= cfg.windup + cfg.active;
};
// Hoch+Schnell (Leon 22:49, ersetzt Energiekugel):
// Boden: Waffe mit voller Wucht ausholen, Schwung genau
// ueber dem Character, Waffe auf den Boden schlagen; Treffer
// wirft den Gegner ca. 2 Characterlaengen nach oben.
// Luft: naechster Frame sofort ca. 145 Grad um die Z-Achse
// gedreht (keine Zwischenbilder), ca. 4 schnelle Y-Drehungen,
// Arme gerade am Koerper, Wirbel exakt im selben Winkel.
// Danach naechster Frame wieder gerade. Stehende Regel:
// Hitbox folgt immer dem Character-Modell/Waffe, auch hier.
export function upSwingPose(p) {
  const cfg = FIGHT.attacks.upswing;
  const age = p?.attackKind === 'upswing' && p.attackT > 0
    ? cfg.time - p.attackT : -1;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  let phase = 'idle', angleDeg = 35, progress = 0;
  if (age >= 0 && age < cfg.windup) {
    phase = 'windup'; progress = clamp01(age / cfg.windup);
    const e = 1 - Math.pow(1 - progress, 2);
    angleDeg = -35 - 47 * e; // voll ausholen, hinter/ueber Kopf
  } else if (age >= cfg.windup && age < cfg.windup + cfg.active) {
    phase = 'active';
    progress = clamp01((age - cfg.windup) / cfg.active);
    const swing = Math.min(1, progress / 0.82);
    angleDeg = -82 + 240 * Math.pow(swing, 1.28); // ueber Kopf -> Boden
  } else if (age >= cfg.windup + cfg.active && age < cfg.time) {
    phase = 'recover';
    progress = clamp01((age - cfg.windup - cfg.active) /
      Math.max(0.001, cfg.time - cfg.windup - cfg.active));
    angleDeg = 158 - 123 * progress;
  }
  const a = angleDeg * Math.PI / 180, f = p?.face || 1;
  const sh = p ? shoulderPoint(p) : { x:0, y:0 };
  const tip = { x: sh.x + f * Math.sin(a) * ATTACK_SPEC.upSwingReach,
    y: sh.y - Math.cos(a) * ATTACK_SPEC.upSwingReach };
  const elbow = { x: sh.x + (tip.x - sh.x) * 0.52,
    y: sh.y + (tip.y - sh.y) * 0.52 };
  return { active: age >= 0, phase, progress, angleDeg,
    shoulder: sh, elbow, tip, reach: ATTACK_SPEC.upSwingReach,
    overhead: Math.abs(angleDeg) <= 12,
    groundSlam: phase === 'active' && angleDeg >= 150 };
}
export function upWhirlVisual(p) {
  const side = p?.attackKind === 'sidewhirl';
  const cfg = FIGHT.attacks[side ? 'sidewhirl' : 'upwhirl'];
  const age = (p?.attackKind === 'upwhirl' || side) && p.attackT > 0
    ? cfg.time - p.attackT : -1;
  const active = age >= 0 && age < cfg.active;
  // online-164: Progress ueber die volle Active; in der
  // Recovery laeuft die Rotation aus (eine langsame
  // Zusatzdrehung, Z-Winkel zurueck auf aufrecht), statt
  // hart auf Idle zu springen. Treffer nur in Active.
  const recTotal = (p?.attackKind === 'upwhirl' || side)
    ? (p.recoveryTotal ?? attackRecoverySeconds(p.attackKind)) : 0;
  const recRem = (p?.attackKind === 'upwhirl' || side)
    ? attackRecoveryRemaining(p) : 0;
  const inRecovery = !active && recRem > 0 && recTotal > 0;
  const recoveryProgress = inRecovery
    ? Math.max(0, Math.min(1, 1 - recRem / recTotal)) : 0;
  const visualActive = active || inRecovery;
  const progress = active ? Math.max(0, Math.min(1, age / cfg.active))
    : inRecovery ? 1 : 0;
  const rotation = active ? Math.min(ATTACK_SPEC.upWhirlRotations - 1,
    Math.floor(progress * ATTACK_SPEC.upWhirlRotations)) : -1;
  const recEase = 1 - Math.pow(1 - recoveryProgress, 2);
  const yAngle = (progress * ATTACK_SPEC.upWhirlRotations +
    (inRecovery ? recEase : 0)) * Math.PI * 2 * (p?.face || 1);
  const cosY = Math.cos(yAngle);
  const scaleX = visualActive ? Math.sign(cosY || 1) *
    Math.max(0.18, Math.abs(cosY)) : 1; // Kanten-Frame ueberspringen
  const spinAngle = Number.isFinite(p?.spinAngleDeg)
    ? Math.max(ATTACK_SPEC.spinDownDiagonalDeg,
        Math.min(ATTACK_SPEC.spinVerticalDeg, p.spinAngleDeg))
    : (side ? ATTACK_SPEC.spinHorizontalDeg
        : ATTACK_SPEC.spinVerticalDeg);
  const spinSide = p?.spinSide || (side ? (p?.face || 1) : 0);
  const zDeg = visualActive
    ? (spinSide ? -spinSide * spinAngle : 180) *
      (inRecovery ? 1 - recEase : 1) : 0;
  const z = zDeg * Math.PI / 180;
  const _mb = modelBoxFor(p?.charId, 'idle'); // Koerpermasse vor Z-Rotation, Wirbel-Envelope waere quadratisch
  const modelW = _mb.w * Math.abs(scaleX);
  const modelH = _mb.h;
  const boundsW = Math.abs(modelW * Math.cos(z)) +
    Math.abs(modelH * Math.sin(z));
  const boundsH = Math.abs(modelW * Math.sin(z)) +
    Math.abs(modelH * Math.cos(z));
  // Rotationszentrum = Sprite-Mitte (Inhalt), nicht Physik-Mitte.
  const centerY = (p?.y ?? 0) + (p?.h ?? 96) - _mb.h / 2;
  return { active, visualActive, inRecovery, recoveryProgress,
    age, progress, rotation, centerY,
    rotations: ATTACK_SPEC.upWhirlRotations,
    damagePerRotation: ATTACK_SPEC.upWhirlDamage,
    zDeg, zAngle: z, yAngle, scaleX, depth: Math.sin(yAngle),
    // Bohrer-Spin (Leon online-164): keine Kugel, Arme
    // angelegt, Beine gestreckt, 180 Grad sofort.
    armsTucked: visualActive, legsExtended: visualActive,
    ballForm: false, instant180: active && spinAngle === 180,
    feetTowardFace: active,
    vortexAngle: z, vortexScaleX: scaleX,
    bounds: { w: boundsW, h: boundsH },
    straightAfter: !active, horizontal: active && spinAngle === 90,
    vertical: active && spinAngle === 180,
    diagonal: active && spinAngle === 145,
    diagonalDown: active &&
      spinAngle === ATTACK_SPEC.spinDownDiagonalDeg,
    belowHorizontal: active &&
      spinAngle < ATTACK_SPEC.spinHorizontalDeg,
    spinAngleDeg: active ? spinAngle : 0, spinSide,
    kind: side ? 'sidewhirl' : 'upwhirl' };
}

// Seiten-Quick (Leon 23:07): kurzer, sehr schneller
// Ueberkopfhieb mit der Waffe - ausholen ueber dem Kopf,
// dann knapp vor dem Character nach unten. Stehend (ftilt)
// und laufend als Fast Attack (dash), gleiche Waffe/Hitbox.
export function sideChopPose(p) {
  const kind = p?.attackKind;
  const cfg = FIGHT.attacks[kind] || FIGHT.attacks.ftilt;
  const age = (kind === 'ftilt' || kind === 'dash') && p.attackT > 0
    ? cfg.time - p.attackT : -1;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  let phase = 'idle', angleDeg = 30, progress = 0;
  if (age >= 0 && age < cfg.windup) {
    phase = 'windup'; progress = clamp01(age / cfg.windup);
    angleDeg = 30 - 105 * (1 - Math.pow(1 - progress, 2));
  } else if (age >= cfg.windup && age < cfg.windup + cfg.active) {
    phase = 'active';
    progress = clamp01((age - cfg.windup) / cfg.active);
    angleDeg = -75 + 200 * Math.pow(progress, 1.35); // ueber Kopf -> unten vorne
  } else if (age >= cfg.windup + cfg.active && age < cfg.time) {
    phase = 'recover';
    progress = clamp01((age - cfg.windup - cfg.active) /
      Math.max(0.001, cfg.time - cfg.windup - cfg.active));
    angleDeg = 125 - 95 * progress;
  }
  const a = angleDeg * Math.PI / 180, f = p?.face || 1;
  const sh = p ? shoulderPoint(p) : { x:0, y:0 };
  const tip = { x: sh.x + f * Math.sin(a) * ATTACK_SPEC.sideChopReach,
    y: sh.y - Math.cos(a) * ATTACK_SPEC.sideChopReach };
  const elbow = { x: sh.x + (tip.x - sh.x) * 0.52,
    y: sh.y + (tip.y - sh.y) * 0.52 };
  return { active: age >= 0, phase, progress, angleDeg,
    overhead: Math.abs(angleDeg) <= 20,
    shoulder: sh, elbow, tip, reach: ATTACK_SPEC.sideChopReach };
}
// Neutral-Quick (Leon 23:07): zwei Tritte wie vorher, aber
// Character dreht sich komplett mit Paper-Animation einmal
// vorwaerts und weiter zurueck in Ausgangsposition. Zwei
// kurze Pausen, wenn genau ausgerichtet (Tritt 1 + Tritt 2).
// Beine NICHT gestreckt (normale Laenge); Reichweite 1,5
// Beinlaengen durch blaue Energieflammen aus der Schuhsohle,
// bei genauer Ausrichtung wenige Frames bis 2 Beinlaengen -
// bei beiden Tritten. Hinteres Bein angewinkelt, immer nur
// halbe Reichweite (0,75, Peak 1). Hinten = wohin der
// Character gerade nicht schaut (dreht mit der Paper-Drehung).
// online-199 Neutral Quick 2,5x schneller (Leon):
// alle Phasen 1/2,5, Schaden/Knockback unveraendert.
export const NEUTRAL_KICK_SPEC = Object.freeze({
  pause1: [0, 0.056], rotate1: [0.056, 0.144],
  pause2: [0.144, 0.20], rotate2: [0.20, 0.288],
  peakFrames: 0.032, speedFactor: 2.5 });
export function neutralKickPose(p) {
  const cfg = FIGHT.attacks.jab;
  const age = p?.attackKind === 'jab' && p.attackT > 0
    ? cfg.time - p.attackT : -1;
  const S = NEUTRAL_KICK_SPEC, f = p?.face || 1;
  const hip = p ? hipPoint(p) : { x:0, y:0 };
  let phase = 'idle', kick = 0, aligned = false, rot = 0; // rot 0..1 = volle Drehung
  if (age >= 0 && age < S.pause1[1]) { phase='pause1'; kick=1; aligned=true; rot=0; }
  else if (age >= S.rotate1[0] && age < S.rotate1[1]) {
    phase='rotate1'; kick=1;
    rot = 0.5 * (age - S.rotate1[0]) / (S.rotate1[1] - S.rotate1[0]); }
  else if (age >= S.pause2[0] && age < S.pause2[1]) {
    phase='pause2'; kick=2; aligned=true; rot=0.5; }
  else if (age >= S.rotate2[0] && age < S.rotate2[1]) {
    phase='rotate2'; kick=2;
    rot = 0.5 + 0.5 * (age - S.rotate2[0]) / (S.rotate2[1] - S.rotate2[0]); }
  else if (age >= S.rotate2[1] && age < cfg.time) {
    phase='recover'; kick=2; rot=1; }
  // Paper-Y-Drehung vorwaerts: cos laeuft 1 -> -1 -> 1,
  // Kanten-Frame uebersprungen (nie unsichtbar, Leon).
  const rawCos = Math.cos(rot * Math.PI * 2);
  const cosY = Math.abs(rawCos) < PAPER_TURN_SPEC.minScale
    ? Math.sign(rawCos || 1) * PAPER_TURN_SPEC.minScale : rawCos;
  const depth = Math.sin(rot * Math.PI * 2);
  // Peak: wenige Frames nach Ausrichtungs-Beginn Flammen bis 2.
  const peakAge = kick === 1 ? age : age - S.pause2[0];
  const peak = aligned && peakAge >= 0.008 &&
    peakAge <= 0.008 + S.peakFrames;
  const frontFactor = peak ? ATTACK_SPEC.neutralKickPeak
    : ATTACK_SPEC.neutralKickReach;
  const rearFactor = frontFactor * ATTACK_SPEC.neutralRearFactor;
  const frontDir = f * Math.sign(cosY || 1); // aktuelle Blickrichtung
  const frontReach = frontFactor * LEG_LENGTH;
  const rearReach = rearFactor * LEG_LENGTH;
  const proj = Math.abs(cosY); // Hitbox folgt Modellprojektion
  const frontFoot = { x: hip.x + f * cosY * LEG_LENGTH, y: hip.y - 4 };
  const frontFlameTip = { x: hip.x + f * cosY * frontReach, y: hip.y - 4 };
  // Hinteres Bein angewinkelt: Knie hinten-unten, Fuss
  // eingeklappt; Flamme aus Sohle bis halbe Reichweite.
  const rearFoot = { x: hip.x - f * cosY * LEG_LENGTH * 0.45,
    y: hip.y + LEG_LENGTH * 0.42 };
  const rearKnee = { x: hip.x - f * cosY * LEG_LENGTH * 0.55,
    y: hip.y + LEG_LENGTH * 0.18 };
  const rearFlameTip = { x: hip.x - f * cosY * rearReach,
    y: hip.y + LEG_LENGTH * 0.30 };
  return { active: age >= 0 && age < cfg.active, age, phase, kick,
    aligned, peak, rot, cosY, scaleX: cosY, depth,
    frontDir, rearDir: -frontDir,
    legLength: LEG_LENGTH, // Bein normal, nicht gestreckt
    frontFactor, rearFactor, frontReach, rearReach,
    hip, frontFoot, frontFlameTip, rearFoot, rearKnee, rearFlameTip,
    frontKnee: { x: hip.x + f * cosY * LEG_LENGTH * 0.55, y: hip.y - 2 } };
}
// Neutral BODEN Uppercut (Leon Korrektur): Faust/Waffe
// holt unten-hinten aus und boxt diagonal hoch-vorne;
// Hitbox = exakt Schulter->Faust/Waffenspitze.
export const UPPERCUT_SPEC = Object.freeze({
  knockX: 210, knockY: -340, // diagonal ~1 Characterlaenge
  shieldDamage: 10 });
export function uppercutPose(p) {
  const cfg = FIGHT.attacks.uppercut;
  const age = p?.attackKind === 'uppercut' && p.attackT > 0
    ? cfg.time - p.attackT : -1;
  const f = p?.face || 1, s = p ? shoulderPoint(p) : {x:0,y:0};
  let phase = 'idle', t = 0;
  if (age >= 0 && age < cfg.windup) {
    phase = 'windup'; t = age / cfg.windup; }
  else if (age >= cfg.windup && age < cfg.windup + cfg.active) {
    phase = 'active';
    t = (age - cfg.windup) / cfg.active; }
  else if (age >= cfg.windup + cfg.active && age < cfg.time) {
    phase = 'recover';
    t = (age - cfg.windup - cfg.active) /
      Math.max(0.01, cfg.time - cfg.windup - cfg.active); }
  // Winkel: unten-hinten (130 Grad) -> diagonal hoch-vorne
  // (-50 Grad), in Recovery zurueck zur Guard.
  const ease = t * t * (3 - 2 * t);
  const ang = phase === 'windup' ? 95 + 35 * ease
    : phase === 'active' ? 130 - 180 * ease
    : phase === 'recover' ? -50 + 95 * ease : 45;
  const rad = ang * Math.PI / 180;
  const reach = ARM_LENGTH + 24; // Faust/Waffe
  const tip = { x: s.x + f * Math.cos(rad) * reach,
    y: s.y + Math.sin(rad) * reach };
  const elbow = { x: s.x + (tip.x - s.x) * 0.5,
    y: s.y + (tip.y - s.y) * 0.5 + 8 };
  return { active: phase === 'active', age, phase,
    progress: t, angleDeg: ang, shoulder: s, elbow, tip,
    diagonal: phase === 'active' && ang < 0 && ang > -90 };
}
// Hitboxen = exakt das sichtbare Glied in seiner aktuellen
// Ausstreckung: Seite Arm waagerecht, oben Arm senkrecht,
// unten Bein waagerecht nach links UND rechts (Wirbeltritt).
// Was man sieht, ist das, was trifft – kein Treffer ueber dem
// Bein, der Kopf des Wirbelnden bleibt fuer einen Stomp offen.
export function attackHitboxes(p) {
  if (p.attackKind === 'screw') {
    // Hoehepunkt = Angriffsende (Leon): ab dem Apex keine
    // Hitbox mehr, der fallende Ball macht keinen Schaden.
    if (p.footballApex || p.vy >= 0) return [];
    // Nur die Hitbox des Balls (Leon): ca. 1/3 Character gross,
    // kein Bein/Arm/Energie-Ring trifft daneben. Hitbox-Radius
    // 24 > sichtbarer Ball 20: trifft minimal vor Beruehrung.
    const r = ATTACK_SPEC.footballHitR;
    return [{ x: p.x + p.w/2 - r, y: p.y + p.h/2 - r, w: r*2, h: r*2,
      dir: p.face, tipX: p.x + p.w/2 + p.face*r, tipY: p.y + p.h/2 }];
  }
  const ext = ['jab','uppercut','ftilt','dash'].includes(p.attackKind) &&
      attackIsActive(p) ? 1
    : Math.max(0, Math.min(1, attackExtension(p)));
  if (ext <= 0) return [];
  const s = shoulderPoint(p), hip = hipPoint(p), f = p.face;
  // online-136: Waffen-Spitze nicht vor sichtbarem Sprite
  const tipCap = ['ftilt','dash','upswing','jab2','jab3','uppercut']
    .includes(p.attackKind)
    ? modelBoxFor(p.charId, animStateFor(p)).w/2+2 : Infinity;
  const seg = (x1,y1,x2,y2,r,dir=f) => {
    const cx0=p.x+p.w/2;
    x2=Math.max(cx0-tipCap,Math.min(cx0+tipCap,x2));
    return ({
    x: Math.min(x1,x2)-r, y: Math.min(y1,y2)-r,
    w: Math.abs(x2-x1)+r*2, h: Math.abs(y2-y1)+r*2,
    dir, tipX:x2, tipY:y2, shoulderX:s.x, shoulderY:s.y, hipX:hip.x, hipY:hip.y }); };
  const armReach = ARM_LENGTH * ext, legReach = LEG_LENGTH * ext;
  switch (p.attackKind) {
    case 'upswing': { // Hitbox = sichtbare Waffe Schulter->Muendung
      const pose = upSwingPose(p);
      return [seg(pose.shoulder.x, pose.shoulder.y,
        pose.tip.x, pose.tip.y, 10)];
    }
    case 'upwhirl': case 'sidewhirl': { // Hitbox = gedrehtes Modell (145°/horizontal + Y)
      const vis = upWhirlVisual(p);
      if (!vis.active) return [];
      const cx = p.x + p.w / 2, cy = vis.centerY;
      return [{ x: cx - vis.bounds.w / 2, y: cy - vis.bounds.h / 2,
        w: vis.bounds.w, h: vis.bounds.h, dir: f,
        tipX: cx + f * vis.bounds.w / 2, tipY: cy,
        shoulderX: s.x, shoulderY: s.y }];
    }
    case 'slide': { // Hitbox = sichtbare liegende Slide-Form/Beine
      const pose = slidePose(p);
      return [{ ...pose.box, dir: f, tipX: pose.extFoot.x,
        tipY: pose.extFoot.y, hipX: pose.hip.x, hipY: pose.hip.y }];
    }
    case 'dair': { // Spike-Tritt: beide Beine exakt nach unten
      const pose = dairPose(p);
      const reach = LEG_LENGTH * Math.max(ext, pose.extension);
      return [seg(hip.x, hip.y, hip.x + f*7*reach/LEG_LENGTH,
        hip.y + reach, 11)];
    }
    case 'ftilt': case 'dash': { // Ueberkopfhieb: Hitbox = Waffe
      const pose = sideChopPose(p);
      return [seg(pose.shoulder.x, pose.shoulder.y,
        pose.tip.x, pose.tip.y, 10)];
    }
    case 'uppercut': { // Hitbox = Faust/Waffe Schulter->Spitze
      const pose = uppercutPose(p);
      if (!pose.active) return [];
      return [seg(pose.shoulder.x, pose.shoulder.y,
        pose.tip.x, pose.tip.y, 10)];
    }
    case 'jab': { // Neutral Luft: Bein + Sohlenflamme = Hitbox
      const pose = neutralKickPose(p);
      if (!pose.active) return [];
      return [
        seg(pose.hip.x, pose.hip.y, pose.frontFlameTip.x,
          pose.frontFlameTip.y, 9, pose.frontDir),
        seg(pose.hip.x, pose.hip.y, pose.rearFlameTip.x,
          pose.rearFlameTip.y, 8, pose.rearDir)];
    }
    case 'grab': { // Greifstrahl/Klaue: sichtbare Laenge = Hitbox
      const reach = grabReach(p) * ext *
        ((p.spriteLassoMode || p.enemyLassoMode || p.edgeLassoMode) ? SPRITE_LASSO_SPEC.reachFactor : 1);
      return [{ x: f > 0 ? s.x : s.x - reach, y: s.y - 16,
        w: reach, h: 40, dir: f, tipX: s.x + f * reach,
        shoulderX: s.x, shoulderY: s.y }];
    }
    case 'charge': case 'missile': // Kanone vorgestreckt, Projektil ist die Hitbox
    case 'bomb': // Bombe faellt an den Fuessen, Explosion ist die Hitbox
      return [];
    case 'jab2': // zweiter Jab schwingt leicht hoch
      return [seg(s.x, s.y, s.x + f*armReach, s.y - 14*ext, DUMMY.fistR)];
    case 'jab3': // Finisher mit Kanonenstoss
      return [seg(s.x, s.y, s.x + f*(armReach+10*ext), s.y - 4, DUMMY.fistR+2)];
    default: // Kanonenarm waagerecht, Spitze exakt Armlaenge
      return [{ x: f > 0 ? s.x : s.x - armReach, y: s.y - DUMMY.fistR,
        w: armReach, h: DUMMY.fistR * 2, dir: f,
        tipX: s.x + f * armReach, shoulderX: s.x, shoulderY: s.y }];
  }
}

// Standard-Bloecke (alle Cube). # solid, = Plattform, ? Item, B broeckelig.
// Zwei Cube-Waende (Spalten 17 und 29) zum Wall-Slide/Wall-Jump-Testen.
// Trainings-Arena = Standard ohne Map-Wahl (Tests/Movement-Gefuehl);
// im Spiel laedt start() die gewaehlte 1.0-Map (src/maps.js).
export const ARENA_MAP = [
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '.............=====...........=====......',
  '........................................',
  '.......?....................?...........',
  '.....=====......L=========.....=====....',
  '................L#...........#..........',
  '====............L#...........#......====',
  '................L#....B......#..........',
  '..........=====.L#......=====#..........',
  '................L#...........#..........',
  '................L#...........#..........',
  '########################################',
];
const ARENA = { id:'arena', name:'Trainings-Arena', width:40,
  theme:{ skyTop:'#20262e', skyBottom:'#2b3542', ground:'#9aa3ad',
    groundDark:'#7d8791', top:'#cbd5e1', topLight:'#f8fafc',
    hill:'#334155', hillDark:'#1e293b', accent:'#f97316',
    accent2:'#67e8f9', deco:'arena', sun:'#facc15', dark:true },
  grid:ARENA_MAP,
  coins:[[3,12],[4,12],[5,12],[18,6],[19,6],[20,6],[31,12],[32,12],[33,12],[10,8],[29,8],[20,3]],
  sprites:[[20,5],[8,8],[31,8],[14,3],[26,3],[5,12],[34,12]],
  spawns:[5,34], hazards:[], ladders:[{x:16,top:7,bottom:14,topDir:1,botDir:0}] };
export let MAP = ARENA_MAP;
export let activeMap = ARENA;
export function setActiveMap(mapOrName) {
  if (mapOrName && typeof mapOrName === 'object' &&
      mapOrName === activeMap && MAP === activeMap.grid) return activeMap;
  activeMap = !mapOrName || mapOrName === 'arena' ? ARENA
    : typeof mapOrName === 'object' ? mapOrName : mapByName(mapOrName);
  MAP = activeMap.grid;
  WORLD.w = activeMap.width * UNIT;
  WORLD.h = MAP.length * UNIT;
  return activeMap;
}
// Random Map (Leon 2026-12-29): Auswahl ist ein eigener
// Eintrag; jede Runde kommt eine andere Map, bis das Match
// vorbei ist. Deterministisch aus Host-/Match-Seed + Runde,
// damit Online-Lockstep und Bots exakt dieselbe Folge sehen.
export const RANDOM_MAP_NAME = '🎲 Random Map';
export const isRandomMapChoice = v =>
  v === RANDOM_MAP_NAME || v === 'Random Map' || v === 'random';
export function randomMapForRound(seed = 1, round = 1, excludeId = null) {
  const pool = MAPS.filter(m => m.id !== excludeId);
  let h = (Math.floor(Math.abs(Number(seed) || 1)) >>> 0) || 1;
  h ^= Math.imul(Math.max(1, Math.floor(round) || 1), 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return pool[(h >>> 0) % pool.length];
}
function coinsForMap(map, coinCount) {
  let coinTiles = [...(map.coins || [])];
  if (coinCount <= 0) coinTiles = [];
  else if (coinTiles.length > coinCount) {
    coinTiles = Array.from({ length: coinCount }, (_, i) =>
      coinTiles[Math.floor(i * coinTiles.length / coinCount)]);
  } else {
    const seen = new Set(coinTiles.map(([x,y]) => x + ',' + y));
    const spriteCells = new Set((map.sprites || [])
      .map(([x,y]) => x + ',' + y));
    for (let i = 0; coinTiles.length < coinCount && i < map.width * 3; i++) {
      const x = (2 + i * 5) % map.width;
      const y = Math.max(1, Math.floor(surfaceYAtTile(x) / UNIT) - 1);
      // Nur freie Map-Zelle (Audit Maps/Sound): blockAt allein
      // liess Muenzen im Boden/Todesloch zu (Loch-Zelle ist im
      // Grid '#', blockAt meldet dort null), ausserdem keine
      // Muenze auf Sprite-Spot oder direkt am Spawn.
      if (!seen.has(x + ',' + y) && map.grid?.[y]?.[x] === '.' &&
          !spriteCells.has(x + ',' + y) &&
          !(y >= 25 && (map.spawns || []).includes(x))) {
        seen.add(x + ',' + y); coinTiles.push([x, y]);
      }
    }
  }
  return coinTiles.map(([tx, ty]) => ({ tx, ty,
    x: tx * UNIT + UNIT / 2, y: ty * UNIT + UNIT / 2,
    r: 15, taken: false, respawnT: 0 }));
}
export const BLOCK_TYPES = Object.freeze({
  '#': { name: 'Cube', solid: true, color: '#9aa3ad' },
  '=': { name: 'Cube-Plattform', solid: true, oneWay: true, color: '#7d8791' },
  '?': { name: 'Schatztruhe', solid: true, color: '#c9a227' },
  B: { name: 'Cube (bröckelig)', solid: true, color: '#a9714b' },
  P: { name: 'Portal-Sockel', solid: true, color: '#22b84f' },
  H: { name: 'Grubenboden', solid: true, color: '#7c2d12' },
});

// Zerbrochene Bloecke (Leon): Kopfstoss von unten oder
// Stampfattacke von oben zerbricht jeden Block ohne Item
// (nicht Item-Box, nicht Plattform, nicht Boden ganz unten).
// Nach 8 s erscheint er wieder, aber nie, solange jemand
// darin steht. Pound fliegt beim Brechen einfach hindurch.
export const BLOCK_BREAK_SPEC = Object.freeze({
  respawn: 8,
  // Leon 2026-12-29 20:30: Dieselben Bloecke, die per
  // Gegenspringen/Pound brechen, gehen auch mit genau
  // 2 Angriffen kaputt (1. Treffer = Riss, 2. = Bruch).
  attackHits: 2,
});
const EMPTY_BROKEN = new Set();
let activeBroken = EMPTY_BROKEN;
export function syncBrokenBlocks(state) {
  // Map.has == Set.has: kein Kopieren pro Kollision (online-101).
  activeBroken = state?.brokenBlocks || EMPTY_BROKEN;
  return activeBroken;
}
export function isBreakableBlock(b) {
  return !!b && (b.deathCover ||
    (['#','B','P'].includes(b.ch) && b.ty < MAP.length - 2));
}
// Todesloecher (Leon 2026-12-29 15:30): JEDE Map hat Loecher
// im Boden, durch die man in den Tod faellt (Leben weg,
// Respawn am Spawn). Manche sind mit broeckeligen Bloecken
// versperrt, die man per Stampfattacke zerstampfen kann -
// dann ist das Loch offen, bis die Abdeckung nach 8 s wieder
// erscheint (nie, solange jemand darin steht). Bestehende
// Gruben (Luecke + Grubenboden H) werden offene Todesloecher,
// dazu kommen deterministisch weitere offene und genau 2
// versperrte Loecher je Map (Online-Lockstep: beide Seiten
// rechnen dieselben Loecher aus der Map, kein Zufall).
// Trainings-Arena bleibt lochfrei (Movement-Testen).
export const DEATH_HOLE_SPEC = Object.freeze({
  width: 3, minOpen: 2, covered: 2, coverRespawn: 8,
  // Leon 16:39: Tod erst, wenn der Character ganz unten
  // durchgefallen und am unteren Bildschirmrand nicht mehr
  // zu sehen ist. Die Oberkante muss dafuer 2 Tiles unter der
  // Map-Unterkante liegen; die Kamera bleibt dabei normal
  // auf der untersten Hoehe stehen (cameraYForPlayer).
  deathBelowMap: 2 * UNIT,
});
export const deathHoleDeathY = hole =>
  hole.top + 2 * UNIT + DEATH_HOLE_SPEC.deathBelowMap;
const deathHoleCache = new Map();
export function deathHolesForMap(map, avoidPortals = true, portalPairCount = 0) {
  if (!map?.grid?.length || map.id === 'arena' || map.floorOff) return [];
  const portalCount = clampPortalPairCount(portalPairCount);
  const cacheKey = `${map.id}:${portalCount}`;
  if (avoidPortals && deathHoleCache.has(cacheKey))
    return deathHoleCache.get(cacheKey);
  const grid = map.grid, W = map.width, gy = grid.length - 2;
  const chAt = (tx, ty) => ty < 0 || ty >= grid.length ? '.'
    : grid[ty][((tx % W) + W) % W];
  const holes = [];
  // Bestehende Gruben: Luecke in der Bodenreihe, H darunter.
  for (let tx = 0; tx < W; tx++) {
    if (chAt(tx, gy) !== '.' || chAt(tx, gy + 1) !== 'H') continue;
    let w = 0;
    while (tx + w < W && chAt(tx + w, gy) === '.' &&
        chAt(tx + w, gy + 1) === 'H') w++;
    holes.push({ tx, ty: gy, width: w, covered: false });
    tx += w - 1;
  }
  const spawns = map.spawns || [];
  // Grube direkt am Spawn wird versperrt statt offen, damit
  // niemand beim Respawn sofort ins Todesloch laeuft.
  for (const h of holes)
    if (spawns.some(sp => Math.abs(h.tx + h.width / 2 - sp) < 5))
      h.covered = true;
  const portalTx = avoidPortals ? portalPairsForMap(map, portalCount)
    .flatMap(q => [q.a, q.b]).filter(q => q.orient === 'floor')
    .map(q => Math.floor(q.x / UNIT)) : [];
  const ladderTx = (map.ladders || [])
    .filter(l => (l.bottom ?? 0) >= gy - 2).map(l => l.x);
  // Freiraum ueber dem Loch: reinspringen, drueberspringen
  // und Abdeckung von oben zerstampfen muss gehen.
  const clearAbove = (tx, loose = false) => [0, 1, 2].every(i =>
    ['.', 'L'].includes(chAt(tx + i, gy - 1)) &&
    (loose || (['.', 'L'].includes(chAt(tx + i, gy - 2)) &&
      ['.', 'L'].includes(chAt(tx + i, gy - 3)))));
  const valid = (tx, loose = false, covered = false) =>
    tx >= 2 && tx + DEATH_HOLE_SPEC.width <= W - 2 &&
    [0, 1, 2].every(i => chAt(tx + i, gy) === '#' &&
      chAt(tx + i, gy + 1) === '#') && clearAbove(tx, loose) &&
    !spawns.some(sp => Math.abs(tx + 1 - sp) < (loose ? 4 : 5)) &&
    !portalTx.some(px => Math.abs(tx + 1 - px) < (loose ? 2 : 3)) &&
    (covered || !ladderTx.some(lx => tx <= lx && lx <= tx + 2)) &&
    !holes.some(h => tx < h.tx + h.width + (loose ? 2 : 3) &&
      h.tx < tx + (loose ? 5 : 6));
  const addAt = (frac, covered, loose = false) => {
    const target = Math.round(frac * W);
    for (let d = 0; d < W; d++) {
      for (const tx of [target + d, target - d]) {
        if (valid(tx, loose, covered)) {
          holes.push({ tx, ty: gy, width: DEATH_HOLE_SPEC.width,
            covered });
          return true;
        }
      }
    }
    return false;
  };
  // Offene Loecher auf mindestens 2 auffuellen, dann genau
  // 2 versperrte dazu (Leon: manche versperrt).
  const openFracs = [0.30, 0.62, 0.82, 0.14];
  let fi = 0;
  while (holes.filter(h => !h.covered).length <
      DEATH_HOLE_SPEC.minOpen && fi < openFracs.length)
    addAt(openFracs[fi++], false);
  for (const frac of [0.30, 0.62, 0.82, 0.14, 0.46, 0.74]) {
    if (holes.filter(h => !h.covered).length >=
        DEATH_HOLE_SPEC.minOpen) break;
    addAt(frac, false, true);
  }
  for (const frac of [0.46, 0.74, 0.20, 0.90]) {
    if (holes.filter(h => h.covered).length >=
        DEATH_HOLE_SPEC.covered) break;
    addAt(frac, true);
  }
  // Enge Maps: zweites versperrtes Loch mit lockereren
  // Abstaenden, damit wirklich jede Map manche versperrt hat.
  for (const frac of [0.55, 0.25, 0.85, 0.10]) {
    if (holes.filter(h => h.covered).length >=
        DEATH_HOLE_SPEC.covered) break;
    addAt(frac, true, true);
  }
  // Letzter Fallback (z. B. Vulkan, kurze Bodenstuecke):
  // eine bestehende offene Grube wird versperrt, solange
  // mindestens 2 offene Loecher bleiben.
  while (holes.filter(h => h.covered).length <
        DEATH_HOLE_SPEC.covered &&
      holes.filter(h => !h.covered).length >
        DEATH_HOLE_SPEC.minOpen) {
    const cand = holes.filter(h => !h.covered)
      .sort((a, b) => b.width - a.width)[0];
    if (!cand) break;
    cand.covered = true;
  }
  holes.sort((a, b) => a.tx - b.tx);
  for (const h of holes) {
    h.x = h.tx * UNIT; h.w = h.width * UNIT;
    h.top = gy * UNIT; h.cx = h.x + h.w / 2;
  }
  if (avoidPortals) deathHoleCache.set(cacheKey, holes);
  return holes;
}
export function deathHoleAtTile(map, tx, ty) {
  const gy = (map?.grid?.length || 0) - 2;
  if (ty !== gy && ty !== gy + 1) return null;
  const W = map.width, x = ((tx % W) + W) % W;
  return deathHolesForMap(map)
    .find(h => x >= h.tx && x < h.tx + h.width) || null;
}
export function deathHoleOpen(state, hole) {
  if (!hole.covered) return true;
  // Versperrt = offen, sobald eine Abdeckungs-Kachel fehlt.
  for (let i = 0; i < hole.width; i++)
    if (state?.brokenBlocks?.has(`${hole.tx + i},${hole.ty}`))
      return true;
  return false;
}
export function deathHoleForPlayer(state, p, openOnly = true) {
  if (!state || !p) return null;
  const holes = state.deathHoles ||
    deathHolesForMap(state.map || activeMap);
  return holes.find(h => (!openOnly || deathHoleOpen(state, h)) &&
    Math.abs(loopDelta(h.cx, p.x + p.w / 2)) < h.w / 2) || null;
}
export function blockHitCount(state, tx, ty) {
  const v = state?.blockHits instanceof Map
    ? state.blockHits.get(`${tx},${ty}`)
    : state?.blockHits?.[`${tx},${ty}`];
  return typeof v === 'object' && v ? (v.hits || 0) : (v || 0);
}
export function breakBlock(state, b, by = null) {
  if (!state || !isBreakableBlock(b)) return false;
  if (!state.brokenBlocks) state.brokenBlocks = new Map();
  const key = `${b.tx},${b.ty}`;
  if (state.brokenBlocks.has(key)) return false;
  state.blockHits?.delete?.(key); // Riss ist mit dem Bruch erledigt
  state.brokenBlocks.set(key, BLOCK_BREAK_SPEC.respawn);
  syncBrokenBlocks(state);
  state.blockBreakCount = (state.blockBreakCount || 0) + 1;
  // Material je Map-Thema fuer Partikel + Zerstörungs-Sound.
  state.blockBreakKind = fragileBlockKind(activeMap.theme);
  state.blockBreakDeathCover = !!b.deathCover;
  if (!state.blockBreakFx) state.blockBreakFx = [];
  state.blockBreakFx.push({ x: b.tx * UNIT + UNIT / 2,
    y: b.ty * UNIT + UNIT / 2, t: 0.75, ch: b.ch,
    kind: state.blockBreakKind, deathCover: !!b.deathCover,
    seed: (b.tx * 37 + b.ty * 17) % 97 });
  state.message = `${by?.name || ''} Block zerbrochen!`.trim();
  return true;
}
// Angriff auf zerbrechlichen Block (Leon 20:30): jeder
// echte Angriff (Nahkampf, Projektil, Explosion) zaehlt
// genau 1 Treffer pro Angriffs-Instanz und Block - nie
// pro Frame. 1. Treffer reisst sichtbar an (Riss + Knack-
// Sound), 2. Treffer bricht ihn wie Kopfstoss/Pound.
// Truhen (?), Plattformen (=), Boden/H und Portal-Sockel
// ausserhalb der breakable-Regel bleiben aussen vor.
export function hitBlockWithAttack(state, b, by = null, sourceId = null) {
  if (!state || !isBreakableBlock(b)) return false;
  if (!state.blockHits) state.blockHits = new Map();
  if (!(state.blockHits instanceof Map))
    state.blockHits = new Map(Object.entries(state.blockHits));
  const key = `${b.tx},${b.ty}`;
  if (state.brokenBlocks?.has(key)) return false;
  const prev = state.blockHits.get(key);
  const prevHits = typeof prev === 'object' && prev ? (prev.hits || 0) : (prev || 0);
  const prevSource = typeof prev === 'object' && prev ? prev.source : null;
  if (sourceId != null && prevSource === sourceId) return false;
  const hits = prevHits + 1;
  if (hits >= BLOCK_BREAK_SPEC.attackHits) {
    state.blockHits.delete(key);
    // Loch-Abdeckung: Angriff oeffnet wie Pound das ganze
    // Loch, sobald eine Kachel den 2. Treffer bekommt.
    if (b.deathCover) {
      const hole = deathHoleAtTile(state.map || activeMap, b.tx, b.ty);
      if (hole) {
        for (let i = 0; i < hole.width; i++) {
          state.blockHits.delete(`${hole.tx + i},${hole.ty}`);
          breakBlock(state, { ch: 'B', tx: hole.tx + i,
            ty: hole.ty, deathCover: true }, by);
        }
        state.message = '⚠ Loch-Abdeckung zerschlagen – Todesloch offen!';
        return 'broken';
      }
    }
    return breakBlock(state, b, by) ? 'broken' : false;
  }
  state.blockHits.set(key, { hits, source: sourceId });
  state.blockCrackCount = (state.blockCrackCount || 0) + 1;
  state.blockCrackKind = fragileBlockKind(activeMap.theme);
  if (!state.blockCrackFx) state.blockCrackFx = [];
  state.blockCrackFx.push({ x: b.tx * UNIT + UNIT / 2,
    y: b.ty * UNIT + UNIT / 2, t: 0.45, kind: state.blockCrackKind,
    seed: (b.tx * 37 + b.ty * 17) % 97 });
  state.message = `${by?.name || ''} Block angerissen – noch 1 Treffer!`.trim();
  return 'cracked';
}
// Durchschlagender Ladeball (>30 %, Leon 22:00): zerstoert
// den zerstoerbaren Block sofort statt nur anzureissen.
// Eine Todesloch-Abdeckung ist ein Objekt: sie oeffnet
// komplett, wie beim zweiten Angriffs-Treffer.
export function breakBlockWithPiercingCharge(state, b, by = null) {
  if (!state || !isBreakableBlock(b)) return false;
  if (b.deathCover) {
    const hole = deathHoleAtTile(state.map || activeMap, b.tx, b.ty);
    if (hole) {
      let broke = false;
      for (let i = 0; i < hole.width; i++) {
        state.blockHits?.delete?.(`${hole.tx + i},${hole.ty}`);
        broke = breakBlock(state, { ch: 'B', tx: hole.tx + i,
          ty: hole.ty, deathCover: true }, by) || broke;
      }
      if (broke)
        state.message = '⚠ Loch-Abdeckung durchschlagen – Todesloch offen!';
      return broke ? 'broken' : false;
    }
  }
  return breakBlock(state, b, by) ? 'broken' : false;
}
// Alle zerbrechlichen Bloecke, die eine Angriffs-Hitbox
// beruehrt (Loop-Kopien auf die kanonische Kachel gefaltet).
export function breakableBlocksInBox(box) {
  const out = [], seen = new Set();
  const tx0 = Math.floor(box.x / UNIT), tx1 = Math.floor((box.x + box.w) / UNIT);
  const ty0 = Math.floor(box.y / UNIT), ty1 = Math.floor((box.y + box.h) / UNIT);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const b = blockAt(tx, ty);
    if (!b || !isBreakableBlock(b)) continue;
    const key = `${b.tx},${b.ty}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (overlap(box, { x: b.tx * UNIT, y: b.ty * UNIT, w: UNIT, h: UNIT }) ||
        overlap(box, { x: tx * UNIT, y: ty * UNIT, w: UNIT, h: UNIT }))
      out.push(b);
  }
  return out;
}
// Item-Block/Truhe per Angriff (Leon 2026-12-29 21:32):
// JEDER Angriff von JEDER Seite aktiviert sie genau einmal
// (Loot normal in die Hand des Angreifers), zerstoert sie
// aber nie. usedItems in hitItemCube ist die Einmal-Sperre,
// bis Sprite-Reset/Rundenstart die Truhe wieder schliesst.
export function itemBlocksInBox(box) {
  const out = [], seen = new Set();
  const tx0 = Math.floor(box.x / UNIT), tx1 = Math.floor((box.x + box.w) / UNIT);
  const ty0 = Math.floor(box.y / UNIT), ty1 = Math.floor((box.y + box.h) / UNIT);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const b = blockAt(tx, ty);
    if (!b || b.ch !== '?') continue;
    const key = `${b.tx},${b.ty}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (overlap(box, { x: b.tx * UNIT, y: b.ty * UNIT, w: UNIT, h: UNIT }) ||
        overlap(box, { x: tx * UNIT, y: ty * UNIT, w: UNIT, h: UNIT }))
      out.push(b);
  }
  return out;
}
export function activateItemBlockWithAttack(state, b, by = null) {
  if (!state || !by || b?.ch !== '?') return false;
  return hitItemCube(state, by, b);
}
export function activateItemBlocksInBox(state, box, by = null) {
  let count = 0;
  for (const b of itemBlocksInBox(box))
    if (activateItemBlockWithAttack(state, b, by)) count++;
  return count;
}
export function hitBlocksInBox(state, box, by = null, sourceId = null,
    opts = {}) {
  let result = false;
  // Truhe zuerst: Angriff aktiviert sie von jeder Seite,
  // auch wenn dieselbe Hitbox zugleich einen Block reisst.
  if (activateItemBlocksInBox(state, box, by)) result = 'item';
  if (opts.itemOnly) return result;
  for (const b of breakableBlocksInBox(box)) {
    const r = hitBlockWithAttack(state, b, by, sourceId);
    if (r === 'broken') result = 'broken';
    else if (r && !result) result = r;
  }
  // Dagegen schlagen (Leon online-99): Angriff trifft soliden
  // Block/Boden/Plattform -> Material-Knock, 1x pro Angriff.
  if (!result && by && sourceId != null &&
      state._blockHitSource !== sourceId) {
    const tx0 = Math.floor(box.x / UNIT),
      tx1 = Math.floor((box.x + box.w) / UNIT);
    const ty0 = Math.floor(box.y / UNIT),
      ty1 = Math.floor((box.y + box.h) / UNIT);
    outer: for (let ty = ty0; ty <= ty1; ty++)
      for (let tx = tx0; tx <= tx1; tx++) {
        const b = blockAt(tx, ty);
        if (b && b.solid && overlap(box,
            { x: tx * UNIT, y: ty * UNIT, w: UNIT, h: UNIT })) {
          state._blockHitSource = sourceId;
          state.blockHitCount = (state.blockHitCount || 0) + 1;
          state.blockHitKind = fragileBlockKind(activeMap.theme);
          result = 'solid';
          break outer;
        }
      }
  }
  return result;
}
export function updateBrokenBlocks(state, dt) {
  if (!state?.brokenBlocks) return;
  for (const [key, t] of [...state.brokenBlocks]) {
    const left = t - dt;
    if (left > 0) { state.brokenBlocks.set(key, left); continue; }
    const [tx, ty] = key.split(',').map(Number);
    const tile = { x: tx * UNIT, y: ty * UNIT, w: UNIT, h: UNIT };
    const occupied = (state.players || []).some(pl => !pl.out &&
      overlap(pl, tile)) ||
      (state.enemies || []).some(e => e.state !== 'dead' &&
        overlap(e, tile));
    if (occupied) state.brokenBlocks.set(key, 0.5); // warten
    else { state.brokenBlocks.delete(key);
      state.blockRespawnCount = (state.blockRespawnCount || 0) + 1;
      state.blockRespawnKind = fragileBlockKind(activeMap.theme); }
  }
  syncBrokenBlocks(state);
  if (state.blockBreakFx)
    state.blockBreakFx = state.blockBreakFx.filter(fx => (fx.t -= dt) > 0);
  if (state.blockCrackFx)
    state.blockCrackFx = state.blockCrackFx.filter(fx => (fx.t -= dt) > 0);
}
// Allokationsfreie Kachelprobe (online-104): gleiches Ergebnis
// wie blockAt, aber nur das Zeichen - fuer Hot-Loops.
export function tileCharAt(tx, ty) {
  const width = activeMap.width;
  const x = ((tx % width) + width) % width;
  if (ty < 0 || ty >= MAP.length) return null;
  if (ty >= MAP.length - 2) {
    const hole = deathHoleAtTile(activeMap, x, ty);
    if (hole) {
      if (!hole.covered || ty === hole.ty + 1) return null;
      if (activeBroken.size && activeBroken.has(`${x},${ty}`)) return null;
      return 'B';
    }
  }
  const ch = MAP[ty][x];
  if (ch === '.' || ch === LADDER_CHAR) return null;
  if (activeBroken.size && activeBroken.has(`${x},${ty}`)) return null;
  return ch;
}
export function blockAt(tx, ty) {
  const width = activeMap.width;
  const x = ((tx % width) + width) % width;
  const ch = tileCharAt(tx, ty);
  if (ch === null) return null;
  if (ty >= MAP.length - 2 && ch === 'B' &&
      deathHoleAtTile(activeMap, x, ty))
    return { ch: 'B', tx: x, ty, ...BLOCK_TYPES.B,
      deathCover: true, color: BLOCK_TYPES.B.color };
  const theme = activeMap.theme || {};
  const color = ch === '#' ? (ty > 0 && MAP[ty-1][x] === '#' ? theme.ground : theme.top)
    : ch === '=' ? theme.top : ch === 'P' ? theme.accent2
    : ch === 'H' ? theme.accent : BLOCK_TYPES[ch]?.color;
  return { ch, tx: x, ty, ...BLOCK_TYPES[ch], color: color || BLOCK_TYPES[ch]?.color };
}
// Oberflaeche (Pixel-Y) unter einer Spalte, fuer Spawns/Collectibles
export function surfaceYAtTile(tx) {
  for (let ty = 0; ty < MAP.length; ty++) {
    const b = blockAt(tx, ty);
    if (b && b.ch !== '=') return ty * UNIT;
  }
  return WORLD.h - UNIT;
}
// Erste Oberflaeche unter einer Position (Sprite-Drop oben auf
// Plattformen landet dort, nicht erst auf dem Boden).
export function floorYBelow(x, y) {
  const tx = Math.floor(x / UNIT);
  for (let ty = Math.max(0, Math.floor(y / UNIT)); ty < MAP.length; ty++) {
    const b = blockAt(tx, ty);
    if (b) return ty * UNIT;
  }
  return WORLD.h - UNIT;
}
// Leitern (Leon, wieder da): hoch/runter klettern mit
// Steuerung hoch/runter, Sprung = abspringen. Leiter-Spalte
// steht neben der Plattform, oben/unten sauber landen.
export const LADDER_SPEC = Object.freeze({ speed: 255, grabRange: 42, regrab: 0.35 });
export function laddersOf(state) {
  return state?.map?.ladders || activeMap.ladders || [];
}
export function ladderNear(state, p, mode) {
  const cx = p.x + p.w / 2, feet = p.y + p.h;
  for (const l of laddersOf(state)) {
    const lx = l.x * UNIT + UNIT / 2;
    if (Math.abs(loopDelta(lx, cx)) > LADDER_SPEC.grabRange) continue;
    const topY = l.top * UNIT, bottomY = l.bottom * UNIT;
    if (mode === 'up' && feet > topY + 8 && feet <= bottomY + 10)
      return l;
    if (mode === 'down' && p.grounded && Math.abs(feet - topY) < 10)
      return l;
    // Anhaengen nur per Leiter-Taste (Leon): Boden, Luft oder von
    // oben an der Leiter - hoch steuern allein haengt nie ein.
    if (mode === 'grab' && ((feet > topY + 8 && feet <= bottomY + 10) ||
        (p.grounded && Math.abs(feet - topY) < 10) ||
        (!p.grounded && p.y < bottomY && feet > topY + 8)))
      return l;
  }
  return null;
}
// Item-Boxen sind Mini-Anzeigen wie in 1.0: Das gezeigte Item
// (Power-Dose / Muenzen) wechselt sichtbar, Timing entscheidet.
export const ITEM_BOX_KINDS = Object.freeze(['dose','coin']);
export function itemBoxKind(state, tx = 0, ty = 0) {
  // ?-Block-Anzeige Tempo aus den Einstellungen (Leon):
  // Ruhig 4,5 / Normal 7 / Schnell 10, Normal = bisheriges Tempo.
  const rate = [4.5,7,10].includes(state?.rouletteRate)
    ? state.rouletteRate / 3.5 : 2;
  const phase = Math.floor(((state?.t || 0) * rate) + tx + ty) % ITEM_BOX_KINDS.length;
  return ITEM_BOX_KINDS[Math.abs(phase)];
}
export function itemAllowed(state, kind, playerId) {
  const rule = state?.itemRules?.[kind] || 'both';
  return rule === 'both' || rule === (playerId === 0 ? 'p1' : 'p2');
}
export const clampSetting = (v, lo, hi, fallback) =>
  Math.max(lo, Math.min(hi, Math.round(Number.isFinite(Number(v)) ? Number(v) : fallback)));
export const BOT_LEVEL_NAMES = Object.freeze([
  '', 'Anfänger', 'Leicht', 'Locker', 'Solide', 'Stark',
  'Sehr stark', 'Profi', 'Meister', 'Großmeister', 'Unbesiegbar']);
const BOT_PROFILE_CACHE = [];
export function botProfile(level = 7) {
  const l = clampSetting(level, 1, 10, 7);
  if (BOT_PROFILE_CACHE[l]) return BOT_PROFILE_CACHE[l];
  const u = (l - 1) / 9; // 0..1 Treppe
  const lerp = (a, b) => a + (b - a) * u;
  return BOT_PROFILE_CACHE[l] = Object.freeze({ level:l, name:BOT_LEVEL_NAMES[l],
    // Entscheidungs-Intervall + Reaktionszeit: Stufe 1 traege
    // und fehlerhaft, Stufe 10 am menschlichen Limit (keine
    // Cheats: gleicher Schaden/Tempo, nur bessere Eingaben).
    decision: 1.35 * Math.pow(0.030 / 1.35, u),
    reaction: Math.max(0.10, lerp(0.48, 0.10)),
    errorRate: 0.58 * Math.pow(0.002 / 0.58, u),
    aimError: lerp(110, 0),
    deadband: lerp(105, 4),
    prediction: lerp(0, 0.55),
    shieldUse: Math.min(1, 0.02 + 0.98 * Math.pow(u, 1.4)),
    attackUse: 0.12 + 0.88 * Math.pow(u, 1.5),
    // Zielwahl/Technik-Qualitaet (Training 2026-12-29): Sprite-
    // Rennen erkennen, Jab-Kombo zu Ende schlagen, Spacing und
    // Punish werden mit der Stufe zuverlaessiger, nicht schneller
    // als ein Mensch druecken kann.
    spriteSense: Math.pow(u, 1.3),
    comboUse: 0.10 + 0.90 * Math.pow(u, 1.6),
    punishUse: Math.pow(u, 1.5),
    // Decision-Making (Leon 2026-12-29, ML-Training als
    // Utility-Scoring): Sprite-Prioritaet, Gegner-von-Sprite
    // weg-denien, heisse Kombos verfolgen und Recovery-
    // Konterfenster lesen wachsen mit der Stufe.
    spritePriority: Math.pow(u, 1.15),
    denyUse: Math.pow(u, 1.35),
    comboChase: Math.pow(u, 1.25),
    counterRead: Math.pow(u, 1.2),
    // Techniken schalten stufenweise frei (Leon: alle
    // Mechaniken zunehmend nutzen).
    shield: l >= 2, sprint: l >= 3, grab: l >= 4, slide: l >= 4,
    charge: l >= 5, doubleJump: l >= 5, pound: l >= 6,
    missile: l >= 6, screw: l >= 6, roll: l >= 7, bomb: l >= 7,
    wallJump: l >= 7, triple: l >= 7, blockBreak: l >= 7,
    storeCharge: l >= 8, punish: l >= 8,
    football: l >= 9, poundFly: l >= 9,
    spotDodge: l >= 10,
    // Neue Moves (Leon online-87..99): Uppercut, Spin +
    // Ausrichtung, Stick-Attacks, Gegner-/Kanten-Lasso,
    // Respawn/Death-Zonen - stufenweise gelernt, legitim.
    uppercut: l >= 3, spin: l >= 4, spinSteer: l >= 5,
    cstick: l >= 6, enemyLasso: l >= 3, edgeLasso: l >= 5,
    respawnAware: l >= 2, comboChain: Math.pow(u, 1.1),
    // Nacht-Training online-100: Wand zum Ziel klettern,
    // Projektile in der Luft lesen, nicht in Grab-Reichweite
    // landen. Input-Intervall = Reaktionszeit, min. 0,10 s
    // (Leon: legitime Inputs, keine Frame-Perfect-Cheats).
    wallClimb: l >= 7, airDefense: l >= 7,
    landingDiscipline: l >= 8,
    inputInterval: Math.max(0.10, lerp(0.48, 0.10)),
    chargeSeconds: [0,0,0,0,0,0.55,0.9,1.4,2.0,2.25,2.4][l],
    pummelMax: l <= 4 ? 1 : l <= 7 ? 2 : 3,
  });
}
// Bot-Decision-Scoring (Leon 2026-12-29): Trainiert als
// Utility-Funktion statt starrer Regeln. Sprite sammeln
// schlaegt einen weiteren Hit, wenn der Gegner keine Sprites
// mehr hat (jeder Hit dropt ihm dann nichts mehr, die Sprite
// entscheidet). Nah an der Sprite wird der Gegner erst
// weggeschlagen (Deny), dann zur Sprite gerannt. Nur ein
// fast fertiger Gegner (Finisher) schlaegt eine ferne Sprite.
export function botDecisionScore({ level = 7, mySpriteDist = Infinity,
    foeSpriteDist = Infinity, foeSprites = 1, mySprites = 0,
    spritesToWin = 5, foePercent = 150, foeDist = Infinity } = {}) {
  const profile = botProfile(level);
  const hasSprite = Number.isFinite(mySpriteDist);
  let sprite = -Infinity, hit = 0;
  if (hasSprite) {
    sprite = 30 + profile.spritePriority * 55
      + Math.max(-60, Math.min(70, (foeSpriteDist - mySpriteDist) / 7))
      + Math.max(0, 46 - mySpriteDist / 11)
      + (foeSprites <= 0 ? 95 : 0)
      + (mySprites >= spritesToWin - 1 ? 55 : 0)
      - (foePercent <= 35 && mySpriteDist > 120 ? 130 : 0)
      - (foePercent <= 60 && level >= 9 && mySpriteDist > 240 ? 55 : 0);
  }
  hit = 42 + Math.max(0, 60 - foePercent / 2.5)
    + (foeDist < 150 ? 26 : foeDist < 340 ? 8 : -18)
    + (foeSprites > 0 ? 22 : 0); // Hit dropt dann eine Sprite
  const deny = hasSprite && level >= 4 && mySpriteDist < 470 &&
    foeSpriteDist < mySpriteDist + (level >= 10 ? 460 : 210) && foeDist < (level >= 10 ? 340 : 185) &&
    foePercent > 35;
  return { sprite, hit, deny,
    choice: sprite > hit ? 'sprite' : 'hit' };
}
// Konter-Plan (Leon): Nur angreifen, wenn Windup + Wegzeit +
// eigene Reaktionszeit (min. 0,10 s) sicher ins Recovery-
// Fenster des Gegners passen - dann ist der Hit garantiert
// (100 % Game Sense), sonst gar nicht erst druecken.
export function botCounterPlan({ level = 7, dist = Infinity,
    recovery = 0, reaction = 0.10 } = {}) {
  if (level < 5 || !(recovery > 0)) return null;
  const react = Math.max(0.10, reaction);
  if (dist <= 118 && recovery > react + FIGHT.attacks.uppercut.windup + 0.03)
    return 'uppercut';
  if (level >= 8 && dist <= 168 &&
      recovery > react + FIGHT.attacks.grab.windup + 0.05)
    return 'grab';
  const slideTravel = Math.max(0, dist - 78) / SLIDE_SPEC.speed;
  if (dist > 105 && dist < 335 &&
      recovery > react + FIGHT.attacks.slide.windup + slideTravel + 0.03)
    return 'slide';
  return null;
}
// Combo-Ketten (Leon: unglaublich gut, Kombos kassieren):
// Launch -> Verfolgung -> Finisher, nur legitime Inputs und
// Reaktionszeit. Stufe 10 kennt alle Ketten, niedrige nur
// einfache Fortsetzungen.
export function botComboPlan({ level = 7, lastKind = '',
    grounded = true, foeDx = 0, foeDy = 0, foePercent = 150,
    foeAir = false, foeShielding = false } = {}) {
  if (level < 4) return null;
  if (foeShielding && level >= 8 && Math.abs(foeDx) < 135) return 'grab';
  const launched = ['uppercut','upswing','slide','jab3','dash']
    .includes(lastKind);
  if (launched && foeAir && foeDy < -35)
    return level >= 7 ? 'jump-spin' : 'jump-quick';
  if (['upwhirl','sidewhirl'].includes(lastKind) && foeAir)
    return foePercent <= 70 && level >= 8 ? 'football'
      : foeDy > 45 && level >= 7 ? 'spike' : 'sidewhirl';
  if (lastKind === 'slide' && Math.abs(foeDx) < 130)
    return level >= 6 ? 'uppercut' : 'quick';
  if (lastKind === 'grab-throw' && foeAir && level >= 7)
    return foeDy < -30 ? 'jump-spin' : 'slide-chase';
  if (grounded && Math.abs(foeDx) < 82 && Math.abs(foeDy) < 70 &&
      level >= 5) return 'uppercut';
  return null;
}
// Infinite-Combo-Suche (Leon): Graph der legitimen Ketten.
// Jeder schadenmachende Zyklus senkt Prozent strikt (min.
// 3,5 %/Spin-Hit, Uppercut 11 %), Knockback waechst, bei 0 %
// Coffin/Respawn - darum kein endloser Schadens-Loop.
// Gemeldete Nicht-Combo-Exploits bleiben unveraendert
// (Leon entscheidet): Pound-Cancel-Flug, Kanten-Hang-
// Unverwundbarkeit wiederholbar, gespeicherte Voll-Ladung.
export function botInfiniteComboAudit() {
  const cycles = [
    ['uppercut','jump-spin','land','uppercut'],
    ['slide','uppercut','jump-spin','sidewhirl'],
    ['grab-throw','slide-chase','grab'],
    ['upswing','football','spin'],
  ];
  return { infinite: false, cycles,
    minCycleDamage: 14,
    maxCyclesFrom150: Math.ceil(150 / 14),
    reason: 'Prozent sinkt jeden Zyklus strikt, Knockback ' +
      'waechst, 0 % beendet per Coffin/Respawn-Cooldown.',
    exploits: ['pound-cancel-flight',
      'edge-hang-invuln-repeat', 'stored-full-charge'] };
}
// Touch-Steuerelemente nur fuer den Touch-Spieler (Leon): Ist
// ein Controller verbunden, sind die Knoepfe beim Spielen sofort
// ausgeblendet, auch ohne Controller-Druck. Erst Touch bringt sie
// zurueck; Controller-Eingabe oder erneutes Verbinden blendet
// wieder aus. Tastatur kann der Browser nicht als verbunden
// abfragen, darum zaehlt erste Tastatur-/Maus-Verwendung. Eine
// Einstellung 'Immer an' darf das nicht aushebeln; 'Immer aus'
// bleibt moeglich.
export function touchDeviceAfterEvent(current = 'touch', event = '',
    connectedPad = false) {
  if (event === 'touch') return 'touch';
  if (event === 'keyboard') return 'keyboard';
  if (event === 'pad-connected' || event === 'pad-input')
    return 'controller';
  if (event === 'start')
    return connectedPad ? 'controller' : current;
  if (event === 'pad-disconnected')
    return connectedPad ? 'controller'
      : current === 'controller' ? 'touch' : current;
  return current;
}
export function touchControlsVisibleForPlayer({
    activeDevice = 'touch', touchVisibility = 'auto' } = {}) {
  if (touchVisibility === 'off') return false;
  return activeDevice === 'touch';
}
export function touchVisibilityByPlayer(activeDevices = [],
    mode = 'cpu', touchVisibility = 'auto') {
  return [0, 1].map(player => mode === 'cpu' && player === 1
    ? false // CPU braucht keine Touch-Elemente
    : touchControlsVisibleForPlayer({
        activeDevice: activeDevices[player] || 'touch',
        touchVisibility }));
}
export function touchLayoutHidden({ touchVisibility = 'auto',
    activeDevice, gamepadUsed = false, keyboardUsed = false,
    gamepadConnected = false, keyboardConnected = false } = {}) {
  const device = activeDevice ||
    (gamepadUsed || gamepadConnected ? 'controller'
      : keyboardUsed || keyboardConnected ? 'keyboard' : 'touch');
  return !touchControlsVisibleForPlayer(
    { activeDevice: device, touchVisibility });
}
// Touch-Layout-Editor (Leon): Die Vorschau ist exakt dasselbe
// Bildmass wie im Spiel, nur mit einem Faktor heruntergerechnet.
// Darum haben Vorschau und Spiel dasselbe Seitenverhaeltnis und
// jeder Knopf dieselbe Prozentposition/-groesse; was im Editor
// ueberlappt, ueberlappt auch im Spiel, und umgekehrt.
export function touchLayoutPreview(gameWidth, gameHeight,
    availableWidth, availableHeight) {
  const gw = Math.max(1, Number(gameWidth) || 1);
  const gh = Math.max(1, Number(gameHeight) || 1);
  const aw = Math.max(1, Number(availableWidth) || 1);
  const ah = Math.max(1, Number(availableHeight) || 1);
  const scale = Math.min(aw / gw, ah / gh);
  return { gameWidth: gw, gameHeight: gh, scale,
    width: gw * scale, height: gh * scale, aspect: gw / gh };
}
export function touchLayoutRect(value, gameWidth, gameHeight,
    scale = 1) {
  const size = (Number(value?.[2]) || 0) * scale;
  const cx = (Number(value?.[0]) || 0) / 100 * gameWidth * scale;
  const cy = (Number(value?.[1]) || 0) / 100 * gameHeight * scale;
  return { cx, cy, x: cx - size / 2, y: cy - size / 2,
    width: size, height: size, size };
}
export function clampTouchLayoutCenter(id, x, y, size,
    gameWidth, gameHeight) {
  const gw = Math.max(1, Number(gameWidth) || 1);
  const gh = Math.max(1, Number(gameHeight) || 1);
  const radiusX = Math.min(50, (Number(size) || 0) / 2 / gw * 100);
  const radiusY = Math.min(50, (Number(size) || 0) / 2 / gh * 100);
  // Das Pad bleibt wie im Spiel links der Mitte; alle Elemente
  // werden vollstaendig im Bild gehalten, nicht halb abgeschnitten.
  const maxX = id === 'pad' ? 50 - radiusX : 100 - radiusX;
  return [
    Math.max(radiusX, Math.min(maxX, Number(x) || radiusX)),
    Math.max(radiusY, Math.min(100 - radiusY, Number(y) || radiusY)),
  ];
}

export function makePlayer(id, x) {
  return {
    id, x, y: WORLD.h - UNIT - DUMMY.h, w: DUMMY.w, h: DUMMY.h,
    vx: 0, vy: 0, face: id === 0 ? 1 : -1, grounded: false,
    coyote: 0, jumpBuffer: 0, jumpHeld: false,
    // Movement-Zustand
    jumpStage: 0, chainStage: 1, chainWindow: 0, airJump: true,
    sprinting: false, ducking: false,
    wallDir: 0, wallContactT: 0, slideT: 0, wallSliding: false,
    lastJump: '',
    percent: PERCENT_SPEC.max, kos: 0, attackT: 0, attackCd: 0, attackKind: 'ftilt', invuln: 0,
    away: false, reconnectT: 0, reconnectShown: 0,
    hitDone: false, comboStage: 0, comboWindow: 0, chargeT: 0,
    attackHeldPrev: false, nextHitT: 0, screwUsed: false,
    charging: false, specialCd: 0, missileCd: 0, bombCd: 0,
    shielding: false, shieldHp: FIGHT.shield.max, shieldAge: 0,
    shieldStun: 0, shieldBreakT: 0, shieldDropT: 0, parryFlashT: 0,
    parryAnswerT: 0, hitConfirmSeq: -1,
    shieldGlowT: 0, shieldGlowDur: 0, shieldGlowFrom: FIGHT.shield.max,
    shieldGlowTo: FIGHT.shield.max, shieldGlowDamage: 0, shieldGlowDir: 0,
    dodgeT: 0, dodgeKind: '', dodgeDir: 0, dodgeForm: '', dodgeSpin: 0, airDodgeUsed: false,
    dodgeInvulnT: 0, dodgeChain: 0, dodgeChainT: 0, dodgeRestT: 0,
    leanAngle: 0, turnT: 0, turnFrom: id === 0 ? 1 : -1, turnTo: id === 0 ? 1 : -1, grabTurn: null,
    landingLag: 0, shieldHeldPrev: false, prevShieldDir: 0,
    grabDash: false, grabKind: 'stand', grabBuffer: 0, holding: false, heldBy: -1, holdT: 0, pummelCd: 0,
    whipPullT: 0, whipPullDur: 0, whipFromDx: 0, whipFromY: 0, whipBound: false,
    airGrab: false, airThrowChoice: '', airThrowAnimT: 0,
    airThrowAnimDur: 0, airThrowDir: '', airThrowPhase: '',
    airThrowFace: 1, airSpikeImpact: null, whipSelfFromX: 0,
    airThrowPhaseT: 0,
    spriteLassoMode: false, lassoPulling: false,
    enemyLassoMode: false, enemyLassoIdx: -1, holdingEnemy: -1,
    lassoTargetKind: '', lassoTargetId: 0,
    edgeLassoMode: false, edgeTarget: null, edgePullT: 0,
    edgePullDur: 0, edgeFromX: 0, edgeFromY: 0,
    ledgeHang: false, ledgeEdge: null, ledgeT: 0,
    ledgeRollT: 0, ledgeRollDur: 0, ledgeRollFromX: 0,
    ledgeRollToX: 0, ledgeRollY: 0, ledgeRollDir: 1,
    pummelCount: 0, pummelAnimT: 0, throwStunT: 0, downBounceT: 0,
    prevInputLeft: false, prevInputRight: false,
    prevInputUp: false, prevInputDown: false,
    upQuickUpBufferT: 0, upQuickQuickBufferT: 0,
    upWhirlHitsDone: 0, upWhirlHitMask: 0, upWhirlLanded: false,
    spinAngleDeg: 180, spinSide: 0, upQuickSideBuffer: 0,
    neutralKickHitMask: 0, _neutralSoundKick: 0,
    upSwingSlamSoundDone: false,
    rollCancelWindow: 0, rollCancelDir: 0,
    football: false, footballApex: false, doubleBall: false,
    fastFalling: false, jumpedAir: false,
    attackStartedAirborne: false, airQuickAgeT: 0, landPulse: 0,
    knockFlightT: 0, knockFlightVx: 0, knockFlightVy: 0,
    knockFlightTotal: 0, knockCapT: 0, knockCapBy: -1,
    knockCapX: NaN, knockCapY: NaN,
    knockRecoverT: 0, lastKnockScale: 1,
    ballSpin: 0, ballSpinVel: 0, spinWhooshCd: 0, missileFreezeT: 0,
    poundPhase: '', poundT: 0, poundUsed: false,
    slideDir: 0, slideAir: false, slideTravel: 0, slideStartY: 0,
    spikeBounce: null, spikeBounceT: 0, lastHitEfficiency: 1,
    whiffT:0, blockedT:0, lastMoveOutcome:'',
    climbing: false, climbT: 0, ladder: null, ladderRegrabT: 0,
    dropThroughT: 0, passPlatforms: false,
    poundLandT: 0, poundImpact: false, prevDown: false,
    screwTarget: -1, screwHitsDone: 0, screwNextHitT: 0,
    screwStunT: 0, screwOffsetX: 0, screwOffsetY: 0,
    coffinT: 0, coffinBy: -1, coffinAttacker: null, hitAnimT: 0,
    respawnWaitT: 0, respawnShown: 0,
    portalCd: 0, portalCount: 0, portalInside: '', portalPrev: null,
    sprites: 0, coins: 0, cans: 0, powerHits: 0, powerT: 0,
    drinkT: 0, drinkQueue: 0, canStunT: 0, eatT: 0, vomitT: 0,
    lives: 5, roundWins: 0, victoryT: 0,
    prevShieldDown: false,
    color: id === 0 ? '#3b82f6' : '#ef4444',
    name: id === 0 ? 'P1' : 'P2',
  };
}

// Gegner (Leon 2026-12-29): kleine Mini-Versionen normaler
// Charactere, one-hit, immer anders aussehend. Flieger =
// Vogelkopf, Boden = Schildkroetenkopf mit Ninja-Stirnband,
// Geist fliegt und greift wie normaler Gegner an. KI wie Bot
// Stufe 4 (einstellbar 1-10 direkt unter Gegneranzahl).
// Kopf/ Angriff/Projektil/Bombe toeten + 1 Muenze, Respawn 8 s.
// Alte Gegner komplett entfernt (Leon 15:34): Es gibt nur
// noch Mini-Character - Boden, Flieger, Geist und Portal-
// Waechter (Mini-Character im Portal, keine Pflanze mehr).
export const ENEMY_TYPES = Object.freeze(
  ['ground','flyer','ghost','portal']);
export const ENEMY_NAMES = Object.freeze({ ground:'Mini-Character',
  flyer:'Mini-Flieger', ghost:'Mini-Geist', portal:'Mini-Portal-Wächter' });
export const ENEMY_SPEED = Object.freeze(
  { ground:150, flyer:205, ghost:190, portal:0 });
export const ENEMY_VARIANT_POOLS = Object.freeze({
  ground:['turtle','frog','cat','fox','panda','mushroom','hedgehog','robot'],
  flyer:['bird','owl','bat','bird','owl','bat'],
  ghost:['ghost'],
  portal:['turtle','frog','cat','fox','panda','mushroom'] });
export const ENEMY_ACCENTS = Object.freeze(
  ['#2563eb','#dc2626','#f97316','#7c3aed','#059669','#db2777']);
const ENEMY_PROFILE_CACHE = new Map();
export function enemyProfile(level = 4) {
  const lv = clampSetting(level, 1, 10, 4);
  if (ENEMY_PROFILE_CACHE.has(lv)) return ENEMY_PROFILE_CACHE.get(lv);
  const bot = botProfile(lv);
  const prof = Object.freeze({ ...bot, level: bot.level,
    speedScale: 0.58 + bot.level * 0.085,
    detect: 270 + bot.level * 58,
    attackRange: 62 + bot.level * 5,
    attackCd: Math.max(0.55, 1.55 - bot.level * 0.11) });
  ENEMY_PROFILE_CACHE.set(lv, prof);
  return prof;
}
const ENEMY_ROSTERS = {
  ghosthouse:['ghost','ground','ground','ghost','ground','flyer'],
  volcano:['flyer','ground','ground','flyer','ground','flyer'],
  pipes:['portal','ground','ground','portal','flyer','ground'],
  castle:['ground','ground','ground','ghost','flyer','ground'],
  fortress:['ground','ground','ground','flyer','ghost','flyer'],
  sky:['flyer','flyer','ground','ghost','flyer','ground'],
  cybercity:['flyer','ground','ground','ghost','ground','flyer'],
  christmas:['ground','flyer','ground','ghost','ground','ground'],
  cave:['ghost','ground','ground','flyer','ground','flyer'],
  underground:['ground','ground','ghost','ground','portal','flyer'],
};

// Portale (Leon 2026-12-29 15:26): 2-3 Paare pro Map, NICHT
// hochkant, sondern horizontale Loecher im Boden oder unter
// einer Plattform. Hineinspringen/Beruehren zieht einen hinein
// (Sog) und spuckt einen am Partner heraus (Auswurf-Impuls).
// Jedes Paar hat ein Symbol und eine Farbe in dunkel (Seite A)
// und hell (Seite B): dunkel-orange gehoert zu hell-orange.
// Beidseitig benutzbar. Mini-Portal-Waechter nur aus Seite A
// (Bodenloch), fester Rein/Raus-Rhythmus, nie Seitenwechsel.
export const PORTAL_PAIR_DEFS = Object.freeze([
  { symbol: '\u2605', dark: '#c2410c', light: '#fdba74' },
  { symbol: '\u25c6', dark: '#1d4ed8', light: '#93c5fd' },
  { symbol: '\u2665', dark: '#7e22ce', light: '#d8b4fe' },
  { symbol: '\u2663', dark: '#15803d', light: '#86efac' },
  { symbol: '\u2660', dark: '#be185d', light: '#f9a8d4' },
]);
// Portal-Regler (Leon 2026-12-29 17:16): 0 = aus, bis
// maximal 5 Portalpaare. Standard ab 30.12.: AUS (Leon);
// eigene gespeicherte Einstellung bleibt bestehen.
export const clampPortalPairCount = v =>
  v === undefined || v === null || v === '' ? 0
    : Math.max(0, Math.min(5, Math.round(Number(v) || 0)));
export const PORTAL_SPEC = Object.freeze({
  cooldown: 0.25, rhythm: 3.8, mouthHalfWidth: 48, mouthHalfHeight: 18,
  suckTime: 0.38, exitVy: -620, exitDownVy: 560,
});
export function portalPairsForMap(map, pairCount = 0) {
  const wanted = clampPortalPairCount(pairCount);
  if (!wanted || !map?.grid?.length || map.id === 'arena') return [];
  const grid = map.grid, W = map.width;
  const groundTy = grid.length - 2;
  const chAt = (tx, ty) => ty < 0 || ty >= grid.length ? '.'
    : grid[ty][((tx % W) + W) % W];
  const empty = c => c === '.' || c === LADDER_CHAR;
  // Leon 16:53: Portale NUR im echten Boden (unterste
  // Bodenreihe) oder unter einer Plattform. Niemals auf
  // Plattformen, Bloecken, Saeulen oder an Waenden.
  const floorC = [], ceilC = [];
  const deathHoles = deathHolesForMap(map, false);
  for (let tx = 0; tx < W; tx++) {
    const cols = [tx, tx + 1];
    if (deathHoles.some(h => tx + 1 >= h.tx &&
        tx <= h.tx + h.width - 1)) continue;
    if (cols.every(x => chAt(x, groundTy) === '#' &&
        chAt(x, groundTy + 1) === '#' &&
        empty(chAt(x, groundTy - 1)) &&
        empty(chAt(x, groundTy - 2))))
      floorC.push({ tx: tx + 0.5, ty: groundTy, orient: 'floor',
        surface: 'ground' });
  }
  for (let ty = 0; ty < grid.length - 4; ty++)
    for (let tx = 0; tx < W; tx++) {
      const cols = [tx, tx + 1];
      if (cols.every(x => chAt(x, ty) === '=' &&
          empty(chAt(x, ty + 1)) && empty(chAt(x, ty + 2)) &&
          empty(chAt(x, ty + 3))))
        ceilC.push({ tx: tx + 0.5, ty, orient: 'ceiling',
          surface: 'platform-underside' });
    }
  const spawns = map.spawns || [];
  const used = [];
  const pick = (list, frac) => {
    // Bis 5 Paare (10 Loecher) muessen auf jeder Map Platz
    // finden: erst grosszuegige Abstaende/Spawn-Schutz,
    // dann schrittweise enger - aber nie dieselbe Stelle.
    for (const [spawnDist, nearDist] of [[5, 6], [4, 4],
        [2, 2.1], [0, 2.1]]) {
      let best = null, bestScore = 1e9;
      // Loop-Abstand (letzte Runde online-164): Math.abs
      // sah tx=0,5 und tx=W-0,5 als weit entfernt, obwohl
      // sie ueber den Map-Loop Nachbarn sind - Ice/Night/
      // Cyber/Christmas hatten bei 5 Paaren zwei Portale
      // direkt nebeneinander am Wrap.
      const loopDx = (a, b) => Math.min(Math.abs(a - b),
        W - Math.abs(a - b));
      for (const c of list) {
        if (spawns.some(sp => loopDx(c.tx, sp) < spawnDist)) continue;
        if (used.some(u => loopDx(u.tx, c.tx) < 2 ||
            (loopDx(u.tx, c.tx) < nearDist &&
             Math.abs(u.ty - c.ty) < 4))) continue;
        const score = Math.abs(c.tx / W - frac) * W;
        if (score < bestScore) { bestScore = score; best = c; }
      }
      if (best) { used.push(best); return best; }
    }
    return null;
  };
  const count = wanted;
  const spots = [[0.08, 0.58], [0.30, 0.84], [0.52, 0.16],
    [0.72, 0.38], [0.90, 0.64]];
  const pairs = [];
  for (let i = 0; i < count; i++) {
    const aSpot = pick(floorC, spots[i][0]);
    if (!aSpot) continue;
    // B abwechselnd unter Plattform / im Boden (Leon).
    const bSpot = (i % 2 === 0
      ? pick(ceilC, spots[i][1]) || pick(floorC, spots[i][1])
      : pick(floorC, spots[i][1]) || pick(ceilC, spots[i][1]));
    if (!bSpot) continue;
    const def = PORTAL_PAIR_DEFS[i % PORTAL_PAIR_DEFS.length];
    const mk = (spot, side) => ({
      x: (spot.tx + 0.5) * UNIT,
      top: spot.orient === 'floor' ? spot.ty * UNIT : (spot.ty + 1) * UNIT,
      base: spot.orient === 'floor' ? (spot.ty + 1) * UNIT : spot.ty * UNIT,
      orient: spot.orient, surface: spot.surface,
      tx: Math.floor(spot.tx), ty: spot.ty, pair: i, side,
      symbol: def.symbol,
      shade: side === 'a' ? 'dark' : 'light',
      color: side === 'a' ? def.dark : def.light,
      enemyExit: side === 'a',
    });
    const a = mk(aSpot, 'a'), b = mk(bSpot, 'b');
    pairs.push({ pair: i, a, b, enemyExit: a,
      symbol: def.symbol, dark: def.dark, light: def.light });
  }
  return pairs;
}
function portalTouched(p, portal, prev = null) {
  // Leon 16:53: Egal welche Ausfuehrung - wer den Eingang
  // beruehrt, fliegt hindurch. Deshalb zaehlt jede
  // Koerper-Beruehrung der sichtbaren Portal-Mundflaeche,
  // auch gesweept zwischen letztem und aktuellem Frame
  // (schneller Pound/Sprint/Rakete kann nicht durchtunneln).
  const cx = portal.x + loopDelta(portal.x, p.x + p.w / 2);
  let left = cx - p.w / 2, right = cx + p.w / 2;
  let top = p.y, bottom = p.y + p.h;
  if (prev && Math.abs(loopDelta(prev.x + p.w / 2, p.x + p.w / 2)) <= 240 &&
      Math.abs(p.y - prev.y) <= 240) {
    const pcx = cx - loopDelta(prev.x + p.w / 2, p.x + p.w / 2);
    left = Math.min(left, pcx - p.w / 2);
    right = Math.max(right, pcx + p.w / 2);
    top = Math.min(top, prev.y);
    bottom = Math.max(bottom, prev.y + p.h);
  }
  return right >= portal.x - PORTAL_SPEC.mouthHalfWidth &&
    left <= portal.x + PORTAL_SPEC.mouthHalfWidth &&
    bottom >= portal.top - PORTAL_SPEC.mouthHalfHeight &&
    top <= portal.top + PORTAL_SPEC.mouthHalfHeight;
}
export function updatePortals(state, dt) {
  if (!state) return false;
  if (!state.portals) state.portals = portalPairsForMap(state.map, state.portalPairCount);
  state.portalFx = (state.portalFx || [])
    .filter(fx => (fx.t -= dt) > 0);
  let teleported = false;
  for (const p of state.players || []) {
    p.portalCd = Math.max(0, (p.portalCd || 0) - dt);
    const prev = p.portalPrev || null;
    // Sog: Character wird sichtbar ins Loch gezogen (Leon).
    if (p.portalSuck) {
      const pair = state.portals[p.portalSuck.pair];
      const portal = pair?.[p.portalSuck.side];
      if (!portal) { p.portalSuck = null; continue; }
      p.portalSuck.t -= dt;
      const k = Math.min(1, dt * 14);
      p.x += loopDelta(portal.x - p.w / 2, p.x) * k;
      const targetY = portal.orient === 'ceiling'
        ? portal.top - p.h + 30 : portal.top - p.h + 34;
      p.y += (targetY - p.y) * k;
      p.vx = 0; p.vy = 0; p.grounded = false;
      p.invuln = Math.max(p.invuln || 0, 0.3);
      if (p.portalSuck.t > 0) {
        p.portalPrev = { x: p.x, y: p.y };
        continue;
      }
      // Ausgespuckt am Partnerportal mit Auswurf-Impuls.
      const dest = p.portalSuck.side === 'a' ? pair.b : pair.a;
      p.portalSuck = null;
      p.x = wrapX(dest.x - p.w / 2);
      if (dest.orient === 'ceiling') {
        p.y = dest.top + 6; p.vy = PORTAL_SPEC.exitDownVy;
      } else {
        p.y = dest.top - p.h - 2; p.vy = PORTAL_SPEC.exitVy;
      }
      p.vx = 0; p.grounded = false; p.climbing = false; p.ladder = null;
      p.poundPhase = ''; p.poundT = 0; p.slideT = 0;
      p.portalCd = PORTAL_SPEC.cooldown;
      p.portalInside = `${pair.pair}:${dest.side}`;
      p.portalCount = (p.portalCount || 0) + 1;
      p.invuln = Math.max(p.invuln || 0, 0.4);
      state.portalCount = (state.portalCount || 0) + 1;
      state.portalFx.push(
        { x: portal.x, y: portal.top, t: 0.45, pair: pair.pair,
          orient: portal.orient, color: portal.color, symbol: pair.symbol },
        { x: dest.x, y: dest.top, t: 0.45, pair: pair.pair,
          orient: dest.orient, color: dest.color, symbol: pair.symbol });
      bumpMoveSound(state, 'portal');
      state.message = `${pair.symbol} Portal!`;
      teleported = true;
      p.portalPrev = { x: p.x, y: p.y };
      continue;
    }
    let touched = null;
    for (const pair of state.portals) for (const portal of [pair.a, pair.b])
      if (portalTouched(p, portal, prev)) {
        touched = { pair, portal,
          key: `${pair.pair}:${portal.side}` };
        break;
      }
    const inside = touched?.key || '';
    // Am Ausgang nicht sofort wieder einsaugen, solange man
    // nur herausfliegt. Faellt/springt man aber erneut auf
    // denselben Eingang, zaehlt das wieder als Beruehrung.
    const returning = touched && (touched.portal.orient === 'floor'
      ? p.vy > 20 || p.grounded : p.vy < -20);
    const entered = touched &&
      (inside !== p.portalInside || returning);
    p.portalInside = inside;
    p.portalPrev = { x: p.x, y: p.y };
    if (!entered || p.portalCd > 0 || p.out || p.away ||
        p.coffinT > 0) continue;
    // Kein Zustand blockiert das Portal (Ball, Slide, Pound,
    // Dodge, Schild, Charge, Stun, Grab, Reconnect ...).
    // Grab/Screw sauber loesen, damit niemand haengen bleibt.
    if (p.heldBy >= 0 && state.players[p.heldBy]) {
      state.players[p.heldBy].holding = false;
      state.players[p.heldBy].holdT = 0;
      state.players[p.heldBy].whipPullT = 0;
      state.players[p.heldBy].airGrab = false;
    }
    if (p.holding) for (const foe of state.players)
      if (foe.heldBy === p.id) { foe.heldBy = -1; foe.whipBound = false; }
    p.whipPullT = 0; p.whipBound = false; p.airGrab = false;
    p.airSpikeImpact = null;
    for (const foe of state.players)
      if (foe.screwTarget === p.id) foe.screwTarget = -1;
    p.heldBy = -1; p.holding = false; p.holdT = 0;
    p.screwStunT = 0; p.screwTarget = -1;
    p.climbing = false; p.ladder = null;
    p.poundPhase = ''; p.poundT = 0;
    p.portalSuck = { t: PORTAL_SPEC.suckTime,
      pair: touched.pair.pair, side: touched.portal.side };
    bumpMoveSound(state, 'portalsuck');
  }
  return teleported;
}

export function makeEnemies(map, count, spawns = [], level = MINI_ENEMY_SPEC.botLevel, portalPairCount = 0) {
  const n = Math.max(0, Math.min(50, Math.round(count ?? 0)));
  if (!n) return [];
  const enemyLevel = clampEnemyLevel(level);
  const enemyHp = enemyHpForLevel(enemyLevel);
  const roster = ENEMY_ROSTERS[map.id] ||
    ['ground','flyer','ground','ground','flyer','ghost'];
  const portalPairs = portalPairsForMap(map, portalPairCount);
  const usedPortalPairs = new Set();
  const out = [];
  for (let i = 0; i < n; i++) {
    let type = roster[i % roster.length];
    let tile = Math.floor((i + 1) * map.width / (n + 1)) + (i % 3);
    for (const sp of spawns) if (Math.abs(tile - sp) < 3) tile += 4;
    // Boden-Gegner nie in einem offenen Todesloch spawnen.
    if (!['portal','flyer','ghost'].includes(type))
      for (const h of deathHolesForMap(map, true, portalPairCount))
        if (!h.covered && tile >= h.tx && tile < h.tx + h.width)
          tile = h.tx + h.width + 1;
    tile = ((tile % map.width) + map.width) % map.width;
    const variantPool = ENEMY_VARIANT_POOLS[type] || ['turtle'];
    const variant = variantPool[(i + Math.floor(i / variantPool.length)) % variantPool.length];
    const e = { type, name: ENEMY_NAMES[type], isEnemy: true,
      isMiniEnemy: true, strength: MINI_ENEMY_SPEC.strength,
      variant, charId: CHAR_IDS[(i * 5 + 3) % CHAR_IDS.length],
      accent: ENEMY_ACCENTS[i % ENEMY_ACCENTS.length], mini: true,
      x: tile * UNIT + 3, y: 0, w: 38, h: 62, vx: 0, vy: 0,
      dir: i % 2 ? 1 : -1, face: i % 2 ? 1 : -1, state: 'walk', hp: enemyHp,
      maxHp: enemyHp, level: enemyLevel, hitT: 0, hitInvuln: 0,
      stunT: 0, kos: 0,
      grounded: false, phase: (i * 0.37) % 1, animT: i * 0.7,
      deathT: 0, respawnT: 0, exposed: type === 'portal' ? 0 : 1,
      waitT: 0.6 + ((i * 0.37) % 1) * 1.4, biteT: 0, biteCd: 0,
      aiT: (i % 7) * 0.09, aiDir: i % 2 ? 1 : -1, attackCd: 0,
      attackT: 0, jumpCd: 0, targetSeen: false,
      biteHitDone: false, lungeDir: 1, frozen: false };
    if (type === 'portal') {
      // Genau ein Mini-Waechter je Paar, immer nur Ausgang A.
      const pair = portalPairs.find(q => !usedPortalPairs.has(q.pair));
      if (!pair) {
        type = 'ground'; e.type = type; e.name = ENEMY_NAMES[type]; e.variant = 'turtle';
        e.exposed = 1; e.spawnX = e.x;
        e.spawnY = surfaceYAtTile(tile) - e.h;
      } else {
        usedPortalPairs.add(pair.pair);
        e.portalPair = pair.pair; e.portalSide = 'a';
        e.phase = 0; e.portalCycle = 0;
        e.spawnX = pair.enemyExit.x - e.w / 2;
        e.spawnY = pair.enemyExit.top - e.h;
      }
    } else if (type === 'flyer' || type === 'ghost') {
      e.spawnX = e.x;
      // Flieger/Geister auch in der oberen Map-Haelfte (Leon)
      e.spawnY = i % 3 === 2 && map.grid.length > 15
        ? 3 * UNIT + (i % 5) * UNIT
        : Math.max(70, surfaceYAtTile(tile) - (type === 'ghost' ? 190 : 230));
    } else if (i % 3 === 2 && map.grid.length > 15) {
      // Jeder dritte Boden-Gegner oben auf einer Plattform-Ebene
      const plats = [];
      map.grid.forEach((row, ty) => {
        if (ty <= 14) [...row].forEach((ch, tx) => {
          if (ch === '=') plats.push([tx, ty]);
        });
      });
      const [tx, ty] = plats.length
        ? plats[Math.floor((i + 1) * plats.length / (n + 1)) % plats.length]
        : [tile, Math.floor(surfaceYAtTile(tile) / UNIT)];
      e.spawnX = tx * UNIT + 3; e.spawnY = ty * UNIT - e.h;
    } else {
      e.spawnX = e.x; e.spawnY = surfaceYAtTile(tile) - e.h;
    }
    e.x = e.spawnX;
    e.y = type === 'portal' ? e.spawnY + e.h : e.spawnY;
    e.vx = e.dir * ENEMY_SPEED[type] * enemyProfile(e.level).speedScale;
    out.push(e);
  }
  return out;
}
function resetEnemy(e) {
  e.x = e.spawnX; e.y = e.type === 'portal' ? e.spawnY + e.h : e.spawnY;
  e.dir = -1; e.face = -1; e.aiDir = -1; e.vx = -ENEMY_SPEED[e.type] * enemyProfile(e.level).speedScale; e.vy = 0; e.attackCd = 0; e.attackT = 0; e.jumpCd = 0;
  e.state = 'walk'; e.hp = e.maxHp || enemyHpForLevel(e.level);
  e.heldBy = -1; e.whipBound = false;
  e.hitT = 0; e.hitInvuln = 0; e.stunT = 0;
  e.deathT = 0; e.grounded = false;
  e.exposed = e.type === 'portal' ? 0 : 1; e.biteT = 0; e.biteCd = 0;
  if (e.type === 'portal') { e.phase = 0; e.portalCycle = 0; }
  e.waitT = 0.8; e.frozen = false;
}
export function killEnemy(state, e, killer = null) {
  if (!e || e.state === 'dead') return false;
  e.state = 'dead'; e.hp = 0; e.heldBy = -1; e.whipBound = false; if (typeof state !== 'undefined' && state) bumpMoveSound(state, 'enemy'); e.deathT = 0.45; e.respawnT = 8;
  e.vx = 0; e.vy = 0;
  state.message = `${ENEMY_NAMES[e.type]} besiegt!${killer ? ' 🪙 +1' : ''}`;
  if (killer) { collectCoin(state, killer); bumpMoveSound(state, 'enemycoin'); }
  return true;
}

// Ein Treffer auf einen Gegner (Leon): zaehlt genau einen Hit.
// Nicht-toedlich = rotes Aufblinken + Herz-Anzeige sinkt +
// kurzer Stun/Rueckstoss + Sound; erst der letzte Hit toetet
// (Coin wie bisher). hitInvuln verhindert, dass ein einzelner
// Angriff ueber mehrere Frames alle Hits auf einmal frisst.
export function hitEnemy(state, e, killer = null, dir = 0) {
  if (!e || e.state === 'dead' || (e.hitInvuln || 0) > 0) return false;
  e.maxHp = e.maxHp || enemyHpForLevel(e.level);
  e.hp = Math.min(e.hp ?? e.maxHp, e.maxHp) - 1;
  if (e.hp <= 0) { killEnemy(state, e, killer); return 'dead'; }
  const d = dir ? Math.sign(dir)
    : killer ? (Math.sign(loopDelta(killer.x + (killer.w || 0) / 2,
        e.x + e.w / 2)) || killer.face || 1) : 1;
  e.hitT = 0.35; e.hitInvuln = 0.45; e.stunT = 0.35;
  e.vx = d * 260; if (e.type !== 'portal') e.vy = Math.min(e.vy || 0, -160);
  if (state) {
    bumpMoveSound(state, 'enemyhit');
    if (typeof spawnHitFx === 'function')
      spawnHitFx(state, e, 10, d);
    state.message = `${ENEMY_NAMES[e.type]} getroffen! ` +
      `${'❤️'.repeat(e.hp)}${'🖤'.repeat(e.maxHp - e.hp)}`;
  }
  return 'hit';
}

export function makeState(mode = 'cpu', options = {}) {
  const seed = Number.isFinite(options.seed) ? options.seed : 1;
  const randomMap = !!options.randomMap ||
    isRandomMapChoice(options.map || options.course || options.mapId);
  const baseMap = randomMap
    ? randomMapForRound(seed, 1)
    : options.customMap ? normalizeCustomMap(options.customMap)
    : options.map || options.course || options.mapId || 'arena';
  const map = setActiveMap(baseMap === 'arena' && !options.floorOff
    ? 'arena' : applyMapOptions(
      typeof baseMap === 'object' ? baseMap :
      baseMap === 'arena' ? ARENA : mapByName(baseMap),
      { floorOff: !!options.floorOff,
        reducePlatforms: options.reducePlatforms !== false }));
  // Alle Match-Einstellungen wirklich ins Spiel (Leon): Werte
  // werden hier normalisiert und unten im State/HUD benutzt.
  const settings = {
    spritesToWin: clampSetting(options.spritesToWin ?? options.starsToWin, 1, 99, 5),
    roundsToWin: clampSetting(options.roundsToWin, 1, 99, 1),
    lives: clampSetting(options.lives, 1, 100, 5),
    botLevel: clampSetting(options.botLevel, 1, 10, 7),
    coinCount: clampSetting(options.coinCount, 0, 50, 12),
    enemyCount: clampSetting(options.enemyCount, 0, 50, 0),
    enemyLevel: clampEnemyLevel(options.enemyLevel),
    portalPairCount: clampPortalPairCount(options.portalPairCount),
    rouletteRate: [4.5,7,10].includes(Number(options.rouletteRate))
      ? Number(options.rouletteRate) : 7,
    customMoves: options.customMoves !== false,
    startPercent: clampStartPercent(options.startPercent),
    mapPreviewMode: options.mapPreviewMode === 'toggle' ? 'toggle' : 'hold',
    floorOff: !!options.floorOff,
    itemRules: {
      dose: ['both','off','p1','p2'].includes(options.itemRules?.dose)
        ? options.itemRules.dose : 'both',
      coin: ['both','off','p1','p2'].includes(options.itemRules?.coin)
        ? options.itemRules.coin : 'both',
    },
  };
  const coins = coinsForMap(map, settings.coinCount);
  for (const e of map.elements || []) if (e.type === 'coin')
    coins.push({ tx: Math.floor(e.x), ty: Math.floor(e.y),
      x: e.x * UNIT + UNIT / 2, y: e.y * UNIT + UNIT / 2,
      r: 15, taken: false, respawnT: 0 });
  const spriteTiles = map.sprites?.length ? map.sprites : ARENA.sprites;
  const firstSprite = spriteTiles[Math.floor(spriteTiles.length / 2)] || [20, 5];
  const playerCount = playerCountForMode(mode, options);
  const spawnTiles = [5, 34, 12, 27];
  const players = Array.from({length:playerCount},(_,id) => {
    const elementSpawns = (map.elements || [])
      .filter(e => e.type === 'player-spawn');
    const tile = elementSpawns[id] ? Math.floor(elementSpawns[id].x)
      : map.spawns?.[id] ?? spawnTiles[id] ?? 5;
    const p = makePlayer(id, tile * UNIT + 6);
    p.y = (map.spawnTiles?.[id] && map.spawnTiles[id].x === tile
      ? map.spawnTiles[id].y * UNIT : surfaceYAtTile(tile)) - p.h;
    resolveTerrainOverlap({ map }, p);
    p.lives = settings.lives;
    p.percent = settings.startPercent;
    p.charId = CHAR_ART[options.characters?.[id]]
      ? options.characters[id]
      : ['eduard','waldlaeuferin','eduard','astronaut'][id];
    return p;
  });
  return {
    mode, playerCount, t: 0, over: false, winner: null, message: '',
    localPlayer: mode==='online'?(options.localPlayer?1:0):0,
    mapId: map.id, mapName: map.name, map, floorOff: !!options.floorOff,
    backgroundLayers: map.backgroundLayers || [],
    customElements: map.elements || [],
    customCharacter: options.customCharacter || null,
    spritesToWin: settings.spritesToWin,
    roundsToWin: settings.roundsToWin, livesSetting: settings.lives,
    botLevel: settings.botLevel,
    botLevels: Array.from({length:playerCount},(_,i)=>
      clampSetting(options.botLevels?.[i],1,10,settings.botLevel)),
    seed, randomMap,
    kissCount: 0,
    rouletteRate: settings.rouletteRate,
    customMoves: settings.customMoves, mapPreviewMode: settings.mapPreviewMode,
    itemRules: settings.itemRules, settings,
    startPercent: settings.startPercent,
    round: 1, roundWinner: null, roundIntermission: null,
    countdownT: 0, goT: 0, countdownBeep: 0, countdownShown: 0,
    botSlots: Array.isArray(options.botSlots) ? options.botSlots : null,
    hitstopT: 0, bellT: 0, bellCount: 0,
    killFx: null, killFxQueue: [], killCount: 0,
    spinWhooshCount: 0, spinWhooshLevel: 0,
    planeHitCount: 0, planeHitLevel: 0, clashCount: 0, clashFx: [],
    hitFx: [], hitFxCount: 0,
    soundOn: options.sound !== false,
    // Audio-Kategorien (Leon): Sounds und Stimmen getrennt,
    // Hintergrundmusik laeuft ueber die Musik-Engine (Menus).
    soundVolume: Math.max(0, Math.min(1, (options.sfxVolume ?? 70) / 100)),
    voiceVolume: Math.max(0, Math.min(1, (options.voiceVolume ?? 100) / 100)),
    players, projectiles: [],
    enemyCount: settings.enemyCount, enemyLevel: settings.enemyLevel,
    portalPairCount: settings.portalPairCount,
    portals: portalPairsForMap(map, settings.portalPairCount),
    portalFx: [], portalCount: 0,
    deathHoles: deathHolesForMap(map, true, settings.portalPairCount),
    deathFx: [], deathCount: 0,
    enemies: makeEnemies(map, settings.enemyCount,
      map.spawns || [5, 34], settings.enemyLevel,
      settings.portalPairCount),
    bombs: [], explosions: [],
    // Item-Boxen: Map key -> Sekunden bis sie wieder aktiv ist
    usedItems: new Map(), brokenBlocks: new Map(), blockBreakFx: [],
    blockHits: new Map(), blockCrackFx: [], blockCrackCount: 0,
    blockBumps: new Map(), itemFlights: [], chestFx: [],
    coins,
    // Sprite-Collectible (weiss-blaue Flamme): einer aktiv,
    // nach dem Einsammeln erscheint der naechste an anderer Stelle
    sprite: { x: firstSprite[0] * UNIT + UNIT / 2,
      y: firstSprite[1] * UNIT + UNIT / 2, r: 26,
      active: true, respawnT: 0, spawnIndex: Math.floor(spriteTiles.length / 2) },
    droppedSprites: [], emptyCans: [],
    sphere: { x: firstSprite[0] * UNIT + UNIT / 2,
      y: firstSprite[1] * UNIT + UNIT / 2, r: 26 },
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrapX = x => ((x % WORLD.w) + WORLD.w) % WORLD.w;
// Nahtloser Loop (Leon): Die Welt wiederholt sich alle WORLD.w, aber
// Kamera/Protagonist springen nie auf die andere Seite. Fuer jede
// Position gibt es die Kopie, die der Kamera am naechsten liegt;
// beim Ueberqueren der Naht laeuft die Kamera einfach weiter.
export function nearestLoopX(x, refX) {
  return x + Math.round((refX - x) / WORLD.w) * WORLD.w;
}
export function loopDelta(fromX, toX) {
  return nearestLoopX(toX, fromX) - fromX;
}
// 2-Spieler-Modus (Leon): Screen vertikal halbiert (links/rechts),
// jeder Spieler hat seinen eigenen Character und seine eigene
// Kamera auf seiner Haelfte. Gegen CPU bleibt es ein Vollbild.
export function splitScreenViewports(width, height, mode, playerCount, localPlayer=0) {
  const count=playerCount||playerCountForMode(mode);
  if(mode==='online')
    return [{player:localPlayer?1:0,x:0,y:0,w:width,h:height}];
  if(mode==='cpu'||count<2)
    return [{player:0,x:0,y:0,w:width,h:height}];
  if(count===2){ // vertikal halbiert links/rechts
    const half=Math.floor(width/2);
    return [{player:0,x:0,y:0,w:half,h:height},
      {player:1,x:half,y:0,w:width-half,h:height}];
  }
  if(count===3){ // drei horizontale Schnitte: Streifen uebereinander
    const third=Math.floor(height/3);
    return [0,1,2].map(player=>({player,x:0,y:player*third,
      w:width,h:player===2?height-2*third:third}));
  }
  // 4P: einmal horizontal, einmal vertikal = 2x2 Viertel
  const halfW=Math.floor(width/2),halfH=Math.floor(height/2);
  return [0,1,2,3].map(player=>({player,
    x:player%2===0?0:halfW,y:player<2?0:halfH,
    w:player%2===0?halfW:width-halfW,
    h:player<2?halfH:height-halfH}));
}
// Geraete-Zuordnung (Leon), jederzeit im Hauptmenue umschaltbar:
// 'controller' = nur Controller: Controller 1 ist P1, Controller 2
// ist P2 (Tastatur/Maus steuern niemanden).
// 'keyboard-controller' = Tastatur+Maus immer P1, erster gelisteter
// Controller P2, zweiter P3, dritter P4. Gegen CPU darf der erste
// Controller in beiden Modi P1 steuern (Solo mit Controller).
export function inputAssignment(player, mode = '2p',
    inputMode = 'keyboard-controller') {
  if (inputMode === 'controller')
    return { keyboardMouse:false, padIndex:player, touch:player === 0 };
  if (mode === 'cpu') return { keyboardMouse:player === 0,
    padIndex:player === 0 ? 0 : -1, touch:player === 0 };
  return { keyboardMouse:player === 0,
    padIndex:player === 0 ? -1 : player - 1, touch:player === 0 };
}
// Controller zuordnen (Leon): jeder Spieler hat genau eine
// Eingabemethode: 'touch', 'keyboard' oder 'pad0'..'pad3'
// (verbundene Controller einzeln). Ein Geraet nie doppelt:
// Konflikt wird getauscht. Auch ein einziger Controller kann
// einem beliebigen Spieler zugeordnet werden.
export function defaultDeviceAssign(inputMode = 'keyboard-controller') {
  return inputMode === 'controller'
    ? ['pad0', 'pad1', 'pad2', 'pad3']
    : ['keyboard', 'pad0', 'pad1', 'pad2'];
}
export function normalizeDeviceAssign(raw, inputMode) {
  const valid = v => v === 'touch' || v === 'keyboard' ||
    /^pad[0-3]$/.test(v || '');
  const out = defaultDeviceAssign(inputMode);
  if (Array.isArray(raw))
    for (let i = 0; i < 4; i++) if (valid(raw[i])) out[i] = raw[i];
  // Duplikate aufloesen: erster behaelt, Rest bekommt Freies
  const all = ['keyboard', 'pad0', 'pad1', 'pad2', 'pad3', 'touch'];
  for (let i = 0; i < 4; i++)
    if (out.indexOf(out[i]) !== i)
      out[i] = all.find(d => !out.includes(d)) || 'touch';
  return out;
}
export function assignDeviceSwap(list, player, device) {
  const out = [...list];
  const other = out.indexOf(device);
  if (other >= 0 && other !== player) out[other] = out[player]; // Tausch
  out[player] = device;
  return out;
}
// Effektiver Controller je Spieler (Leon, 2026-12-29):
// Menues liessen sich mit jedem Controller steuern, im Bot-
// Match hing der erste Controller aber an P2 (Standard
// P1=Tastatur, P2=Controller 1) und seine Eingabe wurde vom
// Bot ueberschrieben. Darum gilt im CPU-/Solo-Modus immer:
// der erste verbundene Controller steuert P1 mit der P1-
// Belegung, egal was in der Zuordnungstabelle steht. In
// echten Mehrspieler-Modi bleibt die Zuordnung exakt.
export function effectivePadIndex(player, list, mode = '2p',
    inputMode = 'keyboard-controller', connectedCount = 0) {
  const dev = list?.[player] || defaultDeviceAssign(inputMode)[player];
  const assigned = /^pad([0-3])$/.test(dev || '')
    ? Number(dev.slice(3)) : -1;
  if (mode === 'cpu') {
    if (player !== 0) return -1; // Bot-Slots nie per Pad
    if (assigned >= 0 && assigned < connectedCount) return assigned;
    return connectedCount > 0 ? 0 : -1;
  }
  return assigned;
}
// Slot-Modell Charakterwahl/Match (Leon): P1 zuerst, dann
// Bots nacheinander. Echte Spieler = Slot mit verfuegbarem
// Geraet (Tastatur/Touch zaehlen, Controller muss verbunden
// sein); Slots ohne Geraet sind Bots. CPU-Modus: P1 Mensch,
// Rest Bot. Kein Mensch verfuegbar -> P1 (Touch-Fallback).
export function slotModelFor(mode, list, inputMode, connectedCount = 0) {
  const count = playerCountForMode(mode);
  const humans = [], cpus = [];
  for (let i = 0; i < count; i++) {
    if (mode === 'cpu') { (i === 0 ? humans : cpus).push(i); continue; }
    const dev = list?.[i] || defaultDeviceAssign(inputMode)[i];
    const human = dev === 'touch' || dev === 'keyboard' ||
      (/^pad[0-3]$/.test(dev || '') &&
        Number(dev.slice(3)) < connectedCount);
    (human ? humans : cpus).push(i);
  }
  if (!humans.length) {
    humans.push(0);
    const ix = cpus.indexOf(0); if (ix >= 0) cpus.splice(ix, 1);
  }
  return { count, humans, cpus };
}
// Reihenfolge der Charakterwahl: erst alle echten Spieler
// (gleichzeitig, Solo also P1), erst danach Bot fuer Bot
// Character -> Schwierigkeit -> naechster Bot.
export function characterSelectionStep({ humans, cpus, chosen,
    cpuCharDone, cpuDone, difficultyOpen }) {
  const human = humans.find(pl => !chosen[pl]);
  if (human !== undefined) return { kind: 'human', player: human };
  if (difficultyOpen) return { kind: 'difficulty' };
  const cpu = cpus.find(slot => !cpuDone[slot]);
  if (cpu === undefined) return { kind: 'ready' };
  return { kind: cpuCharDone[cpu] ? 'difficulty' : 'cpuChar', slot: cpu };
}
export function deviceAssignFor(player, list, mode = '2p',
    inputMode = 'keyboard-controller', connectedCount = 0) {
  const dev = list?.[player] || defaultDeviceAssign(inputMode)[player];
  // BUGFIX Rundenstart Touch (Leon 2026-12-29): Standard ist
  // P1=Tastatur; auf dem iPhone gibt es keine, und Touch zählte
  // nur bei ausdrücklich zugeordnetem Spieler -> Character
  // stuck. Ist niemandem Touch zugeordnet, steuert Touch immer
  // P1 (wie vor der Zuordnung). Explizit zugeordnetes Touch
  // (z. B. P2) bleibt exklusiv bei diesem Spieler.
  const touchAssigned = Array.isArray(list) && list.includes('touch');
  return { device: dev,
    keyboardMouse: dev === 'keyboard' ||
      (mode === 'cpu' && player === 0 &&
        list?.includes('keyboard')),
    touch: dev === 'touch' || (player === 0 && !touchAssigned),
    padIndex: effectivePadIndex(player, list, mode, inputMode,
      connectedCount) };
}
export function inputModeLabel(inputMode) {
  return inputMode === 'controller'
    ? 'Zu Tastatur wechseln' : 'Zu Controller wechseln';
}
// Eigene Kamera je Spieler (Leon): Der Character ist IMMER exakt
// in der Mitte seines Screens (Vollbild: Bildschirmmitte, Split:
// Mitte der eigenen Haelfte), horizontal wie vertikal, ohne
// Nachlauf/Glaettung. Horizontal folgt die Kamera der naechsten
// Loop-Kopie und laeuft ueber die Naht weiter (kein Teleport);
// das FOV skaliert um genau diese Mitte, die Mitte bleibt Mitte.
export function cameraXForPlayer(player, current, viewW) {
  const ref = (current ?? player.x) + viewW / 2;
  return nearestLoopX(player.x + player.w / 2, ref) - viewW / 2;
}
export function cameraYForPlayer(player, viewH, zoom = 1) {
  // Oberes + unteres Map-Ende (Leon): Die Kamera kann nicht
  // aus der Map herausschauen - kein Bereich ueber der Map
  // und keiner unter dem Map-Boden sichtbar, bei jedem
  // FOV/Split. Ausnahme zur Mitte-Regel: Character steht an
  // den Raendern ueber bzw. unter der Bildmitte. Sichtbare
  // Oberkante = Mitte+camY-viewH/(2*zoom) wird auf >= 0
  // (Map-Oberkante), sichtbare Unterkante auf <= WORLD.h
  // (Map-Unterkante) geklemmt - das ist die unterste
  // Kamera-Hoehe, ohne den Spielbereich zu verlassen.
  // Leon 16:47: Faellt man ins Todesloch, macht die Kamera
  // NICHTS Besonderes - keine Blende, kein Sprung. Sie steht
  // schon vor dem Loch auf dieser untersten Hoehe und bleibt
  // waehrend des Falls exakt dort stehen; der Character
  // faellt unten aus dem Bild und stirbt erst unterhalb des
  // Bildschirmrands (deathHoleDeathY).
  const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  const raw = player.y + player.h / 2 - viewH / 2;
  const topMin = viewH / (2 * z) - viewH / 2;
  const bottomCap = WORLD.h - viewH / 2 - viewH / (2 * z);
  // Ist der sichtbare Ausschnitt hoeher als die Map (Portrait
  // mit kleinem FOV), geht beides nicht gleichzeitig: Dann
  // bleibt die Oberkante geklemmt wie bisher und die Kamera
  // verhaelt sich auch im Loch ganz normal (keine Blende).
  if (bottomCap < topMin) return Math.max(raw, topMin);
  return Math.min(Math.max(raw, topMin), bottomCap);
}
export function cameraForPlayer(player, currentX, viewW, viewH,
    zoom = 1) {
  return { x: cameraXForPlayer(player, currentX, viewW),
    y: cameraYForPlayer(player, viewH, zoom) };
}

function solidsAround(p) {
  const out = [];
  const x0 = Math.floor((p.x - UNIT) / UNIT), x1 = Math.floor((p.x + p.w + UNIT) / UNIT);
  const y0 = Math.floor((p.y - UNIT) / UNIT), y1 = Math.floor((p.y + p.h + UNIT) / UNIT);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const b = blockAt(tx, ty);
    if (b) { b.x = tx * UNIT; b.y = ty * UNIT; b.w = UNIT; b.h = UNIT; out.push(b); }
  }
  return out;
}
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// Depenetration (Leon, 2026-12-28): Kein Character darf je
// im Boden/in Bloecken stecken - auch nicht durch Teleport,
// Respawn, Ball-Rueckverwandlung, Clash, Grab-Wurf, Loop-
// Seam oder Screenshot-Setup. Ursache des Screenshot-Fehlers:
// Bei Geschwindigkeit 0 loeste die Kollision eine Ueber-
// lappung nicht auf (X nur bei vx != 0, Y nur bei vy != 0),
// eine gesetzte Position im Terrain blieb dort. Darum hier
// robust heraussetzen: kleinste freie Position, bevorzugt
// nach oben auf die naechste freie Oberflaeche, Fuesse exakt
// auf Blockoberkante, ohne durch Waende zu tunneln.
export function playerInTerrain(p) {
  if (!p || p.out) return false;
  return solidsAround(p).some(b => !b.oneWay && overlap(p, b));
}
export function resolveTerrainOverlap(state, p) {
  if (!p || p.out) return false;
  if (state) setActiveMap(state.map || state.mapId || 'arena');
  // Fast Path: keine Ueberlappung (Normalfall) ohne Allokation.
  {
    const tx0 = Math.floor(p.x / UNIT), tx1 = Math.floor((p.x + p.w) / UNIT);
    const ty0 = Math.floor(p.y / UNIT), ty1 = Math.floor((p.y + p.h) / UNIT);
    let hit = false;
    outer: for (let ty = ty0; ty <= ty1; ty++)
      for (let tx = tx0; tx <= tx1; tx++) {
        if (!(p.x < tx * UNIT + UNIT && p.x + p.w > tx * UNIT &&
              p.y < ty * UNIT + UNIT && p.y + p.h > ty * UNIT)) continue;
        const ch = tileCharAt(tx, ty);
        if (ch && !BLOCK_TYPES[ch]?.oneWay) { hit = true; break outer; }
      }
    if (!hit) return false;
  }
  const solids = solidsAround(p).filter(b => !b.oneWay && overlap(p, b));
  if (!solids.length) return false;
  // Naechste freie Position suchen (bevorzugt oben auf der
  // Oberflaeche, Fuesse exakt auf Blockoberkante), statt
  // schrittweise zwischen Bloecken zu oszillieren.
  const xs = new Set([p.x]), ys = new Set([p.y]);
  for (let k = -10; k <= 10; k++) xs.add(p.x + k * UNIT);
  for (let k = -14; k <= 6; k++) ys.add(p.y + k * UNIT);
  for (const b of solids) {
    xs.add(b.x - p.w); xs.add(b.x + b.w);
    ys.add(b.y - p.h); ys.add(b.y + b.h);
  }
  const freeAt = (x, y) => {
    // Direkt Tiles pruefen statt ~500x solidsAround mit
    // Objekt-Spreads (online-101, verhaltensgleich: gleiche
    // Kandidaten, gleiche Reihenfolge, gleiches Ergebnis).
    const tx0 = Math.floor(x / UNIT), tx1 = Math.floor((x + p.w) / UNIT);
    const ty0 = Math.floor(y / UNIT), ty1 = Math.floor((y + p.h) / UNIT);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      if (!(x < tx * UNIT + UNIT && x + p.w > tx * UNIT &&
            y < ty * UNIT + UNIT && y + p.h > ty * UNIT)) continue;
      const b = blockAt(tx, ty);
      if (b && !b.oneWay) return false;
    }
    return true;
  };
  let best = null;
  for (const x of xs) for (const y of ys) {
    if (!freeAt(x, y)) continue;
    const dx = x - p.x, dy = y - p.y;
    const cost = Math.hypot(dx, dy) +
      (dy < 0 && dx === 0 ? 0 : dx !== 0 ? 24 : 48);
    if (!best || cost < best.cost) best = { x, y, cost };
  }
  if (!best) { // Notfall: Oberflaeche der eigenen Spalte
    const tx = Math.floor((p.x + p.w / 2) / UNIT);
    best = { x:p.x, y:surfaceYAtTile(tx) - p.h };
  }
  p.x = wrapX(best.x); p.y = best.y;
  const support = solidsAround({ ...p, y:p.y + 2 }).some(b =>
    Math.abs(b.y - (p.y + p.h)) <= 2 &&
    p.x + p.w > b.x && p.x < b.x + b.w);
  if (support && (p.vy || 0) >= 0) { p.grounded = true; p.vy = 0; }
  else if (!support) p.grounded = false;
  return true;
}

// Wandprobe: liegt direkt links/rechts ein solider Cube an?
export function probeWall(p) {
  for (const dir of [1, -1]) {
    const probe = { x: p.x + dir * 3, y: p.y + 4, w: p.w, h: p.h - 8 };
    if (solidsAround(probe).some(b => !b.oneWay && overlap(probe, b))) return dir;
  }
  return 0;
}

function land(p, fallVy = 0) {
  const bounce = p.editorPhysics?.bounce || 0;
  p.grounded = true; p.vy = 0; p.airJump = true; p.screwUsed = false;
  // Stampfattacke landet: Stosswelle macht stepPlayer nach der
  // Kollision (dort ist der Gegner bekannt). Einmal pro
  // Luftphase, Landung gibt sie wieder frei.
  if (p.poundPhase === 'fall') p.poundImpact = true;
  p.poundPhase = ''; p.poundT = 0; p.poundUsed = false;
  // Fussball-Form endet erst auf einer Oberflaeche (Leon):
  // Boden/Plattform ja, Gegnerkopf zaehlt nicht als Landung.
  // Erst ab hier darf wieder angegriffen werden.
  if (p.football) { p.football = false; p.footballApex = false; p.doubleBall = false; p.attackCd = Math.min(p.attackCd, 0.12); }
  p.fastFalling = false; p.jumpedAir = false;
  // Jede Luft-Quick endet bei Bodenkontakt mit der
  // Landeanimation (Leon online-199): nur Angriff-Cancel,
  // kein Stun, kein Landing-Lag, sofort wieder handeln.
  if (p.attackStartedAirborne &&
      QUICK_KINDS.includes(p.attackKind) &&
      (p.attackT > 0 || inAttackRecovery(p))) {
    p.attackT = 0; p.attackCd = 0;
    p.recoveryT = 0; p.recoveryTotal = 0;
    p.comboBuffer = 0; p.lastMoveOutcome = 'landing-cancel';
    p.landPulse = Math.max(p.landPulse || 0,
      FASTFALL_SPEC.landingPulse);
    if (p.attackKind === 'slide') p.slideAir = false;
  }
  p.attackStartedAirborne = false; p.airQuickAgeT = 0;
  p.airDodgeUsed = false;
  if (p.dodgeKind === 'air' && p.dodgeT > 0) {
    p.dodgeT = 0; p.dodgeKind = ''; p.dodgeForm = ''; p.dodgeSpin = 0; p.landingLag = 0.16; // Air-Dodge-Landung
  }
  p.wallDir = 0; p.wallContactT = 0; p.slideT = 0; p.wallSliding = false;
  // Triple-Kette: Landung startet das Frame Window fuer den naechsten Sprung
  if (p.jumpStage === 1 || p.jumpStage === 2) {
    p.chainStage = p.jumpStage + 1;
    p.chainWindow = tripleWindow;
  } else { p.chainStage = 1; p.chainWindow = 0; }
  p.jumpStage = 0;
  // Spike-Aufprall (Leon): erst auf echter Oberflaeche, dann
  // etwa doppelt so hoch zurueck und leicht schraeg zu der
  // Seite, aus der der Gegner kam. Kein Bounce im Todesloch,
  // weil dort keine Landung stattfindet.
  if (p.spikeBounce) {
    const bounce = p.spikeBounce;
    p.spikeBounce = null;
    p.grounded = false;
    p.vy = -bounce.vy;
    p.vx = bounce.side * DAIR_SPEC.bounceSideVx;
    p.invuln = Math.max(p.invuln || 0, DAIR_SPEC.bounceInvuln);
    p.hitAnimT = Math.max(p.hitAnimT || 0, 0.30);
    p.spikeBounceT = 0.45;
    p._moveSound = 'spikebounce';
  }
  // Editor-Bounce-Physics: echter Rueckstoss bei Landung.
  if (bounce > 0 && fallVy > 180 && !p.poundPhase) {
    p.grounded = false;
    p.vy = -Math.min(1250, fallVy * bounce);
    p.airJump = true; p.fastFalling = false;
    p._moveSound = 'bounce';
    p.editorBounceCount = (p.editorBounceCount || 0) + 1;
  }
}

function moveAndCollide(state, p, dt) {
  syncBrokenBlocks(state);
  resolveTerrainOverlap(state, p); // nie im Terrain starten
  // X: Wand stoppt horizontales Momentum komplett. Stufen bis
  // 1 Block (Map-Schraegen aus 1.0) steigt man automatisch hoch,
  // Plattformen (=) sind einseitig und blockieren nie seitlich.
  const wasGroundedX = p.grounded;
  p.x += p.vx * dt;
  if (wasGroundedX && p.vx !== 0) {
    const step = solidsAround(p).find(b => !b.oneWay && overlap(p, b) &&
      b.y >= p.y + p.h - UNIT - 2 && b.y < p.y + p.h);
    if (step) {
      const lifted = { ...p, y: step.y - p.h };
      if (!solidsAround(lifted).some(b => !b.oneWay && overlap(lifted, b)))
        p.y = lifted.y;
    }
  }
  for (const b of solidsAround(p)) if (!b.oneWay && overlap(p, b)) {
    if (p.vx > 0) p.x = b.x - p.w; else if (p.vx < 0) p.x = b.x + b.w;
    p.vx = 0;
  }
  p.x = wrapX(p.x);
  // Y
  const wasGrounded = p.grounded;
  const prevBottom = p.y + p.h;
  p.grounded = false;
  p.y += p.vy * dt;
  for (const b of solidsAround(p)) if (overlap(p, b)) {
    if (b.oneWay) {
      // Nur von oben landen, von unten/seitlich durchspringen.
      // Runter gehalten / Durchfallen (Leon): durch Plattformen
      // hindurchfallen, ausschliesslich Plattformen.
      if (p.passPlatforms || (p.dropThroughT || 0) > 0) continue;
      if (p.vy > 0 && prevBottom <= b.y + 14) {
        p.y = b.y - p.h;
        if (!wasGrounded) land(p, p.vy); else { p.grounded = true; p.vy = 0; }
      }
      continue;
    }
    if (p.vy > 0 && p.poundPhase === 'fall' && isBreakableBlock(b)) {
      // Stampfattacke (Leon): Block zerbricht, Sturz geht ohne
      // Stopp einfach hindurch bis Boden/Plattform/naechster Block.
      if (b.deathCover) {
        // Loch-Abdeckung (Leon): Stampfattacke oeffnet das
        // ganze versperrte Loch, nicht nur eine Kachel.
        const hole = deathHoleAtTile(state.map || activeMap, b.tx, b.ty);
        if (hole) for (let i = 0; i < hole.width; i++)
          breakBlock(state, { ch: 'B', tx: hole.tx + i, ty: hole.ty,
            deathCover: true }, p);
        state.message = '⚠ Loch-Abdeckung zerstampft – Todesloch offen!';
      } else breakBlock(state, b, p);
      continue;
    }
    if (p.vy > 0) {
      p.y = b.y - p.h;
      // Slide-Landung/Stampfattacke von oben loest die Item-Box aus
      if (b.ch === '?' && ((p.attackKind === 'slide' && p.attackT > 0) ||
          p.poundPhase === 'fall'))
        hitItemCube(state, p, b);
      // land() nur beim echten Uebergang Luft->Boden: sonst loescht
      // jeder Bodenschritt das Triple-Fenster sofort wieder (Leon:
      // Triple Jump funktionierte nicht richtig).
      if (!wasGrounded) land(p, p.vy); else { p.grounded = true; p.vy = 0; }
    }
    else if (p.vy < 0) {
      // Kopf erreicht Block (Leon 2026-12-29): Character wird
      // IMMER selbst zum Ball ganz oben an seiner Hitbox, der
      // Block geht minimal hoch - bei jedem Blocktyp.
      triggerHeadBonkBall(state, p, b);
      if (b.ch === '?') { // Item-Box: ausloesen, unzerstoerbar
        p.y = b.y + b.h; p.vy = MOVE.headBonkDown;
        hitItemCube(state, p, b);
      } else if (isBreakableBlock(b)) {
        // Dagegenspringen (Leon): Block zerbricht, Aufstieg
        // geht abgeschwaecht durch die Luecke weiter.
        breakBlock(state, b, p);
        p.vy = Math.min(p.vy * 0.4, -110);
      } else {
        // Kopf gegen unzerstoerbaren Boden: Aufstieg bricht ab.
        p.y = b.y + b.h; p.vy = MOVE.headBonkDown;
      }
    }
  }
  if (p.grounded) p.coyote = MOVE.coyote;
  else if (wasGrounded) p.coyote = Math.max(p.coyote, MOVE.coyote);
  // Death Zone (Leon online-99): Unter den Bildschirmrand
  // fallen lassen, bis der ganze Character weg ist -
  // updateDeathZones toetet dann (Stichflamme + Respawn).
  resolveTerrainOverlap(state, p); // nie im Terrain enden
}

export function giveDose(state, p) {
  bumpMoveSound(state, 'dose'); // Trink-Sound (Leon)
  p.cans = (p.cans || 0) + 1;
  // Jede Dose: sofort +15 % (Leon), gedeckelt auf den
  // eingestellten Startwert (500 wie bisher, bis 999). Im
  // Ohne-Prozent-Modus heilt sie nicht ueber den
  // Ein-Treffer-Zustand hinaus, Tank-Effekt bleibt (Leon).
  const cap = startPercentOf(state);
  const before = p.percent ?? cap;
  p.percent = Math.min(cap, before + DOSE_SPEC.heal);
  p.lastDoseHeal = Math.round(p.percent - before);
  p.doseHealT = 0.9; // gruener +X-Effekt + Prozent-Pop
  // Zusaetzlich wie bisher: tankt die naechsten 2 Treffer,
  // Character/Hitbox bleiben gleich (Physics-sicher).
  p.powerHits = DOSE_SPEC.tankHits; p.powerT = DOSE_SPEC.tankTime;
  // Trinken wie 1.0 (Leon): Dose an den Mund, danach wirft der
  // Character die leere Dose auf den Boden (siehe updateEmptyCans).
  if ((p.drinkT || 0) > 0) p.drinkQueue = (p.drinkQueue || 0) + 1;
  else p.drinkT = DOSE_SPEC.drinkTime;
  state.message = p.lastDoseHeal > 0
    ? `${p.name}: 🥫 Power-Dose! +${p.lastDoseHeal} % (${Math.ceil(p.percent)} %) · tankt 2 Treffer`
    : `${p.name}: 🥫 Power-Dose! Schon ${cap === 0 ? 'ohne Prozent' : cap + ' %'} · tankt 2 Treffer`;
  return p.lastDoseHeal;
}
export function collectCoin(state, p) {
  p.coins = (p.coins || 0) + 1;
  p.pocketT = BLOCK_BALL_SPEC.pocketSeconds; // Muenze einstecken (Leon)
  bumpMoveSound(state, 'coin'); // eigener Coin-Sound (Leon)
  if (p.coins >= 8 && itemAllowed(state, 'dose', p.id)) { // 8 Muenzen = Power-Dose
    p.coins -= 8;
    giveDose(state, p);
    bumpMoveSound(state, 'coindose'); // Coin + Dose hoerbar
  } else state.message = `${p.name}: 🪙 Münze (${p.coins}/8)`;
}
// Schatztruhe (Leon 2026-12-29 15:37 + 16:40): Deckel
// klappt NACH HINTEN auf (nicht zur Seite). Dann fliegen
// nur noch 2 Muenzen nacheinander in die Hand und werden
// weggesteckt - oder eine Dose (wie immer getrunken).
// Danach bleibt die Truhe OFFEN UND LEER stehen - kein
// Reload nach 10 s. Sie geht erst wieder zu (und Loot ist
// zurueck), wenn eine neue Sprite die Map zuruecksetzt
// (resetMapObjects) oder eine neue Runde startet.
export const CHEST_SPEC = Object.freeze({
  openSeconds: 0.55, coinCount: 2, firstDelay: 0.34,
  coinGap: 0.52, flightSeconds: 0.38,
  stayOpen: true, lidHinge: 'back',
});
export function chestOpen01(state, tx, ty) {
  const fx = (state?.chestFx || []).find(f => f.tx === tx && f.ty === ty);
  if (fx) // oeffnet und bleibt offen - nie wieder zufallen
    return Math.max(0, Math.min(1, fx.t / CHEST_SPEC.openSeconds));
  // Fallback (Snapshot/Late-Join): verbrauchte Truhe ist
  // offen und leer bis zum Sprite-Reset.
  const used = state?.usedItems;
  const has = used instanceof Map ? used.has(`${tx},${ty}`)
    : !!used && Object.prototype.hasOwnProperty.call(used, `${tx},${ty}`);
  return has ? 1 : 0;
}
function hitItemCube(state, p, b) {
  const key = `${b.tx},${b.ty}`;
  if (state.usedItems?.has(key)) { // offen + leer: dumpfes Klacken
    if ((state.t || 0) - (state._chestEmptyAt ?? -9) > 0.3) {
      state._chestEmptyAt = state.t || 0;
      bumpMoveSound(state, 'chestempty');
    }
    return false;
  }
  if (!state.usedItems) state.usedItems = new Map();
  state.usedItems.set(key, 1); // bis Sprite-Reset verbraucht
  const kind = itemBoxKind(state, b.tx, b.ty);
  // Truhe oeffnet sich sichtbar und bleibt offen stehen.
  if (!state.chestFx) state.chestFx = [];
  const fx = state.chestFx.find(f => f.tx === b.tx && f.ty === b.ty);
  if (fx) fx.kind = kind;
  else state.chestFx.push({ tx: b.tx, ty: b.ty, t: 0, kind });
  bumpMoveSound(state, 'chestopen'); // Schloss + Deckel knarrt
  if (!itemAllowed(state, kind, p.id)) {
    state.message = `${p.name}: Schatztruhe – ${kind === 'dose' ? '🥫 Dose' : '🪙 Münzen'} für dich aus (Item-Regeln)`;
    return true;
  }
  if (!state.itemFlights) state.itemFlights = [];
  const fromX = b.tx * UNIT + UNIT / 2, fromY = b.ty * UNIT + UNIT * 0.4;
  if (kind === 'dose') {
    state.itemFlights.push({ kind, playerId: p.id, fromX, fromY,
      t: 0, dur: CHEST_SPEC.flightSeconds, delay: CHEST_SPEC.firstDelay,
      index: 0, total: 1 });
    p.catchT = CHEST_SPEC.firstDelay + CHEST_SPEC.flightSeconds;
    state.message = `${p.name}: 🧰 Truhe auf – 🥫 Dose fliegt in die Hand …`;
  } else {
    for (let i = 0; i < CHEST_SPEC.coinCount; i++)
      state.itemFlights.push({ kind: 'coin', playerId: p.id, fromX, fromY,
        t: 0, dur: CHEST_SPEC.flightSeconds,
        delay: CHEST_SPEC.firstDelay + i * CHEST_SPEC.coinGap,
        index: i, total: CHEST_SPEC.coinCount });
    p.catchT = CHEST_SPEC.firstDelay + CHEST_SPEC.coinGap +
      CHEST_SPEC.flightSeconds;
    state.message = `${p.name}: 🧰 Truhe auf – 🪙 2 Münzen nacheinander in die Hand …`;
  }
  return true;
}
export function resetRound(state) {
  // Random Map: naechste Runde = neue Map, nie direkt dieselbe.
  if (state.randomMap) {
    const next = randomMapForRound(state.seed, state.round || 1,
      state.mapId);
    state.map = setActiveMap(next);
    state.mapId = next.id; state.mapName = next.name;
    // BG der naechsten Random-Map schon in der Pause laden.
    try { preloadMatchAssets({ deco: next.theme?.deco,
      characters: state.players.map(pl => pl.charId) }); } catch {}
  } else setActiveMap(state.map || state.mapId || 'arena');
  const map = state.map;
  state.players = state.players.map((old, id) => {
    const tile = map?.spawns?.[id] ?? [5,34,12,27][id] ?? 5;
    const p = makePlayer(id, tile * UNIT + 6);
    p.y = surfaceYAtTile(tile) - p.h;
    resolveTerrainOverlap(state, p);
    p.name = old.name; p.color = old.color; p.kos = old.kos; p.out=false;
    p.charId = old.charId; p.percent = startPercentOf(state);
    p.roundWins = old.roundWins || 0;
    p.victoryT = old.victoryT || 0;
    p.lives = state.livesSetting ?? 5;
    p.invuln = 1.5;
    return p;
  });
  state.projectiles = []; state.bombs = []; state.explosions = [];
  state.droppedSprites = []; state.emptyCans = []; state.usedItems = new Map();
  state.blockBumps = new Map(); state.itemFlights = []; state.chestFx = [];
  state.brokenBlocks = new Map(); state.blockBreakFx = [];
  state.blockHits = new Map(); state.blockCrackFx = []; syncBrokenBlocks(state);
  state.enemies = makeEnemies(map, state.enemyCount ?? 0, map?.spawns || [5,34], state.enemyLevel, state.portalPairCount);
  state.portals = portalPairsForMap(map, state.portalPairCount);
  state.portalFx = [];
  state.deathHoles = deathHolesForMap(map, true, state.portalPairCount);
  state.deathFx = []; state.deathFlames = [];
  if (state.randomMap)
    state.coins = coinsForMap(map, state.settings?.coinCount ?? 12);
  else for (const coin of state.coins || []) { coin.taken = false; coin.respawnT = 0; }
  const tiles = map?.sprites?.length ? map.sprites : ARENA.sprites;
  const [tx, ty] = tiles[Math.floor(tiles.length / 2)] || [20,5];
  state.sprite = { x:tx*UNIT+UNIT/2, y:ty*UNIT+UNIT/2, r:26,
    active:true, respawnT:0, spawnIndex:Math.floor(tiles.length/2) };
  state.sphere = { x:state.sprite.x, y:state.sprite.y, r:16 };
  state.hitstopT = 0;
  state.killFx = null; state.killFxQueue = [];
}
export const ROUND_ANIM_SECONDS = 2.6;
export function winRound(state, winner, reason = '') {
  if (!winner || state.over || state.roundIntermission) return false;
  winner.roundWins = (winner.roundWins || 0) + 1;
  winner.victoryT = ROUND_ANIM_SECONDS; // Victory-State (Audit A)
  state.roundWinner = winner;
  const need = state.roundsToWin || 1;
  const matchOver = winner.roundWins >= need;
  // Punkt-Animation (Leon, 2026-12-29): erst klar zeigen, wer
  // gerade einen Punkt gemacht hat (Character selbst, Name,
  // Punktestand), danach Weiter/Beenden-Menue, dann naechste
  // Runde. Deterministisch in der Sim (Online-Lockstep):
  // Animation laeuft feste Zeit, Weiter kommt als Sprung-
  // Eingabe eines echten Spielers durch den Input-Kanal.
  state.roundIntermission = {
    winnerId: winner.id, winnerName: winner.name,
    charId: winner.charId, color: winner.color,
    score: state.players.map(pl => pl.roundWins || 0),
    matchOver, t: 0, phase: 'anim',
  };
  state.pointCount = (state.pointCount || 0) + 1;
  if (matchOver) {
    state.over = true; state.winner = winner;
    state.message = `${winner.name} gewinnt das Match ${state.players.map(pl=>pl.roundWins||0).join(':')}!${reason ? ' ' + reason : ''}`;
  } else {
    const score = state.players.map(pl=>pl.roundWins||0).join(':');
    state.round = (state.round || 1) + 1;
    resetRound(state);
    state.message = `${winner.name} gewinnt die Runde! Match ${score} · Runde ${state.round}` +
      (state.randomMap ? ` · 🎲 ${state.mapName}` : '') +
      ` – ${need} Rundensiege zum Match`;
  }
  return true;
}
export function intermissionHumanSlots(state) {
  if (state.mode === 'online')
    return [0, 1].filter(i => !state.players[i]?.away);
  if (Array.isArray(state.botSlots))
    return state.players.map((_, i) => i)
      .filter(i => !state.botSlots.includes(i));
  return state.mode === 'cpu' ? [0]
    : state.players.map((_, i) => i);
}
export function handleKO(state, attacker, victim) {
  if (!victim || state.over) return false;
  if (attacker && !attacker.isEnemy) attacker.kos = (attacker.kos || 0) + 1;
  // Sprite-Drop passiert beim Prozent-Treffer selbst (Leon,
  // 2026-12-28), auch beim toedlichen - hier kein zweiter Drop.
  const infinite = (state.livesSetting ?? victim.lives) >= 100;
  if (!infinite) victim.lives = Math.max(0, (victim.lives ?? state.livesSetting ?? 5) - 1);
  const livesText = infinite ? '∞ Leben' : `${victim.lives} Leben übrig`;
  if (!infinite && victim.lives <= 0) {
    victim.out = true; victim.percent = 0;
    const alive = state.players.filter(pl => !pl.out);
    state.message = `${victim.name} hat keine Leben mehr und ist raus!`;
    if (alive.length <= 1)
      return winRound(state, alive[0] || attacker, `(${livesText})`);
    victim.x = -9999; victim.y = -9999; victim.vx = victim.vy = 0;
    return true;
  }
  const tile = state.map?.spawns?.[victim.id] ?? [5,34,12,27][victim.id] ?? 5;
  const keep = { kos:victim.kos, sprites:victim.sprites, coins:victim.coins,
    cans:victim.cans, name:victim.name, color:victim.color,
    charId:victim.charId, percent:startPercentOf(state),
    lives:victim.lives, roundWins:victim.roundWins || 0 };
  Object.assign(victim, makePlayer(victim.id, tile * UNIT + 6), keep);
  victim.y = surfaceYAtTile(tile) - victim.h;
  resolveTerrainOverlap(state, victim);
  // 3 s Time-Cooldown nach jedem Tod (Leon online-99):
  // sichtbar am Spawn mit 3/2/1, jede Sekunde Tick-Sound,
  // nicht steuer-/treffbar, danach Respawn-Sound + Invuln.
  victim.respawnWaitT = RESPAWN_SPEC.seconds;
  victim.respawnShown = RESPAWN_SPEC.seconds;
  victim.invuln = RESPAWN_SPEC.seconds + RESPAWN_SPEC.invulnAfter;
  victim.vx = 0; victim.vy = 0; victim.grounded = true;
  bumpMoveSound(state, 'respawntick');
  state.message = `${attacker?.name || 'K.O.'} K.O. an ${victim.name}! (${livesText}) · Respawn in 3 s`;
  return true;
}
export function resetMapObjects(state) {
  // Sprite einsammeln (Leon): ALLE Map-Objekte zuruecksetzen,
  // nur die Spieler selbst nicht (Position, Prozent, Leben,
  // Sprites, gespeicherte Ladung, Zustaende bleiben).
  setActiveMap(state.map || state.mapId || 'arena');
  state.brokenBlocks = new Map(); state.blockBreakFx = [];
  state.blockHits = new Map(); state.blockCrackFx = [];
  state.blockBumps = new Map(); state.itemFlights = []; state.chestFx = [];
  syncBrokenBlocks(state); // kaputte Bloecke sofort wieder da
  state.usedItems = new Map(); // Truhen zu + Loot zurueck (Sprite-Reset)
  for (const coin of state.coins || []) {
    coin.taken = false; coin.respawnT = 0; // alle Muenzen zurueck
  }
  state.enemies = makeEnemies(state.map, state.enemyCount ?? 0,
    state.map?.spawns || [5, 34], state.enemyLevel,
    state.portalPairCount); // Gegner auf Spawn
  state.emptyCans = []; state.projectiles = [];
  state.bombs = []; state.explosions = [];
  state.droppedSprites = []; // andere gedroppte Sprites sind Objekte
  if (state.sprite) { state.sprite.lassoBy = -1;
    state.sprite.lassoWrapped = false; }
  for (const pl of state.players) if (pl.lassoPulling)
    clearSpriteLasso(state, pl);
  // Niemand wird in einen wiedererscheinenden Block eingeklemmt:
  for (const pl of state.players) resolveTerrainOverlap(state, pl);
}
// Sound-Audit (Leon, 2026-12-29): jede Animation/Bewegung
// hat einen passenden Sound. Zaehler hier, Abspielen in
// frame() mit Sounds-Lautstaerke, nicht zu laut.
export const HEAD_BONK_BALL_SECONDS = 0.18;
// Block-Ball (Leon 2026-12-29): Springt der Character gegen
// einen Block und erreicht ihn mit dem Kopf, wird er IMMER
// selbst zum Ball - ganz oben an seiner Hitbox, damit man
// sieht: der Ball loest den Block aus. Der Block geht dabei
// minimal hoch (Bump). Item fliegt in die Hand, Muenze wird
// eingesteckt, Dose wie immer getrunken. Nur Animation,
// Hitbox und Physik unveraendert, kein Stuck im Block.
export const BLOCK_BALL_SPEC = Object.freeze({
  seconds: HEAD_BONK_BALL_SECONDS, ballR: 24,
  bumpSeconds: 0.34, bumpPx: 7,
  flightSeconds: 0.38, pocketSeconds: 0.42,
});
export function blockBallPose(p) {
  const r = BLOCK_BALL_SPEC.ballR;
  // Leon-Korrektur 2026-12-29 14:50: Kein Boden->Block-Flug
  // und kein Aussehen wie ein Sprung gegen den Block. Nur im
  // Kontaktmoment kurz Ball direkt an der Blockunterseite
  // (Ball-Oberkante = Blockunterseite = Hitbox-Oberkante),
  // direkt danach wieder normaler Character.
  const blockBottomY = Number.isFinite(p.headBonkBlockBottomY)
    ? p.headBonkBlockBottomY : p.y;
  const dur = p.headBonkBallDur || HEAD_BONK_BALL_SECONDS;
  const progress = p.headBonkBallT > 0
    ? Math.max(0, Math.min(1, 1 - p.headBonkBallT / dur)) : 0;
  return { cx: p.x + p.w / 2, cy: blockBottomY + r, r,
    top: blockBottomY, bottom: blockBottomY + 2 * r,
    progress, lift: 0, blockBottomY };
}
export function triggerHeadBonkBall(state, p, b = null) {
  if (!p || p.out) return false;
  p.headBonkBallT = HEAD_BONK_BALL_SECONDS;
  p.headBonkBallDur = HEAD_BONK_BALL_SECONDS;
  // Nur Kontaktpose am Block, keine Flugbahn vom Boden.
  delete p.headBonkGroundY;
  p.headBonkBlockBottomY = b && Number.isFinite(b.y)
    ? b.y + (b.h || UNIT) : p.y;
  p.headBonkSpin = 0;
  if (b && Number.isFinite(b.tx) && Number.isFinite(b.ty)) {
    if (!state.blockBumps) state.blockBumps = new Map();
    state.blockBumps.set(`${b.tx},${b.ty}`,
      { t: BLOCK_BALL_SPEC.bumpSeconds, ch: b.ch });
    p.headBonkBlock = `${b.tx},${b.ty}`;
  }
  bumpMoveSound(state, 'blockbump'); // Block geht minimal hoch
  bumpMoveSound(state, 'headbonk');
  return true;
}
export function blockBumpOffset(state, tx, ty) {
  const bump = state?.blockBumps instanceof Map
    ? state.blockBumps.get(`${tx},${ty}`) : null;
  if (!bump) return 0;
  const prog = 1 - bump.t / BLOCK_BALL_SPEC.bumpSeconds;
  return -Math.sin(Math.max(0, Math.min(1, prog)) * Math.PI) *
    BLOCK_BALL_SPEC.bumpPx; // minimal hoch, dann zurueck
}
export function catchHandPose(p) {
  // Eigene Fanghand vor der Brust (Character selbst, Leon)
  const f = p.face || 1;
  return { shoulder: { x: p.x + p.w / 2 - f * 10, y: p.y + DUMMY.shoulderY + 2 },
    elbow: { x: p.x + p.w / 2 + f * 4, y: p.y + 52 },
    hand: { x: p.x + p.w / 2 + f * 24, y: p.y + 40 } };
}
export function pocketPose(p) {
  // Eigener Arm steckt die Muenze in die Hufttasche (Leon):
  // Hand vor der Brust -> Tasche an der Huefte, Muenze in Hand.
  const f = p.face || 1, cx = p.x + p.w / 2;
  const prog = Math.max(0, Math.min(1,
    1 - (p.pocketT || 0) / BLOCK_BALL_SPEC.pocketSeconds));
  const t = prog * prog * (3 - 2 * prog);
  const lerp = (a, b) => a + (b - a) * t;
  const hand = { x: cx + f * lerp(24, 9), y: p.y + lerp(40, 63) };
  return { progress: prog,
    shoulder: { x: cx - f * 10, y: p.y + DUMMY.shoulderY + 2 },
    elbow: { x: cx + f * lerp(4, -2), y: p.y + lerp(52, 58) },
    hand, coinGrip: { ...hand },
    pocket: { x: cx + f * 9, y: p.y + 63 } };
}
export function itemFlightPose(state, flight) {
  const p = state.players[flight.playerId];
  if ((flight.delay || 0) > 0)
    return { progress: 0, x: flight.fromX, y: flight.fromY,
      hand: p ? catchHandPose(p).hand : { x: flight.fromX, y: flight.fromY },
      waiting: true };
  const prog = Math.max(0, Math.min(1, flight.t / flight.dur));
  const t = prog * prog * (3 - 2 * prog);
  const hand = p ? catchHandPose(p).hand
    : { x: flight.fromX, y: flight.fromY };
  const fromX = nearestLoopX(flight.fromX, hand.x);
  // Bogen: aus dem Block heraus hoch, dann in die Hand
  const arc = Math.sin(prog * Math.PI) * 34;
  return { progress: prog,
    x: fromX + (hand.x - fromX) * t,
    y: flight.fromY + (hand.y - flight.fromY) * t - arc,
    hand };
}
export function updateBlockBallFx(state, dt) {
  if (!(state.blockBumps instanceof Map))
    state.blockBumps = new Map(Object.entries(state.blockBumps || {}));
  if (state.blockBumps) for (const [key, bump] of [...state.blockBumps]) {
    bump.t -= dt;
    if (bump.t <= 0) state.blockBumps.delete(key);
  }
  for (const p of state.players || []) {
    if ((p.catchT || 0) > 0) p.catchT = Math.max(0, p.catchT - dt);
    if ((p.pocketT || 0) > 0) p.pocketT = Math.max(0, p.pocketT - dt);
  }
  // Offene Truhen bleiben offen (Leon 16:40): Die FX wird
  // nicht mehr entfernt, die Zeit bleibt am offenen Zustand
  // stehen - bis zum Sprite-/Runden-Reset.
  if (state.chestFx?.length)
    for (const fx of state.chestFx)
      fx.t = Math.min(CHEST_SPEC.openSeconds, fx.t + dt);
  if (!state.itemFlights?.length) return;
  state.itemFlights = state.itemFlights.filter(flight => {
    if ((flight.delay || 0) > 0) { // Truhe erst oeffnen lassen
      flight.delay -= dt;
      if (flight.delay <= 0) bumpMoveSound(state, 'itemfly');
      return true;
    }
    flight.t += dt;
    if (flight.t < flight.dur) return true;
    const p = state.players[flight.playerId];
    if (!p) return false;
    bumpMoveSound(state, 'itemcatch'); // in der Hand gelandet
    if (flight.kind === 'dose') giveDose(state, p); // wie immer trinken
    else {
      // Jede Muenze einzeln: fangen, wegstecken (Leon)
      collectCoin(state, p);
      bumpMoveSound(state, 'pocket');
      if (!state.message.includes('Power-Dose'))
        state.message = flight.index + 1 < (flight.total || 1)
          ? `${p.name}: 🪙 Münze 1/2 weggesteckt (${p.coins}/8) …`
          : `${p.name}: 🧰 Schatztruhe 🪙 +2 Münzen (${p.coins}/8)`;
    }
    return false;
  });
}
// Sakurai Sound-Hierarchie: KO > Hit > Special > Explosion >
// Dodge > Whiff > Jump. Bei voller Queue verdraengen
// wichtigere Sounds unwichtigere statt umgekehrt.
export const SOUND_PRIORITY = Object.freeze({
  ko: 7, bell: 7, smash: 6, hit: 6, drill: 6, parry: 6,
  special: 5, missile: 5, charge: 5, bomb: 4, explosion: 4,
  dodge: 3, shieldblock: 6, throwdown: 6, whiff: 2,
  swoosh: 2, jump: 1 });
// Eine Quelle (music.js sfxPriorityFor): Queue-Verdraengung
// hier und Gain/Stimmen-Planung dort muessen dieselbe
// Hierarchie sehen, sonst wird ein Grab-Sound wie ein Whiff
// verdraengt, aber wie ein Dodge geplant (21 Arten liefen
// auseinander). SOUND_PRIORITY oben bleibt die Anker-Tabelle
// der Stufen und stimmt mit der Funktion ueberein (Test).
export const soundPriorityFor = sfxPriorityFor;
// Pixel-Sounds (Maps/Sound-Runde, SFX-Seite in basic.js,
// weil music.js orchestral ohne Bit-Oszillatoren bleibt):
// Belohnungs-/Level-Arten
// klingen als gestufte Square-Wave-Arpeggien (Retro-Pixel)
// statt als glatter Sine-Sweep wie Kampf/Bewegung. Stufen
// sind diskrete Frequenzen ohne Glide, kurze Huellkurve je
// Stufe. Gain kommt weiter aus planSfxQueue (Hierarchie),
// die Pixel-Schicht aendert nur die Klangfarbe, nie den Pegel
// ueber eine wichtigere Art. [Frequenzen..., Schritt-Sekunden]
export const PIXEL_SOUND_SPEC = Object.freeze({
  coin:        Object.freeze({ notes:[988, 1319, 1568], step:0.045 }),
  pocket:      Object.freeze({ notes:[1319, 1568], step:0.04 }),
  coindose:    Object.freeze({ notes:[988, 1319, 1568, 2093], step:0.05 }),
  coinrespawn: Object.freeze({ notes:[1568, 2093], step:0.04 }),
  enemycoin:   Object.freeze({ notes:[988, 1568, 2093], step:0.045 }),
  spritespawn: Object.freeze({ notes:[784, 1047, 1568], step:0.06 }),
  spritesteal: Object.freeze({ notes:[1568, 1175, 784], step:0.05 }),
  respawntick: Object.freeze({ notes:[1319], step:0.09 }),
});
// Reiner Spielplan einer Pixel-Art (Node-testbar): Stufen mit
// Startzeit/Frequenz/Dauer, Square-Wave, kein Glide.
export function pixelSoundPlan(kind) {
  const spec = PIXEL_SOUND_SPEC[kind];
  if (!spec) return null;
  return spec.notes.map((freq, i) => ({
    freq, at: i * spec.step, dur: spec.step * 1.6,
    type: 'square', glide: false }));
}

export function bumpMoveSound(state, kind) {
  if (!state) return;
  // Kein Doppel-Wurf-Sound (Audit 2026-12-31): Richtungs-
  // Wurf (throwforward/...) bzw. grabrelease liefen schon,
  // der generische 'throw' aus dem Holding-Diff kam im
  // selben Frame obendrauf. Spezifisch schlaegt generisch.
  if (kind === 'throw' && state.moveSoundQueue?.some(q =>
      /^(throw|grabrelease|airthrow)/.test(q))) return;
  state.moveSoundKind = kind;
  state.moveSoundCount = (state.moveSoundCount || 0) + 1;
  if (!state.moveSoundQueue) state.moveSoundQueue = [];
  if (state.moveSoundQueue.length < 32) state.moveSoundQueue.push(kind);
  else {
    // Voll: unwichtigsten Sound verdraengen, wenn neuer
    // wichtiger ist (KO/Hit gehen nie verloren).
    let lowI = 0, lowP = Infinity;
    state.moveSoundQueue.forEach((q, i) => {
      const pr = soundPriorityFor(q);
      if (pr < lowP) { lowP = pr; lowI = i; }
    });
    if (soundPriorityFor(kind) > lowP)
      state.moveSoundQueue[lowI] = kind;
  }
}
export function collectSprite(state, p, kind = 'new') {
  clearSpriteLasso(state, p);
  p.sprites = (p.sprites || 0) + 1;
  // Essen (Leon, 2026-12-29): Character isst die Sprite,
  // Schluck-Sound, sie leuchtet kurz im Magen auf (Bling).
  // STEHENDE SOUND-REGEL (Leon): immer passender Sound zu
  // einer Animation; Leon meldet sich, wenn er nicht gefaellt.
  p.eatT = 0.6; state.eatCount = (state.eatCount || 0) + 1;
  // Reset NUR bei neuer (gespawnter) Sprite, nicht gedroppt (Leon).
  if (kind === 'new') resetMapObjects(state);
  state.message = `${p.name}: ✨ Sprite! (${p.sprites}/${state.spritesToWin || 5})` +
    (kind === 'new' ? ' · Map-Objekte zurückgesetzt' : '');
  if (p.sprites >= (state.spritesToWin || 5))
    winRound(state, p, `(${p.sprites} Sprites)`);
}

// Leere Dosen (Leon, wie 1.0 + Tritt): Nach dem Trinken wirft der
// Character die Dose weg, sie bleibt 5 s liegen, kann seitlich
// getreten werden und stunnt einen getroffenen Gegner 0,2 s
// (kein Prozent-Schaden). Schild blockt mit Glow/Shrink.
export function updateEmptyCans(state, dt) {
  if (!state.emptyCans) state.emptyCans = [];
  setActiveMap(state.map || state.mapId || 'arena');
  for (const p of state.players) {
    if ((p.eatT || 0) > 0) p.eatT = Math.max(0, p.eatT - dt);
    if ((p.vomitT || 0) > 0) p.vomitT = Math.max(0, p.vomitT - dt);
    if ((p.drinkT || 0) > 0) {
      p.drinkT = Math.max(0, p.drinkT - dt);
      if (p.drinkT === 0) {
        const throwHand = drinkPose({ ...p, drinkT: 0 }).hand;
        state.emptyCans.push({
          x: wrapX(throwHand.x), y: throwHand.y,
          w: 22, h: 28, vx: p.face * 265 + (p.vx || 0) * 0.3, vy: -250,
          life: DOSE_SPEC.emptyLife, rot: 0, vr: p.face * 9,
          owner: p.id, kickedBy: -1, armed: false, grounded: false,
        });
        if ((p.drinkQueue || 0) > 0) {
          p.drinkQueue -= 1; p.drinkT = DOSE_SPEC.drinkTime;
        }
      }
    }
  }
  const solidAt = (x, y) => {
    const b = blockAt(Math.floor(x / UNIT), Math.floor(y / UNIT));
    return b && b.solid ? b : null;
  };
  state.emptyCans = state.emptyCans.filter(can => {
    can.life -= dt;
    if (can.life <= 0) { bumpMoveSound(state, 'canexpire'); return false; }
    can.vy = Math.min(900, can.vy + 1450 * dt);
    can.x = wrapX(can.x + can.vx * dt);
    can.y += can.vy * dt;
    can.rot += can.vr * dt;
    // Boden: aufsetzen, abprallen, ausrollen
    const below = solidAt(can.x, can.y + can.h / 2);
    can.grounded = false;
    if (below && can.vy >= 0) {
      can.y = Math.floor((can.y + can.h / 2) / UNIT) * UNIT - can.h / 2;
      if (can.vy > 220) { bumpMoveSound(state, 'canland'); can.vy = -can.vy * 0.42; can.vx *= 0.7; }
      else {
        can.vy = 0; can.grounded = true;
        can.vx *= Math.max(0, 1 - 3.2 * dt);
        if (Math.abs(can.vx) < 12) can.vx = 0;
        can.vr = can.vx / 11;
      }
    }
    // Wand seitlich: abprallen
    const side = solidAt(can.x + Math.sign(can.vx) * can.w / 2, can.y);
    if (side && !side.oneWay && Math.abs(can.vx) > 30) {
      can.vx = -can.vx * 0.5; can.vr = can.vx / 11;
    }
    if (can.y > WORLD.h + 60) return false;
    // Getretene Dose ist ein Angriff: Truhe aktivieren
    // (Loot fuer den Treter), Dose verschwindet (Leon 21:32).
    if (can.armed && Math.abs(can.vx) > 120 &&
        activateItemBlocksInBox(state,
          { x: can.x - can.w / 2, y: can.y - can.h / 2,
            w: can.w, h: can.h },
          state.players[can.kickedBy]))
      return false;
    // Seitlich treten: Character laeuft gegen die liegende Dose
    for (const p of state.players) {
      if (p.out || p.coffinT > 0 || p.respawnWaitT > 0) continue;
      const dx = loopDelta(p.x + p.w / 2, can.x);
      const overlap = Math.abs(dx) < p.w / 2 + can.w / 2 &&
        can.y + can.h / 2 > p.y + p.h * 0.45 &&
        can.y - can.h / 2 < p.y + p.h + 4;
      if (!overlap) continue;
      if (can.armed && Math.abs(can.vx) > 120 && p.id !== can.kickedBy) {
        // Getretene Dose trifft Gegner: 0,2 s Stun, kein Prozent
        if (dodgeInvulnerable(p)) continue;
        const dir = Math.sign(can.vx) || 1;
        if (p.shielding && p.shieldBreakT <= 0) {
          const kicker = state.players[can.kickedBy] || p;
          hurt(state, kicker, p, dir,
            { percentDamage: 0, shieldDamage: 3, x: 120, y: -60 });
        } else {
          bumpMoveSound(state, 'canstun');
          p.canStunT = DOSE_SPEC.emptyStun;
          p.vx = dir * 160; p.attackT = 0; p.charging = false;
          p.shielding = false; p.ducking = false;
          state.message = `${p.name}: 🥫 Leere Dose! 0,2 s gestunnt`;
        }
        return false; // Dose verschwindet nach dem Treffer
      }
      const moving = Math.abs(p.vx || 0) > 40;
      if ((can.grounded || Math.abs(can.vx) < 60) && moving &&
          Math.sign(p.vx) === Math.sign(dx || p.face)) {
        const dir = Math.sign(p.vx) || p.face || 1;
        can.vx = dir * DOSE_SPEC.kickVx + p.vx * 0.3;
        can.vy = DOSE_SPEC.kickVy;
        can.grounded = false; can.armed = true; can.kickedBy = p.id;
        can.vr = dir * 12;
        can.x = wrapX(can.x + dir * (p.w / 2 + can.w / 2 + 2 - Math.abs(dx)));
        bumpMoveSound(state, 'cankick');
        state.message = `${p.name} tritt die leere Dose!`;
      }
    }
    return true;
  });
}

function updateCollectibles(state, dt) {
  setActiveMap(state.map || state.mapId || 'arena');
  if (!state.usedItems) state.usedItems = new Map();
  // Kein Truhen-Reload (Leon 16:40): geoeffnete Truhen
  // bleiben offen und leer, bis eine neue Sprite die Map
  // zuruecksetzt (resetMapObjects leert usedItems).
  for (const p of state.players) {
    if (p.powerT > 0) { p.powerT -= dt; if (p.powerT <= 0) p.powerHits = 0; }
    if ((p.doseHealT || 0) > 0) p.doseHealT = Math.max(0, p.doseHealT - dt);
  }
  const touches = (p, x, y, r) => {
    if (p.out || p.respawnWaitT > 0 || p.away) return false;
    const cx = nearestLoopX(x, p.x + p.w / 2);
    return Math.abs(cx - (p.x + p.w / 2)) < p.w / 2 + r &&
      y > p.y - r && y < p.y + p.h + r;
  };
  for (const coin of state.coins || []) {
    if (coin.taken) {
      coin.respawnT -= dt;
      if (coin.respawnT <= 0) { coin.taken = false;
        bumpMoveSound(state, 'coinrespawn'); }
      continue;
    }
    const p = state.players.find(pl => itemAllowed(state,'coin',pl.id) && touches(pl, coin.x, coin.y, coin.r));
    if (p) { coin.taken = true; coin.respawnT = 15; collectCoin(state, p); }
  }
  // Sprite-Lasso: eingewickelte Sprite straff an den Besitzer
  // ziehen (auch Luft). Noch NICHT gutgeschrieben - erst an
  // seiner Hitbox; beruehrt ein anderer sie vorher, stiehlt er.
  for (const c of spriteLassoCandidates(state)) {
    const owner = state.players[c.obj.lassoBy];
    if ((c.obj.lassoBy ?? -1) < 0) continue;
    if (!owner || owner.out || owner.coffinT > 0 || owner.away) {
      c.obj.lassoBy = -1; c.obj.lassoWrapped = false;
      if (owner) clearSpriteLasso(state, owner);
      continue;
    }
    const tx = owner.x + owner.w / 2, ty = owner.y + 42;
    const dx = loopDelta(c.obj.x, tx), dy = ty - c.obj.y;
    const dist = Math.hypot(dx, dy) || 1;
    const stepLen = Math.min(dist, SPRITE_LASSO_SPEC.pullSpeed * dt);
    c.obj.x = wrapX(c.obj.x + dx / dist * stepLen);
    c.obj.y += dy / dist * stepLen;
    if (c.kind === 'dropped') {
      c.obj.vx = dx / dist * SPRITE_LASSO_SPEC.pullSpeed;
      c.obj.vy = dy / dist * SPRITE_LASSO_SPEC.pullSpeed;
    }
    if (c.kind === 'sprite' && state.sphere) {
      state.sphere.x = c.obj.x; state.sphere.y = c.obj.y; }
  }
  const sprite = state.sprite;
  if (sprite) {
    if (!sprite.active) {
      sprite.respawnT -= dt;
      if (sprite.respawnT <= 0) {
        const tiles = state.map?.sprites?.length ? state.map.sprites : ARENA.sprites;
        // Naechster Sprite an anderer Stelle (deterministisch rotieren)
        sprite.spawnIndex = (sprite.spawnIndex + 3) % tiles.length; // +3 teilerfremd zu 10/7: alle Spots (online-125)
        const [tx, ty] = tiles[sprite.spawnIndex];
        sprite.x = tx * UNIT + UNIT / 2; sprite.y = ty * UNIT + UNIT / 2;
        sprite.active = true;
        bumpMoveSound(state, 'spritespawn');
        state.sphere = { x: sprite.x, y: sprite.y, r: 16 };
      }
    } else {
      // Lasso: Dieb vor Besitzer pruefen (Stehlen vor Erreichen)
      const ownerId = sprite.lassoBy ?? -1;
      const p = (ownerId >= 0
        ? state.players.find(pl => pl.id !== ownerId &&
            touches(pl, sprite.x, sprite.y, sprite.r)) ||
          state.players.find(pl => pl.id === ownerId &&
            touches(pl, sprite.x, sprite.y, sprite.r))
        : state.players.find(pl => touches(pl, sprite.x, sprite.y, sprite.r)));
      if (p) {
        const stolen = ownerId >= 0 && p.id !== ownerId;
        sprite.active = false; sprite.respawnT = 2.5;
        sprite.lassoBy = -1; sprite.lassoWrapped = false;
        collectSprite(state, p);
        if (stolen) { bumpMoveSound(state, 'spritesteal'); state.message =
          `${p.name} stiehlt die Sprite aus dem Lasso! (${p.sprites}/${state.spritesToWin || 5})`; }
      }
    }
  }
  for (const drop of state.droppedSprites || []) {
    drop.age += dt;
    if ((drop.lassoBy ?? -1) < 0) {
      drop.vy = Math.min(700, drop.vy + 1500 * dt);
      drop.x = wrapX(drop.x + drop.vx * dt); drop.y += drop.vy * dt;
      const floor = floorYBelow(drop.x, drop.y) - drop.r;
      if (drop.y > floor) { if (drop.vy > 260)
          bumpMoveSound(state, 'spritedrop');
        drop.y = floor; drop.vy *= -0.35; drop.vx *= 0.7; }
    } // im Lasso: Zug oben bewegt sie, keine Schwerkraft
    if (drop.age > 0.7 || (drop.lassoBy ?? -1) >= 0) {
      const ownerId = drop.lassoBy ?? -1;
      const p = (ownerId >= 0
        ? state.players.find(pl => pl.id !== ownerId &&
            touches(pl, drop.x, drop.y, drop.r)) ||
          state.players.find(pl => pl.id === ownerId &&
            touches(pl, drop.x, drop.y, drop.r))
        : state.players.find(pl => touches(pl, drop.x, drop.y, drop.r)));
      if (p) {
        const stolen = ownerId >= 0 && p.id !== ownerId;
        drop.taken = true; drop.lassoBy = -1; drop.lassoWrapped = false;
        collectSprite(state, p, 'dropped');
        if (stolen) { bumpMoveSound(state, 'spritesteal'); state.message =
          `${p.name} stiehlt die Sprite aus dem Lasso! (${p.sprites}/${state.spritesToWin || 5})`; }
      }
    }
  }
  for (const d of state.droppedSprites || [])
    if (!d.taken && d.age >= 20 && (d.lassoBy ?? -1) >= 0) {
      const ow = state.players.find(pl => pl.id === d.lassoBy);
      if (ow) { ow.spriteLassoMode = false; ow.lassoPulling = false;
        ow.lassoTargetKind = ''; ow.lassoTargetId = 0; }
      d.lassoBy = -1; d.lassoWrapped = false; }
  state.droppedSprites = (state.droppedSprites || []).filter(d => !d.taken && d.age < 20);
}

// Todesfall (Leon): Wer in ein offenes Loch faellt, verliert
// erst ein Leben, wenn er ganz unten durchgefallen und am
// unteren Bildschirmrand nicht mehr zu sehen ist (Oberkante
// unter deathHoleDeathY; die Kamera macht dabei nichts
// und bleibt normal stehen, Leon 16:47). Bis
// dahin Rettung per Wand-/Doppelsprung moeglich. Gegner drehen an
// der Kante um (Patrouille), Gefallene respawnen. Gedroppte
// Sprites werden aus dem Schacht herausgeschleudert, damit
// sie nie unerreichbar unten liegen.
export function updateDeathZones(state, dt) {
  if (!state) return false;
  setActiveMap(state.map || state.mapId || 'arena');
  state.deathFlames = (state.deathFlames || [])
    .filter(fx => (fx.t -= dt) > 0);
  let died = false;
  for (const p of state.players || []) {
    const edge = deathZoneFor(p);
    if (!edge) continue;
    const dir = Math.sign(p.vx) || p.face || 1;
    const hole = edge === 'bottom'
      ? deathHoleForPlayer(state, p) : null;
    state.deathFlames.push({ x: hole ? hole.cx
        : wrapX(p.x + p.w / 2), edge, dir,
      t: DEATH_ZONE_SPEC.flameSeconds,
      seed: (state.deathCount || 0) * 37 + p.id * 11 });
    state.deathCount = (state.deathCount || 0) + 1;
    bumpMoveSound(state, 'deathflame');
    bumpMoveSound(state, 'deathfall');
    const foe = foeFor(state, p);
    handleKO(state, foe && foe !== p ? foe : null, p);
    if (!state.over && !state.roundIntermission)
      state.message = edge === 'bottom'
        ? (hole ? `${p.name} ist ins Todesloch gefallen!`
          : `${p.name} ist unten aus dem Bild gefallen!`)
        : `${p.name} ist oben aus dem Bild geflogen!`;
    died = true;
  }
  return died;
}
export function updateDeathHoles(state, dt) {
  if (!state) return false;
  setActiveMap(state.map || state.mapId || 'arena');
  if (!state.deathHoles) state.deathHoles = deathHolesForMap(state.map, true, state.portalPairCount);
  state.deathFx = (state.deathFx || []).filter(fx => (fx.t -= dt) > 0);
  const holes = state.deathHoles;
  if (!holes.length) return false;
  const inHole = (cx, openOnly = true) => holes.find(h =>
    (!openOnly || deathHoleOpen(state, h)) &&
    Math.abs(loopDelta(h.cx, cx)) < h.w / 2);
  let died = false;
  for (const p of state.players || []) {
    if (p.out || p.away || p.coffinT > 0 || p.respawnWaitT > 0) continue;
    const hole = inHole(p.x + p.w / 2);
    if (!hole) continue;
    if (p.y >= deathHoleDeathY(hole) && p.vy >= 0) {
      state.deathFx.push({ x: hole.cx, y: hole.top, t: 0.8 });
      state.deathCount = (state.deathCount || 0) + 1;
      bumpMoveSound(state, 'deathfall');
      const foe = foeFor(state, p);
      handleKO(state, foe && foe !== p ? foe : null, p);
      if (!state.over && !state.roundIntermission)
        state.message = `${p.name} ist ins Todesloch gefallen!`;
      died = true;
    }
  }
  for (const e of state.enemies || []) {
    if (e.state === 'dead' || e.type !== 'ground') continue;
    if (inHole(e.x + e.w / 2) && e.y >= deathHoleDeathY(inHole(e.x + e.w / 2))) {
      e.state = 'dead'; e.hp = 0; e.deathT = 0.45; e.respawnT = 8;
    }
  }
  for (const drop of state.droppedSprites || []) {
    const hole = inHole(drop.x);
    if (hole && drop.y > hole.top + 10) {
      drop.vy = -720;
      drop.vx = (drop.x < hole.cx ? -1 : 1) * 260;
      drop.y = hole.top + 8;
    }
  }
  return died;
}
export function updateEnemies(state, dt) {
  setActiveMap(state.map || state.mapId || 'arena');
  for (const e of state.enemies || []) {
    e.animT = (e.animT || 0) + dt;
    e.phase = (e.phase + dt / 3.8) % 1;
    if (e.state === 'dead') {
      e.deathT = Math.max(0, e.deathT - dt);
      e.respawnT -= dt;
      if (e.respawnT <= 0) { resetEnemy(e);
        bumpMoveSound(state, 'enemyrespawn'); }
      continue;
    }
    e.hitT = Math.max(0, (e.hitT || 0) - dt);
    e.hitInvuln = Math.max(0, (e.hitInvuln || 0) - dt);
    if ((e.heldBy ?? -1) >= 0) { // im Lasso eingewickelt (Leon)
      e.vx = 0; e.vy = 0; e.attackT = 0; continue;
    }
    if ((e.stunT || 0) > 0) { // getroffen: kurz offen/starr
      e.stunT = Math.max(0, e.stunT - dt);
      continue;
    }
    // Bot-KI (Leon): wie Bot-Stufe, Standard 4. Reaktion,
    // Fehler, Tempo, Sprung und Angriff kommen aus botProfile.
    const prof = enemyProfile(state.enemyLevel ?? e.level ?? 4);
    e.level = prof.level;
    e.attackCd = Math.max(0, (e.attackCd || 0) - dt);
    e.attackT = Math.max(0, (e.attackT || 0) - dt);
    e.jumpCd = Math.max(0, (e.jumpCd || 0) - dt);
    const ec0 = { x: e.x + e.w / 2, y: e.y + e.h / 2 };
    let nearest = null, ndx = 0, ndy = 0, ndist = Infinity;
    for (const pl of state.players || []) {
      if (pl.out || pl.away || pl.coffinT > 0) continue;
      const dx = loopDelta(ec0.x, pl.x + pl.w / 2);
      const dy = (pl.y + pl.h / 2) - ec0.y;
      const d = Math.hypot(dx, dy);
      if (d < ndist) { ndist = d; nearest = pl; ndx = dx; ndy = dy; }
    }
    e.aiT = (e.aiT || 0) - dt;
    if (e.aiT <= 0) {
      e.aiT = Math.max(0.08, prof.decision * 0.55);
      const err = Math.sin((state.t || 0) * 12.9898 +
        (e.phase || 0) * 78.233 + e.spawnX * 0.01) * 0.5 + 0.5;
      e.targetSeen = !!nearest && ndist < prof.detect &&
        err > prof.errorRate * 0.55;
      if (e.targetSeen) e.aiDir = Math.sign(ndx) || e.dir;
      else if (err < 0.16) e.aiDir = -e.aiDir;
      // Angriff: kurzer Ausfallschritt/Dive, Sound dazu.
      if (e.targetSeen && e.attackCd <= 0 &&
          Math.abs(ndx) < prof.attackRange + 46 &&
          Math.abs(ndy) < 105 && err < 0.35 + prof.attackUse * 0.6) {
        e.attackT = 0.24; e.attackCd = prof.attackCd;
        e.lungeDir = Math.sign(ndx) || e.dir; e.dir = e.lungeDir;
        if (ndist < 760) bumpMoveSound(state,
          e.type === 'ghost' ? 'enemyghost' :
          e.type === 'flyer' ? 'enemyflap' : 'enemyattack');
      }
    }
    if (e.type === 'flyer') {
      const speed = ENEMY_SPEED.flyer * prof.speedScale;
      const tx = e.targetSeen ? nearest.x + nearest.w / 2
        : e.spawnX + Math.sin(e.animT * 0.7 + e.phase * 9) * 150;
      const ty = e.targetSeen ? nearest.y - 54 : e.spawnY;
      const dx = loopDelta(ec0.x, tx), dy = ty - ec0.y;
      const dive = e.attackT > 0 ? 1.75 : 1;
      e.vx += (Math.sign(dx) * Math.min(speed, Math.abs(dx) * 2.2) * dive - e.vx) * Math.min(1, 4 * dt);
      e.vy += (Math.max(-speed, Math.min(speed, dy * 2.4)) * dive - e.vy) * Math.min(1, 4 * dt);
      e.x = wrapX(e.x + e.vx * dt);
      e.y = clamp(e.y + e.vy * dt + Math.sin(e.animT * 9) * 18 * dt,
        24, WORLD.h - UNIT - e.h);
      if (Math.abs(e.vx) > 10) e.dir = Math.sign(e.vx);
    } else if (e.type === 'ghost') {
      // Geist fliegt und greift wie normaler Gegner an (Leon),
      // kein Erstarren mehr.
      e.frozen = false;
      const speed = ENEMY_SPEED.ghost * prof.speedScale *
        (e.attackT > 0 ? 1.8 : 1);
      const tx = e.targetSeen && nearest ? nearest.x + nearest.w / 2
        : e.spawnX + Math.sin(e.animT * 0.55 + e.phase * 7) * 170;
      const ty = e.targetSeen && nearest ? nearest.y + nearest.h / 2
        : e.spawnY + Math.sin(e.animT * 1.7) * 34;
      const dx = loopDelta(ec0.x, tx), dy = ty - ec0.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      e.vx += (dx / d * speed - e.vx) * Math.min(1, 3.2 * dt);
      e.vy += (dy / d * speed * 0.78 - e.vy) * Math.min(1, 3.2 * dt);
      if (Math.abs(e.vx) > 8) e.dir = Math.sign(e.vx);
      e.x = wrapX(e.x + e.vx * dt);
      e.y = clamp(e.y + e.vy * dt, 24, WORLD.h - UNIT - e.h);
    } else if (e.type === 'portal') {
      // Mini-Portal-Waechter: nur Ausgang A, fester Rhythmus,
      // schaut rein/raus, greift mit Ausfallschritt an.
      const cycle = Math.floor((state.t || 0) / PORTAL_SPEC.rhythm);
      e.phase = ((state.t || 0) / PORTAL_SPEC.rhythm) % 1;
      if (cycle !== (e.portalCycle || 0)) {
        e.portalCycle = cycle;
        if (state.players.some(pl =>
          Math.abs(loopDelta(e.spawnX, pl.x)) < 760))
          bumpMoveSound(state, 'portalpeek');
      }
      const t = e.phase;
      e.exposed = t < 0.28 ? 0 : t < 0.45 ? (t - 0.28) / 0.17
        : t < 0.78 ? 1 : t < 0.95 ? 1 - (t - 0.78) / 0.17 : 0;
      e.y = e.spawnY + (1 - e.exposed) * (e.h - 2);
      e.vx = 0; e.vy = 0;
      if (nearest) e.dir = ndx >= 0 ? 1 : -1;
      e.biteCd = Math.max(0, e.biteCd - dt);
      if (e.biteT > 0) {
        e.biteT = Math.max(0, e.biteT - dt);
        const prog = 1 - e.biteT / 0.32;
        e.x = wrapX(e.spawnX + Math.sin(prog * Math.PI) * 52 * e.lungeDir);
        if (e.biteT <= 0) e.x = e.spawnX;
      } else {
        e.x = e.spawnX;
        if (e.exposed >= 0.95 && e.biteCd <= 0 && nearest &&
            Math.abs(ndx) < 105 + prof.level * 9 &&
            ndy > -70 && ndy < 140) {
          e.biteT = 0.32; e.biteCd = prof.attackCd;
          e.lungeDir = e.dir; e.attackT = 0.32;
          bumpMoveSound(state, 'enemyattack');
        }
      }
    } else { // Boden-Minis laufen/springen wie kleine Bots
      e.dir = e.aiDir || e.dir;
      let edge = false, wallAhead = false;
      if (e.grounded) {
        const aheadTx = Math.floor((e.x + e.w / 2 + e.dir * (e.w / 2 + 14)) / UNIT);
        const belowTy = Math.floor((e.y + e.h + 6) / UNIT);
        edge = !blockAt(aheadTx, belowTy);
        wallAhead = !!blockAt(aheadTx, Math.floor((e.y + e.h - 8) / UNIT));
        if (edge && !e.targetSeen) { e.dir *= -1; e.aiDir = e.dir; edge = false; }
        const wantJump = e.jumpCd <= 0 && prof.level >= 2 &&
          ((e.targetSeen && ndy < -72 && Math.abs(ndx) < 230) ||
           (edge && e.targetSeen) || wallAhead ||
           (e.attackT > 0 && Math.abs(ndy) > 34));
        if (wantJump) {
          e.vy = -(650 + prof.level * 24); e.grounded = false;
          e.jumpCd = Math.max(0.45, 1.25 - prof.level * 0.08);
          if (ndist < 760) bumpMoveSound(state, 'enemyjump');
        }
      }
      const speed = ENEMY_SPEED[e.type] * prof.speedScale *
        (e.attackT > 0 ? 2.15 : e.targetSeen ? 1.18 : 0.72);
      e.vx = e.dir * speed;
      e.vy = Math.min(MOVE.maxFall, (e.vy || 0) + MOVE.gravity * dt);
      const wasGrounded = e.grounded;
      moveAndCollide(state, e, dt);
      if (e.vx === 0 && wasGrounded && e.jumpCd > 0) {
        e.dir *= -1; e.aiDir = e.dir;
      }
      if (e.y > WORLD.h - UNIT - e.h + 2 && !e.grounded) {
        // Todesloch-Logik tötet/respawnt; hier nicht festhängen.
        e.vy = Math.max(e.vy, 240);
      }
    }
    e.face = e.dir;
    // Angriffe/Projektile/Bomben toeten (1 HP, 1.0)
    let killed = false;
    for (const pl of state.players) {
      if (attackIsActive(pl) && pl.attackKind !== 'grab') {
        for (const box of attackHitboxes(pl)) {
          const ex = nearestLoopX(e.x, box.x);
          // Gegner sind niedriger als Spieler: Trefferzone des
          // Arms reicht bis zum Boden-Gegner (wie 1.0 punchEnemies)
          if (overlap({ x: box.x, y: box.y - 6, w: box.w, h: box.h + 34 },
              { ...e, x: ex })) { killed = hitEnemy(state, e, pl, pl.face) !== false; break; }
        }
      }
      if (!killed && pl.football && !pl.footballApex && pl.vy < 0 &&
          Math.abs(loopDelta(pl.x + pl.w / 2, e.x + e.w / 2)) < 40 &&
          Math.abs((pl.y + pl.h / 2) - (e.y + e.h / 2)) < 40) {
        killed = hitEnemy(state, e, pl, pl.face) !== false;
      }
      if (killed) break;
    }
    if (killed) continue;
    for (const pr of state.projectiles || []) {
      // Ladeball: Gegner-Kontakt erst in der geordneten
      // Flug-Kollision (Block/Boden/Truhe davor entscheidet).
      if (pr.life <= 0 || pr.kind === 'charge') continue;
      const ex = nearestLoopX(e.x + e.w / 2, pr.x);
      if (overlap(projectileSweptBox(pr),
          { ...e, x: ex - e.w / 2 })) {
        killed = hitEnemy(state, e, state.players[pr.owner], Math.sign(pr.vx) || 1) !== false; if (killed) { pr.life = 0; } break;
      }
    }
    if (killed) continue;
    for (const ex of state.explosions || []) {
      const exx = nearestLoopX(e.x + e.w / 2, ex.x);
      if (Math.hypot(exx - ex.x, (e.y + e.h / 2) - ex.y) <= ex.r + 18) {
        killed = hitEnemy(state, e, null,
          Math.sign(loopDelta(ex.x, e.x + e.w / 2)) || 1) !== false; break;
      }
    }
    if (killed) continue;
    if (e.type === 'portal' && e.exposed <= 0.35) continue;
    // Spieler-Kontakt: Kopf = Gegner tot + Abpraller, Seite = Aua
    for (const pl of state.players) {
      if (e.state === 'dead' || pl.coffinT > 0 || pl.screwStunT > 0 ||
          pl.heldBy >= 0 || pl.dodgeT > 0) continue; // Ausweichen: durch Gegner hindurch
      const ex = nearestLoopX(e.x, pl.x);
      if (!overlap(pl, { ...e, x: ex })) continue;
      const headHit = !pl.football && pl.vy > 120 && pl.y + pl.h - e.y < 34 && pl.y < e.y;
      if (headHit) {
        hitEnemy(state, e, pl, pl.face);
        if (pl.poundPhase === 'fall') { pl.poundPhase = ''; pl.poundT = 0; pl.vy = -820; }
        else pl.vy = -760;
        pl.grounded = false;
        continue;
      }
      const dirFromEnemy = Math.sign(loopDelta(e.x + e.w / 2, pl.x + pl.w / 2)) || pl.face;
      const enemyHit = hitEfficiencyForPoint(
        { x:nearestLoopX(e.x + e.w/2, pl.x + pl.w/2), y:e.y + e.h/2 }, pl);
      hurt(state, { ...e, name: ENEMY_NAMES[e.type], isEnemy: true, isMiniEnemy: true,
        kos: 0, attackCd: 0 }, pl, dirFromEnemy,
        { x: 320, y: -300, shieldDamage: 10,
          percentDamage: DAMAGE_SPEC.enemy[e.type] ?? 10,
          efficiency:enemyHit.efficiency, hitPoint:enemyHit.point });
    }
  }
}

export function releaseGrab(state, holder) {
  const foe = foeFor(state, holder);
  const he = heldEnemy(state, holder);
  if (he) { he.heldBy = -1; he.whipBound = false;
    he.hitInvuln = Math.max(he.hitInvuln || 0, 0.3); }
  holder.holdingEnemy = -1;
  holder.enemyLassoMode = false; holder.enemyLassoIdx = -1;
  if (holder.holding) { holder.holding = false; holder.holdT = 0;
    holder.pummelCount = 0; holder.pummelAnimT = 0; }
  holder.whipPullT = 0; holder.airGrab = false;
  holder.airThrowChoice = ''; holder.airThrowPhase = '';
  if (foe.heldBy === holder.id) {
    foe.heldBy = -1; foe.whipBound = false;
    foe.invuln = Math.max(foe.invuln, 0.18);
  }
}
// 0 % = Sarg (Leon): Sarg mit christlichem Kreuz statt des
// Characters + dumpfer Glockenturm-Sound, danach Leben abziehen
// und Respawn mit 500 % bzw. Rundenende (handleKO).
export function triggerKillFx(state, attacker, victim) {
  // Ausloeser exakt bei Schadensberechnung + Tod (0 %):
  // Zoom und Slow Motion starten im selben Frame (Leon).
  const fx = { t:0, duration:KILL_SPEC.duration,
    victimId:victim.id, victimRef:victim,
    attackerId:attacker && !attacker.isEnemy ? attacker.id : -1,
    attackerRef:attacker && attacker !== victim ? attacker : null,
    seed:(state.killCount || 0) * 7919 + victim.id * 104729 + 13,
    startedAt:state.t };
  if (state.killFx) { // gleichzeitiger zweiter Tod: danach
    (state.killFxQueue = state.killFxQueue || []).push(fx);
  } else {
    state.killFx = fx;
    state.killCount = (state.killCount || 0) + 1; // Smash-Sound
  }
  state.hitstopT = 0; // Slow Motion statt Hitstop
  return fx;
}
export function startCoffin(state, attacker, victim) {
  if (!victim || victim.coffinT > 0) return false;
  victim.percent = 0;
  victim.coffinT = ATTACK_SPEC.coffinTime;
  victim.coffinBy = attacker && !attacker.isEnemy ? attacker.id : -1;
  victim.coffinAttacker = attacker || null;
  victim.shielding = false; victim.charging = false;
  clearEdgeLasso(victim);
  victim.attackT = 0; victim.dodgeT = 0; victim.dodgeKind = '';
  victim.recoveryT = 0; victim.comboBuffer = 0;
  victim.dodgeForm = ''; victim.dodgeSpin = 0;
  victim.screwStunT = 0; victim.ducking = false;
  victim.football = false; victim.footballApex = false; victim.doubleBall = false; victim.screwTarget = -1;
    if (victim.holding) releaseGrab(state, victim);
  triggerKillFx(state, attacker, victim);
  state.bellT = ATTACK_SPEC.coffinTime;
  state.bellCount = (state.bellCount || 0) + 1; // Glockenturm
  state.message = `${victim.name}: 0 % – Sarg!`;
  return true;
}
// Clash (Leon, 2026-12-28): Gleichwertige Schlaege negieren
// sich immer - beide werden voneinander weggestossen, keiner
// bekommt Schaden, beide Angriffe enden, Funken/Knall.
// Ausdrueckliche Ausnahme: Stampfattacke (Pound) auf die
// Up Heavy cancelt sie auch im Nahbereich, beide weg, 0
// Schaden. Staerkerer Schlag gewinnt, schwaecherer verliert
// (Up Heavy nur durch staerkeren Fern-Schlag cancelbar).
// Schild/Grab unveraendert. "Oben B" = Up Heavy (Leon).
export function currentAttackDamage(p) {
  if (!p) return 0;
  if (p.football && !p.doubleBall && !p.footballApex && p.vy < 0)
    return ATTACK_SPEC.screwPercentDamages[p.screwHitsDone || 0] ?? 14;
  if (p.poundPhase === 'fall') return POUND_SPEC.headPercentDamage;
  if (p.attackT > 0 && attackIsActive(p))
    return percentDamageFor(p.attackKind);
  return 0;
}
// Boden-Clash (Leon): beide bleiben voreinander stehen, exakt
// 0,1 s gestunnt, als muessten sie die Wucht aushalten, mit
// Vibrationsanimation des Characters selbst (kein Overlay).
// In der Luft: beide werden voneinander weggestossen.
export const CLASH_GROUND_STUN = 0.1;
export function clashVibration(p) {
  if (!p || !(p.clashStunT > 0)) return 0;
  return Math.sin((CLASH_GROUND_STUN - p.clashStunT) * 240) * 2.4;
}
export function triggerClash(state, a, b) {
  const dir = Math.sign(loopDelta(a.x + a.w / 2, b.x + b.w / 2)) || 1;
  const onGround = a.grounded && b.grounded;
  for (const [pl, d] of [[a, -dir], [b, dir]]) {
    pl.attackT = 0; pl.hitDone = true; pl.charging = false;
    pl.football = false; pl.footballApex = false;
    pl.doubleBall = false;
    pl.poundPhase = ''; pl.poundT = 0;
    if (pl.screwTarget >= 0) {
      const held = state.players[pl.screwTarget];
      if (held) held.screwStunT = 0;
      pl.screwTarget = -1; pl.screwHitsDone = 0;
    }
    if (onGround) { // stehen bleiben, Wucht aushalten (Leon)
      pl.vx = 0; pl.vy = 0; pl.clashStunT = CLASH_GROUND_STUN;
    } else {
      pl.vx = d * 430; pl.vy = -280; pl.grounded = false;
    }
    pl.invuln = Math.max(pl.invuln, 0.35); pl.hitAnimT = 0.20;
  }
  resolveTerrainOverlap(state, a); resolveTerrainOverlap(state, b);
  state.clashCount = (state.clashCount || 0) + 1;
  state.clashFx = state.clashFx || [];
  state.clashFx.push({ x: wrapX((a.x + b.x) / 2 + a.w / 2),
    y: (a.y + b.y) / 2 + a.h / 2, t: 0.30 });
  state.message = 'CLASH! Gleichwertige Schläge negieren sich!';
  return 'clash';
}
// Hit-Feedback (Leon online-41): Hits sollen viel besser
// zur Geltung kommen - Stern-Burst + Ring + Schadenszahl am
// Trefferpunkt, Groesse/Dauer wachsen mit dem Prozent-
// Schaden (gedeckelt). Rein visuell: keine Mechanik-,
// Balance- oder Physik-Aenderung, deterministisch (kein
// Zufall, Online-Lockstep bleibt synchron).
export function hitFxSpec(percentDamage = 10, opts = {}) {
  const d = Math.max(0, Math.min(60, percentDamage || 0));
  const k = d / 60;
  const drill = !!opts.drill, heavy = !!opts.heavy ||
    d >= 14 || !!opts.sweetspot || !!opts.spike;
  return { duration: 0.34 + k * 0.26 + (drill ? 0.10 : 0),
    radius: Math.min(96, (34 + k * 52) * (drill ? 1.25 : heavy ? 1.18 : 1)),
    sparks: Math.round(6 + k * 8) + (drill ? 10 : heavy ? 5 : 0),
    ring: (20 + k * 34) * (drill ? 1.2 : 1),
    font: Math.round(17 + k * 13),
    style: drill ? 'drill' : heavy ? 'heavy' : 'normal',
    shards: drill ? 12 : heavy ? 9 : 5,
    speedLines: drill ? 14 : heavy ? 10 : 6,
    spiralTurns: drill ? 2.5 : 0,
    flash: drill || heavy ? 1 : 0.7,
    // Sakurai Effekte: dunkle Anteile (nicht nur additiv
    // hell), Flash->Blast->Smoke-Phasen, Figur nicht
    // verdecken (Alpha-Deckel + Kern klein), Hit-Mark
    // Bedingungen, Blade-Trail entlang eigenem Glied.
    darkShare: heavy || drill ? 0.45 : 0.3,
    phases: ['flash','blast','smoke'],
    maxAlpha: 0.92, coverFigure: false,
    hitMark: { atContact:true, directional:true,
      brief:true, sizeByDamage:true, darkEdge:true,
      noWhiff:true, readableSilhouette:true },
    bladeTrail: true,
    sizeCap: 96 };
}
export function spawnHitFx(state, victim, percentDamage, dir = 1, opts = {}) {
  if (!state || !victim || !(percentDamage > 0)) return null;
  const spec = hitFxSpec(percentDamage, opts);
  state.hitFx = state.hitFx || [];
  state.hitFxCount = (state.hitFxCount || 0) + 1;
  // Leon 22:01 (Standbild-Bug): Spike/Sweetspot verlaengert
  // die Dauer - t UND duration muessen denselben Wert haben.
  // Vorher war t > duration, prog im Draw negativ, der
  // Ring-Radius negativ und arc() warf jeden Frame, bis
  // prog aufholte: eingefrorenes Teilbild bei jedem
  // Spike/Sweetspot-Treffer, Drehen schien zu heilen.
  const fxDuration = spec.duration *
    (opts.spike ? 1.45 : opts.sweetspot ? 1.2 : 1);
  // Hitbox kennzeichnet den Treffer: Kontaktpunkt wird auf
  // die sichtbare Modell-Hitbox geklemmt, Markierung sitzt
  // exakt dort, wo die Hitbox getroffen wurde.
  const _hb = victim.isEnemy || victim.miniVariant
    ? { x:victim.x, y:victim.y, w:victim.w, h:victim.h }
    : playerBodyBox(victim, victim.x, state);
  const _px = opts.point?.x ?? _hb.x + _hb.w / 2 - dir * _hb.w * 0.28;
  const _py = opts.point?.y ?? _hb.y + _hb.h * 0.42;
  const fx = { x: wrapX(Math.max(_hb.x, Math.min(_hb.x + _hb.w, _px))),
    y: Math.max(_hb.y, Math.min(_hb.y + _hb.h, _py)),
    hitbox: _hb,
    t: fxDuration,
    duration: fxDuration, radius: spec.radius,
    sparks: spec.sparks, ring: spec.ring, font: spec.font,
    damage: percentDamage, dir: dir < 0 ? -1 : 1, markAngle: Math.atan2(opts.knockY ?? -0.4, dir < 0 ? -1 : 1),
    efficiency: opts.efficiency ?? 1,
    sweetspot: !!opts.sweetspot, spike: !!opts.spike,
    style: spec.style, shards: spec.shards,
    speedLines: spec.speedLines, spiralTurns: spec.spiralTurns,
    flash: spec.flash, drill: !!opts.drill,
    darkShare: spec.darkShare, phases: spec.phases,
    maxAlpha: spec.maxAlpha, bladeTrail: spec.bladeTrail,
    drillFinal: !!opts.drillFinal,
    rotation: opts.rotation ?? -1,
    kind: opts.kind || '',
    seed: state.hitFxCount * 1.618 };
  triggerHitShake(state, percentDamage, dir, opts);
  state.hitFx.push(fx);
  if (state.hitFx.length > 24) state.hitFx.splice(0,
    state.hitFx.length - 24);
  return fx;
}
// Sprite-Drop (Leon, 2026-12-28): JEDER Treffer, bei dem
// wirklich Prozent abgezogen wird, laesst sofort eine Sprite
// des Getroffenen fallen - egal ob Angreifer Spieler oder
// Gegner ist. Kein Drop ohne Prozent-Abzug: Schild-Block,
// Clash/gleichwertige Schlaege mit gegenseitigem Stun,
// Dosen-Kick-Stun, Dodge und Dose-Tank droppen nichts.
// Hat der Getroffene keine Sprite, faellt keine (kein Minus).
// Mehrere Treffer = je eine Sprite, solange vorhanden. Auch
// der toedliche Treffer im Ohne-Prozent-Modus droppt.
export function dropSpriteOnPercentHit(state, victim, attacker) {
  if (!victim || (victim.sprites || 0) <= 0) return false;
  victim.sprites -= 1;
  // Auskotzen (Leon): Sprite kommt aus dem Mund, Huster-Sound.
  victim.vomitT = 0.55;
  state.vomitCount = (state.vomitCount || 0) + 1;
  if (!state.droppedSprites) state.droppedSprites = [];
  state.droppedSprites.push({
    x: wrapX(victim.x + victim.w / 2 + (victim.face || 1) * 30),
    y: victim.y + 16, vx: (victim.face || 1) * 250, vy: -310,
    r: 26, age: 0, id: (state.nextDropId = (state.nextDropId || 0) + 1),
    lassoBy: -1, lassoWrapped: false });
  return true;
}
export function surfaceBelowPlayer(state, victim) {
  if (state) setActiveMap(state.map || state.mapId || 'arena');
  const bottom = victim.y + victim.h;
  const tx0 = Math.floor((victim.x + 4) / UNIT);
  const tx1 = Math.floor((victim.x + victim.w - 4) / UNIT);
  let best = null;
  for (let tx = tx0; tx <= tx1; tx++) {
    for (let ty = Math.max(0, Math.floor(bottom / UNIT));
         ty < MAP.length; ty++) {
      const b = blockAt(tx, ty);
      if (!b) continue;
      if (b.oneWay && (victim.passPlatforms ||
          (victim.dropThroughT || 0) > 0)) continue;
      const y = ty * UNIT;
      if (y + 2 < bottom) continue;
      if (best === null || y < best) best = y;
      break;
    }
  }
  return best;
}
export function armSpikeBounce(state, attacker, victim) {
  const surfaceY = surfaceBelowPlayer(state, victim);
  if (surfaceY === null) { victim.spikeBounce = null; return null; }
  const fallHeight = Math.max(0, surfaceY - (victim.y + victim.h));
  const bounceHeight = Math.max(DAIR_SPEC.minBounceHeight,
    fallHeight * DAIR_SPEC.bounceHeightFactor);
  const cameFrom = Math.sign(loopDelta(attacker.x + attacker.w/2,
    victim.x + victim.w/2)) || Math.sign(victim.vx) ||
    attacker.face || 1;
  victim.spikeBounce = {
    side: cameFrom, fallHeight, bounceHeight, surfaceY,
    vy: Math.sqrt(2 * MOVE.gravity * bounceHeight), t: 1.25,
  };
  return victim.spikeBounce;
}
export function applyKnockback(state, victim, dir, knock = {},
    percentAfter = victim?.percent ?? PERCENT_SPEC.max) {
  if (knock.fixedLaunch) {
    victim.lastKnockScale = 1;
    victim.knockFlightT = 0; victim.knockRecoverT = 0;
    victim.vx = dir * (knock.fixedLaunch.x || 0);
    victim.vy = knock.fixedLaunch.y || 0;
    victim.grounded = false; victim.ducking = false;
    return { scale:1, vx:victim.vx, vy:victim.vy, flame:false };
  }
  const attacker = knock.attacker || null;
  victim.knockCapBy = attacker && Number.isInteger(attacker.id)
    ? attacker.id : -1;
  victim.knockCapX = attacker ? attacker.x + attacker.w / 2 : NaN;
  victim.knockCapY = attacker ? attacker.y + attacker.h / 2 : NaN;
  const scale = knockbackScaleForPercent(percentAfter);
  victim.lastKnockScale = scale;
  let vx = dir * (knock.x ?? FIGHT.knockX) * scale;
  let vy = (knock.y ?? FIGHT.knockY) * scale;
  victim.knockFlightT = 0; victim.knockRecoverT = 0;
  if (percentAfter < KNOCKBACK_SPEC.flameBelowPercent &&
      percentAfter > 0 && !knock.spike && !knock.noFlameFlight) {
    // Richtung des Schlags bleibt lesbar (Motion-Prinzip),
    // Betrag exakt 5x Sprint-Max. Kein Richtungswechsel durch
    // Steuerung waehrend dieser Sekunde.
    const len = Math.hypot(vx, vy) || 1;
    const speed = MOVE.sprintSpeed * KNOCKBACK_SPEC.flameSpeedFactor;
    vx = vx / len * speed; vy = vy / len * speed;
    victim.knockFlightVx = vx; victim.knockFlightVy = vy;
    // Geschwindigkeit bleibt 5x, Dauer bis zur Cap-Grenze
    // verkuerzt (Leon): Sichtbereich des anderen + 1 Laenge.
    victim.knockFlightT = Math.min(KNOCKBACK_SPEC.flameSeconds,
      knockbackCapSeconds(attacker, victim, vx, vy));
    victim.knockFlightTotal = victim.knockFlightT;
    victim.fastFalling = false;
    bumpMoveSound(state, 'flameflight');
  }
  victim.vx = vx; victim.vy = vy;
  victim.grounded = false; victim.ducking = false;
  // Allgemeiner Knockback: Cap-Fenster, in dem die harte
  // Sichtbereich+1-Grenze gilt (Flugdauer verkuerzt, danach
  // Kontrolle/Decay statt Weiterflug).
  victim.knockCapDirX = Math.sign(vx);
  victim.knockCapDirY = Math.sign(vy);
  victim.knockCapT = Math.min(1.2,
    knockbackCapSeconds(attacker, victim, vx, vy) + 0.35);
  return { scale, vx, vy, flame: victim.knockFlightT > 0,
    capSeconds: knockbackCapSeconds(attacker, victim, vx, vy) };
}
export function hurt(state, attacker, victim, dir, knock = {}) {
  if (state.over) return false;
  if (victim.coffinT > 0 || victim.screwStunT > 0 ||
      victim.respawnWaitT > 0) return false;
  // Ausweichen (Leon): Waehrend der ganzen Animation kann man
  // nicht getroffen werden - kein offener Anfang/Ende mehr.
  if (dodgeInvulnerable(victim)) {
    state.message = `${victim.name}: ausgewichen!`;
    return false;
  }
  if (knock.grabThrow) { // Wurf: Schild schuetzt nicht mehr
    victim.shielding = false; victim.heldBy = -1; victim.whipBound = false;
    attacker.holding = false; attacker.whipPullT = 0;
    attacker.airGrab = false; attacker.airThrowChoice = '';
    attacker.holdT = 0; attacker.pummelCount = 0; attacker.pummelAnimT = 0;
    victim.throwStunT = knock.throwStun ?? 0.35;
  } else if (victim.heldBy >= 0 && victim.heldBy !== attacker.id) return false;
  // Mini-Gegner: halbe Staerke (Leon) - Schaden + Knockback.
  const miniAtk = !!(attacker && attacker.isMiniEnemy);
  if (miniAtk) knock = { ...knock,
    x: knock.x != null ? knock.x * MINI_ENEMY_SPEC.strength : knock.x,
    y: knock.y != null ? knock.y * MINI_ENEMY_SPEC.strength : knock.y,
    shieldDamage: knock.shieldDamage != null
      ? knock.shieldDamage * MINI_ENEMY_SPEC.strength
      : knock.shieldDamage };
  const exactPercentDamage = knock.exactPercentDamage != null
    ? clampPercentDamage(knock.exactPercentDamage) : null;
  const basePercentDamage = exactPercentDamage ??
    clampPercentDamage(knock.percentDamage ?? knock.damage ?? 8); // generischer Treffer ohne Move
  const efficiency = Math.max(SWEETSPOT_SPEC.minEfficiency,
    Math.min(1, Number.isFinite(knock.efficiency)
      ? knock.efficiency : 1));
  const knockScale = 0.65 + 0.35 * efficiency;
  if (knock.efficiency != null) knock = { ...knock,
    x: knock.x != null ? knock.x * knockScale : knock.x,
    y: knock.spike ? knock.y
      : knock.y != null ? knock.y * knockScale : knock.y,
    shieldDamage: knock.shieldDamage != null
      ? knock.shieldDamage * efficiency : knock.shieldDamage };
  const percentDamage = exactPercentDamage != null
    ? (miniAtk ? exactPercentDamage * MINI_ENEMY_SPEC.strength
      : exactPercentDamage)
    : miniAtk
    ? miniScaleDamage(efficiencyDamage(basePercentDamage, efficiency))
    : efficiencyDamage(basePercentDamage, efficiency);
  const sweetspot = efficiency >= 1 && basePercentDamage > 0;
  // Leon: Spike genau dann, wenn der maximale Schaden
  // herauskommt (Rundung darf Effizienz knapp unter 1 sein).
  const isSpike = !!knock.spike &&
    percentDamage === (miniAtk
      ? miniScaleDamage(basePercentDamage) : basePercentDamage);
  if (victim.invuln > 0 && !knock.grabThrow) return false;
  // Clash (Leon): Pound auf Up Heavy immer; gleichwertige
  // Schlaege negieren sich. Nicht gegen Schild/Grab/Enemy/Stomp.
  const victimAttackDamage = currentAttackDamage(victim);
  if (!knock.grabThrow && !attacker.isEnemy && !victim.shielding &&
      percentDamage > 0 && victimAttackDamage > 0) {
    const screwActiveNow = victim.football && !victim.doubleBall &&
      !victim.footballApex && victim.vy < 0;
    if ((knock.poundHead && screwActiveNow) ||
        (!knock.stompHead && percentDamage === victimAttackDamage))
      return triggerClash(state, attacker, victim);
  }
  // Oben-B-Cancel-Regel (Leon): aktive Ball-Phase (Aufstieg)
  // wird nur von einem staerkeren Schlag (> 20 %) aus sicherer
  // Reichweite gecancelt. Sonst: Schaden ja, Cancel nein.
  const screwActive = victim.football && !victim.doubleBall &&
    !victim.footballApex && victim.vy < 0;
  if (screwActive && !knock.grabThrow) {
    const ballBox = playerBodyBox(victim, victim.x, state);
    const atkBox = { x: nearestLoopX(attacker.x ?? victim.x, victim.x),
      y: attacker.y ?? victim.y, w: attacker.w || 44,
      h: attacker.h || 92 };
    const attackerInBallRange = overlap(ballBox, atkBox);
    const canCancel = percentDamage > ATTACK_SPEC.screwCancelDamage &&
      !attackerInBallRange;
    if (!canCancel) {
      if ((victim.powerHits || 0) > 0 && percentDamage > 0) {
        victim.powerHits -= 1;
        if (victim.powerHits <= 0) victim.powerT = 0;
      } else {
        victim.percent = Math.max(0,
          (victim.percent ?? PERCENT_SPEC.max) - percentDamage);
        victim.lastPercentDamage = percentDamage;
        victim.lastHitEfficiency = efficiency;
        if (percentDamage > 0) {
          dropSpriteOnPercentHit(state, victim, attacker);
          victim.damageTintT = 0.28;
          victim.damageTintLevel = percentDamage;
          spawnHitFx(state, victim, percentDamage, dir,
            { efficiency, sweetspot, point:knock.hitPoint });
          state.thudCount = (state.thudCount || 0) + 1;
          state.thudLevel = Math.max(0.15, percentDamage / 60);
        }
      }
      victim.hitAnimT = 0.28;
      state.message = `${victim.name}: Fußball hält stand – kein Cancel!`;
      if (victim.percent <= 0) startCoffin(state, attacker, victim);
      return 'armored';
    }
    // Starker Fern-Schlag cancelt: Ballform/Angriff endet,
    // danach Schaden/Hitstun wie normal unten.
    victim.football = false; victim.footballApex = false;
    victim.doubleBall = false;
    releaseScrew(state, victim, true);
    state.message = `${victim.name}: Fußball gecancelt!`;
  }
  // Schildblase blockt JEDEN normalen Schlag, Spezial, Projektil,
  // Explosion und Stomp (Leon): kein normaler Angriff geht durch
  // das Schild hindurch, auch nicht bei kleiner Blase (kein Poke)
  // und nicht in Frames, in denen der Verteidiger kurz nicht als
  // am Boden gilt. AUSSCHLIESSLICH der Grab kontert das Schild:
  // tryGrab greift durch, der Wurf danach (grabThrow) trifft.
  if (!knock.grabThrow && victim.shielding && victim.shieldBreakT <= 0) {
    if (victim.shieldAge <= FIGHT.shield.parryWindow) {
      // Shield-Parry (Smash): 5f Fenster, Angreifer friert
      // 11f, Verteidiger 8f - Verteidiger darf zuerst handeln.
      victim.parryFlashT = 0.25;
      victim.parryAnswerT = SPRITE_TAKT_SPEC.parryAnswerWindow;
      attacker.parryFreezeT = SAKURAI_SPEC.parryFreezeAttackerFrames / FPS;
      victim.parryFreezeT = SAKURAI_SPEC.parryFreezeDefenderFrames / FPS;
      attacker.attackCd = Math.max(attacker.attackCd || 0,
        SAKURAI_SPEC.parryFreezeAttackerFrames / FPS);
      attacker.vx *= 0.3;
      bumpMoveSound(state, 'parry');
      state.message = `${victim.name}: PARRY!`;
      return 'parried';
    }
    const shieldDamage = knock.shieldDamage ??
      shieldDamageFor(percentDamage);
    // Schild-Glow statt Getroffen-Animation (Leon): kein
    // Invuln-Blinken/keine Hit-Pose am Character. Die Blase
    // zeigt den Verlust als abfliessende Energie, deren
    // Staerke/Dauer dem Schlag entspricht, und schrumpft
    // dabei sichtbar auf die neue Groesse.
    const displayBefore = shieldGlowVisual(victim).displayHp;
    victim.shieldHp = Math.max(0, victim.shieldHp - shieldDamage);
    victim.shieldGlowFrom = displayBefore;
    victim.shieldGlowTo = victim.shieldHp;
    victim.shieldGlowDamage = shieldDamage;
    victim.shieldGlowDir = dir;
    victim.shieldGlowDur = shieldGlowDuration(
      Math.max(shieldDamage, displayBefore - victim.shieldHp));
    victim.shieldGlowT = victim.shieldGlowDur;
    victim.shieldStun = shieldStunFramesFor(percentDamage) / FPS;
    victim.vx = dir * (140 + shieldDamage * 7); // Shield-Pushback
    victim.vy = 0; victim.ducking = false;
    attacker.blockedT=0.28; attacker.lastMoveOutcome='blocked';
    victim.blockFxT=0.22; state.blockCount=(state.blockCount||0)+1;
    state.lastBlockPunishWindow=blockPunishWindow(
      knock.kind||attacker.attackKind,victim.shieldStun);
    bumpMoveSound(state, 'shieldblock');
    if (victim.shieldHp <= 0) {
      victim.shielding = false;
      victim.shieldStun = 0; victim.shieldBreakT = FIGHT.shield.breakStun;
      state.message = `${victim.name}: SCHILDBRUCH! (Schild-Glow −${Math.round(shieldDamage)}%)`;
    } else {
      state.message = state.lastBlockPunishWindow>0.12 ? `${victim.name} blockt (Schild-Glow −${Math.round(shieldDamage)}%) – ${attacker.name} offen, Punish!` : `${victim.name} blockt (Schild-Glow −${Math.round(shieldDamage)}%, ${Math.ceil(victim.shieldHp)}%)`;
    }
    return 'blocked';
  }
  // Gratis Hit in die Schildbruch-Betaeubung beendet sie (Leon):
  // danach ist man wieder nicht ausgeknockt.
  if (victim.shieldBreakT > 0) {
    victim.shieldBreakT = 0;
    victim.shieldHp = Math.max(victim.shieldHp, FIGHT.shield.max * 0.55);
  }
  if (victim.holding) releaseGrab(state, victim); // Treffer befreit Gehaltenen
  victim.shieldGlowT = 0; // echter Treffer: kein Schild-Glow mehr
  // Power-Dose tankt Treffer (Leon/1.0): kein Prozent-Verlust,
  // aber Knockback und Angriffs-Unterbrechung bleiben.
  if (!knock.grabThrow && (victim.powerHits || 0) > 0 && percentDamage > 0) {
    victim.powerHits -= 1;
    if (victim.powerHits <= 0) victim.powerT = 0;
    victim.invuln = FIGHT.invuln;
    applyKnockback(state, victim, dir,
      { ...knock, attacker, x:(knock.x ?? FIGHT.knockX) * 0.55 },
      victim.percent ?? PERCENT_SPEC.max);
    victim.attackT = 0; victim.hitDone = true; victim.charging = false;
    victim.poundPhase = ''; victim.poundT = 0; victim.climbing = false; victim.ladder = null; clearEdgeLasso(victim);
    bumpMoveSound(state, 'tank');
    state.message = `${victim.name}: 🥫 Dose tankt den Treffer! (${victim.powerHits} übrig)`;
    return true;
  }
  // Prozent runter, gedeckelt auf 50 % pro Trefferereignis.
  // Jeder Prozent-Abzug droppt sofort eine Sprite (Leon).
  victim.percent = Math.max(0,
    (victim.percent ?? PERCENT_SPEC.max) - percentDamage);
  victim.lastPercentDamage = percentDamage;
  victim.lastHitEfficiency = efficiency;
  if (percentDamage > 0) {
    dropSpriteOnPercentHit(state, victim, attacker);
    // Leicht roetlich bei Treffer (Leon), dumpfer Schlag-Sound
    victim.damageTintT = 0.28; victim.damageTintLevel = percentDamage;
    spawnHitFx(state, victim, percentDamage, dir,
      { efficiency, sweetspot, spike:isSpike, point:knock.hitPoint,
        kind: knock.kind || attacker.attackKind || '',
        drill: !!knock.drill, drillFinal: !!knock.drillFinal,
        rotation: knock.rotation ?? -1,
        heavy: percentDamage >= 14 });
    setDamagePose(victim, knock.hitPoint, percentDamage, dir);
    // Hitstop beide gleich (Sakurai), nicht bei Kill (Kill-FX
    // hat eigenes Standbild) und nicht bei Grab-Wurf-Start.
    if (victim.percent > 0) applyHitstop(state, percentDamage,
      { sweetspot, dir, grounded: !!victim.grounded,
        attackerId: attacker?.id ?? -1, victimId: victim.id ?? -1,
        projectile: !!knock.projectile,
        electric: !!knock.electric, drill: !!knock.drill,
        drillFinal: !!knock.drillFinal,
        heavy: percentDamage >= 14 });
    state.thudCount = (state.thudCount || 0) + 1;
    state.thudLevel = Math.max(0.15, percentDamage / 60);
  }
  victim.invuln = knock.invulnSeconds ?? FIGHT.invuln;
  applyKnockback(state, victim, dir, { ...knock, attacker }, victim.percent);
  victim.spikeBounce = null;
  if (isSpike) {
    const bounce = armSpikeBounce(state, attacker, victim);
    victim.vy = DAIR_SPEC.spikeVy * victim.lastKnockScale; // volle Wucht, Prozent-skaliert
    victim.vx = (bounce?.side || dir) * 95;
    victim.invuln = Math.max(victim.invuln, DAIR_SPEC.bounceInvuln);
    state.spikeCount = (state.spikeCount || 0) + 1;
    bumpMoveSound(state, 'smash');
  }
  victim.grounded = false;
  victim.ducking = false;
  // Getroffen = Angriff unterbrochen. Beim Wirbeltritt heisst das:
  // Stomp auf den Kopf beendet ihn sofort (Leon).
  victim.attackT = 0; victim.hitDone = true; victim.charging = false;
    victim.poundPhase = ''; victim.poundT = 0; victim.climbing = false; victim.ladder = null; clearEdgeLasso(victim); // Lade-Fortschritt bleibt gespeichert
  victim.hitAnimT = 0.28;
  // Treffer-Bestaetigung (Sprite-Takt): nur bei echtem HIT
  // eines leichten/mittleren Quicks, einmal pro Angriffs-
  // Instanz. Block/Whiff/Projektil/Grab-Wurf trimmen nie -
  // wer trifft, darf frueher weiter bewegen, wer daneben
  // schlaegt, bleibt offen (Whiff-Punish bleibt).
  const trimF = SPRITE_TAKT_SPEC.hitConfirmTrimFrames[
    attacker.attackKind] || 0;
  if (trimF > 0 && !knock.grabThrow && !knock.projectile &&
      percentDamage > 0 &&
      attacker.hitConfirmSeq !== (attacker.attackSeq || 0)) {
    attacker.hitConfirmSeq = attacker.attackSeq || 0;
    attacker.lastMoveOutcome = 'hit';
    const trim = trimF / FPS;
    attacker.recoveryT = Math.max(0,
      (attacker.recoveryT || 0) - trim);
    attacker.attackCd = Math.max(0,
      (attacker.attackCd || 0) - trim);
    if (attacker.recoveryTotal > trim)
      attacker.recoveryTotal -= trim;
  }
  if (victim.screwTarget >= 0) { // Sequenz abgebrochen, Gegner frei
    const held = state.players[victim.screwTarget];
    if (held) held.screwStunT = 0;
    victim.screwTarget = -1; victim.screwHitsDone = 0;
  }
  state.message = isSpike
    ? `${attacker.name}: SPIKE! ${victim.name} maximal getroffen (−${percentDamage} % → ${Math.ceil(victim.percent)} %)`
    : percentDamage > 0
    ? `${attacker.name} trifft ${victim.name}${sweetspot ? ' MAX' : ''} (−${percentDamage} % → ${Math.ceil(victim.percent)} %)`
    : `${attacker.name} trifft ${victim.name}`;
  if (victim.knockFlightT > 0) state.message += ' 🔥 FLAMMENFLUG!';
  if (victim.percent <= 0) startCoffin(state, attacker, victim);
  return true;
}

// Greifen geht durch das Schild (Leon, Smash-Prinzip): auch
// Parry-Fenster schuetzt nicht, nur Dodge-Unverwundbarkeit und
// Abstand/Whiff retten. Erfolg = Gegner festgehalten. Dann:
// Grab erneut druecken = bis zu 3 Schlaege a 10 %; frisch in
// eine Richtung steuern = Wurf dorthin; 2 s nichts tun =
// automatisches Loslassen. Mashen verkuerzt das nicht.
export function tryGrab(state, attacker, victim) {
  if (state.over || victim.heldBy >= 0 || attacker.holding) return false;
  // Waehrend des Ausweichens nicht greifbar (Leon), ganze Animation
  if (dodgeInvulnerable(victim)) {
    state.message = `${victim.name}: Greifen ausgewichen!`;
    return false;
  }
  if (victim.invuln > 0.2) return false;
  victim.shielding = false; victim.shieldStun = 0; victim.ducking = false;
  clearEdgeLasso(victim);
  victim.attackT = 0; victim.charging = false; // Lade-Fortschritt bleibt gespeichert
    victim.vx = 0; victim.vy = 0;
  victim.heldBy = attacker.id;
  victim.whipBound = true; // Peitschenende um Koerper + Arme
  // Leon 22:17: exakt in der aktuellen Drehposition
  // umwickelt - Paper-Turn wird eingefroren, Lasso passt
  // seine Breite an diese schmale Position an.
  victim.grabTurn = { ...paperTurnVisual(victim), face: victim.face };
  attacker.holding = true;
  // Luft-Grab (Leon 21:32): Gegner gestunnt/eingewickelt,
  // Greifer zieht sich an ihn heran statt umgekehrt.
  attacker.airGrab = attacker.grabKind === 'air' || !attacker.grounded;
  attacker.airThrowChoice = ''; attacker.airThrowPhase = '';
  if (attacker.airGrab) {
    victim.attackT = 0; victim.vx = 0; victim.vy = 0;
    victim.grounded = false; attacker.vx = 0; attacker.vy = 0;
    attacker.grounded = false;
  }
  // Von wabbelig sofort straff + heranziehen (Leon): Pull
  // startet am Trefferpunkt, Dauer nach Distanz, danach
  // erst Strikes/Wuerfe wie bisher (Luft: Richtung waehlen).
  attacker.whipFromDx = loopDelta(attacker.x, victim.x);
  attacker.whipFromY = attacker.airGrab ? attacker.y : victim.y;
  attacker.whipSelfFromX = attacker.x;
  attacker.whipPullDur = whipPullDuration(attacker.whipFromDx);
  attacker.whipPullT = attacker.whipPullDur;
  state.whipCrackCount = (state.whipCrackCount || 0) + 1;
  bumpMoveSound(state, 'whipcrack'); // Peitschenhieb beim Treffer
  // 2,0 s Inaktivitaets-Fenster ab erfolgreichem Grab (Leon).
  // Jeder der max. 3 Schlaege startet das Fenster neu.
  attacker.holdT = GRAB_SPEC.holdIdleTime;
  attacker.pummelCd = 0; attacker.pummelCount = 0;
  attacker.pummelAnimT = 0;
  attacker.attackT = 0; attacker.hitDone = true;
  state.message = attacker.airGrab
    ? `${attacker.name}: Luft-Grab! ${victim.name} gestunnt – ich ziehe mich heran, Richtung = Wurf (alle 10 %)`
    : `${attacker.name}: Laserpeitsche trifft ${victim.name} – straff, eingewickelt, herangezogen! Greifen = Schlag (max. 3×10 %), Richtung = Wurf`;
  return true;
}
// Fussball-Hit-Sequenz (Leon): Der getroffene Gegner wird
// gestunnt und im selben Verhaeltnis zum Angreifer mit hoch-
// gezogen. Bis zu 3 Prozent-Hits in regelmaessigen Abstaenden
// (Angriff ca. 1 s), das Bild stockt bei jedem Hit ganz kurz
// (Hitstop) mit Hit-Animation am Getroffenen. Sarg mit Kreuz +
// Glockenturm nur, wenn dadurch 0 % erreicht werden.
export function applyScrewHit(state, attacker, victim) {
  // Hoehepunkt = Angriffsende (Leon): ab dem Apex kein Hit mehr.
  if (attacker.footballApex || attacker.vy >= 0) return 0;
  if (!attacker.screwHitsDone) attacker.screwAgeT = 0;
  attacker.screwHitsDone = (attacker.screwHitsDone || 0) + 1;
  const hitNo = attacker.screwHitsDone;
  const screwHit = hitEfficiencyForPoint(
    { x:attacker.x + attacker.w/2, y:attacker.y + attacker.h/2 }, victim);
  const percentDamage = efficiencyDamage(
    ATTACK_SPEC.screwPercentDamages[hitNo - 1] ?? 20,
    screwHit.efficiency);
  victim.percent = Math.max(0,
    (victim.percent ?? PERCENT_SPEC.max) - percentDamage);
  victim.lastPercentDamage = percentDamage;
  if (percentDamage > 0) {
    dropSpriteOnPercentHit(state, victim, attacker);
    victim.damageTintT = 0.28; victim.damageTintLevel = percentDamage;
    spawnHitFx(state, victim, percentDamage, attacker.face || 1,
      { efficiency:screwHit.efficiency, sweetspot:screwHit.sweetspot,
        point:screwHit.point });
  }
  victim.hitAnimT = 0.28;
  triggerPlaneHits(state, 0.6 + hitNo * 0.2); // Hobel auf Holz
  victim.invuln = Math.max(victim.invuln, 0.40);
  victim.vx = 0; victim.vy = 0; victim.attackT = 0;
  victim.charging = false; victim.shielding = false; // Lade-Fortschritt bleibt gespeichert
  setDamagePose(victim, screwHit.point, percentDamage, attacker.face || 1);
  applyHitstop(state, percentDamage, { sweetspot: screwHit.sweetspot, dir: attacker.face || 1, grounded: !!victim.grounded, attackerId: attacker.id ?? -1, victimId: victim.id ?? -1 }); // Bild stockt kurz
  if (victim.percent <= 0) {
    // Sarg NUR, wenn die Prozent dadurch 0 % erreichen (Leon),
    // nicht automatisch beim letzten Hit.
    attacker.screwTarget = -1; attacker.screwNextHitT = 0;
    victim.screwStunT = 0;
    startCoffin(state, attacker, victim);
  } else if (hitNo >= ATTACK_SPEC.screwHits) {
    attacker.screwTarget = -1; attacker.screwNextHitT = 0;
    victim.screwStunT = 0;
    state.message = `${attacker.name}: Fußball-Hit 3/3 (−${percentDamage} % → ${Math.ceil(victim.percent)} %)`;
  } else {
    victim.screwStunT = 1;
    attacker.screwNextHitT = ATTACK_SPEC.screwHitGap;
    state.message = `${attacker.name}: Fußball-Hit ${hitNo}/3 (−${percentDamage} % → ${Math.ceil(victim.percent)} %)`;
  }
  return hitNo;
}
// Mitgezogenen Gegner IMMER sauber loslassen + trennen
// (Leon-Bug 29.12.: beide stuck ineinander nach Up Heavy).
// Watchdog: Landung, Cancel, Sarg, Wand oder Ablauf duerfen
// nie einen gepinnten Dauer-Stun hinterlassen.
export function releaseScrew(state, attacker, separate = true) {
  if (!attacker || attacker.screwTarget < 0) return false;
  const victim = state.players[attacker.screwTarget];
  attacker.screwTarget = -1; attacker.screwNextHitT = 0;
  attacker.screwHitsDone = 0;
  if (victim) {
    victim.screwStunT = 0; victim.hitAnimT = 0;
    if (separate && !victim.out && victim.coffinT <= 0) {
      const dir = Math.sign(loopDelta(attacker.x + attacker.w / 2,
        victim.x + victim.w / 2)) || attacker.face || 1;
      victim.x = wrapX(victim.x + dir * (attacker.w * 0.75));
      victim.vx = dir * 260;
      if (victim.grounded) victim.vy = Math.min(victim.vy, -160);
      victim.grounded = false;
      attacker.vx = -dir * 160;
      resolveTerrainOverlap(state, victim);
    }
  }
  return true;
}
// Hoehepunkt erreicht: Angriff endet, mitgezogener Gegner wird
// losgelassen, Ball bleibt bis zur Landung (Leon, gewollt).
export function endFootballAttack(state, attacker) {
  if (!attacker.football || attacker.footballApex) return false;
  attacker.footballApex = true;
  if (!attacker.doubleBall) bumpMoveSound(state, 'ballinert');
  if (attacker.attackKind === 'screw') attacker.attackT = 0;
  releaseScrew(state, attacker, true);
  return true;
}
export function updateScrew(state, dt) {
  for (const attacker of state.players) {
    if (attacker.football && attacker.vy >= 0) {
      endFootballAttack(state, attacker);
      // Doppelsprung-Ball (Leon): am Hoehepunkt wieder Character.
      if (attacker.doubleBall) {
        attacker.football = false; attacker.footballApex = false;
        attacker.doubleBall = false;
        resolveTerrainOverlap(state, attacker);
      }
    }
    if (attacker.screwTarget < 0) continue;
    const victim = state.players[attacker.screwTarget];
    // Watchdog (Leon): kein Fussball mehr / gelandet / Sarg /
    // draussen / zu lange (max. ~1,2 s) -> sofort loslassen
    // und trennen, statt ewig ineinander zu haengen.
    attacker.screwAgeT = (attacker.screwAgeT || 0) + dt;
    if (!victim || victim.coffinT > 0 || victim.out ||
        !attacker.football || attacker.grounded ||
        attacker.coffinT > 0 || attacker.out ||
        attacker.screwAgeT > 1.25) {
      attacker.screwAgeT = 0;
      releaseScrew(state, attacker, true);
      continue;
    }
    // Immer dasselbe Verhaeltnis zum Gegner wie beim Treffer
    victim.x = wrapX(attacker.x + attacker.screwOffsetX);
    victim.y = attacker.y + attacker.screwOffsetY;
    victim.vx = 0; victim.vy = 0;
    victim.screwStunT = Math.max(victim.screwStunT, 0.20);
    attacker.screwNextHitT -= dt;
    if (attacker.screwNextHitT <= 0) applyScrewHit(state, attacker, victim);
  }
}
export function wallJumpReady(p) {
  if (!p.wallDir || p.grounded) return false;
  // Instant nur Frames 0-6 nach Wandkontakt, sonst erst nach
  // Slide-Frame 10 (Slide-Animation muss gelaufen sein).
  return p.wallContactT <= wallInstantWindow || p.slideT >= wallSlideReady;
}

// Triple-Kette nur, wenn wirklich gesprintet wird (Leon):
// Toggle an reicht im Stand nicht, das Tempo muss ueber dem
// normalen Lauf-Max liegen (Ansprintweg geschafft).
export function canTriple(p) {
  return !!p.sprinting && Math.abs(p.vx) >= MOVE.tripleMinSpeed;
}

function doGroundJump(state, p, input = {}) {
  // Custom Moves aus den Einstellungen (Leon/1.0): Ducken +
  // Sprint + Sprung = Long Jump, Ducken + Sprung = Backflip
  // (so hoch wie Triple 3). Aus = normaler Sprung.
  if (state?.customMoves && p.ducking && p.grounded) {
    p.jumpStage = 1; p.chainStage = 1; p.chainWindow = 0;
    p.grounded = false; p.coyote = 0; p.jumpBuffer = 0; p.ducking = false; p.jumpedAir = true; p.fastFalling = false;
    if (p.sprinting) {
      p.vx = p.face * 640; p.vy = -540; p.lastJump = 'Long Jump';
      state.message = `${p.name}: Long Jump!`;
    } else {
      p.vx = -p.face * 190; p.vy = -MOVE.jumpSpeeds[2];
      p.lastJump = 'Backflip';
      state.message = `${p.name}: Backflip!`;
    }
    return;
  }
  const inChain = p.chainWindow > 0 && p.chainStage > 1 && canTriple(p);
  const stage = inChain ? p.chainStage : 1;
  p.jumpStage = stage;
  p.vy = -MOVE.jumpSpeeds[stage - 1];
  if (stage === 3) p.vx += Math.sign(p.vx) * MOVE.tripleBoost;
  p.lastJump = stage === 1 ? 'Sprung' : stage === 2 ? 'Triple 2' : 'Triple 3';
  bumpMoveSound(state, stage === 1 ? 'jump' : 'triple');
  p.ducking = false;
  p.grounded = false; p.coyote = 0; p.jumpBuffer = 0; p.jumpedAir = true; p.fastFalling = false;
  p.chainWindow = 0; p.chainStage = 1;
}

function doWallJump(p, dir) {
  const holdingToward = dir === p.wallDir;
  p.vy = -MOVE.wallJumpSpeed;
  // Richtung Wand halten: minimal weg, danach ohne Momentum zurueck
  // zur Wand. Weg/neutral halten: normaler Abpraller mit Distanz.
  p.vx = -p.wallDir * (holdingToward ? MOVE.wallJumpMinimalAway : MOVE.wallJumpAway);
  p.face = -p.wallDir;
  p.lastJump = holdingToward ? 'Wall Jump (minimal)' : 'Wall Jump';
  p._moveSound = 'walljump';
  p.jumpStage = 0; p.chainStage = 1; p.chainWindow = 0;
  p.airJump = true; // Wandkontakt resettet Doppelsprung
  p.wallDir = 0; p.wallContactT = 0; p.slideT = 0; p.wallSliding = false;
  p.jumpBuffer = 0; p.grounded = false; p.jumpedAir = true; p.fastFalling = false;
}

// Kurz vor der Landung frisst der Doppelsprung die Triple-Kette
// nicht: gepufferter Sprung wartet aufs Fenster nach der Landung.
export function nearGroundForChain(p) {
  // Ohne Sprint-Tempo keine Kette reservieren: dann darf der
  // Doppelsprung normal ausloesen.
  if (!canTriple(p)) return false;
  if (!(p.jumpStage === 1 || p.jumpStage === 2) || p.vy <= 0) return false;
  const probe = { x: p.x + 2, y: p.y + p.h, w: p.w - 4, h: 42 };
  return solidsAround(probe).some(b => overlap(probe, b));
}

// Editor-Objekt-Physics als echte Spielphysik (online-200):
// Gravity/Friction/Bounce/Damage-Zonen aus map.physics,
// Objekt-Stacks, Zeichnungen und Hitboxen wirken im Schritt.
export function editorPhysicsForPlayer(state, p) {
  const zones = state?.editorPhysicsZones ||
    (state ? (state.editorPhysicsZones =
      editorPhysicsZones(state.map || {})) : []);
  const cx = (p.x + p.w / 2) / UNIT, feet = (p.y + p.h) / UNIT;
  const cy = (p.y + p.h / 2) / UNIT;
  const inside = z => cx >= z.x && cx <= z.x + z.w &&
    cy >= z.y - .5 && feet <= z.y + z.h + .5;
  const active = zones.filter(inside);
  let gravityScale = 1, frictionScale = 1, bounce = 0, damage = 0;
  for (const z of active) {
    if (z.physics === 'gravity')
      gravityScale *= z.params.gravityScale ?? .5;
    if (z.physics === 'friction')
      frictionScale *= z.params.frictionScale ?? .25;
    if (z.physics === 'bounce')
      bounce = Math.max(bounce, z.params.bounce ?? 1.4);
    if (z.physics === 'damage')
      damage += z.params.damage ?? 10;
  }
  return { active, gravityScale, frictionScale, bounce, damage };
}
function applyEditorPhysics(state, p, input, dt) {
  const fx = editorPhysicsForPlayer(state, p);
  p.editorPhysics = fx;
  p.editorDamageCd = Math.max(0, (p.editorDamageCd || 0) - dt);
  if (!p.grounded && fx.gravityScale !== 1)
    p.vy += MOVE.gravity * (fx.gravityScale - 1) * dt;
  if (p.grounded && fx.frictionScale !== 1) {
    // Klein = rutschig: Momentum bleibt; gross = griffig:
    // staerkere Bodenreibung. Steuerung bleibt moeglich.
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (!dir)
      p.vx *= Math.exp(-(fx.frictionScale - 1) * 3.5 * dt);
    else if (Math.sign(p.vx) !== dir)
      p.vx *= Math.exp(-(fx.frictionScale - 1) * 2 * dt);
  }
  if (fx.damage > 0 && p.editorDamageCd <= 0 &&
      p.coffinT <= 0 && p.invuln <= 0) {
    p.percent = Math.max(0, (p.percent ?? 150) - fx.damage);
    p.damageTintT = .25; p.hitPoseT = 4 / 60;
    p.editorDamageCd = .75;
    state.editorDamageCount = (state.editorDamageCount || 0) + 1;
    state.message = `${p.name}: Spike-Physics -${fx.damage} %`;
    bumpMoveSound(state, 'spike');
    if (p.percent <= 0) startCoffin(state, p, p);
  }
  return fx;
}

export function stepPlayer(state, p, input, dt) {
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  // Rechter-Stick-Flick (Leon): eigene Richtungsfelder, damit
  // er nie als Laufen/Ducken/Fastfall/Wurf zaehlt. Er ist ein
  // Quick-Druck in genau dieser Richtung.
  applyEditorPhysics(state, p, input, dt);
  const cstickDir = cstickDirectionOf(input);
  const cstickPressed = !!cstickDir && !input.cstickHeld;
  const buttonQuickPressed =
    !!(input.quickPressed ?? input.attackPressed);
  const cstickHeavy = cstickPressed && !!input.cstickHeavy;
  const cstickQuick = cstickPressed && !cstickHeavy;
  const anyQuickPressed = buttonQuickPressed || cstickQuick;
  // Frisch Runter (Stick/Pad/S) fuer die Stampfattacke: nur der
  // Druck in der Luft zaehlt, gehaltenes Runter vom Ducken nicht.
  const downPressed = !!input.down && !p.prevDown;
  p.prevDown = !!input.down;
  // Spezial ist ein Druck, kein Halten (Leon 2026-12-29:
  // Spezial halten feuerte infinite Raketen). Die Simulation
  // bildet die Kante selbst: attackHeldPrev latcht, solange
  // Spezial gehalten ODER specialPressed wiederholt gemeldet
  // wird (Touch-Repeat/Online-Redundanz), und loest erst nach
  // einem Frame ganz ohne Spezial-Signal. Keine Input-Quelle
  // kann durch Halten erneut ausloesen; erst loslassen +
  // neu druecken zaehlt wieder. Oben im Schritt, damit auch
  // Stun/Sarg/Grab das Loslassen registrieren.
  const specialPressed = (!!input.specialPressed &&
    !p.attackHeldPrev) || cstickHeavy;
  p.attackHeldPrev = !!input.special || !!input.specialPressed;
  // Frische Richtung fuer den Wurf aus dem Grab (Leon): nur
  // neu Steuern wirft, eine schon gehaltene Richtung nicht.
  const freshLeft = !!input.left && !p.prevInputLeft;
  const freshRight = !!input.right && !p.prevInputRight;
  const freshUp = !!input.up && !p.prevInputUp;
  const freshDown = !!input.down && !p.prevInputDown;
  p.prevInputLeft = !!input.left; p.prevInputRight = !!input.right;
  p.prevInputUp = !!input.up; p.prevInputDown = !!input.down;
  p.upQuickUpBufferT = Math.max(0, (p.upQuickUpBufferT || 0) - dt);
  p.upQuickQuickBufferT = Math.max(0,
    (p.upQuickQuickBufferT || 0) - dt);
  if (freshUp && !p.grounded) {
    p.upQuickUpBufferT = ATTACK_SPEC.upQuickInputBuffer;
    p.upQuickSideBuffer = dir; // diagonal nur mit Seite
  }
  if ((p.upQuickUpBufferT || 0) <= 0) p.upQuickSideBuffer = 0;
  // Spin-Ausrichtung bis Animationsende steuern (online-96/97).
  updateSpinOrientation(p, input, dt);
  if (anyQuickPressed && !p.grounded)
    p.upQuickQuickBufferT = ATTACK_SPEC.upQuickInputBuffer;
  // Luft-Quick-Alter fuer das Fastfall-Fenster (4 Frames).
  if (airQuickActive(p)) p.airQuickAgeT =
    (p.airQuickAgeT || 0) + dt;
  else if (!p.attackStartedAirborne ||
      !(p.attackT > 0 || inAttackRecovery(p)))
    p.airQuickAgeT = 0;
  // Fastfall (Leon online-199): frisch Runter erst ab
  // Hoehepunkt (vy >= 0), im Fall dann immer. Ausnahme
  // Luft-Quick: sie zaehlt als Fall, aber erst nach 4
  // Frames Animation darf frisch Runter auch vor dem
  // Hoehepunkt Fastfall starten; Angriff laeuft weiter.
  // Gehaltenes Runter von vorher zaehlt nicht (freshDown).
  // Staerke bleibt 3,5x; Down-Quick bremst ihn nicht.
  const _whirlSteer = (p.attackKind === 'upwhirl' ||
    p.attackKind === 'sidewhirl') && (input.left || input.right);
  if (freshDown && !p.grounded && !p.fastFalling &&
      !_whirlSteer && fastfallReady(p) &&
      !p.climbing && !p.poundPhase && p.dodgeT <= 0 &&
      p.heldBy < 0 && !p.holding && p.coffinT <= 0 &&
      !(p.knockFlightT > 0) && p.screwStunT <= 0 &&
      !anyQuickPressed) {
    p.fastFalling = true;
    if (p.vy < 0) p.vy = 0;
    bumpMoveSound(state, 'fastfall');
    state.message = `${p.name}: Fastfall – 3,5× so schnell runter!`;
  }
  if (p.grounded) { p.fastFalling = false; p.jumpedAir = false; }
  p.poundLandT = Math.max(0, (p.poundLandT || 0) - dt);
  p.ladderRegrabT = Math.max(0, (p.ladderRegrabT || 0) - dt);
  const vxStart = p.vx; // fuer Pivot-Grab (Umdrehen im Lauf)
  const faceStart = p.face; // fuer Boost-Pivot (Richtung umkehren)
  p.grabBuffer = Math.max(0, (p.grabBuffer || 0) - dt);
  p.rollCancelWindow = Math.max(0, (p.rollCancelWindow || 0) - dt);
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.recoveryT = Math.max(0, (p.recoveryT || 0) - dt);
  p.whiffT=Math.max(0,(p.whiffT||0)-dt);
  p.blockedT=Math.max(0,(p.blockedT||0)-dt);
  p.comboBuffer = Math.max(0, (p.comboBuffer || 0) - dt);
  const recoveryActive = inAttackRecovery(p);
  p.specialCd = Math.max(0, (p.specialCd||0) - dt);
  p.missileCd = Math.max(0, (p.missileCd||0) - dt);
  p.bombCd = Math.max(0, (p.bombCd||0) - dt);
  p.comboWindow = Math.max(0, (p.comboWindow||0) - dt);
  if (p.comboWindow === 0) p.comboStage = 0;
  const nextHitBefore = p.nextHitT || 0;
  p.nextHitT = Math.max(0, nextHitBefore - dt);
  // Nur Multi-Hit (Fair) darf erneut treffen, wenn nextHitT
  // ablaeuft. Sonst wuerde ein langer Slide das Schild jeden
  // Frame erneut treffen und brechen.
  if (nextHitBefore > 0 && p.nextHitT === 0 && p.attackT > 0)
    p.hitDone = false;
  p.invuln = Math.max(0, p.invuln - dt);
  p.shieldHp = p.shieldHp ?? FIGHT.shield.max;
  p.shieldStun = Math.max(0, (p.shieldStun||0) - dt);
  p.parryFreezeT = Math.max(0, (p.parryFreezeT||0) - dt);
  p.shieldDropT = Math.max(0, (p.shieldDropT||0) - dt);
  p.parryFlashT = Math.max(0, (p.parryFlashT||0) - dt);
  p.parryAnswerT = Math.max(0, (p.parryAnswerT||0) - dt);
  // Dodge-Ermuedung klingt ab, wenn man nicht ausweicht:
  // nach Ruhezeit ist der naechste Dodge wieder voll.
  if (p.dodgeT <= 0 && (p.dodgeChain || 0) > 0) {
    p.dodgeRestT = (p.dodgeRestT || 0) + dt;
    if (p.dodgeRestT >= SPRITE_TAKT_SPEC.dodgeFatigueReset) {
      p.dodgeChain = 0; p.dodgeRestT = 0;
    }
  }
  if (p.shieldGlowT > 0) {
    p.shieldGlowT = Math.max(0, p.shieldGlowT - dt);
    if (p.shieldGlowT === 0) { // Zielgroesse erreicht, Anzeige = HP
      p.shieldGlowFrom = p.shieldHp; p.shieldGlowTo = p.shieldHp;
      p.shieldGlowDamage = 0;
    }
  }
  p.landingLag = Math.max(0, (p.landingLag||0) - dt);
  if (p.shieldBreakT > 0) {
    p.shieldBreakT = Math.max(0, p.shieldBreakT - dt);
    p.shielding = false;
    if (p.shieldBreakT === 0) p.shieldHp = FIGHT.shield.max * 0.55;
  }
  p.pummelCd = Math.max(0, (p.pummelCd||0) - dt);
  p.pummelAnimT = Math.max(0, (p.pummelAnimT||0) - dt);
  p.airThrowAnimT = Math.max(0, (p.airThrowAnimT||0) - dt);
  p.downBounceT = Math.max(0, (p.downBounceT||0) - dt);
  p.spikeBounceT = Math.max(0, (p.spikeBounceT||0) - dt);
  if (p.spikeBounce) {
    p.spikeBounce.t -= dt;
    if (p.spikeBounce.t <= 0 || p.dodgeT > 0 || p.heldBy >= 0 ||
        p.coffinT > 0) p.spikeBounce = null;
  }
  p.missileFreezeT = Math.max(0, (p.missileFreezeT||0) - dt);
  p.hitAnimT = Math.max(0, (p.hitAnimT||0) - dt);
  p.victoryT = Math.max(0, (p.victoryT||0) - dt);
  // Damage-Blend-Timer (Sakurai 4f): lief vorher nie
  // herunter, Blend blieb 0 - jetzt zaehlt er normal.
  p.hitPoseT = Math.max(0, (p.hitPoseT||0) - dt);
  p.knockCapT = Math.max(0, (p.knockCapT||0) - dt);
  enforceKnockbackCap(state, p);
  p.damageTintT = Math.max(0, (p.damageTintT||0) - dt);
  if (p.clashStunT > 0) { // Boden-Clash: Wucht aushalten (Leon)
    p.clashStunT = Math.max(0, p.clashStunT - dt);
    p.vx = 0; p.shielding = false; p.ducking = false;
    p.vy = Math.min(MOVE.maxFall, p.vy + MOVE.gravity * dt);
    moveAndCollide(state, p, dt);
    return;
  }
  const foeP = foeFor(state, p);
  if (p.coffinT > 0) {
    // Sarg statt Character (0 %, Leon): steht/faellt als Sarg,
    // keine Aktion. Danach K.O.: Leben weg, Respawn mit 500 %.
    p.coffinT = Math.max(0, p.coffinT - dt);
    p.vx = 0; p.shielding = false; p.ducking = false; p.attackT = 0;
    p.vy = Math.min(MOVE.maxFall, p.vy + MOVE.gravity * dt);
    moveAndCollide(state, p, dt);
    if (p.coffinT === 0) {
      const by = p.coffinAttacker || state.players[p.coffinBy] || foeP;
      p.coffinBy = -1; p.coffinAttacker = null;
      handleKO(state, by, p); // Leben abziehen, Respawn 500 % / Runde
    }
    return;
  }
  if (p.screwStunT > 0) {
    // Vom Fussball gestunnt und mit hochgezogen (Leon): keine
    // Aktion, Position/Verhaeltnis haelt der Angreifer in step().
    // Failsafe: Timer laeuft IMMER ab (Watchdog in updateScrew
    // refresht nur, solange der Angriff wirklich laeuft) -
    // nie wieder Dauer-Stuck ineinander (Leon 29.12.).
    p.screwStunT = Math.max(0, p.screwStunT - dt);
    p.vx = 0; p.vy = 0; p.shielding = false; p.ducking = false;
    return;
  }
  if ((p.canStunT || 0) > 0) {
    // Leere-Dosen-Stun exakt 0,2 s (Leon): keine Aktion.
    p.canStunT = Math.max(0, p.canStunT - dt);
    p.shielding = false; p.ducking = false; p.attackT = 0;
    p.vy = Math.min(MOVE.maxFall, p.vy + MOVE.gravity * dt);
    if (p.grounded) p.vx *= Math.max(0, 1 - 7 * dt);
    moveAndCollide(state, p, dt);
    return;
  }
  if (p.throwStunT > 0) {
    // Wurf-Stun: erst danach wieder steuerbar (Leon).
    p.throwStunT = Math.max(0, p.throwStunT - dt);
    p.shielding = false; p.ducking = false; p.attackT = 0;
    p.vy = Math.min(MOVE.maxFall, p.vy + MOVE.gravity * dt);
    if (p.grounded) p.vx *= Math.max(0, 1 - 7 * dt);
    moveAndCollide(state, p, dt);
    return;
  }
  if (p.knockFlightT > 0) {
    // Flammenflug: exakt 1 s, Geschwindigkeit/Richtung fix,
    // keine Steuerung/Aktion. Wand/Boden kollidieren normal;
    // danach Kontrolle + logisches Abklingen (knockRecoverT).
    p.knockFlightT = Math.max(0, p.knockFlightT - dt);
    p.vx = p.knockFlightVx; p.vy = p.knockFlightVy;
    p.shielding = false; p.ducking = false; p.attackT = 0;
    p.fastFalling = false;
    moveAndCollide(state, p, dt);
    enforceKnockbackCap(state, p);
    if (p.knockFlightT === 0) {
      p.knockRecoverT = Math.max(p.knockRecoverT || 0,
        KNOCKBACK_SPEC.recoverSeconds);
      state.message = `${p.name}: Kontrolle zurück – Momentum klingt ab`;
    }
    return;
  }
  if (p.knockRecoverT > 0) {
    // Angenehm/logisch langsamer: exponentielles Abklingen
    // Richtung normaler Caps, Steuerung wirkt sofort wieder
    // auf das Momentum (unten normale Luft-/Bodensteuerung).
    p.knockRecoverT = Math.max(0, p.knockRecoverT - dt);
    const decay = Math.exp(-2.6 * dt);
    const capX = MOVE.sprintSpeed;
    if (Math.abs(p.vx) > capX)
      p.vx = Math.sign(p.vx) * (capX + (Math.abs(p.vx) - capX) * decay);
    if (p.vy > MOVE.maxFall)
      p.vy = MOVE.maxFall + (p.vy - MOVE.maxFall) * decay;
    else if (p.vy < -MOVE.maxFall)
      p.vy = -MOVE.maxFall + (p.vy + MOVE.maxFall) * decay;
  }
  // Kanten-Lasso (Leon online-99): Pull an die Kante, Hang,
  // Rolle/Aufstieg/Absprung. Keine Angriffe am Hang.
  if (p.edgePullT > 0 || p.ledgeHang || p.ledgeRollT > 0) {
    const e = p.ledgeEdge || p.edgeTarget;
    p.shielding = false; p.ducking = false; p.attackT = 0;
    p.fastFalling = false;
    if (p.ledgeRollT > 0) {
      p.ledgeRollT = Math.max(0, p.ledgeRollT - dt);
      const dur = p.ledgeRollDur || EDGE_LASSO_SPEC.rollSeconds;
      const u = Math.max(0, Math.min(1, 1 - p.ledgeRollT / dur));
      const ez = 1 - Math.pow(1 - u, 2);
      const fromX = p.ledgeRollFromX;
      p.x = wrapX(fromX + loopDelta(fromX, p.ledgeRollToX) * ez);
      p.y = p.ledgeRollY; p.vx = (p.ledgeRollDir || p.face) * 520;
      p.vy = 0; p.grounded = true; p.face = p.ledgeRollDir || p.face;
      p.ballSpin = (p.ballSpin || 0) +
        (p.ledgeRollDir || p.face) * dt * 16;
      if (p.ledgeRollT <= 0) {
        p.x = wrapX(p.ledgeRollToX); p.y = p.ledgeRollY;
        p.vx = 0; p.vy = 0; p.grounded = true; p.airJump = true;
        clearEdgeLasso(p); resolveTerrainOverlap(state, p);
        state.message = `${p.name}: Vorwärtsrolle bis zur Plattform-Mitte!`;
      }
      return;
    }
    if (!e || !blockAt(e.tx, e.ty)) { // Kante weg (Block gebrochen)
      clearEdgeLasso(p); p.grounded = false; p.vy = Math.max(p.vy, 60);
      bumpMoveSound(state, 'ledgedrop');
      moveAndCollide(state, p, dt); return;
    }
    const hangX = e.dir > 0 ? e.x - p.w - 2 : e.x + 2;
    const hangY = e.y + EDGE_LASSO_SPEC.hangDrop;
    if (p.edgePullT > 0) {
      p.edgePullT = Math.max(0, p.edgePullT - dt);
      const u = Math.max(0, Math.min(1,
        1 - p.edgePullT / Math.max(0.001, p.edgePullDur || 1)));
      const ez = 1 - Math.pow(1 - u, 2.2);
      p.x = wrapX(p.edgeFromX + loopDelta(p.edgeFromX, hangX) * ez);
      p.y = p.edgeFromY + (hangY - p.edgeFromY) * ez;
      p.vx = 0; p.vy = 0; p.grounded = false; p.face = e.dir;
      if (p.edgePullT <= 0) {
        p.x = wrapX(hangX); p.y = hangY;
        p.ledgeHang = true; p.ledgeEdge = e; p.ledgeT = 0;
        p.edgeLassoMode = false; p.edgeTarget = null;
        p.invuln = Math.max(p.invuln || 0,
          EDGE_LASSO_SPEC.invulnSeconds);
        p.airJump = true; p.poundUsed = false;
        bumpMoveSound(state, 'ledgehang');
        state.message = `${p.name}: an der Kante! 1 s unverwundbar – zur Plattform = drauf, weg = fallen, Manöver+hin = Rolle`;
      }
      return;
    }
    // Hang
    p.ledgeT = (p.ledgeT || 0) + dt;
    p.x = wrapX(hangX); p.y = hangY;
    p.vx = 0; p.vy = 0; p.grounded = false; p.face = e.dir;
    const toward = dir === e.dir, away = dir === -e.dir;
    const maneuver = !!(input.jumpPressed || anyQuickPressed ||
      specialPressed || input.grabPressed || input.shieldPressed ||
      input.poundPressed || input.ladderPressed ||
      input.sprintPressed);
    const climbOn = () => {
      clearEdgeLasso(p);
      p.x = wrapX(e.dir > 0 ? e.x + EDGE_LASSO_SPEC.climbInset
        : e.x - EDGE_LASSO_SPEC.climbInset - p.w);
      p.y = e.y - p.h; p.vx = 0; p.vy = 0; p.grounded = true;
      p.face = e.dir; p.airJump = true; p.poundUsed = false;
      resolveTerrainOverlap(state, p);
      bumpMoveSound(state, 'ledgeclimb');
      state.message = `${p.name}: direkt an der Kante auf die Plattform gestiegen`;
    };
    if (maneuver && (toward || input.up)) {
      // Vorwaertsrolle als Ball bis zur Mitte (Leon)
      const toX = e.centerX - p.w / 2;
      const dist = Math.abs(loopDelta(p.x, toX));
      p.ledgeHang = false; p.ledgeEdge = null;
      p.ledgeRollFromX = e.dir > 0 ? e.x + 4 : e.x - p.w - 4;
      p.ledgeRollToX = toX; p.ledgeRollY = e.y - p.h;
      p.ledgeRollDir = e.dir;
      p.ledgeRollDur = Math.max(0.32, Math.min(
        EDGE_LASSO_SPEC.rollMaxSeconds,
        EDGE_LASSO_SPEC.rollSeconds + dist / 1400));
      p.ledgeRollT = p.ledgeRollDur;
      p.x = wrapX(p.ledgeRollFromX); p.y = p.ledgeRollY;
      p.grounded = true; p.face = e.dir;
      p.invuln = Math.max(p.invuln || 0, p.ledgeRollDur);
      bumpMoveSound(state, 'ledgeroll');
      triggerSpinWhoosh(state, p, 0.8);
      state.message = `${p.name}: Vorwärtsrolle als Ball zur Plattform-Mitte!`;
      return;
    }
    if (input.jumpPressed) { // normal wie vom Boden, von der Kante
      clearEdgeLasso(p);
      p.grounded = true; p.coyote = MOVE.coyote;
      p.chainWindow = 0; p.chainStage = 1; p.airJump = true;
      doGroundJump(state, p, input);
      if (dir) p.vx = dir * Math.max(Math.abs(p.vx), 240);
      p.face = dir || e.dir;
      moveAndCollide(state, p, dt); return;
    }
    if (maneuver) { // loslassen, Angriff wird NICHT ausgefuehrt
      const wasShield = !!input.shieldPressed;
      clearEdgeLasso(p); p.grounded = false;
      p.vx = away ? -e.dir * 300 : wasShield ? -e.dir * 260 : 0;
      p.vy = wasShield ? -120 : 40;
      if (wasShield) { p.dodgeKind = 'air'; p.dodgeDir = -e.dir;
        p.dodgeForm = 'y-spin'; p.dodgeT = FIGHT.shield.airTime;
        p.airDodgeUsed = true; bumpMoveSound(state, 'dodge'); }
      else bumpMoveSound(state, 'ledgedrop');
      state.message = `${p.name}: Kante losgelassen (kein Angriff am Hang)`;
      moveAndCollide(state, p, dt); return;
    }
    if (toward || input.up) { climbOn(); return; }
    if (away || input.down) {
      clearEdgeLasso(p); p.grounded = false;
      p.vx = -e.dir * 220; p.vy = 60; p.face = -e.dir;
      bumpMoveSound(state, 'ledgedrop');
      state.message = `${p.name}: von der Kante gefallen`;
      moveAndCollide(state, p, dt); return;
    }
    return; // haengen, keine Angriffe
  }
  if (p.heldBy >= 0) {
    // Festgehalten: keine Aktionen. Mashen verkuerzt Leons
    // 2-Sekunden-Regel nicht; losgelassen wird nur durch Wurf,
    // Treffer auf den Greifer oder 2 s ohne Aktion.
    p.vx = 0; p.vy = 0; p.shielding = false; p.ducking = false;
    moveAndCollide(state, p, dt);
    return;
  }
  if (p.holding && p.holdingEnemy >= 0) {
    // Gegner im Lasso (Leon 30.12.): heranziehen, dann
    // Grab-Schlag/Wurf je genau 1 Treffer gegen HP 1/2/3.
    p.vx = 0; p.shielding = false; p.ducking = false;
    if (p.airGrab) { p.vy = 0; p.grounded = false; }
    const e = heldEnemy(state, p);
    if (!e) { p.holding = false; p.holdingEnemy = -1;
      p.whipPullT = 0; moveAndCollide(state, p, dt); return; }
    const freshDir = freshDown ? 'down' : freshUp ? 'up'
      : freshRight ? (p.face > 0 ? 'forward' : 'back')
      : freshLeft ? (p.face < 0 ? 'forward' : 'back') : '';
    if (p.whipPullT > 0) {
      if (freshDir) p.airThrowChoice = freshDir;
      p.whipPullT = Math.max(0, p.whipPullT - dt);
      const u = 1 - p.whipPullT / Math.max(0.001, p.whipPullDur || 1);
      const ez = 1 - Math.pow(1 - u, 2.2);
      const fromX = p.x + (p.whipFromDx || 0);
      const toX = p.x + p.face * (p.w + 6);
      e.x = wrapX(fromX + loopDelta(fromX, toX) * ez);
      e.y = (p.whipFromY ?? e.y) +
        ((p.y + p.h - e.h) - (p.whipFromY ?? e.y)) * ez;
      e.face = -p.face; e.vx = 0; e.vy = 0;
      if (p.whipPullT <= 0) p.holdT = GRAB_SPEC.holdIdleTime;
      moveAndCollide(state, p, dt); return;
    }
    p.holdT -= dt;
    e.x = wrapX(p.x + p.face * (p.w + 6));
    e.y = p.y + p.h - e.h; e.face = -p.face; e.vx = 0; e.vy = 0;
    const throwDir = freshDir || p.airThrowChoice || '';
    if (throwDir) {
      p.airThrowChoice = '';
      p.airThrowDir = throwDir; p.airThrowFace = p.face;
      p.airThrowAnimDur = AIR_GRAB_SPEC.animSeconds;
      p.airThrowAnimT = AIR_GRAB_SPEC.animSeconds;
      p.airThrowPhase = 'throw';
      const tdir = throwDir === 'back' ? -p.face : p.face;
      if (throwDir === 'back') p.face = -p.face;
      e.heldBy = -1; e.whipBound = false; e.hitInvuln = 0;
      p.holding = false; p.holdT = 0; p.pummelCount = 0;
      p.holdingEnemy = -1; p.airGrab = false;
      p.attackCd = Math.max(p.attackCd, 0.35);
      bumpMoveSound(state, throwDir === 'back' ? 'airthrowkick'
        : throwDir === 'up' ? 'airthrowup' : 'whipthrow');
      const res = hitEnemy(state, e, p, tdir); // Wurf = 1 Treffer
      if (res !== 'dead') { // staerkerer Gegner ueberlebt Wurf
        e.vx = tdir * (throwDir === 'down' ? 245 : 520);
        e.vy = throwDir === 'up' ? -640
          : throwDir === 'down' ? -385 : -300;
        e.stunT = Math.max(e.stunT || 0, 0.45);
        state.message = `${p.name}: Wurf! ${ENEMY_NAMES[e.type]} ueberlebt (${e.hp}/${e.maxHp} HP)`;
      }
    } else if (input.grabPressed && p.pummelCd <= 0 &&
        (p.pummelCount || 0) < GRAB_SPEC.pummelMax) {
      p.pummelCd = GRAB_SPEC.pummelCooldown;
      p.pummelCount = (p.pummelCount || 0) + 1;
      p.pummelAnimT = 0.24;
      p.holdT = p.pummelCount >= GRAB_SPEC.pummelMax
        ? 0.5 : GRAB_SPEC.holdIdleTime;
      e.hitInvuln = 0;
      bumpMoveSound(state, 'enemyhit');
      const res = hitEnemy(state, e, p, p.face); // Schlag = 1 Treffer
      if (res === 'dead') {
        p.holding = false; p.holdT = 0; p.pummelCount = 0;
        p.holdingEnemy = -1; p.airGrab = false; p.whipPullT = 0;
      } else {
        e.x = wrapX(p.x + p.face * (p.w + 6));
        e.y = p.y + p.h - e.h; e.vx = 0; e.vy = 0;
        state.message = `${p.name}: Grab-Schlag ${p.pummelCount}/3 gegen ${ENEMY_NAMES[e.type]} (${e.hp}/${e.maxHp} HP)`;
      }
    } else if (p.holdT <= 0) {
      releaseGrab(state, p); bumpMoveSound(state, 'grabrelease');
      state.message = `${ENEMY_NAMES[e.type]} wird losgelassen!`;
    }
    moveAndCollide(state, p, dt);
    return;
  }
  if (p.holding) {
    p.vx = 0; p.shielding = false; p.ducking = false;
    if (p.airGrab) { p.vy = 0; p.grounded = false; }
    const freshThrowDir = freshDown ? 'down'
      : freshUp ? 'up'
      : freshRight ? (p.face > 0 ? 'forward' : 'back')
      : freshLeft ? (p.face < 0 ? 'forward' : 'back') : '';
    if (p.airGrab && p.airThrowPhase === 'downLift') {
      // Runter-Luftwurf Phase 1 (Leon): eigener Arm zieht den
      // eingewickelten Gegner kurz hoch, dann Phase 2 Slam.
      p.airThrowPhaseT = Math.max(0, (p.airThrowPhaseT || 0) - dt);
      const lift = 1 - p.airThrowPhaseT /
        Math.max(0.001, AIR_GRAB_SPEC.downLiftSeconds);
      foeP.x = wrapX(p.x + p.face * (p.w + 6));
      foeP.y = p.y - AIR_GRAB_SPEC.downLiftPx *
        Math.sin(Math.min(1, lift) * Math.PI / 2);
      foeP.face = -p.face; foeP.grounded = false;
      foeP.vx = 0; foeP.vy = 0;
      if (p.airThrowPhaseT <= 0) {
        // Phase 2: Arm schleudert runter = Spike. Schaden
        // exakt 10 % erst beim Boden-Aufprall (airSpikeImpact),
        // nicht schon beim Loslassen (Leon).
        const face = p.face;
        p.holding = false; p.holdT = 0; p.pummelCount = 0;
        p.airGrab = false; p.airThrowChoice = '';
        p.airThrowPhase = 'downSlam';
        p.airThrowAnimDur = 0.3; p.airThrowAnimT = 0.3;
        foeP.heldBy = -1; foeP.whipBound = false;
        foeP.invuln = 0; foeP.throwStunT = 0.65;
        foeP.vx = face * 70; foeP.vy = AIR_GRAB_SPEC.downSpikeVy;
        foeP.grounded = false;
        foeP.airSpikeImpact = { by: p.id,
          damage: AIR_GRAB_SPEC.throwDamage };
        p.attackCd = Math.max(p.attackCd, 0.35);
        p._moveSound = 'airthrowdownslam';
        state.message = `${p.name}: Arm runter – Spike! Aufprall −10 %`;
      }
      moveAndCollide(state, p, dt);
      return;
    }
    if (p.whipPullT > 0) {
      // Richtung schon waehrend des Heranziehens waehlbar
      // (Leon Luft-Grab): frischer Druck wird gepuffert.
      if (p.airGrab && freshThrowDir) p.airThrowChoice = freshThrowDir;
      p.whipPullT = Math.max(0, p.whipPullT - dt);
      const u = 1 - p.whipPullT / Math.max(0.001, p.whipPullDur || 1);
      const e = 1 - Math.pow(1 - u, 2.2);
      if (p.airGrab) {
        // Greifer zieht SICH an den gestunnten Gegner heran,
        // bis beide auf gleicher Hoehe schweben (Leon).
        const fromX = p.whipSelfFromX ?? p.x;
        const toX = foeP.x - p.face * (p.w + 6);
        p.x = wrapX(fromX + loopDelta(fromX, toX) * e);
        p.y = (p.whipFromY ?? p.y) + (foeP.y - (p.whipFromY ?? p.y)) * e;
        p.vx = 0; p.vy = 0; p.grounded = false;
        foeP.face = -p.face; foeP.grounded = false;
        foeP.vx = 0; foeP.vy = 0;
        if (p.whipPullT <= 0) {
          p.x = wrapX(foeP.x - p.face * (p.w + 6));
          p.y = foeP.y; // exakt gleiche Hoehe, schwebend
          p.holdT = GRAB_SPEC.holdIdleTime;
        }
      } else {
        // Straffe Peitsche zieht den eingewickelten Gegner
        // heran (Leon Boden-Grab); erst danach Strikes/Wuerfe.
        const fromX = p.x + (p.whipFromDx || 0);
        const toX = p.x + p.face * (p.w + 6);
        foeP.x = wrapX(fromX + loopDelta(fromX, toX) * e);
        foeP.y = (p.whipFromY ?? foeP.y) +
          (p.y - (p.whipFromY ?? foeP.y)) * e;
        foeP.face = -p.face; foeP.grounded = p.grounded;
        foeP.vx = 0; foeP.vy = 0;
        if (p.whipPullT <= 0) p.holdT = GRAB_SPEC.holdIdleTime;
      }
      moveAndCollide(state, p, dt);
      return;
    }
    p.holdT -= dt;
    foeP.x = wrapX(p.x + p.face * (p.w + 6)); foeP.y = p.y;
    foeP.face = -p.face;
    foeP.grounded = p.airGrab ? false : p.grounded;
    if (p.airGrab) { foeP.vx = 0; foeP.vy = 0; }
    // Loslassen nur durch frisches Steuern in eine Richtung
    // (Leon); Luft: gepufferte Wahl aus dem Heranziehen gilt.
    const throwDir = p.airGrab
      ? (freshThrowDir || p.airThrowChoice || '') : freshThrowDir;
    if (throwDir && p.airGrab) {
      // Alle Luft-Wuerfe exakt 10 % (Leon 21:32), Animation
      // durch eigene Glieder (airThrowPose), Sounds dazu.
      p.airThrowDir = throwDir; p.airThrowFace = p.face;
      p.airThrowAnimDur = AIR_GRAB_SPEC.animSeconds;
      p.airThrowAnimT = AIR_GRAB_SPEC.animSeconds;
      p.airThrowChoice = '';
      if (throwDir === 'down') {
        p.airThrowPhase = 'downLift';
        p.airThrowPhaseT = AIR_GRAB_SPEC.downLiftSeconds;
        p.airThrowAnimDur = AIR_GRAB_SPEC.downLiftSeconds + 0.3;
        p.airThrowAnimT = p.airThrowAnimDur;
        p._moveSound = 'airthrowdownlift';
        state.message = `${p.name}: Arm zieht ${foeP.name} kurz hoch …`;
      } else if (throwDir === 'forward') {
        // 10%-Schaden-Ball direkt ab + weggeworfen (Leon):
        // sichtbarer Ball trifft sofort, kein Doppelschaden.
        const face = p.face;
        p.holding = false; p.holdT = 0; p.pummelCount = 0;
        p.airGrab = false; p.airThrowPhase = 'throw';
        foeP.heldBy = -1; foeP.whipBound = false;
        foeP.invuln = 0; foeP.throwStunT = 0.38;
        foeP.vx = face * 120; foeP.vy = -60; foeP.grounded = false;
        if (!state.projectiles) state.projectiles = [];
        state.projectiles.push({ kind: 'airthrowball', owner: p.id,
          x: foeP.x + foeP.w / 2 - face * 12, y: foeP.y + foeP.h / 2,
          vx: face * 640, vy: -40, r: 18, w: 36, h: 36,
          life: 0.5, percentDamage: AIR_GRAB_SPEC.throwDamage,
          originX: p.x + p.w / 2, prevX: p.x + p.w / 2,
          grabThrow: true, ratio: 0.4 });
        p.attackCd = Math.max(p.attackCd, 0.35);
        p._moveSound = 'airthrowball';
        state.message = `${p.name}: Schaden-Ball direkt (−10 %) + Vorwärtswurf!`;
      } else if (throwDir === 'back') {
        // Arm wirft nach hinten + eigener Tritt kickt ihn
        // von der Peitsche weg (Leon), exakt 10 %.
        p._moveSound = 'airthrowkick';
        state.message = `${p.name}: Arm wirft + Tritt kickt ${foeP.name} von der Peitsche weg (−10 %)!`;
        hurt(state, p, foeP, -p.face,
          { x: 580, y: -260, grabThrow: true, throwStun: 0.38,
            percentDamage: AIR_GRAB_SPEC.throwDamage });
        p.attackCd = Math.max(p.attackCd, 0.35);
      } else { // up: einfach hoch geschleudert, exakt 10 %
        p._moveSound = 'airthrowup';
        state.message = `${p.name}: ${foeP.name} hoch geschleudert (−10 %)!`;
        hurt(state, p, foeP, p.face,
          { x: 90, y: -740, grabThrow: true, throwStun: 0.42,
            percentDamage: AIR_GRAB_SPEC.throwDamage });
        p.attackCd = Math.max(p.attackCd, 0.35);
      }
    } else if (throwDir) {
      const knock = throwDir === 'up'
        ? { x: 120, y: -640, grabThrow: true, throwStun: 0.38,
            percentDamage: DAMAGE_SPEC.throwUp }
        : throwDir === 'down'
        // Auf den Boden schlagen, dann diagonal eine Character-
        // Laenge in Blickrichtung abprallen (Leon).
        ? { x: GRAB_SPEC.downBounceVx, y: GRAB_SPEC.downBounceVy,
            grabThrow: true, throwStun: 0.45,
            percentDamage: DAMAGE_SPEC.throwDown }
        : throwDir === 'back'
        ? { x: 540, y: -300, grabThrow: true, throwStun: 0.38,
            percentDamage: DAMAGE_SPEC.throwBack }
        : { x: 500, y: -280, grabThrow: true, throwStun: 0.38,
            percentDamage: DAMAGE_SPEC.throwForward };
      const tdir = throwDir === 'back' ? -p.face : p.face;
      if (throwDir === 'back') p.face = -p.face;
      if (throwDir === 'down') foeP.downBounceT = 0.45;
      bumpMoveSound(state, 'throw' + throwDir); // Richtungs-Wurf-Sound
      state.message = `${p.name}: ${throwDir === 'up' ? 'Wurf nach oben'
        : throwDir === 'down' ? 'Bodenschlag – diagonaler Abpraller'
        : throwDir === 'back' ? 'Rückwurf' : 'Vorwärtswurf'}!`;
      hurt(state, p, foeP, tdir, knock);
      p.attackCd = Math.max(p.attackCd, 0.35);
    } else if (!p.airGrab && input.grabPressed && p.pummelCd <= 0 &&
        (p.pummelCount || 0) < GRAB_SPEC.pummelMax) {
      // Mehrfach Grab druecken = bis zu 3 Schlaege a exakt
      // 10 % (Leon, Boden-Grab). Jeder Schlag startet 2 s neu.
      p.pummelCd = GRAB_SPEC.pummelCooldown;
      p.pummelCount = (p.pummelCount || 0) + 1;
      p.pummelAnimT = 0.24;
      p.holdT = p.pummelCount >= GRAB_SPEC.pummelMax
        ? 0.5 : GRAB_SPEC.holdIdleTime;
      foeP.invuln = 0;
      foeP.percent = Math.max(0,
        (foeP.percent ?? PERCENT_SPEC.max) - GRAB_SPEC.pummelDamage);
      foeP.lastPercentDamage = GRAB_SPEC.pummelDamage;
      dropSpriteOnPercentHit(state, foeP, p);
      bumpMoveSound(state, 'pummel');
      foeP.damageTintT = 0.28; foeP.damageTintLevel = GRAB_SPEC.pummelDamage;
      state.thudCount = (state.thudCount || 0) + 1;
      state.thudLevel = Math.max(0.15, GRAB_SPEC.pummelDamage / 60);
      foeP.hitAnimT = 0.24;
      state.message = p.pummelCount >= GRAB_SPEC.pummelMax ? `${p.name}: Grab-Schlag 3/3 (−10 % → ${Math.ceil(foeP.percent)} %) – 0,5 s zum Werfen!` : `${p.name}: Grab-Schlag ${p.pummelCount}/3 (−10 % → ${Math.ceil(foeP.percent)} %)` ;
      if (foeP.percent <= 0) {
        p.holding = false; p.holdT = 0; p.pummelCount = 0;
        p.whipPullT = 0; p.airGrab = false;
        foeP.heldBy = -1; foeP.whipBound = false;
        startCoffin(state, p, foeP);
      }
    } else if (p.airGrab && input.grabPressed) {
      state.message = `${p.name}: Luft-Grab – Richtung wählen = Wurf (alle 10 %)`;
    } else if (input.grabPressed &&
        (p.pummelCount || 0) >= GRAB_SPEC.pummelMax) {
      state.message = `${p.name}: Maximal 3 Grab-Schläge – 0,5 s: Richtung = Wurf, sonst frei!`;
    } else if (p.holdT <= 0) {
      const wasAir = p.airGrab;
      releaseGrab(state, p); bumpMoveSound(state, 'grabrelease');
      state.message = wasAir
        ? `${foeP.name} wird nach 2 Sekunden Schweben losgelassen!`
        : (p.pummelCount||0) >= GRAB_SPEC.pummelMax ? `${foeP.name} befreit sich automatisch (0,5 s nach 3. Schlag vorbei)!` : `${foeP.name} wird nach 2 Sekunden losgelassen!`;
    }
    moveAndCollide(state, p, dt);
    return;
  }
  // Plattformen nach unten verlassen (Leon): stehend auf einer
  // Plattform + runter druecken = durchclippen (Vorrang vor
  // Ducken, kein Pound). Fallend runter gehalten = durch alle
  // Plattformen hindurch. Niemals Bloecke/Boden ganz unten.
  p.dropThroughT = Math.max(0, (p.dropThroughT || 0) - dt);
  p.passPlatforms = !!input.down && !p.grounded &&
    !((p.attackKind === 'upwhirl' ||
       p.attackKind === 'sidewhirl') && p.attackT > 0);
  if (p.grounded && freshDown && !anyQuickPressed &&
      !p.climbing && p.attackT <= 0 && !p.shielding) {
    const feetTy = Math.floor((p.y + p.h + 2) / UNIT);
    const cxTx = Math.floor((p.x + p.w / 2) / UNIT);
    const support = [cxTx - 1, cxTx, cxTx + 1]
      .map(tx => blockAt(tx, feetTy)).find(b => b && b.oneWay &&
        Math.abs(b.ty * UNIT - (p.y + p.h)) < 8);
    const ladderBelow = ladderNear(state, p, 'down');
    if (support && !ladderBelow) {
      p.dropThroughT = 0.30; p.passPlatforms = true;
      bumpMoveSound(state, 'dropthrough');
      p.grounded = false; p.ducking = false;
      p.y += 6; p.vy = Math.max(p.vy, 150);
      state.message = `${p.name}: durch die Plattform nach unten`;
    }
  }
  // Leitern (Leon): hoch/runter klettern, Sprung = abspringen,
  // oben/unten sauber auf der Plattform landen. Animation
  // fuehren Arme/Beine des Characters selbst aus (kein Overlay).
  let justAttached=false;
  if (!p.climbing && input.ladderPressed && p.ladderRegrabT <= 0 &&
      !p.football && !p.charging && p.attackT <= 0 &&
      p.dodgeT <= 0 && !p.poundPhase && p.shieldBreakT <= 0) {
    const lad = ladderNear(state, p, 'grab');
    if (lad) {
      const fromTop = p.grounded &&
        Math.abs((p.y + p.h) - lad.top * UNIT) < 10;
      p.climbing = true; p.ladder = lad; p.climbT = 0; justAttached=true;
      p.grounded = false; p.vx = 0; p.vy = 0; p.ducking = false;
      p.shielding = false;
      if (fromTop) p.y += 8; // von oben einsteigen
      state.message = `${p.name}: Leiter – hoch/runter klettern, Sprung = abspringen, Leiter-Taste = loslassen`;
    }
  }
  if (p.climbing && p.ladder) {
    const lad = p.ladder;
    const lx = lad.x * UNIT + UNIT / 2;
    const topY = lad.top * UNIT, bottomY = lad.bottom * UNIT;
    if (input.ladderPressed && !justAttached) { // erneut = loslassen
      p.climbing = false; p.ladder = null;
      p.vx = dir * 120; p.vy = 0; p.grounded = false;
      p.ladderRegrabT = LADDER_SPEC.regrab;
      p._moveSound = 'ladderoff';
      state.message = `${p.name}: Leiter losgelassen`;
      moveAndCollide(state, p, dt);
      return;
    }
    if (input.jumpPressed) { // abspringen
      p.climbing = false; p.ladder = null;
      p.ladderRegrabT = LADDER_SPEC.regrab;
      p.vy = -720; p.vx = (dir || p.face) * 300;
      p.grounded = false; p.jumpBuffer = 0; p.airJump = true; p.jumpedAir = true; p.fastFalling = false;
      p.lastJump = 'Leiter-Absprung';
      moveAndCollide(state, p, dt);
      return;
    }
    const move = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    p.climbT = (p.climbT || 0) + dt * (move ? 1 : 0.25);
    p.vx = 0; p.vy = move * LADDER_SPEC.speed;
    p.x = wrapX(lx - p.w / 2);
    p.y += p.vy * dt;
    p.grounded = false;
    if (move < 0 && p.y + p.h <= topY + 2) { // oben landen
      p.y = topY - p.h;
      p.x = wrapX(p.x + lad.topDir * 34);
      p.climbing = false; p.ladder = null;
      p.ladderRegrabT = 0.2;
      p.grounded = true; p.vy = 0; p.airJump = true; p.poundUsed = false;
      resolveTerrainOverlap(state, p);
      state.message = `${p.name}: oben angekommen`;
    } else if (move > 0 && p.y + p.h >= bottomY) { // unten absteigen
      p.y = bottomY - p.h;
      if (lad.botDir) p.x = wrapX(p.x + lad.botDir * 34);
      p.climbing = false; p.ladder = null;
      p.ladderRegrabT = 0.2;
      p.grounded = true; p.vy = 0; p.airJump = true; p.poundUsed = false;
      resolveTerrainOverlap(state, p);
    }
    return;
  }
  if (p.dodgeT > 0) {
    p.dodgeT = Math.max(0, p.dodgeT - dt);
    p.dodgeInvulnT = Math.max(0, (p.dodgeInvulnT || 0) - dt);
    p.dodgeSpin = dodgeVisual(p).rotation;
    if (p.dodgeT === 0) { // Endpunkt: wieder Character
      p.dodgeKind = ''; p.dodgeForm = ''; p.dodgeSpin = 0;
      p.dodgeInvulnT = 0;
      // Ketten-Fenster: naechster Dodge darin = ermuedet.
      p.dodgeChainT = SPRITE_TAKT_SPEC.dodgeFatigueWindow;
      p.dodgeRestT = 0;
      resolveTerrainOverlap(state, p);
    }
  } else if ((p.dodgeChainT || 0) > 0) {
    p.dodgeChainT = Math.max(0, p.dodgeChainT - dt);
    if (p.dodgeChainT === 0) p.dodgeChain = 0;
  }
  if ((p.headBonkBallT || 0) > 0) {
    p.headBonkBallT = Math.max(0, p.headBonkBallT - dt);
    // Kurz Ball direkt am Block, danach sofort normal (Leon).
  }
  p.coyote = Math.max(0, p.coyote - dt);
  p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  if (input.jumpPressed) p.jumpBuffer = MOVE.jumpBuffer;
  // Sprint-Toggle (Leon): einmal druecken = sprinten, bis erneut
  // gedrueckt wird. Kein Halten noetig.
  // --- Schild-Zustand (Smash-Prinzip) ---
  const shieldHeld = !!input.shield && !recoveryActive;
  const shieldPressed = !!(input.shieldPressed ?? (shieldHeld && !p.shieldHeldPrev));
  if (p.charging && shieldPressed) {
    // Nur Schild bricht das Laden ab (Leon). Der Fortschritt
    // bleibt gespeichert; erneutes Spezial lädt dort weiter.
    p.charging = false;
    state.message = `${p.name}: Ladung gespeichert (${Math.round(chargeRatio(p.chargeT) * 100)}%)`;
  }
  const dirFresh = dir !== 0 && dir !== (p.prevShieldDir || 0);
  const downFresh = !!input.down && !p.prevShieldDown;
  // Roll-Cancel-Boost-Grab (Guide, Leon): aus dem Initial-Dash
  // zuerst Schild druecken - das oeffnet ein kurzes Fenster
  // (6 Frames = 0,10 s). Kommt darin der Schnellangriff, wird
  // die Rolle in ihrem Start abgebrochen und der Schwung traegt
  // den Dash-Grab weiter. Schild+Schnell GLEICHZEITIG ist dagegen
  // nur ein normaler Dash-Grab (siehe Grab-Zweig unten).
  if (shieldPressed && p.grounded && p.attackT <= 0 && !p.charging &&
      p.shieldBreakT <= 0 && dir !== 0 &&
      Math.abs(vxStart) >= MOVE.tripleMinSpeed &&
      Math.sign(vxStart) === dir) {
    p.rollCancelWindow = 0.10; p.rollCancelDir = dir;
  }
  const shieldLocked = p.shieldBreakT > 0 || p.shieldStun > 0 || p.landingLag > 0;
  // Shield-Stun sperrt Aktionen, schaltet die Blase aber NICHT ab
  // (Leon): sie bleibt oben und wird nur kleiner, solange man haelt.
  const shieldBubbleLocked = p.shieldBreakT > 0 || p.landingLag > 0;
  const startDodge = (kind, dodgeDir = 0) => { cancelFastfall(p);
    p.shielding = false; p.shieldAge = 0; p.ducking = false;
    p.charging = false; // Schild-Abbruch speichert den Fortschritt
    p.dodgeKind = kind; p.dodgeDir = dodgeDir;
    // Jeder Dodge: Character-Y-Spin mit Weiss-Flicker (Leon)
    p.dodgeForm = 'y-spin';
    p.dodgeSpin = 0;
    p.dodgeT = kind === 'roll' ? FIGHT.shield.rollTime
      : kind === 'spot' ? FIGHT.shield.spotTime : FIGHT.shield.airTime;
    // Ermuedung nur in Kette: Tempo/Distanz/Dauer bleiben
    // exakt, nur der unverwundbare Anteil schrumpft.
    p.dodgeChain = (p.dodgeChainT || 0) > 0
      ? Math.min(3, (p.dodgeChain || 0) + 1) : 0;
    p.dodgeChainT = 0; p.dodgeRestT = 0;
    p.dodgeInvulnT = p.dodgeT *
      dodgeInvulnShareFor(p.dodgeChain);
    if (kind === 'roll') { p.face = dodgeDir; p.vx = dodgeDir * 440; }
    if (kind === 'spot') p.vx *= 0.2;
    triggerSpinWhoosh(state, p,
      kind === 'roll' ? 0.65 : kind === 'air' ? 0.55 : 0.4);
    if (kind === 'air') {
      p.airDodgeUsed = true;
      p.vx = dir ? dir * 430 : p.vx * 0.55;
      p.vy = input.up && !input.down ? -330
        : input.down && !input.up ? 430 : Math.min(p.vy, 40);
    }
  };
  // Ladung durch Links/Rechts speichern (Leon): Frisches
  // Links-/Rechts-Steuern waehrend des Ladens speichert die
  // Kugel und loest das Ausweichen in diese Richtung aus -
  // Ausweichen = Y-Spin. Ist der Air-Dodge
  // schon verbraucht, wird nur gespeichert (kein Extra-Dodge).
  if (p.charging && dirFresh && dir && !input.up && !input.down &&
      !specialPressed &&
      p.dodgeT <= 0 && p.shieldBreakT <= 0) {
    const saved = Math.round(chargeRatio(p.chargeT) * 100);
    if (p.grounded) startDodge('roll', dir);
    else if (!p.airDodgeUsed) startDodge('air', dir);
    else p.charging = false;
    state.message = `${p.name}: Ladung gespeichert (${saved}%) – Ausweichen!`;
  }
  if (shieldBubbleLocked || p.dodgeT > 0) {
    p.shielding = false;
  } else if (shieldHeld && p.grounded && p.attackT <= 0 && !p.charging) {
    const wasShielding = p.shielding;
    if (!p.shielding) { p.shielding = true; p.shieldAge = 0; }
    else p.shieldAge += dt;
    // Rolle / Spot-Dodge NUR mit frischer Richtung, wenn das
    // Schild schon oben war (Leon): Schild druecken, waehrend man
    // noch lenkt oder duckt, zieht das Schild hoch und rollt
    // NICHT weg - sonst hoert das Schild scheinbar sofort auf.
    if (wasShielding && p.shieldStun <= 0 && downFresh && input.down && !input.up)
      startDodge('spot');
    else if (wasShielding && p.shieldStun <= 0 && dirFresh && dir)
      startDodge('roll', dir);
  } else {
    if (p.shielding) { p.shielding = false;
      // Parry-Antwortfenster: Drop-Lag entfaellt, der
      // Parry-Vorteil ist echt nutzbar (Quick/Grab sofort).
      p.shieldDropT = (p.parryAnswerT || 0) > 0
        ? 0 : FIGHT.shield.dropLag; }
    p.shieldAge = 0;
    // Air-Dodge: Schild in der Luft, einmal pro Luftphase.
    if (shieldPressed && !p.grounded && !p.airDodgeUsed &&
        p.attackT <= 0 && !p.charging && !p.football)
      startDodge('air', dir);
  }
  if (p.shielding) {
    p.shieldHp -= FIGHT.shield.drain * dt; // Blase schrumpft
    if (p.shieldGlowT > 0) // Glow-Ziel schrumpft mit dem Halten mit
      p.shieldGlowTo = Math.max(0, p.shieldGlowTo - FIGHT.shield.drain * dt);
    if (p.shieldHp <= 0) {
      p.shieldHp = 0; p.shielding = false;
      if (p.shieldGlowT > 0) p.shieldGlowTo = 0;
      p.shieldBreakT = FIGHT.shield.breakStun;
      state.message = `${p.name}: SCHILDBRUCH!`;
    }
  } else if (p.shieldBreakT <= 0 && !(p.shieldGlowT > 0)) {
    // Regeneration erst, wenn der Glow die Zielgroesse erreicht hat
    p.shieldHp = Math.min(FIGHT.shield.max, p.shieldHp + FIGHT.shield.regen * dt);
  }
  // Aus dem Schild springen geht sofort (Smash), ohne Drop-Lag.
  if (p.shielding && input.jumpPressed) {
    p.shielding = false; p.shieldDropT = 0;
  }
  const actionLocked = p.shielding || p.dodgeT > 0 || shieldLocked || p.charging ||
    !!p.poundPhase || p.poundLandT > 0 || recoveryActive;
  p.shieldHeldPrev = shieldHeld;
  p.prevShieldDir = dir; p.prevShieldDown = !!input.down;
  if (input.sprintHoldMode) p.sprinting = !!input.sprintHeld;
  else if (input.sprintPressed && !actionLocked && !p.football) p.sprinting = !p.sprinting;
  const speedCap = p.sprinting ? MOVE.sprintSpeed : MOVE.maxSpeed;

  // Triple-Fenster laeuft; gestoppt = Kette reset
  if (p.chainWindow > 0) {
    p.chainWindow = Math.max(0, p.chainWindow - dt);
    if (p.chainWindow === 0) {
      p.chainWindow = 0; p.chainStage = 1;
    }
  }

  // Wandzustand vor der Bewegung (aus letzter Position)
  const touching = p.grounded ? 0 : probeWall(p);
  if (touching) {
    if (p.wallDir !== touching) { p.wallDir = touching; p.wallContactT = 0; p.slideT = 0; }
    p.wallContactT += dt;
    if (!p.football) { p.airJump = true; p.screwUsed = false; } // Reset bei Wandkontakt, nicht als Ball (Leon)
  } else { p.wallDir = 0; p.wallContactT = 0; p.slideT = 0; }
  p.wallSliding = !!touching && dir === touching && p.vy > -60;
  if (p.wallSliding) p.slideT += dt; else if (!touching) p.slideT = 0;
  // Ducken: nach unten lenken, nur am Boden. In der Luft kein
  // Ducken (und kein Pound aus Versehen). Waehrend des
  // Wirbeltritts am Boden bleibt die tiefe Pose stehen, damit
  // Bein/Hitbox nicht springen, wenn man unten loslaesst.
  p.ducking = !actionLocked && p.grounded && !!input.down &&
    !isSliding(p);
  // Blickrichtung waehrend eines Angriffs nicht umdrehen: erst
  // schlagen, dann lenken verwandelt den Schlag nicht (Leon).
  if (dir && !p.ducking && !actionLocked && p.attackT <= 0 &&
      p.missileFreezeT <= 0 && !p.football) p.face = dir;

  // Horizontale Steuerung
  if (p.grounded) {
    if (isSliding(p)) {
      // Slide: konstante Fahrt ueber 3 Character-Laengen (Leon),
      // Lenken aendert nichts, Pose/Hitbox = liegende Form.
      p.vx = p.slideDir * SLIDE_SPEC.speed;
    } else if (p.dodgeKind === 'roll' && p.dodgeT > 0) {
      p.vx = p.dodgeDir * (p.dodgeT > 0.14 ? 440 : 180);
    } else if (actionLocked) {
      // Schild/Stun/Bruch/Spot: stehen bleiben, Pushback ausrollen.
      const s0 = Math.sign(p.vx);
      p.vx -= s0 * Math.min(Math.abs(p.vx), 2400 * dt);
    } else if (p.missileFreezeT > 0 || p.charging ||
        (p.attackT > 0 && p.attackKind !== 'dash' && p.attackKind !== 'grab')) {
      // Erst schlagen, dann lenken (Leon, Schnell Boden): der
      // Schlag stoppt den Character sofort, Lenken danach bewegt
      // ihn nicht. Spezial stoppt am Boden ebenso sofort (jede
      // Richtung); Raketen-Freeze haelt die Position 0,7 s.
      // Ausnahme Fast Attack (Dash) und Grab-Slide.
      p.vx = 0;
    } else if (p.ducking) {
      // Ducken: ausrutschen/ausbremsen, nicht weiter beschleunigen.
      // Sprint-Toggle bleibt dabei an (nur Sprint darf gelockt
      // bleiben, bis erneut gedrueckt wird - Leon).
      const s = Math.sign(p.vx);
      p.vx -= s * Math.min(Math.abs(p.vx), MOVE.duckFriction * dt);
    } else if (dir && p.vx !== 0 && Math.sign(p.vx) !== dir) {
      // Richtungswechsel am Boden: erst ausrutschen / abbremsen
      // (Traegheit), kein Instant-Turn bei Sprint-Tempo.
      p.vx += dir * MOVE.skidDecel * dt;
      if (Math.sign(p.vx) === dir) p.vx = clamp(p.vx, -speedCap, speedCap);
    } else if (dir && Math.abs(p.vx) <= speedCap) {
      // Ansprintweg: Beschleunigung nimmt Richtung Max ab,
      // Sprint kommt nicht direkt auf Maximalgeschwindigkeit.
      const acc = p.sprinting
        ? MOVE.sprintAccel * (1 - MOVE.sprintAccelTaper *
            Math.min(1, Math.abs(p.vx) / MOVE.sprintSpeed))
        : MOVE.accel;
      p.vx = clamp(p.vx + dir * acc * dt, -speedCap, speedCap);
    } else if (!dir) {
      const s = Math.sign(p.vx);
      p.vx -= s * Math.min(Math.abs(p.vx), MOVE.friction * dt);
    }
    // Triple-Boost / Sprint-Tempo baut sich am Boden auf die
    // aktuelle Obergrenze (Sprint an/aus) ab
    if (Math.abs(p.vx) > speedCap && !isSliding(p)) {
      p.vx = Math.sign(p.vx) * Math.max(speedCap, Math.abs(p.vx) - 900 * dt);
    }
  } else if (isSliding(p)) {
    p.vx = p.slideDir * SLIDE_SPEC.speed; // Luft-Slide Fahrt
  } else if (p.poundPhase) {
    p.vx = 0; // Stampfattacke: Schwebe/Sturz genau senkrecht
  } else if (p.missileFreezeT > 0) {
    p.vx = 0; // Raketen-Freeze: genau vertikal, kein Lenken
  } else if (p.charging) {
    // Laden in der Luft: Geschwindigkeit wurde beim Start auf
    // 10 % gesetzt und bleibt ohne Lenken genau dabei (Leon).
    // Schwerkraft wirkt weiter, Landung stoppt am Boden auf 0.
  } else if (dir && !actionLocked) {
    const momentum = Math.min(1, Math.abs(p.vx) / MOVE.sprintSpeed);
    if (p.vx === 0 || Math.sign(p.vx) === dir) {
      if (Math.abs(p.vx) < speedCap) {
        // Je mehr Momentum, desto mehr Lenkung; ohne Momentum
        // halbwegs. Luft-Lenkung beschleunigt nie ueber die
        // Obergrenze (Lauf bzw. Sprint) hinaus.
        p.vx += dir * (MOVE.airAccelBase + momentum * MOVE.airAccelMomentum) * dt;
        if (Math.abs(p.vx) > speedCap) p.vx = dir * speedCap;
      } else if (p.jumpStage !== 3) {
        // Ueber der Obergrenze (Sprint gerade aus) baut sich
        // Tempo in der Luft langsam ab, kein Snap.
        p.vx = dir * Math.max(speedCap, Math.abs(p.vx) - 500 * dt);
      }
      // Triple-3-Boost darf ueber der Obergrenze bleiben.
    } else {
      // Richtungswechsel: Momentum langsam abbauen, erst langsamer
      // in alte Richtung, dann langsam in die neue. Kein Instant-Turn.
      p.vx += dir * MOVE.airReverseDecel * dt;
    }
    const cap = speedCap + MOVE.tripleBoost;
    p.vx = clamp(p.vx, -cap, cap);
  }

  // Spruenge: Boden/Triple > Wall > Doppel. Aus dem Schild darf
  // man springen, in Dodge/Stun/Bruch nicht.
  const canJump = p.dodgeT <= 0 && !shieldLocked && p.missileFreezeT <= 0 && !p.charging &&
    (!recoveryActive || p.football); // ungenutzter Doppelsprung als Ball bleibt (Leon)
  // Pound-Cancel (Leon): jederzeit in Schwebe UND Sturz durch
  // den Sprung-Knopf, Cancel-Sprung exakt Normalsprung-Hoehe.
  // Wiederholtes Stampfen + Canceln zum Fliegen ist ausdrueck-
  // lich beabsichtigt: Pound ist danach sofort wieder da.
  if (p.poundPhase && input.jumpPressed) {
    p.poundPhase = ''; p.poundT = 0; p.poundUsed = false;
    p.vy = -POUND_SPEC.cancelJump; p.jumpBuffer = 0;
    p.grounded = false;
    p.jumpedAir = true; p.fastFalling = false; p.lastJump = 'Pound-Cancel'; bumpMoveSound(state, 'poundcancel');
    state.message = `${p.name}: Pound-Cancel – Sprung wie normal!`;
  } else if (canJump && !p.football && p.poundLandT <= 0 && p.jumpBuffer > 0 && (p.grounded || p.coyote > 0)) doGroundJump(state, p, input);
  else if (canJump && !p.football && p.jumpBuffer > 0 && wallJumpReady(p)) doWallJump(p, dir);
  else if (canJump && p.jumpBuffer > 0 && !p.grounded && (!touching || p.football) && p.airJump &&
      !nearGroundForChain(p)) {
    // Einzige Ausnahme als Ball (Leon): ungenutzter Doppelsprung
    // geht; verbraucht = Ball bis Boden. Der Doppelsprung selbst
    // verwandelt kurzzeitig in einen Fussball, bis sein
    // Hoehepunkt erreicht ist, dann wieder Character (Leon).
    if (p.football) endFootballAttack(state, p);
    p.football = true; p.footballApex = false; p.doubleBall = true;
    p.attackT = 0;
    triggerSpinWhoosh(state, p, 0.75);
    state.message = `${p.name}: Doppelsprung als Fußball!`;
    p.vy = -MOVE.doubleJumpSpeed;
    p.airJump = false; p.jumpBuffer = 0; p.lastJump = 'Doppelsprung'; p.jumpedAir = true; p.fastFalling = false;
    bumpMoveSound(state, 'doublejump');
    // jumpStage bleibt: Landung danach oeffnet trotzdem das
    // Triple-Fenster fuer die naechste, hoehere Stufe.
  }
  if (!input.jump && p.jumpHeld && p.vy < 0) p.vy *= MOVE.jumpCut;
  p.jumpHeld = !!input.jump;

  // Schwerkraft / Wall Slide
  if (isSliding(p) && p.slideAir && !p.grounded) {
    // Luft-Slide (Leon): erste Character-Laenge exakt
    // horizontal, Laenge 2+3 leicht sinken, insgesamt ~1
    // Laenge nach unten bis Animationsende. Fastfall nach
    // dem Luft-Quick-Fenster geht vor: Angriff laeuft
    // weiter, aber es geht sofort 3,5x runter zur Stage.
    p.slideTravel = (p.slideTravel || 0) + SLIDE_SPEC.speed * dt;
    if (p.fastFalling) p.vy = Math.min(
      MOVE.maxFall * MOVE.fastFallFactor,
      Math.max(p.vy, 0) +
        MOVE.gravity * MOVE.fastFallFactor * dt);
    else if (p.slideTravel <= DUMMY.h) p.vy = 0;
    else p.vy = SLIDE_SPEC.airSink / (SLIDE_SPEC.time * 2 / 3);
  } else if (p.poundPhase === 'hover') {
    p.vx = 0; p.vy = 0; // Schwebephase vor dem Stampf
    p.poundT -= dt;
    if (p.poundT <= 0) { p.poundPhase = 'fall'; p.vy = POUND_SPEC.fallSpeed; }
  } else if (p.poundPhase === 'fall') {
    p.vx = 0; p.vy = POUND_SPEC.fallSpeed; // senkrecht stampfen
  } else if (p.missileFreezeT > 0 && !p.grounded) {
    // Raketen-Animation (0,7 s): deutlich langsamer fallen als
    // normal, aber genau vertikal nach unten (Leon).
    p.vx = 0;
    p.vy = Math.min(ATTACK_SPEC.missileFall, p.vy + 260 * dt);
  } else if (p.attackKind === 'dair' && p.attackT > 0 && !p.grounded) {
    const pose = dairPose(p);
    if (p.fastFalling) {
      // Down-Quick bremst Fastfall nie: 3,5x bleibt bestehen.
      p.vy = Math.min(MOVE.maxFall * MOVE.fastFallFactor,
        Math.max(p.vy, MOVE.maxFall) +
        MOVE.gravity * MOVE.fastFallFactor * dt);
    } else if (pose.phase === 'tuck') p.vy = Math.min(p.vy + 260 * dt, 70);
    else if (pose.phase === 'strike')
      p.vy = Math.max(p.vy, 230 + 230 * pose.extension);
    else p.vy = Math.min(MOVE.maxFall, p.vy + MOVE.gravity * dt);
  } else {
    const ff = p.fastFalling && !p.grounded ? MOVE.fastFallFactor : 1;
    p.vy = Math.min(MOVE.maxFall * ff, p.vy +
      MOVE.gravity * ff *
      (p.dodgeKind === 'air' && p.dodgeT > 0 ? 0.25 : 1) * dt);
  }
  if (p.wallSliding && !p.poundPhase && p.vy > MOVE.wallSlideSpeed) p.vy = MOVE.wallSlideSpeed;

  // ZWEI Knoepfe, strikt getrennt (Leon):
  // Schnellangriff (quick, Alias attack fuer alte Inputs) macht
  // nur Schnellangriffe - Halten laedt NICHTS, nie ein Spezial.
  // Spezialangriff (special) macht nur Spezialangriffe und
  // kommt nie ueber den Schnellangriff-Knopf.
  const quickPressed = anyQuickPressed;
  // specialPressed-Kante steht oben in stepPlayer (Latch).
  if (!state.projectiles) state.projectiles = [];
  if (!state.bombs) state.bombs = [];
  // Ladungsschuss (Spezial neutral) als Toggle (Leon):
  // Spezial druecken startet/setzt das Laden fort, ohne dass
  // man halten muss. Waehrend des Ladens erneut Spezial
  // druecken feuert die Kugel im jetzigen Stadium. Nur Schild
  // bricht das Laden ab (oben) und speichert den Fortschritt;
  // Schnell/Greifen/Lenken/Springen brechen es nicht ab.
  // Sichtbare Kugelgroesse = Hitbox.
  // Aus dem Schild nur Angriff nach oben (Smash-Prinzip), sonst
  // blockt das Schild Angriffe. Drop-Lag nach Loslassen ebenso.
  const upOutOfShield = p.shielding &&
    ((input.up && !input.down && (buttonQuickPressed || specialPressed)) ||
     cstickDir === 'up');
  if (upOutOfShield) { p.shielding = false; p.shieldDropT = 0; }
  // Fussball: erst wieder Angriff nach Landung auf Oberflaeche
  // (Leon), Koepfe zaehlen nicht. Raketen-Freeze ebenso gesperrt.
  // Quick-Cancel (Leon 22:07): Direkt nach Doppelsprung bricht
  // ein Schnellangriff die Ball-Animation sofort ab und der
  // Angriff startet in diesem Frame (alle Richtungen). Nur
  // Doppelsprung-Ball, Up-Heavy-Fussball bleibt gesperrt.
  if (quickPressed && p.football && p.doubleBall && !p.grounded &&
      p.dodgeT <= 0 && p.missileFreezeT <= 0 && !p.poundPhase) {
    p.football = false; p.footballApex = false; p.doubleBall = false;
    p.attackT = 0; p.attackCd = 0; p.recoveryT = 0;
    resolveTerrainOverlap(state, p);
    bumpMoveSound(state, 'ballcancel');
    state.message = `${p.name}: Ball-Cancel – Schnellangriff!`;
  }
  const attackLocked = p.dodgeT > 0 || shieldLocked || p.football ||
    p.missileFreezeT > 0 || !!p.poundPhase || p.poundLandT > 0 ||
    recoveryActive ||
    (p.shielding && !upOutOfShield) || p.shieldDropT > 0;
  const fireCharge = () => { cancelFastfall(p);
    const ratio = chargeRatio(p.chargeT);
    const percentDamage = chargePercentDamage(p.chargeT);
    const r = chargeBallRadius(ratio);
    const sh = shoulderPoint(p);
    // Zentrum = Kanonenausgang: Ball waechst um die Waffe
    // herum, voller Ball beruehrt den Boden und reicht
    // hinter den Schuetzen (Leon).
    state.projectiles.push({ kind:'charge', owner:p.id,
      x:chargeBallCenter(p, ratio).x, y:sh.y,
      prevX:p.x + p.w / 2, originX:p.x + p.w / 2,
      vx:p.face*(540+320*ratio), r, life:1.6,
      full:ratio>=1, ratio, percentDamage });
    state.chargeFireCount = (state.chargeFireCount || 0) + 1;
    state.chargeFireLevel = ratio;
    p.attackKind = 'charge';
    const ccfg = FIGHT.attacks.charge;
    p.attackT = ccfg.time; p.attackCd = Math.max(p.attackCd, ccfg.cooldown);
    p.recoveryT = ccfg.cooldown;
    p.recoveryTotal = attackRecoverySeconds('charge');
    p.hitDone = true; // Projektil ist die Hitbox, kein Nahkampf-Treffer
    state.message = `${p.name}: Ladungsschuss ${percentDamage} % Schaden${ratio>=1?' (voll!)':''}`;
    p.charging = false; p.chargeT = 0; // Feuern verbraucht die Ladung
  };
  if (p.charging) {
    if (specialPressed) {
      // Samus B-Reverse: Spezial + Gegenrichtung beim Feuern
      // dreht Blick + Momentum um (Charge-Cancel bleibt
      // Schild/Links-Rechts-Speichern wie bisher).
      if (dir && dir !== p.face) {
        p.face = dir; p.vx = -p.vx; p.bReverseCount = (p.bReverseCount || 0) + 1;
        bumpMoveSound(state, 'charge');
        state.message = `${p.name}: B-Reverse!`;
      }
      fireCharge();
    }
    else {
      // Toggle: Laden laeuft ohne Halten weiter, bisherige
      // Dauer 1,2 s bis voll. Loslassen feuert NICHT mehr.
      p.chargeT = Math.min(CHARGE_SPEC.duration,
        (p.chargeT || 0) + dt);
      // Wachsende Ladekugel ist ein Angriff: beruehrt sie eine
      // Truhe (auch hinter dem Schuetzen), aktiviert sie sie
      // genau einmal, zerstoert sie nie (Leon 21:32).
      const ratio = chargeRatio(p.chargeT);
      const c = chargeBallCenter(p, ratio), cr = chargeBallRadius(ratio);
      activateItemBlocksInBox(state,
        { x: c.x - cr, y: c.y - cr, w: cr * 2, h: cr * 2 }, p);
    }
  }
  const startMove = (kind, spinStart = null) => {
    // Leichte Arm-/Bein-Swooshes (Leon), bewusst dezent,
    // damit die dumpfen Hit-Sounds zur Geltung kommen.
    if (['jab','uppercut','jab2','jab3','ftilt','dash','slide',
        'dair','upswing','upwhirl','sidewhirl'].includes(kind)) {
      state.limbSwooshCount = (state.limbSwooshCount || 0) + 1;
      state.limbSwooshLevel = ['jab3','dash','dair','upswing','upwhirl','sidewhirl']
        .includes(kind) ? 0.8 : 0.5;
    }
    const wasAirQuick = airQuickActive(p);
    p.attackKind = kind;
    p.attackSeq = (p.attackSeq || 0) + 1; // Angriffs-Instanz (Block-Treffer zaehlen 1x)
    // Luft-Quick (Leon online-199): Sprung minimal
    // verlangsamen (Vertikal x0,92, kein Stopp/Schweben;
    // laufender Fastfall wird nie gebremst) und als Fall
    // fuer das Fastfall-Fenster nach 4 Frames markieren.
    // Umwandlung Quick->Wirbel ist dieselbe Luft-Quick:
    // kein zweites Abbremsen, Alter laeuft weiter.
    if (!p.grounded && QUICK_KINDS.includes(kind)) {
      if (!wasAirQuick) {
        p.airQuickAgeT = 0;
        if (!p.fastFalling)
          p.vy *= FASTFALL_SPEC.quickVerticalSlowFactor;
      }
      p.attackStartedAirborne = true;
    } else {
      p.attackStartedAirborne = false; p.airQuickAgeT = 0;
    }
    const cfg = attackTiming(p);
    p.attackT = cfg.time; p.attackCd = cfg.cooldown; p.hitDone = false;
    p.recoveryT = cfg.cooldown;
    p.recoveryTotal = attackRecoverySeconds(kind);
    // Ausnahmen alter Leon-Regeln: Rakete exakt 0,7 s Freeze
    // und danach lenkbar, Bombe sofort lenkbar, Fussball erst
    // nach Landung - Recovery endet dort, nicht spaeter.
    if (kind === 'missile') { p.recoveryT = 0.70; p.recoveryTotal = 0.42; }
    if (kind === 'bomb') { p.recoveryT = cfg.windup + cfg.active; p.recoveryTotal = 0; }
    if (kind === 'screw') { p.recoveryT = cfg.time; p.recoveryTotal = 0.08; }
    p.comboBuffer = 0;
    p.comboStage = kind==='jab2' ? 2 : 0;
    p.comboWindow = p.comboStage ? 0.72 : 0;
    if (kind === 'slide') {
      p.ducking = false;
      p.slideDir = p.face; p.slideAir = !p.grounded;
      p.slideTravel = 0; p.slideStartY = p.y;
      p.vx = p.slideDir * SLIDE_SPEC.speed;
      if (p.slideAir) p.vy = 0; // erste Laenge exakt horizontal
      state.message = `${p.name}: Slide!`;
    } else if (kind === 'upswing') {
      p.upSwingSlamSoundDone = false;
      bumpMoveSound(state, 'upswing');
      state.message = `${p.name}: Waffenschwung über Kopf – auf den Boden!`;
    } else if (kind === 'upwhirl' || kind === 'sidewhirl') {
      p.upWhirlHitsDone = 0; p.upWhirlHitMask = 0;
      p.upWhirlLanded = false; p._upWhirlSoundRot = 0;
      const start = spinStart || spinStartFor(input, kind,
        p.upQuickSideBuffer || 0);
      p.spinAngleDeg = start.angleDeg; p.spinSide = start.side;
      if (p.spinSide) p.face = p.spinSide;
      bumpMoveSound(state, 'upwhirl');
      state.message = p.spinAngleDeg === 180
        ? `${p.name}: Luft-Spin 180° vertikal – Seite wählen, bis 45° unter horizontal steuerbar!`
        : p.spinAngleDeg === 145
        ? `${p.name}: Luft-Spin diagonal 145° – bis vertikal/45° unter horizontal steuerbar!`
        : p.spinAngleDeg === ATTACK_SPEC.spinDownDiagonalDeg
        ? `${p.name}: Luft-Spin diagonal-unten 45° unter horizontal – bis vertikal steuerbar, Seite bleibt!`
        : `${p.name}: Luft-Spin horizontal – 45° runter bis vertikal steuerbar, Seite bleibt!`;
    } else if (kind === 'dair') {
      // Beine anziehen statt weiter zu fallen, dann Tritt.
      if (!p.fastFalling) p.vy = Math.min(p.vy, 55); // Fastfall wird durch Down-Quick nicht langsamer
      bumpMoveSound(state, 'dair');
      state.message = `${p.name}: Spike-Tritt!`;
    } else if (kind === 'ftilt') {
      bumpMoveSound(state, 'sidechop');
      state.message = `${p.name}: Überkopfhieb!`;
      p.vx = 0;
    } else if (kind === 'jab') {
      p.neutralKickHitMask = 0; p._neutralSoundKick = 1;
      bumpMoveSound(state, 'neutralkick');
      bumpMoveSound(state, 'paperturn');
      state.message = `${p.name}: Neutral-Luft Spin-Kick – blaue Sohlenflammen!`;
    } else if (kind === 'uppercut') {
      bumpMoveSound(state, 'uppercut');
      state.message = `${p.name}: Uppercut – diagonal weg!`;
      p.vx = 0;
    } else if (kind === 'dash') { p.vx = p.face * 620; // Fast Attack
      bumpMoveSound(state, 'sidechop');
      state.message = `${p.name}: Fast-Attack-Überkopfhieb!`;
    }
    else if (p.grounded && QUICK_KINDS.includes(kind)) p.vx = 0;
  };
  // Luft-Grab (Leon 21:32): Greifen in der Luft faehrt die
  // Peitsche SOFORT aus (kein Tomahawk-Puffer mehr). Treffer:
  // Gegner gestunnt, Greifer zieht sich an ihn heran, beide
  // schweben gleich hoch bis zum Wurf (alle Wuerfe 10 %).
  const grabPressed = !!input.grabPressed;
  const grabFree = p.grounded && !p.charging && !p.football && !recoveryActive && p.shieldBreakT <= 0 &&
    p.shieldStun <= 0 && p.landingLag <= 0;
  const airGrabFree = !p.grounded && !p.charging && !p.football &&
    !recoveryActive && p.shieldBreakT <= 0 && p.shieldStun <= 0 &&
    p.landingLag <= 0 && !p.poundPhase && !p.climbing &&
    p.missileFreezeT <= 0 && p.dodgeT <= 0;
  const startGrab = (kind) => {
    p.grabKind = kind;
    // Sprite-Lasso: nur wenn Sprite in doppelter Reichweite
    // vor mir und kein Gegner in normaler Grab-Reichweite.
    const oppNear = opponentInGrabReach(state, p, kind);
    const lassoTarget = oppNear
      ? null : findSpriteLassoTarget(state, p, kind);
    const enemyTarget = oppNear
      ? null : findEnemyLassoTarget(state, p, kind);
    // Naeheres Lasso-Ziel gewinnt (Sprite vs. Gegner).
    const enemyWins = !!enemyTarget &&
      (!lassoTarget || enemyTarget.dist < lassoTarget.dist);
    p.enemyLassoMode = enemyWins;
    p.enemyLassoIdx = enemyWins ? enemyTarget.idx : -1;
    p.spriteLassoMode = !!lassoTarget && !enemyWins;
    // Kante nur, wenn kein Spieler (Prio 1), keine Sprite
    // (magnetisch) und kein Gegner-Lasso-Ziel da ist.
    const edgeTarget = oppNear || lassoTarget || enemyTarget
      ? null : findEdgeLassoTarget(state, p, kind);
    p.edgeLassoMode = !!edgeTarget;
    p.edgeTarget = edgeTarget;
    p.lassoPulling = false;
    p.lassoTargetKind = lassoTarget?.kind || '';
    p.lassoTargetId = lassoTarget?.id || 0;
    p.grabDash = kind === 'dash' || kind === 'boostgrab' ||
      kind === 'rollcancel';
    p.grabBuffer = 0; p.rollCancelWindow = 0;
    p.shielding = false; p.shieldDropT = 0;
    startMove('grab');
    p.attackCd = GRAB_VARIANTS[kind].cooldown;
    p.recoveryT = p.attackCd;
    p.recoveryTotal = Math.max(0, p.attackCd -
      FIGHT.attacks.grab.windup - FIGHT.attacks.grab.active);
    if (kind === 'rollcancel') p.vx = p.face * 520;
    else if (kind === 'boostgrab') p.vx = p.face * 460;
    else if (kind === 'boostpivot') p.vx = p.face * 340;
    else if (kind === 'pivot') p.vx = p.face * 220;
    else if (kind === 'dash') p.vx = p.face * 380;
    else p.vx *= 0.25;
    if (kind === 'air') p.vy *= 0.35; // Peitsche faehrt aus
    bumpMoveSound(state, 'whipthrow');
    state.message = p.enemyLassoMode
      ? `${p.name}: Gegner-Lasso (doppelt so lang)!`
      : p.spriteLassoMode
      ? `${p.name}: Sprite-Lasso (doppelt so lang, magnetisch)!`
      : p.edgeLassoMode
      ? `${p.name}: Kanten-Lasso – Auto-Lock auf die Kante!`
      : `${p.name}: Laserpeitsche – ${GRAB_VARIANTS[kind].label}`;
  };
  // Stampfattacke (Leon, 2026-12-29): eigener Knopf, NICHT
  // mehr Stick nach unten. Stick/Pad runter = Ducken/Slide/
  // Plattform/Leiter und loest Pound nie aus. Runter+Schnell
  // = Slide, Runter+Spezial = Bombe, Runter+Schild = Air-Dodge.
  if (input.poundPressed && !p.grounded && !p.poundUsed &&
      !p.poundPhase && p.attackT <= 0 && !p.charging && !p.football &&
      p.missileFreezeT <= 0 && p.dodgeT <= 0 && !shieldLocked &&
      !quickPressed && !specialPressed && !shieldPressed && !input.jumpPressed &&
      !input.grabPressed && !(p.dropThroughT > 0)) { // Durchfallen != Pound
    cancelFastfall(p); p.poundPhase = 'hover'; p.poundT = POUND_SPEC.hover;
    p.poundUsed = true; p.vx = 0; p.vy = 0; p.ducking = false;
    p.wallSliding = false;
    state.message = `${p.name}: Stampfattacke!`;
  }
  // Boost-Grab (Guide, Leon): Dash-Angriff starten und ihn in
  // den ersten 3 Frames (0,05 s) mit Greifen abbrechen - der
  // Dash-Schwung geht in den Grab ueber, mehr Slide/Reichweite
  // als der normale Dash-Grab, weniger als Roll-Cancel. Richtung
  // umkehren + Greifen im Fenster = Boost-Pivot-Grab.
  const dashAttackAge = p.attackKind === 'dash' && p.attackT > 0
    ? FIGHT.attacks.dash.time - p.attackT : Infinity;
  const boostCancel = !!input.grabPressed && grabFree &&
    dashAttackAge <= 0.05 + 1e-9;
  // Roll-Cancel-Boost-Grab (Guide, Leon): Dash -> Schild ->
  // Schnellangriff im 6-Frame-Fenster, Schild dabei gehalten.
  // Greifen am Rollen-Start allein bricht die Rolle NICHT ab.
  const rollCancelGrab = buttonQuickPressed && !shieldPressed && shieldHeld &&
    grabFree && p.attackT <= 0 && p.attackCd <= 0 && p.dodgeT <= 0 &&
    p.rollCancelWindow > 0 && !input.up && !input.down &&
    (dir === 0 || dir === p.rollCancelDir);
  // Schild + Schnellangriff GLEICHZEITIG im Dash = nur normaler
  // Dash-Grab, kein Roll-Cancel-Boost.
  const simultaneousDashGrab = shieldPressed && buttonQuickPressed && grabFree &&
    p.attackT <= 0 && p.attackCd <= 0 && p.dodgeT <= 0 &&
    Math.abs(vxStart) >= MOVE.tripleMinSpeed;
  if (grabPressed && airGrabFree && p.attackCd <= 0 &&
      p.attackT <= 0) {
    if (dir !== 0) p.face = dir;
    startGrab('air');
  } else if (boostCancel) {
    if (dir !== 0 && dir === -faceStart) { p.face = dir; startGrab('boostpivot'); }
    else startGrab('boostgrab');
  } else if (rollCancelGrab) {
    p.face = p.rollCancelDir || p.face;
    startGrab('rollcancel');
  } else if (simultaneousDashGrab) {
    startGrab('dash');
  } else if (grabPressed && grabFree && p.attackCd <= 0 &&
      p.dodgeT <= 0 && p.attackT <= 0) {
    // Varianten wie im Guide: Shield-Grab aus dem Schild,
    // Dash-Grab im Sprint-Tempo, Pivot-Grab beim Umdrehen im
    // Lauf (Gegner im Ruecken). Luft = Luft-Grab oben.
    // Weiter = Whiff offener. In der Rolle greift man nicht:
    // Greifen am Rollen-Start bricht die Rolle nicht ab.
    const wasShielding = p.shielding;
    const pivot = dir !== 0 && Math.sign(vxStart) === -dir &&
      Math.abs(vxStart) >= 260;
    if (pivot) p.face = dir;
    startGrab(pivot ? 'pivot'
      : Math.abs(p.vx) >= MOVE.tripleMinSpeed ? 'dash'
      : wasShielding ? 'shield' : 'stand');
  } else if (!attackLocked && specialPressed && !p.charging && p.attackCd <= 0) {
    let kind = specialKindFor(input, p);
    if (cstickHeavy) {
      // Heavy-Stick: gleiche Reihenfolge wie Quick-Stick
      // (nicht laufen = Heavy zuerst, laufen = Laufen
      // zuerst), Richtung exakt Flick; Spezial stoppt
      // wie immer sofort. Luft exakt Richtung+Heavy.
      if (cstickDir === 'left' || cstickDir === 'right')
        p.face = cstickDir === 'left' ? -1 : 1;
      kind = cstickHeavyKindFor(cstickDir);
      p.lastCstickQuick = cstickDir;
      p.lastCstickMode = 'heavy';
      p.lastCstickWasRunning =
        Math.abs(vxStart) >= ATTACK_SPEC.runAttackSpeed;
    }
    if (kind === 'charge' && chargeRatio(p.chargeT) >= 1) {
      // Voll aufgeladen (auch per Schild/Links-Rechts gespeichert):
      // Neutral-Spezial feuert DIREKT, kein zweiter Druck (Leon).
      if (p.grounded) { p.vx = 0; p.vy = 0; }
      else { p.vx *= CHARGE_SPEC.airSpeedFactor;
        p.vy *= CHARGE_SPEC.airSpeedFactor; }
      fireCharge();
    } else if (kind === 'charge') {
      // Toggle-Start/Fortsetzen (Leon): gespeicherter Fortschritt
      // bleibt stehen und laedt von dort weiter. Am Boden wird
      // die Geschwindigkeit auf 0 gesetzt, in der Luft auf 10 %.
      if (p.grounded) { p.vx = 0; p.vy = 0; }
      else {
        p.vx *= CHARGE_SPEC.airSpeedFactor;
        p.vy *= CHARGE_SPEC.airSpeedFactor;
      }
      cancelFastfall(p); p.charging = true; p.attackKind = 'charge';
      p.comboStage = 0; p.comboWindow = 0;
      state.message = `${p.name}: Ladungsschuss lädt (${Math.round(chargeRatio(p.chargeT) * 100)}%)`;
    } else if (kind === 'missile' && p.missileCd <= 0) {
      // Seite+Spezial stoppt sofort (Luft+Boden), Freeze bleibt
      // die ganze 0,7-s-Raketen-Animation bestehen (Leon).
      cancelFastfall(p); p.vx = 0; p.vy = 0; p.missileFreezeT = ATTACK_SPEC.missileFreeze;
      startMove('missile'); p.hitDone = true; p.missileCd = 0.95;
      const sh = shoulderPoint(p);
      state.projectiles.push({ kind:'missile', owner:p.id,
        x:sh.x + p.face*(ARM_LENGTH+18), y:sh.y,
        prevX:p.x + p.w / 2, originX:p.x + p.w / 2,
        vx:p.face*620, r:9, w:36, h:16, life:1.6, full:false });
      bumpMoveSound(state, 'missile');
      state.message = `${p.name}: Rakete`;
    } else if (kind === 'bomb' && p.bombCd <= 0) {
      // Runter+Spezial Luft exakt wie vorher (Leon), nur die
      // Geschwindigkeit wird zurueckgesetzt: Bombe wie bisher,
      // Character fliegt minimal nach oben und kann direkt
      // danach wieder lenken. Am Boden sofortiger Stopp.
      const wasGrounded = p.grounded;
      cancelFastfall(p); // Unten-B: Momentum-Reset + minimal hoch
      p.vx = 0; p.vy = wasGrounded ? 0 : -190;
      startMove('bomb'); p.hitDone = true; p.bombCd = 0.95;
      state.bombs.push({ owner:p.id, x:p.x + p.w/2, y:p.y + p.h - 10,
        vx:0, vy:wasGrounded ? -60 : 40, r:10, fuse:1.1 });
      bumpMoveSound(state, 'bomb');
      state.message = `${p.name}: Bombe`;
    } else if (kind === 'screw') {
      // Hoch+Spezial (Leon): Geschwindigkeit sofort gestoppt,
      // sehr hoher Sprung, Character wird orangener Fussball
      // (ca. 1/3 Character, nur Ball-Hitbox). Links/rechts
      // lenken geht beim Fallen, zurueck verwandelt er sich
      // erst bei Bodenkontakt; Angriff erst nach Landung auf
      // einer Oberflaeche, Koepfe zaehlen nicht.
      cancelFastfall(p); p.vx = 0; p.vy = -ATTACK_SPEC.footballJump;
      p.football = true; p.footballApex = false; p.doubleBall = false; p.screwUsed = true;
      triggerSpinWhoosh(state, p, 1);
      p.screwTarget = -1; p.screwHitsDone = 0; p.screwNextHitT = 0;
      startMove('screw');
      p.grounded = false; p.ducking = false;
      state.message = `${p.name}: Orangener Fußball!`;
    }
    // Gleiches Spezial nicht spammen: Rakete/Bombe haben eigene
    // Cooldowns, ein anderes Spezial darf direkt danach kommen.
  } else if (!p.grounded && freshUp && !input.down &&
      (p.upQuickQuickBufferT || 0) > 0 && p.attackT > 0 &&
      QUICK_KINDS.includes(p.attackKind) &&
      p.attackKind !== 'upwhirl' && p.attackKind !== 'sidewhirl' && !p.hitDone &&
      attackTiming(p).time - p.attackT <=
        ATTACK_SPEC.upQuickInputBuffer + 1e-9 &&
      !p.charging && !p.football && p.dodgeT <= 0 &&
      p.missileFreezeT <= 0 && !p.poundPhase) {
    // Luft-Reihenfolge egal (Leon): erst Schnell, dann hoch
    // innerhalb des kurzen Puffers = trotzdem Luftwirbel.
    startMove('upwhirl', spinStartFor(input, 'upwhirl'));
  } else if (!attackLocked &&
      (quickPressed || p.comboBuffer > 0 ||
       (!p.grounded && freshUp && !input.down &&
        (p.upQuickQuickBufferT || 0) > 0)) &&
      !p.charging && p.attackCd <= 0) {
    let kind;
    if (cstickQuick) {
      // Stick-Flick: Richtung steht fest, Reihenfolge wie
      // Leon: Boden nicht laufen = Quick zuerst (Ftilt,
      // stoppt), laufen = Laufen zuerst (Dash/Fast Attack
      // in Flick-Richtung). Luft exakt Richtung+Quick:
      // Seite dreht in Flick-Richtung = Fair, hoch =
      // 145°-Wirbel, runter = Spike-Tritt.
      const wasRunning =
        Math.abs(vxStart) >= ATTACK_SPEC.runAttackSpeed;
      if (cstickDir === 'left' || cstickDir === 'right')
        p.face = cstickDir === 'left' ? -1 : 1;
      const cstickDiagSide = input.cstickDown
        ? cstickSideOf(input) : 0;
      if (cstickDiagSide) p.face = cstickDiagSide;
      kind = cstickQuickKindFor(cstickDir, p, wasRunning,
        cstickDiagSide);
      p.lastCstickQuick = cstickDir;
      p.lastCstickMode = 'quick';
      p.lastCstickWasRunning = wasRunning;
    } else {
      kind = !p.grounded && !input.down &&
        (input.up || (p.upQuickUpBufferT || 0) > 0 ||
         (freshUp && (p.upQuickQuickBufferT || 0) > 0))
        ? 'upwhirl' : quickKindFor(input, p);
    }
    if (kind === 'sidewhirl' && dir) p.face = dir;
    startMove(kind, (kind === 'upwhirl' || kind === 'sidewhirl')
      ? spinStartFor(input, kind, p.upQuickSideBuffer || 0)
      : null); // niemals ein Spezial
  } else if (buttonQuickPressed && recoveryActive && p.comboStage > 0 &&
      p.comboWindow > 0) {
    // Heisse Kombo (Leon): Jab-Folge in der Recovery puffern,
    // sie startet exakt am Recovery-Ende statt zu verpuffen.
    p.comboBuffer = 0.30;
  } else if (quickPressed && cancelBufferOpen(p)) {
    // Sakurai Cancel-Frame vor Idle: Eingabe im Follow-
    // Through wird gepuffert und startet exakt am
    // bisherigen Recovery-Ende (kein Frame frueher).
    p.comboBuffer = Math.max(p.comboBuffer || 0,
      (p.attackCd || 0) + 0.05);
  }
  moveAndCollide(state, p, dt);
  if (p.poundImpact) {
    // Landung der Stampfattacke: Stosswelle, sichtbarer Ring =
    // Hitbox. Gegner am Boden daneben wird weggeschleudert,
    // Schild blockt (nur Grab kontert), kurz offen danach.
    p.poundImpact = false;
    p.poundLandT = POUND_SPEC.landingLag;
    state.thudCount = (state.thudCount || 0) + 1; // Pound-Landung
    state.thudLevel = 0.55;
    p.vx = 0;
    state.message = `${p.name}: Stampfattacke landet!`;
    const foe = foeFor(state, p);
    const foeDx = loopDelta(p.x + p.w / 2, foe.x + foe.w / 2);
    if (Math.abs(foeDx) <= POUND_SPEC.shockRadius + foe.w / 2 &&
        Math.abs((foe.y + foe.h) - (p.y + p.h)) < 60 &&
        foe.coffinT <= 0 && foe.screwStunT <= 0 && foe.heldBy < 0) {
      const shockHit = hitEfficiencyForPoint(
        { x:p.x + p.w/2, y:p.y + p.h }, foe);
      hurt(state, p, foe, Math.sign(foeDx) || p.face,
        { x: 420, y: -340, shieldDamage: 16,
          percentDamage: POUND_SPEC.shockPercentDamage,
          efficiency:shockHit.efficiency, hitPoint:shockHit.point });
    }
    // Stosswelle reisst/bricht Bloecke neben der Landung
    // (der Block direkt darunter bricht schon im Sturz).
    hitBlocksInBox(state, { x: p.x + p.w / 2 - POUND_SPEC.shockRadius,
      y: p.y + p.h - UNIT, w: POUND_SPEC.shockRadius * 2, h: UNIT },
      p, `pound${p.id}:${Math.round(state.t * 120)}`);
    for (const e of state.enemies || []) {
      if (e.state === 'dead') continue;
      const eDx = loopDelta(p.x + p.w / 2, e.x + e.w / 2);
      if (Math.abs(eDx) <= POUND_SPEC.shockRadius + e.w / 2 &&
          Math.abs((e.y + e.h) - (p.y + p.h)) < 60)
        hitEnemy(state, e, p, Math.sign(eDx) || p.face);
    }
  }

  if (p.attackT > 0) {
    const wasSlide = p.attackKind === 'slide';
    const cfgW=attackTiming(p), ageW=cfgW.time-p.attackT;
    const activeEnd=cfgW.windup+cfgW.active;
    if(!((p.attackKind==='upwhirl'||p.attackKind==='sidewhirl') ? p.upWhirlLanded : p.hitDone) &&
        ageW<activeEnd && ageW+dt>=activeEnd &&
        !['charge','missile','bomb','screw'].includes(p.attackKind)){
      p.whiffT=0.24; p.lastMoveOutcome='whiff';
      state.whiffCount=(state.whiffCount||0)+1;
      bumpMoveSound(state,'whiff');
    }
    p.attackT -= dt;
    if (p.attackKind === 'upswing' && !p.upSwingSlamSoundDone &&
        upSwingPose(p).groundSlam) {
      p.upSwingSlamSoundDone = true;
      bumpMoveSound(state, 'upswingslam');
    }
    if (p.attackKind === 'jab') {
      const nk = neutralKickPose(p);
      if (nk.kick === 2 && (p._neutralSoundKick || 0) < 2) {
        p._neutralSoundKick = 2;
        bumpMoveSound(state, 'neutralkick');
        bumpMoveSound(state, 'paperturn');
      }
    }
    if (p.attackKind === 'upwhirl' || p.attackKind === 'sidewhirl') {
      const rot = upWhirlVisual(p).rotation;
      if (rot > (p._upWhirlSoundRot ?? 0)) {
        p._upWhirlSoundRot = rot;
        bumpMoveSound(state, 'upwhirl');
      }
    }
    if (wasSlide && p.attackT <= 0 && p.grounded) p.vx *= 0.35;
    if (p.attackKind === 'screw' && p.screwTarget < 0 && !p.hitDone &&
        p.football && !p.footballApex && p.vy < 0) {
      // Ball-Hitbox trifft ab Angriffsstart (nur der Ball).
      const foe = foeFor(state, p);
      const foeBox = playerBodyBox(foe, nearestLoopX(foe.x, p.x), state);
      const ball = attackHitboxes(p)[0];
      if (ball) hitBlocksInBox(state, ball, p, `m${p.id}:${p.attackSeq || 0}`);
      const foePoundingOnBall = foe.poundPhase === 'fall' && foe.y < p.y;
      if (ball && overlap(ball, foeBox) && foe.coffinT <= 0 &&
          foe.screwStunT <= 0 && !foePoundingOnBall) {
        if (foe.shielding || dodgeInvulnerable(foe) || foe.invuln > 0) {
          // Schild blockt auch den Fussball (nur Grab kontert)
          const res = hurt(state, p, foe, p.face,
            { x: 220, y: -300, shieldDamage: 14, percentDamage: 14 });
          if (res) p.hitDone = true;
          else { p.hitDone = true; p.nextHitT = 0.18; }
        } else {
          p.screwTarget = foe.id; p.screwHitsDone = 0;
          p.screwOffsetX = loopDelta(p.x, foe.x);
          p.screwOffsetY = foe.y - p.y;
          foe.screwStunT = 1; foe.attackT = 0;
          foe.charging = false; // Lade-Fortschritt bleibt gespeichert
          if (foe.holding) releaseGrab(state, foe);
          applyScrewHit(state, p, foe);
          p.hitDone = true;
        }
      }
    } else if (attackIsActive(p) && (!p.hitDone || p.attackKind === 'upwhirl' || p.attackKind === 'sidewhirl' || p.attackKind === 'jab')) {
      // Jeder Angriff jeder Seite aktiviert die Truhe genau
      // einmal (Leon 21:32) - auch die Laserpeitsche. Gegen
      // zerbrechliche Bloecke zaehlt Greifen weiter nicht
      // (kein Schlag, Leon 20:30), alles andere schon.
      for (const box of attackHitboxes(p))
        hitBlocksInBox(state, box, p, `m${p.id}:${p.attackSeq || 0}`,
          { itemOnly: p.attackKind === 'grab' });
      // Prio 1 Spieler (Leon online-99): Springt ein Gegner
      // zwischen einen Kanten-/Sprite-/Gegner-Lasso-Wurf,
      // wird ER gegrabt - auch wenn das Lasso nicht
      // horizontal ist. Normal bleibt der Grab horizontal.
      if (p.attackKind === 'grab' && !p.holding &&
          (p.spriteLassoMode || p.enemyLassoMode ||
           p.edgeLassoMode)) {
        const foeI = foeFor(state, p);
        const extReachI = spriteLassoReach(p) *
          Math.max(0, attackExtension(p));
        let targetPt = null;
        if (p.edgeLassoMode && p.edgeTarget)
          targetPt = { x:p.edgeTarget.x, y:p.edgeTarget.y };
        else if (p.spriteLassoMode) {
          const t = resolveSpriteLassoTarget(state, p);
          if (t) targetPt = { x:t.obj.x, y:t.obj.y };
        } else if (p.enemyLassoMode) {
          const e = (state.enemies || [])[p.enemyLassoIdx];
          if (e) targetPt = { x:e.x + e.w / 2, y:e.y + e.h / 2 };
        }
        if (targetPt && foeI.heldBy < 0 && foeI.coffinT <= 0) {
          const a = { x:p.x + p.w / 2, y:p.y + p.h / 2 };
          const dx = loopDelta(a.x, targetPt.x);
          const dy = targetPt.y - a.y;
          const dist = Math.hypot(dx, dy) || 1;
          const k = Math.min(1, extReachI / dist);
          const b = { x:a.x + dx * k, y:a.y + dy * k };
          const foeBoxI = playerBodyBox(foeI,
            nearestLoopX(foeI.x, p.x), state);
          const foeDistI = Math.hypot(
            loopDelta(a.x, foeI.x + foeI.w / 2),
            (foeI.y + foeI.h / 2) - a.y);
          if (foeDistI < dist && segmentIntersectsBox(a, b, foeBoxI) &&
              tryGrab(state, p, foeI)) {
            p.hitDone = true; clearSpriteLasso(state, p);
            p.enemyLassoMode = false; p.enemyLassoIdx = -1;
            clearEdgeLasso(p);
            state.message = `${p.name}: Spieler springt dazwischen – Prio-1-Grab statt Lasso-Ziel!`;
          }
        }
      }
      // Kanten-Lasso einrasten: Auto-Lock, Pull an die Kante,
      // 1 s unverwundbar ab dem Festgrabben (Leon).
      if (p.attackKind === 'grab' && p.edgeLassoMode &&
          p.edgeTarget && !p.ledgeHang && !(p.edgePullT > 0)) {
        const e = p.edgeTarget;
        const dx = loopDelta(p.x + p.w / 2, e.x);
        const dy = e.y - (p.y + p.h / 2);
        const dist = Math.hypot(dx, dy);
        const extReach = edgeLassoReach(p) *
          Math.max(0, attackExtension(p));
        if (extReach >= dist) {
          p.edgeFromX = p.x; p.edgeFromY = p.y;
          p.edgePullDur = whipPullDuration(dist);
          p.edgePullT = p.edgePullDur;
          p.ledgeEdge = e; p.face = e.dir;
          p.vx = 0; p.vy = 0; p.grounded = false;
          p.attackT = 0; p.hitDone = true;
          p.invuln = Math.max(p.invuln || 0,
            EDGE_LASSO_SPEC.invulnSeconds);
          state.whipCrackCount = (state.whipCrackCount || 0) + 1;
          bumpMoveSound(state, 'whipcrack');
          bumpMoveSound(state, 'edgelasso');
          state.message = `${p.name}: Kante gegrabt – heranziehen, 1 s unverwundbar!`;
        }
      }
      // Sprite-Lasso einrasten, sobald die doppelt lange
      // Peitsche die Sprite erreicht: umwickeln + straff ziehen.
      if (p.attackKind === 'grab' && p.spriteLassoMode &&
          !p.lassoPulling) {
        const target = resolveSpriteLassoTarget(state, p);
        if (target) {
          const dx = loopDelta(p.x + p.w / 2, target.obj.x);
          const dy = target.obj.y - (p.y + p.h / 2);
          const dist = Math.hypot(dx, dy);
          const extReach = spriteLassoReach(p) *
            Math.max(0, attackExtension(p));
          if (extReach >= dist - (target.obj.r || 26)) {
            target.obj.lassoBy = p.id;
            target.obj.lassoWrapped = true;
            p.lassoPulling = true; p.hitDone = true;
            state.whipCrackCount = (state.whipCrackCount || 0) + 1;
            bumpMoveSound(state, 'whipcrack');
            state.message =
              `${p.name}: Sprite eingewickelt – heranziehen! Erst an meiner Hitbox zählt sie, sonst stehlbar`;
          }
        }
      }
      // Gegner-Lasso einrasten: umwickeln + heranziehen,
      // dann Grab-Schlag/Wurf je 1 Treffer (Leon 30.12.).
      if (p.attackKind === 'grab' && p.enemyLassoMode &&
          !p.holding) {
        const e = (state.enemies || [])[p.enemyLassoIdx];
        if (e && e.state !== 'dead' && (e.heldBy ?? -1) < 0) {
          const dx = loopDelta(p.x + p.w / 2, e.x + e.w / 2);
          const dy = (e.y + e.h / 2) - (p.y + p.h / 2);
          const dist = Math.hypot(dx, dy);
          const extReach = spriteLassoReach(p) *
            Math.max(0, attackExtension(p));
          if (extReach >= dist - e.w / 2) {
            e.heldBy = p.id; e.whipBound = true;
            e.vx = 0; e.vy = 0; e.attackT = 0;
            p.holding = true; p.holdingEnemy = p.enemyLassoIdx;
            p.enemyLassoMode = false; p.enemyLassoIdx = -1;
            p.airGrab = p.grabKind === 'air' || !p.grounded;
            p.whipFromDx = loopDelta(p.x, e.x);
            p.whipFromY = e.y;
            p.whipPullDur = whipPullDuration(p.whipFromDx);
            p.whipPullT = p.whipPullDur;
            p.holdT = GRAB_SPEC.holdIdleTime;
            p.pummelCd = 0; p.pummelCount = 0; p.pummelAnimT = 0;
            p.attackT = 0; p.hitDone = true;
            state.whipCrackCount = (state.whipCrackCount || 0) + 1;
            bumpMoveSound(state, 'whipcrack');
            state.message = `${p.name}: ${ENEMY_NAMES[e.type]} eingewickelt! Greifen = Schlag (1 Treffer), Richtung = Wurf (1 Treffer)`;
          }
        }
      }
      const foe = foeFor(state, p);
      const foeX = nearestLoopX(foe.x, p.x);
      const foeBox = playerBodyBox(foe, foeX, state);
      {

        for (const box of attackHitboxes(p)) {
          if (!overlap(box, foeBox)) continue;
          const whirlVis = (p.attackKind === 'upwhirl' || p.attackKind === 'sidewhirl')
            ? upWhirlVisual(p) : null;
          const whirlRot = whirlVis?.rotation ?? -1;
          if (whirlVis && ((p.upWhirlHitMask || 0) &
              (1 << whirlRot))) continue;
          const neutralPose = p.attackKind === 'jab'
            ? neutralKickPose(p) : null;
          if (neutralPose && ((p.neutralKickHitMask || 0) &
              (1 << (neutralPose.kick - 1)))) continue;
          const hit = whirlVis
            ? hitEfficiencyForCircle(
                { x:p.x + p.w/2, y:p.y + p.h/2 }, 18, foe, foeX, state)
            : hitEfficiencyForBox(box, foe, foeX, state);
          const whirlFinal = whirlVis &&
            whirlRot === ATTACK_SPEC.upWhirlRotations - 1;
          const whirlLaunch = whirlFinal && hit.sweetspot;
          const knock = { kind:p.attackKind,
            percentDamage: percentDamageFor(p.attackKind),
            efficiency:hit.efficiency, hitPoint:hit.point,
            ...(p.attackKind === 'upswing'
              ? { x:0, y:ATTACK_SPEC.upSwingLaunchVy,
                  shieldDamage:16, noFlameFlight:true,
                  fixedLaunch:{ x:0,
                    y:ATTACK_SPEC.upSwingLaunchVy } }
            : whirlVis
              ? (whirlLaunch
                ? { drill:true, drillFinal:true, rotation:whirlRot,
                    x:ATTACK_SPEC.upWhirlFinalVx,
                    y:ATTACK_SPEC.upWhirlFinalVy,
                    shieldDamage:12,
                    exactPercentDamage:ATTACK_SPEC.upWhirlDamage,
                    invulnSeconds:0.25 }
                : { drill:true, rotation:whirlRot,
                    x:0, y:ATTACK_SPEC.upWhirlPushVy,
                    shieldDamage:8, noFlameFlight:true,
                    exactPercentDamage:ATTACK_SPEC.upWhirlDamage,
                    invulnSeconds:0.07,
                    fixedLaunch:{ x:0,
                      y:ATTACK_SPEC.upWhirlPushVy } })
            : p.attackKind === 'dair'
              ? { x: 90, y: hit.sweetspot ? DAIR_SPEC.spikeVy : DAIR_SPEC.weakVy,
                  shieldDamage: 12, spike:true }
            : p.attackKind === 'slide' ? { x: 0, y: SLIDE_SPEC.throwVy, shieldDamage: 7 }
            : p.attackKind === 'dash' ? { x: 500, y: -240 }
            : p.attackKind === 'jab3' ? { x: 480, y: -260 }
            : p.attackKind === 'uppercut' ? { x: UPPERCUT_SPEC.knockX,
                y: UPPERCUT_SPEC.knockY,
                shieldDamage: UPPERCUT_SPEC.shieldDamage }
            : p.attackKind === 'jab' ? { x: 300, y: -200, shieldDamage: 8 }
            : p.attackKind === 'ftilt' ? { x: 380, y: -220 }
            : {}) };
          if (p.attackKind === 'grab') {
            // Lasso-Reichweite gilt nur fuer Sprites, Gegner
            // nur in normaler Grab-Distanz.
            const foeDist = Math.abs(loopDelta(p.x + p.w / 2,
              foe.x + foe.w / 2));
            if (!p.holding && ((!p.spriteLassoMode && !p.edgeLassoMode) ||
                 foeDist <= grabReach(p) + foe.w / 2) &&
                tryGrab(state, p, foe)) {
              p.hitDone = true; clearSpriteLasso(state, p); clearEdgeLasso(p);
            }
          } else {
            const pctBefore = foe.percent;
            const res = hurt(state, p, foe, box.dir, knock);
            if (whirlVis) {
              p.upWhirlHitMask = (p.upWhirlHitMask || 0) |
                (1 << whirlRot);
              p.upWhirlHitsDone = (p.upWhirlHitsDone || 0) + 1;
              if (res) {
                p.upWhirlLanded = true;
                foe.invuln = Math.min(foe.invuln,
                  whirlLaunch ? 0.25 : 0.07);
                bumpMoveSound(state, 'drillhit');
                if (whirlLaunch)
                  bumpMoveSound(state, 'upwhirlfinisher');
                state.message = whirlLaunch
                  ? `${p.name}: Luftwirbel letzter Sweetspot – weggeschleudert! (−3,5 %)`
                  : `${p.name}: Luftwirbel Drehung ${whirlRot + 1}/4 (−3,5 %, Gegner hochgedrückt)`;
              }
            }
            if (neutralPose && res) {
              p.neutralKickHitMask = (p.neutralKickHitMask || 0) |
                (1 << (neutralPose.kick - 1));
              foe.invuln = Math.min(foe.invuln, 0.08);
              state.message = `${p.name}: Paper-Tritt ${neutralPose.kick}/2 – blaue Sohlenflamme!`;
            }
            if (res) {
              p.hitDone = true;
              // Kuss-Sound nur bei echtem Slide-Treffer mit
              // Prozent-Abzug (Leon), nicht bei Block/Clash/Tank.
              if (p.attackKind === 'slide' && res === true &&
                  foe.percent < pctBefore) {
                state.kissCount = (state.kissCount || 0) + 1;
                state.message = `${p.name}: Slide-Treffer 💋 (−${pctBefore-foe.percent} %, Gegner 2 Längen hoch)`;
              }
            }
          }
          break;
        }
      }
    }
  }
}

export function botInput(state, dt, botPlayerId = 1) {
  // Planung immer auf dem eigenen State (Audit 2026-12-31):
  // activeMap/activeBroken sind Globals, ohne Sync leakten
  // gebrochene Bloecke des vorigen Matches in die
  // Waypoint-Planung des naechsten (falsche Kanten).
  if (state.map) setActiveMap(state.map);
  syncBrokenBlocks(state);
  const me0 = state.players[botPlayerId] || state.players[1];
  // Voller _bot*-Snapshot (online-130): geschluckter Press
  // darf keinerlei Nebenwirkung behalten (Cooldowns, Leiter-/
  // Detour-/Combo-Zustand, RNG-Verbrauch).
  const cdSnap = me0 ? Object.fromEntries(Object.entries(me0)
    .filter(([k]) => k.startsWith('_bot'))) : null;
  const input = botInputInner(state, dt, botPlayerId);
  // Input-Gate (Leon online-100): Neue Button-Presses
  // fruehestens nach dem Input-Intervall der Stufe
  // (Stufe 10: 0,10 s). Richtung halten bleibt erlaubt,
  // wie bei einem Menschen mit Finger auf dem Stick.
  const me = state.players[botPlayerId] || state.players[1];
  const profile = botProfile(
    state.botLevels?.[botPlayerId] ?? state.botLevel ?? 7);
  const pressKeys = ['jumpPressed','quickPressed','attackPressed',
    'specialPressed','shieldPressed','grabPressed','poundPressed',
    'ladderPressed','sprintPressed'];
  const cstick = input.cstickLeft || input.cstickRight ||
    input.cstickUp || input.cstickDown;
  if (pressKeys.some(k => input[k]) || cstick) {
    const now = state.t || 0;
    if (now - (me._botLastPressT ?? -Infinity) <
        profile.inputInterval - 1e-9) {
      for (const k of pressKeys) input[k] = false;
      // online-136: Held-Gegenstuecke auch loeschen, sonst
      // latcht attackHeldPrev und Bot haengt ewig im Charge.
      for (const k of ['jump','quick','attack','special',
        'shield','grab','pound','ladder','sprint']) input[k]=false;
      input.cstickLeft = input.cstickRight = false;
      input.cstickUp = input.cstickDown = false;
      input.cstickHeavy = false;
      // Geschluckter Press darf keine Cooldowns verbrauchen
      // (online-125): Zustand vor botInputInner wiederherstellen.
      if (cdSnap) { const keep=['_botRngState','_botLevelSeen','_botAim','_botT','_botPrevX','_botPrevY','_botPathLen','_botSampleX','_botSampleY','_botSampleT','_botLastPressT','_botFoeShieldT','_botClashT'];
        const kept=Object.fromEntries(keep.filter(k=>k in me).map(k=>[k,me[k]]));
        for (const k of Object.keys(me)) if (k.startsWith('_bot') && !(k in cdSnap)) delete me[k];
        Object.assign(me, cdSnap, kept); }
    } else me._botLastPressT = now;
  }
  return input;
}
function botInputInner(state, dt, botPlayerId = 1) {
  const level = state.botLevels?.[botPlayerId] ?? state.botLevel ?? 7;
  const profile = botProfile(level);
  const me = state.players[botPlayerId] || state.players[1];
  const foe = foeFor(state, me);
  // Deterministischer Bot-Zufall (Training reproduzierbar):
  // Fehler/Aim je Stufe, keine Cheats, nur Eingaben wie Mensch.
  if (me._botRngState === undefined || me._botLevelSeen !== level) {
    me._botLevelSeen = level;
    me._botRngState = ((state.seed || 1) * 2654435761 +
      (botPlayerId + 1) * 40503 + level * 65599) >>> 0;
    me._botAim = 0; me._botT = 0;
  }
  const rng = () => {
    let a = me._botRngState = (me._botRngState + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const roll = prob => rng() < prob;
  // Zeitbasierte Wahrscheinlichkeit fuer reaktive Zweige
  // (Training 2026-12-29): roll() pro Frame bei 120 Hz liess
  // jede Stufe fast sofort ausloesen und flachte die Treppe ab.
  // rollT(p) = p pro 0,1 s, unabhaengig von der Framerate.
  const rollT = prob => rng() < 1 - Math.pow(1 - Math.min(1, prob), dt / 0.1);
  const foeDxRaw = loopDelta(me.x, foe.x);
  const foeDx = foeDxRaw + (foe.vx || 0) * profile.prediction;
  const foeDy = foe.y - me.y;
  // Schild-Gedaechtnis (online-137): Pipes Seed 7 - Bot10
  // schlug 5x denselben Neutral-Quick, Bot9 riss jedes Mal
  // +0,15 s reaktiv das Schild hoch, geblockt, 3,5 s
  // Standoff ohne Anpassung (beim naechsten Press war das
  // Schild schon wieder unten, foe.shielding also false).
  // Hohe Stufen merken sich ein nahes Schild 0,9 s und
  // antworten mit Grab (einziger Schild-Konter) statt
  // Wiederholung. Nur Beobachtung, legitimer Input.
  if (foe.shielding && Math.abs(foeDxRaw) < 170 &&
      Math.abs(foeDy) < 90)
    me._botFoeShieldT = 0.9;
  else me._botFoeShieldT = Math.max(0,
    (me._botFoeShieldT || 0) - dt);
  // Clash-Gedaechtnis (letzte Runde online-164): Night
  // Seed 777 - Bot10/9 standen nebeneinander und clashen
  // denselben Uppercut alle ~0,65 s, 4,55 s Stillstand,
  // weil beide nach dem Clash exakt dieselbe Entscheidung
  // wiederholten. Hohe Stufen merken sich den Clash und
  // antworten mit Grab statt Wiederholung (wie Schild).
  if ((me.clashStunT || 0) > 0) me._botClashT = 0.9;
  else me._botClashT = Math.max(0, (me._botClashT || 0) - dt);
  // Sprite-Routing: aktive + gefallene Sprites. Hoehere Stufen
  // priorisieren Sprites frueher und holen Gefallene zurueck,
  // niedrige laufen nur bei grosser Distanz / direkter Naehe.
  let collect = null;
  if (state.sprite?.active) collect = state.sprite;
  for (const d of state.droppedSprites || []) {
    if (!collect || Math.abs(loopDelta(me.x, d.x)) <
        Math.abs(loopDelta(me.x, collect.x))) collect = d;
  }
  const spriteDx = collect
    ? loopDelta(me.x + me.w / 2, collect.x) : Infinity;
  const foeWeak = (foe.percent ?? 500) <= 150 && level >= 7;
  // Sprite-Rennen (Training): Wer deutlich naeher an der Sprite
  // ist, holt sie, statt sich festzupruegeln. Niedrige Stufen
  // erkennen das nur bei grosser Naehe, hohe rechnen den Weg
  // (inkl. Hoehe) gegen den Gegner und verweigern ihm die Sprite.
  const spriteDy = collect ? collect.y - (me.y + me.h / 2) : Infinity;
  // online-136 A/B: Wegkosten-Formeln (Hoehe x2,2/x1,55)
  // verloren gegen Luftlinie (vs9 6-10/8-5 statt 11-5,
  // 16 Seeds) - verworfen, Luftlinie bleibt.
  const routeCost=(dx,dy,vx)=>Math.hypot(dx,dy*1.25);
  const mySpriteDist = collect
    ? routeCost(spriteDx,spriteDy,me.vx||0) : Infinity;
  const foeSpriteDist = collect ? routeCost(
    loopDelta(foe.x + foe.w / 2, collect.x),
    collect.y - (foe.y + foe.h / 2), foe.vx||0) : Infinity;
  const winsRace = mySpriteDist + 40 + (10 - level) * 55 < foeSpriteDist;
  const spriteClose = mySpriteDist < 90 + level * 38;
  const lastSprite = (me.sprites || 0) >= (state.spritesToWin || 5) - 1;
  let spriteTarget = !!collect && level >= 2 &&
    !(foeWeak && mySpriteDist > 240) &&
    // Finisher-Disziplin (Training online-41): Stufe 9/10
    // laesst einen fast fertigen Gegner nicht fuer eine
    // ferne Sprite stehen, nur die direkt vor den Fuessen.
    !((foe.percent ?? 500) <= 60 && level >= 9 &&
      mySpriteDist > 90) && (
    Math.abs(foeDxRaw) > 950 - level * 55 ||
    (level >= 4 && winsRace && Math.abs(foeDxRaw) > 135) ||
    (level >= 5 && spriteClose && Math.abs(foeDxRaw) > 120) ||
    (level >= 8 && lastSprite && winsRace) ||
    (Math.abs(spriteDx) < 45 + level * 9 &&
     Math.abs(foeDxRaw) > 170 + level * 14));
  // Decision-Making (Leon 2026-12-29): Utility-Score entscheidet
  // Sprite vs. Hit. Gegner ohne Sprites -> Sprite klar hoeher
  // priorisiert als ein weiterer Hit; Deny-Setup merkt sich der
  // Bot und rennt nach dem Wegschlagen direkt zur Sprite.
  const decision = botDecisionScore({ level,
    mySpriteDist, foeSpriteDist, foeSprites: foe.sprites || 0,
    mySprites: me.sprites || 0, spritesToWin: state.spritesToWin || 5,
    foePercent: foe.percent ?? 150, foeDist: Math.abs(foeDxRaw) });
  me._botDenyT = Math.max(0, (me._botDenyT || 0) - dt);
  me._botComboChaseT = Math.max(0, (me._botComboChaseT || 0) - dt);
  me._botComboPressT = Math.max(0, (me._botComboPressT || 0) - dt);
  if (collect && decision.choice === 'sprite' &&
      (level >= 3 || mySpriteDist < 175) &&
      !(foeWeak && mySpriteDist > 300))
    spriteTarget = true;
  if (collect && me._botDenyT > 0) spriteTarget = true;
  // Respawn/Death (Leon online-98): Gegner im 3-s-Cooldown/
  // Coffin ist kein Ziel - Sprite holen oder sicher laden,
  // keine Attacke ins Leere verschwenden.
  const foeUnavailable = foe.out || foe.coffinT > 0 ||
    foe.respawnWaitT > 0 || foe.away;
  if (foeUnavailable && collect && profile.respawnAware)
    spriteTarget = true;
  // Stufe 8-10 Sprite-Disziplin (Training): Rennen gewinnen
  // statt pruegeln, ausser Finisher direkt vor der Nase.
  if (collect && level >= 8 && !((foe.percent ?? 150) <= 35 &&
      Math.abs(foeDxRaw) < 170) &&
      (winsRace || mySpriteDist < 430 ||
       (me._botDenyT > 0 && mySpriteDist < 760)))
    spriteTarget = true;
  // Nacht-Training: Stufe 9/10 gewinnt das Sprite-Rennen
  // konsequent, sobald sie naeher dran ist (Sweep 2026-12-30
  // 02:15: Margin 0 schlug -60/-120/+150, 80-55 statt 77-57);
  // nur ein Finisher direkt vor der Nase schlaegt die Sprite.
  if (collect && level >= 9 && mySpriteDist < foeSpriteDist &&
      !((foe.percent ?? 150) <= 35 && Math.abs(foeDxRaw) < 150) &&
      !foeUnavailable)
    spriteTarget = true;
  if (collect && level >= 8 && foeSpriteDist < mySpriteDist - 80 &&
      Math.abs(foeDxRaw) < 420 && (foe.percent ?? 150) > 35)
    me._botDenyT = Math.max(me._botDenyT || 0, 0.45);
  // Punish schlaegt Sprite: offener Gegner (Recovery/Whiff/
  // Lande-Lag/Schildbruch) in Reichweite wird bestraft,
  // statt zur Sprite zu rennen (bot-decision-Test).
  if (level >= 8 && Math.abs(foeDxRaw) < 260 &&
      Math.abs(foeDy) < 110 && !foeUnavailable &&
      ((foe.recoveryT || 0) > 0.04 || foe.landingLag > 0.04 ||
       foe.shieldBreakT > 0 ||
       (foe.attackT > 0 && foe.face === Math.sign(foeDxRaw))))
    spriteTarget = false;
  // Gegner direkt davor (online-100): nicht durch ihn zur
  // Sprite druecken, erst Nahkampf/Punish.
  if (level >= 8 && Math.abs(foeDxRaw) < 78 &&
      Math.abs(foeDy) < 85 && !foeUnavailable)
    spriteTarget = false;
  // Schild-Turtle nah: erst Grab-Konter, Sprite danach -
  // ausser die Sprite ist direkt vor den Fuessen.
  if (foe.shielding && mySpriteDist > 185 && me._botDenyT <= 0 &&
      (Math.abs(foeDxRaw) < 340 || foeSpriteDist < 920))
    spriteTarget = false; // Turtle an der Sprite erst grabben
  const denySetup = decision.deny && rollT(profile.denyUse + 0.15);
  let dx = spriteTarget ? spriteDx : foeDx;
  const targetY = spriteTarget ? (collect?.y ?? foe.y) : foe.y;
  const aimDx = dx + (me._botAim || 0);
  const input = { left: aimDx < -profile.deadband,
    right: aimDx > profile.deadband, up: false, down: false,
    jump: false, jumpPressed: false, shield: false, shieldPressed: false,
    quick: false, quickPressed: false, special: false, specialPressed: false,
    attack: false, attackPressed: false, grab: false, grabPressed: false,
    pound: false, poundPressed: false, ladder: false, ladderPressed: false,
    sprint: false, sprintPressed: false, sprintHeld: false,
    cstickLeft:false,cstickRight:false,cstickUp:false,cstickDown:false,
    cstickHeld:false,cstickHeavy:false };
  const stop = () => { input.left = input.right = false; };
  me._botWaypoint = null; // online-130: nur aktueller Frame
  const faceFoe = () => {
    // Wie ein Mensch erst umdrehen (steuern), dann angreifen.
    if (Math.sign(foeDxRaw) && Math.sign(foeDxRaw) !== me.face) {
      input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
      me._botT = Math.min(me._botT || 0, 0.045);
      return false;
    }
    return true;
  };
  // Leiter zuerst (Audit 2026-12-31): Kletternder Bot ist
  // !grounded, Luft-Zweige (Anflug-Abbruch u. a.) preempteten
  // den Climbing-Zweig endlos (Eiswelt: 45 s an Leiter fest,
  // nur Richtung-Input, nie Absprung). Auf der Leiter gilt
  // nur Leiter-Logik.
  // Leiter-Flucht: nach Absprung seitlich weg, sonst greift
  // der Bot die Leiter sofort wieder (Training-Freeze).
  if (me._botLadderEscapeT > 0) {
    me._botLadderEscapeT -= dt; stop();
    input.left = me._botLadderEscapeDir < 0;
    input.right = me._botLadderEscapeDir > 0;
    return input;
  }
  if (me.climbing) {
    stop();
    // Leiter-Stuck (Training): oben blockiert, Bot drueckte
    // ewig hoch und fror ein. Kein Y-Fortschritt -> abspringen.
    me._botClimbT = (me._botClimbT || 0) + dt;
    if (me._botClimbT >= 0.4) {
      const progressed = Math.abs(me.y - (me._botClimbY ?? me.y)) > 14;
      me._botClimbT = 0; me._botClimbY = me.y;
      if (!progressed && Math.abs(targetY - me.y) > 30) {
        input.jump = true; input.jumpPressed = true;
        me._botLadderEscapeDir = dx < 0 ? -1 : 1;
        me._botLadderEscapeT = 0.65;
        if (dx < 0) input.left = true; else input.right = true;
        me._botDetourCd = Math.max(me._botDetourCd || 0, 0.8);
        return input;
      }
    }
    // online-164: Ziel auf/ueber der Exit-Plattform (Ice
    // Seed512 Sprite 70,1): Bot sprang kurz vor dem Leiter-
    // Top seitlich ab (Ziel im +-Fenster), fiel zurueck und
    // loopte ~7 s statt oben auszusteigen. Bis zum Exit
    // weiterklettern, symmetrisch unten.
    const lad = me.ladder;
    if (lad && targetY <= lad.top * UNIT) input.up = true;
    else if (lad && targetY >= lad.bottom * UNIT)
      input.down = true;
    else if (targetY < me.y - 30) input.up = true;
    else if (targetY > me.y + 90) input.down = true;
    else {
      input.jump = true; input.jumpPressed = true;
      if (dx < 0) input.left = true; else input.right = true;
    }
    return input;
  }
  me._botClimbT = 0; me._botClimbY = me.y;
  // Schild-Anlauf (Audit 2026-12-31): Gegner schildet auf
  // gleicher Ebene in Anlaufdistanz -> am Boden hinlaufen
  // und grabben (Grab kontert Schild, Leon), statt per
  // Sprung/Screw auf die Plattform darueber zu fliegen und
  // den Turtle nie zu erreichen. Sprite-Rennen bleibt frei.
  me._botShieldApproachCd =
    Math.max(0, (me._botShieldApproachCd || 0) - dt);
  if (level >= 6 && profile.grab && !me.climbing &&
      !me.holding && foe.heldBy < 0 &&
      foe.shielding && foe.grounded &&
      (!spriteTarget || mySpriteDist > 430) &&
      !foeUnavailable && me.attackT <= 0 && !me.charging &&
      me.heldBy < 0 && Math.abs(foeDy) < 80 &&
      me._botShieldApproachCd <= 0 &&
      Math.abs(foeDxRaw) > 55 && Math.abs(foeDxRaw) < 400) {
    // Zeitlimit: Anlauf darf Anti-Stuck nicht ewig
    // aushungern (Wand dazwischen -> aufgeben, Routing).
    me._botShieldApproachT = (me._botShieldApproachT || 0) + dt;
    if (me._botShieldApproachT > 2.5) {
      me._botShieldApproachT = 0;
      me._botShieldApproachCd = 2.0;
    } else {
    input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
    // Hindernis im Anlauf (Portal-Sockel/Block): drueber
    // springen statt ewig dagegen zu laufen (Zweig returnt
    // vor Anti-Stuck, Sampling saehe den Stillstand nie).
    if (me.grounded && probeWall(me) === Math.sign(foeDxRaw)) {
      input.jump = true; input.jumpPressed = true;
    }
    if (Math.abs(foeDxRaw) < 150 && me.attackCd <= 0 &&
        (me._botGrabCd || 0) <= 0) {
      if (!faceFoe()) return input;
      input.grab = true; input.grabPressed = true;
      me._botGrabCd = 1.75 - level * 0.09;
    }
    return input;
    }
  } else me._botShieldApproachT = 0;
  // Stick-Attacks logisch (Leon online-88/92): Bot nutzt
  // rechte-Stick-Flicks wie ein Mensch (Quick/Heavy je
  // Richtung), statt nur Richtung+Knopf.
  const emitCstick = (dir, heavy = false) => {
    if (!profile.cstick) return false;
    input.cstickLeft = dir === 'left';
    input.cstickRight = dir === 'right';
    input.cstickUp = dir === 'up';
    input.cstickDown = dir === 'down';
    input.cstickHeavy = !!heavy;
    input.quick = input.quickPressed = false;
    input.attack = input.attackPressed = false;
    if (heavy) { input.special = false; input.specialPressed = false; }
    return true;
  };
  // Gehaltenen Gegner zuerst (online-115): Jede frische
  // Richtung waere ein Wurf - kein anderer Zweig (Luft-
  // Anflug-Abbruch, Verteidigung, Detour) darf waehrend
  // des Haltens Richtung/Sprung ausgeben, sonst wirft der
  // Bot statt der Grab-Schlaege sofort. Grab erneut =
  // Schlag, danach frischer Richtungs-Wurf (Leon).
  if (me.holding) {
    stop();
    if (me.holdingEnemy >= 0) {
      // Gegner-Lasso Finish (Leon online-94): Schlaege/Wurf
      // je HP-Tier, sofort werfen wenn ein Hit reicht.
      const e = (state.enemies || [])[me.holdingEnemy];
      const hp = e?.hp ?? 1;
      if (hp > 1 && (me.pummelCount || 0) < hp - 1 &&
          me.pummelCd <= 0) {
        input.grab = true; input.grabPressed = true;
      } else if (me.face > 0) input.right = true;
      else input.left = true;
      return input;
    }
    if (me.airGrab) {
      // Luft-Grab (Leon 21:32): waehrend Heranziehen keine
      // Richtung (frischer Druck danach), dann deterministisch
      // werfen: schwach = Spike runter, sonst vorwaerts-Ball.
      if (me.whipPullT <= 0 && me.airThrowPhase !== 'downLift') {
        if (level >= 6 && (foe.percent ?? 500) <= 120) input.down = true;
        else if (me.face > 0) input.right = true;
        else input.left = true;
      }
      return input;
    }
    const maxPummel = Math.min(profile.pummelMax, GRAB_SPEC.pummelMax);
    // Nach 3. Schlag nur 0,5 s Wurf-Fenster (Leon): Bot wirft
    // sofort, auch niedrige Stufen (sie schlagen seltener zu).
    if ((me.pummelCount || 0) < maxPummel && me.pummelCd <= 0 &&
        !((foe.percent ?? 500) <= 35 && level >= 8)) {
      input.grab = true; input.grabPressed = true;
    } else if ((me.pummelCount || 0) >= maxPummel ||
        ((foe.percent ?? 500) <= 35 && level >= 8)) {
      if ((foe.percent ?? 500) <= 220) input.down = true;
      else if (me.face > 0) input.right = true;
      else input.left = true;
    }
    return input;
  }
  // Combo-Gedaechtnis: Treffer mit Launch startet Kette.
  if (me.hitDone && ['uppercut','upswing','slide','jab3','dash',
      'upwhirl','sidewhirl'].includes(me.attackKind) &&
      me._botComboSeen !== me.attackKind + ':' +
        Math.round(state.t * 5)) {
    me._botComboSeen = me.attackKind + ':' + Math.round(state.t * 5);
    me._botComboLast = me.attackKind;
    me._botComboChaseT = Math.max(me._botComboChaseT || 0,
      0.75 + level * 0.07);
    if (level >= 7) me._botDenyT = Math.max(me._botDenyT || 0, 0.55);
  }
  // Gegner respawnt: sicher positionieren/laden statt jagen.
  if (foeUnavailable && profile.respawnAware && !spriteTarget &&
      me.grounded && me.attackT <= 0 && !me.charging &&
      !me.holding && me.heldBy < 0) {
    if (profile.charge && (me.chargeT || 0) < 2.4 &&
        (foe.respawnWaitT || 0) > 0.8) {
      me._botCharge = Math.min(2.4 - (me.chargeT || 0),
        (foe.respawnWaitT || 0) - 0.35);
      input.special = true; input.specialPressed = true; stop();
      return input;
    }
    stop(); return input;
  }
  // Bot steuert Spin-Ausrichtung legitim (online-96/97):
  // nur innerhalb der gelockten Seite, vertikal/diagonal/
  // horizontal nach Gegnerlage, nie entgegen der Seite.
  if ((me.attackKind === 'upwhirl' || me.attackKind === 'sidewhirl') &&
      me.attackT > 0 && level >= 4) {
    const side = me.spinSide || Math.sign(foeDxRaw) || me.face;
    const wantSide = Math.abs(foeDxRaw) > 34 &&
      Math.sign(foeDxRaw) === side;
    input.left = wantSide && side < 0;
    input.right = wantSide && side > 0;
    input.up = foeDy < -28 || !wantSide;
    // Gegner unter mir: diagonal-unten bis 45 Grad unter
    // horizontal variieren (nur gelockte Seite, legitim).
    input.down = wantSide && foeDy > 28;
    if (input.down) input.up = false;
    return input;
  }
  // Kanten-Lasso Bot (Leon online-99): am Hang legitim
  // aufsteigen/Rolle, in der Luft fallend Kante als Recovery.
  if (me.ledgeHang && me.ledgeEdge) {
    const e = me.ledgeEdge;
    if (level >= 6 && Math.abs(foeDxRaw) > 180) {
      input.left = e.dir < 0; input.right = e.dir > 0;
      input.shield = true; input.shieldPressed = true;
    } else {
      input.left = e.dir < 0; input.right = e.dir > 0;
    }
    return input;
  }
  if (profile.grab && level >= 3 && !me.grounded && !me.football &&
      !me.poundPhase && !me.holding && me.heldBy < 0 &&
      me.attackCd <= 0 && me.attackT <= 0 &&
      (me._botGrabCd || 0) <= 0 && me.vy > 40 &&
      (Math.abs(foeDxRaw) > 300 || level >= 8) && me.y > foe.y + 40 &&
      // Training 2026-12-31 gemessen: Kanten-Lasso ist fuer
      // Stufe 8+ eine echte Sprite-Route (Einschraenkung auf
      // reine Recovery kostete Siege gegen Stufe 7) - bleibt.
      (level < 8 || !me.airJump || me.vy > 300) &&
      !opponentInGrabReach(state, me, 'air') &&
      !findSpriteLassoTarget(state, me, 'air') &&
      findEdgeLassoTarget(state, me, 'air') &&
      rollT(0.5 + level * 0.05)) {
    input.grab = true; input.grabPressed = true;
    me._botGrabCd = 1.55 - level * 0.07;
    return input;
  }
  // Luft-Grab (Leon 21:32): Bot wirft die Peitsche in der
  // Luft legitim aus, wenn der Gegner auf gleicher Hoehe in
  // Reichweite Schild haelt oder in Recovery offen ist
  // (Grab kontert Schild, keine unmoeglichen Inputs).
  if (profile.grab && !spriteTarget && !me.grounded && !me.football &&
      !me.poundPhase && !me.holding && me.heldBy < 0 &&
      Math.abs(foeDx) > 50 && Math.abs(foeDx) < 150 &&
      Math.abs(foeDy) < 70 && me.attackCd <= 0 && me.attackT <= 0 &&
      (me._botGrabCd || 0) <= 0 &&
      (foe.shielding || foe.shieldBreakT > 0 || foe.landingLag > 0) &&
      rollT(0.55 + level * 0.045)) {
    input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
    input.grab = true; input.grabPressed = true;
    me._botGrabCd = 1.55 - level * 0.07;
    return input;
  }
  // Kopf frei? Gegen eine Plattform ueber sich zu springen ist
  // der Sprung-Loop unter Sprite-Plattformen (Training).
  const headClear = (tiles = 3) => {
    const tx = Math.floor((me.x + me.w / 2) / UNIT);
    for (let ty = Math.floor(me.y / UNIT) - 1;
         ty >= Math.floor(me.y / UNIT) - tiles; ty--) {
      const b = blockAt(tx, ty);
      if (b && b.solid && !b.oneWay) return false;
    }
    return true;
  };
  // Bot-eigene Technik-Cooldowns (Training): Slide/Pound/
  // Fussball/Bombe nicht spammen, sondern als Punish/Setup
  // einsetzen. Das sind nur Eingabe-Entscheidungen, keine
  // Regel-Aenderung fuer Menschen.
  for (const k of ['_botSlideCd','_botPoundCd','_botFootballCd',
                   '_botBombCd','_botGrabCd','_botChargeCd'])
    me[k] = Math.max(0, (me[k] || 0) - dt);
  // Ausweichen/Rolle/Spot: erst Schild hoch, dann frische
  // Richtung (menschliche Sequenz, kein Instant-Roll).
  if (me._botRoll > 0) {
    me._botRoll -= dt;
    // Kein Press-Wiederholen (Training 2026-12-31 gemessen):
    // wiederholte Schild-Presses blockierten per Input-Gate
    // den naechsten echten Angriffs-Press und kosteten Siege.
    input.shield = true; stop();
    if (me._botRollKind === 'spot') input.down = true;
    else { input.left = me._botRollDir < 0; input.right = me._botRollDir > 0; }
    return input;
  }
  if (me._botShield > 0) {
    me._botShield -= dt;
    input.shield = me._botShield > 0; stop();
    // Grab kontert Schild (Training 2026-12-29): Stufe 10 stand
    // im Schild, Stufe 8 grabbte sie 6x/Match, weil die Flucht
    // unten nur ohne Gegner-Angriff griff. Grab-Anlauf sehen
    // (Reaktionszeit) -> Spot-Dodge (10) / Rolle weg (8+).
    if (input.shield && level >= 8 && foe.attackKind === 'grab' &&
        foe.attackT > 0 && Math.abs(foeDxRaw) < 200 &&
        Math.abs(foeDy) < 90) {
      const grabAge = FIGHT.attacks.grab.time - foe.attackT;
      if (grabAge > profile.reaction) {
        me._botShield = 0;
        me._botRoll = 0.05;
        me._botRollKind = profile.spotDodge ? 'spot' : 'roll';
        me._botRollDir = foeDxRaw > 0 ? -1 : 1;
        if (me._botRollKind === 'spot') input.down = true;
        else { input.left = me._botRollDir < 0;
               input.right = me._botRollDir > 0; }
        me._botT = 0;
        return input;
      }
    }
    // Schild nicht festhalten, bis der Gegner grabbt (Training:
    // Stufe 10 stand 7-9 s/Match im Schild und wurde gegrabbt).
    // Hohe Stufen rollen weg, sobald der Gegner nah ist und
    // nicht mehr angreift; mittlere lassen nur los.
    if (input.shield && level >= 6 && foe.grounded &&
        foe.attackT <= 0 &&
        Math.abs(foeDxRaw) < (level >= 10 ? 235 : level >= 9 ? 210 : 165) &&
        Math.abs(foeDy) < 80) {
      me._botShield = 0;
      if (profile.roll &&
          Math.abs(foeDxRaw) < (level >= 10 ? 215 : level >= 9 ? 190 : 135)) {
        // Schild in der Flucht gehalten lassen (Training
        // 2026-12-31): ohne gehaltenes Schild kam keine Rolle,
        // der Bot lief nur los und wurde gegrabbt.
        me._botRoll = 0.06; me._botRollKind = 'roll';
        me._botRollDir = foeDxRaw > 0 ? -1 : 1;
        input.shield = true;
        input.left = me._botRollDir < 0;
        input.right = me._botRollDir > 0;
      } else input.shield = false;
      me._botT = 0;
      return input;
    }
    if (!input.shield && profile.punish) me._botT = 0; // sofort punishen
    return input;
  }
  if (me.heldBy >= 0) { stop(); return input; }
  // Neues Hoch+Schnell (Leon 22:49): Bots nutzen Boden-
  // Waffenschwung als Anti-Air und Luftwirbel gegen Gegner
  // ueber sich - legitime Inputs, vor dem Routing gelesen.
  if (level >= 6 && !spriteTarget && me.attackCd <= 0 &&
      me.attackT <= 0 && !me.charging && !foe.shielding &&
      foeDy < -48 && foeDy > -220 && Math.abs(foeDx) < 88 &&
      rollT(0.55 + level * 0.045)) {
    if (!faceFoe()) return input;
    input.up = true; input.quick = true; input.quickPressed = true;
    input.attack = true; input.attackPressed = true; stop();
    return input;
  }
  // Portal-Route (Decision): Ist das Ziel weit weg, nimmt der
  // Bot ein Bodenportal, dessen Ausgang deutlich naeher am
  // Ziel liegt - wie ein Spieler, der die Map kennt.
  if (level>=5 && me.grounded && Math.abs(dx)>760 && me.portalCd<=0) {
    const targetX=spriteTarget?(collect?.x??foe.x):foe.x+foe.w/2;
    let best=null;
    for(const pair of (state.portals||portalPairsForMap(state.map,state.portalPairCount)))
      for(const [entrance,exit] of [[pair.a,pair.b],[pair.b,pair.a]]){
        if(entrance.orient!=='floor') continue;
        const inDx=loopDelta(me.x+me.w/2,entrance.x);
        const outDx=Math.abs(loopDelta(exit.x,targetX));
        const total=Math.abs(inDx)+outDx;
        if(Math.abs(inDx)<560 && total<Math.abs(dx)-260 &&
            (!best||total<best.total)) best={inDx,total};
      }
    if(best){
      input.left=best.inDx<-8; input.right=best.inDx>8;
      if(profile.sprint && Math.abs(best.inDx)>180) input.sprint=true;
      return input;
    }
  }
  // Todesloecher (Leon): Bot springt ueber offene Loecher und
  // rettet sich in der Luft per Steuern/Doppelsprung. Niedrige
  // Stufen machen dabei Fehler (menschlich), Stufe 10 nie.
  {
    const holes = (state.deathHoles || deathHolesForMap(state.map, true, state.portalPairCount))
      .filter(h => deathHoleOpen(state, h));
    const cx = me.x + me.w / 2, feet = me.y + me.h;
    for (const h of holes) {
      const dxHole = loopDelta(cx, h.cx);
      const overHole = Math.abs(dxHole) < h.w / 2 + 6;
      if (me.grounded && feet > h.top - 12) {
        const dir = Math.sign(dxHole) || me.face;
        const edgeDist = Math.abs(dxHole) - h.w / 2;
        const wantsAcross = (dir > 0 && input.right) ||
          (dir < 0 && input.left) || Math.abs(dx) > 60;
        if (edgeDist > -10 && edgeDist < 64 + level * 4 &&
            wantsAcross && me.attackT <= 0 && !me.charging) {
          if (me._botHoleKey !== h.tx) {
            me._botHoleKey = h.tx;
            me._botHoleOk = !roll(profile.errorRate * 0.45);
          }
          if (me._botHoleOk) {
            input.jump = true; input.jumpPressed = true;
            input.left = dir < 0; input.right = dir > 0;
            if (profile.sprint) input.sprint = true;
            return input;
          }
        }
      } else if (!me.grounded && overHole && me.vy > 160 &&
          feet > h.top - 190) {
        // Im Fall ueber dem Loch: zur naechsten Kante steuern,
        // Doppelsprung rettet (ab Stufe 5, Fehlerquote sinkt).
        const rimDir = dxHole > 0 ? -1 : 1;
        input.left = rimDir < 0; input.right = rimDir > 0;
        if (profile.doubleJump && me.airJump && feet > h.top - 70 &&
            !roll(profile.errorRate * 0.3)) {
          input.jump = true; input.jumpPressed = true;
        }
        if (me.poundPhase === 'fall' && level >= 6) {
          input.jump = true; input.jumpPressed = true; // Pound-Cancel
        }
        return input;
      }
    }
  }
  // Luft-Verteidigung (online-100): Stufe 10 kassierte
  // Raketen/Ladebaelle in der Luft, weil die Verteidigung
  // nur am Boden griff. Air-Dodge (Schild in der Luft) /
  // Doppelsprung erst, wenn das Projektil nach der
  // Reaktionszeit noch ausweichbar ist (Distanz > Tempo
  // mal Reaktion), sonst ehrlich Treffer.
  {
    const inc = (state.projectiles || []).find(pr =>
      pr.owner === foe.id &&
      Math.sign(pr.vx) === Math.sign(loopDelta(pr.x, me.x)) &&
      Math.abs(loopDelta(pr.x, me.x)) < 300 &&
      Math.abs(pr.y - (me.y + 40)) < 85);
    if (inc && profile.airDefense && !me.grounded &&
        !me.football && !me.poundPhase && me.heldBy < 0 &&
        me.attackT <= 0 && !me.charging &&
        Math.abs(loopDelta(inc.x, me.x)) >
          Math.abs(inc.vx || 620) * profile.reaction &&
        rollT(0.55 + level * 0.045)) {
      if (profile.doubleJump && me.airJump && inc.r > 13) {
        input.jump = true; input.jumpPressed = true;
        input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
      } else {
        input.shield = true; input.shieldPressed = true;
        input.left = foeDxRaw > 0; input.right = foeDxRaw < 0;
      }
      return input;
    }
    // Lande-Disziplin (online-100): Grab-Windup 0,09 s ist
    // kuerzer als die Reaktionszeit 0,10 s - Stufe 10 darf
    // gar nicht erst vor einem stehenden Gegner in Grab-
    // Reichweite landen, sondern steuert weg / landet
    // hinter ihm. Vorhersage statt Reaktion, legitim.
    if (profile.landingDiscipline && !me.grounded &&
        me.vy > 130 && foe.grounded && foe.attackT <= 0 &&
        !me.football && !me.poundPhase && me.heldBy < 0 &&
        foeDy > 30 && foeDy < 260 &&
        Math.abs(foeDxRaw) > 55 && Math.abs(foeDxRaw) < 205 &&
        !(me._botComboChaseT > 0) &&
        !(spriteTarget && mySpriteDist < 150)) {
      input.left = foeDxRaw > 0; input.right = foeDxRaw < 0;
      return input;
    }
  }
  // Ducken halten (siehe unten): kleines Projektil muss erst
  // ganz an der Modellbox vorbei sein, bevor der Bot aufsteht.
  if (me._botDuckT > 0 && me.grounded && me.attackT <= 0 &&
      !me.charging && me.heldBy < 0) {
    me._botDuckT -= dt;
    const stillNear = (state.projectiles || []).some(pr =>
      pr.owner === foe.id && pr.r <= 13 &&
      Math.abs(loopDelta(pr.x, me.x + me.w / 2)) < 95 &&
      Math.abs(pr.y - (me.y + 40)) < 78);
    if (stillNear) { stop(); input.down = true; return input; }
    me._botDuckT = 0;
  }
  // Verteidigung: Angriff/Projektil erst nach Reaktionszeit
  // sehen, Fehlerquote je Stufe (ein Wurf pro Angriff).
  const foeCfg = FIGHT.attacks[foe.attackKind];
  const foeAge = foe.attackT > 0 && foeCfg ? foeCfg.time - foe.attackT : 0;
  const attackKey = `${foe.attackKind}:${Math.round((state.t - foeAge) * 20)}`;
  const foeRange = foe.attackKind === 'slide' ? 320
    : foe.attackKind === 'grab' ? 235
    : ['upwhirl','sidewhirl'].includes(foe.attackKind) ? 185
    : foe.attackKind === 'dash' ? 205 : 165;
  const foeAttackSeen = foe.attackT > 0 && foeCfg &&
    foeAge > profile.reaction && Math.abs(foeDxRaw) < foeRange &&
    Math.abs(foeDy) < 90 &&
    (['slide','grab','upwhirl','sidewhirl','dair'].includes(foe.attackKind) || foe.face === -Math.sign(foeDxRaw));
  const incoming = (state.projectiles || []).find(pr =>
    pr.owner === foe.id &&
    Math.sign(pr.vx) === Math.sign(loopDelta(pr.x, me.x)) &&
    Math.abs(loopDelta(pr.x, me.x)) < 90 + level * 22 &&
    Math.abs(pr.y - (me.y + 40)) < 78);
  // Anti-Grab (Nacht-Training): Grab-Windup sehen -> Spot/
  // Rolle/Sprung, auch ohne Schild. Stufe 7 grabbte Stufe 10
  // sonst staendig aus dem Anlauf heraus.
  if (level >= 8 && me.grounded && me.attackT <= 0 && !me.charging &&
      foe.attackKind === 'grab' && foe.attackT > 0 &&
      foeAge > profile.reaction && Math.abs(foeDxRaw) < 240 &&
      Math.abs(foeDy) < 90) {
    if (profile.spotDodge && Math.abs(foeDxRaw) < 212) {
      me._botRoll = 0.05; me._botRollKind = 'spot';
      input.shield = true; input.shieldPressed = true; stop();
    } else if (Math.abs(foeDxRaw) < 150) {
      input.jump = true; input.jumpPressed = true;
      input.left = foeDxRaw > 0; input.right = foeDxRaw < 0;
    } else {
      input.left = foeDxRaw > 0; input.right = foeDxRaw < 0;
    }
    return input;
  }
  // Luft-Anflug-Abbruch Stufe 8+ (Nacht-Training): nicht in
  // Grab-Reichweite eines bereiten Bodengegners fliegen.
  if (level >= 8 && !me.grounded && me.attackT <= 0 && !me.charging &&
      !me.football &&
      foe.grounded && foe.attackT <= 0 && !foe.shielding &&
      foe.landingLag <= 0 && foe.shieldBreakT <= 0 &&
      (foe.recoveryT || 0) <= 0 &&
      Math.abs(foeDxRaw) < 205 && foeDy > -130 && foeDy < 90 &&
      !spriteTarget) {
    input.left = foeDxRaw > 0; input.right = foeDxRaw < 0;
    if (foeDy > 35 && me.jumpedAir && !me.fastFalling &&
        fastfallReady(me)) input.down = true;
    return input;
  }
  if (profile.shield && me.grounded && me.attackT <= 0 && !me.charging &&
      me.shieldBreakT <= 0 && (foeAttackSeen || incoming)) {
    if (me._botDefKey !== attackKey + (incoming ? ':p' : '')) {
      me._botDefKey = attackKey + (incoming ? ':p' : '');
      me._botDefOk = roll(profile.shieldUse);
    }
    if (me._botDefOk) {
      // Ducken unter Rakete/kleinem Ball statt Schild (Stufe 8+).
      // Ducken HALTEN, bis das Projektil ganz vorbei ist
      // (Training 2026-12-31): Die Erkennung endete an der
      // Koerpermitte, der Bot stand in der noch ueberlappenden
      // Rakete auf und kassierte 540-686 Schaden/16 Matches.
      if (incoming && level >= 8 && me.grounded &&
          incoming.r <= 13 && incoming.y < me.y + 42) {
        me._botDuckT = 0.30;
        stop(); input.down = true; return input;
      }
      // Grosser Lade-Ball: drueberspringen statt Schild fressen
      // (Stufe 9+, Training gegen Stufe 8).
      if (incoming && level >= 9 && incoming.kind === 'charge' &&
          incoming.r > 20 &&
          Math.abs(loopDelta(incoming.x, me.x)) < 340) {
        input.jump = true; input.jumpPressed = true;
        input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
        return input;
      }
      // Grab kontert Schild: ab Stufe 8 Spot-Dodge, ab Stufe 6
      // Rolle weg, darunter Schild (und wird gegrabbt).
      if (profile.spotDodge && foe.attackKind === 'grab') {
        me._botRoll = 0.05; me._botRollKind = 'spot';
        input.shield = true; input.shieldPressed = true; stop();
        return input;
      }
      // Stufe 9/10 rollt statt Schild, wenn der Bodengegner
      // in Grab-Reichweite steht (Training 2026-12-31: Schild
      // wurde staendig gegrabbt, 1400+ Schaden/16 Matches).
      if (level >= 6 && (me.shieldHp < 34 || foe.attackKind === 'grab' ||
          (level >= 10 && foe.grounded && !incoming &&
           Math.abs(foeDxRaw) < 205 &&
           !['slide','dash'].includes(foe.attackKind)))) {
        me._botRoll = 0.05; me._botRollKind = 'roll';
        me._botRollDir = foeDxRaw > 0 ? -1 : 1;
        input.shield = true; input.shieldPressed = true; stop();
        return input;
      }
      me._botShield = level >= 7 && foe.attackT > 0
        ? Math.max(0.16, Math.min(0.48, foe.attackT + 0.02))
        : 0.58 - level * 0.03;
      input.shield = true; input.shieldPressed = true; stop();
      return input;
    }
  }
  // Ladung: Toggle wie Mensch. Hoehere Stufen laden laenger,
  // speichern bei Gefahr per Schild und setzen fort.
  if (me._botCharge > 0 || me.charging) {
    if (!me.charging) me._botCharge = 0;
    else {
      me._botCharge -= dt; stop();
      const foeClose = Math.abs(foeDxRaw) < 118 && Math.abs(foeDy) < 90;
      const wrongWay = Math.sign(foeDxRaw) && Math.sign(foeDxRaw) !== me.face;
      if (profile.storeCharge && (foeClose ||
          (wrongWay && Math.abs(foeDxRaw) < 260)) &&
          me._botCharge > 0.15) {
        input.shield = true; input.shieldPressed = true; // speichert
        me._botCharge = 0;
        return input;
      }
      if (me._botCharge <= 0 && (foe.shielding && level >= 7 ||
          // online-136 Deadlock: wrongWay Stufe>=8 speichert
          // statt ewig zu laden (228s-Stillstand im Audit)
          (wrongWay && level >= 8) || me._botCharge < -0.25)) {
        input.shield = true; input.shieldPressed = true; // speichern
        me._botCharge = 0;
      } else if (me._botCharge <= 0 && !wrongWay) {
        input.special = true; input.specialPressed = true;
      } else if (me._botCharge <= 0 && wrongWay && level < 8) {
        input.special = true; input.specialPressed = true; // Fehler
      }
      return input;
    }
  }
  if (me.poundPhase && (targetY < me.y - 120 || me._botPoundFly)) {
    me._botPoundFly = false;
    me._botPoundFlyCd = level >= 10 ? 2.4 : 3.0;
    input.jump = true; input.jumpPressed = true; stop();
    return input;
  }
  // Anti-Stuck VOR Waypoints (Audit 2026-12-31): Waypoint-
  // Return hungerte Sampling aus und streckte den Detour
  // ueber Sekunden gegen die Waypoint-Richtung (Wueste:
  // links/rechts-Flackern, vx nie aufgebaut, 13-59 s fest).
  // Detour laeuft jetzt am Stueck und bricht die Schleife.
  // Anti-Stuck (Training 2026-12-29, sauberer Ansatz): Das
  // Sampling steht VOR Leiter-/Plattform-Routing, weil deren
  // fruehe Returns das alte Sampling unerreichbar machten und
  // Stufe 10 ewig an einer Wand / auf einer Leiterkante stand
  // (Untergrund, Weihnachtsmarkt: kein Kontakt in 45 s).
  // Nur echter Stillstand zaehlt: Ziel weit weg (horizontal
  // oder vertikal), kaum Fortschritt in 0,5 s, keine Aktion.
  me._botDetourCd = Math.max(0, (me._botDetourCd || 0) - dt);
  me._botSampleT = (me._botSampleT || 0) + dt;
  if (me._botSampleX == null) {
    // Erstes Sampling nur initialisieren (Audit 2026-12-31):
    // moved waere sonst 0 und Stufe 10 (Schwelle 0,3) loeste
    // nach 0,5 s einen False-Detour aus, obwohl er laeuft.
    me._botSampleX = me.x; me._botSampleY = me.y;
    me._botSampleT = 0;
  }
  me._botPathLen = (me._botPathLen || 0) +
    Math.abs(loopDelta(me._botPrevX ?? me.x, me.x)) +
    Math.abs(me.y - (me._botPrevY ?? me.y));
  me._botPrevX = me.x; me._botPrevY = me.y;
  if (me._botSampleT >= 0.5) {
    const netX = Math.abs(loopDelta(me._botSampleX ?? me.x, me.x));
    const netY = Math.abs(me.y - (me._botSampleY ?? me.y));
    const moved = Math.hypot(netX, netY);
    // Oszillation: viel Weg, kaum Netto-Fortschritt (online-130)
    const oscillating = me._botPathLen > 90 && moved < 30;
    const targetFar = Math.abs(dx) > 90 || Math.abs(targetY - me.y) > 170 ||
      (spriteTarget && mySpriteDist > 65);
    // Pipe/Wand zwischen den Bots (naechste Runde online-136,
    // Castle Seed 11): beide schlugen 3,3 s durch eine Pipe
    // aufeinander ein, Stillstand zaehlte nie, weil das
    // Sampling attackT>0 ausnahm - Detour kam nie. Steht ein
    // solider Block zwischen mir und Gegner, zaehlt der
    // Stillstand auch im Angriff (Block-Brechen bleibt ueber
    // bbActive geschuetzt, normaler Nahkampf ohne Block
    // unveraendert).
    const foeDir = Math.sign(foeDxRaw);
    let wallBetween = false;
    if (foeDir && Math.abs(foeDxRaw) < 190 && Math.abs(foeDy) < 90) {
      const tx0 = Math.floor((me.x + me.w / 2) / UNIT);
      const tx1 = Math.floor((foe.x + foe.w / 2) / UNIT);
      for (let tx = tx0 + foeDir, steps = 0;
           tx !== tx1 && steps < 4 && !wallBetween;
           tx += foeDir, steps++)
        for (const ty of [Math.floor((me.y + 24) / UNIT),
             Math.floor((me.y + me.h - 24) / UNIT)]) {
          const b = blockAt(tx, ty);
          if (b && b.solid && !b.oneWay) wallBetween = true;
        }
    }
    if ((targetFar || wallBetween) &&
        (me.attackT <= 0 || wallBetween) &&
        !me.charging &&
        !me.climbing && !me.holding && !me.shielding &&
        me.heldBy < 0 && (moved < 30 || oscillating))
      me._botStuckT = (me._botStuckT || 0) + 0.5;
    else me._botStuckT = 0;
    me._botSampleT = 0; me._botSampleX = me.x; me._botSampleY = me.y; me._botPathLen = 0;
  }
  // Nicht gegen Block-Break-Zweig arbeiten: steht ein
  // brechbarer Block in Zielrichtung und kein Gegner nah,
  // bricht der Bot ihn unten statt Detour-Oszillation.
  const bbDir = Math.sign(dx) || me.face;
  const bbTx = Math.floor((me.x + me.w / 2 +
    bbDir * (me.w / 2 + 26)) / UNIT);
  const bbSide = profile.blockBreak && me.grounded &&
      Math.abs(dx) > 70 && Math.abs(foeDxRaw) > 150
    ? (blockAt(bbTx, Math.floor((me.y + 26) / UNIT)) ||
       blockAt(bbTx, Math.floor((me.y + me.h - 14) / UNIT)))
    : null;
  const bbActive = !!(bbSide && isBreakableBlock(bbSide) &&
    !bbSide.deathCover);
  // Kein Detour beim Leiter-Greifen (Audit 2026-12-31):
  // Stillstand in Grab-Reichweite ist Absicht, der Detour
  // sprang sonst vom Leiterfuss weg statt zu klettern.
  const grabLadder = ladderNear(state, me, 'grab');
  // Nur kurz blockieren: Leiter-Routing ist bei StuckT>0
  // aus, ohne Detour nach 1,5 s Deadlock am Leiterfuss
  // (Eiswelt: 34 s Stillstand, Audit 2026-12-31).
  const nearLadderGrab = !!grabLadder &&
    Math.abs(me.y + me.h - grabLadder.bottom * UNIT) < 90 &&
    (me._botStuckT || 0) < 1.5;
  // Stufe 10 Detour-Disziplin (gemessen 2026-12-31, 45 s,
  // Map-Rotation): alter Detour lief 152 s/16 Matches (21 %
  // der Zeit, 1,25 s je Ausloesung) und kostete Sprite-
  // Rennen. Schwelle bleibt (spaeteres Ausloesen liess den
  // Bot am Todesloch/Naht haengen, death-holes-Test), aber
  // Dauer Stufe 10 nur 0,95 s: Seeds 1-16 vs5/7/8/9 von
  // 24-21-19 (Sprites 68:64) auf 29-18-17 (81:56), frische
  // Seeds 17-32: 27-22-15. 0,55/0,80 s waren schlechter
  // bzw. brachen death-holes. Legitime Inputs, Press-Gate
  // (min. 0,10 s) unveraendert, ehrlich nicht unbesiegbar.
  if (me._botStuckT > 1.6 - level * 0.13 &&
      !(me._botDetourT > 0) && me._botDetourCd <= 0 &&
      !bbActive && !nearLadderGrab) {
    me._botDetourFlip = -(me._botDetourFlip || 1);
    let dir = Math.sign(dx) || me._botDetourFlip;
    if (me.grounded && probeWall(me) === dir) dir = -dir;
    // Detour-Eskalation (online-136): Retriggert der Detour
    // zum 4. Mal binnen 7 s am selben Ort (<160 px), ist die
    // Richtung nachweislich eine Sackgasse (Mushrooms
    // Seed 319: Bot hing 26-45 s an Tile 55,26, Detour alle
    // 2 s in dieselbe Richtung, Sprite nie erreicht). Stufe
    // >=8 geht dann die andere Richtung um die Loop-Map und
    // laeuft laenger (1,4 s), statt die Schleife zu wiederholen.
    // A/B ehrlich: Eskalation ab 2./3. Trigger war aggregiert
    // schlechter, ab 4. Trigger Seeds 201-232 vs5 17-10-5
    // (Basis 16-9-7), vs9 14-13-5 (Basis 15-11-6), Seeds
    // 101-116 praktisch Basis - Hang-Versicherung, kein
    // Staerke-Beweis, Bot10 weiter nicht unbesiegbar.
    const chainNear = (state.t || 0) - (me._botDetourChainT ?? -99) < 7 &&
      Math.hypot(loopDelta(me._botDetourChainX ?? me.x, me.x),
        me.y - (me._botDetourChainY ?? me.y)) < 160;
    me._botDetourChain = chainNear ? (me._botDetourChain || 0) + 1 : 0;
    if (!chainNear) {
      me._botDetourChainX = me.x; me._botDetourChainY = me.y;
    }
    me._botDetourChainT = state.t || 0;
    const escalate = level >= 8 && me._botDetourChain >= 3;
    if (escalate) dir = -dir;
    me._botDetourT = escalate ? 1.4
      : level >= 10 ? 0.95 : 0.55 + level * 0.07; me._botDetourDir = dir;
    me._botDetourCd = 1.6; me._botStuckT = 0;
    if (me.grounded) { input.jump = true; input.jumpPressed = true; }
  }
  if (me._botDetourT > 0) {
    me._botDetourT -= dt;
    // In der Luft an der Wand: wegsteuern statt ewig dagegen
    // zu haengen (Training: Stufe 5 fror so an einer Wand ein).
    if (!me.grounded && probeWall(me) === me._botDetourDir)
      me._botDetourDir = -me._botDetourDir;
    input.left = me._botDetourDir < 0; input.right = me._botDetourDir > 0;
    input.up = false; input.down = false;
    if (me.grounded && probeWall(me) === me._botDetourDir) {
      input.jump = true; input.jumpPressed = true;
    }
    return input;
  }
  // Vertikal-Waypoints (online-130): Ziel deutlich hoeher/
  // tiefer UND eine Plattform dazwischen -> Plattformkante
  // oder Leiter ansteuern, statt gegen Decke/Wand zu laufen
  // oder unter der Plattform zu springen. Nur Zielrouting
  // mit legitimen Inputs (Richtung/Sprung/Leiter-Taste);
  // Press-Abstand >= Input-Intervall (min. 0,10 s) erzwingt
  // weiter das Gate in botInput, Menschen-Mechanik unveraendert.
  me._botWaypoint = null;
  const wpTargetFeet = targetY + (spriteTarget ? 24 : me.h);
  const wpDyFeet = wpTargetFeet - (me.y + me.h);
  if (level >= 2 && Math.abs(wpDyFeet) > 100 &&
      me.attackT <= 0 && !me.charging && !me.holding &&
      me.heldBy < 0 && !me.shielding && !me.climbing &&
      !me.football && !me.poundPhase &&
      !(spriteTarget && mySpriteDist < 200) &&
      (spriteTarget || Math.abs(foeDxRaw) > 260 ||
       !((foe.recoveryT || 0) > 0.04 || foe.landingLag > 0.04 ||
         foe.shieldBreakT > 0))) {
    const wantUp = wpDyFeet < 0;
    const meCx = me.x + me.w / 2, feet = me.y + me.h;
    const cxTx = Math.floor(meCx / UNIT);
    const mapWidth = activeMap.width || 40;
    const solidTile = (tx, ty, oneWayOk = false) => {
      const b = blockAt(tx, ty);
      return !!b && b.solid && (oneWayOk || !b.oneWay);
    };
    // Kanten der zusammenhaengenden Plattform-Zeile um tx:
    // Waypoint jeweils knapp ausserhalb der Kante, damit der
    // Bot dort frei springen (hoch) bzw. fallen (runter) kann.
    const runEdges = (tx, ty, oneWayOk = false) => {
      if (!solidTile(tx, ty, oneWayOk)) return [];
      let L = tx, R = tx;
      while (R - L + 1 < mapWidth && solidTile(L - 1, ty, oneWayOk)) L--;
      while (R - L + 1 < mapWidth && solidTile(R + 1, ty, oneWayOk)) R++;
      if (R - L + 1 >= mapWidth) return []; // keine Kante (Loop)
      return [{ x: L * UNIT - 34, side: -1 },
              { x: (R + 1) * UNIT + 34, side: 1 }];
    };
    const candidates = [];
    const addCandidate = (kind, wpX, side = 0, bonus = 0,
        cap = 320 + level * 75) => {
      const wpDx = loopDelta(meCx, wpX);
      // Fernziel statt Verwerfen (online-130): einzige Kante
      // jenseits der Kappe bleibt erreichbar, nur schlechter.
      const farPenalty = Math.abs(wpDx) > cap ?
        (Math.abs(wpDx) - cap) * 2 : 0;
      const onward = Math.abs(loopDelta(wpX, meCx + dx));
      candidates.push({ kind, wpDx, side,
        score: Math.abs(wpDx) + farPenalty +
          onward * (level >= 7 ? 0.35 : 0.12) + bonus });
    };
    const bodyCols = [Math.floor(me.x / UNIT),
      Math.floor((me.x + me.w - 1) / UNIT)];
    if (me.grounded) {
      // Nur bei echter Plattform dazwischen routen (sonst
      // Kampf/Lasso/Sprung wie bisher, Leiter-Routing unten
      // bleibt fuer den freien Weg zustaendig).
      let blocked = false;
      if (wantUp) {
        // Solide Plattform ueber dem Kopf zwischen Bot und
        // Ziel (One-Way zaehlt nicht: da springt man durch).
        const headTy = Math.floor(me.y / UNIT);
        const targetTy = Math.floor(wpTargetFeet / UNIT);
        for (let ty = headTy - 1;
             ty >= Math.max(targetTy, headTy - 8); ty--) {
          const tx = bodyCols.find(c => solidTile(c, ty));
          if (tx === undefined) continue;
          blocked = true;
          for (const e of runEdges(tx, ty))
            addCandidate('edge', e.x, e.side);
          break; // naechste Decke ueber dem Kopf entscheidet
        }
      } else {
        // Solider Boden unter den Fuessen, Ziel darunter:
        // Kante des Bodens ansteuern (One-Way macht unten
        // das Durchfallen, hier nur echte Decke).
        const feetTy = Math.floor((feet + 2) / UNIT);
        const tx = bodyCols.find(c => solidTile(c, feetTy));
        if (tx !== undefined) {
          blocked = true;
          for (const e of runEdges(tx, feetTy, true)) {
            // Hinter der Kante muss es landen geben, sonst
            // ist es ein Todesloch statt einer Route.
            const eTx = Math.floor(e.x / UNIT);
            let landingTop = null;
            for (let ty = feetTy;
                 ty <= Math.min(MAP.length - 1, feetTy + 12); ty++) {
              if (solidTile(eTx, ty, true)) {
                landingTop = ty * UNIT; break;
              }
            }
            if (landingTop === null) continue;
            addCandidate('edge', e.x, e.side,
              landingTop > wpTargetFeet + 120 ? 220 : 0);
          }
        }
      }
      // Leiter als Waypoint-Alternative zur Kante, wenn von
      // hier greifbar (gleiche Greifbarkeit wie Leiter-
      // Routing unten) und die Plattform wirklich dazwischen
      // liegt - z. B. Decke ohne Kante (volle Breite).
      if (blocked) {
        for (const lad of laddersOf(state)) {
          const usable = wantUp
            ? feet <= lad.bottom * UNIT + 10 &&
              feet > lad.bottom * UNIT - 78 &&
              lad.top * UNIT < feet - 40
            : Math.abs(feet - lad.top * UNIT) < 60 &&
              lad.bottom * UNIT > feet;
          if (usable)
            addCandidate('ladder', lad.x * UNIT + UNIT / 2, 0, -40);
        }
      }
    } else if (spriteTarget || Math.abs(foeDxRaw) > 170) {
      // In der Luft nur steuern (kein Press): steigend nicht
      // in die Decke, fallend nicht auf der Plattform ueber
      // dem Ziel landen, sondern zur Kante driften.
      if (wantUp && me.vy < -40) {
        const headTy = Math.floor(me.y / UNIT);
        for (let ty = headTy - 1; ty >= headTy - 2; ty--) {
          const tx = bodyCols.find(c => solidTile(c, ty));
          if (tx === undefined) continue;
          for (const e of runEdges(tx, ty))
            addCandidate('edge', e.x, e.side, 0, 1400);
          break;
        }
      } else if (!wantUp && me.vy > -60) {
        const feetTy = Math.floor((feet + 2) / UNIT);
        for (let ty = feetTy; ty <= feetTy + 3; ty++) {
          const tx = bodyCols.find(c => solidTile(c, ty));
          if (tx === undefined) continue;
          for (const e of runEdges(tx, ty, true))
            addCandidate('edge', e.x, e.side, 0, 1400);
          break;
        }
      }
    }
    if (candidates.length) {
      candidates.sort((a, b) => a.score - b.score ||
        (a.kind === 'ladder' ? -1 : 1) - (b.kind === 'ladder' ? -1 : 1) ||
        Math.abs(a.wpDx) - Math.abs(b.wpDx) || a.wpDx - b.wpDx);
      const wp = candidates[0];
      me._botWaypoint = { kind: wp.kind,
        dx: Math.round(wp.wpDx), wantUp };
      if (!me.grounded) {
        const dir = Math.abs(wp.wpDx) > 20
          ? Math.sign(wp.wpDx) : (Math.sign(dx) || wp.side || me.face);
        input.left = dir < 0; input.right = dir > 0;
        return input;
      }
      if (wp.kind === 'ladder') {
        // Capture-Zone 40 (Grab-Range 42) statt 26 und
        // Sprint-Bremse (Audit 2026-12-31): mit Sprint
        // (475 px/s) schoss der Bot an der Leiter vorbei
        // und oszillierte, statt zu greifen.
        if (Math.abs(wp.wpDx) > 40) {
          input.left = wp.wpDx < 0; input.right = wp.wpDx > 0;
          if (me.sprinting && Math.abs(wp.wpDx) < 300) {
            input.sprint = true; input.sprintPressed = true;
          } else if (profile.sprint &&
              Math.abs(wp.wpDx) > 700 && !me.sprinting) {
            input.sprint = true; input.sprintPressed = true;
          }
        } else {
          stop();
          if (wantUp) input.up = true; else input.down = true;
          me._botLadderPressCd =
            Math.max(0, (me._botLadderPressCd || 0) - dt);
          if (me._botLadderPressCd <= 0) {
            input.ladder = true; input.ladderPressed = true;
            me._botLadderPressCd = 0.5;
          }
        }
        return input;
      }
      // Plattformkante: hinlaufen, an der Kante hoch zum Ziel
      // springen bzw. ueber die Kante weiterlaufen und fallen.
      // Schwelle 10 statt 22 (Audit 2026-12-31): bei 22 stand
      // der Koerper (w=36, Kantenpunkt 34 ausserhalb) noch
      // unter Decke/Item-Box, der Sprung bonkte sofort und
      // die Richtungswechsel an der Schwelle liessen vx nie
      // aufbauen (Bot hing 28-59 s, Festung/Wueste/Strand).
      if (Math.abs(wp.wpDx) > 10) {
        input.left = wp.wpDx < 0; input.right = wp.wpDx > 0;
        if (profile.sprint && Math.abs(wp.wpDx) > 430 &&
            !me.sprinting) {
          input.sprint = true; input.sprintPressed = true;
        }
      } else if (wantUp) {
        // Nach aussen springen (Audit 2026-12-31): Richtung
        // Ziel steuerte zurueck unter die Decke, Sprung bonkte
        // an der Kante. Aussen ist frei, Luft-Steuerung oben
        // driftet danach ueber die Plattform zum Ziel.
        // Press jeden Frame anbieten, das Input-Gate in
        // botInput erzwingt den legitimen Press-Abstand.
        const dir = wp.side || Math.sign(dx) || me.face;
        input.left = dir < 0; input.right = dir > 0;
        input.jump = true; input.jumpPressed = true;
        me._botWaypointJumpT = state.t || 0;
      } else {
        input.left = wp.side < 0; input.right = wp.side > 0;
      }
      return input;
    }
  }
  // Block im Weg (Leon 20:30): Bot schlaegt ihn mit 2
  // Angriffen kaputt, statt davor festzuhaengen - nur wenn
  // das Ziel wirklich dahinter liegt und kein Gegner nah ist.
  // Frueh geprueft (online-115): Detour/Wand-Sprung/Rakete
  // ueberstimmten den Zweig sonst komplett (Bot oszillierte
  // vor der Wand, statt zu brechen oder zu klettern).
  if (profile.blockBreak && me.grounded && me.attackCd <= 0 &&
      me.attackT <= 0 && !me.charging && me.heldBy < 0 &&
      Math.abs(dx) > 70 &&
      Math.abs(foeDxRaw) > 150) {
    const dirB = Math.sign(dx) || me.face;
    const bTx = Math.floor((me.x + me.w / 2 + dirB * (me.w / 2 + 26)) / UNIT);
    const side = blockAt(bTx, Math.floor((me.y + 26) / UNIT)) ||
      blockAt(bTx, Math.floor((me.y + me.h - 14) / UNIT));
    if (side && isBreakableBlock(side) && !side.deathCover) {
      input.left = dirB < 0; input.right = dirB > 0;
      input.quick = true; input.quickPressed = true;
      input.attack = true; input.attackPressed = true;
      return input;
    }
  }
  // Plattform-Durchfallen (Stufe 3+ sicher, darunter selten)
  if (me.grounded && targetY > me.y + 150 && !(me.chargeT > 0) &&
      level >= 3) {
    const feetTy = Math.floor((me.y + me.h + 2) / UNIT);
    const cxTx = Math.floor((me.x + me.w / 2) / UNIT);
    const onPlatform = [cxTx - 1, cxTx, cxTx + 1]
      .map(tx => blockAt(tx, feetTy)).some(b => b && b.oneWay);
    if (onPlatform) {
      stop();
      // Leiter darunter blockiert Durchfallen (Mechanik):
      // dann Leiter-Taste und runterklettern statt ewig
      // down halten (Audit 2026-12-31, Bot stand 4 s+).
      if (ladderNear(state, me, 'down')) {
        input.down = true;
        me._botLadderPressCd =
          Math.max(0, (me._botLadderPressCd || 0) - dt);
        if (me._botLadderPressCd <= 0) {
          input.ladder = true; input.ladderPressed = true;
          me._botLadderPressCd = 0.5;
        }
        return input;
      }
      // Durchfallen braucht frisches Runter (freshDown):
      // pulsieren statt halten, sonst nie wieder frisch,
      // wenn der erste Frame z. B. in Recovery fiel.
      me._botDropPulseT = ((me._botDropPulseT || 0) + dt) % 0.3;
      input.down = me._botDropPulseT < 0.15;
      return input;
    }
  }
  // Wand direkt voraus: erst hochspringen, sonst blockiert
  // Leiter-Routing das Anti-Stuck (Portal-Wand-Fall).
  if (me.grounded && me.attackT <= 0 && !me.charging &&
      Math.abs(dx) > 80 && probeWall(me) === Math.sign(dx) &&
      rollT(0.25 + level * 0.075)) {
    input.jump = true; input.jumpPressed = true;
    return input;
  }
  // Leitern als Wegplanung (Training): Kette von Ebene zu
  // Ebene, auch wenn die Sprite weit weg ist. Hohe Stufen
  // waehlen die Leiter, die insgesamt (hin + weiter zum Ziel)
  // am kuerzesten ist; niedrige nur bei deutlichem
  // Hoehenunterschied und naher Leiter.
  if (me.grounded && Math.abs(targetY - me.y) > 260 - level * 22 &&
      (spriteTarget || Math.abs(foeDxRaw) > 260 || Math.abs(foeDxRaw) < 70) &&
      !(me.chargeT > 0) && !(me._botStuckT > 0)) {
    const wantUp = targetY < me.y;
    let best = null, bestDx = Infinity, bestScore = Infinity;
    for (const lad of laddersOf(state)) {
      const lx = lad.x * UNIT + UNIT / 2;
      const d = loopDelta(me.x + me.w / 2, lx);
      const feet = me.y + me.h;
      // Greifbar nur wie ladderNear: Fuesse auf Hoehe des
      // Leiter-Endes, nicht eine Ebene darunter (Training:
      // Bot stand sonst ewig unter einer Leiter und drueckte hoch).
      const usable = wantUp
        ? feet <= lad.bottom * UNIT + 10 &&
          feet > lad.bottom * UNIT - 78 &&
          lad.top * UNIT < feet - 40
        : Math.abs(feet - lad.top * UNIT) < 60 && lad.bottom * UNIT > feet;
      if (!usable) continue;
      const onward = Math.abs(loopDelta(lx, me.x + me.w / 2 + dx));
      const score = Math.abs(d) + onward * (level >= 7 ? 0.35 : 0.1);
      if (score < bestScore) { best = lad; bestDx = d; bestScore = score; }
    }
    if (best && Math.abs(bestDx) < 240 + level * 78) {
      if (Math.abs(bestDx) > 40) {
        input.left = bestDx < 0; input.right = bestDx > 0;
        if (me.sprinting && Math.abs(bestDx) < 300)
          { input.sprint = true; input.sprintPressed = true; }
        else if (profile.sprint && Math.abs(bestDx) > 700 &&
            !me.sprinting)
          { input.sprint = true; input.sprintPressed = true; }
      } else { // Leiter-Taste wie ein Mensch (Leon), kein Auto-Grab
        stop();
        if (wantUp) input.up = true; else input.down = true;
        me._botLadderPressCd = Math.max(0, (me._botLadderPressCd || 0) - dt);
        if (me._botLadderPressCd <= 0) {
          input.ladder = true; input.ladderPressed = true;
          me._botLadderPressCd = 0.5;
        }
      }
      return input;
    }
    // Keine Leiter in Reichweite: Plattform-Sprung Richtung
    // Ziel (Ebenen sind 3 Reihen = Sprunghoehe), hohe Stufen
    // sicher, niedrige zoegerlich.
    if (wantUp && level >= 4 && me.attackT <= 0 && !me.charging &&
        headClear() && rollT(0.30 + level * 0.07)) {
      input.jump = true; input.jumpPressed = true;
      if (Math.abs(dx) > 40) {
        input.left = dx < 0; input.right = dx > 0;
      }
      return input;
    }
  }
  // Sprite-Lasso (Leon): Bot greift die Sprite aus doppelter
  // Distanz, wenn er sie will und kein Gegner normal nah ist.
  if (profile.grab && spriteTarget && collect &&
      !me.holding && !me.lassoPulling && me.heldBy < 0 &&
      me.attackCd <= 0 && me.attackT <= 0 &&
      (me._botGrabCd || 0) <= 0 && level >= 3) {
    const kind = me.grounded ? 'stand' : 'air';
    const faceSave = me.face;
    if (Math.sign(spriteDx)) me.face = Math.sign(spriteDx);
    const target = opponentInGrabReach(state, me, kind)
      ? null : findSpriteLassoTarget(state, me, kind);
    me.face = faceSave;
    if (target && rollT(0.45 + level * 0.05)) {
      input.left = spriteDx < 0; input.right = spriteDx > 0;
      input.grab = true; input.grabPressed = true;
      me._botGrabCd = 1.55 - level * 0.07;
      return input;
    }
  }
  // Gegner-Lasso (Leon 30.12.): Bot greift Mini-Gegner aus
  // doppelter Distanz, wenn kein Spieler-Gegner normal nah
  // ist und keine Sprite wichtiger ist (legitimer Input).
  if (profile.grab && !spriteTarget && !me.holding &&
      !me.lassoPulling && me.heldBy < 0 && level >= 3 &&
      me.attackCd <= 0 && me.attackT <= 0 &&
      (me._botGrabCd || 0) <= 0 && (state.enemies || []).length) {
    const kind = me.grounded ? 'stand' : 'air';
    const target = opponentInGrabReach(state, me, kind)
      ? null : findEnemyLassoTarget(state, me, kind);
    if (target && rollT(0.4 + level * 0.05)) {
      stop();
      input.grab = true; input.grabPressed = true;
      me._botGrabCd = 1.55 - level * 0.07;
      return input;
    }
  }
  // Grab kontert Schild (Stufe 4+), Reichweite/Aim je Stufe.
  // Hohe Stufen grabben aus dem Lauf (Dash-Grab-Reichweite),
  // statt vor dem Schild stehen zu bleiben und zu schlagen.
  if (profile.grab && me.grounded && foe.shielding &&
      Math.abs(foeDx) < (level >= 8 ? 148 : 120 + level * 10) && Math.abs(foeDy) < 70 &&
      me.attackCd <= 0 && me.attackT <= 0 && me._botGrabCd <= 0 &&
      rollT(0.16 + 0.84 * profile.punishUse)) {
    if (!faceFoe()) return input;
    input.grab = true; input.grabPressed = true;
    me._botGrabCd = 1.75 - level * 0.09;
    if (level >= 8 && Math.abs(foeDx) > 35) {
      input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
    } else stop();
    return input;
  }
  // Luft-Grab (Leon 21:32): Bot wirft die Peitsche in der
  // Luft legitim aus, wenn der Gegner auf gleicher Hoehe in
  // Reichweite ist (keine unmoeglichen Inputs).
  if (profile.grab && !me.grounded && !me.football && !me.poundPhase &&
      Math.abs(foeDx) > 50 && Math.abs(foeDx) < 150 &&
      Math.abs(foeDy) < 70 && me.attackCd <= 0 && me.attackT <= 0 &&
      me._botGrabCd <= 0 &&
      (foe.shielding || foe.shieldBreakT > 0 || foe.landingLag > 0) &&
      rollT(0.14 + 0.86 * profile.punishUse)) {
    input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
    input.grab = true; input.grabPressed = true;
    me._botGrabCd = 1.55 - level * 0.07;
    return input;
  }
  // Gegner (NPC) ausweichen / slide-angreifen.
  const enemyNear = (state.enemies || []).find(e => e.state !== 'dead' &&
    Math.abs(loopDelta(me.x + me.w / 2, e.x + e.w / 2)) < 48 + level * 11 &&
    Math.abs((e.y + e.h) - (me.y + me.h)) < 95);
  if (me.grounded && enemyNear && rollT(0.15 + level * 0.085)) {
    input.jump = true; input.jumpPressed = true;
  }
  // Gegner machen 30 % (Leon): hohe Stufen fallen nicht seitlich
  // in sie hinein und raeumen sie weg, wenn der Gegner weit ist.
  if (level >= 8 && enemyNear && !me.grounded && me.vy > 60 &&
      !me.poundPhase && Math.abs(foeDxRaw) > 200) {
    const eDx = loopDelta(me.x + me.w / 2, enemyNear.x + enemyNear.w / 2);
    if (Math.abs(eDx) < 70) {
      input.left = eDx > 0; input.right = eDx < 0;
      return input;
    }
  }
  // Stampfattacke eigener Knopf (Leon): nur gezielt ueber dem
  // Gegner, mit Bot-Cooldown (Training: kein Pound-Spam mehr).
  if (profile.pound && !me.grounded && !me.poundUsed && !me.poundPhase &&
      me.attackT <= 0 && !me.charging && !spriteTarget &&
      me._botPoundCd <= 0 && me.vy > -160 &&
      Math.abs(foeDx) < 42 && foe.grounded && foeDy > 105 && foeDy < 310 &&
      rollT(0.35 + level * 0.065)) {
    input.pound = true; input.poundPressed = true; stop();
    me._botPoundCd = 3.4 - level * 0.14;
    return input;
  }
  // Pound-Cancel-Fliegen als Recovery/Route (Stufe 8+).
  me._botPoundFlyCd = Math.max(0, (me._botPoundFlyCd || 0) - dt);
  const headroom = (() => {
    const tx = Math.floor((me.x + me.w / 2) / UNIT);
    for (let ty = Math.floor(me.y / UNIT) - 1;
         ty >= Math.floor(me.y / UNIT) - 4; ty--) {
      const b = blockAt(tx, ty);
      if (b && b.solid && !b.oneWay) return false;
    }
    return true;
  })();
  if (profile.poundFly && !me.grounded && !me.poundUsed &&
      !me.poundPhase && me.vy > 120 &&
      targetY < me.y - 320 && spriteTarget &&
      me.attackT <= 0 && !me.charging && headroom &&
      me._botPoundFlyCd <= 0) {
    me._botPoundFly = true;
    input.pound = true; input.poundPressed = true; stop();
    return input;
  }
  // Wall-Jump / Triple / Doppelsprung (Movement-Techniken).
  if (profile.wallJump && me.wallSliding && rollT(0.45 + level * 0.055) &&
      (targetY < me.y - 40 || Math.abs(foeDxRaw) < 220 ||
       // online-100: Ziel hinter der Wand (Sprite/Gegner) -
       // Wand hochklettern statt ewig am Fuss zu springen
       // (Arena-Wand x=17: Stufe 10 hing 50 s davor).
       (profile.wallClimb && Math.sign(dx) === me.wallDir &&
        Math.abs(dx) > 70))) {
    input.jump = true; input.jumpPressed = true;
    return input;
  }
  if (profile.triple && me.grounded && me.chainWindow > 0 &&
      me.sprinting && Math.abs(me.vx) > MOVE.tripleMinSpeed &&
      me._botTripleKey !== `${me.chainStage}:${Math.round(state.t * 4)}`) {
    me._botTripleKey = `${me.chainStage}:${Math.round(state.t * 4)}`;
    if (rollT(0.35 + level * 0.065)) {
      input.jump = true; input.jumpPressed = true;
      return input;
    }
  }
  if (profile.wallClimb && !me.grounded && me.airJump &&
      me.attackT <= 0 && me.vy > -40 && Math.abs(dx) > 90 &&
      probeWall(me) === Math.sign(dx) && rollT(0.75)) {
    // Wandkante mit Doppelsprung-Ball ueberwinden (online-100)
    input.jump = true; input.jumpPressed = true;
    input.left = dx < 0; input.right = dx > 0;
    return input;
  }
  if (profile.doubleJump && !me.grounded && me.airJump &&
      me.attackT <= 0 &&
      ((me.vy > 330 && me.y > targetY + 150) ||
       (spriteTarget && level >= 6 && me.vy > 40 &&
        me.y > targetY + 70)) &&
      rollT(0.3 + level * 0.07)) {
    input.jump = true; input.jumpPressed = true;
    return input;
  }
  // Ball-Cancel + Fastfall (Leon 22:07): Hohe Bots canceln den
  // Doppelsprung-Ball per Quick in den Angriff und fallen mit
  // frischem Runter doppelt so schnell zum Ziel/Gegner.
  if (level >= 5 && me.football && me.doubleBall && !me.grounded &&
      Math.abs(foeDxRaw) < 155 && Math.abs(foeDy) < 95 &&
      rollT(0.35 + level * 0.06)) {
    if (!faceFoe()) return input;
    input.quick = true; input.quickPressed = true;
    input.attack = true; input.attackPressed = true;
    if (foeDy > 55) input.down = true;
    else if (foeDy < -55) input.up = true;
    return input;
  }
  if (level >= 4 && !me.grounded && me.jumpedAir &&
      !me.fastFalling && !(me.knockFlightT>0) && me.vy >= 0 && me.attackT <= 0 &&
      !me.poundPhase && !me.charging &&
      (targetY > me.y + 150 || (foe.grounded && foeDy > 130 &&
        Math.abs(foeDxRaw) < 190)) && rollT(0.3 + level * 0.06)) {
    input.down = true; // frische Kante = Fastfall
    return input;
  }
  // Combo-Kette ausfuehren (Leon): Launch verfolgen,
  // Spin-Ausrichtung/Uppercut/Football/Spike je Lage.
  if (me._botComboChaseT > 0 && level >= 4 && !spriteTarget &&
      !foeUnavailable && me.attackCd <= 0 && me.attackT <= 0 &&
      !me.charging && !me.holding && me.heldBy < 0 &&
      rollT(profile.comboChain + 0.25)) {
    const plan = botComboPlan({ level, lastKind: me._botComboLast,
      grounded: me.grounded, foeDx, foeDy,
      foePercent: foe.percent ?? 150, foeAir: !foe.grounded,
      // online-137: Schild-Gedaechtnis zaehlt als Schild,
      // sonst plant die Kette Uppercut in die Schild-
      // Reaktion (Pipes Seed 7, comboChase aktiv).
      foeShielding: foe.shielding ||
        (level >= 8 && me._botFoeShieldT > 0) });
    if (plan === 'grab' && me.grounded && me._botGrabCd <= 0) {
      if (!faceFoe()) return input;
      input.grab = true; input.grabPressed = true; stop();
      me._botFoeShieldT = 0;
      me._botGrabCd = 1.55 - level * 0.07; return input;
    }
    if (plan === 'jump-spin' && me.grounded &&
        Math.abs(foeDx) < 190) {
      input.jump = true; input.jumpPressed = true;
      input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
      me._botComboLast = 'jump'; return input;
    }
    if (plan === 'uppercut' && me.grounded) {
      if (!faceFoe()) return input;
      // Clash-Gedaechtnis: die Combo-Kette war der Zweig,
      // der den Uppercut nach jedem Clash wiederholte
      // (Night Seed 777) - Grab statt Wiederholung.
      if (level >= 8 && profile.grab && me._botClashT > 0 &&
          me._botGrabCd <= 0 && (foe.invuln || 0) <= 0.2) {
        input.grab = true; input.grabPressed = true; stop();
        me._botClashT = 0;
        me._botGrabCd = 1.55 - level * 0.07;
        return input;
      }
      stop(); input.quick = true; input.quickPressed = true;
      input.attack = true; input.attackPressed = true;
      return input;
    }
    if (!me.grounded && ['sidewhirl','spike','football']
        .includes(plan) && Math.abs(foeDx) < 175 &&
        Math.abs(foeDy) < 150) {
      if (!faceFoe()) return input;
      if (plan === 'football' && profile.football) {
        input.special = true; input.specialPressed = true;
        input.up = true; stop();
        if (!emitCstick('up', true)) { /* Spezial-Knopf */ }
      } else {
        input.quick = true; input.quickPressed = true;
        input.attack = true; input.attackPressed = true;
        if (plan === 'spike') {
          input.down = true;
          input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
          emitCstick('down');
        } else {
          input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
          emitCstick(foeDxRaw < 0 ? 'left' : 'right');
        }
      }
      me._botComboChaseT = 0; return input;
    }
  }
  // Deny-Play (Leon): Nah an der Sprite den Gegner erst
  // wegschlagen (oder Grab gegen Schild), dann sofort zur
  // naechsten Sprite rennen - Gegner hat keine Chance mehr.
  if (denySetup && me.grounded && me.attackCd <= 0 &&
      me.attackT <= 0 && !me.charging && Math.abs(foeDy) < 85) {
    if (!faceFoe()) return input;
    me._botDenyT = 1.5;
    if ((foe.shielding ||
        (level >= 8 && me._botFoeShieldT > 0)) &&
        profile.grab && me._botGrabCd <= 0) {
      input.grab = true; input.grabPressed = true; stop();
      me._botFoeShieldT = 0;
      me._botGrabCd = 1.55 - level * 0.07;
    } else {
      input.quick = true; input.quickPressed = true;
      input.attack = true; input.attackPressed = true;
      if (Math.abs(foeDx) > 68) {
        input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
      } else stop();
    }
    return input;
  }
  // Heisse Kombo verfolgen (Leon): Nach Jab 3 / Treffer den
  // weggeschleuderten Gegner mit Slide/Dash weiter jagen,
  // statt stehen zu bleiben.
  if (me.attackKind === 'jab3' && me.hitDone && level >= 5)
    me._botComboChaseT = Math.max(me._botComboChaseT, 0.95);
  if (me._botComboChaseT > 0 && level >= 5 && me.grounded &&
      me.attackCd <= 0 && me.attackT <= 0 && !me.charging &&
      !spriteTarget && !foe.shielding && Math.abs(foeDy) < 95 &&
      Math.abs(foeDx) > 125 && Math.abs(foeDx) < 345 &&
      rollT(profile.comboChase + 0.2)) {
    if (!faceFoe()) return input;
    me._botComboChaseT = 0;
    input.quick = true; input.quickPressed = true;
    input.attack = true; input.attackPressed = true;
    if (profile.slide && Math.abs(foeDx) > 175 &&
        me._botSlideCd <= 0) {
      input.down = true; stop();
      me._botSlideCd = 1.7 - level * 0.09;
    } else {
      input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
    }
    return input;
  }
  // Recovery-Konter lesen (Leon): Nur der garantierte Hit
  // (Windup+Weg+Reaktion passt ins Fenster) wird gedrueckt.
  if (level >= 5 && me.grounded && me.attackCd <= 0 &&
      me.attackT <= 0 && !me.charging && !spriteTarget &&
      Math.abs(foeDy) < 85 && rollT(profile.counterRead + 0.18)) {
    const plan = botCounterPlan({ level, dist: Math.abs(foeDx),
      recovery: attackRecoveryRemaining(foe),
      reaction: profile.reaction });
    if (plan && !(plan !== 'grab' && foe.shielding)) {
      if (!faceFoe()) return input;
      if (plan === 'grab') {
        if (me._botGrabCd > 0) { /* kein Spam */ }
        else {
          input.grab = true; input.grabPressed = true;
          if (Math.abs(foeDx) > 120) {
            input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
          } else stop();
          me._botGrabCd = 1.55 - level * 0.07;
          return input;
        }
      } else {
        input.quick = true; input.quickPressed = true;
        input.attack = true; input.attackPressed = true;
        if (plan === 'slide') {
          input.down = true; stop();
          me._botSlideCd = 1.7 - level * 0.09;
        } else stop();
        return input;
      }
    }
  }
  // Whiff-Punish / Charge-Interrupt hoher Stufen, reaktiv.
  if (level >= 8 && me.attackCd <= 0 && me.attackT <= 0 && !me.charging &&
      !spriteTarget && Math.abs(foeDy) < 85) {
    const foeCfg2 = FIGHT.attacks[foe.attackKind];
    const whiff = foe.attackT > 0 && foeCfg2 &&
      foeAge > foeCfg2.windup + foeCfg2.active;
    if (me._botSlideCd <= 0 &&
        ((whiff && Math.abs(foeDx) > 110 && Math.abs(foeDx) < 330 &&
        me.grounded && !foe.shielding) ||
        (foe.charging && Math.abs(foeDx) > 110 &&
         Math.abs(foeDx) < 320 && me.grounded))) {
      if (!faceFoe()) return input;
      input.quick = true; input.quickPressed = true;
      input.attack = true; input.attackPressed = true;
      input.down = true; stop();
      me._botSlideCd = 1.7 - level * 0.09;
      return input; // Slide-Punish
    }
  }
  // Anti-Air (Stufe 8+, Training): Gegner faellt von oben in
  // einen hinein -> Up-Schlag, sonst Abstand statt Treffer.
  if (level >= 8 && !spriteTarget && me.grounded &&
      me.attackCd <= 0 && me.attackT <= 0 && !me.charging &&
      !foe.grounded && foeDy < -55 && foeDy > -210 &&
      Math.abs(foeDx) < 105 && rollT(profile.punishUse)) {
    if (Math.abs(foeDx) < 72 && !foe.shielding) {
      if (!faceFoe()) return input;
      input.quick = true; input.quickPressed = true;
      input.attack = true; input.attackPressed = true;
      input.up = true; stop(); return input;
    }
    input.left = foeDxRaw > 0; input.right = foeDxRaw < 0;
    return input;
  }
  // Profi-Punish (Stufe 8+, Training): Whiff, Landung oder
  // Schild-Stun des Gegners sofort mit Grab bestrafen, statt
  // erst auf den Decision-Tick zu warten. Luft-Grab: im
  // Fallen gegen ein Schild Peitsche sofort auswerfen.
  if (level >= 8 && !spriteTarget && me.attackCd <= 0 &&
      me.attackT <= 0 && !me.charging && me._botGrabCd <= 0 &&
      Math.abs(foeDy) < 85 && rollT(profile.punishUse)) {
    const foeCfgP = FIGHT.attacks[foe.attackKind];
    const foeWhiffNow = foe.attackT > 0 && foeCfgP &&
      foeAge > foeCfgP.windup + foeCfgP.active;
    if (me.grounded && Math.abs(foeDx) < 155 &&
        (foeWhiffNow || (foe.recoveryT || 0) > 0.04 ||
         foe.landingLag > 0 || foe.shieldStun > 0 ||
         foe.shieldBreakT > 0)) {
      if (!faceFoe()) return input;
      input.grab = true; input.grabPressed = true;
      if (Math.abs(foeDx) > 120) {
        input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
      } else stop();
      me._botGrabCd = 1.55 - level * 0.07;
      return input;
    }
    if (!me.grounded && foe.shielding && Math.abs(foeDx) < 135 &&
        Math.abs(foeDy) < 70 && me.vy > 60) {
      input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
      input.grab = true; input.grabPressed = true;
      me._botGrabCd = 1.55 - level * 0.07;
      return input;
    }
  }
  // Grab-Mixup Stufe 9/10 (Training 2026-12-31): Stufe 10
  // grabbte den Gegner nur 12-14x/16 Matches (Stufe 5: 51x),
  // weil Sprite-Ziel/Disziplin jeden neutralen Grab verbot.
  // Nur in echter Grab-Reichweite (Hitbox-Wissen wie beim
  // Lasso), Gegner am Boden und nicht mitten im Angriff -
  // legitimer Input, Whiff bleibt punishable.
  if (level >= 9 && profile.grab && !spriteTarget && me.grounded &&
      me.attackCd <= 0 && me.attackT <= 0 && !me.charging &&
      me._botGrabCd <= 0 && foe.grounded && !foeUnavailable &&
      // Finger bereit: Press nicht vom Input-Gate schlucken
      // lassen und dann Cooldown verschenken (gemessen).
      state.t - (me._botLastPressT ?? -Infinity) >= profile.inputInterval &&
      Math.abs(foeDy) < 70 &&
      (foe.shielding || foe.attackT <= 0 ||
       (foe.recoveryT || 0) > 0.04 || foe.landingLag > 0) &&
      (opponentInGrabReach(state, me, 'stand') ||
       opponentInGrabReach(state, me, 'dash')) &&
      rollT(level >= 10 ? 0.55 : 0.18)) {
    if (!faceFoe()) return input;
    input.grab = true; input.grabPressed = true;
    if (Math.abs(foeDxRaw) > 120) {
      input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
    } else stop();
    me._botGrabCd = 1.55 - level * 0.07;
    return input;
  }
  // Grab-Spacing/Bait (Nacht-Training): Windup 0,09 s ist
  // unter der Reaktionszeit, also gar nicht erst in die
  // 156-224er Grab-Reichweite eines bereiten Gegners laufen.
  // Dash-Back lockt den Whiff, Konter-Plan bestraft ihn.
  me._botBaitT = Math.max(0, (me._botBaitT || 0) - dt);
  me._botBaitCd = Math.max(0, (me._botBaitCd || 0) - dt);
  if (level >= 8 && me.grounded && !spriteTarget && foe.grounded &&
      !foe.shielding && foe.attackT <= 0 && foe.attackCd <= 0 &&
      (foe.recoveryT || 0) <= 0 &&
      foe.landingLag <= 0 && foe.shieldBreakT <= 0 &&
      Math.abs(foeDy) < 80 && Math.abs(foeDxRaw) > 92 &&
      Math.abs(foeDxRaw) < 238 && foe.face === -Math.sign(foeDxRaw) &&
      me.attackT <= 0 && !me.charging && me._botBaitCd <= 0) {
    me._botBaitT = 0.20; me._botBaitCd = 0.85;
  }
  if (me._botBaitT > 0 && me.grounded && me.attackT <= 0) {
    input.left = foeDxRaw > 0; input.right = foeDxRaw < 0;
    if (profile.sprint && !me.sprinting) {
      input.sprint = true; input.sprintPressed = true;
    }
    return input;
  }
  // Raketen-Punish Stufe 9/10 (Training 2026-12-31): Gegner
  // laedt / ist in Recovery / landet auf Distanz - Rakete
  // reaktiv statt nur per Decision-Zufall (Stufe 10 feuerte
  // seltener als Stufe 7/9). Flugzeit eingerechnet, Gegner
  // kann nach Reaktionszeit noch ausweichen.
  if (level >= 9 && profile.missile && !spriteTarget && me.grounded &&
      me.attackCd <= 0 && me.attackT <= 0 && !me.charging &&
      me.missileCd <= 0 && !foeUnavailable && !foe.shielding &&
      state.t - (me._botLastPressT ?? -Infinity) >= profile.inputInterval &&
      Math.abs(foeDx) > 260 && Math.abs(foeDx) < 680 &&
      Math.abs(foeDy) < 70 &&
      (foe.charging || (foe.recoveryT || 0) > 0.25 ||
       foe.landingLag > 0.05 || foe.shieldBreakT > 0) &&
      rollT(level >= 10 ? 0.85 : 0.3)) {
    if (!faceFoe()) return input;
    input.special = true; input.specialPressed = true;
    input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
    return input;
  }
  // Reaktiver Nahkampf hoher Stufen (nicht erst Decision-Tick)
  // + Abstand halten, solange Angriff im Cooldown ist.
  if (!spriteTarget && Math.abs(foeDx) < 125 && Math.abs(foeDy) < 85 &&
      me.attackT <= 0 && !me.charging) {
    // Nie in ein Schild schlagen (Training): Grab kontert es,
    // sonst Abstand. Schildbruch = gratis Grab/Finisher.
    if (foe.shielding || foe.shieldBreakT > 0) {
      if (profile.grab && me.grounded && me.attackCd <= 0 &&
          me._botGrabCd <= 0 && rollT(0.45 + level * 0.055)) {
        if (!faceFoe()) return input;
        input.grab = true; input.grabPressed = true; stop();
        me._botGrabCd = 1.55 - level * 0.07;
        return input;
      }
      if (level >= 6) {
        input.left = foeDxRaw > 0; input.right = foeDxRaw < 0;
        return input;
      }
    }
    // Schild-Gedaechtnis (online-137): Schild ist schon
    // wieder unten, aber der naechste Quick liefe in dieselbe
    // Reaktion - Grab statt Wiederholung (s. oben).
    if (level >= 8 && profile.grab && me.grounded &&
        me.attackCd <= 0 && me._botGrabCd <= 0 &&
        me._botFoeShieldT > 0 && !foe.shielding) {
      if (!faceFoe()) return input;
      input.grab = true; input.grabPressed = true; stop();
      me._botFoeShieldT = 0;
      me._botGrabCd = 1.55 - level * 0.07;
      return input;
    }
    // Clash-Gedaechtnis: Grab statt demselben Quick, der
    // gerade geclasht hat (s. oben, Night Seed 777).
    if (level >= 8 && profile.grab && me.grounded &&
        me.attackCd <= 0 && me._botGrabCd <= 0 &&
        me._botClashT > 0 && (foe.invuln || 0) <= 0.2) {
      if (!faceFoe()) return input;
      input.grab = true; input.grabPressed = true; stop();
      me._botClashT = 0;
      me._botGrabCd = 1.55 - level * 0.07;
      return input;
    }
    // Jab-Kombo zu Ende schlagen (Training: Stufe 10 liess
    // Jab 2/3 fast immer aus, Stufe 9 nicht).
    if (level >= 4 && me.grounded && me.comboWindow > 0 &&
        me.comboStage > 0 && me._botComboPressT <= 0 &&
        Math.abs(foeDx) < 145 && rollT(profile.comboUse + 0.15)) {
      // In der Recovery puffern (heisse Kombo), nicht erst
      // nach Cooldown-Ende neu entscheiden.
      if (!faceFoe()) return input;
      me._botComboPressT = 0.20;
      input.quick = true; input.quickPressed = true;
      input.attack = true; input.attackPressed = true;
      stop(); return input;
    }
    // Luft-Disziplin Stufe 8+: kein Luftangriff in einen
    // bereiten Bodengegner (Grab-Punish, Nacht-Training),
    // ausser er ist offen/Schild/Landung.
    if (!me.grounded && level >= 8 && foe.grounded &&
        foe.attackT <= 0 && !foe.shielding && foe.landingLag <= 0 &&
        foe.shieldBreakT <= 0 && Math.abs(foeDx) < 185) {
      input.left = foeDxRaw > 0; input.right = foeDxRaw < 0;
      return input;
    }
    if (me.attackCd <= 0 && level >= 6 && rollT(profile.attackUse) &&
        !(level >= 8 && Math.abs(foeDx) > 85 &&
          ((foe.recoveryT || 0) > 0.04 || foe.attackT > 0)) &&
        // Luft-Disziplin (Training): Stufe 9/10 landete mit
        // Nair/Fair in Grab-Punishes von Stufe 8.
        !(!me.grounded && level >= 9 && foe.grounded && foeDy > -10)) {
      if (!faceFoe()) return input;
      input.quick = true; input.quickPressed = true;
      input.attack = true; input.attackPressed = true;
      if (!me.grounded && foeDy < -36) {
        input.up = true;
        if (Math.abs(foeDx) > 42) {
          input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
        }
        emitCstick('up');
      } else if (!me.grounded && foeDy > 55 &&
          Math.abs(foeDx) > 42 && profile.spin) {
        // Diagonal-unten Spin bis 45 Grad (online-97)
        input.down = true;
        input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
        emitCstick('down');
      } else if (me.grounded && foeDy < -36 && Math.abs(foeDx) < 70)
        input.up = true;
      else if (Math.abs(foeDx) > 68) {
        input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
      } else stop();
      return input;
    }
    if (me.attackCd > 0.12 && level >= 6 &&
        Math.abs(foeDx) < 78 &&
        (foe.attackT > 0 || level >= 8)) {
      input.left = foeDxRaw > 0; input.right = foeDxRaw < 0;
      return input;
    }
  }
  // Reaktive Navigation: Wand hoch, Ziel oben, Sprint an.
  if (me.grounded && me.attackT <= 0 && !me.charging &&
      Math.abs(dx) > 80) {
    const wall = probeWall(me);
    if (wall === Math.sign(dx) && rollT(0.25 + level * 0.075)) {
      input.jump = true; input.jumpPressed = true;
    } else if (targetY < me.y - 70 && targetY > me.y - 360 &&
        Math.abs(dx) < 360 && headClear() &&
        // Boden-Disziplin Stufe 9/10 (Training): im Kampf nicht
        // bei jedem Hoehenunterschied springen, nur Sprite-Route
        // oder Gegner deutlich oben.
        (spriteTarget || level < 9 || foeDy < -150) &&
        rollT(0.2 + level * 0.08)) {
      input.jump = true; input.jumpPressed = true;
    }
    if (profile.sprint && !me.sprinting &&
        ((Math.abs(dx) > 320 && rollT(0.3 + level * 0.07)) ||
         (spriteTarget && level >= 8 && Math.abs(dx) > 145) ||
         (spriteTarget && me._botDenyT > 0 && Math.abs(dx) > 120))) {
      input.sprint = true; input.sprintPressed = true;
    }
  }
  me._botT = (me._botT || 0) - dt;
  if (me._botT > 0) {
    if (me._botHesitateT > 0) { me._botHesitateT -= dt; stop(); }
    return input;
  }
  me._botT = profile.decision;
  me._botAim = (rng() * 2 - 1) * profile.aimError;
  // Fehler der Stufe: zoegern, falsch springen/angreifen.
  if (roll(profile.errorRate)) {
    const kind = rng();
    if (kind < (level <= 3 ? 0.78 : 0.45)) me._botHesitateT = (1.05 - level * 0.09) * (0.5 + rng());
    else if (kind < 0.7 && me.grounded) {
      input.jump = true; input.jumpPressed = true;
    } else if (me.attackCd <= 0 && me.attackT <= 0) {
      input.quick = true; input.quickPressed = true;
      input.attack = true; input.attackPressed = true;
      if (profile.slide && rng() < 0.35) input.down = true;
    }
    return input;
  }
  const foeWhiff = foe.attackT > 0 && foeAge > (foeCfg?.windup || 0) +
    (foeCfg?.active || 0) && Math.abs(foeDxRaw) < 340;
  // Recovery / Up-Special Fussball.
  if (profile.screw && !me.grounded && !me.screwUsed && me.vy > 320 &&
      me.y > targetY + 185 && me.attackCd <= 0 &&
      me._botFootballCd <= 0) {
    input.special = true; input.specialPressed = true; input.up = true;
    stop(); me._botFootballCd = 3.4 - level * 0.16; return input;
  }
  // Fussball als Finisher/Setup, nicht als Spam (Training).
  if (profile.football && me.attackCd <= 0 && me.attackT <= 0 &&
      me._botFootballCd <= 0 && !spriteTarget &&
      Math.abs(foeDx) < 88 && foeDy < -60 && foeDy > -235 &&
      ((foe.percent ?? 500) <= 300 || foeDy < -110) &&
      roll(0.30 + level * 0.06)) {
    if (!faceFoe()) return input;
    input.special = true; input.specialPressed = true; input.up = true;
    stop(); me._botFootballCd = 3.4 - level * 0.16; return input;
  }
  // Volle gespeicherte Ladung feuert direkt (Leon), vor Rakete.
  if (profile.charge && (me.chargeT || 0) >= 2.4 && me.grounded &&
      me.attackCd <= 0 && Math.abs(foeDx) > 105 &&
      Math.abs(foeDx) < 780 && Math.abs(foeDy) < 85 && !foe.shielding) {
    if (!faceFoe()) return input;
    input.special = true; input.specialPressed = true; stop();
    return input;
  }
  // Bombe auf Gegner darunter, Rakete auf Distanz.
  if (profile.bomb && me.attackCd <= 0 && me.bombCd <= 0 &&
      me._botBombCd <= 0 && !spriteTarget && !foe.shielding &&
      Math.abs(foeDx) < 82 && foeDy > 85 && foeDy < 270 &&
      Math.abs(foe.vx || 0) < 260 &&
      roll(0.30 + level * 0.06)) {
    input.special = true; input.specialPressed = true; input.down = true;
    stop(); me._botBombCd = 2.6 - level * 0.12; return input;
  }
  // Stufe 9/10 feuert Rakete auch mit Sprite-Ziel
  // (Nacht-Training: sonst nie, Sprite-Ziel fast immer).
  if (profile.missile && me.grounded && me.attackCd <= 0 &&
      me.missileCd <= 0 && (!spriteTarget || level >= 9) &&
      Math.abs(foeDx) > (level >= 9 ? 255 : 300) && Math.abs(foeDx) < 680 &&
      Math.abs(foeDy) < 70 && !foe.shielding &&
      roll(0.20 + level * 0.06)) {
    if (!faceFoe()) return input;
    input.special = true; input.specialPressed = true;
    input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
    return input;
  }
  // Charge starten/fortsetzen (gespeicherte volle feuert direkt
  // ueber die normale Spezial-Regel in stepPlayer).
  if (profile.charge && me.grounded && me.attackCd <= 0 && !me.charging &&
      (!spriteTarget || (level >= 10 &&
        mySpriteDist > foeSpriteDist + 220)) &&
      (me._botChargeCd <= 0 || (me.chargeT || 0) > 0) &&
      // Lade-Disziplin Stufe 9/10 (Training 2026-12-31): Stufe
      // 10 lud 126 s/16 Matches gegen Stufe 5 und verlor das
      // Sprite-Rennen stehend. Nie laden, wenn das Rennen zu
      // gewinnen ist; Teil-Ladung statt immer voll, voll nur
      // als Finisher gegen schwachen Gegner.
      Math.abs(foeDx) > (level >= 10 ? 430 : level >= 9 ? 420 : 320) &&
      Math.abs(foeDx) < 860 &&
      Math.abs(foeDy) < 75 && roll(0.35 + level * 0.06)) {
    if (!faceFoe()) return input;
    me._botChargeCd = 7.5 - level * 0.35;
    const desired = level >= 9 && (foe.percent ?? 150) > 70
      ? Math.min(profile.chargeSeconds, level >= 10 ? 1.35 : 1.6)
      : profile.chargeSeconds;
    me._botCharge = Math.max(0.05, desired - (me.chargeT || 0));
    input.special = true; input.specialPressed = true; stop();
    return input;
  }
  // Slide als Approach/Punish (Stufe 4+): Boden + Luft.
  if (profile.slide && me.attackCd <= 0 && me.attackT <= 0 &&
      me._botSlideCd <= 0 && !spriteTarget &&
      !foe.shielding && Math.abs(foeDy) < 85 &&
      ((me.grounded && Math.abs(foeDx) > 140 && Math.abs(foeDx) < 320) ||
       (!me.grounded && Math.abs(foeDx) > 110 && Math.abs(foeDx) < 295 &&
        foeDy > -30)) &&
      roll((foeWhiff || foe.charging ? 0.80 : 0.16) + level * 0.045) &&
      roll(profile.attackUse)) {
    if (!faceFoe()) return input;
    input.quick = true; input.quickPressed = true;
    input.attack = true; input.attackPressed = true;
    input.down = true; stop();
    me._botSlideCd = 1.7 - level * 0.09;
    return input;
  }
  // Grab als Punish / gegen Schildbruch.
  if (profile.grab && me.grounded && me.attackCd <= 0 && me.attackT <= 0 &&
      me._botGrabCd <= 0 &&
      Math.abs(foeDx) < (level >= 8 ? 112 : 118 + level * 6) && Math.abs(foeDy) < 70 &&
      (foe.shieldBreakT > 0 || foe.shielding ||
       (level >= 8 && me._botFoeShieldT > 0) || foeWhiff ||
       foe.landingLag > 0 || (level < 8 && roll(0.12 + level * 0.05)))) {
    if (!faceFoe()) return input;
    input.grab = true; input.grabPressed = true; stop();
    me._botGrabCd = 1.55 - level * 0.07;
    return input;
  }
  // Nahkampf-Auswahl je Lage (nie in ein Schild, Training).
  if (!foe.shielding && Math.abs(foeDx) < 118 && Math.abs(foeDy) < 85 &&
      me.attackCd <= 0 && me.attackT <= 0 && roll(profile.attackUse)) {
    if (!me.grounded) {
      if (level >= 9 && foe.grounded && foeDy > -10) {
        input.left = foeDxRaw > 0; input.right = foeDxRaw < 0;
        return input; // landen statt in Grab-Punish fliegen
      }
      input.quick = true; input.quickPressed = true;
      input.attack = true; input.attackPressed = true;
      if (foeDy < -36 && Math.abs(foeDx) < 70) input.up = true;
      else if (Math.sign(foeDxRaw) && Math.sign(foeDxRaw) !== me.face) {
        input.left = foeDxRaw < 0; input.right = foeDxRaw > 0; // Bair
      } else if (Math.abs(foeDx) > 42) {
        input.left = foeDxRaw < 0; input.right = foeDxRaw > 0; // Fair
      }
      return input;
    }
    if (foeDy < -36 && Math.abs(foeDx) < 70) {
      if (!faceFoe()) return input;
      input.quick = true; input.quickPressed = true;
      input.attack = true; input.attackPressed = true;
      input.up = true; stop(); return input;
    }
    if (!faceFoe()) return input;
    input.quick = true; input.quickPressed = true;
    input.attack = true; input.attackPressed = true;
    if (Math.abs(foeDx) > 68) { // Ftilt / Dash-Attack im Lauf
      input.left = foeDxRaw < 0; input.right = foeDxRaw > 0;
    } else stop(); // Jab-Kombo
    return input;
  }
  // Block brechen: Kopfstoss von unten / Pound von oben.
  if (profile.blockBreak && Math.abs(targetY - me.y) > 110) {
    const tx = Math.floor((me.x + me.w / 2) / UNIT);
    const headTy = Math.floor((me.y - 8) / UNIT);
    const above = blockAt(tx, headTy);
    if (me.grounded && targetY < me.y && above && isBreakableBlock(above)) {
      input.jump = true; input.jumpPressed = true; return input;
    }
    const feetTy = Math.floor((me.y + me.h + 8) / UNIT);
    const below = blockAt(tx, feetTy);
    if (!me.grounded && !me.poundUsed && targetY > me.y &&
        below && isBreakableBlock(below)) {
      input.pound = true; input.poundPressed = true; stop();
      return input;
    }
  }
  if (((targetY < me.y - 70 && targetY > me.y - 360 &&
       Math.abs(dx) < 230 && headClear()) &&
       (spriteTarget || level < 9 || foeDy < -150)) ||
      (me.grounded && Math.abs(me.vx) < 20 && Math.abs(dx) > 90 &&
       (spriteTarget || Math.abs(foeDxRaw) > 190)) ||
      (me.grounded && probeWall(me) === Math.sign(dx) && Math.abs(dx) > 70)) {
    if (roll(0.35 + level * 0.065)) {
      input.jump = true; input.jumpPressed = true;
    }
  }
  // Sprint-Toggle verwalten: weit an, nah (hohe Stufen) aus.
  if (profile.sprint && me.grounded && Math.abs(dx) > 430 && !me.sprinting) {
    input.sprint = true; input.sprintPressed = true;
  } else if (level >= 8 && me.grounded && me.sprinting &&
      Math.abs(foeDxRaw) < 175 && !spriteTarget) {
    input.sprint = true; input.sprintPressed = true;
  }
  return input;
}


// 3-2-1-Countdown (Leon): deterministisch in der Sim, damit
// Online-Lockstep synchron bleibt; Inputs zaehlen erst ab Start.
// Zahlen/Start fallen von oben, faden erst in der mittleren
// oberen Haelfte ein, landen, jigglen minimal und despawnen
// vor der naechsten Zahl (keine Ueberlappung).
// Jede Zahl exakt 1 s (Leon online-99): Sound jede Sekunde,
// auch am Spielanfang; Start! danach nur Bing + Musik.
export const COUNTDOWN_SECONDS = 3;
export const COUNTDOWN_SLOT_SECONDS = 1;
export const COUNTDOWN_GO_SECONDS = 0.8;
export function countdownNumber(state) {
  if (!state || !(state.countdownT > 0)) return 0;
  return state.countdownT > 2 ? 3
    : state.countdownT > 1 ? 2 : 1;
}
export function countdownVisual(state) {
  if (!state) return null;
  const num = countdownNumber(state);
  const go = !num && state.goT > 0;
  if (!num && !go) return null;
  const duration = go ? COUNTDOWN_GO_SECONDS
    : COUNTDOWN_SLOT_SECONDS;
  const elapsed = go
    ? COUNTDOWN_GO_SECONDS - state.goT
    : (COUNTDOWN_SECONDS - state.countdownT)
      % COUNTDOWN_SLOT_SECONDS;
  const p = Math.max(0, Math.min(1, elapsed / duration));
  const landY = 0.42, fadeStartY = 0.25;
  let y, alpha, scale = 1, rotation = 0;
  if (p < 0.45) {
    // Fall mit Beschleunigung; unsichtbar bis mittlere obere
    // Haelfte, dann waehrend des Falls einfaden.
    const f = p / 0.45;
    y = -0.18 + (landY + 0.18) * f * f;
    alpha = Math.max(0, Math.min(1,
      (y - fadeStartY) / (landY - fadeStartY)));
    scale = 0.94 + 0.06 * f;
  } else if (p < 0.82) {
    // Landung + minimaler Jiggle (gedaempft).
    const j = (p - 0.45) / 0.37;
    const damp = Math.exp(-4.5 * j);
    y = landY - Math.abs(Math.sin(j * Math.PI * 2)) * 0.012 * damp;
    alpha = 1;
    scale = 1 + Math.sin(j * Math.PI * 4) * 0.035 * damp;
    rotation = Math.sin(j * Math.PI * 4) * 0.018 * damp;
  } else {
    // Despawn komplett vor dem naechsten Slot.
    const d = (p - 0.82) / 0.18;
    y = landY - d * 0.025;
    alpha = 1 - d;
    scale = 1 - d * 0.08;
  }
  return { label: go ? 'Start!' : String(num), go, p, y,
    alpha, scale, rotation, landed: p >= 0.45 };
}
export function startCountdown(state) {
  state.countdownT = COUNTDOWN_SECONDS;
  state.goT = 0; state.countdownShown = 3;
  state.countdownBeep = (state.countdownBeep || 0) + 1;
}
// Persoenlicher Reconnect-Counter (Leon online-41): nur der
// Rueckkehrer sieht/hoert ihn, alle anderen spielen ohne
// Pause weiter. Deterministisch in der Sim: Inputs des
// Rueckkehrers zaehlen erst nach Counter-Ende, unverwundbar
// exakt bis zum Counter-Ende (invuln wird dann auf 0 gesetzt).
export const RECONNECT_COUNTER_SECONDS = COUNTDOWN_SECONDS;
export function startReconnectCounter(state, idx) {
  const pl = state?.players?.[idx];
  if (!pl) return false;
  pl.away = false;
  pl.reconnectT = RECONNECT_COUNTER_SECONDS;
  pl.reconnectShown = 3;
  pl.invuln = RECONNECT_COUNTER_SECONDS;
  pl.vx = 0; pl.vy = Math.min(pl.vy || 0, 0);
  state.reconnectPlayer = idx;
  state.reconnectBeep = (state.reconnectBeep || 0) + 1;
  return true;
}
export function reconnectCounterVisual(state, idx) {
  const pl = state?.players?.[idx];
  if (!pl || !(pl.reconnectT > 0)) return null;
  return countdownVisual({ countdownT: pl.reconnectT, goT: 0,
    round: state.round });
}
// Nur-in-Lobby (Leon online-41): Character bleibt mit allem
// Zustand (Score/Prozent/Position) stehen, ist aber weg:
// kein Schritt, kein Treffer, keine Kollision, bis Reconnect.
export function setPlayerAway(state, idx, away = true) {
  const pl = state?.players?.[idx];
  if (!pl) return false;
  pl.away = !!away;
  if (away) {
    pl.invuln = 9999; pl.vx = 0; pl.vy = 0;
    pl.charging = false; pl.shielding = false;
    pl.holding = false; pl.heldBy = -1; pl.whipPullT = 0; pl.whipBound = false;
    pl.airGrab = false; pl.airThrowChoice = ''; pl.airThrowPhase = '';
  }
  return true;
}
export function step(state, inputs, dt) {
  setActiveMap(state.map || state.mapId || 'arena');
  if (state.roundIntermission) {
    const im = state.roundIntermission;
    im.t += dt;
    if (im.phase === 'anim' && im.t >= ROUND_ANIM_SECONDS)
      im.phase = 'menu';
    if (im.phase === 'menu' && !im.matchOver) {
      const humans = intermissionHumanSlots(state);
      // Online: beide muessen Weiter waehlen (Sprung-Eingabe
      // je Spieler, deterministisch ueber Lockstep). Lokal:
      // ein echter Spieler reicht. Bots waehlen nie.
      const ready = state.mode === 'online'
        ? humans.every(i => im.continueBy?.[i] ||
            inputs[i]?.jumpPressed)
        : humans.some(i => inputs[i]?.jumpPressed);
      if (state.mode === 'online') {
        im.continueBy = im.continueBy || {};
        for (const i of humans)
          if (inputs[i]?.jumpPressed) im.continueBy[i] = true;
      }
      if (ready) {
        state.roundIntermission = null;
        state.message = `Runde ${state.round}`;
        startCountdown(state);
      }
    }
    return state;
  }
  if (state.over) return state;
  if (state.countdownT > 0) {
    state.countdownT = Math.max(0, state.countdownT - dt);
    const num = countdownNumber(state);
    if (num && num !== state.countdownShown) {
      state.countdownShown = num;
      state.countdownBeep = (state.countdownBeep || 0) + 1;
    }
    if (state.countdownT <= 0) {
      state.goT = COUNTDOWN_GO_SECONDS; state.countdownShown = 0;
      state.countdownBeep = (state.countdownBeep || 0) + 1;
      state.message = `Runde ${state.round || 1} – Start!`;
    }
    return state;
  }
  if (state.goT > 0) state.goT = Math.max(0, state.goT - dt);
  // Kill-Standbild (Leon): 0,15 s steht die Welt still,
  // Effekt-Zeit laeuft real weiter, danach Normaltempo.
  if (state.killFx) {
    state.killFx.t += dt;
    if (state.killFx.t >= state.killFx.duration) {
      state.killFx = (state.killFxQueue || []).shift() || null;
      if (state.killFx) state.killCount = (state.killCount || 0) + 1;
    } else dt = dt * killTimeScale(state);
  }
  // Hitstop (Sakurai): Figuren-Zeit steht, Effekt-Zeit
  // laeuft weiter - Hit-Marks/Shake/Clash und der
  // 4-Frame-Damage-Blend bewegen sich, Physik/Hurtbox
  // bleiben exakt eingefroren.
  if (state.hitstopT > 0) {
    state.hitstopT = Math.max(0, state.hitstopT - dt);
    if (state.hitFx) state.hitFx =
      state.hitFx.filter(fx => (fx.t -= dt) > 0);
    if (state.clashFx) state.clashFx =
      state.clashFx.filter(fx => (fx.t -= dt) > 0);
    if (state.hitShakeT > 0) {
      state.hitShakeT = Math.max(0, state.hitShakeT - dt);
      if (!state.hitShakeT) state.hitShakeAmp = 0;
    }
    for (const pl of state.players || [])
      if (pl.hitPoseT > 0)
        pl.hitPoseT = Math.max(0, pl.hitPoseT - dt);
    return state;
  }
  state.t += dt;
  for(const pl of state.players||[]) pl._frameT=state.t;
  state.bellT = Math.max(0, (state.bellT||0) - dt);
  if (state.clashFx) state.clashFx =
    state.clashFx.filter(fx => (fx.t -= dt) > 0);
  if (state.hitShakeT > 0) {
    state.hitShakeT = Math.max(0, state.hitShakeT - dt);
    if (!state.hitShakeT) state.hitShakeAmp = 0;
  }
  if (state.hitFx) state.hitFx =
    state.hitFx.filter(fx => (fx.t -= dt) > 0);
  // Reconnect-Counter: Rueckkehrer-Inputs neutral, invuln
  // exakt bis Counter-Ende; Abwesende (nur Lobby) stehen still.
  state.players.forEach((pl,i)=>{
    if (pl.reconnectT > 0) {
      pl.invuln = Math.max(pl.invuln || 0, pl.reconnectT);
      inputs[i] = {};
    }
    if (pl.respawnWaitT > 0) inputs[i] = {};
  });
  // Respawn-Cooldown (Leon online-99): 3 s, Tick jede Sekunde.
  for (const pl of state.players) {
    if (!(pl.respawnWaitT > 0) || pl.out) continue;
    pl.respawnWaitT = Math.max(0, pl.respawnWaitT - dt);
    pl.vx = 0; pl.vy = 0;
    const shown = respawnShownNumber(pl.respawnWaitT);
    if (shown && shown !== pl.respawnShown) {
      pl.respawnShown = shown;
      bumpMoveSound(state, 'respawntick');
    }
    if (pl.respawnWaitT <= 0) {
      pl.respawnShown = 0;
      pl.invuln = Math.max(pl.invuln || 0, RESPAWN_SPEC.invulnAfter);
      bumpMoveSound(state, 'respawn');
      state.message = `${pl.name} ist zurück!`;
    }
  }
  const facesBefore = state.players.map(pl => pl.face || 1);
  state.players.forEach(pl => {
    // Eingewickelt friert die Drehposition ein (Leon 22:17)
    if (pl.turnT > 0 && pl.heldBy < 0 && !pl.whipBound)
      pl.turnT = Math.max(0, pl.turnT - dt);
  });
  state.players.forEach((pl,i)=>{
    if(pl.out || pl.away || pl.respawnWaitT > 0) return;
    stepPlayer(state, pl, inputs[i] ??
      (i===0?inputs[0]:botInput(state,dt,i)), dt);
  });
  state.players.forEach((pl,i) => updateBodyLean(pl,
    inputs[i] ?? null, dt));
  state.players.forEach(pl => enforceKnockbackCap(state, pl));
  state.players.forEach((pl,i) => {
    if (pl.face !== facesBefore[i] && pl.dodgeT <= 0 &&
        !pl.football && pl.coffinT <= 0 && pl.heldBy < 0 &&
        !pl.whipBound && pl.attackKind !== 'slide') {
      if (startPaperTurn(pl, facesBefore[i], pl.face))
        bumpMoveSound(state, 'paperturn');
    }
  });
  state.players.forEach(pl => {
    if (pl.reconnectT > 0) {
      pl.reconnectT = pl.reconnectT - dt < dt * 0.5
        ? 0 : pl.reconnectT - dt;
      const num = pl.reconnectT > 2 ? 3
        : pl.reconnectT > 1 ? 2 : pl.reconnectT > 0 ? 1 : 0;
      if (num && num !== pl.reconnectShown) {
        pl.reconnectShown = num;
        state.reconnectBeep = (state.reconnectBeep || 0) + 1;
      }
      if (pl.reconnectT <= 0) {
        pl.reconnectShown = 0; pl.invuln = 0;
        state.reconnectBeep = (state.reconnectBeep || 0) + 1;
        if (state.reconnectPlayer === pl.id)
          state.reconnectPlayer = -1;
      }
    }
  });
  state.players.forEach(pl => { if (!pl.out && !pl.away) updateBallSpin(state, pl, dt); });
  updateScrew(state, dt); // gestunnten Gegner mitziehen, Hits 2/3
  updateBrokenBlocks(state, dt); // Bloecke erscheinen wieder (8 s)
  for (const p of state.players) {
    const prev = p._sndPrev || {};
    if (!prev.grounded && p.grounded && prev.vy > 260) {
      bumpMoveSound(state, 'land');
      // Landepuls: Staerke nach Fallgeschwindigkeit, klingt
      // weich ab (kein hartes Squash-An/Aus, keine Deformation).
      p.landPulse = Math.min(1, (prev.vy - 260) / 700);
    }
    p.landPulse = Math.max(0, (p.landPulse || 0) - dt * 5.5);
    // Laufphase distanzbasiert (Leon smooth): Phase haengt an
    // zurueckgelegter Strecke, nicht an state.t*Tempo - sonst
    // springen Beine bei jedem Tempo-/Richtungswechsel.
    if (p.grounded && !p.ducking)
      p.runPhase = (p.runPhase || 0) + (Math.abs(p.vx) * dt) / (p.sprinting ? GAIT_ARM_SPEC.sprint.phaseDivisor : GAIT_ARM_SPEC.run.phaseDivisor); // online-199 Gang langsamer, Laufgeschwindigkeit unveraendert // Strecke: beide Richtungen gleicher Gang, Pose spiegelt per face
    if (p.grounded && Math.abs(p.vx) > 120) {
      p._stepAcc = (p._stepAcc || 0) + Math.abs(p.vx) * dt;
      if (p._stepAcc > 150) { p._stepAcc = 0; bumpMoveSound(state, p.sprinting ? 'sprintstep' : 'step'); }
    }
    if (p.attackKind === 'slide' && prev.kind !== 'slide' && p.attackT > 0) bumpMoveSound(state, 'slide');
    if (p.climbing && !prev.climbing) bumpMoveSound(state, 'ladder');
    if (p.ducking && !prev.ducking) bumpMoveSound(state, 'duck');
    if (p.shielding && !prev.shielding) bumpMoveSound(state, 'shield');
    if (p.holding && !prev.holding) bumpMoveSound(state, 'grab');
    if (p.dodgeT > 0 && !(prev.dodgeT > 0)) bumpMoveSound(state, 'dodge');
    if (p.shieldBreakT > 0 && !(prev.shieldBreakT > 0)) bumpMoveSound(state, 'shieldbreak');
    if (p.football && !prev.football) bumpMoveSound(state, 'football');
    if (p.poundPhase === 'hover' && prev.poundPhase !== 'hover') bumpMoveSound(state, 'pound');
    if (p.drinkT > 0 && !(prev.drinkT > 0)) bumpMoveSound(state, 'drink');
    if (p.wallSliding && !prev.wallSliding) bumpMoveSound(state, 'wallslide');
    if (p.sprinting && !prev.sprinting) bumpMoveSound(state, 'sprinton');
    if (!p.sprinting && prev.sprinting) bumpMoveSound(state, 'sprintoff');
    if (p.climbing && prev.climbing) { // Sprossen-Schritte
      p._ladderAcc = (p._ladderAcc || 0) + Math.abs(p.vy) * dt;
      if (p._ladderAcc > 34) { p._ladderAcc = 0;
        bumpMoveSound(state, p.vy > 200 ? 'ladderslide' : 'ladder'); }
    }
    // SFX_EXTRA-Ausloeser (online-125), gedrosselt statt Dauerfeuer:
    if (p.shielding) { p._shieldSndAcc = (p._shieldSndAcc || 0) + dt;
      if (p._shieldSndAcc > 0.45) { p._shieldSndAcc = 0;
        bumpMoveSound(state, 'shieldhold'); } }
    if (prev.shieldHp != null && p.shieldHp < prev.shieldHp - 4)
      bumpMoveSound(state, 'shieldshrink');
    if (p.holding) { p._grabSndAcc = (p._grabSndAcc || 0) + dt;
      if (p._grabSndAcc > 0.5) { p._grabSndAcc = 0;
        bumpMoveSound(state, 'grabhold'); } }
    if ((p.heldBy ?? -1) >= 0) { p._struggleAcc = (p._struggleAcc || 0) + dt;
      if (p._struggleAcc > 0.4) { p._struggleAcc = 0;
        bumpMoveSound(state, 'grabstruggle'); } }
    if (p.hitPoseT > 0 && !(prev.hitPoseT > 0))
      bumpMoveSound(state, p.hitPose?.zone === 'top' ? 'hurthead'
        : p.hitPose?.zone === 'low' ? 'hurtlegs' : 'hurtbody');
    if (p.football && p.grounded && Math.abs(p.vx) > 160) {
      p._ballRollAcc = (p._ballRollAcc || 0) + Math.abs(p.vx) * dt;
      if (p._ballRollAcc > 130) { p._ballRollAcc = 0;
        bumpMoveSound(state, 'ballroll'); } }
    if (prev.charging && !p.charging && (p.chargeT || 0) > 0)
      bumpMoveSound(state, 'chargestore');
    if (prev.holding && !p.holding &&
        !(p.hurtT > 0)) bumpMoveSound(state, 'throw');
    if (p.wallDir && !prev.wallDir && Math.abs(prev.vx || 0) > 240 &&
        !p.grounded) bumpMoveSound(state, 'wallbump');
    if (prev.shieldHp != null && prev.shieldHp < FIGHT.shield.max &&
        p.shieldHp >= FIGHT.shield.max && !p.shielding)
      bumpMoveSound(state, 'shieldready');
    if (p._moveSound) { bumpMoveSound(state, p._moveSound); p._moveSound = null; }
    p._sndPrev = { grounded:p.grounded, vy:p.vy, kind:p.attackKind,
      climbing:p.climbing, ducking:p.ducking, shielding:p.shielding,
      holding:p.holding, dodgeT:p.dodgeT, shieldBreakT:p.shieldBreakT,
      football:p.football, poundPhase:p.poundPhase, drinkT:p.drinkT,
      wallSliding:p.wallSliding, sprinting:p.sprinting,
      holding:p.holding, charging:p.charging, hitPoseT:p.hitPoseT || 0,
      wallDir:p.wallDir, vx:p.vx, shieldHp:p.shieldHp };
  }
  // Runter-Luftwurf (Leon 21:32): Spike-Schaden exakt 10 %
  // erst beim Aufprall auf Boden/Plattform, dann Abpraller.
  // Ins Todesloch ohne Flaeche gibt es keinen Aufprall.
  for (const p of state.players) {
    if (!p.airSpikeImpact || !p.grounded || p.out || p.coffinT > 0)
      continue;
    const atk = state.players[p.airSpikeImpact.by] || p;
    const dmg = p.airSpikeImpact.damage;
    p.airSpikeImpact = null;
    p.percent = Math.max(0, (p.percent ?? PERCENT_SPEC.max) - dmg);
    p.lastPercentDamage = dmg;
    dropSpriteOnPercentHit(state, p, atk);
    p.damageTintT = 0.28; p.damageTintLevel = dmg;
    p.hitAnimT = 0.24;
    state.thudCount = (state.thudCount || 0) + 1;
    state.thudLevel = Math.max(0.15, dmg / 60);
    bumpMoveSound(state, 'smash');
    state.message = `SPIKE-Aufprall! ${p.name} −10 % → ${Math.ceil(p.percent)} %`;
    p.vy = AIR_GRAB_SPEC.downBounceVy;
    p.vx = (atk.face || 1) * 90;
    p.grounded = false; p.invuln = Math.max(p.invuln || 0, 0.35);
    p.throwStunT = Math.max(p.throwStunT || 0, 0.3);
    if (p.percent <= 0) startCoffin(state, atk, p);
  }
  updateBlockBallFx(state, dt); // Block-Bump + Item-Flug in Hand
  updatePortals(state, dt); // Portale beidseitig (Leon)
  updateDeathZones(state, dt); // Death Zone oben/unten (Leon)
  updateDeathHoles(state, dt); // Todesloecher (Leon)
  updateCollectibles(state, dt); // Sprites, Muenzen, Item-Boxen
  updateEmptyCans(state, dt); // Trinken + leere Dosen (Leon)
  updateEnemies(state, dt); // Gegner wie 1.0
  // Spezial-Projektile: sichtbare Groesse = Hitbox, Block stoppt sie.
  // Ladungsschuss = Kugel, Rakete = sichtbarer Koerper (36x16).
  if (!state.projectiles) state.projectiles = [];
  for (const pr of state.projectiles) {
    if (pr._seq == null) pr._seq = (state._projSeq = (state._projSeq || 0) + 1);
    pr.life -= dt;
    if (pr.sweptOnce) pr.prevX = pr.x;
    else if (pr.originX != null) pr.prevX = pr.originX;
    else if (pr.prevX == null) pr.prevX = pr.x;
    pr.sweptOnce = true;
    pr.x = wrapX(pr.x + pr.vx * dt);
    const atk = state.players[pr.owner];
    const swept = projectileSweptBox(pr);
    if (pr.kind === 'charge' && pr.life > 0) {
      // Ladeball-Flug (Leon 22:00): Plattformen (=) egal
      // welcher Ballgroesse komplett ignorieren. Stopp nur
      // an Boden, Itemblock/Truhe, zerstoerbarem Block oder
      // Spieler - jeweils das frueheste Objekt auf dem
      // Swept-Weg entscheidet, nichts dahinter wird noch
      // getroffen. >30 %: zerstoerbare Bloecke vor dem
      // Stopp-Objekt werden durchschlagen und zerstoert,
      // Schaden/Radius/Leben des Balls bleiben unveraendert.
      // <=30 %: genau ein Angriffs-Treffer an einem Block.
      const dir = Math.sign(pr.vx) || atk?.face || 1;
      const r = pr.r || 6;
      const prevCenter = nearestLoopX(pr.prevX ?? pr.x, pr.x);
      const contactS = (left, right) => Math.max(0,
        dir * ((dir > 0 ? left - r : right + r) - prevCenter));
      const tiles = [];
      const seenTile = new Set();
      const tx0 = Math.floor(swept.x / UNIT);
      const tx1 = Math.floor((swept.x + swept.w) / UNIT);
      const ty0 = Math.floor(swept.y / UNIT);
      const ty1 = Math.floor((swept.y + swept.h) / UNIT);
      for (let ty = ty0; ty <= ty1; ty++)
      for (let tx = tx0; tx <= tx1; tx++) {
        const tile = blockAt(tx, ty);
        if (!tile || tile.oneWay || tile.ch === '=') continue;
        const top = ty * UNIT, bottom = top + UNIT;
        if (!(top < pr.y + r && bottom > pr.y - r)) continue;
        const left = tx * UNIT, right = left + UNIT;
        if (!(left < swept.x + swept.w && right > swept.x)) continue;
        const key = `${tile.tx},${tile.ty}`;
        const cand = { tile, s: contactS(left, right),
          kind: tile.ch === '?' ? 'item'
            : isBreakableBlock(tile) ? 'breakable' : 'ground' };
        const old = tiles.findIndex(c =>
          `${c.tile.tx},${c.tile.ty}` === key);
        if (old >= 0) { if (cand.s < tiles[old].s) tiles[old] = cand; }
        else if (!seenTile.has(key)) { seenTile.add(key); tiles.push(cand); }
      }
      const pierces = chargePiercesBlocks(pr);
      const hardStops = tiles.filter(c => c.kind !== 'breakable' ||
        !pierces);
      let stopS = hardStops.length
        ? Math.min(...hardStops.map(c => c.s)) : Infinity;
      // Spieler nur bis zum fruehesten harten Stopp pruefen;
      // Ausweichen/Unverwundbar laesst den Ball durch, ein
      // erfolgreicher Treffer (auch Schild) stoppt ihn.
      const foes = [
        ...state.players
          .filter(pl => pl.id !== pr.owner && !pl.out)
          .map(foe => {
            const fx = nearestLoopX(foe.x, pr.x);
            const box = playerBodyBox(foe, fx, state);
            return { foe, fx, box,
              s: overlap(swept, box) ? contactS(box.x, box.x + box.w)
                : Infinity };
          }),
        // Mini-Gegner sind Stopp-Objekte in derselben
        // Reihenfolge (nicht vor einem Block dahinter).
        ...(state.enemies || [])
          .filter(e => e.state !== 'dead')
          .map(enemy => {
            const ex = nearestLoopX(enemy.x + enemy.w / 2, pr.x);
            const box = { ...enemy, x: ex - enemy.w / 2 };
            return { enemy, box,
              s: overlap(swept, box) ? contactS(box.x, box.x + box.w)
                : Infinity };
          }),
      ]
        .filter(c => Number.isFinite(c.s) && c.s <= stopS)
        .sort((a, b) => a.s - b.s);
      let playerStopS = Infinity;
      for (const c of foes) {
        if (c.s > playerStopS) break;
        if (c.enemy) {
          if (hitEnemy(state, c.enemy, atk, dir))
            playerStopS = Math.min(playerStopS, c.s);
          continue;
        }
        const ratio = pr.ratio ?? (pr.full ? 1 : 0);
        const projHit = hitEfficiencyForBox(swept, c.foe, c.fx, state);
        if (hurt(state, atk, c.foe, dir,
            { x: 430 + 190 * ratio, y: -300,
              shieldDamage: 14 + 10 * ratio,
              percentDamage: chargeProjectileDamage(pr), projectile:true, electric:true,
              efficiency: projHit.efficiency,
              hitPoint: projHit.point }))
          playerStopS = Math.min(playerStopS, c.s);
      }
      stopS = Math.min(stopS, playerStopS);
      // Durchschlag nur bis zum Stopp-Objekt, nie dahinter.
      if (pierces) {
        for (const c of tiles.filter(c => c.kind === 'breakable' &&
            c.s <= stopS).sort((a, b) => a.s - b.s))
          breakBlockWithPiercingCharge(state, c.tile, atk);
      }
      if (stopS !== Infinity) {
        for (const c of tiles.filter(c => c.kind === 'item' &&
            c.s <= stopS))
          activateItemBlockWithAttack(state, c.tile, atk);
        if (!pierces) {
          const hit = tiles.filter(c => c.kind === 'breakable' &&
            c.s <= stopS)
            .sort((a, b) => a.s - b.s ||
              Math.abs(a.tile.ty * UNIT + UNIT / 2 - pr.y) -
              Math.abs(b.tile.ty * UNIT + UNIT / 2 - pr.y) ||
              a.tile.tx - b.tile.tx)[0];
          if (hit) hitBlockWithAttack(state, hit.tile, atk,
            `pr${pr._seq}`);
        }
        if (tiles.some(c => c.kind === 'ground' && c.s <= stopS))
          bumpMoveSound(state, 'blockbump');
        pr.life = 0;
      }
      continue;
    }
    const openedChest = activateItemBlocksInBox(state, swept, atk);
    let hitAnyFoe = false;
    for (const foe of state.players.filter(pl=>pl.id!==pr.owner&&!pl.out)) {
    const fx = nearestLoopX(foe.x, pr.x);
    const box = swept;
    if (pr.life > 0 && overlap(box, playerBodyBox(foe, fx, state))) {
      const ratio = pr.kind === 'charge'
        ? (pr.ratio ?? (pr.full ? 1 : 0)) : 0;
      const projHit = hitEfficiencyForBox(box, foe, fx, state);
      const knock = pr.kind === 'airthrowball'
        ? { x:560, y:-280, grabThrow:true, throwStun:0.38,
            percentDamage:AIR_GRAB_SPEC.throwDamage }
        : pr.kind === 'missile'
        ? { x:460, y:-280, shieldDamage:18, percentDamage:DAMAGE_SPEC.missile, projectile:true,
            efficiency:projHit.efficiency, hitPoint:projHit.point }
        : { x:430 + 190 * ratio, y:-300,
            shieldDamage:14 + 10 * ratio,
            projectile:true, electric:pr.kind==='charge', percentDamage:clampPercentDamage(pr.percentDamage ??
              (pr.full ? PERCENT_SPEC.maxDamage : 60 * ratio)),
            efficiency:projHit.efficiency, hitPoint:projHit.point };
      if (hurt(state, atk, foe, Math.sign(pr.vx), knock)) {
        pr.life = 0; hitAnyFoe = true;
      }
    }
    }
    if (openedChest && !hitAnyFoe) pr.life = 0; // an Truhe gestoppt
    const tile = blockAt(Math.floor(pr.x/UNIT), Math.floor(pr.y/UNIT));
    if (tile && pr.life > 0) {
      // Projektil-Treffer zaehlt (Leon 20:30): Rakete/
      // Ladungsschuss reissen an bzw. brechen beim 2. Mal.
      // Truhe wird aktiviert (21:32), nie zerstoert.
      if (tile.ch === '?') activateItemBlockWithAttack(state, tile, atk);
      else if (isBreakableBlock(tile))
        hitBlockWithAttack(state, tile, atk,
          `pr${pr._seq}`);
      else bumpMoveSound(state, 'projectilewall');
      pr.life = 0;
    }
  }
  state.projectiles = state.projectiles.filter(pr => pr.life > 0);
  // Bomben (Spezial runter): fallen, Zuender, Explosion mit
  // sichtbarem Radius = Treffer-Radius. Gegner bekommt Schaden,
  // der Werfer nur den Bomben-Sprung nach oben (kein Schaden).
  if (!state.bombs) state.bombs = [];
  if (!state.explosions) state.explosions = [];
  for (const bo of state.bombs) {
    if (bo._seq == null) bo._seq = (state._projSeq = (state._projSeq || 0) + 1);
    bo.fuse -= dt; bo.vy = Math.min(800, bo.vy + 1500*dt);
    bo.x = wrapX(bo.x + bo.vx*dt); bo.y += bo.vy*dt;
    const tile = blockAt(Math.floor(bo.x/UNIT), Math.floor((bo.y+bo.r)/UNIT));
    if (tile && bo.vy > 0) { if (bo.vy > 240)
        bumpMoveSound(state, 'bombbounce');
      bo.y = Math.floor((bo.y+bo.r)/UNIT)*UNIT - bo.r; bo.vy *= -0.35; bo.vx *= 0.7; }
    if (bo.fuse <= 0) {
      const R = 54;
      hitBlocksInBox(state, { x: bo.x - R, y: bo.y - R, w: R * 2, h: R * 2 },
        state.players[bo.owner], `bomb${bo._seq}`);
      state.explosions.push({ x:bo.x, y:bo.y, r:R, t:0.28 });
      bumpMoveSound(state, 'explosion');
      const atk = state.players[bo.owner];
      for (const foe of state.players.filter(pl=>pl.id!==bo.owner&&!pl.out)) {
        const fx = nearestLoopX(foe.x + foe.w/2, bo.x);
        if (Math.hypot(fx-bo.x, foe.y+foe.h/2-bo.y) <= R + 18) {
          const bombHit = hitEfficiencyForCircle({x:bo.x,y:bo.y}, R, foe, foe.x, state);
          hurt(state, atk, foe, Math.sign(fx-bo.x)||atk.face,
            {x:380,y:-460,shieldDamage:24,percentDamage:DAMAGE_SPEC.bomb,
             efficiency:bombHit.efficiency,hitPoint:bombHit.point});
        }
      }
      const ax = nearestLoopX(atk.x + atk.w/2, bo.x);
      if (Math.hypot(ax-bo.x, atk.y+atk.h/2-bo.y) <= R + 18 && atk.invuln <= 0) {
        atk.vy = Math.min(atk.vy, -520); atk.grounded = false;
        atk.airJump = true; if (!atk.football) atk.screwUsed = false;
      }
    }
  }
  state.bombs = state.bombs.filter(bo => bo.fuse > 0);
  for (const ex of state.explosions) ex.t -= dt;
  state.explosions = state.explosions.filter(ex => ex.t > 0);
  for (let ai=0; ai<state.players.length; ai++)
  for (let bi=ai+1; bi<state.players.length; bi++) {
  const a = state.players[ai], b = state.players[bi];
  if (a.out || b.out || a.respawnWaitT > 0 || b.respawnWaitT > 0) continue;
  const bNearX = nearestLoopX(b.x, a.x);
  // Push-Collision = Physik-Kapsel (36x96), nicht die
  // Modell-Hurtbox: sonst druecken sich Capes/Arme schon
  // 65 px vor Kontakt auseinander (Audit A). Kopf fuer
  // Stomp/Pound ist die sichtbare Modell-Oberkante.
  const aBox = { x:a.x, y:a.y, w:a.w, h:a.h };
  const bBox = { x:bNearX, y:b.y, w:b.w, h:b.h };
  const aModel = playerBodyBox(a, a.x, state), bModel = playerBodyBox(b, bNearX, state);
  const linked = a.holding || b.holding || a.heldBy >= 0 || b.heldBy >= 0 ||
    a.screwStunT > 0 || b.screwStunT > 0 || a.coffinT > 0 || b.coffinT > 0 ||
    a.dodgeT > 0 || b.dodgeT > 0 || a.throwStunT > 0 || b.throwStunT > 0 ||
    (a.knockFlightT||0) > 0 || (b.knockFlightT||0) > 0; // Wurf/Flug: keine Separation gegen Knockback
  const headNear = (top, bot) =>
    top.x + top.w > bot.x && top.x < bot.x + bot.w;
  if (!linked && (overlap(aBox, bBox) ||
      (headNear(aBox, bModel) && a.y + a.h > bModel.y &&
        a.y + a.h - bModel.y < 46) ||
      (headNear(bBox, aModel) && b.y + b.h > aModel.y &&
        b.y + b.h - aModel.y < 46))) {
    // Slide hat Vorrang vor dem Stomp: er trifft mit der liegenden Form,
    // statt dass der Angreifer vom Kopf abprallt.
    const aDair = a.attackT > 0 && ['slide','dair'].includes(a.attackKind);
    const bDair = b.attackT > 0 && ['slide','dair'].includes(b.attackKind);
    // Axttritt/Bohrtritt/Fussball sind Anti-Air: sie schuetzen den
    // Kopf (Slide ist tief, kein Anti-Air).
    const aAntiAir = a.attackT > 0 && ['upswing','upwhirl','screw'].includes(a.attackKind);
    const bAntiAir = b.attackT > 0 && ['upswing','upwhirl','screw'].includes(b.attackKind);
    // Koepfe zaehlen fuer den Fussball nicht als Oberflaeche
    // (Leon): kein Stomp-Absprung, keine Rueckverwandlung.
    const aStomp = !a.football && !aDair && !bAntiAir && !b.airSpikeImpact && a.vy > 120 && // online-130: Spike-Opfer nicht stompen, Schaden erst Aufprall
      a.y + a.h - bModel.y < 30 && a.y < bModel.y;
    const bStomp = !b.football && !bDair && !aAntiAir && !a.airSpikeImpact && b.vy > 120 &&
      b.y + b.h - aModel.y < 30 && b.y < aModel.y;
    // Stampfattacke im Sturz auf den Kopf: 24 % Schaden, Abpraller,
    // kein Weiterstampfen durch den Gegner. Schild blockt sie
    // wie jeden normalen Angriff (nur Grab kontert).
    const aPound = a.poundPhase === 'fall' && a.y < bModel.y && a.y + a.h - bModel.y < 46;
    const bPound = b.poundPhase === 'fall' && b.y < aModel.y && b.y + b.h - aModel.y < 46;
    if (aPound) {
      const hit = hitEfficiencyForPoint({x:a.x+a.w/2,y:a.y+a.h}, b, bNearX);
      const res = hurt(state, a, b, a.face,
        { x: 300, y: -220, percentDamage: POUND_SPEC.headPercentDamage, shieldDamage: 20, poundHead: true,
          efficiency:hit.efficiency, hitPoint:hit.point });
      if (res) { a.poundPhase = ''; a.poundT = 0; a.vy = res === 'blocked' ? -420 : -620; }
    } else if (bPound) {
      const hit = hitEfficiencyForPoint(
        {x:nearestLoopX(b.x+b.w/2,a.x+a.w/2),y:b.y+b.h}, a);
      const res = hurt(state, b, a, b.face,
        { x: 300, y: -220, percentDamage: POUND_SPEC.headPercentDamage, shieldDamage: 20, poundHead: true,
          efficiency:hit.efficiency, hitPoint:hit.point });
      if (res) { b.poundPhase = ''; b.poundT = 0; b.vy = res === 'blocked' ? -420 : -620; }
    }
    else if (aStomp) {
      const hit = hitEfficiencyForPoint({x:a.x+a.w/2,y:a.y+a.h}, b, bNearX);
      if (hurt(state, a, b, a.face, { percentDamage: DAMAGE_SPEC.stomp, stompHead: true,
        efficiency:hit.efficiency, hitPoint:hit.point })) a.vy = -560;
    } else if (bStomp) {
      const hit = hitEfficiencyForPoint(
        {x:nearestLoopX(b.x+b.w/2,a.x+a.w/2),y:b.y+b.h}, a);
      if (hurt(state, b, a, b.face, { percentDamage: DAMAGE_SPEC.stomp, stompHead: true,
        efficiency:hit.efficiency, hitPoint:hit.point })) b.vy = -560;
    }
    else {
      // Leichte Collision (Leon): minimal ineinander clippen
      // (wenige px bleiben), dann sofort auseinander druecken,
      // zurueck in die Richtung, aus der man kam.
      const overlapX = Math.min(aBox.x + aBox.w, bBox.x + bBox.w) -
        Math.max(aBox.x, bBox.x);
      const push = Math.max(0, (overlapX - ATTACK_SPEC.playerClip) / 2);
      const dirAB = Math.sign((bNearX + b.w/2) - (a.x + a.w/2)) ||
        (a.vx > 0 ? 1 : a.vx < 0 ? -1 : a.face);
      if (push > 0) {
        a.x = wrapX(a.x - dirAB * push);
        b.x = wrapX(b.x + dirAB * push);
      }
      if (Math.sign(a.vx) === dirAB) a.vx = -dirAB * ATTACK_SPEC.playerPush;
      if (Math.sign(b.vx) === -dirAB) b.vx = dirAB * ATTACK_SPEC.playerPush;
      if (a.football && a.vy > 120 && a.y < b.y) a.vx = -dirAB * ATTACK_SPEC.playerPush;
      if (b.football && b.vy > 120 && b.y < a.y) b.vx = dirAB * ATTACK_SPEC.playerPush;
    }
  }
  }
  // Nach jeder Positionsaenderung (Clash, Grab, Screw-Pull,
  // Loop-Seam, Verwandlung): niemand bleibt im Terrain.
  for (const pl of state.players) if (!pl.out)
    resolveTerrainOverlap(state, pl);
  return state;
}

/* ---------------- Browser ---------------- */
if (typeof document !== 'undefined') {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let state = makeState('cpu', { map: 'Grasland' });
  let paused = true; // Menues (1.0) steuern Start/Pause
  let onlineSync = null; // Lockstep-Session (online-2)
  let resultShown = false;
  const photoCam = { active:false, x:640, y:360, zoom:1, yaw:0, pitch:0, roll:0 };
  const keys = new Set();
  const touch = { left: false, right: false, up: false, down: false, jump: false, attack: false, special: false, shield: false, grab: false, pound: false, ladder: false, sprintPulse: false, sprintHeld: false };
  let prev = [{},{},{},{}];
  let cstickState = ['','','','']; // Flick-Hysterese je Spieler
  let suppressPadJump = [false,false,false,false]; // Bestaetigen im Pause-Menue = weiter
  let graphics = { quality:'auto', zoom:1.25, touchVisibility:'auto',
    zoomByOrientation:{ landscape:1.25, portrait:FOV_SPECS.portrait.def },
    orientation:'landscape', hudByPlayer:normalizeHudByPlayer() };
  // Geraet pro Spieler (Leon): Verbundener Controller blendet die
  // Touch-Knoepfe sofort aus, auch ohne Druck. Touch bringt sie
  // zurueck und bleibt sichtbar, bis dieser Spieler den Controller
  // benutzt oder er neu verbunden wird. Darum Connect als Ereignis
  // auswerten, nicht jeden Frame bloss 'verbunden' erzwingen.
  let activeDevices = ['touch','controller','controller','controller'];
  let assignedPadKeys = [null, null];
  let inputMode = 'keyboard-controller';
  try { if (JSON.parse(localStorage.getItem('snr2-inputMode') || 'null') === 'controller')
    inputMode = 'controller'; } catch {}
  let deviceAssign = defaultDeviceAssign(inputMode);
  try { deviceAssign = normalizeDeviceAssign(
    JSON.parse(localStorage.getItem('snr2-deviceAssign') || 'null'),
    inputMode); } catch {}
  const saveDeviceAssign = () => { try {
    localStorage.setItem('snr2-deviceAssign',
      JSON.stringify(deviceAssign)); } catch {} };
  const connectedPadList = () => [...(navigator.getGamepads
    ? [...navigator.getGamepads()] : []), directPad()]
    .filter(Boolean);
  const assignedPad = (player, pads = connectedPadList()) => {
    const assign = deviceAssignFor(player, deviceAssign,
      state.mode, inputMode, pads.length);
    return assign.padIndex >= 0 ? pads[assign.padIndex] || null : null;
  };
  const padKey = pad => pad ? `${pad.index}:${pad.id}` : null;
  const updateTouchDeviceVisibility = () => {
    // Controller-Verwendung erkennen: gedrueckter Knopf oder
    // Stick deutlich aus der Mitte, je zugeordnetem Spieler.
    // Das blendet nach einem Touch wieder aus.
    const pads = connectedPadList();
    for (let i = 0; i < 2; i++) {
      const pad = assignedPad(i, pads);
      if (pad && ((pad.buttons || []).some(b => b?.pressed) ||
          (pad.axes || []).some(v => Math.abs(v || 0) > 0.35)))
        activeDevices[i] = touchDeviceAfterEvent(
          activeDevices[i], 'pad-input', true);
      document.body.dataset[i === 0
        ? 'controllerConnectedP1' : 'controllerConnectedP2'] =
        String(!!pad);
    }
    const visible = touchVisibilityByPlayer(activeDevices,
      state.mode, graphics.touchVisibility);
    document.body.classList.toggle('touch-device-hidden', !visible[0]);
    // Zentraler Pause-Knopf oben mittig (Leon) ist die ausdrueck-
    // liche Ausnahme: fuer jeden sichtbar/bedienbar, auch bei
    // Tastatur/Controller. Nur Pad/Aktionsknoepfe bleiben
    // Touch-Spieler-Overlay.
    // Split-Screen: Touch-Elemente nur auf der Haelfte des
    // Touch-Spielers (Touch steuert P1 = linke Haelfte).
    document.body.classList.toggle('touch-split-p1',
      state.mode === '2p' && visible[0]);
    document.body.dataset.activeDeviceP1 = activeDevices[0];
    document.body.dataset.activeDeviceP2 = activeDevices[1];
    document.body.dataset.touchVisibleP1 = String(visible[0]);
    document.body.dataset.touchVisibleP2 = String(visible[1]);
  };
  const syncConnectedControllers = ({ force = false } = {}) => {
    const pads = connectedPadList();
    for (let i = 0; i < 2; i++) {
      const pad = assignedPad(i, pads);
      const key = padKey(pad);
      if (pad && (force || key !== assignedPadKeys[i]))
        activeDevices[i] = touchDeviceAfterEvent(
          activeDevices[i], force ? 'start' : 'pad-connected', true);
      else if (!pad && assignedPadKeys[i])
        activeDevices[i] = touchDeviceAfterEvent(
          activeDevices[i], 'pad-disconnected', false);
      assignedPadKeys[i] = key;
    }
    updateTouchDeviceVisibility();
  };
  addEventListener('gamepadconnected', () =>
    syncConnectedControllers());
  addEventListener('gamepaddisconnected', () =>
    syncConnectedControllers());
  addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') {
      // Im Split zaehlt die beruehrte Haelfte. Sind die Knoepfe
      // ausgeblendet, trifft dieser erste Touch das Spielfeld,
      // zeigt sie wieder und loest keine Aktion aus.
      const player = state.mode === '2p' &&
        document.body.classList.contains('playing') &&
        !document.body.classList.contains('menu-open') &&
        e.clientX >= innerWidth / 2 ? 1 : 0;
      activeDevices[player] = touchDeviceAfterEvent(
        activeDevices[player], 'touch');
    } else if (e.pointerType === 'mouse' || e.pointerType === 'pen')
      activeDevices[0] = touchDeviceAfterEvent(
        activeDevices[0], 'keyboard'); // Maus = Tastatur-Spieler
    updateTouchDeviceVisibility();
  }, true);
  // Beim Laden bereits verbundener Controller: sofort ausblenden.
  syncConnectedControllers({ force: true });
  let mapPreviewOn = false, mapPreviewPrev = false;
  let camX = null; // P1/Foto, kontinuierlich (kein Teleport)
  let camXs = [null,null,null,null]; // eigene Kamera je Spieler (2P)
  let camY = 0; let camYs = [0,0,0,0]; // vertikal exakt zentriert
  let view = { player:0, x:0, y:0, w:1280, h:720 };
  // Portrait-Optimierung (Leon): Canvas-Seitenverhaeltnis folgt
  // dem Display, statt 1280x720 ins Hochformat zu quetschen.
  // Beim Drehen wechselt das FOV auf den gespeicherten Wert der
  // jeweiligen Ausrichtung (horizontal 50-160%, vertikal 20-160%).
  let lastFrameAt = performance.now(), renderRepairs = 0,
    repairQueued = false;
  // Leon 2026-12-29 22:01: Bugs, die nur Drehen heilte,
  // endgueltig fixen. Drei Ursachenklassen geschlossen:
  // 1) Verlorene Resize-Events (iOS Toolbar/Miniplayer/
  //    Tastatur/Rotation): ResizeObserver auf Stage/Frame
  //    plus Watchdog-Messung alle 250 ms gegen die zuletzt
  //    angewendete Groesse - kein Event muss mehr ankommen.
  // 2) Events waehrend eines gequeueten Resize wurden
  //    verworfen (resizeQueued): jetzt Pending-Flag, der
  //    letzte Zustand wird immer noch einmal angewendet.
  // 3) Watchdog mass nur RAF: warf draw() jeden Frame, blieb
  //    das Standbild. Jetzt zaehlt der letzte erfolgreich
  //    fertig gezeichnete Frame (lastDrawOkAt).
  let lastDrawOkAt = performance.now(), drawErrorCount = 0,
    appliedStageSize = null, lastRepairAt = 0;
  function resetCanvasContext() {
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.shadowBlur = 0; ctx.filter = 'none';
      ctx.imageSmoothingEnabled = true;
    } catch {}
  }
  function measureStageSize() {
    const rect = document.getElementById('stage')
      ?.getBoundingClientRect?.();
    const vv = window.visualViewport;
    return sanitizeStageSize(rect?.width, rect?.height,
      vv?.width, vv?.height, innerWidth, innerHeight);
  }
  function repairRender(reason = 'watchdog') {
    renderRepairs++;
    lastRepairAt = performance.now();
    document.body.dataset.renderRepairs = String(renderRepairs);
    document.body.dataset.lastRenderRepair = reason;
    try {
      if (state?.players)
        state.players.forEach((p, i) => sanitizePlayerForRender(p, i));
      camX = null; camXs = [null,null,null,null];
      camY = 0; camYs = [0,0,0,0]; acc = 0; last = performance.now();
      // Canvas nur bei echter Groessenabweichung oder
      // Kontextverlust zuruecksetzen: Force-Resize bei jeder
      // Reparatur loeschte das Bild und konnte selbst als
      // Flackern/Standbild wirken.
      const mismatch = viewportMismatch(appliedStageSize,
        measureStageSize());
      resizeCanvasToStage(mismatch ||
        reason === 'contextlost' || reason === 'contextrestored');
      resetCanvasContext();
      if (state) draw();
      lastFrameAt = performance.now();
    } catch (err) {
      drawErrorCount++;
      document.body.dataset.drawErrors = String(drawErrorCount);
      document.body.dataset.lastDrawError =
        String(err?.message || err).slice(0, 160);
      resetCanvasContext();
      // Nie das alte Standbild stehen lassen: sichtbarer
      // Reparatur-Frame statt eingefrorenem Bild.
      try {
        ctx.fillStyle = '#0e1626';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#f97316';
        ctx.font = 'bold 28px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('Bild wird repariert …',
          canvas.width / 2, canvas.height / 2);
        lastDrawOkAt = performance.now();
      } catch {}
    }
  }
  function resizeCanvasToStage(force = false) {
    const stageSize = measureStageSize();
    const size = canvasSizeForStage(stageSize.width, stageSize.height);
    if (force || Math.abs(canvas.width - size.width) > 1 ||
        Math.abs(canvas.height - size.height) > 1) {
      // Canvas-Resize setzt Kontext komplett zurueck: danach
      // Transform/Alpha explizit sauber, sonst Standbild/Clip.
      canvas.width = size.width; canvas.height = size.height;
      const game3d = document.getElementById('game3d');
      if (game3d) { game3d.width = size.width; game3d.height = size.height; }
      resetCanvasContext();
    }
    appliedStageSize = { width: stageSize.width,
      height: stageSize.height };
    if (graphics.orientation !== size.orientation) {
      graphics.orientation = size.orientation;
      graphics.zoom = graphics.zoomByOrientation[size.orientation];
      document.body.dataset.orientation = size.orientation;
      document.body.dataset.cameraZoom = String(graphics.zoom);
      dispatchEvent(new CustomEvent('snr-orientation',
        { detail:{ orientation:size.orientation, zoom:graphics.zoom,
          width:stageSize.width, height:stageSize.height } }));
    }
    document.body.dataset.orientation = size.orientation;
    document.body.dataset.canvasSize = `${canvas.width}x${canvas.height}`;
    document.body.dataset.viewportSize =
      `${Math.round(stageSize.width)}x${Math.round(stageSize.height)}`;
    document.body.dataset.viewportSource = stageSize.source;
    return size;
  }
  resizeCanvasToStage();
  // Orientierung haerten (Leon, 2026-12-29): Drehen darf nie
  // etwas reparieren muessen und nie etwas kaputt machen.
  // Bei jedem Resize/Orientierungswechsel: Canvas+FOV korrekt,
  // Kamera neu zentrieren, haengende Inputs loesen (stuck),
  // Touch-Sichtbarkeit neu bewerten. iOS meldet die neue
  // Viewport-Groesse oft erst verzoegert -> nachziehen, aber
  // kein Event geht mehr verloren (Pending statt Verwerfen).
  let lastOrientation = graphics.orientation, resizeQueued = false,
    resizePending = false, resizeToken = 0;
  function applyResize() {
    const size = resizeCanvasToStage();
    if (size.orientation !== lastOrientation) {
      lastOrientation = size.orientation;
      camX = null; camXs = [null,null,null,null];
      camY = 0; camYs = [0,0,0,0];
      clearInputs();
    }
    updateTouchDeviceVisibility();
    resetCanvasContext();
    try { if (state) draw(); }
    catch { repairRender('resize-draw'); }
    lastFrameAt = performance.now();
  }
  function handleResize() {
    if (resizeQueued) { resizePending = true; return; }
    resizeQueued = true;
    const token = ++resizeToken;
    requestAnimationFrame(() => {
      if (token !== resizeToken) return;
      resizeQueued = false;
      applyResize();
      if (resizePending) { resizePending = false; handleResize(); }
    });
    // RAF selbst kann auf iOS haengen: Fallback wendet den
    // dann aktuellen Stand trotzdem an (nicht nur Reparatur).
    setTimeout(() => {
      if (token === resizeToken && resizeQueued) {
        resizeQueued = false; resizeToken++;
        applyResize();
        if (resizePending) { resizePending = false; handleResize(); }
      }
    }, 350);
  }
  addEventListener('resize', handleResize);
  addEventListener('orientationchange', () => {
    handleResize();
    setTimeout(handleResize, 60);
    setTimeout(handleResize, 280);
    setTimeout(handleResize, 600);
  });
  window.visualViewport?.addEventListener?.('resize', handleResize);
  window.visualViewport?.addEventListener?.('scroll', handleResize);
  // ResizeObserver: meldet jede echte Layout-Aenderung der
  // Stage, auch wenn iOS kein Window-Resize feuert
  // (Toolbar ein-/ausfahren, Miniplayer, Tastatur, Split).
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => handleResize());
    for (const id of ['stage', 'frame']) {
      const el = document.getElementById(id);
      if (el) ro.observe(el);
    }
  }
  addEventListener('pageshow', () => repairRender('pageshow'));
  addEventListener('focus', () => {
    if (renderWatchdogDecision(lastFrameAt, performance.now(),
        { lastDrawOkAt }) === 'repair') repairRender('focus');
    else handleResize();
  });
  for (const el of [canvas, document.getElementById('game3d')]) {
    el?.addEventListener?.('contextlost', e => {
      e.preventDefault(); repairRender('contextlost'); });
    el?.addEventListener?.('contextrestored',
      () => repairRender('contextrestored'));
  }
  // Watchdog unabhaengig von RAF und von Events: misst die
  // Stage selbst und vergleicht mit dem angewendeten Stand.
  // Verlorenes Resize-Event, falsches Seitenverhaeltnis,
  // haengendes RAF oder dauerhaft werfendes draw() werden
  // ohne Drehen geheilt. Scroll-/Zoom-Versatz der Seite
  // (iOS-Pinch/Tastatur) wird auf 0 zurueckgesetzt, solange
  // kein Textfeld fokussiert ist.
  setInterval(() => {
    if (document.hidden) return;
    const now = performance.now();
    const vv = window.visualViewport;
    const editable = ['INPUT','TEXTAREA','SELECT']
      .includes(document.activeElement?.tagName) ||
      document.activeElement?.isContentEditable;
    if (!editable && (Math.abs(scrollX) > 1 ||
        Math.abs(scrollY) > 1 ||
        (vv && (Math.abs(vv.offsetLeft) > 1 ||
          Math.abs(vv.offsetTop) > 1)))) {
      scrollTo(0, 0);
      handleResize();
    }
    if (viewportMismatch(appliedStageSize, measureStageSize()))
      handleResize();
    if (renderWatchdogDecision(lastFrameAt, now,
        { visible: true, lastDrawOkAt }) === 'repair' &&
        now - lastRepairAt > 700)
      repairRender('watchdog');
  }, 250);

  // Inputs duerfen nie gelockt bleiben (Leon): Pause/Menue versteckt
  // die Touch-Ebene, waehrend Finger noch drauf sind -> pointerup
  // kommt dann nie am Button an. Deshalb: Pointer je Button
  // tracken, Loslassen global hoeren, und bei Pause/Resume/Start/
  // Blur alles zuruecksetzen (clearInputs weiter unten).
  const touchPointers = new Map(); // pointerId -> Aktion
  const playingNow = () => !paused && !photoCam.active &&
    !window.__snrChatOpen &&
    !document.body.classList.contains('menu-open');
  addEventListener('keydown', e => {
    // Textfelder (Live-TTS!) behalten Leerzeichen/Pfeile: sonst
    // frisst preventDefault alle Leerzeichen (Leon online-41).
    const t = e.target;
    if (t && (['INPUT','TEXTAREA','SELECT'].includes(t.tagName) ||
        t.isContentEditable)) return;
    activeDevices[0] = touchDeviceAfterEvent(activeDevices[0], 'keyboard');
    updateTouchDeviceVisibility();
    // Tasten im Menue/Pause nicht als Spiel-Input sammeln
    if (playingNow()) keys.add(e.code);
    if (['ArrowUp','ArrowDown','Space'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  // Komplette Tastenbelegung wie 1.0 (Leon): gespeichert im
  // Editor (menus.js, 'snr2-bindings' v2), hier wirklich aktiv
  // fuer Spieler 1+2: Tastatur+Maus+Controller je Spieler,
  // Mehrfach, Deadzone/Kalibrierung, Sprint Toggle/Halten.
  // Rechtsklick belegbar, Kontextmenue per browser-guard.js aus.
  const BIND_ACTIONS=['Links','Rechts','Oben','Unten','Sprung',
    'Schnellangriff','Spezialangriff','Schild','Greifen',
    'Stampfattacke','Leiter','Sprint','Pause','Chat'];
  const defaultKeyBinds=()=>[
    {Links:['KeyA'],Rechts:['KeyD'],Oben:['KeyW'],Unten:['KeyS'],
     Sprung:['Space','KeyW'],Schnellangriff:['KeyF'],
     Spezialangriff:['KeyG'],Schild:['KeyH'],Greifen:['KeyJ'],
     Stampfattacke:['KeyK'],Leiter:['KeyE'],Sprint:['ShiftLeft'],Pause:['KeyP'],Chat:['KeyT']},
    {Links:['ArrowLeft'],Rechts:['ArrowRight'],Oben:['ArrowUp'],
     Unten:['ArrowDown'],Sprung:['ArrowUp'],Schnellangriff:['Period'],
     Spezialangriff:['Slash'],Schild:['Comma'],Greifen:['KeyM'],
     Stampfattacke:['KeyN'],Leiter:['KeyB'],Sprint:['ShiftRight'],Pause:['Numpad0'],Chat:['KeyT']},
    {Stampfattacke:['Digit1'],Leiter:['Digit3']},{Stampfattacke:['Digit2'],Leiter:['Digit4']}];
  const defaultPadBinds=()=>Array.from({length:4},()=>({
    Links:[14],Rechts:[15],Oben:[12],Unten:[13],Sprung:[0],
    Schnellangriff:[2],
    Spezialangriff:[1],
    Schild:[6,7],Greifen:[4,5],
    Stampfattacke:[10],Leiter:[11],Sprint:[3],Pause:[9],Chat:[8]}));
    // Rechter Stick = Attack je Richtung (Panel, nicht
    // entbindbar, nicht in der Belegung); Klick (11) Leiter.
    // Chat (Leon online-41): Controller Minus/View/Create (8)
    // ist frei und in der Knopfbelegung aenderbar.
    // Leon: Leiter = rechter Stick reindruecken (11),
    // Stampfattacke = linker Stick reindruecken (10).
  let customBindings=null;
  const loadCustomBindings=()=>{
    let raw={};
    try{ raw=JSON.parse(localStorage.getItem('snr2-bindings')||'{}'); }
    catch{ raw={}; }
    const asArr=v=>Array.isArray(v)?v:(v===undefined||v===null?[]:[v]);
    const norm=(src,defaults)=>defaults.map((def,i)=>{
      const out={};
      for(const a of BIND_ACTIONS)
        out[a]=raw.version>=2
          ?(src?.[i]&&Object.hasOwn(src[i],a)?asArr(src[i][a])
            :[...(def[a]||[])]) // neue Aktion (Stampfattacke) migrieren
          :[...(def[a]||[]),...asArr(src?.[i]?.[a])
              .filter(v=>!(def[a]||[]).includes(v))];
      return out;
    });
    const padBinds=norm(raw.pad,defaultPadBinds());
    // Online-92: Stick-Attack-Tokens aus der Belegung
    // entfernen (nicht angezeigt, nicht loeschbar).
    padBinds.forEach(b=>{ for(const a of BIND_ACTIONS)
      b[a]=(b[a]||[]).filter(v=>!String(v).startsWith('rstick')); });
    // Migration alter Standard (Stampf=RS 11, keine Leiter):
    // nur unveraenderte Standards umstellen, eigene Belegung bleibt.
    padBinds.forEach((b,i)=>{
      const saved=raw.pad?.[i];
      if(saved&&!Object.hasOwn(saved,'Leiter')&&
         JSON.stringify(saved.Stampfattacke)==='[11]'){
        b.Stampfattacke=[10]; b.Leiter=[11];
      } else if(saved&&!Object.hasOwn(saved,'Leiter')&&
          (b.Stampfattacke||[]).includes(11)&&
          (b.Stampfattacke||[]).length>1) b.Leiter=[];
    });
    customBindings={version:2,
      key:norm(raw.key,defaultKeyBinds()),
      mouse:[0,1,2,3].map(i=>Object.fromEntries(BIND_ACTIONS.map(a=>
        [a,asArr(raw.mouse?.[i]?.[a])]))),
      pad:padBinds,
      deadzone:Array.from({length:4},(_,i)=>({
        left:raw.deadzone?.[i]?.left??0.15,
        right:raw.deadzone?.[i]?.right??0.15})),
      calibration:Array.from({length:4},(_,i)=>({
        left:{x:raw.calibration?.[i]?.left?.x||0,
              y:raw.calibration?.[i]?.left?.y||0},
        right:{x:raw.calibration?.[i]?.right?.x||0,
               y:raw.calibration?.[i]?.right?.y||0}})),
      sprintMode:raw.sprintMode==='hold'?'hold':'toggle',
      rstickAttackDirs:Array.from({length:4},(_,i)=>
        normalizeRstickDirs(raw.rstickAttackDirs?.[i],
          raw.rstickAttackMode?.[i]))};
  };
  loadCustomBindings();
  addEventListener('snr-bindings',loadCustomBindings);
  addEventListener('storage',loadCustomBindings);
  const mouseButtons=new Set();
  addEventListener('pointerdown',e=>{
    if(e.pointerType!=='mouse'||!playingNow()) return;
    if(e.target?.closest?.('#gamePauseButton')) return;
    mouseButtons.add(e.button);
  });
  for(const type of ['pointerup','pointercancel'])
    addEventListener(type,e=>{
      if(e.pointerType==='mouse') mouseButtons.delete(e.button);
    });
  const boundMouse=(action,player=0)=>
    (customBindings.mouse[player]?.[action]||[])
      .some(b=>mouseButtons.has(b));
  const boundKey=(action,player=0)=>
    (customBindings.key[player]?.[action]||[])
      .some(code=>keys.has(code));
  const connectedPads=()=>[...(navigator.getGamepads?
    [...navigator.getGamepads()]:[]),directPad()]
    .filter(Boolean);
  document.querySelectorAll('[data-touch]').forEach(btn => {
    const k = btn.dataset.touch;
    const on = e => { e.preventDefault(); e.stopPropagation();
      if (!playingNow()) return; // kein Sprint-Puls aus dem Menue
      touchPointers.set(e.pointerId, k);
      // Sprint ist ein Toggle: ein Tipp schaltet um (Leuchten in draw)
      if (k === 'sprint') { touch.sprintPulse = true; touch.sprintHeld = true; } else touch[k] = true; };
    const off = e => { e.preventDefault(); releaseTouchPointer(e.pointerId); };
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
    btn.addEventListener('pointerleave', off);
  });
  function releaseTouchPointer(id) {
    const k = touchPointers.get(id);
    if (k === undefined) return;
    touchPointers.delete(id);
    // Aktion nur aus, wenn kein anderer Finger sie noch haelt
    if (k === 'sprint') {
      if (![...touchPointers.values()].includes(k))
        touch.sprintHeld = false;
    } else if (![...touchPointers.values()].includes(k))
      touch[k] = false;
  }
  // Loslassen ueberall hoeren, auch wenn der Button inzwischen
  // versteckt ist (Pause) oder der Finger woanders endet.
  for (const type of ['pointerup', 'pointercancel'])
    addEventListener(type, e => {
      releaseTouchPointer(e.pointerId);
      if (e.pointerId === padPointer) resetPad();
    });
  // Dynamisches Touch-Pad: in der linken Haelfte beruehren = Pad erscheint
  // am Finger und folgt ihm; Mitte bleibt links der Bildschirmmitte.
  // Layout (Mobile Settings) bestimmt Heimat-Position/Groesse/Deckkraft.
  const padEl = document.getElementById('touchPad');
  const knobEl = document.getElementById('touchPadKnob');
  const stageEl = document.getElementById('stage');
  let padPointer = null, padCenter = null;
  function padHome() {
    const r = stageEl.getBoundingClientRect();
    const hx = Number(padEl?.dataset.homeX || 14) / 100 * r.width;
    const hy = Number(padEl?.dataset.homeY || 82) / 100 * r.height;
    return { r, x: hx, y: hy };
  }
  function placePad(cx, cy, kx = 0, ky = 0) {
    if (!padEl) return;
    padEl.style.left = cx + 'px'; padEl.style.top = cy + 'px';
    if (knobEl) knobEl.style.transform =
      `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
  }
  function resetPad() {
    padPointer = null; padCenter = null;
    touch.left = touch.right = touch.up = touch.down = false;
    padEl?.classList.remove('active');
    const { r, x, y } = padHome();
    const radius = (padEl?.offsetWidth || 110) / 2;
    const c = clampTouchPadCenter(x, y, r.width, r.height, radius);
    placePad(c.x, c.y);
  }
  function movePad(e) {
    const r = stageEl.getBoundingClientRect();
    const radius = (padEl?.offsetWidth || 110) / 2;
    const travel = radius * 0.55;
    let fx = e.clientX - r.left, fy = e.clientY - r.top;
    // Pad folgt dem Finger, wenn er ueber den Knopf-Weg hinaus zieht
    let dx = fx - padCenter.x, dy = fy - padCenter.y;
    const dist = Math.hypot(dx, dy);
    if (dist > travel) {
      padCenter = clampTouchPadCenter(
        fx - dx / dist * travel, fy - dy / dist * travel,
        r.width, r.height, radius);
      dx = fx - padCenter.x; dy = fy - padCenter.y;
    }
    const v = touchPadVector(dx, dy, travel);
    touch.left = v.left; touch.right = v.right; touch.up = v.up; touch.down = v.down;
    placePad(padCenter.x, padCenter.y, v.knobX, v.knobY);
  }
  const padZone = document.getElementById('touchPadZone');
  padZone?.addEventListener('pointerdown', e => {
    if (paused || photoCam.active || padPointer !== null) return;
    if (document.body.classList.contains('menu-open')) return;
    e.preventDefault();
    const r = stageEl.getBoundingClientRect();
    if (e.clientX - r.left >= r.width / 2) return; // nie ueber die Mitte
    padPointer = e.pointerId;
    padZone.setPointerCapture?.(e.pointerId);
    const radius = (padEl?.offsetWidth || 110) / 2;
    padCenter = clampTouchPadCenter(e.clientX - r.left, e.clientY - r.top,
      r.width, r.height, radius);
    padEl?.classList.add('active');
    movePad(e);
  });
  padZone?.addEventListener('pointermove', e => {
    if (e.pointerId === padPointer) { e.preventDefault(); movePad(e); }
  });
  for (const type of ['pointerup', 'pointercancel'])
    padZone?.addEventListener(type, e => {
      if (e.pointerId === padPointer) resetPad();
    });
  addEventListener('resize', () => { if (padPointer === null) resetPad(); });
  resetPad();
  // Alles loslassen: Richtung (Pad/Tasten), Ducken, Sprung,
  // Angriff, Sprint-Puls. Nur der Sprint selbst darf gelockt
  // bleiben (Leon): einmal druecken = dauerhaft an, bis erneut
  // gedrueckt wird. Der Sprint-Knopf bleibt im Spiel immer
  // tippbar, alle anderen Inputs sind frei.
  function clearInputs() {
    keys.clear();
    touch.left = touch.right = touch.up = touch.down = touch.jump = touch.attack = touch.special = touch.shield = touch.grab = touch.pound = false;
    touch.sprintPulse = false; touch.sprintHeld = false;
    touchPointers.clear();
    mouseButtons.clear();
    resetPad();
  }
  // App-Wechsel / Fensterwechsel: keyup/pointerup kann fehlen
  addEventListener('blur', clearInputs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInputs();
    else repairRender('visible');
  });

  function readRaw(i) {
    // Chat offen (Leon online-41): Tippen loest keine
    // Spiel-Inputs aus, auch nicht per Controller/Touch.
    if (window.__snrChatOpen) { cstickState[i]='held'; return {
      left:false,right:false,up:false,down:false,jump:false,
      quick:false,special:false,attack:false,shield:false,
      grab:false,pound:false,ladder:false,sprint:false,
      cstickLeft:false,cstickRight:false,cstickUp:false,cstickDown:false,cstickHeld:false,cstickHeavy:false,
      sprintHeld:false,sprintHoldMode:false }; }
    // Zuordnung (Leon): Tastatur+Maus immer P1; im 2P-Modus ist
    // der erste gelistete Controller P2, der zweite P3 usw.
    // Touch bleibt P1. Zwei Knoepfe strikt getrennt.
    const padsNow=connectedPads();
    const assign=deviceAssignFor(i,deviceAssign,state.mode,inputMode,
      padsNow.length);
    const touchHere=assign.touch;
    const pad=assign.padIndex>=0
      ?padsNow[assign.padIndex]||null:null;
    const dz=customBindings.deadzone[i]||{left:0.15,right:0.15};
    const cal=customBindings.calibration[i]||
      {left:{x:0,y:0},right:{x:0,y:0}};
    const axis=(raw,offset,dead)=>{
      const v=(raw||0)-offset;
      return Math.abs(v)<=dead?0:v;
    };
    const ax=axis(pad?.axes?.[0],cal.left.x,dz.left);
    const ay=axis(pad?.axes?.[1],cal.left.y,dz.left);
    const rx=axis(pad?.axes?.[2],cal.right.x,dz.right);
    const ry=axis(pad?.axes?.[3],cal.right.y,dz.right);
    const stick={stickLeft:ax<-0.55,stickRight:ax>0.55,
      stickUp:ay<-0.55,stickDown:ay>0.55};
    // Analoge Trigger (GameCube L/R) zaehlen ab 35 % Weg, auch
    // wenn der Browser pressed erst beim digitalen Klick setzt.
    const padBtn=b=>!!pad?.buttons?.[b]?.pressed||
      (pad?.buttons?.[b]?.value||0)>0.35;
    const boundPad=action=>(customBindings.pad[i]?.[action]||[])
      .some(b=>typeof b==='number'?padBtn(b):!!stick[b]);
    const held=action=>(assign.keyboardMouse&&
        (boundKey(action,i)||boundMouse(action,i)))||
      boundPad(action);
    // Schnell-Knopf: rechter Stick ist Flick (unten).
    const quickKey=(assign.keyboardMouse&&
        (boundKey('Schnellangriff',i)||boundMouse('Schnellangriff',i)))||
      (customBindings.pad[i]?.Schnellangriff||[])
        .some(b=>typeof b==='number'?padBtn(b)
          :!String(b).startsWith('rstick')&&!!stick[b]);
    const flick=rightStickQuickDirection(rx,ry,cstickState[i],dz.right);
    cstickState[i]=flick.state;
    // Nicht entbindbar: Flick loest immer aus, Modus je
    // Richtung aus dem Panel (Auto-Save je Spieler).
    const cstickDir=pad?flick.pressed:'';
    const cstickHeldDir=pad&&!cstickDir?flick.heldDir:'';
    const cstickSide=pad?(flick.diagonalSide||flick.heldSide||0):0;
    const cstickMode=rstickModeForDir(
      customBindings.rstickAttackDirs?.[i],cstickDir);
    const specialKey=(assign.keyboardMouse&&
        (boundKey('Spezialangriff',i)||boundMouse('Spezialangriff',i)))||
      (customBindings.pad[i]?.Spezialangriff||[])
        .some(b=>typeof b==='number'?padBtn(b)
          :!String(b).startsWith('rstick')&&!!stick[b]);
    const attackKey=quickKey||specialKey;
    const up=held('Oben')||(touchHere&&touch.up)||ay<-0.55;
    // W/Oben + Angriff springt nicht erst los (Richtungs-Schlag):
    // Sprung zaehlt nur ueber eine Eingabe, die nicht zugleich
    // Oben ist, oder ohne Angriff.
    const upInputs=new Set([...(customBindings.key[i]?.Oben||[]),
      ...(customBindings.mouse[i]?.Oben||[]),
      ...(customBindings.pad[i]?.Oben||[])]);
    const jumpDistinct=(assign.keyboardMouse&&(
      (customBindings.key[i]?.Sprung||[])
        .some(c=>keys.has(c)&&!upInputs.has(c))||
      (customBindings.mouse[i]?.Sprung||[])
        .some(b=>mouseButtons.has(b)&&!upInputs.has(b))))||
      (customBindings.pad[i]?.Sprung||[])
        .some(b=>!upInputs.has(b)&&(typeof b==='number'
          ?padBtn(b):!!stick[b]));
    let jump=(held('Sprung')&&(!attackKey||jumpDistinct))||
      (touchHere&&touch.jump);
    let special=specialKey||(touchHere&&touch.special);
    if(suppressPadJump[i]){
      // Bestaetigen im Pause-Menue = weiter, kein Sprung/Spezial
      // (je Spieler, bis seine Knoepfe losgelassen sind)
      if(!held('Sprung')&&!held('Spezialangriff'))
        suppressPadJump[i]=false;
      else{ jump=touchHere&&touch.jump; special=touchHere&&touch.special; }
    }
    const sprintBind=held('Sprint');
    return {
      left:held('Links')||(touchHere&&touch.left)||ax<-0.35,
      right:held('Rechts')||(touchHere&&touch.right)||ax>0.35,
      up,
      down:held('Unten')||(touchHere&&touch.down)||ay>0.55,
      jump,
      quick:quickKey||(touchHere&&touch.attack)||
        (!!cstickDir&&cstickMode==='quick'),
      special:special||(!!cstickDir&&cstickMode==='heavy'),
      attack:quickKey||(touchHere&&touch.attack)||
        (!!cstickDir&&cstickMode==='quick'),
      cstickLeft:(cstickDir||cstickHeldDir)==='left'||cstickSide<0,
      cstickRight:(cstickDir||cstickHeldDir)==='right'||cstickSide>0,
      cstickUp:(cstickDir||cstickHeldDir)==='up',
      cstickDown:(cstickDir||cstickHeldDir)==='down',
      cstickHeld:!!cstickHeldDir,
      cstickHeavy:!!cstickDir&&cstickMode==='heavy',
      shield:held('Schild')||(touchHere&&touch.shield),
      grab:held('Greifen')||(touchHere&&touch.grab),
      pound:held('Stampfattacke')||(touchHere&&touch.pound),
      ladder:held('Leiter')||(touchHere&&touch.ladder),
      sprint:sprintBind||(touchHere&&touch.sprintPulse),
      sprintHeld:sprintBind||(touchHere&&touch.sprintHeld),
      sprintHoldMode:customBindings.sprintMode==='hold',
    };
  }
  function readInput(i) {
    const cur = readRaw(i);
    if (i === 0) touch.sprintPulse = false;
    const out = { ...cur, jumpPressed: cur.jump && !prev[i].jump,
      quickPressed: cur.quick && !prev[i].quick,
      specialPressed: cur.special && !prev[i].special,
      shieldPressed: cur.shield && !prev[i].shield,
      grabPressed: cur.grab && !prev[i].grab,
      poundPressed: cur.pound && !prev[i].pound,
      ladderPressed: cur.ladder && !prev[i].ladder,
      attackPressed: cur.quick && !prev[i].quick,
      sprintPressed: cur.sprint && !prev[i].sprint };
    prev[i] = cur;
    return out;
  }
  // Online steuert das eigene Geraet den eigenen Character,
  // egal ob Touch/Tastatur/Pad als P1 oder P2 zugeordnet ist
  // (online-41: Gast mit Touch auf P2 konnte sich nicht bewegen,
  // weil nur Slot 0 gelesen wurde). Slots 0+1 OR-verknuepft.
  function readOnlineLocalInput() {
    const a = readInput(0), b = readInput(1), out = { ...a };
    for (const k of Object.keys(b)) out[k] = !!(a[k] || b[k]);
    return out;
  }

  // Dose als echtes Objekt (Zylinder mit Etikett), in der Hand
  // des Arms oder leer auf dem Boden - kein Emoji-Overlay.
  function drawCanShape(cx, cy, angle, scale = 1) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#f97316'; ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-8, -12, 16, 24, 3);
    else ctx.rect(-8, -12, 16, 24);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e5e7eb'; ctx.fillRect(-8, -12, 16, 5);
    ctx.fillStyle = '#fff7ed'; ctx.fillRect(-8, -2, 16, 8);
    ctx.fillStyle = '#ea580c';
    ctx.beginPath(); ctx.arc(0, 2, 3.2, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(-5, -10, 3, 20);
    ctx.restore();
  }
  // Eigener Power-Suit im Samus-Prinzip (keine kopierten Assets):
  // Helm mit Visier, grosse Schulterpanzer, Brustpanzer mit Kern,
  // Armkanone statt Schlagarm, Beinpanzer. P1 orange/rot wie das
  // Vorbild-Prinzip, P2 blaue Alternativ-Ruestung. Animationen =
  // Moveset-Posen, Kanonen-/Beinspitze exakt Hitbox-Laenge.
  const SUITS = [
    { armor:'#f97316', armor2:'#ea580c', helm:'#dc2626', under:'#431407',
      visor:'#4ade80', cannon:'#6b7280', cannon2:'#374151', light:'#67e8f9' },
    { armor:'#0ea5e9', armor2:'#0369a1', helm:'#7c3aed', under:'#172554',
      visor:'#facc15', cannon:'#6b7280', cannon2:'#1f2937', light:'#f0abfc' },
    { armor:'#22c55e', armor2:'#15803d', helm:'#166534', under:'#052e16',
      visor:'#fef08a', cannon:'#6b7280', cannon2:'#374151', light:'#86efac' },
    { armor:'#a855f7', armor2:'#7e22ce', helm:'#581c87', under:'#2e1065',
      visor:'#67e8f9', cannon:'#6b7280', cannon2:'#1f2937', light:'#f0abfc' },
  ];
  function drawStoredChargeBlink(x, y, p) {
    // Gespeicherte Ladung (Leon): kein Ball, Blinken vorne an
    // der Waffe. Blau = Teil-Ladung, gelb = voll; Tempo und
    // Staerke zeigen die Stufe.
    const vis = chargeVisual(p, state.t);
    if (vis.mode !== 'stored') return;
    const r = 4 + vis.ratio * 6;
    ctx.save();
    ctx.globalAlpha = 0.25 + vis.blink * 0.75;
    ctx.shadowColor = vis.color; ctx.shadowBlur = 6 + vis.blink * 14;
    ctx.fillStyle = vis.color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = vis.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r + 3 + vis.blink * 4, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, Math.max(1.6, r * -0.02), 0, 7); ctx.fill();
    ctx.strokeStyle = vis.color; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = state.t * (3 + vis.ratio * 5) + i * Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r + 5), y + Math.sin(a) * (r + 5));
      ctx.lineTo(x + Math.cos(a) * (r + 9 + vis.blink * 4),
        y + Math.sin(a) * (r + 9 + vis.blink * 4));
      ctx.stroke();
    }
    ctx.restore();
  }
  const _customImagesOuter = new Map();
  function customImage(src) {
    if (!_customImagesOuter.has(src)) {
      const img = new Image(); img.src = src;
      _customImagesOuter.set(src, img);
    }
    return _customImagesOuter.get(src);
  }
  function drawDummy(p, camX) {
    const suit = SUITS[p.id] || SUITS[0]; // Fallback-Farben (Ball/Schild)
    const baseShift = nearestLoopX(p.x, camX + view.w / 2) - p.x;
    for (const shift of [baseShift - WORLD.w, baseShift, baseShift + WORLD.w]) {
      const x = p.x + shift - camX, y = p.y;
      const cullZ = photoCam.active ? Math.max(0.05, photoCam.zoom)
        : Math.max(0.05, drawWorld.killZoom ||
          clampFov(graphics.zoom, graphics.orientation));
      const cullHalf = view.w / (2 * cullZ) + 220;
      if (x < view.w / 2 - cullHalf || x > view.w / 2 + cullHalf) continue;
      ctx.save();
      if (p.invuln > 0 && p.coffinT <= 0 && p.screwStunT <= 0 &&
          !state.killFx && Math.floor(state.t * 16) % 2)
        ctx.globalAlpha = 0.72; // nie fast unsichtbar (Leon-Bug)
      // Hit-Animation am Getroffenen (Fussball-Hits, Leon):
      // kurzes Schuetteln + Sterne, Bild stockt per Hitstop.
      const hitShake = p.hitAnimT > 0
        ? Math.sin(state.t * 90) * (p.hitPose?.shake || 4.5) *
          Math.min(1, p.hitAnimT / 0.28) * damagePoseBlend(p) : 0; // klingt sanft aus
      // Hitstop-Vibration (Sakurai): Opfer > Angreifer, Achse
      // Boden horizontal / Luft vertikal, nur Bild.
      const hsVib = hitstopVibration(state, p, cullZ);
      ctx.translate(hsVib.x, hsVib.y);
      // Clash-Vibration (Leon): der Character selbst vibriert,
      // keine Overlay-Animation.
      ctx.translate(clashVibration(p), 0);
      if (p.coffinT > 0 && state.killFx?.victimId !== p.id) {
        // Sarg statt Gegner (erst nach Kill-Inszenierung, Leon), christliches Kreuz darauf (Leon)
        const cx0 = x + p.w/2 + hitShake, top = y + 8, bot = y + p.h;
        ctx.fillStyle = '#5b3a1e'; ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx0 - 13, top); ctx.lineTo(cx0 + 13, top);
        ctx.lineTo(cx0 + 20, top + 26); ctx.lineTo(cx0 + 14, bot);
        ctx.lineTo(cx0 - 14, bot); ctx.lineTo(cx0 - 20, top + 26);
        ctx.closePath(); ctx.fill();
        // Dunkle Kante um den Stern-Flash (Hit-Mark Bedingung)
        ctx.strokeStyle = 'rgba(20,16,24,.85)';
        ctx.lineWidth = 2.5; ctx.stroke(); ctx.stroke();
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx0, top + 16); ctx.lineTo(cx0, top + 52);
        ctx.moveTo(cx0 - 11, top + 28); ctx.lineTo(cx0 + 11, top + 28);
        ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui';
        ctx.textAlign = 'center'; ctx.fillText(p.name, cx0, y - 8);
        ctx.restore(); continue;
      }
      if ((p.headBonkBallT || 0) > 0 && !p.football) {
        // Character selbst als Ball GANZ OBEN an der Hitbox
        // (Leon 2026-12-29): Ball loest den Block aus.
        const pose = blockBallPose({ ...p, x, y,
          headBonkBlockBottomY:
            Number.isFinite(p.headBonkBlockBottomY)
              ? p.headBonkBlockBottomY + (y - p.y)
              : p.headBonkBlockBottomY });
        const r = pose.r, cx0 = pose.cx + hitShake, cy0 = pose.cy;
        drawArmorBall(ctx, cx0, cy0, r, p.charId, p.headBonkSpin || 0, false);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(p.name, cx0, cy0 - r - 8);
        ctx.restore(); continue;
      }
      const dodgeVis = dodgeVisual(p);
      if (dodgeVis.active) {
        ctx.globalAlpha *= dodgeVis.alpha; // leicht transparent
        ctx.filter = dodgeVis.whiteFlicker
          ? 'brightness(3.2) saturate(0.04)' // fast weiss
          : 'brightness(2.1) saturate(0.18)';
      }
      if (p.football || p.ledgeRollT > 0) {
        // Metallkugel in jeweiliger Ruestung / Kantenrolle, ca. 1/3 Character, dreht nur ueber ballSpin (Bewegung), keine Dreh-Animation
        // sich im Flug; nur diese Ballgroesse ist die Hitbox.
        const r = ATTACK_SPEC.footballR;
        const cx0 = x + p.w/2 + hitShake, cy0 = y + p.h/2;
        const ballVis = footballVisual(p);
        if (ballVis.inert) { // grauer Ring/Spur: keine Treffer
          ctx.strokeStyle = 'rgba(156,163,175,.75)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(cx0, cy0, r + 6 +
            Math.sin(state.t * 10) * 2, 0, 7); ctx.stroke();
          ctx.strokeStyle = 'rgba(107,114,128,.55)';
          for (const off of [-14, 0, 14]) {
            ctx.beginPath(); ctx.moveTo(cx0 + off, cy0 - r - 26);
            ctx.lineTo(cx0 + off, cy0 - r - 8); ctx.stroke();
          }
        }
        drawArmorBall(ctx, cx0, cy0, r, p.charId, p.ballSpin || 0, ballVis.inert);
        if ((p.chargeT || 0) > 0 && !p.charging)
          drawStoredChargeBlink(cx0 + p.face * (r + 7), cy0, p);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui';
        ctx.textAlign = 'center'; ctx.fillText(p.name, cx0, cy0 - r - 8);
        ctx.restore(); continue;
      }
      const boundTurn = (p.heldBy >= 0 || p.whipBound) && p.grabTurn
        ? p.grabTurn : null;
      const f = boundTurn?.face || p.face,
        kind = p.attackT > 0 ? p.attackKind : '';
      // Trinken fuehrt der eigene Gauntlet-Arm aus (Leon-Regel:
      // keine Overlay-Animation). Pose aus drinkPose(), Dose
      // sitzt in der Hand, Kopf neigt sich beim Trinken.
      const drink = (p.drinkT || 0) > 0 ? drinkPose(p) : null;
      const toScreen = pt => ({ x: pt.x + shift - camX, y: pt.y });
      const anim = attackPose(p);
      const charAnim = characterAnimPose(p, { t: state.t });
      const whirlVis = upWhirlVisual(p);
      const swingPose = kind === 'upswing' ? upSwingPose(p) : null;
      const chopPose = (kind === 'ftilt' || kind === 'dash')
        ? sideChopPose(p) : null;
      const neutralPose = kind === 'jab' ? neutralKickPose(p) : null;
      const upperPose = kind === 'uppercut' ? uppercutPose(p) : null;
      const ext = anim.ext, aext = Math.max(0, ext);
      // Smoothes Movement (Leon, 2026-12-29): Uebergaenge
      // zwischen allen Zustaenden werden weich interpoliert
      // (Lean, Ducken/Landen), keine steifen Spruenge, keine
      // Deformationen - der Character selbst bewegt sich.
      const visDt = Math.max(0.001, Math.min(0.05,
        state.t - (p._visT ?? state.t - 1 / 60)));
      p._visT = state.t;
      const visK = rate => 1 - Math.exp(-rate * visDt);
      // Lauf/Sprint (Leon): Amplitude + Sprint-Faktor weich
      // ein-/ausblenden, Phase distanzbasiert (runPhase).
      const runAmpTarget = p.grounded && !p.ducking && Math.abs(p.vx) > 30
        ? Math.min(1, Math.abs(p.vx) / 300) : 0;
      p._visRunAmp = (p._visRunAmp || 0) +
        (runAmpTarget - (p._visRunAmp || 0)) * visK(13);
      const runAmp = p._visRunAmp;
      const sprintTarget = p.sprinting && p.grounded
        ? Math.max(0, Math.min(1, (Math.abs(p.vx) - 290) / 185)) : 0;
      p._visSprint = (p._visSprint || 0) +
        (sprintTarget - (p._visSprint || 0)) * visK(9);
      const sprintF = p._visSprint;
      const phase = p.runPhase || 0;
      // Oberkoerper-Lean: Laufen leicht, Sprinten deutlich nach
      // vorne geneigt (Leon), Huefte bleibt zurueck -> schraege
      // Wirbelsaeule statt starrer Kippung des ganzen Sprites.
      const leanTarget = kind === 'dash' ? f * 7
        : p.grounded
        ? f * runAmp * (3 + LOCOMOTION_SPEC.sprintLean * sprintF) +
          Math.max(-3, Math.min(3, p.vx / 160)) * (1 - runAmp)
        : Math.max(-4, Math.min(4, p.vx / 140)) + f * 2 * sprintF;
      p._visLean = (p._visLean || 0) + (leanTarget - (p._visLean || 0)) * visK(5); // online-199 langsam, kein Instant-Wechsel
      // Kampf: Anticipation gegen die Richtung, Key-Extreme
      // deutlich hinein, Overshoot in der Recovery - sofort,
      // ohne Glaettungs-Verzoegerung (Input-Frame sichtbar).
      const lean = kind === 'upwhirl' || kind === 'sidewhirl' || kind === 'upswing' ? 0
        : kind && kind !== 'slide'
        ? f * anim.body * (kind === 'dash' ? 11 : 8) * charAnim.exaggerate
        : p._visLean; // kein instant Richtungs-Lean
      const cx = x + p.w / 2 + lean;
      // Sprung-Hocke (Leon): Absprung erkennen, Hocke -> Abstoss.
      if (p._visWasGrounded && !p.grounded && p.vy < -180) p._visJumpT = 0;
      p._visWasGrounded = p.grounded;
      p._visJumpT = (p._visJumpT ?? 9) + visDt;
      const jumpCrouch = !p.grounded
        ? jumpLegPose({ vy: p.vy, jumpT: p._visJumpT, side: 1 }).crouch : 0;
      const landCrouch = p.grounded
        ? Math.sin(Math.min(1, p.landPulse || 0) * Math.PI) : 0;
      // Koerper-Bob im Gang: tief beim Aufsetzen, hoch in der
      // Schwung-/Flugphase; Landung federt in die Hocke.
      const bob = p.grounded
        ? Math.sin(phase) ** 2 * (2 + 3.5 * sprintF) * runAmp : 0;
      const dropTarget = p.ducking || p.dodgeKind === 'spot' ? DUCK_DROP : 0;
      p._visDrop = (p._visDrop || 0) + (dropTarget - (p._visDrop || 0)) * visK(24);
      const drop = kind === 'upwhirl' || kind === 'sidewhirl' || kind === 'upswing' ? 0
        : p._visDrop + bob + landCrouch * 9 + jumpCrouch * 5
        + (kind ? anim.crouch * 6 - anim.key * 3 : charAnim.bob);
      const shoulder = { x: cx + f * (6 + runAmp * (2 + 5 * sprintF)),
        y: y + DUMMY.shoulderY + drop };
      const hip = { x: cx - f * runAmp * (1 + 4 * sprintF),
        y: y + DUMMY.hipY + drop * 0.8 };
      p._visAir = (p._visAir || 0) +
        ((p.grounded ? 0 : 1) - (p._visAir || 0)) * visK(16);
      const run = Math.sin(phase) * runAmp;
      const air = !p.grounded;
      // --- Beine mit Panzerung, Pose je Move ---
      const legPose = (side) => {
        // Idle-Stand als Blend-Basis
        let knee = { x: hip.x + f * 7 + side * 3, y: hip.y + DUMMY.thigh };
        let foot = { x: hip.x + f * 4 + side * 6, y: y + DUMMY.h - 3 };
        if (p.ducking) {
          knee = { x: hip.x + f * 18 + side * 4, y: hip.y + 14 };
          foot = { x: knee.x - f * 10 + side * 6, y: y + DUMMY.h - 3 };
        } else if (p.wallSliding) {
          knee = { x: hip.x + f * (6 + side * 4), y: hip.y + DUMMY.thigh - 4 };
          foot = { x: knee.x + f * side * 4, y: y + DUMMY.h - 3 - (side > 0 ? 9 : 0) };
        } else {
          // Echte Gangart (Leon): Aufsetzen vorne, Abrollen,
          // Schwungphase Knie gebeugt Fuss hebt ab, Sprint
          // groessere Schritte + mehr Fuss-Hub.
          const g = gaitLeg(phase, side, sprintF);
          const gk = { x: hip.x + f * g.kneeDx + side * 2,
            y: hip.y + DUMMY.thigh - g.kneeLift };
          const gf = { x: hip.x + f * g.footDx + side * 2,
            y: y + DUMMY.h - 3 - g.footLift };
          knee = { x: knee.x + (gk.x - knee.x) * runAmp,
            y: knee.y + (gk.y - knee.y) * runAmp };
          foot = { x: foot.x + (gf.x - foot.x) * runAmp,
            y: foot.y + (gf.y - foot.y) * runAmp };
          // Landungs-Hocke: Knie federn nach vorne, Stand breit
          knee.x += f * 11 * landCrouch; knee.y -= 5 * landCrouch;
          foot.x += side * 5 * landCrouch;
          // Luft: Hocke -> Abstoss -> Knie angezogen -> Landen
          const a = jumpLegPose({ vy: p.vy, jumpT: p._visJumpT, side });
          const ak = { x: hip.x + f * a.kneeDx + side * 2, y: hip.y + a.kneeDy };
          const af = { x: hip.x + f * a.footDx + side * 2,
            y: y + DUMMY.h - 3 - a.footUp };
          const airK = p._visAir || 0;
          knee = { x: knee.x + (ak.x - knee.x) * airK,
            y: knee.y + (ak.y - knee.y) * airK };
          foot = { x: foot.x + (af.x - foot.x) * airK,
            y: foot.y + (af.y - foot.y) * airK };
        }
        const straight = (dx, dy) => {
          foot = { x: hip.x + dx, y: hip.y + dy };
          knee = { x: hip.x + dx * 0.55, y: hip.y + dy * 0.55 }; };
        if (kind === 'dair') {
          const pose = dairPose(p);
          const tuckKnee = { x:hip.x + side*15 + f*7, y:hip.y + 7 };
          const tuckFoot = { x:hip.x + side*9 - f*5, y:hip.y + 25 };
          const strikeKnee = { x:hip.x + side*8 + f*3,
            y:hip.y + LEG_LENGTH*0.55 };
          const strikeFoot = { x:hip.x + side*7 + f*7,
            y:hip.y + LEG_LENGTH };
          const k = pose.extension;
          knee = { x:tuckKnee.x + (strikeKnee.x-tuckKnee.x)*k,
            y:tuckKnee.y + (strikeKnee.y-tuckKnee.y)*k };
          foot = { x:tuckFoot.x + (strikeFoot.x-tuckFoot.x)*k,
            y:tuckFoot.y + (strikeFoot.y-tuckFoot.y)*k };
          if (pose.phase === 'tuck') {
            knee.y -= pose.tuck*5; foot.y -= pose.tuck*7;
          }
        }
        else if (kind === 'jab' && side > 0)
          straight(f * LEG_LENGTH, -4); // Bein normal lang, nicht gestreckt
        else if (kind === 'jab' && side < 0) {
          // Hinteres Bein angewinkelt (Leon)
          knee = { x: hip.x - f * LEG_LENGTH * 0.55, y: hip.y + LEG_LENGTH * 0.18 };
          foot = { x: hip.x - f * LEG_LENGTH * 0.45, y: hip.y + LEG_LENGTH * 0.42 };
        }
        else if (kind === 'upwhirl' || kind === 'sidewhirl') straight(side * 7, LEG_LENGTH - 3);
        else if (kind === 'upswing') straight(f * side * 13, LEG_LENGTH - 3);
        else if (kind === 'screw') straight(side * aext * LEG_LENGTH * 0.8, -aext * LEG_LENGTH * 0.75);
        else if (p.poundPhase) { // Stampfattacke: Beine angezogen, Fuesse unten
          knee={x:hip.x+side*16,y:hip.y+8}; foot={x:hip.x+side*10,y:y+DUMMY.h-3}; }
        else if (kind === 'dash') { knee={x:hip.x-f*side*10,y:hip.y+20}; foot={x:hip.x-f*side*20,y:y+DUMMY.h-4}; }
        return { knee, foot };
      };
      const legs = [-1, 1].map(side => ({ side, ...legPose(side) }));
      if (!kind && p.grounded) for (const leg of legs) {
        leg.foot.x = hip.x + (leg.foot.x - hip.x) * charAnim.legSpread;
        leg.knee.x = hip.x + (leg.knee.x - hip.x) *
          (1 + (charAnim.legSpread - 1) * 0.5);
      }
      if (p.ledgeHang || p.edgePullT > 0) { // Hang: Beine baumeln
        const sway = Math.sin((p.ledgeT || 0) * 3.2) * 5;
        legs.forEach((leg, i) => {
          leg.knee = { x: hip.x + f * (8 - i * 7) + sway,
            y: hip.y + 24 };
          leg.foot = { x: hip.x + f * (2 - i * 10) + sway * 1.6,
            y: y + p.h - 8 - i * 9 };
        });
      }
      if (p.climbing) { // Klettern: Beine greifen abwechselnd Sprossen
        const ph = Math.sin((p.climbT || 0) * 9);
        legs.forEach((leg, i) => {
          const lift = (i === 0 ? ph : -ph) * 13;
          leg.knee = { x: hip.x + (i === 0 ? -13 : 13), y: hip.y + 17 - Math.max(0, lift) };
          leg.foot = { x: hip.x + (i === 0 ? -11 : 11), y: y + p.h - 6 - Math.max(0, lift) * 1.5 };
        });
      }
      // Kein Energie-Ring um den Koerper (online-136,
      // keine Effekte im/am Koerper): der Schraubenwirbel
      // ist die Ball-Pose selbst, FX bleiben getrennt.
      // --- Futuristischer Character (Leon, Art-Overhaul):
      // Ruestung voller Details, 2D gezeichnet aber 3D wirkend
      // (2.5D: 3/4-Volumen, Lichtkante, Schattenseite, Rim-
      // Light in Spielerfarbe). Posen/Hitboxen unveraendert,
      // Arme/Beine fuehren Aktionen selbst aus (kein Overlay).
      const backShoulder = { x: cx - f * 10, y: shoulder.y + 2 };
      // Arme gegenlaeufig zum gleichseitigen Bein (Leon):
      // Greifarm pumpt mit dem vorderen Bein, Kanonenarm
      // dagegen. Sprint: Ellenbogen angewinkelt, Haende
      // joggen vor der Brust (Hand hoch, Unterarm vor).
      const pumpGrab = Math.sin(phase), pumpCannon = -Math.sin(phase);
      const jogArm = (sh, pump) => {
        const pose = gaitArmPose(pump, sprintF);
        return {
          elbow: { x: sh.x + f * pose.elbow.x,
            y: sh.y + pose.elbow.y },
          hand: { x: sh.x + f * pose.hand.x,
            y: sh.y + pose.hand.y } }; };
      const blendPt = (a, b, k) => ({ x: a.x + (b.x - a.x) * k,
        y: a.y + (b.y - a.y) * k });
      let backElbow = { x: backShoulder.x - f * 13, y: backShoulder.y + 22 };
      let backHand = kind === 'dash'
        ? { x: backElbow.x + f * 16, y: backElbow.y + 6 }
        : { x: backElbow.x - f * 5, y: backElbow.y + 22 };
      if (!kind && !p.holding && !p.lassoPulling && !p.climbing) {
        const jog = jogArm(backShoulder, pumpGrab);
        backElbow = blendPt(backElbow, jog.elbow, runAmp);
        backHand = blendPt(backHand, jog.hand, runAmp);
        // Luft-Balance: Greifarm nach hinten-oben
        const airK = p._visAir || 0;
        backElbow = blendPt(backElbow,
          { x: backShoulder.x - f * 16, y: backShoulder.y + 10 }, airK);
        backHand = blendPt(backHand,
          { x: backShoulder.x - f * 26, y: backShoulder.y - 8 }, airK);
      }
      if (p.poundPhase) { backElbow.y = backShoulder.y - 20; backHand.y = backElbow.y - 20; }
      if ((p.holding || p.lassoPulling) && !drink) {
        // Die animierte Cyborg-Hand haelt den schwarzen
        // Carbon-Griff der straffen Laserpeitsche (Leon).
        backHand = { x: cx + f * 34, y: shoulder.y + 8 };
        backElbow = { x: (backShoulder.x + backHand.x) / 2,
          y: backShoulder.y + 24 };
      }
      let elbow, hand;
      const charging = !!p.charging;
      if (kind === 'grab') {
        // Laserpeitsche (Leon): Anticipation = Hand greift
        // den Griff an der Huefte, Strike = Hand wirft aus,
        // Peitschenende = Hitbox-Ende (gleiche Distanz).
        const coilPt = { x: hip.x - f * 17, y: hip.y - 4 };
        const throwPt = { x: shoulder.x + f * 46, y: shoulder.y + 2 };
        const k = anim.phase === 'anticipation'
          ? anim.anticipation : Math.min(1, aext * 1.6);
        backHand = anim.phase === 'anticipation'
          ? blendPt({ x: backShoulder.x - f * 18, y: backShoulder.y + 44 },
              coilPt, k)
          : blendPt(coilPt, throwPt, k);
        backElbow = { x: (backShoulder.x + backHand.x) / 2 - f * 6,
          y: Math.max(backShoulder.y, backHand.y) + 18 };
        elbow = { x: shoulder.x + f * 12, y: shoulder.y + 22 };
        hand = { x: elbow.x + f * 18, y: elbow.y + 14 };
      } else if (['jab2','jab3','charge','missile'].includes(kind)) {
        const reach = aext * ARM_LENGTH + (kind === 'jab3' ? aext * 10 : 0);
        const lift = kind === 'jab2' ? -14 * aext : kind === 'jab3' ? -4 : 0;
        hand = { x: shoulder.x + f * reach, y: shoulder.y + lift - Math.max(0,-ext)*10 };
        elbow = { x: shoulder.x + f * reach * 0.52, y: shoulder.y + lift * 0.5 + (aext>=1?0:8) };
      } else if (p.poundPhase) { // Arme hoch in der Schwebe, im Sturz angelegt
        elbow = { x: shoulder.x - f * 8, y: shoulder.y - 20 };
        hand = { x: elbow.x - f * 6, y: elbow.y - 22 };
      } else if (p.holding) {
        // Andere Hand haelt, Kanone bleibt frei (Grab-Schlag
        // als kurzer Kanonenstoss, keine Hand an der Kanone).
        const prog = p.pummelAnimT > 0
          ? Math.sin(Math.min(1, 1 - p.pummelAnimT / 0.24) * Math.PI) : 0;
        elbow = { x: shoulder.x + f * (12 + 16 * prog),
          y: shoulder.y + 20 - 12 * prog };
        hand = { x: elbow.x + f * (18 + 24 * prog),
          y: elbow.y + 12 - 14 * prog };
      } else if (charging) { // Kanone vorgestreckt, Kugel waechst am Ausgang
        hand = { x: shoulder.x + f * ARM_LENGTH, y: shoulder.y };
        elbow = { x: shoulder.x + f * DUMMY.upperArm, y: shoulder.y };
      } else if (kind === 'upswing') {
        // Eigene Waffe exakt auf der Hitbox-Linie Schulter->
        // Muendung: ausholen, ueber Kopf, auf Boden (Leon).
        elbow = toScreen(swingPose.elbow);
        hand = toScreen(swingPose.tip);
        backElbow = { x: backShoulder.x - f * 16, y: backShoulder.y + 18 };
        backHand = { x: backElbow.x - f * 14, y: backElbow.y + 18 };
      } else if (kind === 'upwhirl' || kind === 'sidewhirl') {
        // Beide Arme gerade am Koerper und drehen mit (Leon).
        backElbow = { x: backShoulder.x - f * 3, y: backShoulder.y + 24 };
        backHand = { x: backShoulder.x - f * 2, y: backShoulder.y + 48 };
        elbow = { x: shoulder.x + f * 3, y: shoulder.y + 24 };
        hand = { x: shoulder.x + f * 2, y: shoulder.y + 48 };
      } else if (kind === 'uppercut') {
        // Faust/Waffe exakt auf Hitbox-Linie, diagonal hoch
        elbow = toScreen(upperPose.elbow);
        hand = toScreen(upperPose.tip);
        backElbow = { x: backShoulder.x - f * 16, y: backShoulder.y + 18 };
        backHand = { x: backElbow.x - f * 14, y: backElbow.y + 18 };
      } else if (kind === 'ftilt' || kind === 'dash') {
        // Waffe exakt auf Hitbox-Linie Schulter->Spitze
        elbow = toScreen(chopPose.elbow);
        hand = toScreen(chopPose.tip);
        backElbow = { x: backShoulder.x - f * 16, y: backShoulder.y + 18 };
        backHand = { x: backElbow.x - f * 14, y: backElbow.y + 18 };
      } else if (kind === 'dair') { // Arme hoch, Beine treten runter
        const pose = dairPose(p);
        elbow = { x: shoulder.x - f * 15, y: shoulder.y - 8 - pose.tuck*8 };
        hand = { x: elbow.x - f * 13, y: elbow.y - 24 };
        backElbow = { x: backShoulder.x + f * 13,
          y: backShoulder.y - 7 - pose.tuck*7 };
        backHand = { x: backElbow.x + f * 11, y: backElbow.y - 23 };
      } else if (kind) { // Balance-Arm bei Kicks/Wirbel
        elbow = { x: shoulder.x - f * 16, y: shoulder.y + 14 };
        hand = { x: elbow.x - f * 16, y: elbow.y - 10 };
      } else if (p.wallSliding) {
        elbow = { x: shoulder.x + f * 16, y: shoulder.y + 18 };
        hand = { x: elbow.x + f * 14, y: elbow.y - 16 };
      } else {
        elbow = { x: shoulder.x + f * 10, y: shoulder.y + 22 };
        hand = { x: elbow.x + f * 12, y: elbow.y + 18 };
        const jog = jogArm(shoulder, pumpCannon);
        elbow = blendPt(elbow, jog.elbow, runAmp);
        hand = blendPt(hand, jog.hand, runAmp);
        // Luft-Balance: Kanonenarm vor-oben, Koerper oeffnet sich
        const airK = p._visAir || 0;
        elbow = blendPt(elbow,
          { x: shoulder.x + f * 15, y: shoulder.y + 8 }, airK);
        hand = blendPt(hand,
          { x: shoulder.x + f * 27, y: shoulder.y - 10 }, airK);
      }
      if (p.climbing) { // Arme greifen abwechselnd nach oben (eigene Arme)
        const ph = Math.sin((p.climbT || 0) * 9);
        backElbow = { x: backShoulder.x - 15, y: backShoulder.y - 8 - ph * 9 };
        backHand = { x: backShoulder.x - 12, y: backShoulder.y - 30 - ph * 11 };
        elbow = { x: shoulder.x + 15, y: shoulder.y - 8 + ph * 9 };
        hand = { x: shoulder.x + 12, y: shoulder.y - 30 + ph * 11 };
      }
      if (p.ledgeHang || p.edgePullT > 0) {
        // Eigene Hand haelt die Kante, anderer Arm balanciert
        const e = p.ledgeEdge || p.edgeTarget;
        if (e) {
          backHand = { x: nearestLoopX(e.x, p.x) + shift - camX,
            y: e.y + 2 };
          backElbow = { x: (backShoulder.x + backHand.x) / 2 - f * 8,
            y: (backShoulder.y + backHand.y) / 2 + 14 };
          elbow = { x: shoulder.x - f * 14, y: shoulder.y + 20 };
          hand = { x: elbow.x - f * 16, y: elbow.y + 18 };
        }
      }
      if (p.heldBy >= 0 || p.whipBound) {
        // Eingewickelt (Leon): Arme durch die Peitsche an den
        // Koerper gefesselt, Character zappelt dagegen an.
        const zap = Math.sin(state.t * 19 + p.id * 2.4);
        const zap2 = Math.cos(state.t * 23 + p.id * 1.7);
        backElbow = { x: cx - f * 15, y: shoulder.y + 24 + zap * 3 };
        backHand = { x: cx + f * (7 + zap2 * 3), y: hip.y - 8 + zap * 2 };
        elbow = { x: cx + f * 15, y: shoulder.y + 26 - zap * 3 };
        hand = { x: cx - f * (7 - zap2 * 3), y: hip.y - 4 - zap * 2 };
      }
      // Luft-Wurf-Animation durch eigene Glieder (Leon 21:32):
      // hinten Arm wirft + Bein tritt, oben Arm schleudert,
      // vorne Kanonenarm feuert den Ball, unten Arm erst hoch
      // (zieht Gegner mit) dann runter (Slam). Kein Overlay.
      const atp = airThrowPose(p);
      if (atp.active && p.heldBy < 0) {
        const tf = p.airThrowFace || f;
        const wave = Math.sin(Math.PI * atp.progress);
        if (atp.dir === 'back') {
          backHand = { x: cx - tf * (18 + 30 * wave),
            y: shoulder.y + 6 - 14 * wave };
          backElbow = { x: (backShoulder.x + backHand.x) / 2,
            y: backShoulder.y + 16 };
          const kickLeg = legs[1];
          kickLeg.knee = { x: hip.x - tf * (14 + 16 * atp.kick),
            y: hip.y + 12 - 8 * atp.kick };
          kickLeg.foot = { x: hip.x - tf * (24 + 34 * atp.kick),
            y: hip.y + 22 - 18 * atp.kick };
        } else if (atp.dir === 'up') {
          backHand = { x: cx + tf * (10 + 18 * wave),
            y: shoulder.y - 12 - 34 * wave };
          backElbow = { x: backShoulder.x + tf * 12,
            y: backShoulder.y - 8 - 14 * wave };
        } else if (atp.dir === 'forward') {
          elbow = { x: shoulder.x + tf * 24, y: shoulder.y + 2 };
          hand = { x: shoulder.x + tf * ARM_LENGTH, y: shoulder.y };
          backHand = { x: cx - tf * (16 + 12 * wave),
            y: shoulder.y + 18 };
          backElbow = { x: backShoulder.x - tf * 10,
            y: backShoulder.y + 20 };
        } else if (atp.dir === 'down') {
          const liftK = atp.phase === 'downLift' ? atp.progress : 0;
          const slamK = atp.phase === 'downSlam' ? wave : 0;
          backHand = { x: cx + tf * (30 + 8 * slamK),
            y: shoulder.y + 8 - 44 * liftK + 46 * slamK };
          backElbow = { x: (backShoulder.x + backHand.x) / 2,
            y: backShoulder.y + 18 - 22 * liftK + 16 * slamK };
        }
      }
      if (!kind && !p.holding && !p.climbing && !p.ledgeHang) {
        const sw = charAnim.armSwing * 5;
        backHand.x -= f * sw; backHand.y += Math.abs(sw) * 0.4;
        hand.x += f * sw * 0.7; hand.y -= Math.abs(sw) * 0.3;
      }
      const design = charArt(p.charId, p.id);
      // Fanghand / Einstecken: eigener Arm (Leon-Regel)
      const pocket = !drink && (p.pocketT || 0) > 0 ? pocketPose(p) : null;
      const pocketArm = pocket ? {
        elbow: toScreen(pocket.elbow), hand: toScreen(pocket.hand) } : null;
      const catchArm = !drink && !pocket && (p.catchT || 0) > 0
        ? (() => { const c = catchHandPose(p); return {
            elbow: toScreen(c.elbow), hand: toScreen(c.hand) }; })()
        : null;
      // Slide-Pose (Leon): liegend, Dreieck-Bein, Kopf auf Arm,
      // Hand auf Oberschenkel, Ellenbogen zur Decke. Punkte aus
      // slidePose() = dieselbe Form wie die Hitbox.
      let slide = null;
      if (kind === 'slide') {
        const pose = slidePose({ ...p, x: p.x + shift });
        const sp = pt => ({ x: pt.x - camX, y: pt.y });
        slide = { blend: pose.blend, f, cx: pose.cx - camX,
          groundY: pose.groundY, hip: sp(pose.hip),
          shoulder: sp(pose.shoulder),
          supportShoulder: sp(pose.supportShoulder),
          head: sp(pose.head), supportElbow: sp(pose.supportElbow),
          supportHand: sp(pose.supportHand),
          topElbow: sp(pose.topElbow), topHand: sp(pose.topHand),
          bentKnee: sp(pose.bentKnee), bentFoot: sp(pose.bentFoot),
          extKnee: sp(pose.extKnee), extFoot: sp(pose.extFoot),
          box: { ...pose.box, x: pose.box.x - camX } };
      }
      // Lade-Kugel vom Zentrum aus (Leon): Mittelpunkt am
      // Waffenausgang, waechst in alle Richtungen um die
      // Waffe - gezeichnet VOR dem Character (also hinter
      // ihm), damit sie ihn nie ueberdeckt.
      if (charging) {
        const vis = chargeVisual(p, state.t);
        const c = vis.center;
        drawChargeBall(ctx, c.x + shift - camX, c.y, c.r,
          vis.ratio, state.t, f);
      }
      // Squash/Stretch (2.5D-Animation): Landen staucht, Fallen
      // streckt leicht, Fuesse bleiben exakt auf der Oberkante.
      // Kein Squash/Stretch auf dem Atlas-Sprite (online-136):
      // er skalierte das Bild bis ~9 % an der gemessenen
      // Frame-Hurtbox vorbei (Hitbox = Sprite). Landen/Hurt/
      // Ducken zeigen ihre Hocke schon in den Frames;
      // characterAnimPose behaelt Squash als Pose-Daten.
      const squash = 1;
      // Arm-Animationen in Arm-Tiefe (Leon 2026-12-29):
      // Was der hintere Arm tut, laeuft hinter dem Koerper,
      // was der vordere tut, vor dem Koerper - auch die
      // Muenze in der Greifhand und Kanonen-FX an der
      // Muendung. Umdrehen tauscht beide Seiten.
      const grabBehind = armDepthOrder(f)[0] === 'grab';
      const drawGrabFx = () => { // Muenze in eigener Hand
        if (!pocket) return;
        const grip = toScreen(pocket.coinGrip);
        const shrink = pocket.progress > 0.72
          ? Math.max(0.15, 1 - (pocket.progress - 0.72) / 0.28) : 1;
        ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(grip.x, grip.y, 9 * shrink, 11 * shrink, 0, 0, 7);
        ctx.fill(); ctx.stroke();
        const pk = toScreen(pocket.pocket);
        ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(pk.x - 9, pk.y - 4);
        ctx.lineTo(pk.x + 9, pk.y - 4); ctx.stroke(); // Taschenkante
      };
      const drawCannonFx = () => { // Flammen/Blitz/Blink an Muendung
        if (false && kind === 'jab3' && aext > 0.7) { // online-115 nur Koerper
          ctx.fillStyle = 'rgba(254,240,138,.9)';
          ctx.beginPath(); ctx.arc(hand.x + f * 8, hand.y, 10, 0, 7); ctx.fill();
        }
        if (false && kind === 'upswing' && swingPose?.groundSlam) {
          ctx.strokeStyle = 'rgba(254,240,138,.95)'; ctx.lineWidth = 3;
          for (const a of [-0.7,-0.35,0,0.35,0.7]) {
            ctx.beginPath(); ctx.moveTo(hand.x, hand.y);
            ctx.lineTo(hand.x + Math.sin(a) * 28,
              hand.y - Math.cos(a) * 18); ctx.stroke();
          }
        }
        if (!charging && (p.chargeT || 0) > 0 &&
            kind !== 'upswing' && kind !== 'upwhirl' && kind !== 'sidewhirl') {
          // Gespeichert: Blinken vorne an der Waffe (Leon)
          const tip = slide ? slide.supportHand : hand;
          drawStoredChargeBlink(tip.x + f * 15, tip.y, p);
        }
      };
      if (grabBehind) drawGrabFx(); else drawCannonFx();
      ctx.save();
      if (whirlVis.visualActive) {
        // Naechster Frame sofort 145 Grad Z, keine Zwischen-
        // bilder; Y-Drehung + Wirbel exakt gleicher Winkel.
        // Rotationszentrum = Sprite-Mitte (online-164)
        const _wcy = y + (whirlVis.centerY - p.y);
        ctx.translate(cx, _wcy);
        ctx.rotate(whirlVis.zAngle);
        ctx.transform(whirlVis.scaleX, 0, 0, 1, 0, 0);
        ctx.translate(-cx, -_wcy);
        ctx.save();
        ctx.lineCap = 'round';
        // Bohr-Wirbel (Leon online-115, Sakurai/Ken): 5
        // Helix-Baender + Luftlinien um das Modell, exakt
        // gleicher Winkel wie Y-Drehung, Radius = Modell-
        // Bounds (Hitbox folgt Modell, kein Overlay-Glied).
        for (let i = 0; i < 0; i++) { // online-115 Wirbel aus, erst Koerper
          const core = i === 2;
          ctx.strokeStyle = core ? 'rgba(255,255,255,.95)'
            : i % 2 ? 'rgba(103,232,249,.92)'
            : 'rgba(56,189,248,.55)';
          ctx.lineWidth = core ? 4.5 : 3.2 - i * 0.25;
          const startA = whirlVis.progress * Math.PI * 8 + i * 1.26;
          ctx.beginPath();
          ctx.ellipse(cx, y + p.h / 2, 24 + i * 2.6, 42 + i * 2.6,
            0, startA, startA + Math.PI * (core ? 1.7 : 1.35));
          ctx.stroke();
        }
        // Luftlinien: tangentiale Speed-Streaks, hinten
        // laenger/duenner, vorne kurz/hell (Bewegungsrichtung).
        for (let i = 0; i < 0; i++) {
          const a = whirlVis.progress * Math.PI * 8 + i * 0.63;
          const rx = 30 + (i % 3) * 4, ry = 48 + (i % 3) * 4;
          const x1 = cx + Math.cos(a) * rx, y1 = y + p.h / 2 + Math.sin(a) * ry;
          const tx = -Math.sin(a), ty = Math.cos(a);
          const len = 14 + (i % 4) * 7;
          ctx.strokeStyle = i % 3 ? 'rgba(186,230,253,.65)'
            : 'rgba(255,255,255,.85)';
          ctx.lineWidth = i % 3 ? 2 : 3;
          ctx.beginPath(); ctx.moveTo(x1 - tx * len, y1 - ty * len * 0.6);
          ctx.lineTo(x1, y1); ctx.stroke();
        }
        ctx.restore();
      }
      const paperVis = neutralPose?.active
        ? { active:true, scaleX:neutralPose.scaleX, depth:neutralPose.depth }
        : boundTurn || paperTurnVisual(p);
      if (!whirlVis.visualActive && !dodgeVis.active && (paperVis.active ||
          Math.abs(paperVis.scaleX) < 0.999)) {
        // Paper-Look: Y-Drehung wie Dodge, Kanten-Frame
        // uebersprungen, immer teilweise sichtbar (Leon).
        ctx.translate(cx - lean, y + p.h / 2);
        ctx.transform(paperVis.scaleX, 0, 0, 1, 0, 0);
        ctx.translate(-(cx - lean), -(y + p.h / 2));
      }
      if (!whirlVis.visualActive && dodgeVis.active) {
        // Echte Y-Achsen-Drehung in den Raum hinein (Leon):
        // nur der Character selbst wird schmal/Kante/Rueckseite,
        // keine X-Rotation und keine Ballform.
        ctx.translate(cx - lean, y + p.h / 2);
        ctx.transform(dodgeVis.scaleX, 0, 0, 1, 0, 0);
        ctx.translate(-(cx - lean), -(y + p.h / 2));
      }
      // Cyborg-Sammelhand (Leon): Finger passend zu jeder
      // Animation - offen fangen, schliessen, Muenze pinzen,
      // Faust beim Grab-Schlag, Klaue, Klettergriff, Winken.
      // Ausrichtung aus Unterarm (Ellenbogen->Hand, art.js),
      // hier nur kleine Handgelenk-Biegung (Leon 2026-12-29).
      const handPose = pocket
        ? { action:'coin', phase:pocket.progress, t:state.t, wristBend:f * 0.30 }
        : catchArm
        ? { action:'catch', phase:1 - (p.catchT || 0) / BLOCK_BALL_SPEC.flightSeconds,
            t:state.t, wristBend:f * -0.20 }
        : p.holding
        ? { action:'grip', phase:0.6, t:state.t, wristBend:f * 0.20 }
        : p.ledgeHang || p.edgePullT > 0
        ? { action:'grip', phase:0.9, t:state.t, wristBend:0 }
        : p.climbing
        ? { action:'climb', phase:0.5 + Math.sin((p.climbT || 0) * 9) * 0.5,
            t:state.t, wristBend:0 }
        : p.poundPhase
        ? { action:'pound', phase:0.5, t:state.t, wristBend:0 }
        : p.wallSliding
        ? { action:'grip', phase:0.7, t:state.t, wristBend:0 }
        : p.shielding
        ? { action:'shield', phase:0.5, t:state.t }
        : kind === 'grab'
        ? { action:'grip', phase:0.85, t:state.t, wristBend:f * 0.20 }
        : kind === 'upswing' || kind === 'upwhirl'
        ? { action:'strike', phase:kind === 'upwhirl'
            ? whirlVis.progress : swingPose.progress, t:state.t,
            wristBend:0 }
        : kind === 'slide'
        ? { action:'slide', phase:0.5, t:state.t, wristBend:f * 0.12 }
        : kind
        ? { action:'strike', phase:aext, t:state.t, wristBend:f * 0.10 }
        : p.damageTintT > 0
        ? { action:'hurt', phase:0.5, t:state.t }
        : !p.grounded
        ? { action:'open', phase:0.5, t:state.t }
        : Math.abs(p.vx) > 30
        ? { action:'run', phase:0.5, t:state.t }
        : { action:'idle', phase:0, t:state.t };
      ctx.translate(cx, y + p.h); ctx.scale(2 - squash > 1.07 ? 1.03 : 1 / Math.sqrt(squash), squash);
      ctx.translate(-cx, -(y + p.h));
      // Smear/Multiples (Leon Video): Zwischenbilder des
      // EIGENEN schlagenden Glieds entlang seiner Bahn,
      // hinter dem Koerper, keine Hitbox-Anzeige, kein
      // fremdes Overlay. Nur im schnellen Strike-Fenster.
      if (kind && (anim.smear > 0.25 || p.whiffT>0) && !slide) {
        // online-166: Smear/Trail am Atlas-Glied (gemessene
        // Frame-Box + Hand-Anker) statt Rig-Geist-Punkten.
        const _st = animStateFor(p, state);
        const _fr = frameForState(p.charId, _st,
          animFrameTimeFor(p, state.t, _st),
          animProgressFor(p, state), p.ballSpin);
        const _seg = atlasLimbSeg(p.charId, kind, _fr,
          x + p.w / 2, y + p.h, f);
        const segs = [[_seg.root, _seg.mid, _seg.tip]];
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const [root, mid, tip] of segs)
          for (const [k, alpha, w] of [[0.72,0.20,13],[0.48,0.13,11],[0.24,0.07,9]]) {
            const gx = root.x + (tip.x - root.x) * k;
            const gy = root.y + (tip.y - root.y) * k;
            const mx = root.x + (mid.x - root.x) * k;
            const my = root.y + (mid.y - root.y) * k;
            ctx.globalAlpha = alpha * Math.max(anim.smear,p.whiffT>0?0.55:0);
            ctx.strokeStyle = design.armor; ctx.lineWidth = w;
            ctx.beginPath(); ctx.moveTo(root.x, root.y);
            ctx.lineTo(mx, my); ctx.lineTo(gx, gy); ctx.stroke();
          }
        ctx.restore();
        // Blade Trail (Sakurai): gefuellter Faecher entlang
        // der Bahn des EIGENEN Glieds - zeichnet den Weg,
        // den das Auge zwischen zwei Posen nie sieht.
        // Helle Flaeche + dunkle Kante (auf hell+dunkel
        // lesbar), Alpha klingt zum Schweif ab, Figur frei.
        ctx.save(); ctx.lineJoin = 'round';
        for (const [root, mid, tip] of segs) {
          const dx = tip.x - root.x, dy = tip.y - root.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len, ny = dx / len;
          const spread = Math.min(26, len * 0.22);
          const sm = Math.max(anim.smear, p.whiffT > 0 ? 0.5 : 0);
          ctx.globalAlpha = 0.20 * sm;
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath(); ctx.moveTo(root.x, root.y);
          ctx.quadraticCurveTo(mid.x + nx * spread,
            mid.y + ny * spread, tip.x, tip.y);
          ctx.quadraticCurveTo(mid.x - nx * spread * 0.4,
            mid.y - ny * spread * 0.4, root.x, root.y);
          ctx.fill();
          ctx.globalAlpha = 0.35 * sm;
          ctx.strokeStyle = 'rgba(15,23,42,.8)';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(root.x, root.y);
          ctx.quadraticCurveTo(mid.x + nx * spread,
            mid.y + ny * spread, tip.x, tip.y);
          ctx.stroke();
        }
        ctx.restore();
        // Luftlinien/Trails (Sakurai): gebogene Linien entlang
        // der Bahn des EIGENEN Glieds, verjuengt auslaufend.
        ctx.save(); ctx.lineCap = 'round';
        for (const [root, mid, tip] of segs)
          for (let i = 0; i < 4; i++) {
            const k = 0.55 + i * 0.15;
            const gx = root.x + (tip.x - root.x) * k;
            const gy = root.y + (tip.y - root.y) * k + (i - 1.5) * 5;
            ctx.globalAlpha = (0.34 - i * 0.06) *
              Math.max(anim.smear, p.whiffT > 0 ? 0.5 : 0);
            ctx.strokeStyle = i === 0 ? '#ffffff' : 'rgba(186,230,253,.9)';
            ctx.lineWidth = 3.2 - i * 0.55;
            ctx.beginPath();
            ctx.moveTo(root.x + (mid.x - root.x) * 0.4,
              root.y + (mid.y - root.y) * 0.4 + (i - 1.5) * 3);
            ctx.quadraticCurveTo(mid.x, mid.y + (i - 1.5) * 4, gx, gy);
            ctx.stroke();
          }
        ctx.restore();
      }
      const bodyP = {
        // Koerpermitte ohne Lean (online-136): Sprite-Mitte =
        // Hurtbox-Mitte; Lean bleibt Rig-/FX-Geometrie.
        design, f, cx: x + p.w / 2, y, drop: slide ? 0 : drop,
        hip: slide ? slide.hip : hip,
        shoulder: slide ? slide.shoulder : shoulder,
        backShoulder: slide ? slide.supportShoulder : backShoulder,
        legs: slide ? [
          { side:-1, knee:slide.extKnee, foot:slide.extFoot },
          { side:1, knee:slide.bentKnee, foot:slide.bentFoot }] : legs,
        backArm: drink ? null : slide
          ? { elbow: slide.topElbow, hand: slide.topHand }
          : pocketArm || catchArm || { elbow: backElbow, hand: backHand },
        cannon: slide
          ? { elbow: slide.supportElbow, hand: slide.supportHand }
          : { elbow, hand },
        slide, handPose,
        // AnimState-Prioritaeten zentral (Audit A).
        animState: animStateFor(p, state),
        animProgress: animProgressFor(p, state), leanAngle: p.leanAngle || 0,
        feetY: y + p.h, ducking: !!p.ducking,
        ballSpin: p.ballSpin || 0,
        turn: paperVis,
        whipState: (kind === 'grab' || p.holding || p.lassoPulling || p.ledgeHang || p.edgePullT > 0) ? 'thrown' : 'coil',
        whipGlow: lassoTimingGlow(state, p).intensity,
        bound: p.heldBy >= 0 || !!p.whipBound,
        drinkPhase: drink ? drink.progress : 0,
        headTilt: drink ? drink.headTilt : charAnim.headTilt + (p.hitAnimT > 0 && p.hitPose ? p.hitPose.headTilt * Math.min(1, p.hitAnimT / 0.28) : kind ? f * anim.body * 0.16 : (p.eatT > 0 ? -f * 0.22 * Math.sin((0.6 - p.eatT) / 0.6 * Math.PI) : p.vomitT > 0 ? f * 0.30 * Math.sin((0.55 - p.vomitT) / 0.55 * Math.PI) : 0)),
        // Gegentreffer: Character blinkt selbst rot auf
        // (nur Modell-Pixel, keine Linie/Outline aussen).
        tint: p.damageTintT > 0
          ? Math.min(0.78, 0.48 + (p.damageTintLevel || 10) / 60 * 0.30) *
            Math.sin(Math.PI * Math.min(1,
              Math.max(0, 1 - p.damageTintT / 0.28))) : 0,
        t: animFrameTimeFor(p, state.t, animStateFor(p, state)),
        drinkArm: drink ? {
          shoulder: toScreen(drink.shoulder),
          elbow: toScreen(drink.elbow),
          hand: toScreen(drink.hand),
        } : null,
        canDraw: drink ? (handPt) =>
          drawCanShape(handPt.x, handPt.y - 6, drink.canAngle) : null,
      };
      if (state.customCharacter && p.id === 0 &&
          (state.customCharacter.model ||
           Object.values(state.customCharacter.animations || {})
             .some(a => a.src))) {
        // Eigener Charakter/Modell (Editor): hochgeladene
        // Animation je Zustand, sonst Modell; Hitbox-Maße
        // aus dem Editor bestimmen Zeichenbox.
        const cc = state.customCharacter;
        const st = animStateFor(p, state);
        const key = st.includes('run') ? 'run' :
          st.includes('sprint') ? 'sprint' :
          st.includes('jump') || st.includes('fall') ? 'jump' :
          kind ? 'attack' : 'idle';
        const anim = cc.animations?.[key] || cc.animations?.idle;
        const src = anim?.src || cc.model;
        const img = src ? customImage(src) : null;
        const bw = cc.hitbox?.w || p.w, bh = cc.hitbox?.h || p.h;
        if (img?.complete && img.naturalWidth) {
          const frames = anim?.frames || 1, cols = anim?.cols || frames;
          const frame = Math.floor(state.t * (anim?.fps || 12)) % frames;
          const fw = img.naturalWidth / cols;
          const rows = Math.ceil(frames / cols);
          const fh = img.naturalHeight / rows;
          ctx.save();
          if (p.face < 0) { ctx.translate(cx, 0); ctx.scale(-1, 1);
            ctx.translate(-cx, 0); }
          ctx.drawImage(img, (frame % cols) * fw,
            Math.floor(frame / cols) * fh, fw, fh,
            cx - bw / 2 + (cc.hitbox?.offsetX || 0),
            y + p.h - bh + (cc.hitbox?.offsetY || 0), bw, bh);
          ctx.restore();
        } else drawCharacterBody(ctx, bodyP);
      } else drawCharacterBody(ctx, bodyP);
      if (neutralPose?.active) {
        // Blaue Energieflammen aus den Schuhsohlen (Leon):
        // vorne 1,5 Beinlaengen, Peak 2; hinten halb.
        // Gezeichnet in Paper-Transformation = Hitbox-Form.
        const flame = (footPt, tipPt, wdt) => {
          const dx = tipPt.x - footPt.x, dy = tipPt.y - footPt.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len, ny = dx / len;
          for (const [k, col] of [[1,'rgba(37,99,235,.75)'],
              [0.62,'rgba(56,189,248,.9)'],[0.3,'rgba(186,230,253,.95)']]) {
            ctx.fillStyle = col; ctx.beginPath();
            ctx.moveTo(footPt.x + nx * wdt * k, footPt.y + ny * wdt * k);
            ctx.quadraticCurveTo(
              footPt.x + dx * 0.55 + nx * wdt * 0.5 * k,
              footPt.y + dy * 0.55 + ny * wdt * 0.5 * k,
              tipPt.x, tipPt.y);
            ctx.quadraticCurveTo(
              footPt.x + dx * 0.55 - nx * wdt * 0.5 * k,
              footPt.y + dy * 0.55 - ny * wdt * 0.5 * k,
              footPt.x - nx * wdt * k, footPt.y - ny * wdt * k);
            ctx.closePath(); ctx.fill();
          }
        };
        flame(legs[1].foot,
          { x: hip.x + f * neutralPose.frontReach, y: hip.y - 4 },
          neutralPose.peak ? 13 : 10);
        flame(legs[0].foot,
          { x: hip.x - f * neutralPose.rearReach,
            y: hip.y + LEG_LENGTH * 0.30 }, 8);
      }
      ctx.restore();
      if (dodgeVis.active) ctx.filter = 'none';
      // Vorderer Arm: seine Animation vor dem Koerper (Leon)
      if (grabBehind) drawCannonFx(); else drawGrabFx();
      // Laserpeitsche selbst: Griff in der Hand, blaue
      // Schnur wabbelig beim Auswerfen, sofort straff bei
      // Treffer/Pull/Halten, kleine Blitze ueberall (Leon).
      if (kind === 'grab' || p.holding || p.lassoPulling || p.ledgeHang || p.edgePullT > 0) {
        const foeW = foeFor(state, p);
        // online-130 Lasso-Anker: Griff an der gemessenen
        // Atlas-Greifhand (HAND_ANCHOR je Charakter), nicht
        // am Rig-Punkt daneben; Fussanker = y+h.
        const _ha = handAnchorFor(p.charId,
          frameForState(p.charId, 'grab', state.t,
            animProgressFor(p, state)));
        const gripPt = { x: cx + f * _ha.dx, y: y + p.h + _ha.dy };
        let tipPt, taut = 0, wrap = false, wrapSprite = null;
        const lassoTarget = p.spriteLassoMode
          ? resolveSpriteLassoTarget(state, p) : null;
        if (p.lassoPulling && lassoTarget) {
          // Doppelt lange Peitsche straff zur eingewickelten Sprite
          const sx2 = nearestLoopX(lassoTarget.obj.x, p.x) + shift - camX;
          tipPt = { x: sx2, y: lassoTarget.obj.y };
          taut = 1; wrap = true; wrapSprite = lassoTarget.obj;
        } else if ((p.ledgeHang || p.edgePullT > 0) &&
            (p.ledgeEdge || p.edgeTarget)) {
          const e = p.ledgeEdge || p.edgeTarget;
          tipPt = { x: nearestLoopX(e.x, p.x) + shift - camX,
            y: e.y };
          taut = 1;
        } else if (p.holding && foeW) {
          const fx2 = nearestLoopX(foeW.x, p.x) + shift - camX;
          tipPt = { x: fx2 + foeW.w / 2, y: foeW.y + 42 };
          taut = 1; wrap = true;
        } else {
          const reach = grabReach(p) * aext *
            ((p.spriteLassoMode || p.enemyLassoMode ||
              p.edgeLassoMode) ? SPRITE_LASSO_SPEC.reachFactor : 1);
          const aimPt = p.edgeLassoMode && p.edgeTarget
            ? { x: nearestLoopX(p.edgeTarget.x, p.x) + shift - camX,
                y: p.edgeTarget.y }
            : lassoTarget
            ? { x: nearestLoopX(lassoTarget.obj.x, p.x) + shift - camX,
                y: lassoTarget.obj.y } : null;
          tipPt = aimPt
            ? { x: gripPt.x + (aimPt.x - gripPt.x) * aext,
                y: gripPt.y + (aimPt.y - gripPt.y) * aext }
            : { x: shoulder.x + f * reach, y: shoulder.y + 4 };
        }
        const dx = tipPt.x - gripPt.x, dy = tipPt.y - gripPt.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        const segs = 22, pts = [];
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const wob = taut ? 0
            : Math.sin(u * 9 - state.t * 34) * 13 * Math.sin(Math.PI * u)
              * (0.35 + aext);
          pts.push({ x: gripPt.x + dx * u + nx * wob,
            y: gripPt.y + dy * u + ny * wob + (taut ? 0 : Math.sin(Math.PI * u) * 7) });
        }
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const whipGlow = lassoTimingGlow(state, p).intensity;
        const glowPulse = whipGlow *
          (0.72 + 0.28 * Math.sin(state.t * 14));
        for (const [w, col, blur] of
            [[7 + 5 * glowPulse,'rgba(3,105,161,.55)',10 + 26 * glowPulse],
            [4 + 2.5 * glowPulse,LASER_WHIP_SPEC.color,12 + 24 * glowPulse],
            [1.8 + 1.6 * glowPulse,LASER_WHIP_SPEC.core,6 + 18 * glowPulse]]) {
          ctx.strokeStyle = col; ctx.lineWidth = w;
          ctx.shadowColor = LASER_WHIP_SPEC.color; ctx.shadowBlur = blur;
          ctx.beginPath();
          pts.forEach((pt, i) => i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y));
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
        // Kleine Blitze ueberall an der Peitsche
        const boltSeed = Math.floor(state.t * 24);
        ctx.strokeStyle = 'rgba(186,230,253,.95)'; ctx.lineWidth = 1.6;
        for (let i = 2; i < segs; i += 2) {
          const pt = pts[i];
          const a = ((boltSeed * 37 + i * 61) % 628) / 100;
          const bl = 6 + ((boltSeed + i * 13) % 7);
          ctx.beginPath(); ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(pt.x + Math.cos(a) * bl * 0.55,
            pt.y + Math.sin(a) * bl * 0.55);
          ctx.lineTo(pt.x + Math.cos(a + 0.7) * bl,
            pt.y + Math.sin(a + 0.7) * bl);
          ctx.stroke();
        }
        // Schwarzer Carbon-Griff in der Hand
        ctx.save(); ctx.translate(gripPt.x, gripPt.y);
        ctx.rotate(Math.atan2(dy, dx));
        ctx.fillStyle = LASER_WHIP_SPEC.grip;
        ctx.strokeStyle = '#000'; ctx.lineWidth = 1.3;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-13, -4, 24, 8, 3);
        else ctx.rect(-13, -4, 24, 8);
        ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#4b5563'; ctx.lineWidth = 1;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath(); ctx.moveTo(i * 4.4 - 2, -3.4);
          ctx.lineTo(i * 4.4 + 2, 3.4); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(i * 4.4 + 2, -3.4);
          ctx.lineTo(i * 4.4 - 2, 3.4); ctx.stroke();
        }
        ctx.restore();
        // Lasso IN der Hand, nicht ueber der Hand: Atlas-Hand
        // wird ueber Griff/Seilanfang gelegt (Clip um Griff),
        // Finger umschliessen den Griff, Seil tritt heraus.
        ctx.save(); ctx.beginPath();
        ctx.arc(gripPt.x, gripPt.y, 12, 0, 7); ctx.clip();
        drawCharacterBody(ctx, bodyP);
        ctx.restore();
        if (wrap && (foeW || wrapSprite)) {
          // Ende wickelt sich um Koerper + Arme / Sprite (Leon)
          const fx2 = wrapSprite
            ? nearestLoopX(wrapSprite.x, p.x) + shift - camX - (wrapSprite.r || 26)
            : nearestLoopX(foeW.x, p.x) + shift - camX;
          const wcx = fx2 + (wrapSprite ? (wrapSprite.r || 26) : foeW.w / 2);
          for (let i = 0; i < LASER_WHIP_SPEC.wrapTurns; i++) {
            const wy = (wrapSprite ? wrapSprite.y - 14 + i * 14
              : foeW.y + 34 + i * 15) +
              Math.sin(state.t * 19 + i) * 1.6;
            for (const [w, col] of [[5,'rgba(3,105,161,.6)'],
                [3,LASER_WHIP_SPEC.color],[1.4,LASER_WHIP_SPEC.core]]) {
              ctx.strokeStyle = col; ctx.lineWidth = w;
              ctx.shadowColor = LASER_WHIP_SPEC.color; ctx.shadowBlur = 8;
              ctx.beginPath();
              ctx.ellipse(wcx, wy, (wrapSprite ? (wrapSprite.r || 26) + 6
                : Math.max(6, (foeW.w / 2 + 7) *
                    Math.abs(foeW.grabTurn?.scaleX ?? 1))), 8.5,
                (i - 1) * 0.13, 0, 7);
              ctx.stroke();
            }
          }
          ctx.shadowBlur = 0;
        }
        ctx.restore();
      }
      // Sprite im Magen (Leon): leuchtet kurz im Bauch auf,
      // Effekt im Koerper, keine Overlay-Animation.
      if (p.eatT > 0) {
        const ph = (0.6 - p.eatT) / 0.6;
        const glowA = ph < 0.35 ? ph / 0.35 : 1 - (ph - 0.35) / 0.65;
        const belly = ctx.createRadialGradient(cx, y + 56, 2, cx, y + 56, 30);
        belly.addColorStop(0, `rgba(224,242,254,${0.95 * glowA})`);
        belly.addColorStop(0.45, `rgba(56,189,248,${0.75 * glowA})`);
        belly.addColorStop(1, 'rgba(37,99,235,0)');
        ctx.fillStyle = belly;
        ctx.beginPath(); ctx.ellipse(cx, y + 56, 21, 27, 0, 0, 7); ctx.fill();
        drawSoulSprite(ctx, cx, y + 54, 11 * glowA + 3, state.t, p.id * 3);
      }
      if (p.vomitT > 0) { // kleine Flamme am Mund beim Ausspucken
        const ph = (0.55 - p.vomitT) / 0.55;
        drawSoulSprite(ctx, cx + f * (20 + ph * 16), y + 16 + ph * 8,
          13 * (1 - ph * 0.5), state.t, p.id * 5 + 1);
      }
      // Flammenstoss/Muendungsblitz: in drawCannonFx, in
      // Kanonen-Tiefe vor/hinter dem Koerper (Leon).
      // Keine zweite Cyborg-Hand an der Kanone (Leon): Grab,
      // Halten, Werfen und Einsammeln macht nur die andere
      // Hand am eigenen Arm; die Kanone bleibt Kanone.
      if (p.downBounceT > 0) { // Bodenschlag-Aufprall sichtbar
        ctx.strokeStyle = 'rgba(253,224,71,.95)'; ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(cx, y + p.h - 3, 34, 9, 0, 0, 7); ctx.stroke();
      }
      // Gespeichertes Blinken an der Muendung: in
      // drawCannonFx, in Kanonen-Tiefe (Leon).
      // Stampfattacke sichtbar: Speed-Lines im Sturz, Hitbox =
      // Koerperunterseite, Landungs-Ring = Stosswellen-Hitbox.
      if (p.knockFlightT > 0) {
        // Flammen um den Character (Effekt, keine Overlay-
        // Animation): Zungen entgegen der Flugrichtung, klar
        // als unkontrollierter Flammenflug lesbar.
        const ang = Math.atan2(p.knockFlightVy, p.knockFlightVx);
        ctx.save(); ctx.translate(cx, y + p.h / 2); ctx.rotate(ang);
        for (let i = 0; i < 18; i++) {
          const ph = (state.t * 7 + i / 18) % 1;
          const yy = Math.sin(i * 2.7) * 42;
          const len = 34 + ph * 58;
          ctx.fillStyle = i % 3 ? 'rgba(249,115,22,.78)' : 'rgba(253,224,71,.9)';
          ctx.beginPath();
          ctx.moveTo(-18, yy - 7); ctx.lineTo(-18 - len, yy);
          ctx.lineTo(-18, yy + 7); ctx.closePath(); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(254,215,170,.9)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, 0, 38, 54, 0, 0, 7); ctx.stroke();
        ctx.restore();
      }
      if (p.fastFalling && !p.grounded) {
        ctx.strokeStyle = 'rgba(125,211,252,.8)'; ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        for (const off of [-26, -12, 12, 26]) {
          ctx.beginPath();
          ctx.moveTo(cx + off, y - 58 - (state.t * 1400 + Math.abs(off) * 3) % 36);
          ctx.lineTo(cx + off, y - 10); ctx.stroke();
        }
      }
      if (p.poundPhase === 'fall') {
        ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        for (const off of [-24, -10, 10, 24]) {
          ctx.beginPath();
          ctx.moveTo(cx + off, y - 46 - (state.t * 700 + Math.abs(off) * 3) % 30);
          ctx.lineTo(cx + off, y - 8); ctx.stroke();
        }
      }
      if (p.poundLandT > 0) {
        const prog = 1 - p.poundLandT / POUND_SPEC.landingLag;
        ctx.strokeStyle = 'rgba(253,224,71,.9)'; ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(cx, y + p.h - 4, Math.max(6, POUND_SPEC.shockRadius * prog),
          Math.max(3, 16 * prog), 0, 0, 7);
        ctx.stroke();
      }
      // Schildblase + Schild-Glow (Leon): Ein geblockter
      // Treffer zeigt keine separate Getroffen-Animation am
      // Character. Die verlorene Energie fliesst als Glow
      // aus der Blase ab (staerkerer Schlag = mehr Glow),
      // waehrend die Blase sichtbar auf die neue Groesse
      // schrumpft. Geisterring = alte Groesse, die verloren geht.
      const shieldGlow = shieldGlowVisual(p);
      if (p.shielding || p.parryFlashT > 0 || shieldGlow.active) {
        const { rx, ry, ratio } = shieldBubbleSize(shieldGlow.displayHp);
        const cy = y + 48;
        if (shieldGlow.active) { // verlorene Groesse als Geisterring
          const ghost = shieldBubbleSize(shieldGlow.fromHp);
          ctx.save();
          ctx.globalAlpha = 0.45 * (1 - shieldGlow.progress);
          ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2;
          ctx.setLineDash([6, 8]);
          ctx.beginPath(); ctx.ellipse(cx, cy, ghost.rx, ghost.ry, 0, 0, 7);
          ctx.stroke(); ctx.restore();
        }
        // online-166: Schildfarbe = eigene Spieler-Trim
        // (P1 orange, P2 blau, P3 rot, P4 gelb), nicht P3/P4=P2.
        const _trim = shieldTrimFor(p.id);
        const _rgba = a => { const n = parseInt(_trim.slice(1), 16);
          return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
        ctx.fillStyle = _rgba(.28);
        if (!p.shielding && shieldGlow.active) ctx.fillStyle = _rgba(.12);
        ctx.strokeStyle = p.parryFlashT > 0 ? '#fef08a' : _rgba(.95);
        ctx.lineWidth = p.parryFlashT > 0 ? 5 : 3;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7);
        ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(cx - rx*0.35, cy - ry*0.35,
          rx*0.28, ry*0.18, -0.6, 0, 7); ctx.stroke();
        if (shieldGlow.active) {
          const inten = shieldGlow.intensity;
          // Leuchtender Glow-Ring um die schrumpfende Blase
          ctx.save();
          ctx.strokeStyle = _rgba(.85);
          ctx.lineWidth = 1.5 + inten * 2.5;
          ctx.shadowColor = _trim;
          ctx.shadowBlur = 12 + inten * 26;
          ctx.setLineDash([10 + inten * 10, 14]);
          ctx.lineDashOffset = -state.t * (70 + inten * 150);
          ctx.globalAlpha = 0.35 + 0.55 * (1 - shieldGlow.progress);
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx + 4 + inten * 5, ry + 4 + inten * 5, 0, 0, 7);
          ctx.stroke(); ctx.restore();
          // Glow-Funken leuchten von der Trefferseite um die
          // Blase; Anzahl/Helligkeit = Staerke des Schlags.
          const impact = shieldGlow.dir > 0 ? Math.PI : 0;
          const count = Math.round(6 + inten * 14);
          ctx.save(); ctx.lineCap = 'round';
          for (let i = 0; i < count; i++) {
            const phase = (state.t * (0.9 + inten * 1.7) + i / count) % 1;
            const side = i % 2 ? 1 : -1;
            const ang = impact + side * phase * Math.PI * 1.2;
            const grow = 1.03 + phase * (0.30 + inten * 0.25);
            const px = cx + Math.cos(ang) * rx * grow;
            const py = cy + Math.sin(ang) * ry * grow;
            const pang = impact + side * Math.max(0, phase - 0.09) * Math.PI * 1.2;
            const pgrow = 1.03 + Math.max(0, phase - 0.09) * (0.30 + inten * 0.25);
            ctx.shadowColor = i % 3 ? '#67e8f9' : '#fde68a';
            ctx.shadowBlur = 8 + inten * 18;
            ctx.strokeStyle = i % 3 ? 'rgba(165,243,252,.95)' : 'rgba(254,240,138,.95)';
            ctx.globalAlpha = (1 - phase) * (0.35 + inten * 0.6);
            ctx.lineWidth = 1.5 + inten * 2.5;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(pang) * rx * pgrow,
              cy + Math.sin(pang) * ry * pgrow);
            ctx.lineTo(px, py); ctx.stroke();
          }
          ctx.restore();
        }
        if (ratio < 0.35) { // Risse = Schild kurz vor Bruch
          ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5;
          for (const a2 of [0.4, 2.2, 4.0]) {
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a2)*rx*0.3, cy + Math.sin(a2)*ry*0.3);
            ctx.lineTo(cx + Math.cos(a2+0.5)*rx*0.85, cy + Math.sin(a2+0.5)*ry*0.85);
            ctx.stroke();
          }
        }
      }
      if (p.shieldBreakT > 0) { // Sterne ueber dem Kopf
        ctx.fillStyle = '#facc15'; ctx.font = 'bold 16px system-ui';
        ctx.textAlign = 'center';
        for (let i = 0; i < 3; i++) {
          const a2 = state.t * 5 + i * 2.1;
          ctx.fillText('★', cx + Math.cos(a2) * 20, y - 14 + Math.sin(a2) * 5);
        }
      }
      if (p.hitAnimT > 0 || p.screwStunT > 0) {
        ctx.fillStyle = '#facc15'; ctx.font = 'bold 17px system-ui';
        ctx.textAlign = 'center';
        for (let i = 0; i < 3; i++) {
          const a2 = state.t * 9 + i * 2.1;
          ctx.fillText('★', cx + hitShake + Math.cos(a2) * 22,
            y - 16 + Math.sin(a2) * 5);
        }
        // Keine Linie/Outline um den Character (Leon):
        // nur rotes Aufblinken des Modells + Sterne.
      }
      ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(p.name, cx, (slide ? slide.box.y : y) - 8 + (slide ? 0 : drop));
      ctx.restore();
    }
  }

  // Kill-Blitze (Leon): orangerot, Anime-Style, fette weisse
  // Fueller-Outlines mit variabler Strichstaerke (mal schmal,
  // mal dick, wie mit Füller gezogen), plus realistischer
  // Hauptblitz von oben mit Verzweigungen + Glow.
  function seededRng(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function strokeVariableBolt(points, widths, color) {
    ctx.strokeStyle = color; ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < points.length - 1; i++) {
      ctx.lineWidth = widths[i];
      ctx.beginPath(); ctx.moveTo(points[i].x, points[i].y);
      ctx.lineTo(points[i + 1].x, points[i + 1].y); ctx.stroke();
    }
  }
  function boltPath(x0, y0, x1, y1, rng, rough = 46) {
    let points = [{ x:x0, y:y0 }, { x:x1, y:y1 }];
    for (let level = 0; level < 5; level++) {
      const next = [points[0]];
      for (let i = 0; i < points.length - 1; i++) {
        const a = points[i], b = points[i + 1];
        const mx = (a.x + b.x) / 2 + (rng() - 0.5) * rough;
        const my = (a.y + b.y) / 2 + (rng() - 0.5) * rough * 0.24;
        next.push({ x:mx, y:my }, b);
      }
      points = next; rough *= 0.52;
    }
    return points;
  }
  function drawMainStrike(vx, vy, seed, frame, topY) {
    const rng = seededRng(seed * 3 + frame * 977);
    const startX = vx + (rng() - 0.5) * 180;
    const main = boltPath(startX, topY, vx, vy, rng, 58);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const trace = (points, width, color, blur) => {
      ctx.strokeStyle = color; ctx.lineWidth = width;
      ctx.shadowColor = 'rgba(147,197,253,.95)';
      ctx.shadowBlur = blur;
      ctx.beginPath(); points.forEach((pt, i) =>
        i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y));
      ctx.stroke();
    };
    // Verzweigungen zuerst, dann Hauptkanal mit Glow-Kern
    for (let i = 0; i < 7; i++) {
      const at = main[3 + Math.floor(rng() * (main.length - 8))];
      const dir = (rng() < 0.5 ? -1 : 1);
      const branch = boltPath(at.x, at.y,
        at.x + dir * (60 + rng() * 150),
        at.y + 50 + rng() * 130, rng, 30);
      trace(branch, 5, 'rgba(191,219,254,.55)', 14);
      trace(branch, 2, 'rgba(255,255,255,.9)', 8);
    }
    trace(main, 17, 'rgba(96,165,250,.34)', 30);
    trace(main, 8, 'rgba(191,219,254,.85)', 22);
    trace(main, 3.6, '#ffffff', 14);
    trace(main, 1.4, '#ffffff', 4);
    // Einschlag-Flash direkt am Opfer
    const flash = ctx.createRadialGradient(vx, vy, 2, vx, vy, 92);
    flash.addColorStop(0, 'rgba(255,255,255,.95)');
    flash.addColorStop(0.25, 'rgba(254,215,170,.55)');
    flash.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.shadowBlur = 0; ctx.fillStyle = flash;
    ctx.beginPath(); ctx.arc(vx, vy, 92, 0, 7); ctx.fill();
    ctx.restore();
  }
  // Kill-Inszenierung (Leon, 2026-12-28): Blitz schlaegt von
  // oben in den sterbenden Character ein, aus dem Toten
  // entsteht roter Blitz-Nebel, der sich ausbreitet, beide
  // Charactere einhuellt (sie bleiben sichtbar) und fast das
  // ganze Bildzentrum bis zu den Raendern einnimmt. Im Rauch
  // kleine rote Energieblitze. Danach Sarg + Glocke wie bisher.
  function drawKillLightning(camX) {
    const fx = state.killFx; if (!fx) return;
    const frame = Math.floor(fx.t * 18);
    const centerOf = pl => ({
      x:nearestLoopX(pl.x + pl.w / 2, camX + view.w / 2) - camX,
      y:pl.y + pl.h / 2 });
    const victim = state.players[fx.victimId] || fx.victimRef;
    const attacker = fx.attackerId >= 0
      ? state.players[fx.attackerId] : fx.attackerRef;
    const vc = centerOf(victim);
    const ac = attacker && attacker !== victim ? centerOf(attacker) : vc;
    const mid = { x:(vc.x + ac.x) / 2, y:(vc.y + ac.y) / 2 };
    const prog = Math.min(1, fx.t / (fx.duration || KILL_SPEC.duration));
    const env = killFxEnvelope(fx);
    // 1) Einschlag von oben in den Toten (frueh, dann weg)
    if (fx.t < 0.34) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - fx.t / 0.34);
      drawMainStrike(vc.x, vc.y - 18, fx.seed, frame,
        vc.y - view.h * 1.15);
      ctx.restore();
    }
    // 2) Roter Rauch aus dem Toten: waechst vom Opfer zur
    // Bildmitte und fuellt fast das ganze Zentrum.
    const grow = smooth01((fx.t - 0.06) / 0.42);
    if (grow <= 0) return;
    const z = drawWorld.killZoom || 1;
    const visW = view.w / z, visH = view.h / z;
    const cx = vc.x + (mid.x - vc.x) * grow;
    const cy = vc.y + (mid.y - vc.y) * grow;
    const rx = (40 + (visW * 0.56 - 40) * grow);
    const ry = (40 + (visH * 0.56 - 40) * grow);
    const fade = env * (1 - smooth01((prog - 0.78) / 0.22));
    const rng = seededRng(fx.seed * 31 + 7);
    ctx.save();
    // Grund-Nebel: grosse weiche rote Wolke
    const base = ctx.createRadialGradient(cx, cy, 10, cx, cy,
      Math.max(rx, ry));
    base.addColorStop(0, `rgba(190,18,40,${0.42 * fade})`);
    base.addColorStop(0.55, `rgba(140,10,32,${0.26 * fade})`);
    base.addColorStop(1, 'rgba(90,4,20,0)');
    ctx.fillStyle = base;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.fill();
    // Rauchwolken mit Tiefe (deterministisch, driften langsam)
    for (let i = 0; i < 44; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = Math.pow(rng(), 0.62);
      const drift = 1 + Math.sin(fx.t * 1.6 + i * 2.3) * 0.05;
      const px = cx + Math.cos(ang) * rx * dist * drift;
      const py = cy + Math.sin(ang) * ry * dist * drift;
      const pr = (0.16 + rng() * 0.30) * Math.min(rx, ry) *
        (0.7 + grow * 0.5);
      const dark = rng() > 0.45;
      const g = ctx.createRadialGradient(px, py, 2, px, py, pr);
      const a = (dark ? 0.26 : 0.19) * fade * grow;
      g.addColorStop(0, dark ? `rgba(120,8,28,${a})`
        : `rgba(225,29,72,${a})`);
      g.addColorStop(1, 'rgba(120,8,28,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.fill();
    }
    // 3) Kleine rote Energieblitze IM Rauch (nicht willkuerlich
    // ueber den Charactern): kurze Zacken, wechseln im Takt.
    const boltRng = seededRng(fx.seed * 57 +
      Math.floor(fx.t / 0.07) * 1013);
    const bolts = Math.round(10 + grow * 14);
    ctx.lineCap = 'round';
    for (let i = 0; i < bolts; i++) {
      const ang = boltRng() * Math.PI * 2;
      const dist = Math.pow(boltRng(), 0.7);
      let px = cx + Math.cos(ang) * rx * dist;
      let py = cy + Math.sin(ang) * ry * dist;
      const dir = boltRng() * Math.PI * 2;
      const pts = [[px, py]];
      const segs = 3 + Math.floor(boltRng() * 3);
      for (let j = 0; j < segs; j++) {
        const a2 = dir + (boltRng() - 0.5) * 1.6;
        const len = 7 + boltRng() * 15;
        px += Math.cos(a2) * len; py += Math.sin(a2) * len;
        pts.push([px, py]);
      }
      for (const [w, style] of [[4.5, `rgba(239,68,68,${0.55 * fade})`],
          [1.6, `rgba(255,230,235,${0.9 * fade})`]]) {
        ctx.strokeStyle = style; ctx.lineWidth = w;
        ctx.beginPath();
        pts.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        ctx.stroke();
      }
    }
    // Einschlag-Glut am Toten, aus dem der Nebel entsteht
    const glow = ctx.createRadialGradient(vc.x, vc.y, 2, vc.x, vc.y, 90);
    glow.addColorStop(0, `rgba(255,120,130,${0.5 * fade})`);
    glow.addColorStop(1, 'rgba(255,60,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(vc.x, vc.y, 90, 0, 7); ctx.fill();
    ctx.restore();
  }
  function drawWorld(camX, camY = 0, copyX = 0, copyY = 0) {
    setActiveMap(state.map || state.mapId || 'arena');
    const theme = activeMap.theme || {};
    const killVis = killFxVisual(state);
    if (copyX || copyY) {
      // Loop-Kopie (Foto/Wrap): Hintergrund nur einmal (Kopie 0)
    } else if (killVis.active && !photoCam.active) {
      // Map komplett schwarz, Hintergrund flackert dahinter
      // wie bei einem Blitzeinschlag (Leon).
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, view.w, view.h);
      if (killVis.flicker > 0.01) {
        ctx.fillStyle = `rgba(191,219,254,${killVis.flicker * killVis.black})`;
        ctx.fillRect(0, 0, view.w, view.h);
      }
    } else {
    // Futuristisches 2.5D-Backdrop (Leon): drei Tiefenebenen
    // mit Parallax, dicht gefuellt, Drohnen/Flugzeuge/Holo-
    // Schilder/winzige Leute, Loop nahtlos (art.js).
    if (photoCam.active) {
      // Hintergrund mit derselben Kamera + uniformem Zoom wie die
      // Welt (Leon: keine Hintergrundverschiebungen, kein Squeeze).
      // Pitch/Yaw verschieben nur die Kulisse als Orbit-Parallax,
      // das Bild wird nie gequetscht. Roll bekommt Deckungs-
      // Reserve, damit keine leeren Ecken entstehen.
      const z = photoCam.zoom;
      const cover = Math.abs(photoCam.roll) > 0.01 ? 1.5 : 1;
      const bw = view.w / z * cover, bh = view.h / z * cover;
      ctx.save();
      ctx.translate(view.w/2, view.h/2);
      ctx.rotate(photoCam.roll);
      ctx.scale(z, z);
      ctx.translate(-bw/2, -bh/2);
      drawBackdrop(ctx, activeMap,
        photoCam.x - bw/2 + photoCam.yaw * 140,
        photoCam.y - photoCam.pitch * 120 - bh/2,
        { w: bw, h: bh }, state.t);
      ctx.restore();
    } else {
      drawBackdrop(ctx, activeMap, camX, camY, view, state.t);
      // Editor-Hintergrund-Layer (Leon online-199): beliebig
      // viele, Reihenfolge = Zeichenreihenfolge, Parallax/
      // Opacity/Position/Skalierung je Layer.
      for (const layer of state.backgroundLayers || activeMap.backgroundLayers || []) {
        if (layer.visible === false) continue;
        ctx.save(); ctx.globalAlpha = layer.opacity ?? 1;
        const lx = (layer.x || 0) - camX * (layer.parallax || 0);
        const ly = (layer.y || 0) - camY * (layer.parallax || 0);
        if (layer.src) {
          const img = customImage(layer.src);
          if (img?.complete && img.naturalWidth)
            ctx.drawImage(img, lx, ly,
              view.w * (layer.scale || 1), view.h * (layer.scale || 1));
          else { ctx.fillStyle = layer.color || '#87ceeb';
            ctx.fillRect(lx, ly, view.w * (layer.scale || 1),
              view.h * (layer.scale || 1)); }
        } else { ctx.fillStyle = layer.color || '#87ceeb';
          ctx.fillRect(lx, ly, view.w * (layer.scale || 1),
            view.h * (layer.scale || 1)); }
        ctx.restore();
      }
    }
    }
    ctx.save();
    if (photoCam.active) {
      // Uniformer Zoom in X UND Y (Leon: keine Squeezes). Pitch
      // ist Kamera-Hoehe statt Y-Quetschung, Sphere-Orbit um die
      // Figuren-Mitte bleibt ueber Pan/Yaw/Pitch/Roll.
      ctx.translate(view.w/2, view.h/2);
      ctx.rotate(photoCam.roll);
      ctx.scale(photoCam.zoom, photoCam.zoom);
      ctx.translate(-view.w/2 + copyX,
        -photoCam.y + photoCam.pitch*120 + copyY);
    } else {
      // Kamera exakt auf den Character: FOV der aktiven
      // Ausrichtung skaliert gleichmaessig in X und Y um die
      // Mitte des eigenen Screens (kein Quetschen), camY setzt
      // den Character vertikal genau auf diese Mitte.
      const baseZ = clampFov(graphics.zoom, graphics.orientation);
      // Kill-Zoom (Leon): Mitte zwischen Angreifer und Opfer,
      // in jedem Split-Bildteil gleich, danach exakt zurueck
      // auf Character-Mitte/FOV des Spielers.
      const kc = killCamera(state, view.w, view.h, baseZ);
      const z = kc.active ? kc.zoom : baseZ;
      const centerPreX = kc.active
        ? nearestLoopX(kc.centerX, camX + view.w / 2) - camX
        : view.w / 2;
      const centerPreY = kc.active
        ? Math.max(kc.centerY, view.h / (2 * z))
        : view.h / 2 + camY;
      const ks = killShakeOffset(state), hs = hitShakeOffset(state);
      const shake = { x: ks.x + hs.x, y: ks.y + hs.y };
      ctx.translate(view.w/2 + shake.x, view.h/2 + shake.y);
      ctx.scale(z, z);
      ctx.translate(-centerPreX + copyX, -centerPreY + copyY);
      drawWorld.killZoom = z; drawWorld.killCenterX = centerPreX;
      drawWorld.killCenterY = centerPreY;
    }
    // Sichtbarer Weltbereich: bei FOV 50% doppelt so breit, damit
    // wirklich mehr Map zu sehen ist statt leerer Raender (Leon)
    // Foto: sichtbarer Weltbereich folgt dem Zoom (vorher fix 1:
    // beim Rauszoomen fehlten Bloecke an den Raendern, Leon).
    // Roll-Diagonale als Reserve, damit auch gedreht nichts fehlt.
    const fovZ = photoCam.active ? photoCam.zoom
      : (drawWorld.killZoom ||
        clampFov(graphics.zoom, graphics.orientation));
    const rollCos = photoCam.active ? Math.abs(Math.cos(photoCam.roll)) : 1;
    const rollSin = photoCam.active ? Math.abs(Math.sin(photoCam.roll)) : 0;
    const visW = (view.w * rollCos + view.h * rollSin) / fovZ;
    const visCenterX = photoCam.active ? view.w / 2 - copyX
      : (drawWorld.killCenterX ?? view.w / 2);
    const visL = visCenterX - visW/2, visR = visCenterX + visW/2;
    const visH = (view.h * rollCos + view.w * rollSin) / fovZ;
    const visT = (photoCam.active
      ? photoCam.y - photoCam.pitch*120 - copyY
      : (drawWorld.killCenterY ?? view.h/2 + camY)) - visH/2;
    const visB = visT + visH;
    // Kein Tile-Gitter mehr (Leon): Boden ist eine
    // zusammenhaengende Struktur, keine Bloecke nebeneinander.
    const tx0 = Math.floor((camX + visL) / UNIT) - 1, tx1 = Math.floor((camX + visR) / UNIT) + 1;
    // Foto vertikal: Map-Periode wiederholt sich oben/unten, statt
    // leerer Raender (Leon: im schlimmsten Fall doppelt sehen).
    // online-203 Desktop-Lag: nur sichtbare Zeilen zeichnen.
    // Vorher liefen alle 30 Map-Zeilen (Terrain, Spezial-
    // Bloecke, Leitern, Schatten-Werfer) durch jeden Frame,
    // obwohl Desktop-FOV nur ~12 Zeilen zeigt - in Regionen
    // mit vielen Plattformen oben/unten ausserhalb des Bildes
    // wurde das zum Lag. Eine Zeile Reserve fuer 2.5D-Kanten,
    // Tropfen und Schattenbaender an den Bildraendern.
    const ty0 = photoCam.active ? Math.floor(visT / UNIT) - 1
      : Math.max(0, Math.floor(visT / UNIT) - 1);
    const ty1 = photoCam.active ? Math.ceil(visB / UNIT) + 1
      : Math.min(MAP.length - 1, Math.ceil(visB / UNIT) + 1);
    const wrapTy = ty => ((ty % MAP.length) + MAP.length) % MAP.length;
    // Leitern mit Tiefe: Schatten versetzt, Holme + Sprossen
    // plastisch, hinter den Charactern (verdeckt keine Action).
    if (!killVis.active) for (let ty = ty0; ty <= ty1; ty++)
      for (let tx = tx0; tx <= tx1; tx++) {
        const wtx = ((tx % activeMap.width) + activeMap.width) % activeMap.width;
        if (MAP[wrapTy(ty)][wtx] !== LADDER_CHAR) continue;
        const x = tx * UNIT - camX, y = ty * UNIT;
        drawLadderTile(ctx, x, y, UNIT, theme.accent || '#f97316');
      }
    // Editor-Elemente/Deko/Assets (Registry): frei platziert,
    // mit Scale/Opacity/Rotation; Spawn-Marker nur Deko im Spiel.
    if (!killVis.active) for (const e of state.customElements || activeMap.elements || []) {
      if (['coin','player-spawn','sprite','enemy'].includes(e.type)) continue;
      const ex = e.x * UNIT - camX, ey = e.y * UNIT;
      if (ex < visL - 160 || ex > visR + 160 ||
          ey < visT - 160 || ey > visB + 160) continue;
      ctx.save(); ctx.globalAlpha = e.opacity ?? 1;
      ctx.translate(ex, ey); ctx.rotate(e.rotation || 0);
      const sc = e.scale || 1;
      if (e.asset) {
        const img = customImage(e.asset);
        if (img?.complete && img.naturalWidth)
          ctx.drawImage(img, -32 * sc, -32 * sc, 64 * sc, 64 * sc);
      } else {
        ctx.font = `${Math.round(34 * sc)}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const def = mapElementPalette().find(d => d.id === e.type);
        ctx.fillText(def?.icon || '◆', 0, 0);
      }
      ctx.restore();
    }
    // Frei gezeichnete Objekte + Effekte (Editor): Formen
    // werden gezeichnet, Physics wirkt ueber rasterisierte Tiles.
    if (!killVis.active) for (const sh of activeMap.drawings || []) {
      const sx = sh.x * UNIT - camX, sy = sh.y * UNIT;
      if (sx < visL - 320 || sx > visR + 320 ||
          sy < visT - 320 || sy > visB + 320) continue;
      ctx.save();
      if ((sh.effects || []).includes('glow')) {
        ctx.shadowColor = '#facc15'; ctx.shadowBlur = 24;
      }
      if ((sh.effects || []).includes('transparent')) ctx.globalAlpha = .55;
      ctx.fillStyle = sh.color || '#38bdf8';
      ctx.strokeStyle = sh.color || '#38bdf8'; ctx.lineWidth = 4;
      ctx.beginPath();
      if (sh.shape === 'circle') ctx.arc(sx + sh.w / 2, sy + sh.h / 2,
        sh.r || sh.w / 2, 0, 7);
      else if ((sh.shape === 'polygon' || sh.shape === 'free') &&
          sh.points?.length) {
        sh.points.forEach((pt, i) => i ? ctx.lineTo(sx + pt[0] * UNIT, sy + pt[1] * UNIT)
          : ctx.moveTo(sx + pt[0] * UNIT, sy + pt[1] * UNIT));
        ctx.closePath();
      } else ctx.rect(sx, sy, sh.w, sh.h);
      ctx.fill(); ctx.stroke(); ctx.restore();
    }
    // Boden/Plattformen als zusammenhaengende Laeufe (Leon):
    // keine Einzelbloecke nebeneinander, Muster laufen ueber
    // Tile-Grenzen hinweg. Unterster Boden fuellt immer bis
    // zum unteren Bildschirmrand (visB). Spezial-Bloecke
    // (?, B, P, H) bleiben einzelne Objekte.
    for (let ty = ty0; ty <= ty1; ty++) {
      const specials = [];
      let run = null;
      const flushRun = () => {
        if (!run) return;
        const isBottom = !photoCam.active && ty === MAP.length - 1;
        const runH = run.ch === '=' ? UNIT / 2
          : isBottom ? Math.max(UNIT, visB - run.y + 2) : UNIT;
        if (killVis.active) { // Map komplett schwarz (Leon)
          ctx.fillStyle = '#000';
          ctx.fillRect(run.x, run.y, run.w, runH);
        } else if (run.ch === '=') {
          drawPlatformRun(ctx, { ...run, h: runH, unit: UNIT },
            theme, state.t);
        } else {
          drawTerrainRun(ctx, { ...run, h: runH, unit: UNIT },
            theme, state.t);
        }
        run = null;
      };
      for (let tx = tx0; tx <= tx1; tx++) {
        const b = blockAt(tx, photoCam.active ? wrapTy(ty) : ty);
        if (!b || (b.ch !== '#' && b.ch !== '=')) {
          flushRun();
          if (b) specials.push({ b, tx });
          continue;
        }
        const above = blockAt(tx, photoCam.active ? wrapTy(ty - 1) : ty - 1);
        const below = blockAt(tx, photoCam.active ? wrapTy(ty + 1) : ty + 1);
        const isBottom = !photoCam.active && ty === MAP.length - 1;
        const cell = {
          x: tx * UNIT - camX, w: UNIT, tx, ty: b.ty,
          aboveEmpty: !above,
          belowEmpty: isBottom ? false : !below,
          leftEmpty: blockAt(tx - 1, photoCam.active ? wrapTy(ty) : ty)?.ch !== b.ch,
          rightEmpty: blockAt(tx + 1, photoCam.active ? wrapTy(ty) : ty)?.ch !== b.ch,
        };
        if (run && run.ch === b.ch &&
            Math.abs(run.x + run.w - cell.x) < 0.5) {
          run.w += UNIT; run.cells.push(cell);
        } else {
          flushRun();
          run = { ch: b.ch, x: cell.x, y: ty * UNIT, w: UNIT,
            worldX: tx * UNIT, worldY: ty * UNIT, cells: [cell] };
        }
      }
      flushRun();
      for (const { b, tx } of specials) {
        b.aboveEmpty = !blockAt(tx, photoCam.active ? wrapTy(ty - 1) : ty - 1);
        b.rightEmpty = !blockAt(tx + 1, photoCam.active ? wrapTy(ty) : ty);
        b.belowEmpty = !blockAt(tx, photoCam.active ? wrapTy(ty + 1) : ty + 1);
        const x = tx * UNIT - camX;
        const y = ty * UNIT + blockBumpOffset(state, b.tx, b.ty);
        const used = b.ch === '?' && state.usedItems?.has(`${b.tx},${b.ty}`);
        if (killVis.active) {
          ctx.fillStyle = '#000'; ctx.fillRect(x, y, UNIT, UNIT);
          continue;
        }
        drawBlock(ctx, b, x, y, UNIT, theme, state.t, used,
          b.ch === '?' ? itemBoxKind(state, b.tx, b.ty) : null,
          b.ch === '?' ? chestOpen01(state, b.tx, b.ty) : 0);
      }
    }
    // Angerissene Bloecke (Leon 20:30): deutlicher Riss nach
    // dem 1. Angriffs-Treffer, damit klar ist: noch 1 Treffer.
    if (!killVis.active && state.blockHits) {
      const entries = state.blockHits instanceof Map
        ? [...state.blockHits.entries()]
        : Object.entries(state.blockHits);
      for (const [key] of entries) {
        const [btx, bty] = key.split(',').map(Number);
        if (!blockAt(btx, bty)) continue;
        const bx = nearestLoopX(btx * UNIT, camX + view.w / 2) - camX;
        if (bx < visL - UNIT || bx > visR + UNIT) continue;
        const by = bty * UNIT;
        ctx.save();
        ctx.strokeStyle = 'rgba(12,6,2,.92)'; ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx + 6, by + 4); ctx.lineTo(bx + 20, by + 18);
        ctx.lineTo(bx + 14, by + 30); ctx.lineTo(bx + 26, by + 44);
        ctx.moveTo(bx + 20, by + 18); ctx.lineTo(bx + 38, by + 12);
        ctx.moveTo(bx + 14, by + 30); ctx.lineTo(bx + 4, by + 42);
        ctx.moveTo(bx + 26, by + 44); ctx.lineTo(bx + 40, by + 38);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(bx + 8, by + 6); ctx.lineTo(bx + 21, by + 19);
        ctx.lineTo(bx + 15, by + 31); ctx.lineTo(bx + 27, by + 43);
        ctx.stroke();
        ctx.restore();
      }
      // Kleine Splitter beim Anreissen
      for (const fx of state.blockCrackFx || []) {
        const fxX = nearestLoopX(fx.x, camX + view.w / 2) - camX;
        const prog = 1 - fx.t / 0.45;
        ctx.save(); ctx.globalAlpha = 1 - prog;
        ctx.fillStyle = 'rgba(30,18,8,.85)';
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9 + (fx.seed || 0);
          ctx.fillRect(fxX + Math.cos(a) * prog * 26 - 2,
            fx.y + Math.sin(a) * prog * 18 + prog * 14 - 2, 4, 4);
        }
        ctx.restore();
      }
    }
    // Licht & Schatten (Leon 15:37, korrigiert 20:36):
    // KEIN Schatten direkt unter Plattformen/Bloecken und
    // keine AO-Kante darunter. Der Schatten wird von der
    // Plattform weg geworfen, wie Sonne/Mond relativ zu
    // ihr stehen (links -> nach rechts, rechts -> links),
    // Laenge aus Fallhoehe/Elevation. Er landet nur auf
    // echten Empfaengerflaechen und wird auf sie geclippt;
    // ueber Loechern/Luft faellt der Rest weiter nach unten.
    const light = lightState(activeMap, view, camX, camY, state.t);
    const shadowSolid = b => b && ['#','=','?','B'].includes(b.ch);
    if (!killVis.active) {
      const castSegment = seg => {
        const screenX = seg.x + seg.w / 2;
        const screenY = seg.bottomY - camY;
        const slope = shadowSlopeForCaster(light, screenX, screenY);
        // Intervall des Werfers in Weltkoordinaten; je Reihe
        // darunter projizieren, Trefferflaechen abziehen und
        // den Rest weiter fallen lassen (Schatten teilt sich
        // an Plattformkanten/Loechern wie in echt).
        let intervals = [[seg.worldX, seg.worldX + seg.w]];
        for (let ty = seg.ty + 1; ty < MAP.length && intervals.length;
             ty++) {
          const groundY = ty * UNIT;
          // online-203: Empfaenger ausserhalb des Bildes gar
          // nicht erst projizieren (Intervall-Splitting war
          // in dichten Plattform-Regionen quadratisch teuer).
          if (!photoCam.active && groundY > visB + UNIT) break;
          const drop = groundY - seg.bottomY;
          if (drop < 2) continue;
          const shift = slope * drop;
          const next = [];
          for (const [a0, b0] of intervals) {
            const a = a0 + shift, b = b0 + shift;
            let rest = [[a, b]];
            const txA = Math.floor(a / UNIT), txB = Math.floor((b - 0.01) / UNIT);
            for (let tx = txA; tx <= txB; tx++) {
              const recv = blockAt(tx, ty);
              // Nur freie Oberkanten empfangen Schatten.
              if (!shadowSolid(recv) || shadowSolid(blockAt(tx, ty - 1)))
                continue;
              const cx0 = Math.max(a, tx * UNIT);
              const cx1 = Math.min(b, tx * UNIT + UNIT);
              if (cx1 - cx0 < 1) continue;
              if (!photoCam.active && groundY < visT - UNIT) {
                // Schatten liegt oberhalb des Bildes: nur
                // Intervall abziehen, nichts zeichnen.
              } else drawCastShadowBand(ctx, seg.x, seg.bottomY, seg.w,
                groundY, light, { slope, screenX, screenY,
                  clipX: cx0 - camX, clipW: cx1 - cx0 });
              const kept = [];
              for (const [r0, r1] of rest) {
                if (cx0 > r0) kept.push([r0, Math.min(r1, cx0)]);
                if (cx1 < r1) kept.push([Math.max(r0, cx1), r1]);
              }
              rest = kept.filter(([r0, r1]) => r1 - r0 > 1);
            }
            // Rest in Werfer-Koordinaten zurueck fuer naechste Reihe
            for (const [r0, r1] of rest) next.push([r0 - shift, r1 - shift]);
          }
          intervals = next;
        }
      };
      for (let ty = Math.max(0, ty0); ty <= Math.min(ty1, MAP.length - 1); ty++) {
        let seg = null;
        const flushSeg = () => { if (seg) castSegment(seg); seg = null; };
        for (let tx = tx0; tx <= tx1; tx++) {
          const b = blockAt(tx, ty);
          const caster = shadowSolid(b) && !blockAt(tx, ty + 1);
          if (!caster) { flushSeg(); continue; }
          const bottomY = ty * UNIT + (b.ch === '=' ? UNIT / 2 : UNIT);
          const x = tx * UNIT - camX;
          if (seg && seg.bottomY === bottomY &&
              Math.abs(seg.x + seg.w - x) < 0.5) seg.w += UNIT;
          else {
            flushSeg();
            seg = { x, w: UNIT, bottomY, ty, worldX: tx * UNIT };
          }
        }
        flushSeg();
      }
      // Kontaktschatten Character + Gegner auf der Flaeche
      // darunter, versetzt nach Sonnenstand (Leon)
      const contactFor = (cxWorld, feetY, w) => {
        const tx = Math.floor(cxWorld / UNIT);
        let groundTy = null;
        for (let ty = Math.max(0, Math.floor((feetY - 4) / UNIT));
             ty < MAP.length; ty++) {
          const b = blockAt(tx, ty);
          if (b && ['#','=','?','B'].includes(b.ch) &&
              ty * UNIT >= feetY - 4) { groundTy = ty; break; }
        }
        if (groundTy == null) return;
        const groundY = groundTy * UNIT;
        if (groundY < feetY - 4) return;
        const cx = nearestLoopX(cxWorld, camX + view.w / 2) - camX;
        drawContactShadow(ctx, cx, feetY, groundY, light, w);
      };
      for (const pl of state.players || [])
        if (!pl.out) contactFor(pl.x + pl.w / 2, pl.y + pl.h, 44);
      for (const e of state.enemies || [])
        if (e.state !== 'dead')
          contactFor(e.x + e.w / 2, e.y + e.h, 32);
    }
    // Portale (Leon 15:26): horizontale Loecher im Boden oder
    // unter Plattformen, Symbol + dunkel/hell-Farbe je Paar,
    // Augen nur am Gegner-Ausgang A.
    for (const pair of killVis.active ? [] : state.portals || portalPairsForMap(activeMap, state.portalPairCount)) {
      for (const portal of [pair.a, pair.b]) {
        const px = nearestLoopX(portal.x, camX + view.w / 2) - camX;
        if (px < visL - 90 || px > visR + 90) continue;
        const cy = portal.top + (portal.orient === 'ceiling' ? 3 : -3);
        const pulse = 1 + Math.sin(state.t * 4 + pair.pair * 2) * 0.05;
        // Loch: dunkler Schlund mit Farb-Rand (dunkel/hell)
        const grad = ctx.createRadialGradient(px, cy, 3, px, cy, 52);
        grad.addColorStop(0, '#020617');
        grad.addColorStop(0.55, portal.color);
        grad.addColorStop(1, 'rgba(2,6,23,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(px, cy, 52 * pulse, 17 * pulse, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = portal.color; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(px, cy, 48 * pulse, 15 * pulse, 0, 0, 7);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 2.4;
        for (let i = 0; i < 3; i++) {
          const a0 = state.t * (portal.side === 'a' ? 3.2 : -3.2) + i * 2.1;
          ctx.beginPath();
          ctx.ellipse(px, cy, 34, 10, 0, a0, a0 + 1.2); ctx.stroke();
        }
        // Zugehoeriges Symbol schwebt am Loch (Leon)
        const symY = portal.orient === 'ceiling' ? cy + 34 : cy - 26;
        ctx.font = 'bold 22px system-ui'; ctx.textAlign = 'center';
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(2,6,23,.85)';
        ctx.strokeText(pair.symbol, px, symY);
        ctx.fillStyle = portal.color;
        ctx.fillText(pair.symbol, px, symY);
        if (portal.enemyExit) {
          ctx.font = 'bold 13px system-ui';
          ctx.fillText('\u{1f440}', px + 46, symY);
        }
      }
    }
    for (const fx of killVis.active ? [] : state.portalFx || []) {
      const px = nearestLoopX(fx.x, camX + view.w / 2) - camX;
      const prog = 1 - fx.t / 0.45;
      ctx.strokeStyle = fx.color || 'rgba(103,232,249,.9)';
      ctx.globalAlpha = 1 - prog; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(px, fx.y, 30 + prog * 44, 10 + prog * 16, 0, 0, 7);
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    // Todesloecher (Leon 16:48): KEINE schwarze Textur im
    // Loch - kein dunkler Schacht, keine schwarzen Waende.
    // Durch das offene Loch sieht man normal den Hintergrund
    // (Foto + alte Layer) weiterlaufen; nur dezente
    // Warnstreifen markieren die Gefahr. KEIN Totenkopf-
    // Symbol ueber Loechern (Leon 16:53).
    for (const hole of killVis.active ? []
        : state.deathHoles || deathHolesForMap(activeMap, true, state.portalPairCount)) {
      const hx = nearestLoopX(hole.cx, camX + view.w / 2) - camX;
      if (hx < visL - 160 || hx > visR + 160) continue;
      const open = deathHoleOpen(state, hole);
      const left = hx - hole.w / 2, right = hx + hole.w / 2;
      // Warnstreifen an beiden Kanten (offen wie versperrt)
      for (const ex of [left - 4, right - 8]) {
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = i % 2 ? '#111827' : '#facc15';
          ctx.save();
          ctx.beginPath(); ctx.rect(ex, hole.top - 8, 12, 8); ctx.clip();
          ctx.translate(ex + i * 6 - 6, hole.top - 8);
          ctx.rotate(0.7); ctx.fillRect(0, -6, 4, 22);
          ctx.restore();
        }
      }
      if (!open) {
        // Risse + Warnzeichen auf der Abdeckung
        ctx.strokeStyle = 'rgba(20,10,4,.8)'; ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const bx = left + i * UNIT;
          ctx.beginPath();
          ctx.moveTo(bx + 8, hole.top + 8);
          ctx.lineTo(bx + 22, hole.top + 24);
          ctx.lineTo(bx + 14, hole.top + 40);
          ctx.moveTo(bx + 22, hole.top + 24);
          ctx.lineTo(bx + 38, hole.top + 34);
          ctx.stroke();
        }
      }
    }
    for (const fx of killVis.active ? [] : state.deathFx || []) {
      const fxX = nearestLoopX(fx.x, camX + view.w / 2) - camX;
      const prog = 1 - fx.t / 0.8;
      ctx.globalAlpha = 1 - prog;
      ctx.strokeStyle = '#f87171'; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(fxX, fx.y - 10 - prog * 30,
        18 + prog * 34, 6 + prog * 12, 0, 0, 7);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // Riesige Stichflamme (Leon online-99): Tod ausserhalb
    // des Bildes, unten wie oben, bis halbe Map hoch, leicht
    // geneigt entgegen der Laufrichtung.
    for (const fx of state.deathFlames || []) {
      const pose = deathFlamePose(fx);
      const prog = 1 - fx.t / DEATH_ZONE_SPEC.flameSeconds;
      const grow = Math.min(1, prog / 0.18);
      const fade = prog > 0.7 ? 1 - (prog - 0.7) / 0.3 : 1;
      const fxX = nearestLoopX(fx.x, camX + view.w / 2) - camX;
      const flick = 1 + Math.sin(state.t * 31 + (fx.seed || 0)) * 0.05;
      const H = pose.height * grow * flick;
      const tipX = fxX + pose.tipDx * grow;
      const tipY = fx.edge === 'top' ? H : WORLD.h - H;
      const baseY = pose.baseY;
      ctx.save(); ctx.globalAlpha = 0.92 * fade;
      const layers = [
        [64, 'rgba(249,115,22,.85)'], [46, 'rgba(234,88,12,.9)'],
        [30, 'rgba(250,204,21,.95)'], [16, 'rgba(255,255,255,.95)']];
      for (const [halfW, col] of layers) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(fxX - halfW, baseY);
        ctx.quadraticCurveTo(fxX - halfW * 0.55,
          baseY + (tipY - baseY) * 0.55, tipX, tipY);
        ctx.quadraticCurveTo(fxX + halfW * 0.55,
          baseY + (tipY - baseY) * 0.55, fxX + halfW, baseY);
        ctx.closePath(); ctx.fill();
      }
      // Funken entlang der Flamme
      ctx.fillStyle = 'rgba(254,240,138,.95)';
      for (let i = 0; i < 14; i++) {
        const f = ((i * 0.618 + prog * 1.7) % 1);
        const sx = fxX + pose.tipDx * f +
          Math.sin(i * 7.3 + state.t * 9) * 26 * (1 - f);
        const sy = baseY + (tipY - baseY) * f;
        ctx.beginPath(); ctx.arc(sx, sy, 3.2 - f * 1.6, 0, 7);
        ctx.fill();
      }
      ctx.restore();
    }
    // Bruchstuecke zerbrochener Bloecke (Leon): Material-
    // Splitter in den Farben der Foto-Textur + Staubwolke,
    // physikalisch fallend, nicht nur flache Quadrate.
    for (const fx of killVis.active ? [] : state.blockBreakFx || []) {
      const fxX = nearestLoopX(fx.x, camX + view.w / 2) - camX;
      const prog = 1 - fx.t / 0.75;
      const cols = FRAGILE_BLOCK_SHARDS[fx.kind] ||
        FRAGILE_BLOCK_SHARDS.night;
      // Staub
      ctx.save();
      ctx.globalAlpha = 0.34 * (1 - prog);
      ctx.fillStyle = cols[2];
      for (let i = 0; i < 6; i++) {
        const a = (fx.seed || 0) + i * 1.13;
        ctx.beginPath();
        ctx.ellipse(fxX + Math.cos(a) * prog * 34,
          fx.y + Math.sin(a) * prog * 16 + prog * 18,
          10 + prog * 18, 6 + prog * 9, a, 0, 7);
        ctx.fill();
      }
      ctx.restore();
      // Splitter: unregelmaessige Dreiecke/Vierecke mit Kante
      for (let i = 0; i < 16; i++) {
        const a = i * 2.399 + (fx.seed || 0) * 0.37; // Goldwinkel
        const speed = 34 + (i % 5) * 15;
        const sx = fxX + Math.cos(a) * prog * speed;
        const sy = fx.y + Math.sin(a) * prog * speed * 0.55 +
          prog * prog * 72 - prog * 18;
        const sz = Math.max(2.4, 10 - prog * 5 - (i % 4) * 1.4);
        ctx.save(); ctx.translate(sx, sy);
        ctx.rotate(a + prog * (3 + (i % 3)));
        ctx.globalAlpha = 1 - prog * 0.55;
        ctx.fillStyle = cols[i % cols.length];
        ctx.strokeStyle = 'rgba(10,6,3,.72)'; ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-sz / 2, sz * 0.34); ctx.lineTo(-sz * 0.08, -sz / 2);
        ctx.lineTo(sz / 2, -sz * 0.18); ctx.lineTo(sz * 0.24, sz / 2);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.42)';
        ctx.beginPath(); ctx.moveTo(-sz * 0.08, -sz / 2);
        ctx.lineTo(sz / 2, -sz * 0.18); ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    // Muenzen (gold, drehend) + Sprite-Flamme mit Sonnenbrille
    for (const coin of killVis.active ? [] : state.coins || []) {
      if (coin.taken) continue;
      const cx = nearestLoopX(coin.x, camX + view.w/2) - camX;
      if (cx < visL - 40 || cx > visR + 40) continue;
      const squash = Math.abs(Math.sin(state.t * 4 + coin.tx)) * 0.75 + 0.25;
      ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, coin.y + Math.sin(state.t*3+coin.tx)*3,
        coin.r * squash, coin.r, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#92400e'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
      if (squash > 0.55) ctx.fillText('★', cx, coin.y + 5);
    }
    // Item fliegt in die Hand (Leon): Dose/Muenzen im Bogen
    // aus dem Block zur Fanghand. Arm-Tiefe: Ist die
    // Greifhand hinten, fliegt das Item hinter dem Koerper
    // in sie hinein; ist sie vorne, davor (Leon).
    const drawItemFlights = (front) => {
    for (const flight of killVis.active ? [] : state.itemFlights || []) {
      const owner = (state.players || [])
        .find(pl => pl.id === flight.playerId);
      const grabFront = armDepthOrder(owner?.face ?? 1)[0] !== 'grab';
      if (grabFront !== front) continue;
      const pose = itemFlightPose(state, flight);
      if (pose.waiting) continue; // noch in der Truhe
      const fx = nearestLoopX(pose.x, camX + view.w / 2) - camX;
      if (flight.kind === 'dose') drawCanShape(fx, pose.y, Math.sin(pose.progress * 9) * 0.5);
      else { // eine Muenze je Flug, nacheinander (Leon)
        const squash = 0.35 + Math.abs(Math.sin(pose.progress * 12)) * 0.65;
        ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(fx, pose.y, 10 * squash, 12, 0, 0, 7);
        ctx.fill(); ctx.stroke();
        if (squash > 0.55) {
          ctx.fillStyle = '#92400e'; ctx.font = 'bold 11px system-ui';
          ctx.textAlign = 'center'; ctx.fillText('★', fx, pose.y + 4);
        }
      }
    }
    };
    drawItemFlights(false); // Greifhand hinten: hinter Spielern
    // Sprite als Seele (Leon): grosse breite Flamme, Flackern,
    // Funken, Kern - aktiv wie gedroppt, r = Einsammelbereich.
    const drawSpriteFlame = (sx, sy, r) =>
      drawSoulSprite(ctx, sx, sy, r, state.t, sx / 173);
    if (state.sprite?.active && !killVis.active) {
      const sx = nearestLoopX(state.sprite.x, camX + view.w/2) - camX;
      drawSpriteFlame(sx, state.sprite.y, state.sprite.r);
    }
    for (const drop of killVis.active ? [] : state.droppedSprites || []) {
      const sx = nearestLoopX(drop.x, camX + view.w/2) - camX;
      drawSpriteFlame(sx, drop.y, drop.r);
    }
    for (const pr of state.projectiles || []) {
      const px = nearestLoopX(pr.x, camX + view.w/2) - camX;
      if (pr.kind === 'missile') { // sichtbarer Koerper 36x16 = Hitbox
        const dir = Math.sign(pr.vx) || 1;
        // Sichtbare Start-/Flugspur = swept Hitbox-Weg ab
        // Schuetzenzentrum (Clip-Regel, ehrlich gezeichnet)
        const tx = nearestLoopX(pr.prevX ?? pr.x, camX + view.w/2) - camX;
        ctx.save();
        ctx.strokeStyle = 'rgba(249,115,22,.45)';
        ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tx, pr.y);
        ctx.lineTo(px, pr.y); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = 'rgba(249,115,22,.85)'; // Flamme hinten
        ctx.beginPath();
        ctx.moveTo(px - dir*18, pr.y - 6); ctx.lineTo(px - dir*32, pr.y);
        ctx.lineTo(px - dir*18, pr.y + 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e5e7eb'; ctx.fillRect(px - 18, pr.y - 8, 28, 16);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.moveTo(px + dir*10, pr.y - 8);
        ctx.lineTo(px + dir*18, pr.y); ctx.lineTo(px + dir*10, pr.y + 8);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#111827'; ctx.lineWidth = 2;
        ctx.strokeRect(px - 18, pr.y - 8, 36, 16);
      } else {
        // Sichtbare Spur = swept Hitbox-Weg (Leon, ehrlich)
        const tx = nearestLoopX(pr.prevX ?? pr.x, camX + view.w/2) - camX;
        ctx.save();
        ctx.strokeStyle = pr.full ? 'rgba(250,204,21,.55)'
          : 'rgba(56,189,248,.55)';
        ctx.lineWidth = Math.max(3, pr.r * 1.1);
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tx, pr.y);
        ctx.lineTo(px, pr.y); ctx.stroke();
        ctx.restore();
        drawChargeBall(ctx, px, pr.y, pr.r,
          pr.ratio ?? (pr.full ? 1 : 0), state.t, Math.sign(pr.vx) || 1);
      }
    }
    for (const bo of state.bombs || []) { // Bombe blinkt vor Explosion
      const bx = nearestLoopX(bo.x, camX + view.w/2) - camX;
      ctx.fillStyle = bo.fuse < 0.35 && Math.floor(state.t*16)%2 ? '#ef4444' : '#1f2937';
      ctx.beginPath(); ctx.arc(bx, bo.y, bo.r, 0, 7); ctx.fill();
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#facc15'; ctx.fillRect(bx - 2, bo.y - bo.r - 6, 4, 6);
    }
    for (const ex of state.explosions || []) { // Radius = Treffer-Radius
      const exx = nearestLoopX(ex.x, camX + view.w/2) - camX;
      ctx.fillStyle = 'rgba(249,115,22,.45)';
      ctx.beginPath(); ctx.arc(exx, ex.y, ex.r, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(254,240,138,.9)'; ctx.lineWidth = 3; ctx.stroke();
    }
    // Mini-Gegner (Leon): skalierter normaler Character mit
    // Varianten-Kopf, eigenen Armen/Beinen und Animation.
    for (const e of killVis.active ? [] : state.enemies || []) {
      if (e.state === 'dead' && e.deathT <= 0) continue;
      const ex = nearestLoopX(e.x, camX + view.w / 2) - camX;
      if (ex < visL - 90 || ex > visR + 90) continue;
      const cx = ex + e.w / 2, feet = e.y + e.h;
      const variant = e.variant || (e.type === 'flyer' ? 'bird' :
        e.type === 'ghost' ? 'ghost' : 'turtle');
      const f = e.dir || 1;
      const squash = e.state === 'dead'
        ? Math.max(0.22, e.deathT / 0.45) : 1;
      const runPh = e.animT * (Math.abs(e.vx) > 30 ? 13 : 5);
      const air = !e.grounded || ['flyer','ghost'].includes(e.type);
      const legSwing = air ? 10 : Math.sin(runPh) * 15;
      const armSwing = air ? -8 : Math.sin(runPh) * 12;
      const attack = (e.attackT || 0) > 0 || (e.biteT || 0) > 0;
      ctx.save();
      ctx.translate(cx, feet); ctx.scale(1, squash);
      ctx.translate(-cx, -feet);
      if ((e.hitT || 0) > 0) ctx.filter = 'brightness(1.8) sepia(1) hue-rotate(-45deg) saturate(4)';
      // Fluegel gehoeren zum Mini-Koerper (Vogel/Eule/Fledermaus)
      if (['bird','owl','bat'].includes(variant)) {
        const flap = Math.sin(e.animT * 19) * 15;
        for (const q of [-1, 1]) {
          ctx.fillStyle = variant === 'bat' ? '#4c3a8f' :
            variant === 'owl' ? '#92400e' : '#f59e0b';
          ctx.strokeStyle = 'rgba(15,23,42,.8)'; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx + q * 7, e.y + 27);
          ctx.quadraticCurveTo(cx + q * 34, e.y + 8 - flap,
            cx + q * 43, e.y + 25 - flap * 0.55);
          ctx.quadraticCurveTo(cx + q * 28, e.y + 31 - flap * 0.25,
            cx + q * 24, e.y + 39);
          ctx.quadraticCurveTo(cx + q * 14, e.y + 35, cx + q * 7, e.y + 38);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      }
      if (variant === 'ghost') { // Geisterschweif am Koerper
        ctx.fillStyle = '#e0f2fe'; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx - 15, feet - 18);
        ctx.lineTo(cx + 15, feet - 18); ctx.lineTo(cx + 13, feet - 2);
        for (let i = 0; i < 4; i++)
          ctx.lineTo(cx + 8 - i * 6, feet - 9 + (i % 2) * 5);
        ctx.lineTo(cx - 13, feet - 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      const scale = 0.65, top = feet - 96 * scale;
      ctx.save();
      ctx.translate(cx, feet); ctx.scale(scale, scale);
      ctx.translate(-cx, -feet);
      const design = charArt(e.charId || 'ninja',
        Math.abs((e.accent || '').length) % 4);
      if (variant === 'ghost') Object.assign(design,
        { armor:'#e2e8f0', armor2:'#94a3b8', under:'#cbd5e1' });
      drawCharacterBody(ctx, {
        design, f, cx: cx + f * (air ? 0 : Math.min(6, Math.abs(e.vx) / 70)), y: top, drop: air ? 2 : Math.sin(runPh) ** 2 * 3,
        hip: { x: cx, y: top + DUMMY.hipY },
        shoulder: { x: cx + f * 6, y: top + DUMMY.shoulderY },
        backShoulder: { x: cx - f * 10, y: top + DUMMY.shoulderY + 2 },
        legs: variant === 'ghost' ? [
          { side:-1, knee:{x:cx-10,y:top+74}, foot:{x:cx-13,y:top+88} },
          { side:1, knee:{x:cx+11,y:top+74}, foot:{x:cx+14,y:top+88} }] :
          [-1, 1].map(side => { const g = gaitLeg(runPh, side,
              Math.min(1, Math.abs(e.vx) / 475));
            return { side,
              knee: { x: cx + f * g.kneeDx + side * 2,
                y: top + DUMMY.hipY + DUMMY.thigh - g.kneeLift },
              foot: { x: cx + f * g.footDx + side * 2,
                y: top + 93 - g.footLift } }; }),
        backArm: { elbow:{x:cx+f*(-16+Math.sin(runPh)*10),y:top+52},
          hand:{x:cx+f*(-4+Math.sin(runPh)*13),y:top+62} },
        cannon: attack
          ? { elbow:{x:cx+f*28,y:top+32}, hand:{x:cx+f*54,y:top+32} }
          : { elbow:{x:cx+f*(8-Math.sin(runPh)*10),y:top+52},
              hand:{x:cx+f*(24-Math.sin(runPh)*13),y:top+62} },
        miniVariant: variant, miniAccent: e.accent || '#2563eb', spriteScale: 0.82, feetY: feet, animState: attack ? 'ftilt' : air ? 'jump' : Math.abs(e.vx) > 30 ? 'run' : 'idle', animProgress: attack ? 0.5 : undefined,
        headTilt: attack ? f * 0.12 : 0, t: state.t + (e.phase || 0),
        handPose: { action: attack ? 'claw' : air ? 'open' : 'run',
          phase: 0.5, t: state.t },
      });
      ctx.restore();
      ctx.filter = 'none';
      if ((e.maxHp || 1) > 1 && e.state !== 'dead') {
        ctx.font = '11px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('❤️'.repeat(Math.max(0,e.hp)) +
          '🖤'.repeat(Math.max(0,(e.maxHp||1)-e.hp)), cx, e.y - 7);
      }
      ctx.restore();
    }
    // online-166: Intermission zeigt nur die grosse
    // Gewinner-Figur, nicht zusaetzlich alle Spieler in der
    // Welt dahinter (Doppel-Figur).
    for (const pl of [...state.players].reverse())
      if (!pl.out && !state.roundIntermission) {
      if (pl.away || pl.respawnWaitT > 0) ctx.globalAlpha = 0.4;
      drawDummy(pl, camX);
      ctx.globalAlpha = 1;
      if (pl.respawnWaitT > 0) {
        // Respawn-Anzeige (Leon online-99): grosse Zahl ueber
        // dem Spawn + Sekunden-Balken, jede Sekunde Tick.
        const cx = nearestLoopX(pl.x + pl.w / 2,
          camX + view.w / 2) - camX;
        const num = respawnShownNumber(pl.respawnWaitT);
        ctx.save(); ctx.textAlign = 'center';
        ctx.font = '900 54px system-ui';
        ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(2,6,23,.92)';
        ctx.shadowColor = 'rgba(249,115,22,.95)'; ctx.shadowBlur = 18;
        ctx.strokeText(String(num), cx, pl.y - 26);
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(String(num), cx, pl.y - 26);
        ctx.shadowBlur = 0;
        ctx.font = '800 15px system-ui'; ctx.fillStyle = '#fff';
        ctx.strokeText('Respawn', cx, pl.y - 74);
        ctx.fillText('Respawn', cx, pl.y - 74);
        ctx.fillStyle = 'rgba(15,23,42,.8)';
        ctx.fillRect(cx - 34, pl.y - 16, 68, 7);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(cx - 34, pl.y - 16,
          68 * Math.max(0, pl.respawnWaitT / RESPAWN_SPEC.seconds), 7);
        ctx.restore();
      }
    }
    drawItemFlights(true); // Greifhand vorne: vor Spielern
    if (killVis.active) drawKillLightning(camX);
    for (const fx of state.clashFx || []) { // Clash-Funken (Leon)
      const cx = nearestLoopX(fx.x, camX + view.w / 2) - camX;
      const prog = Math.max(0, Math.min(1, 1 - fx.t / 0.30)),
        r = 12 + prog * 42;
      ctx.save(); ctx.globalAlpha = 1 - prog;
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const ang = i * Math.PI / 4 + prog * 0.7;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r * 0.35, fx.y + Math.sin(ang) * r * 0.35);
        ctx.lineTo(cx + Math.cos(ang) * r, fx.y + Math.sin(ang) * r);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff7cc'; ctx.beginPath();
      ctx.arc(cx, fx.y, 7 * (1 - prog) + 2, 0, 7); ctx.fill();
      ctx.restore();
    }
    for (const fx of state.hitFx || []) { // Hit-Burst (Leon online-41)
      const cx = nearestLoopX(fx.x, camX + view.w / 2) - camX;
      const prog = Math.max(0, Math.min(1,
        1 - fx.t / Math.max(0.01, fx.duration || 0.34)));
      const ease = 1 - Math.pow(1 - prog, 3); // ease-out
      const alpha = Math.min(fx.maxAlpha ?? 0.92,
        prog < 0.55 ? 1 : 1 - (prog - 0.55) / 0.45);
      ctx.save(); ctx.globalAlpha = Math.max(0, alpha);
      if (fx.hitbox && prog < 0.35) { // Hitbox blitzt am Treffer
        const hx = nearestLoopX(fx.hitbox.x, camX + view.w / 2) - camX;
        ctx.strokeStyle = `rgba(255,255,255,${0.85 * (1 - prog / 0.35)})`;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(hx, fx.hitbox.y, fx.hitbox.w, fx.hitbox.h);
      }
      // Flash->Blast->Smoke + dunkle Anteile: dunkler Rauch
      // hinter dem hellen Kern, Figur bleibt lesbar.
      if (prog > 0.35) {
        ctx.fillStyle = `rgba(30,27,35,${(fx.darkShare ?? 0.3) * (prog - 0.35)})`;
        ctx.beginPath();
        ctx.arc(cx + fx.dir * ease * 18, fx.y - ease * 14,
          10 + ease * fx.radius * 0.55, 0, 7); ctx.fill();
      }
      ctx.lineCap = 'round';
      // Ken/Sakurai Hit-Mark (Leon online-115): weisser
      // Stern-Flash + Splitter + Speed-Linien, Groesse nach
      // Schaden. Drill: Spirale bohrt sich in den Gegner.
      {
        const flashR = (fx.drill ? 30 : fx.style === 'heavy' ? 26 : 17) *
          (1 - prog * 0.55) * (fx.flash || 0.7);
        ctx.fillStyle = 'rgba(255,255,255,.96)';
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = i * Math.PI / 8 + fx.seed;
          const r = i % 2 ? flashR * 0.38 : flashR;
          const px = cx + Math.cos(a) * r, py = fx.y + Math.sin(a) * r * 0.82;
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.closePath(); ctx.fill();
        // Splitter/Shards in Schlagrichtung
        for (let i = 0; i < (fx.shards || 5); i++) {
          const spread = (i / Math.max(1, (fx.shards || 5) - 1) - 0.5) * 2.4;
          const a = (fx.spike ? Math.PI / 2 : fx.dir > 0 ? 0 : Math.PI) + spread;
          const d0 = 6 + ease * fx.radius * 0.45;
          const d1 = d0 + 12 + (i % 3) * 8;
          ctx.strokeStyle = i % 2 ? '#f97316' : '#ffffff';
          ctx.lineWidth = 4.2 * (1 - prog) + 1;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * d0, fx.y + Math.sin(a) * d0);
          ctx.lineTo(cx + Math.cos(a) * d1, fx.y + Math.sin(a) * d1);
          ctx.stroke();
        }
        // Speed-Linien radial, hinten laenger
        for (let i = 0; i < (fx.speedLines || 6); i++) {
          const a = i / (fx.speedLines || 6) * Math.PI * 2 + fx.seed;
          const r0 = 14 + ease * fx.radius * 0.7;
          const r1 = r0 + 16 + (i % 4) * 7;
          ctx.strokeStyle = 'rgba(255,255,255,.75)';
          ctx.lineWidth = 2.2 * (1 - prog) + 0.6;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r0, fx.y + Math.sin(a) * r0 * 0.85);
          ctx.lineTo(cx + Math.cos(a) * r1, fx.y + Math.sin(a) * r1 * 0.85);
          ctx.stroke();
        }
        if (fx.drill) {
          // Bohr-Spirale: Ringe schrumpfen in den Gegner,
          // Tangential-Funken, Kern bohrt vorwaerts.
          for (let ringI = 0; ringI < 4; ringI++) {
            const rr = (34 - ringI * 7) * (1 - prog * 0.35);
            const rot = fx.seed + prog * Math.PI * 5 + ringI * 0.9;
            ctx.strokeStyle = ringI % 2
              ? 'rgba(103,232,249,.95)' : 'rgba(255,255,255,.95)';
            ctx.lineWidth = 4.5 - ringI * 0.7;
            ctx.beginPath();
            ctx.ellipse(cx + fx.dir * ringI * 5, fx.y,
              Math.max(4, rr * 0.55), Math.max(6, rr),
              0, rot, rot + Math.PI * 1.55);
            ctx.stroke();
          }
          for (let i = 0; i < 12; i++) {
            const a = fx.seed + prog * Math.PI * 6 + i * 0.52;
            const rr = 26 * (1 - prog * 0.3);
            const px = cx + Math.cos(a) * rr * 0.6;
            const py = fx.y + Math.sin(a) * rr;
            ctx.strokeStyle = i % 2 ? '#fde047' : '#ffffff';
            ctx.lineWidth = 3 * (1 - prog) + 0.8;
            ctx.beginPath(); ctx.moveTo(px, py);
            ctx.lineTo(px - Math.sin(a) * 16, py + Math.cos(a) * 16);
            ctx.stroke();
          }
        }
      }
      // Ring, der vom Trefferpunkt aufreisst
      ctx.strokeStyle = fx.spike ? 'rgba(255,255,255,.98)' : fx.sweetspot ? 'rgba(253,224,71,.98)' : 'rgba(254,240,138,.95)';
      ctx.lineWidth = 4.5 * (1 - prog) + 1;
      ctx.beginPath();
      ctx.arc(cx, fx.y, 6 + ease * fx.ring, 0, 7); ctx.stroke();
      // Funken in Schlagrichtung gefaechert
      for (let i = 0; i < fx.sparks; i++) {
        const spread = (i / Math.max(1, fx.sparks - 1) - 0.5) * 2.1;
        const ang = (fx.spike ? Math.PI/2 : fx.dir > 0 ? 0 : Math.PI) + spread * (fx.spike ? 0.55 : 1) +
          Math.sin(fx.seed + i * 2.39) * 0.16;
        const len = fx.radius * (0.55 + 0.45 *
          Math.abs(Math.sin(fx.seed * 3 + i * 1.71)));
        const r0 = 8 + ease * len * 0.35, r1 = 8 + ease * len;
        ctx.strokeStyle = fx.spike ? (i % 2 ? '#ffffff' : '#f97316') : i % 3 ? '#fde047' : '#ffffff';
        ctx.lineWidth = 3.6 * (1 - prog) + 0.8;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r0, fx.y + Math.sin(ang) * r0);
        ctx.lineTo(cx + Math.cos(ang) * r1, fx.y + Math.sin(ang) * r1);
        ctx.stroke();
      }
      // Weisser Kern-Blitz
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.beginPath();
      ctx.arc(cx, fx.y, Math.max(1.5, 13 * (1 - prog)), 0, 7);
      ctx.fill();
      // Schadenszahl steigt auf und fadet
      ctx.font = `900 ${fx.font}px system-ui`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(69,10,10,.92)';
      const label = fx.spike ? `SPIKE! -${Math.round(fx.damage)}%`
        : fx.sweetspot ? `MAX -${Math.round(fx.damage)}%`
        : `-${Math.round(fx.damage)}%`;
      const ly = fx.y - 34 - ease * 30;
      ctx.strokeText(label, cx, ly);
      ctx.fillStyle = fx.spike ? '#ffffff' : fx.sweetspot ? '#fde047' : '#fca5a5'; ctx.fillText(label, cx, ly);
      ctx.restore();
    }
    for (const pl of state.players) if (!killVis.active && (pl.doseHealT || 0) > 0 && !pl.out) {
      const cx = nearestLoopX(pl.x + pl.w/2, camX + view.w/2) - camX;
      const rise = (0.9 - pl.doseHealT) * 34;
      ctx.save(); ctx.globalAlpha = Math.min(1, pl.doseHealT / 0.45);
      ctx.font = '900 22px system-ui'; ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,83,45,.9)';
      const label = pl.lastDoseHeal > 0 ? `+${pl.lastDoseHeal} %`
        : startPercentOf(state) === 0 ? '1 Treffer'
        : `${startPercentOf(state)} %`;
      ctx.strokeText(label, cx, pl.y - 26 - rise);
      ctx.fillStyle = '#4ade80'; ctx.fillText(label, cx, pl.y - 26 - rise);
      ctx.restore();
    }
    // Leere Dosen auf dem Boden, blenden am Ende aus
    for (const can of killVis.active ? [] : state.emptyCans || []) {
      const cx = nearestLoopX(can.x, camX + view.w/2) - camX;
      if (cx < visL - 60 || cx > visR + 60) continue;
      ctx.save();
      ctx.globalAlpha = can.life < 0.7 ? Math.max(0, can.life / 0.7) : 1;
      drawCanShape(cx, can.y, can.rot || 0);
      ctx.restore();
    }
    ctx.restore();
  }

  // Wonder-HUD (Leon): runde Badges oben fuer Leben/Muenzen/
  // Sprites + Prozent unten mittig, eigene Icons, Pop beim
  // Aendern. Pfeil/HUD sind keine Steuerelemente: fuer alle
  // sichtbar, Touch-Elemente bleiben nur fuer Touch-Spieler.
  const hudPrev = [null,null,null,null];
  const hudPopAt = [{},{},{},{}];
  const hudNow = () => performance.now() / 1000;
  function hudValuesWithPop(player) {
    const values = hudPlayerValues(state, state.players[player]);
    const prev = hudPrev[player];
    if (prev) for (const key of ['lives','coins','sprites','percent'])
      if (String(prev[key]) !== String(values[key]))
        hudPopAt[player][key] = hudNow();
    hudPrev[player] = values;
    return values;
  }
  const popScaleFor = (player, key) =>
    hudPopScale(hudNow() - (hudPopAt[player][key] ?? -99));
  function roundRectPath(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
  }
  function drawCoinIcon(cx, cy, r) {
    const squash = 0.72 + Math.abs(Math.sin(state.t * 4)) * 0.28;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(squash, 1);
    ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(146,64,14,.65)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.68, 0, 7); ctx.stroke();
    ctx.fillStyle = '#92400e'; ctx.font = `900 ${Math.round(r * 1.05)}px system-ui`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('★', 0, 1); ctx.restore();
  }
  function drawHeartIcon(cx, cy, r) {
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = '#ef4444'; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.85);
    ctx.bezierCurveTo(-r * 1.25, -r * 0.05, -r * 0.72, -r * 1.05, 0, -r * -0.02);
    ctx.bezierCurveTo(r * 0.72, -r * 1.05, r * 1.25, -r * 0.05, 0, r * 0.85);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath(); ctx.ellipse(-r * -0.02, -r * 0.42, r * 0.22, r * 0.13, -0.6, 0, 7);
    ctx.fill(); ctx.restore();
  }
  function drawSpriteIcon(cx, cy, r) {
    ctx.save(); ctx.translate(cx, cy);
    ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 8;
    const flame = ctx.createLinearGradient(0, -r, 0, r);
    flame.addColorStop(0, '#ffffff'); flame.addColorStop(0.55, '#7dd3fc');
    flame.addColorStop(1, '#2563eb');
    ctx.fillStyle = flame; ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.bezierCurveTo(r * 0.85, -r * 0.25, r * 0.72, r * 0.75, 0, r);
    ctx.bezierCurveTo(-r * 0.72, r * 0.75, -r * 0.85, -r * 0.25, 0, -r);
    ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#111827';
    ctx.fillRect(-r * 0.52, -r * 0.18, r * 0.42, r * 0.28);
    ctx.fillRect(r * 0.10, -r * 0.18, r * 0.42, r * 0.28);
    ctx.fillRect(-r * -0.02, -r * 0.10, r * 0.24, 2.5);
    ctx.restore();
  }
  function drawHudSegment(player, key, seg, drawIcon, text, fill) {
    const scale = popScaleFor(player, key);
    ctx.save();
    ctx.translate(seg.x + seg.w / 2, seg.y + seg.h / 2);
    ctx.scale(scale, scale); ctx.translate(-seg.w / 2, -seg.h / 2);
    ctx.shadowColor = 'rgba(15,23,42,.35)'; ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;
    roundRectPath(0, 0, seg.w, seg.h, seg.h / 2);
    ctx.fillStyle = fill; ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2.5; ctx.stroke();
    drawIcon(19, seg.h / 2);
    ctx.fillStyle = '#172554'; ctx.font = '900 19px system-ui';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 36, seg.h / 2 + 1);
    ctx.restore();
  }
  function voiceHudState(player) {
    try {
      const v = window.__snrVoiceHud?.();
      return { speaking: !!v?.speaking?.[player],
        muted: !!v?.muted?.[player],
        level: Number(v?.level?.[player])||0,
        ai: !!v?.ai?.[player] };
    } catch { return { speaking: false, muted: false, level: 0, ai: false }; }
  }
  function drawSpeakingRing(x, y, w, h, r, level = 0.5) {
    // Gruener Blink-Ring direkt an der vorhandenen Anzeige
    // (Leon online-41), Staerke folgt dem Sprech-Pegel.
    const pulse = 0.55 + 0.45 * Math.sin(Date.now() / 140);
    const lvl = Math.max(0.15, Math.min(1, level || 0.5));
    ctx.save();
    ctx.shadowColor = 'rgba(34,197,94,.95)';
    ctx.shadowBlur = (16 * pulse + 6) * (0.6 + lvl);
    roundRectPath(x, y, w, h, r);
    ctx.fillStyle = `rgba(34,197,94,${0.10 + 0.16 * lvl * pulse})`;
    ctx.fill();
    roundRectPath(x - 4, y - 4, w + 8, h + 8, r + 4);
    ctx.strokeStyle = `rgba(34,197,94,${0.65 + 0.35 * pulse})`;
    ctx.lineWidth = 4 + 4 * lvl; ctx.stroke();
    ctx.restore();
  }
  function drawWonderHud() {
    if (photoCam.active || document.body.classList.contains('menu-open')) return;
    for (const rawBox of wonderHudLayout(canvas.width, canvas.height, state.mode, graphics.hudByPlayer)) {
      const boxScale=rawBox.scale||1;
      const box={...rawBox,w:rawBox.w/boxScale,h:rawBox.h/boxScale};
      const pl = state.players[box.player];
      const values = hudValuesWithPop(box.player);
      const segs = wonderHudSegments(box);
      const color = HUD_PLAYER_COLORS[box.player]||'#2563eb';
      ctx.save(); ctx.globalAlpha=rawBox.opacity??1;
      ctx.translate(rawBox.x+rawBox.w/2,rawBox.y+rawBox.h/2); ctx.scale(boxScale,boxScale); ctx.translate(-(box.x+box.w/2),-(box.y+box.h/2));
      ctx.shadowColor = 'rgba(15,23,42,.42)'; ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      roundRectPath(box.x, box.y, box.w, box.h, 24);
      const panel = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h);
      panel.addColorStop(0, 'rgba(255,255,255,.98)');
      panel.addColorStop(0.45, 'rgba(255,247,237,.96)');
      panel.addColorStop(1, 'rgba(219,234,254,.95)');
      ctx.fillStyle = panel; ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      // Glanz oben + farbiger Streifen unten (schoenerer Grund)
      ctx.save(); roundRectPath(box.x, box.y, box.w, box.h, 24);
      ctx.clip();
      const gloss = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h * 0.55);
      gloss.addColorStop(0, 'rgba(255,255,255,.75)');
      gloss.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gloss;
      ctx.fillRect(box.x, box.y, box.w, box.h * 0.55);
      ctx.fillStyle = color; ctx.globalAlpha *= 0.9;
      ctx.fillRect(box.x, box.y + box.h - 7, box.w, 7);
      ctx.restore();
      ctx.strokeStyle = color; ctx.lineWidth = 3.5;
      roundRectPath(box.x, box.y, box.w, box.h, 24); ctx.stroke();
      const voiceHud = voiceHudState(box.player);
      if (voiceHud.speaking)
        drawSpeakingRing(box.x, box.y, box.w, box.h, 24, voiceHud.level);

      // Spieler-Chip + Name, daneben Herz-Leben als Badge
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(box.x + 25, box.y + 21, 14, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '900 13px system-ui';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`P${box.player + 1}`, box.x + 25, box.y + 22);
      ctx.fillStyle = '#172554'; ctx.font = '900 17px system-ui';
      ctx.textAlign = 'left';
      const cpuTag = state.mode === 'cpu' && box.player === 1
        ? ` · CPU ${state.botLevel}` : '';
      const maxName = (box.w < 260 ? 8 : 15) - cpuTag.length;
      const name = (pl.name.length > maxName ? pl.name.slice(0, Math.max(2, maxName - 1)) + '…' : pl.name) + cpuTag;
      ctx.fillText(name, box.x + 46, box.y + 22);
      drawHudSegment(box.player, 'lives', segs.lives,
        (x, y) => drawHeartIcon(segs.lives.x + x - segs.lives.x, segs.lives.y + y - segs.lives.y, 10),
        `× ${values.lives}`, '#fee2e2');
      drawHudSegment(box.player, 'coins', segs.coins,
        (x, y) => drawCoinIcon(segs.coins.x + x - segs.coins.x, segs.coins.y + y - segs.coins.y, 11),
        `× ${values.coins}/8`, '#fef3c7');
      drawHudSegment(box.player, 'sprites', segs.sprites,
        (x, y) => drawSpriteIcon(segs.sprites.x + x - segs.sprites.x, segs.sprites.y + y - segs.sprites.y, 12),
        `× ${values.sprites}/${values.spritesToWin}`, '#dbeafe');
      if (voiceHud.muted) {
        ctx.beginPath();
        ctx.arc(box.x + box.w - 16, box.y + 16, 13, 0, 7);
        ctx.fillStyle = 'rgba(15,23,42,.92)'; ctx.fill();
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2; ctx.stroke();
        ctx.font = '900 14px system-ui'; ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🔇', box.x + box.w - 16, box.y + 17);
      }
      ctx.restore();
    }
  }
  // Orange Kompassnadel (Leon): DOM-Element in CSS-Pixeln fest
  // direkt unter dem Pause-Knopf, kein Kreis, kein Hintergrund,
  // keine Flamme. Nicht ins Canvas zeichnen: das 1280x720-Canvas
  // wird aufs iPhone gestaucht, eine Canvas-Nadel laege dort
  // hinter dem DOM-Pause-Knopf (Playtest-Fehler 27.12.). Nur die
  // Rotation um den festen Pivot aendert sich; sie zeigt immer
  // zur Sprite, kuerzeste Loop-Naht-Richtung, blockiert keine Taps.
  const compassEls = [1,2,3,4].map(i=>
    document.getElementById('spriteCompass'+i));
  const pauseEls = [...document.querySelectorAll('.game-pause-button')];
  const chatToggleEl = document.getElementById('chatToggle');
  function drawSpriteCompasses() {
    const needles = spriteCompassLayout(canvas.width, canvas.height,
      state.mode, graphics.hudByPlayer, state.localPlayer||0);
    const pauses = pauseButtonLayouts(canvas.width, canvas.height,
      state.mode, graphics.hudByPlayer, state.localPlayer||0);
    const rect = canvas.getBoundingClientRect();
    const sx = rect.width/canvas.width, sy = rect.height/canvas.height;
    pauseEls.forEach((el,i)=>{
      const pause=pauses.find(n=>n.player===i);
      if(!pause||photoCam.active){ el.style.display='none'; return; }
      el.style.display=''; el.style.left=(pause.x*sx)+'px';
      el.style.top=(pause.y*sy)+'px';
      el.style.width=(pause.w*sx)+'px'; el.style.height=(pause.h*sy)+'px';
      el.style.opacity=String(pause.opacity??1);
      el.style.transform='none'; el.style.right='auto';
    });
    // Chat-Knopf direkt rechts neben dem Pause-Symbol
    // des lokalen Spielers (Leon online-41), folgt auch einer
    // verschobenen Pause aus der HUD-Konfiguration. Nur im
    // Game (online-41): ausserhalb steht er per CSS oben
    // LINKS in der Ecke, Inline-Position dann loeschen.
    if(chatToggleEl&&!window.__snrChatInGame){
      chatToggleEl.style.left=''; chatToggleEl.style.top='';
      chatToggleEl.style.right=''; chatToggleEl.style.bottom='';
    }
    if(chatToggleEl&&window.__snrChatInGame&&
       !chatToggleEl.classList.contains('hidden')){
      const pause=pauses.find(n=>n.player===(state.localPlayer||0))
        ||pauses[0];
      if(pause&&!photoCam.active){
        chatToggleEl.style.left=((pause.x+pause.w+8)*sx)+'px';
        chatToggleEl.style.top=(pause.y*sy)+'px';
        chatToggleEl.style.right='auto';
        chatToggleEl.style.bottom='auto';
      }
    }
    compassEls.forEach((el,i)=>{
      if(!el) return;
      const needle=needles.find(n=>n.player===i);
      if(!needle||photoCam.active||!state.players[i]||state.players[i].out){
        el.style.display='none'; return; }
      const {arrow}=spriteTargetFor(state,state.players[i]);
      el.style.display=''; el.style.left=(needle.cx*sx)+'px';
      el.style.top=(needle.cy*sy)+'px';
      el.dataset.angle=String(arrow.angle);
      el.style.transform=
        `translate(-50%,-50%) rotate(${arrow.angle*180/Math.PI}deg)`;
    });
  }
  // Prozent-Anzeige unten mittig wie in Smash (Leon), optisch
  // als runde Wonder-Pille: grosse Prozentzahl je Spieler.
  function drawPercentHud() {
    if (photoCam.active || document.body.classList.contains('menu-open')) return;
    for (const rawBox of percentHudLayout(canvas.width, canvas.height, state.mode, graphics.hudByPlayer)) {
      const box={...rawBox,w:rawBox.w/(rawBox.scale||1),h:rawBox.h/(rawBox.scale||1),cx:rawBox.cx??rawBox.x+rawBox.w/2,y:rawBox.y};
      const pl = state.players[box.player];
      const values = hudPlayerValues(state, pl);
      const pct = values.percent;
      const scale = popScaleFor(box.player, 'percent')*(rawBox.scale||1);
      ctx.save(); ctx.globalAlpha=rawBox.opacity??1;
      ctx.translate(box.cx, rawBox.y + rawBox.h / 2);
      ctx.scale(scale, scale); ctx.translate(-box.w / 2, -box.h / 2);
      ctx.shadowColor = 'rgba(15,23,42,.45)'; ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      roundRectPath(0, 0, box.w, box.h, 26);
      const panel = ctx.createLinearGradient(0, 0, 0, box.h);
      panel.addColorStop(0, 'rgba(51,65,85,.96)');
      panel.addColorStop(0.5, 'rgba(30,41,59,.97)');
      panel.addColorStop(1, 'rgba(15,23,42,.98)');
      ctx.fillStyle = panel; ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.save(); roundRectPath(0, 0, box.w, box.h, 26); ctx.clip();
      const gloss = ctx.createLinearGradient(0, 0, 0, box.h * 0.5);
      gloss.addColorStop(0, 'rgba(255,255,255,.28)');
      gloss.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gloss; ctx.fillRect(0, 0, box.w, box.h * 0.5);
      ctx.fillStyle = HUD_PLAYER_COLORS[box.player]||'#2563eb';
      ctx.fillRect(0, box.h - 7, box.w, 7);
      ctx.restore();
      ctx.strokeStyle = HUD_PLAYER_COLORS[box.player]||'#2563eb';
      ctx.lineWidth = 3.5;
      roundRectPath(0, 0, box.w, box.h, 26); ctx.stroke();
      const voiceHud = voiceHudState(box.player);
      if (voiceHud.speaking) drawSpeakingRing(0, 0, box.w, box.h, 26, voiceHud.level);
      // online-166: Charakter-Sprite (neueste Atlas-Version,
      // animiert, eigene Trim) links in der Prozent-Pille.
      ctx.save(); roundRectPath(0, 0, box.w, box.h, 26); ctx.clip();
      drawPortrait(ctx, pl.charId, box.player, 23, 23, 0.62, state.t);
      ctx.restore();
      const hudCx = box.w / 2 + (box.w > 150 ? 17 : 10);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      const fs=Math.min(1,box.h/92);
      ctx.fillStyle = '#f1f5f9'; ctx.font = `900 ${Math.round(15*fs)}px system-ui`;
      ctx.fillText(`P${box.player + 1} · ${pl.name.length>13?pl.name.slice(0,12)+'…':pl.name}` +
        (state.mode === 'cpu' && box.player === 1
          ? ` · CPU-Stufe ${state.botLevel}/10` : ''), hudCx, 24*fs);
      const pctText = pl.respawnWaitT > 0
        ? `⏳ ${respawnShownNumber(pl.respawnWaitT)}`
        : values.percentLabel || `${pct}%`;
      ctx.font = `900 ${Math.round((pctText.length > 5 ? 30 : 44)*fs)}px system-ui`;
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(23,37,84,.92)';
      ctx.strokeText(pctText, hudCx, 68*fs);
      ctx.fillStyle = (pl.doseHealT || 0) > 0 ? '#22c55e'
        : pct > 300 ? '#ffffff' : pct > 180 ? '#fde68a'
        : pct > 80 ? '#fb923c' : '#ef4444';
      ctx.fillText(pctText, hudCx, 68*fs);
      ctx.fillStyle = '#cbd5e1'; ctx.font = `800 ${Math.round(12*fs)}px system-ui`;
      ctx.fillText(`Runden ${values.roundWins}/${state.roundsToWin || 1}` +
        ``,
        hudCx, 86*fs);
      if (voiceHud.muted) {
        ctx.beginPath(); ctx.arc(box.w - 16, 16, 13, 0, 7);
        ctx.fillStyle = 'rgba(248,250,252,.95)'; ctx.fill();
        ctx.font = '900 14px system-ui'; ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🔇', box.w - 16, 17);
      }
      ctx.restore();
    }
  }
  function drawRoundIntermission() {
    const im = state.roundIntermission;
    if (!im) return;
    const W = canvas.width, H = canvas.height;
    const t = im.t;
    const pop = Math.min(1, t / 0.35);
    const ease = 1 - Math.pow(1 - pop, 3);
    ctx.save();
    ctx.fillStyle = `rgba(2,6,23,${0.45 * ease})`;
    ctx.fillRect(0, 0, W, H);
    const cx = W / 2, groundY = H * 0.72;
    const bounce = Math.abs(Math.sin(t * 5.2)) * 46 * ease;
    const scale = Math.min(W, H) / 300 * (0.7 + 0.3 * ease);
    // Konfetti-Funken (Effekt, keine Character-Animation)
    for (let i = 0; i < 42; i++) {
      const seed = i * 137.5;
      const fx = ((seed * 7.3) % W + t * (20 + (i % 5) * 9)) % W;
      const fy = ((seed * 3.1) % H + t * (46 + (i % 7) * 11)) % H;
      ctx.fillStyle = ['#f97316','#facc15','#38bdf8','#f472b6'][i % 4];
      ctx.globalAlpha = 0.85 * ease;
      ctx.fillRect(fx, fy, 7, 4);
    }
    ctx.globalAlpha = 1;
    // Gewinner-Character selbst, huepfend, Arme hoch (win-Pose)
    const fake = { ...makePlayer(im.winnerId || 0, 0), x:0, y:0,
      color: im.color, name: im.winnerName, charId: im.charId,
      pose: 'win', grounded: false, vx: 0, attackT: 0,
      face: 1, invuln: 0 };
    ctx.save();
    ctx.translate(cx - fake.w * scale / 2,
      groundY - fake.h * scale - bounce);
    ctx.scale(scale, scale);
    drawDummyOn(ctx, fake);
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(2,6,23,.9)';
    const title = im.matchOver
      ? `🏆 ${im.winnerName} gewinnt das Match!`
      : `⭐ Punkt für ${im.winnerName}!`;
    ctx.font = `900 ${Math.round(Math.min(W,H) * 0.062)}px system-ui`;
    ctx.lineWidth = 7;
    ctx.strokeText(title, cx, H * 0.23);
    ctx.fillText(title, cx, H * 0.23);
    const scoreText = state.players.map((pl, i) =>
      `${pl.name} ${im.score[i] || 0}`).join('  :  ');
    let subSize = Math.round(Math.min(W,H) * 0.042);
    const sub = `Punktestand  ${scoreText}` +
      (im.matchOver ? '' : `   ·   Runde ${state.round}`);
    ctx.font = `800 ${subSize}px system-ui`;
    while (ctx.measureText(sub).width > W * 0.94 && subSize > 11) {
      subSize -= 1;
      ctx.font = `800 ${subSize}px system-ui`;
    }
    ctx.lineWidth = 5;
    ctx.strokeText(sub, cx, H * 0.23 + Math.min(W,H) * 0.075);
    ctx.fillText(sub, cx, H * 0.23 + Math.min(W,H) * 0.075);
    ctx.restore();
  }
  function drawCountdown() {
    const v = countdownVisual(state);
    if (!v || v.alpha <= 0) return;
    const W = canvas.width, H = canvas.height;
    ctx.save();
    ctx.fillStyle = 'rgba(2,6,23,.28)'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = v.alpha;
    ctx.translate(W / 2, H * v.y);
    ctx.rotate(v.rotation);
    ctx.scale(v.scale, v.scale);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const size = Math.min(W, H) * (v.go ? 0.20 : 0.30);
    ctx.font = `900 ${Math.round(size)}px system-ui`;
    ctx.lineWidth = Math.max(6, size * 0.07);
    ctx.strokeStyle = 'rgba(2,6,23,.92)';
    ctx.shadowColor = v.go ? 'rgba(34,197,94,.95)'
      : 'rgba(249,115,22,.95)';
    ctx.shadowBlur = 34;
    ctx.strokeText(v.label, 0, 0);
    ctx.fillStyle = v.go ? '#4ade80' : '#fbbf24';
    ctx.fillText(v.label, 0, 0);
    ctx.shadowBlur = 0;
    ctx.font = `900 ${Math.round(Math.min(W,H) * 0.045)}px system-ui`;
    ctx.lineWidth = 5;
    const sub = `Runde ${state.round || 1}`;
    ctx.strokeText(sub, 0, size * 0.62);
    ctx.fillStyle = '#fff';
    ctx.fillText(sub, 0, size * 0.62);
    ctx.restore();
  }
  function drawReconnectCounter() {
    // Nur fuer den Rueckkehrer sichtbar (Leon online-41).
    const idx = state.localPlayer || 0;
    const v = reconnectCounterVisual(state, idx);
    if (!v || v.alpha <= 0) return;
    const W = canvas.width, H = canvas.height;
    ctx.save();
    ctx.globalAlpha = v.alpha;
    ctx.translate(W / 2, H * v.y);
    ctx.rotate(v.rotation); ctx.scale(v.scale, v.scale);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const size = Math.min(W, H) * 0.30;
    ctx.font = `900 ${Math.round(size)}px system-ui`;
    ctx.lineWidth = Math.max(6, size * 0.07);
    ctx.strokeStyle = 'rgba(2,6,23,.92)';
    ctx.shadowColor = 'rgba(249,115,22,.95)'; ctx.shadowBlur = 34;
    ctx.strokeText(v.label, 0, 0);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(v.label, 0, 0);
    ctx.shadowBlur = 0;
    ctx.font = `900 ${Math.round(Math.min(W,H) * 0.045)}px system-ui`;
    ctx.lineWidth = 5; ctx.fillStyle = '#fff';
    ctx.strokeText('Wieder im Spiel – unverwundbar', 0, size * 0.62);
    ctx.fillText('Wieder im Spiel – unverwundbar', 0, size * 0.62);
    ctx.restore();
  }
  function draw() {
    resetCanvasContext();
    if (!Number.isFinite(canvas.width) || canvas.width < 80 ||
        !Number.isFinite(canvas.height) || canvas.height < 80)
      resizeCanvasToStage(true);
    // Jeder Frame beginnt leer (Leon 22:01): Scheitert ein
    // Teil, bleibt nie das alte Standbild als Geisterbild.
    // Sektionen sind isoliert: Ein Fehler in Hintergrund,
    // HUD oder Kompass friert nie das ganze Bild ein, der
    // Rest zeichnet weiter und der Fehler wird gezaehlt.
    ctx.fillStyle = '#0e1626';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const safeDraw = (name, fn) => {
      try { fn(); } catch (err) {
        drawErrorCount++;
        document.body.dataset.drawErrors = String(drawErrorCount);
        document.body.dataset.lastDrawError =
          (name + ': ' + String(err?.message || err)).slice(0, 160);
        resetCanvasContext();
      }
    };
    state.players.forEach((p, i) => sanitizePlayerForRender(p, i));
    // Auch direkt gesetzte Positionen (Screenshot/Teleport)
    // duerfen nie im Boden sichtbar sein (Leon).
    for (const pl of state.players) if (!pl.out)
      resolveTerrainOverlap(state, pl);
    updateTouchDeviceVisibility();
    const viewports = photoCam.active
      ? [{ player:0, x:0, y:0, w:canvas.width, h:canvas.height }]
      : splitScreenViewports(canvas.width, canvas.height, state.mode, state.players.length, state.localPlayer||0);
    for (const vp of viewports) {
      view = vp;
      let cam, camYv = 0;
      if (photoCam.active) {
        // Foto: anvisierter Punkt bleibt Mittelpunkt, Kulisse loopt
        camX = photoCam.x - view.w / 2; cam = camX;
      } else {
        // Eigene Kamera: Character immer exakt Mitte seines
        // Screens, horizontal + vertikal, ohne Nachlauf (Leon)
        const c = cameraForPlayer(state.players[vp.player],
          camXs[vp.player], view.w, view.h,
          clampFov(graphics.zoom, graphics.orientation));
        camXs[vp.player] = c.x; camYs[vp.player] = c.y;
        cam = c.x; camYv = c.y;
        if (vp.player === 0) { camX = cam; camY = camYv; }
      }
      ctx.save();
      try {
      ctx.beginPath(); ctx.rect(vp.x, vp.y, vp.w, vp.h); ctx.clip();
      ctx.translate(vp.x, vp.y);
      if (photoCam.active) {
        // Weit rausgezoomt: Map-Perioden links/rechts und oben/
        // unten wiederholen (Leon: lieber doppelt sehen als
        // fehlende Bloecke oder leere Raender).
        const visW = view.w / photoCam.zoom;
        const visH = view.h / photoCam.zoom;
        const nx = visW > WORLD.w * 0.72
          ? Math.ceil(visW / (2 * WORLD.w)) : 0;
        const ny = visH > WORLD.h * 0.72
          ? Math.ceil(visH / (2 * WORLD.h)) : 0;
        for (let iy = -ny; iy <= ny; iy++)
          for (let ix = -nx; ix <= nx; ix++)
            drawWorld(cam, camYv, ix * WORLD.w, iy * WORLD.h);
      } else {
        // Wrap (online-164): Weltobjekte in 3 Perioden-Kopien,
        // wenn das FOV mehr als eine Weltbreite zeigt - sonst
        // fehlten Gegner/Items/Projektile in der Nachbarperiode
        // (Spieler hatten schon 3 Kopien in drawDummy).
        const _z = clampFov(graphics.zoom, graphics.orientation);
        if (view.w / _z > WORLD.w * 0.72) {
          for (const ix of [-1, 0, 1])
            drawWorld(cam, camYv, ix * WORLD.w, 0);
        } else drawWorld(cam, camYv);
      }
      if (viewports.length > 1) {
        // Beschriftung der eigenen Haelfte: Character + Geraet
        const pl = state.players[vp.player];
        const dev = deviceAssign[vp.player] || '';
        const label = `P${vp.player + 1} · ${pl.name} · ` +
          (dev === 'keyboard' ? 'Tastatur+Maus'
            : dev === 'touch' ? 'Touch'
            : `Controller ${Number(dev.slice(3)) + 1}`);
        ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'left';
        const tw = ctx.measureText(label).width + 22;
        ctx.fillStyle = (HUD_PLAYER_COLORS[vp.player]||'#1e40af')+'c7';
        ctx.fillRect(10, Math.min(94,vp.h-40), tw, 30);
        ctx.fillStyle = '#fff'; ctx.fillText(label, 21, Math.min(115,vp.h-19));
      }
      } catch (err) {
        drawErrorCount++;
        document.body.dataset.drawErrors = String(drawErrorCount);
        document.body.dataset.lastDrawError =
          ('world: ' + String(err?.message || err)).slice(0, 160);
      } finally { ctx.restore(); resetCanvasContext(); }
    }
    if (viewports.length > 1) { // Trennlinien je Split-Art
      ctx.fillStyle = '#f8fafc';
      if (viewports.length===2) ctx.fillRect(canvas.width/2-2,0,4,canvas.height);
      if (viewports.length===3) for(const f of [1/3,2/3])
        ctx.fillRect(0,canvas.height*f-2,canvas.width,4);
      if (viewports.length===4){
        ctx.fillRect(canvas.width/2-2,0,4,canvas.height);
        ctx.fillRect(0,canvas.height/2-2,canvas.width,4);
      }
      ctx.fillStyle = '#f97316';
      if (viewports.length===2) ctx.fillRect(canvas.width/2-1,0,2,canvas.height);
      if (viewports.length===3) for(const f of [1/3,2/3])
        ctx.fillRect(0,canvas.height*f-1,canvas.width,2);
      if (viewports.length===4){
        ctx.fillRect(canvas.width/2-1,0,2,canvas.height);
        ctx.fillRect(0,canvas.height/2-1,canvas.width,2);
      }
    }
    safeDraw('percent-hud', drawPercentHud);
    safeDraw('wonder-hud', drawWonderHud);
    safeDraw('compass', drawSpriteCompasses);
    safeDraw('intermission', drawRoundIntermission);
    safeDraw('countdown', drawCountdown);
    safeDraw('reconnect', drawReconnectCounter);
    // Map Preview (Einstellung Halten/Umschalten): Minus/View/
    // Create am Controller oder M auf der Tastatur.
    const padsNow = connectedPads();
    const previewHeld = keys.has('KeyM') ||
      padsNow.some(pad => pad.buttons?.[8]?.pressed);
    if (state.mapPreviewMode === 'toggle') {
      if (previewHeld && !mapPreviewPrev) mapPreviewOn = !mapPreviewOn;
    } else mapPreviewOn = previewHeld;
    mapPreviewPrev = previewHeld;
    if (mapPreviewOn && state.map && !photoCam.active) {
      const mw = Math.min(560, canvas.width - 40), mh = Math.min(150, canvas.height * 0.22);
      const mx = (canvas.width - mw) / 2, my = 54;
      ctx.save();
      ctx.fillStyle = 'rgba(2,6,23,.86)'; ctx.fillRect(mx, my, mw, mh);
      ctx.strokeStyle = '#f97316'; ctx.lineWidth = 3; ctx.strokeRect(mx, my, mw, mh);
      const sx = mw / (state.map.width * UNIT), sy = mh / WORLD.h;
      ctx.fillStyle = 'rgba(148,163,184,.85)';
      (state.map.grid || []).forEach((row, ty) => [...row].forEach((ch, tx) => {
        if (ch === 'L') { ctx.fillStyle = '#fb923c'; ctx.fillRect(mx + tx*UNIT*sx, my + ty*UNIT*sy, Math.max(1.4, UNIT*sx*0.4), Math.max(2, UNIT*sy)); ctx.fillStyle = 'rgba(148,163,184,.85)'; }
        else if (ch !== '.' && ch !== ' ') ctx.fillRect(mx + tx*UNIT*sx, my + ty*UNIT*sy,
          Math.max(2, UNIT*sx), Math.max(2, UNIT*sy));
      }));
      const dot=(x,y,r,col)=>{ctx.fillStyle=col;ctx.beginPath();
        ctx.arc(mx+wrapX(x)*sx,my+y*sy,r,0,7);ctx.fill();};
      for (const c of state.coins || []) if (!c.taken) dot(c.x,c.y,3,'#facc15');
      for (const e of state.enemies || []) if (e.state!=='dead') dot(e.x+e.w/2,e.y+e.h/2,4,'#a855f7');
      if (state.sprite?.active) dot(state.sprite.x,state.sprite.y,6,'#7dd3fc');
      state.players.forEach((pl,i)=>dot(pl.x+pl.w/2,pl.y+pl.h/2,6,i?'#ef4444':'#3b82f6'));
      ctx.fillStyle='#fff';ctx.font='bold 15px system-ui';ctx.textAlign='left';
      ctx.fillText(`🗺 ${state.mapName} · ✨ Sprite · 🔵 P1 · 🔴 P2 · 🟣 Gegner`,mx+10,my+20);
      ctx.restore();
    }
    const a = state.players[state.localPlayer||0]||state.players[0];
    const b = state.players[1-(state.localPlayer||0)]||state.players[1];
    // DOM-Refs cachen + nur bei Aenderung schreiben (online-101):
    // querySelector/getElementById/textContent pro Frame ist
    // auf dem iPhone reine Layout-/GC-Arbeit ohne Nutzen.
    if (!draw._sprintBtn)
      draw._sprintBtn = document.querySelector('[data-touch="sprint"]');
    const sprintBtn = draw._sprintBtn;
    if (sprintBtn && draw._sprintOn !== !!a.sprinting) {
      draw._sprintOn = !!a.sprinting;
      sprintBtn.classList.toggle('sprint-on', draw._sprintOn);
      sprintBtn.setAttribute('aria-pressed', draw._sprintOn ? 'true' : 'false');
    }
    const moveInfo = a.coffinT > 0 ? '⚰ Sarg!'
      : a.screwStunT > 0 ? '⚽ Gestunnt!'
      : a.football ? footballVisual(a).label
      : a.climbing ? '🪜 Leiter – hoch/runter klettern, Sprung = abspringen, Leiter-Taste = loslassen'
      : a.poundPhase === 'hover' ? '⬇ Stampfattacke – Sprung = Cancel (Normalsprung, wiederholbar = fliegen)'
      : a.poundPhase === 'fall' ? '⬇⬇ STAMPFATTACKE'
      : a.poundLandT > 0 ? '💥 Stampf-Landung'
      : a.missileFreezeT > 0 ? '🚀 Raketen-Freeze'
      : a.holding ? '🤚 Festgehalten! Greifen = Schlag max. 3×10 % · Richtung = Wurf · 2 s = loslassen'
      : a.heldBy >= 0 ? '🤚 Festgehalten! Nach 2 s ohne Aktion wirst du losgelassen'
      : a.shieldBreakT > 0 ? '💥 SCHILDBRUCH – ausgeknockt!'
      : a.parryFlashT > 0 ? '✨ PARRY!'
      : a.dodgeT > 0 ? moveVisualCue(a).label
      : a.shielding || a.shieldGlowT > 0
        ? `🛡 Schild ${Math.ceil(shieldGlowVisual(a).displayHp)}%${a.shieldGlowT > 0 ? ` · Glow −${Math.round(a.shieldGlowDamage)}%` : ''}`
      : a.charging
        ? `✦ Ladungsschuss ${Math.round(chargeRatio(a.chargeT)*100)}% · ${chargePercentDamage(a.chargeT)} % Schaden – Spezial erneut = feuern, Schild/Links/Rechts = speichern`
      : chargeRatio(a.chargeT) >= 1
        ? `✦ Ladung voll gespeichert · ${chargePercentDamage(a.chargeT)} % Schaden – Spezial = direkt feuern`
      : (a.chargeT || 0) > 0
        ? `✦ Ladung gespeichert ${Math.round(chargeRatio(a.chargeT)*100)}% · ${chargePercentDamage(a.chargeT)} % Schaden – Spezial lädt weiter`
      : a.attackT > 0 ? (MOVE_NAMES[a.attackKind] || '')
      : a.chainWindow > 0 && canTriple(a)
        ? `Triple-Fenster → Sprung ${a.chainStage}`
      : a.chainWindow > 0 ? 'Triple nur im Sprint'
      : a.ducking ? 'Ducken'
      : a.sprinting ? '» Sprint an'
      : a.wallSliding ? 'Wall Slide'
      : !a.grounded && a.airJump ? 'Doppelsprung bereit'
      : a.lastJump || '';
    const setText=(id,txt)=>{const cache=draw._els||(draw._els={});
      const el=cache[id]||(cache[id]=document.getElementById(id));
      if(el&&el.textContent!==txt)el.textContent=txt;};
    const score = pl => `✨ ${pl.sprites || 0}/${state.spritesToWin || 5} · ` +
      `❤️ Leben ${(state.livesSetting ?? pl.lives) >= 100 ? '∞' : (pl.lives ?? state.livesSetting ?? 5)} · ` +
      `Runden ${pl.roundWins || 0}/${state.roundsToWin || 1} · ` +
      `K.O. ${pl.kos} · 🪙 ${pl.coins || 0}/8`;
    setText('score1', score(state.players[0]));
    setText('score2', score(state.players[1]));
    setText('player1Name',state.players[0].name); setText('player2Name',state.players[1].name);
    setText('meta1',moveInfo); setText('meta2',state.message||'');
    if (state.over && !resultShown &&
        (!state.roundIntermission ||
         state.roundIntermission.phase === 'menu')) {
      resultShown = true; paused = true; clearInputs();
      window.__snrMenus?.result?.(state);
    }
    // Frame vollstaendig gezeichnet: Watchdog-Referenz.
    lastDrawOkAt = performance.now();
    document.body.dataset.lastDrawOk = String(Math.round(lastDrawOkAt));
  }

  let sfxMixer = null;
  let last = performance.now(), acc = 0, bellSeen = 0, pointSeen = 0, countdownSeen = 0, reconnectSeen = 0, eatSeen = 0, vomitSeen = 0, moveSoundSeen = 0, bellCtx = null, whooshSeen = 0, planeSeen = 0, clashSeen = 0, killSeen = 0, bellQueued = false, thudSeen = 0, limbSeen = 0, chargeFireSeen = 0, kissSeen = 0, chargeCrackleAt = 0, chargeWasFull = false, blockBreakSeen = 0, blockCrackSeen = 0, blockHitSeen = 0, blockRespawnSeen = 0;
  // Sound-Zaehler mit dem (neuen) State abgleichen (Audit
  // Maps/Sound): Ohne Reset spielte eine im alten Match
  // gequeue-te Glocke (bellQueued) im neuen Match, und ein
  // Online-Snapshot spielte alle Zaehler-Sounds + die
  // mitgeschickte moveSoundQueue noch einmal ab.
  function syncSoundSeen() {
    if (!state) return;
    bellSeen = state.bellCount || 0;
    pointSeen = state.pointCount || 0;
    countdownSeen = state.countdownBeep || 0;
    reconnectSeen = state.reconnectBeep || 0;
    eatSeen = state.eatCount || 0;
    vomitSeen = state.vomitCount || 0;
    moveSoundSeen = state.moveSoundCount || 0;
    whooshSeen = state.spinWhooshCount || 0;
    planeSeen = state.planeHitCount || 0;
    clashSeen = state.clashCount || 0;
    killSeen = state.killCount || 0;
    thudSeen = state.thudCount || 0;
    limbSeen = state.limbSwooshCount || 0;
    chargeFireSeen = state.chargeFireCount || 0;
    kissSeen = state.kissCount || 0;
    blockBreakSeen = state.blockBreakCount || 0;
    blockCrackSeen = state.blockCrackCount || 0;
    blockHitSeen = state.blockHitCount || 0;
    blockRespawnSeen = state.blockRespawnCount || 0;
    bellQueued = false; chargeWasFull = false;
    chargeCrackleAt = 0;
  }
  // STEHENDE SOUND-REGEL (Leon, 2026-12-29): Zu jeder
  // Animation immer einen passenden Sound machen; Leon meldet
  // sich, wenn ein Sound ihm nicht gefaellt. Nicht zu laut,
  // Sound-Einstellung respektieren (frame() prueft soundOn).
  function playEatSprite() { // Schlucken + Bling im Magen
    try {
      bellCtx = bellCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (bellCtx.state === 'suspended') bellCtx.resume();
      const t0 = bellCtx.currentTime, vol = (state.soundVolume ?? 0.7) * 0.5; // Sounds-Kategorie
      const osc = bellCtx.createOscillator(), g = bellCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, t0);
      osc.frequency.exponentialRampToValueAtTime(190, t0 + 0.16);
      osc.frequency.exponentialRampToValueAtTime(340, t0 + 0.24);
      osc.frequency.exponentialRampToValueAtTime(150, t0 + 0.34);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
      osc.connect(g); g.connect(sfxOut());
      osc.start(t0); osc.stop(t0 + 0.4);
      for (const [dt2, freq] of [[0.30, 1568], [0.38, 2093], [0.47, 2637]]) {
        const o2 = bellCtx.createOscillator(), g2 = bellCtx.createGain();
        o2.type = 'sine'; o2.frequency.value = freq;
        g2.gain.setValueAtTime(0.0001, t0 + dt2);
        g2.gain.exponentialRampToValueAtTime(vol * 0.55, t0 + dt2 + 0.015);
        g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dt2 + 0.30);
        o2.connect(g2); g2.connect(sfxOut());
        o2.start(t0 + dt2); o2.stop(t0 + dt2 + 0.32);
      }
    } catch { /* Sound darf nie das Spiel blockieren */ }
  }
  function playVomitSprite() { // Huster beim Ausspucken
    try {
      bellCtx = bellCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (bellCtx.state === 'suspended') bellCtx.resume();
      const t0 = bellCtx.currentTime, vol = (state.soundVolume ?? 0.7) * 0.55; // Sounds-Kategorie
      for (const [dt2, dur, f0] of [[0, 0.13, 520], [0.16, 0.20, 380]]) {
        const len = Math.floor(bellCtx.sampleRate * dur);
        const buf = bellCtx.createBuffer(1, len, bellCtx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++)
          data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = bellCtx.createBufferSource(); src.buffer = buf;
        const filter = bellCtx.createBiquadFilter();
        filter.type = 'bandpass'; filter.Q.value = 1.1;
        filter.frequency.setValueAtTime(f0, t0 + dt2);
        filter.frequency.exponentialRampToValueAtTime(f0 * 0.55, t0 + dt2 + dur);
        const g = bellCtx.createGain();
        g.gain.setValueAtTime(vol, t0 + dt2);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt2 + dur);
        src.connect(filter); filter.connect(g); g.connect(sfxOut());
        src.start(t0 + dt2);
      }
      const osc = bellCtx.createOscillator(), g = bellCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(300, t0 + 0.14);
      osc.frequency.exponentialRampToValueAtTime(120, t0 + 0.36);
      g.gain.setValueAtTime(0.0001, t0 + 0.14);
      g.gain.exponentialRampToValueAtTime(vol * 0.35, t0 + 0.20);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
      osc.connect(g); g.connect(sfxOut());
      osc.start(t0 + 0.14); osc.stop(t0 + 0.4);
    } catch { /* Sound darf nie das Spiel blockieren */ }
  }
  const MOVE_SOUND_SPEC = { step:[180,120,.05], sprintstep:[220,140,.05],
    jump:[380,720,.14], triple:[520,980,.16], doublejump:[600,1100,.15], fastfall:[1100,260,.22], flameflight:[180,720,1.0], ballcancel:[900,1500,.12],
    walljump:[440,760,.12], land:[150,70,.10], slide:[900,300,.22],
    ladder:[300,380,.07], ladderoff:[380,240,.09], duck:[260,180,.07], shield:[700,900,.10],
    grab:[240,160,.10], whipthrow:[1400,320,.16], whipcrack:[2600,700,.14], poundcancel:[500,900,.14], coin:[988,1568,.18],
    coindose:[988,1760,.30],
    chestopen:[180,420,.42],
    dose:[392,784,.25], drink:[300,520,.30], enemy:[500,180,.16],
    dodge:[700,350,.16], shieldbreak:[1200,200,.35], football:[350,900,.20], paperturn:[700,1250,.08], ballinert:[420,180,.22],
    pound:[200,600,.18], enemycoin:[659,1568,.24], enemyhit:[740,320,.14], enemyattack:[620,240,.16], enemyjump:[420,760,.13], enemyflap:[900,520,.12], enemyghost:[980,420,.28],
    wallslide:[800,420,.20], sprinton:[520,880,.12],
    sprintoff:[660,440,.10], cankick:[300,900,.12],
    canstun:[900,300,.18], throw:[400,800,.16],
    missile:[220,660,.30], bomb:[180,90,.22], upswing:[160,920,.30], upswingslam:[220,42,.34], upwhirl:[520,1560,.14], upwhirlfinisher:[180,42,.34], drillhit:[900,90,.20], sidechop:[1400,300,.10], neutralkick:[900,2400,.16], uppercut:[300,1500,.16],
    chargestore:[880,660,.14], charge:[500,1100,.18], blockbump:[160,90,.09],
    shieldblock:[520,340,.12], parry:[1568,2093,.16], whiff:[980,420,.13],
    explosion:[140,45,.40], tank:[330,220,.14],
    headbonk:[220,90,.16], itemfly:[520,1040,.20],
    itemcatch:[740,520,.10], pocket:[660,990,.14],
    portal:[520,1040,.28], portalsuck:[900,240,.34], portalpeek:[300,620,.18],
    deathfall:[700,60,.55], dair:[520,180,.18],
    smash:[180,42,.34], spikebounce:[130,520,.24], bounce:[260,880,.22], spike:[900,180,.18],
    airthrowkick:[300,90,.22], airthrowup:[420,980,.24],
    airthrowball:[880,320,.20], airthrowdownlift:[300,760,.18],
    airthrowdownslam:[760,140,.24],
    wallbump:[240,90,.12], dropthrough:[620,240,.14],
    shieldready:[880,1320,.16], pummel:[320,110,.12],
    grabrelease:[520,760,.14], spritesteal:[1175,587,.22],
    spritespawn:[784,1568,.30], spritedrop:[660,330,.16],
    coinrespawn:[1319,1760,.14], enemyrespawn:[440,880,.18],
    canland:[900,420,.10], canexpire:[700,350,.16],
    chestempty:[210,130,.12], respawntick:[659,659,.16],
    respawn:[523,1047,.34], projectilewall:[480,180,.12],
    bombbounce:[300,150,.12], deathflame:[160,880,.85], edgelasso:[1800,900,.16], ledgehang:[520,780,.14], ledgeclimb:[420,840,.16], ledgeroll:[300,900,.30], ledgedrop:[700,300,.14] };
  // Ein Mixer (Limiter) fuer ALLE Spiel-Sounds; teilt den
  // bellCtx statt drittem Kontext. Runde 2B: auch die
  // restlichen play*-Funktionen (Eat/Vomit/Whoosh/Thud/
  // Block/Limb/Charge/Plane/Kiss/Clash/Bing/Countdown/
  // Jingle/Kill) laufen ueber sfxOut() in den Limiter
  // statt direkt auf destination - sonst clippt ein
  // 4P-Burst aus Queue- + Einzel-Sounds ungebremst.
  function ensureSfxMixer() {
    bellCtx = bellCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (!sfxMixer) sfxMixer = createSfxMixer({ audioContext: bellCtx });
    sfxMixer.ensure();
    return sfxMixer;
  }
  // Zielknoten aller play*-Sounds: Mixer-Eingang (Limiter
  // dahinter), destination nur als Not-Fallback.
  function sfxOut() {
    return ensureSfxMixer().input() || bellCtx.destination;
  }
  function playMoveSound(kind, gainOverride = null) {
    // Passender Sound je Bewegung (Leon), synthetisiert,
    // leise, Sounds-Kategorie. Hits bleiben dominant.
    try {
      const mixer = ensureSfxMixer();
      const sfxOut = mixer.input() || bellCtx.destination;
      const t0 = bellCtx.currentTime;
      const vol = gainOverride ?? (state.soundVolume ?? 0.7) * 0.20;
      const spec = MOVE_SOUND_SPEC[kind] || [400,600,.1];
      if (kind === 'flameflight' || kind === 'deathflame') {
        const src = bellCtx.createBufferSource(); src.buffer = noiseBuf(1.0);
        const nf = bellCtx.createBiquadFilter(); nf.type='bandpass'; nf.Q.value=.7;
        nf.frequency.setValueAtTime(500,t0);
        nf.frequency.exponentialRampToValueAtTime(1600,t0+.35);
        nf.frequency.exponentialRampToValueAtTime(420,t0+1.0);
        const ng = bellCtx.createGain();
        ng.gain.setValueAtTime(0.0001,t0);
        ng.gain.exponentialRampToValueAtTime(vol*2.2,t0+.06);
        ng.gain.exponentialRampToValueAtTime(0.0001,t0+1.0);
        src.connect(nf); nf.connect(ng); ng.connect(sfxOut); src.start(t0);
      }
      if (kind === 'whipcrack' || kind === 'whipthrow') {
        // Peitschenhieb: Noise-Snap + scharfer Crack; Wurf:
        // abfallendes Zischen der Laser-Schnur (Leon).
        const crack = kind === 'whipcrack';
        const src = bellCtx.createBufferSource();
        src.buffer = noiseBuf(crack ? 0.16 : 0.20);
        const nf = bellCtx.createBiquadFilter();
        nf.type = 'highpass'; nf.frequency.value = crack ? 1800 : 900;
        const ng = bellCtx.createGain();
        ng.gain.setValueAtTime(vol * (crack ? 2.6 : 1.1), t0);
        ng.gain.exponentialRampToValueAtTime(0.0001, t0 + (crack ? 0.15 : 0.20));
        src.connect(nf); nf.connect(ng); ng.connect(sfxOut);
        src.start(t0);
        if (crack) {
          // Leichtes Brennen + elektrisches Zischen der Blitze
          // nach dem Peitschenhieb (Leon 20:35).
          const burn = bellCtx.createBufferSource();
          burn.buffer = noiseBuf(0.34);
          const bf = bellCtx.createBiquadFilter();
          bf.type = 'bandpass'; bf.frequency.value = 4200; bf.Q.value = 0.8;
          const bg = bellCtx.createGain();
          bg.gain.setValueAtTime(vol * 0.85, t0 + 0.02);
          bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.36);
          burn.connect(bf); bf.connect(bg); bg.connect(sfxOut);
          burn.start(t0 + 0.02);
          const snap = bellCtx.createOscillator(), sg = bellCtx.createGain();
          snap.type = 'square';
          snap.frequency.setValueAtTime(3200, t0);
          snap.frequency.exponentialRampToValueAtTime(620, t0 + 0.07);
          sg.gain.setValueAtTime(vol * 0.9, t0);
          sg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
          snap.connect(sg); sg.connect(sfxOut);
          snap.start(t0); snap.stop(t0 + 0.10);
        }
      }
      // Pixel-Arten: gestufte Square-Arpeggien statt Sine-
      // Sweep (PIXEL_SOUND_SPEC oben). Pegel = Plan-Gain
      // wie alle Queue-Sounds, Square nur leiser angesetzt,
      // weil sie bei gleichem Gain schaerfer wirkt.
      const pixel = pixelSoundPlan(kind);
      if (pixel) {
        for (const note of pixel) {
          const po = bellCtx.createOscillator(),
            pg = bellCtx.createGain();
          po.type = note.type;
          po.frequency.setValueAtTime(note.freq, t0 + note.at);
          pg.gain.setValueAtTime(0.0001, t0 + note.at);
          pg.gain.exponentialRampToValueAtTime(
            Math.max(0.0002, vol * 0.55), t0 + note.at + 0.004);
          pg.gain.exponentialRampToValueAtTime(
            0.0001, t0 + note.at + note.dur);
          po.connect(pg); pg.connect(sfxOut);
          po.start(t0 + note.at);
          po.stop(t0 + note.at + note.dur + 0.02);
        }
        return;
      }
      const osc = bellCtx.createOscillator(), g = bellCtx.createGain();
      osc.type = ['slide','land','chestopen','dair','smash','spikebounce','airthrowkick','airthrowdownslam','drillhit'].includes(kind) ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(spec[0], t0);
      osc.frequency.exponentialRampToValueAtTime(spec[1], t0 + spec[2]);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + spec[2]);
      osc.connect(g); g.connect(sfxOut);
      osc.start(t0); osc.stop(t0 + spec[2] + 0.02);
      if (['smash','spikebounce','upswingslam','upwhirlfinisher','drillhit'].includes(kind)) {
        // Satisfying Smash: tiefer Schlag + Noise-Crack + Ping.
        const src = bellCtx.createBufferSource();
        src.buffer = noiseBuf(kind === 'smash' ? 0.20 : 0.13);
        const nf = bellCtx.createBiquadFilter();
        nf.type = 'lowpass'; nf.frequency.value = kind === 'smash' ? 2400 : 1500;
        const ng = bellCtx.createGain();
        ng.gain.setValueAtTime(vol * 1.7, t0);
        ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
        src.connect(nf); nf.connect(ng); ng.connect(sfxOut);
        src.start(t0);
        const ping = bellCtx.createOscillator(), pg = bellCtx.createGain();
        ping.type = 'sine'; ping.frequency.value = ['smash','upwhirlfinisher'].includes(kind) ? 1568 : 1047;
        pg.gain.setValueAtTime(vol * 0.55, t0);
        pg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.30);
        ping.connect(pg); pg.connect(sfxOut);
        ping.start(t0); ping.stop(t0 + 0.32);
      }
    } catch { /* Sound darf nie das Spiel blockieren */ }
  }
  function playBell() {
    // Dumpfer Glockenturm beim Sarg, Pegel soundVolume*0.5
    // ueber den Mixer (frueher fix 0.5, Slider wirkungslos).
    try {
      ensureSfxMixer().playBell(state.soundVolume ?? 0.7);
    } catch { /* Sound darf nie das Spiel blockieren */ }
  }
  function playSpinWhoosh(level) {
    // Spin-Whoosh (Leon): synthetisiertes Rauschen mit Bandpass-
    // Sweep, Pegel/Tonhoehe nach Drehgeschwindigkeit, kurz und
    // nicht nervig. Sound-Einstellung wird respektiert (frame()).
    try {
      bellCtx = bellCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (bellCtx.state === 'suspended') bellCtx.resume();
      const prm = spinWhooshParams(level, state.soundVolume ?? 0.7);
      const t0 = bellCtx.currentTime;
      const len = Math.floor(bellCtx.sampleRate * prm.duration);
      const buf = bellCtx.createBuffer(1, len, bellCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = bellCtx.createBufferSource(); src.buffer = buf;
      const filter = bellCtx.createBiquadFilter();
      filter.type = 'bandpass'; filter.Q.value = prm.q;
      filter.frequency.setValueAtTime(prm.freqFrom, t0);
      filter.frequency.exponentialRampToValueAtTime(prm.freqTo,
        t0 + prm.duration * 0.7);
      filter.frequency.exponentialRampToValueAtTime(prm.freqFrom,
        t0 + prm.duration);
      const gain = bellCtx.createGain();
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.002, prm.gain),
        t0 + prm.duration * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + prm.duration);
      src.connect(filter); filter.connect(gain);
      gain.connect(sfxOut());
      src.start(t0); src.stop(t0 + prm.duration + 0.02);
    } catch { /* Sound darf nie das Spiel blockieren */ }
  }
  function noiseBuf(dur) {
    const len = Math.max(1, Math.floor(bellCtx.sampleRate * dur));
    const buf = bellCtx.createBuffer(1, len, bellCtx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  function ensureAudio() {
    bellCtx = bellCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (bellCtx.state === 'suspended') bellCtx.resume();
    return bellCtx;
  }
  // Dumpfer Schlag (Leon): tiefer Thud, Staerke nach Schaden.
  function playThud(level) {
    try {
      ensureAudio();
      const vol = state.soundVolume ?? 0.7;
      const t0 = bellCtx.currentTime, dur = 0.16 + level * 0.10;
      const osc = bellCtx.createOscillator(); osc.type = 'sine';
      osc.frequency.setValueAtTime(150 + level * 60, t0);
      osc.frequency.exponentialRampToValueAtTime(48, t0 + dur);
      const g = bellCtx.createGain();
      g.gain.setValueAtTime(0.30 * level * vol + 0.02, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g); g.connect(sfxOut());
      osc.start(t0); osc.stop(t0 + dur + 0.02);
      const src = bellCtx.createBufferSource(); src.buffer = noiseBuf(0.07);
      const f = bellCtx.createBiquadFilter(); f.type = 'lowpass';
      f.frequency.value = 700;
      const ng = bellCtx.createGain();
      ng.gain.setValueAtTime(0.16 * level * vol, t0);
      ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.07);
      src.connect(f); f.connect(ng); ng.connect(sfxOut());
      src.start(t0);
    } catch { /* Sound darf nie blockieren */ }
  }
  // Zerstoerbarer Block (Leon): Material-Krachen passend zur
  // Foto-Textur - Holz splittert, Stein/Eis/Kristall klirrt,
  // Tech/Basalt dumpf-metallisch. Plus Staub-Rauschen + Thud.
  function playBlockBreak(kind, deathCover, phase = 'break') {
    // Material je Map (Leon online-99): Holz splittert,
    // Eis/Kristall/Obsidian klirrt, Stein/Basalt/Ziegel knackt,
    // Tech-Metall klingt metallisch, Sandstein/Rinde weich.
    // Phasen: hit (dagegen schlagen) < crack (anbrechen) <
    // break (brechen); respawn = umgekehrtes Zusammenfuegen.
    try {
      ensureAudio();
      const ph = phase === true ? 'crack'
        : phase === false ? 'break' : phase;
      const prof = blockMaterialSound(kind, ph);
      const vol = state.soundVolume ?? 0.7, t0 = bellCtx.currentTime;
      const src = bellCtx.createBufferSource();
      src.buffer = noiseBuf(prof.duration);
      const f = bellCtx.createBiquadFilter();
      f.type = prof.family === 'glass' ? 'highpass'
        : prof.family === 'soft' ? 'lowpass' : 'bandpass';
      f.Q.value = prof.q;
      f.frequency.setValueAtTime(prof.freq, t0);
      f.frequency.exponentialRampToValueAtTime(
        Math.max(90, prof.freq * (ph === 'respawn' ? 1.8 : 0.36)),
        t0 + prof.duration * 0.85);
      const g = bellCtx.createGain();
      g.gain.setValueAtTime(prof.gain * vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + prof.duration);
      src.connect(f); f.connect(g); g.connect(sfxOut());
      src.start(t0); src.stop(t0 + prof.duration + 0.02);
      // Einzelne Splitter-/Knackser des Materials
      for (let i = 0; i < prof.ticks; i++) {
        const at = t0 + 0.03 + i * 0.05 + Math.random() * 0.02;
        const tick = bellCtx.createBufferSource();
        tick.buffer = noiseBuf(0.035);
        const tf = bellCtx.createBiquadFilter();
        tf.type = 'bandpass'; tf.Q.value = 2.2;
        tf.frequency.value = prof.freq * 1.7 *
          (0.8 + Math.random() * 0.5);
        const tg = bellCtx.createGain();
        tg.gain.setValueAtTime(prof.gain * 0.5 * vol, at);
        tg.gain.exponentialRampToValueAtTime(0.001, at + 0.04);
        tick.connect(tf); tf.connect(tg); tg.connect(sfxOut());
        tick.start(at); tick.stop(at + 0.05);
      }
      if (prof.family === 'metal' || prof.family === 'glass') {
        // Metall-/Glas-Resonanz: kurzer heller Ping
        const o = bellCtx.createOscillator(), og = bellCtx.createGain();
        o.type = 'sine';
        o.frequency.value = prof.family === 'metal' ? 2093 : 2637;
        og.gain.setValueAtTime(prof.gain * 0.35 * vol, t0);
        og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
        o.connect(og); og.connect(sfxOut());
        o.start(t0); o.stop(t0 + 0.3);
      }
      if (ph === 'break') playThud(deathCover ? 0.95 : 0.75);
    } catch { /* Sound darf nie blockieren */ }
  }
  // Leichter Arm-/Bein-Swoosh (Leon): dezent, Hits dominieren.
  function playLimbSwoosh(level) {
    try {
      ensureAudio();
      const vol = state.soundVolume ?? 0.7;
      const t0 = bellCtx.currentTime, dur = 0.13;
      const src = bellCtx.createBufferSource(); src.buffer = noiseBuf(dur);
      const f = bellCtx.createBiquadFilter(); f.type = 'bandpass';
      f.Q.value = 1.6;
      f.frequency.setValueAtTime(650, t0);
      f.frequency.exponentialRampToValueAtTime(1500, t0 + dur * 0.6);
      f.frequency.exponentialRampToValueAtTime(700, t0 + dur);
      const g = bellCtx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.exponentialRampToValueAtTime(0.045 * level * vol + 0.004,
        t0 + dur * 0.45);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(sfxOut());
      src.start(t0); src.stop(t0 + dur + 0.02);
    } catch { /* Sound darf nie blockieren */ }
  }
  // Aufladen (Leon): Wirbel aus kleinen Energieblitzen, feines
  // Knistern + rotierendes Whoosh, Tonhoehe steigt mit Ladung,
  // bei Voll deutlich hoerbarer Umschlag. Nicht zu laut.
  function playChargeCrackle(ratio, full) {
    try {
      ensureAudio();
      const vol = state.soundVolume ?? 0.7;
      const t0 = bellCtx.currentTime;
      const dur = full ? 0.34 : 0.16;
      const src = bellCtx.createBufferSource(); src.buffer = noiseBuf(dur);
      const f = bellCtx.createBiquadFilter(); f.type = 'bandpass';
      f.Q.value = 7;
      const base = 700 + ratio * 1900 + (full ? 500 : 0);
      f.frequency.setValueAtTime(base, t0);
      f.frequency.exponentialRampToValueAtTime(base * 1.7, t0 + dur);
      const g = bellCtx.createGain();
      const peak = (full ? 0.085 : 0.028 + ratio * 0.04) * vol;
      g.gain.setValueAtTime(0.001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + dur * 0.4);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(sfxOut());
      src.start(t0); src.stop(t0 + dur + 0.02);
      // kleine Energieblitz-Entladungen (fein, leise)
      const n = full ? 5 : 2 + Math.round(ratio * 2);
      for (let i = 0; i < n; i++) {
        const tt = t0 + Math.random() * dur * 0.8;
        const o = bellCtx.createOscillator(); o.type = 'square';
        o.frequency.setValueAtTime(2400 + ratio * 2600 + Math.random() * 900, tt);
        o.frequency.exponentialRampToValueAtTime(900, tt + 0.03);
        const og = bellCtx.createGain();
        og.gain.setValueAtTime((full ? 0.020 : 0.010) * vol, tt);
        og.gain.exponentialRampToValueAtTime(0.001, tt + 0.035);
        o.connect(og); og.connect(sfxOut());
        o.start(tt); o.stop(tt + 0.05);
      }
    } catch { /* Sound darf nie blockieren */ }
  }
  function playChargeFire(ratio) {
    try {
      ensureAudio();
      const vol = state.soundVolume ?? 0.7;
      const t0 = bellCtx.currentTime, dur = 0.30;
      const src = bellCtx.createBufferSource(); src.buffer = noiseBuf(dur);
      const f = bellCtx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 4;
      f.frequency.setValueAtTime(2600 + ratio * 1800, t0);
      f.frequency.exponentialRampToValueAtTime(500, t0 + dur);
      const g = bellCtx.createGain();
      g.gain.setValueAtTime((0.05 + ratio * 0.09) * vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(sfxOut());
      src.start(t0); src.stop(t0 + dur + 0.02);
    } catch { /* Sound darf nie blockieren */ }
  }
  function playPlaneHits(level) {
    // Hobel auf Holz (Leon): schnelle Folge vieler kleiner,
    // rauer Treffer eines drehenden Objekts. Synthetisiertes
    // Rauschen in kurzen Bursts, Frequenz faellt wie ein Hobel,
    // der ueber Holz schabt. Sound-Einstellung respektiert.
    try {
      bellCtx = bellCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (bellCtx.state === 'suspended') bellCtx.resume();
      const prm = planeHitParams(level, state.soundVolume ?? 0.7);
      const t0 = bellCtx.currentTime;
      const len = Math.floor(bellCtx.sampleRate * prm.duration);
      const buf = bellCtx.createBuffer(1, len, bellCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      for (let b = 0; b < prm.bursts; b++) {
        const bt = t0 + (b / prm.bursts) * prm.duration;
        const src = bellCtx.createBufferSource(); src.buffer = buf;
        src.playbackRate.value = 0.9 + Math.random() * 0.25;
        const filter = bellCtx.createBiquadFilter();
        filter.type = 'bandpass'; filter.Q.value = prm.q;
        const f = prm.freqFrom +
          (prm.freqTo - prm.freqFrom) * (b / prm.bursts);
        filter.frequency.value = f;
        const gain = bellCtx.createGain();
        const peak = prm.gain * (1 - b / prm.bursts * 0.45);
        gain.gain.setValueAtTime(0.001, bt);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.002, peak),
          bt + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.001, bt + 0.028);
        src.connect(filter); filter.connect(gain);
        gain.connect(sfxOut());
        src.start(bt, Math.random() * 0.1); src.stop(bt + 0.04);
      }
    } catch { /* Sound darf nie das Spiel blockieren */ }
  }
  function playKiss() {
    // Kuss-Sound beim Slide-Treffer (Leon): synthetisiertes
    // kurzes "Mwah" - Lippen-Schnalzen + Tonhoehen-Bogen.
    try {
      ensureAudio();
      const vol = state.voiceVolume ?? 1; // Stimmen (Kuss)
      const t0 = bellCtx.currentTime;
      const src = bellCtx.createBufferSource(); src.buffer = noiseBuf(0.09);
      const f = bellCtx.createBiquadFilter(); f.type = 'bandpass';
      f.Q.value = 2.2;
      f.frequency.setValueAtTime(900, t0);
      f.frequency.exponentialRampToValueAtTime(2400, t0 + 0.035);
      f.frequency.exponentialRampToValueAtTime(700, t0 + 0.09);
      const ng = bellCtx.createGain();
      ng.gain.setValueAtTime(0.001, t0);
      ng.gain.exponentialRampToValueAtTime(0.20 * vol, t0 + 0.03);
      ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.09);
      src.connect(f); f.connect(ng); ng.connect(sfxOut());
      src.start(t0); src.stop(t0 + 0.1);
      const osc = bellCtx.createOscillator(); osc.type = 'sine';
      osc.frequency.setValueAtTime(620, t0 + 0.02);
      osc.frequency.exponentialRampToValueAtTime(1180, t0 + 0.07);
      osc.frequency.exponentialRampToValueAtTime(520, t0 + 0.14);
      const og = bellCtx.createGain();
      og.gain.setValueAtTime(0.001, t0 + 0.02);
      og.gain.exponentialRampToValueAtTime(0.11 * vol, t0 + 0.07);
      og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.15);
      osc.connect(og); og.connect(sfxOut());
      osc.start(t0 + 0.02); osc.stop(t0 + 0.16);
    } catch { /* Sound darf nie blockieren */ }
  }
  function playClashBang() {
    // Clash-Knall (Leon): kurzer metallischer Schlag.
    try {
      bellCtx = bellCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (bellCtx.state === 'suspended') bellCtx.resume();
      const t0 = bellCtx.currentTime, vol = state.soundVolume ?? 0.7;
      const len = Math.floor(bellCtx.sampleRate * 0.16);
      const buf = bellCtx.createBuffer(1, len, bellCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++)
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = bellCtx.createBufferSource(); src.buffer = buf;
      const filter = bellCtx.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = 2600;
      filter.Q.value = 1.2;
      const gain = bellCtx.createGain();
      gain.gain.setValueAtTime(0.30 * vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
      src.connect(filter); filter.connect(gain);
      gain.connect(sfxOut()); src.start(t0);
      const osc = bellCtx.createOscillator(), og = bellCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190, t0);
      osc.frequency.exponentialRampToValueAtTime(70, t0 + 0.14);
      og.gain.setValueAtTime(0.22 * vol, t0);
      og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.15);
      osc.connect(og); og.connect(sfxOut());
      osc.start(t0); osc.stop(t0 + 0.16);
    } catch { /* Sound darf nie das Spiel blockieren */ }
  }
  function playStartBing() {
    // Start (Leon online-41): nur ein klarer Bing-Sound,
    // keine Stimme und kein weiterer Start-Sound.
    try {
      bellCtx = bellCtx || new (window.AudioContext ||
        window.webkitAudioContext)();
      if (bellCtx.state === 'suspended') bellCtx.resume();
      const t0 = bellCtx.currentTime;
      const vol = Math.max(0, Math.min(1,
        state.soundVolume ?? 0.7)) * 0.34;
      const osc = bellCtx.createOscillator();
      const gain = bellCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1567.98, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
      osc.connect(gain); gain.connect(sfxOut());
      osc.start(t0); osc.stop(t0 + 0.58);
    } catch {}
  }
  function playCountdownBeep(mainCountdown = true) {
    // Countdown 3,2,1 (Leon): Fall-Whoosh, Landungs-Thud
    // und Jiggle-Tick. Bei Start! nur ein Bing.
    try {
      bellCtx = bellCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (bellCtx.state === 'suspended') bellCtx.resume();
      const go = (state.goT > 0 && !(state.countdownT > 0)) ||
        (state.reconnectPlayer === -1 &&
         !(state.players[state.localPlayer || 0]?.reconnectT > 0) &&
         !(state.countdownT > 0) && state.mode === 'online' &&
         reconnectSeen > 0);
      const slot = go ? COUNTDOWN_GO_SECONDS
        : COUNTDOWN_SLOT_SECONDS;
      const landAt = slot * 0.45;
      const t0 = bellCtx.currentTime;
      const vol = (state.soundVolume ?? 0.7) * 0.4;
      if (go) {
        // Musik exakt mit dem Start!-Bing (Leon), nicht frueher.
        setTimeout(() => {
          if (mainCountdown)
            dispatchEvent(new CustomEvent('snr-game-start'));
          if (state.soundOn !== false) playStartBing();
        }, Math.round(landAt * 1000));
        return;
      }
      if (mainCountdown && countdownNumber(state) === 3)
        dispatchEvent(new CustomEvent('snr-countdown-start'));
      if (state.soundOn === false) return;
      // Fall: gefiltertes Rauschen, Tonhoehe steigt im Fall.
      const len = Math.max(1, Math.floor(bellCtx.sampleRate * landAt));
      const buf = bellCtx.createBuffer(1, len, bellCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = bellCtx.createBufferSource(); noise.buffer = buf;
      const nf = bellCtx.createBiquadFilter(); nf.type = 'bandpass';
      nf.frequency.setValueAtTime(500, t0);
      nf.frequency.exponentialRampToValueAtTime(1800, t0 + landAt);
      nf.Q.value = 1.1;
      const ng = bellCtx.createGain();
      ng.gain.setValueAtTime(0.0001, t0);
      ng.gain.exponentialRampToValueAtTime(vol * 0.35, t0 + landAt * 0.8);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + landAt + 0.03);
      noise.connect(nf); nf.connect(ng); ng.connect(sfxOut());
      noise.start(t0); noise.stop(t0 + landAt + 0.05);
      // Landung: dumpfer Thud + Zahl-Ton (Start hoeher).
      const osc = bellCtx.createOscillator(), g = bellCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(go ? 784 : 523.25, t0 + landAt);
      osc.frequency.exponentialRampToValueAtTime(
        go ? 1046.5 : 587.33, t0 + landAt + 0.1);
      g.gain.setValueAtTime(0.0001, t0 + landAt);
      g.gain.exponentialRampToValueAtTime(vol, t0 + landAt + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001,
        t0 + landAt + (go ? 0.42 : 0.22));
      osc.connect(g); g.connect(sfxOut());
      osc.start(t0 + landAt); osc.stop(t0 + landAt + 0.45);
      const thud = bellCtx.createOscillator(), tg = bellCtx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(150, t0 + landAt);
      thud.frequency.exponentialRampToValueAtTime(62, t0 + landAt + 0.13);
      tg.gain.setValueAtTime(vol * 0.9, t0 + landAt);
      tg.gain.exponentialRampToValueAtTime(0.0001, t0 + landAt + 0.15);
      thud.connect(tg); tg.connect(sfxOut());
      thud.start(t0 + landAt); thud.stop(t0 + landAt + 0.17);
      // Jiggle: zwei leise, federnde Ticks.
      [0.1, 0.2].forEach((off, i) => {
        const tick = bellCtx.createOscillator();
        const kg = bellCtx.createGain();
        tick.type = 'sine'; tick.frequency.value = i ? 880 : 990;
        kg.gain.setValueAtTime(0.0001, t0 + landAt + off);
        kg.gain.exponentialRampToValueAtTime(
          vol * 0.18, t0 + landAt + off + 0.012);
        kg.gain.exponentialRampToValueAtTime(
          0.0001, t0 + landAt + off + 0.07);
        tick.connect(kg); kg.connect(sfxOut());
        tick.start(t0 + landAt + off);
        tick.stop(t0 + landAt + off + 0.09);
      });
    } catch {}
  }
  function playPointJingle() {
    // Punkt-Jingle (Leon): kurze aufsteigende Fanfare zum
    // Punkt, Sounds-Kategorie (sfxVolume), nicht zu laut.
    try {
      bellCtx = bellCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (bellCtx.state === 'suspended') bellCtx.resume();
      const t0 = bellCtx.currentTime;
      const vol = (state.soundVolume ?? 0.7) * 0.32;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = bellCtx.createOscillator(), g = bellCtx.createGain();
        osc.type = 'triangle'; osc.frequency.value = freq;
        const start = t0 + i * 0.11;
        g.gain.setValueAtTime(0.0001, start);
        g.gain.exponentialRampToValueAtTime(vol, start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);
        osc.connect(g); g.connect(sfxOut());
        osc.start(start); osc.stop(start + 0.36);
      });
    } catch {}
  }
  function playKillSmash() {
    // Richtiger Smash-Sound (Leon): fetter eigener Impact mit
    // Bass-Drop, Knall und Blitz-Donner, synthetisiert.
    try {
      bellCtx = bellCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (bellCtx.state === 'suspended') bellCtx.resume();
      const prm = killSoundParams(state.soundVolume ?? 0.7);
      const t0 = bellCtx.currentTime;
      const master = bellCtx.createGain();
      master.gain.setValueAtTime(prm.gain, t0);
      master.gain.exponentialRampToValueAtTime(0.001, t0 + prm.duration);
      // Kein eigener Compressor mehr: der Mixer-Limiter
      // (sfxOut) begrenzt den Kill-Smash mit allen anderen.
      master.connect(sfxOut());
      // Bass-Drop
      const bass = bellCtx.createOscillator(), bg = bellCtx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(prm.bassFrom, t0);
      bass.frequency.exponentialRampToValueAtTime(prm.bassTo, t0 + 0.42);
      bg.gain.setValueAtTime(0.95, t0);
      bg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);
      bass.connect(bg); bg.connect(master);
      bass.start(t0); bass.stop(t0 + 0.6);
      // Knall + Donner (Rauschen, Tiefpass faellt)
      const len = Math.floor(bellCtx.sampleRate * prm.duration);
      const buf = bellCtx.createBuffer(1, len, bellCtx.sampleRate);
      const data = buf.getChannelData(0);
      let brown = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        brown = (brown + 0.02 * white) / 1.02;
        data[i] = white * 0.55 + brown * 3.2;
      }
      const src = bellCtx.createBufferSource(); src.buffer = buf;
      const filter = bellCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(6500, t0);
      filter.frequency.exponentialRampToValueAtTime(180, t0 + 0.9);
      const ng = bellCtx.createGain();
      ng.gain.setValueAtTime(0.9, t0);
      ng.gain.exponentialRampToValueAtTime(0.28, t0 + 0.08);
      ng.gain.exponentialRampToValueAtTime(0.001, t0 + prm.duration);
      src.connect(filter); filter.connect(ng); ng.connect(master);
      src.start(t0); src.stop(t0 + prm.duration);
      // Blitz-Knistern oben drauf
      for (let i = 0; i < 5; i++) {
        const ct = t0 + 0.02 + i * 0.07 + Math.random() * 0.03;
        const crack = bellCtx.createBufferSource(); crack.buffer = buf;
        const cf = bellCtx.createBiquadFilter();
        cf.type = 'highpass'; cf.frequency.value = 2800;
        const cg = bellCtx.createGain();
        cg.gain.setValueAtTime(0.20, ct);
        cg.gain.exponentialRampToValueAtTime(0.001, ct + 0.05);
        crack.connect(cf); cf.connect(cg); cg.connect(master);
        crack.start(ct, Math.random() * 0.4); crack.stop(ct + 0.07);
      }
    } catch { /* Sound darf nie das Spiel blockieren */ }
  }
  let roundContinueFrames = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    lastFrameAt = performance.now();
    // Ein Fehler in Sim/Draw darf nie als Standbild haengen
    // bleiben: reparieren und naechster Frame laeuft weiter.
    // Reparatur gedrosselt, sonst setzte ein dauerhaft
    // werfender Frame das Canvas 60x/s zurueck (Flackern).
    try { frameBody(now); }
    catch (err) {
      drawErrorCount++;
      document.body.dataset.drawErrors = String(drawErrorCount);
      document.body.dataset.lastDrawError =
        ('frame: ' + String(err?.message || err)).slice(0, 160);
      if (performance.now() - lastRepairAt > 700)
        repairRender('frame-error');
      else { try { if (state) draw(); } catch {} }
    }
  }
  function frameBody(now) {
    if (!state) return;
    acc += Math.min(state?.mode==='online'?0.2:0.1, (now - last) / 1000); last = now;
    const dt = 1 / 120;
    if (paused || photoCam.active) acc = 0;
    if (state.mode === 'online' && onlineSync && !paused &&
        !photoCam.active) {
      // Lockstep: lokalen Input mit Delay einplanen + senden,
      // simulieren nur Frames mit beiden Inputs. Fehlt der
      // Gegner-Input, wartet das Bild ehrlich (kein Raten).
      const ls = onlineSync.lockstep;
      const realSteps = Math.floor(acc / dt);
      acc -= realSteps * dt;
      // online-203 Lag-Fix: Lokale Inputs nur in Echtzeit
      // einplanen (realSteps), die Sim darf danach zusaetzlich
      // aufholen. Vorher plante jeder Stall Inputs weiter in
      // die Zukunft und die Sim holte nie auf: Ein 600-ms-
      // Stall machte die Eingabe-Latenz dauerhaft 108->450 ms
      // (gemessen, Lockstep-Simulation). Jetzt: kurzer Freeze,
      // dann max. 4 Extra-Steps/rAF Fast-Forward bis der
      // Backlog wieder ~0 ist. Cap 72 statt 240
      // begrenzt die Latenz auch bei langem Aussetzer.
      for (let i = 0; i < realSteps; i++) {
        if (ls.backlog() >= 72) break;
        const localIn = readOnlineLocalInput();
        if (roundContinueFrames > 0) {
          localIn.jumpPressed = true; roundContinueFrames--;
        }
        const sent = ls.pushLocal(inputToWire(localIn));
        onlineSync.sendInput?.(sent.frame, sent.mask);
      }
      // Backlog normal ~realSteps (Push vor Take); Ziel ~2.
      const over = ls.backlog() - 4;
      const extra = over > 0
        ? Math.min(6, Math.ceil(over / 6)) : 0;
      let budget = realSteps + extra;
      while (budget-- > 0) {
        let taken = onlineSync.desynced ? null : ls.take();
        if (!taken && onlineSync.absentRemote) {
          // Mitspieler nur in der Lobby (Leon online-41): ohne
          // Pause allein weiterspielen, sein Character steht
          // als away still. Reconnect heilt per Snapshot.
          taken = ls.takeSolo?.() || null;
        }
        if (!taken) {
          if (!onlineSync.waiting) {
            onlineSync.waiting = true;
            onlineSync.waitingSince = now;
            onlineSync.onWaiting?.(true);
          }
          // Kein stiller Freeze (online-41): fehlt ein Frame
          // laenger, Resync beim Mitspieler anfordern.
          if (now - (onlineSync.waitingSince || now) > 1200 &&
              now - (onlineSync.lastStallAt || 0) > 1500) {
            onlineSync.lastStallAt = now;
            onlineSync.onStall?.(ls.frame());
          }
          acc = 0; // Echtzeit-Steps sind schon eingeplant
          break;
        }
        if (onlineSync.waiting) {
          const waitedMs = now - (onlineSync.waitingSince || now);
          onlineSync.waiting = false;
          onlineSync.waitingSince = 0;
          onlineSync.onWaiting?.(false);
          // Wackelige Verbindung: >=3 lange Warte-Episoden
          // (>=100 ms) in 15 s -> eigenen Puffer um 3 Frames
          // erhoehen (max 30). Nur eigene Inputs werden
          // spaeter eingeplant, der Gegner muss nichts
          // wissen (online-203).
          if (waitedMs >= 100) {
            const eps = (onlineSync.stallEpisodes ||= [])
              .filter(t => now - t < 15000);
            eps.push(now); onlineSync.stallEpisodes = eps;
            if (eps.length >= 3 && ls.delay < 30) {
              onlineSync.stallEpisodes = [];
              const raised = ls.setDelay(
                Math.min(30, ls.delay + 3));
              if (raised) onlineSync.onDelayIncrease?.(ls.delay);
            }
          }
        }
        const inputs = [null, null];
        inputs[onlineSync.localPlayer] = wireToInput(taken.local);
        inputs[1 - onlineSync.localPlayer] =
          wireToInput(taken.remote);
        step(state, inputs, dt);
        if (taken.frame % 60 === 59) {
          const sum = stateChecksum(state);
          onlineSync.localChecks.set(taken.frame, sum);
          onlineSync.sendChecksum?.(taken.frame, sum);
          onlineSync.compareChecksum(taken.frame);
        }
      }
    }
    while (acc >= dt && state.mode !== 'online') {
      const pads = connectedPads();
      const inputs = state.players.map((pl,i)=>{
        const human = readInput(i);
        if (i===0) {
          if (roundContinueFrames > 0) {
            human.jumpPressed = true; roundContinueFrames--;
          }
          return human;
        }
        if (state.mode==='cpu' ||
            (Array.isArray(state.botSlots) &&
             state.botSlots.includes(i)))
          return botInput(state,dt,i);
        const assign=deviceAssignFor(i,deviceAssign,state.mode,inputMode,
          pads.length);
        const hasDevice = assign.keyboardMouse || assign.touch ||
          (assign.padIndex>=0 && !!pads[assign.padIndex]);
        return hasDevice ? human : botInput(state,dt,i);
      });
      step(state, inputs, dt); acc -= dt;
    }
    if ((state.countdownBeep || 0) !== countdownSeen) {
      countdownSeen = state.countdownBeep || 0;
      playCountdownBeep(true); // Event auch bei Sound aus
    }
    if ((state.reconnectBeep || 0) !== reconnectSeen) {
      reconnectSeen = state.reconnectBeep || 0;
      // Counter-Sound nur fuer den Rueckkehrer selbst.
      if (state.reconnectPlayer === (state.localPlayer || 0) ||
          state.players[state.localPlayer || 0]?.reconnectT > 0)
        playCountdownBeep(false); // Reconnect startet keine Musik neu
    }
    if ((state.pointCount || 0) !== pointSeen) {
      pointSeen = state.pointCount || 0;
      if (state.soundOn !== false) playPointJingle();
    }
    if ((state.killCount || 0) !== killSeen) {
      killSeen = state.killCount || 0;
      if (state.soundOn !== false) playKillSmash();
    }
    if ((state.bellCount || 0) !== bellSeen) {
      bellSeen = state.bellCount || 0;
      // Glocke erst nach der Kill-Inszenierung (Sarg danach)
      if (state.killFx) bellQueued = true;
      else if (state.soundOn !== false) playBell();
    }
    if (bellQueued && !state.killFx && !paused) {
      bellQueued = false;
      if (state.soundOn !== false) playBell();
    }
    if ((state.spinWhooshCount || 0) !== whooshSeen) {
      whooshSeen = state.spinWhooshCount || 0;
      if (state.soundOn !== false)
        playSpinWhoosh(state.spinWhooshLevel || 0.5);
    }
    if ((state.planeHitCount || 0) !== planeSeen) {
      planeSeen = state.planeHitCount || 0;
      if (state.soundOn !== false)
        playPlaneHits(state.planeHitLevel || 1);
    }
    if ((state.clashCount || 0) !== clashSeen) {
      clashSeen = state.clashCount || 0;
      if (state.soundOn !== false) playClashBang();
    }
    if ((state.moveSoundCount || 0) !== moveSoundSeen) {
      moveSoundSeen = state.moveSoundCount || 0;
      const queued = state.moveSoundQueue?.length
        ? state.moveSoundQueue.splice(0) : [state.moveSoundKind];
      if (state.soundOn !== false) {
        // Plan: Dedup, Prioritaet=Lautstaerke, max 8 Stimmen,
        // 'charge' verworfen (eigener Charge-Fire-Sound, kein
        // falscher 400->600-Beep mehr).
        const plan = planSfxQueue(queued,
          { soundVolume: state.soundVolume ?? 0.7 });
        const mixer = ensureSfxMixer();
        mixer.playPlan(plan, (kind, gain) => {
          if (SFX_EXTRA_SPEC[kind]) mixer.playExtra(kind, gain);
          else playMoveSound(kind, gain);
        });
      }
    }
    if ((state.eatCount || 0) !== eatSeen) {
      eatSeen = state.eatCount || 0;
      if (state.soundOn !== false) playEatSprite();
    }
    if ((state.vomitCount || 0) !== vomitSeen) {
      vomitSeen = state.vomitCount || 0;
      if (state.soundOn !== false) playVomitSprite();
    }
    if ((state.kissCount || 0) !== kissSeen) {
      kissSeen = state.kissCount || 0;
      if (state.soundOn !== false) playKiss();
    }
    if ((state.blockCrackCount || 0) !== blockCrackSeen) {
      blockCrackSeen = state.blockCrackCount || 0;
      if (state.soundOn !== false)
        playBlockBreak(state.blockCrackKind, false, true);
    }
    if ((state.blockBreakCount || 0) !== blockBreakSeen) {
      blockBreakSeen = state.blockBreakCount || 0;
      if (state.soundOn !== false)
        playBlockBreak(state.blockBreakKind, state.blockBreakDeathCover);
    }
    if ((state.blockHitCount || 0) !== blockHitSeen) {
      blockHitSeen = state.blockHitCount || 0;
      if (state.soundOn !== false)
        playBlockBreak(state.blockHitKind, false, 'hit');
    }
    if ((state.blockRespawnCount || 0) !== blockRespawnSeen) {
      blockRespawnSeen = state.blockRespawnCount || 0;
      if (state.soundOn !== false)
        playBlockBreak(state.blockRespawnKind, false, 'respawn');
    }
    if ((state.thudCount || 0) !== thudSeen) {
      thudSeen = state.thudCount || 0;
      if (state.soundOn !== false) playThud(state.thudLevel || 0.3);
    }
    if ((state.limbSwooshCount || 0) !== limbSeen) {
      limbSeen = state.limbSwooshCount || 0;
      if (state.soundOn !== false)
        playLimbSwoosh(state.limbSwooshLevel || 0.5);
    }
    if ((state.chargeFireCount || 0) !== chargeFireSeen) {
      chargeFireSeen = state.chargeFireCount || 0;
      if (state.soundOn !== false)
        playChargeFire(state.chargeFireLevel || 0);
    }
    // Lade-Knistern solange jemand laedt (Intervall sinkt mit
    // Ladung), Voll-Umschlag einmalig deutlich hoerbar.
    const chargingP = state.players?.find(pl => pl.charging);
    if (chargingP && state.soundOn !== false && !paused) {
      const ratio = chargeRatio(chargingP.chargeT);
      const nowMs = performance.now();
      if (ratio >= 1 && !chargeWasFull) {
        chargeWasFull = true; playChargeCrackle(1, true);
        chargeCrackleAt = nowMs + 260;
      } else if (nowMs >= chargeCrackleAt) {
        playChargeCrackle(ratio, false);
        chargeCrackleAt = nowMs + 240 - ratio * 130;
      }
    } else chargeWasFull = false;
    draw();
  }
  requestAnimationFrame(frame);
  window.__snrMarkBooted?.();

  function start(mode, names, options = {}) {
    if (mode !== 'online') onlineSync = null;
    resizeCanvasToStage(); // korrekte Groesse/FOV ab Frame 1
    document.body.classList.add('playing');
    document.body.dataset.mode=mode;
    state = makeState(['cpu','2p','3p','4p','online'].includes(mode)?mode:'cpu', options);
    // Beim Spielstart zaehlt der Connect-Zustand (Leon): Ist der
    // zugeordnete Controller verbunden, keine Touch-Knoepfe, auch
    // wenn das Menue gerade per Touch bedient wurde.
    syncConnectedControllers({ force: true });
    // Jeder spielt seinen eigenen gewaehlten Character (Leon)
    if (Array.isArray(names)) names.forEach((name,i)=>{
      if (name && state.players[i]) state.players[i].name = name; });
    if (Array.isArray(options.characters))
      options.characters.forEach((id,i)=>{
        if (CHAR_ART[id] && state.players[i]) state.players[i].charId = id; });
    // Atlas/BG der gewaehlten Map + Charaktere vorladen
    // (Auswahl hat es meist schon getan, hier das Netz fuer
    // Online/Random/Rematch mit den echten Match-Daten).
    try { preloadMatchAssets({ deco: state.map?.theme?.deco,
      characters: [...state.players.map(pl => pl.charId),
        ...(state.enemies || []).map(e => e.charId)] }); } catch {}
    syncSoundSeen(); // vor Countdown: dessen Beep spielt
    if (options.countdown !== false) startCountdown(state);
    clearInputs();
    prev = [{},{},{},{}]; paused = false; resultShown = false;
    photoCam.active = false; camX = null; camXs = [null,null,null,null]; camY = 0; camYs = [0,0,0,0];
    last = performance.now();
  }
  // Hooks fuer die 1.0-Menues (src/menus.js)
  window.__snr2 = {
    start,
    // Online-Match (online-2): Lockstep, lokaler Spieler 0=Host
    // 1=Gast, eigene Kamera/HUD Vollbild, CPU aus.
    startOnline: (cfg = {}) => {
      const localPlayer = cfg.localPlayer ? 1 : 0;
      onlineSync = {
        localPlayer,
        lockstep: createLockstep({ delay: cfg.delay }),
        sendInput: cfg.sendInput, sendChecksum: cfg.sendChecksum,
        onWaiting: cfg.onWaiting, onDesync: cfg.onDesync,
        onDelayIncrease: cfg.onDelayIncrease,
        onStall: cfg.onStall, waitingSince: 0, lastStallAt: 0,
        waiting: false, desynced: false, epoch: 0,
        mismatchStreak: 0,
        localChecks: new Map(), remoteChecks: new Map(),
        compareChecksum(frame) {
          const l = this.localChecks.get(frame);
          const r = this.remoteChecks.get(frame);
          if (l === undefined || r === undefined) return true;
          this.localChecks.delete(frame);
          this.remoteChecks.delete(frame);
          if (l === r) { this.mismatchStreak = 0; return true; }
          // Ein einzelner Mismatch kann Float-Rauschen sein;
          // erst 2 in Folge = echte Divergenz -> Snapshot-
          // Resync statt Match-Stopp (Leon-Test 3NQY7A).
          this.mismatchStreak++;
          if (this.mismatchStreak >= 2 && !this.desynced) {
            this.desynced = true;
            this.onDesync?.(frame);
          }
          return false;
        },
      };
      start('online', cfg.names, { ...(cfg.options || {}),
        localPlayer, enemyCount: cfg.options?.enemyCount ?? 0,
        enemyLevel: cfg.options?.enemyLevel,
        portalPairCount: cfg.options?.portalPairCount });
      return onlineSync;
    },
    onlineRemoteInput: (frame, mask) =>
      onlineSync?.lockstep.pushRemote(frame, mask),
    // Snapshot-Resync: Host-Zustand uebernehmen, Lockstep mit
    // neuer Epoche ab Frame 0 weiter, Match laeuft weiter.
    onlineSnapshot: () => {
      if (!state || !onlineSync) return null;
      const snap = JSON.parse(JSON.stringify(state));
      // Maps (zerbrochene Bloecke inkl. Loch-Abdeckungen,
      // Item-Boxen) als Eintraege mitgeben, sonst gehen sie
      // im JSON verloren und der Gast sieht falsche Bloecke.
      for (const key of ['usedItems','brokenBlocks','blockBumps','blockHits'])
        snap[key] = state[key] instanceof Map
          ? Object.fromEntries(state[key]) : {};
      delete snap.map; // Map hat der Gast schon identisch
      return { state: snap, frame: onlineSync.lockstep.frame() };
    },
    applyOnlineSnapshot: (snap, epoch) => {
      if (!snap?.state || !onlineSync || !state) return false;
      const keep = {
        localPlayer: state.localPlayer,
        soundOn: state.soundOn, soundVolume: state.soundVolume,
        voiceVolume: state.voiceVolume };
      state = JSON.parse(JSON.stringify(snap.state));
      Object.assign(state, keep);
      // Random Map: Snapshot-Map ist die aktuelle Runden-Map.
      state.map = setActiveMap(state.mapId || 'arena');
      // Maps aus JSON wiederbeleben (Block-Bump/Item-Boxen)
      for (const key of ['usedItems','brokenBlocks','blockBumps','blockHits'])
        if (!(state[key] instanceof Map))
          state[key] = new Map(Object.entries(state[key] || {}));
      if (!Array.isArray(state.itemFlights)) state.itemFlights = [];
      state.moveSoundQueue = []; syncSoundSeen();
      onlineSync.lockstep = createLockstep(
        { delay: onlineSync.lockstep.delay });
      onlineSync.localChecks.clear();
      onlineSync.remoteChecks.clear();
      onlineSync.mismatchStreak = 0;
      onlineSync.desynced = false;
      onlineSync.waiting = false;
      onlineSync.absentRemote = false;
      onlineSync.epoch = epoch | 0;
      clearInputs();
      return true;
    },
    resetOnlineEpoch: (epoch) => {
      if (!onlineSync) return false;
      onlineSync.lockstep = createLockstep(
        { delay: onlineSync.lockstep.delay });
      onlineSync.localChecks.clear();
      onlineSync.remoteChecks.clear();
      onlineSync.mismatchStreak = 0;
      onlineSync.desynced = false;
      onlineSync.waiting = false;
      onlineSync.epoch = epoch | 0;
      clearInputs();
      return true;
    },
    onlineRemoteChecksum: (frame, sum) => {
      if (!onlineSync) return;
      onlineSync.remoteChecks.set(frame, sum >>> 0);
      onlineSync.compareChecksum(frame);
    },
    roundContinue: () => { roundContinueFrames = 30; },
    stopOnline: () => { onlineSync = null; },
    repairRender, renderRepairs: () => renderRepairs,
    // Nur-in-Lobby / Reconnect (Leon online-41)
    startReconnectCounter: (idx) =>
      state ? startReconnectCounter(state, idx) : false,
    // Code-Nachjoiner uebernimmt freien Platz (online-41):
    // Name/Character neu, Score/Prozent/Position des Platzes
    // bleiben erhalten.
    setOnlinePlayerIdentity: (idx, name, charId) => {
      if (!state?.players?.[idx]) return false;
      if (Array.isArray(state.names))
        state.names[idx] = String(name || 'Mitspieler').slice(0, 24);
      if (CHAR_ART[charId]) state.players[idx].charId = charId;
      return true;
    },
    setOnlineAbsentRemote: (absent) => {
      if (onlineSync) onlineSync.absentRemote = !!absent;
      if (state) setPlayerAway(state, 1 - (state.localPlayer || 0),
        !!absent);
      return !!onlineSync;
    },
    onlineAwaySnapshot: () => {
      // Snapshot fuer den in der Lobby Wartenden, wenn auch
      // der Letzte im Spiel in die Lobby geht.
      if (!state) return null;
      const snap = JSON.parse(JSON.stringify(state));
      for (const key of ['usedItems','brokenBlocks','blockBumps','blockHits'])
        snap[key] = state[key] instanceof Map
          ? Object.fromEntries(state[key]) : {};
      delete snap.map;
      return { state: snap };
    },
    get onlineSync() { return onlineSync; },
    state: () => state,
    giveDose: (i = 0) => state && giveDose(state, state.players[i]),
    pause: () => { paused = true; clearInputs(); },
    resume: () => {
      clearInputs();
      // Knoepfe, die im Pause-Menue noch gehalten werden (A =
      // weiter, Y = Sprint, X = Angriff), nicht als frisch
      // gedrueckt feuern: physischen Zustand als prev uebernehmen.
      prev = [0,1,2,3].map(i=>readRaw(i));
      touch.sprintPulse = false;
      paused = false; last = performance.now();
    },
    suppressPadJump: () => { suppressPadJump = [true,true,true,true]; },
    setGraphics: (g) => {
      const byOrientation = normalizeFovByOrientation(
        g.zoomByOrientation || graphics.zoomByOrientation,
        g.zoom ?? graphics.zoom);
      graphics = { ...graphics, ...g, zoomByOrientation: byOrientation,
        hudByPlayer: normalizeHudByPlayer(g.hudByPlayer||graphics.hudByPlayer),
        zoom: byOrientation[graphics.orientation] };
      updateTouchDeviceVisibility();
    },
    // Match-Einstellungen auch ingame (Pause) sofort anwenden:
    // Sprites/Runden/Leben/Bot/Roulette/Custom/Items direkt,
    // Gegner-/Muenzen-Anzahl wird neu aufgebaut.
    applyMatchSettings: (sel = {}) => {
      if (!state) return;
      const next = makeState(state.mode, { map:state.mapName, customMap:state.map?.custom?state.map:null, floorOff:sel.floorOff ?? state.floorOff,
        randomMap:false, seed:state.seed,
        spritesToWin:sel.starsToWin, roundsToWin:sel.roundsToWin,
        lives:sel.lives, botLevel:sel.botLevel,
        coinCount:sel.coinCount, enemyCount:sel.enemyCount,
        enemyLevel:sel.enemyLevel, portalPairCount:sel.portalPairCount,
        rouletteRate:sel.rouletteRate, customMoves:sel.customMoves,
        itemRules:sel.itemRules, startPercent:sel.startPercent,
        characters:state.players.map(pl=>pl.charId) });
      const rebuildPortals =
        next.portalPairCount !== state.portalPairCount;
      const rebuildEnemies = next.enemyCount !== state.enemyCount ||
        next.enemyLevel !== state.enemyLevel || rebuildPortals;
      const rebuildCoins = next.settings.coinCount !== state.settings?.coinCount;
      state.soundOn = sel.sound !== false;
      state.soundVolume = Math.max(0, Math.min(1,
        (sel.sfxVolume ?? 70) / 100));
      state.voiceVolume = Math.max(0, Math.min(1,
        (sel.voiceVolume ?? 100) / 100));
      Object.assign(state, { spritesToWin:next.spritesToWin,
        roundsToWin:next.roundsToWin, livesSetting:next.livesSetting,
        botLevel:next.botLevel, botLevels:next.botLevels, rouletteRate:next.rouletteRate,
        customMoves:next.customMoves, mapPreviewMode:next.mapPreviewMode,
        itemRules:next.itemRules, settings:next.settings,
        startPercent:next.startPercent,
        enemyCount:next.enemyCount, enemyLevel:next.enemyLevel,
        portalPairCount:next.portalPairCount });
      for (const pl of state.players) pl.lives = next.livesSetting;
      if (rebuildEnemies) state.enemies = next.enemies;
      if (rebuildPortals) {
        state.portals = next.portals; state.portalFx = [];
        state.deathHoles = next.deathHoles;
        for (const pl of state.players) {
          pl.portalSuck = null; pl.portalInside = ''; pl.portalCd = 0;
        }
      }
      if (rebuildCoins) state.coins = next.coins;
      state.message = `Einstellungen: ${state.spritesToWin} Sprites · ${state.roundsToWin} Rundensiege · ${state.livesSetting>=100?'∞':state.livesSetting} Leben · ${state.enemyCount} Gegner · ${next.settings.coinCount} Münzen · ${next.portalPairCount} Portalpaare`;
    },
    setHudConfig: (hudByPlayer) => {
      graphics.hudByPlayer = normalizeHudByPlayer(hudByPlayer);
    },
    setInputMode: (mode) => {
      const next = mode === 'controller' ? 'controller' : 'keyboard-controller';
      // BUGFIX (Leon 2026-12-29): Menues synchronisieren den Modus
      // bei jedem Laden; das darf eine gespeicherte Zuordnung
      // (z. B. P1=Touch) nicht auf Standard zuruecksetzen. Nur
      // ein echter Wechsel setzt die Zuordnung neu.
      const changed = next !== inputMode;
      inputMode = next;
      try { localStorage.setItem('snr2-inputMode', JSON.stringify(inputMode)); } catch {}
      if (changed) deviceAssign = defaultDeviceAssign(inputMode);
      saveDeviceAssign();
      syncConnectedControllers({ force: true });
      clearInputs();
    },
    getInputMode: () => inputMode,
    setDeviceAssign: (list) => {
      deviceAssign = normalizeDeviceAssign(list, inputMode);
      saveDeviceAssign();
      syncConnectedControllers({ force: true });
      clearInputs();
    },
    getDeviceAssign: () => [...deviceAssign],
    get activeDevices() { return [...activeDevices]; },
    get graphics() { return graphics; },
    get camX() { return camX; },
    get camXs() { return camXs; },
    get camY() { return camY; },
    get camYs() { return camYs; },
    get viewports() { return splitScreenViewports(canvas.width, canvas.height, state.mode, state.players.length, state.localPlayer||0); },
    get state() { return state; },
    get paused() { return paused; },
    photoCam,
    setPhoto: (on) => {
      photoCam.active = !!on;
      document.body.classList.toggle('game-photo', !!on);
      clearInputs(); // Richtung/Sprint nicht in den Foto-Modus locken
      prev = [0,1,2,3].map(i=>readRaw(i));
      if (on && state) {
        const pl = state.players[0];
        photoCam.x = nearestLoopX(pl.x + pl.w/2, (camX ?? pl.x) + canvas.width/2);
        photoCam.y = pl.y + pl.h/2;
        photoCam.zoom = 1; photoCam.yaw = 0; photoCam.pitch = 0; photoCam.roll = 0;
      }
    },
    drawDummyAt: (c2, x, y, scale, color, name, pose, charId, playerId) => {
      const fake = { ...makePlayer(playerId || 0,0), x:0, y:0, color, name,
        charId: charId || 'astronaut', pose,
        grounded: pose!=='jump', vx: pose==='run'?300:0,
        attackT: pose==='quick'||pose==='heavy' ? FIGHT.attackTime*0.55 : 0,
        face: 1, invuln: 0 };
      // Power-Suit auf Ziel-Canvas (gleiche Anatomie/Armmasse)
      const oldState = state; state = { ...state, t: performance.now()/1000 };
      c2.save(); c2.translate(x, y); c2.scale(scale, scale);
      // drawDummy nutzt ctx/canvas der Closure: temporaer umleiten
      drawDummyOn(c2, fake);
      c2.restore(); state = oldState;
    },
  };
  function drawDummyOn(c2, fake) {
    // Gleiche futuristische Figur wie im Spiel (art.js),
    // Pose idle/run/quick/heavy/jump fuer Foto + Winner.
    const pose = fake.pose || 'idle';
    const cx = fake.w / 2;
    const run = pose === 'run';
    const ext = fake.attackT > 0 ? 1 : 0;
    drawCharacterBody(c2, {
      design: charArt(fake.charId, fake.id || 0), f: 1, cx, y: 0, drop: 0,
      hip: { x: cx, y: DUMMY.hipY },
      shoulder: { x: cx + 6, y: DUMMY.shoulderY },
      backShoulder: { x: cx - 10, y: DUMMY.shoulderY + 2 },
      legs: run
        ? [{ side:-1, knee:{x:cx-16,y:74}, foot:{x:cx-26,y:92} },
           { side:1, knee:{x:cx+16,y:70}, foot:{x:cx+24,y:84} }]
        : pose === 'jump'
        ? [{ side:-1, knee:{x:cx-12,y:72}, foot:{x:cx-16,y:90} },
           { side:1, knee:{x:cx+14,y:68}, foot:{x:cx+20,y:82} }]
        : [{ side:-1, knee:{x:cx-6,y:76}, foot:{x:cx-9,y:93} },
           { side:1, knee:{x:cx+8,y:76}, foot:{x:cx+13,y:93} }],
      backArm: pose === 'win'
        ? { elbow:{x:cx-24,y:34}, hand:{x:cx-30,y:12} }
        : { elbow:{x:cx-22,y:52}, hand:{x:cx-26,y:72} },
      cannon: pose === 'win'
        ? { elbow:{x:cx+24,y:34}, hand:{x:cx+32,y:10} }
        : ext
        ? { elbow:{x:cx+6+DUMMY.upperArm,y:DUMMY.shoulderY},
            hand:{x:cx+6+ARM_LENGTH,y:DUMMY.shoulderY} }
        : { elbow:{x:cx+18,y:50}, hand:{x:cx+30,y:68} },
      headTilt: 0, t: performance.now() / 1000, feetY: 96,
      animState: pose === 'win' ? 'victory' : pose === 'quick' || pose === 'heavy' ? 'ftilt' : pose === 'run' ? 'run' : pose === 'jump' ? 'jump' : 'idle', animProgress: ext ? 0.45 : undefined,
      handPose: pose === 'win'
        ? { action:'wave', phase:0.5, t:performance.now() / 1000, wristBend:0.25 }
        : ext ? { action:'strike', phase:1, t:0, wristBend:0.10 }
        : run ? { action:'run', phase:0.5, t:performance.now() / 1000 }
        : { action:'idle', phase:0, t:performance.now() / 1000 },
    });
  }
  addEventListener('keydown', e => {
    // Pause nur bei frischem Druck: gehaltene Taste (repeat)
    // pausiert nicht, und der Enter-Druck, der Start Game
    // ausgeloest hat, schlaegt nicht als Pause durch (Leon).
    if (e.repeat) return;
    if (window.__snrConsumedPauseKey===e.code+'@'+e.timeStamp) return;
    // Pause-Belegung Spieler 1 (Standard P) + Esc immer
    if ((e.code==='Escape'||
         (customBindings.key[0]?.Pause||[]).includes(e.code)) &&
        state && !paused) window.__snrMenus?.pause?.();
  });
}
