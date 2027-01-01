"""Đo áo có loang không sau khi đổi màu: rải điểm trên mặt áo, tính độ sáng L* (0 tới 100). loang.py <nhãn> <thư mục> <tên> <ảnh.png> [vùng]
Lệch chung = cả sợi, nếp, đường may. Lệch mảng = sau khi lấy trung bình quanh 4 cm, tức phần mắt thấy là loang. Lệch sắc = màu trôi khỏi màu đã chọn (ab)."""
import sys, json, subprocess, tempfile, numpy as np
from PIL import Image
sys.argv, A = sys.argv[:1], sys.argv[1:]
lab_, d_, who_, tex_ = A[:4]; Z = int(A[4]) if len(A) > 4 else 3; lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); a, b = tempfile.mktemp('.json'), tempfile.mktemp('.json')
json.dump([dict(name='x', dir=d_, who=who_, lod='c', clip='bind', wear=[None] * 7, tex='x')], open(a, 'w')); subprocess.run(['node', '/private/tmp/city/art/nguoi/tools/doc.mjs', a, b], check=True); o = json.load(open(b))[0]
P, U, T, z = np.array(o['p']).reshape(-1, 3), np.array(o['uv']).reshape(-1, 2), np.array(o['i']).reshape(-1, 3), np.array(o['z']); T = T[z[T[:, 0]] == Z]; ar = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1); r = np.random.default_rng(4); n = 9000; t = T[r.choice(len(T), n, p=ar / ar.sum())]; w = r.dirichlet([1, 1, 1], n); p = np.einsum('nk,nkd->nd', w, P[t]); u = np.einsum('nk,nkd->nd', w, U[t]); im = np.asarray(Image.open(tex_).convert('RGBA'), float) / 255; h, wd = im.shape[:2]; c = im[np.clip((u[:, 1] % 1.0001 * h).astype(int), 0, h - 1), np.clip((u[:, 0] % 1.0001 * wd).astype(int), 0, wd - 1)]; keep = c[:, 3] > .8; p, c = p[keep], lin(c[keep, :3]); out = []
def lab(x): m = x @ np.array([[.4124, .2126, .0193], [.3576, .7152, .1192], [.1805, .0722, .9505]]) / [.9505, 1, 1.089]; f = np.where(m > .008856, np.cbrt(np.maximum(m, 1e-9)), 7.787 * m + 16 / 116); return np.stack([116 * f[:, 1] - 16, 500 * (f[:, 0] - f[:, 1]), 200 * (f[:, 1] - f[:, 2])], 1)
from scipy.spatial import cKDTree
nb = cKDTree(p).query_ball_point(p[:2500], .04)
for ten, H in (('vàng', 0xe4b04a), ('trắng', 0xf1efe9), ('đỏ', 0xb8352e), ('xanh', 0x2f62b5)): L = lab(np.clip(c / .6 * lin(np.array([H >> 16, H >> 8 & 255, H & 255]) / 255), 0, 1)); m = np.array([L[q].mean(0) for q in nb]); hue = lab(np.clip((c @ [.2126, .7152, .0722])[:, None] / .6 * lin(np.array([H >> 16, H >> 8 & 255, H & 255]) / 255), 0, 1)); out.append(f'{ten} {L[:, 0].std():.1f} / {m[:, 0].std():.1f} / {np.linalg.norm(L[:, 1:] - hue[:, 1:], axis=1).mean():.1f}')
print(f'{lab_:12s}', ' | '.join(out))
