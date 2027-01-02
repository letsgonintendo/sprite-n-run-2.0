// Schild bleibt nach Treffer oben + Greifen durchs Schild (Leon)
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, hurt, FIGHT, botInput, tryGrab, GRAB_VARIANTS, GRAB_SPEC, grabReach, attackHitboxes, loopDelta } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,
  special:false,specialPressed:false,attack:false,attackPressed:false,
  shield:false,shieldPressed:false,grab:false,grabPressed:false,sprintPressed:false };
const shield = { ...idle, shield:true, shieldPressed:true };
const holdShield = { ...idle, shield:true };
const grab = { ...idle, grab:true, grabPressed:true };
const DT = 1/120; let n = 0; const ok = (c,m) => { assert(c,m); n++; };
const ground = s => { for (let i=0;i<40;i++) step(s,[idle,idle],DT); };
const run = (s,i0,k,i1=idle) => { for (let i=0;i<k;i++) step(s,[i0,i1],DT); };

// Schild hoert nach Treffer NICHT auf: kleiner, bleibt oben beim Halten
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 500; foe.x = 300; foe.face = 1;
  step(s,[shield,idle],DT); run(s,holdShield,30);
  const hp0 = p.shieldHp;
  ok(hurt(s, foe, p, 1, { x:360, y:-260 }) === 'blocked', 'Treffer geblockt');
  ok(p.shieldHp < hp0 - 5, 'Schild wird kleiner nach Treffer');
  run(s,holdShield,20); // Shield-Stun laeuft noch / gerade vorbei
  ok(p.shielding, 'Schild bleibt nach Treffer oben solange gehalten');
  const hp1 = p.shieldHp;
  ok(hurt(s, foe, p, 1, { x:360, y:-260 }) === 'blocked' && p.shieldHp < hp1,
     'Zweiter Treffer auch geblockt, Schild noch kleiner');
  run(s,holdShield,10);
  ok(p.shielding && p.percent === 150, 'Weiter Schild, kein Prozent-Schaden');
  // Langsam kleiner beim Halten
  const hp2 = p.shieldHp; run(s,holdShield,120);
  ok(p.shieldHp < hp2 - 4 && p.shieldHp > hp2 - 9,
     'Langsam kleiner beim Halten ' + (hp2-p.shieldHp).toFixed(1) + '/s');
}
// Schildbruch: kurz ausgeknockt, gratis Hit, danach nicht mehr
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 500; foe.x = 300;
  step(s,[shield,idle],DT); run(s,holdShield,30);
  p.shieldHp = 8;
  hurt(s, foe, p, 1, { shieldDamage:24 });
  ok(p.shieldBreakT > 1.5 && !p.shielding, 'Komplett kaputt = ausgeknockt');
  run(s,{...idle,right:true,jump:true,jumpPressed:true},10);
  ok(p.grounded && p.shieldBreakT > 0, 'Ausgeknockt: keine Aktion');
  ok(hurt(s, foe, p, 1, {}) === true && p.percent === 142,
     'Gratis Hit landet');
  ok(p.shieldBreakT === 0 && p.shieldHp >= 55,
     'Nach gratis Hit nicht mehr ausgeknockt, Schild teilweise zurueck');
}
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 300; s.players[1].x = 900; p.shieldHp = 1;
  step(s,[shield,idle],DT); run(s,holdShield,40);
  ok(p.shieldBreakT > 0, 'Zu lange halten bis leer = ausgeknockt');
  run(s,idle,300);
  ok(p.shieldBreakT === 0 && p.shieldHp >= 55, 'Zeit um = wieder normal');
}
// Greifen durchs Schild + Wurf vorwaerts
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 400; p.face = 1; foe.x = 470; foe.face = -1;
  step(s,[idle,shield],DT); run(s,idle,5,holdShield);
  ok(foe.shielding, 'Gegner haelt Schild');
  step(s,[grab,holdShield],DT); run(s,idle,55,holdShield);
  ok(p.holding && foe.heldBy === 0 && !foe.shielding,
     'Greifen geht durchs Schild, Gegner festgehalten');
  const hp0 = foe.percent;
  step(s,[{...idle,right:true},idle],DT);
  ok(!p.holding && foe.heldBy === -1 && foe.percent === hp0 - 16 && foe.vx > 300,
     'Vorwaertswurf: Schaden + Knock');
}
// Wurf hoch/runter/rueck, Grab-Schlaege, 2-s-Loslassen
{
  const setup = () => { const s = makeState('2p'); ground(s);
    const p = s.players[0], foe = s.players[1];
    p.x = 400; p.face = 1; foe.x = 470;
    step(s,[grab,idle],DT); run(s,idle,55); return [s,p,foe]; };
  let [s,p,foe] = setup();
  ok(p.holding, 'Grab trifft ohne Schild');
  step(s,[grab,idle],DT);
  ok(p.holding && foe.percent === 140 && p.pummelCount === 1,
     'Grab erneut = Schlag 1, exakt -10 %');
  step(s,[{...idle,up:true},idle],DT);
  ok(foe.percent === 126 && foe.vy < -400, 'Frisch hoch steuern = Wurf nach oben -14 %');
  [s,p,foe] = setup();
  step(s,[{...idle,left:true},idle],DT);
  ok(foe.vx < -300 && p.face === -1, 'Rueckwurf dreht + knockt zurueck');
  [s,p,foe] = setup();
  const t0 = p.holdT;
  ok(t0 <= 2 && t0 > 1.7, 'Grab-Fenster startet bei 2,0 s');
  for (let i=0;i<4;i++) step(s,[idle,{...idle,quick:true,quickPressed:true}],DT);
  ok(Math.abs(p.holdT - (t0 - 4*DT)) < 0.001,
     'Mashen verkuerzt Leons 2-s-Regel nicht');
  run(s,idle,240);
  ok(!p.holding && foe.heldBy === -1, 'Automatisches Loslassen nach 2 s ohne Aktion');
}
// Whiff punishable, Dodge weicht aus, Shield-Grab, Dash-Grab Reichweite
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 300; p.face = 1; foe.x = 900;
  step(s,[grab,idle],DT); run(s,idle,15);
  ok(p.attackKind === 'grab' && p.attackT > 0.25 && !p.holding,
     'Grab-Whiff lange offen');
  step(s,[{...idle,quick:true,quickPressed:true},idle],DT);
  ok(p.attackKind === 'grab', 'Kein Angriff waehrend Grab-Recovery');
  const s2 = makeState('2p'), a = s2.players[0], b = s2.players[1]; ground(s2);
  a.x = 400; a.face = 1; b.x = 470;
  step(s2,[idle,shield],DT); run(s2,idle,5,holdShield);
  step(s2,[idle,{...holdShield,down:true}],DT); run(s2,idle,10);
  ok(b.dodgeKind === 'spot' && tryGrab(s2,a,b) === false,
     'Spot-Dodge weicht Greifen aus');
  const s3 = makeState('2p'), c = s3.players[0], d = s3.players[1]; ground(s3);
  c.x = 400; c.face = 1; d.x = 475;
  step(s3,[shield,idle],DT); run(s3,holdShield,10);
  step(s3,[{...holdShield,grab:true,grabPressed:true},idle],DT);
  run(s3,idle,35);
  ok(c.holding && d.heldBy === 0, 'Shield-Grab direkt aus dem Schild');
}
// Bot greift Schild, wirft, mash
{
  const s = makeState('cpu', { botLevel: 10 }), me = s.players[1], foe = s.players[0]; ground(s);
  me.x = 500; me.face = -1; foe.x = 430; foe.face = 1; foe.shielding = true;
  let inp = botInput(s, DT);
  for (let i=0;i<60&&!inp.grabPressed;i++) inp = botInput(s, DT);
  ok(inp.grab && inp.grabPressed, 'Bot greift durch Schild');
  me.holding = true; foe.heldBy = 1; me.holdT = 2; me.pummelCount = 0;
  // Input-Gate (online-100): neuer Press fruehestens 0,10 s
  // nach dem Grab-Press. Im Spiel vergeht die Zeit durch
  // Windup + Heranziehen; der Test setzt holding kuenstlich
  // sofort, also Gate-Zeit wie im Spiel verstreichen lassen.
  s.t += 0.11;
  const inp2 = botInput(s, DT);
  ok(inp2.grabPressed && !inp2.left && !inp2.right,
     'Bot: Grab erneut = Schlag statt alter Schnell-Wurf');
  for (let i=0;i<240 && me.holding;i++) step(s,[idle,botInput(s,DT)],DT);
  ok(!me.holding && foe.heldBy === -1 && foe.percent === 150 - 30 - 16,
     'Bot macht 3x10 % und wirft dann frisch vorwaerts');
  me.holding = false; me.heldBy = 0; foe.heldBy = -1;
  const inp3 = botInput(s, DT);
  ok(!inp3.quick && !inp3.grab, 'Bot befreit sich nicht frueher durch Mashen');
}

// Guide-Varianten: Pivot / Roll-Cancel-Boost / Tomahawk / Whiff
{
  ok(GRAB_VARIANTS.pivot.reach > GRAB_VARIANTS.dash.reach &&
     GRAB_VARIANTS.dash.reach > GRAB_VARIANTS.stand.reach &&
     GRAB_VARIANTS.rollcancel.reach >= GRAB_VARIANTS.pivot.reach &&
     GRAB_VARIANTS.boostgrab.reach > GRAB_VARIANTS.dash.reach &&
     GRAB_VARIANTS.boostgrab.reach < GRAB_VARIANTS.rollcancel.reach,
     'Reichweiten Stand < Dash < Boost-Grab < Roll-Cancel');
  ok(GRAB_VARIANTS.rollcancel.cooldown > GRAB_VARIANTS.boostgrab.cooldown &&
     GRAB_VARIANTS.boostgrab.cooldown > GRAB_VARIANTS.dash.cooldown,
     'Whiff: Roll-Cancel am offensten, dann Boost-Grab');
  ok(GRAB_VARIANTS.dash.cooldown > GRAB_VARIANTS.stand.cooldown,
     'Dash-Whiff offener als Stand');
  // Pivot-Grab: im Lauf umdrehen + Greifen, Gegner im Ruecken
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 500; p.face = 1; p.vx = 420; foe.x = 415; foe.face = 1; foe.shielding = true;
  step(s,[{...idle,left:true,grab:true,grabPressed:true},holdShield],DT);
  ok(p.grabKind === 'pivot' && p.face === -1 && grabReach(p) === 220,
     'Pivot-Grab dreht um, groesste Reichweite');
  run(s,idle,25,holdShield);
  ok(p.holding && foe.heldBy === 0, 'Pivot-Grab greift Gegner im Ruecken durchs Schild');
  // Roll-Cancel-Boost-Grab (Guide): Dash -> Schild -> Schnell
  const s2 = makeState('2p'), a = s2.players[0], b = s2.players[1]; ground(s2);
  a.x = 400; a.face = 1; a.sprinting = true; a.vx = 440;
  b.x = 520; b.shielding = true;
  step(s2,[{...idle,right:true,shield:true,shieldPressed:true},holdShield],DT);
  ok(a.shielding && a.dodgeKind !== 'roll',
     'Dash + Schild zieht Schild hoch, Rolle noch nicht draussen');
  step(s2,[{...idle,right:true,shield:true,quick:true,quickPressed:true},holdShield],DT);
  ok(a.grabKind === 'rollcancel' && grabReach(a) === 224 && a.vx >= 500,
     'Dash -> Schild -> Schnell = Roll-Cancel-Boost-Grab, schiesst vor');
  run(s2,{...idle,right:true},30,holdShield);
  ok(a.holding && b.heldBy === 0, 'Roll-Cancel-Grab greift durchs Schild, weiter als Stand');
  // Schild + Schnell GLEICHZEITIG im Dash = nur normaler Dash-Grab
  const s2b = makeState('2p'), a2 = s2b.players[0]; ground(s2b);
  a2.x = 400; a2.face = 1; a2.sprinting = true; a2.vx = 440;
  s2b.players[1].x = 900;
  step(s2b,[{...idle,right:true,shield:true,shieldPressed:true,
    quick:true,quickPressed:true},idle],DT);
  ok(a2.grabKind === 'dash' && grabReach(a2) === 192,
     'Schild+Schnell gleichzeitig = nur Dash-Grab, kein Roll-Cancel');
  // Fenster verpasst: Schild im Dash, Schnell zu spaet = kein Grab
  const s2c = makeState('2p'), a3 = s2c.players[0]; ground(s2c);
  a3.x = 400; a3.face = 1; a3.sprinting = true; a3.vx = 440;
  s2c.players[1].x = 900;
  step(s2c,[{...idle,right:true,shield:true,shieldPressed:true},idle],DT);
  run(s2c,{...idle,right:true,shield:true},20);
  step(s2c,[{...idle,right:true,shield:true,quick:true,quickPressed:true},idle],DT);
  ok(a3.attackKind !== 'grab' && a3.shielding,
     'Roll-Cancel-Fenster verpasst: kein Grab, Schild bleibt oben');
  // Greifen am Rollen-Start allein bricht die Rolle NICHT ab
  const s2d = makeState('2p'), a4 = s2d.players[0]; ground(s2d);
  a4.x = 400; a4.face = 1; s2d.players[1].x = 900;
  step(s2d,[shield,idle],DT); run(s2d,holdShield,5);
  step(s2d,[{...holdShield,right:true},idle],DT);
  ok(a4.dodgeKind === 'roll', 'Rolle laeuft');
  step(s2d,[{...idle,right:true,grab:true,grabPressed:true},idle],DT);
  ok(a4.dodgeKind === 'roll' && a4.dodgeT > 0 && a4.attackKind !== 'grab',
     'Greifen am Rollen-Start bricht Rolle nicht ab');
  // Boost-Grab (Guide): Dash-Angriff in ersten 3 Frames mit
  // Greifen abbrechen, Schwung geht in den Grab
  const s2e = makeState('2p'), a5 = s2e.players[0], b5 = s2e.players[1]; ground(s2e);
  a5.x = 400; a5.face = 1; a5.sprinting = true; a5.vx = 440;
  b5.x = 520; b5.shielding = true;
  step(s2e,[{...idle,right:true,quick:true,quickPressed:true},holdShield],DT);
  ok(a5.attackKind === 'dash', 'Dash-Angriff laeuft');
  step(s2e,[{...idle,right:true,grab:true,grabPressed:true},holdShield],DT);
  ok(a5.grabKind === 'boostgrab' && grabReach(a5) === 208 && a5.vx >= 440,
     'Boost-Grab bricht Dash-Angriff ab, mehr Reichweite als Dash-Grab');
  run(s2e,{...idle,right:true},30,holdShield);
  ok(a5.holding && b5.heldBy === 0, 'Boost-Grab greift durchs Schild');
  // Boost-Fenster verpasst: Greifen zu spaet bricht nichts ab
  const s2f = makeState('2p'), a6 = s2f.players[0]; ground(s2f);
  a6.x = 400; a6.face = 1; a6.sprinting = true; a6.vx = 440;
  s2f.players[1].x = 900;
  step(s2f,[{...idle,right:true,quick:true,quickPressed:true},idle],DT);
  run(s2f,{...idle,right:true},12);
  step(s2f,[{...idle,right:true,grab:true,grabPressed:true},idle],DT);
  ok(a6.attackKind === 'dash' && a6.grabKind !== 'boostgrab',
     'Boost-Fenster (3 Frames) verpasst: Dash-Angriff laeuft weiter');
  // Boost-Pivot: Richtung umkehren + Greifen im Fenster
  const s2g = makeState('2p'), a7 = s2g.players[0], b7 = s2g.players[1]; ground(s2g);
  a7.x = 500; a7.face = 1; a7.sprinting = true; a7.vx = 440;
  b7.x = 415; b7.shielding = true;
  step(s2g,[{...idle,right:true,quick:true,quickPressed:true},holdShield],DT);
  step(s2g,[{...idle,left:true,grab:true,grabPressed:true},holdShield],DT);
  ok(a7.grabKind === 'boostpivot' && a7.face === -1 && grabReach(a7) === 216,
     'Boost-Pivot-Grab dreht um');
  run(s2g,{...idle,left:true},30,holdShield);
  ok(a7.holding && b7.heldBy === 0, 'Boost-Pivot greift Gegner im Ruecken durchs Schild');
  // Luft-Grab (Leon 21:32): Greifen in der Luft faehrt die
  // Peitsche sofort aus, Treffer durchs Schild, Greifer
  // zieht sich heran, beide schweben gleich hoch.
  const s3 = makeState('2p'), c = s3.players[0], d = s3.players[1]; ground(s3);
  c.x = 400; c.face = 1; d.x = 520; d.shielding = true;
  c.y = d.y; c.grounded = false; d.grounded = false; c.vy = 0; d.vy = 0;
  step(s3,[grab,holdShield],DT);
  ok(c.grabKind === 'air' && c.attackKind === 'grab',
     'Luft-Grab faehrt Peitsche sofort aus');
  run(s3,idle,90,holdShield);
  ok(c.holding && c.airGrab && d.heldBy === 0 &&
     Math.abs(c.y - d.y) < 0.01 && !c.grounded,
     'Luft-Grab durchs Schild, gleiche Hoehe schwebend');
  // Hitbox-Spitze = sichtbare Reichweite der Variante
  const s4 = makeState('2p'), e = s4.players[0]; ground(s4);
  e.x = 400; e.face = 1; e.vx = 420;
  step(s4,[{...idle,right:true,grab:true,grabPressed:true},idle],DT);
  run(s4,idle,24);
  const boxes = attackHitboxes(e);
  ok(e.grabKind === 'dash' && boxes.length && boxes[0].w <= 192 && boxes[0].w > 120,
     'Dash-Grab Hitbox = sichtbare Laenge');
}


// Leon 27.12.: doppelte Laenge, 3x10 %, Richtungs-Wuerfe, 2 s
{
  const expected = { stand:156, shield:156, dash:192, boostgrab:208,
    boostpivot:216, pivot:220, rollcancel:224, tomahawk:168 };
  for (const [kind, reach] of Object.entries(expected))
    ok(GRAB_VARIANTS[kind].reach === reach &&
       grabReach({ grabKind: kind }) === reach,
       `Reichweite ${kind} exakt doppelt: ${reach}`);
  ok(GRAB_SPEC.pummelDamage === 10 && GRAB_SPEC.pummelMax === 3 &&
     GRAB_SPEC.holdIdleTime === 2, 'Grab-Spec 3x10 % und 2,0 s');

  const setup = () => { const s = makeState('2p'); ground(s);
    const p = s.players[0], foe = s.players[1];
    p.x = 400; p.face = 1; foe.x = 470; foe.face = -1;
    step(s,[grab,idle],DT); run(s,idle,55); return [s,p,foe]; };

  // Drei Schlaege, vierter ohne Schaden und ohne Timer-Reset
  let [s,p,foe] = setup();
  for (let hit = 1; hit <= 3; hit++) {
    step(s,[grab,idle],DT);
    ok(p.holding && p.pummelCount === hit &&
       foe.percent === 150 - hit * 10 && p.pummelAnimT > 0 &&
       foe.hitAnimT > 0, `Grab-Schlag ${hit}/3 exakt -10 % mit Animation`);
    run(s,idle,40);
  }
  const holdBeforeFourth = p.holdT;
  step(s,[grab,idle],DT);
  ok(p.holding && foe.percent === 120 &&
     Math.abs(p.holdT - (holdBeforeFourth - DT)) < 0.001,
     'Vierter Grab-Druck: kein Schlag, kein Timer-Reset');

  // Schlag startet das 2-s-Fenster neu
  [s,p,foe] = setup();
  run(s,idle,180); // 1,5 s nichts
  ok(p.holding, 'Nach 1,5 s noch gehalten');
  step(s,[grab,idle],DT);
  ok(foe.percent === 140 && p.holdT > 1.99, 'Schlag startet 2 s neu');
  run(s,idle,180);
  ok(p.holding, 'Weitere 1,5 s nach Schlag noch gehalten');
  run(s,idle,70);
  ok(!p.holding && foe.heldBy === -1 && foe.percent === 140,
     'Nach 2 s ohne Aktion losgelassen, kein Wurfschaden');

  // Gehaltene Richtung wirft nicht, frische schon; alle Richtungen
  [s,p,foe] = setup();
  p.prevInputRight = true;
  step(s,[{...idle,right:true},idle],DT);
  ok(p.holding, 'Schon gehaltene Richtung wirft nicht');
  step(s,[idle,idle],DT);
  step(s,[{...idle,right:true},idle],DT);
  ok(!p.holding && foe.vx > 300 && foe.percent === 134 && foe.throwStunT > 0,
     'Frisch rechts = Vorwaertswurf mit Wurf-Stun');
  [s,p,foe] = setup();
  step(s,[{...idle,left:true},idle],DT);
  ok(!p.holding && foe.vx < -300 && foe.percent === 132 && p.face === -1,
     'Frisch links = Rueckwurf');
  [s,p,foe] = setup();
  step(s,[{...idle,up:true},idle],DT);
  ok(!p.holding && foe.vy < -400 && foe.percent === 136,
     'Frisch hoch = Wurf nach oben');

  // Runter: Bodenschlag + diagonal ca. eine Character-Laenge
  [s,p,foe] = setup();
  const slamX = foe.x;
  step(s,[{...idle,down:true},idle],DT);
  ok(!p.holding && foe.percent === 134 && foe.vx > 0 && foe.vy < 0 &&
     foe.downBounceT > 0, 'Frisch runter = Bodenschlag, diagonaler Abpraller');
  for (let i=0;i<160 && (!foe.grounded || foe.throwStunT > 0);i++)
    step(s,[idle,idle],DT);
  const bounceDx = loopDelta(slamX, foe.x);
  ok(bounceDx > 72 && bounceDx < 125,
     `Abpraller ca. eine Character-Laenge (${bounceDx.toFixed(0)} px)`);
  ok(foe.throwStunT === 0, 'Nach Wurf-Stun wieder steuerbar');
}

// Verdrahtung Touch/Layout/Tastatur/Controller/Hilfe/Cache
{
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const basic = fs.readFileSync(new URL('../src/basic.js', import.meta.url), 'utf8');
  const menus = fs.readFileSync(new URL('../src/menus.js', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  ok(html.includes('data-touch="grab"') && html.includes('<small>Greifen</small>'),
     'Touch-Greifen-Knopf sichtbar');
  ok(menus.includes("['grab','🤚','Greifen']") && menus.includes('layout.grab') &&
     menus.includes("'Greifen'"), 'Greifen im Layout + Belegung');
  ok(basic.includes("Greifen:['KeyJ']") && basic.includes("Greifen:['KeyM']") &&
     basic.includes('Greifen:[4,5]') && basic.includes('Schild:[6,7]'),
     'Tastatur J/M + Controller Bumper Greifen, Trigger Schild');
  ok(html.includes('durch das Schild durch') && html.includes('gratis Hit') &&
     html.includes('hört nach einem Treffer nicht auf') && html.includes('doppelte Länge') && html.includes('3 Schläge à 10 %') && html.includes('2 Sekunden nichts') && html.includes('Pivot-Grab') &&
     html.includes('Roll-Cancel-Boost-Grab') && html.includes('Boost-Grab') && html.includes('Luft-Grab'),
     'Hilfe erklaert Schild + Greifen');
  ok(css.includes('.touch-layout-grab') && css.includes('button[data-touch="grab"]'),
     'Greifen-Knopf Editor wie Spiel');
  ok(html.includes('online-203') && sw.includes('online-203') &&
     basic.includes('online-130') && menus.includes('online-130'), 'Cache-Bust online-130');
}
console.log(`grab: ${n} ok`);
