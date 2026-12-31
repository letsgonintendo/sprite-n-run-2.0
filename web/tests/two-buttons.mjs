// Zwei Angriffsknoepfe, strikt getrennt (Leon):
// Schnellangriff = keine Spezial, Spezial nicht ueber Schnellangriff.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, FIGHT, quickKindFor, specialKindFor,
  QUICK_KINDS, SPECIAL_KINDS, botInput } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,
  special:false,specialPressed:false,attack:false,attackPressed:false,
  sprintPressed:false };
const quick = { ...idle, quick:true, quickPressed:true, attack:true, attackPressed:true };
const spec = { ...idle, special:true, specialPressed:true };
const DT = 1/120; let n = 0; const ok = (c,m) => { assert(c,m); n++; };
const ground = s => { for (let i=0;i<40;i++) step(s,[idle,idle],DT); };
const run = (s,inp,k) => { for (let i=0;i<k;i++) step(s,[inp,idle],DT); };

// Jede Richtung/Boden/Luft: Schnell liefert nie Spezial und umgekehrt
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  for (const g of [true,false]) for (const inp of
      [{},{right:true},{left:true},{up:true},{down:true}]) {
    p.grounded = g; p.face = 1; p.vx = 0; p.sprinting = false;
    ok(QUICK_KINDS.includes(quickKindFor(inp,p)) &&
       !SPECIAL_KINDS.includes(quickKindFor(inp,p)),
       `Schnell nie Spezial ${JSON.stringify(inp)} Boden=${g}`);
    ok(SPECIAL_KINDS.includes(specialKindFor(inp,p)),
       `Spezial nur Spezial ${JSON.stringify(inp)} Boden=${g}`);
  }
}
// Schnell halten laedt nichts, feuert nichts
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 300; p.face = 1; s.players[1].x = 900;
  step(s,[quick,idle],DT);
  run(s,{...idle,quick:true,attack:true},200);
  step(s,[idle,idle],DT);
  ok(!p.charging && s.projectiles.length===0 && s.bombs.length===0,
     'Schnell halten: kein Laden, kein Projektil, keine Bombe');
}
// Spezial neutral Toggle: kein Jab, Laden ohne Halten, nur Schild
// bricht ab und speichert, erneutes Spezial laedt weiter/feuert
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 300; p.face = 1; foe.x = 760; foe.y = p.y;
  step(s,[spec,idle],DT);
  ok(p.charging && p.attackKind==='charge' && p.comboStage===0,
     'Spezial neutral startet Laden statt Jab');
  run(s,idle,60); // nicht halten: Toggle laedt trotzdem weiter
  const stored = p.chargeT;
  step(s,[quick,idle],DT); // Schnell darf NICHT abbrechen
  ok(p.charging && p.chargeT>stored && s.projectiles.length===0,
     'Schnell bricht Laden nicht ab');
  step(s,[{...idle,shield:true,shieldPressed:true},idle],DT);
  ok(!p.charging && p.shielding && p.chargeT>stored,
     'Nur Schild bricht ab und speichert Fortschritt');
  const saved = p.chargeT;
  run(s,idle,80); // Schild los, gespeicherte Ladung bleibt
  ok(!p.charging && p.chargeT===saved,'Gespeicherte Ladung bleibt stehen');
  step(s,[spec,idle],DT); // erneutes Spezial laedt weiter
  ok(p.charging && p.chargeT===saved,'Spezial setzt gespeicherte Ladung fort');
  run(s,idle,30);
  step(s,[spec,idle],DT); // waehrend Laden erneut Spezial feuert
  ok(s.projectiles.length===1 && s.projectiles[0].kind==='charge' &&
     s.projectiles[0].percentDamage===19,
     'Erneut Spezial feuert im jetzigen Stadium (19 % Schaden)');
  run(s,idle,140);
  ok(foe.percent===131,'Ladungsschuss trifft fuer linear bestimmte 19 %');
}
// Rakete nur Seite+Spezial, eigener Cooldown, trifft
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 300; p.face = 1; foe.x = 700; foe.y = p.y; foe.vx = 0;
  step(s,[{...quick,right:true},idle],DT);
  ok(p.attackKind==='ftilt' && s.projectiles.length===0,
     'Seite+Schnell = Beinkick, keine Rakete');
  run(s,idle,90);
  step(s,[{...spec,right:true},idle],DT);
  ok(p.attackKind==='missile' && s.projectiles.length===1 &&
     s.projectiles[0].kind==='missile' && s.projectiles[0].w===36,
     'Seite+Spezial = Rakete, sichtbare Groesse = Hitbox');
  run(s,idle,120);
  ok(foe.percent===130,'Rakete -20 % trifft Gegner');
  // Gleiches Spezial nicht spammen, anderes Spezial darf folgen
  const s2 = makeState('2p'), q = s2.players[0]; ground(s2);
  q.x = 700; q.face = -1; s2.players[1].x = 1500;
  step(s2,[{...spec,left:true},idle],DT);
  run(s2,idle,110); // Raketen-Freeze/Animation (0,7 s) vorbei, Raketen-Cooldown laeuft
  step(s2,[{...spec,left:true},idle],DT);
  ok(s2.projectiles.length===1,'Rakete nicht spammbar (eigener Cooldown)');
  run(s2,idle,1); // loslassen: Halten allein loest nie erneut aus
  step(s2,[{...spec,down:true},idle],DT);
  ok(q.attackKind==='bomb' && s2.bombs.length===1,
     'Anderes Spezial (Bombe) darf direkt folgen');
}
// Bombe nur runter+Spezial; runter+Schnell bleibt Wirbeltritt Kopf offen
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 500; foe.x = 560; foe.y = p.y;
  step(s,[{...quick,down:true},idle],DT);
  ok(p.attackKind==='slide' && s.bombs.length===0,
     'Runter+Schnell = Slide, keine Bombe');
  const s2 = makeState('2p'), q = s2.players[0], f2 = s2.players[1]; ground(s2);
  q.x = 500; q.face = 1; f2.x = 545; f2.y = q.y; f2.vx = 0;
  step(s2,[{...spec,down:true},idle],DT);
  ok(q.attackKind==='bomb' && s2.bombs.length===1,'Runter+Spezial = Bombe');
  const hpQ = q.percent;
  run(s2,idle,200);
  ok(s2.explosions.length>=0 && f2.percent===130,'Bombe -20 % explodiert und trifft Gegner');
  ok(q.percent===hpQ,'Werfer bekommt keinen Bombenschaden (nur Sprung)');
}
// Schraubenwirbel nur hoch+Spezial; hoch+Schnell Luft = Luftwirbel
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 620; p.y -= 220; p.grounded = false; p.vy = 200; s.players[1].x = 1500;
  step(s,[{...quick,up:true},idle],DT);
  ok(p.attackKind==='upwhirl' && !p.screwUsed,
     'Hoch+Schnell Luft = Luftwirbel, keine Recovery verbraucht');
  const s2 = makeState('2p'), q = s2.players[0]; ground(s2);
  q.x = 620; q.y -= 220; q.grounded = false; q.vy = 200; s2.players[1].x = 1500;
  step(s2,[{...spec,up:true},idle],DT);
  ok(q.attackKind==='screw' && q.vy<-400 && q.screwUsed,
     'Hoch+Spezial = Schraubenwirbel mit Recovery');
}
// Bot nutzt beide Knoepfe getrennt (Spezial laden auf Distanz)
{
  const s = makeState('cpu'); ground(s);
  s.players[0].x = 100; s.players[1].x = 820; s.sprite.active=false; s.droppedSprites=[]; s.players[1].face = -1;
  let sawSpecial = false, sawQuickCharge = false;
  for (let i=0;i<600;i++) {
    const inp = botInput(s, DT);
    if (inp.specialPressed) sawSpecial = true;
    if (inp.quick && s.players[1].charging) sawQuickCharge = true;
    step(s,[idle,inp],DT);
    if (sawSpecial) break;
  }
  ok(sawSpecial,'Bot laedt mit Spezial-Knopf auf Distanz');
  ok(!sawQuickCharge,'Bot laedt nie ueber Schnellangriff');
}
// Spezial HALTEN feuert NICHT infinite Raketen (Leon
// 2026-12-29): auch wenn eine Input-Quelle specialPressed
// jeden Frame wiederholt meldet, zaehlt nur der erste Druck.
// Erst loslassen + neu druecken feuert die naechste Rakete.
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 300; p.face = 1; s.players[1].x = 1400;
  let spawned = 0, prevAlive = 0;
  const countNew = () => {
    const alive = s.projectiles.filter(pr => pr.kind === 'missile').length;
    if (alive > prevAlive) spawned += alive - prevAlive;
    prevAlive = alive;
  };
  for (let i = 0; i < 600; i++) { // 5 s halten, Press wiederholt
    step(s, [{ ...spec, right: true }, idle], DT); countNew();
  }
  ok(spawned === 1,
     `Spezial 5 s halten = genau 1 Rakete (war ${spawned})`);
  run(s, idle, 10); // loslassen loest den Latch
  step(s, [{ ...spec, right: true }, idle], DT); countNew();
  ok(spawned === 2, 'Loslassen + neu druecken = zweite Rakete');
  // Neutral halten laedt, feuert aber nicht von selbst
  const s2 = makeState('2p'), q = s2.players[0]; ground(s2);
  q.x = 300; q.face = 1; s2.players[1].x = 1400;
  for (let i = 0; i < 360; i++) step(s2, [spec, idle], DT);
  ok(q.charging && s2.projectiles.length === 0,
     'Spezial neutral halten: laedt, feuert nicht infinite');
  run(s2, idle, 10);
  step(s2, [spec, idle], DT);
  ok(s2.projectiles.length === 1 && s2.projectiles[0].kind === 'charge',
     'Erneut druecken feuert die Ladung genau einmal');
}
// Verdrahtung Touch/Tastatur/Controller/Layout/Hilfe/Cache
{
  const root = new URL('../', import.meta.url).pathname;
  const basic = fs.readFileSync(root+'src/basic.js','utf8');
  const menus = fs.readFileSync(root+'src/menus.js','utf8');
  const html = fs.readFileSync(root+'index.html','utf8');
  const sw = fs.readFileSync(root+'sw.js','utf8');
  ok(html.includes('data-touch="special"') && html.includes('<small>Spezial</small>') &&
     html.includes('data-touch="attack"') && html.includes('<small>Schnell</small>'),
     'Touch: zwei Knoepfe Schnell + Spezial');
  ok(menus.includes("['special','✦','Spezial']") &&
     menus.includes("['attack','⚔','Schnell']") &&
     menus.includes('special:[') && menus.includes('Spezialangriff'),
     'Layout-Editor + Belegung: Spezial gestaltbar');
  ok(basic.includes("Schnellangriff:['KeyF']") && basic.includes("Spezialangriff:['KeyG']") &&
     basic.includes("Schnellangriff:['Period']") && basic.includes("Spezialangriff:['Slash']"),
     'Tastatur P1 F/G, P2 Punkt/Schraegstrich');
  ok(basic.includes("Schnellangriff:[2]") &&
     basic.includes("Spezialangriff:[1]"),
     'Controller: linker Knopf Schnell, rechter Spezial');
  ok(basic.includes('touch.special') && basic.includes('specialPressed'),
     'Touch-Spezial verdrahtet');
  ok(html.includes('Zwei Knöpfe, strikt getrennt') &&
     html.includes('Rakete') && html.includes('Bombe'),
     'Hilfe erklaert Trennung + Spezial-Moves');
  ok(html.includes('online-183') && sw.includes('online-183'),'Cache-Bust online-130');
}
console.log(`two-buttons tests ${n} ok`);
