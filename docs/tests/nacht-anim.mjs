// Nacht-Lauf 2026-12-29: Bot vertikal festhaengen, Laufphase
// distanzbasiert, Landepuls, neue Sounds verdrahtet.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step } from '../src/basic.js';
const root = new URL('../', import.meta.url).pathname;
const basic = fs.readFileSync(root + 'src/basic.js', 'utf8');
const menus = fs.readFileSync(root + 'src/menus.js', 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const DT = 1 / 120;
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,special:false,
  specialPressed:false,shield:false,shieldPressed:false,
  grab:false,grabPressed:false,pound:false,poundPressed:false,
  sprintPressed:false };

// Laufphase waechst mit Strecke, Richtung kehrt sie um
{
  const s = makeState('2p', { enemyCount: 0 });
  const p = s.players[0];
  for (let i = 0; i < 60; i++) step(s, [idle, idle], DT);
  const ph0 = p.runPhase || 0;
  for (let i = 0; i < 120; i++) step(s, [{ ...idle, right: true }, idle], DT);
  ok((p.runPhase || 0) > ph0 + 2, 'Laufphase distanzbasiert vorwaerts');
  ok(basic.includes('p.runPhase') && basic.includes('_visRunAmp'),
    'Run-Phase + weiche Amplitude im Draw');
  ok(!basic.includes('Math.sin(state.t * (9 + Math.abs(p.vx)'),
    'Keine state.t-Laufphase mehr (Phasensprung bei Tempo)');
}
// Landepuls nach hartem Fall, klingt ab
{
  const s = makeState('2p', { enemyCount: 0 });
  const p = s.players[0];
  for (let i = 0; i < 60; i++) step(s, [idle, idle], DT);
  p.y -= 420; p.grounded = false; p.vy = 0;
  let maxPulse = 0;
  for (let i = 0; i < 240; i++) {
    step(s, [idle, idle], DT);
    maxPulse = Math.max(maxPulse, p.landPulse || 0);
  }
  ok(maxPulse > 0.15, 'Landepuls nach Fall: ' + maxPulse.toFixed(2));
  ok((p.landPulse || 0) < maxPulse, 'Landepuls klingt ab');
}
// Neue Sound-Arten: Spec + Verdrahtung
for (const kind of ['wallslide','sprinton','sprintoff','cankick',
  'canstun','throw','missile','bomb','chargestore'])
  ok(basic.includes(kind + ':[') &&
     basic.includes("bumpMoveSound(state, '" + kind + "')"),
     'Sound verdrahtet: ' + kind);
ok(menus.includes("playMenuSound('nav')") &&
   menus.includes("playMenuSound('pause')") &&
   menus.includes("playMenuSound('resume')"),
   'Menue-Navigation/Pause/Resume-Sounds');
ok(menus.includes("music.jingle('win')") &&
   !menus.includes("music.jingle('start')") &&
   basic.includes('playStartBing') &&
   basic.includes('snr-game-start'),
   'Winner-Jingle; Spielmusik erst exakt Start-Bing');
ok(basic.includes('visK(18)') && basic.includes('_visAir'),
   'Frame-unabhaengiges Blending + Luft-Pose-Blend');
console.log('nacht-anim:', n, 'ok');
