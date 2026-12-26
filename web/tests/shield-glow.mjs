// Schild-Glow (Leon): geblockter Schlag = kein separates
// Getroffen-Blinken am Character, sondern Glow um die Blase,
// Staerke/Dauer nach Schlagstaerke, bis die Blase auf die
// Groesse geschrumpft ist, die der Hit verursacht hat.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, hurt, FIGHT, shieldBubbleSize,
  shieldGlowDuration, shieldGlowVisual } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,
  special:false,specialPressed:false,attack:false,attackPressed:false,
  shield:false,shieldPressed:false,sprintPressed:false };
const holdShield = { ...idle, shield:true };
const DT = 1/120; let n = 0; const ok = (c,m) => { assert(c,m); n++; };
const ground = s => { for (let i=0;i<40;i++) step(s,[idle,idle],DT); };
function blockedHit(shieldDamage, shieldHp = 100) {
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 500; foe.x = 300; foe.face = 1;
  p.shielding = true; p.shieldAge = 1; p.shieldHp = shieldHp; // Parry vorbei
  const r = hurt(s, foe, p, 1, { x:360, y:-260, shieldDamage });
  return { s, p, foe, r };
}
// Schwacher vs starker Schlag: mehr Schildverlust, staerkeres
// und laengeres Glow, Anzeige startet auf alter Groesse
{
  const weak = blockedHit(6), strong = blockedHit(24);
  ok(weak.r === 'blocked' && strong.r === 'blocked', 'Beide Schlaege geblockt');
  ok(weak.p.hp === FIGHT.hp && strong.p.hp === FIGHT.hp &&
     weak.p.invuln === 0 && strong.p.invuln === 0,
     'Kein HP-Schaden, kein Getroffen-Blinken (invuln) am Character');
  ok(weak.p.shieldHp === 94 && strong.p.shieldHp === 76,
     'Schildverlust je nach Staerke des Schlags');
  const wv = shieldGlowVisual(weak.p), sv = shieldGlowVisual(strong.p);
  ok(wv.active && sv.active && wv.displayHp === 100 && sv.displayHp === 100,
     'Glow startet auf alter Blasengroesse');
  ok(sv.intensity > wv.intensity && strong.p.shieldGlowDur > weak.p.shieldGlowDur &&
     shieldGlowDuration(24) > shieldGlowDuration(6),
     'Staerkerer Schlag = staerkeres und laengeres Glow');
  ok(strong.s.message.includes('Schild-Glow −24%'),
     'Anzeige nennt den Schildverlust: ' + strong.s.message);
}
// Glow laeuft, bis die Blase auf der Zielgroesse ist (monoton)
{
  const { s, p } = blockedHit(24);
  let prev = shieldGlowVisual(p).displayHp, monotonic = true, sawGlow = false;
  for (let i = 0; i < 140 && p.shieldGlowT > 0; i++) {
    step(s,[holdShield,idle],DT);
    const v = shieldGlowVisual(p);
    if (v.active) sawGlow = true;
    if (v.displayHp > prev + 1e-9) monotonic = false;
    prev = v.displayHp;
  }
  ok(sawGlow && monotonic, 'Blase schrumpft waehrend des Glows stetig');
  ok(p.shieldGlowT === 0 && Math.abs(shieldGlowVisual(p).displayHp - p.shieldHp) < 1e-9,
     'Glow endet exakt auf der Groesse, die der Hit verursacht hat');
  const shown = shieldBubbleSize(shieldGlowVisual(p).displayHp);
  const logical = shieldBubbleSize(p.shieldHp);
  ok(Math.abs(shown.rx - logical.rx) < 1e-9 && p.shielding,
     'Sichtbare Groesse = logische Schildgroesse, Schild bleibt oben');
}
// Zweiter Treffer mitten im Glow: startet von aktueller
// Anzeigegroesse und schrumpft weiter aufs neue Ziel
{
  const { s, p, foe } = blockedHit(12);
  for (let i = 0; i < 20; i++) step(s,[holdShield,idle],DT);
  const mid = shieldGlowVisual(p).displayHp;
  p.shieldStun = 0;
  hurt(s, foe, p, 1, { x:360, y:-260, shieldDamage:12 });
  const v = shieldGlowVisual(p);
  ok(v.active && Math.abs(v.fromHp - mid) < 1e-9 && v.toHp < mid - 5,
     'Zweiter Hit: Glow ab aktueller Groesse aufs neue Ziel');
}
// Parry: kein Schildverlust, kein Glow
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 500; foe.x = 300;
  p.shielding = true; p.shieldAge = 0.02; p.shieldHp = 100;
  const r = hurt(s, foe, p, 1, { x:360, y:-260, shieldDamage:24 });
  ok(r === 'parried' && p.shieldHp === 100 && !shieldGlowVisual(p).active,
     'Parry: kein Verlust, kein Glow');
}
// Schildbruch: Glow schrumpft die Blase auf 0, dann ausgeknockt
{
  const { s, p } = blockedHit(24, 10);
  ok(p.shieldBreakT > 0 && !p.shielding && shieldGlowVisual(p).active &&
     shieldGlowVisual(p).displayHp === 10 && shieldGlowVisual(p).toHp === 0,
     'Bruch-Hit: Glow von alter Groesse auf 0');
  for (let i = 0; i < 140 && p.shieldGlowT > 0; i++) step(s,[idle,idle],DT);
  ok(p.shieldGlowT === 0 && shieldGlowVisual(p).displayHp === 0 &&
     p.shieldBreakT > 0, 'Glow endet bei 0, Ausknockung laeuft weiter');
}
// Verdrahtung: Hilfe + Glow-Rendering + Cache
{
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const basic = fs.readFileSync(new URL('../src/basic.js', import.meta.url), 'utf8');
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  ok(html.includes('Schild-Glow') && html.includes('keine separate Getroffen-Animation'),
     'Hilfe erklärt Schild-Glow');
  ok(basic.includes('shieldGlowVisual') && basic.includes('shadowBlur') &&
     basic.includes('Geisterring'), 'Glow-Rendering mit Geisterring alter Groesse');
  ok(!basic.includes('Schild-Flow') && !html.includes('Schild-Flow'),
     'Glow statt Flow (Leon-Korrektur)');
  ok(html.includes('stampf-musik-gegner-1') && sw.includes('stampf-musik-gegner-1') &&
     basic.includes('stampf-musik-gegner-1'), 'Cache-Bust stampf-musik-gegner-1');
}
console.log(`shield-glow: ${n} ok`);
