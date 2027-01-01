"""Vẽ cảnh low poly nhìn chéo từ trên xuống, giống camera các game trong repo.

Đơn vị là mét: x sang phải, z về phía người xem, h lên cao. Món nào cũng có độ sâu và được vẽ từ xa tới gần,
nên thêm theo thứ tự nào cũng che nhau đúng.

    v = Scene(440, 300, scale=24, mood='mist')
    v.tree(-3, -2); v.lane(0, 0, 10, 8, 2.4); v.put('knight', -2, 1); v.put('skeleton', 3, 1, flip=True)
    html = v.svg('Dũng sĩ cạnh gốc cây', over=label(300, 270, 'báo 1,2 giây'))
"""
import math
import random

import visual_kit as kit
from visual_kit import INK, n2

# mỗi kiểu trời: màu đất, đốm trên đất, hai dải màu lá (tối tới sáng), cỏ
MOODS = {
    'mist': ('#3d4b50', ('#46565a', '#35434a', '#415a55'), ('#34544f', '#416961', '#548275', '#6c9c8b', '#8ab5a2'),
             ('#2c4a49', '#375c58', '#47716a', '#5b897f', '#74a396'), '#5f7f78'),
    'dusk': ('#3c4a38', ('#47553c', '#344236', '#54573a'), ('#4b5a2c', '#647536', '#829044', '#a6ab57', '#c9c474'),
             ('#35492f', '#475f38', '#5d7843', '#789150', '#98ac62'), '#7f8f58'),
    'night': ('#2b2f3a', ('#333845', '#242833', '#30363f'), ('#26383c', '#30484b', '#3d5a5b', '#4e6e6d', '#638684'),
              ('#1f2e35', '#283b42', '#334a51', '#425d63', '#547177'), '#4c5f66'),
}
SHADOW = '#10181a'
_used = set()


def _pts(ps):
    return ' '.join(f'{n2(x)},{n2(y)}' for x, y in ps)


def poly(ps, fill, extra=''):
    return f'<polygon points="{_pts(ps)}" fill="{fill}" {extra}/>'


def _raw_blob(seed, cols, n=9):
    """Khối lá nhiều mặt bán kính 50, sáng từ trên bên trái."""
    r = random.Random(seed)
    ring = []
    for i in range(n):
        a, m = 2 * math.pi * i / n + r.uniform(-.14, .14), r.uniform(.86, 1.08)
        ring.append((math.cos(a) * 50 * m, math.sin(a) * 50 * m))
    o = ''
    for i in range(n):
        a, b = ring[i], ring[(i + 1) % n]
        lit = (-(a[0] + b[0]) / 200 - (a[1] + b[1]) / 2 / 50 * .85 + 1) / 2
        c = cols[max(0, min(len(cols) - 1, int(lit * len(cols) + r.uniform(-.35, .35))))]
        o += poly([(-6, -14), a, b], c, f'stroke="{c}" stroke-width="1"')
    return o


def blob(cx, cy, rx, ry, seed=1, mood='mist', dark=False):
    """Cụm lá. Hình dùng chung qua <use> nên rừng trăm cây vẫn nhẹ."""
    key = f'{mood}{"2" if dark else "1"}-{int(seed) % 8}'
    _used.add(key)
    return f'<use href="#{key}" transform="translate({n2(cx)} {n2(cy)}) scale({rx / 50:.3f} {ry / 50:.3f})"/>'


def _defs():
    o = ''
    for key in sorted(_used):
        name, i = key.split('-')
        o += f'<g id="{key}">{_raw_blob(int(i) * 11 + 5, MOODS[name[:-1]][2 if name[-1] == "1" else 3])}</g>'
    return o + ('<pattern id="warn" width="12" height="9" patternUnits="userSpaceOnUse"><rect width="12" height="9" fill="#5b3b3a" opacity=".55"/>'
                '<rect width="12" height="5" fill="#f4722b" opacity=".92"/></pattern>'
                '<radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#0b1213" stop-opacity="0"/>'
                '<stop offset="1" stop-color="#0b1213" stop-opacity=".7"/></radialGradient>')


kit.EXTRA_DEFS.append(_defs)


# ── nhân vật: 20 đơn vị = 1 m, chân ở (0, 0), mặt quay sang phải ─────────────

def shade(rx=14, ry=7):
    return f'<ellipse cx="2" cy="0" rx="{rx}" ry="{ry}" fill="{SHADOW}" opacity=".45"/>'


def halo(color):
    """Vòng dưới chân: đánh dấu người chơi."""
    return f'<ellipse cx="0" cy="0" rx="19" ry="11" fill="none" stroke="{color}" stroke-width="2.5"/>'


def person(shirt='#5aa7f5', hair='#3a2c2a', skin='#e9b892', ring=None):
    """Người thường, cho cảnh không phải hầm ngục."""
    return (shade() + (halo(ring) if ring else '') + f'<path d="M-9,0L-7,-21H7L9,0Z" fill="{shirt}"/><circle cx="0" cy="-29" r="9" fill="{skin}"/>'
            f'<path d="M-9.5,-29a9.5,9.5 0 0 1 19,0q-5,-5 -9.5,-4q-5,-1 -9.5,4Z" fill="{hair}"/>')


FIGURES = {
    'knight': shade() + halo('#5aa7f5') + '<path d="M-10,0L-8,-21H8L10,0Z" fill="#9fb0c4"/><path d="M-10,0L-8,-21H-2L-4,0Z" fill="#c9415c"/><circle cx="0" cy="-31" r="12" fill="#c3cfdd"/><path d="M-2,-33H11V-29H-2Z" fill="#2c3444"/><path d="M0,-43q-9,-3 -12,5" stroke="#8fa3ba" stroke-width="4" fill="none"/><path d="M9,-15L33,-25L31,-20L11,-11Z" fill="#eef3f8" stroke="#8fa3ba"/><path d="M8,-17L13,-8" stroke="#6b4b3a" stroke-width="3"/>',
    'mage': shade() + halo('#a583f2') + '<path d="M-11,0L-7,-22H7L11,0Z" fill="#4b46a8"/><circle cx="0" cy="-26" r="8" fill="#e9b892"/><ellipse cx="0" cy="-32" rx="18" ry="7" fill="#3d3a94"/><path d="M-10,-34L4,-58L10,-34Z" fill="#4b46a8"/><path d="M-10,-36L9.5,-36L10,-32L-10,-32Z" fill="#ee7a3b"/><path d="M14,-2V-34" stroke="#7a5b45" stroke-width="2.5"/><circle cx="14" cy="-36" r="4" fill="#8af0c8"/>',
    'healer': shade() + halo('#56cf9a') + '<path d="M-10,0L-7,-20H7L10,0Z" fill="#1fa79b"/><circle cx="0" cy="-28" r="11" fill="#f0c39e"/><path d="M-11,-28a11,11 0 0 1 22,0q-6,-6 -11,-5q-6,0 -11,5Z" fill="#d98b3e"/><ellipse cx="0" cy="-44" rx="10" ry="4" fill="none" stroke="#ffdf7e" stroke-width="2.5"/>',
    'archer': shade() + halo('#f0a53c') + '<path d="M-10,0L-7,-20H7L10,0Z" fill="#1d7d4c"/><circle cx="1" cy="-28" r="9" fill="#e9b892"/><path d="M-12,-20Q-14,-42 2,-42Q12,-40 11,-30Q2,-36 -3,-20Z" fill="#26985d"/><path d="M14,-32Q24,-18 14,-4M14,-32V-4" stroke="#d9c3a0" stroke-width="2" fill="none"/>',
    'skeleton': shade(11, 6) + '<path d="M-5,-3V-14H5V-3" stroke="#d8d2c4" stroke-width="3.5" fill="none"/><path d="M-6,-9H6M-6,-13H6" stroke="#d8d2c4" stroke-width="2"/><circle cx="0" cy="-23" r="10" fill="#f1ede2"/><circle cx="2" cy="-23" r="2.4" fill="#2a2433"/><circle cx="7.5" cy="-23" r="1.8" fill="#2a2433"/><path d="M8,-10L20,-15" stroke="#9aa3ad" stroke-width="3"/>',
    'shooter': shade(11, 6) + '<path d="M-9,0L-6,-17H6L9,0Z" fill="#7d2138"/><circle cx="1" cy="-22" r="8" fill="#f1ede2"/><path d="M-11,-16Q-12,-34 1,-34Q11,-33 10,-25Q0,-29 -3,-16Z" fill="#9c2a45"/><path d="M6,-12H22M18,-18V-6" stroke="#6b4b3a" stroke-width="2.5"/>',
    'guard': shade(14, 7) + '<path d="M-8,-2V-18H8V-2Z" fill="#6c5a52"/><circle cx="0" cy="-27" r="10" fill="#f1ede2"/><path d="M-10,-29a10,10 0 0 1 20,0Z" fill="#7b7f88"/><path d="M-9,-36L-13,-43L-5,-38M9,-36L13,-43L5,-38" fill="#eadfc8"/><circle cx="12" cy="-13" r="11" fill="#8a6748" stroke="#b9bec6" stroke-width="2.5"/><circle cx="12" cy="-13" r="3" fill="#b9bec6"/>',
    'boar': shade(27, 10) + '<path d="M-20,-4V-12H-14V-2ZM-6,-3V-12H0V-1ZM8,-3V-12H14V-1Z" fill="#3e2f2a"/><path d="M-27,-15Q-28,-30 -8,-33Q12,-36 20,-26L32,-19Q36,-14 31,-11L18,-7Q0,-3 -20,-7Z" fill="#6d5346"/><path d="M-24,-28L-20,-36L-15,-31L-10,-40L-4,-33L2,-41L8,-33L14,-37L17,-28Q0,-34 -24,-28Z" fill="#3e2f2a"/><path d="M26,-11Q32,-14 34,-22Q28,-20 23,-14Z" fill="#fff5de"/><circle cx="21" cy="-21" r="2.2" fill="#ffb13d"/><path d="M12,-29L15,-37L19,-28Z" fill="#54403a"/>',
    'person': person(),
}


class Scene:
    """tilt: 1 là nhìn thẳng từ trên, 0,62 là nhìn chéo. ox, oy: điểm (0, 0) nằm ở đâu trên hình."""

    def __init__(self, w=440, h=300, scale=24, mood='mist', ox=None, oy=None, tilt=.62, seed=2):
        self.w, self.h, self.k, self.mood, self.tilt, self.seed = w, h, scale, mood, tilt, seed
        self.ox, self.oy = w / 2 if ox is None else ox, h * .55 if oy is None else oy
        self.items = []

    def at(self, x, z, h=0):
        """Mét sang điểm ảnh: dùng để đặt nhãn, mũi tên, chấm số."""
        return self.ox + x * self.k, self.oy + z * self.k * self.tilt - h * self.k * .85

    def add(self, depth, body):
        """Hình tự vẽ. depth lớn là gần người xem: đưa z của chân vật, hoặc -99 để nằm dưới mọi thứ."""
        self.items.append((depth, body))

    def disc(self, x, z, r, fill, extra=''):
        a, b = self.at(x, z)
        return f'<ellipse cx="{n2(a)}" cy="{n2(b)}" rx="{n2(r * self.k)}" ry="{n2(r * self.k * self.tilt)}" fill="{fill}" {extra}/>'

    def quad(self, x, z, angle, length, width):
        c, d = math.cos(math.radians(angle)), math.sin(math.radians(angle))
        return [self.at(x + c * l - d * s, z + d * l + c * s)
                for l, s in ((0, -width / 2), (length, -width / 2), (length, width / 2), (0, width / 2))]

    # vùng báo trên sàn
    def ring(self, x, z, r, depth=-50):
        """Vùng báo tròn."""
        self.add(depth, self.disc(x, z, r + .1, 'none', f'stroke="{INK}" stroke-width="5" opacity=".7"')
                 + self.disc(x, z, r, 'url(#warn)', 'stroke="#ffe9d6" stroke-width="2"')
                 + self.disc(x, z, r * .55, 'none', 'stroke="#ffb98a" stroke-width="2" opacity=".8"'))

    def lane(self, x, z, angle, length, width, depth=-50, cls=''):
        """Vùng báo dài, bắt đầu ở (x, z)."""
        q = self.quad(x, z, angle, length, width)
        self.add(depth, f'<g class="{cls}">' + poly(q, 'none', f'stroke="{INK}" stroke-width="6" stroke-linejoin="round" opacity=".7"')
                 + poly(q, 'url(#warn)', 'stroke="#ffe9d6" stroke-width="2"') + '</g>')

    # đồ vật
    def tree_svg(self, x, z, h=6.5, r=1.9, seed=1):
        """Cây không kèm bóng, để làm chuyển động."""
        a, b = self.at(x, z)
        k, w, top = self.k, .42 * self.k, self.at(x, z, h * .6)[1]
        o = (poly([(a - w * 1.5, b + 2), (a - w, b - w), (a - w * .75, top), (a + w * .75, top), (a + w, b - w), (a + w * 1.5, b + 2)], '#5d4a42')
             + poly([(a + w * .1, b + 2), (a + w * .15, top), (a + w * .75, top), (a + w, b - w), (a + w * 1.5, b + 2)], '#453733'))
        for dx, up, sx, sy, i in ((.3, .58, 1, .72, 0), (-.35, .72, .85, .66, 1), (.05, .9, .72, .58, 2)):
            o += blob(a + r * k * dx, self.at(x, z, h * up)[1], r * k * sx, r * k * sy, seed + i, self.mood)
        return o

    def tree(self, x, z, h=6.5, r=1.9, seed=1):
        self.add(z, self.disc(x + .5, z + .15, r * .8, SHADOW, 'opacity=".45"') + self.tree_svg(x, z, h, r, seed))

    def bush(self, x, z, r=1, seed=3):
        a, b = self.at(x, z)
        k = self.k
        self.add(z, self.disc(x + .2, z + .1, r * 1.05, SHADOW, 'opacity=".4"')
                 + blob(a, b - r * k * .35, r * k, r * k * .62, seed, self.mood, True)
                 + blob(a + r * k * .45, b - r * k * .2, r * k * .6, r * k * .42, seed + 4, self.mood, True))

    def stump(self, x, z):
        a, b = self.at(x, z)
        w, up = .5 * self.k, .5 * self.k
        self.add(z, self.disc(x, z, .75, SHADOW, 'opacity=".4"')
                 + poly([(a - w * 1.3, b + 2), (a - w, b - up), (a + w, b - up), (a + w * 1.3, b + 2)], '#5d4a42')
                 + f'<ellipse cx="{n2(a)}" cy="{n2(b - up)}" rx="{n2(w)}" ry="{n2(w * .6)}" fill="#c9a983" stroke="#8d6f55"/>')

    def log(self, x, z, angle, length=7.5, seed=5, crown=True):
        """Thân cây nằm, đầu cắt ở gần (x, z)."""
        c, d, k = math.cos(math.radians(angle)), math.sin(math.radians(angle)), self.k
        p, q = self.at(x + c * .8, z + d * .8, .35), self.at(x + c * length, z + d * length, .3)
        dx, dy = q[0] - p[0], q[1] - p[1]
        n = math.hypot(dx, dy)
        nx, ny = -dy / n, dx / n
        if ny < 0:
            nx, ny = -nx, -ny
        w, w2 = .46 * k, .32 * k
        o = poly([(p[0] + nx * w * 1.5, p[1] + ny * w * 1.7), (q[0] + nx * w2 * 1.5, q[1] + ny * w2 * 2), q, p], SHADOW, 'opacity=".45"')
        o += poly([(p[0] - nx * w, p[1] - ny * w), (q[0] - nx * w2, q[1] - ny * w2), (q[0] + nx * w2, q[1] + ny * w2), (p[0] + nx * w, p[1] + ny * w)], '#6b554b')
        o += poly([p, q, (q[0] + nx * w2, q[1] + ny * w2), (p[0] + nx * w, p[1] + ny * w)], '#4a3b36')
        o += (f'<ellipse cx="{n2(p[0])}" cy="{n2(p[1])}" rx="{n2(w * .6)}" ry="{n2(w)}" fill="#c9a983" stroke="#8d6f55" '
              f'transform="rotate({n2(math.degrees(math.atan2(dy, dx)))} {n2(p[0])} {n2(p[1])})"/>')
        if crown:
            o += blob(q[0] - dx * .12, q[1] - dy * .12 - 4, 1.25 * k, .75 * k, seed, self.mood) + blob(q[0] + dx * .03, q[1] + dy * .03, 1.1 * k, .7 * k, seed + 1, self.mood)
        self.add(z + d * length / 2, o)

    def block(self, x, z, w, h, color='grey'):
        """Khối hộp, cho bản thử chưa có hình. color: grey, red, blue, orange."""
        top, front, side = {'grey': ('#d3d8dc', '#b2b9bf', '#8e969d'), 'red': ('#f0a08c', '#dc6b54', '#b04b38'),
                            'blue': ('#9cc8f8', '#5aa7f5', '#3579c4'), 'orange': ('#f8cd8b', '#f0a53c', '#c07c1c')}[color]
        a, b = self.at(x, z)
        w, h = w * self.k, h * self.k * .85
        sx, sy = w * .3, w * .25
        self.add(z, f'<ellipse cx="{n2(a + 4)}" cy="{n2(b)}" rx="{n2(w * .8)}" ry="{n2(w * .4)}" fill="#000" opacity=".18"/>'
                 + poly([(a - w / 2, b), (a - w / 2, b - h), (a + w / 2, b - h), (a + w / 2, b)], front)
                 + poly([(a + w / 2, b), (a + w / 2, b - h), (a + w / 2 + sx, b - h - sy), (a + w / 2 + sx, b - sy)], side)
                 + poly([(a - w / 2, b - h), (a - w / 2 + sx, b - h - sy), (a + w / 2 + sx, b - h - sy), (a + w / 2, b - h)], top))

    def put(self, figure, x, z, size=1, flip=False, cls='', depth=0):
        """Nhân vật theo tên trong FIGURES, hoặc SVG tự vẽ (20 đơn vị = 1 m). flip quay mặt sang trái. cls gắn chuyển động CSS."""
        a, b = self.at(x, z)
        k = self.k / 20 * size
        self.add(z + depth, f'<g transform="translate({n2(a)} {n2(b)}) scale({-k if flip else k:.3f} {k:.3f})">'
                            f'<g class="{cls}">{FIGURES.get(figure, figure)}</g></g>')

    # xuất hình
    def ground(self):
        base, spots, _, _, grass = MOODS[self.mood]
        r, w, h = random.Random(self.seed), self.w, self.h
        o = f'<rect width="{w}" height="{h}" fill="{base}"/>'
        for _ in range(int(w * h / 14000)):
            o += (f'<ellipse cx="{n2(r.uniform(0, w))}" cy="{n2(r.uniform(h * .15, h))}" rx="{n2(r.uniform(30, 90))}" '
                  f'ry="{n2(r.uniform(12, 34))}" fill="{r.choice(spots)}" opacity=".55"/>')
        tufts = ''.join(f'M{n2(r.uniform(0, w))},{n2(r.uniform(h * .3, h))}l1.5,-6l1.5,6l1,-8l2,8' for _ in range(int(w * h / 5000)))
        return o + f'<path d="{tufts}" fill="none" stroke="{grass}" stroke-width="1" opacity=".55"/>'

    def body(self, ground=None):
        return (self.ground() if ground is None else ground) + ''.join(s for _, s in sorted(self.items, key=lambda i: i[0]))

    def svg(self, title, over='', ground=None, vignette=False):
        """over: nhãn và mũi tên nằm trên cùng. ground: nền tự vẽ thay cho nền có sẵn."""
        v = f'<rect width="{self.w}" height="{self.h}" fill="url(#vig)"/>' if vignette else ''
        return kit.svg(self.w, self.h, self.body(ground) + v + over, title)
