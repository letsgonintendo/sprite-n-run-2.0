// Projektil-Clip-Regel (Leon, 2026-12-29): Alle abgeschossenen
// Projektile (Rakete, Charge-Ball, sonstige) treffen einen
// Gegner, der vorne/in den Schuetzen geclippt ist, auch wenn
// das Projektil visuell hinter ihm an der Muendung spawnt.
// ABER nicht von hinten: nur der voll aufgeladene Ball trifft
// wie bisher ein Stueck hinter den Schuetzen.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, projectileSweptBox,
  chargeSweptBox } from '../src/basic.js';
const idle = {};
const DT = 1 / 120; let n = 0;
const ok = (c, m) => { assert(c, m); n++; };
const ground = s => { for (let i = 0; i < 40; i++) step(s, [idle, idle], DT); };

// Rakete: vorne geclippt / direkt drin / nur 2 px Clip = Treffer
function missile(foeOff, face = 1) {
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s);
  p.x = 600; p.face = face;
  foe.x = p.x + foeOff; foe.y = p.y; foe.vx = 0; foe.vy = 0;
  foe.percent = 150; foe.invuln = 0;
  step(s, [{ special:true, specialPressed:true,
    right:face > 0, left:face < 0 }, idle], DT);
  for (let i = 0; i < 10; i++) step(s, [idle, idle], DT);
  return foe.percent;
}
ok(missile(26) === 130, 'Rakete trifft vorne in Schuetzen Geclippten');
ok(missile(34) === 130, 'Rakete trifft bei nur 2px Teil-Clip vorne');
ok(missile(0) === 130, 'Rakete trifft Gegner direkt im Schuetzen');
ok(missile(-26, -1) === 130, 'Rakete links trifft vorne Geclippten');
// Nicht von hinten
ok(missile(-48) === 150, 'Rakete trifft NICHT bei 2px Clip von hinten');
ok(missile(-80) === 150, 'Rakete trifft NICHT klar hinter Schuetzen');
ok(missile(48, -1) === 150, 'Rakete links trifft NICHT von hinten');

// Charge-Ball: kleiner Ball vorne ja, hinten nein (wie bisher)
function charge(foeOff, chargeT) {
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s);
  p.x = 600; p.face = 1; p.charging = true; p.chargeT = chargeT;
  foe.x = p.x + foeOff; foe.y = p.y; foe.vx = 0; foe.vy = 0;
  foe.percent = 150; foe.invuln = 0;
  step(s, [{ special:true, specialPressed:true }, idle], DT);
  for (let i = 0; i < 10; i++) step(s, [idle, idle], DT);
  return foe.percent;
}
ok(charge(34, 0.3) < 150, 'Kleiner Ball trifft 2px Teil-Clip vorne');
ok(charge(-56, 0.3) === 150, 'Kleiner Ball trifft NICHT von hinten (Modellkante hinter Muendung)');
// Voll aufgeladener Ball: ein Stueck hinter mir trifft weiter
ok(charge(-34, 1.2) < 150, 'Grosser Ball (50%) trifft hinter Schuetzen');
ok(charge(-34, 2.4) === 90, 'Voller Ball trifft hinten Geclippten (60%)');
ok(charge(-110, 2.4) === 150, 'Voller Ball trifft nicht weit hinter mir (Modellkante ausser Reichweite)');

// Allgemeine Swept-Box: jede Projektil-Art, Rueckwaerts-Grenze
// am Schuetzenzentrum ausser Charge-Ball
{
  const m = projectileSweptBox({ kind:'missile', x:690, y:100,
    prevX:618, originX:618, vx:620, w:36, h:16 });
  ok(m.x === 618 && m.x + m.w === 708 && m.h === 16,
    'Raketen-Swept ab Schuetzenzentrum bis Raketenfront');
  const g = projectileSweptBox({ kind:'dart', x:690, y:100,
    prevX:618, originX:618, vx:620, w:20, h:10 });
  ok(g.x === 618 && g.h === 10,
    'Sonstiges Projektil: gleiche Clip-Regel');
  const l = projectileSweptBox({ kind:'missile', x:546, y:100,
    prevX:618, originX:618, vx:-620, w:36, h:16 });
  ok(l.x + l.w === 618, 'Links-Rakete endet rueckwaerts am Zentrum');
  const full = chargeSweptBox({ kind:'charge', x:660, y:100,
    prevX:618, originX:618, vx:860, r:62 });
  ok(full.x === 556, 'Voller Ball reicht wie bisher hinter Schuetzen');
  const basic = fs.readFileSync(new URL('../src/basic.js',
    import.meta.url), 'utf8');
  ok(basic.includes('projectileSweptBox(pr)') &&
     basic.includes('Sichtbare Start-/Flugspur'),
    'Alle Projektile + Raketen-Spur nutzen Swept-Regel');
  const html = fs.readFileSync(new URL('../index.html',
    import.meta.url), 'utf8');
  const sw = fs.readFileSync(new URL('../sw.js',
    import.meta.url), 'utf8');
  ok(html.includes('online-169') && sw.includes('online-169'),
    'Cache-Bust online-130');
}
console.log(`projectile-clip tests ${n} ok`);
