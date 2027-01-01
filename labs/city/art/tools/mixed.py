"""Ảnh góc phố có nhà của cả ba thời: mixed.py <bản đồ.json> <ra.png> [rộng] [mẫu] [--pick chỉ in chỗ chọn]
Bản đồ do flat.ts ghi từ `history`: nhà nào kiểu ấy theo năm xây. Nhà gạch thời hơi nước lấy từ engine/house.ts."""
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
from shots import *; import web
A_ = [a for a in sys.argv[1:] if not a.startswith('--')]
class Mixed(Town):
    def __init__(t, f): t.m = json.load(open(f)); t.era, t.out, t.rng, t.lamps, t.taken = 'modern', [], random.Random(5), [], []
t = Mixed(A_[0]); m = t.m; import view; o = dict(a[2:].split('=') for a in sys.argv if a.startswith('--') and '=' in a); L = view.best(m); q = next((x for x in L if x[1] == int(o['nut']) and x[2] == int(o['huong'])), L[0]) if 'nut' in o else L[0]; n = m['nodes'][[z['id'] for z in m['nodes']].index(q[1])]; print('nút', q[1], 'hướng', q[2], 'xa', q[3], 'chúc', q[4], {k: round(v, 2) for k, v in q[5].items()}, 'mặt đường', round(q[7], 2))
if '--pick' in sys.argv: sys.exit()
import town
def houses(jobs):  # mỗi nhà một thời; chung cư gạch lấy từ engine
    J = [(h, h['era'], *r[1:]) for h, *r in jobs]; out = OLD([j for j in J]); br = [(i, h) for i, (h, *_) in enumerate(J) if h['phase'] in (1, 2) and h['kind'] == 'flats']
    if br: W = web.houses([dict(name=str(i), lod=0, spec=dict(kind='flats', style='brick', w=h['w'], d=h['d'], floors=h['floors'], seed=h['seed'], addons=['gaslamp', 'wires'])) for i, h in br]); [out.__setitem__(i, W[str(i)]) for i, _ in br]
    return out
OLD = town.houses; town.houses = houses
p = np.array(n['at']); az, eye, at = math.radians(q[2]), tuple(q[9]), q[10]; t.city(tuple(p), 90, 40); u = np.array([math.cos(az), math.sin(az)]); v = np.array([-u[1], u[0]]); g = lambda a, b: tuple(p + u * a + v * b)
# xe ngựa, xe hơi, xe lướt trên cùng những con đường quanh ngã rẽ
L = sorted((l for l in m['lanes'] if l['len'] > 9), key=lambda l: LineString(l['path']).distance(Point(p))); V = [lambda: P.team('', 1), lambda: P.car('sedan'), lambda: P.pod('', 3), lambda: P.car('van'), lambda: P.team('hay', 2), lambda: P.pod('hospital', 1), lambda: P.car('taxi'), lambda: P.car('delivery')]; used = []
for l in L[:26]:
    if not V: break
    q = min(np.arange(4, l['len'] - 3, 1.5), key=lambda s: math.dist(lerp_on(l['path'], s)[0], p) + (0 if all(math.dist(lerp_on(l['path'], s)[0], o) > 9.5 for o in used) else 99), default=None)
    if q is None: continue
    (x, y), a = lerp_on(l['path'], q)
    if any(math.dist((x, y), o) < 9.5 for o in used): continue
    used.append((x, y)); t.add(V.pop(0)(), x, y, RD + .01, a + PI / 2)
for i, r in enumerate(('modern', 'future', 'modern', 'medieval')):  # người của mấy thế hệ
    t.era = r; t.rng.seed(40 + i); t.crowd(16, 34)
t.era = 'modern'; W = int(A_[2]) if len(A_) > 2 else 1600; S_ = int(A_[3]) if len(A_) > 3 else 48; mo = aim('modern', az, 50, sunny(t, at, az, 50, 50)); M1 = join(t.out); reset(); light(mo); to_bpy(M1); camera(eye, at, 38); shoot(A_[1], mo, W, round(W * .5625), S_); print(len(M1.t), 'tam giác')
