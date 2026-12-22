#!/usr/bin/env python3
"""V12.5 contact sheet for the foreground trio Leon / Mori / Eduard.

Renders idle/select/run/jump/pound/win straight from src/pixelart.js so
Leon can judge the new designs. Mori sits at his desk on his chair in
every frame. Usage: python3 tools/gen-trio-contact.py [out.png]
"""
import json, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else \
    Path.home() / 'workspace/your_files/star-battle/trio-v12-5-kontaktbogen.png'

dump = subprocess.run(
    ['node', '-e', """
import(process.argv[1]).then(m =>
  console.log(JSON.stringify({palettes: m.PALETTES, characters: m.CHARACTERS})));""",
     str(ROOT / 'src' / 'pixelart.js')],
    capture_output=True, text=True, check=True)
data = json.loads(dump.stdout)

FRAMES = ['idle', 'select', 'runA', 'runB', 'jump', 'fall', 'pound', 'win']
TRIO = [('leon', 'Leon — Cyberpunk-Jesus-Cosplay, Doppel-Halo'),
        ('mori', 'Mori — immer am Schreibtisch, rollt nur durch die Gegend'),
        ('eduard', 'Eduard der Eisen-Spion — Pump, Goldkette, rote Briefs')]
SCALE, PAD, LABEL_H, TITLE_H = 6, 18, 30, 64
CELL_W, CELL_H = 30 * SCALE + 8, 36 * SCALE + LABEL_H
W = PAD * 2 + len(FRAMES) * CELL_W
H = TITLE_H + len(TRIO) * (CELL_H + 34) + PAD

def font(size, bold=False):
    for path in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold
                 else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',):
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            pass
    return ImageFont.load_default()

img = Image.new('RGB', (W, H), (22, 26, 42))
d = ImageDraw.Draw(img)
for y in range(TITLE_H):
    t = y / TITLE_H
    d.line([(0, y), (W, y)], fill=(int(38 + 40 * t), int(30 + 30 * t), int(84 + 60 * t)))
d.text((PAD, 12), 'Sprite n Run V12.5 — Leon · Mori · Eduard',
       font=font(34, bold=True), fill=(255, 255, 255))
d.text((PAD, 42), 'Neue Designs aus src/pixelart.js (tools/gen-trio-contact.py)',
       font=font(18), fill=(205, 225, 255))

y = TITLE_H + 6
for cid, title in TRIO:
    pal = data['palettes'][cid]
    d.text((PAD, y), title, font=font(24, bold=True), fill=(255, 224, 130))
    y += 34
    for i, frame in enumerate(FRAMES):
        x0 = PAD + i * CELL_W
        d.rounded_rectangle([x0, y, x0 + CELL_W - 8, y + CELL_H - 6], 10,
                            fill=(34, 40, 62), outline=(70, 82, 116))
        rows = data['characters'][cid]['frames'][frame]
        for ry, row in enumerate(rows):
            for rx, ch in enumerate(row):
                if ch == '.':
                    continue
                hexcol = pal[ch].lstrip('#')
                rgb = tuple(int(hexcol[k:k + 2], 16) for k in (0, 2, 4))
                X = x0 + 4 + rx * SCALE
                Y = y + 4 + ry * SCALE
                d.rectangle([X, Y, X + SCALE - 1, Y + SCALE - 1], fill=rgb)
        d.text((x0 + 8, y + CELL_H - LABEL_H + 2), frame,
               font=font(18), fill=(190, 205, 235))
    y += CELL_H + 6

OUT.parent.mkdir(parents=True, exist_ok=True)
img.save(OUT)
print(OUT, img.size)
