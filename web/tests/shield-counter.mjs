// Schild-Konter (Leon): KEIN normaler Schlag geht durch das
// Schild hindurch - nur der Grab kontert das Schild. Geprueft:
// alle Nahkampf-/Spezial-Moves, Ladungsschuss, Rakete, Bombe,
// Stomp, kleine Blase (kein Poke), Schild in Nicht-Boden-Frames,
// und als einziger Konter: Greifen + Wurf.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, hurt, tryGrab, FIGHT } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,
  special:false,specialPressed:false,attack:false,attackPressed:false,
  shield:false,shieldPressed:false,grab:false,grabPressed:false,
  sprintPressed:false };
const holdShield = { ...idle, shield:true };
const DT = 1/120; let n = 0; const ok = (c,m) => { assert(c,m); n++; };
const ground = s => { for (let i=0;i<40;i++) step(s,[idle,idle],DT); };
const run = (s,i0,k,i1=idle) => { for (let i=0;i<k;i++) step(s,[i0,i1],DT); };
// Verteidiger mit obenem Schild (Parry-Fenster vorbei)
const shielding = () => {
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 600; foe.x = 300; foe.face = 1; p.face = -1;
  step(s,[{...idle,shield:true,shieldPressed:true},idle],DT);
  run(s,holdShield,30);
  assert(p.shielding && p.shieldAge > FIGHT.shield.parryWindow);
  return { s, p, foe };
};

// Jeder Move-Knock (Schnell + Spezial-Nahkampf) wird geblockt:
// kein Prozent-Schaden, nur Schildschaden/Stun/Pushback.
const KNOCKS = {
  jab:{x:360,y:-260}, jab2:{x:380,y:-260}, jab3:{x:480,y:-260},
  ftilt:{x:380,y:-220}, dash:{x:500,y:-240}, up:{x:180,y:-560},
  down:{x:330,y:-180}, nair:{x:360,y:-240}, fair:{x:420,y:-280},
  fairMulti:{x:120,y:-90,damage:0}, bair:{x:560,y:-300},
  uair:{x:240,y:-520}, dair:{x:90,y:720}, screw:{x:220,y:-460},
  side:{x:360,y:-260},
};
for (const [kind, knock] of Object.entries(KNOCKS)) {
  const { s, p, foe } = shielding();
  const shp = p.shieldHp;
  const r = hurt(s, foe, p, 1, knock);
  ok(r === 'blocked' && p.percent === 500 && p.shieldHp < shp,
     kind + ' geht NICHT durchs Schild');
}
// Kleine Blase: kein Poke, normaler Schlag bleibt draussen
{
  const { s, p, foe } = shielding();
  p.shieldHp = 30;
  ok(hurt(s, foe, p, 1, {x:360,y:-260}) === 'blocked' &&
     p.percent === 500 && p.shielding,
     'Kleine Blase: kein Poke, Schild bleibt oben');
}
// Schild oben, aber Verteidiger gilt kurz nicht als am Boden
// (Plattformkante/Pushback-Frame): Schlag geht trotzdem nicht durch
{
  const { s, p, foe } = shielding();
  p.grounded = false;
  ok(hurt(s, foe, p, 1, {x:360,y:-260}) === 'blocked' &&
     p.percent === 500,
     'Schild blockt auch in Nicht-Boden-Frames');
}
// Echte Angriffe im Spiel: Jab, Beinkick, Wirbeltritt, Axttritt
for (const [name, inp] of [
  ['Jab', {quick:true,quickPressed:true,attack:true,attackPressed:true}],
  ['Beinkick', {right:true,quick:true,quickPressed:true,attack:true,attackPressed:true}],
  ['Wirbeltritt', {down:true,quick:true,quickPressed:true,attack:true,attackPressed:true}],
  ['Axttritt', {up:true,quick:true,quickPressed:true,attack:true,attackPressed:true}],
]) {
  const { s, p, foe } = shielding();
  foe.x = p.x - 70; foe.y = p.y; foe.face = 1;
  run(s, holdShield, 2, { ...idle, ...inp });
  run(s, holdShield, 60);
  ok(p.percent === 500, name + ' im Spiel am Schild gestoppt');
}
// Projektile: Ladungsschuss (normal + voll) und Rakete
for (const pr of [
  { kind:'charge', full:false, r:12, vx:600 },
  { kind:'charge', full:true, r:18, vx:700 },
  { kind:'missile', w:36, h:16, vx:520 },
]) {
  const { s, p } = shielding();
  s.projectiles.push({ owner:1, x:p.x-30, y:p.y+40, life:1, ...pr });
  run(s, holdShield, 20);
  ok(p.percent === 500 && s.projectiles.length === 0,
     pr.kind + (pr.full?' voll':'') + ' am Schild gestoppt');
}
// Bombe: Explosion geht nicht durchs Schild
{
  const { s, p } = shielding();
  s.bombs.push({ owner:1, x:p.x+10, y:p.y+30, vx:0, vy:0, r:10, fuse:0.01 });
  run(s, holdShield, 10);
  ok(p.percent === 500, 'Bomben-Explosion am Schild gestoppt');
}
// Stomp auf den Kopf: geblockt
{
  const { s, p, foe } = shielding();
  foe.x = p.x; foe.y = p.y - foe.h + 10; foe.vy = 400; foe.grounded = false;
  run(s, holdShield, 3);
  ok(p.percent === 500, 'Stomp am Schild gestoppt');
}
// EINZIGER Konter: Grab greift durch, Wurf danach trifft
{
  const { s, p, foe } = shielding();
  foe.x = p.x - 60;
  ok(tryGrab(s, foe, p) === true && p.heldBy === foe.id && !p.shielding,
     'Grab kontert das Schild (einziger Konter)');
  ok(hurt(s, foe, p, 1, { x:500, y:-280, grabThrow:true }) === true &&
     p.percent === 492, 'Wurf nach Grab trifft (-8 % generisch)');
}
// Hilfe + Cache verdrahtet
{
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  ok(html.includes('Ausschließlich Greifen kontert das Schild') &&
     html.includes('touch-layout-scale-1') && sw.includes('touch-layout-scale-1'),
     'Hilfe + Cache touch-layout-scale-1');
}
console.log('shield-counter', n, 'ok');
