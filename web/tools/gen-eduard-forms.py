#!/usr/bin/env python3
"""V12.6 contact sheet: Eduard basis + Pump-Form 1/2/3.

Renders idle/run/jump/pound/win from src/pixelart.js with the same gold
hair recolour the game uses, plus aura flames, spiky hair, lightning,
floating rocks and the stage-3 aura pillar drawn around the sprite.
Usage: python3 tools/gen-eduard-forms.py [out.png]
"""
import json, math, random, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else \
    Path.home() / 'workspace/your_files/star-battle/eduard-formen.png'

dump = subprocess.run(
    ['node', '-e', """
import(process.argv[1]).then(m =>
  console.log(JSON.stringify({palettes: m.PALETTES, characters: m.CHARACTERS})));""",
     str(ROOT / 'src' / 'pixelart.js')],
    capture_output=True, text=True, check=True)
data = json.loads(dump.stdout)
pal = data['palettes']['eduard']
frames_all = data['characters']['eduard']['frames']

FORM_MAPS = [
    {},
    {'H': 'Y', 'h': 'y', 'u': 'I'},
    {'H': 'Y', 'h': 'c', 'u': 'I', 'E': 'I', 'B': 'J'},
    {'H': 'I', 'h': 'Y', 'u': 'W', 'E': 'I', 'B': 'J', 'S': 'L', 'A': 'L'},
]
FORMS = [('BASISFORM', 'Spion-Haar, Goldkette, rote Briefs'),
         ('PUMP-FORM 1', 'Goldene Haare, Aura-Flammen, leuchtende Augen'),
         ('PUMP-FORM 2', 'Längere Spitzen, Blitz-Aura, schwebende Steine'),
         ('MAX-PUMP-FORM', 'Riesige Haare, Aura-Säule, Briefs + Kette glühen')]
FRAMES = ['idle', 'runA', 'jump', 'pound', 'win']
SCALE, PAD, LABEL_H, TITLE_H = 6, 18, 30, 78
CELL_W, CELL_H = 30 * SCALE + 44, 36 * SCALE + LABEL_H + 66
W = PAD * 2 + len(FRAMES) * CELL_W
H = TITLE_H + len(FORMS) * (CELL_H + 34) + PAD

def font(size, bold=False):
    path = ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold
            else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.load_default()

def hexrgb(h):
    h = h.lstrip('#')
    return tuple(int(h[k:k + 2], 16) for k in (0, 2, 4))

img = Image.new('RGB', (W, H), (22, 26, 42))
d = ImageDraw.Draw(img, 'RGBA')
for y in range(TITLE_H):
    t = y / TITLE_H
    d.line([(0, y), (W, y)], fill=(int(38 + 40 * t), int(30 + 30 * t), int(84 + 60 * t)))
d.text((PAD, 12), 'Sprite n Run V12.6 — Eduard: Basis + Pump-Formen 1-3',
       font=font(34, bold=True), fill=(255, 255, 255))
d.text((PAD, 42), 'Hantel stehend aufladen, loslassen = verwandeln. Form bleibt aktiv, '
       'Aufladen ist verwundbar.', font=font(18), fill=(205, 225, 255))

rng = random.Random(12)
y = TITLE_H + 6
for stage, (title, sub) in enumerate(FORMS):
    d.text((PAD, y), f'{title} — {sub}', font=font(24, bold=True),
           fill=(255, 224, 130) if stage else (200, 210, 230))
    y += 34
    for i, frame in enumerate(FRAMES):
        x0 = PAD + i * CELL_W
        d.rounded_rectangle([x0, y, x0 + CELL_W - 8, y + CELL_H - 6], 10,
                            fill=(34, 40, 62), outline=(70, 82, 116))
        cx = x0 + CELL_W // 2
        base_y = y + CELL_H - LABEL_H - 8
        if stage >= 3:  # aura pillar
            for k in range(46, 0, -2):
                d.rectangle([cx - k, y + 6, cx + k, base_y],
                            fill=(255, 170, 0, 7))
        if stage > 0:  # aura flames
            for k in range(26):
                fx = cx + rng.uniform(-62, 62)
                fh = rng.uniform(50, 120 + stage * 55)
                fw = rng.uniform(9, 17)
                col = (255, 216, 61, 120) if k % 3 else (255, 140, 0, 110)
                d.polygon([(fx - fw, base_y), (fx, base_y - fh), (fx + fw, base_y)],
                          fill=col)
            if stage >= 2:  # lightning + floating rocks + cracks
                for k in range(5):
                    lx = cx + rng.choice([-1, 1]) * rng.uniform(48, 78)
                    ly = base_y - rng.uniform(90, 210)
                    pts = [(lx, ly)]
                    for _ in range(3):
                        lx += rng.uniform(-16, 16); ly -= rng.uniform(18, 34)
                        pts.append((lx, ly))
                    d.line(pts, fill=(191, 234, 255, 235), width=3)
                for k in range(7):
                    rx = cx + rng.uniform(-82, 82)
                    ry = base_y - rng.uniform(6, 120)
                    d.rectangle([rx - 6, ry - 4, rx + 6, ry + 4], fill=(93, 74, 56, 255))
                for k in (-2, -1, 1, 2):
                    d.line([(cx + k * 8, base_y + 2),
                            (cx + k * (30 + stage * 10), base_y + 6)],
                           fill=(20, 14, 10, 220), width=3)
        rows = frames_all[frame]
        fmap = FORM_MAPS[stage]
        sx = cx - 15 * SCALE
        sy = base_y - 36 * SCALE
        for ry, row in enumerate(rows):
            for rx, ch in enumerate(row):
                ch = fmap.get(ch, ch)
                if ch == '.' or ch not in pal:
                    continue
                X, Y = sx + rx * SCALE, sy + ry * SCALE
                d.rectangle([X, Y, X + SCALE - 1, Y + SCALE - 1], fill=hexrgb(pal[ch]))
        if stage > 0:  # spiky golden hair + glowing eyes
            head_y = sy + 4 * SCALE
            spikes = 5 + stage * 2
            hair_len = 30 + stage * 24
            for k in range(spikes):
                f = k / (spikes - 1)
                hx = cx + (f - 0.5) * 118
                lean = (f - 0.5) * (26 + stage * 16)
                tip_y = head_y - hair_len * (0.72 + 0.5 * math.sin(f * math.pi))
                d.polygon([(hx - 13, head_y + 16), (hx + lean, tip_y),
                           (hx + 13, head_y + 16)],
                          fill=(255, 216, 61) if k % 2 else (255, 233, 138))
            d.ellipse([cx - 34, head_y + 22, cx + 34, head_y + 52],
                      fill=(255, 228, 94, 70))
            if stage >= 3:  # glowing briefs + chain
                d.ellipse([cx - 44, base_y - 92, cx + 44, base_y - 40],
                          fill=(255, 71, 87, 66))
                d.ellipse([cx - 40, base_y - 168, cx + 40, base_y - 118],
                          fill=(255, 216, 61, 66))
        d.text((x0 + 10, y + CELL_H - LABEL_H + 2), frame,
               font=font(18), fill=(190, 205, 235))
    y += CELL_H + 6

OUT.parent.mkdir(parents=True, exist_ok=True)
img.save(OUT)
print(OUT, img.size)
