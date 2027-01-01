"""Chụp cả bộ mức C. hang.py <ra.png> <hang|mat|sau> <tên...>: đứng thành hàng, mặt từng người, hoặc nhìn chéo sau."""
import sys
from canh import *
out, kind, L = sys.argv[1], sys.argv[2], sys.argv[3:]; G = os.environ.get('GOI', f'{N}/muc-c'); I = json.load(open(f'{G}/people.json'))['looks']; n = len(L); gap = dict(hang=.72, mat=.40, sau=.72, tren=.72, lung=.72)[kind]; jobs = []
for i, k in enumerate(L):
    g = [p for p in os.environ.get('DO', '').split(',') if p and p.split('@')[0] == k]; dy = 0 if kind in ('hang', 'sau') else (1.56 if kind == 'mat' else 1.50) - json.load(open(f'{N}/tmp/c/{k}.json'))['face']['LEye'][1]; jobs.append(dict(who(k, 'C', os.environ.get('BAC', 'c'), os.environ.get('CLIP', 'idle'), float(os.environ.get('U', 0)) or .13 * i % 1, x=(i - (n - 1) / 2) * gap, yaw=dict(hang=10, mat=14, tren=float(os.environ.get('YAW', 22)), lung=150, sau=float(os.environ.get('YAW', 145)))[kind], wear=I[k]['mau'][1:], y=dy, props=[p.split('@')[1] for p in g]), dir=G))
W = gap * n + .1; hgt = dict(mat=.46, tren=.95, lung=.95).get(kind, 2.05); z = dict(mat=1.55, tren=1.28, lung=1.28).get(kind, .93); w = int(min(1800, 1000 * W / hgt)); h = round(w * hgt / W); d = 11; snap(out, jobs, (0, -d, z + .15), (0, 0, z), math.degrees(2 * math.atan(hgt / 2 / d)), w, h, sun=dict(dir=(.55, -.8, .8)), samples=6 if os.environ.get('NHANH') else 16)
