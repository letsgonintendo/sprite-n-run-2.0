// Schild bleibt nach Treffer oben + Greifen durchs Schild (Leon)
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, hurt, FIGHT, botInput, tryGrab, GRAB_VARIANTS, grabReach, attackHitboxes } from '../src/basic.js';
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
  ok(p.shielding && p.hp === FIGHT.hp, 'Weiter Schild, kein HP-Schaden');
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
  ok(hurt(s, foe, p, 1, {}) === true && p.hp === FIGHT.hp - 1,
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
  step(s,[grab,holdShield],DT); run(s,idle,20,holdShield);
  ok(p.holding && foe.heldBy === 0 && !foe.shielding,
     'Greifen geht durchs Schild, Gegner festgehalten');
  const hp0 = foe.hp;
  step(s,[{...idle,right:true,quick:true,quickPressed:true},idle],DT);
  ok(!p.holding && foe.heldBy === -1 && foe.hp === hp0 - 1 && foe.vx > 300,
     'Vorwaertswurf: Schaden + Knock');
}
// Wurf hoch/runter/rueck, Pummel, Mashen befreit
{
  const setup = () => { const s = makeState('2p'); ground(s);
    const p = s.players[0], foe = s.players[1];
    p.x = 400; p.face = 1; foe.x = 470;
    step(s,[grab,idle],DT); run(s,idle,20); return [s,p,foe]; };
  let [s,p,foe] = setup();
  ok(p.holding, 'Grab trifft ohne Schild');
  step(s,[{...idle,quick:true,quickPressed:true},idle],DT);
  ok(p.holding && foe.hp === FIGHT.hp, 'Pummel haelt weiter, kein HP-Schaden');
  step(s,[{...idle,up:true,special:true,specialPressed:true},idle],DT);
  ok(foe.hp === FIGHT.hp - 1 && foe.vy < -400, 'Wurf nach oben');
  [s,p,foe] = setup();
  step(s,[{...idle,left:true,grab:true,grabPressed:true},idle],DT);
  ok(foe.vx < -300 && p.face === -1, 'Rueckwurf dreht + knockt zurueck');
  [s,p,foe] = setup();
  const t0 = p.holdT;
  for (let i=0;i<4;i++) step(s,[idle,{...idle,quick:true,quickPressed:true}],DT);
  ok(p.holdT < t0 - 0.4, 'Mashen verkuerzt Haltezeit');
  run(s,idle,240);
  ok(!p.holding && foe.heldBy === -1, 'Befreiung nach Haltezeit');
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
  const s = makeState('cpu'), me = s.players[1], foe = s.players[0]; ground(s);
  me.x = 500; me.face = -1; foe.x = 430; foe.face = 1; foe.shielding = true;
  const inp = botInput(s, DT);
  ok(inp.grab && inp.grabPressed, 'Bot greift durch Schild');
  me.holding = true; foe.heldBy = 1;
  const inp2 = botInput(s, DT);
  ok(inp2.quickPressed && (inp2.left || inp2.right), 'Bot wirft Gehaltenen');
  me.holding = false; me.heldBy = 0; foe.heldBy = -1;
  const inp3 = botInput(s, DT);
  ok(inp3.quick, 'Bot masht wenn festgehalten');
}

// Guide-Varianten: Pivot / Roll-Cancel-Boost / Tomahawk / Whiff
{
  ok(GRAB_VARIANTS.pivot.reach > GRAB_VARIANTS.dash.reach &&
     GRAB_VARIANTS.dash.reach > GRAB_VARIANTS.stand.reach &&
     GRAB_VARIANTS.boost.reach >= GRAB_VARIANTS.pivot.reach,
     'Reichweiten Stand < Dash < Pivot/Boost');
  ok(GRAB_VARIANTS.dash.cooldown > GRAB_VARIANTS.stand.cooldown,
     'Dash-Whiff offener als Stand');
  // Pivot-Grab: im Lauf umdrehen + Greifen, Gegner im Ruecken
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 500; p.face = 1; p.vx = 420; foe.x = 415; foe.face = 1; foe.shielding = true;
  step(s,[{...idle,left:true,grab:true,grabPressed:true},holdShield],DT);
  ok(p.grabKind === 'pivot' && p.face === -1 && grabReach(p) === 110,
     'Pivot-Grab dreht um, groesste Reichweite');
  run(s,idle,25,holdShield);
  ok(p.holding && foe.heldBy === 0, 'Pivot-Grab greift Gegner im Ruecken durchs Schild');
  // Roll-Cancel-Boost: Rolle starten, sofort Greifen
  const s2 = makeState('2p'), a = s2.players[0], b = s2.players[1]; ground(s2);
  a.x = 400; a.face = 1; b.x = 520; b.shielding = true;
  step(s2,[shield,holdShield],DT); run(s2,holdShield,5,holdShield);
  step(s2,[{...holdShield,right:true},holdShield],DT);
  ok(a.dodgeKind === 'roll', 'Rolle laeuft');
  step(s2,[{...idle,right:true,grab:true,grabPressed:true},holdShield],DT);
  ok(a.grabKind === 'boost' && a.dodgeT === 0 && a.vx >= 500,
     'Roll-Cancel-Boost bricht Rolle ab, schiesst vor');
  run(s2,{...idle,right:true},30,holdShield);
  ok(a.holding && b.heldBy === 0, 'Boost-Grab erreicht weiter als Stand');
  // Tomahawk: Greifen in der Luft kurz vor Landung puffern
  const s3 = makeState('2p'), c = s3.players[0], d = s3.players[1]; ground(s3);
  c.x = 400; c.face = 1; d.x = 470; d.shielding = true;
  c.y -= 30; c.grounded = false; c.vy = 500;
  step(s3,[grab,holdShield],DT);
  ok(c.attackKind !== 'grab' || c.attackT <= 0, 'Kein Luft-Grab, nur Puffer');
  run(s3,idle,30,holdShield);
  ok(c.grabKind === 'tomahawk' && c.holding && d.heldBy === 0,
     'Tomahawk-Grab loest bei Landung aus, durchs Schild');
  // Hitbox-Spitze = sichtbare Reichweite der Variante
  const s4 = makeState('2p'), e = s4.players[0]; ground(s4);
  e.x = 400; e.face = 1; e.vx = 420;
  step(s4,[{...idle,right:true,grab:true,grabPressed:true},idle],DT);
  run(s4,idle,24);
  const boxes = attackHitboxes(e);
  ok(e.grabKind === 'dash' && boxes.length && boxes[0].w <= 96 && boxes[0].w > 60,
     'Dash-Grab Hitbox = sichtbare Laenge');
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
  ok(basic.includes("keys.has('KeyJ')") && basic.includes("keys.has('KeyM')") &&
     basic.includes('[4,5]') && basic.includes('[6,7]'),
     'Tastatur J/M + Controller Bumper Greifen, Trigger Schild');
  ok(html.includes('durch das Schild durch') && html.includes('gratis Hit') &&
     html.includes('hört nach einem Treffer nicht auf') && html.includes('Mashen') && html.includes('Pivot-Grab') &&
     html.includes('Roll-Cancel-Boost-Grab') && html.includes('Tomahawk-Grab'),
     'Hilfe erklaert Schild + Greifen');
  ok(css.includes('.touch-layout-grab') && css.includes('button[data-touch="grab"]'),
     'Greifen-Knopf Editor wie Spiel');
  ok(html.includes('shield-spec-1') && sw.includes('shield-spec-1') &&
     basic.includes('shield-spec-1') && menus.includes('shield-spec-1'), 'Cache-Bust shield-spec-1');
}
console.log(`grab: ${n} ok`);
