// V13.2 (Leon): Cooldown-Anzeige, minimalistische Map mit
// Spieler-Icons, alle Gegner mit einem Treffer zu toeten (1 HP).
import { readFileSync } from 'node:fs';
import { createMatch, updateMatch, blankInput, limitBotInput, HUMAN_LIMITS } from '../src/game.js';
import { DEFAULT_PAD_MAP, DEFAULT_TOUCH_MAP, DEFAULT_KEY_MAP_LEFT, CORE_BUTTONS } from '../src/controls.js';
import { cooldownState } from '../src/render.js';

let passed = 0, failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
};
const DT = 1 / 120;
const inp = o => Object.assign(blankInput(), o);
function playing(opts = {}) {
  const m = createMatch({ mode: 'local', course: 'grassland', seed: 7, lives: Infinity, ...opts });
  m.state = 'playing'; m.countdown = 0;
  m.players.forEach(p => { p.spawnProtectTimer = 0; });
  return m;
}
function run(m, sec, fn = () => [blankInput(), blankInput()]) {
  const ev = [];
  for (let i = 0; i < Math.round(sec / DT); i++) {
    updateMatch(m, fn(i * DT, i), DT);
    ev.push(...m.events); m.events.length = 0;
  }
  return ev;
}
const TYPES = ['walker', 'turtle', 'spiky', 'flyer', 'ghost', 'plant', 'lavaBubble'];
function addEnemy(m, type, x, y) {
  const e = { type, x, y, w: 42, h: 42, vx: 0, vy: 0, dir: -1, state: 'walk',
    animTime: 0, respawnTimer: 0, shellTimer: 0, grounded: true,
    spawnX: x, spawnY: y, phase: 0, frozen: false, frozenTimer: 0,
    exposed: 1, waitTimer: 0, biteTimer: 0, biteCooldown: 0,
    biteHitDone: false, lungeDir: 1, knockTimer: 0, knockVx: 0, hp: 1, deathTimer: 0 };
  m.enemies = [e];
  return e;
}

console.log('Cooldown-Anzeige (cooldownState)');
{
  const leon = { character: 'leon', signatureCooldown: 3, pushCooldown: 0 };
  const st = cooldownState(leon);
  check('Signatur-Eintrag mit Icon/Restzeit/Fuellstand',
    st[0].key === 'signature' && st[0].remaining === 3 && st[0].max >= 3 &&
    Math.abs(st[0].frac - 0.5) < 0.01 && !st[0].ready && !!st[0].icon);
  check('Schild bereit', st[1].key === 'shield' && st[1].ready && st[1].frac === 1);
  const mori = cooldownState({ character: 'mori', signatureCooldown: 0, nukeCooldown: 2, dodgeCooldown: 0.45 });
  check('Mori Nuke Heavy-Recovery 2/4', mori[0].label === 'Nuke' && mori[0].max === 4 && Math.abs(mori[0].frac - 0.5) < 0.01);
  check('Schild laeuft', Math.abs(mori[1].frac - 0.5) < 0.01 && !mori[1].ready);
  const edu = cooldownState({ character: 'eduard', signatureCooldown: 0, eduardFormCooldown: 3, eduardFormPeak: 3, pushCooldown: 0 });
  check('Eduard Form-CD 3/6', edu[0].label === 'Pump-Form' && edu[0].max === 6 && Math.abs(edu[0].frac - 0.5) < 0.01);
  const item = cooldownState({ character: 'ninja', signatureCooldown: 0, pushCooldown: 0, ability: 'shuriken', ammo: 3 });
  check('Ninja-Stern-Ladungen', item.some(e => e.key === 'item' && e.count === 3 && e.frac === 0.5));
  const glider = cooldownState({ character: 'ninja', signatureCooldown: 0, pushCooldown: 0, ability: 'glider', gliderEnergy: 40 });
  check('Gleiter-Energie', glider.some(e => e.key === 'item' && Math.abs(e.frac - 0.4) < 0.01));
  const charge = cooldownState({ character: 'ninja', signatureCooldown: 0, pushCooldown: 0, chargeLevel: 0.5 });
  check('Charge-Fuellstand', charge.some(e => e.key === 'charge' && e.frac === 0.5 && e.charging));
  check('bereit wenn CD 0', cooldownState({ character: 'leon', signatureCooldown: 0, pushCooldown: 0 })[0].ready);
}
{
  // Bereit-Event feuert einmal beim Ablauf (Sound + Aufblitzen).
  const m = playing({ characters: ['leon', 'ninja'] });
  m.enemies = [];
  m.players[0].signatureCooldown = 1.2;
  m.players[1].x = 3000;
  const ev = run(m, 1.5);
  check('cooldownReady-Event + BEREIT-Floater',
    ev.filter(e => e.type === 'cooldownReady').length === 1);
}

console.log('Gegner 1 HP: Stomp toetet jeden Typ');
for (const type of TYPES) {
  const m = playing({ characters: ['astronaut', 'ninja'] });
  const p = m.players[0]; m.players[1].x = 3500;
  const e = addEnemy(m, type, 1000, 582);
  if (type === 'plant') { e.spawnY = 582; e.phase = 0.6; e.exposed = 1; }
  if (type === 'lavaBubble') { e.spawnY = 640; e.y = 500; e.vy = 0; e.waitTimer = 9; }
  p.x = 1000; p.y = (type === 'lavaBubble' ? 500 : 582) - p.h + 8; p.vy = 600; p.vx = 0; p.grounded = false;
  const ev = run(m, 0.1);
  check(`Stomp killt ${type}`, e.state === 'dead' && e.hp === 0 && e.deathTimer > 0,
    `${e.state} hp=${e.hp}`);
  check(`enemyDown-Event ${type}`, ev.some(x => x.type === 'enemyDown' && x.enemy === type));
}
{
  // Turtle wird NICHT mehr zum Panzer.
  const m = playing({ characters: ['astronaut', 'ninja'] });
  const p = m.players[0]; m.players[1].x = 3500;
  const e = addEnemy(m, 'turtle', 1000, 582);
  p.x = 1000; p.y = 582 - p.h + 8; p.vy = 600; p.grounded = false;
  run(m, 0.1);
  check('Turtle kein Panzer mehr', e.state === 'dead');
}
{
  // Seitenkontakt bleibt gefaehrlich (Gegner trifft Spieler).
  const m = playing({ characters: ['astronaut', 'ninja'] });
  const p = m.players[0]; m.players[1].x = 3500;
  const e = addEnemy(m, 'walker', 1000, 582);
  p.x = 982; p.y = 624 - p.h; p.vy = 0; p.vx = 0; p.grounded = true; p.invulnTimer = 0;
  const ev = run(m, 0.1);
  check('Seitenkontakt schadet Spieler, Gegner lebt',
    e.state !== 'dead' && ev.some(x => x.type === 'hurt' || x.type === 'death'),
    ev.map(x => x.type).join(','));
}

console.log('Gegner 1 HP: Punch / Projektil / Signatur');
{
  // Punch killt Gegner vor dem Spieler (auch ohne Spieler-Ziel).
  const m = playing({ characters: ['mori', 'ninja'] });
  const p = m.players[0]; m.players[1].x = 3500;
  p.x = 1000; p.y = 520; p.facing = 1; p.grounded = true;
  const e = addEnemy(m, 'spiky', 1060, 540);
  run(m, 0.05, (t, i) => [inp({ push: i === 0, pushPressed: i === 0 }), blankInput()]);
  run(m, 0.2, () => [blankInput(), blankInput()]); // Release = Punch
  check('Punch killt Spiky', e.state === 'dead', e.state);
}
for (const [kind, type] of [['shuriken', 'ghost'], ['shuriken', 'lavaBubble'], ['frost', 'walker'], ['frost', 'ghost']]) {
  const m = playing({ characters: ['ninja', 'astronaut'] });
  m.players[0].x = 600; m.players[1].x = 3500;
  const e = addEnemy(m, type, 1000, 500);
  m.projectiles.push({ type: kind, x: 985, y: kind === 'frost' ? 505 : 521, w: 26, h: 26, vx: 800, vy: 0,
    owner: 0, life: 2, bounces: 2, grounded: false, rot: 0, gravity: 0 });
  run(m, 0.2);
  check(`${kind} killt ${type} (keine Immunität/Einfrieren)`,
    e.state === 'dead' && !e.frozenTimer, `${e.state} frozen=${e.frozenTimer}`);
}
{
  // Leon-Kette ohne Spieler in Reichweite killt Gegner.
  const m = playing({ characters: ['leon', 'ninja'] });
  const p = m.players[0];
  p.x = 1000; p.y = 520; p.facing = 1; p.grounded = true;
  m.players[1].x = 3900; m.players[1].y = 520;
  const e = addEnemy(m, 'ghost', 1250, 530);
  run(m, 0.1, (t, i) => [inp({ action: i === 0, actionPressed: i === 0 }), blankInput()]);
  check('Leon-Kette killt Gegner ohne Spieler-Ziel', e.state === 'dead', e.state);
  check('Ketten-Heavy-Recovery gesetzt', p.signatureCooldown > 2, `${p.signatureCooldown}`);
}
{
  // Tod-Animation laeuft ab, Respawn danach wie bisher.
  const m = playing({ characters: ['astronaut', 'ninja'] });
  const e = addEnemy(m, 'walker', 1000, 500);
  e.state = 'dead'; e.hp = 0; e.deathTimer = 0.45; e.respawnTimer = 8;
  run(m, 0.6);
  check('deathTimer laeuft auf 0', e.deathTimer === 0 && e.state === 'dead');
}

console.log('Map/Minimap/Cooldown-Render (Quelltext)');
{
  const render = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  const mini = render.slice(render.indexOf('function drawMinimap'), render.indexOf('function drawOverlays'));
  check('Minimap: Spieler-Icons statt Punkte', mini.includes('drawPlayerIcon'));
  check('Minimap: keine Muenzen/Items/Gegner-Punkte mehr',
    !mini.includes('match.coins') && !mini.includes('match.powerups') && !mini.includes('match.enemies'));
  check('Minimap: keine Plattformen, Terrain-Linie + Ranken',
    mini.includes('Terrain as one clean silhouette') && mini.includes('climbables'));
  check('Cooldown-Scheiben im HUD (1-2P, 4P, Face)',
    (render.match(/drawCooldowns\(c, match/g) || []).length >= 3);
  const preview = render.slice(render.indexOf('const drawMapPreviews'), render.indexOf('if (face) {', render.indexOf('const drawMapPreviews')));
  check('Map-Preview: Spieler-Icons + DU-Label',
    preview.includes('drawPlayerIcon') && preview.includes("'DU'"));
  check('Map-Preview: keine Muenzen/Fragezeichen/Portale',
    !preview.includes('match.coins') && !preview.includes("sol.type==='question'") && !preview.includes("sol.type==='pipe'"));
  check('Map-Preview: Ranken + Seil-Arrow + Gegner-Punkte sparsam',
    preview.includes('climbables') && preview.includes('ropeArrow') && preview.includes('match.enemies'));
  check('Tod-Animation im Renderer', render.includes('deathFrac'));
  const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  check('Version V17 + Cache v17', index.includes('V23.2') && sw.includes('sprite-n-run-v23-2'));
}

// --- V13.2 Hit-Feedback (Smash-Prinzipien) + minimales Mapping +
// menschliche Bot-Input-Grenzen ---
{
  // Combo-Zaehler + eskalierendes Feedback bei Treffern in Serie.
  const m = playing();
  const [a, b] = m.players;
  b.size = 'big'; b.ability = 'shield';
  let sawCombo = 0;
  for (let k = 0; k < 3; k++) {
    a.x = b.x - 70; a.y = b.y; a.facing = 1; a.vx = 0; a.vy = 0; a.grounded = true;
    b.invulnTimer = 0; b.stun = 0; b.spawnProtectTimer = 0;
    a.punchCooldown = 0;
    run(m, DT, () => [inp({ push: true, pushPressed: true }), blankInput()]);
    const ev = run(m, 0.15); // Quick-Startup
    sawCombo = Math.max(sawCombo, ...ev.filter(e => e.type === 'comboHit').map(e => e.count || 0), 0);
    run(m, 0.3);
  }
  check('Combo-Zaehler zaehlt Treffer in Serie', sawCombo >= 2, 'saw=' + sawCombo);
  check('Hitlag gedeckelt (kein Standbild)', m.hitstopTimer <= 0.08);
  // K.O. loest Slow-Mo + Zoom-Punch aus.
  const m2 = playing();
  const v = m2.players[1];
  v.size = 'small'; v.ability = null; v.x = m2.players[0].x + 60; v.y = m2.players[0].y;
  m2.players[0].facing = 1;
  run(m2, DT, () => [inp({ push: true, pushPressed: true }), blankInput()]);
  run(m2, 0.15);
  check('K.O.-Treffer: Slow-Mo + Zoom-Punch + Shake',
    m2.slowmoTimer > 0 && m2.zoomPunch > 0 && m2.shakePower > 0,
    `slow=${m2.slowmoTimer} zoom=${m2.zoomPunch} shake=${m2.shakePower}`);
  const render = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  check('Renderer: Trauma-Shake + Kamera-Punch + Combo-Zaehler',
    render.includes('trauma * trauma') && render.includes('zoomPunch') && render.includes('KOMBO!'));
  check('Sound-Schichtung Kombo/Damage', main.includes("type === 'punchHit'") && main.includes('comboHit'));
  // Minimales Mapping: Weitsprung EIN Knopf ueberall, Kern-Buttons.
  check('Pad: R/RB/R1 = Weitsprung (1 Knopf), Kombo bleibt Alternative',
    DEFAULT_PAD_MAP[5] === 'longJump' && DEFAULT_PAD_MAP['combo:2+0+5'] === 'longJump');
  check('Touch: X = Weitsprung, ITEM bleibt Item',
    DEFAULT_TOUCH_MAP.X === 'longJump' && DEFAULT_TOUCH_MAP.ITEM === 'item');
  check('Tastatur: R allein = Weitsprung', DEFAULT_KEY_MAP_LEFT.KeyR === 'longJump');
  check('Kern-Buttons = 7 (V17 Schild getrennt)', CORE_BUTTONS.length === 7);
  check('Jump B, Schild A getrennt, Stampf ZL, Quick ZR',
    DEFAULT_PAD_MAP[0] === 'jump' && DEFAULT_PAD_MAP[1] === 'shield' && DEFAULT_PAD_MAP[6] === 'pound' && DEFAULT_PAD_MAP[7] === 'push');
  // Bot-Limiter: menschenunmoegliche Kombos werden entschaerft.
  const m3 = playing({ mode: 'bot', botLevel: 10 });
  const bot = m3.players[0];
  const crazy = inp({ left: true, right: true, up: true, down: true,
    jump: true, jumpPressed: true, push: true, pushPressed: true,
    action: true, actionPressed: true, pound: true, poundPressed: true,
    item: true, itemPressed: true, run: true });
  limitBotInput(m3, bot, crazy, DT);
  const held = ['jump','push','action','pound','item','run','longJump'].filter(b => crazy[b]).length;
  check('Limiter: keine widerspruechlichen Richtungen', !(crazy.left && crazy.right) && !(crazy.up && crazy.down));
  check('Limiter: max 4 Buttons gleichzeitig', held <= HUMAN_LIMITS.maxButtons, 'held=' + held);
  check('Limiter: max 2 neue Druecke pro Schritt', bot.botAudit.maxNewPresses <= 2);
  check('Limiter: Audit protokolliert', bot.botAudit.steps >= 1 && bot.botAudit.contradictions >= 2);
}

console.log(`\nV13.2: ${passed} ok, ${failed} FAIL`);
process.exit(failed ? 1 : 0);
