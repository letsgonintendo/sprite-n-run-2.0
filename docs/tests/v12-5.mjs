// V12.5: cooler trio designs (Leon/Mori/Eduard), Mori always at his
// desk on his chair rolling around (every frame), render overlays.
import { readFileSync } from 'node:fs';
import { CHARACTERS as PIXEL, PALETTES } from '../src/pixelart.js';
import { CHARACTERS, MOVEMENT_PROFILES } from '../src/config.js';

let passed = 0, failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) { passed++; console.log('  ok', name); }
  else { failed++; console.log('  FAIL', name, extra); }
};

const FRAMES = ['idle','walkA','walkB','runA','runB','skid','jump','fall',
  'spinA','spinB','wall','crouch','sneakA','sneakB','pound','stun','win',
  'land','push','drink','climb','select'];
const count = (rows, ch) => rows.join('').split(ch).length - 1;
const region = (rows, x0, x1, y0, y1, ch) => {
  let n = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++)
    if (rows[y] && rows[y][x] === ch) n++;
  return n;
};

// Trio present, foreground, all frames 30x36 with known palette keys.
for (const id of ['leon', 'mori', 'eduard']) {
  const c = PIXEL[id];
  check(`${id} frames complete`, !!c && FRAMES.every(f => c.frames[f]?.length === 36
    && c.frames[f].every(r => r.length === 30)));
  const unknown = new Set(FRAMES.flatMap(f => [...c.frames[f].join('')]))
    .difference(new Set(['.', ...Object.keys(PALETTES[id])]));
  check(`${id} palette keys known`, unknown.size === 0, [...unknown].join(','));
  check(`${id} foreground`, CHARACTERS.find(x => x.id === id)?.foreground === true);
}

// Leon: gold halo + cyan visor/circuits in idle/select.
for (const f of ['idle', 'select', 'win']) {
  const rows = PIXEL.leon.frames[f];
  check(`leon ${f} halo gold on top`, region(rows, 4, 25, 0, 3, 'Y') >= 6,
    `Y=${region(rows, 4, 25, 0, 3, 'Y')}`);
  check(`leon ${f} cyan tech details`, count(rows, 'E') >= 8, `E=${count(rows, 'E')}`);
}

// Eduard: red briefs + gold waistband/chain, bare chest.
for (const f of ['idle', 'select', 'runA']) {
  const rows = PIXEL.eduard.frames[f];
  check(`eduard ${f} red briefs`, region(rows, 6, 23, 24, 29, 'B') >= 20,
    `B=${region(rows, 6, 23, 24, 29, 'B')}`);
  check(`eduard ${f} gold chain/waistband`, count(rows, 'Y') >= 10, `Y=${count(rows, 'Y')}`);
}

// Mori: desk rig in EVERY frame — monitor screen (E, left), desktop LED
// edge + desk panel (lower rows), caster wheels at the bottom. Pound is
// vertically flipped, so check the flipped band there.
for (const f of FRAMES) {
  const rows = PIXEL.mori.frames[f];
  if (f === 'pound') {
    check('mori pound still at desk (flipped)',
      region(rows, 0, 29, 5, 9, 'J') >= 10 && count(rows, 'E') >= 15,
      `J=${region(rows, 0, 29, 5, 9, 'J')} E=${count(rows, 'E')}`);
    continue;
  }
  const dy = f === 'jump' || f === 'fall' || f === 'win' ? -2 : 0;
  check(`mori ${f} monitor screen`, region(rows, 0, 10, 13 + dy, 23 + dy, 'E') >= 25,
    `E=${region(rows, 0, 10, 13 + dy, 23 + dy, 'E')}`);
  check(`mori ${f} desktop + panel`, region(rows, 0, 29, 22, 35, 'J') >= 10
    && region(rows, 0, 29, 22, 35, 'E') >= 20,
    `J=${region(rows, 0, 29, 22, 35, 'J')} E=${region(rows, 0, 29, 22, 35, 'E')}`);
  check(`mori ${f} caster wheels`, region(rows, 0, 29, 33 + dy, 35 + dy, 'E') >= 3,
    `E=${region(rows, 0, 29, 33 + dy, 35 + dy, 'E')}`);
}
// Wheel spokes rotate between walk/run frames (rolling reads in motion).
check('mori wheel spokes differ walkA/walkB',
  PIXEL.mori.frames.walkA.slice(33).join() !== PIXEL.mori.frames.walkB.slice(33).join());
// No standing legs: bottom rows are desk/wheels, no shoe blocks (D).
check('mori no standing shoes', region(PIXEL.mori.frames.idle, 0, 29, 30, 35, 'D') === 0);
// Movement profile: rolls fast, sluggish accel (chair inertia), fair band.
const mp = MOVEMENT_PROFILES.mori;
check('mori rolling profile', mp.speed > 1 && mp.accel < 0.9 && mp.jump < 1
  && /Schreibtisch|rollt/.test(mp.strengths), JSON.stringify(mp));
check('mori desc says always at desk',
  /immer am Schreibtisch/.test(CHARACTERS.find(c => c.id === 'mori').desc));

// Render overlays wired: halo pulse, mori rolling tilt + screen flicker
// + rotating casters, eduard flex sparkles.
const render = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
for (const [name, needle] of [
  ['leon halo overlay', "base==='leon'"],
  ['mori rolling tilt', "base === 'mori' && p.grounded"],
  ['mori desk flies', "base === 'mori' && !p.grounded"],
  ['mori screen flicker', 'emotionColor'],
  ['mori caster spokes', 'caster spokes'],
  ['eduard flex sparkles', 'flex sparkles'],
]) check(`render: ${name}`, render.includes(needle));

const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
check('version 12.7', index.includes('V12.7'));

console.log(`\nV12.5: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
