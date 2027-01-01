"""Phim nháp nhanh, không cần Blender: vẽ từng khung bằng đa giác phẳng, nhìn thẳng song song. film(ra, [(tên, thân, [(R, p)...], đồ)], n, yaw, cao)
Đồ: danh sách hộp (x0, x1, y0, y1, z0, z1, màu) trong hệ của người (Z lên, mặt trước -Y)."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from dong import *
PAL = np.array([[250, 250, 250], [214, 160, 128], [70, 48, 36], [96, 132, 170], [70, 76, 92], [44, 38, 36], [235, 230, 220], [190, 90, 60]], float)
F_ = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 15)
def tris(B):
    if not hasattr(B, 'T'):
        src = FOLK.get(B.fam, f'cao/{B.fam}'); m = json.load(open(f'{TMP}/{src}.json')); raw = np.fromfile(f'{TMP}/{src}.bin', 'u1'); g = lambda k, d: np.frombuffer(raw[m['parts'][k][0]:m['parts'][k][0] + m['parts'][k][1] * 4].tobytes(), d); B.T, B.Zt = g('t', '<u4').reshape(-1, 3).astype(int), g('z', '<u4').astype(int)
    return B.T, B.Zt
def boxes(L):
    v, t, c = [], [], []
    for x0, x1, y0, y1, z0, z1, k in L:
        o = len(v); v += [[x, y, z] for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]; t += [[o + a for a in q] for q in ((0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3))]; c += [[k >> 16 & 255, k >> 8 & 255, k & 255]] * 12
    return np.array(v, float).reshape(-1, 3), np.array(t, int).reshape(-1, 3), np.array(c, float).reshape(-1, 3)
def film(out, rows, n=8, yaw=35, tall=2.05, H=300, wide=1.25, low=-.1, pitch=8):
    W = int(H * wide / tall); im = Image.new('RGB', (W * n, (H + 20) * len(rows)), (222, 220, 214)); d = ImageDraw.Draw(im); C = rot(X, pitch * D) @ rot(Z, yaw * D); L = nrm(np.array([.35, -.6, .75]))
    for r, row in enumerate(rows):
        name, B, fr, *ex = row; bx = ex[0] if ex else []; o = ex[1] if len(ex) > 1 else {}; y0 = r * (H + 20); lo = o.get('low', low); T, Zt = tris(B); d.text((6, y0 + 2), name, (20, 20, 20), F_); s = H / tall
        for i in range(n):
            f = fr[int(i * len(fr) / n)] if not o.get('ends') else fr[round(i * (len(fr) - 1) / (n - 1))]; V = [B.skin(*f, np.arange(len(B.v)))]; t = [T]; c = [PAL[Zt]]
            if bx: v, q, k = boxes(bx); t.append(q + len(V[0])); V.append(v); c.append(k)
            V, t, c = np.concatenate(V), np.concatenate(t), np.concatenate(c); q = V @ C.T; N = np.cross(V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]]); N = nrm(N); sh = .55 + .5 * np.clip(N @ L, 0, 1) + .08 * N[:, 2]; vis = (N @ C[1]) < .05; dep = q[t][:, :, 1].mean(1); cx, cy = W * (i + .5) + o.get('dx', 0) * s, y0 + 20 + H; P2 = np.stack([cx + q[:, 0] * s, cy - (q[:, 2] - lo) * s], 1); col = np.clip(c * sh[:, None], 0, 255).astype(int)
            g = [(cx - .6 * s, cy + lo * s + (o.get('floor', 0)) * -s), (cx + .6 * s, cy + lo * s - o.get('floor', 0) * s)]; d.line(g, (150, 146, 138), 1)
            for j in np.argsort(-dep):
                if vis[j]: d.polygon([tuple(P2[k]) for k in t[j]], fill=tuple(col[j]))
    im.save(out)
if __name__ == '__main__':
    import sys; FOLK.update(m='c/nam1', f='c/nu1', boy='c/trai1', girl='c/gai1', ong='c/ong1', ba='c/ba1'); rows = []
    for nm in sys.argv[2:]:
        nm, _, k = nm.partition('@'); B = Body('f' if nm[0] == 'f' else 'm'); R, r, h = source(nm); k_ = B.leg / h; a, b = [int(x) for x in k.split('-')] if k else (0, len(R) - 1); r = r - [r[0, 0], r[0, 1], 0]; fr = [(R[i], B.fk(R[i], r[i] * k_)) for i in range(a, b)]; rows.append((f'{nm} {len(R)} khung', B, fr))
    film(sys.argv[1], rows, 10, H=230)
