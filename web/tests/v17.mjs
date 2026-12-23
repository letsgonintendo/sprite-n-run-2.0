// V17 Rigging: echte Koerperteile, Ganzkoerper-Frames, kein Overlay.
// Plus Transparenz-/Cropping-Audit aller Charakter-PNGs.
import { readFileSync, existsSync, statSync } from 'node:fs';
import * as render from '../src/render.js';
let n = 0;
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } n++; };
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
ok(index.includes('V23.2'), 'V17 Titel');
ok(sw.includes("sprite-n-run-v23-2"), 'Cache v17');
ok(render.RIG_FRAMES.length === 106, '106 Rig-Frames (Zwischenframes)');
for (const need of ['idle0','run0','run3','jump','fall','crouch','punch11',
  'punch23','punch33','up3','down3','charge','special3','shield','parry',
  'hurt','ko','win0','climb0','swim0','pound','back','side','airpunch3','punch16','special6','run7','idle3'])
  ok(render.RIG_FRAMES.includes(need), 'Frame ' + need);
const manifest = JSON.parse(readFileSync(
  new URL('../assets/rig-v18/rig.json', import.meta.url), 'utf8'));
ok(JSON.stringify(manifest.frames) === JSON.stringify(render.RIG_FRAMES),
  'Manifest-Frames = Render-Frames');
const audit = JSON.parse(readFileSync(
  new URL('../assets/rig-v18/audit.json', import.meta.url), 'utf8'));
for (const id of render.V16_CHARACTER_IDS) {
  const sheet = new URL(`../assets/rig-v18/${id}.png`, import.meta.url);
  ok(existsSync(sheet) && statSync(sheet).size > 20000, 'Sheet ' + id);
  ok(existsSync(new URL(`../assets/sprites-v17-clean/${id}.png`, import.meta.url)),
    'Clean-Sprite ' + id);
  const parts = manifest.characters[id].bones;
  for (const part of ['head','torso','upperArmL','foreArmL','upperArmR',
    'foreArmR','thighL','shinL','footL','thighR','shinR','footR'])
    ok(parts.includes(part), `${id} Knochen ${part}`);
  const a = audit[id];
  ok(a && a.bend && a.stats, 'Audit ' + id);
  ok(a.bend.knieExtrem.largestShare >= 0.8, 'Knie-Beugung reisst nicht ' + id);
  ok(a.bend.ellbogenExtrem.largestShare >= 0.8, 'Ellbogen-Beugung reisst nicht ' + id);
}
ok(manifest.characters.mori.bones.includes('chair') &&
   manifest.characters.mori.bones.includes('desk'), 'Mori Stuhl + Schreibtisch/PC');
ok(src.includes('assets/rig-v18/'), 'Render laedt Rig-Sheets');
ok(src.includes('combat && !rig'), 'Kein Overlay-Gliedmassen bei Rig');
ok(src.includes('rigFrameIndex(animName, combat, t, p)'), 'Frame-Wahl im Spiel');
// Frame-Wahl: Kampf schlaegt Bewegung, Phasen waehlen Windup/Strike
ok(render.RIG_FRAMES[render.rigFrameIndex('run', { pose: 'punch1', phase: 0.5 }, 0, {})] === 'punch13', 'Punch-Strike-Frame');
ok(render.RIG_FRAMES[render.rigFrameIndex('run', { pose: 'punch1', phase: 0.1 }, 0, {})] === 'punch10', 'Punch-Windup-Frame');
ok(render.RIG_FRAMES[render.rigFrameIndex('idle', { pose: 'ko', phase: 1 }, 0, {})] === 'ko', 'K.O.-Frame');
ok(render.RIG_FRAMES[render.rigFrameIndex('swim', null, 0, {})].startsWith('swim'), 'Schwimm-Frame');
ok(render.RIG_FRAMES[render.rigFrameIndex('climb', null, 0, {})] === 'back', 'Klettern = Rueckansicht');
ok(render.RIG_FRAMES[render.rigFrameIndex('jump', { pose: 'punch1', phase: 0.5 }, 0, { grounded: false })] === 'airpunch3', 'Luftkampf-Frame');
ok(render.RIG_FRAMES[render.rigFrameIndex('run', { pose: 'punch1', phase: 0.9 }, 0, {})] === 'punch16', 'Recovery-Frame');
const gameSrc = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
const configSrc = readFileSync(new URL('../src/config.js', import.meta.url), 'utf8');
ok(gameSrc.includes('pendingPunch') && gameSrc.includes('punchWindup'), 'Angriffs-Startup lesbar');
ok(configSrc.includes('groundAcceleration: 2760'), 'Traegheit Boden');
for (const id of render.V16_CHARACTER_IDS)
  for (const v of ['back', 'side'])
    ok(existsSync(new URL(`../assets/views-v17/${id}-${v}.png`, import.meta.url)), `${id} ${v}-Ansicht`);
ok(gameSrc.includes('whiffPunish') && gameSrc.includes('WHIFF-PUNISH'), 'Whiff-Punish belohnt');
ok(gameSrc.includes('dodgeTimer=0.18') && gameSrc.includes('dodgeCooldown=0.9'), 'Air-Dodge mit Cooldown');
ok(gameSrc.includes('Angriff bricht Schild'), 'Schild nur verteidigend');
const controlsSrc = readFileSync(new URL('../src/controls.js', import.meta.url), 'utf8');
ok(controlsSrc.includes("'shield'") && controlsSrc.includes("1: 'shield'") &&
   controlsSrc.includes("SHIELD: 'shield'"), 'Schild eigene Taste Pad/Touch, getrennt von Sprung');
ok(gameSrc.includes('QUICK HINTEN') && gameSrc.includes('LUFT-QUICK'), 'Quick vorne/hinten/oben/unten + Luft-Variation');
ok(gameSrc.includes('heavyDirectional') && gameSrc.includes('HEAVY OBEN') && gameSrc.includes('HEILIGE WELLE'), 'Heavy oben Extra-Sprung, unten Welle');
ok(gameSrc.includes('Heavy-Recovery'), 'Heavy ohne Ability-Cooldown, nur Recovery');
ok(controlsSrc.includes('Schnellangriff (Quick)') && controlsSrc.includes('Heavy Attack'), 'Mapping Quick/Heavy benannt');
console.log(`\nV17: ${n} ok`);
