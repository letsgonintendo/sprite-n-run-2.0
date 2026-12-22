#!/usr/bin/env python3
"""Export the pixel-art maps from src/pixelart.js as PNG sprite sheets.

The JS maps are the source of truth (the browser renders them directly);
these PNGs exist so the art can be reused/edited outside the browser.
Requires: node (to dump the maps as JSON) and Pillow.
"""
import json, subprocess, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'sprites'
OUT.mkdir(parents=True, exist_ok=True)

dump = subprocess.run(
    ['node', '-e', """
import(process.argv[1]).then(m => console.log(JSON.stringify({
  palettes: m.PALETTES, characters: m.CHARACTERS, flame: m.FLAME,
  tiles: m.TILES, enemies: m.ENEMIES, items: m.ITEM_ICONS
})));""", str(ROOT / 'src' / 'pixelart.js')],
    capture_output=True, text=True, check=True)
data = json.loads(dump.stdout)
PAL = data['palettes']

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
        out.paste(img, (i * w, h - img.height))
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    out.save(OUT / f'{name}.png')
    print(name, list(frames.keys()), out.size)

for char_name, char in data['characters'].items():
    sheet(char_name, char['frames'], char['palette'])
sheet('flame', {f'flicker{i}': f for i, f in enumerate(data['flame']['frames'])}, data['flame']['palette'])
sheet('tiles', data['tiles']['frames'], data['tiles']['palette'])
sheet('enemies', data['enemies']['frames'], data['enemies']['palette'])
sheet('items', data['items']['frames'], data['items']['palette'])
