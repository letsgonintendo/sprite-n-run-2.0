#!/usr/bin/env python3
"""V17 Rigging: zerlegt die V16-Modelle in echte Koerperteile (Kopf, Torso,
Ober-/Unterarme, Haende in Unterarmen, Ober-/Unterschenkel, Fuesse,
Waffen/Props in den Arm-Teilen; Mori Stuhl/Schreibtisch/PC eigene Teile)
und backt Ganzkoerper-Animations-Sprite-Sheets aus den Modell-Pixeln.
Keine drueber gemalten Gliedmassen: jedes Frame besteht nur aus rotierten
Teilen des Original-Sprites um ihre Gelenk-Pivots (hierarchisch:
Huefte->Torso->Kopf/Arme, Huefte->Oberschenkel->Unterschenkel->Fuss).

Vorher: Transparenz-/Cropping-Audit aller PNGs (teiltransparente Pixel,
eingeschlossene Loecher, Reste/Komponenten, Randberuehrung) + Korrektur
(Alpha snappen, Loecher mit Nachbarfarbe fuellen, 1px-Specks entfernen,
4px transparenter Rand, damit nichts abgeschnitten wirkt).
Ergebnis: assets/sprites-v17-clean/, assets/rig-v17/<id>.png + rig.json,
Audit assets/rig-v17/audit.json, Kontaktboegen in your_files/assets-v17/.
"""
from PIL import Image, ImageDraw
from collections import deque
import json, math, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IDS = ['leon','mori','eduard','astronaut','ninja','cowboy','waldlaeuferin',
       'piratin','ritter','roboter','magierin','samurai','wikingerin',
       'detektiv','rennfahrerin','cyberpunk']
FRAME_W, FRAME_H = 176, 208
ANCHOR = (88, 196)          # Fuss-Anker im Frame
BODY_H = 176                # Modellhoehe im Frame
COLS = 8

# ---------- Audit + Korrektur ----------
def audit_and_fix(im):
    im = im.convert('RGBA'); w, h = im.size; px = im.load()
    semi = sum(1 for y in range(h) for x in range(w) if 0 < px[x, y][3] < 255)
    for y in range(h):                      # Alpha snappen: dicht oder weg
        for x in range(w):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255 if a >= 128 else 0)
    # Aussen-Transparenz fluten, eingeschlossene Loecher finden + fuellen
    seen = [[False]*w for _ in range(h)]; q = deque()
    for x in range(w):
        for y in (0, h-1):
            if px[x, y][3] == 0 and not seen[y][x]: seen[y][x] = True; q.append((x, y))
    for y in range(h):
        for x in (0, w-1):
            if px[x, y][3] == 0 and not seen[y][x]: seen[y][x] = True; q.append((x, y))
    while q:
        x, y = q.popleft()
        for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
            nx, ny = x+dx, y+dy
            if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and px[nx, ny][3] == 0:
                seen[ny][nx] = True; q.append((nx, ny))
    holes = [(x, y) for y in range(h) for x in range(w)
             if px[x, y][3] == 0 and not seen[y][x]]
    for x, y in holes:                      # Loch = Koerper: Nachbarfarbe
        for r in range(1, 6):
            done = False
            for dx in range(-r, r+1):
                for dy in range(-r, r+1):
                    nx, ny = x+dx, y+dy
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] == 255:
                        px[x, y] = px[nx, ny]; done = True; break
                if done: break
            if done: break
    # Komponenten: 1-2px-Specks (Reste) entfernen, echte Teile behalten
    vis = [[False]*w for _ in range(h)]; specks = 0; comps = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 255 and not vis[y][x]:
                cells = []; dq = deque([(x, y)]); vis[y][x] = True
                while dq:
                    cx, cy = dq.popleft(); cells.append((cx, cy))
                    for dx in (-1,0,1):
                        for dy in (-1,0,1):
                            nx, ny = cx+dx, cy+dy
                            if 0 <= nx < w and 0 <= ny < h and not vis[ny][nx] and px[nx, ny][3] == 255:
                                vis[ny][nx] = True; dq.append((nx, ny))
                comps.append(len(cells))
                if len(cells) <= 2:
                    specks += len(cells)
                    for cx, cy in cells: px[cx, cy] = (0, 0, 0, 0)
    bbox = im.getchannel('A').getbbox()
    edge_touch = bool(bbox and (bbox[0] == 0 or bbox[1] == 0 or bbox[2] == w or bbox[3] == h))
    if bbox and bbox[0] >= 2 and bbox[1] >= 2 and bbox[2] <= w-2 and bbox[3] <= h-2:
        padded = im  # schon gepolstert, nichts abgeschnitten
    else:
        padded = Image.new('RGBA', (w+8, h+8), (0, 0, 0, 0))
        padded.paste(im, (4, 4), im)
    return padded, {'semiTransparent': semi, 'holesFilled': len(holes),
                    'specksRemoved': specks, 'components': len(comps),
                    'edgeTouchBeforePad': edge_touch, 'size': [w, h]}

# ---------- Rig-Teile (normierte Rechtecke + Gelenk-Pivot) ----------
# Teil: (x0, x1, y0, y1, pivotX, pivotY) relativ zur Modell-BBox.
def parts_for(cid):
    P = {
      'head':      (0.16, 0.84, 0.00, 0.190, 0.50, 0.170),
      'torso':     (0.22, 0.78, 0.145, 0.545, 0.50, 0.520),
      'upperArmL': (0.00, 0.36, 0.155, 0.385, 0.300, 0.205),
      'foreArmL':  (0.00, 0.36, 0.345, 0.575, 0.175, 0.370),
      'upperArmR': (0.64, 1.00, 0.155, 0.385, 0.700, 0.205),
      'foreArmR':  (0.64, 1.00, 0.345, 0.575, 0.825, 0.370),
      'thighL':    (0.16, 0.53, 0.495, 0.755, 0.385, 0.535),
      'shinL':     (0.16, 0.53, 0.715, 0.960, 0.385, 0.740),
      'footL':     (0.12, 0.53, 0.920, 1.00, 0.385, 0.945),
      'thighR':    (0.47, 0.84, 0.495, 0.755, 0.615, 0.535),
      'shinR':     (0.47, 0.84, 0.715, 0.960, 0.615, 0.740),
      'footR':     (0.47, 0.88, 0.920, 1.00, 0.615, 0.945),
    }
    if cid == 'eduard':   # Flex-Pose: Arme oben angewinkelt
        P['upperArmL'] = (0.00, 0.32, 0.060, 0.320, 0.285, 0.255)
        P['foreArmL']  = (0.00, 0.34, 0.000, 0.175, 0.120, 0.105)
        P['upperArmR'] = (0.68, 1.00, 0.060, 0.320, 0.715, 0.255)
        P['foreArmR']  = (0.66, 1.00, 0.000, 0.175, 0.880, 0.105)
    if cid == 'magierin': # Stab in der rechten Hand bis zum Boden
        P['foreArmR'] = (0.64, 1.00, 0.200, 1.00, 0.825, 0.370)
    if cid == 'ritter':   # Schild links, Schwert rechts
        P['foreArmL'] = (0.00, 0.36, 0.345, 0.820, 0.175, 0.370)
        P['foreArmR'] = (0.64, 1.00, 0.345, 0.920, 0.825, 0.370)
    if cid == 'waldlaeuferin':  # Bogen links
        P['foreArmL'] = (0.00, 0.36, 0.345, 0.880, 0.175, 0.370)
    if cid == 'mori':     # sitzend: Stuhl + Schreibtisch/PC eigene Teile
        P = {
          'chair':     (0.00, 0.36, 0.060, 1.00, 0.30, 0.60),
          'desk':      (0.46, 1.00, 0.300, 0.660, 0.55, 0.60),
          'head':      (0.20, 0.58, 0.00, 0.255, 0.39, 0.225),
          'torso':     (0.18, 0.60, 0.195, 0.560, 0.39, 0.530),
          'upperArmL': (0.14, 0.40, 0.225, 0.430, 0.335, 0.265),
          'foreArmL':  (0.14, 0.48, 0.395, 0.575, 0.27, 0.420),
          'upperArmR': (0.38, 0.66, 0.225, 0.430, 0.50, 0.265),
          'foreArmR':  (0.42, 0.78, 0.395, 0.575, 0.56, 0.420),
          'thighL':    (0.20, 0.50, 0.510, 0.760, 0.36, 0.545),
          'shinL':     (0.20, 0.50, 0.720, 0.960, 0.36, 0.745),
          'footL':     (0.16, 0.50, 0.920, 1.00, 0.36, 0.945),
          'thighR':    (0.40, 0.68, 0.510, 0.760, 0.52, 0.545),
          'shinR':     (0.40, 0.68, 0.720, 0.960, 0.52, 0.745),
          'footR':     (0.40, 0.72, 0.920, 1.00, 0.52, 0.945),
        }
    return P

# ---------- Posen: Gelenkwinkel in Grad ----------
# lean/head/shL/elL/shR/elR/hipL/kneeL/hipR/kneeR, bob (px), drop (px), root
def pose(**kw):
    base = dict(lean=0, head=0, shL=4, elL=6, shR=-4, elR=-6,
                hipL=3, kneeL=-3, hipR=-3, kneeR=-3, bob=0, drop=0, root=0, dx=0)
    base.update(kw); return base

ANIMS = [
 ('idle',   [pose(), pose(bob=-2, shL=7, shR=-7, head=2)]),
 ('run',    [pose(lean=-9, hipL=32, kneeL=-18, hipR=-32, kneeR=-52, shL=-38, elL=24, shR=34, elR=-20, bob=-3),
             pose(lean=-10, hipL=8, kneeL=-46, hipR=-6, kneeR=-14, shL=-8, elL=30, shR=6, elR=-26, bob=1),
             pose(lean=-9, hipL=-32, kneeL=-52, hipR=32, kneeR=-18, shL=34, elL=20, shR=-38, elR=-24, bob=-3),
             pose(lean=-10, hipL=-6, kneeL=-14, hipR=8, kneeR=-46, shL=6, elL=26, shR=-8, elR=-30, bob=1)]),
 ('jump',   [pose(lean=-6, hipL=26, kneeL=-58, hipR=-14, kneeR=-30, shL=58, elL=18, shR=-64, elR=-14, head=-4)]),
 ('fall',   [pose(lean=4, hipL=16, kneeL=-24, hipR=-20, kneeR=-38, shL=76, elL=22, shR=-92, elR=-22, head=5)]),
 ('crouch', [pose(lean=-26, drop=20, hipL=52, kneeL=-78, hipR=44, kneeR=-84, shL=18, elL=30, shR=-24, elR=-34, head=10)]),
 ('punch1', [pose(lean=10, shR=-42, elR=-58, shL=22, elL=38, hipL=10, hipR=-12, kneeR=-16),
             pose(lean=-16, dx=7, shR=74, elR=-4, shL=-30, elL=44, hipL=18, kneeL=-20, hipR=-22, kneeR=-10, head=-5),
             pose(lean=-6, dx=3, shR=38, elR=-34, shL=-12, elL=30, hipL=10, kneeL=-16, hipR=-12, kneeR=-14)]),
 ('punch2', [pose(lean=-12, shL=-40, elL=54, shR=26, elR=-40, hipR=10, hipL=-12, kneeL=-16),
             pose(lean=14, dx=7, shL=76, elL=4, shR=-34, elR=-46, hipR=18, kneeR=-20, hipL=-22, kneeL=-10, head=5),
             pose(lean=6, dx=3, shL=40, elL=32, shR=-16, elR=-32, hipR=10, kneeR=-16, hipL=-12, kneeL=-14)]),
 ('punch3', [pose(lean=8, drop=6, shR=-30, elR=-70, shL=14, elL=50, hipL=16, kneeL=-34, hipR=-14, kneeR=-30),
             pose(lean=-20, dx=10, bob=-4, shR=84, elR=0, shL=-44, elL=30, hipL=30, kneeL=-12, hipR=-30, kneeR=-8, head=-7),
             pose(lean=-10, dx=5, drop=4, shR=44, elR=-28, shL=-20, elL=26, hipL=18, kneeL=-28, hipR=-18, kneeR=-24)]),
 ('up',     [pose(lean=6, drop=8, shR=-24, elR=-64, hipL=14, kneeL=-36, hipR=-12, kneeR=-32),
             pose(lean=-8, bob=-6, shR=168, elR=-6, shL=-52, elL=24, hipL=20, kneeL=-16, hipR=-18, kneeR=-20, head=-10),
             pose(lean=-2, shR=120, elR=-30, shL=-30, elL=20, hipL=14, kneeL=-24, hipR=-12, kneeR=-22)]),
 ('down',   [pose(lean=-14, shR=120, elR=-20, hipL=22, kneeL=-30, hipR=-16, kneeR=-26),
             pose(lean=-24, drop=10, shR=38, elR=10, shL=-36, elL=30, hipL=34, kneeL=-52, hipR=-24, kneeR=-44, head=8),
             pose(lean=-14, drop=5, shR=58, elR=-16, shL=-20, elL=24, hipL=24, kneeL=-42, hipR=-16, kneeR=-34)]),
 ('charge', [pose(lean=8, drop=8, shR=-38, elR=-86, shL=30, elL=72, hipL=18, kneeL=-38, hipR=-18, kneeR=-36, head=6)]),
 ('special',[pose(lean=10, dx=-4, drop=6, shR=-48, elR=-62, shL=26, elL=54, hipL=16, kneeL=-36, hipR=-16, kneeR=-32),
             pose(lean=-14, dx=6, shR=90, elR=-10, shL=-58, elL=18, hipL=24, kneeL=-24, hipR=-26, kneeR=-14, head=-6),
             pose(lean=-6, dx=2, shR=46, elR=-30, shL=-24, elL=22, hipL=14, kneeL=-26, hipR=-14, kneeR=-22)]),
 ('airpunch',[pose(lean=8, shR=-40, elR=-56, shL=30, elL=30, hipL=30, kneeL=-52, hipR=-18, kneeR=-30),
             pose(lean=-14, dx=6, shR=78, elR=-4, shL=-40, elL=26, hipL=36, kneeL=-34, hipR=-26, kneeR=-18, head=-5),
             pose(lean=-6, shR=42, elR=-32, shL=-18, elL=22, hipL=24, kneeL=-44, hipR=-16, kneeR=-26)]),
 ('airup',  [pose(lean=6, shR=-30, elR=-60, hipL=34, kneeL=-58, hipR=-14, kneeR=-28),
             pose(lean=-10, bob=-5, shR=166, elR=-8, shL=-56, elL=20, hipL=26, kneeL=-30, hipR=-22, kneeR=-24, head=-10),
             pose(lean=-4, shR=118, elR=-34, shL=-32, elL=18, hipL=20, kneeL=-40, hipR=-16, kneeR=-30)]),
 ('airdown',[pose(lean=-16, shR=126, elR=-24, hipL=30, kneeL=-44, hipR=-18, kneeR=-30),
             pose(lean=-28, drop=6, shR=30, elR=14, shL=-42, elL=26, hipL=42, kneeL=-64, hipR=-28, kneeR=-50, head=10),
             pose(lean=-16, shR=54, elR=-18, shL=-24, elL=22, hipL=30, kneeL=-52, hipR=-20, kneeR=-40)]),
 ('shield', [pose(lean=-8, drop=6, shL=42, elL=66, shR=-46, elR=-70, hipL=16, kneeL=-34, hipR=-16, kneeR=-32, head=4)]),
 ('parry',  [pose(lean=10, shL=96, elL=30, shR=-70, elR=-34, hipL=-14, kneeL=-20, hipR=16, kneeR=-28, head=-6)]),
 ('hurt',   [pose(lean=18, dx=-6, head=14, shL=64, elL=20, shR=-72, elR=-18, hipL=-12, kneeL=-22, hipR=14, kneeR=-30)]),
 ('ko',     [pose(root=78, lean=10, head=18, shL=40, elL=14, shR=-48, elR=-12, hipL=10, kneeL=-18, hipR=-8, kneeR=-24, drop=4)]),
 ('win',    [pose(bob=-3, shL=150, elL=16, shR=-154, elR=-16, head=-8, hipL=8, hipR=-8),
             pose(bob=-9, shL=164, elL=8, shR=-166, elR=-8, head=-10, hipL=14, kneeL=-20, hipR=-12, kneeR=-16)]),
 ('climb',  [pose(lean=-6, shL=140, elL=34, shR=-96, elR=-52, hipL=42, kneeL=-64, hipR=-8, kneeR=-28, head=-8),
             pose(lean=-6, shL=96, elL=52, shR=-140, elR=-34, hipL=-8, kneeL=-28, hipR=42, kneeR=-64, head=-8)]),
 ('swim',   [pose(root=-62, shL=120, elL=30, shR=-40, elR=-30, hipL=18, kneeL=-24, hipR=-16, kneeR=-20, head=-12),
             pose(root=-62, shL=40, elL=40, shR=-128, elR=-26, hipL=-16, kneeL=-20, hipR=18, kneeR=-24, head=-12)]),
 ('pound',  [pose(lean=-30, drop=12, shL=128, elL=20, shR=-132, elR=-20, hipL=44, kneeL=-70, hipR=32, kneeR=-76, head=12)]),
 ('skid',   [pose(lean=16, drop=8, shL=54, elL=26, shR=-60, elR=-24, hipL=40, kneeL=-20, hipR=-28, kneeR=-48, head=8)]),
 ('wall',   [pose(lean=-18, shL=84, elL=36, shR=-30, elR=-40, hipL=48, kneeL=-72, hipR=-10, kneeR=-30, head=-6)]),
 ('land',   [pose(lean=-20, drop=14, shL=36, elL=34, shR=-40, elR=-36, hipL=32, kneeL=-62, hipR=30, kneeR=-68, head=8)]),
 ('push',   [pose(lean=-18, dx=6, shL=72, elL=12, shR=-76, elR=-12, hipL=26, kneeL=-30, hipR=-24, kneeR=-18)]),
 ('back',   [pose()]),   # Rueckansicht (eigenes Modell, views-v17)
 ('side',   [pose()]),   # Seitenansicht Profil rechts (views-v17)
]
FRAMES = [(name, i, p) for name, ps in ANIMS for i, p in enumerate(ps)]

def rot_point(pt, pivot, deg):
    a = math.radians(deg); x, y = pt[0]-pivot[0], pt[1]-pivot[1]
    return (pivot[0] + x*math.cos(a) + y*math.sin(a),
            pivot[1] - x*math.sin(a) + y*math.cos(a))

def render_frame(model, cid, p):
    """model: bereinigtes RGBA-Sprite. Teile um Gelenke rotieren, hierarchisch."""
    bbox = model.getchannel('A').getbbox()
    crop = model.crop(bbox); cw, ch = crop.size
    scale = BODY_H / ch
    mw, mh = max(1, round(cw*scale)), BODY_H
    model_s = crop.resize((mw, mh), Image.NEAREST)
    ox, oy = ANCHOR[0]-mw//2 + p['dx'], ANCHOR[1]-mh + p['bob'] + p['drop']
    parts = parts_for(cid)
    seated = cid == 'mori'
    if seated:  # Mori: Beine/Stuhl/Tisch bleiben, Oberkoerper arbeitet
        p = dict(p); p['hipL'] = p['hipR'] = 0; p['kneeL'] = p['kneeR'] = 0
        p['root'] = 0; p['drop'] = min(p['drop'], 6)
    # Gelenkwinkel je Teil (kumulativ ueber die Kette), PIL: + = gegen Uhrzeiger
    ang = {
      'chair': 0, 'desk': 0,
      'thighL': p['hipL'], 'shinL': p['hipL']+p['kneeL'],
      'footL': p['hipL']+p['kneeL']*0.55,
      'thighR': p['hipR'], 'shinR': p['hipR']+p['kneeR'],
      'footR': p['hipR']+p['kneeR']*0.55,
      'torso': p['lean'],
      'head': p['lean']+p['head'],
      'upperArmL': p['lean']+p['shL'], 'foreArmL': p['lean']+p['shL']+p['elL'],
      'upperArmR': p['lean']+p['shR'], 'foreArmR': p['lean']+p['shR']+p['elR'],
    }
    parent = {'head': 'torso', 'upperArmL': 'torso', 'upperArmR': 'torso',
              'foreArmL': 'upperArmL', 'foreArmR': 'upperArmR',
              'shinL': 'thighL', 'shinR': 'thighR',
              'footL': 'shinL', 'footR': 'shinR'}
    def pivot_px(name):
        r = parts[name]
        return (ox + r[4]*mw, oy + r[5]*mh)
    # Effektive Pivot-Position: Eltern-Rotation verschiebt das Gelenk.
    eff = {}
    def eff_pivot(name):
        if name in eff: return eff[name]
        pt = pivot_px(name); par = parent.get(name)
        if par:
            pp = eff_pivot(par)
            pt = rot_point(pt, pp, ang[par])
        eff[name] = pt; return pt
    order = ['chair', 'upperArmL', 'foreArmL', 'thighL', 'shinL', 'footL',
             'torso', 'thighR', 'shinR', 'footR', 'head',
             'upperArmR', 'foreArmR', 'desk']
    frame = Image.new('RGBA', (FRAME_W, FRAME_H), (0, 0, 0, 0))
    for name in order:
        if name not in parts: continue
        x0, x1, y0, y1, pvx, pvy = parts[name]
        box = (round(x0*mw), round(y0*mh), round(x1*mw), round(y1*mh))
        part = model_s.crop(box)
        layer = Image.new('RGBA', (FRAME_W, FRAME_H), (0, 0, 0, 0))
        layer.alpha_composite(part, (ox+box[0], oy+box[1]))
        if name not in ('chair', 'desk', 'torso'):
            r = 8
            cxm, cym = round(pvx*mw), round(pvy*mh)
            cap = model_s.crop((max(0, cxm-r), max(0, cym-r),
                                min(mw, cxm+r), min(mh, cym+r)))
            mask = Image.new('L', cap.size, 0)
            ImageDraw.Draw(mask).ellipse([0, 0, cap.width-1, cap.height-1], fill=255)
            cap.putalpha(mask)
            layer.alpha_composite(cap, (ox+max(0, cxm-r), oy+max(0, cym-r)))
        if ang[name]:
            layer = layer.rotate(ang[name], resample=Image.NEAREST,
                                 center=eff_pivot(name))
        frame.alpha_composite(layer)
    if p['root']:
        frame = frame.rotate(p['root'], resample=Image.NEAREST,
                             center=(ANCHOR[0], ANCHOR[1]-10))
    return frame

def main():
    clean_dir = os.path.join(ROOT, 'assets', 'sprites-v17-clean')
    rig_dir = os.path.join(ROOT, 'assets', 'rig-v17')
    sheet_dir = '/home/hatch/workspace/your_files/star-battle/assets-v17'
    for d in (clean_dir, rig_dir, sheet_dir): os.makedirs(d, exist_ok=True)
    audit = {}; manifest = {'frameW': FRAME_W, 'frameH': FRAME_H, 'cols': COLS,
                            'anchor': list(ANCHOR),
                            'frames': [f'{n}{i}' if len(dict(ANIMS)[n]) > 1 else n
                                       for n, i, _ in FRAMES],
                            'animations': {n: len(ps) for n, ps in ANIMS},
                            'characters': {}}
    contact = Image.new('RGB', (8*(FRAME_W//2), 16*(FRAME_H//2)), (36, 38, 48))
    rig_contact = Image.new('RGB', (4*220, 4*250), (36, 38, 48))
    for ci, cid in enumerate(IDS):
        src = Image.open(os.path.join(ROOT, 'assets', 'sprites-v16', cid + '.png'))
        clean, info = audit_and_fix(src)
        clean.save(os.path.join(clean_dir, cid + '.png'))
        # Portraet ebenfalls auditieren (Menue), bereinigt zurueckschreiben
        port = Image.open(os.path.join(ROOT, 'assets', 'portraits', cid + '.png'))
        pc, pinfo = audit_and_fix(port)
        pc.save(os.path.join(ROOT, 'assets', 'portraits', cid + '.png'))
        audit[cid] = {'sprite': info, 'portrait': pinfo}
        rows = math.ceil(len(FRAMES)/COLS)
        sheet = Image.new('RGBA', (COLS*FRAME_W, rows*FRAME_H), (0, 0, 0, 0))
        for fi, (name, i, p) in enumerate(FRAMES):
            if name in ('back', 'side'):
                vp = os.path.join(ROOT, 'assets', 'views-v17', f'{cid}-{name}.png')
                if os.path.exists(vp):
                    view, _ = audit_and_fix(Image.open(vp))
                    fr = render_frame(view, cid, pose())
                else:
                    fr = render_frame(clean, cid, p)
            else:
                fr = render_frame(clean, cid, p)
            sheet.alpha_composite(fr, ((fi % COLS)*FRAME_W, (fi//COLS)*FRAME_H))
        sheet.quantize(colors=255, method=Image.FASTOCTREE).save(
            os.path.join(rig_dir, cid + '.png'), optimize=True)
        manifest['characters'][cid] = {
            'parts': list(parts_for(cid).keys()),
            'sheet': f'assets/rig-v17/{cid}.png'}
        # Kontaktbogen: 8 Schluessel-Frames je Charakter (2 Zeilen à 8 Chars)
        key_idx = [0, 2, 6, 10, 12, 16, 20, 24]
        for k, fi in enumerate(key_idx):
            fr = sheet.crop(((fi % COLS)*FRAME_W, (fi//COLS)*FRAME_H,
                             (fi % COLS + 1)*FRAME_W, (fi//COLS + 1)*FRAME_H))
            fr = fr.resize((FRAME_W//2, FRAME_H//2), Image.NEAREST)
            contact.paste(fr, (k*(FRAME_W//2), ci*(FRAME_H//2)), fr)
        # Rig-Teile-Kontakt: Modell mit Gelenk-Punkten + Teilnamen
        bbox = clean.getchannel('A').getbbox(); crop = clean.crop(bbox)
        crop.thumbnail((200, 220))
        x, y = (ci % 4)*220, (ci//4)*250
        rig_contact.paste(crop, (x+10, y+5), crop)
        d = ImageDraw.Draw(rig_contact)
        for name, r in parts_for(cid).items():
            px_, py_ = x+10+r[4]*crop.width, y+5+r[5]*crop.height
            d.ellipse([px_-3, py_-3, px_+3, py_+3], fill=(255, 80, 80),
                      outline=(255, 255, 255))
        d.text((x+10, y+230), cid + ' (' + str(len(parts_for(cid))) + ' Teile)',
               fill=(255, 255, 0))
        print(cid, info)
    contact.save(os.path.join(sheet_dir, '02-animations-frames-alle-16.png'))
    rig_contact.save(os.path.join(sheet_dir, '01-rig-teile-alle-16.png'))
    with open(os.path.join(rig_dir, 'rig.json'), 'w') as f:
        json.dump(manifest, f, indent=1)
    with open(os.path.join(rig_dir, 'audit.json'), 'w') as f:
        json.dump(audit, f, indent=1)
    print('frames', len(FRAMES), manifest['frames'])

if __name__ == '__main__':
    main()
