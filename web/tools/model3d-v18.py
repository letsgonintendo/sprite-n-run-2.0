#!/usr/bin/env python3
"""V18 3D-Modelle + Smash-Kamera-Winkel.

Kamera-Analyse Smash Bros: Die Kamera steht seitlich (2D-Ebene),
leicht erhoeht und schaut minimal von oben auf die Stage; die
Kaempfer sind echte 3D-Modelle, deren Koerper ca. 25-35 Grad zur
Kamera gedreht sind (3/4-Ansicht: Brust/ Gesicht zur Kamera,
Bewegung seitlich). Bei Kamera-Drehung wuerde man den Koerper aus
jeder Richtung sehen. Genau das bauen wir nach:
- Aus jedem Charakter ein komplettes 3D-Mesh: Silhouette als
  Volumen extrudiert (Tiefe aus Distanz-Transformation = runde
  Koerperform), Vorder-Textur = Modell, Rueck-Textur = Rueckansicht,
  Seitenwaende schattiert. OBJ-Export in assets/model3d-v18/.
- Rig/Skinning wie V18 (Skelett + Dual-Quaternion), Deformation
  wirkt auf das 3D-Mesh.
- Render im Spiel aus Smash-Winkel: Yaw 28 Grad (3/4 zur Kamera),
  Pitch 8 Grad von oben, orthografisch, Pixel-Art-Sampling.
- 360-Grad-Dreh-Test: Turntable-Kontaktbogen aller 16.
"""
from PIL import Image, ImageDraw
import importlib.util, json, math, os, struct, subprocess
import numpy as np
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('rigv18', os.path.join(ROOT, 'tools', 'rig-v18.py'))
r18 = importlib.util.module_from_spec(spec); spec.loader.exec_module(r18)
IDS, FRAME_W, FRAME_H, COLS = r18.IDS, r18.FRAME_W, r18.FRAME_H, r18.COLS
CAM_YAW = 28.0    # Grad: Koerper 3/4 zur Kamera (Smash)
CAM_PITCH = 8.0   # Grad: Kamera leicht von oben

class Model3D:
    def __init__(self, cid):
        self.cid = cid
        src = r18.clean_model(Image.open(os.path.join(
            ROOT, 'assets', 'sprites-v17-clean', cid + '.png')))
        self.model = r18.Model(src, cid)
        m = self.model
        # Rueck-Textur in gleicher Groesse
        back = r18.clean_model(r18.v17.audit_and_fix(Image.open(os.path.join(
            ROOT, 'assets', 'views-v17', cid + '-back.png')))[0])
        bb = back.getchannel('A').getbbox()
        self.back = back.crop(bb).resize((m.mw, m.mh), Image.NEAREST)
        # Volumen-Tiefe aus Distanz zur Silhouetten-Kante (rund)
        alpha = np.array(m.img)[:, :, 3] > 0
        dist = ndimage.distance_transform_edt(alpha)
        # Vertex-Tiefe an Grid-Punkten abtasten
        gx = np.clip(np.round(m.verts[:, 0] * m.mw).astype(int), 0, m.mw - 1)
        gy = np.clip(np.round(m.verts[:, 1] * m.mh).astype(int), 0, m.mh - 1)
        self.depth = np.clip(dist[gy, gx] * 0.95, 2.0, 24.0)
        self.alpha_v = alpha[gy, gx]
        # Dreiecke: Vorderflaeche, Rueckflaeche, Seitenwaende
        GX, GY = r18.GRID_X, r18.GRID_Y
        tris = []  # (vertex-indizes mit Seite, shade, uv-seite)
        def vid(x, y, back_side):
            return (y * GX + x) + (GX * GY if back_side else 0)
        for y in range(GY - 1):
            for x in range(GX - 1):
                cell = [y * GX + x, y * GX + x + 1, (y + 1) * GX + x, (y + 1) * GX + x + 1]
                if not any(self.alpha_v[c] for c in cell):
                    continue
                tris.append(([vid(x, y, 0), vid(x + 1, y, 0), vid(x, y + 1, 0)], 1.0, 0))
                tris.append(([vid(x + 1, y, 0), vid(x + 1, y + 1, 0), vid(x, y + 1, 0)], 1.0, 0))
                tris.append(([vid(x, y, 1), vid(x, y + 1, 1), vid(x + 1, y, 1)], 0.82, 1))
                tris.append(([vid(x + 1, y, 1), vid(x, y + 1, 1), vid(x + 1, y + 1, 1)], 0.82, 1))
                # Seitenwaende an Silhouetten-Kanten
                for (ax, ay, bx, by) in [(x, y, x + 1, y), (x + 1, y, x + 1, y + 1),
                                         (x + 1, y + 1, x, y + 1), (x, y + 1, x, y)]:
                    # Kante nur, wenn Nachbarzelle ausserhalb der Silhouette
                    nx, ny = bx + (by - ay), by - (bx - ax)
                    inside = (0 <= nx < GX and 0 <= ny < GY and self.alpha_v[ny * GX + nx])
                    if inside:
                        continue
                    tris.append(([vid(ax, ay, 0), vid(bx, by, 0), vid(ax, ay, 1)], 0.55, 0))
                    tris.append(([vid(bx, by, 0), vid(bx, by, 1), vid(ax, ay, 1)], 0.55, 0))
        self.tris = tris

    def vertices3d(self, p):
        """Deformierte 3D-Vertices (vorne+hinten) in Modell-px."""
        V, deformed = self.model.deform(p)
        # In Modell-Koordinaten (Ursprung Anker, y nach oben positiv fuer 3D)
        xy = deformed - np.array([r18.ANCHOR[0], r18.ANCHOR[1]])
        xy[:, 1] *= -1
        front = np.stack([xy[:, 0], xy[:, 1], self.depth], axis=1)
        back = np.stack([xy[:, 0], xy[:, 1], -self.depth], axis=1)
        return np.vstack([front, back]), V

    def render(self, poses, yaw=CAM_YAW, pitch=CAM_PITCH):
        m = self.model
        # Kombinierte Textur: vorne links, hinten rechts daneben
        tex = Image.new('RGBA', (m.mw * 2, m.mh), (0, 0, 0, 0))
        tex.alpha_composite(m.img, (0, 0))
        tex.alpha_composite(self.back.transpose(Image.FLIP_LEFT_RIGHT), (m.mw, 0))
        tex_arr = np.array(tex)
        yaw_r, pitch_r = math.radians(yaw), math.radians(pitch)
        Ry = np.array([[math.cos(yaw_r), 0, math.sin(yaw_r)],
                       [0, 1, 0],
                       [-math.sin(yaw_r), 0, math.cos(yaw_r)]])
        Rx = np.array([[1, 0, 0],
                       [0, math.cos(pitch_r), -math.sin(pitch_r)],
                       [0, math.sin(pitch_r), math.cos(pitch_r)]])
        R = Rx @ Ry
        tri_idx = np.array([t[0] for t in self.tris])
        shades = np.array([t[1] for t in self.tris])
        uv_side = np.array([t[2] for t in self.tris])
        # UVs aus Ruhelage-Grid
        gx = np.clip(self.model.verts[:, 0] * m.mw, 0, m.mw - 1)
        gy = np.clip(self.model.verts[:, 1] * m.mh, 0, m.mh - 1)
        uv_front = np.stack([gx, gy], axis=1)
        uv_back = np.stack([gx + m.mw, gy], axis=1)
        uv_all = np.vstack([uv_front, uv_back])
        tri_uv = uv_all[tri_idx].astype('<f4')
        payload = struct.pack('<6i', m.mw * 2, m.mh, FRAME_W, FRAME_H,
                              len(poses), len(self.tris)) + tex_arr.tobytes()
        for p in poses:
            verts, _ = self.vertices3d(p)
            cam = verts @ R.T
            # Orthografisch: x rechts, y oben -> Bildschirm
            screen = np.stack([cam[:, 0] + r18.ANCHOR[0],
                               r18.ANCHOR[1] - cam[:, 1],
                               cam[:, 2]], axis=1)
            tri_v = screen[tri_idx]
            tri_full = np.zeros((len(self.tris), 3, 4), dtype='<f4')
            tri_full[:, :, :3] = tri_v
            tri_full[:, :, 3] = shades[:, None]
            payload += tri_full.tobytes() + tri_uv.tobytes()
        exe = '/tmp/mesh3d'
        if not os.path.exists(exe):
            subprocess.run(['cc', '-O2', '-o', exe,
                            os.path.join(ROOT, 'tools', 'mesh3d.c'), '-lm'], check=True)
        raw = subprocess.run([exe], input=payload, capture_output=True, check=True).stdout
        arr = np.frombuffer(raw, dtype=np.uint8).reshape(
            len(poses), FRAME_H, FRAME_W, 4).copy()
        frames = []
        for i, p in enumerate(poses):
            out = arr[i]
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
                                     center=(r18.ANCHOR[0], r18.ANCHOR[1] - 10))
            frames.append(frame)
        return frames

    def export_obj(self, path):
        verts, _ = self.vertices3d(r18.pose())
        with open(path, 'w') as f:
            f.write(f'# Sprite n Run 3D-Modell {self.cid} (V18, Rig/Skinning in tools/rig-v18.py)\n')
            for v in verts:
                f.write(f'v {v[0]:.2f} {v[1]:.2f} {v[2]:.2f}\n')
            for idx, shade, side in self.tris:
                f.write('f ' + ' '.join(str(i + 1) for i in idx) + '\n')

def build_char(cid):
    m3 = Model3D(cid)
    out_dir = os.path.join(ROOT, 'assets', 'model3d-v18')
    os.makedirs(out_dir, exist_ok=True)
    m3.export_obj(os.path.join(out_dir, cid + '.obj'))
    # Spiel-Sheet aus Smash-Winkel rendern (alle Frames)
    main = [(n, p) for n, i, p in r18.FRAMES if n not in ('back', 'side')]
    frames = iter(m3.render([p for _, p in main]))
    rows = math.ceil(len(r18.FRAMES) / COLS)
    sheet = Image.new('RGBA', (COLS * FRAME_W, rows * FRAME_H), (0, 0, 0, 0))
    for fi, (name, i, p) in enumerate(r18.FRAMES):
        if name == 'back':
            fr = m3.render([r18.pose()], yaw=180)[0]
        elif name == 'side':
            fr = m3.render([r18.pose()], yaw=90)[0]
        else:
            fr = next(frames)
        sheet.alpha_composite(fr, ((fi % COLS) * FRAME_W, (fi // COLS) * FRAME_H))
    rig_dir = os.path.join(ROOT, 'assets', 'rig-v18')
    sheet.quantize(colors=255, method=Image.FASTOCTREE).save(
        os.path.join(rig_dir, cid + '.png'), optimize=True)
    # Turntable 360 Grad (8 Winkel, Idle)
    turn = [m3.render([r18.pose()], yaw=a)[0] for a in range(0, 360, 45)]
    return cid, {'triangles': len(m3.tris), 'vertices': int(len(m3.model.verts) * 2)}, turn, sheet

def main():
    from multiprocessing import Pool
    sheet_dir = '/home/hatch/workspace/your_files/star-battle/assets-v18'
    os.makedirs(sheet_dir, exist_ok=True)
    with Pool(4) as pool:
        results = pool.map(build_char, IDS)
    info = {cid: i for cid, i, _, _ in results}
    with open(os.path.join(ROOT, 'assets', 'model3d-v18', 'model3d.json'), 'w') as f:
        json.dump({'camera': {'yawDeg': CAM_YAW, 'pitchDeg': CAM_PITCH,
                              'note': 'Smash: seitliche Kamera, leicht von oben, Koerper 3/4 zur Kamera'},
                   'characters': info}, f, indent=1)
    # Dreh-Test Kontaktbogen 360 Grad aller 16
    turn_sheet = Image.new('RGB', (8 * 110, 16 * 130), (36, 38, 48))
    d = ImageDraw.Draw(turn_sheet)
    for ci, (cid, _, turn, _) in enumerate(results):
        for k, fr in enumerate(turn):
            small = fr.resize((110, 130), Image.NEAREST)
            turn_sheet.paste(small, (k * 110, ci * 130), small)
        d.text((4, ci * 130 + 4), cid + ' 360°', fill=(255, 255, 0))
    turn_sheet.save(os.path.join(sheet_dir, '04-dreh-test-360-alle-16.png'))
    for cid in IDS:
        print(cid, info[cid])

if __name__ == '__main__':
    main()
