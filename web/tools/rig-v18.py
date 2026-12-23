#!/usr/bin/env python3
"""V18 ordentliches Rigging (Leon: Modelle nicht zerreissen, Bein soll
sich beim Beugen beugen; jede Animation fluessig mit Interpolation/
Easing, Gewichtsverlagerung, keine Frame-Spruenge).

Verfahren: Die V16-Modelle bleiben EIN zusammenhaengendes Mesh.
- Skelett mit Gelenken (Huefte, Brust, Hals, Schulter/Ellbogen/
  Handgelenk, Huefte/Knie/Knoechel), Vorwaerts-Kinematik.
- Skinning: Jeder Mesh-Vertex hat weiche Gewichte auf die Knochen
  (Distanz zum Knochensegment x Zonen-Prior, normalisiert). An
  Gelenken blenden die Gewichte kontinuierlich -> das Bein/der Arm
  biegt sich als ein Stueck, Kleidung folgt, keine Luecken/Risse.
- Mesh-Deformation: Dreiecksnetz ueber dem Modell wird per Linear
  Blend Skinning verformt und als kontinuierliche Abbildung
  gerastert (scipy LinearNDInterpolator, naechster Pixel = Pixelstil).
  Es gibt keine ausgeschnittenen Rechteck-Teile mehr wie in V17.
- Animationen: Schluesselposen (aus rig-v17 ANIMS) werden mit
  Easing interpoliert (Windup ease-in, Strike schnell, Recovery
  ease-out, Lauf/Idle sinusfoermig mit Gewichtsverlagerung dx/bob),
  Zwischenframes gebacken. Laufzeit blendet zusaetzlich ueber.
Ergebnis: assets/rig-v18/<id>.png + rig.json + audit.json,
Kontaktboegen your_files/assets-v18/ (Beuge-Tests + Zwischenframes).
"""
from PIL import Image, ImageDraw
import importlib.util, json, math, os, sys
import numpy as np
from scipy.interpolate import LinearNDInterpolator
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('rigv17', os.path.join(ROOT, 'tools', 'rig-v17.py'))
v17 = importlib.util.module_from_spec(spec); spec.loader.exec_module(v17)
IDS, ANIMS, pose = v17.IDS, v17.ANIMS, v17.pose
FRAME_W, FRAME_H, ANCHOR, BODY_H, COLS = 176, 208, (88, 196), 176, 8
KEYS = dict(ANIMS)

# ---------- Interpolation / Easing / Gewichtsverlagerung ----------
def smooth(t): return t * t * (3 - 2 * t)
def ease_in(t): return t * t
def ease_out(t): return 1 - (1 - t) * (1 - t)
def lerp_pose(a, b, t):
    return {k: a[k] + (b[k] - a[k]) * t for k in a}
def expand(name, keys):
    """Schluesselposen -> fluessige Framefolge mit Zwischenframes."""
    if name in ('idle', 'win'):            # Loop: hin und zurueck, Sinus
        n = 4; out = []
        for i in range(n):
            ph = i / n; t = 0.5 - 0.5 * math.cos(ph * 2 * math.pi)
            p = lerp_pose(keys[0], keys[-1], t)
            p['dx'] += math.sin(ph * 2 * math.pi) * 1.6   # Gewicht verlagern
            p['bob'] += -abs(math.sin(ph * math.pi)) * 1.2
            out.append(p)
        return out
    if name == 'run':                       # 4 Keys -> 8, Loop, Sinus-Easing
        out = []
        for i in range(8):
            ph = i / 8 * len(keys); i0 = int(ph) % len(keys)
            i1 = (i0 + 1) % len(keys); t = smooth(ph - int(ph))
            p = lerp_pose(keys[i0], keys[i1], t)
            p['dx'] += math.sin(i / 8 * 2 * math.pi) * 2.0  # Hueftschwung
            out.append(p)
        return out
    if name in ('climb', 'swim'):           # Loop 2 Keys -> 6
        out = []
        for i in range(6):
            ph = i / 6; t = 0.5 - 0.5 * math.cos(ph * 2 * math.pi)
            p = lerp_pose(keys[0], keys[1], t)
            p['dx'] += math.sin(ph * 2 * math.pi) * 1.4
            out.append(p)
        return out
    if len(keys) == 3:                      # Kampf: Windup/Strike/Recovery -> 7
        # Frame-Zeitpunkte: Antizipation langsam (ease-in), Schlag
        # schnell durch die Mitte, Recovery ease-out ausklingen.
        ts = [0.0, 0.22, 0.42, 0.52, 0.66, 0.84, 1.0]
        out = []
        for t in ts:
            if t <= 0.5:
                p = lerp_pose(keys[0], keys[1], ease_in(t / 0.5))
            else:
                p = lerp_pose(keys[1], keys[2], ease_out((t - 0.5) / 0.5))
            # Gewichtsverlagerung: Koerper folgt dem Schlag (dx-Bogen)
            p['dx'] += math.sin(t * math.pi) * 2.2
            p['bob'] += -math.sin(t * math.pi) * 1.0
            out.append(p)
        return out
    return keys

ANIM_FRAMES = {name: expand(name, keys) for name, keys in ANIMS}
FRAMES = [(name, i, p) for name, ps in ANIM_FRAMES.items() for i, p in enumerate(ps)]
FRAME_NAMES = [f'{n}{i}' if len(ANIM_FRAMES[n]) > 1 else n for n, i, _ in FRAMES]

# ---------- Skelett (normiert zur Modell-BBox) ----------
def skeleton(cid):
    J = dict(pelvis=(0.50, 0.52), chest=(0.50, 0.30), neck=(0.50, 0.175),
             headTop=(0.50, 0.01),
             shoulderL=(0.305, 0.215), elbowL=(0.175, 0.375), wristL=(0.165, 0.525),
             shoulderR=(0.695, 0.215), elbowR=(0.825, 0.375), wristR=(0.835, 0.525),
             hipL=(0.385, 0.535), kneeL=(0.385, 0.74), ankleL=(0.385, 0.945),
             toeL=(0.345, 1.0),
             hipR=(0.615, 0.535), kneeR=(0.615, 0.74), ankleR=(0.615, 0.945),
             toeR=(0.655, 1.0))
    if cid == 'eduard':      # Flex-Pose: Ellbogen oben, Faeuste am Kopf
        J.update(shoulderL=(0.29, 0.26), elbowL=(0.12, 0.11), wristL=(0.10, 0.02),
                 shoulderR=(0.71, 0.26), elbowR=(0.88, 0.11), wristR=(0.90, 0.02))
    if cid == 'magierin':    # Stab bis zum Boden folgt dem Unterarm
        J['wristR'] = (0.88, 0.98)
    if cid == 'ritter':      # Schild/Schwert folgen den Unterarmen
        J['wristL'] = (0.14, 0.80); J['wristR'] = (0.86, 0.90)
    if cid == 'waldlaeuferin':
        J['wristL'] = (0.13, 0.86)
    if cid == 'mori':        # sitzend am Schreibtisch, Ganzkoerper
        J = dict(pelvis=(0.40, 0.53), chest=(0.40, 0.32), neck=(0.40, 0.225),
                 headTop=(0.40, 0.01),
                 shoulderL=(0.335, 0.27), elbowL=(0.27, 0.425), wristL=(0.30, 0.545),
                 shoulderR=(0.50, 0.27), elbowR=(0.56, 0.425), wristR=(0.66, 0.545),
                 hipL=(0.36, 0.545), kneeL=(0.36, 0.745), ankleL=(0.36, 0.945),
                 toeL=(0.32, 1.0),
                 hipR=(0.52, 0.545), kneeR=(0.52, 0.745), ankleR=(0.52, 0.945),
                 toeR=(0.56, 1.0),
                 chairTop=(0.16, 0.10), chairBot=(0.20, 0.98),
                 deskTop=(0.78, 0.42), deskBot=(0.82, 0.98))
    return J

# Knochen: (Name, GelenkA, GelenkB, Sigma, Zonen-Funktion(x,y)->Prior)
def sig(t): return 1.0 / (1.0 + math.exp(-max(-30, min(30, t))))
def bones(cid):
    B = [
      ('torso', 'pelvis', 'chest', 0.10,
       lambda x, y: sig((0.60 - y) / 0.05) * sig((y - 0.08) / 0.05)),
      ('head', 'neck', 'headTop', 0.085, lambda x, y: sig((0.27 - y) / 0.035)),
      ('upperArmL', 'shoulderL', 'elbowL', 0.06,
       lambda x, y: sig((0.46 - x) / 0.04) * sig((0.64 - y) / 0.05)),
      ('foreArmL', 'elbowL', 'wristL', 0.055,
       lambda x, y: sig((0.46 - x) / 0.04) * sig((y - 0.24) / 0.05)),
      ('upperArmR', 'shoulderR', 'elbowR', 0.06,
       lambda x, y: sig((x - 0.54) / 0.04) * sig((0.64 - y) / 0.05)),
      ('foreArmR', 'elbowR', 'wristR', 0.055,
       lambda x, y: sig((x - 0.54) / 0.04) * sig((y - 0.24) / 0.05)),
      ('thighL', 'hipL', 'kneeL', 0.075,
       lambda x, y: sig((y - 0.42) / 0.05) * sig((0.56 - x) / 0.04)),
      ('shinL', 'kneeL', 'ankleL', 0.065,
       lambda x, y: sig((y - 0.58) / 0.05) * sig((0.56 - x) / 0.04)),
      ('footL', 'ankleL', 'toeL', 0.07, lambda x, y: sig((y - 0.84) / 0.04)),
      ('thighR', 'hipR', 'kneeR', 0.075,
       lambda x, y: sig((y - 0.42) / 0.05) * sig((x - 0.44) / 0.04)),
      ('shinR', 'kneeR', 'ankleR', 0.065,
       lambda x, y: sig((y - 0.58) / 0.05) * sig((x - 0.44) / 0.04)),
      ('footR', 'ankleR', 'toeR', 0.07, lambda x, y: sig((y - 0.84) / 0.04)),
    ]
    if cid == 'mori':
        B += [('chair', 'chairTop', 'chairBot', 0.10,
               lambda x, y: sig((0.30 - x) / 0.04)),
              ('desk', 'deskTop', 'deskBot', 0.12,
               lambda x, y: sig((x - 0.60) / 0.04) * sig((y - 0.24) / 0.05))]
        # Mori-Arme duerfen weiter zur Mitte (Maus/Tastatur)
        B[2] = ('upperArmL', 'shoulderL', 'elbowL', 0.06, lambda x, y: sig((0.64 - y) / 0.05))
        B[3] = ('foreArmL', 'elbowL', 'wristL', 0.055, lambda x, y: sig((y - 0.24) / 0.05) * sig((0.62 - x) / 0.04))
        B[4] = ('upperArmR', 'shoulderR', 'elbowR', 0.06, lambda x, y: sig((0.64 - y) / 0.05))
        B[5] = ('foreArmR', 'elbowR', 'wristR', 0.055, lambda x, y: sig((y - 0.24) / 0.05))
    return B

def seg_dist(px, py, a, b):
    ax, ay = a; bx, by = b
    dx, dy = bx - ax, by - ay
    L2 = dx * dx + dy * dy or 1e-9
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L2))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))

# ---------- Mesh + Skinning ----------
GRID_X, GRID_Y = 40, 52
class Model:
    def __init__(self, img, cid):
        bbox = img.getchannel('A').getbbox()
        crop = img.crop(bbox); cw, ch = crop.size
        scale = BODY_H / ch
        self.mw, self.mh = max(1, round(cw * scale)), BODY_H
        self.img = crop.resize((self.mw, self.mh), Image.NEAREST)
        self.pix = np.array(self.img)
        self.cid = cid
        self.J = skeleton(cid); self.B = bones(cid)
        # Mesh-Vertices (normiert, mit transparentem Rand um das Modell)
        xs = np.linspace(-0.14, 1.14, GRID_X); ys = np.linspace(-0.06, 1.06, GRID_Y)
        self.verts = np.array([(x, y) for y in ys for x in xs], dtype=float)
        # Skinning-Gewichte: weich, normalisiert, nie hart abgeschnitten
        W = []
        for name, ja, jb, sigma, zone in self.B:
            a, b = self.J[ja], self.J[jb]
            w = np.array([math.exp(-(seg_dist(x, y, a, b) ** 2) / (2 * sigma ** 2))
                          * zone(x, y) for x, y in self.verts])
            W.append(w)
        W = np.array(W).T
        W = W ** 3 + 1e-6
        self.W = W / W.sum(axis=1, keepdims=True)
        self.bone_idx = {b[0]: i for i, b in enumerate(self.B)}

    def _fk(self, p):
        """Gelenk-Positionen + Knochenwinkel (Grad) fuer eine Pose."""
        J = self.J
        off = np.array([p['dx'], p['bob'] + p['drop']], dtype=float)
        seated = self.cid == 'mori'
        lean = p['lean'] * (0.55 if seated else 1.0)
        def R(deg):
            a = math.radians(deg)
            return np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]])
        def px(j):  # normiert -> Frame-px (Ruhelage, ohne Offset)
            return np.array([ANCHOR[0] - self.mw / 2 + J[j][0] * self.mw,
                             ANCHOR[1] - self.mh + J[j][1] * self.mh])
        rest = {j: px(j) for j in J}
        posed = {}; ang = {}
        posed['pelvis'] = rest['pelvis'] + off
        ang['torso'] = lean
        for j in ('chest', 'neck', 'shoulderL', 'shoulderR'):
            posed[j] = posed['pelvis'] + R(lean) @ (rest[j] - rest['pelvis'])
        ang['head'] = lean + p['head']
        for side, sh, el in (('L', p['shL'], p['elL']), ('R', p['shR'], p['elR'])):
            a_up = lean + sh; a_fo = a_up + el
            ang['upperArm' + side] = a_up; ang['foreArm' + side] = a_fo
            posed['elbow' + side] = posed['shoulder' + side] + \
                R(a_up) @ (rest['elbow' + side] - rest['shoulder' + side])
            posed['wrist' + side] = posed['elbow' + side] + \
                R(a_fo) @ (rest['wrist' + side] - rest['elbow' + side])
        for side, hip, knee in (('L', p['hipL'], p['kneeL']), ('R', p['hipR'], p['kneeR'])):
            if seated: hip, knee = 0, 0
            posed['hip' + side] = rest['hip' + side] + off
            ang['thigh' + side] = hip; ang['shin' + side] = hip + knee
            ang['foot' + side] = hip + knee * 0.55
            posed['knee' + side] = posed['hip' + side] + \
                R(hip) @ (rest['knee' + side] - rest['hip' + side])
            posed['ankle' + side] = posed['knee' + side] + \
                R(hip + knee) @ (rest['ankle' + side] - rest['knee' + side])
        if seated:
            ang['chair'] = ang['desk'] = 0
            for j in ('chairTop', 'deskTop'):
                posed[j] = rest[j] + off
        # Knochen-Transformation: Rotation um Rest-Gelenk A, dann auf
        # die posierte Gelenkposition verschieben.
        trans = {}
        for name, ja, jb, sigma, zone in self.B:
            pivot_rest = rest[ja]
            pivot_posed = posed.get(ja, rest[ja] + off)
            trans[name] = (R(ang.get(name, 0)), pivot_rest, pivot_posed)
        return rest, trans, off

    def deform(self, p):
        rest, trans, off = self._fk(p)
        vx = ANCHOR[0] - self.mw / 2 + self.verts[:, 0] * self.mw
        vy = ANCHOR[1] - self.mh + self.verts[:, 1] * self.mh
        V = np.stack([vx, vy], axis=1)
        # Dual-Quaternion-Skinning: Rotationen werden als Quaternionen
        # gemischt -> Volumen bleibt erhalten, kein Candy-Wrapper-
        # Kollaps und kein Zerreissen an Knie/Ellbogen.
        def qmul(a, b):
            aw, ax, ay, az = a; bw, bx, by, bz = b
            return np.array([aw*bw-ax*bx-ay*by-az*bz, aw*bx+ax*bw+ay*bz-az*by,
                             aw*by-ax*bz+ay*bw+az*bx, aw*bz+ax*by-ay*bx+az*bw])
        qr_sum = np.zeros((len(V), 4)); qd_sum = np.zeros((len(V), 4))
        ref = None
        for name, ja, jb, sigma, zone in self.B:
            Rm, pr, pp = trans[name]
            ang = math.atan2(Rm[1, 0], Rm[0, 0])  # Standardwinkel, R=[[c,-s],[s,c]]
            qr = np.array([math.cos(ang/2), 0, 0, math.sin(ang/2)])
            t = pp - Rm @ pr
            qd = 0.5 * qmul(np.array([0, t[0], t[1], 0]), qr)
            if ref is None: ref = qr
            if np.dot(qr, ref) < 0: qr, qd = -qr, -qd
            w = self.W[:, [self.bone_idx[name]]]
            qr_sum += w * qr; qd_sum += w * qd
        norm = np.linalg.norm(qr_sum, axis=1, keepdims=True)
        qr_n = qr_sum / np.maximum(norm, 1e-9); qd_n = qd_sum / np.maximum(norm, 1e-9)
        conj = qr_n * np.array([1, -1, -1, -1])
        aw, ax, ay, az = qd_n.T; bw, bx, by, bz = conj.T
        t_vec = 2 * np.stack([aw*bx+ax*bw+ay*bz-az*by,
                              aw*by-ax*bz+ay*bw+az*bx], axis=1)
        c = 1 - 2 * qr_n[:, 3] ** 2; sn = 2 * qr_n[:, 0] * qr_n[:, 3]
        deformed = np.stack([c * V[:, 0] - sn * V[:, 1],
                             sn * V[:, 0] + c * V[:, 1]], axis=1) + t_vec
        return V, deformed

    def render_batch(self, poses):
        """Alle Posen in einem Rutsch durch den Mesh-Rasterer (C):
        feste Dreiecks-Topologie, vorwaerts gerastert."""
        import subprocess, struct
        all_def = []; src_v = None
        for p in poses:
            V, deformed = self.deform(p)
            src_v = V; all_def.append(deformed)
        hdr = struct.pack('<7i', self.mw, self.mh, GRID_X, GRID_Y,
                          FRAME_W, FRAME_H, len(poses))
        payload = hdr + self.pix.tobytes() \
            + np.array(all_def, dtype='<f4').tobytes() \
            + src_v.astype('<f4').tobytes() \
            + struct.pack('<2f', ANCHOR[0] - self.mw / 2, ANCHOR[1] - self.mh)
        exe = '/tmp/meshwarp'
        if not os.path.exists(exe):
            subprocess.run(['cc', '-O2', '-o', exe,
                            os.path.join(ROOT, 'tools', 'meshwarp.c'), '-lm'], check=True)
        raw = subprocess.run([exe], input=payload, capture_output=True, check=True).stdout
        arr = np.frombuffer(raw, dtype=np.uint8).reshape(
            len(poses), FRAME_H, FRAME_W, 4).copy()
        frames = []
        for i, p in enumerate(poses):
            out = arr[i]
            # Eingeschlossene Loecher mit naechster Farbe fuellen
            alpha = out[:, :, 3] > 0
            exterior = np.zeros_like(alpha)
            exterior[0, :] = exterior[-1, :] = True
            exterior[:, 0] = exterior[:, -1] = True
            exterior &= ~alpha
            exterior = ndimage.binary_propagation(exterior, mask=~alpha)
            holes = ~alpha & ~exterior
            if holes.any() and alpha.any():
                _, inds = ndimage.distance_transform_edt(
                    ~alpha, return_distances=True, return_indices=True)
                out[holes] = out[inds[0][holes], inds[1][holes]]
                out[holes, 3] = 255
            frame = Image.fromarray(out, 'RGBA')
            if p['root']:
                frame = frame.rotate(p['root'], resample=Image.NEAREST,
                                     center=(ANCHOR[0], ANCHOR[1] - 10))
            frames.append(frame)
        return frames

    def render(self, p):
        return self.render_batch([p])[0]

def frame_stats(frame):
    a = np.array(frame)[:, :, 3] > 0
    lab, n = ndimage.label(a, structure=np.ones((3, 3)))
    sizes = ndimage.sum(a, lab, range(1, n + 1)) if n else [0]
    return {'opaque': int(a.sum()), 'components': int(n),
            'largestShare': round(float(max(sizes) / max(1, a.sum())), 4)}

def clean_model(img):
    # Hintergrund-Reste entfernen: riesige fast-schwarze Flaeche am
    # Rand (Leons Schatten) und flacher Bodenschatten (Eduard).
    arr = np.array(img.convert('RGBA')).copy()
    dark = (arr[:, :, 3] > 0) & (arr[:, :, :3].max(axis=2) <= 40)
    lab, n = ndimage.label(dark, structure=np.ones((3, 3)))
    h, w = dark.shape
    for i in range(1, n + 1):
        m = lab == i; size = int(m.sum())
        if size < 120: continue
        ys, xs = np.nonzero(m)
        bw, bh = xs.max() - xs.min(), ys.max() - ys.min()
        if size > 1200 and bw < 0.55 * w and xs.min() < 0.15 * w:
            arr[m, 3] = 0                      # Schattenwand links
        elif ys.min() > 0.78 * h and bh < 0.20 * h and bw > 0.35 * w and size > 200:
            arr[m, 3] = 0                      # flacher Bodenschatten
    return Image.fromarray(arr, 'RGBA')

def build_char(cid):
    src = clean_model(Image.open(os.path.join(ROOT, 'assets', 'sprites-v17-clean', cid + '.png')))
    model = Model(src, cid)
    rows = math.ceil(len(FRAMES) / COLS)
    sheet = Image.new('RGBA', (COLS * FRAME_W, rows * FRAME_H), (0, 0, 0, 0))
    stats = {}; centroids = {}
    main_poses = [p for name, i, p in FRAMES if name not in ('back', 'side')]
    main_frames = iter(model.render_batch(main_poses))
    for fi, (name, i, p) in enumerate(FRAMES):
        if name in ('back', 'side'):
            vp = os.path.join(ROOT, 'assets', 'views-v17', f'{cid}-{name}.png')
            view = clean_model(v17.audit_and_fix(Image.open(vp))[0])
            fr = Model(view, cid).render(pose())
        else:
            fr = next(main_frames)
        sheet.alpha_composite(fr, ((fi % COLS) * FRAME_W, (fi // COLS) * FRAME_H))
        a = np.array(fr)[:, :, 3] > 0
        ys, xs = np.nonzero(a)
        centroids[FRAME_NAMES[fi]] = [float(xs.mean()), float(ys.mean())] if len(xs) else [0, 0]
        if name in ('idle', 'crouch', 'run', 'punch1') and i in (0, 3):
            stats[FRAME_NAMES[fi]] = frame_stats(fr)
    # Beuge-Extremtests: Knie/Ellbogen stark gebeugt, Modell darf
    # nicht reissen (eine Komponente, Flaeche bleibt erhalten).
    bend = {}
    tests = {
      'knieExtrem': pose(hipL=70, kneeL=-125, hipR=-20, kneeR=-30, lean=-14, drop=16),
      'ellbogenExtrem': pose(shR=40, elR=-135, shL=-40, elL=135, lean=-8),
      'hockeTief': pose(lean=-30, drop=26, hipL=78, kneeL=-112, hipR=70, kneeR=-118,
                        shL=30, elL=50, shR=-36, elR=-54, head=12),
    }
    bend_frames = {}
    for tname, fr in zip(tests, model.render_batch(list(tests.values()))):
        bend_frames[tname] = fr
        bend[tname] = frame_stats(fr)
    # Fluessigkeit: groesster Schwerpunkt-Sprung zwischen Nachbarframes
    max_jump = 0.0
    for name, ps in ANIM_FRAMES.items():
        if len(ps) < 2: continue
        seq = [centroids[f'{name}{i}'] for i in range(len(ps))]
        if name in ('idle', 'run', 'climb', 'swim', 'win'): seq.append(seq[0])
        for a, b in zip(seq, seq[1:]):
            max_jump = max(max_jump, math.hypot(b[0] - a[0], b[1] - a[1]))
    out_dir = os.path.join(ROOT, 'assets', 'rig-v18'); os.makedirs(out_dir, exist_ok=True)
    sheet.quantize(colors=255, method=Image.FASTOCTREE).save(
        os.path.join(out_dir, cid + '.png'), optimize=True)
    return cid, {'stats': stats, 'bend': bend, 'maxCentroidJumpPx': round(max_jump, 2),
                 'bones': [b[0] for b in model.B],
                 'meshVertices': int(len(model.verts))}, bend_frames, sheet

def main():
    from multiprocessing import Pool
    sheet_dir = '/home/hatch/workspace/your_files/star-battle/assets-v18'
    os.makedirs(sheet_dir, exist_ok=True)
    with Pool(4) as pool:
        results = pool.map(build_char, IDS)
    audit = {cid: info for cid, info, _, _ in results}
    manifest = {'frameW': FRAME_W, 'frameH': FRAME_H, 'cols': COLS,
                'anchor': list(ANCHOR), 'frames': FRAME_NAMES,
                'animations': {n: len(ps) for n, ps in ANIM_FRAMES.items()},
                'method': 'skeleton+dual-quaternion-skinning+mesh-deformation, easing-interpolierte Zwischenframes',
                'characters': {cid: {'sheet': f'assets/rig-v18/{cid}.png',
                                     'bones': audit[cid]['bones']} for cid in IDS}}
    with open(os.path.join(ROOT, 'assets', 'rig-v18', 'rig.json'), 'w') as f:
        json.dump(manifest, f, indent=1)
    with open(os.path.join(ROOT, 'assets', 'rig-v18', 'audit.json'), 'w') as f:
        json.dump(audit, f, indent=1)
    # Kontaktbogen 1: Beuge-Tests aller 16 (Idle/Knie/Ellbogen/Hocke)
    bend_sheet = Image.new('RGB', (4 * 132, 16 * 156), (36, 38, 48))
    d = ImageDraw.Draw(bend_sheet)
    for ci, (cid, info, bend_frames, sheet) in enumerate(results):
        idle = sheet.crop((0, 0, FRAME_W, FRAME_H))
        cells = [idle, bend_frames['knieExtrem'], bend_frames['ellbogenExtrem'],
                 bend_frames['hockeTief']]
        for k, fr in enumerate(cells):
            small = fr.resize((132, 156), Image.NEAREST)
            bend_sheet.paste(small, (k * 132, ci * 156), small)
        d.text((4, ci * 156 + 4), cid, fill=(255, 255, 0))
    bend_sheet.save(os.path.join(sheet_dir, '01-beuge-tests-alle-16.png'))
    # Kontaktbogen 2: Zwischenframes (Lauf 8 + Quick 7) fuer Trio + alle Lauf-Strips
    strip = Image.new('RGB', (8 * 110, 16 * 130), (36, 38, 48))
    d = ImageDraw.Draw(strip)
    run_idx = [FRAME_NAMES.index(f'run{i}') for i in range(8)]
    for ci, (cid, info, _, sheet) in enumerate(results):
        for k, fi in enumerate(run_idx):
            fr = sheet.crop(((fi % COLS) * FRAME_W, (fi // COLS) * FRAME_H,
                             (fi % COLS + 1) * FRAME_W, (fi // COLS + 1) * FRAME_H))
            small = fr.resize((110, 130), Image.NEAREST)
            strip.paste(small, (k * 110, ci * 130), small)
        d.text((4, ci * 130 + 4), cid + ' Lauf x8', fill=(255, 255, 0))
    strip.save(os.path.join(sheet_dir, '02-zwischenframes-lauf-alle-16.png'))
    punch = Image.new('RGB', (7 * 132, 3 * 156), (36, 38, 48))
    d = ImageDraw.Draw(punch)
    for ci, cid in enumerate(['leon', 'mori', 'eduard']):
        sheet = results[IDS.index(cid)][3]
        for k in range(7):
            fi = FRAME_NAMES.index(f'punch1{k}')
            fr = sheet.crop(((fi % COLS) * FRAME_W, (fi // COLS) * FRAME_H,
                             (fi % COLS + 1) * FRAME_W, (fi // COLS + 1) * FRAME_H))
            small = fr.resize((132, 156), Image.NEAREST)
            punch.paste(small, (k * 132, ci * 156), small)
        d.text((4, ci * 156 + 4), cid + ' Quick x7', fill=(255, 255, 0))
    punch.save(os.path.join(sheet_dir, '03-zwischenframes-quick-trio.png'))
    for cid in IDS:
        a = audit[cid]
        print(cid, 'bend', {k: (v['components'], v['largestShare']) for k, v in a['bend'].items()},
              'maxJump', a['maxCentroidJumpPx'])
    print('frames', len(FRAMES), FRAME_NAMES)

if __name__ == '__main__':
    main()
