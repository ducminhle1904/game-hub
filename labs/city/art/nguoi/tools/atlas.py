"""Ảnh dán của mức C: một ảnh 1024 mỗi người (mặt, thân, thẻ tóc), màu chia cho trung bình vùng rồi nhân 0,6 để vẫn đổi được màu áo. atlas.py <tên...>"""
import sys, glob, os, numpy as np
from PIL import Image, ImageDraw
from nguoi import WHO, R, TMP, lin
from manh import islands
enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
os.makedirs('/private/tmp/city/art/nguoi/muc-c', exist_ok=True)
for name in sys.argv[1:]:
    c = WHO[name]; n = c['src']; d = np.load(f'{TMP}/luoi/{n}.npz'); I = islands(d); S = 512; A = np.zeros((2 * S, 2 * S, 4), 'u1'); wear = {}
    for m, p, ox, oy in ((1, 'head', 0, 0), (0, 'body', S, 0), (2, 'opacity', 0, S)):
        f = glob.glob(f'{R}/{n}/*{p}_color.tga')
        if not f: continue
        i = Image.open(f[0]).convert('RGBA' if m == 2 else 'RGB').resize((S, S), Image.LANCZOS); a = np.asarray(i, float) / 255; L = lin(a[..., :3])
        if m == 2: A[oy:oy + S, ox:ox + S, :3] = a[..., :3] * 255; A[oy:oy + S, ox:ox + S, 3] = a[..., 3] * 255; continue
        Z = Image.new('L', (S, S), 255); q = ImageDraw.Draw(Z)
        for isl in np.unique(I[d['mat'] == m]):
            s = I == isl; u = d['uv'][s]; x, y = (u[..., 0].min() + u[..., 0].max()) / 2, 1 - (u[..., 1].min() + u[..., 1].max()) / 2; w = np.ptp(u[..., 0]); z = 0 if m == 1 and w < .13 and .2 < x < .33 and y > .86 else next((zz for a_, x0, y0, x1, y1, zz in c['zones'] if a_ == m and x0 <= x <= x1 and y0 <= y <= y1), 1)
            for t in u: k = [(p0 % 1.0001 * S, (1 - p1 % 1.0001) * S) for p0, p1 in t]; q.polygon(k, fill=z, outline=z); q.line(k + k[:1], fill=z, width=5)
        Z = np.asarray(Z)
        for z in np.unique(Z):
            if z in (0, 255): continue
            s = Z == z; mean = np.median(L[s], 0) if z != 1 or m == 0 else np.median(L[200:260, 200:310].reshape(-1, 3), 0); mean = np.maximum(mean, .004); wear.setdefault(int(z), mean); L[s] = np.clip(L[s] / mean * .6, 0, 1)
        A[oy:oy + S, ox:ox + S, :3] = np.clip(enc(L), 0, 1) * 255 + .5; A[oy:oy + S, ox:ox + S, 3] = 255
    A[-16:, -16:] = 255  # ô trắng cho mặt không có ảnh (tấm sẫm sau môi)
    Image.fromarray(A).save(f'{TMP}/{name}.png'); Image.fromarray(A).save(f'/private/tmp/city/art/nguoi/muc-c/{name}.webp', quality=84, method=6)
    print(name, 'webp', os.path.getsize(f'/private/tmp/city/art/nguoi/muc-c/{name}.webp') // 1024, 'KB', {k: '#%02x%02x%02x' % tuple((np.clip(enc(v), 0, 1) * 255).astype(int)) for k, v in sorted(wear.items())})
