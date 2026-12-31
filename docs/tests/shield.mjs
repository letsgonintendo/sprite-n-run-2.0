// Schild-Knopf wie in Smash (Prinzip, eigene Umsetzung, Leon):
// Blase blockt, schrumpft/regeneriert, Parry, Schildbruch,
// Rolle / Spot-Dodge / Air-Dodge, Bot + Verdrahtung.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, hurt, FIGHT, botInput, shieldBubbleSize } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,
  special:false,specialPressed:false,attack:false,attackPressed:false,
  shield:false,shieldPressed:false,sprintPressed:false };
const shield = { ...idle, shield:true, shieldPressed:true };
const holdShield = { ...idle, shield:true };
const DT = 1/120; let n = 0; const ok = (c,m) => { assert(c,m); n++; };
const ground = s => { for (let i=0;i<40;i++) step(s,[idle,idle],DT); };
const run = (s,i0,k,i1=idle) => { for (let i=0;i<k;i++) step(s,[i0,i1],DT); };

// Schild halten: Blase an, schrumpft, kein Laufen/Angriff, Regen
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 300; s.players[1].x = 900;
  step(s,[shield,idle],DT);
  ok(p.shielding && p.shieldHp <= FIGHT.shield.max, 'Schildblase an');
  run(s,holdShield,120); // 1 s halten
  ok(p.shielding && p.shieldHp < 94 && p.shieldHp > 88,
     'Blase schrumpft beim Halten ' + p.shieldHp.toFixed(1));
  const x0 = p.x;
  run(s,{...holdShield,right:true},30); // frische Richtung = Rolle, kein Lauf
  ok(p.dodgeKind === 'roll' || p.x !== x0, 'Schild+Seite rollt statt laufen');
  run(s,idle,90);
  p.shieldHp = 50; const hp0 = p.shieldHp;
  run(s,idle,120);
  ok(p.shieldHp > hp0 + 5, 'Schild regeneriert ohne Halten');
}
// Blocken: kein Prozent-Schaden, Schildschaden + Stun + Pushback
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 500; foe.x = 300; foe.face = 1;
  step(s,[shield,idle],DT); run(s,holdShield,30); // Parry-Fenster vorbei
  const hp0 = p.shieldHp;
  const r = hurt(s, foe, p, 1, { x:360, y:-260 });
  ok(r === 'blocked' && p.percent === 150, 'Schild blockt Prozent-Schaden');
  ok(p.shieldHp < hp0 - 5 && p.shieldHp > hp0 - 14 && p.shieldStun > 0 && p.vx > 100,
     'Schildschaden + Shield-Stun + Pushback');
}
// Parry: Treffer sofort nach Hochziehen
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 500; foe.x = 300;
  step(s,[shield,idle],DT);
  const hp0 = p.shieldHp;
  const r = hurt(s, foe, p, 1, { x:360, y:-260 });
  ok(r === 'parried' && p.percent === 150 && p.shieldHp === hp0 &&
     p.shieldStun === 0 && foe.parryFreezeT >= 11/60 - 1e-9 && p.parryFreezeT >= 8/60 - 1e-9 && foe.parryFreezeT > p.parryFreezeT,
     'Parry: kein Schaden/Stun, Angreifer offen');
}
// Schildbruch durch Schaden und durch zu langes Halten
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 500; foe.x = 300;
  step(s,[shield,idle],DT); run(s,holdShield,30);
  p.shieldHp = 10;
  hurt(s, foe, p, 1, { x:500, y:-300, shieldDamage:24 });
  ok(!p.shielding && p.shieldBreakT > 1.5 && p.percent === 150,
     'Schildbruch: betäubt, aber kein Prozent-Schaden beim Bruch-Treffer');
  run(s,idle,60);
  ok(hurt(s, foe, p, 1, {}) === true && p.percent === 142,
     'Während Bruch verwundbar');
}
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 300; s.players[1].x = 900; p.shieldHp = 2;
  step(s,[shield,idle],DT); run(s,holdShield,60);
  ok(p.shieldBreakT > 0 && !p.shielding, 'Zu lange halten = Schildbruch');
}
// Spot-Dodge: Schild + runter, unverwundbare Mitte
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 500; foe.x = 300;
  step(s,[shield,idle],DT); run(s,holdShield,10);
  step(s,[{...holdShield,down:true},idle],DT);
  ok(p.dodgeKind === 'spot' && !p.shielding, 'Schild+runter = Spot-Dodge');
  run(s,idle,12); // Mitte des Dodges
  ok(hurt(s, foe, p, 1, {}) === false && p.percent === 150,
     'Spot-Dodge-Mitte unverwundbar');
  run(s,idle,80);
  ok(p.dodgeT === 0 && hurt(s, foe, p, 1, {}) === true,
     'Nach Spot-Dodge wieder verwundbar');
}
// Rolle: Schild + Seite, bewegt sich, unverwundbar, Richtung = Rolle
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 500; foe.x = 900;
  step(s,[shield,idle],DT); run(s,holdShield,10);
  step(s,[{...holdShield,right:true},idle],DT);
  ok(p.dodgeKind === 'roll' && p.dodgeDir === 1 && p.vx > 300,
     'Schild+rechts = Rolle nach rechts');
  const x0 = p.x; run(s,idle,24);
  ok(p.x > x0 + 50, 'Rolle bewegt den Character');
  ok(hurt(s, foe, p, -1, {}) === false, 'Rolle-Mitte unverwundbar');
}
// Air-Dodge: Schild in Luft, Richtung, nur einmal pro Luftphase
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 300; s.players[1].x = 900;
  step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
  run(s,idle,10);
  step(s,[{...shield,right:true},idle],DT);
  ok(p.dodgeKind === 'air' && p.airDodgeUsed && p.vx > 300,
     'Air-Dodge in Lenkrichtung');
  run(s,idle,70);
  step(s,[shield,idle],DT);
  ok(p.dodgeKind !== 'air', 'Kein zweiter Air-Dodge in derselben Luftphase');
  run(s,idle,240); // landen
  ok(p.grounded && !p.airDodgeUsed, 'Landung resettet Air-Dodge');
}
// Aus dem Schild springen + Angriff nach oben, sonst kein Angriff
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 300; s.players[1].x = 900;
  step(s,[shield,idle],DT); run(s,holdShield,20);
  step(s,[{...holdShield,quick:true,quickPressed:true},idle],DT);
  ok(p.attackT === 0 && p.shielding, 'Normaler Angriff aus Schild blockiert');
  step(s,[{...holdShield,up:true,quick:true,quickPressed:true},idle],DT);
  ok(p.attackKind === 'upswing' && !p.shielding,
     'Angriff nach oben aus dem Schild geht');
  run(s,idle,90);
  step(s,[shield,idle],DT); run(s,holdShield,20);
  step(s,[{...holdShield,jump:true,jumpPressed:true},idle],DT);
  ok(!p.grounded && p.vy < -500 && !p.shielding, 'Sprung aus dem Schild');
}
// Projektil + Stomp werden geblockt
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 600; foe.x = 300; foe.face = 1;
  step(s,[shield,idle],DT); run(s,holdShield,30);
  s.projectiles.push({ kind:'charge', owner:1, x:p.x-30, y:p.y+40,
    vx:600, r:12, life:1, full:false });
  run(s,holdShield,20);
  ok(p.percent === 150 && s.projectiles.length === 0,
     'Ladungsschuss am Schild gestoppt');
  p.shieldStun = 0; p.vx = 0;
  foe.x = p.x; foe.y = p.y - foe.h + 10; foe.vy = 400; foe.grounded = false;
  run(s,holdShield,3);
  ok(p.percent === 150, 'Stomp auf Schild geblockt, Kopf geschützt');
}
// Bot: Schild gegen sichtbaren Angriff, wegrollen bei schwachem Schild
{
  const s = makeState('cpu', { botLevel: 10 }), me = s.players[1], foe = s.players[0]; ground(s);
  me.x = 500; foe.x = 410; foe.face = 1; me.face = -1;
  foe.attackKind = 'jab'; foe.attackT = 0.15; // Angriff läuft sichtbar
  const inp = botInput(s, DT);
  ok(inp.shield && inp.shieldPressed && !inp.quick && !inp.special,
     'Bot zieht Schild gegen Angriff');
  // online-130: Stufe 10 rollt statt Schild, wenn der
  // Bodengegner in Grab-Reichweite steht (Schild wurde
  // staendig gegrabbt) - Schild-Press ohne Richtung, dann
  // frische Richtung mit gehaltenem Schild = Rolle.
  ok(!inp.right && !inp.left,
     'Schild-Press erst ohne Richtung');
  me._botShield = 0; me.shieldHp = 20;
  const inp2 = botInput(s, DT);
  ok(inp2.shield && inp2.right && !inp2.left,
     'Bot rollt mit gehaltenem Schild weg (Grab-Reichweite)');
  const inp3 = botInput(s, DT);
  ok(inp3.shield && inp3.right && !inp3.left,
     'Bot rollt bei schwachem Schild mit frischer Richtung weg');
}
// Leon exakt: Schild druecken waehrend Lenken/Ducken = Schild
// bleibt oben, keine Rolle/Spot-Dodge stiehlt es
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 500; s.players[1].x = 900;
  run(s,{...idle,right:true},20); // lenken/laufen
  step(s,[{...shield,right:true},idle],DT);
  run(s,{...holdShield,right:true},20);
  ok(p.shielding && p.dodgeT === 0, 'Schild beim Lenken bleibt oben, keine Rolle');
  run(s,idle,30);
  step(s,[{...shield,down:true},idle],DT);
  run(s,{...holdShield,down:true},10);
  ok(p.shielding && p.dodgeT === 0, 'Schild beim Ducken bleibt oben, kein Spot-Dodge');
}
// Leon exakt: sichtbare Blase schrumpft stark mit Schild-HP
{
  const full = shieldBubbleSize(100), half = shieldBubbleSize(50),
        low = shieldBubbleSize(10);
  ok(full.rx > half.rx + 12 && half.rx > low.rx + 8 &&
     full.ry > half.ry + 16 && low.ry < full.ry * 0.55,
     'Blase sichtbar kleiner: voll > halb > fast leer');
}
// Verdrahtung: Touch/Layout/Tastatur/Controller/Hilfe/Cache
{
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const basic = fs.readFileSync(new URL('../src/basic.js', import.meta.url), 'utf8');
  const menus = fs.readFileSync(new URL('../src/menus.js', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  ok(html.includes('data-touch="shield"') && html.includes('<small>Schild</small>'),
     'Touch-Schild-Knopf sichtbar im Spiel');
  ok(menus.includes("['shield','🛡','Schild']") && menus.includes('layout.shield'),
     'Schild im Touch-Layout gestaltbar + alte Layouts migriert');
  ok(basic.includes("Schild:['KeyH']") && basic.includes("Schild:['Comma']") &&
     basic.includes('Schild:[6,7]'), 'Tastatur H/Komma + Controller Trigger');
  ok(html.includes('Schildblase') && html.includes('Parry') &&
     html.includes('Schildbruch') && html.includes('Air-Dodge'),
     'Hilfe erklärt Schild');
  ok(css.includes('.touch-layout-shield') &&
     css.includes('button[data-touch="shield"]'),
     'Schild-Knopf Editor wie Spiel');
  ok(html.includes('online-175') && sw.includes('online-175') &&
     basic.includes('online-130') && menus.includes('online-130'),
     'Cache-Bust online-130');
}
console.log(`shield: ${n} ok`);
