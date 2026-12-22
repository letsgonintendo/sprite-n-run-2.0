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
    drawImage(c, frame, x - size / 2, y - size / 2 + bob, size, size * 1.05);
  }

  function drawEntities(c, match, offset) {
    for (const coin of match.coins) {
      if (coin.taken) continue;
      const spin = Math.abs(Math.cos(match.elapsed * 4 + coin.x * 0.02));
      const w = 12 + spin * 20;
      drawImage(c, sprites.items.coin, coin.x + offset - w / 2, coin.y - 17, w, 34);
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

  function playerFrame(p) {
    const name = p.anim.name;
    const alt = p.anim.frame % 2 === 1;
    switch (name) {
      case 'walk': case 'run': return alt ? 'walkB' : 'walkA';
      case 'sneak': return alt ? 'sneakB' : 'sneakA';
      case 'crouch': return 'crouch';
      case 'jump': return 'jump';
      case 'fall': return 'fall';
      case 'skid': return 'skid';
      case 'pound': return 'pound';
      case 'flip': return alt ? 'fall' : 'jump';
      case 'stun': return 'stun';
      case 'win': return 'win';
      default: return 'idle';
    }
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
    const img = set[playerFrame(p)];
    // Sprite is a little larger than the hitbox but anchored at the feet,
    // so animation never clips into the ground or blocks.
    const h = p.h * 1.22;
    const w = h * (img.width / img.height);
    const squashX = 1 + p.squash * 0.55;
    const squashY = 1 - p.squash * 0.45;
    c.save();
    c.translate(cx, p.y + p.h);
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
      c.globalAlpha = clampR(p.life / p.maxLife, 0, 1);
      c.fillStyle = p.color;
      c.fillRect(p.x + offset - p.size / 2, p.y - p.size / 2, p.size, p.size);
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
