// V51-Kandidat (lokal vorbereitet, NICHT live): Bot-Schild hing fest.
// Fehler: botControlBrain setzte input.shield/shieldPressed bei der
// Antizipation (Gegner im Punch-Startup), loeschte beides aber nie.
// Ein einziger Block = Dauer-Schildfenster am Boden (pushTimer wurde
// endlos aufgefrischt) + Auto-Air-Dodge alle 0,9s ohne neuen Druck.
// Ausserdem fehlte 'shield' im Human-Input-Limiter (5. Button frei).
// Fix: shieldPressed nur Druck-Frame, shield nur bis zum naechsten
// Think, shield zaehlt im Limiter mit.
import { createMatch, updateMatch, blankInput, limitBotInput, HUMAN_LIMITS } from '../src/game.js';

const DT = 1 / 120;
let ok = 0;
const t = (c, m) => { if (!c) throw new Error(m); ok++; };
const inp = o => Object.assign(blankInput(), o);

// 1) Antizipation triggert noch, loest aber von selbst wieder.
{
  const m = createMatch({ mode: 'cpu', botLevel: 10, course: 'grassland', seed: 1,
    lives: Infinity, characters: ['astronaut', 'ninja'] });
  m.state = 'playing'; m.countdown = 0; m.enemies = []; m.looseStars = [];
  const [a, bot] = m.players;
  bot.x = a.x + 110; bot.y = a.y; bot.vx = 0; bot.vy = 0; bot.grounded = true;
  bot.botThink = 0; bot.spawnProtectTimer = 0; a.spawnProtectTimer = 0;
  a.pendingPunch = { timer: 0.07, charge: 0 }; a.punchCooldown = 0.42;
  a.facing = 1; bot.facing = -1;
  let shieldAt = -1, releaseAt = -1, pressedFrames = 0;
  for (let i = 0; i < 120; i++) {
    updateMatch(m, [blankInput(), blankInput()], DT);
    if (bot.botInput.shieldPressed) pressedFrames++;
    if (shieldAt < 0 && bot.botInput.shield) shieldAt = i;
    if (shieldAt >= 0 && releaseAt < 0 && !bot.botInput.shield) releaseAt = i;
  }
  t(shieldAt === 0, 'Antizipations-Schild triggert sofort, shieldAt=' + shieldAt);
  t(releaseAt > shieldAt && releaseAt - shieldAt <= 20,
    'Schild loest bis zum naechsten Think, releaseAt=' + releaseAt);
  t(pressedFrames <= 1, 'shieldPressed nur Druck-Frame, frames=' + pressedFrames);
  t(!bot.botInput.shield && !bot.botInput.shieldPressed, 'kein haengender Schild nach 1s');

  // 2) Danach in der Luft: kein Auto-Dodge ohne neuen Druck.
  bot.y -= 260; bot.vy = 0; bot.grounded = false;
  let dodges = 0;
  for (let i = 0; i < 240; i++) {
    const before = m.events.length;
    updateMatch(m, [blankInput(), blankInput()], DT);
    dodges += m.events.slice(before).filter(e => e.type === 'dodge' && e.player === 1).length;
  }
  t(dodges === 0, 'kein Auto-Air-Dodge nach einem Block, dodges=' + dodges);
}

// 3) Limiter: Schild ist ein normaler Button (max. 4 gehalten,
//    max. 2 neue Druecke), kein freier 5. Button.
{
  const m = createMatch({ mode: 'bot', botLevel: 10, course: 'grassland', seed: 2, lives: Infinity });
  m.state = 'playing'; m.countdown = 0;
  const crazy = inp({ jump: true, jumpPressed: true, shield: true, shieldPressed: true,
    push: true, pushPressed: true, action: true, actionPressed: true,
    pound: true, poundPressed: true, item: true, itemPressed: true, run: true });
  limitBotInput(m, m.players[0], crazy, DT);
  const held = ['jump', 'shield', 'push', 'action', 'pound', 'item', 'run', 'longJump']
    .filter(b => crazy[b]).length;
  t(held <= HUMAN_LIMITS.maxButtons, 'Limiter inkl. Schild: max 4 Buttons, held=' + held);
  t(m.players[0].botAudit.maxNewPresses <= HUMAN_LIMITS.maxNewPresses,
    'Limiter inkl. Schild: max 2 neue Druecke');
}

// 4) Bot-vs-Bot L7 (Leons Standard-CPU): Schild nur kurz, nie Dauerzustand.
{
  const m = createMatch({ mode: 'bot', botLevel: 7, course: 'grassland', seed: 1,
    lives: Infinity, characters: ['eduard', 'waldlaeuferin'] });
  m.state = 'playing'; m.countdown = 0;
  let shieldFrames = 0, pressedFrames = 0, frames = 0;
  for (let i = 0; i < 120 * 20; i++) {
    updateMatch(m, [blankInput(), blankInput()], DT);
    if (m.state !== 'playing') { m.state = 'playing'; m.countdown = 0; }
    for (const p of m.players) {
      frames++;
      if (p.botInput.shield) shieldFrames++;
      if (p.botInput.shieldPressed) pressedFrames++;
    }
  }
  t(shieldFrames / frames < 0.02,
    `Schild kein Dauerzustand: ${shieldFrames}/${frames} Frames`);
  t(pressedFrames <= shieldFrames,
    `Pressed-Frames <= Schild-Frames: ${pressedFrames} <= ${shieldFrames}`);
  console.log('v51 bot-vs-bot shieldFrames', shieldFrames, 'pressedFrames', pressedFrames, 'frames', frames);
}

console.log('v51', ok, 'ok');

// 5) V51 Hitbox = Visual: alle 16, Quick/Heavy alle Richtungen.
// Endpoint bei reach01=1 exakt Center + Richtung * range.
{
  const { attackHitSpec, startAttackVisual, attackVisualState,
    projectileHitRadius, PROJECTILE_HIT_RADIUS_V51, HIT_VISUAL_V51,
    GRENADE_HIT_RADIUS_V51, GRENADE_BLAST_RADIUS_V51, NUKE_BLAST_RADIUS_V51 } =
    await import('../src/game.js');
  const render = await import('../src/render.js');
  const chars = ['leon','mori','eduard','astronaut','ninja','cowboy','waldlaeuferin',
    'piratin','ritter','roboter','magierin','samurai','wikingerin','detektiv',
    'rennfahrerin','cyberpunk'];
  t(HIT_VISUAL_V51.quickDuration > 0.34 && HIT_VISUAL_V51.heavyDuration > 0.5,
    'Schlag-Animationen verlaengert');
  for (const id of chars) {
    for (const kind of ['quickFront','quickBack','quickUp','quickDown',
      'heavyUp','heavyDown','heavyWave','heavySide','grab']) {
      const spec = attackHitSpec(id, kind);
      const p = { character:id, x:1000, y:500, w:44, h:72, facing:1 };
      startAttackVisual(p, kind, kind.endsWith('Up') ? -1 : kind.endsWith('Down') ? 1 : 0);
      p.attackVisual.timer = spec.duration - spec.activeAt; // aktiver Frame
      const st = attackVisualState(p);
      t(st.reach01 === 1, `${id} ${kind} reach01=1 im Treffer-Frame`);
      const geo = render.__v9Visual.strikeVisualGeometry(p, 0);
      const dist = kind === 'heavyWave' ? geo.range :
        Math.hypot(geo.endpoint.x - geo.cx, geo.endpoint.y - geo.cy);
      t(Math.abs(dist - spec.range) < 0.001,
        `${id} ${kind} Objektspitze=${dist} Hitbox=${spec.range}`);
      t(spec.halfCross > 0 && spec.duration >= 0.46, `${id} ${kind} lesbar`);
    }
  }
  for (const [type, r] of Object.entries(PROJECTILE_HIT_RADIUS_V51))
    t(projectileHitRadius(type) === r && r * 2 >= 28, `Projektil ${type} Durchmesser=Hitbox`);
  t(GRENADE_HIT_RADIUS_V51 === 15 && GRENADE_BLAST_RADIUS_V51 === 125 &&
    NUKE_BLAST_RADIUS_V51 === 216, 'Granate/Nuke Radius = Visual');
  const renderSrc = await import('node:fs').then(fs =>
    fs.readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'));
  t(renderSrc.includes('hitR*2') && renderSrc.includes('NUKE_BLAST_RADIUS_V51') &&
    renderSrc.includes('drawStrikeVisual'), 'Renderer nutzt Hitbox-Quelle');
}
console.log('v51 hitbox=visual ok');

// 6) Echte Simulation: Opfer an der sichtbaren Spitze wird getroffen,
// knapp ausserhalb nicht (Quick vorne + Heavy oben).
{
  const { attackHitSpec, startAttackVisual } = await import('../src/game.js');
  for (const [kind, dx, dy] of [['quickFront', 1, 0], ['heavyUp', 0, -1]]) {
    for (const inside of [true, false]) {
      const m = createMatch({ mode:'local', course:'grassland', seed:3,
        lives:Infinity, characters:['leon','ninja'] });
      m.state='playing'; m.countdown=0; m.enemies=[]; m.looseStars=[];
      const [a,b]=m.players, spec=attackHitSpec('leon',kind);
      a.x=1000; a.y=500; a.facing=1; a.vx=a.vy=0; a.grounded=true;
      a.spawnProtectTimer=0; b.spawnProtectTimer=0; b.invulnTimer=0;
      const d=spec.range+(inside?-2:28);
      b.x=a.x+dx*d; b.y=a.y+dy*d; b.vx=b.vy=0; b.grounded=true;
      startAttackVisual(a,kind,dy);
      if(kind==='quickFront') a.pendingPunch={timer:0.001,charge:0};
      else a.pendingHeavy={timer:0.001,dir:-1};
      const before=b.stun;
      for(let i=0;i<4;i++) updateMatch(m,[blankInput(),blankInput()],DT);
      t(inside ? b.stun>before : b.stun===before,
        `${kind} Grenze inside=${inside} stun=${b.stun}`);
    }
  }
}
console.log('v51 boundary simulation ok');
