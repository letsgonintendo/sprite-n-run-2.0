// Licht/Schatten/Truhe (Leon 2026-12-29 15:37): Sonnenstand
// je Map, Schattenwurf auf Ebene darunter, echte Strahlen,
// Schatztruhe mit 2 Muenzen nacheinander oder Dose.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, UNIT, CHEST_SPEC, chestOpen01,
  collectSprite,
  itemBoxKind, lightState, shadowBandPose, shadowSlopeForCaster,
  contactShadowPose,
  chestLidAngle, chestLidPose, LIGHT_BY_KIND, MAPS } from '../src/basic.js';
const basic = fs.readFileSync(new URL('../src/basic.js', import.meta.url), 'utf8');
const art = fs.readFileSync(new URL('../src/art.js', import.meta.url), 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// Jede Map hat einen Sonnen-/Mondstand
for (const map of MAPS) {
  const l = lightState(map, { w: 960, h: 540 }, 0, 0, 0);
  ok(Number.isFinite(l.slope) && l.intensity > 0,
    'Licht fuer ' + map.name);
  ok(Math.abs(l.slope) < 1.6, 'Schattenwinkel plausibel ' + map.name);
}
ok(Object.keys(LIGHT_BY_KIND).length >= 16, 'Licht je Kategorie');
// Sonnenstand wandert mit der Zeit
{
  const map = MAPS[0];
  const a = lightState(map, { w: 960, h: 540 }, 0, 0, 0).slope;
  const b = lightState(map, { w: 960, h: 540 }, 0, 0, 377).slope;
  ok(Math.abs(a - b) > 0.05, 'Sonnenstand wandert');
}
// Schattenwurf: Versatz = Fallhoehe * Slope, Penumbra waechst
{
  const light = { slope: 0.8, intensity: 1 };
  const near = shadowBandPose(100, 200, 96, 248, light);
  const far = shadowBandPose(100, 200, 96, 440, light);
  ok(Math.abs(near.offset - 0.8 * 48) < 0.01, 'Versatz nah');
  ok(Math.abs(far.offset - 0.8 * 240) < 0.01, 'Versatz fern');
  ok(far.penumbra > near.penumbra, 'Penumbra waechst mit Hoehe');
  ok(far.alpha < near.alpha, 'ferner Schatten blasser');
  const left = shadowBandPose(100, 200, 96, 440,
    { slope: -0.8, intensity: 1 });
  ok(left.offset < 0, 'Mond von rechts: Schatten nach links');
}
// Kontaktschatten Character
{
  const light = { slope: 0.7, intensity: 1 };
  const ground = contactShadowPose(200, 400, 400, light, 44);
  const air = contactShadowPose(200, 280, 400, light, 44);
  ok(ground.x === 200 && ground.alpha > air.alpha,
    'Kontakt dunkel am Boden');
  ok(air.x > 200 && air.rx > ground.rx,
    'Luft: versetzt, groesser, blasser');
}
// Strahlen + Atmosphaere verdrahtet
for (const marker of ['drawLightRays', 'drawAtmosphere',
  'drawCastShadowBand', 'drawContactShadow',
  'volumetrische', 'God Rays'])
  ok(art.includes(marker) || basic.includes(marker),
    'Licht-Marker: ' + marker);
// Leon 20:36: kein fester Schatten/AO direkt unter
// Plattformen/Bloecken, Wurf nach Sonne/Mond-Relativlage
// nur auf echte Empfaengerflaechen geclippt.
ok(!basic.includes('drawAmbientOcclusion(ctx, x, bottomY'),
  'keine AO-Kante unter Plattform/Block');
for (const fake of ['Schatten nur unter wirklich schwebenden',
    'Kontaktschatten unter der schwebenden Plattform',
    'Schattenwurf unter schwebendem Block',
    'ellipse(x + w / 2 + 7, y + h + 15',
    'ellipse(s.x + s.w / 2 + 8, y + h + 13'])
  ok(!art.includes(fake), 'kein Unter-Schatten: ' + fake);
ok(basic.includes('castSegment') &&
   basic.includes('Empfaengerflaechen') &&
   basic.includes('clipX: cx0 - camX'),
  'Wurf nur geclippt auf Empfaengerflaeche');
{
  // Sonne/Mond links von Plattform -> Schatten nach rechts;
  // rechts davon -> nach links; weiter seitlich = laenger.
  const light = { slope: 0.8, elev: 40, intensity: 1,
    bx: 200, by: 80, viewW: 960, viewH: 540 };
  ok(shadowSlopeForCaster(light, 700, 300) > 0.5,
    'Koerper links: Schatten nach rechts');
  ok(shadowSlopeForCaster(light, 60, 300) < -0.2,
    'Koerper rechts: Schatten nach links');
  ok(Math.abs(shadowSlopeForCaster(light, 900, 300)) >
     Math.abs(shadowSlopeForCaster(light, 420, 300)),
    'weiter seitlich: laengerer Wurf');
  const pose = shadowBandPose(600, 200, 96, 440, light,
    { screenX: 648, screenY: 200, clipX: 900, clipW: 48 });
  ok(pose.offset > 0 && pose.x >= 900 && pose.x + pose.w <= 948,
    'Pose auf Empfaengerflaeche geclippt');
  const noSurface = shadowBandPose(600, 200, 96, 440, light,
    { screenX: 648, clipX: 0, clipW: 10 });
  ok(noSurface.w === 0, 'keine Flaeche: kein Schatten in Luft');
}
// Truhe: Deckel klappt NACH HINTEN auf, nicht zur Seite
// (Leon 16:40): Scharnier hinten, volle Breite, kein
// seitlicher Versatz, Oberkante lehnt dahinter.
{
  const closed = chestLidPose(0), open = chestLidPose(1);
  ok(closed.hinge === 'back' && open.hinge === 'back',
    'Scharnier an der Rueckkante');
  ok(chestLidAngle(0) === 0 && chestLidAngle(1) > 1.8,
    'Deckel klappt ganz nach hinten auf');
  ok(open.widthScale === 1 && open.sideShift === 0 &&
     open.backShift === 1, 'volle Breite, kein Seiten-Klapp');
  ok(CHEST_SPEC.stayOpen && CHEST_SPEC.lidHinge === 'back',
    'Spec: bleibt offen, Scharnier hinten');
  ok(!art.includes('linke Scharnier') &&
     art.includes('NACH HINTEN'), 'kein Seiten-Scharnier im Code');
}
ok(CHEST_SPEC.coinCount === 2, 'nur noch 2 Muenzen');
{
  const s = makeState('2p', { enemyCount: 0 });
  s.chestFx = [{ tx: 7, ty: 6, t: CHEST_SPEC.openSeconds * 0.3 }];
  const mid = chestOpen01(s, 7, 6);
  s.chestFx[0].t = CHEST_SPEC.openSeconds;
  ok(mid > 0 && mid < 1 && chestOpen01(s, 7, 6) === 1,
    'Truhe oeffnet nach hinten');
  ok(chestOpen01(s, 1, 1) === 0, 'andere Truhe zu');
  // Bleibt offen: weit ueber die Oeffnung hinaus, kein Zufallen
  s.chestFx[0].t = CHEST_SPEC.openSeconds + 3600;
  ok(chestOpen01(s, 7, 6) === 1, 'Truhe bleibt offen (kein Zufallen)');
  ok(!('reloadSeconds' in CHEST_SPEC), 'kein Truhen-Reload');
  // Fallback: verbrauchte Truhe ohne FX (Snapshot) ist offen
  const s2 = makeState('2p', { enemyCount: 0 });
  s2.usedItems.set('7,6', 5);
  ok(chestOpen01(s2, 7, 6) === 1, 'verbrauchte Truhe offen (Fallback)');
}
// Truhe ausloesen: Dose oder 2 Muenzen nacheinander
function trigger(kindWanted) {
  const s = makeState('2p', { enemyCount: 0 }), p = s.players[0];
  s.t = 0;
  while (itemBoxKind(s, 7, 6) !== kindWanted) s.t += 0.5;
  p.x = 7 * UNIT + 6; p.y = 7 * UNIT + 4;
  p.vy = -700; p.vx = 0; p.grounded = false;
  for (let i = 0; i < 40 && !s.itemFlights.length; i++)
    step(s, [{}, {}], 1 / 120);
  return { s, p };
}
{
  const { s, p } = trigger('coin');
  ok(s.chestFx.length === 1, 'Truhe oeffnet sich sichtbar');
  ok(s.itemFlights.length === 2, '2 Muenzen-Fluege');
  ok(s.itemFlights[1].delay - s.itemFlights[0].delay >= 0.4,
    'nacheinander, nicht gleichzeitig');
  let sawOne = false;
  for (let i = 0; i < 300 && p.coins < 2; i++) {
    step(s, [{}, {}], 1 / 120);
    if (p.coins === 1) sawOne = true;
  }
  ok(sawOne && p.coins === 2, 'erst 1, dann 2 Muenzen weggesteckt');
  ok(s.moveSoundQueue.includes('chestopen') &&
     s.moveSoundQueue.includes('pocket'), 'Truhen-/Wegsteck-Sound');
  // Kein Reload: Die Truhe bleibt offen und leer stehen,
  // auch lange danach - kein Zufallen, kein neues Loot.
  for (let i = 0; i < 120 * 30; i++) {
    step(s, [{}, {}], 1 / 120);
    if (chestOpen01(s, 7, 6) !== 1) break;
  }
  ok(chestOpen01(s, 7, 6) === 1 && s.chestFx.length === 1,
    'bleibt offen und leer (kein Reload)');
  ok(s.usedItems.has('7,6'), 'weiter verbraucht bis Sprite-Reset');
  const coinsBefore = p.coins;
  p.x = 7 * UNIT + 6; p.y = 7 * UNIT + 4;
  p.vy = -700; p.vx = 0; p.grounded = false;
  for (let i = 0; i < 60; i++) step(s, [{}, {}], 1 / 120);
  ok(chestOpen01(s, 7, 6) === 1 && p.coins === coinsBefore &&
     s.itemFlights.length === 0,
    'offene leere Truhe gibt kein zweites Loot');
  // Erst eine neue Sprite setzt die Map zurueck: Truhe geht
  // zu, Loot ist zurueck, wieder oeffenbar. Gedroppt nicht.
  collectSprite(s, p, 'dropped');
  ok(s.usedItems.has('7,6') && chestOpen01(s, 7, 6) === 1,
    'gedroppte Sprite schliesst die Truhe nicht');
  collectSprite(s, p, 'new');
  ok(!s.usedItems.has('7,6') && s.chestFx.length === 0 &&
     chestOpen01(s, 7, 6) === 0,
    'Sprite-Reset: Truhe zu, Loot zurueck');
  p.x = 7 * UNIT + 6; p.y = 7 * UNIT + 4;
  p.vy = -700; p.vx = 0; p.grounded = false;
  for (let i = 0; i < 40 && !s.itemFlights.length; i++)
    step(s, [{}, {}], 1 / 120);
  ok(s.itemFlights.length >= 1 && s.usedItems.has('7,6'),
    'nach Sprite-Reset wieder Loot aus der Truhe');
}
{
  const { s, p } = trigger('dose');
  ok(s.itemFlights.length === 1 &&
     s.itemFlights[0].kind === 'dose', 'eine Dose aus der Truhe');
  for (let i = 0; i < 240 && p.cans === 0; i++)
    step(s, [{}, {}], 1 / 120);
  ok(p.cans === 1 && p.drinkT > 0, 'Dose wie immer getrunken');
}
ok(art.includes('drawChest') && art.includes('Holzplanken'),
  'photorealistische Truhe gezeichnet');
ok(!basic.includes('+3 Münzen'), 'keine +3 Muenzen mehr');
console.log('light-shadow-chest:', n, 'ok');
