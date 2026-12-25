// Sprite N Run 2.0 — Basic Reset.
// Keine Texturen, keine Charakter-Profile, keine Spezial-Moves.
// Nur Unity-Standard-Platzhalter: Capsule (Spieler), Cube (Blöcke),
// Plane (Boden), Sphere (Punkt). Alle Spieler identisch.
export const UNIT = 48;
export const WORLD = { w: 40 * UNIT, h: 15 * UNIT };
export const MOVE = Object.freeze({
  maxSpeed: 330, accel: 2400, friction: 2600, airAccel: 1700,
  gravity: 1900, jumpSpeed: 820, jumpCut: 0.45, maxFall: 1050,
  coyote: 0.08, jumpBuffer: 0.10,
});
export const FIGHT = Object.freeze({
  hp: 5, attackTime: 0.28, attackCooldown: 0.42, reach: 58,
  height: 64, knockX: 360, knockY: -260, invuln: 0.45, winKOs: 3,
});

// Standard-Blöcke (alle Cube, nur Typ/Farbe unterscheidet sie).
// # = Cube solid, = = Cube-Plattform, ? = Item-Cube, B = bröckeliger Cube
export const MAP = [
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '.............=====..........=====.......',
  '........................................',
  '.......?....................?...........',
  '.....=====......==========......=====...',
  '........................................',
  '..=====..........B....B..........=====..',
  '........................................',
  '..........=====..........=====..........',
  '........................................',
  '........................................',
  '########################################',
];
export const BLOCK_TYPES = Object.freeze({
  '#': { name: 'Cube', solid: true, color: '#9aa3ad' },
  '=': { name: 'Cube-Plattform', solid: true, color: '#7d8791' },
  '?': { name: 'Item-Cube', solid: true, color: '#c9a227' },
  B: { name: 'Cube (bröckelig)', solid: true, color: '#a9714b' },
});

export function blockAt(tx, ty) {
  const x = ((tx % 40) + 40) % 40;
  if (ty < 0 || ty >= MAP.length) return null;
  const ch = MAP[ty][x];
  return ch === '.' ? null : { ch, tx: x, ty, ...BLOCK_TYPES[ch] };
}

export function makePlayer(id, x) {
  return {
    id, x, y: WORLD.h - UNIT - 84, w: 36, h: 84, // Unity Capsule: 0.75 x 1.75 Units
    vx: 0, vy: 0, face: id === 0 ? 1 : -1, grounded: false,
    coyote: 0, jumpBuffer: 0, jumpHeld: false,
    hp: FIGHT.hp, kos: 0, attackT: 0, attackCd: 0, invuln: 0,
    hitDone: false, color: id === 0 ? '#3b82f6' : '#ef4444',
    name: id === 0 ? 'P1' : 'P2',
  };
}

export function makeState(mode = 'cpu') {
  return {
    mode, t: 0, over: false, winner: null, message: '',
    players: [makePlayer(0, 5 * UNIT), makePlayer(1, 34 * UNIT)],
    usedItems: new Set(), sphere: { x: 20 * UNIT, y: 6 * UNIT, r: 16 },
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrapX = x => ((x % WORLD.w) + WORLD.w) % WORLD.w;

function solidsAround(p) {
  const out = [];
  const x0 = Math.floor((p.x - UNIT) / UNIT), x1 = Math.floor((p.x + p.w + UNIT) / UNIT);
  const y0 = Math.floor((p.y - UNIT) / UNIT), y1 = Math.floor((p.y + p.h + UNIT) / UNIT);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const b = blockAt(tx, ty);
    if (b) out.push({ ...b, x: tx * UNIT, y: ty * UNIT, w: UNIT, h: UNIT });
  }
  return out;
}
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function moveAndCollide(state, p, dt) {
  // X
  p.x += p.vx * dt;
  for (const b of solidsAround(p)) if (overlap(p, b)) {
    if (p.vx > 0) p.x = b.x - p.w; else if (p.vx < 0) p.x = b.x + b.w;
    p.vx = 0;
  }
  p.x = wrapX(p.x);
  // Y
  const wasGrounded = p.grounded;
  p.grounded = false;
  p.y += p.vy * dt;
  for (const b of solidsAround(p)) if (overlap(p, b)) {
    if (p.vy > 0) { p.y = b.y - p.h; p.vy = 0; p.grounded = true; }
    else if (p.vy < 0) {
      p.y = b.y + b.h; p.vy = 0;
      if (b.ch === '?') hitItemCube(state, p, b);
    }
  }
  if (p.grounded) p.coyote = MOVE.coyote;
  else if (wasGrounded) p.coyote = Math.max(p.coyote, MOVE.coyote);
  if (p.y > WORLD.h) { p.y = WORLD.h - UNIT - p.h; p.vy = 0; p.grounded = true; }
}

function hitItemCube(state, p, b) {
  const key = `${b.tx},${b.ty}`;
  if (state.usedItems.has(key)) return;
  state.usedItems.add(key);
  p.hp = Math.min(FIGHT.hp, p.hp + 1);
  state.message = `${p.name}: +1 HP (Item-Cube)`;
}

export function hurt(state, attacker, victim, dir) {
  if (victim.invuln > 0 || state.over) return false;
  victim.hp -= 1;
  victim.invuln = FIGHT.invuln;
  victim.vx = dir * FIGHT.knockX;
  victim.vy = FIGHT.knockY;
  victim.grounded = false;
  state.message = `${attacker.name} trifft ${victim.name}`;
  if (victim.hp <= 0) {
    attacker.kos += 1;
    state.message = `${attacker.name} K.O.! (${attacker.kos}/${FIGHT.winKOs})`;
    if (attacker.kos >= FIGHT.winKOs) { state.over = true; state.winner = attacker; }
    else {
      const spawnX = victim.id === 0 ? 5 * UNIT : 34 * UNIT;
      Object.assign(victim, makePlayer(victim.id, spawnX), { kos: victim.kos });
    }
  }
  return true;
}

export function stepPlayer(state, p, input, dt) {
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.coyote = Math.max(0, p.coyote - dt);
  p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  if (input.jumpPressed) p.jumpBuffer = MOVE.jumpBuffer;

  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir) {
    p.face = dir;
    p.vx += dir * (p.grounded ? MOVE.accel : MOVE.airAccel) * dt;
  } else if (p.grounded) {
    const s = Math.sign(p.vx);
    p.vx -= s * Math.min(Math.abs(p.vx), MOVE.friction * dt);
  }
  p.vx = clamp(p.vx, -MOVE.maxSpeed, MOVE.maxSpeed);

  if (p.jumpBuffer > 0 && (p.grounded || p.coyote > 0)) {
    p.vy = -MOVE.jumpSpeed; p.grounded = false; p.coyote = 0; p.jumpBuffer = 0;
  }
  if (!input.jump && p.jumpHeld && p.vy < 0) p.vy *= MOVE.jumpCut;
  p.jumpHeld = !!input.jump;
  p.vy = Math.min(MOVE.maxFall, p.vy + MOVE.gravity * dt);

  if (input.attackPressed && p.attackCd <= 0) {
    p.attackT = FIGHT.attackTime; p.attackCd = FIGHT.attackCooldown; p.hitDone = false;
  }
  moveAndCollide(state, p, dt);

  if (p.attackT > 0) {
    p.attackT -= dt;
    const foe = state.players[1 - p.id];
    const box = {
      x: p.face > 0 ? p.x + p.w : p.x - FIGHT.reach,
      y: p.y + 10, w: FIGHT.reach, h: FIGHT.height,
    };
    // Loop-Welt: Gegner ggf. um eine Weltbreite versetzt prüfen
    for (const shift of [-WORLD.w, 0, WORLD.w]) {
      if (!p.hitDone && overlap(box, { ...foe, x: foe.x + shift })) {
        if (hurt(state, p, foe, p.face)) p.hitDone = true;
      }
    }
  }
}

export function botInput(state, dt) {
  const [me, foe] = [state.players[1], state.players[0]];
  let dx = foe.x - me.x;
  if (dx > WORLD.w / 2) dx -= WORLD.w;
  if (dx < -WORLD.w / 2) dx += WORLD.w;
  const input = { left: dx < -52, right: dx > 52, jump: false, jumpPressed: false, attackPressed: false };
  me._botT = (me._botT || 0) - dt;
  if (me._botT <= 0) {
    me._botT = 0.35;
    if (Math.abs(dx) < 96 && Math.abs(foe.y - me.y) < 70) input.attackPressed = true;
    if ((foe.y < me.y - 70 && Math.abs(dx) < 180) || (me.grounded && Math.abs(me.vx) < 20 && Math.abs(dx) > 90)) {
      input.jump = true; input.jumpPressed = true;
    }
  }
  return input;
}

export function step(state, inputs, dt) {
  if (state.over) return state;
  state.t += dt;
  stepPlayer(state, state.players[0], inputs[0], dt);
  stepPlayer(state, state.players[1], state.mode === 'cpu' ? botInput(state, dt) : inputs[1], dt);
  // Stomp: von oben auf den Gegner = Treffer + Abpraller (Basic Jump'n'Run)
  const [a, b] = state.players;
  if (overlap(a, b)) {
    if (a.vy > 120 && a.y + a.h - b.y < 30) { if (hurt(state, a, b, a.face)) a.vy = -560; }
    else if (b.vy > 120 && b.y + b.h - a.y < 30) { if (hurt(state, b, a, b.face)) b.vy = -560; }
  }
  return state;
}

/* ---------------- Browser ---------------- */
if (typeof document !== 'undefined') {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const hud = document.getElementById('hud');
  const overlay = document.getElementById('overlay');
  let state = null;
  const keys = new Set();
  const touch = { left: false, right: false, jump: false, attack: false };
  let prev = [{}, {}];

  addEventListener('keydown', e => { keys.add(e.code); if (['ArrowUp','ArrowDown','Space'].includes(e.code)) e.preventDefault(); });
  addEventListener('keyup', e => keys.delete(e.code));
  document.querySelectorAll('[data-touch]').forEach(btn => {
    const k = btn.dataset.touch;
    const on = e => { e.preventDefault(); touch[k] = true; };
    const off = e => { e.preventDefault(); touch[k] = false; };
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
    btn.addEventListener('pointerleave', off);
  });

  function readInput(i) {
    let cur;
    if (i === 0) {
      const pad = navigator.getGamepads?.()[0];
      const ax = pad?.axes?.[0] || 0;
      cur = {
        left: keys.has('KeyA') || touch.left || ax < -0.35 || !!pad?.buttons?.[14]?.pressed,
        right: keys.has('KeyD') || touch.right || ax > 0.35 || !!pad?.buttons?.[15]?.pressed,
        jump: keys.has('KeyW') || keys.has('Space') || touch.jump || !!pad?.buttons?.[0]?.pressed,
        attack: keys.has('KeyF') || keys.has('KeyJ') || touch.attack || !!pad?.buttons?.[2]?.pressed,
      };
    } else {
      cur = {
        left: keys.has('ArrowLeft'), right: keys.has('ArrowRight'),
        jump: keys.has('ArrowUp'), attack: keys.has('Period') || keys.has('Slash'),
      };
    }
    const out = { ...cur, jumpPressed: cur.jump && !prev[i].jump, attackPressed: cur.attack && !prev[i].attack };
    prev[i] = cur;
    return out;
  }

  function drawCapsule(p, camX) {
    // Unity Capsule als Platzhalter: Kapselkörper + einfache Arme/Beine aus Cubes
    for (const shift of [-WORLD.w, 0, WORLD.w]) {
      const x = p.x + shift - camX, y = p.y;
      if (x < -120 || x > canvas.width + 120) continue;
      ctx.save();
      if (p.invuln > 0 && Math.floor(state.t * 16) % 2) ctx.globalAlpha = 0.45;
      // Beine (Cube)
      ctx.fillStyle = '#555f6a';
      const run = p.grounded && Math.abs(p.vx) > 30 ? Math.sin(state.t * 14) * 8 : 0;
      ctx.fillRect(x + 4 + run, y + p.h - 22, 11, 22);
      ctx.fillRect(x + p.w - 15 - run, y + p.h - 22, 11, 22);
      // Capsule-Körper
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.roundRect(x, y, p.w, p.h - 18, 18);
      ctx.fill();
      ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.stroke();
      // Auge = Blickrichtung
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(x + p.w / 2 + p.face * 8, y + 24, 6, 0, 7); ctx.fill();
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(x + p.w / 2 + p.face * 10, y + 24, 3, 0, 7); ctx.fill();
      // Arm (Cube) / Angriff
      ctx.fillStyle = p.color;
      if (p.attackT > 0) {
        const ext = Math.sin((1 - p.attackT / FIGHT.attackTime) * Math.PI) * FIGHT.reach;
        const ax = p.face > 0 ? x + p.w : x - ext;
        ctx.fillRect(ax, y + 34, Math.max(14, ext), 13);
        ctx.strokeRect(ax, y + 34, Math.max(14, ext), 13);
      } else {
        ctx.fillRect(p.face > 0 ? x + p.w - 4 : x - 10, y + 36, 14, 13);
      }
      ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(p.name, x + p.w / 2, y - 8);
      ctx.restore();
    }
  }

  function draw() {
    const p1 = state.players[0];
    const camX = clamp(p1.x + p1.w / 2 - canvas.width / 2, 0, WORLD.w - canvas.width);
    // Hintergrund: einfarbig + Unit-Gitter (keine Textur)
    ctx.fillStyle = '#20262e'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1;
    for (let gx = -(camX % UNIT); gx < canvas.width; gx += UNIT) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, canvas.height); ctx.stroke();
    }
    for (let gy = 0; gy < canvas.height; gy += UNIT) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(canvas.width, gy); ctx.stroke();
    }
    // Sphere (Punkt-Markierung Mitte)
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath(); ctx.arc(state.sphere.x - camX, state.sphere.y, state.sphere.r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.stroke();
    // Blöcke: Unity Cube, flache Farbe + Kante
    const tx0 = Math.floor(camX / UNIT) - 1, tx1 = tx0 + canvas.width / UNIT + 2;
    for (let ty = 0; ty < MAP.length; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const b = blockAt(tx, ty);
      if (!b) continue;
      const x = tx * UNIT - camX, y = ty * UNIT;
      const used = b.ch === '?' && state.usedItems.has(`${b.tx},${b.ty}`);
      ctx.fillStyle = used ? '#6b7280' : b.color;
      ctx.fillRect(x, y, UNIT, UNIT);
      ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, UNIT - 2, UNIT - 2);
      // Cube-Oberseite andeuten (flach, keine Textur)
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x, y, UNIT, 7);
      if (b.ch === '?') {
        ctx.fillStyle = '#fff'; ctx.font = 'bold 28px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(used ? '·' : '?', x + UNIT / 2, y + 34);
      }
    }
    drawCapsule(state.players[1], camX);
    drawCapsule(state.players[0], camX);
    const [a, b] = state.players;
    hud.textContent = `P1  HP ${'♥'.repeat(Math.max(0, a.hp))}  K.O. ${a.kos}/${FIGHT.winKOs}` +
      `    ·    ${state.mode === 'cpu' ? 'CPU' : 'P2'}  HP ${'♥'.repeat(Math.max(0, b.hp))}  K.O. ${b.kos}/${FIGHT.winKOs}` +
      (state.message ? `    ·    ${state.message}` : '');
    if (state.over) {
      overlay.classList.remove('hidden');
      overlay.querySelector('h1').textContent = `${state.winner.name} gewinnt!`;
    }
  }

  let last = performance.now(), acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!state) return;
    acc += Math.min(0.1, (now - last) / 1000); last = now;
    const dt = 1 / 120;
    while (acc >= dt) { step(state, [readInput(0), readInput(1)], dt); acc -= dt; }
    draw();
  }
  requestAnimationFrame(frame);

  function start(mode) {
    state = makeState(mode);
    prev = [{}, {}];
    overlay.classList.add('hidden');
    last = performance.now();
  }
  document.getElementById('startCpu').addEventListener('click', () => start('cpu'));
  document.getElementById('start2p').addEventListener('click', () => start('2p'));
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
