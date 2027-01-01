"""Cả bộ ở một động tác, nhìn ngang và chéo. tuthe.py <ra.png> <động tác> <u> <yaw> <tên...>. Ngồi, nằm có ghế 0,48 m, giường để soi chỗ xuyên."""
import sys
from canh import *
out, clip, u, yaw, L = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), sys.argv[5:]; G = os.environ.get('GOI', f'{N}/muc-c'); I = json.load(open(f'{G}/people.json'))['looks']; n = len(L); gap = 1.0 if clip != 'lie' else 1.1; y = .48 if clip in ('sit', 'lie') else 0; bab = lambda k: ['tool-baby'] if clip == 'carry' and I[k]['fam'] == 'f' else []
jobs = [dict(who(k, 'C', os.environ.get('BAC', 'c'), clip, u, x=(i - (n - 1) / 2) * gap, y=y, yaw=yaw, wear=I[k]['mau'][1:], props=bab(k)), dir=G) for i, k in enumerate(L)]; W = gap * n; hgt = 2.2 if clip != 'lie' else 2.3; w = 1800; h = round(w * hgt / W); d = 11
def cube(x0, x1, y0, y1, z0, z1, c, a, cx): v = np.array([[x, y_, z] for x in (x0, x1) for y_ in (y0, y1) for z in (z0, z1)]); r = math.radians(a); v = np.c_[cx + v[:, 0] * math.cos(r) - v[:, 1] * math.sin(r), v[:, 0] * math.sin(r) + v[:, 1] * math.cos(r), v[:, 2]]; t = [[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]]; to_bpy(M(v, t, np.broadcast_to(lin(c), (12, 3, 3))))
import canh; f0 = canh.floor
def floor(r=30, c=0xb9b6ae):
    f0(r, c)
    for i in range(n):
        x = (i - (n - 1) / 2) * gap
        if clip == 'sit': cube(-.21, .21, -.2, .22, .43, .48, 0x8a6a48, yaw, x); [cube(a, a + .04, b, b + .04, 0, .43, 0x6b5138, yaw, x) for a in (-.21, .17) for b in (-.2, .18)]
        if clip == 'lie': cube(-.475, .475, -1.03, 1.02, .2, .48, 0xe4e0d6, yaw, x)
canh.floor = floor; eye = (0, -d, .93 + (4.2 if clip == 'lie' else .8)); snap(out, jobs, eye, (0, 0, .97 if clip != 'lie' else .5), math.degrees(2 * math.atan(hgt / 2 / d)), w, h, sun=dict(dir=(.55, -.8, .8)), samples=12)
