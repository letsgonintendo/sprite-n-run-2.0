// Renderer: draws the simulation with placeholder vector art, or sprite
// sheets from the asset manifest when present. Swap art in assets.js only.
import { VIEW_W, VIEW_H, MINIMAP_H } from './config.js';
import { ASSETS } from './assets.js';
import { center, terrainHeightAt, wrappedDx } from './game.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const images = {};
  for (const [id, asset] of Object.entries(ASSETS)) {
    if (asset.sheet) {
      const img = new Image();
      img.src = asset.sheet;
      images[id] = img;
    }
  }

  function roundedRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

  function drawSprite(id, frame, x, y, w, h, flip) {
    const asset = ASSETS[id];
    const img = images[id];
    if (!asset || !img || !img.complete || !img.naturalWidth) return false;
    const cols = Math.max(1, Math.floor(img.naturalWidth / asset.frameW));
    const sx = (frame % cols) * asset.frameW;
    const sy = Math.floor(frame / cols) * asset.frameH;
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, sx, sy, asset.frameW, asset.frameH, -w / 2, -h, w, h);
    ctx.restore();
    return true;
  }

  function drawBackground(match, camX, viewW) {
    const theme = match.course.theme;
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, theme.skyTop);
    sky.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(camX - 80, -280, viewW + 160, VIEW_H + 460);
    if (!theme.dark) {
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      for (let i = 0; i < 9; i++) {
        const baseX = i * 520 + 140;
        const cx = camX + ((baseX - camX * 0.35 + match.elapsed * 7) % (viewW + 360) + viewW + 360) % (viewW + 360) - 180;
        const cy = 62 + (i % 3) * 44;
        const s = 0.7 + (i % 3) * 0.18;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 58 * s, 24 * s, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 42 * s, cy + 5 * s, 44 * s, 20 * s, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - 44 * s, cy + 7 * s, 40 * s, 18 * s, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      for (let i = 0; i < 40; i++) {
        const x = camX + ((i * 173 - camX * 0.2) % (viewW + 100) + viewW + 100) % (viewW + 100) - 50;
        const y = 30 + (i * 67) % 260;
        ctx.fillRect(x, y, 3, 3);
      }
    }
    for (const [color, factor, baseY, radius] of [[theme.hill, 0.45, 690, 260], [theme.hillDark, 0.65, 712, 220]]) {
      ctx.fillStyle = color;
      for (let i = -1; i < 7; i++) {
        const hx = camX + i * 430 - ((camX * factor) % 430);
        ctx.beginPath(); ctx.ellipse(hx, baseY, radius, radius * 0.46, 0, Math.PI, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawTerrain(match, offset) {
    const theme = match.course.theme;
    for (const seg of match.course.terrain) {
      const x1 = seg.x1 + offset, x2 = seg.x2 + offset;
      if (seg.pit) {
        if (seg.lava) {
          const grad = ctx.createLinearGradient(0, 660, 0, 760);
          grad.addColorStop(0, '#ff9800'); grad.addColorStop(1, '#d84315');
          ctx.fillStyle = grad;
          ctx.fillRect(x1, 668 + Math.sin(match.elapsed * 3 + seg.x1) * 3, x2 - x1, 90);
          ctx.fillStyle = 'rgba(255,213,79,.85)';
          for (let x = x1 + 14; x < x2 - 10; x += 42) {
            ctx.beginPath();
            ctx.ellipse(x, 676 + Math.sin(match.elapsed * 4 + x * 0.08) * 4, 12, 5, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        continue;
      }
      ctx.fillStyle = theme.ground;
      ctx.beginPath();
      ctx.moveTo(x1, seg.y1); ctx.lineTo(x2, seg.y2);
      ctx.lineTo(x2, VIEW_H + 60); ctx.lineTo(x1, VIEW_H + 60);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = theme.groundDark;
      for (let x = x1 + 18; x < x2 - 30; x += 64) {
        const t = (x - x1) / Math.max(1, x2 - x1);
        const y = seg.y1 + (seg.y2 - seg.y1) * t;
        ctx.fillRect(x, y + 30, 46, 15);
        ctx.fillRect(x + 24, y + 56, 46, 15);
      }
      ctx.strokeStyle = theme.top; ctx.lineWidth = 21; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x1, seg.y1 - 4); ctx.lineTo(x2, seg.y2 - 4); ctx.stroke();
      ctx.strokeStyle = theme.topLight; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(x1, seg.y1 - 11); ctx.lineTo(x2, seg.y2 - 11); ctx.stroke();
      if (!theme.dark) {
        for (let x = x1 + 26; x < x2 - 10; x += 58) {
          const t = (x - x1) / Math.max(1, x2 - x1);
          const y = seg.y1 + (seg.y2 - seg.y1) * t;
          const sway = Math.sin(match.elapsed * 2.4 + x * 0.05) * 2.4;
          ctx.strokeStyle = theme.top; ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(x, y - 12); ctx.quadraticCurveTo(x + sway, y - 20, x - 4 + sway, y - 25);
          ctx.moveTo(x + 6, y - 12); ctx.quadraticCurveTo(x + 6 + sway, y - 19, x + 11 + sway, y - 23);
          ctx.stroke();
        }
      }
    }
  }

  function drawSolid(s, offset) {
    const x = s.x + offset;
    if (s.type === 'pipe') {
      ctx.fillStyle = '#1e9e46';
      ctx.fillRect(x + 8, s.y + 34, s.w - 16, s.h - 34);
      ctx.fillStyle = '#27c457';
      ctx.fillRect(x + 18, s.y + 34, 18, s.h - 34);
      ctx.fillStyle = '#1e9e46';
      roundedRect(x, s.y, s.w, 38, 8); ctx.fill();
      ctx.fillStyle = '#35d968';
      roundedRect(x + 6, s.y + 5, s.w - 12, 12, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(0,70,25,.45)'; ctx.lineWidth = 3;
      roundedRect(x, s.y, s.w, 38, 8); ctx.stroke();
    } else if (s.type === 'question') {
      ctx.fillStyle = s.used ? '#9b6a43' : '#f5a623';
      roundedRect(x, s.y, s.w, s.h, 8); ctx.fill();
      ctx.strokeStyle = s.used ? '#6e4a2c' : '#b96a00'; ctx.lineWidth = 4;
      roundedRect(x + 3, s.y + 3, s.w - 6, s.h - 6, 7); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '950 31px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(s.used ? '·' : '?', x + s.w / 2, s.y + s.h / 2 + 1);
    } else {
      ctx.fillStyle = '#b85c38';
      ctx.fillRect(x, s.y, s.w, s.h);
      ctx.strokeStyle = 'rgba(90,35,15,.55)'; ctx.lineWidth = 3;
      ctx.strokeRect(x + 2, s.y + 2, s.w - 4, s.h - 4);
      ctx.beginPath();
      ctx.moveTo(x, s.y + 16); ctx.lineTo(x + s.w, s.y + 16);
      ctx.moveTo(x, s.y + 32); ctx.lineTo(x + s.w, s.y + 32);
      ctx.moveTo(x + 24, s.y); ctx.lineTo(x + 24, s.y + 16);
      ctx.moveTo(x + 12, s.y + 16); ctx.lineTo(x + 12, s.y + 32);
      ctx.moveTo(x + 36, s.y + 16); ctx.lineTo(x + 36, s.y + 32);
      ctx.stroke();
    }
  }

  function drawPlatform(match, platform, offset) {
    const theme = match.course.theme;
    const x = platform.x + offset;
    ctx.fillStyle = 'rgba(0,0,0,.16)';
    roundedRect(x + 4, platform.y + 8, platform.w, platform.h, 10); ctx.fill();
    ctx.fillStyle = theme.ground;
    roundedRect(x, platform.y, platform.w, platform.h, 10); ctx.fill();
    ctx.fillStyle = theme.top;
    roundedRect(x - 3, platform.y - 5, platform.w + 6, 17, 9); ctx.fill();
    ctx.fillStyle = theme.topLight;
    roundedRect(x - 3, platform.y - 5, platform.w + 6, 7, 7); ctx.fill();
  }

  function drawStarShape(x, y, radius, rotation, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? radius : radius * 0.46;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = ASSETS.bigStar.placeholder.fill;
    ctx.strokeStyle = ASSETS.bigStar.placeholder.stroke;
    ctx.lineWidth = Math.max(2, radius * 0.13);
    ctx.shadowColor = 'rgba(255,196,0,.9)'; ctx.shadowBlur = radius * 0.8;
    ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    if (radius > 15) {
      ctx.fillStyle = '#7a4a00';
      ctx.beginPath(); ctx.arc(-radius * 0.24, -radius * 0.07, radius * 0.1, 0, Math.PI * 2);
      ctx.arc(radius * 0.24, -radius * 0.07, radius * 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, radius * 0.1, radius * 0.24, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    }
    ctx.restore();
  }

  function drawCoin(match, coin, offset) {
    const squeeze = Math.abs(Math.cos(match.elapsed * 4 + coin.x * 0.02)) * 0.55 + 0.45;
    ctx.save();
    ctx.translate(coin.x + offset, coin.y + Math.sin(match.elapsed * 3 + coin.x * 0.05) * 3);
    ctx.scale(squeeze, 1);
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fillStyle = ASSETS.coin.placeholder.fill; ctx.fill();
    ctx.strokeStyle = ASSETS.coin.placeholder.stroke; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(217,142,0,.75)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
  }

  function drawPowerup(power, offset) {
    const x = power.x + offset, y = power.y + Math.sin(power.pulse * 5) * 3;
    ctx.save();
    ctx.translate(x, y);
    if (power.type === 'starman') {
      drawStarShape(0, 0, 25, Math.sin(power.pulse * 4) * 0.25);
    } else if (power.type === 'shell') {
      ctx.fillStyle = '#2878e8';
      ctx.beginPath(); ctx.ellipse(0, 4, 24, 18, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(-24, 4, 48, 12);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(0, 2, 13, 11, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#174f9c'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(0, 4, 24, 18, 0, Math.PI, Math.PI * 2); ctx.stroke();
    } else {
      const capColor = power.type === 'fire' ? '#ff7a1a' : power.type === 'mini' ? '#2878e8' : '#e63b32';
      const iconScale = power.type === 'mega' ? 1.55 : power.type === 'mini' ? 0.68 : 1;
      ctx.scale(iconScale, iconScale);
      ctx.fillStyle = '#ffe3c2';
      roundedRect(-13, -2, 26, 24, 9); ctx.fill();
      ctx.fillStyle = capColor;
      ctx.beginPath(); ctx.arc(0, -4, 24, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-11, -17, 6, 0, Math.PI * 2); ctx.arc(10, -21, 7, 0, Math.PI * 2); ctx.arc(1, -10, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#17233b';
      ctx.beginPath(); ctx.arc(-6, 8, 2.6, 0, Math.PI * 2); ctx.arc(6, 8, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawEnemy(e, offset) {
    if (e.state === 'dead') return;
    const x = e.x + e.w / 2 + offset, y = e.y + e.h / 2;
    if (drawSprite(e.type, e.state === 'walk' ? Math.floor(e.animTime * 7) % 2 : 2, x, y + e.h / 2, 52, 52, e.dir < 0)) return;
    const waddle = e.state === 'walk' ? Math.sin(e.animTime * 6) * 0.09 : 0;
    const squash = e.state === 'walk' ? 1 + Math.sin(e.animTime * 12) * 0.045 : 1;
    ctx.save();
    ctx.translate(x, y + e.h / 2);
    ctx.scale(1 / squash, squash);
    ctx.translate(0, -e.h / 2);
    ctx.rotate(waddle);
    if (e.type === 'turtle') {
      const shellOnly = e.state === 'shell' || e.state === 'shellSlide';
      const colors = ASSETS.turtle.placeholder;
      if (!shellOnly) {
        ctx.fillStyle = colors.skin;
        ctx.beginPath(); ctx.arc(e.dir * 17, -6, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#17233b';
        ctx.beginPath(); ctx.arc(e.dir * 20, -8, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f2c14e';
        ctx.beginPath(); ctx.ellipse(-11, 17, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(11, 17, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = colors.shell;
      ctx.beginPath(); ctx.ellipse(0, shellOnly ? 8 : 2, 21, shellOnly ? 15 : 19, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(-21, shellOnly ? 8 : 2, 42, 12);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(0, shellOnly ? 6 : 0, 12, 10, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = colors.shellDark; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, shellOnly ? 8 : 2, 21, shellOnly ? 15 : 19, 0, Math.PI, Math.PI * 2); ctx.stroke();
    } else {
      const colors = ASSETS.walker.placeholder;
      ctx.fillStyle = colors.feet;
      ctx.beginPath(); ctx.ellipse(-11, 17, 9, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(11, 17, 9, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = colors.body;
      ctx.beginPath(); ctx.ellipse(0, -2, 21, 19, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(-21, -2, 42, 13);
      ctx.fillStyle = colors.belly;
      ctx.beginPath(); ctx.ellipse(0, 10, 15, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(-7, -4, 5.5, 7.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(7, -4, 5.5, 7.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#17233b';
      ctx.beginPath(); ctx.arc(-7 + e.dir * 2, -3, 2.7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(7 + e.dir * 2, -3, 2.7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5a3418'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-12, -13); ctx.lineTo(-3, -9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, -13); ctx.lineTo(3, -9); ctx.stroke();
    }
    ctx.restore();
  }

  function supportHeightBelow(match, p) {
    const cx = center(p).x;
    let best = terrainHeightAt(match.course, cx);
    for (const platform of match.course.platforms) {
      if (Math.abs(wrappedDx(match, cx, platform.x + platform.w / 2)) < platform.w / 2 && platform.y >= p.y + p.h - 6) {
        best = Math.min(best, platform.y);
      }
    }
    for (const s of match.solids) {
      if (Math.abs(wrappedDx(match, cx, s.x + s.w / 2)) < s.w / 2 + 8 && s.y >= p.y + p.h - 6) {
        best = Math.min(best, s.y);
      }
    }
    return best;
  }

  function drawPlayer(match, p, offset) {
    const c = center(p);
    const x = c.x + offset, y = c.y;
    const assetId = p.index === 0 ? 'hero1' : 'hero2';
    const colors = ASSETS[assetId].placeholder;
    const formScale = p.form === 'mega' ? 1.78 : p.form === 'mini' ? 0.72 : p.big ? 1.22 : 1;

    const groundY = supportHeightBelow(match, p);
    if (groundY !== Infinity) {
      const height = clamp(groundY - (p.y + p.h), 0, 420);
      const t = 1 - height / 460;
      ctx.save();
      ctx.globalAlpha = 0.34 * t + 0.05;
      ctx.fillStyle = '#10331c';
      ctx.beginPath();
      ctx.ellipse(x, groundY + 7, (26 * t + 8) * (p.form === 'mega' ? 1.7 : 1), 7 * t + 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const spriteH = 76 * formScale;
    if (drawSprite(assetId, p.anim.spriteFrame || 0, x, p.y + p.h, spriteH, spriteH, p.facing < 0)) {
      drawPlayerLabel(match, p, x);
      return;
    }

    const speedRatio = clamp(Math.abs(p.vx) / 460, 0, 1.35);
    const running = p.grounded && Math.abs(p.vx) > 30;
    const cycle = p.runCycle;
    const blink = p.invulnTimer > 0 && Math.floor(match.elapsed * 14) % 2 === 0;
    let lean = clamp(p.vx * 0.00042, -0.24, 0.24) * p.facing;
    let bob = running ? Math.abs(Math.sin(cycle)) * -3.4 * speedRatio : Math.sin(p.animTime * 2.1) * 1.1;
    let stretchX = 1, stretchY = 1;
    if (p.jumpTimer > 0) { stretchY = 1.16; stretchX = 0.88; }
    else if (p.landTimer > 0) { const t = p.landTimer / 0.18; stretchY = 1 - 0.2 * t; stretchX = 1 + 0.16 * t; }
    else if (!p.grounded && p.vy < -420) { stretchY = 1.07; stretchX = 0.95; }
    else if (!p.grounded && p.vy > 520) { stretchY = 0.96; stretchX = 1.04; }
    if (p.skidding) lean = -0.34;
    if (p.crouching) { bob += 6; lean = 0.16; }

    ctx.save();
    if (blink) ctx.globalAlpha = 0.45;
    ctx.translate(x, y + bob * formScale);
    if (p.flipTimer > 0) {
      const progress = 1 - p.flipTimer / p.flipDuration;
      ctx.rotate(p.flipDirection * progress * Math.PI * 2);
    } else if (p.shellDashTimer > 0) ctx.rotate(match.elapsed * 22 * p.facing);
    else if (p.longJumping) ctx.rotate(p.facing * 1.18);
    else if (p.groundPounding || p.poundHover > 0) ctx.rotate(p.facing * 0.42);
    else ctx.rotate(lean);
    ctx.scale(p.facing * formScale * stretchX, formScale * stretchY);
    if (p.crouching) ctx.translate(0, 6);

    const shirt = p.fire ? '#ffffff' : colors.shirt;
    const overalls = p.fire ? '#e63b32' : colors.overalls;
    const cap = p.invincibleTimer > 0
      ? ['#ffd83d', '#ff6b9d', '#6be0ff', '#8dff6b'][Math.floor(match.elapsed * 10) % 4]
      : colors.cap;

    let legA, legB, armA, armB;
    if (p.groundPounding || p.poundHover > 0) {
      legA = { x: -13, y: 16 }; legB = { x: 13, y: 16 };
      armA = { x: -24, y: -14 }; armB = { x: 24, y: -14 };
    } else if (p.longJumping) {
      legA = { x: -16, y: 24 }; legB = { x: -6, y: 28 };
      armA = { x: 26, y: -8 }; armB = { x: 22, y: 6 };
    } else if (!p.grounded && p.vy < -60) {
      legA = { x: -12, y: 22 }; legB = { x: 14, y: 27 };
      armA = { x: -20, y: 2 }; armB = { x: 19, y: -30 };
    } else if (!p.grounded) {
      const flutter = Math.sin(p.animTime * 16) * 4;
      legA = { x: -13, y: 26 + flutter }; legB = { x: 13, y: 26 - flutter };
      armA = { x: -25, y: -12 + flutter }; armB = { x: 25, y: -12 - flutter };
    } else if (p.skidding) {
      legA = { x: 17, y: 28 }; legB = { x: -14, y: 25 };
      armA = { x: -23, y: -6 }; armB = { x: 21, y: 8 };
    } else if (running) {
      const swing = Math.sin(cycle) * (10 + speedRatio * 9);
      const liftA = Math.max(0, Math.cos(cycle)) * 9 * speedRatio;
      const liftB = Math.max(0, -Math.cos(cycle)) * 9 * speedRatio;
      legA = { x: -7 + swing, y: 29 - liftA };
      legB = { x: 8 - swing, y: 29 - liftB };
      const armSwing = Math.cos(cycle) * (8 + speedRatio * 8);
      armA = { x: -20 - armSwing * 0.55, y: 8 + armSwing * 0.3 };
      armB = { x: 20 + armSwing * 0.55, y: 8 - armSwing * 0.3 };
    } else if (p.crouching) {
      const sneakStep = Math.abs(p.vx) > 20 ? Math.sin(cycle * 1.4) * 7 : 0;
      legA = { x: -11 + sneakStep, y: 27 }; legB = { x: 12 - sneakStep, y: 27 };
      armA = { x: -19, y: 12 }; armB = { x: 19, y: 12 };
    } else {
      const sway = Math.sin(p.animTime * 2.1) * 1.6;
      legA = { x: -8, y: 29 }; legB = { x: 9, y: 29 };
      armA = { x: -20, y: 9 + sway }; armB = { x: 20, y: 9 - sway };
    }

    const limb = (fromX, fromY, to, color, width) => {
      const kneeX = (fromX + to.x) / 2 + 3, kneeY = (fromY + to.y) / 2 + 2;
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(to.x, to.y); ctx.stroke();
    };
    limb(-7, 12, legA, overalls, 11);
    limb(8, 12, legB, overalls, 11);
    ctx.fillStyle = '#6b3410';
    ctx.beginPath(); ctx.ellipse(legA.x + 3, legA.y + 1, 11.5, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(legB.x + 3, legB.y + 1, 11.5, 6, 0, 0, Math.PI * 2); ctx.fill();

    if (p.form === 'shell') {
      ctx.fillStyle = '#2878e8';
      ctx.beginPath(); ctx.ellipse(-13, 2, 17, 21, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(-13, 2, 10, 13, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#174f9c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(-13, 2, 17, 21, 0.25, 0, Math.PI * 2); ctx.stroke();
    }

    limb(-14, -6, armA, shirt, 10);
    limb(14, -6, armB, shirt, 10);
    ctx.fillStyle = '#ffffff';
    for (const hand of [armA, armB]) {
      ctx.beginPath(); ctx.arc(hand.x, hand.y, 7.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(23,35,59,.18)'; ctx.lineWidth = 1.6; ctx.stroke();
    }

    ctx.fillStyle = shirt;
    roundedRect(-17, -17, 34, 26, 11); ctx.fill();
    ctx.fillStyle = overalls;
    ctx.beginPath();
    ctx.moveTo(-15, -5); ctx.lineTo(15, -5); ctx.lineTo(16, 14);
    ctx.quadraticCurveTo(16, 22, 7, 22); ctx.lineTo(-7, 22);
    ctx.quadraticCurveTo(-16, 22, -16, 14); ctx.closePath(); ctx.fill();
    ctx.fillRect(-14, -17, 8, 16); ctx.fillRect(6, -17, 8, 16);
    ctx.fillStyle = '#ffd83d';
    ctx.beginPath(); ctx.arc(-10, -4, 3.4, 0, Math.PI * 2); ctx.arc(10, -4, 3.4, 0, Math.PI * 2); ctx.fill();

    const headBob = running ? Math.sin(cycle * 2) * 1.3 * speedRatio : Math.sin(p.animTime * 2.1) * 0.7;
    ctx.save();
    ctx.translate(1, headBob);
    ctx.fillStyle = colors.skin;
    ctx.beginPath(); ctx.arc(-15, -27, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(2, -29, 17.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(17, -25, 6.5, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,130,110,.4)';
    ctx.beginPath(); ctx.ellipse(9, -19, 5.5, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = colors.hair;
    ctx.beginPath(); ctx.arc(-9, -31, 9.5, Math.PI * 0.5, Math.PI * 1.5); ctx.fill();
    ctx.fillRect(-15, -34, 7, 15);
    const eyeLookX = clamp(p.vx * 0.004, -2, 2.6);
    const eyeLookY = p.grounded ? 0 : clamp(p.vy * 0.0035, -2.4, 2.4);
    if (p.stun > 0) {
      ctx.strokeStyle = '#17233b'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      for (const ex of [5, 13]) {
        ctx.beginPath();
        ctx.moveTo(ex - 3, -33); ctx.lineTo(ex + 3, -27);
        ctx.moveTo(ex + 3, -33); ctx.lineTo(ex - 3, -27);
        ctx.stroke();
      }
    } else if (p.blinkTimer < 0) {
      ctx.strokeStyle = '#17233b'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(3, -30); ctx.lineTo(8, -30); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(11, -30); ctx.lineTo(16, -30); ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(6, -30, 4.2, 5.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(13.5, -30, 3.8, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#17233b';
      ctx.beginPath(); ctx.arc(6.8 + eyeLookX, -30 + eyeLookY, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(14.2 + eyeLookX, -30 + eyeLookY, 2.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#8a4b20'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    if (p.stun > 0 || (!p.grounded && p.vy > 620)) {
      ctx.fillStyle = '#7a3520';
      ctx.beginPath(); ctx.ellipse(11, -18, 3.6, 4.6, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(9, -21, 6.5, 0.12 * Math.PI, 0.78 * Math.PI); ctx.stroke();
    }
    const capBounce = running ? Math.abs(Math.sin(cycle)) * -1.6 * speedRatio : 0;
    ctx.translate(0, capBounce);
    ctx.fillStyle = cap;
    ctx.beginPath(); ctx.arc(1, -37, 18.5, Math.PI, Math.PI * 2); ctx.fill();
    roundedRect(1, -41, 27, 8.5, 5); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -44, 7.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = colors.cap;
    ctx.font = '900 10px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(colors.label, 0, -43);
    ctx.restore();
    ctx.restore();

    if (running && speedRatio > 0.92) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const ly = y - 22 + i * 20 + Math.sin(match.elapsed * 30 + i) * 3;
        const lx = x - p.facing * (34 + i * 7);
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx - p.facing * 30, ly); ctx.stroke();
      }
      ctx.restore();
    }
    drawPlayerLabel(match, p, x);
  }

  function drawPlayerLabel(match, p, x) {
    ctx.save();
    ctx.translate(x, p.y - 20);
    ctx.font = '900 15px system-ui'; ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(18,38,68,.72)';
    const label = `${p.index === 0 ? 'P1' : (match.options.mode === 'cpu' ? 'CPU' : 'P2')} ★${p.score}`;
    ctx.strokeText(label, 0, 0);
    ctx.fillStyle = p.score === match.options.starsToWin - 1 && Math.floor(match.elapsed * 4) % 2 === 0 ? '#ffe45e' : '#ffffff';
    ctx.fillText(label, 0, 0);
    if (p.stun > 0) {
      for (let i = 0; i < 3; i++) {
        const a = match.elapsed * 7 + i * Math.PI * 2 / 3;
        drawStarShape(Math.cos(a) * 24, -20 + Math.sin(a) * 6, 8, a);
      }
    }
    ctx.restore();
  }

  function drawWorld(match, viewPlayer, rect, scale) {
    const viewW = rect.w / scale;
    const camX = viewPlayer.cameraX;
    const camY = viewPlayer.cameraY;
    ctx.save();
    ctx.beginPath(); ctx.rect(rect.x, rect.y, rect.w, rect.h); ctx.clip();
    ctx.translate(rect.x, rect.y);
    ctx.scale(scale, scale);
    if (match.shakeTimer > 0) ctx.translate((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10);
    ctx.translate(-camX, -camY);
    drawBackground(match, camX, viewW);
    for (const offset of [-match.course.width, 0, match.course.width]) {
      drawTerrain(match, offset);
      for (const platform of match.course.platforms) drawPlatform(match, platform, offset);
      for (const s of match.solids) drawSolid(s, offset);
      for (const coin of match.coins) if (!coin.taken) drawCoin(match, coin, offset);
      if (match.star.active) {
        const bob = Math.sin(match.star.pulse * 4.2) * 7;
        drawStarShape(match.star.x + offset, match.star.y + bob, 31 + Math.sin(match.star.pulse * 6) * 2.5, Math.sin(match.star.pulse * 2.4) * 0.18);
      }
      for (const loose of match.looseStars) {
        const alpha = loose.life < 1.6 && Math.floor(match.elapsed * 8) % 2 === 0 ? 0.35 : 1;
        drawStarShape(loose.x + offset, loose.y, 24, loose.pulse * 3, alpha);
      }
      for (const power of match.powerups) drawPowerup(power, offset);
      for (const e of match.enemies) drawEnemy(e, offset);
      for (const f of match.fireballs) {
        ctx.save();
        ctx.translate(f.x + offset, f.y);
        ctx.rotate(match.elapsed * 16);
        ctx.fillStyle = '#ff7a1a';
        ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd83d';
        ctx.beginPath(); ctx.arc(4, -3, 7, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      for (const p of match.players) drawPlayer(match, p, offset);
      for (const particle of match.particles) {
        ctx.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1);
        ctx.fillStyle = particle.color;
        ctx.beginPath(); ctx.arc(particle.x + offset, particle.y, particle.size, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center';
      for (const f of match.floaters) {
        ctx.globalAlpha = clamp(f.life / 0.95, 0, 1);
        ctx.font = '950 25px system-ui';
        ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(18,38,68,.78)';
        ctx.strokeText(f.text, f.x + offset, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x + offset, f.y);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawMinimap(match) {
    const y = VIEW_H - MINIMAP_H;
    ctx.save();
    ctx.fillStyle = 'rgba(14,24,44,.92)';
    ctx.fillRect(0, y, VIEW_W, MINIMAP_H);
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.fillRect(0, y, VIEW_W, 2);
    const mapW = VIEW_W - 360;
    const mapX = wx => 180 + (((wx % match.course.width) + match.course.width) % match.course.width) / match.course.width * mapW;
    const mapY = wy => y + 12 + clamp((wy - 280) / 440, 0, 1) * (MINIMAP_H - 26);

    ctx.strokeStyle = match.course.theme.topLight;
    ctx.lineWidth = 4; ctx.lineJoin = 'round';
    for (const seg of match.course.terrain) {
      if (seg.pit) {
        if (seg.lava) {
          ctx.strokeStyle = '#ff7043';
          ctx.beginPath(); ctx.moveTo(mapX(seg.x1), mapY(680)); ctx.lineTo(mapX(seg.x2), mapY(680)); ctx.stroke();
          ctx.strokeStyle = match.course.theme.topLight;
        }
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(mapX(seg.x1), mapY(seg.y1));
      ctx.lineTo(mapX(seg.x2), mapY(seg.y2));
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    for (const platform of match.course.platforms) {
      ctx.fillRect(mapX(platform.x), mapY(platform.y), platform.w / match.course.width * mapW, 3);
    }
    const viewports = match.options.mode === 'local' ? match.players : [match.players[0]];
    viewports.forEach((p, i) => {
      const vw = (match.options.mode === 'local' ? VIEW_W / 0.72 : VIEW_W) / match.course.width * mapW;
      ctx.strokeStyle = i === 0 ? 'rgba(255,120,110,.9)' : 'rgba(120,220,150,.9)';
      ctx.lineWidth = 2;
      const vx = mapX(p.cameraX);
      ctx.strokeRect(vx, y + 7, vw, MINIMAP_H - 14);
      if (vx + vw > 180 + mapW) ctx.strokeRect(vx - mapW, y + 7, vw, MINIMAP_H - 14);
    });
    if (match.star.active) {
      drawStarShape(mapX(match.star.x), mapY(match.star.y), 12 + Math.sin(match.star.pulse * 6) * 1.5, 0);
    } else if (match.state === 'playing') {
      ctx.fillStyle = '#ffe45e';
      ctx.font = '900 19px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`★ ${Math.ceil(Math.max(0, match.star.respawnTimer))}`, VIEW_W / 2, y + 20);
    }
    for (const loose of match.looseStars) drawStarShape(mapX(loose.x), mapY(loose.y), 7.5, 0, 0.9);
    match.players.forEach((p, i) => {
      const c = center(p);
      ctx.beginPath(); ctx.arc(mapX(c.x), mapY(c.y), 10, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? '#e63b32' : '#1faa4d'; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '950 11px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), mapX(c.x), mapY(c.y) + 0.5);
    });

    // Stored item slots, DS-style, left and right of the map.
    match.players.forEach((p, i) => {
      const sx = i === 0 ? 54 : VIEW_W - 118;
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      roundedRect(sx, y + 10, 64, MINIMAP_H - 20, 12); ctx.fill();
      ctx.strokeStyle = i === 0 ? '#e63b32' : '#1faa4d'; ctx.lineWidth = 3;
      roundedRect(sx, y + 10, 64, MINIMAP_H - 20, 12); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 12px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(i === 0 ? 'P1 ITEM' : (match.options.mode === 'cpu' ? 'CPU ITEM' : 'P2 ITEM'), sx + 32, y + 24);
      if (p.storedItem) {
        drawPowerup({ x: sx + 32, y: y + MINIMAP_H - 24, type: p.storedItem, pulse: match.elapsed }, 0);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,.4)';
        ctx.font = '900 20px system-ui';
        ctx.fillText('—', sx + 32, y + MINIMAP_H - 20);
      }
    });
    ctx.restore();
  }

  function draw(match) {
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    const viewH = VIEW_H - MINIMAP_H;
    if (match.options.mode === 'local') {
      drawWorld(match, match.players[0], { x: 0, y: 0, w: VIEW_W, h: viewH / 2 }, 0.72);
      drawWorld(match, match.players[1], { x: 0, y: viewH / 2, w: VIEW_W, h: viewH / 2 }, 0.72);
      ctx.fillStyle = '#17233b';
      ctx.fillRect(0, viewH / 2 - 3, VIEW_W, 6);
      ctx.font = '950 20px system-ui'; ctx.textAlign = 'left';
      ctx.fillStyle = '#e63b32'; ctx.fillText('P1', 16, 34);
      ctx.fillStyle = '#1faa4d'; ctx.fillText('P2', 16, viewH / 2 + 34);
    } else {
      drawWorld(match, match.players[0], { x: 0, y: 0, w: VIEW_W, h: viewH }, 1);
    }
    drawMinimap(match);

    if (match.state === 'countdown') {
      ctx.fillStyle = 'rgba(18,38,68,.28)';
      ctx.fillRect(0, 0, VIEW_W, viewH);
      ctx.fillStyle = '#ffffff';
      ctx.font = '950 120px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(18,38,68,.8)';
      const text = match.countdown > 0.35 ? String(Math.ceil(match.countdown - 0.2)) : 'GO!';
      ctx.strokeText(text, VIEW_W / 2, viewH / 2);
      ctx.fillText(text, VIEW_W / 2, viewH / 2);
      ctx.font = '950 30px system-ui';
      ctx.strokeText(`${match.course.name} · Runde ${match.round}`, VIEW_W / 2, 56);
      ctx.fillText(`${match.course.name} · Runde ${match.round}`, VIEW_W / 2, 56);
    }
    if (match.state === 'roundEnd' || match.state === 'matchEnd') {
      ctx.fillStyle = 'rgba(18,38,68,.42)';
      ctx.fillRect(0, 0, VIEW_W, viewH);
      const winner = match.state === 'matchEnd' ? match.matchWinner : match.roundWinner;
      const name = winner.index === 0 ? 'Spieler 1' : (match.options.mode === 'cpu' ? 'CPU' : 'Spieler 2');
      ctx.fillStyle = '#ffffff';
      ctx.font = '950 64px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(18,38,68,.8)';
      const title = match.state === 'matchEnd' ? `${name} gewinnt das Match! 🏆` : `${name} gewinnt die Runde!`;
      ctx.strokeText(title, VIEW_W / 2, viewH / 2 - 40);
      ctx.fillText(title, VIEW_W / 2, viewH / 2 - 40);
      ctx.font = '900 34px system-ui';
      const score = `Sterne ${match.players[0].score} : ${match.players[1].score} · Siege ${match.wins[0]} : ${match.wins[1]}`;
      ctx.strokeText(score, VIEW_W / 2, viewH / 2 + 28);
      ctx.fillText(score, VIEW_W / 2, viewH / 2 + 28);
    }
  }

  return { draw };
}
