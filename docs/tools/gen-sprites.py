#!/usr/bin/env python3
"""Export the pixel-art maps from src/pixelart.js as PNG sprite sheets.

The JS maps are the source of truth (the browser renders them directly);
these PNGs exist so the art can be reused/edited outside the browser.
Also builds a labelled contact sheet (heroes, enemies, flame, items,
tiles) for visual review. Requires: node (to dump the maps as JSON)
and Pillow.

Usage:
  python3 tools/gen-sprites.py [--contact PATH] [--gen-v8]
  --contact PATH   where to write the contact sheet
                   (default: assets/sprites/contact-sheet.png)
  --gen-v8         regenerate the 10 V8 heroes (palettes + frames, plus the
                   select frame of astronaut/ninja) inside src/pixelart.js
                   from the parametric generator below, then exit. The
                   generated regions are fenced by V8 markers.
"""
import argparse, json, math, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'sprites'
OUT.mkdir(parents=True, exist_ok=True)

parser = argparse.ArgumentParser()
parser.add_argument('--contact', default=str(OUT / 'contact-sheet.png'))
parser.add_argument('--gen-v8', action='store_true')
args = parser.parse_args()

# ===========================================================================
# V8 parametric character generator (Sprite n Run V8, 10 new heroes).
# Each hero is defined by palette + body/headgear/accessory spec; the 22
# poses come from shared pose tables (leg/arm positions, lean, squash,
# face). Shapes are filled with diagonal light/shade + dither and a dark
# outline, so the result reads as hand-set pixel art on the same 30x36
# canvas as astronaut/ninja. Frame list = existing 21 + new 'select'.
# ===========================================================================

GW, GH = 30, 36
V8_FRAMES = ['idle','walkA','walkB','runA','runB','skid','jump','fall','spinA','spinB',
          'wall','crouch','sneakA','sneakB','pound','stun','win','land','push','drink','climb','select']

# shading: base key -> (light, shade)
SHADE = {'A':('L','a'),'B':('J','b'),'C':('I','c'),'H':('u','h'),'S':('S','s'),
         'G':('G','g'),'Y':('Y','y'),'W':('W','w'),'D':('D','K'),'E':('W','E'),
         'P':('P','P'),'M':('M','M'),'K':('K','K'),'s':('S','s'),'a':('A','a'),
         'b':('B','b'),'c':('C','c'),'h':('H','h'),'g':('G','g'),'y':('Y','y'),'w':('W','w')}

class Canvas:
    def __init__(self):
        self.g = [['.']*GW for _ in range(GH)]
    def px(self, x, y, ch):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < GW and 0 <= y < GH and ch != '.':
            self.g[y][x] = ch
    def get(self, x, y):
        return self.g[y][x] if 0 <= x < GW and 0 <= y < GH else '.'
    def _fill(self, pts, base, outline=True, shade=True):
        """pts: set of (x,y). Fill with diagonal light/shade + dither, K outline on border."""
        if not pts: return
        xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        x0,x1,y0,y1 = min(xs),max(xs),min(ys),max(ys)
        light, dark = SHADE.get(base,(base,base))
        for (x,y) in pts:
            if outline and any((x+dx,y+dy) not in pts for dx,dy in ((1,0),(-1,0),(0,1),(0,-1))):
                self.px(x,y,'K'); continue
            ch = base
            if shade:
                t = ((x-x0) + (y-y0)*1.4) / max(1,(x1-x0)+(y1-y0)*1.4)
                if t < 0.30: ch = light
                elif t < 0.40 and (x+y) % 2 == 0: ch = light
                elif t > 0.78: ch = dark
                elif t > 0.68 and (x+y) % 2 == 0: ch = dark
            self.px(x,y,ch)
    def blob(self, cx, cy, rx, ry, base, outline=True, shade=True):
        pts = {(x,y) for x in range(int(cx-rx-1),int(cx+rx+2)) for y in range(int(cy-ry-1),int(cy+ry+2))
               if ((x-cx)/rx)**2 + ((y-cy)/ry)**2 <= 1.0}
        self._fill(pts, base, outline, shade)
    def rrect(self, x0, y0, x1, y1, r, base, outline=True, shade=True):
        pts = set()
        for x in range(int(x0), int(x1)+1):
            for y in range(int(y0), int(y1)+1):
                cx = min(max(x, x0+r), x1-r); cy = min(max(y, y0+r), y1-r)
                if (x-cx)**2 + (y-cy)**2 <= r*r + 0.5: pts.add((x,y))
        self._fill(pts, base, outline, shade)
    def poly(self, points, base, outline=True, shade=True):
        xs=[p[0] for p in points]; ys=[p[1] for p in points]
        pts=set()
        for x in range(int(min(xs)), int(max(xs))+1):
            for y in range(int(min(ys)), int(max(ys))+1):
                inside=False; n=len(points)
                for i in range(n):
                    x1,y1=points[i]; x2,y2=points[(i+1)%n]
                    if (y1>y)!=(y2>y) and x < (x2-x1)*(y-y1)/(y2-y1)+x1: inside=not inside
                if inside: pts.add((x,y))
        # include vertices/edges
        for i in range(len(points)):
            self._line_pts(points[i], points[(i+1)%len(points)], pts)
        self._fill(pts, base, outline, shade)
    def _line_pts(self, p, q, pts):
        steps = max(2, int(max(abs(q[0]-p[0]), abs(q[1]-p[1]))*2))
        for i in range(steps+1):
            pts.add((round(p[0]+(q[0]-p[0])*i/steps), round(p[1]+(q[1]-p[1])*i/steps)))
    def line(self, p, q, width, base, outline=True, shade=False):
        pts=set(); steps=max(2,int(max(abs(q[0]-p[0]),abs(q[1]-p[1]))*2))
        r=width/2
        for i in range(steps+1):
            cx=p[0]+(q[0]-p[0])*i/steps; cy=p[1]+(q[1]-p[1])*i/steps
            for x in range(int(cx-r-1),int(cx+r+2)):
                for y in range(int(cy-r-1),int(cy+r+2)):
                    if (x-cx)**2+(y-cy)**2 <= r*r+0.3: pts.add((x,y))
        self._fill(pts, base, outline, shade)
    def rect(self, x0,y0,x1,y1,ch):
        for x in range(int(x0),int(x1)+1):
            for y in range(int(y0),int(y1)+1): self.px(x,y,ch)
    def ring(self, cx, cy, rx, ry, ch, width=1):
        for a in range(0,360,3):
            for k in range(width):
                x=cx+math.cos(math.radians(a))*(rx-k*0.7); y=cy+math.sin(math.radians(a))*(ry-k*0.7)
                self.px(x,y,ch)
    def sparkle(self, cx, cy, ch='Y'):
        for dx,dy in ((0,-2),(0,-1),(0,0),(0,1),(0,2),(-2,0),(-1,0),(1,0),(2,0)):
            self.px(cx+dx,cy+dy,ch)
        self.px(cx,cy,'W')
    def rows(self):
        return [''.join(r) for r in self.g]

# ---------------------------------------------------------------- poses
# leg pose: (back foot, front foot, back knee, front knee)  hips at (12,27)/(18,27)+dy
LEGS = {
 'stand':  ((10,34),(20,34),(11,31),(19,31)),
 'walkA':  ((7,33),(21,34),(10,30),(19,31)),
 'walkB':  ((13,34),(17,32),(12,31),(18,30)),
 'runA':   ((4,30),(23,33),(8,29),(20,30)),
 'runB':   ((9,34),(20,30),(11,31),(21,27)),
 'skid':   ((15,34),(22,34),(13,31),(20,30)),
 'jump':   ((10,32),(20,31),(9,28),(21,28)),
 'fall':   ((8,34),(22,33),(10,30),(20,30)),
 'crouch': ((6,34),(23,34),(8,30),(22,30)),
 'sneakA': ((8,34),(20,33),(10,30),(19,29)),
 'sneakB': ((12,33),(21,34),(11,30),(20,30)),
 'wall':   ((11,34),(26,27),(10,30),(21,30)),
 'push':   ((7,34),(21,34),(10,31),(19,30)),
 'climbA': ((10,31),(20,34),(8,28),(21,30)),
 'win':    ((11,34),(22,30),(12,31),(20,29)),
 'land':   ((6,34),(24,34),(8,31),(22,31)),
 'select': ((9,34),(21,34),(11,31),(19,30)),
 'spin':   ((11,33),(19,33),(10,30),(20,30)),
 'stun':   ((9,34),(21,34),(11,31),(19,31)),
}
# arm pose per side: (elbow, hand) relative shoulder (9,20)/(21,20); mirrored for left via x'=30-x
ARMS_R = {
 'down':   ((23,24),(23,28)), 'swingF': ((22,24),(20,27)), 'swingB': ((24,23),(26,26)),
 'pumpF':  ((24,24),(20,21)), 'pumpB':  ((23,25),(26,22)),
 'up':     ((24,15),(25,9)),  'upOut':  ((25,16),(27,11)),
 'hip':    ((25,23),(20,26)), 'push':   ((25,20),(28,19)),
 'drink':  ((24,19),(22,16)), 'climbHi':((24,13),(23,5)), 'climbLo':((25,15),(25,8)),
 'flail':  ((25,16),(27,12)), 'limp':   ((24,25),(25,29)),
 'sneak':  ((24,23),(21,25)), 'wall':   ((25,16),(27,11)),
 'select': ((23,16),(24,10)),  'tuck':   ((22,23),(18,25)),
 'balance':((24,20),(27,22)), 'skid':   ((24,22),(27,25)),
}
def mirror(p): return (29-p[0], p[1])

V8_POSES = {
 # frame: dict(legs, armL, armR, dy, lean, squash, eyes, mouth, fx)
 'idle':   dict(legs='stand', armL='down', armR='down', eyes='open', mouth='smile'),
 'walkA':  dict(legs='walkA', armL='swingF', armR='swingB', dy=0, eyes='open', mouth='smile'),
 'walkB':  dict(legs='walkB', armL='swingB', armR='swingF', dy=-1, eyes='open', mouth='smile'),
 'runA':   dict(legs='runA', armL='pumpB', armR='pumpF', dy=-1, lean=3, eyes='determined', mouth='grin'),
 'runB':   dict(legs='runB', armL='pumpF', armR='pumpB', dy=0, lean=3, eyes='determined', mouth='grin'),
 'skid':   dict(legs='skid', armL='skid', armR='balance', lean=-3, eyes='determined', mouth='flat', fx='dust'),
 'jump':   dict(legs='jump', armL='upOut', armR='up', dy=-2, eyes='happy', mouth='grin'),
 'fall':   dict(legs='fall', armL='flail', armR='flail', dy=-2, eyes='open', mouth='o'),
 'spinA':  dict(legs='spin', armL='balance', armR='balance', dy=-1, eyes='determined', mouth='grin', fx='spin'),
 'spinB':  dict(legs='spin', armL='balance', armR='balance', dy=-1, eyes='open', mouth='smile', fx='spin', back=True),
 'wall':   dict(legs='wall', armL='swingB', armR='wall', dx=1, lean=1, eyes='determined', mouth='flat'),
 'crouch': dict(legs='crouch', armL='down', armR='down', squash=0.74, eyes='open', mouth='smile'),
 'sneakA': dict(legs='sneakA', armL='sneak', armR='sneak', squash=0.84, lean=2, eyes='determined', mouth='smirk'),
 'sneakB': dict(legs='sneakB', armL='sneak', armR='sneak', squash=0.84, lean=2, dy=-1, eyes='determined', mouth='smirk'),
 'pound':  dict(legs='stand', armL='tuck', armR='tuck', eyes='determined', mouth='grin', flip=True, fx='pound'),
 'stun':   dict(legs='stun', armL='limp', armR='limp', lean=-2, eyes='dizzy', mouth='o', fx='stars'),
 'win':    dict(legs='win', armL='upOut', armR='up', dy=-2, eyes='happy', mouth='grin', fx='sparkle'),
 'land':   dict(legs='land', armL='balance', armR='balance', squash=0.82, eyes='happy', mouth='grin', fx='dust'),
 'push':   dict(legs='push', armL='push', armR='push', lean=3, eyes='determined', mouth='flat', fx='push'),
 'drink':  dict(legs='stand', armL='hip', armR='drink', eyes='closed', mouth='smile', fx='drink'),
 'climb':  dict(legs='climbA', armL='climbLo', armR='climbHi', dy=-1, eyes='determined', mouth='flat'),
 'select': dict(legs='select', armL='hip', armR='select', dy=-1, eyes='wink', mouth='grin', fx='sparkle', item=True),
}

# ---------------------------------------------------------------- character specs
# palette letters: K S s P H h u A a L B b J C c I W w Y y D M E G g
def pal(K,S,s,P,H,h,u,A,a,L,B,b,J,C,c,I,W,w,Y,y,D,M,E,G,g):
    return dict(K=K,S=S,s=s,P=P,H=H,h=h,u=u,A=A,a=a,L=L,B=B,b=b,J=J,C=C,c=c,I=I,
                W=W,w=w,Y=Y,y=y,D=D,M=M,E=E,G=G,g=g)

V8_CHARS = {}
def char(cid, palette, **kw):
    d = dict(id=cid, palette=palette, head_rx=7, body_w=13, torso='A', pants='B',
             sleeve='A', boot='D', glove=None, skirt=None, back=None, hat=None,
             hair_style=None, face='normal', item=None, hip_item=None, detail=None)
    d.update(kw); V8_CHARS[cid] = d

char('cowboy', pal('#2a1a12','#f2c79b','#d9a06b','#ff9db0','#6b4226','#4a2c17','#96602f',
     '#f3e2c2','#d9b98a','#fff6e0','#8a5a2e','#5f3c1c','#c98d4e','#c22e3e','#8f1d2c','#ff6b7a',
     '#fff8ec','#e8dcc4','#ffd83d','#d98e00','#4a2c17','#a51f2d','#45d2ff','#35d07a','#1e8a4c'),
     torso='A', pants='E', sleeve='A', boot='B', hat='cowboy', hair_style='sides',
     item='lasso', hip_item='lasso_hip', detail='cowboy')
# pants E is denim for cowboy: override E to blue, G unused green
V8_CHARS['cowboy']['palette']['E'] = '#3a6ea5'

char('waldlaeuferin', pal('#201612','#b5794e','#8f5a35','#e08a6d','#3d2417','#241408','#6b4226',
     '#2e7d5b','#1c523c','#4cb08a','#7a4a26','#54300f','#a06a38','#e2703a','#b04a1e','#ffa06b',
     '#fff3e0','#e8d5b5','#ffd83d','#d98e00','#3c2412','#7a2e1e','#2ed3b7','#35d07a','#1e8a4c'),
     hat=None, hair_style='long_braid', back='bow', item='leaf', detail='aiyana', skirt='tunic', pants='D')

char('piratin', pal('#1c1420','#ffd9b3','#eda96f','#ff9db0','#a83226','#701c14','#d96a4a',
     '#14666e','#0b4249','#2a97a3','#2c2c3e','#171724','#4a4a63','#e63946','#a51f2d','#ff8a94',
     '#fff8ec','#e8dcc4','#ffd83d','#d98e00','#241a12','#a51f2d','#45d2ff','#35d07a','#1e8a4c'),
     hat='tricorn', hair_style='long_wavy', skirt='coat', item='cutlass', hip_item='cutlass_hip', detail='pirate')

char('ritter', pal('#141a26','#ffd9b3','#eda96f','#ff9db0','#5a3a1e','#3c2612','#8a5f33',
     '#b9c6d8','#7e93b5','#eef4ff','#2a5fa8','#173a6e','#5b8fd6','#e63946','#a51f2d','#ff8a94',
     '#ffffff','#d8e4f2','#ffd83d','#d98e00','#3a4658','#a51f2d','#45d2ff','#35d07a','#1e8a4c'),
     head_rx=7.5, body_w=15, torso='A', pants='A', sleeve='A', boot='D', glove='A',
     hat='knight', back='cape', item='sword', hip_item='sword_hip', detail='knight', skirt='tabard')

char('roboter', pal('#101820','#d8f4ff','#9fd4ee','#ff9db0','#8fa8bc','#5d7488','#c9dcea',
     '#2ea8a0','#177a72','#5fe0d4','#5d7488','#3a4c5e','#8fa8bc','#ff9f2e','#d96f08','#ffc46b',
     '#ffffff','#d8e4f2','#ffd83d','#d98e00','#2c3a48','#0b2a3a','#45f2ff','#35d07a','#1e8a4c'),
     head_rx=7.5, body_w=14, torso='A', pants='B', sleeve='B', boot='D', glove='B',
     face='robot', hat='robot', back='backpack', item='thumb', detail='robot')

char('magierin', pal('#1e1430','#ffe3c9','#f2c79b','#ffb3c9','#c9b8ff','#9775fa','#e6dcff',
     '#6d3fc0','#48257f','#9775fa','#3d2470','#261547','#5b3a9e','#ff8fb3','#e2547e','#ffc2d4',
     '#fff8ff','#e6dcff','#ffd83d','#d98e00','#2c1a4d','#a51f2d','#7dd7ff','#35d07a','#1e8a4c'),
     head_rx=6.5, body_w=12, hat='mage', hair_style='long', skirt='robe',
     item='wand', hip_item='wand_hip', detail='mage')

char('samurai', pal('#14161f','#f2c79b','#d9a06b','#f0a58a','#23232e','#101018','#45455a',
     '#2a4a7f','#17305c','#4a72b0','#5d6b82','#3c4658','#8a99b3','#c22e3e','#8f1d2c','#ff6b7a',
     '#f7faff','#d8e4f2','#ffd83d','#d98e00','#2c2118','#8f2c1e','#45d2ff','#35d07a','#1e8a4c'),
     head_rx=6.5, body_w=12, hat='topknot', hair_style='cap', skirt='hakama',
     item='katana', hip_item='katana_hip', detail='samurai', boot='D')

char('wikingerin', pal('#1c1610','#ffd9b3','#eda96f','#ff9db0','#f2c94c','#d98e00','#ffe9a3',
     '#7a4a26','#54300f','#a06a38','#14666e','#0b4249','#2a97a3','#e2703a','#b04a1e','#ffa06b',
     '#fff3e0','#e8d5b5','#ffd83d','#d98e00','#3c2412','#a51f2d','#45d2ff','#35d07a','#1e8a4c'),
     hat='viking', hair_style='braids', back='shield', item='axe', hip_item='axe_hip',
     detail='viking', skirt='tunic', torso='B', sleeve='B', pants='A')

char('detektiv', pal('#201a14','#f2c79b','#d9a06b','#f0a58a','#6e6257','#4a4038','#9a8d7d',
     '#c9b18a','#a0875c','#e8d8b5','#4a4038','#2e2822','#6e6257','#7a2e3a','#521c26','#b04a5c',
     '#fff8ec','#e8dcc4','#ffd83d','#d98e00','#33291e','#8f2c1e','#45d2ff','#35d07a','#1e8a4c'),
     hat='fedora', hair_style='sides', skirt='coat', item='magnifier', hip_item='magnifier_hip',
     detail='detective', mustache=True)

char('rennfahrerin', pal('#1c1016','#ffd9b3','#eda96f','#ff9db0','#3c2412','#241408','#6b4226',
     '#e63946','#a51f2d','#ff8a94','#23232e','#101018','#45455a','#ffd83d','#d98e00','#ffe98a',
     '#ffffff','#d8e4f2','#ffd83d','#d98e00','#23232e','#a51f2d','#45d2ff','#35d07a','#1e8a4c'),
     hat='racer', hair_style='ponytail', item='flag', detail='racer', glove='B', boot='C')

# V12 foreground heroes
char('leon', pal('#150f2b','#ffd9b3','#e8a05c','#ff9db0','#ffcf3d','#c77400','#fff6c9',
     '#f4f0ff','#b9a8e8','#ffffff','#7b2ff7','#3d1a73','#c39bff','#ff7a00','#c75b00','#ffb85c',
     '#ffffff','#e6dcff','#ffd83d','#d98e00','#241243','#a51f2d','#22e6ff','#35d07a','#1e8a4c'),
     body_w=14, hat='leon', hair_style='long_wavy', skirt='robe', item='chain', detail='leon')
char('mori', pal('#0d1017','#f2c79b','#cf9257','#e08a6d','#2a2438','#14101f','#453f5c',
     '#2a3140','#141922','#46536e','#2b3a55','#182238','#4a6285','#ff7a00','#c75b00','#ffb85c',
     '#ffffff','#d8e4f2','#ffd83d','#d98e00','#0d1017','#a51f2d','#22e6ff','#35d07a','#1e8a4c'),
     body_w=13, hat='mori', hair_style='sides', item='mouse', detail='mori', mustache=False)
char('eduard', pal('#190d12','#f7c489','#d98f4e','#e08a6d','#241a2e','#120c18','#453f5c',
     '#f7c489','#d98f4e','#ffe9c9','#d7263d','#8f1220','#ff7a86','#ffd83d','#d98e00','#ffe98a',
     '#f7c489','#d98f4e','#ffd83d','#d98e00','#23232e','#8f1220','#22e6ff','#35d07a','#1e8a4c'),
     head_rx=7.5, body_w=14, sleeve='A', hat='eduard', hair_style='sides', item='dumbbell', detail='eduard')

# ---------------------------------------------------------------- drawing
def draw_char(spec, frame):
    pose = dict(V8_POSES[frame])
    c = Canvas()
    dy = pose.get('dy', 0); dx = pose.get('dx', 0)
    cx = 15 + dx
    hip_y = 27 + dy; shoulder_y = 20 + dy; head_cy = 12 + dy
    bw = spec['body_w']; tx0 = cx - bw//2; tx1 = cx + bw//2
    back = pose.get('back', False)

    # ---- back accessory
    ba = spec['back']
    if ba == 'cape':
        c.poly([(tx0+1,shoulder_y-2),(tx0-5,shoulder_y+2),(tx0-6,33+dy),(tx0+2,31+dy)], 'C')
        c.poly([(tx0-5,shoulder_y+2),(tx0-6,33+dy),(tx0-3,32+dy)], 'c', outline=False, shade=False)
    elif ba == 'shield':
        c.blob(6, 24+dy, 5.5, 6.5, 'A')
        c.ring(6, 24+dy, 4.2, 5.2, 'C', 2)
        c.blob(6, 24+dy, 1.8, 1.8, 'Y')
        c.px(6,24+dy,'W')
    elif ba == 'bow':
        pts = [(7+ -2.5*math.sin(math.pi*t), 8+dy+22*t) for t in [i/12 for i in range(13)]]
        for i in range(len(pts)-1): c.line(pts[i], pts[i+1], 2.4, 'J')
        c.line(pts[0], pts[-1], 1, 'W', outline=False)
        c.line((6,10+dy),(10,20+dy),2,'b')  # quiver strap hint
        for i,ox in enumerate((5,7,9)):
            c.line((ox,9+dy),(ox+2,15+dy),1,'Y',outline=False)
            c.px(ox,8+dy,'C'); c.px(ox-1,9+dy,'C')
    elif ba == 'backpack':
        c.rrect(2,17+dy,8,27+dy,2,'B')
        c.rect(3,19+dy,4,20+dy,'E'); c.rect(6,19+dy,7,20+dy,'C')
        c.rect(3,23+dy,7,24+dy,'D'); c.px(5,22+dy,'Y')
    if spec['hair_style'] == 'ponytail':
        c.poly([(cx-6,head_cy-3),(cx-11,head_cy+1),(cx-10,head_cy+11),(cx-6,head_cy+8)], 'H')
        c.px(cx-9,head_cy+9,'C'); c.px(cx-10,head_cy+8,'C')
    if spec['hair_style'] in ('long','long_wavy','long_braid'):
        c.blob(cx, head_cy+5, spec['head_rx']+0.5, 10, 'H')
        c.blob(cx-spec['head_rx']-1, head_cy+12, 2.2, 5, 'H')
        c.blob(cx+spec['head_rx']+1, head_cy+12, 2.2, 5, 'H')

    # ---- arms (back/left first, behind torso) + legs
    def arm(side, pose_name):
        sx = tx0+1 if side=='L' else tx1-1
        elbow, hand = ARMS_R[pose_name]
        if side=='L': elbow, hand = mirror(elbow), mirror(hand)
        elbow=(elbow[0]+dx, elbow[1]+dy); hand=(hand[0]+dx, hand[1]+dy)
        sleeve = spec['sleeve']
        c.line((sx,shoulder_y+1), elbow, 4, sleeve)
        fore = sleeve if spec['id'] not in ('cowboy','waldlaeuferin','wikingerin') else 'S'
        if spec['glove']: fore = spec['glove']
        c.line(elbow, hand, 3.4, fore)
        hand_ch = spec['glove'] or 'S'
        c.blob(hand[0], hand[1], 2, 2, hand_ch)
        return hand
    if spec['id']=='mori':
        # V12.5: Mori ALWAYS sits at his desk on his office chair and only
        # rolls around. Gaming-chair backrest + headrest behind the torso;
        # the desk itself is drawn in front further below (every frame:
        # jump/fall/climb/swim/pound included).
        c.rrect(cx-12,13+dy,cx+12,29+dy,3,'B')
        c.rrect(cx-10,15+dy,cx+10,27+dy,3,'J')
        c.rrect(cx-7,11+dy,cx+7,15+dy,2,'B')          # headrest
        c.rect(cx-7,13+dy,cx+7,13+dy,'C')              # orange headrest stripe
        for sx in (cx-12,cx+11):                       # side wings, orange trim
            c.rect(sx,16+dy,sx+1,26+dy,'C')
            c.px(sx,17+dy,'I'); c.px(sx+1,24+dy,'I')
    handL = arm('L', pose['armL']) if frame!='push' else (27+dx,23+dy)

    # legs
    bf, ff, bk, fk = LEGS[pose['legs']]
    bf=(bf[0]+dx,bf[1]+ (dy if pose['legs'] in ('jump','fall','win','spin','climbA') else 0))
    ff=(ff[0]+dx,ff[1]+ (dy if pose['legs'] in ('jump','fall','win','spin','climbA') else 0))
    bk=(bk[0]+dx,bk[1]+dy); fk=(fk[0]+dx,fk[1]+dy)
    pants = spec['pants']; leg_w = 6 if spec['skirt']=='hakama' else 4.4
    if spec['id']=='mori':
        pass  # seated at the desk: no standing legs, chair+desk drawn instead
    elif spec['id']=='roboter':
        for hip,knee,foot in (((cx-3,hip_y),bk,bf),((cx+3,hip_y),fk,ff)):
            c.line(hip,knee,4,'B'); c.blob(knee[0],knee[1],2.2,2.2,'C')
            c.line(knee,(foot[0],foot[1]-1),3.4,'B')
    else:
        c.line((cx-3,hip_y),bk,leg_w,pants); c.line(bk,(bf[0],bf[1]-1),leg_w-0.6,pants)
        c.line((cx+3,hip_y),fk,leg_w,pants); c.line(fk,(ff[0],ff[1]-1),leg_w-0.6,pants)
    # boots / shoes
    for foot, front in (() if spec['id']=='mori' else ((bf,False),(ff,True))):
        if pose['legs']=='wall' and front:
            c.rrect(foot[0]-1,foot[1]-4,foot[0]+2,foot[1]+3,1,spec['boot'])
        elif spec['id']=='samurai':
            c.rrect(foot[0]-3,foot[1]-1,foot[0]+3,foot[1]+1,1,'B')
            c.rect(foot[0]-1,foot[1]-2,foot[0]+1,foot[1]-1,'S')
        else:
            c.rrect(foot[0]-3,foot[1]-2,foot[0]+4,foot[1]+1,1.5,spec['boot'])
            c.rect(foot[0]-3,foot[1]+1,foot[0]+4,foot[1]+1,'K')

    # ---- torso / garment
    skirt = spec['skirt']
    if skirt in ('robe','coat','tunic','tabard'):
        hem = {'robe':32,'coat':31,'tunic':30,'tabard':30}[skirt]+dy
        flare = {'robe':4,'coat':3,'tunic':2,'tabard':1}[skirt]
        c.poly([(tx0,shoulder_y),(tx1,shoulder_y),(tx1+flare,hem),(cx,hem-2),(tx0-flare,hem)], spec['torso'])
    elif skirt == 'hakama':
        c.poly([(tx0,shoulder_y),(tx1,shoulder_y),(tx1-1,hip_y+1),(tx0+1,hip_y+1)], spec['torso'])
        c.poly([(tx0+1,hip_y-1),(tx1-1,hip_y-1),(tx1+2,33+dy),(cx+1,33+dy),(cx,29+dy),(cx-1,33+dy),(tx0-2,33+dy)], 'B')
        for ox in (-4,0,4): c.line((cx+ox,hip_y+1),(cx+ox*1.4,32+dy),1,'b',outline=False)
    else:
        c.poly([(tx0,shoulder_y),(tx1,shoulder_y),(tx1-1,hip_y+2),(tx0+1,hip_y+2)], spec['torso'])
    # belt
    if spec['id'] not in ('magierin','roboter'):
        c.rect(tx0+1,hip_y-1,tx1-1,hip_y,'D')
        c.rect(cx-1,hip_y-1,cx+1,hip_y,'Y'); c.px(cx,hip_y-1,'y')

    if ba=='shield' and frame not in ('spinB',):
        c.blob(5,27+dy,5,5.6,'A'); c.ring(5,27+dy,3.8,4.4,'C',2)
        c.blob(5,27+dy,1.8,1.8,'Y'); c.px(5,27+dy,'W')
    handR = arm('R', pose['armR'])
    if frame == 'push':  # second arm forward, stacked below the first
        c.line((tx0+3,shoulder_y+3),(25+dx,23+dy),4,spec['sleeve'])
        c.blob(27+dx,23+dy,2,2,spec['glove'] or 'S')

    # ---- torso details
    detail(spec, c, cx, shoulder_y, hip_y, tx0, tx1, dy, back)

    # ---- head
    hrx = spec['head_rx']
    if spec['face']=='robot':
        c.rrect(cx-8,head_cy-7,cx+8,head_cy+7,3,'H')  # metal head (H=light metal)
        c.rrect(cx-6,head_cy-4,cx+6,head_cy+4,2,'M',shade=False)  # screen
        # antenna + ears
        c.line((cx,head_cy-7),(cx,head_cy-11),2,'B')
        c.blob(cx,head_cy-12,2,2,'C'); c.px(cx-1,head_cy-13,'W')
        c.blob(cx-9,head_cy,2,3,'C'); c.blob(cx+9,head_cy,2,3,'C')
        c.px(cx-9,head_cy,'Y'); c.px(cx+9,head_cy,'Y')
        for ox in (-3,-1,1,3): c.rect(cx+ox,head_cy+5,cx+ox,head_cy+6,'D')
        if back:
            c.rect(cx-4,head_cy-2,cx+4,head_cy+2,'B'); c.blob(cx,head_cy,2,2,'C')
        else:
            face_robot(c,cx,head_cy,pose)
    else:
        c.blob(cx,head_cy,hrx,7,'S')
        if back:
            c.blob(cx,head_cy,hrx,7,'H')
        else:
            face(c,cx,head_cy,pose,spec)
        headgear(spec,c,cx,head_cy,dy,back)
        if spec.get('mustache') and not back:
            c.rect(cx-3,head_cy+4,cx+3,head_cy+4,'H'); c.px(cx-4,head_cy+5,'H'); c.px(cx+4,head_cy+5,'H')
    # collar / scarf over chin bottom
    collar(spec,c,cx,shoulder_y,dy)

    # ---- hip item / select item
    if pose.get('item') and spec['item']:
        draw_item(spec['item'], c, handR, spec)
    elif spec['hip_item'] and frame not in ('spinA','spinB','pound','climb','push','drink'):
        draw_item(spec['hip_item'], c, (tx0-2,hip_y+2), spec)
    if spec['id']=='magierin' and not pose.get('item') and frame not in ('spinA','spinB','pound','climb','push','drink'):
        draw_item('wand', c, handR, spec, small=True)
    if spec['id']=='detektiv' and not pose.get('item') and frame in ('idle','walkA','walkB'):
        draw_item('magnifier', c, handR, spec, small=True)

    if spec['id']=='mori':
        # V12.5 desk rig, drawn in EVERY frame: monitor on an arm (left),
        # keyboard + glowing mouse on the desktop, desk front panel, chair
        # stem and caster wheels below. Wheel spokes rotate between the
        # walk/run frames; render.js adds rolling tilt/wobble + the
        # emotion-colour screen flicker.
        # monitor (left, so the mouse hand / punch side stays readable)
        c.rrect(0,14+dy,10,23+dy,1,'K')
        c.rect(1,15+dy,9,22+dy,'E')
        c.rect(2,16+dy,6,16+dy,'W'); c.rect(2,18+dy,8,18+dy,'J')
        c.rect(2,20+dy,5,20+dy,'C'); c.px(8,21+dy,'W'); c.px(3,21+dy,'K')
        c.line((8,23+dy),(12,27+dy),1.8,'K')           # monitor arm
        c.px(5,14+dy,'C')                              # webcam dot
        # desktop slab with cyan LED edge (low, suit + tie stay visible)
        c.rect(0,27+dy,29,27+dy,'E')
        c.rrect(0,28+dy,29,30+dy,1,'J')
        c.rect(0,30+dy,29,30+dy,'b')
        # keyboard (centre) + mouse on pad (right, under his hand)
        c.rrect(10,26+dy,19,27+dy,1,'K')
        for kx in range(11,19,2): c.px(kx,26+dy,'E')
        c.rect(21,26+dy,27,27+dy,'b')
        c.blob(24,26+dy,2,1.4,'B'); c.px(24,25+dy,'C'); c.px(23,26+dy,'W')
        # coffee cup on the left corner
        c.rrect(2,24+dy,5,27+dy,1,'W'); c.rect(2,24+dy,5,24+dy,'C')
        c.px(6,25+dy,'W')
        # desk front panel + drawer lines
        c.rrect(2,31+dy,27,33+dy,1,'B')
        c.rect(4,32+dy,11,32+dy,'b'); c.rect(18,32+dy,25,32+dy,'b')
        c.px(7,32+dy,'Y'); c.px(21,32+dy,'Y')
        # chair stem + caster wheels (spokes rotate between walk/run)
        c.rect(cx-1,33+dy,cx+1,34+dy,'K')
        spoke = {'walkA':0,'runA':1,'walkB':2,'runB':3}.get(frame,0)
        for wx in (4,15,25):
            c.blob(wx,34+dy,2.4,2,'K',shade=False)
            c.px(wx,34+dy,'J')
            for k in range(3):
                a=math.radians(spoke*40+k*120)
                c.px(wx+math.cos(a)*1.7,34+dy+math.sin(a)*1.5,'E')
    if spec['id']=='eduard':
        for x,y,ch in ((2,10,'E'),(27,20,'C'),(4,27,'Y')): c.rect(x,y+dy,x+2,y+dy,ch)
    # ---- effects
    fx = pose.get('fx')
    if fx=='spin':
        c.ring(cx,27+dy,13,3.2,'C',2); c.ring(cx,27+dy,13,3.2,'Y',1)
        c.sparkle(3,18+dy,'C'); c.sparkle(27,16+dy,'Y')
    elif fx=='sparkle':
        c.sparkle(4,6,'Y'); c.sparkle(26,4,'Y'); c.sparkle(27,14,'C')
    elif fx=='stars':
        c.sparkle(cx-9,head_cy-8,'Y'); c.sparkle(cx+9,head_cy-9,'Y'); c.sparkle(cx,head_cy-11,'C')
    elif fx=='dust':
        for x,y in ((4,34),(7,35),(24,35),(27,34)): c.blob(x,y,2,1.2,'w')
    elif fx=='push':
        for i in range(3): c.line((28,17+dy+i*4),(29,19+dy+i*4),1,'E',outline=False)
    elif fx=='drink':
        # can at mouth
        c.rrect(cx+6,head_cy-1,cx+10,head_cy+4,1,'C')
        c.rect(cx+6,head_cy-1,cx+10,head_cy,'W'); c.px(cx+8,head_cy+2,'Y')
        for x,y in ((cx+11,head_cy-3),(cx+13,head_cy),(cx+10,head_cy-6)): c.px(x,y,'E')

    rows = c.rows()
    # transforms: lean, squash, flip
    lean = pose.get('lean',0)
    if lean:
        out=[]
        for y,row in enumerate(rows):
            sh = round(lean*(GH-1-y)/(GH-1))
            if sh>0: row='.'*sh+row[:GW-sh]
            elif sh<0: row=row[-sh:]+'.'*(-sh)
            out.append(row)
        rows=out
    sq = pose.get('squash')
    if sq:
        out=['.'*GW for _ in range(GH)]
        for y in range(GH):
            sy = GH-1-round((GH-1-y)/sq)
            if 0<=sy<GH: out[y]=rows[sy]
        rows=out
    if pose.get('flip'):
        rows = rows[::-1]
        g=[list(r) for r in rows]
        for x,y in ((4,2),(4,5),(25,2),(25,5),(7,1),(22,1)):
            g[y][x]='E'
        rows=[''.join(r) for r in g]
    return rows

def face(c,cx,cy,pose,spec):
    eyes=pose['eyes']; mouth=pose['mouth']
    ex=3
    # cheeks
    c.rect(cx-6,cy+3,cx-5,cy+4,'P'); c.rect(cx+5,cy+3,cx+6,cy+4,'P')
    def eye_open(x):
        c.rect(x,cy,x+1,cy+2,'K'); c.px(x,cy,'W')
    def eye_happy(x):
        c.px(x-1,cy+1,'K'); c.px(x,cy,'K'); c.px(x+1,cy,'K'); c.px(x+2,cy+1,'K')
    def eye_closed(x):
        c.rect(x-1,cy+1,x+2,cy+1,'K')
    def eye_x(x):
        for dx,dy in ((-1,-1),(1,-1),(0,0),(-1,1),(1,1)): c.px(x+dx,cy+dy,'K')
    if eyes=='open':
        eye_open(cx-ex-1); eye_open(cx+ex)
        c.rect(cx-ex-1,cy-2,cx-ex+1,cy-2,'H'); c.rect(cx+ex-1,cy-2,cx+ex+1,cy-2,'H')
    elif eyes=='happy':
        eye_happy(cx-ex); eye_happy(cx+ex)
    elif eyes=='wink':
        eye_happy(cx-ex); eye_open(cx+ex)
        c.rect(cx+ex-1,cy-2,cx+ex+1,cy-2,'H')
    elif eyes=='closed':
        eye_closed(cx-ex); eye_closed(cx+ex)
    elif eyes=='dizzy':
        eye_x(cx-ex); eye_x(cx+ex)
    elif eyes=='determined':
        eye_open(cx-ex-1); eye_open(cx+ex)
        c.line((cx-ex-2,cy-3),(cx-1,cy-1),1.6,'K',outline=False)
        c.line((cx+ex+2,cy-3),(cx+1,cy-1),1.6,'K',outline=False)
    if mouth=='smile':
        c.px(cx-2,cy+4,'M'); c.rect(cx-1,cy+5,cx+1,cy+5,'M'); c.px(cx+2,cy+4,'M')
    elif mouth=='grin':
        c.rrect(cx-2,cy+4,cx+2,cy+6,1,'M',shade=False)
        c.rect(cx-1,cy+4,cx+1,cy+4,'W'); c.rect(cx-1,cy+6,cx+1,cy+6,'P')
    elif mouth=='o':
        c.blob(cx,cy+5,1.6,1.6,'M',shade=False)
    elif mouth=='flat':
        c.rect(cx-2,cy+5,cx+2,cy+5,'M')
    elif mouth=='smirk':
        c.rect(cx-1,cy+5,cx+2,cy+5,'M'); c.px(cx+3,cy+4,'M')

def face_robot(c,cx,cy,pose):
    eyes=pose['eyes']
    if eyes=='dizzy':
        for x in (cx-4,cx+3):
            for dx,dy in ((0,0),(1,0),(0,1),(1,1)): c.px(x+dx,cy-1+dy,'C')
    elif eyes in ('happy','closed','wink'):
        c.rect(cx-5,cy-1,cx-2,cy,'E'); c.rect(cx+2,cy-1,cx+5,cy,'E')
        if eyes=='wink': c.rect(cx+2,cy-2,cx+5,cy-1,'E')
    else:
        c.rect(cx-5,cy-2,cx-3,cy,'E'); c.rect(cx+3,cy-2,cx+5,cy,'E')
        c.px(cx-5,cy-2,'W'); c.px(cx+3,cy-2,'W')
        if eyes=='determined':
            c.line((cx-6,cy-4),(cx-2,cy-3),1.6,'C',outline=False)
            c.line((cx+6,cy-4),(cx+2,cy-3),1.6,'C',outline=False)
    c.rect(cx-6,cy+2,cx-5,cy+3,'P'); c.rect(cx+5,cy+2,cx+6,cy+3,'P')
    m=pose['mouth']
    if m in ('grin',):
        c.rect(cx-3,cy+3,cx+3,cy+3,'E')
        for ox in (-3,-1,1,3): c.px(cx+ox,cy+4,'E')
    elif m=='o':
        c.ring(cx,cy+3,1.6,1.4,'E',1)
    elif m=='flat':
        c.rect(cx-3,cy+3,cx+3,cy+3,'E')
    else:
        c.px(cx-3,cy+2,'E'); c.rect(cx-2,cy+3,cx+2,cy+3,'E'); c.px(cx+3,cy+2,'E')

def headgear(spec,c,cx,cy,dy,back):
    hat=spec['hat']; hs=spec['hair_style']
    # hair fringe / cap under hats
    if hs in ('sides','long','long_wavy','long_braid','braids','ponytail','cap') and hat!='knight':
        c.blob(cx,cy-5,spec['head_rx'],3.4,'H')
        c.rect(cx-spec['head_rx'],cy-4,cx-spec['head_rx']+1,cy+2,'H')
        c.rect(cx+spec['head_rx']-1,cy-4,cx+spec['head_rx'],cy+2,'H')
        # fringe scallops
        for ox in (-5,-2,1,4): c.px(cx+ox,cy-2,'H')
    if hat=='cowboy':
        c.blob(cx,cy-4,11,2.6,'B')                       # brim
        c.rrect(cx-6,cy-11,cx+6,cy-4,3,'B')              # crown
        c.rect(cx-6,cy-6,cx+6,cy-5,'C')                  # band
        c.px(cx,cy-11,'b'); c.px(cx-1,cy-11,'b'); c.px(cx+1,cy-11,'b')
        c.blob(cx-8,cy-5,2,1.4,'J',outline=False,shade=False)
    elif hat=='tricorn':
        c.poly([(cx-11,cy-3),(cx-9,cy-9),(cx-4,cy-7),(cx,cy-10),(cx+4,cy-7),(cx+9,cy-9),(cx+11,cy-3),(cx+6,cy-5),(cx-6,cy-5)],'B')
        c.line((cx-11,cy-3),(cx-6,cy-5),1.6,'Y',outline=False)
        c.line((cx+11,cy-3),(cx+6,cy-5),1.6,'Y',outline=False)
        if not back:
            c.blob(cx,cy-7,2,1.8,'W',shade=False)        # skull emblem
            c.px(cx-1,cy-7,'K'); c.px(cx+1,cy-7,'K'); c.px(cx,cy-5,'W')
        c.px(cx+7,cy+3,'Y'); c.px(cx+7,cy+4,'Y')         # earring
    elif hat=='knight':
        # plume
        c.poly([(cx,cy-13),(cx-7,cy-13),(cx-12,cy-8),(cx-12,cy-4),(cx-7,cy-7),(cx-1,cy-8)],'C')
        c.blob(cx,cy-3,8,6,'A')                          # helmet dome
        c.rect(cx-8,cy-3,cx-6,cy+5,'A'); c.rect(cx+6,cy-3,cx+8,cy+5,'A')  # cheek guards
        c.rect(cx-1,cy-9,cx+1,cy-4,'J')                  # ridge
        if not back:
            c.rect(cx-1,cy-3,cx+1,cy+3,'a')              # nasal guard
            c.rect(cx-5,cy-2,cx+5,cy-2,'K')              # visor slit shadow line above eyes? keep subtle
            # redraw eyes over slit
            c.rect(cx-4,cy-1,cx-3,cy+1,'K'); c.px(cx-4,cy-1,'W')
            c.rect(cx+3,cy-1,cx+4,cy+1,'K'); c.px(cx+3,cy-1,'W')
        c.rect(cx-8,cy+5,cx+8,cy+6,'a')                  # helmet rim
    elif hat=='mage':
        c.poly([(cx-7,cy-5),(cx+7,cy-5),(cx+3,cy-14),(cx+9,cy-18),(cx+1,cy-17),(cx-3,cy-9)],'A')
        c.blob(cx,cy-4,10,2.4,'A')                       # brim
        c.rect(cx-7,cy-6,cx+7,cy-5,'C')                  # band
        for x,y in ((cx-3,cy-9),(cx+2,cy-12),(cx+4,cy-15)):
            c.px(x,y,'Y'); c.px(x-1,y,'Y'); c.px(x+1,y,'Y'); c.px(x,y-1,'Y'); c.px(x,y+1,'Y')
        c.blob(cx+9,cy-18,1.8,1.8,'Y')
    elif hat=='topknot':
        c.blob(cx,cy-6,spec['head_rx'],3,'H')
        c.blob(cx+1,cy-11,3,2.4,'H')                     # bun
        c.line((cx-3,cy-12),(cx+5,cy-10),1.4,'Y',outline=False)  # pin
        c.rect(cx-spec['head_rx'],cy-4,cx-spec['head_rx']+1,cy+3,'H')
        c.rect(cx+spec['head_rx']-1,cy-4,cx+spec['head_rx'],cy+3,'H')
    elif hat=='viking':
        c.blob(cx,cy-4,8,4.6,'B')                        # helmet dome (teal steel/leather)
        c.rect(cx-8,cy-4,cx+8,cy-2,'A')                  # fur/leather band
        for ox in range(-8,9,2): c.px(cx+ox,cy-1,'a')
        if not back: c.rect(cx-1,cy-2,cx+1,cy+2,'b')     # nose guard
        c.blob(cx,cy-9,2,1.6,'Y')                        # boss
        # braids both sides
        for side in (-1,1):
            for i in range(5):
                bx=cx+side*8+(1 if i%2 else 0)*side
                c.blob(bx, cy+2+i*3, 2, 2, 'H', shade=False)
                c.px(bx-side, cy+1+i*3, 'u')
            c.px(cx+side*8,cy+17,'C'); c.px(cx+side*8,cy+18,'E')
    elif hat=='fedora':
        c.blob(cx,cy-4,10,2.4,'B')
        c.rrect(cx-6,cy-10,cx+6,cy-4,2.5,'B')
        c.rect(cx-6,cy-6,cx+6,cy-5,'C')
        c.px(cx-2,cy-10,'b'); c.px(cx+2,cy-10,'b')
    elif hat=='racer':
        c.blob(cx,cy-3,8,5.6,'A')                        # helmet dome
        c.rect(cx-2,cy-9,cx+2,cy-4,'W')                  # centre stripe
        c.rect(cx-8,cy-4,cx+8,cy-3,'B')                  # raised visor band
        c.rect(cx-8,cy-2,cx-7,cy+5,'A'); c.rect(cx+7,cy-2,cx+8,cy+5,'A')
        c.px(cx-7,cy+1,'Y'); c.px(cx+7,cy+1,'Y')
        if not back:
            c.line((cx-6,cy+5),(cx-2,cy+7),1.4,'K',outline=False)  # chin strap
    if hat=='leon':
        # double halo: gold outer ring, orange inner ring, cyan sparkles
        c.ring(cx,cy-12,8,2.6,'Y',2); c.ring(cx,cy-12,6,1.8,'C',1)
        for ox,oy in ((-10,-11),(10,-11)):
            c.px(cx+ox,cy+oy,'E'); c.px(cx+ox,cy+oy-1,'W')
        # big curly blond mane with light curls
        for ox in (-8,-6,-3,0,3,6,8):
            c.blob(cx+ox,cy-6+abs(ox)//4,2.8,3.2,'H')
            c.px(cx+ox-1,cy-8+abs(ox)//4,'u')
        c.blob(cx-8,cy+2,2.6,5.5,'H'); c.blob(cx+8,cy+2,2.6,5.5,'H')
        c.px(cx-9,cy,'u'); c.px(cx+9,cy+3,'u'); c.px(cx-8,cy+6,'u')
        # cyberpunk visor pushed up on the forehead, segmented + glint
        c.rrect(cx-6,cy-4,cx+6,cy-2,1,'B')
        c.rect(cx-5,cy-3,cx+5,cy-3,'E')
        c.px(cx-4,cy-3,'W'); c.px(cx+1,cy-3,'K'); c.px(cx+5,cy-3,'C')
        # blond beard around the chin (cosplay)
        if not back:
            c.blob(cx-5,cy+6,2.4,2.2,'H'); c.blob(cx+5,cy+6,2.4,2.2,'H')
            c.blob(cx,cy+8,3.4,1.8,'H'); c.px(cx-2,cy+8,'u'); c.px(cx+3,cy+7,'u')
    elif hat=='mori':
        # slick dark hair, long sides to the shoulders, full beard
        c.blob(cx,cy-6,spec['head_rx'],3.2,'H')
        c.line((cx-6,cy-8),(cx+5,cy-9),1.6,'u',outline=False)  # shine streak
        c.rrect(cx-8,cy-4,cx-6,cy+9,1,'H'); c.rrect(cx+6,cy-4,cx+8,cy+9,1,'H')
        c.px(cx-7,cy+2,'u'); c.px(cx+7,cy+5,'u')
        if not back:
            c.blob(cx-4,cy+6,2.6,2.4,'H'); c.blob(cx+4,cy+6,2.6,2.4,'H')
            c.blob(cx,cy+8,3.6,2,'H'); c.px(cx,cy+9,'u')
    elif hat=='eduard':  # slicked-back spy hair, swept fringe, shine
        c.blob(cx,cy-6,spec['head_rx'],3.4,'H')
        c.poly([(cx-8,cy-7),(cx+9,cy-11),(cx+8,cy-4),(cx-7,cy-3)],'H')
        c.line((cx-5,cy-8),(cx+6,cy-10),1.8,'u',outline=False)
        c.line((cx-4,cy-6),(cx+5,cy-8),1.2,'u',outline=False)
        c.rect(cx-8,cy-4,cx-7,cy+3,'H'); c.rect(cx+7,cy-4,cx+8,cy+3,'H')
        if not back:  # strong jaw shadow
            c.px(cx-6,cy+6,'s'); c.px(cx+6,cy+6,'s'); c.rect(cx-2,cy+7,cx+2,cy+7,'s')
    # aiyana braid over shoulder + leaf pin
    if hs=='long_braid' and not back:
        for i in range(5):
            c.blob(cx+8+(1 if i%2 else 0), cy+4+i*3, 2, 2, 'H', shade=False)
        c.px(cx+8,cy+19,'E'); c.px(cx+9,cy+19,'E')
        c.blob(cx-7,cy-6,2.4,1.6,'G'); c.line((cx-9,cy-5),(cx-5,cy-7),1,'g',outline=False)

def collar(spec,c,cx,shoulder_y,dy):
    d=spec['detail']
    if d=='cowboy':
        c.poly([(cx-4,shoulder_y-1),(cx+4,shoulder_y-1),(cx,shoulder_y+4)],'C')
        c.px(cx,shoulder_y+1,'I')
    elif d=='viking':
        c.blob(cx,shoulder_y+1,6,1.8,'W')                  # fur collar
        for ox in range(-6,7,3): c.px(cx+ox,shoulder_y+3,'w')
    elif d=='pirate':
        c.poly([(cx-3,shoulder_y-1),(cx+3,shoulder_y-1),(cx,shoulder_y+3)],'W')
    elif d=='mage':
        c.blob(cx,shoulder_y+2,1.8,1.8,'Y'); c.px(cx,shoulder_y+2,'W')
    elif d=='aiyana':
        c.blob(cx,shoulder_y+1,1.6,1.6,'E')

def detail(spec,c,cx,sy,hy,tx0,tx1,dy,back):
    d=spec['detail']
    if back:
        if d=='knight': c.blob(cx,sy+4,2.4,2.4,'Y')
        return
    if d=='cowboy':
        c.poly([(tx0,sy),(cx-2,sy),(cx-3,hy),(tx0+1,hy)],'B')   # vest L
        c.poly([(tx1,sy),(cx+2,sy),(cx+3,hy),(tx1-1,hy)],'B')   # vest R
        for y in (sy+3,sy+5): c.px(cx,y,'D')
    elif d=='aiyana':
        c.line((tx0+1,sy+1),(tx1-1,hy-2),3,'C')                  # woven sash
        for i in range(4): c.px(tx0+3+i*3, sy+3+i*2, 'Y')
        c.rect(tx0+1,hy-3,tx1-1,hy-2,'C')
        for ox in range(tx0+2,tx1-1,3): c.px(ox,hy-3,'E')
    elif d=='pirate':
        c.poly([(cx-3,sy),(cx+3,sy),(cx,hy-2)],'W')              # blouse
        c.line((cx-4,sy),(cx-1,hy-2),1.6,'Y',outline=False)
        c.line((cx+4,sy),(cx+1,hy-2),1.6,'Y',outline=False)
        c.rect(tx0+1,hy-4,tx1-1,hy-3,'C')                        # sash
        for y in (sy+2,sy+5): c.px(tx0+2,y,'Y'); c.px(tx1-2,y,'Y')
    elif d=='knight':
        c.blob(tx0,sy+1,3.4,3,'A'); c.blob(tx1,sy+1,3.4,3,'A')   # pauldrons
        c.poly([(cx-4,sy),(cx+4,sy),(cx+4,hy+3),(cx,hy+6),(cx-4,hy+3)],'B')  # tabard
        c.rect(cx-1,sy+2,cx+1,sy+6,'Y'); c.rect(cx-3,sy+3,cx+3,sy+4,'Y')    # emblem
    elif d=='robot':
        c.rrect(cx-5,sy+1,cx+5,hy-1,2,'B')
        c.blob(cx,sy+4,2.6,2.6,'E'); c.px(cx-1,sy+3,'W')
        for ox in (-4,4): c.rect(cx+ox,sy+2,cx+ox,hy-3,'D')
        c.rect(cx-3,hy-3,cx+3,hy-2,'C')
    elif d=='mage':
        c.line((cx-4,sy),(cx,hy-3),1.8,'Y',outline=False)
        c.line((cx+4,sy),(cx,hy-3),1.8,'Y',outline=False)
        c.rect(tx0+2,hy-3,tx1-2,hy-2,'Y')
        for x,y in ((tx0+2,hy+2),(tx1-2,hy+3),(cx-4,hy+4)):
            c.px(x,y,'Y'); c.px(x-1,y,'Y'); c.px(x+1,y,'Y'); c.px(x,y-1,'Y'); c.px(x,y+1,'Y')
    elif d=='samurai':
        c.line((cx-5,sy),(cx+3,hy-3),2.4,'W',outline=False)      # kimono cross
        c.line((cx+5,sy),(cx-3,hy-3),2.4,'w',outline=False)
        c.rect(tx0,hy-4,tx1,hy-1,'C')                            # obi
        c.rect(cx-2,hy-4,cx+2,hy-2,'Y')
        c.blob(tx0,sy+1,3,2.6,'A'); c.blob(tx1,sy+1,3,2.6,'A')   # shoulder guards hint
    elif d=='viking':
        c.line((tx0+1,sy+2),(tx1-1,hy-3),3,'A')                  # leather strap
        c.blob(cx,sy+4,2,2,'Y')
        for ox in (-4,4): c.px(cx+ox,hy-4,'Y')
    elif d=='detective':
        c.poly([(cx-4,sy),(cx,sy+5),(cx-1,hy)],'b')              # lapel L
        c.poly([(cx+4,sy),(cx,sy+5),(cx+1,hy)],'b')
        c.poly([(cx-2,sy),(cx+2,sy),(cx,hy-4)],'W')              # shirt
        c.rect(cx-1,sy+1,cx+1,hy-5,'C')                          # tie
        for y in (sy+4,sy+7): c.px(tx0+2,y,'D'); c.px(tx1-2,y,'D')
    elif d=='leon':
        # white robe, violet sash, cyan circuit seams, gold halo emblem
        c.line((cx-5,sy),(cx+4,hy+3),3.4,'B'); c.line((cx+5,sy),(cx-4,hy+3),2,'E',outline=False)
        c.ring(cx,sy+4,2.6,2.2,'Y',1); c.px(cx,sy+4,'W'); c.px(cx,sy+3,'E')
        for ox,oy in ((-6,2),(6,3),(-5,7),(5,8)):
            c.px(cx+ox,sy+oy,'E'); c.px(cx+ox,sy+oy+1,'B')
        c.rect(tx0+1,hy+5,tx1-1,hy+5,'C')               # orange robe hem
        for ox in range(tx0+2,tx1-1,3): c.px(ox,hy+5,'Y')
    elif d=='mori':
        # black suit: lapels, white shirt, orange tie, cyan pocket square
        c.poly([(cx-4,sy),(cx,sy+5),(cx-2,hy)],'a')
        c.poly([(cx+4,sy),(cx,sy+5),(cx+2,hy)],'a')
        c.poly([(cx-2,sy),(cx+2,sy),(cx,hy-3)],'W')
        c.rect(cx-1,sy+1,cx+1,hy-4,'C'); c.px(cx,sy+2,'I')
        c.rect(tx0+1,sy+2,tx0+3,sy+3,'E'); c.px(tx1-2,sy+5,'Y')
    elif d=='eduard':  # bare pumped chest, gold chain, tiny red briefs
        c.rect(tx0+1,sy+1,tx1-1,hy-4,'A')
        c.blob(cx-4,sy+3,3.8,2.8,'S',outline=False); c.blob(cx+4,sy+3,3.8,2.8,'S',outline=False)
        c.px(cx-5,sy+2,'L'); c.px(cx+3,sy+2,'L')        # pec shine
        c.line((cx,sy+1),(cx,hy-3),1.4,'s',outline=False)
        for yy in (sy+6,sy+8): c.line((cx-3,yy),(cx+3,yy),1.2,'s',outline=False)
        c.line((cx-3,sy),(cx,sy+3),1.4,'Y',outline=False)   # gold chain
        c.line((cx+3,sy),(cx,sy+3),1.4,'Y',outline=False)
        c.blob(cx,sy+4,1.6,1.6,'Y'); c.px(cx,sy+4,'W')
        c.rect(tx0,hy-3,tx1,hy+1,'B'); c.rect(tx0,hy-3,tx1,hy-3,'Y')
        c.rect(cx-1,hy-1,cx+1,hy+1,'W')                 # briefs stripe
    elif d=='racer':
        c.rect(cx-1,sy,cx+1,hy,'W')                              # zip stripe
        for i,ox in enumerate(range(tx0+1,tx1,2)):               # checker band
            c.rect(ox,hy-4,ox+1,hy-3,'K' if i%2==0 else 'W')
            c.rect(ox,hy-2,ox+1,hy-1,'W' if i%2==0 else 'K')
        c.blob(cx-4,sy+3,1.8,1.8,'Y')

def draw_item(item,c,hand,spec,small=False):
    x,y=hand
    if item=='lasso':
        c.ring(x-1,y-5,4,4.6,'Y',2); c.ring(x-1,y-5,4,4.6,'y',1)
        c.line((x,y),(x-1,y-1),1.6,'y',outline=False)
    elif item=='lasso_hip':
        c.ring(x,y+1,3,3.6,'Y',2); c.ring(x,y+1,3,3.6,'y',1)
    elif item=='leaf':
        c.blob(x+1,y-5,3.2,4.6,'G'); c.line((x,y),(x+2,y-8),1.4,'g',outline=False); c.px(x,y-6,'E')
        c.sparkle(x+5,y-8,'E')
    elif item in ('cutlass','sword','katana'):
        blade='W' if item!='katana' else 'w'
        c.line((x,y),(x+3,y-8),2.6,blade)
        c.line((x-2,y-1),(x+2,y+1),2,'Y' if item!='katana' else 'C')
        c.line((x,y),(x-1,y+2),2,'D')
        if item=='cutlass': c.ring(x+1,y-1,2.4,2.4,'Y',1)
    elif item in ('cutlass_hip','sword_hip','katana_hip'):
        c.line((x+2,y-2),(x-3,y+6),2.4,'W' if item!='katana_hip' else 'D')
        c.line((x,y-3),(x+3,y-1),2,'Y' if item!='katana_hip' else 'C')
    elif item=='wand':
        c.line((x,y),(x+2,y-6),2,'B')
        sx,sy=x+3,y-8
        star = ((0,-2),(0,-1),(0,0),(0,1),(-2,0),(-1,0),(1,0),(2,0),(-1,-1),(1,-1),(-1,1),(1,1)) if small else \
               ((0,-3),(0,-2),(0,-1),(0,0),(0,1),(0,2),(-3,0),(-2,0),(-1,0),(1,0),(2,0),(3,0),(-2,-2),(2,-2),(-2,2),(2,2))
        for dx,dy in star:
            c.px(sx+dx,sy+dy,'Y')
        c.px(sx,sy,'W'); c.sparkle(sx-5,sy-3,'C')
    elif item=='wand_hip':
        pass
    elif item=='axe':
        c.line((x,y+2),(x+2,y-8),2.4,'B')
        c.poly([(x+2,y-9),(x+6,y-8),(x+6,y-3),(x+2,y-4)],'W')
        c.line((x+5,y-8),(x+5,y-4),1.4,'w',outline=False)
    elif item=='axe_hip':
        c.line((x,y-2),(x-2,y+6),2.2,'B')
        c.poly([(x-4,y+3),(x+1,y+2),(x+1,y+7),(x-4,y+7)],'W')
    elif item=='magnifier':
        c.line((x,y),(x+2,y-4),2.2,'D')
        c.blob(x+3,y-8,3.4,3.4,'E')
        c.ring(x+3,y-8,3.6,3.6,'Y',2)
        c.px(x+1,y-10,'W'); c.px(x+2,y-10,'W')
    elif item=='magnifier_hip':
        pass
    elif item=='flag':
        c.line((x,y+2),(x,y-9),1.8,'D')
        for r in range(3):
            for col in range(3):
                c.rect(x+col*2,y-9+r*2,x+1+col*2,y-8+r*2,'K' if (r+col)%2==0 else 'W')
    elif item=='chain':
        c.ring(x+2,y-5,3.6,3.6,'Y',2); c.ring(x+6,y-8,2.8,2.8,'B',2); c.ring(x-1,y-9,2.2,2.2,'C',1); c.sparkle(x+9,y-10,'E'); c.sparkle(x-4,y-3,'Y')
    elif item=='mouse':
        c.line((x,y),(x+3,y-6),1.6,'K',outline=False); c.blob(x+4,y-7,2.6,3.2,'B'); c.rect(x+3,y-9,x+5,y-8,'E'); c.px(x+4,y-7,'C'); c.sparkle(x+8,y-10,'Y'); c.sparkle(x+1,y-12,'E')
    elif item=='dumbbell':
        c.line((x-5,y-6),(x+6,y-6),2,'D'); c.rect(x-8,y-10,x-5,y-2,'B'); c.rect(x+6,y-10,x+9,y-2,'B'); c.rect(x-7,y-9,x-6,y-3,'Y'); c.rect(x+7,y-9,x+8,y-3,'Y')
    elif item=='thumb':
        c.sparkle(x+3,y-4,'E'); c.sparkle(x-3,y-6,'Y')
        c.rect(x-1,y-5,x+1,y-2,'B'); c.px(x,y-6,'B')

def v8_generate():
    return {cid: {f: draw_char(spec,f) for f in V8_FRAMES} for cid,spec in V8_CHARS.items()}


# --- write the V8 characters into src/pixelart.js ---------------------------
# Generated regions are fenced by V8 markers; re-running --gen-v8 replaces
# exactly those regions (astronaut/ninja art and everything else is kept).
# The select frame for astronaut/ninja is composed from their win frame
# (upper body) + jump frame (tucked legs) + extra sparkles.
import re as _re

def _v8_rows_js(rows, indent):
    return '\n'.join(f"{indent}'{r}'," for r in rows).rstrip(',')

def _v8_replace_region(text, begin, end, block, anchor):
    pat = _re.compile(_re.escape(begin) + r'.*?' + _re.escape(end) + r'\n', _re.S)
    if pat.search(text):
        return pat.sub(lambda m: block, text, count=1)
    assert anchor in text, f'anchor not found: {anchor!r}'
    return text.replace(anchor, block + anchor, 1)

def _v8_hero_select(text, hero):
    def frame_rows(name):
        m = _re.search(hero + r': \{.*?      ' + name + r': \[\n(.*?)\n +\],',
                       text, _re.S)
        assert m, f'{hero}/{name} not found'
        rows = _re.findall(r"'([^']*)'", m.group(1))
        assert len(rows) == 36, f'{hero}/{name}: {len(rows)} rows'
        return rows
    win, jump = frame_rows('win'), frame_rows('jump')
    rows = [list(r) for r in win[:25] + jump[25:]]
    for cx, cy in ((2, 2), (27, 3), (28, 14), (1, 15)):
        for dx, dy in ((0,-1),(0,0),(0,1),(-1,0),(1,0)):
            x, y = cx+dx, cy+dy
            if 0 <= x < 30 and 0 <= y < 36 and rows[y][x] == '.':
                rows[y][x] = 'W' if (dx, dy) == (0, 0) else 'Y'
    return [''.join(r) for r in rows]

def write_v8_characters():
    path = ROOT / 'src' / 'pixelart.js'
    text = path.read_text()
    frames = v8_generate()
    # palettes (before "flame")
    pal_block = '  // V8-PALETTES-BEGIN (tools/gen-sprites.py --gen-v8)\n'
    for cid, spec in V8_CHARS.items():
        pal_block += f'  "{cid}": {{\n'
        items = list(spec['palette'].items())
        for i, (k, v) in enumerate(items):
            pal_block += f'    "{k}": "{v}"' + (',' if i < len(items)-1 else '') + '\n'
        pal_block += '  },\n'
    pal_block += '  // V8-PALETTES-END\n'
    text = _v8_replace_region(text, '  // V8-PALETTES-BEGIN', '  // V8-PALETTES-END',
                              pal_block, '  "flame": {')
    # select frames for the two existing heroes
    for hero, anchor in (('astronaut', '    }\n  },\n  ninja: {'),
                         ('ninja', None)):
        rows = _v8_hero_select(text, hero)
        block = (f'      // V8-SELECT-BEGIN {hero}\n'
                 f'      select: [\n{_v8_rows_js(rows, "        ")}\n      ],\n'
                 f'      // V8-SELECT-END {hero}\n')
        if anchor is None:
            # ninja frames close right before the V8 characters region or CHARACTERS end
            m = _re.search(r'    \}\n  \},\n(  // V8-CHARACTERS-BEGIN|\};)', text)
            assert m, 'ninja end anchor not found'
            anchor = m.group(0)
        text = _v8_replace_region(text, f'      // V8-SELECT-BEGIN {hero}',
                                  f'      // V8-SELECT-END {hero}', block, anchor)
    # the 10 new characters (end of CHARACTERS, before FLAME)
    char_block = '  // V8-CHARACTERS-BEGIN (tools/gen-sprites.py --gen-v8)\n'
    for cid, spec in V8_CHARS.items():
        char_block += f"  {cid}: {{\n    palette: '{cid}',\n    frames: {{\n"
        for fname in V8_FRAMES:
            char_block += f"      {fname}: [\n{_v8_rows_js(frames[cid][fname], '        ')}\n      ],\n"
        char_block += '    }\n  },\n'
    char_block += '  // V8-CHARACTERS-END\n'
    text = _v8_replace_region(text, '  // V8-CHARACTERS-BEGIN', '  // V8-CHARACTERS-END',
                              char_block, '};\n\nexport const FLAME')
    path.write_text(text)
    print('wrote V8 characters into', path)

if args.gen_v8:
    write_v8_characters()
    sys.exit(0)


dump = subprocess.run(
    ['node', '-e', """
Promise.all([import(process.argv[1]), import(process.argv[2])]).then(([m, cfg]) =>
  console.log(JSON.stringify({
    palettes: m.PALETTES, characters: m.CHARACTERS, flame: m.FLAME,
    tiles: m.TILES, enemies: m.ENEMIES, items: m.ITEM_ICONS,
    configCharacters: cfg.CHARACTERS || []
  })));""", str(ROOT / 'src' / 'pixelart.js'), str(ROOT / 'src' / 'config.js')],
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
hero_frames = ['idle', 'select', 'runA', 'runB', 'jump', 'fall', 'win', 'drink']
names = {c['id']: c.get('name', c['id']) for c in data.get('configCharacters', [])}
roles = {c['id']: c.get('role', '') for c in data.get('configCharacters', [])}
for char_name, hero in data['characters'].items():
    label = names.get(char_name, char_name)
    if roles.get(char_name):
        label += f" ({roles[char_name]})"
    sections.append((label,
                     [(f, render(hero['frames'][f], hero['palette']), 5) for f in hero_frames if f in hero['frames']],
                     8, False))
sections.append(('Gegner — Portal-Wesen statt Pflanze',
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
d.text((pad, 18), 'Sprite n Run V8 — Sprite-Kontaktbogen (12 Helden)', font=font(42, bold=True), fill=(255, 255, 255))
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
