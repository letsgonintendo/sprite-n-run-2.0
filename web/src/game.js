// Core simulation: DOM-free, deterministic fixed-step friendly.
// Rendering, input devices and audio live outside this module; the core
// emits events (sound cues / floaters) that the shell consumes.
import { PHYS, DEFAULT_OPTIONS, FORM_SIZE, VIEW_W, ROULETTE_ITEMS, ITEM_NAMES, CHARACTERS } from './config.js';
import { COURSES, getCourse } from './courses.js';

export const blankInput = () => ({
  left: false, right: false, jump: false, sneak: false, run: false,
  action: false, item: false, jumpPressed: false, actionPressed: false, itemPressed: false
});

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const approach = (v, target, amount) => v < target ? Math.min(target, v + amount) : Math.max(target, v - amount);
export const center = p => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 });

export function createMatch(options = {}) {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  // Character select: one valid character id per player, always.
  const validChars = CHARACTERS.map(c => c.id);
  opts.characters = [0, 1].map(i =>
    validChars.includes(opts.characters?.[i]) ? opts.characters[i] : DEFAULT_OPTIONS.characters[i]);
  const match = {
    options: opts,
    state: 'countdown', // countdown | playing | roundEnd | matchEnd
    countdown: 3.2,
    roundEndTimer: 0,
    round: 1,
    wins: [0, 0],
    course: null,
    players: [],
    star: { x: 0, y: 0, active: false, respawnTimer: 0, pulse: 0 },
    looseStars: [], powerups: [], fireballs: [], enemies: [],
    coins: [], solids: [], particles: [], floaters: [], events: [],
    elapsed: 0, contactCooldown: 0, hitstopTimer: 0, shakeTimer: 0,
    roundWinner: null, matchWinner: null, lastStarCollector: null
  };
  startRound(match, true);
  return match;
}

function pickCourse(match) {
  if (match.options.course === 'random') {
    return COURSES[Math.floor(Math.random() * COURSES.length)];
  }
  return getCourse(match.options.course);
}

export function terrainHeightAt(course, x) {
  const wx = ((x % course.width) + course.width) % course.width;
  for (const seg of course.terrain) {
    if (wx >= seg.x1 && wx < seg.x2) {
      if (seg.pit) return Infinity;
      const t = (wx - seg.x1) / (seg.x2 - seg.x1);
      return seg.y1 + (seg.y2 - seg.y1) * t;
    }
  }
  return 624;
}
function hazardAt(course, x) {
  const wx = ((x % course.width) + course.width) % course.width;
  return course.terrain.some(seg => seg.pit && seg.lava && wx >= seg.x1 && wx < seg.x2);
}
// Surface heights inside pits: lava sits just below ground row 13, water a
// little above the lava line so swimmers/floaters rest near ground level.
export const LAVA_Y = 656;
export const WATER_Y = 648;
function pitSegmentAt(course, x) {
  const wx = ((x % course.width) + course.width) % course.width;
  return course.terrain.find(seg => seg.pit && wx >= seg.x1 && wx < seg.x2) || null;
}
const wrapX = (match, x) => ((x % match.course.width) + match.course.width) % match.course.width;
function wrappedDx(match, a, b) {
  let dx = a - b;
  if (dx > match.course.width / 2) dx -= match.course.width;
  if (dx < -match.course.width / 2) dx += match.course.width;
  return dx;
}
export { wrappedDx };

function makePlayer(match, index) {
  const spawnX = match.course.spawns[index];
  const groundY = terrainHeightAt(match.course, spawnX + 22);
  return {
    index, x: spawnX, y: groundY - FORM_SIZE.small.h, w: FORM_SIZE.small.w, h: FORM_SIZE.small.h, vx: 0, vy: 0,
    perfectWindow: 0, chainBoost: 0,
    facing: index === 0 ? 1 : -1, grounded: true, crouching: false, skidding: false,
    score: 0, coins: 0, lives: match.options.lives,
    character: match.options.characters[index],
    // V6 item model: size and ability are independent layers. `form` is a
    // derived field kept in sync for the renderer (see syncForm).
    size: 'small', ability: null, prevSize: null,
    form: 'small', big: false, fire: false, formTimer: 0, shellDashTimer: 0, inWater: false,
    storedItem: null, invincibleTimer: 0, invulnTimer: 0, stun: 0,
    coyote: 0, jumpBuffer: 0, chainTimer: 0, chainStage: 0, currentJumpStage: 0,
    sneakTime: 0, prevSneak: false, prevJump: false,
    flipTimer: 0, flipDuration: 0.01, flipDirection: 1, longJumping: false,
    wallDir: 0, wallTimer: 0, groundPounding: false, poundHover: 0,
    actionCooldown: 0, cameraX: spawnX - 500, cameraY: 0,
    runCycle: 0, animTime: Math.random() * 10, landTimer: 0, jumpTimer: 0,
    lean: 0, wallSliding: false, wallJumpTimer: 0, airTime: 0, camVelX: 0, camVelY: 0, fallSpeedAtLand: 0,
    skidTimer: 0, dustTimer: 0, blinkTimer: 2 + Math.random() * 3, squash: 0,
    anim: { name: 'idle', frame: 0, time: 0 },
    botThink: 0, botJumpCooldown: 0, botInput: blankInput()
  };
}

const ENEMY_SPEED = { walker: 62, turtle: 62, spiky: 55, flyer: 88, ghost: 98, plant: 0, lavaBubble: 0 };
function makeEnemies(course) {
  return course.enemies.map((d, i) => {
    const e = {
      type: d.type, x: d.x, y: 0, w: 42, h: 42,
      vx: 0, vy: 0, dir: -1, state: 'walk', animTime: Math.random() * 6,
      respawnTimer: 0, shellTimer: 0, grounded: true,
      spawnX: d.x, spawnY: 0, phase: (i * 0.37) % 1,
      frozen: false, exposed: 1, waitTimer: 0.6 + ((i * 0.37) % 1) * 1.4
    };
    if (d.type === 'plant') {
      // cy = tile row of the pipe top; the plant is centered on the
      // 2-tile pipe and starts hidden inside it.
      e.spawnX = d.x + 24;
      e.spawnY = (d.cy ?? 11) * 48 - e.h;
      e.exposed = 0;
    } else if (d.type === 'flyer' || d.type === 'ghost') {
      e.spawnY = (d.cy ?? 7) * 48 + 3; // cy = flight row
      e.grounded = false;
    } else if (d.type === 'lavaBubble') {
      e.spawnY = LAVA_Y - e.h + 10; // submerged in the lava pit
      e.grounded = false;
    } else {
      const gy = terrainHeightAt(course, d.x + 20);
      e.spawnY = (gy === Infinity ? 624 : gy) - e.h;
    }
    e.x = e.spawnX;
    e.y = d.type === 'plant' ? e.spawnY + e.h : e.spawnY;
    e.vx = e.dir * (ENEMY_SPEED[d.type] || 0);
    return e;
  });
}
function resetEnemy(e) {
  e.x = e.spawnX; e.y = e.type === 'plant' ? e.spawnY + e.h : e.spawnY;
  e.vx = -1 * (ENEMY_SPEED[e.type] || 0); e.vy = 0; e.dir = -1;
  e.state = 'walk'; e.shellTimer = 0; e.frozen = false;
  e.exposed = e.type === 'plant' ? 0 : 1;
  e.grounded = !['flyer', 'ghost', 'lavaBubble'].includes(e.type);
  e.waitTimer = 0.8;
}

export function startRound(match, first = false) {
  if (first || match.options.course === 'random') match.course = pickCourse(match);
  const course = match.course;
  match.players = [makePlayer(match, 0), makePlayer(match, 1)];
  match.solids = course.solids.map((s, i) => ({
    ...s, used: false, bounceT: 0, frozenItem: null, freezeT: 0,
    phase: (i * 0.618) % 1 // golden-ratio offset: neighbouring displays differ
  }));
  match.coins = course.coins.map(c => ({ ...c, taken: false }));
  match.enemies = makeEnemies(course);
  match.looseStars = []; match.powerups = []; match.fireballs = [];
  match.particles = []; match.floaters = [];
  match.contactCooldown = 0; match.hitstopTimer = 0; match.shakeTimer = 0;
  match.roundWinner = null;
  match.state = 'countdown';
  match.countdown = 3.2;
  match.players.forEach(p => { p.cameraX = wrapX(match, center(p).x - VIEW_W / 2); p.cameraY = 0; });
  spawnStar(match, true);
}

function emit(match, type, x = 0, y = 0, text = '', color = '#ffffff') {
  match.events.push({ type, x, y, text, color });
  if (text) match.floaters.push({ x, y, text, color, life: 0.95 });
}
function dustPuff(match, x, y, dir = 0, count = 3, color = 'rgba(255,255,255,.85)') {
  for (let i = 0; i < count; i++) {
    match.particles.push({
      kind: 'dust', x: x + (Math.random() - 0.5) * 22, y: y - Math.random() * 5,
      vx: dir * (30 + Math.random() * 70) + (Math.random() - 0.5) * 40,
      vy: -18 - Math.random() * 42, life: 0.38 + Math.random() * 0.3, maxLife: 0.68,
      color, size: 5 + Math.random() * 7
    });
  }
}
function sparks(match, x, y, color = '#ffe45e', count = 10) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 260;
    match.particles.push({
      kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
      life: 0.28 + Math.random() * 0.25, maxLife: 0.53, color, size: 3 + Math.random() * 3
    });
  }
}
function shockRing(match, x, y, color = 'rgba(255,255,255,.9)') {
  match.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.34, maxLife: 0.34, color, size: 12 });
}
function burst(match, x, y, color, count = 16, speed = 220) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.25 + Math.random() * 0.75);
    match.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 70,
      life: 0.45 + Math.random() * 0.45, maxLife: 0.9, color, size: 3 + Math.random() * 5
    });
  }
}

// The ?-block mini display: cycles all items at options.rouletteRate per
// second. The item visible in the hit moment is the one that comes out.
export function rouletteItemAt(match, solid) {
  if (solid.frozenItem) return solid.frozenItem;
  const rate = match.options.rouletteRate || 7;
  const idx = Math.floor((match.elapsed * rate + solid.phase * ROULETTE_ITEMS.length)) % ROULETTE_ITEMS.length;
  return ROULETTE_ITEMS[(idx + ROULETTE_ITEMS.length) % ROULETTE_ITEMS.length];
}

function spawnStar(match, first = false) {
  let candidates = match.course.starSpawns.filter(point => match.players.every(p => {
    const c = center(p);
    return Math.hypot(wrappedDx(match, point.x, c.x), point.y - c.y) > (first ? 260 : 420);
  }));
  if (!candidates.length) candidates = match.course.starSpawns;
  const point = candidates[Math.floor(Math.random() * candidates.length)];
  match.star = { x: point.x, y: point.y, active: true, respawnTimer: 0, pulse: 0 };
  burst(match, point.x, point.y, '#7dd7ff', 22, 220);
  emit(match, 'starSpawn', point.x, point.y);
}

// Derived form for renderer/compatibility. Priority:
// mega > mini > ability (fire/shell) > big > small.
function derivedForm(p) {
  if (p.size === 'mega') return 'mega';
  if (p.size === 'mini') return 'mini';
  if (p.ability) return p.ability;
  if (p.size === 'big') return 'big';
  return 'small';
}
function syncForm(match, p, fx = false) {
  const form = derivedForm(p);
  const size = FORM_SIZE[form] || FORM_SIZE.small;
  if (!p.crouching) p.y += p.h - size.h;
  p.w = size.w; p.h = size.h; p.form = form;
  p.big = p.size === 'big' || p.size === 'mega';
  p.fire = p.ability === 'fire';
  if (fx) burst(match, center(p).x, center(p).y, '#ffffff', 20, 240);
}

// Item rules (V6): size and ability are separate layers, growing never
// overwrites the ability.
//   mushroom: size mini->small, small->big; ability unchanged
//   fire:     ability='fire', size at least big (mini grows to big)
//   shell:    ability='shell', size at least big
//   mini:     size='mini', ability kept (consistency: shrinking does not
//             erase the ability either; form shows 'mini' first)
//   mega:     size='mega' for 10s, then back to the previous size;
//             ability kept. Picking up items while mega upgrades the
//             size you return to.
function applyItem(match, p, type) {
  const c = center(p);
  if (type === 'mushroom') {
    if (p.size === 'mini') p.size = 'small';
    else if (p.size === 'small') p.size = 'big';
    else if (p.size === 'mega' && p.prevSize !== 'big') p.prevSize = 'big';
    syncForm(match, p, true);
    emit(match, 'powerup', c.x, p.y - 30, 'PILZ!', '#ff8a80');
  } else if (type === 'fire' || type === 'shell') {
    p.ability = type;
    if (p.size === 'small' || p.size === 'mini') p.size = 'big';
    else if (p.size === 'mega') p.prevSize = 'big';
    syncForm(match, p, true);
    emit(match, 'powerup', c.x, p.y - 30, type === 'fire' ? 'FEUERBLUME!' : 'BLAUER PANZER!', type === 'fire' ? '#ffb74d' : '#6be0ff');
  } else if (type === 'mini') {
    p.size = 'mini'; p.prevSize = null; p.formTimer = 0;
    syncForm(match, p, true);
    emit(match, 'powerup', c.x, p.y - 30, 'MINI-PILZ!', '#6be0ff');
  } else if (type === 'mega') {
    if (p.size !== 'mega') p.prevSize = p.size;
    p.size = 'mega'; p.formTimer = 10;
    syncForm(match, p, true);
    match.shakeTimer = 0.3;
    emit(match, 'powerup', c.x, p.y - 30, 'MEGA-PILZ!', '#ff8a80');
  } else if (type === 'starman') {
    p.invincibleTimer = 8;
    emit(match, 'powerup', c.x, p.y - 30, 'SPRITE-POWER!', '#7dd7ff');
  }
}

function pickupItem(match, p, type) {
  // Stored-item slot: an item that gives no immediate benefit (already
  // big, same ability, or a mini-pilz while big/mega) is stored instead
  // of being wasted; anything that helps right now applies at once.
  const storable = ['mushroom', 'fire', 'mini', 'shell'].includes(type);
  let useful = true;
  if (type === 'mushroom') useful = p.size === 'mini' || p.size === 'small' || (p.size === 'mega' && p.prevSize !== 'big');
  else if (type === 'fire' || type === 'shell') useful = p.ability !== type;
  else if (type === 'mini') useful = p.size === 'small';
  if (storable && !useful && !p.storedItem) {
    p.storedItem = type;
    emit(match, 'powerup', center(p).x, p.y - 30, 'ITEM GESPEICHERT', '#bdeaff');
    return;
  }
  applyItem(match, p, type);
}

function spawnPowerup(match, x, y, forPlayer = null, forcedType = null) {
  if (forcedType) {
    match.powerups.push({ x, y, w: 36, h: 36, vx: (forPlayer ? forPlayer.facing : 1) * 85, vy: -150, type: forcedType, life: 12, pulse: 0, grounded: false });
    return;
  }
  const roll = Math.random();
  const losing = forPlayer && match.players[1 - forPlayer.index].score - forPlayer.score >= 2;
  let type;
  if (losing && roll < 0.22) type = 'mega';
  else if (roll < 0.34) type = 'mushroom';
  else if (roll < 0.56) type = 'fire';
  else if (roll < 0.72) type = 'starman';
  else if (roll < 0.86) type = 'mini';
  else type = 'shell';
  match.powerups.push({ x, y, w: 36, h: 36, vx: (Math.random() < 0.5 ? -1 : 1) * 85, vy: 40, type, life: 12, pulse: 0, grounded: false });
}

// One hit peels exactly one layer: ability first (size stays), then
// big/mega shrink to small. Returns true when a layer absorbed the hit.
function absorbHit(match, p) {
  if (p.ability) {
    p.ability = null;
    syncForm(match, p, true);
    p.invulnTimer = Math.max(p.invulnTimer, 1.1);
    emit(match, 'hurt', center(p).x, p.y - 20, 'FÄHIGKEIT VERLOREN!', '#bdeaff');
    return true;
  }
  if (p.size === 'big' || p.size === 'mega') {
    p.size = 'small'; p.prevSize = null; p.formTimer = 0;
    syncForm(match, p, true);
    p.invulnTimer = Math.max(p.invulnTimer, 1.1);
    emit(match, 'hurt', center(p).x, p.y - 20, 'POWER-UP VERLOREN!', '#bdeaff');
    return true;
  }
  return false;
}

// PvP hit (stomp, fireball, contact): layers absorb first, otherwise
// Sprites drop loose. This is the battle core and never costs a life.
export function dropStars(match, p, count, reason = '') {
  if (p.invincibleTimer > 0 || count <= 0) return 0;
  if (absorbHit(match, p)) return 0;
  const actual = Math.min(p.score, count);
  p.score -= actual;
  for (let i = 0; i < actual; i++) {
    match.looseStars.push({
      x: center(p).x, y: p.y - 10,
      vx: (i % 2 === 0 ? -1 : 1) * (150 + Math.random() * 190) + p.vx * 0.35,
      vy: -540 - Math.random() * 130, w: 36, h: 36, grounded: false,
      life: 9, collectDelay: 0.4, owner: p.index,
      pulse: Math.random() * 6
    });
  }
  if (actual > 0) {
    emit(match, 'hurt', center(p).x, p.y - 24, `-${actual} Sprite${reason ? ' ' + reason : ''}`, '#7dd7ff');
    burst(match, center(p).x, center(p).y, '#7dd7ff', 18, 260);
  }
  return actual;
}

// Enemy/hazard hit: layers absorb first; a hit at size small/mini with
// no ability costs a life. Returns 'absorbed' | 'life' | false.
function damagePlayer(match, p, reason = 'AUA!') {
  if (p.invincibleTimer > 0 || p.invulnTimer > 0) return false;
  if (absorbHit(match, p)) return 'absorbed';
  emit(match, 'hurt', center(p).x, p.y - 24, reason, '#ff8a80');
  loseLife(match, p);
  return 'life';
}

function endRound(match, winner) {
  match.roundWinner = winner;
  match.wins[winner.index] += 1;
  match.state = 'roundEnd';
  match.roundEndTimer = 2.8;
  burst(match, center(winner).x, center(winner).y - 40, '#ffd83d', 70, 360);
  emit(match, 'roundWin', center(winner).x, winner.y - 60,
    match.wins[winner.index] >= match.options.roundsToWin ? 'MATCH!' : 'RUNDE GEWONNEN!', '#ffe45e');
}

function awardStar(match, p, x, y) {
  p.score += 1;
  match.lastStarCollector = p.index;
  burst(match, x, y, '#7dd7ff', 34, 330);
  sparks(match, x, y, '#bfeaff', 14);
  shockRing(match, x, y, 'rgba(125,215,255,.85)');
  emit(match, 'starCollect', x, y - 44, `Sprite ${p.score}`, '#7dd7ff');
  if (p.score >= match.options.starsToWin) { endRound(match, p); return; }
  if (p.score === match.options.starsToWin - 1) {
    emit(match, 'matchPoint', center(p).x, p.y - 70, 'LETZTER SPRITE!', '#7dd7ff');
  }
}

function checkCoinPowerup(match, p) {
  if (p.coins >= 8) {
    p.coins -= 8;
    spawnPowerup(match, center(p).x, Math.max(70, p.y - 190), p);
    emit(match, 'powerup', center(p).x, p.y - 46, '8 MÜNZEN: POWER-UP!', '#ffd83d');
  }
}

function botControl(match, p, dt) {
  p.botThink -= dt;
  p.botJumpCooldown -= dt;
  const input = p.botInput;
  input.jumpPressed = false; input.actionPressed = false; input.itemPressed = false;
  if (p.botThink > 0) return input;
  p.botThink = 0.09 + Math.random() * 0.05;
  const c = center(p);
  const opponent = match.players[1 - p.index];
  let target = null;
  for (const loose of match.looseStars) {
    const d = Math.abs(wrappedDx(match, loose.x, c.x));
    if (!target || d < target.d) target = { x: loose.x, y: loose.y, d };
  }
  if (!target && match.star.active) {
    target = { x: match.star.x, y: match.star.y, d: Math.abs(wrappedDx(match, match.star.x, c.x)) };
  }
  if (!target) {
    for (const coin of match.coins) {
      if (coin.taken) continue;
      const d = Math.abs(wrappedDx(match, coin.x, c.x));
      if (!target || d < target.d) target = { x: coin.x, y: coin.y, d };
    }
  }
  if (!target) target = { x: match.course.width / 2, y: 500, d: 9999 };
  const dx = wrappedDx(match, target.x, c.x);
  const dir = dx < -24 ? -1 : dx > 24 ? 1 : 0;
  input.left = dir < 0; input.right = dir > 0;
  input.run = Math.abs(dx) > 170;
  input.sneak = false;
  const groundAhead = terrainHeightAt(match.course, c.x + dir * 78);
  const pitAhead = groundAhead === Infinity;
  const wallAhead = dir !== 0 && match.solids.some(s =>
    Math.abs(wrappedDx(match, s.x + s.w / 2, c.x) - dir * (s.w / 2 + 34)) < 26 &&
    p.y + p.h > s.y + 16 && p.y < s.y + s.h);
  const targetAbove = c.y - target.y > 84 && Math.abs(dx) < 350;
  const blocked = dir !== 0 && Math.abs(p.vx) < 45 && p.grounded;
  if (p.grounded && p.botJumpCooldown <= 0 && (targetAbove || pitAhead || wallAhead || blocked)) {
    input.jump = true; input.jumpPressed = true;
    p.botJumpCooldown = 0.42;
    p.botJumpRelease = 0.16 + Math.random() * 0.14;
  }
  if (p.botJumpRelease !== undefined) {
    p.botJumpRelease -= 0.1;
    if (p.botJumpRelease <= 0) { input.jump = false; p.botJumpRelease = undefined; }
  }
  const enemyAhead = dir !== 0 && match.enemies.some(e =>
    e.state !== 'dead' && (e.type !== 'plant' || e.exposed > 0.35) &&
    wrappedDx(match, e.x + e.w / 2, c.x) * dir > 30 &&
    wrappedDx(match, e.x + e.w / 2, c.x) * dir < 120 &&
    Math.abs((e.y + e.h / 2) - c.y) < 74);
  if (p.grounded && p.botJumpCooldown <= 0 && enemyAhead) {
    input.jump = true; input.jumpPressed = true;
    p.botJumpCooldown = 0.42;
    p.botJumpRelease = 0.18;
  }
  if (p.inWater && p.botJumpCooldown <= 0) {
    input.jump = true; input.jumpPressed = true;
    p.botJumpCooldown = 0.45;
    p.botJumpRelease = 0.12;
  }
  const oc = center(opponent);
  if (!p.grounded && Math.abs(wrappedDx(match, oc.x, c.x)) < 58 && oc.y > c.y + 40 && p.vy > -100) {
    input.sneak = true;
  }
  if (p.fire && p.actionCooldown <= 0 && Math.abs(wrappedDx(match, oc.x, c.x)) < 540 && Math.abs(oc.y - c.y) < 90) {
    p.facing = wrappedDx(match, oc.x, c.x) >= 0 ? 1 : -1;
    input.action = true; input.actionPressed = true;
  } else input.action = false;
  const storedUseful = p.storedItem && (
    (p.storedItem === 'mushroom' && (p.size === 'small' || p.size === 'mini')) ||
    ((p.storedItem === 'fire' || p.storedItem === 'shell') && p.ability !== p.storedItem) ||
    (p.storedItem === 'mini' && p.size === 'small' && Math.abs(dx) < 220));
  if (storedUseful) { input.item = true; input.itemPressed = true; }
  else input.item = false;
  return input;
}

function startFlip(p, direction, duration = 0.52) {
  p.flipTimer = duration; p.flipDuration = duration; p.flipDirection = direction;
}

function stageDust(p) { return Math.abs(p.vx) > 380 ? 5 : 3; }
function tryJump(match, p, input) {
  if (p.jumpBuffer <= 0 || p.stun > 0) return false;
  if (!p.grounded && p.wallTimer > 0 && p.wallDir !== 0) {
    p.jumpBuffer = 0;
    p.vx = -p.wallDir * PHYS.wallJumpVelocityX;
    p.vy = -PHYS.wallJumpVelocity;
    p.facing = -p.wallDir;
    p.currentJumpStage = 0; p.chainStage = 0; p.chainTimer = 0; p.wallTimer = 0;
    p.jumpTimer = 0.22; p.wallJumpTimer = 0.24; p.squash = -0.24; p.wallSliding = false;
    dustPuff(match, center(p).x + p.wallDir * 20, center(p).y, -p.wallDir, 5);
    emit(match, 'jump', center(p).x, p.y - 14, 'WALL JUMP!', '#ffffff');
    return true;
  }
  if (!(p.grounded || p.coyote > 0)) return false;
  const speed = Math.abs(p.vx);
  p.jumpBuffer = 0; p.coyote = 0; p.grounded = false;
  p.longJumping = false; p.groundPounding = false; p.squash = -0.26; p.jumpTimer = 0.22;
  dustPuff(match, center(p).x, p.y + p.h - 2, -p.facing, stageDust(p));
  const jumpScale = p.size === 'mini' ? 1.15 : p.size === 'mega' ? 0.94 : 1;

  if (match.options.customMoves && input.sneak && speed >= PHYS.longJumpMinSpeed) {
    p.currentJumpStage = 0; p.chainStage = 0; p.chainTimer = 0;
    p.vx = p.facing * PHYS.longJumpVelocityX;
    p.vy = -PHYS.longJumpVelocityY;
    p.longJumping = true;
    startFlip(p, p.facing, 0.42);
    emit(match, 'jump', center(p).x, p.y - 18, 'LONG JUMP!', '#bdeaff');
    return true;
  }
  if (match.options.customMoves && input.sneak && speed < PHYS.longJumpMinSpeed) {
    p.currentJumpStage = 3; p.chainStage = 0; p.chainTimer = 0;
    p.vx = -p.facing * 272;
    p.vy = -PHYS.backflipVelocity * jumpScale;
    startFlip(p, -p.facing, 0.62);
    emit(match, 'jump', center(p).x, p.y - 18, 'BACKFLIP!', '#ffd1dc');
    return true;
  }

  let stage = 1;
  if (p.chainTimer > 0 && speed >= PHYS.tripleMinSpeed && p.chainStage >= 1 && p.chainStage < 3) {
    stage = p.chainStage + 1;
  }
  p.currentJumpStage = stage;
  p.chainTimer = 0;
  // Momentum: chained jumps build speed. A jump pressed right at landing
  // (buffered / perfect window) keeps and slightly grows the speed.
  const bonus = PHYS.chainSpeedBonus[stage] || 0;
  if (stage >= 2 && Math.sign(p.vx) === p.facing) {
    let boost = bonus;
    if (p.perfectWindow > 0) boost += PHYS.perfectLandingBoost;
    p.vx = clamp(p.vx + p.facing * boost, -PHYS.maxChainSpeed, PHYS.maxChainSpeed);
    p.chainBoost = Math.abs(p.vx);
    if (p.perfectWindow > 0) emit(match, 'perfect', center(p).x, p.y - 30, 'PERFEKT!', '#7dd7ff');
  }
  p.perfectWindow = 0;
  p.vy = -[PHYS.jumpVelocity, PHYS.doubleJumpVelocity, PHYS.tripleJumpVelocity][stage - 1] * jumpScale;
  if (stage === 3) {
    startFlip(p, p.facing, 0.62);
    emit(match, 'tripleJump', center(p).x, p.y - 18, 'TRIPLE JUMP!', '#ffe45e');
  } else if (stage === 2) {
    emit(match, 'doubleJump', center(p).x, p.y - 14, 'DOUBLE!', '#ffffff');
  } else {
    emit(match, 'jump', center(p).x, p.y);
  }
  return true;
}

function overlapsSolid(match, p, s, offset) {
  const sx = s.x + offset;
  return p.x + p.w > sx && p.x < sx + s.w && p.y + p.h > s.y && p.y < s.y + s.h;
}

// Shared AABB tile collision for every moving body that is not a player:
// power-ups, loose Sprites, fireballs, kicked shells and ground enemies.
// A body is {x, y, w, h, vx, vy, grounded} (top-left). It bounces off
// walls (solids, platform sides, pit/cliff terrain faces), lands on
// terrain/platforms/pipes/blocks, bonks on ceilings, floats in water
// pits and reports lava contact via body.inLava. Nothing falls through.
// opts: gravity, maxFall, wallBounce, bounce (ground restitution),
// minBounce (impact speed needed to bounce), step (ledge step-up px),
// floats (buoyancy in water), groundFriction.
function moveBody(match, body, dt, opts = {}) {
  const course = match.course;
  const gravity = opts.gravity ?? 1600;
  body.hitWall = 0; body.hitCeiling = false; body.impactVy = 0;
  const cx = () => body.x + body.w / 2;
  let seg = pitSegmentAt(course, cx());
  body.inWater = !!(seg && seg.water && body.y + body.h > WATER_Y);
  body.inLava = !!(seg && seg.lava && body.y + body.h > LAVA_Y - 4);
  if (body.inWater) {
    // Water brakes everything; floaters rise back to the surface.
    body.vy = approach(body.vy, opts.floats ? -170 : 130, 1500 * dt);
    body.vx *= Math.max(0, 1 - 1.9 * dt);
  } else if (gravity) {
    body.vy = Math.min(opts.maxFall ?? 900, body.vy + gravity * dt);
  }

  // --- horizontal ---
  const prevLeft = body.x, prevRight = body.x + body.w;
  const startVx = body.vx;
  body.x = wrapX(match, body.x + body.vx * dt);
  if (startVx !== 0) {
    const dir = Math.sign(startVx);
    const resolveWall = (newX) => {
      body.x = wrapX(match, newX);
      body.hitWall = dir;
      body.vx = opts.wallBounce ? -startVx : 0;
    };
    outer:
    for (const s of match.solids) {
      for (const offset of [-course.width, 0, course.width]) {
        if (!overlapsSolid(match, body, s, offset)) continue;
        if (body.y + body.h <= s.y + 10 || body.y >= s.y + s.h - 6) continue;
        if (opts.step && body.vy >= -60 && body.y + body.h - s.y <= opts.step) {
          body.y = s.y - body.h; continue;
        }
        resolveWall(dir > 0 ? s.x + offset - body.w : s.x + offset + s.w);
        break outer;
      }
    }
    if (!body.hitWall) {
      for (const plat of course.platforms) {
        for (const offset of [-course.width, 0, course.width]) {
          const px = plat.x + offset;
          const overlap = body.x + body.w > px && body.x < px + plat.w &&
            body.y + body.h > plat.y + 8 && body.y < plat.y + plat.h - 2;
          if (!overlap) continue;
          // Only a side approach collides; rising through from below or
          // landing on top stays free (one-way platform).
          if (dir > 0 && prevRight <= px + 3) { resolveWall(px - body.w); break; }
          if (dir < 0 && prevLeft >= px + plat.w - 3) { resolveWall(px + plat.w); break; }
        }
        if (body.hitWall) break;
      }
    }
    if (!body.hitWall) {
      // Terrain face: pit walls and island cliffs. Slopes stay walkable
      // because the surface ahead is never 28px above the feet there.
      const edge = dir > 0 ? body.x + body.w + 2 : body.x - 2;
      const gy = terrainHeightAt(course, edge);
      if (gy !== Infinity && body.y + body.h > gy + 28) {
        resolveWall(prevLeft);
      }
    }
  }

  // --- vertical ---
  const wasGrounded = body.grounded;
  const prevBottom = body.y + body.h, prevTop = body.y;
  body.y += body.vy * dt;
  body.grounded = false;
  const land = (surfaceY) => {
    body.y = surfaceY - body.h;
    body.impactVy = body.vy;
    if (opts.bounce && body.vy > (opts.minBounce ?? 240)) {
      body.vy = -body.vy * opts.bounce;
      body.vx *= opts.bounceFriction ?? 1;
    } else {
      body.vy = 0;
      body.grounded = true;
    }
  };
  for (const s of match.solids) {
    for (const offset of [-course.width, 0, course.width]) {
      if (!overlapsSolid(match, body, s, offset)) continue;
      if (body.vy >= 0 && prevBottom <= s.y + 14) land(s.y);
      else if (body.vy < 0 && prevTop >= s.y + s.h - 14) {
        body.y = s.y + s.h;
        body.vy = Math.abs(body.vy) * (opts.ceilingBounce ?? 0.25) + 20;
        body.hitCeiling = true;
      } else if (body.y + body.h / 2 < s.y + s.h / 2) land(s.y);
      else { body.y = s.y + s.h; if (body.vy < 0) body.vy = 30; body.hitCeiling = true; }
    }
  }
  if (body.vy >= 0) {
    for (const plat of course.platforms) {
      for (const offset of [-course.width, 0, course.width]) {
        const px = plat.x + offset;
        if (body.x + body.w > px + 4 && body.x < px + plat.w - 4 &&
            prevBottom <= plat.y + 12 && body.y + body.h >= plat.y) {
          land(plat.y);
        }
      }
    }
    const gy = terrainHeightAt(course, cx());
    if (gy !== Infinity && body.y + body.h >= gy &&
        (prevBottom <= gy + 30 || (wasGrounded && body.y + body.h - gy <= 30))) {
      land(gy);
    }
  }
  seg = pitSegmentAt(course, cx());
  body.inWater = !!(seg && seg.water && body.y + body.h > WATER_Y);
  body.inLava = !!(seg && seg.lava && body.y + body.h > LAVA_Y - 4);
  if (body.inWater && opts.floats && body.vy <= 0 && body.vy > -230 &&
      body.y + body.h <= WATER_Y + 10) {
    body.y = WATER_Y + 8 - body.h;
    body.vy = 0;
    body.grounded = true; // resting on the water surface
  }
  if (body.grounded && opts.groundFriction) {
    body.vx = approach(body.vx, 0, opts.groundFriction * dt);
  }
  return body;
}

// Adapter for center-based entities (power-ups, loose Sprites, fireballs).
function moveCentered(match, e, dt, opts = {}) {
  const box = e._box || (e._box = { x: 0, y: 0, w: e.w || 36, h: e.h || 36, vx: 0, vy: 0, grounded: false });
  box.w = e.w || 36; box.h = e.h || 36;
  box.x = e.x - box.w / 2; box.y = e.y - box.h / 2;
  box.vx = e.vx; box.vy = e.vy; box.grounded = !!e.grounded;
  moveBody(match, box, dt, opts);
  e.x = wrapX(match, box.x + box.w / 2);
  e.y = box.y + box.h / 2;
  e.vx = box.vx; e.vy = box.vy; e.grounded = box.grounded;
  e.hitWall = box.hitWall; e.hitCeiling = box.hitCeiling;
  e.inWater = box.inWater; e.inLava = box.inLava;
  return box;
}

function loseLife(match, p) {
  if (Number.isFinite(p.lives)) {
    p.lives -= 1;
    if (p.lives <= 0) {
      emit(match, 'hurt', center(p).x, 560, 'KEINE LEBEN MEHR!', '#ff8a80');
      endRound(match, match.players[1 - p.index]);
      return;
    }
  }
  if (p.score > 0) p.score -= 1;
  const spawnX = match.course.spawns[p.index];
  p.x = spawnX;
  p.y = terrainHeightAt(match.course, spawnX + 22) - p.h - 150;
  p.vx = 0; p.vy = 0; p.invulnTimer = 2; p.groundPounding = false;
  p.size = 'small'; p.ability = null; p.prevSize = null; p.formTimer = 0;
  syncForm(match, p);
  emit(match, 'hurt', center(p).x, 560, 'RESPAWN!', '#ff8a80');
}

function stepPlayer(match, p, input, dt) {
  const course = match.course;
  p.coyote = Math.max(0, p.coyote - dt);
  p.perfectWindow = Math.max(0, p.perfectWindow - dt);
  p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  p.wallTimer = Math.max(0, p.wallTimer - dt);
  p.squash = approach(p.squash, 0, dt * 2.8);
  p.flipTimer = Math.max(0, p.flipTimer - dt);
  p.stun = Math.max(0, p.stun - dt);
  p.invincibleTimer = Math.max(0, p.invincibleTimer - dt);
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.actionCooldown = Math.max(0, p.actionCooldown - dt);
  p.landTimer = Math.max(0, p.landTimer - dt);
  p.jumpTimer = Math.max(0, p.jumpTimer - dt);
  p.skidTimer = Math.max(0, p.skidTimer - dt);
  p.wallJumpTimer = Math.max(0, p.wallJumpTimer - dt);
  p.airTime = p.grounded ? 0 : p.airTime + dt;
  p.shellDashTimer = Math.max(0, p.shellDashTimer - dt);
  p.blinkTimer -= dt;
  if (p.blinkTimer < -0.13) p.blinkTimer = 2.2 + Math.random() * 3.2;
  if (p.size === 'mega') {
    p.formTimer -= dt;
    if (p.formTimer <= 0) {
      p.size = p.prevSize || 'big'; p.prevSize = null;
      syncForm(match, p, true);
      emit(match, 'powerup', center(p).x, p.y - 24, 'MEGA VORBEI', '#bdeaff');
    }
  }
  p.inWater = (() => {
    const seg = pitSegmentAt(course, center(p).x);
    return !!(seg && seg.water && p.y + p.h > WATER_Y);
  })();
  if (p.inWater) { p.groundPounding = false; p.poundHover = 0; }
  if (input.jumpPressed) p.jumpBuffer = PHYS.jumpBufferTime;

  if (p.grounded) {
    p.coyote = PHYS.coyoteTime;
    if (p.chainTimer > 0) {
      p.chainTimer -= dt;
      if (p.chainTimer <= 0 || Math.abs(p.vx) < 255) { p.chainTimer = 0; p.chainStage = 0; }
    }
  }

  const stunned = p.stun > 0;
  const dir = stunned ? 0 : (input.right ? 1 : 0) - (input.left ? 1 : 0);

  if (!stunned && input.sneak && !p.prevSneak && !p.grounded && !p.longJumping && p.poundHover <= 0 && !p.groundPounding) {
    p.poundHover = PHYS.groundPoundHover;
    p.vx = 0; p.vy = 0; p.squash = -0.2;
    startFlip(p, p.facing, PHYS.groundPoundHover + 0.06);
    emit(match, 'groundPound', center(p).x, p.y);
  }
  p.prevSneak = input.sneak;

  p.crouching = !stunned && input.sneak && p.grounded;
  p.sneakTime = p.crouching ? p.sneakTime + dt : 0;
  const baseH = (FORM_SIZE[p.form] || FORM_SIZE.small).h;
  const targetHeight = p.crouching ? Math.round(baseH * 0.68) : baseH;
  if (targetHeight !== p.h) { p.y += p.h - targetHeight; p.h = targetHeight; }

  if (dir !== 0 && !p.longJumping && p.poundHover <= 0) p.facing = dir;

  const formSpeed = p.size === 'mini' ? 1.09 : p.size === 'mega' ? 1.13 : 1;
  const speedCap = (input.run ? PHYS.runSpeed : PHYS.walkSpeed) * formSpeed * (p.invincibleTimer > 0 ? 1.18 : 1);
  const maxSpeed = p.crouching
    ? (Math.abs(p.vx) > PHYS.sneakSpeed + 30 ? Math.abs(p.vx) : PHYS.sneakSpeed)
    : speedCap;

  if (p.poundHover > 0) {
    p.poundHover -= dt;
    p.vx = 0; p.vy = 0;
    if (p.poundHover <= 0) { p.groundPounding = true; p.vy = PHYS.groundPoundSpeed; }
  } else if (p.grounded) {
    const slope = (terrainHeightAt(course, center(p).x + 24) - terrainHeightAt(course, center(p).x - 24)) / 48;
    if (Number.isFinite(slope)) p.vx += slope * 620 * dt;
    if (dir !== 0) {
      const turning = Math.sign(p.vx) !== 0 && Math.sign(p.vx) !== dir && Math.abs(p.vx) > PHYS.skidMinSpeed;
      p.skidding = turning;
      if (turning) {
        p.skidTimer = 0.18;
        dustPuff(match, center(p).x + dir * 18, p.y + p.h - 2, dir, 2);
      }
      const ratio = clamp(Math.abs(p.vx) / PHYS.runSpeed, 0, 1);
      const baseAccel = course.ice ? PHYS.iceAcceleration : PHYS.groundAcceleration;
      let accel = turning ? PHYS.skidAcceleration : baseAccel * (1.32 - ratio * 0.62);
      // Chain-built overspeed bleeds off slowly while you keep running,
      // so a good jump chain carries its speed into the next jump.
      const chainCap = p.chainTimer > 0 ? Math.max(maxSpeed, p.chainBoost) : maxSpeed;
      if (!turning && Math.abs(p.vx) > chainCap) accel *= 0.32;
      p.vx = approach(p.vx, dir * chainCap, accel * dt);
    } else {
      p.skidding = false;
      const friction = p.crouching && Math.abs(p.vx) > PHYS.sneakSpeed
        ? 520 : (course.ice ? PHYS.iceFriction : PHYS.groundFriction);
      p.vx = approach(p.vx, 0, friction * dt);
    }
    p.dustTimer -= dt;
    if (Math.abs(p.vx) > 330 && p.dustTimer <= 0) {
      p.dustTimer = Math.abs(p.vx) > 500 ? 0.045 : 0.08;
      dustPuff(match, center(p).x - Math.sign(p.vx) * 16, p.y + p.h - 2, -Math.sign(p.vx), 1);
      if (Math.abs(p.vx) > 505) {
        match.particles.push({ kind: 'line', x: center(p).x - Math.sign(p.vx) * 34, y: center(p).y + (Math.random() - 0.5) * 44,
          vx: -p.vx * 0.55, vy: 0, life: 0.22, maxLife: 0.22, color: 'rgba(255,255,255,.75)', size: 26 + Math.random() * 22 });
      }
    }
  } else if (dir !== 0 && !p.groundPounding) {
    p.skidding = false;
    const reversing = Math.sign(p.vx) !== 0 && Math.sign(p.vx) !== dir;
    let accel = p.longJumping ? PHYS.airAcceleration * 0.28
      : reversing ? PHYS.airTurnAcceleration : PHYS.airAcceleration;
    // Gentle curve: strong at first, softer near top speed (Wonder-like).
    accel *= 1.18 - clamp(Math.abs(p.vx) / PHYS.runSpeed, 0, 1) * 0.38;
    const airMax = Math.max(maxSpeed, Math.abs(p.vx));
    p.vx = approach(p.vx, dir * airMax, accel * dt);
    if (!p.longJumping) p.vx = clamp(p.vx, -PHYS.maxChainSpeed, PHYS.maxChainSpeed);
  }

  if (!stunned && input.itemPressed && p.storedItem) {
    const type = p.storedItem;
    p.storedItem = null;
    applyItem(match, p, type);
  }
  if (!stunned && input.actionPressed && p.ability === 'shell' && p.actionCooldown <= 0) {
    p.actionCooldown = 0.9;
    p.shellDashTimer = 0.72;
    p.vx = p.facing * 735;
    emit(match, 'kick', center(p).x, center(p).y);
  }
  if (p.shellDashTimer > 0) {
    p.vx = p.facing * 735;
    if (Math.random() < 0.8) burst(match, center(p).x, center(p).y, '#6be0ff', 1, 90);
  }
  if (!stunned && input.actionPressed && p.fire && p.actionCooldown <= 0 &&
      match.fireballs.filter(f => f.owner === p.index).length < 2) {
    p.actionCooldown = 0.34;
    match.fireballs.push({ x: center(p).x + p.facing * 30, y: center(p).y - 4, w: 22, h: 22, vx: p.facing * 575, vy: 60, owner: p.index, life: 2.4, grounded: false });
    emit(match, 'fireball', center(p).x, center(p).y);
  }

  if (p.inWater && p.jumpBuffer > 0 && !stunned &&
      !(p.wallTimer > 0 && p.wallDir !== 0 && dir === -p.wallDir)) {
    // Swim stroke: jump in water pushes up; pressing away from a wall
    // plus jump still does a real wall jump out of the pit.
    p.jumpBuffer = 0;
    p.vy = -565;
    p.grounded = false;
    p.squash = -0.18;
    dustPuff(match, center(p).x, WATER_Y, 0, 4, 'rgba(160,225,255,.9)');
    emit(match, 'jump', center(p).x, p.y);
  }
  tryJump(match, p, input);

  if (!input.jump && p.prevJump && p.vy < PHYS.jumpCutMinSpeed && !p.longJumping) {
    p.vy = Math.max(p.vy * PHYS.jumpCutFactor, PHYS.jumpCutMinSpeed);
  }
  p.prevJump = input.jump;

  if (p.inWater && p.poundHover <= 0) {
    // Buoyancy spring: idle players float with their head above water,
    // strokes (jump) push up, diving down is slow.
    const floatVy = clamp((WATER_Y + 34 - (p.y + p.h)) * 2.4, -150, 118);
    p.vy = approach(p.vy, floatVy, 1650 * dt);
    p.vx = clamp(p.vx, -275, 275);
    if (Math.random() < 0.3) {
      dustPuff(match, center(p).x, Math.min(p.y + p.h, WATER_Y + 16), 0, 1, 'rgba(160,225,255,.8)');
    }
  } else if (p.poundHover <= 0) {
    let gravity;
    if (p.vy < 0) gravity = PHYS.gravity * (Math.abs(p.vy) < PHYS.apexWindow ? PHYS.apexGravityMultiplier : 1);
    else gravity = PHYS.gravity * PHYS.fallGravityMultiplier * (Math.abs(p.vy) < PHYS.apexWindow ? 0.58 : 1);
    p.vy += gravity * dt;
    const fallCap = p.groundPounding ? 1240 : PHYS.maxFallSpeed;
    if (p.vy > fallCap) p.vy = approach(p.vy, fallCap, 2600 * dt); // soft cap, no hard clamp
    p.wallSliding = !p.grounded && p.wallTimer > 0 && p.wallDir !== 0 && dir === p.wallDir && p.vy > 40;
    if (p.wallSliding) {
      if (p.vy > 220) p.vy = 220; // wall grab catches the fall
      if (p.vy > PHYS.wallSlideSpeed) p.vy = approach(p.vy, PHYS.wallSlideSpeed, 7200 * dt);
      if (Math.random() < 0.5) {
        // Astronaut kicks up dust, ninja leaves shadow-smoke.
        dustPuff(match, center(p).x + p.wallDir * 20, center(p).y + 14, -p.wallDir, 1,
          p.character === 'ninja' ? 'rgba(43,51,80,.75)' : 'rgba(255,255,255,.85)');
      }
    }
  }

  const wasGrounded = p.grounded;
  p.vyBeforeLand = p.vy;
  const prevBottom = p.y + p.h;
  const prevTop = p.y;
  const prevLeft = p.x, prevRight = p.x + p.w;

  p.x = wrapX(match, p.x + p.vx * dt);
  p.wallDir = 0;
  for (const s of match.solids) {
    for (const offset of [-course.width, 0, course.width]) {
      if (!overlapsSolid(match, p, s, offset)) continue;
      if (p.y + p.h <= s.y + 10 || p.y >= s.y + s.h - 8) continue;
      // Step assist: feet glide up small ledges instead of stopping dead.
      if (p.vy >= -40 && p.y + p.h - s.y <= PHYS.stepAssist) { p.y = s.y - p.h; continue; }
      // Corner forgiveness while rising past a block edge — only for a
      // shallow graze; deeper overlap is a real wall, never embed.
      const overlapX = Math.min(p.x + p.w - (s.x + offset), s.x + offset + s.w - p.x);
      if (p.vy < 0 && p.y + p.h - s.y <= PHYS.cornerCorrection + 14 &&
          overlapX <= PHYS.cornerCorrection) continue;
      if (p.size === 'mega' && s.type === 'brick') {
        s.type = 'broken';
        burst(match, s.x + 24, s.y + 24, '#b85c38', 16, 260);
        continue;
      }
      if (p.vx > 0) { p.x = wrapX(match, s.x + offset - p.w); p.wallDir = 1; }
      else if (p.vx < 0) { p.x = wrapX(match, s.x + offset + s.w); p.wallDir = -1; }
      else continue;
      p.wallTimer = 0.13;
      p.vx = 0;
    }
  }
  match.solids = match.solids.filter(s => s.type !== 'broken');

  // Every wall is wall-jumpable: platform sides and terrain faces (pit
  // walls, island cliffs) set wallDir exactly like pipe/block sides.
  if (p.wallDir === 0 && p.vx !== 0) {
    const dirX = Math.sign(p.vx);
    for (const plat of course.platforms) {
      for (const offset of [-course.width, 0, course.width]) {
        const px = plat.x + offset;
        const overlap = p.x + p.w > px && p.x < px + plat.w &&
          p.y + p.h > plat.y + 8 && p.y < plat.y + plat.h - 2;
        if (!overlap) continue;
        // Side approach only: jumping up through the platform stays free.
        if (dirX > 0 && prevRight <= px + 3) { p.x = wrapX(match, px - p.w); p.wallDir = 1; }
        else if (dirX < 0 && prevLeft >= px + plat.w - 3) { p.x = wrapX(match, px + plat.w); p.wallDir = -1; }
        if (p.wallDir !== 0) { p.wallTimer = 0.13; p.vx = 0; break; }
      }
      if (p.wallDir !== 0) break;
    }
  }
  if (p.wallDir === 0 && p.vx !== 0) {
    const dirX = Math.sign(p.vx);
    const edge = dirX > 0 ? p.x + p.w + 2 : p.x - 2;
    const gy = terrainHeightAt(course, edge);
    // Feet more than 28px below the surface ahead = a real wall face.
    // Slopes never trigger this (surface ahead is <20px above the feet),
    // so running uphill and step assist keep working, nobody gets stuck.
    if (gy !== Infinity && p.y + p.h > gy + 28) {
      p.x = wrapX(match, prevLeft);
      p.wallDir = dirX;
      p.wallTimer = 0.13;
      p.vx = 0;
    }
  }

  p.y += p.vy * dt;
  p.grounded = false;

  for (const s of match.solids) {
    for (const offset of [-course.width, 0, course.width]) {
      if (!overlapsSolid(match, p, s, offset)) continue;
      if (p.vy >= 0 && prevBottom <= s.y + 14) {
        p.y = s.y - p.h; p.vy = 0; p.grounded = true;
      } else if (p.vy < 0 && prevTop >= s.y + s.h - 14) {
        // Corner correction: grazing a block edge nudges you around it
        // instead of bonking, so jumps never clip on corners.
        const overlapX = Math.min(p.x + p.w - (s.x + offset), s.x + offset + s.w - p.x);
        if (overlapX <= PHYS.cornerCorrection && s.type !== 'pipe') {
          p.x = wrapX(match, p.x + (center(p).x < s.x + offset + s.w / 2 ? -overlapX - 1 : overlapX + 1));
          continue;
        }
        p.y = s.y + s.h; p.vy = 30; p.squash = 0.16;
        if (s.type === 'question' && !s.used) {
          // The display freezes on the shown item; exactly that item comes out.
          const item = rouletteItemAt(match, s);
          s.used = true; s.frozenItem = item; s.freezeT = 0.7; s.bounceT = 0.3;
          burst(match, s.x + s.w / 2, s.y, '#ffd83d', 10, 170);
          emit(match, 'question', s.x + s.w / 2, s.y - 30, ITEM_NAMES[item].toUpperCase() + '!', '#ffd83d');
          if (item === 'coin') {
            p.coins += 1;
            emit(match, 'coin', s.x + s.w / 2, s.y - 24);
            checkCoinPowerup(match, p);
          } else {
            spawnPowerup(match, s.x + s.w / 2, s.y - 26, p, item);
          }
        } else if (s.type === 'brick') {
          if (p.big) {
            s.type = 'broken';
            burst(match, s.x + 24, s.y + 24, '#b85c38', 18, 280);
            emit(match, 'break', s.x + 24, s.y);
            p.vy = -140;
          } else {
            s.bounceT = 0.3;
            burst(match, s.x + s.w / 2, s.y, '#e8c39a', 6, 120);
            emit(match, 'bump', s.x + s.w / 2, s.y);
          }
        } else if (s.type === 'question' && s.used) {
          s.bounceT = 0.22;
          emit(match, 'bump', s.x + s.w / 2, s.y);
        }
      }
    }
  }

  match.solids = match.solids.filter(s => s.type !== 'broken');
  // Safety net: never end a frame embedded in a solid (e.g. growing into
  // a block). Push out along the smallest overlap axis.
  for (const s of match.solids) {
    for (const offset of [-course.width, 0, course.width]) {
      if (!overlapsSolid(match, p, s, offset)) continue;
      const ox = Math.min(p.x + p.w - (s.x + offset), s.x + offset + s.w - p.x);
      const oy = Math.min(p.y + p.h - s.y, s.y + s.h - p.y);
      if (ox <= 2 || oy <= 2) continue;
      if (oy <= ox && p.y + p.h - s.y <= s.y + s.h - p.y) { p.y = s.y - p.h; if (p.vy > 0) p.vy = 0; p.grounded = true; }
      else if (oy <= ox) { p.y = s.y + s.h; if (p.vy < 0) p.vy = 30; }
      else if (center(p).x < s.x + offset + s.w / 2) { p.x = wrapX(match, s.x + offset - p.w); p.wallDir = 1; p.wallTimer = 0.13; }
      else { p.x = wrapX(match, s.x + offset + s.w); p.wallDir = -1; p.wallTimer = 0.13; }
    }
  }
  if (p.vy >= 0) {
    for (const platform of course.platforms) {
      for (const offset of [-course.width, 0, course.width]) {
        const px = platform.x + offset;
        if (p.x + p.w > px + 4 && p.x < px + platform.w - 4 &&
            prevBottom <= platform.y + 12 && p.y + p.h >= platform.y) {
          p.y = platform.y - p.h; p.vy = 0; p.grounded = true;
        }
      }
    }
    const ty = terrainHeightAt(course, center(p).x);
    if (ty !== Infinity && prevBottom <= ty + 30 && p.y + p.h >= ty) {
      p.y = ty - p.h; p.vy = 0; p.grounded = true;
    } else if (wasGrounded && ty !== Infinity && p.y + p.h < ty && ty - (p.y + p.h) <= 26 && p.vy >= 0) {
      p.y = ty - p.h; p.vy = 0; p.grounded = true;
    }
  }

  if (p.grounded && !wasGrounded) {
    p.fallSpeedAtLand = Math.max(0, p.vyBeforeLand || 0);
    p.squash = clamp(0.14 + p.fallSpeedAtLand / 2600, 0.14, 0.42);
    p.landTimer = p.fallSpeedAtLand > 620 ? 0.2 : 0.13;
    if (p.fallSpeedAtLand > 560) dustPuff(match, center(p).x, p.y + p.h - 2, 0, 6);
    p.perfectWindow = PHYS.perfectLandingWindow;
    p.chainStage = p.currentJumpStage;
    p.chainTimer = p.currentJumpStage >= 1 && p.currentJumpStage < 3 ? PHYS.chainWindow : 0;
    p.currentJumpStage = 0;
    p.longJumping = false;
    burst(match, center(p).x, p.y + p.h - 2, 'rgba(255,255,255,.9)', 5, 90);
    if (p.groundPounding) {
      p.groundPounding = false;
      p.stun = Math.max(p.stun, 0.24);
      match.shakeTimer = 0.28;
      match.hitstopTimer = Math.max(match.hitstopTimer, 0.055);
      burst(match, center(p).x, p.y + p.h - 4, '#ffffff', 26, 340);
      shockRing(match, center(p).x, p.y + p.h - 6);
      sparks(match, center(p).x, p.y + p.h - 8, '#ffd83d', 12);
      dustPuff(match, center(p).x, p.y + p.h - 2, 0, 8);
      emit(match, 'groundPound', center(p).x, p.y + p.h);
      const opponent = match.players[1 - p.index];
      const oc = center(opponent);
      if (opponent.grounded && opponent.invulnTimer <= 0 && Math.abs(wrappedDx(match, oc.x, center(p).x)) < 155 && Math.abs(oc.y - center(p).y) < 90) {
        dropStars(match, opponent, 1, 'SHOCKWAVE!');
        opponent.stun = Math.max(opponent.stun, 0.8);
        opponent.vy = -330; opponent.grounded = false;
      }
    }
  }

  if (!p.grounded) {
    let probe = 0;
    for (const side of [1, -1]) {
      const edgeX = side > 0 ? p.x + p.w : p.x;
      const gy = terrainHeightAt(course, edgeX + side * 3);
      if (gy !== Infinity && p.y + p.h > gy + 28) { probe = side; break; }
      for (const s of match.solids) {
        for (const offset of [-course.width, 0, course.width]) {
          const sx = s.x + offset;
          const gap = side > 0 ? sx - edgeX : edgeX - (sx + s.w);
          if (gap >= -2 && gap <= 4 && p.y + p.h > s.y + 10 && p.y < s.y + s.h - 8) probe = side;
        }
        if (probe) break;
      }
      if (probe) break;
      for (const plat of course.platforms) {
        for (const offset of [-course.width, 0, course.width]) {
          const px = plat.x + offset;
          const gap = side > 0 ? px - edgeX : edgeX - (px + plat.w);
          if (gap >= -2 && gap <= 4 && p.y + p.h > plat.y + 8 && p.y < plat.y + plat.h - 2) probe = side;
        }
        if (probe) break;
      }
      if (probe) break;
    }
    if (probe !== 0 && (p.wallDir === 0 || dir === probe || dir === 0)) {
      p.wallDir = probe;
      p.wallTimer = Math.max(p.wallTimer, 0.13);
    }
  }

  if (p.grounded && Math.abs(p.vx) > 25) p.runCycle += dt * Math.abs(p.vx) * 0.045;
  p.animTime += dt * (p.grounded ? clamp(Math.abs(p.vx) / 150, 0.35, 3.4) : 1.6);
  if (p.invincibleTimer > 0 && Math.random() < 0.55) {
    burst(match, center(p).x, center(p).y, ['#ffd83d', '#ff6b9d', '#6be0ff'][Math.floor(Math.random() * 3)], 1, 60);
  }

  if ((p.y > 800 && !p.inWater) || (hazardAt(course, center(p).x) && p.y + p.h > 700)) {
    emit(match, 'hurt', center(p).x, 620, hazardAt(course, center(p).x) ? 'LAVA!' : 'IN DIE GRUBE!', '#ff8a80');
    loseLife(match, p);
  }

  const leanTarget = p.groundPounding || p.poundHover > 0 ? 0
    : p.skidding ? -p.facing * 0.22
    : p.wallSliding ? p.wallDir * 0.12
    : clamp(p.vx / PHYS.runSpeed, -1.25, 1.25) * (p.grounded ? 0.17 : 0.13)
      + (p.grounded ? 0 : clamp(p.vy / 2400, -0.1, 0.14) * p.facing);
  p.lean += (leanTarget - p.lean) * Math.min(1, dt * 11);
  updateAnimation(p, dt);
}

const ANIM_DEFS = {
  idle: { frames: [0, 0], fps: 3, loop: true },
  walk: { frames: [0, 1, 0, 1], fps: 10, loop: true },
  run: { frames: [0, 1, 0, 1], fps: 18, loop: true },
  skid: { frames: [0], fps: 1, loop: false },
  wall: { frames: [0], fps: 1, loop: false },
  land: { frames: [0], fps: 1, loop: false },
  spin: { frames: [0, 1], fps: 20, loop: true },
  jump: { frames: [0], fps: 1, loop: false },
  fall: { frames: [0], fps: 1, loop: false },
  crouch: { frames: [0], fps: 1, loop: false },
  sneak: { frames: [0, 1], fps: 6, loop: true },
  pound: { frames: [0], fps: 1, loop: false },
  flip: { frames: [0, 1], fps: 18, loop: true },
  stun: { frames: [0], fps: 1, loop: false },
  win: { frames: [0, 1], fps: 6, loop: true }
};
function updateAnimation(p, dt) {
  let name = 'idle';
  if (p.stun > 0) name = 'stun';
  else if (p.flipTimer > 0 || p.shellDashTimer > 0) name = 'spin';
  else if (p.groundPounding || p.poundHover > 0) name = 'pound';
  else if (p.wallSliding) name = 'wall';
  else if (!p.grounded) name = p.vy < -60 ? 'jump' : 'fall';
  else if (p.landTimer > 0.06 && Math.abs(p.vx) < 300) name = 'land';
  else if (p.skidding) name = 'skid';
  else if (p.crouching) name = Math.abs(p.vx) > 24 ? 'sneak' : 'crouch';
  else if (Math.abs(p.vx) > 350) name = 'run';
  else if (Math.abs(p.vx) > 28) name = 'walk';
  const def = ANIM_DEFS[name] || ANIM_DEFS.idle;
  if (p.anim.name !== name) { p.anim.name = name; p.anim.time = 0; p.anim.frame = 0; }
  p.anim.time += dt;
  const frameDuration = 1 / def.fps;
  while (p.anim.time >= frameDuration) {
    p.anim.time -= frameDuration;
    p.anim.frame += 1;
    if (p.anim.frame >= def.frames.length) p.anim.frame = def.loop ? 0 : def.frames.length - 1;
  }
  p.anim.spriteFrame = def.frames[p.anim.frame];
}

function handlePlayerCollision(match, a, b) {
  const ac = center(a), bc = center(b);
  const dx = wrappedDx(match, ac.x, bc.x);
  const dy = ac.y - bc.y;
  if (Math.abs(dx) > 46 || Math.abs(dy) > 62) return;
  const aStomps = a.vy > 165 && dy < -24;
  const bStomps = b.vy > 165 && dy > 24;
  if (aStomps || bStomps) {
    const attacker = aStomps ? a : b;
    const victim = aStomps ? b : a;
    if (victim.invulnTimer <= 0) {
      dropStars(match, victim, attacker.groundPounding ? 3 : 1,
        attacker.groundPounding ? 'GROUND POUND!' : 'STOMP!');
      victim.stun = Math.max(victim.stun, 0.85);
      victim.invulnTimer = Math.max(victim.invulnTimer, 0.9);
    }
    victim.vx = (center(victim).x < center(attacker).x ? -1 : 1) * 270;
    attacker.vy = attacker.groundPounding ? attacker.vy : -795;
    attacker.grounded = false;
    burst(match, center(victim).x, victim.y + 8, '#ffe45e', 20, 260);
    sparks(match, center(victim).x, victim.y + 8, '#ffe45e', 12);
    match.hitstopTimer = Math.max(match.hitstopTimer, 0.04);
    emit(match, 'stomp', center(victim).x, victim.y);
    return;
  }
  if (match.contactCooldown > 0) return;
  match.contactCooldown = 1.15;
  const direction = dx === 0 ? 1 : Math.sign(dx);
  const aPowered = a.invincibleTimer > 0 || a.size === 'mega' || a.shellDashTimer > 0;
  const bPowered = b.invincibleTimer > 0 || b.size === 'mega' || b.shellDashTimer > 0;
  if (aPowered && !bPowered) {
    dropStars(match, b, 1, 'SPRITE-POWER!');
    b.stun = Math.max(b.stun, 0.8); b.invulnTimer = Math.max(b.invulnTimer, 0.9);
  } else if (bPowered && !aPowered) {
    dropStars(match, a, 1, 'SPRITE-POWER!');
    a.stun = Math.max(a.stun, 0.8); a.invulnTimer = Math.max(a.invulnTimer, 0.9);
  } else if (a.invulnTimer <= 0 && b.invulnTimer <= 0) {
    dropStars(match, a, 1); dropStars(match, b, 1);
    a.invulnTimer = Math.max(a.invulnTimer, 0.9);
    b.invulnTimer = Math.max(b.invulnTimer, 0.9);
  }
  a.vx = direction * 330; b.vx = -direction * 330;
  a.vy = Math.min(a.vy, -240); b.vy = Math.min(b.vy, -240);
  a.grounded = b.grounded = false;
  emit(match, 'hurt', ac.x, ac.y);
}

function collectChecks(match, p) {
  const c = center(p);
  if (match.star.active && Math.hypot(wrappedDx(match, match.star.x, c.x), match.star.y - c.y) <= 60) {
    match.star.active = false;
    match.star.respawnTimer = match.options.starRespawnDelay;
    match.coins = match.course.coins.map(coin => ({ ...coin, taken: false }));
    match.solids.forEach(s => { if (s.type === 'question') { s.used = false; s.frozenItem = null; s.freezeT = 0; } });
    awardStar(match, p, match.star.x, match.star.y);
    if (match.state !== 'playing') return;
  }
  for (const loose of match.looseStars) {
    if (loose.collectDelay > 0) continue;
    if (Math.hypot(wrappedDx(match, loose.x, c.x), loose.y - c.y) <= 54) {
      loose.life = 0;
      awardStar(match, p, loose.x, loose.y);
      if (match.state !== 'playing') return;
    }
  }
  for (const coin of match.coins) {
    if (!coin.taken && Math.hypot(wrappedDx(match, coin.x, c.x), coin.y - c.y) <= 46) {
      coin.taken = true;
      p.coins += 1;
      burst(match, coin.x, coin.y, '#ffd83d', 6, 130);
      emit(match, 'coin', coin.x, coin.y);
      checkCoinPowerup(match, p);
    }
  }
  for (const power of match.powerups) {
    if (power.life > 0 && Math.hypot(wrappedDx(match, power.x, c.x), power.y - c.y) <= 54) {
      power.life = 0;
      pickupItem(match, p, power.type);
      burst(match, power.x, power.y, '#ffffff', 22, 260);
    }
  }
}

// Enemy behaviour (V6). Ground types (walker/turtle/spiky) patrol with
// full tile collision: they turn at walls and pit edges and never fall
// through floors. Turtle stomps into a kickable shell. Spiky cannot be
// stomped (stomp = damage; a ground pound bounces off harmlessly —
// decided so the pound stays a safe escape, documented here), but a
// fireball kills it. Flyer patrols on a sine wave and is stompable.
// Plant rises out of its pipe on a cycle (waits while a player stands
// next to the pipe), is not stompable, fireball kills it. Ghost floats
// through everything, chases the nearest player slowly and freezes /
// looks away while a player looks at it; it is immune to fireballs and
// stomps hurt. LavaBubble leaps out of lava pits on a cycle, contact
// hurts, fireballs and stomps do not kill it.
const ENEMY_COLORS = {
  walker: '#c98a5a', turtle: '#8dff6b', ghost: '#e8f4ff', spiky: '#5a6b8a',
  flyer: '#ffb74d', plant: '#66bb6a', lavaBubble: '#ff7043'
};
function killEnemy(match, e, coinFor = null) {
  e.state = 'dead';
  e.respawnTimer = 8;
  e.vx = 0; e.vy = 0;
  burst(match, e.x + e.w / 2, e.y + e.h / 2, ENEMY_COLORS[e.type] || '#ffffff', 16, 240);
  if (coinFor) {
    coinFor.coins += 1;
    emit(match, 'coin', e.x + 21, e.y - 16, '● +1', '#ffd83d');
    checkCoinPowerup(match, coinFor);
  }
}

function updateEnemies(match, dt) {
  const course = match.course;
  for (const e of match.enemies) {
    e.animTime += dt * (e.state === 'shellSlide' ? 6 : 2.2);
    e.phase = (e.phase + dt / 3.8) % 1;
    if (e.state === 'dead') {
      e.respawnTimer -= dt;
      if (e.respawnTimer <= 0) resetEnemy(e);
      continue;
    }

    // --- movement per type ---
    if (e.state === 'shell') {
      e.shellTimer -= dt;
      e.vx = 0;
      moveBody(match, e, dt, { gravity: 1900, floats: true });
      if (e.inLava || e.y > 820) { e.state = 'dead'; e.respawnTimer = 6; continue; }
      if (e.shellTimer <= 0) { e.state = 'walk'; e.vx = e.dir * ENEMY_SPEED[e.type]; }
    } else if (e.state === 'shellSlide') {
      e.vx = e.dir * 645;
      moveBody(match, e, dt, { gravity: 1900, wallBounce: true });
      if (e.hitWall) { e.dir = Math.sign(e.vx) || e.dir; emit(match, 'kick', e.x, e.y); }
      if (e.inLava || e.y > 820) { e.state = 'dead'; e.respawnTimer = 6; continue; }
    } else if (e.type === 'flyer') {
      e.vx = e.dir * ENEMY_SPEED.flyer;
      e.x = wrapX(match, e.x + e.vx * dt);
      e.y = e.spawnY + Math.sin(e.phase * Math.PI * 2 * 1.6) * 22;
      e.vy = Math.cos(e.phase * Math.PI * 2 * 1.6) * 60;
      e.grounded = false;
      const fromSpawn = wrappedDx(match, e.x, e.spawnX);
      const wallAhead = match.solids.some(sol =>
        Math.abs(wrappedDx(match, sol.x + sol.w / 2, e.x + e.w / 2) - e.dir * (sol.w / 2 + 26)) < 16 &&
        e.y + e.h > sol.y + 8 && e.y < sol.y + sol.h - 8);
      if ((fromSpawn > 130 && e.dir > 0) || (fromSpawn < -130 && e.dir < 0) || wallAhead) e.dir *= -1;
    } else if (e.type === 'ghost') {
      const ec = { x: e.x + e.w / 2, y: e.y + e.h / 2 };
      let nearest = null, nearestD = Infinity;
      for (const p of match.players) {
        const c = center(p);
        const d = Math.hypot(wrappedDx(match, c.x, ec.x), c.y - ec.y);
        if (d < nearestD) { nearestD = d; nearest = p; }
      }
      const looker = match.players.find(p => {
        const c = center(p);
        const dx = wrappedDx(match, ec.x, c.x);
        return Math.sign(dx) === p.facing && Math.abs(dx) < 560 && Math.abs(ec.y - c.y) < 170;
      });
      e.frozen = !!looker;
      if (looker) {
        // Looked at: freeze and look away from that player.
        e.vx = approach(e.vx, 0, 500 * dt);
        e.vy = approach(e.vy, 0, 500 * dt);
        e.dir = -looker.facing;
      } else if (nearest) {
        const c = center(nearest);
        const dx = wrappedDx(match, c.x, ec.x);
        const dy = (c.y - 10) - ec.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        const speed = ENEMY_SPEED.ghost;
        e.vx = approach(e.vx, dx / d * speed, 260 * dt);
        e.vy = approach(e.vy, dy / d * speed * 0.72, 260 * dt);
        if (Math.abs(e.vx) > 8) e.dir = Math.sign(e.vx);
      }
      e.x = wrapX(match, e.x + e.vx * dt);
      e.y = clamp(e.y + e.vy * dt, 36, 648);
      e.grounded = false;
    } else if (e.type === 'plant') {
      // Cycle via phase: hidden -> rise -> out -> sink. Rising waits
      // while a player stands right next to the pipe.
      const pipeTop = e.spawnY + e.h;
      const playerNear = match.players.some(p =>
        Math.abs(wrappedDx(match, center(p).x, e.x + e.w / 2)) < 76 &&
        Math.abs((p.y + p.h) - pipeTop) < 120);
      if (playerNear && e.phase > 0.24 && e.phase < 0.45) {
        e.phase = 0.24; // hold inside the pipe
      }
      const t = e.phase;
      e.exposed = t < 0.28 ? 0
        : t < 0.45 ? (t - 0.28) / 0.17
        : t < 0.78 ? 1
        : t < 0.95 ? 1 - (t - 0.78) / 0.17
        : 0;
      e.y = e.spawnY + (1 - e.exposed) * (e.h - 2);
      e.vx = 0; e.vy = 0; e.grounded = true;
      const nearest = match.players.reduce((a, b) =>
        Math.abs(wrappedDx(match, center(a).x, e.x)) < Math.abs(wrappedDx(match, center(b).x, e.x)) ? a : b);
      e.dir = wrappedDx(match, center(nearest).x, e.x + e.w / 2) >= 0 ? 1 : -1;
    } else if (e.type === 'lavaBubble') {
      if (e.y >= e.spawnY && e.vy >= 0) {
        e.y = e.spawnY; e.vy = 0; e.grounded = false;
        e.waitTimer -= dt;
        if (e.waitTimer <= 0) {
          e.vy = -(780 + (e.phase * 140));
          e.waitTimer = 1.15 + e.phase * 0.9;
          burst(match, e.x + e.w / 2, LAVA_Y, '#ff9800', 8, 160);
        }
      } else {
        e.vy += 1520 * dt;
        e.y += e.vy * dt;
        if (e.y >= e.spawnY && e.vy > 0) {
          e.y = e.spawnY; e.vy = 0;
          burst(match, e.x + e.w / 2, LAVA_Y, '#ff9800', 10, 180);
        }
      }
      e.vx = 0;
    } else {
      // walker / turtle / spiky patrol
      if (e.grounded) {
        const aheadX = e.x + e.w / 2 + e.dir * (e.w / 2 + 12);
        const ahead = terrainHeightAt(course, aheadX);
        const here = terrainHeightAt(course, e.x + e.w / 2);
        const onPlatform = here === Infinity || (e.y + e.h < here - 30);
        if (!onPlatform && (ahead === Infinity || ahead > here + 72 || ahead < here - 72)) {
          e.dir *= -1; // pit edge or cliff: turn around
        }
      }
      e.vx = e.dir * ENEMY_SPEED[e.type];
      // Turtles swim: they float and patrol across water pits.
      moveBody(match, e, dt, { gravity: 1900, floats: e.type === 'turtle' });
      if (e.hitWall) e.dir = -e.hitWall;
      if (e.inLava || e.y > 820) { e.state = 'dead'; e.respawnTimer = 6; continue; }
    }

    if (match.state !== 'playing') continue;
    if (e.type === 'plant' && e.exposed <= 0.35) continue;
    if (e.type === 'lavaBubble' && e.y >= e.spawnY - 4) continue; // submerged

    // --- player contact ---
    for (const p of match.players) {
      if (e.state === 'dead') break;
      const c = center(p);
      const dx = wrappedDx(match, c.x, e.x + e.w / 2);
      const dy = c.y - (e.y + e.h / 2);
      if (Math.abs(dx) > 46 || Math.abs(dy) > 58) continue;
      const stomping = p.vy > 150 && dy < -18;
      const powered = p.invincibleTimer > 0 || p.size === 'mega';
      const dashing = p.shellDashTimer > 0;
      const hurt = (reason) => {
        const result = damagePlayer(match, p, reason);
        if (result === 'absorbed') {
          p.stun = Math.max(p.stun, 0.65);
          p.vx = (dx >= 0 ? 1 : -1) * 320;
          p.vy = -300; p.grounded = false;
        }
        return result;
      };
      if (e.state === 'shell') {
        e.state = 'shellSlide';
        e.dir = dx >= 0 ? -1 : 1; // away from the kicking player
        e.x = wrapX(match, e.x + e.dir * 30);
        emit(match, 'kick', e.x, e.y);
        if (stomping) { p.vy = p.groundPounding ? p.vy : -760; p.grounded = false; }
        continue;
      }
      if (e.state === 'shellSlide' && stomping) {
        e.state = 'shell'; e.shellTimer = 7; e.vx = 0;
        p.vy = p.groundPounding ? p.vy : -760; p.grounded = false;
        emit(match, 'stomp', e.x, e.y);
        continue;
      }
      if (stomping && (e.type === 'walker' || e.type === 'flyer')) {
        killEnemy(match, e, p);
        p.vy = p.groundPounding ? p.vy : -760;
        p.grounded = false;
        match.hitstopTimer = Math.max(match.hitstopTimer, 0.035);
        emit(match, 'stomp', e.x, e.y);
      } else if (stomping && e.type === 'turtle') {
        e.state = 'shell'; e.shellTimer = 7; e.vx = 0;
        emit(match, 'stomp', e.x + 21, e.y - 16, 'PANZER!', '#8dff6b');
        p.vy = p.groundPounding ? p.vy : -760;
        p.grounded = false;
        match.hitstopTimer = Math.max(match.hitstopTimer, 0.035);
        emit(match, 'stomp', e.x, e.y);
      } else if (stomping && e.type === 'spiky' && p.groundPounding) {
        // Ground pound on spiky: bounce off, no damage (see header).
        p.groundPounding = false;
        p.vy = -820; p.grounded = false;
        sparks(match, e.x + 21, e.y, '#bdeaff', 8);
        emit(match, 'stomp', e.x, e.y);
      } else if (powered && e.type !== 'ghost' && e.type !== 'lavaBubble') {
        killEnemy(match, e);
      } else if (dashing && e.type !== 'ghost' && e.type !== 'lavaBubble' && e.state !== 'shellSlide') {
        killEnemy(match, e);
      } else if (powered) {
        // Mega / Sprite-Power passes through ghost and lava bubble.
        continue;
      } else if (p.invulnTimer <= 0) {
        const reason = e.state === 'shellSlide' ? 'PANZER!'
          : e.type === 'spiky' ? 'STACHELN!'
          : e.type === 'ghost' ? 'GEIST!'
          : e.type === 'plant' ? 'PFLANZE!'
          : e.type === 'lavaBubble' ? 'LAVA!' : 'AUA!';
        if (hurt(reason) && stomping) {
          p.groundPounding = false;
          p.vy = Math.min(p.vy, -520);
          p.grounded = false;
        }
        if (e.state === 'shellSlide') { e.state = 'shell'; e.shellTimer = 5; }
      }
    }
    if (e.state === 'shellSlide') {
      for (const other of match.enemies) {
        if (other === e || other.state === 'dead') continue;
        if (other.type === 'ghost' || other.type === 'lavaBubble') continue;
        if (other.type === 'plant' && other.exposed <= 0.35) continue;
        if (Math.abs(wrappedDx(match, other.x, e.x)) < 44 && Math.abs(other.y - e.y) < 46) {
          killEnemy(match, other);
        }
      }
    }
  }
}

function updateEntities(match, dt) {
  for (const s of match.solids) {
    s.bounceT = Math.max(0, (s.bounceT || 0) - dt);
    if (s.freezeT > 0) { s.freezeT -= dt; if (s.freezeT <= 0 && s.used) s.frozenItem = null; }
  }
  if (!match.star.active && match.state === 'playing') {
    match.star.respawnTimer -= dt;
    if (match.star.respawnTimer <= 0) spawnStar(match);
  }
  match.star.pulse += dt;
  // Moving items share the tile collision (moveCentered/moveBody):
  // walls bounce them back, floors/platforms/pipes catch them, ceilings
  // bonk them, lava destroys them, water brakes and floats them.
  match.looseStars = match.looseStars.filter(s => {
    s.life -= dt; s.collectDelay -= dt; s.pulse += dt;
    moveCentered(match, s, dt, {
      gravity: 1500, maxFall: 900, wallBounce: true,
      bounce: 0.58, minBounce: 270, bounceFriction: 0.82,
      floats: true, groundFriction: 420
    });
    if (s.inLava) {
      burst(match, s.x, LAVA_Y, '#ff9800', 12, 200);
      s.life = 0;
    }
    if (s.y > 820) s.life = 0;
    return s.life > 0;
  });
  match.powerups = match.powerups.filter(power => {
    power.life -= dt; power.pulse += dt;
    const bouncy = power.type === 'starman' || power.type === 'mega';
    moveCentered(match, power, dt, {
      gravity: 1150, maxFall: 460, wallBounce: true,
      bounce: bouncy ? 0.66 : 0, minBounce: 230, floats: true
    });
    if (power.inLava) {
      burst(match, power.x, LAVA_Y, '#ff9800', 14, 220);
      emit(match, 'hurt', power.x, LAVA_Y - 30, 'VERBRANNT!', '#ffab91');
      power.life = 0;
    }
    // Walking items keep their pace on the ground (mushroom-style).
    if (power.grounded && !power.inWater && Math.abs(power.vx) < 80) {
      power.vx = (power.vx < 0 ? -1 : 1) * 85;
    }
    if (power.y > 820) power.life = 0;
    return power.life > 0;
  });
  match.fireballs = match.fireballs.filter(f => {
    f.life -= dt;
    moveCentered(match, f, dt, {
      gravity: 1450, maxFall: 920, wallBounce: true,
      bounce: 0.62, minBounce: 190, ceilingBounce: 0.45
    });
    if (f.inLava || f.inWater) {
      // Lava swallows it, water extinguishes it.
      burst(match, f.x, f.inWater ? WATER_Y : LAVA_Y, f.inWater ? '#bdeaff' : '#ff9800', 10, 170);
      return false;
    }
    if (match.state === 'playing') {
      // Fireballs kill walker/turtle/spiky/flyer/plant; ghost and
      // lava bubble are immune and let it pass through.
      for (const e of match.enemies) {
        if (e.state === 'dead' || e.type === 'ghost' || e.type === 'lavaBubble') continue;
        if (e.type === 'plant' && e.exposed <= 0.35) continue;
        if (Math.hypot(wrappedDx(match, f.x, e.x + e.w / 2), f.y - (e.y + e.h / 2)) <= 40) {
          killEnemy(match, e, match.players[f.owner]);
          burst(match, f.x, f.y, '#ff9800', 16, 240);
          return false;
        }
      }
    }
    const victim = match.players[1 - f.owner];
    const vc = center(victim);
    if (match.state === 'playing' && victim.invulnTimer <= 0 &&
        Math.hypot(wrappedDx(match, f.x, vc.x), f.y - vc.y) <= 42) {
      dropStars(match, victim, 1, 'FEUERBALL!');
      victim.stun = Math.max(victim.stun, 0.8);
      victim.invulnTimer = Math.max(victim.invulnTimer, 0.9);
      burst(match, f.x, f.y, '#ff9800', 20, 280);
      return false;
    }
    return f.life > 0 && f.y <= 820;
  });
  match.particles = match.particles.filter(p => {
    p.life -= dt;
    p.x = wrapX(match, p.x + p.vx * dt);
    p.y += p.vy * dt;
    if (p.kind === 'ring') p.size += 620 * dt;
    else if (p.kind === 'dust') { p.vy -= 60 * dt; p.vx *= (1 - 2.4 * dt); p.size += 14 * dt; }
    else if (p.kind === 'line') { /* straight speed lines */ }
    else p.vy += 520 * dt;
    return p.life > 0;
  });
  match.floaters = match.floaters.filter(f => { f.life -= dt; f.y -= 48 * dt; return f.life > 0; });
}

function updateCameras(match, dt) {
  for (const p of match.players) {
    const c = center(p);
    const viewW = match.options.mode === 'local' ? VIEW_W / 0.72 : VIEW_W;
    const screenX = wrappedDx(match, c.x, p.cameraX + viewW / 2);
    const lookahead = p.facing * 86 + p.vx * 0.21;
    let desired = p.cameraX;
    if (Math.abs(screenX - lookahead) > 52) {
      desired = c.x + lookahead - viewW / 2 - Math.sign(screenX - lookahead) * 52;
    }
    // Critically-damped-ish spring: smooth follow with a hint of settle,
    // never jittery, never lagging behind at chain speed.
    const dx = wrappedDx(match, desired, p.cameraX);
    p.camVelX += (dx * 26 - p.camVelX * 9.5) * dt;
    p.cameraX = wrapX(match, p.cameraX + p.camVelX * dt);
    const targetY = match.options.mode === 'local'
      ? clamp(c.y - 272, -40, 220)
      : clamp(c.y - 452, -96, 0);
    p.camVelY += ((targetY - p.cameraY) * 22 - p.camVelY * 9) * dt;
    p.cameraY += p.camVelY * dt;
  }
}

export function updateMatch(match, inputs, dt) {
  match.elapsed += dt;
  match.contactCooldown = Math.max(0, match.contactCooldown - dt);
  match.shakeTimer = Math.max(0, match.shakeTimer - dt);

  if (match.state === 'countdown') {
    const before = Math.ceil(match.countdown);
    match.countdown -= dt;
    if (Math.ceil(match.countdown) !== before && match.countdown > 0.2) emit(match, 'countdown');
    if (match.countdown <= 0) { match.state = 'playing'; emit(match, 'go'); }
    match.star.pulse += dt;
    updateCameras(match, dt);
    return;
  }
  if (match.state === 'roundEnd') {
    match.roundEndTimer -= dt;
    updateEntities(match, dt);
    if (match.roundEndTimer <= 0) {
      if (match.wins[match.roundWinner.index] >= match.options.roundsToWin) {
        match.state = 'matchEnd';
        match.matchWinner = match.roundWinner;
        emit(match, 'matchWin', center(match.matchWinner).x, match.matchWinner.y - 70);
      } else {
        match.round += 1;
        startRound(match);
      }
    }
    return;
  }
  if (match.state !== 'playing') return;

  const p1 = inputs[0];
  const p2 = match.options.mode === 'cpu' ? botControl(match, match.players[1], dt) : inputs[1];
  stepPlayer(match, match.players[0], p1, dt);
  if (match.state === 'playing') stepPlayer(match, match.players[1], p2, dt);
  if (match.state === 'playing') {
    handlePlayerCollision(match, match.players[0], match.players[1]);
    collectChecks(match, match.players[0]);
    if (match.state === 'playing') collectChecks(match, match.players[1]);
  }
  updateEntities(match, dt);
  updateEnemies(match, dt);
  updateCameras(match, dt);
}
