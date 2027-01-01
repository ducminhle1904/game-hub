"""Cặp nào khó phân biệt ở cách 6 m: chụp đầu từng thường dân đúng cỡ điểm ảnh trên màn cao 1080 (góc nhìn 40 độ), cùng áo xám, rồi so màu từng cặp quanh mắt. cap.py [ra.png]"""
import sys
from canh import *
from PIL import Image
out = sys.argv[1] if len(sys.argv) > 1 else f'{N}/tmp/cap.png'; I = json.load(open(f'{N}/muc-c/people.json'))['looks']; L = [k for k in I if not I[k].get('job')]; n = len(L); g = .44; px = 1080 / (2 * 6 * math.tan(math.radians(20))); jobs = []
for i, k in enumerate(L): w = list(I[k]['mau'][1:]); w[2] = w[5] = 0x8a8f96; w[3] = 0x4a5563; jobs.append(who(k, 'C', 'c', 'bind', 0, x=(i - (n - 1) / 2) * g, yaw=12, wear=w, y=1.5 - json.load(open(f'{N}/tmp/c/{k}.json'))['face']['LEye'][1]))
W = g * n; w, h = round(W * px), round(.5 * px); d = 40; snap(out, jobs, (0, -d, 1.5), (0, 0, 1.5), math.degrees(2 * math.atan(.25 / d)), w, h, sun=dict(dir=(.55, -.8, .8)), samples=24)
from numpy.linalg import norm
a = np.asarray(Image.open(out).convert('RGB'), float) / 255; a = lin_ = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); m = a @ np.array([[.4124, .2126, .0193], [.3576, .7152, .1192], [.1805, .0722, .9505]]) / [.9505, 1, 1.089]; f = np.where(m > .008856, np.cbrt(np.maximum(m, 1e-9)), 7.787 * m + 16 / 116); lab = np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)
s = round(.17 * px); C = [lab[h // 2 - s:h // 2 + s, round((i + .5) * g * px) - s:round((i + .5) * g * px) + s] for i in range(n)]; P = sorted((float(np.mean(norm(C[i] - C[j], axis=-1))), L[i], L[j]) for i in range(n) for j in range(i)); print('gần nhau nhất:', ', '.join('%s-%s %.1f' % (b, c, a) for a, b, c in P[:8])); print('giữa: %.1f' % P[len(P) // 2][0])
