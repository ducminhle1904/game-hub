"""Ghép thành phố từ bản đồ JSON của citygen thành hình rồi chụp.
town.py <thời kỳ> <far|near|home> <ra.png> [--w 1600] [--s 48] [--seed 1]
Mọi toạ độ nhà, cửa, đường, làn, chỗ đứng lấy từ bản đồ; chỗ người và xe đứng ở ảnh này đặt tay để minh hoạ, chưa phải từ mô phỏng."""
import argparse, json, math, random, sys, time
import hashlib, os, pickle, subprocess
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon, box as sbox
from shapely.ops import unary_union

PI = math.pi
from geom import B, K, hue
from stage import A, M, MOODS, join, lin
import bld, props as P
from people import person

PAL = dict(
    medieval=dict(land=0x9db552, land2=0x8aa648, yard=0xb3a568, core=0xc2a878, road=0xb39a78, walk=0xcdbb98, plaza=0xc7b592, kerb=0x9c8d76, water=0x3f9fb8, quay=0xa99e8c, park=0x86ad4c, ind=0xb0a07c, grave=0x86a058),
    modern=dict(land=0x8cb861, land2=0x7cab57, yard=0x96c06a, core=0xc6c4bb, road=0x59606e, walk=0xd9d5ca, plaza=0xe2d9c6, kerb=0xb7b3a8, water=0x3f9bd0, quay=0xc3bdae, park=0x7db658, ind=0xb4b2a8, grave=0x84ab63),
    future=dict(land=0x84cba6, land2=0x74bf9b, yard=0x93d6b2, core=0x93d6b2, road=0xb4bcd8, walk=0xf1f1f8, plaza=0xf3eefc, kerb=0xcfd4ea, water=0x35bdd0, quay=0xe6e8f4, park=0x72cb9b, ind=0xcfd2e2, grave=0x86cdb0))
RD = -.14  # lòng đường thấp hơn vỉa hè


def tri2(g):
    out = []
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type == 'Polygon' and p.area > 1e-3: out += [np.array(t.exterior.coords)[:3] for t in shapely.constrained_delaunay_triangles(p).geoms]
    return out


def slab(b, g, z, c, depth=0.0, side=None, jit=0):
    T = tri2(g)
    if not T: return
    for t in T:
        if np.cross(t[1] - t[0], t[2] - t[0]) < 0: t[:] = t[::-1]
    v = np.concatenate(T); b.put(np.c_[v, np.full(len(v), z)], np.arange(len(v)).reshape(-1, 3), c)
    if depth:
        for p in getattr(g, 'geoms', [g]):
            if p.geom_type != 'Polygon': continue
            for r in [p.exterior, *p.interiors]:
                q = np.array(r.coords); q = q[::-1] if (r.is_ccw != (r is p.exterior)) else q; n = len(q); w = np.concatenate([np.c_[q, np.full(n, z - depth)], np.c_[q, np.full(n, z)]]); b.put(w, [u for i in range(n - 1) for u in ((i, i + 1, n + i + 1), (i, n + i + 1, n + i))], side if side is not None else c)


def tiles(b, g, step, ang, z, c, rng, jit=.09, gap=.05, hexa=False, rough=0.0):
    """lát gạch hoặc đá: mỗi viên hai tới sáu tam giác phẳng, đậm nhạt khác nhau, chừa mạch"""
    if g.is_empty: return
    x0, y0, x1, y1 = g.bounds; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; R = math.hypot(x1 - x0, y1 - y0) / 2; n = int(R / step) + 1; ca, sa = math.cos(ang), math.sin(ang); G = shapely.prepared.prep(g); base = K(c); V, T, C = [], [], []; m = 6 if hexa else 4
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            u, v = (i + (j % 2) * .5) * step, j * step * (.87 if hexa else 1); u += rng.uniform(-rough, rough) * step; v += rng.uniform(-rough, rough) * step; X, Y = cx + u * ca - v * sa, cy + u * sa + v * ca
            r = step * (.578 if hexa else .7071) - gap; k = 1 + rng.uniform(-jit, jit); a0 = ang + PI / m * (1 if not hexa else 1) + rng.uniform(-rough, rough) * .5; zz = z + rng.uniform(0, .008); L = []
            for q in range(m): a = a0 + q * 2 * PI / m; rr = r * (1 + rng.uniform(-rough, rough) * .4); L.append((X + rr * math.cos(a), Y + rr * math.sin(a)))
            pg = Polygon(L)
            if G.contains(pg): s = len(V); V += [(*p, zz) for p in L]; new = [(s, s + q, s + q + 1) for q in range(1, m - 1)]
            elif G.intersects(pg):  # viên ở mép: cắt theo mép
                new = []
                for t in tri2(pg.intersection(g)): s = len(V); t = t[::-1] if np.cross(t[1] - t[0], t[2] - t[0]) < 0 else t; V += [(*p, zz) for p in t]; new.append((s, s + 1, s + 2))
            else: continue
            T += new; C += [[np.clip(base * k, 0, 1)] * 3] * len(new)
    if V: b.put(V, T, np.array(C))


def houses(jobs):
    """dựng nhà ở bốn tiến trình con (bpy không chịu được multiprocessing), giữ kết quả theo mã băm của code và đầu vào"""
    d = A / 'cache'; d.mkdir(exist_ok=True); code = b''.join((A / f'tools/{f}.py').read_bytes() for f in ('bld', 'geom')); K_ = [hashlib.sha1(code + json.dumps([{k: h[k] for k in ('kind', 'w', 'd', 'floors', 'seed')}, *r]).encode()).hexdigest()[:20] for h, *r in jobs]; miss = [(k, j) for k, j in {k: j for k, j in zip(K_, jobs)}.items() if not (d / k).exists()]
    if miss:
        ps = []
        for i in range(4):
            f = d / f'job{os.getpid()}-{i}.json'; f.write_text(json.dumps(miss[i::4])); ps.append((f, subprocess.Popen([sys.executable, '-I', str(A / 'tools/build.py'), str(f)])))
        for f, q in ps:
            if q.wait(): raise RuntimeError('dựng nhà hỏng')
            f.unlink()
    return [M(*pickle.loads((d / k).read_bytes())) for k in K_]


def ground(m, focus, R, near):
    era = m['era']; c = PAL[era]; b = B(9); rng = random.Random(4); far = 900
    E = m['edges']; buf = lambda w, sel=lambda e: True: unary_union([LineString(e['path']).buffer(w(e), quad_segs=6, join_style='round') for e in E if sel(e)])
    ex = [LineString(x['path'][:1] + [[p[0], p[1]] for p in x['path'][1:]] + [[x['path'][-1][0] + (x['path'][-1][0] - x['path'][-2][0]) * 8, x['path'][-1][1] + (x['path'][-1][1] - x['path'][-2][1]) * 8]]) for x in m['exits']]
    road = unary_union([buf(lambda e: e['road'] / 2), *[x.buffer(2.8) for x in ex]]); walk = unary_union([buf(lambda e: e['road'] / 2 + e['walk']), *[x.buffer(3.8) for x in ex]]); water = unary_union([Polygon(w).buffer(0) for w in m['water']]); br = buf(lambda e: e['road'] / 2 + e['walk'], lambda e: e['bridge']); wet = water.difference(br)
    if era == 'future' and water.geom_type == 'Polygon' and not water.interiors:  # vòng kênh ghi thành một đa giác tự nối
        pass
    world = sbox(-far, -far, far, far); land = world.difference(wet)
    slab(b, wet.buffer(.3), -1.5, c['water']); slab(b, wet.buffer(.5).difference(wet.buffer(-.7)), -1.47, hue(c['water'], 1.35)); base = land.difference(road); slab(b, base, 0, c['land'], 2.6, c['quay'])
    slab(b, road, RD, c['road']); inner = walk.difference(road).difference(wet); slab(b, inner, .012, c['walk'])
    kerb = road.buffer(.22).difference(road).intersection(walk).difference(wet); slab(b, kerb, .024, c['kerb'])
    # nước có sóng nhỏ
    X = np.random.default_rng(3)
    for w in getattr(wet, 'geoms', [wet]):
        x0, y0, x1, y1 = w.bounds; G = shapely.prepared.prep(w.buffer(-1.2))
        for _ in range(int(w.area / 26)):
            x, y = X.uniform(x0, x1), X.uniform(y0, y1)
            if G.contains(Point(x, y)) and math.dist((x, y), focus) < R * 1.8: l = X.uniform(.5, 1.5); b.poly([(x - l, y), (x, y - .09), (x + l, y), (x, y + .09)], -1.46, hue(c['water'], X.choice([1.5, 1.8, .85])))
    ang = {}
    for bl in m['blocks']:
        g = Polygon(bl['poly']).buffer(0).difference(walk).difference(water)
        if g.is_empty or bl['zone'] == 'water': continue
        z = bl['zone']; col = dict(plaza=c['plaza'], core=c['core'], mixed=c['yard'], homes=c['yard'] if era != 'medieval' else c['land2'], industry=c['ind'], park=c['park'], graveyard=c['grave'])[z]; slab(b, g, .006, hue(col, rng.uniform(.96, 1.04)))
        d = Point(focus).distance(g)
        if z in (('plaza', 'core') if era != 'future' else ('plaza',)) and d < R * .7:
            zone = g.intersection(Point(focus).buffer(R * .8)); a = math.atan2(bl['poly'][1][1] - bl['poly'][0][1], bl['poly'][1][0] - bl['poly'][0][0]); tiles(b, zone, 1.5 if era != 'medieval' else 1.0, a, .022, hue(col, 1.0 if z == 'plaza' else .97), rng, .07, .035, era != 'modern', .0 if era != 'medieval' else .12)
    near_ = Point(focus).buffer(near)
    if era == 'medieval': tiles(b, road.intersection(near_).buffer(-.15), .62, .3, RD + .012, c['road'], rng, .16, .03, True, .16); tiles(b, inner.intersection(near_), .7, 1.1, .03, c['walk'], rng, .12, .03, True, .12)
    else: tiles(b, inner.difference(kerb).intersection(near_), 1.15 if era == 'modern' else 1.5, .1, .03, c['walk'], rng, .05, .025, era == 'future')
    if era == 'modern':
        for e in E:
            L = LineString(e['path']); 
            if e['cls'] == 'alley': continue
            s = 7
            while s < L.length - 8: p, q = np.array(L.interpolate(s).coords[0]), np.array(L.interpolate(s + 1.6).coords[0]); u = (q - p) / 1.6; n = np.array([-u[1], u[0]]) * .09; b.poly([p - n, q - n, q + n, p + n], RD + .015, 0xf6f1e2); s += 3.6
        for w in m['walks']:
            if w['kind'] != 'cross': continue
            p, q = np.array(w['path'][0]), np.array(w['path'][-1]); L = math.dist(p, q); u = (q - p) / L; n = np.array([-u[1], u[0]]); t = 1.4
            while t < L - 1.2: k = p + u * t; b.poly([k - n * 1.3, k + u * .5 - n * 1.3, k + u * .5 + n * 1.3, k + n * 1.3], RD + .02, 0xf6f1e2); t += 1.0
    if era == 'future':
        for e in E:
            for s in (-1, 1):
                L = LineString(e['path']).parallel_offset(e['road'] / 2 - .35, 'left' if s > 0 else 'right'); L = max(getattr(L, 'geoms', [L]), key=lambda x: x.length)
                if L.length > 14: g = shapely.ops.substring(L, 5, L.length - 5).buffer(.07, cap_style='flat'); T = tri2(g); v = np.concatenate(T); b.put(np.c_[v, np.full(len(v), RD + .02)], [t if np.cross(v[t[1]] - v[t[0]], v[t[2]] - v[t[0]]) > 0 else t[::-1] for t in np.arange(len(v)).reshape(-1, 3)], P.LUX, .9)
    # lan can cầu
    for e in E:
        if not e['bridge']: continue
        for s in (-1, 1):
            L = LineString(e['path']).parallel_offset(e['road'] / 2 + e['walk'] - .15, 'left' if s > 0 else 'right'); L = L.intersection(water.buffer(1.5)); L = max(getattr(L, 'geoms', [L]), key=lambda x: x.length)
            if L.length < 2: continue
            p, q = np.array(L.coords[0]), np.array(L.coords[-1]); d = math.dist(p, q); f = b.on(math.atan2(q[1] - p[1], q[0] - p[0]), *p, 0); cc = dict(medieval=P.ST, modern=0x5f6b7d, future=P.SH)[era]
            f.box(0, d, -.12, .12, .82, 1.0, cc, .03); n = int(d / 1.5); [f.box(d * i / n - .1, d * i / n + .1, -.1, .1, 0, .85, cc, .02) for i in range(n + 1)]
            if era == 'medieval': f.box(0, d, -.1, .1, 0, .85, bld.ST2, .02)
            for i in range(1, 3): k = d * i / 3; f.box(k - .7, k + .7, -.35, .35, -2.5, -.05, cc, .08)
    # lối từ cửa ra vỉa hè, luống trước nhà
    for h in m['buildings']:
        d = m['doors'][h['doors'][0]]; p, q = np.array(d['at']), np.array(d['out']); L = math.dist(p, q)
        if L > 1.2: g = LineString([p, q]).buffer(.75, cap_style='flat').difference(road); slab(b, g, .034, c['walk'])
        if era != 'medieval' and h['kind'] == 'home':
            f = b.on(h['yaw'], *h['at'], 0); cc = [0x5f9e48, 0xffffff, 0xb8794a][h['seed'] % 3] if era == 'modern' else P.SH
            for x0, x1 in ((-h['w'] / 2 - .6, -h['w'] * .22), (h['w'] * .24, h['w'] / 2 + .6)):
                y = -(L - 2.0) if L > 3.4 else None
                if y is None: continue
                if era == 'modern' and h['seed'] % 3 == 0 or era == 'future': f.box(x0, x1, y - .22, y + .22, 0, .7 if era == 'modern' else .3, 0x5f9e48 if era == 'modern' else P.SH, .08)
                else: [f.box(x - .045, x + .045, y - .03, y + .03, 0, .85, cc, .01) for x in np.arange(x0, x1, .32)]; [f.box(x0, x1, y - .02, y + .02, zz, zz + .08, cc, 0) for zz in (.25, .6)]
    # ngoài rìa: đồi, ruộng, rừng
    H = m['half']; r2 = random.Random(8); hills = []
    for i in range(46):
        a = r2.uniform(0, 2 * PI); d = r2.uniform(H + 50, H + 330); x, y = d * math.cos(a), d * math.sin(a); s = r2.uniform(26, 70)
        if Point(x, y).distance(wet) < s * 1.1 or any(Point(x, y).distance(e) < s * 1.05 for e in ex): continue
        b.blob(x, y, -s * .12, s, hue(c['land2'], r2.uniform(.86, 1.02)), (1.3, 1, .2 + .16 * (d - H) / 330), .06, 2, grad=(.9, 1.06))
    for i in range(26):
        a = r2.uniform(0, 2 * PI); d = r2.uniform(H + 14, H + 70); x, y = d * math.cos(a), d * math.sin(a); w, h = r2.uniform(14, 26), r2.uniform(10, 18); f = b.on(r2.uniform(0, 3), x, y, 0)
        if Point(x, y).distance(wet) < 20 or any(Point(x, y).distance(e) < 20 for e in ex): continue
        col = r2.choice([0xd9b85a, 0xb8c85a, 0xa88a5a, 0xe0c878]) if era != 'future' else r2.choice([0xb6e8a0, 0xd9c4f0, 0x9fe0cf]); f.box(-w / 2, w / 2, -h / 2, h / 2, -.2, .05, hue(col, .85), 0); [f.box(-w / 2 + .3, w / 2 - .3, -h / 2 + k + .15, -h / 2 + k + .85, 0, .4, col, .1) for k in np.arange(.2, h - 1, 1.3)]
    return b.mesh(), dict(road=road, walk=walk, wet=wet, exits=ex)


def wall(m, G):
    b = B(5); w = m['wall']; n = len(w); road = unary_union([G['road'].buffer(1.4), G['wet'].buffer(.5)])
    for i in range(n):
        p, q = np.array(w[i]), np.array(w[(i + 1) % n]); L = LineString([p, q]).difference(road)
        for g in getattr(L, 'geoms', [L]):
            if g.is_empty or g.length < 1: continue
            s, t = np.array(g.coords[0]), np.array(g.coords[-1]); d = math.dist(s, t); f = b.on(math.atan2(t[1] - s[1], t[0] - s[0]), *s, 0); f.box(-.2, d + .2, -.7, .7, -.3, 5.0, bld.ST, .06); f.box(-.2, d + .2, -.85, .85, 4.6, 4.95, bld.ST2, .04); k = int(d / 1.5)
            [f.box(d * (j + .5) / k - .4, d * (j + .5) / k + .4, sgn * .62 - .16, sgn * .62 + .16, 4.9, 5.7, bld.ST, .05) for j in range(k) for sgn in (-1, 1)] if k else None
            [f.box(x - .4, x + .4, -.74, .74, z, z + .3, hue(bld.ST, b.r.uniform(.88, 1.1)), .02) for x, z in [(b.r.uniform(.5, d - .5), b.r.uniform(.2, 4)) for _ in range(int(d / 1.6))]] if d > 2 else None
        if i % 3 == 0 and Point(p).distance(road) > 2.5: b.lathe([(2.6, -.3), (2.3, 5.8), (2.7, 6.1), (2.7, 7.0)], 12, [bld.ST, bld.ST2, bld.ST], tuple(p)); b.lathe([(3.1, 7.0), (.1, 11)], 12, [0xb8503a, 0x456a9c, 0xd9a63a][i % 9 // 3], tuple(p))
    for nd in m['nodes']:  # cổng thành
        if not nd['gate']: continue
        x = next(x for x in m['exits'] if x['node'] == nd['id'])['path']; W = min(range(n), key=lambda i: LineString(x).distance(Point(w[i]))); L = LineString(x).intersection(Polygon(w).exterior); L = getattr(L, 'geoms', [L])[0] if not L.is_empty else Point(x[1]); a = math.atan2(x[1][1] - x[0][1], x[1][0] - x[0][0]) - PI / 2; f = b.on(a, L.x, L.y, 0)
        for s in (-1, 1): f.box(s * 4.9 - 1.5, s * 4.9 + 1.5, -1.8, 1.8, -.3, 8.2, bld.ST, .1); [f.box(s * 4.9 + u - .3, s * 4.9 + u + .3, v - .3, v + .3, 8.1, 8.9, bld.ST, .05) for u in (-1.2, 0, 1.2) for v in (-1.5, 1.5)]; f.box(s * 4.9 - .5, s * 4.9 + .5, -1.95, -1.8, 4.2, 7.2, [0xb8503a, 0x456a9c][s > 0], .03)
        f.box(-3.6, 3.6, -1.3, 1.3, 4.6, 7.0, bld.ST, .08); [f.box(u - .35, u + .35, v - .2, v + .2, 6.9, 7.7, bld.ST, .05) for u in np.arange(-3, 3.1, 1.2) for v in (-1.1, 1.1)]
    return b.mesh()


def lerp_on(path, s):
    L = LineString(path); p, q = L.interpolate(s), L.interpolate(min(L.length, s + .3)); p0 = L.interpolate(max(0, s - .3)); return (p.x, p.y), math.atan2(q.y - p0.y, q.x - p0.x)


class Town:
    def __init__(t, era, seed=1):
        t.m = json.load(open(A / f'citygen/maps/{era}-{seed}.json')); t.era, t.out, t.rng, t.lamps = era, [], random.Random(seed * 31), []; t.taken = []

    def add(t, mesh, *a, **k): t.out.append(mesh.at(*a, **k) if a or k else mesh)

    def city(t, focus, R=95, near=30, skip=(), lit=0):
        m, era = t.m, t.era; t.focus = focus; g, t.G = ground(m, focus, R, near); t.add(g)
        if m['wall']: t.add(wall(m, t.G))
        jobs = [(h, era, math.dist(h['at'], focus) < R * .62, lit) for h in m['buildings'] if h['id'] not in skip]
        ms = houses(jobs)
        t.tri = [len(x.t) for x in ms]; [t.add(x, h['at'][0], h['at'][1], 0, h['yaw']) for x, (h, *_) in zip(ms, jobs)]; C = {}
        for p in m['props']:
            s = int(abs(p['at'][0] * 7 + p['at'][1] * 13)) % 9; k = (p['model'], s)
            if k not in C: C[k] = P.PROP[p['model']](era, s)
            t.add(C[k], p['at'][0], p['at'][1], 0, p['yaw'], p['k'])
        r = random.Random(12); H = m['half']; bd = shapely.STRtree([Polygon([t.at(h, x, y) for x, y in ((-h['w'] / 2, 0), (h['w'] / 2, 0), (h['w'] / 2, h['d']), (-h['w'] / 2, h['d']))]).buffer(.3) for h in m['buildings']])
        gone = [Point(p['at']) for p in m['props']]
        for bl in m['blocks']:  # sân trong và khoảng trống giữa nhà: cây, bụi, thùng
            if bl['zone'] in ('water', 'plaza', 'graveyard') or math.dist(bl['poly'][0], focus) > R * 2: continue
            g = Polygon(bl['poly']).buffer(0).difference(t.G['walk']); x0, y0, x1, y1 = g.bounds
            for _ in range(int(g.area * (.05 if era == 'medieval' else .035 if era == 'modern' else .045))):
                x, y = r.uniform(x0, x1), r.uniform(y0, y1); q = Point(x, y)
                if not g.contains(q): continue
                D = min(bd.geometries[bd.nearest(q)].distance(q), g.exterior.distance(q) if g.geom_type == 'Polygon' else 9)
                if D < .7 or any(q.distance(o) < 3.1 for o in gone if abs(o.x - x) < 4 and abs(o.y - y) < 4): continue
                if any(LineString([m['doors'][m['buildings'][l]['doors'][0]]['at'], m['doors'][m['buildings'][l]['doors'][0]]['out']]).distance(q) < 1.6 for l in [m['lots'][i]['building'] for i in bl['lots']]): continue
                gone.append(q); n = 'tree' if D > 1.9 else 'bush'; s = r.randrange(9); k = (n, s)
                if n == 'bush' and era == 'medieval' and r.random() < .5: t.add(P.item('crate' if s % 2 else 'keg', 'medieval', s), x, y, 0, r.uniform(0, 6)); continue
                if k not in C: C[k] = P.PROP[n](era, s)
                t.add(C[k], x, y, 0, r.uniform(0, 6), r.uniform(.7, 1.15) if D < 3 else r.uniform(.9, 1.3))
        for i in range(900):
            a, d = r.uniform(0, 2 * PI), H - 6 + 260 * r.random() ** 1.6; x, y = d * math.cos(a), d * math.sin(a); q = Point(x, y); s = i % 7; k = ('tree', s)
            if math.sin(a * 5 + d * .03) + r.uniform(-.6, .6) < .1 or q.distance(t.G['wet']) < 4 or q.distance(t.G['walk']) < 5 or (m['wall'] and Polygon(m['wall']).buffer(4).contains(q)): continue
            if k not in C: C[k] = P.PROP['tree'](era, s)
            z = 0; t.add(C[k], x, y, z, r.uniform(0, 6), r.uniform(.9, 1.5))

    def man(t, x, y, yaw, role='', age=None, clip='walk', ph=None, z=.03, seed=None, **k):
        """yaw: hướng nhìn, 0 = nam (-y)"""
        i = len(t.out) if seed is None else seed; age = age if age is not None else t.rng.choice([8, 12, 22, 28, 33, 38, 45, 52, 66, 72]); t.add(person(t.era, role, age, i, clip, t.rng.random() if ph is None else ph, **k), x, y, z, yaw)

    def crowd(t, n, R, keep=1.1):
        """rải người lên lối đi thật của bản đồ"""
        W = [w for w in t.m['walks'] if w['kind'] in ('side', 'plaza', 'path') and Point(t.focus).distance(LineString(w['path'])) < R]; tot = [w['len'] / (6 + Point(t.focus).distance(LineString(w['path'])) * .14) for w in W]
        for _ in range(n):
            w = t.rng.choices(W, tot)[0]; (x, y), a = lerp_on(w['path'], t.rng.uniform(0, w['len'])); s = t.rng.choice([-1, 1]); o = t.rng.uniform(.1, .5) * s; x, y = x + math.sin(a) * o, y - math.cos(a) * o
            if any(math.dist((x, y), q) < keep for q in t.taken): continue
            t.taken.append((x, y)); yaw = a + PI / 2 if s > 0 else a - PI / 2; t.man(x, y, yaw, t.rng.choice([''] * 9 + ['worker', 'police', 'hospital', 'teacher']))

    def traffic(t, n, R, avoid=(), civ=True):
        L = [l for l in t.m['lanes'] if Point(t.focus).distance(LineString(l['path'])) < R and l['len'] > 9 and t.m['edges'][l['edge']]['cls'] != 'alley' and l['id'] not in avoid]; used = []
        for i in range(n * 3):
            if len(used) >= n or not L: break
            l = t.rng.choice(L); s = t.rng.uniform(4, l['len'] - 4); (x, y), a = lerp_on(l['path'], s)
            if any(math.dist((x, y), q) < 9 for q in used): continue
            used.append((x, y)); kind = t.rng.choice([''] * 7 + ['hospital', 'police', 'fire'] * civ); v = P.team(kind, i) if t.era == 'medieval' else P.vehicle(t.era, kind, i); t.add(v, x, y, RD + .01, a + PI / 2)

    def at(t, h, x, y):
        a = h['yaw']; return h['at'][0] + x * math.cos(a) - y * math.sin(a), h['at'][1] + x * math.sin(a) + y * math.cos(a)

    def kind(t, k): return [h for h in t.m['buildings'] if h['kind'] == k]


def open_house(t, h, floor=0, H=2.7, front=.95):
    """nhà mở mái: tường ngoài, vách, đồ đạc, chỗ đứng đúng theo bản đồ"""
    m, era = t.m, t.era; b = B(h['seed']); w, d = h['w'], h['d']; wallc = dict(medieval=0xf0dcb6, modern=0xf4ecdc, future=P.SH)[era]; inn = dict(medieval=0xe6cfa4, modern=0xf8f3e6, future=0xf4f3fb)[era]; cap = dict(medieval=bld.MT, modern=0x6d7683, future=0x35c8c0)[era]; T = .25
    FC = dict(medieval=dict(kitchen=0xb8ab98, _=0xb07c4e), modern=dict(kitchen=0xdfe4e2, ward=0xdfeeea, bed=0xc99a6c, _=0xc08a5a), future=dict(kitchen=0xdfe6f5, bed=0xe6def5, _=0xe9ecf6))[era]
    b.box(-w / 2 - .15, w / 2 + .15, -.15, d + .15, 0, .12, P.ST2 if era == 'medieval' else 0xb9bcc4, .04); R = [m['rooms'][i] for i in h['rooms'] if m['rooms'][i]['floor'] == floor]; Z = .13
    for r in R:
        x0, x1, y0, y1 = r['x'] - r['w'] / 2, r['x'] + r['w'] / 2, r['y'] - r['d'] / 2, r['y'] + r['d'] / 2; c = FC.get(r['kind'], FC['_'])
        if r['kind'] in ('kitchen', 'ward') or era == 'future':
            s = .6 if era != 'future' else 1.2; nx, ny = max(1, round(r['w'] / s)), max(1, round(r['d'] / s)); [b.box(x0 + r['w'] * i / nx + .012, x0 + r['w'] * (i + 1) / nx - .012, y0 + r['d'] * j / ny + .012, y0 + r['d'] * (j + 1) / ny - .012, .1, Z, hue(c, 1.04 if (i + j) % 2 else .92), 0, shade=None) for i in range(nx) for j in range(ny)]
        else:
            n = max(1, round(r['d'] / .28))
            for j in range(n):
                x = x0; ya, yb = y0 + r['d'] * j / n, y0 + r['d'] * (j + 1) / n
                while x < x1 - .02: l = min(x1 - x, b.r.uniform(1.2, 2.6)); b.box(x + .008, x + l - .008, ya + .008, yb - .008, .1, Z, hue(c, b.r.uniform(.86, 1.1)), 0, shade=None); x += l
        if r['kind'] in ('living', 'bed', 'hall') and r['w'] > 2.4: cc = b.r.choice([0xb8503a, 0x3f8fa0, 0xd79a35, 0x8a6be0] if era != 'future' else [0x9fe3e0, 0xcdbcf5, 0xffc9b8]); rx, ry = min(2.4, r['w'] * .6) / 2, min(1.6, r['d'] * .5) / 2; b.box(r['x'] - rx, r['x'] + rx, r['y'] - ry, r['y'] + ry, Z, Z + .02, cc, 0, shade=None); b.box(r['x'] - rx + .12, r['x'] + rx - .12, r['y'] - ry + .12, r['y'] + ry - .12, Z, Z + .025, hue(cc, 1.25), 0, shade=None)
    def wal(q, a, c, z0, z1, col): q.box(a, c, 0, T, z0, z1, col, .015); q.box(a - .01, c + .01, -.03, T + .03, z1, z1 + .09, cap, .015)
    S = sides(b, w, d); S = [S[0], (S[1][0].on(0, T), S[1][1] - 2 * T), S[2], (S[3][0].on(0, T), S[3][1] - 2 * T)]
    for i, (q, L) in enumerate(S):
        z1 = front if i in (0,) else H if i == 2 else (H if i == t.high else front); dx = m['doors'][h['doors'][0]]; gap = []
        if i == 0:
            p = np.array(dx['at']) - h['at']; x = p[0] * math.cos(h['yaw']) + p[1] * math.sin(h['yaw']) + w / 2; gap = [(x - .6, x + .6, 0, 9)]
        elif z1 == H: n = max(1, round(L / 3)); gap = [(L * (k + .5) / n - .6, L * (k + .5) / n + .6, 1.0, 2.15) for k in range(n)]
        x = 0
        for a, c, lo, hi in gap:
            wal(q, x, a, .1, z1, wallc)
            if lo > 0: q.box(a, c, 0, T, .1, lo, wallc, .01); q.box(a, c, 0, T, hi, z1, wallc, .01); q.box(a - .01, c + .01, -.03, T + .03, z1, z1 + .09, cap, .01); q.box(a - .08, c + .08, -.06, T + .05, lo - .08, lo, cap, .01); q.box(a, c, T * .4, T * .5, lo, hi, 0xa8dcf0, 0, .25); q.box((a + c) / 2 - .03, (a + c) / 2 + .03, .05, .2, lo, hi, cap, 0)
            else: [q.box(e_ - .08, e_ + .08, -.04, T + .04, .1, z1 + .1, cap, .02) for e_ in (a, c)]
            x = c
        wal(q, x, L, .1, z1, wallc)
    seen = set()
    for r in R:  # vách giữa các phòng, chừa cửa 1 m
        x0, x1, y0, y1 = r['x'] - r['w'] / 2, r['x'] + r['w'] / 2, r['y'] - r['d'] / 2, r['y'] + r['d'] / 2
        for ax, p, a, c in (('v', x1, y0, y1), ('h', y1, x0, x1)):
            edge = p > (w / 2 if ax == 'v' else d) - .5; k = (ax, round(p, 1), round(a, 1))
            if edge or k in seen or c - a < .5: continue
            seen.add(k); mid = a + (c - a) * (.28 if ax == 'h' else .22); hh = 1.25
            for u0, u1 in ((a, mid - .5), (mid + .5, c)):
                if u1 - u0 > .05: (b.box(p - .06, p + .06, u0, u1, .1, hh, inn, .01), b.box(p - .08, p + .08, u0, u1, hh, hh + .06, cap, .01)) if ax == 'v' else (b.box(u0, u1, p - .06, p + .06, .1, hh, inn, .01), b.box(u0, u1, p - .08, p + .08, hh, hh + .06, cap, .01))
    if era == 'medieval': [q.box(x - .1, x + .1, -.06, .3, .1, H + .1, bld.MT, .02) for q, L in (S[2], S[t.high]) for x in np.linspace(.1, L - .1, max(2, round(L / 2.4) + 1))]
    if era == 'future': [q.box(.1, L - .1, T, T + .03, H - .22, H - .14, P.LUX, 0, 1.2) for q, L in (S[2], S[t.high])]
    for i in h['items']:
        it = m['items'][i]
        if m['rooms'][it['room']]['floor'] == floor: b.model(P.item(it['model'], era, i), it['at'][0], it['at'][1], Z, it['yaw'])
    for r in R:  # chậu cây ở góc phòng còn trống
        for x, y in ((r['x'] - r['w'] / 2 + .45, r['y'] + r['d'] / 2 - .45), (r['x'] + r['w'] / 2 - .45, r['y'] - r['d'] / 2 + .5), (r['x'] - r['w'] / 2 + .45, r['y'] - r['d'] / 2 + .5)):
            if r['kind'] in ('living', 'dining', 'hall', 'bed') and all(math.dist((x, y), m['items'][i]['at'][:2]) > 1.05 for i in h['items'] if m['items'][i]['room'] == r['id']) and all(math.dist((x, y), m['spots'][i]['at'][:2]) > .8 for i in h['spots'] if m['spots'][i]['room'] == r['id']):
                if era == 'medieval': b.model(P.item('keg' if b.r.random() < .5 else 'crate', era, 2), x, y, Z, 0, .85)
                else: b.lathe([(.16, Z), (.22, Z + .36), (.18, Z + .36)], 10, 0xc9704a if era == 'modern' else P.SH, (x, y)); [b.blob(x + u, y + v, Z + k, .24, c, sub=1) for u, v, k, c in ((0, 0, .62, 0x5fa049), (.12, .06, .82, 0x78b352), (-.1, -.05, .85, 0x4b8f52))]
                break
    # tranh, đèn trên tường sau
    q, L = S[2]; [q.box(x - .3, x + .3, T - .02, T + .05, 1.35, 1.95, dict(medieval=0x8a5a35, modern=0xffffff, future=P.SH2)[era], .02) or q.box(x - .23, x + .23, T + .03, T + .07, 1.42, 1.88, c, 0) for x, c in ((.62, 0xf0b040), (L - .62, 0x3f8fa0))]
    t.add(b.mesh(), h['at'][0], h['at'][1], 0, h['yaw']); return Z


def sides(b, w, d): return bld.sides(b, w, d)


def lie(t, h, x, y, yaw, z, age=30, role='', seed=None):
    p = person(t.era, role, age, seed if seed is not None else len(t.out), 'idle', .1); v = p.v.copy(); p.v = np.stack([v[:, 0], v[:, 2] - .85 * (1 if age > 17 else .65), -v[:, 1] + .12], 1); X, Y = t.at(h, x, y); t.add(p, X, Y, z, h['yaw'] + yaw); q = B(1); c = t.rng.choice([0x3f8fa0, 0xe2703f, 0x5aa06a, 0x8a6be0, 0xf0b040]); q.box(-.44, .44, -1.05, .1, -.14, .36, c, .14); q.box(-.45, .45, .02, .2, -.12, .37, 0xffffff, .1); t.add(q.mesh(), X, Y, z, h['yaw'] + yaw)
