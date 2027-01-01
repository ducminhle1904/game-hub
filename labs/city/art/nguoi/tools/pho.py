"""Một góc phố hiện đại, thay người theo mức: pho.py dung | chon | <ra.png> <kenney|B|C|vaiB|xa> [rộng] [cao] [mẫu]
`dung` dựng phố (đường, căn hộ của engine/house.ts, cây, xe) rồi lưu tmp/pho.npz; các lượt chụp dùng lại đúng khối đó, cùng nắng, cùng góc."""
import sys, os, random
sys.argv, ARG = sys.argv[:1], sys.argv[1:]
from canh import *
F = f'{N}/tmp/pho'
def dung():
    from shots import Town, clear, sunny, aim, front, cam, P, PI, math; import town, web; OLD = town.houses
    def houses(jobs):
        out = OLD(jobs); br = [(i, h) for i, (h, *_) in enumerate(jobs) if h['kind'] == 'flats']; W = web.houses([dict(name=str(i), lod=0, spec=dict(kind='flats', style='brick' if h['seed'] % 3 == 0 else 'modern', w=h['w'], d=h['d'], floors=h['floors'], seed=h['seed'], addons=['antenna'])) for i, h in br]); [out.__setitem__(i, W[str(i)]) for i, _ in br]; return out
    town.houses = houses; from stage import A; t = Town.__new__(Town); t.m = json.load(open(A / 'citygen/maps-r1/modern-1.json')); t.era, t.out, t.rng, t.lamps, t.taken = 'modern', [], random.Random(31), [], []; c = np.array(t.m['walkNodes'][t.m['plaza']]['at']); R = lambda h: sum(1 for q in t.m['buildings'] if q['kind'] in ('flats', 'shop') and math.dist(q['at'], h['at']) < 26)
    best = None
    for h in sorted(t.kind('flats'), key=lambda h: -R(h))[:6]:
        at = (*t.at(h, 0, -3.2), 1.25); az, eye = clear(t, at, front(h) + .5, 11, 12.5, .9, skip=(h['id'],), dd=(0, -1, 1, 2), side=5); s = sunny(t, at, az, 50, 50); d = abs(az - front(h) - .5)
        if best is None or d < best[0]: best = (d, h, at, az, eye, s)
    _, h, at, az, eye, s = best; print('nhà', h['id'], h['floors'], 'tầng', 'nắng lệch', s); t.city(tuple(at[:2]), 70, 26); mo = aim('modern', az, 50, s); M1 = join(t.out); np.savez(F + '.npz', v=M1.v, t=M1.t, c=M1.c, e=M1.e); json.dump(dict(h={k: h[k] for k in ('at', 'yaw', 'w', 'd')}, at=at, az=az, eye=eye, mo=mo), open(F + '.json', 'w'), default=float); print('phố', len(M1.t), 'tam giác')
# người: (x dọc mặt tiền, y ra đường, hướng nhìn so với mặt tiền, thân, động tác, pha, màu đổi)
C1 = dict(a=None, b=[0xc98a5e, 0x1b1412, 0xf0b040, 0x4a4f5c, 0x3a3036, 0xf1efe9, 0xb0553a], c=[0xf0c8a8, 0x8a4a28, 0x2f8f6f, 0x3f3a48, 0x2e2622, 0xf1efe9, 0xb0553a], d=[0x6a4028, 0x14100e, 0xe9e6de, 0x35507a, 0x5a3a28, 0x2f4a70, 0xb0553a])
CAST = [(-1.9, -1.7, 84, 'm', 'walk', .08, 'a'), (-.35, -3.0, 78, 'f', 'walk', .55, 'a'), (.75, -1.35, 70, 'm', 'talk', .35, 'c'), (1.7, -1.5, 6, 'f', 'talk', .2, 'b'), (-1.1, -3.9, -96, 'f', 'walk', .3, 'd'), (1.35, -3.2, 88, 'm', 'walk', .6, 'b')]
VAI = [(-1.9, -2.0, 74, 'f', 'carry', .08, 'b', ['tool-baby']), (.45, -2.75, 82, 'elder', 'walk', .3, 'a', ['tool-cane', 'tool-glasses']), (.95, -1.4, 66, 'm', 'talk', .35, 'c', []), (1.85, -1.55, 0, 'nurse', 'talk', .2, 'a', []), (-.62, -1.35, 70, 'm', 'hug', 0, 'd', []), (-.62 + .33 * .94, -1.35 - .33 * .342, -110, 'f', 'hug', .5, 'a', []), (-.85, -2.95, 84, 'child', 'walk', .3, 'a', [])]
BO_ = [(-1.95, -1.75, 84, 'nam4', 'walk', .08, 'a'), (-.45, -3.05, 78, 'nu3', 'walk', .55, 'a'), (.75, -1.35, 70, 'nam2', 'talk', .35, 'c'), (1.7, -1.5, 6, 'nu5', 'talk', .2, 'b'), (-1.15, -3.95, -96, 'yta', 'walk', .3, 'a'), (1.35, -3.2, 88, 'ba2', 'walk', .6, 'a'), (.62, -2.75, 86, 'trai1', 'walk', .3, 'a'), (2.35, -2.5, -80, 'canhsat', 'walk', .7, 'a')]
def nang(J, d, at):
    """hướng nắng để vỉa hè, mặt tiền sáng: bắn tia từ chỗ người đứng và từ tường tới mặt trời"""
    if 'nang' in J: return J['nang']
    from mathutils.bvhtree import BVHTree
    v, t = d['v'], d['t']; near = np.linalg.norm(v[t].mean(1)[:, :2] - at(.45, -2.5), axis=1) < 45; T = BVHTree.FromPolygons(v.tolist(), t[near].tolist()); a = J['h']['yaw']; n = math.atan2(-math.cos(a), math.sin(a)); best = None; P = [(*at(x, y), z) for x in (-2, -1, 0, 1, 2) for y in (-1.5, -2.6, -3.6) for z in (.4, 1.6)] + [(*at(x, -.5), z) for x in (-3, -1, 1, 3) for z in (1, 2)] * 2
    for g in range(-85, 86, 5):
        for e in (46, 52, 58):
            q = n + math.radians(g); s = (math.cos(q) * math.cos(math.radians(e)), math.sin(q) * math.cos(math.radians(e)), math.sin(math.radians(e))); c = np.mean([T.ray_cast(p, s, 60)[0] is None for p in P]) - abs(g - 40) * .0012 - (e - 46) * .002 - .1 * (g < 0)
            if best is None or c > best[0]: best = (c, s, g, e)
    print('nắng', best); J['nang'] = best[1]; json.dump(J, open(F + '.json', 'w'), default=float); return best[1]
def chup(out, lv, w=1500, h=844, s=24):
    J = json.load(open(F + '.json')); d = np.load(F + '.npz'); hs = J['h']; a = hs['yaw']; at = lambda x, y: (hs['at'][0] + x * math.cos(a) - y * math.sin(a), hs['at'][1] + x * math.sin(a) + y * math.cos(a)); reset(); mo = dict(J['mo'], dir=nang(J, d, at)); light(mo); p0 = at(.45, -2.5); q = np.array([*p0, 1.0]); e = np.array(J['eye']); e = q + (e - q) * [1, 1, .42]; T_ = d['t']; mid = d['v'][T_].mean(1); f = (q - e) / np.linalg.norm(q - e); r = mid - e; z = r @ f; off = np.linalg.norm(r - z[:, None] * f, axis=1); keep = (np.linalg.norm(mid[:, :2] - p0, axis=1) < 22) | ((z > 0) & (off < z * .36 + 4)); to_bpy(M(d['v'], T_[keep], d['c'][keep], d['e'][keep])); jobs = []
    if lv == 'kenney':
        from people import person; T = dict(m='character-male-a', f='character-female-b'); TOP = dict(a=(0x2f4a70, 0x6f8fb0), b=(0xf0b040, 0x4a4f5c), c=(0x2f8f6f, 0x3f3a48), d=(0xe9e6de, 0x35507a)); L = []
        for i, (x, y, r, k, clip, u, col) in enumerate(CAST): p = at(x, y); L.append(person('modern', '', 34, 50 + i, dict(walk='walk', talk='emote-yes', idle='idle')[clip], u, base=T[k], top=TOP[col][0] if k == 'm' or col != 'a' else 0xc4627a, low=TOP[col][1]).at(*p, .03, a + math.radians(r)))
        to_bpy(join(L))
    else:
        real = 'B' if lv == 'vaiB' else lv[0]; I = json.load(open(f'{N}/muc-c/people.json'))['looks']
        for n, (x, y, r, k, clip, u, col, *g) in enumerate(VAI if lv == 'vaiB' else BO_ if lv == 'Cbo' else CAST):
            p = at(x, y)
            if lv[0] == 'C':  # da đúng người mẫu, tóc trong danh sách hợp da, chỉ đổi màu áo quần
                k = dict(m='nam1', f='nu1').get(k, k); mc = list(I[k]['mau'][1:])
                if col in 'bcd' and not I[k].get('job'): mc[2:4] = C1[col][2:4]; mc[1] = I[k]['toc'][n % len(I[k]['toc'])]
                jobs.append(who(k, 'C', 'c', clip, u, x=p[0], z=-p[1], y=.03, yaw=math.degrees(a) + r, props=g[0] if g else [], wear=mc)); continue
            jobs.append(who(k, real, 'c', clip, u, x=p[0], z=-p[1], y=.03, yaw=math.degrees(a) + r, props=g[0] if g else [], wear=C1[col] or WEAR[k]))
        folk(jobs)
    camera(tuple(e), tuple(q), float(os.environ.get('FOV', 18.5))); shoot(out, mo, w, h, s); print('ảnh', out)
if ARG[0] == 'dung': dung()
else: chup(ARG[0], ARG[1], *map(int, ARG[2:]))
