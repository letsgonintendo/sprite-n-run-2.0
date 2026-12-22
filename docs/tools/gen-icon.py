#!/usr/bin/env python3
"""Generate Sprite n Run V12 pixel-art app icons (flame + sunglasses)."""
from PIL import Image, ImageDraw
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
# 32x32 pixel map, scaled nearest-neighbour.
ROWS=[
"................................",
"...............KK...............",
"..............KOOK..............",
".............KOYYOK.............",
"............KOYYYYOK............",
"...........KOYYWWYYOK...........",
"..........KOYWWYYYYYOK..........",
".........KOYYYYYYYYYYOK...KK....",
"........KOYYYYYYYYYYYYOK.KOOK...",
".......KOYYYYYYYYYYYYYYOKOOK....",
"......KOYYYYYYYYYYYYYYYYOOK.....",
".....KOYYYYYYYYYYYYYYYYYYOK.....",
"....KOYYYYKKKKKKKKKKKKYYYYOK....",
"...KOYYYKKKKKKKKKKKKKKKKYYYOK...",
"...KOYYKKWWKKKKKKKKWWKKYYOOK....",
"..KOYYYKKKKKKKKKKKKKKKKYYYOOK...",
"..KOYYYYKKKKKKKKKKKKKKYYYYOOK...",
".KOYYYYYYKKKKKKKKKKKKYYYYYYOOK..",
".KOYYYYYYYYYYYYYYYYYYYYYYYYOOK..",
".KOYYYYYYYYKKYYYYYYKKYYYYYYOOK..",
"..KOYYYYYYYYKKKKKKKKYYYYYYOOK...",
"..KOYYYYYYYYYYYYYYYYYYYYYYOOK...",
"...KOOYYYYYYYYPPPPYYYYYYOOK.....",
"....KOOOYYYYYYYYYYYYYYOOK.......",
".....KKOOOYYYYYYYYYOOKK.........",
".......KKOOOOOOOOOOKK...........",
".........KKKKKKKKKK.............",
"................................",
"................................",
"................................",
"................................",
"................................",
]
PAL={'.':(14,22,38,255),'K':(10,16,30,255),'O':(255,122,0,255),'Y':(255,216,61,255),'W':(255,255,255,255),'P':(255,107,122,255),'N':(255,122,0,255)}
def make(size):
    base=Image.new('RGBA',(32,32))
    px=base.load()
    for y,row in enumerate(ROWS):
        row=row.ljust(32,'.')[:32]
        for x,ch in enumerate(row): px[x,y]=PAL.get(ch,PAL['.'])
    # rounded-corner alpha mask at final size, pixel art itself stays crisp
    img=base.resize((size,size),Image.NEAREST)
    mask=Image.new('L',(size,size),0); d=ImageDraw.Draw(mask)
    d.rounded_rectangle([0,0,size-1,size-1],radius=max(2,size//6),fill=255)
    img.putalpha(mask)
    return img
outs={
 ROOT/'icon-192.png':192, ROOT/'icon-512.png':512, ROOT/'apple-touch-icon.png':180,
 ROOT/'favicon-32.png':32, ROOT/'resources/icon.png':1024,
 ROOT/'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png':1024,
}
for path,size in outs.items():
    path.parent.mkdir(parents=True,exist_ok=True); make(size).save(path)
for name,size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
    d=ROOT/f'android/app/src/main/res/mipmap-{name}'
    for fn in ('ic_launcher.png','ic_launcher_round.png','ic_launcher_foreground.png'):
        make(size).save(d/fn)
# Splash: dark bg, centered icon
splash=Image.new('RGBA',(2732,2732),(14,22,38,255)); icon=make(900)
splash.alpha_composite(icon,((2732-900)//2,(2732-900)//2)); splash.save(ROOT/'resources/splash.png')
print('icons written', len(outs)+15)
