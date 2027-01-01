"""Khối cơ bản bằng numpy, màu đỉnh. Hệ của một mặt nhà: x dọc mặt, -y ra ngoài, z lên. `B.on(...)` dời hệ để vẽ các mặt khác."""
import math, random
import numpy as np
from stage import M, lin, join

_S = np.array([(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)], float)
_Q = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]


def _chamfer():
    """mẫu khối vát: đỉnh i,a = góc i đẩy vào theo hai trục khác a."""
    F, K = [], []
    ax = [2, 2, 1, 0, 1, 0]
    for q, a in zip(_Q, ax):
        F += [((q[0], a), (q[1], a), (q[2], a)), ((q[0], a), (q[2], a), (q[3], a))]; K += [0, 0]
    for i in range(8):
        for j in range(i + 1, 8):
            d = np.nonzero(_S[i] != _S[j])[0]
            if len(d) == 1:
                a, b = [k for k in range(3) if k != d[0]]
                n = np.zeros(3); n[a], n[b] = _S[i][a], _S[i][b]
                p = lambda i, a: _S[i] * [1 if k == a else .9 for k in range(3)]
                A, B_, C, D = (i, a), (i, b), (j, b), (j, a)
                if np.dot(np.cross(p(*B_) - p(*A), p(*C) - p(*A)), n) < 0:
                    B_, D = D, B_
                F += [(A, B_, C), (A, C, D)]; K += [1, 1]
        p = lambda a: _S[i] * [1 if k == a else .9 for k in range(3)]
        t = [(i, 0), (i, 1), (i, 2)]
        if np.dot(np.cross(p(1) - p(0), p(2) - p(0)), _S[i]) < 0:
            t = t[::-1]
        F.append(tuple(t)); K.append(1)
    return np.array([[i * 3 + a for i, a in f] for f in F]), np.array(K)


_CF, _CK = _chamfer()
LITE = False  # bật để đo bản không bo mép


def K(c):
    return lin(int(c)) if isinstance(c, (int, np.integer)) else np.asarray(c, float)


class B:
    def __init__(s, seed=0):
        s.v, s.t, s.c, s.e, s.n = [], [], [], [], 0
        s.r = random.Random(seed)
        s.x = (0.0, 0.0, 0.0, 0.0)  # yaw, ox, oy, oz

    def on(s, yaw=0, x=0, y=0, z=0):
        o = B.__new__(B); o.__dict__ = dict(s.__dict__); o._p = getattr(s, '_p', s)
        a, X, Y, Z = s.x; c, d = math.cos(a), math.sin(a)
        o.x = (a + yaw, X + x * c - y * d, Y + x * d + y * c, Z + z)
        return o

    def put(s, v, t, c, e=0.0, shade=None):
        """c: mã màu, bộ ba tuyến tính, hoặc mảng (m,3,3)."""
        p = getattr(s, '_p', s)
        v, t = np.asarray(v, float).reshape(-1, 3), np.asarray(t, int).reshape(-1, 3)
        k = lin(c) if isinstance(c, (int, np.integer)) else np.asarray(c, float)
        col = np.broadcast_to(k, (len(t), 3, 3)).copy() if k.ndim < 3 else k.copy()
        if shade:
            z = v[:, 2]; lo, sp = z.min(), max(float(np.ptp(z)), 1e-6)
            col *= (shade[0] + (shade[1] - shade[0]) * (z[t] - lo) / sp)[..., None]
        a, X, Y, Z = s.x; q, d = math.cos(a), math.sin(a)
        w = np.stack([v[:, 0] * q - v[:, 1] * d + X, v[:, 0] * d + v[:, 1] * q + Y, v[:, 2] + Z], 1)
        p.v.append(w); p.t.append(t + p.n); p.c.append(col); p.e.append(np.full(len(t), float(e))); p.n += len(v)
        return s

    def mesh(s):
        return M(np.concatenate(s.v), np.concatenate(s.t), np.concatenate(s.c), np.concatenate(s.e)) if s.v else M(np.zeros((0, 3)), np.zeros((0, 3), int), np.zeros((0, 3, 3)))

    def model(s, m, x=0, y=0, z=0, yaw=0, k=1):
        q = m.at(x, y, z, yaw, k); s.put(q.v, q.t, q.c); (getattr(s, '_p', s)).e[-1] = q.e.copy(); return s

    def box(s, x0, x1, y0, y1, z0, z1, c, b=0.05, e=0.0, shade=(0.88, 1.06), rot=None):
        h = np.array([x1 - x0, y1 - y0, z1 - z0], float) / 2; m = np.array([x0 + x1, y0 + y1, z0 + z1], float) / 2
        b = min(b, *(h * 0.45))
        k = lin(c) if isinstance(c, (int, np.integer)) else np.asarray(c, float)
        if b <= 0.004 or LITE:
            v = _S * h; t = np.array([u for q in _Q for u in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))]); col = np.broadcast_to(k, (12, 3, 3))
        else:
            v = np.stack([_S[i] * (h - b * (np.arange(3) != a)) for i in range(8) for a in range(3)]); t = _CF
            col = np.broadcast_to(k, (len(t), 3, 3)) * np.where(_CK, 1.1, 1.0)[:, None, None]
        if rot is not None:  # (trục, góc) quanh tâm
            ax, an = rot; q, d = math.cos(an), math.sin(an); i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[ax]
            v = v.copy(); p, r = v[:, i].copy(), v[:, j].copy(); v[:, i], v[:, j] = p * q - r * d, p * d + r * q
        return s.put(v + m, t, np.clip(col, 0, 1), e, shade)

    def beam(s, p, q, w, h, c, b=0.02, out=0.0):
        """thanh nối hai điểm trên mặt tường (x, z), nhô ra ngoài h."""
        L = math.dist(p, q); a = math.atan2(q[1] - p[1], q[0] - p[0]); mx, mz = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
        return s.box(mx - L / 2, mx + L / 2, -h - out, 0.02 - out, mz - w / 2, mz + w / 2, c, b, rot=('y', -a), shade=None)

    def poly(s, pts, z, c, e=0.0):
        pts = np.asarray(pts, float); n = len(pts); return s.put(np.c_[pts, np.full(n, z)], [(0, i, i + 1) for i in range(1, n - 1)], c, e)

    def loft(s, rings, c, e=0.0, top=True, bottom=False, shade=None):
        """rings: danh sách mảng (n,3), nối từng cặp; c: một màu hoặc danh sách màu mỗi khoang."""
        n = len(rings[0])
        for j in range(len(rings) - 1):
            a, b = np.asarray(rings[j], float), np.asarray(rings[j + 1], float); v = np.concatenate([a, b])
            t = [u for i in range(n) for u in ((i, (i + 1) % n, n + (i + 1) % n), (i, n + (i + 1) % n, n + i))]
            k = c[j] if isinstance(c, (list, tuple)) else c; g = e[j] if isinstance(e, (list, tuple)) else e
            s.put(v, t, k, g, shade)
        k = c[-1] if isinstance(c, (list, tuple)) else c
        if top:
            s.put(rings[-1], [(0, i, i + 1) for i in range(1, n - 1)], k, 0)
        if bottom:
            s.put(rings[0], [(0, i + 1, i) for i in range(1, n - 1)], c[0] if isinstance(c, (list, tuple)) else c, 0)
        return s

    def lathe(s, prof, n, c, at=(0, 0), e=0.0, top=True, shade=None, sx=1, sy=1):
        a = np.arange(n) * 2 * math.pi / n
        return s.loft([np.stack([at[0] + r * sx * np.cos(a), at[1] + r * sy * np.sin(a), np.full(n, z)], 1) for r, z in prof], c, e, top, shade=shade)

    def cyl(s, x, y, z0, z1, r, c, n=10, r1=None, e=0.0, top=True, shade=(0.88, 1.06)):
        return s.lathe([(r, z0), (r if r1 is None else r1, z1)], n, c, (x, y), e, top, shade)

    def blob(s, x, y, z, r, c, k=(1, 1, 1), jag=0.12, sub=1, e=0.0, grad=(0.62, 1.18)):
        v, t = ico(sub); v = v * (1 + np.array([s.r.uniform(-jag, jag) for _ in v]))[:, None]
        z01 = (v[:, 2] + 1) / 2; col = K(c)[None] * (grad[0] + (grad[1] - grad[0]) * z01)[:, None]
        w = v * r * np.asarray(k) + [x, y, z]
        return s.put(w, t, np.clip(col, 0, 1)[t], e)

    def roof(s, x0, x1, y0, y1, z, rise, c, over=0.45, thick=0.2, rows=6, seg=0.0, axis='x', ridge=None, jit=0.07, hollow=False):
        """mái hai dốc, nóc dọc theo `axis`; mỗi hàng ngói là một tấm chồng mép. seg > 0: chia hàng thành từng viên rộng seg."""
        if axis == 'y':
            q = s.on(math.pi / 2, (x0 + x1) / 2, (y0 + y1) / 2); W, D = (y1 - y0) / 2, (x1 - x0) / 2
            return q.roof(-W, W, -D, D, z, rise, c, over, thick, rows, seg, 'x', ridge, jit)
        h = (y1 - y0) / 2; ym = (y0 + y1) / 2; L = math.hypot(h, rise); u = np.array([h, rise]) / L; nrm = np.array([-u[1], u[0]]); ov = over / u[0] * 0.9; T = L + ov; base = lin(c) if isinstance(c, (int, np.integer)) else np.asarray(c)
        for sg in (-1, 1):
            for k in range(rows):
                a, b = k / rows * T - ov, min(T, (k + 1) / rows * T + 0.1) - ov; X0, X1 = x0 - over, x1 + over; ns = max(1, round((X1 - X0) / seg)) if seg else 1; sh = (k % 2) * 0.5 / ns if seg else 0
                xs = [0] + [min(1, max(0, (i + 0.5) / ns + sh - 0.25 / ns)) for i in range(ns)] + [1] if seg else [0, 1]
                for i in range(len(xs) - 1):
                    if xs[i + 1] - xs[i] < 1e-3: continue
                    xa, xb = X0 + (X1 - X0) * xs[i] + (0.012 if seg else 0), X0 + (X1 - X0) * xs[i + 1] - (0.012 if seg else 0)
                    lift = 0.07; P = []
                    for (q, off) in ((a, lift), (b, 0.0)):
                        for th in (0, thick): p = np.array([-h, 0]) + u * q + nrm * (off + th - thick * 0.2); P.append(p)
                    # P: [dưới-trong, dưới-ngoài, trên-trong, trên-ngoài]
                    v = []
                    for X in (xa, xb):
                        for p in P: v.append((X, ym + p[0] * (1 if sg < 0 else -1), z + p[1]))
                    f = [(0, 4, 5), (0, 5, 1), (1, 5, 7), (1, 7, 3), (0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 2, 6), (0, 6, 4), (2, 3, 7), (2, 7, 6)]
                    if sg > 0: f = [q[::-1] for q in f]
                    k_ = 1 + s.r.uniform(-jit, jit) + (0.05 if k % 2 else -0.02); s.put(v, f, np.clip(base * k_ * (0.93 + 0.12 * k / rows), 0, 1))
        rc = ridge if ridge is not None else c; s.box(x0 - over - 0.04, x1 + over + 0.04, ym - 0.17, ym + 0.17, z + rise + 0.05, z + rise + 0.32, rc, 0.07, shade=None)
        return s

    def gablewall(s, x0, x1, y0, y1, z, rise, c, axis='x', inset=0.0):
        """tường tam giác hai đầu hồi"""
        if axis == 'y':
            return s.on(math.pi / 2, (x0 + x1) / 2, (y0 + y1) / 2).gablewall(-(y1 - y0) / 2, (y1 - y0) / 2, -(x1 - x0) / 2, (x1 - x0) / 2, z, rise, c, 'x', inset)
        ym = (y0 + y1) / 2
        v = [(x0 + inset, y0, z), (x0 + inset, y1, z), (x0 + inset, ym, z + rise), (x1 - inset, y0, z), (x1 - inset, y1, z), (x1 - inset, ym, z + rise)]
        return s.put(v, [(0, 2, 1), (3, 4, 5), (0, 1, 4), (0, 4, 3), (1, 2, 5), (1, 5, 4), (2, 0, 3), (2, 3, 5)], c)


def ico(sub):
    p = (1 + 5 ** .5) / 2
    v = np.array([(-1, p, 0), (1, p, 0), (-1, -p, 0), (1, -p, 0), (0, -1, p), (0, 1, p), (0, -1, -p), (0, 1, -p), (p, 0, -1), (p, 0, 1), (-p, 0, -1), (-p, 0, 1)]) / math.hypot(1, p)
    t = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(sub):
        v = list(map(tuple, v)); m = {}; o = []
        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in m:
                q = (np.array(v[a]) + v[b]); m[k] = len(v); v.append(tuple(q / np.linalg.norm(q)))
            return m[k]
        for a, b, c in t:
            x, y, z = mid(a, b), mid(b, c), mid(c, a); o += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
        t = o; v = np.array(v)
    return np.array(v), np.array(t)


def hue(c, k):
    """đậm nhạt một mã màu"""
    return np.clip(K(c) * k, 0, 1)


def ring(w, d, z, n=24, p=4.0, x=0, y=0, a=0.0):
    """viền nhà bo tròn kiểu siêu elip: p = 2 là elip, lớn dần thành chữ nhật bo góc"""
    q = np.arange(n) * 2 * math.pi / n + math.pi / n; c, s = np.cos(q), np.sin(q)
    r = (np.abs(c) ** p + np.abs(s) ** p) ** (-1 / p); X, Y = c * r * w / 2, s * r * d / 2
    return np.stack([x + X * math.cos(a) - Y * math.sin(a), y + X * math.sin(a) + Y * math.cos(a), np.full(n, z)], 1)
