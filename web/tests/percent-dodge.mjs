// Prozent-System + Ausweichen + volle Ladung (Leon, 27.12.):
// 500 % pro Leben, Schaden runter, max 50 % pro Treffer, Anzeige
// unten mittig, 0 % = Sarg+Glocke+Leben/Respawn. Voll gespeicherte
// Ladung feuert mit einem Neutral-Spezial-Druck. Links/Rechts
// speichert die Ladung + Ausweichen: Character dreht um Y-Achse in den Raum,
// weiss flackernd, unverwundbar, nicht greifbar, durch Spieler.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, hurt, tryGrab, botInput, animProgressFor, PERCENT_SPEC,
  DAMAGE_SPEC, chargePercentDamage, clampPercentDamage,
  dodgeVisual, playerBodyBox, percentHudLayout, modelBoxFor, frameForState } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,
  special:false,specialPressed:false,attack:false,attackPressed:false,
  shield:false,shieldPressed:false,grab:false,grabPressed:false,
  sprintPressed:false };
const spec = { ...idle, special:true, specialPressed:true };
const shield = { ...idle, shield:true, shieldPressed:true };
const DT = 1/120; let n = 0;
const ok = (c,m) => { assert(c,m); n++; };
const ground = s => { for (let i=0;i<40;i++) step(s,[idle,idle],DT); };
const run = (s,inp,k,inp2=idle) => { for (let i=0;i<k;i++) step(s,[inp,inp2],DT); };

// 500 % Start, Anzeige unten mittig (Vollbild + Split), Deckel 50
{
  const s = makeState('2p');
  ok(s.players.every(p => p.percent === 150 && !('hp' in p)),
     'Jedes Leben startet mit 500 %, kein HP-Feld mehr');
  const full = percentHudLayout(1280, 720, 'cpu');
  ok(full[0].cx === 528 && full[1].cx === 752 && full[0].y > 600,
     'Vollbild: beide Prozent-Anzeigen unten mittig nebeneinander');
  const split = percentHudLayout(1280, 720, '2p');
  ok(split[0].cx === 320 && split[1].cx === 960 && split[0].y === full[0].y,
     'Split: Prozent unten mittig auf der eigenen Haelfte');
  ok(PERCENT_SPEC.max === 150 && PERCENT_SPEC.maxDamage === 60 &&
     clampPercentDamage(999) === 60 && clampPercentDamage(-5) === 0,
     '500 % pro Leben, Schadensdeckel 60 % (nur Voll-Ball)');
  const allDamage = [...Object.values(DAMAGE_SPEC)
    .flatMap(v => typeof v === 'object' ? Object.values(v) : [v])];
  ok(allDamage.every(v => v > 0 && v <= 30),
     'Alle Schadensquellen ausser Voll-Ball hoechstens 30 %');
  ok(chargePercentDamage(1.2) === 30 && chargePercentDamage(2.4) === 60,
     'Ladekugel linear, voll = 60 %');
  const [p, foe] = s.players; ground(s);
  ok(hurt(s, foe, p, 1, { percentDamage: 999 }) === true &&
     p.percent === 90 && p.lastPercentDamage === 60,
     'Ein Trefferereignis macht nie mehr als 60 %');
}

// Schild blockt Prozent, Power-Dose tankt Prozent
{
  const s = makeState('2p'), [p, foe] = s.players; ground(s);
  p.shielding = true; p.shieldAge = 1;
  ok(hurt(s, foe, p, 1, { percentDamage: 50 }) === 'blocked' &&
     p.percent === 150 && p.shieldHp < 100,
     'Geblockter Treffer: kein Prozent-Schaden, Schild kleiner');
  p.shielding = false; p.powerHits = 2; p.invuln = 0;
  ok(hurt(s, foe, p, 1, { percentDamage: 50 }) === true &&
     p.percent === 150 && p.powerHits === 1,
     'Power-Dose tankt Prozent-Verlust');
}

// Voll per Schild gespeichert: ein Neutral-Spezial-Druck feuert
{
  const s = makeState('2p'), [p, foe] = s.players; ground(s);
  p.x = 300; p.face = 1; foe.x = 760; foe.y = p.y;
  step(s,[spec,idle],DT); run(s,idle,300); // voll, kein Auto-Feuer
  ok(p.charging && p.chargeT === 2.4 && s.projectiles.length === 0,
     'Voll laden feuert nicht automatisch');
  step(s,[shield,idle],DT); run(s,idle,30);
  ok(!p.charging && p.chargeT === 2.4, 'Volle Ladung per Schild gespeichert');
  step(s,[spec,idle],DT); // EIN Druck
  ok(!p.charging && p.chargeT === 0 && s.projectiles.length === 1 &&
     s.projectiles[0].full && s.projectiles[0].percentDamage === 60,
     'Voll gespeichert: Neutral-Spezial feuert direkt, kein zweiter Druck');
  run(s,idle,150);
  ok(foe.percent === 90, 'Volle Kugel macht 60 % Schaden');
}

// Links/Rechts speichert + Boden-Y-Spin, durch Spieler
for (const dirName of ['right','left']) {
  const s = makeState('2p'), [p, foe] = s.players; ground(s);
  const dir = dirName === 'right' ? 1 : -1;
  p.x = 500; p.face = dir;
  foe.x = p.x + dir * 90; foe.y = p.y; foe.vx = 0;
  const foeX = foe.x;
  step(s,[spec,idle],DT); run(s,idle,36); // 0,3 s laden
  const saved = p.chargeT;
  step(s,[{...idle,[dirName]:true},idle],DT); // frisch steuern
  ok(!p.charging && p.chargeT === saved,
     `Frisches ${dirName} speichert die Ladung exakt`);
  ok(p.dodgeKind === 'roll' && p.dodgeDir === dir &&
     p.dodgeForm === 'y-spin' && dodgeVisual(p).form === 'y-spin' && dodgeVisual(p).axis === 'y',
     'Boden-Ausweichen = Y-Spin in Steuerrichtung, kein Ball');
  const box = playerBodyBox(p);
  const _mb = modelBoxFor(p.charId, 'dodge', frameForState(p.charId,'dodge',p._frameT||0,animProgressFor(p)));
  ok(box.h === _mb.h && box.y + box.h === p.y + p.h &&
     box.w <= _mb.w + 0.01 && box.w > 0,
     'Y-Spin: Modellbox mit Y-Skala = sichtbare Form');
  ok(hurt(s, foe, p, -dir, { percentDamage: 50 }) === false &&
     p.percent === 150, 'Rollen-Anfang unverwundbar');
  ok(tryGrab(s, foe, p) === false && p.heldBy === -1,
     'Waehrend Ausweichen nicht greifbar');
  run(s,{...idle,[dirName]:true},30);
  ok(p.dodgeT > 0 && p.dodgeForm === 'y-spin' &&
     hurt(s, foe, p, -dir, { percentDamage: 50 }) === false,
     'Rollen-Mitte weiter Y-Spin + unverwundbar');
  run(s,{...idle,[dirName]:true},45);
  ok(p.dodgeT === 0 && p.dodgeForm === '',
     'Am Endpunkt der Rolle wieder Character');
  ok(Math.sign(p.x - foeX) === dir && Math.abs(foe.x - foeX) < 2,
     'Durch anderen Spieler hindurch / hinter ihn gerollt, kein Schubsen');
  ok(p.percent === 150 && p.chargeT === saved,
     'Kein Schaden, Ladung nach Rolle weiter gespeichert');
}

// Voll per Ausweichen gespeichert feuert danach mit einem Druck
{
  const s = makeState('2p'), [p, foe] = s.players; ground(s);
  p.x = 300; p.face = 1; foe.x = 1100; foe.y = p.y;
  step(s,[spec,idle],DT); run(s,idle,300);
  step(s,[{...idle,right:true},idle],DT); // speichern + Rolle
  ok(p.dodgeForm === 'y-spin' && p.chargeT === 2.4,
     'Volle Ladung per Rechts-Steuern gespeichert');
  run(s,idle,80); // Rolle zu Ende
  p.face = 1; foe.x = p.x + 460; foe.y = p.y; foe.vx = 0;
  step(s,[spec,idle],DT);
  ok(s.projectiles.length === 1 && s.projectiles[0].percentDamage === 60,
     'Voll per Ausweichen gespeichert: ein Druck feuert');
}

// Luft: Links speichert + Y-Spin, keine Fussballform
{
  const s = makeState('2p'), [p, foe] = s.players; ground(s);
  p.x = 500; p.y = 280; p.grounded = false; p.face = 1;
  p.vx = 300; p.vy = -200; foe.x = 900; foe.y = p.y;
  step(s,[spec,idle],DT); run(s,idle,24);
  const saved = p.chargeT;
  step(s,[{...idle,left:true},idle],DT);
  ok(!p.charging && p.chargeT === saved && p.dodgeKind === 'air' &&
     p.dodgeForm === 'y-spin' && !p.football,
     'Luft-Links speichert Ladung + Y-Spin, kein Fussball');
  const rot0 = dodgeVisual(p).rotation;
  run(s,idle,18);
  ok(Math.abs(dodgeVisual(p).rotation) > Math.abs(rot0) &&
     dodgeVisual(p).progress > 0.2,
     'Y-Spin rotiert sichtbar weiter');
  ok(hurt(s, foe, p, 1, { percentDamage: 50 }) === false &&
     tryGrab(s, foe, p) === false && p.percent === 150,
     'Y-Spin unverwundbar + nicht greifbar');
}

// Ausweichen: Schild+Rolle/Spot/Luft = immer Y-Spin
{
  const s = makeState('2p'), [p] = s.players; ground(s);
  p.x = 500; s.players[1].x = 1200;
  step(s,[shield,idle],DT); run(s,{...idle,shield:true},10);
  step(s,[{...idle,shield:true,right:true},idle],DT);
  ok(p.dodgeKind === 'roll' && p.dodgeForm === 'y-spin',
     'Schild+Richtung Boden = Y-Spin-Rolle');
  run(s,idle,80);
  step(s,[shield,idle],DT); run(s,{...idle,shield:true},10);
  step(s,[{...idle,shield:true,down:true},idle],DT);
  ok(p.dodgeKind === 'spot' && p.dodgeForm === 'y-spin',
     'Spot-Dodge am Boden = Y-Spin bis Endpunkt');
  const s2 = makeState('2p'), q = s2.players[0]; ground(s2);
  q.x = 500; q.y = 260; q.grounded = false; q.vy = 0;
  step(s2,[{...shield,right:true},idle],DT);
  ok(q.dodgeKind === 'air' && q.dodgeForm === 'y-spin',
     'Air-Dodge = Y-Spin');
}

// Jeder Dodge: weisses Flackern exakt bis dodgeT = 0 (Leon)
{
  for (const [kind, form, total] of [
      ['roll','y-spin',0.48], ['spot','y-spin',0.42],
      ['air','y-spin',0.42]]) {
    const p = { dodgeKind:kind, dodgeForm:form, dodgeDir:1,
      face:1, ballSpin:0, dodgeT:total };
    const phases = new Set();
    for (let elapsed = 0; elapsed < total; elapsed += 1/120) {
      p.dodgeT = total - elapsed;
      const vis = dodgeVisual(p);
      ok(vis.active && vis.invulnerable,
         `${kind}: waehrend Dodge unverwundbar`);
      phases.add(vis.whiteFlicker);
    }
    ok(phases.has(true) && phases.has(false),
       `${kind}: weisses Flackern wechselt sichtbar`);
    p.dodgeT = 0.000001;
    ok(dodgeVisual(p).active && dodgeVisual(p).invulnerable,
       `${kind}: kurz vor Ende noch nicht treffbar`);
    p.dodgeT = 0;
    const end = dodgeVisual(p);
    ok(!end.active && !end.invulnerable && !end.whiteFlicker,
       `${kind}: Flackern endet exakt bei wieder treffbar`);
  }
  const src = fs.readFileSync(new URL('../src/basic.js', import.meta.url), 'utf8');
  ok(src.includes('dodgeVis.scaleX') &&
     src.includes('brightness(3.2) saturate(0.04)') && src.includes('dodgeVis.alpha') &&
     !src.includes('ellipse(cx + hitShake'),
     'Y-Spin + Weiss-Flicker am Character, keine Hit-Outline');
}

// 0 % = Sarg + Glocke, Sprite erst beim K.O., Leben + Respawn 500 %
{
  const s = makeState('2p', { lives: 5, spritesToWin: 5 });
  const [p, foe] = s.players; ground(s);
  foe.percent = 30; foe.sprites = 2;
  const lives0 = foe.lives;
  ok(hurt(s, p, foe, 1, { percentDamage: 50 }) === true &&
     foe.percent === 0 && foe.coffinT > 0 && s.bellCount === 1,
     '0 %: Sarg + Glockenturm-Sound');
  ok(foe.lives === lives0 && foe.sprites === 1 &&
     s.droppedSprites.length === 1,
     'Toedlicher Prozent-Treffer droppt sofort eine Sprite (Leon)');
  run(s,idle,340); // Kill-Slow-Mo + Sarg
  ok(foe.respawnWaitT > 0, '3s Respawn-Cooldown nach Tod (online-130)');
  run(s,idle,220); // Cooldown abwarten
  ok(foe.lives === lives0 - 1 && foe.percent === 150 &&
     foe.sprites === 1 && s.droppedSprites.length === 1 && !s.over,
     'Nach Sarg: Leben weg, Sprite raus, Respawn mit 500 %');
  // Jeder Prozent-Treffer droppt eine Sprite (Leon)
  foe.invuln = 0;
  hurt(s, p, foe, 1, { percentDamage: 6 });
  ok(foe.percent === 144 && foe.sprites === 0,
     'Kleiner Prozent-Treffer droppt ebenfalls eine Sprite');
}

// 0 % beim letzten Leben = Runden-/Matchende nach Einstellungen
{
  const s = makeState('2p', { lives: 1, roundsToWin: 1 });
  const [p, foe] = s.players; ground(s);
  foe.percent = 10;
  hurt(s, p, foe, 1, { percentDamage: 20 });
  ok(foe.coffinT > 0 && !s.over, 'Sarg vor Rundenende sichtbar');
  run(s,idle,340); // Kill-Slow-Mo + Sarg
  ok(s.over && s.winner === p && foe.lives === 0,
     '0 % + letztes Leben = Runde/Match fuer Gegner');
}

// Fussball-Spezial: Sarg nur wenn Prozent auf 0 fallen
{
  const s = makeState('2p'), [p, foe] = s.players; ground(s);
  p.x = 20; p.face = 1; foe.x = 42; foe.y = p.y; foe.percent = 25;
  step(s,[{...spec,up:true},idle],DT);
  ok(foe.percent === 11 && foe.coffinT === 0,
     'Fussball-Hit 1: 25-14=11 %, kein Sarg');
  run(s,idle,120);
  ok(foe.percent === 0 && foe.coffinT > 0 && s.bellCount === 1,
     'Fussball-Hit 2 bringt 0 %: Sarg + Glocke, Sequenz stoppt');
}

// Bot: gleiche Regeln (volle Ladung feuert, Rolle = Fussball)
{
  const s = makeState('cpu', { botLevel: 10 });
  const [foe, bot] = s.players; ground(s);
  bot.x = 700; bot.face = -1; foe.x = 400; foe.y = bot.y;
  bot.chargeT = 2.4; bot._botT = 0; bot.attackCd = 0;
  let inp = botInput(s, DT);
  for (let i=0;i<120&&!inp.specialPressed;i++) {
    bot._botT = 0; inp = botInput(s, DT); }
  step(s,[idle,inp],DT);
  ok(s.projectiles.some(pr => pr.owner === 1 && pr.percentDamage === 60),
     'Bot feuert voll gespeicherte Ladung mit einem Spezial-Druck');
  const s2 = makeState('cpu', { botLevel: 10 });
  const bot2 = s2.players[1]; ground(s2);
  bot2.x = 700; s2.players[0].x = 400;
  bot2.shielding = true; bot2.prevShieldDir = 0; bot2._botRoll = 0.05;
  bot2._botRollKind = 'roll'; bot2._botRollDir = -1;
  const inp2 = botInput(s2, DT);
  step(s2,[idle,inp2],DT);
  step(s2,[idle,botInput(s2, DT)],DT); // Schild hoch, dann Richtung
  ok(bot2.dodgeKind === 'roll' && bot2.dodgeForm === 'y-spin',
     'Bot-Ausweichen am Boden = Y-Spin wie beim Menschen');
}

// Hilfe/HUD/Zeichnung/Cache
{
  const root = new URL('../', import.meta.url).pathname;
  const basic = fs.readFileSync(root+'src/basic.js','utf8');
  const html = fs.readFileSync(root+'index.html','utf8');
  const sw = fs.readFileSync(root+'sw.js','utf8');
  ok(basic.includes('drawPercentHud') && basic.includes('percentHudLayout') &&
     basic.includes('unten mittig') && !basic.includes('HP ${'),
     'Prozent-Anzeige unten mittig gezeichnet, alte HP-Anzeige weg');
  ok(basic.includes('Y-Spin') && basic.includes('Y-Achsen-Drehung') &&
     basic.includes('Spezial = direkt feuern'),
     'HUD nennt Y-Spin/Direkt-Feuer');
  ok(html.includes('150 % pro Leben') &&
     html.includes('kein Treffer macht mehr als 30 %') &&
     html.includes('unten in der Mitte') &&
     html.includes('voll aufgeladen') &&
     html.includes('links oder rechts steuern') &&
     html.includes('Beim Ausweichen dreht sich') &&
     html.includes('Y-Achse') && html.includes('0 %'),
     'Hilfe erklaert Prozent/Ladung/Ausweichen');
  const ver = html.match(/online-\d+/)?.[0];
  ok(ver && sw.includes(ver), 'Cache-Bust aktuelle Version');
}
console.log(`percent-dodge tests ${n} ok`);
