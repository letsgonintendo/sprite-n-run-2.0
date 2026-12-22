#!/usr/bin/env python3
"""Export the pixel-art maps from src/pixelart.js as PNG sprite sheets.

The JS maps are the source of truth (the browser renders them directly);
these PNGs exist so the art can be reused/edited outside the browser.
Also builds a labelled contact sheet (heroes, enemies, flame, items,
tiles) for visual review. Requires: node (to dump the maps as JSON)
and Pillow.

Usage:
  python3 tools/gen-sprites.py [--contact PATH]
  --contact PATH   where to write the contact sheet
                   (default: assets/sprites/contact-sheet.png)
"""
import argparse, json, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'sprites'
OUT.mkdir(parents=True, exist_ok=True)

parser = argparse.ArgumentParser()
parser.add_argument('--contact', default=str(OUT / 'contact-sheet.png'))
args = parser.parse_args()

dump = subprocess.run(
    ['node', '-e', """
import(process.argv[1]).then(m => console.log(JSON.stringify({
  palettes: m.PALETTES, characters: m.CHARACTERS, flame: m.FLAME,
  tiles: m.TILES, enemies: m.ENEMIES, items: m.ITEM_ICONS
})));""", str(ROOT / 'src' / 'pixelart.js')],
    capture_output=True, text=True, check=True)
data = json.loads(dump.stdout)
PAL = data['palettes']

def validate(name, frames, palette):
    problems = []
    for frame, rows in frames.items():
        w = max(len(r) for r in rows)
        if any(len(r) != w for r in rows):
            problems.append(f'{name}/{frame}: ragged rows')
        unknown = set(''.join(rows)) - {'.', ' '} - set(PAL[palette])
        if unknown:
            problems.append(f'{name}/{frame}: unknown palette keys {sorted(unknown)}')
    return problems

problems = []
for char_name, char in data['characters'].items():
    problems += validate(char_name, char['frames'], char['palette'])
problems += validate('flame', {f'flicker{i}': f for i, f in enumerate(data['flame']['frames'])}, data['flame']['palette'])
problems += validate('tiles', data['tiles']['frames'], data['tiles']['palette'])
problems += validate('enemies', data['enemies']['frames'], data['enemies']['palette'])
problems += validate('items', data['items']['frames'], data['items']['palette'])
for p in problems:
    print('WARN', p, file=sys.stderr)

def render(rows, palette):
    w = max(len(r) for r in rows); h = len(rows)
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    px = img.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in ('.', ' '):
                continue
            hexcol = PAL[palette][ch].lstrip('#')
            px[x, y] = tuple(int(hexcol[i:i+2], 16) for i in (0, 2, 4)) + (255,)
    return img

def sheet(name, frames, palette, scale=4):
    imgs = [render(rows, palette) for rows in frames.values()]
    w = max(i.width for i in imgs); h = max(i.height for i in imgs)
    out = Image.new('RGBA', (w * len(imgs), h), (0, 0, 0, 0))
    for i, img in enumerate(imgs):
        out.paste(img, (i * w + (w - img.width) // 2, h - img.height), img)
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    out.save(OUT / f'{name}.png')
    print(name, list(frames.keys()), out.size)

for char_name, char in data['characters'].items():
    sheet(char_name, char['frames'], char['palette'])
sheet('flame', {f'flicker{i}': f for i, f in enumerate(data['flame']['frames'])}, data['flame']['palette'])
sheet('tiles', data['tiles']['frames'], data['tiles']['palette'])
sheet('enemies', data['enemies']['frames'], data['enemies']['palette'])
sheet('items', data['items']['frames'], data['items']['palette'])

# --- contact sheet -------------------------------------------------------
def font(size, bold=False):
    candidates = [
        '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold
        else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
        '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf' if bold
        else '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
    ]
    for path in candidates:
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default()

W = 1680
sections = []  # (title, [(label, image, scale)], cols, dark_cells)
hero_frames = ['idle', 'walkA', 'runA', 'jump', 'spinA', 'wall', 'pound', 'win']
for char_name, label in [('astronaut', 'Sprite Bro Eins (Astronaut)'),
                         ('ninja', 'Spuraito Bruo Zuwai (Ninja)')]:
    char = data['characters'][char_name]
    sections.append((label,
                     [(f, render(char['frames'][f], char['palette']), 5) for f in hero_frames if f in char['frames']],
                     8, False))
sections.append(('Gegner V6 — walker / turtle / shell / ghost / spiky / flyer / plant / lavaBubble',
                 [(name, render(rows, data['enemies']['palette']), 5)
                  for name, rows in data['enemies']['frames'].items()], 8, True))
sections.append(('Sprite-Flamme',
                 [(f'flicker{i}', render(rows, data['flame']['palette']), 6)
                  for i, rows in enumerate(data['flame']['frames'])], 8, True))
sections.append(('Items',
                 [(name, render(rows, data['items']['palette']), 7)
                  for name, rows in data['items']['frames'].items()], 8, False))
sections.append(('Tiles',
                 [(name, render(rows, data['tiles']['palette']), 7)
                  for name, rows in data['tiles']['frames'].items()], 8, False))

# Measure total height.
title_h, section_h, label_h, pad = 92, 52, 34, 22
height = title_h + pad
for _, cells, cols, _ in sections:
    rows_n = (len(cells) + cols - 1) // cols
    cell_h = max(img.height * scale for _, img, scale in cells) + label_h + 14
    height += section_h + rows_n * cell_h + pad

img = Image.new('RGB', (W, height), (24, 32, 54))
d = ImageDraw.Draw(img)
# Sky-gradient header band.
for y in range(title_h):
    t = y / title_h
    d.line([(0, y), (W, y)], fill=(int(40 + 60 * t), int(90 + 70 * t), int(170 + 50 * t)))
d.text((pad, 18), 'Star Battle V6 — Sprite-Kontaktbogen', font=font(42, bold=True), fill=(255, 255, 255))
d.text((pad, 62), 'Eigene Pixel-Art aus src/pixelart.js (tools/gen-sprites.py)', font=font(21), fill=(220, 238, 255))

y = title_h + pad
for title, cells, cols, dark_cells in sections:
    d.text((pad, y), title, font=font(27, bold=True), fill=(255, 232, 150))
    y += section_h
    cell_w = (W - pad * 2) // cols
    cell_h = max(im.height * scale for _, im, scale in cells) + label_h + 14
    for idx, (label, sprite, scale) in enumerate(cells):
        cx = pad + (idx % cols) * cell_w
        cy = y + (idx // cols) * cell_h
        # Cell backdrop: sky+ground for heroes, alternating light/dark for enemies.
        if dark_cells and idx % 2 == 1:
            d.rounded_rectangle([cx + 4, cy, cx + cell_w - 4, cy + cell_h - 8], 14, fill=(34, 38, 66))
            label_col = (230, 238, 255)
        else:
            d.rounded_rectangle([cx + 4, cy, cx + cell_w - 4, cy + cell_h - 8], 14, fill=(135, 206, 250))
            d.rectangle([cx + 4, cy + cell_h - 8 - label_h - 16, cx + cell_w - 4, cy + cell_h - 8 - label_h], fill=(66, 184, 79))
            label_col = (255, 255, 255)
        big = sprite.resize((sprite.width * scale, sprite.height * scale), Image.NEAREST)
        img.paste(big, (cx + (cell_w - big.width) // 2, cy + cell_h - 8 - label_h - big.height), big)
        tw = d.textlength(label, font=font(19))
        d.text((cx + (cell_w - tw) / 2, cy + cell_h - 8 - label_h + 6), label, font=font(19), fill=label_col)
    y += ((len(cells) + cols - 1) // cols) * cell_h + pad

contact_path = Path(args.contact)
contact_path.parent.mkdir(parents=True, exist_ok=True)
img.save(contact_path)
print('contact sheet', contact_path, img.size)
if problems:
    sys.exit(1)
