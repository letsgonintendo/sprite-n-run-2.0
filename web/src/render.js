// Renderer: draws the simulation with the original pixel art from
// pixelart.js. Maps become offscreen canvases once; everything is drawn
// with nearest-neighbour scaling so pixels stay crisp. Also renders a
// low-resolution copy into the backdrop canvas, which CSS blurs behind
// the dashed frame.
import { VIEW_W, VIEW_H, MINIMAP_H, TILE, PLAYER_NAMES, COLLECTIBLE_LABELS } from './config.js';
import { PALETTES, CHARACTERS, FLAME, TILES, ENEMIES, ITEM_ICONS } from './pixelart.js';
import { center, terrainHeightAt, wrappedDx, rouletteItemAt } from './game.js';

const clampR = (v, min, max) => Math.max(min, Math.min(max, v));

function mapToCanvas(rows, paletteName) {
  const palette = PALETTES[paletteName];
  const w = Math.max(...rows.map(r => r.length));
  const c = document.createElement('canvas');
  c.width = w; c.height = rows.length;
  const g = c.getContext('2d');
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const col = palette[ch];
      if (!col) return;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    });
  });
  return c;
}

function buildSprites() {
  const sprites = { astronaut: {}, ninja: {}, flame: [], tiles: {}, enemies: {}, items: {} };
  for (const [name, def] of Object.entries(CHARACTERS)) {
    for (const [frame, rows] of Object.entries(def.frames)) {
      sprites[name][frame] = mapToCanvas(rows, def.palette);
    }
  }
  sprites.flame = FLAME.frames.map(rows => mapToCanvas(rows, FLAME.palette));
  for (const [frame, rows] of Object.entries(TILES.frames)) sprites.tiles[frame] = mapToCanvas(rows, TILES.palette);
  for (const [frame, rows] of Object.entries(ENEMIES.frames)) sprites.enemies[frame] = mapToCanvas(rows, ENEMIES.palette);
  for (const [frame, rows] of Object.entries(ITEM_ICONS.frames)) sprites.items[frame] = mapToCanvas(rows, ITEM_ICONS.palette);
  // Fire-form tinted copies of both characters.
  for (const name of ['astronaut', 'ninja']) {
    sprites[name + 'Fire'] = {};
    for (const [frame, img] of Object.entries(sprites[name])) {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(255,110,40,.45)';
      g.fillRect(0, 0, c.width, c.height);
      sprites[name + 'Fire'][frame] = c;
    }
  }
  return sprites;
}

export function createRenderer(canvas, backdropCanvas = null) {
  const ctx = canvas.getContext('2d');
  const sprites = buildSprites();
  let backdropTick = 0;

  function drawImage(c, img, x, y, w, h, flip = false) {
    c.save();
    c.imageSmoothingEnabled = false;
    if (flip) {
      c.translate(x + w, y);
      c.scale(-1, 1);
      c.drawImage(img, 0, 0, w, h);
    } else {
      c.drawImage(img, x, y, w, h);
    }
    c.restore();
  }

  function drawBackground(c, match, camX, viewW) {
    const theme = match.course.theme;
    const sky = c.createLinearGradient(0, -160, 0, VIEW_H);
    sky.addColorStop(0, theme.skyTop);
    sky.addColorStop(1, theme.skyBottom);
    c.fillStyle = sky;
    c.fillRect(camX - 80, -320, viewW + 160, VIEW_H + 520);
    // Sun / moon with soft halo (original deco, Wonder-inspired cheer).
    {
      const sx = camX + viewW - 150, sy = 96;
      const halo = c.createRadialGradient(sx, sy, 8, sx, sy, 110);
      halo.addColorStop(0, theme.dark ? 'rgba(189,234,255,.35)' : 'rgba(255,243,176,.75)');
      halo.addColorStop(1, 'rgba(255,243,176,0)');
      c.fillStyle = halo;
      c.beginPath(); c.arc(sx, sy, 110, 0, Math.PI * 2); c.fill();
      c.fillStyle = theme.sun || '#fff3b0';
      c.beginPath(); c.arc(sx, sy, theme.dark ? 30 : 40, 0, Math.PI * 2); c.fill();
      if (!theme.dark) { // friendly face
        c.fillStyle = 'rgba(180,120,20,.8)';
        c.beginPath(); c.arc(sx - 13, sy - 6, 4, 0, Math.PI * 2); c.arc(sx + 13, sy - 6, 4, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(180,120,20,.8)'; c.lineWidth = 4; c.lineCap = 'round';
        c.beginPath(); c.arc(sx, sy + 4, 15, 0.25, Math.PI - 0.25); c.stroke();
      }
    }
    if (!theme.dark) {
      c.fillStyle = 'rgba(255,255,255,.92)';
      for (let i = 0; i < 9; i++) {
        const baseX = i * 520 + 140;
        const cx = camX + (((baseX - camX * 0.35 + match.elapsed * 7) % (viewW + 360)) + viewW + 360) % (viewW + 360) - 180;
        const cy = 62 + (i % 3) * 44;
        const s = 0.7 + (i % 3) * 0.18;
        c.beginPath();
        c.ellipse(cx, cy, 58 * s, 24 * s, 0, 0, Math.PI * 2);
        c.ellipse(cx + 42 * s, cy + 5 * s, 44 * s, 20 * s, 0, 0, Math.PI * 2);
        c.ellipse(cx - 44 * s, cy + 7 * s, 40 * s, 18 * s, 0, 0, Math.PI * 2);
        c.fill();
        if (i % 3 === 0) { // sleepy smiling cloud
          c.strokeStyle = 'rgba(90,130,170,.75)'; c.lineWidth = 3; c.lineCap = 'round';
          c.beginPath(); c.arc(cx - 14 * s, cy - 2, 7 * s, 0.15, Math.PI - 0.15); c.stroke();
          c.beginPath(); c.arc(cx + 14 * s, cy - 2, 7 * s, 0.15, Math.PI - 0.15); c.stroke();
          c.beginPath(); c.arc(cx, cy + 6 * s, 8 * s, 0.3, Math.PI - 0.3); c.stroke();
        }
      }
    } else {
      c.fillStyle = 'rgba(255,255,255,.5)';
      for (let i = 0; i < 40; i++) {
        const x = camX + (((i * 173 - camX * 0.2) % (viewW + 100)) + viewW + 100) % (viewW + 100) - 50;
        c.fillRect(x, 30 + (i * 67) % 260, 3, 3);
      }
    }
    for (const [color, factor, baseY, radius] of [[theme.hill, 0.45, 690, 260], [theme.hillDark, 0.65, 712, 220]]) {
      c.fillStyle = color;
      for (let i = -1; i < 7; i++) {
        const hx = camX + i * 430 - ((camX * factor) % 430);
        c.beginPath(); c.ellipse(hx, baseY, radius, radius * 0.46, 0, Math.PI, Math.PI * 2); c.fill();
      }
    }
    drawDeco(c, match, camX, viewW);
  }

  // Parallax set dressing per course theme: flowers, crystals, snow,
  // torches — colourful and slightly surreal, all original shapes.
  function drawDeco(c, match, camX, viewW) {
    const theme = match.course.theme;
    const factor = 0.78, spacing = 190;
    const start = Math.floor((camX * factor) / spacing) - 1;
    for (let i = start; i < start + viewW / spacing + 3; i++) {
      const x = camX + i * spacing - camX * factor + ((i * 73) % 60);
      const baseY = 668 + ((i * 37) % 26);
      const sway = Math.sin(match.elapsed * 1.7 + i * 1.3) * 3;
      if (theme.deco === 'flowers') {
        c.strokeStyle = theme.top; c.lineWidth = 5; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, baseY); c.quadraticCurveTo(x + sway, baseY - 26, x + sway * 1.6, baseY - 46); c.stroke();
        const fx = x + sway * 1.6, fy = baseY - 52;
        c.fillStyle = theme.accent;
        for (let k = 0; k < 5; k++) {
          const a = k / 5 * Math.PI * 2 + match.elapsed * 0.4;
          c.beginPath(); c.ellipse(fx + Math.cos(a) * 13, fy + Math.sin(a) * 13, 10, 8, a, 0, Math.PI * 2); c.fill();
        }
        c.fillStyle = '#fff3b0';
        c.beginPath(); c.arc(fx, fy, 9, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(120,80,10,.85)';
        c.beginPath(); c.arc(fx - 3, fy - 2, 1.8, 0, Math.PI * 2); c.arc(fx + 3, fy - 2, 1.8, 0, Math.PI * 2); c.fill();
      } else if (theme.deco === 'crystals') {
        const h = 44 + ((i * 29) % 34);
        c.fillStyle = 'rgba(125,215,255,.55)';
        c.beginPath();
        c.moveTo(x, baseY); c.lineTo(x + 12, baseY - h); c.lineTo(x + 26, baseY);
        c.closePath(); c.fill();
        c.fillStyle = 'rgba(189,234,255,.8)';
        c.beginPath();
        c.moveTo(x + 8, baseY); c.lineTo(x + 14, baseY - h + 12); c.lineTo(x + 20, baseY);
        c.closePath(); c.fill();
      } else if (theme.deco === 'snow') {
        c.fillStyle = 'rgba(255,255,255,.9)';
        c.beginPath(); c.ellipse(x, baseY, 42, 16, 0, Math.PI, Math.PI * 2); c.fill();
        const fall = (match.elapsed * 36 + i * 91) % 560;
        c.beginPath(); c.arc(x + Math.sin(match.elapsed + i) * 16, 60 + fall, 4, 0, Math.PI * 2); c.fill();
      } else if (theme.deco === 'torches') {
        c.fillStyle = '#4a3628';
        c.fillRect(x - 4, baseY - 58, 8, 58);
        const flick = Math.sin(match.elapsed * 11 + i * 2.1) * 4;
        const grad = c.createRadialGradient(x, baseY - 72, 2, x, baseY - 72, 42);
        grad.addColorStop(0, 'rgba(255,183,77,.9)');
        grad.addColorStop(1, 'rgba(255,120,40,0)');
        c.fillStyle = grad;
        c.beginPath(); c.arc(x, baseY - 72, 42, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffb74d';
        c.beginPath(); c.ellipse(x + flick * 0.4, baseY - 72, 9, 16 + flick, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#fff3b0';
        c.beginPath(); c.ellipse(x, baseY - 66, 4.5, 8, 0, 0, Math.PI * 2); c.fill();
      }
    }
  }

  function drawTerrain(c, match, offset) {
    const theme = match.course.theme;
    for (const seg of match.course.terrain) {
      const x1 = seg.x1 + offset, x2 = seg.x2 + offset;
      if (seg.pit) {
        if (seg.lava) {
          const grad = c.createLinearGradient(0, 640, 0, 760);
          grad.addColorStop(0, '#ff9800'); grad.addColorStop(1, '#d84315');
          c.fillStyle = grad;
          c.fillRect(x1, 656 + Math.sin(match.elapsed * 3 + seg.x1) * 3, x2 - x1, 100);
          c.fillStyle = 'rgba(255,213,79,.85)';
          for (let x = x1 + 14; x < x2 - 10; x += 42) {
            c.beginPath();
            c.ellipse(x, 664 + Math.sin(match.elapsed * 4 + x * 0.08) * 4, 12, 5, 0, 0, Math.PI * 2);
            c.fill();
          }
        }
        continue;
      }
      c.fillStyle = theme.ground;
      c.beginPath();
      c.moveTo(x1, seg.y1); c.lineTo(x2, seg.y2);
      c.lineTo(x2, VIEW_H + 60); c.lineTo(x1, VIEW_H + 60);
      c.closePath(); c.fill();
      // Subtle block-grid lines in the dirt: the tile is the unit of measure.
      c.strokeStyle = 'rgba(0,0,0,.14)';
      c.lineWidth = 2;
      for (let x = Math.ceil(x1 / TILE) * TILE; x < x2; x += TILE) {
        const t = (x - x1) / Math.max(1, x2 - x1);
        const y = seg.y1 + (seg.y2 - seg.y1) * t;
        c.beginPath(); c.moveTo(x, y + 18); c.lineTo(x, VIEW_H + 40); c.stroke();
      }
      c.fillStyle = theme.groundDark;
      for (let x = x1 + 18; x < x2 - 30; x += 96) {
        const t = (x - x1) / Math.max(1, x2 - x1);
        const y = seg.y1 + (seg.y2 - seg.y1) * t;
        c.fillRect(x, y + 34, 40, 13);
        c.fillRect(x + 48, y + 62, 40, 13);
      }
      c.strokeStyle = theme.top; c.lineWidth = 20; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x1, seg.y1 - 4); c.lineTo(x2, seg.y2 - 4); c.stroke();
      c.strokeStyle = theme.topLight; c.lineWidth = 7;
      c.beginPath(); c.moveTo(x1, seg.y1 - 11); c.lineTo(x2, seg.y2 - 11); c.stroke();
      // Grass tufts / snow sparkles along the surface, swaying gently.
      c.strokeStyle = theme.topLight; c.lineWidth = 3.5; c.lineCap = 'round';
      for (let x = x1 + 26; x < x2 - 12; x += 74) {
        const t = (x - x1) / Math.max(1, x2 - x1);
        const y = seg.y1 + (seg.y2 - seg.y1) * t;
        const sway = Math.sin(match.elapsed * 2.2 + x * 0.05) * 2.5;
        c.beginPath();
        c.moveTo(x, y - 12); c.lineTo(x - 5 + sway, y - 24);
        c.moveTo(x + 7, y - 12); c.lineTo(x + 8 + sway, y - 27);
        c.moveTo(x + 14, y - 12); c.lineTo(x + 19 + sway, y - 23);
        c.stroke();
      }
    }
  }

  function drawSolids(c, match, offset) {
    for (const s of match.solids) {
      const x = s.x + offset;
      const bounce = s.bounceT > 0 ? -Math.sin((1 - s.bounceT / 0.3) * Math.PI) * 11 : 0;
      const y = s.y + bounce;
      if (s.type === 'pipe') {
        // Two tiles wide: rim on top, body below, all on the grid.
        drawImage(c, sprites.tiles.pipeTop, x - 4, y, TILE + 4, TILE);
        drawImage(c, sprites.tiles.pipeTop, x + TILE, y, TILE + 4, TILE, true);
        for (let row = 1; row < s.h / TILE; row++) {
          drawImage(c, sprites.tiles.pipeBody, x, y + row * TILE, TILE, TILE);
          drawImage(c, sprites.tiles.pipeBody, x + TILE, y + row * TILE, TILE, TILE, true);
        }
      } else if (s.type === 'brick') {
        drawImage(c, sprites.tiles.brick, x, y, TILE, TILE);
      } else if (s.type === 'question') {
        if (s.used && s.freezeT <= 0) {
          drawImage(c, sprites.tiles.used, x, y, TILE, TILE);
        } else {
          // Mini display: frame + the item currently shown by the roulette.
          const item = rouletteItemAt(match, s);
          const frozen = s.used && s.freezeT > 0;
          const pulse = frozen ? 1 + Math.sin(s.freezeT * 22) * 0.08 : 1;
          drawImage(c, sprites.tiles.questionFrame, x, y, TILE, TILE);
          if (frozen) {
            c.fillStyle = 'rgba(255,255,255,.55)';
            c.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
          }
          const icon = sprites.items[item];
          const iw = 34 * pulse, ih = 30 * pulse;
          drawImage(c, icon, x + (TILE - iw) / 2, y + (TILE - ih) / 2, iw, ih);
        }
      }
    }
    for (const p of match.course.platforms) {
      const x = p.x + offset;
      for (let i = 0; i < p.w / TILE; i++) {
        drawImage(c, sprites.tiles.platform, x + i * TILE, p.y, TILE, TILE / 2);
      }
    }
  }

  function drawFlame(c, match, x, y, size, phase = 0) {
    const frame = sprites.flame[Math.floor(match.elapsed * 9 + phase) % sprites.flame.length];
    const bob = Math.sin(match.elapsed * 3.2 + phase) * 5;
    const glow = c.createRadialGradient(x, y + bob, 4, x, y + bob, size * 0.95);
    glow.addColorStop(0, 'rgba(125,215,255,.55)');
    glow.addColorStop(1, 'rgba(125,215,255,0)');
    c.fillStyle = glow;
    c.beginPath(); c.arc(x, y + bob, size * 0.95, 0, Math.PI * 2); c.fill();
    drawImage(c, frame, x - size / 2, y - size / 2 + bob, size, size * 1.08);
    // Orbiting sparkles around the Sprite flame.
    c.fillStyle = 'rgba(189,234,255,.95)';
    for (let i = 0; i < 3; i++) {
      const a = match.elapsed * 2.6 + phase + i * (Math.PI * 2 / 3);
      const sx = x + Math.cos(a) * size * 0.62, sy = y + bob + Math.sin(a) * size * 0.4;
      const r = 3 + Math.sin(match.elapsed * 6 + i * 2) * 1.4;
      c.beginPath();
      c.moveTo(sx, sy - r * 2); c.lineTo(sx + r * 0.6, sy - r * 0.6); c.lineTo(sx + r * 2, sy);
      c.lineTo(sx + r * 0.6, sy + r * 0.6); c.lineTo(sx, sy + r * 2); c.lineTo(sx - r * 0.6, sy + r * 0.6);
      c.lineTo(sx - r * 2, sy); c.lineTo(sx - r * 0.6, sy - r * 0.6);
      c.closePath(); c.fill();
    }
  }

  function drawEntities(c, match, offset) {
    for (const coin of match.coins) {
      if (coin.taken) continue;
      const spin = Math.abs(Math.cos(match.elapsed * 4.4 + coin.x * 0.02));
      const w = 11 + spin * 22;
      const bob = Math.sin(match.elapsed * 3 + coin.x * 0.04) * 2.5;
      drawImage(c, sprites.items.coin, coin.x + offset - w / 2, coin.y - 17 + bob, w, 34);
      if (spin > 0.92) { // glint at full face
        c.fillStyle = 'rgba(255,255,255,.95)';
        const gx = coin.x + offset + 8, gy = coin.y - 11 + bob;
        c.beginPath();
        c.moveTo(gx, gy - 8); c.lineTo(gx + 2.5, gy - 2.5); c.lineTo(gx + 8, gy); c.lineTo(gx + 2.5, gy + 2.5);
        c.lineTo(gx, gy + 8); c.lineTo(gx - 2.5, gy + 2.5); c.lineTo(gx - 8, gy); c.lineTo(gx - 2.5, gy - 2.5);
        c.closePath(); c.fill();
      }
    }
    if (match.star.active) drawFlame(c, match, match.star.x + offset, match.star.y, 58);
    for (const loose of match.looseStars) {
      if (loose.collectDelay > 0 && Math.floor(match.elapsed * 14) % 2 === 0) continue;
      drawFlame(c, match, loose.x + offset, loose.y, 42, loose.pulse);
    }
    for (const power of match.powerups) {
      const bob = Math.sin(power.pulse * 6) * 4;
      drawImage(c, sprites.items[power.type], power.x + offset - 21, power.y - 21 + bob, 42, 38);
    }
    for (const f of match.fireballs) {
      c.fillStyle = '#ff9800';
      c.beginPath(); c.arc(f.x + offset, f.y, 11, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffe45e';
      c.beginPath(); c.arc(f.x + offset, f.y, 6, 0, Math.PI * 2); c.fill();
    }
    for (const e of match.enemies) {
      if (e.state === 'dead') continue;
      const x = e.x + offset;
      // shadow
      const ty = terrainHeightAt(match.course, e.x + e.w / 2);
      if (ty !== Infinity) {
        c.fillStyle = 'rgba(0,0,0,.22)';
        c.beginPath(); c.ellipse(x + e.w / 2, ty + 4, 20, 5, 0, 0, Math.PI * 2); c.fill();
      }
      let img;
      if (e.state === 'shell' || e.state === 'shellSlide') img = sprites.enemies.shell;
      else if (e.type === 'turtle') img = sprites.enemies[Math.floor(e.animTime * 2) % 2 ? 'turtleA' : 'turtleB'];
      else img = sprites.enemies[Math.floor(e.animTime * 2.4) % 2 ? 'walkerA' : 'walkerB'];
      const w = 50, h = 44;
      drawImage(c, img, x + e.w / 2 - w / 2, e.y + e.h - h, w, h, e.dir > 0);
    }
  }

  function playerFrame(p, set) {
    const name = p.anim.name;
    const alt = p.anim.frame % 2 === 1;
    let frame;
    switch (name) {
      case 'walk': frame = alt ? 'walkB' : 'walkA'; break;
      case 'run': frame = alt ? 'runB' : 'runA'; break;
      case 'sneak': frame = alt ? 'sneakB' : 'sneakA'; break;
      case 'crouch': frame = 'crouch'; break;
      case 'jump': frame = 'jump'; break;
      case 'fall': frame = 'fall'; break;
      case 'skid': frame = 'skid'; break;
      case 'wall': frame = 'wall'; break;
      case 'land': frame = 'land'; break;
      case 'pound': frame = 'pound'; break;
      case 'spin': case 'flip': frame = alt ? 'spinB' : 'spinA'; break;
      case 'stun': frame = 'stun'; break;
      case 'win': frame = 'win'; break;
      default: frame = 'idle';
    }
    return set[frame] ? frame : 'idle';
  }

  function drawPlayer(c, match, p, offset) {
    const x = p.x + offset;
    const cx = x + p.w / 2;
    const ty = terrainHeightAt(match.course, center(p).x);
    if (ty !== Infinity && ty - (p.y + p.h) < 340) {
      const scale = clampR(1 - (ty - (p.y + p.h)) / 420, 0.35, 1);
      c.fillStyle = 'rgba(0,0,0,.28)';
      c.beginPath(); c.ellipse(cx, ty + 5, 24 * scale, 6 * scale, 0, 0, Math.PI * 2); c.fill();
    }
    if (p.invulnTimer > 0 && Math.floor(match.elapsed * 16) % 2 === 0) c.globalAlpha = 0.45;
    const base = p.index === 0 ? 'astronaut' : 'ninja';
    const set = sprites[p.fire ? base + 'Fire' : base];
    const img = set[playerFrame(p, set)];
    // Sprite is a little larger than the hitbox but anchored at the feet,
    // so animation never clips into the ground or blocks.
    const h = p.h * 1.22;
    const w = h * (img.width / img.height);
    const squashX = 1 + p.squash * 0.55;
    const squashY = 1 - p.squash * 0.45;
    c.save();
    c.translate(cx, p.y + p.h);
    // Lean into movement (Wonder-style expressive tilt), pivot at feet.
    if (p.flipTimer <= 0) c.rotate(p.lean || 0);
    if (p.anim.name === 'idle' && p.grounded) {
      const breathe = 1 + Math.sin(match.elapsed * 2.6 + p.index * 2) * 0.018;
      c.scale(2 - breathe, breathe);
    }
    if (p.flipTimer > 0) {
      const t = 1 - p.flipTimer / p.flipDuration;
      c.translate(0, -h / 2);
      c.rotate(p.flipDirection * t * Math.PI * 2);
      c.translate(0, h / 2);
    }
    if (p.invincibleTimer > 0) c.filter = `hue-rotate(${Math.floor(match.elapsed * 540) % 360}deg) saturate(1.6)`;
    c.scale(p.facing * squashX, squashY);
    c.imageSmoothingEnabled = false;
    c.drawImage(img, -w / 2, -h, w, h);
    c.restore();
    c.globalAlpha = 1;
    if (p.stun > 0) {
      c.fillStyle = '#ffe45e';
      for (let i = 0; i < 3; i++) {
        const a = match.elapsed * 7 + i * (Math.PI * 2 / 3);
        const sx = cx + Math.cos(a) * 26, sy = p.y - h * 0.92 + Math.sin(a) * 7;
        c.beginPath();
        c.moveTo(sx, sy - 7); c.lineTo(sx + 2, sy - 2); c.lineTo(sx + 7, sy); c.lineTo(sx + 2, sy + 2);
        c.lineTo(sx, sy + 7); c.lineTo(sx - 2, sy + 2); c.lineTo(sx - 7, sy); c.lineTo(sx - 2, sy - 2);
        c.closePath(); c.fill();
      }
    }
    // Name tag
    c.font = '700 15px system-ui, sans-serif';
    c.textAlign = 'center';
    const label = p.index === 0 ? 'Sprite Bro Eins' : 'Spuraito Bruo Zuwai';
    const tw = c.measureText(label).width + 14;
    c.fillStyle = p.index === 0 ? 'rgba(22,104,180,.78)' : 'rgba(165,31,45,.78)';
    c.beginPath(); c.roundRect(cx - tw / 2, p.y - h - 30, tw, 21, 10); c.fill();
    c.fillStyle = '#fff';
    c.fillText(label, cx, p.y - h - 15);
  }

  function drawParticles(c, match, offset) {
    for (const p of match.particles) {
      const t = clampR(p.life / p.maxLife, 0, 1);
      c.globalAlpha = t;
      c.fillStyle = p.color;
      const x = p.x + offset;
      if (p.kind === 'dust') {
        c.beginPath(); c.ellipse(x, p.y, p.size, p.size * 0.62, 0, 0, Math.PI * 2); c.fill();
      } else if (p.kind === 'ring') {
        c.strokeStyle = p.color; c.lineWidth = 5 * t + 1;
        c.beginPath(); c.ellipse(x, p.y, p.size, p.size * 0.3, 0, 0, Math.PI * 2); c.stroke();
      } else if (p.kind === 'spark') {
        c.beginPath();
        c.moveTo(x, p.y - p.size * 2); c.lineTo(x + p.size * 0.6, p.y - p.size * 0.6);
        c.lineTo(x + p.size * 2, p.y); c.lineTo(x + p.size * 0.6, p.y + p.size * 0.6);
        c.lineTo(x, p.y + p.size * 2); c.lineTo(x - p.size * 0.6, p.y + p.size * 0.6);
        c.lineTo(x - p.size * 2, p.y); c.lineTo(x - p.size * 0.6, p.y - p.size * 0.6);
        c.closePath(); c.fill();
      } else if (p.kind === 'line') {
        c.fillRect(x - p.size / 2, p.y - 1.6, p.size, 3.2);
      } else {
        c.fillRect(x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    c.globalAlpha = 1;
    c.font = '800 21px system-ui, sans-serif';
    c.textAlign = 'center';
    for (const f of match.floaters) {
      c.globalAlpha = clampR(f.life / 0.6, 0, 1);
      c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.55)';
      c.strokeText(f.text, f.x + offset, f.y);
      c.fillStyle = f.color;
      c.fillText(f.text, f.x + offset, f.y);
    }
    c.globalAlpha = 1;
  }

  function drawViewport(c, match, playerIndex, vx, vy, vw, vh, scale) {
    const p = match.players[playerIndex];
    const viewW = vw / scale;
    c.save();
    c.beginPath(); c.rect(vx, vy, vw, vh); c.clip();
    c.translate(vx, vy);
    c.scale(scale, scale);
    c.translate(-p.cameraX, -p.cameraY);
    drawBackground(c, match, p.cameraX, viewW);
    for (const offset of [-match.course.width, 0, match.course.width]) {
      if (offset + match.course.width < p.cameraX - 120 || offset > p.cameraX + viewW + 120) continue;
      drawTerrain(c, match, offset);
      drawSolids(c, match, offset);
      drawEntities(c, match, offset);
      for (const pl of match.players) {
        const dx = wrappedDx(match, center(pl).x, center(p).x);
        drawPlayer(c, match, pl, offset + (Math.abs(dx) > match.course.width / 2 ? 0 : 0));
      }
      drawParticles(c, match, offset);
    }
    c.restore();
  }

  function drawMinimap(c, match) {
    const y = VIEW_H - MINIMAP_H;
    c.fillStyle = 'rgba(10,16,28,.72)';
    c.fillRect(0, y, VIEW_W, MINIMAP_H);
    c.strokeStyle = 'rgba(255,255,255,.35)';
    c.setLineDash([7, 6]);
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, y + 1); c.lineTo(VIEW_W, y + 1); c.stroke();
    c.setLineDash([]);
    const mapX = 150, mapW = VIEW_W - 300;
    const toX = wx => mapX + (wx / match.course.width) * mapW;
    // terrain profile
    c.fillStyle = 'rgba(255,255,255,.28)';
    for (let x = 0; x < match.course.width; x += TILE) {
      const ty = terrainHeightAt(match.course, x + TILE / 2);
      if (ty === Infinity) continue;
      const hgt = clampR((VIEW_H - ty) / VIEW_H, 0.08, 1) * (MINIMAP_H - 26);
      c.fillRect(toX(x), y + MINIMAP_H - 8 - hgt, mapW / (match.course.width / TILE) - 1, hgt);
    }
    if (match.star.active) {
      drawImage(c, sprites.flame[0], toX(match.star.x) - 13, y + 6, 26, 27);
    } else if (match.state === 'playing') {
      c.font = '800 20px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillStyle = '#7dd7ff';
      c.fillText(`${Math.ceil(match.star.respawnTimer)}s`, VIEW_W / 2, y + 30);
    }
    match.players.forEach((p, i) => {
      const x = toX(center(p).x);
      c.fillStyle = i === 0 ? '#3ec6ff' : '#e63946';
      c.beginPath(); c.arc(x, y + 22, 9, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff';
      c.font = '800 12px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText(i === 0 ? '1' : '2', x, y + 26);
      // item slot + collectible label
      const slotX = i === 0 ? 18 : VIEW_W - 18 - 52;
      c.strokeStyle = 'rgba(255,255,255,.6)';
      c.lineWidth = 2;
      c.strokeRect(slotX, y + 10, 52, 52);
      if (p.storedItem) drawImage(c, sprites.items[p.storedItem], slotX + 7, y + 16, 38, 34);
      c.fillStyle = '#fff';
      c.font = '700 15px system-ui, sans-serif';
      c.textAlign = i === 0 ? 'left' : 'right';
      c.fillText(`${COLLECTIBLE_LABELS[i]}: ${p.score}/${match.options.starsToWin}`, i === 0 ? 80 : VIEW_W - 80, y + 34);
      c.fillStyle = 'rgba(255,255,255,.75)';
      c.font = '600 13px system-ui, sans-serif';
      c.fillText(PLAYER_NAMES[i], i === 0 ? 80 : VIEW_W - 80, y + 54);
    });
  }

  function drawOverlays(c, match) {
    c.textAlign = 'center';
    if (match.state === 'countdown') {
      const n = Math.ceil(match.countdown);
      c.font = '900 110px system-ui, sans-serif';
      c.lineWidth = 10; c.strokeStyle = 'rgba(0,0,0,.5)';
      const text = match.countdown > 3 ? 'Bereit?' : String(Math.max(1, n));
      c.strokeText(text, VIEW_W / 2, 320);
      c.fillStyle = '#fff';
      c.fillText(text, VIEW_W / 2, 320);
    } else if (match.state === 'roundEnd' || match.state === 'matchEnd') {
      const winner = match.state === 'matchEnd' ? match.matchWinner : match.roundWinner;
      if (winner) {
        c.fillStyle = 'rgba(8,12,22,.45)';
        c.fillRect(0, 0, VIEW_W, VIEW_H);
        drawFlame(c, match, VIEW_W / 2, 250, 110);
        c.font = '900 64px system-ui, sans-serif';
        c.lineWidth = 8; c.strokeStyle = 'rgba(0,0,0,.55)';
        const text = match.state === 'matchEnd'
          ? `${PLAYER_NAMES[winner.index]} gewinnt das Match!`
          : `${PLAYER_NAMES[winner.index]} gewinnt die Runde!`;
        c.strokeText(text, VIEW_W / 2, 420);
        c.fillStyle = '#fff';
        c.fillText(text, VIEW_W / 2, 420);
      }
    }
  }

  function drawScene(c, match) {
    c.clearRect(0, 0, VIEW_W, VIEW_H);
    if (match.options.mode === 'local') {
      drawViewport(c, match, 0, 0, 0, VIEW_W / 2, VIEW_H, 0.72);
      drawViewport(c, match, 1, VIEW_W / 2, 0, VIEW_W / 2, VIEW_H, 0.72);
      c.fillStyle = 'rgba(255,255,255,.85)';
      c.fillRect(VIEW_W / 2 - 2, 0, 4, VIEW_H);
    } else {
      drawViewport(c, match, 0, 0, 0, VIEW_W, VIEW_H, 1);
    }
    drawMinimap(c, match);
    drawOverlays(c, match);
  }

  return {
    draw(match) {
      drawScene(ctx, match);
      // Blurred backdrop: same scene at quarter resolution, CSS blurs it.
      if (backdropCanvas && (backdropTick++ % 2 === 0)) {
        const b = backdropCanvas.getContext('2d');
        b.save();
        b.scale(backdropCanvas.width / VIEW_W, backdropCanvas.height / VIEW_H);
        drawScene(b, match);
        b.restore();
      }
    }
  };
}
