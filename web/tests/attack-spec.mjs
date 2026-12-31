// Angriffs-Spec (Leon): Schnell Boden Reihenfolge, Spezial stoppt
// immer, Raketen-Freeze 0,7 s vertikal langsam, Bombe Luft wie
// vorher, Hoch-Spezial orangener Fussball mit 3 Hits/Sarg/Glocke,
// leichte Spieler-Collision.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, FIGHT, ATTACK_SPEC, attackHitboxes,
  quickKindFor, ballSpinVelocity, dodgeVisual, spinWhooshParams,
  hurt, currentAttackDamage, planeHitParams, clashVibration,
  CLASH_GROUND_STUN, hitFxSpec, spawnHitFx }
  from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,
  special:false,specialPressed:false,attack:false,attackPressed:false,
  shield:false,shieldPressed:false,grab:false,grabPressed:false,
  sprintPressed:false };
const quick = { ...idle, quick:true, quickPressed:true, attack:true, attackPressed:true };
const spec = { ...idle, special:true, specialPressed:true };
const DT = 1/120; let n = 0; const ok = (c,m) => { assert(c,m); n++; };
const ground = s => { for (let i=0;i<40;i++) step(s,[idle,idle],DT); };
const run = (s,inp,k) => { for (let i=0;i<k;i++) step(s,[inp,idle],DT); };

// Schnell Boden: erst schlagen, dann lenken = sofortiger Stopp
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 500; p.face = 1; s.players[1].x = 1500;
  step(s,[quick,idle],DT);
  ok(p.attackKind === 'uppercut' && p.vx === 0,'Erst Schlag = Uppercut, Character stoppt sofort');
  const x0 = p.x;
  run(s,{...idle,right:true},24); // danach lenken
  ok(p.x === x0 && p.vx === 0 && p.face === 1,
     'Lenken nach dem Schlag bewegt/verwandelt ihn nicht');
  // Stand + Richtung + Schnell = Beinkick, ebenfalls Stopp
  const s2 = makeState('2p'), q = s2.players[0]; ground(s2);
  q.x = 500; q.face = 1; q.vx = 0; s2.players[1].x = 1500;
  step(s2,[{...quick,right:true},idle],DT);
  ok(q.attackKind === 'ftilt' && q.vx === 0,'Stand Richtung+Schnell = Beinkick + Stopp');
  const qx = q.x; run(s2,{...idle,left:true},18);
  ok(q.x === qx && q.face === 1,'Beinkick: Lenken danach dreht/bewegt nicht');
}
// Schnell Boden: erst laufen, dann schlagen = Fast Attack
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 500; p.face = 1; p.vx = 300; p.sprinting = false;
  s.players[1].x = 1500;
  ok(quickKindFor({right:true},p) === 'dash',
     'Erst laufen (ohne Sprint) = Fast Attack Wahl');
  step(s,[{...quick,right:true},idle],DT);
  ok(p.attackKind === 'dash' && p.vx >= 500,
     'Fast Attack schiesst vor statt zu stoppen');
}
// Spezial Seite: sofort Stopp, 0,7 s Freeze, langsam genau vertikal
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 500; p.y = 280; p.grounded = false; p.vx = 420; p.vy = 520; p.face = 1;
  s.players[1].x = 1500;
  step(s,[{...spec,right:true},idle],DT);
  ok(p.attackKind === 'missile' && p.vx === 0 && p.vy === 0 &&
     p.missileFreezeT > 0.65,'Seite+Spezial Luft stoppt sofort, Freeze startet');
  ok(FIGHT.attacks.missile.time === 0.70,'Raketen-Animation exakt 0,7 s');
  const x0 = p.x, y0 = p.y;
  run(s,{...idle,left:true},36); // 0,3 s gegenlenken
  ok(p.x === x0 && p.vx === 0,'Freeze: kein Lenken, genau vertikal');
  ok(p.vy > 0 && p.vy <= ATTACK_SPEC.missileFall && p.y - y0 < 45,
     'Freeze: deutlich langsamer fallen als normal');
  run(s,{...idle,left:true},70); // Freeze vorbei
  ok(p.missileFreezeT === 0 && p.vx < 0,'Nach 0,7 s wieder lenkbar');
  const s2 = makeState('2p'), q = s2.players[0]; ground(s2);
  q.x = 500; q.vx = 380; q.face = 1; s2.players[1].x = 1500;
  step(s2,[{...spec,right:true},idle],DT);
  ok(q.vx === 0 && q.missileFreezeT > 0,'Seite+Spezial Boden stoppt sofort');
}
// Spezial neutral + runter Boden: Geschwindigkeit zurueckgesetzt
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 500; p.y = 280; p.grounded = false; p.vx = 400; p.vy = 300;
  s.players[1].x = 1500;
  step(s,[spec,idle],DT);
  ok(p.charging && Math.abs(p.vx-40)<0.001 && p.vy>0 && p.vy<40,'Neutral+Spezial Luft setzt Geschwindigkeit auf 10%');
  const s2 = makeState('2p'), q = s2.players[0]; ground(s2);
  q.x = 500; q.vx = 380; s2.players[1].x = 1500;
  step(s2,[{...spec,down:true},idle],DT);
  ok(q.attackKind === 'bomb' && q.vx === 0,'Runter+Spezial Boden stoppt sofort');
}
// Bombe Luft exakt wie vorher, nur Geschwindigkeit zurueckgesetzt
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 500; p.y = 300; p.grounded = false; p.vx = 430; p.vy = 320; p.face = 1;
  s.players[1].x = 1500;
  step(s,[{...spec,down:true},idle],DT);
  ok(p.attackKind === 'bomb' && s.bombs.length === 1,'Bombe Luft gelegt wie vorher');
  ok(p.vx === 0 && p.vy < 0 && p.vy > -260,
     'Bombe Luft: Speed reset, minimal nach oben');
  run(s,{...idle,right:true},24);
  ok(p.vx > 50,'Direkt nach Bombe wieder lenkbar');
}
// Hoch+Spezial: orangener Fussball, sehr hoher Sprung, Ball-Hitbox
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 20; p.vx = 420; p.face = 1; s.players[1].x = 900;
  const y0 = p.y;
  step(s,[{...spec,up:true},idle],DT);
  ok(p.football && p.vx === 0 && p.vy < -1100,
     'Hoch+Spezial: Stopp + sehr hoher Sprung als Fussball');
  const boxes = attackHitboxes(p);
  ok(boxes.length === 1 && boxes[0].w === 48 && boxes[0].h === 48 &&
     ATTACK_SPEC.footballR === 20 && ATTACK_SPEC.footballHitR === 24,
     'Up-Heavy-Hitbox 48x48 (Radius 24), sichtbar Ball 40: trifft minimal vor Beruehrung (Leon)');
  let minY = p.y;
  for (let i=0;i<70;i++){ step(s,[{...idle,right:true},idle],DT);
    minY = Math.min(minY,p.y); }
  ok(y0 - minY > 300,'Fussball-Sprung deutlich hoeher als Recovery vorher');
  ok(p.football && p.vx > 0,'Beim Fallen links/rechts lenkbar, bleibt Fussball');
  p.attackT = 0; p.attackCd = 0;
  step(s,[quick,idle],DT);
  ok(p.attackKind === 'screw','Kein Angriff als Fussball vor der Landung');
  for (let i=0;i<300 && !p.grounded;i++) step(s,[idle,idle],DT);
  ok(p.grounded && !p.football,'Bodenkontakt verwandelt zurueck');
  p.attackCd = 0;
  step(s,[quick,idle],DT);
  ok(['uppercut','dash'].includes(p.attackKind) && p.attackT > 0,'Nach Landung auf Oberflaeche wieder Angriff');
}
// Koepfe zaehlen nicht als Oberflaeche fuer den Fussball
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  foe.x = 20; foe.y = p.y; foe.vx = 0;
  p.x = foe.x; p.y = foe.y - 86; p.grounded = false; p.vy = 420;
  p.football = true; p.attackKind = 'screw'; p.attackT = 0; p.face = 1;
  const hp = foe.percent;
  run(s,idle,14);
  ok(p.football && foe.percent === hp && p.vy !== -560,
     'Kopf: keine Rueckverwandlung, kein Stomp-Absprung');
}
// Fussball-Sequenz: Stun, Mitziehen, Hits nur bis zum Hoehepunkt
// (Leon, gewollte Mechanik): Apex = Angriffsende, Gegner frei,
// kein 3. Hit beim Fallen, kein Sarg ueber 0 %
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 20; p.face = 1; foe.x = 42; foe.y = p.y; foe.vx = 0;
  step(s,[{...spec,up:true},idle],DT);
  ok(foe.percent === 136 && foe.screwStunT > 0,
     'Hit 1: Schaden + Gegner gestunnt');
  ok(s.hitstopT > 0 && foe.hitAnimT > 0,'Hit 1: Bild stockt + Hit-Animation');
  const offX = foe.x - p.x, offY = foe.y - p.y;
  const hitSteps = [];
  let lastHp = foe.percent, sawApexRelease = false;
  for (let i=0;i<240;i++) {
    step(s,[idle,idle],DT);
    if (foe.screwStunT > 0)
      ok(Math.abs((foe.x - p.x) - offX) < 0.01 &&
         Math.abs((foe.y - p.y) - offY) < 0.01,
         'Gestunnter bleibt im selben Verhaeltnis');
    if (p.footballApex && foe.screwStunT === 0 && p.screwTarget === -1)
      sawApexRelease = true;
    if (foe.percent < lastHp) { hitSteps.push(i); lastHp = foe.percent; }
    if (foe.coffinT > 0) break;
  }
  ok(hitSteps.length === 1 && foe.percent === 120,
     'Nur Hit 2 vor dem Apex: 14+16 = 30 % Schaden, kein Hit 3');
  ok(sawApexRelease,
     'Hoehepunkt: Angriff endet, Gegner losgelassen');
  ok(foe.coffinT === 0 && s.bellCount === 0,
     'Ueber 0 %: kein Sarg, keine Glocke');
  run(s,idle,260);
  ok(foe.coffinT === 0 && foe.percent === 120,
     'Beim Fallen kein weiterer Schaden, Gegner bleibt bei 470 %');
}
// Ab Apex: fallender Ball macht keinen Schaden/Stun, auch nicht
// aufs Schild, bleibt Ball, kein Angriff/Schild/Grab/Spezial
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 20; p.face = 1; foe.x = 900;
  step(s,[{...spec,up:true},idle],DT);
  for (let i=0;i<200 && !p.footballApex;i++) step(s,[idle,idle],DT);
  ok(p.football && p.footballApex && p.vy >= 0 && p.attackT === 0,
     'Apex erreicht: Angriff vorbei, bleibt Ball');
  ok(attackHitboxes(p).length === 0,'Ab Apex keine Ball-Hitbox mehr');
  // Gegner direkt in den fallenden Ball stellen
  foe.x = p.x + 10; foe.y = p.y; foe.vx = 0; foe.vy = 0;
  foe.shielding = true; foe.shieldAge = 1; foe.shieldHp = 100;
  const hp = foe.percent;
  run(s,idle,6);
  ok(foe.percent === hp && foe.screwStunT === 0 && foe.shieldHp >= 99,
     'Fallender Ball: kein Schaden, kein Stun, kein Schild-Verlust');
  foe.x = 900; foe.shielding = false;
  p.attackCd = 0;
  step(s,[quick,idle],DT);
  ok(p.football && p.attackT === 0,'Als fallender Ball kein Schnellangriff');
  step(s,[{...spec,right:true},idle],DT);
  ok(p.football && s.projectiles.length === 0,'Als fallender Ball kein Spezial');
  step(s,[{...idle,shield:true,shieldPressed:true},idle],DT);
  ok(p.football && p.dodgeT === 0 && !p.shielding,'Als fallender Ball kein Schild/Air-Dodge');
  step(s,[{...idle,grab:true,grabPressed:true},idle],DT);
  ok(p.football && !p.holding && p.attackT === 0,'Als fallender Ball kein Grab');
  const x0 = p.x;
  run(s,{...idle,right:true},20);
  ok(p.football && p.x > x0,'Beim Fallen links/rechts lenkbar, bleibt Ball');
  for (let i=0;i<400 && !p.grounded;i++) step(s,[idle,idle],DT);
  ok(p.grounded && !p.football && !p.footballApex,
     'Erst Bodenkontakt verwandelt zurueck');
}
// Doppelsprung aus dem Ball nur, wenn noch ungenutzt (Leon)
{
  const jump = { ...idle, jump:true, jumpPressed:true };
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 20; p.face = 1; s.players[1].x = 900; p.airJump = true;
  step(s,[{...spec,up:true},idle],DT);
  for (let i=0;i<200 && !p.footballApex;i++) step(s,[idle,idle],DT);
  ok(p.football && p.airJump,'Ball im Fall, Doppelsprung noch frei');
  const whoosh0 = s.spinWhooshCount;
  step(s,[{...jump,right:true},idle],DT);
  ok(p.football && p.doubleBall && !p.airJump && p.vy < -600 &&
     p.lastJump === 'Doppelsprung',
     'Ungenutzter Doppelsprung: bleibt Ball bis zu seinem Hoehepunkt');
  ok(s.spinWhooshCount > whoosh0,'Doppelsprung loest Spin-Whoosh aus');
  const spin0 = p.ballSpin;
  run(s,{...idle,right:true},12);
  ok(p.ballSpin > spin0 && p.ballSpinVel > 0,
     'Ball dreht sich vorwaerts in Flugrichtung rechts');
  for (let i=0;i<200 && p.football;i++) step(s,[{...idle,jump:true,right:true},idle],DT);
  ok(!p.football && !p.doubleBall && p.vy >= 0,
     'Hoehepunkt des Doppelsprungs: wieder Character');
  const s2 = makeState('2p'), q = s2.players[0]; ground(s2);
  q.x = 20; q.face = 1; s2.players[1].x = 900; q.airJump = false;
  step(s2,[{...spec,up:true},idle],DT);
  for (let i=0;i<200 && !q.footballApex;i++) step(s2,[idle,idle],DT);
  const vy0 = q.vy;
  step(s2,[jump,idle],DT);
  ok(q.football && q.vy > vy0,'Doppelsprung verbraucht: bleibt Ball bis zum Boden');
  for (let i=0;i<400 && !q.grounded;i++) step(s2,[idle,idle],DT);
  ok(q.grounded && !q.football && q.airJump,'Landung: Character zurueck, Doppelsprung wieder frei');
}
// Normaler Doppelsprung aus Character-Form: Ball bis Apex (Leon)
{
  const jump = { ...idle, jump:true, jumpPressed:true };
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 500; p.y = 300; p.grounded = false; p.vy = 200; p.vx = -300;
  p.face = -1; p.airJump = true; p.coyote = 0; s.players[1].x = 1200;
  step(s,[{...jump,left:true},idle],DT);
  ok(p.football && p.doubleBall && p.vy < -600,
     'Doppelsprung verwandelt in Fussball');
  const spin0 = p.ballSpin;
  run(s,{...idle,left:true},12);
  ok(p.ballSpin < spin0 && p.ballSpinVel < 0,
     'Ball dreht sich rueckwaerts in Flugrichtung links');
  for (let i=0;i<200 && p.football;i++) step(s,[{...idle,jump:true,left:true},idle],DT);
  ok(!p.football && p.vy >= 0,'Apex Doppelsprung: wieder Character');
  p.attackCd = 0;
  step(s,[quick,idle],DT);
  ok(p.attackT > 0 && p.attackKind !== 'screw',
     'Nach Apex wieder normal angreifen');
}
// Ball-Drehung in jeder Animation + Whoosh-Parameter (Leon)
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 500; p.face = 1; s.players[1].x = 1200;
  const w0 = s.spinWhooshCount;
  step(s,[{...spec,up:true},idle],DT);
  ok(s.spinWhooshCount > w0 && s.spinWhooshLevel >= 0.9,
     'Hoch-Spezial loest starken Spin-Whoosh aus');
  p.vx = 320; ok(ballSpinVelocity(p) > 15,'Flug rechts = Drehung vorwaerts, Tempo proportional');
  p.vx = -320; ok(ballSpinVelocity(p) < -15,'Flug links = Drehung rueckwaerts');
  p.vx = 160; const slow = ballSpinVelocity(p);
  p.vx = 320; ok(ballSpinVelocity(p) > slow * 1.8,
     'Doppelte Geschwindigkeit = etwa doppelte Drehgeschwindigkeit');
  // Dodge-Rolle rechts/links
  const s2 = makeState('2p'), q = s2.players[0]; ground(s2);
  q.x = 500; q.face = 1; s2.players[1].x = 1200;
  step(s2,[{...idle,shield:true,shieldPressed:true},idle],DT);
  run(s2,{...idle,shield:true},3);
  const w2 = s2.spinWhooshCount;
  step(s2,[{...idle,shield:true,right:true},idle],DT);
  ok(q.dodgeForm === 'y-spin' && q.vx > 0 &&
     ballSpinVelocity(q) === 0 && dodgeVisual(q).axis === 'y',
     'Dodge-Rolle rechts: Character-Y-Spin, kein Ball');
  ok(s2.spinWhooshCount > w2,'Dodge-Rolle loest Spin-Whoosh aus');
  const spinR = dodgeVisual(q).rotationY; run(s2,idle,10);
  ok(dodgeVisual(q).rotationY > spinR,'Y-Spin dreht sichtbar weiter');
  const prm = spinWhooshParams(1, 0.7), prmS = spinWhooshParams(0.3, 0.7);
  ok(prm.gain > prmS.gain && prm.freqTo > prmS.freqTo,
     'Whoosh Pegel/Tonhoehe steigen mit Drehgeschwindigkeit');
  const s3 = makeState('2p', { sound:false, sfxVolume:50 });
  ok(s3.soundOn === false && s3.soundVolume === 0.5,
     'Sound-Einstellung kommt im Spiel an (Whoosh respektiert sie)');
}
// Schild blockt den Fussball, keine Sequenz (nur Grab kontert)
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 20; p.face = 1; foe.x = 42; foe.y = p.y;
  foe.shielding = true; foe.shieldAge = 1; foe.shieldHp = 100;
  step(s,[{...spec,up:true},idle],DT);
  ok(foe.percent === 150 && foe.screwStunT === 0 && foe.shieldHp < 100,
     'Schild blockt Fussball, Schild wird kleiner');
}
// Leichte Spieler-Collision: minimal clippen, sofort auseinander
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 500; p.vx = 320; p.face = 1;
  foe.x = 526; foe.y = p.y; foe.vx = -320; foe.face = -1;
  step(s,[idle,idle],DT);
  const overlapX = Math.min(p.x+p.w,foe.x+foe.w) - Math.max(p.x,foe.x);
  ok(overlapX <= ATTACK_SPEC.playerClip + 1,
     'Nur minimaler Clip bleibt, sofort getrennt');
  ok(p.vx < 0 && foe.vx > 0,
     'Auseinandergedrueckt zurueck, woher man kam');
}
// Hilfe + Zeichnung + Cache
{
  const root = new URL('../',import.meta.url).pathname;
  const basic = fs.readFileSync(root+'src/basic.js','utf8');
  const html = fs.readFileSync(root+'index.html','utf8');
  const sw = fs.readFileSync(root+'sw.js','utf8');
  ok(basic.includes('drawArmorBall') && basic.includes('Metallkugel'),
     'Fussball Metallkugel Ruestung gezeichnet');
  ok(basic.includes('Sarg statt Character') && basic.includes('christliches Kreuz'),
     'Sarg mit christlichem Kreuz gezeichnet');
  ok(basic.includes('Glockenturm') && basic.includes('playBell'),
     'Dumpfer Glockenturm-Sound verdrahtet');
  ok(html.includes('Fast Attack') && html.includes('0,7 Sekunden') &&
     html.includes('Metallkugel in deiner Rüstung') && html.includes('Sarg mit christlichem Kreuz') &&
     html.includes('leichte Collision'),
     'Hilfe erklaert Angriffs-Spec');
  ok(/online-\d+/.test(html) && sw.includes(html.match(/online-\d+/)[0]),
     'Cache-Bust aktuelle Version');
  ok(html.includes('Höhepunkt ist das Ende des Angriffs') &&
     html.includes('ungenutzter Doppelsprung') &&
     html.includes('Doppelsprung verwandelt dich immer kurzzeitig') &&
     html.includes('Spin-Whoosh-Sound') &&
     html.includes('Hobel auf Holz') &&
     html.includes('stärkerer Schlag als 20 %') &&
     html.includes('Gleichwertige Schläge negieren sich') &&
     html.includes('0,1 Sekunden gestunnt'),
     'Hilfe erklaert Apex-/Doppelsprung-Ball-Mechanik');
}

// --- Cancel-Regel + Clash + Hobel-Sound (Leon, 2026-12-28) ---
const ballUp = () => { // aktiver Up-Heavy-Ball im Aufstieg
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 500; foe.x = 1500;
  step(s,[{...spec,up:true},idle],DT);
  return { s, p, foe };
};
{ // Schwacher Schlag cancelt nicht, Schaden ja, Aufstieg weiter
  const { s, p, foe } = ballUp();
  foe.x = 900; const vy0 = p.vy;
  const res = hurt(s, foe, p, -1, { percentDamage: 12 });
  ok(res === 'armored' && p.football && p.vy === vy0 &&
     p.percent === 138, 'Schwacher Schlag (12 %): kein Cancel, Schaden ja');
  const res2 = hurt(s, foe, p, -1, { percentDamage: 20 });
  ok(res2 === 'armored' && p.football,
     'Gleich stark wie staerkster Einzel-Treffer (20 %): kein Cancel');
}
{ // Starker Fern-Schlag cancelt
  const { s, p, foe } = ballUp();
  foe.x = 1100; // weit ausserhalb der Ball-Hitbox
  const res = hurt(s, foe, p, -1, { percentDamage: 24, x: 400, y: -300 });
  ok(res === true && !p.football && p.percent === 126 &&
     p.hitAnimT > 0, 'Starker Fern-Schlag (24 % > 20 %): Up Heavy gecancelt');
}
{ // Starker Nah-Schlag in Ball-Reichweite cancelt nicht,
  // Angreifer wird stattdessen vom Ball getroffen
  const { s, p, foe } = ballUp();
  foe.x = p.x + 30; foe.y = p.y; foe.vy = 0; foe.grounded = false;
  const res = hurt(s, foe, p, -1, { percentDamage: 24 });
  ok(res === 'armored' && p.football,
     'Starker Nah-Schlag in Ball-Reichweite: kein Cancel');
  for (let i = 0; i < 30 && foe.percent === 150; i++)
    step(s,[idle,idle],DT);
  ok(foe.percent < 150, 'Angreifer wird vom Ball getroffen');
}
{ // Erweiterte Hitbox: leichtes Clippen vom Boden trifft
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 500; foe.x = p.x + 37; foe.y = p.y;
  // Mitte p.x+18. Alter Radius 16: Ballkante p.x+34, Gegner ab
  // p.x+37 = kein Treffer. Neuer Radius 20: Kante p.x+38.
  step(s,[{...spec,up:true},idle],DT);
  for (let i = 0; i < 20 && foe.percent === 150; i++)
    step(s,[idle,idle],DT);
  ok(foe.percent < 150,
     'Erweiterte Ball-Hitbox trifft Gegner bei leichtem Clip vom Boden');
  ok(s.planeHitCount >= 1 && planeHitParams(1).bursts >= 10,
     'Hobel-Treffer-Sound ausgeloest (viele kleine Hits)');
}
{ // Pound auf Up Heavy: beide weg, keiner Schaden (Clash)
  const { s, p, foe } = ballUp();
  foe.x = p.x + 5; foe.y = p.y - 95; foe.poundPhase = 'fall';
  foe.vy = 900; foe.grounded = false;
  const res = hurt(s, foe, p, 1,
    { percentDamage: 24, poundHead: true });
  ok(res === 'clash' && !p.football && foe.poundPhase === '' &&
     p.percent === 150 && foe.percent === 150 &&
     Math.sign(p.vx) !== Math.sign(foe.vx) && s.clashCount === 1 &&
     s.clashFx.length === 1,
     'Pound auf Up Heavy: Clash, beide weggestossen, 0 Schaden');
}
{ // Gleichwertige Schlaege negieren sich; staerkerer gewinnt
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 500; foe.x = 900;
  step(s,[quick,idle],DT); // p Jab 6 %
  for (let i = 0; i < 30 && currentAttackDamage(p) === 0; i++)
    step(s,[idle,idle],DT);
  const dmg = currentAttackDamage(p);
  ok(dmg > 0, 'Aktiver Schlag hat Staerke fuer Clash');
  const px = p.x, fx = foe.x;
  const res = hurt(s, foe, p, -1, { percentDamage: dmg });
  ok(res === 'clash' && p.percent === 150 && foe.percent === 150 &&
     p.attackT === 0 && p.vx === 0 && foe.vx === 0 &&
     p.x === px && foe.x === fx &&
     p.clashStunT === CLASH_GROUND_STUN &&
     foe.clashStunT === CLASH_GROUND_STUN && CLASH_GROUND_STUN === 0.1,
     'Boden-Clash: stehen bleiben, beide exakt 0,1 s gestunnt, 0 Schaden');
  p.clashStunT = 0.08;
  ok(clashVibration(p) !== 0, 'Vibrationsanimation am Character selbst');
  p.clashStunT = 0.1;
  for (let i = 0; i < 6; i++) step(s,[{...idle,right:true},idle],DT);
  ok(p.clashStunT > 0 && p.x === px,
     'Waehrend 0,1 s Stun keine Bewegung trotz Input');
  for (let i = 0; i < 10; i++) step(s,[idle,idle],DT);
  ok(p.clashStunT === 0 && clashVibration(p) === 0,
     'Nach 0,1 s Stun vorbei, Vibration aus');
  const s2 = makeState('2p'), p2 = s2.players[0], f2 = s2.players[1];
  ground(s2); p2.x = 500; f2.x = 900;
  step(s2,[quick,idle],DT);
  for (let i = 0; i < 30 && currentAttackDamage(p2) === 0; i++)
    step(s2,[idle,idle],DT);
  const res2 = hurt(s2, f2, p2, -1,
    { percentDamage: currentAttackDamage(p2) + 8 });
  ok(res2 === true && p2.percent < 150 && p2.attackT === 0,
     'Staerkerer Schlag gewinnt gegen aktiven Angriff');
}

{ // Luft-Clash stoesst beide weg (kein Boden-Stun)
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 500; foe.x = 560;
  p.grounded = false; foe.grounded = false; p.y -= 200; foe.y = p.y;
  step(s,[quick,idle],DT);
  for (let i = 0; i < 30 && currentAttackDamage(p) === 0; i++)
    step(s,[idle,idle],DT);
  p.grounded = false; foe.grounded = false;
  const res = hurt(s, foe, p, -1,
    { percentDamage: currentAttackDamage(p) });
  ok(res === 'clash' && Math.sign(p.vx) !== Math.sign(foe.vx) &&
     p.vx !== 0 && !(p.clashStunT > 0) && p.percent === 150,
     'Luft-Clash: beide weggestossen, kein Stun, 0 Schaden');
}
console.log(`attack-spec tests ${n} ok`);

// online-130 Hit-Feedback: Burst/Ring/Zahl skaliert mit
// Schaden, rein visuell (Percent/Physics unveraendert).
{
  const small=hitFxSpec(5), big=hitFxSpec(60), cap=hitFxSpec(999);
  ok(big.radius>small.radius&&big.sparks>small.sparks&&
     big.duration>small.duration&&big.font>small.font,
    'Hit-FX waechst mit Prozent-Schaden');
  ok(cap.radius===big.radius&&cap.duration===big.duration,
    'Hit-FX gedeckelt bei 60%');
  const s=makeState('2p',{enemyCount:0}); ground(s);
  const [a,v]=s.players; v.x=a.x+70; v.y=a.y; v.face=-1;
  const pct0=v.percent;
  ok(hurt(s,a,v,1,{percentDamage:20,x:300,y:-200})===true,
    'Hurt fuer Hit-FX');
  ok(v.percent===pct0-20,'Percent exakt wie vorher (keine Balance)');
  ok(s.hitFx.length===1&&s.hitFx[0].damage===20&&
     s.hitFx[0].t>0,'Hit-FX gespawnt mit Schadenszahl');
  for(let i=0;i<90;i++) step(s,[idle,idle],DT);
  ok(s.hitFx.length===0,'Hit-FX fadet komplett weg');
  ok(spawnHitFx(s,v,0,1)===null&&s.hitFx.length===0,
    'Kein Hit-FX ohne Prozent-Schaden');
  // Leon 22:01 Standbild: Spike/Sweetspot-t darf nie groesser
  // als duration sein, sonst prog<0, Ring-Radius negativ,
  // arc() wirft und friert das Bild ein.
  for(const opts of [{spike:true},{sweetspot:true},{}]){
    const fx=spawnHitFx(s,v,14,1,opts);
    ok(fx&&fx.t===fx.duration&&fx.t>0,
      'Hit-FX t===duration '+JSON.stringify(opts));
    const prog=Math.max(0,Math.min(1,1-fx.t/fx.duration));
    const ease=1-Math.pow(1-prog,3);
    ok(6+ease*fx.ring>=0,'Ring-Radius nie negativ');
    s.hitFx.length=0;
  }
  const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
  // online-165: kein Hit-Squash mehr auf dem Sprite
  // (Hitbox = Sprite), Hurt-Frame zeigt den Rueckstoss.
  ok(basic.includes('Hit-Burst (Leon online-41)')&&
     basic.includes('const squash = 1;')&&
     basic.includes('klingt sanft aus'),
    'Burst-Zeichnung + kein Sprite-Squash + ausklingendes Schuetteln');
}
console.log(`hit-fx online-130 tests ok`);

// Hitbox-Indikatoren entfernt (Leon): keine gestrichelte
// gelbe Linie um Character, kein roter Rahmen bei Schlaegen;
// Hitboxen selbst bleiben unveraendert aktiv.
{
  const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
  ok(!basic.includes("rgba(251,191,36,.9)")&&
     !basic.includes("rgba(255,80,80,.85)"),
    'Keine gelbe Character-Linie / roten Schlag-Rahmen');
  const s=makeState('2p'); ground(s); const p=s.players[0];
  p.x=500; p.face=1; s.players[1].x=1500;
  step(s,[quick,idle],DT);
  for(let i=0;i<30&&attackHitboxes(p).length===0;i++) step(s,[idle,idle],DT);
  ok(attackHitboxes(p).length>0,'Angriffs-Hitboxen weiterhin vorhanden');
}
console.log('hitbox-indicators removed tests ok');
