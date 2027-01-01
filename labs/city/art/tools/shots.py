"""Chụp ảnh mẫu: shots.py <thời kỳ> <far|near|home> <ra.png> [rộng] [cao] [mẫu]"""
import sys, time; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
from town import *
from stage import reset, light, camera, shoot, to_bpy
import stage

# sắc trời từng thời: cùng cấu trúc, lệch nhẹ quanh mốc ngày của engine
SKY = dict(
    medieval=dict(top=0x5d9fd0, horizon=0xf3e3c0, ground=0x9a8f68, sun=0xffe9c6, power=3.0, hemi=1.35, exposure=1.06, fog=(130, 620)),
    modern=dict(top=0x4a94d6, horizon=0xd9ecf2, ground=0x8f9688, sun=0xfff3e0, power=3.2, hemi=1.15, exposure=1.03, fog=(150, 680)),
    future=dict(top=0x7fb4ee, horizon=0xf3e9f2, ground=0xa9c4b4, sun=0xfff4ea, power=2.8, hemi=1.2, exposure=0.97, fog=(130, 600)))


def aim(era, az, elev=46, side=58, **k):
    a = az + math.radians(side); e = math.radians(elev); return dict(MOODS['day'], **SKY[era], dir=(math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)), **k)


def cam(at, az, pitch, dist): p = math.radians(pitch); return (at[0] + dist * math.cos(az) * math.cos(p), at[1] + dist * math.sin(az) * math.cos(p), at[2] + dist * math.sin(p))


def clear(t, at, az, pitch, dist, da=1.3, skip=(), dd=(0, -3, 4, 8), side=9):
    """góc nhìn gần góc muốn nhất mà không nhà nào, cây nào chắn giữa máy và điểm nhìn"""
    S = [(shapely.prepared.prep(Polygon([t.at(h, x, y) for x, y in ((-h['w'] / 2, -1), (h['w'] / 2, -1), (h['w'] / 2, h['d']), (-h['w'] / 2, h['d']))]).buffer(1.7)), h['h'] + h['d'] * (.85 if t.era == 'medieval' else .4 if h['kind'] == 'home' else .12)) for h in t.m['buildings'] if h['id'] not in skip and math.dist(h['at'], at[:2]) < 70]; TR = [p['at'] for p in t.m['props'] if p['model'].startswith('tree')]; best = None
    for i in range(27):
        a = az + da * (i // 2 + i % 2) / 13 * (1 if i % 2 else -1)
        for d in dd:
            for p in (0, .08, .16):
                D = dist + d; e = cam(at, a, pitch + math.degrees(p), D); hit = 0
                for u, w in [(u, w) for w in (0, -side, side) for u in np.linspace(.12 if not w else .3, 1.06, 18)]:
                    q = [at[k] + (e[k] - at[k]) * u for k in range(3)]; k = w * (1 - u); q[0] -= math.sin(a) * k; q[1] += math.cos(a) * k; hit += sum(1 for g, z in S if q[2] < z and g.contains(Point(q[:2]))) * 5 + sum(1 for x in TR if q[2] < 5.5 and math.dist(x, q[:2]) < 2.2)
                c = hit * 10 + abs(a - az) * 3 + abs(d) * .12 + p * 6
                if best is None or c < best[0]: best = (c, a, e)
    print('máy quay: phạt', round(best[0], 1), 'lệch', round(best[1] - az, 2)); return best[1], best[2]


def sunny(t, at, az, elev, want, skip=()):
    """hướng nắng gần hướng muốn nhất mà điểm nhìn không nằm trong bóng nhà"""
    S = [(Polygon([t.at(h, x, y) for x, y in ((-h['w'] / 2, 0), (h['w'] / 2, 0), (h['w'] / 2, h['d']), (-h['w'] / 2, h['d']))]), h['h'] + (h['d'] * .5 if t.era == 'medieval' else 1)) for h in t.m['buildings'] if h['id'] not in skip and math.dist(h['at'], at[:2]) < 60]; best = None
    for s in (want, want + 20, want - 20, -want, want + 40, -want - 20, 20 - want, 90, -90, 120, -120, 0):
        a = az + math.radians(s); hit = 0
        for ox, oy in ((0, 0), (5, 0), (-5, 0), (0, 5), (0, -5)):
            hit += any(g.contains(Point(at[0] + ox + math.cos(a) * d, at[1] + oy + math.sin(a) * d)) and d * math.tan(math.radians(elev)) < z for g, z in S for d in range(2, 40, 2))
        if best is None or hit < best[0]: best = (hit, s)
    return best[1]


def front(h): return math.atan2(-math.cos(h['yaw']), math.sin(h['yaw']))


def far(t, era):
    c = t.m['walkNodes'][t.m['plaza']]['at']; h = t.kind('hall')[0]; az = front(h) + dict(medieval=.35, modern=-.5, future=.4)[era]; t.city(c, 130, 22); t.crowd(150, 95); t.traffic(dict(medieval=12, modern=40, future=30)[era], 130)
    at = (c[0] + math.cos(az) * 6, c[1] + math.sin(az) * 6, 2); return cam(at, az, 33, 150), at, 34, aim(era, az)


def near(t, era):
    m = t.m; c = np.array(m['walkNodes'][m['plaza']]['at']); hall = t.kind('hall')[0]; r = t.rng
    if era == 'modern':
        # ngã tư gần quảng trường nhất có đèn: vụ va chạm, xe cứu thương, cảnh sát, xe kéo
        n = min((n for n in m['nodes'] if len(n['edges']) > 3), key=lambda n: math.dist(n['at'], c)); p = np.array(n['at']); d = c - p; at = (*p, 1.0); az, eye = clear(t, at, math.atan2(-d[1], -d[0]) + .25, 24, 23, 3.1); t.city(tuple(p), 80, 34); u = np.array([math.cos(az), math.sin(az)]); v = np.array([-u[1], u[0]])
        g = lambda a, b_: tuple(p + u * a + v * b_)
        t.add(P.car('sedan'), *g(.6, -1.2), RD, az + 2.0); t.add(P.car('taxi'), *g(-2.6, 1.6), RD, az + .55); t.add(P.car('ambulance'), *g(2.4, 8.4), RD, az + PI + 1.15); t.add(P.car('police'), *g(-5.0, -5.4), RD, az + .3); t.add(P.model('car-kit/truck-flat').at(k=1.8), *g(-6.4, 5.6), RD, az + 1.0); t.man(*g(-3.9, 4.6), az + 1.4, 'worker', 40, 'interact-left', .5, RD)
        [t.add(P.cone(), *g(a, b_), RD) for a, b_ in ((3.6, -3.6), (4.4, -1.4), (4.6, .9), (-4.4, 4.6), (1.0, -5.4))]; q = g(3.4, 1.7); pp = person('modern', '', 34, 77, 'idle', .1); w = pp.v.copy(); pp.v = np.stack([w[:, 0], w[:, 2] - .85, -w[:, 1] + .3], 1); s = B(1); s.box(-.36, .36, -1.0, 1.0, .1, .22, 0xf08030, .04); t.add(join([pp, s.mesh()]), *q, RD, az + .9)
        for (a, b_), ro, cl, yy in (((3.0, 3.1), 'hospital', 'pick-up', .2), ((4.9, 2.6), 'hospital', 'interact-right', 1.9), ((1.9, -3.5), 'police', 'emote-no', .8), ((-.4, -4.0), '', 'emote-no', 1.6), ((-3.3, -3.6), 'police', 'idle', 2.2)): t.man(*g(a, b_), az + yy, ro, 33, cl, .5, RD)
        for i in range(11): a = -.9 + i * .19; t.man(*(p + 9.6 * np.array([math.cos(az + PI + a), math.sin(az + PI + a)])), az + PI + a - PI / 2, '', None, r.choice(['idle', 'emote-yes', 'idle', 'interact-left']))
        t.crowd(34, 34); t.traffic(9, 70, civ=False); return eye, at, 36, aim(era, az, 52, sunny(t, at, az, 52, 50))
    f = front(hall); az = f + (.5 if era == 'medieval' else .42); at = (*c, 3.0 if era == 'medieval' else 2.0); az, eye = clear(t, at, az, 19, 29); t.city(tuple(c), 80, 36)
    u = np.array([math.cos(az), math.sin(az)]); v = np.array([-u[1], u[0]])
    st = [q for q in m['props'] if q['model'] == 'stall']
    for q in st:  # người mua đứng trước sạp, người bán sau sạp
        a = q['yaw']; fx = np.array([math.sin(a), -math.cos(a)]); sx = np.array([math.cos(a), math.sin(a)]); o = np.array(q['at'])
        t.man(*(o - fx * .95), a, '', 45, 'idle'); [t.man(*(o + fx * r.uniform(1.4, 2.0) + sx * k), a + PI + r.uniform(-.3, .3), '', None, r.choice(['idle', 'interact-right', 'emote-yes'])) for k in (-.8, .5)]
    if era == 'medieval':
        t.add(P.team('', 1), *(c + u * 5.5 + v * 6.5), .02, az + 1.2); t.add(P.team('hospital', 2), *(c - u * 7 + v * 9), .02, az + 2.2)
    else: [t.add(P.drone(i), *(c + u * a + v * b_), z, i) for i, (a, b_, z) in enumerate(((2, 5, 5), (-6, -6, 7), (8, -5, 4.4)))]
    for i in range(7):  # nhóm đứng nói chuyện
        o = c + np.array([r.uniform(-13, 13), r.uniform(-13, 13)])
        if math.dist(o, c) < 4 or any(math.dist(o, q['at']) < 3 for q in st): continue
        k = r.choice([2, 3, 3]); [t.man(*(o + .85 * np.array([math.cos(a), math.sin(a)])), a - PI / 2, '', None, r.choice(['idle', 'emote-yes', 'interact-left', 'emote-no'])) for a in (i + j * 2 * PI / k for j in range(k))]
    t.crowd(60, 36); t.traffic(6, 70); return eye, at, 40, aim(era, az, 48, sunny(t, at, az, 48, 55))


def home(t, era):
    m = t.m; c = m['walkNodes'][m['plaza']]['at']; k = 'tavern' if era == 'medieval' else 'home'; f3 = lambda h: t.at(h, 3, -13); open_ = lambda h: sum(max(0, 20 - math.dist(f3(h), t.at(q, 0, q['d'] / 2))) * q['h'] / 6 for q in m['buildings'] if q is not h); score = lambda h: open_(h) + (abs(h['w'] - 11) * 6 + math.dist(h['at'], c) * .1 - len(h['spots']) * .4 if k == 'home' else 0); h = min(t.kind(k), key=score); t.high = 3
    x, y = t.at(h, 0, h['d'] / 2); at = (*t.at(h, 0, h['d'] * .42), .6); az, eye = clear(t, at, front(h) + .5, 52, 23, .5, (h['id'],), side=6); t.city((x, y), 60, 26, skip=(h['id'],)); Z = open_house(t, h); S = [m['spots'][i] for i in h['spots']]; r = t.rng; n = 0
    for s in S:
        if m['rooms'][s['room']]['floor']: continue
        q = t.at(h, s['at'][0], s['at'][1]); u = s['use']; go = dict(sleep=.5, cook=1, eat=.7, drink=.8, serve=1, wash=0, rest=.7, play=1).get(u, .5)
        if r.random() > go: continue
        role = 'chef' if u in ('cook', 'serve') and k == 'tavern' else ''; age = 8 if u == 'play' else None
        if s['pose'] == 'lie': lie(t, h, s['at'][0], s['at'][1] - .05, 0, Z + .42, 9 if m['items'][s['item']]['model'] == 'bed' else 36)
        elif s['pose'] == 'sit': t.man(*q, h['yaw'] + s['yaw'], role, age or r.choice([28, 35, 44, 66]), 'sit', .5, Z + .16)
        else: t.man(*q, h['yaw'] + s['yaw'], role, age or r.choice([28, 35, 44]), 'interact-right' if u in ('cook', 'serve') else 'idle', .5, Z)
    t.crowd(22, 26); t.traffic(4, 40); L = [(*t.at(h, u * h['w'], v * h['d']), 2.5) for u, v in ((-.25, .35), (.25, .35), (0, .8))]; return eye, at, 34, aim(era, front(h), 60, sunny(t, at, front(h), 60, -20, (h['id'],)), lamps=[(p, 0xffc98a if era != 'future' else 0xd8f4ff, 70 if era != 'future' else 25, .3) for p in L])


def build(era, what):
    T = time.time(); t = Town(era); r = dict(far=far, near=near, home=home)[what](t, era); m = join(t.out); return m, r, f'{len(m.t)} tam giác, nhà {sum(t.tri)} (giữa {int(np.median(t.tri))}), dựng {time.time() - T:.0f}s'


if __name__ == '__main__':
    # shots.py <thư mục ra> <rộng> <mẫu> thời-kiểu ... : dựng hình song song, vẽ lần lượt trong một Blender
    if sys.argv[1] == '--build':
        era, what = sys.argv[2].split('-'); m, r, s = build(era, what); Path(sys.argv[3]).write_bytes(pickle.dumps(((m.v, m.t, m.c, m.e), r, s), 4)); sys.exit()
    out, W, N, *L = sys.argv[1:]; W, N = int(W), int(N); Path(out).mkdir(parents=True, exist_ok=True); C = A / 'cache'; C.mkdir(exist_ok=True); ps = [(q, C / f'scene-{q}-{os.getpid()}', subprocess.Popen([sys.executable, '-I', __file__, '--build', q, str(C / f'scene-{q}-{os.getpid()}')])) for q in L]
    for q, f, p in ps:
        if p.wait(): print(q, 'HỎNG'); continue
        (v, tr, c, e), (eye, at, fov, mood), s = pickle.loads(f.read_bytes()); f.unlink(); T = time.time(); reset(); light(mood, mood.get('lamps', ())); to_bpy(M(v, tr, c, e)); camera(eye, at, fov); shoot(f'{out}/{q}.png', mood, W, round(W * .5625), N); print(f'{q}: {s}, nạp và vẽ {time.time() - T:.0f}s')
