"""Khung trang, biểu đồ và wireframe màn hình. Python 3.9 trở lên, không cần cài thêm gì.

Mỗi hàm vẽ trả về một chuỗi SVG hoặc HTML. Ghép bằng fig() và grid(), đưa vào Page.section(), rồi gọi Page.save().
"""
import base64
import mimetypes
import os
import re
from html import escape

INK = '#241f33'      # viền trong hình vẽ
CREAM = '#fbf0d9'    # nền nhãn trong hình vẽ
LIGHT = '#fff3d6'    # mũi tên trên hình tối
EXTRA_DEFS = []      # hàm trả nội dung <defs>; scene.py tự ghi tên vào đây

KINDS = {'do': 'Đo thật', 'code': 'Lấy từ code', 'uoc': 'Ước lượng', 've': 'Phác thảo'}


def n2(v):
    """Số gọn cho toạ độ SVG."""
    return f'{v:.1f}'.rstrip('0').rstrip('.')


def num(v, decimals=0):
    """Số cho người đọc: 12.345,6."""
    return f'{v:,.{decimals}f}'.translate(str.maketrans(',.', '.,'))


# ── SVG cơ bản ───────────────────────────────────────────────────────────────

def svg(w, h, body, title, cls='scene'):
    """cls 'scene' cho hình có nền riêng, 'chart' cho biểu đồ ăn theo màu trang."""
    size = f' style="max-width:{w * 1.15:.0f}px;min-width:{min(w * .74, 720):.0f}px"' if cls == 'chart' else ''
    return (f'<svg class="{cls}"{size} viewBox="0 0 {n2(w)} {n2(h)}" role="img" '
            f'aria-label="{escape(title, quote=True)}">{body}</svg>')


def text(x, y, s, size=15, anchor='start', fill=INK, weight=700):
    return (f'<text x="{n2(x)}" y="{n2(y)}" font-size="{size}" text-anchor="{anchor}" '
            f'fill="{fill}" font-weight="{weight}">{s}</text>')


def plate(x, y, w, h, r=10, fill=CREAM):
    """Khung viền đậm."""
    return (f'<rect x="{n2(x)}" y="{n2(y)}" width="{n2(w)}" height="{n2(h)}" rx="{r}" fill="{fill}" '
            f'stroke="{INK}" stroke-width="3"/>')


def label(x, y, s, size=15, anchor='middle', w=None):
    """Chữ trên nền kem, y là giữa dòng. Đọc được trên mọi hình."""
    w = w or len(s) * size * .56 + 18
    x0 = {'middle': x - w / 2, 'start': x, 'end': x - w}[anchor]
    return (f'<rect x="{n2(x0)}" y="{n2(y - size * .5 - 6)}" width="{n2(w)}" height="{n2(size + 12)}" rx="7" '
            f'fill="{CREAM}" stroke="{INK}" stroke-width="2"/>'
            + text(x0 + w / 2, y + size * .36, s, size, 'middle'))


def callout(x, y, n, r=14):
    """Chấm đánh số trên hình; giải thích số bằng numbered()."""
    return (f'<circle cx="{n2(x)}" cy="{n2(y)}" r="{r}" fill="{CREAM}" stroke="{INK}" stroke-width="2.5"/>'
            + text(x, y + r * .42, n, round(r * 1.2), 'middle', weight=800))


def arrow(a, b, bend=0, width=2.5, dash='', dark=False):
    """Mũi tên cong từ a tới b. dark=True khi hình nền sáng, ví dụ wireframe màn hình."""
    mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - bend
    d = f' stroke-dasharray="{dash}"' if dash else ''
    return (f'<path d="M{n2(a[0])},{n2(a[1])}Q{n2(mx)},{n2(my)} {n2(b[0])},{n2(b[1])}" fill="none" '
            f'stroke="{INK if dark else LIGHT}" stroke-width="{width}"{d} marker-end="url(#{"ard" if dark else "ar"})"/>')


# ── wireframe màn hình: là hình vẽ nên màu cố định, không đổi theo sáng tối ──

UI = {'bg': '#ffffff', 'line': '#d5d9de', 'soft': '#eef1f4', 'mid': '#b9c0c8', 'text': '#2b3036', 'accent': '#257de0'}


def ui_screen(w, h, body, title, kind='browser'):
    """Khung máy. Vẽ nội dung trong ô (0, 0, w, h), khung tự bọc ngoài. kind: 'browser' hoặc 'phone'."""
    if kind == 'phone':
        W, H, ox, oy = w + 24, h + 48, 12, 24
        frame = (f'<rect x="1.5" y="1.5" width="{W - 3}" height="{H - 3}" rx="26" fill="{INK}"/>'
                 f'<rect x="{W / 2 - 28}" y="10" width="56" height="5" rx="2.5" fill="#6d6a7c"/>')
    else:
        W, H, ox, oy = w + 4, h + 34, 2, 32
        frame = (f'<rect x="1" y="1" width="{W - 2}" height="{H - 2}" rx="10" fill="{UI["soft"]}" '
                 f'stroke="{UI["mid"]}" stroke-width="2"/>'
                 + ''.join(f'<circle cx="{18 + i * 15}" cy="17" r="4.5" fill="{UI["mid"]}"/>' for i in range(3))
                 + f'<rect x="72" y="8" width="{W - 92}" height="18" rx="9" fill="#fff"/>')
    return svg(W, H, f'{frame}<svg x="{ox}" y="{oy}" width="{w}" height="{h}"><rect width="{w}" height="{h}" '
                     f'fill="{UI["bg"]}"/>{body}</svg>', title, 'scene flat-scene')


def ui_box(x, y, w, h, fill='#fff', r=8, line=True):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" '
            f'stroke="{UI["line"] if line else "none"}" stroke-width="1.5"/>')


def ui_text(x, y, s, size=13, weight=500, anchor='start', fill=None):
    return text(x, y, s, size, anchor, fill or UI['text'], weight)


def ui_lines(x, y, w, rows=3, gap=12):
    """Vạch xám thay cho đoạn chữ không ai cần đọc."""
    return ''.join(f'<rect x="{x}" y="{y + i * gap}" width="{n2(w * (1, .92, .97, .6)[i % 4])}" height="6" rx="3" '
                   f'fill="{UI["line"]}"/>' for i in range(rows))


def ui_button(x, y, w, s, primary=True, h=32):
    fill, ink = (UI['accent'], '#fff') if primary else ('#fff', UI['text'])
    return ui_box(x, y, w, h, fill, 7, not primary) + ui_text(x + w / 2, y + h / 2 + 4.5, s, 13, 700, 'middle', ink)


def ui_image(x, y, w, h):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="{UI["soft"]}"/>'
            f'<path d="M{n2(x + w * .2)},{n2(y + h * .75)}L{n2(x + w * .42)},{n2(y + h * .42)}L{n2(x + w * .58)},{n2(y + h * .62)}'
            f'L{n2(x + w * .68)},{n2(y + h * .5)}L{n2(x + w * .82)},{n2(y + h * .75)}Z" fill="{UI["mid"]}"/>'
            f'<circle cx="{n2(x + w * .68)}" cy="{n2(y + h * .3)}" r="{n2(min(w, h) * .07)}" fill="{UI["mid"]}"/>')


# ── biểu đồ: một thứ cần nhìn tô màu, còn lại để xám ─────────────────────────

def _t(x, y, s, anchor='start', cls='ct', size=13):
    return f'<text x="{n2(x)}" y="{n2(y)}" text-anchor="{anchor}" class="{cls}" font-size="{size}">{s}</text>'


def _tip(s):
    return f'<title>{escape(s)}</title>'


def hbars(rows, unit='', maximum=None, title='', label_w=150, w=460, decimals=0, row_h=30):
    """Cột ngang. rows: (tên, số, tô màu hay không)."""
    top = maximum or max(v for _, v, _ in rows) or 1
    o = ''
    for i, (name, v, hi) in enumerate(rows):
        y, bh = i * row_h + 6, row_h - 14
        length = max(1, (w - label_w - 74) * v / top)
        s = num(v, decimals) + unit
        r = min(4, length / 2)
        tip = _tip(name + ': ' + s)
        o += _t(label_w - 10, y + bh - 3, name, 'end', 'ct b' if hi else 'ct')
        o += (f'<path class="{"hl" if hi else "mu"} mk" d="M{label_w},{y}H{n2(label_w + length - r)}'
              f'q{n2(r)},0 {n2(r)},{n2(r)}V{n2(y + bh - r)}q0,{n2(r)} -{n2(r)},{n2(r)}H{label_w}Z">{tip}</path>')
        o += _t(label_w + length + 7, y + bh - 3, s, 'start', 'ct b' if hi else 'cs')
    h = len(rows) * row_h + 6
    return svg(w, h, f'<path class="ax" d="M{label_w},0V{h}"/>{o}', title, 'chart')


def _grid_y(x0, x1, Y, low, high, unit=''):
    o = ''
    for k in range(5):
        g = low + (high - low) * k / 4
        whole = (high - low) >= 8 and (high - low) % 4 == 0
        o += f'<path class="gr" d="M{x0},{n2(Y(g))}H{x1}"/>' + _t(x0 - 8, Y(g) + 4, num(g, 0 if whole else 1) + unit, 'end', 'cs', 12)
    return o


def columns(groups, series, unit='', maximum=100, zone=None, title='', w=460, h=230, decimals=0):
    """Cột đứng theo nhóm. series: một hoặc hai (tên, các số, tô màu). zone: (thấp, cao) tô vùng mục tiêu, ghi tên ở legend(('zone', ...)).
    maximum nên chia hết cho 4 để trục ra số tròn."""
    x0, y0, ph = 46, h - 34, h - 62
    Y = lambda v: y0 - ph * v / maximum
    step = (w - x0 - 8) / len(groups)
    bw, gap = min(30, (step - 18) / len(series)), 5 if len(series) > 1 else 0
    o = _grid_y(x0, w - 6, Y, 0, maximum, unit)
    if zone:
        a, b = zone
        o += f'<rect class="zone" x="{x0}" y="{n2(Y(min(b, maximum)))}" width="{w - 6 - x0}" height="{n2(Y(a) - Y(min(b, maximum)))}"/>'
    for i, g in enumerate(groups):
        cx = x0 + step * (i + .5)
        for j, (name, vals, hi) in enumerate(series):
            x, y = cx + (j - len(series) / 2) * (bw + gap) + gap / 2, Y(vals[i])
            s = num(vals[i], decimals) + unit
            r = min(4, max(0, y0 - y))
            tip = _tip(f'{name}, {g}: {s}')
            o += (f'<path class="{"hl" if hi else "mu"} mk" d="M{n2(x)},{y0}V{n2(y + r)}q0,-{n2(r)} {n2(r)},-{n2(r)}'
                  f'H{n2(x + bw - r)}q{n2(r)},0 {n2(r)},{n2(r)}V{y0}Z">{tip}</path>'
                  + _t(x + bw / 2, y - 6, s, 'middle', 'ct b' if hi else 'cs', 12))
        o += _t(cx, y0 + 21, g, 'middle', 'cs')
    return svg(w, h, o, title, 'chart')


def ranges(rows, maximum, title='', unit='', label_w=222, w=660, ticks=4):
    """Khoảng ước lượng trên một trục. rows: (tên, thấp, cao, tô màu); thấp bằng cao thì vẽ chấm."""
    x1, H = w - 34, len(rows) * 42 + 10
    X = lambda v: label_w + (x1 - label_w) * v / maximum
    o = ''
    for k in range(ticks + 1):
        g = maximum * k / ticks
        o += f'<path class="gr" d="M{n2(X(g))},0V{H}"/>' + _t(X(g), H + 20, num(g), 'middle', 'cs', 14)
    for i, (name, a, b, hi) in enumerate(rows):
        y, cls = 12 + i * 42, 'ct b' if hi else 'cs'
        s = num(a) if a == b else f'{num(a)} đến {num(b)}'
        tip = _tip(f'{name}: {s}{unit}')
        o += _t(label_w - 12, y + 16, name, 'end', 'ct b' if hi else 'ct', 14)
        if a == b:
            o += f'<circle class="{"hl" if hi else "solid"} mk" cx="{n2(X(b))}" cy="{y + 11}" r="7">{tip}</circle>'
        else:
            o += f'<rect class="{"hl" if hi else "mu"} mk" x="{n2(X(a))}" y="{y}" width="{n2(X(b) - X(a))}" height="22" rx="4">{tip}</rect>'
        if X(b) + 16 + len(s) * 8 < w:
            o += _t(X(b) + 14, y + 16, s, 'start', cls, 14)
        else:
            o += _t(X(a) - 12, y + 16, s, 'end', cls, 14)
    return svg(w, H + 30, o, title, 'chart')


def bands(groups, band, points=(), low=0, high=100, unit='%', title='', w=460, h=240, band_name=''):
    """Khoảng mục tiêu từng nhóm kèm chấm để so. band: [(thấp, cao)]. points: tối đa hai (tên, các số), chấm đặc rồi chấm rỗng."""
    x0, y0, ph = 50, h - 34, h - 54
    Y = lambda v: y0 - ph * (v - low) / (high - low)
    step = (w - x0 - 8) / len(groups)
    o = _grid_y(x0, w - 6, Y, low, high, unit)
    for i, g in enumerate(groups):
        cx = x0 + step * (i + .5)
        a, b = band[i]
        tip = _tip(f'{band_name} {g}: {num(a)}-{num(b)}{unit}')
        o += f'<rect class="hl soft mk" x="{n2(cx - 12)}" y="{n2(Y(b))}" width="24" height="{n2(max(4, Y(a) - Y(b)))}" rx="4">{tip}</rect>'
        for (name, vals), cls in zip(points, ('solid ring', 'hollow')):
            tip = _tip(f'{name}, {g}: {num(vals[i])}{unit}')
            o += f'<circle class="{cls} mk" cx="{n2(cx)}" cy="{n2(Y(vals[i]))}" r="5">{tip}</circle>'
        o += _t(cx, y0 + 21, g, 'middle', 'cs')
    return svg(w, h, o, title, 'chart')


def journey(points, maximum=5, title='', w=960, h=250, groups=()):
    """Độ căng theo thứ tự. points: (tên, số, tô màu), dấu '|' để xuống dòng trong tên.
    groups: (tên, chỉ số đầu, chỉ số cuối) tô nền cho một đoạn."""
    x0, x1, y0, ph = 44, w - 44, h - 62, h - 110
    gap = (x1 - x0) / (len(points) - 1)
    X = lambda i: x0 + gap * i
    Y = lambda v: y0 - ph * v / maximum
    o = ''
    for name, a, b in groups:
        xa, xb = max(0, X(a) - gap / 2 + 2), min(w, X(b) + gap / 2 - 2)
        o += f'<rect class="lane" x="{n2(xa)}" y="0" width="{n2(xb - xa)}" height="{h}" rx="8"/>' + _t(xa + 12, 21, name, 'start', 'ct b', 14)
    line = ' '.join(f'{n2(X(i))},{n2(Y(v))}' for i, (_, v, _) in enumerate(points))
    o += (f'<path class="gr" d="M{x0 - 20},{y0}H{x1 + 20}"/><polygon class="hl wash" points="{x0},{y0} {line} {x1},{y0}"/>'
          f'<polyline class="ln" points="{line}"/>')
    for i, (name, v, hi) in enumerate(points):
        tip = _tip(f'{name.replace("|", " ")}: {v}/{maximum}')
        o += f'<circle class="{"hl" if hi else "solid"} ring mk" cx="{n2(X(i))}" cy="{n2(Y(v))}" r="{8 if hi else 5}">{tip}</circle>'
        for j, part in enumerate(name.split('|')):
            o += _t(X(i), y0 + 22 + j * 16, part, 'middle', 'ct b' if hi else 'cs', 12.5)
    return svg(w, h, o, title, 'chart')


def waffle(n, title, of=100, per_row=10):
    """n chấm tô màu trong `of` chấm: cho tỉ lệ nhỏ tới mức cột không thấy."""
    o = ''.join(f'<circle class="{"hl" if i < n else "mu"}" cx="{14 + (i % per_row) * 22}" cy="{14 + (i // per_row) * 22}" '
                f'r="{9 if i < n else 6.5}"/>' for i in range(of))
    return svg(per_row * 22 + 6, -(-of // per_row) * 22 + 6, o, title, 'chart')


def gauge(zones, title, unit='%', marks=(), w=600):
    """Ngưỡng đạt và hỏng trên một vạch. zones: (từ, tới, chữ, đạt hay không). marks: (số, chữ)."""
    lo, hi = zones[0][0], zones[-1][1]
    X = lambda v: 20 + (w - 40) * (v - lo) / (hi - lo)
    o = ''
    for a, b, s, good in zones:
        o += (f'<rect class="{"hl soft" if good else "mu"}" x="{n2(X(a))}" y="26" width="{n2(X(b) - X(a) - 2)}" height="20" rx="4"/>'
              + _t(X((a + b) / 2), 16, s, 'middle', 'ct b' if good else 'cs', 14))
    for v in [z[0] for z in zones] + [hi]:
        o += _t(X(v), 66, f'{v}{unit}', 'middle', 'cs', 14)
    for v, s in marks:
        o += f'<path class="ln" d="M{n2(X(v))},20V52"/>' + _t(X(v), 88, s, 'middle', 'ct b', 14)
    return svg(w, 96 if marks else 76, o, title, 'chart')


def meter(name, value, maximum, shown, warn=False):
    """Đã dùng bao nhiêu phần của mức trần. Nhiều cái thì gom bằng meters()."""
    return (f'<div class="meter"><div class="mh"><span>{name}</span><b>{shown}</b></div>'
            f'<div class="tr" title="{escape(shown, quote=True)}"><i class="{"wa" if warn else ""}" '
            f'style="width:{min(100, value / maximum * 100):.1f}%"></i></div></div>')


def meters(*items):
    return f'<div class="meters">{"".join(items)}</div>'


def segments(parts, title, color='#b5362c'):
    """Một thanh chia nhiều phần. parts: (phần, chữ)."""
    return (f'<div class="seg" role="img" aria-label="{escape(title, quote=True)}">'
            + ''.join(f'<i style="flex:{s};background:{color}">{t}</i>' for s, t in parts) + '</div>')


def legend(*items):
    """items: (ô màu, chữ). Ô màu: hl, soft, zone, mu, solid, hollow."""
    return '<div class="lg">' + ''.join(f'<span><i class="sw s-{s}"></i>{t}</span>' for s, t in items) + '</div>'


# ── khối HTML ──────────────────────────────────────────────────────────────

def fig(body, caption='', title='', cls=''):
    """Một hình. title nằm trên (biểu đồ), caption nằm dưới (hình vẽ, ảnh). cls: 'wide' khi chiếm cả hàng."""
    return (f'<figure class="{cls}">' + (f'<h3>{title}</h3>' if title else '') + body
            + (f'<figcaption>{caption}</figcaption>' if caption else '') + '</figure>')


def img(path, alt):
    """Ảnh theo tên file, tính từ thư mục assets đưa cho Page.save()."""
    return '<img src="{{img:' + path + '}}" alt="' + escape(alt, quote=True) + '">'


def grid(cols, *items):
    """2, 3 hoặc 4 cột, màn hẹp thì tự xuống hàng."""
    return f'<div class="g{cols}">{"".join(items)}</div>'


def split(big, side):
    """Hình lớn, chú giải hoặc các bước nằm cạnh."""
    return f'<div class="split">{big}{side}</div>'


def strip(frames):
    """Truyện tranh: (hình, chữ) theo thứ tự, tự đánh số."""
    return grid(4, *(fig(d, f'<b>{i}.</b> {c}') for i, (d, c) in enumerate(frames, 1)))


def numbered(items):
    """Giải thích các chấm callout(). items: (tên, chữ ngắn)."""
    return '<ol class="rooms">' + ''.join(f'<li><b>{i}</b><div><strong>{a}</strong><span>{b}</span></div></li>'
                                          for i, (a, b) in enumerate(items, 1)) + '</ol>'


def keys(items):
    """Chú giải ký hiệu. items: (<svg> nhỏ hoặc màu CSS, chữ)."""
    sw = lambda s: s if s.startswith('<') else f'<i class="k" style="background:{s}"></i>'
    return '<ul class="keys">' + ''.join(f'<li>{sw(s)}<span>{t}</span></li>' for s, t in items) + '</ul>'


def roadmap(steps):
    """Các bước làm. steps: (tên, chữ, điểm dừng); điểm dừng là chỗ người duyệt xem rồi mới đi tiếp."""
    return '<ol class="road">' + ''.join(
        f'<li class="{"gate" if g else ""}"><b>{i}</b><strong>{a}</strong><span>{b}</span>'
        + (f'<em>Dừng: {g}</em>' if g else '') + '</li>' for i, (a, b, g) in enumerate(steps, 1)) + '</ol>'


def choice(question, options, pick=None, why=''):
    """Thẻ hỏi ý. pick: số thứ tự lựa chọn mình đề nghị, None khi chỉ người đọc mới biết."""
    return (f'<div class="dec"><h3>{question}</h3>' + ''.join(
        f'<div class="op{" rec" if i == pick else ""}"><span>{o}</span>' + (f'<i>Mình đề nghị</i>' if i == pick else '') + '</div>'
        for i, o in enumerate(options)) + (f'<p>{why}</p>' if why else '') + '</div>')


def table(head, rows):
    return ('<div class="tw"><table><thead><tr>' + ''.join(f'<th>{x}</th>' for x in head) + '</tr></thead><tbody>'
            + ''.join('<tr>' + ''.join(f'<td>{x}</td>' for x in r) + '</tr>' for r in rows) + '</tbody></table></div>')


def bullets(title, items):
    return f'<div><h3>{title}</h3><ul>' + ''.join(f'<li>{x}</li>' for x in items) + '</ul></div>'


class Page:
    def __init__(self, title, lead, css=''):
        self.title, self.lead, self.css = title, lead, css
        self.head, self.parts, self.folds = '', [], []

    def header(self, hero='', caption='', tiles=()):
        """tiles: (số lớn, chữ nhỏ), đẹp nhất là bốn ô."""
        t = ''.join(f'<div><b>{a}</b><span>{b}</span></div>' for a, b in tiles)
        self.head = (fig(hero, caption, cls='wide') if hero else '') + (f'<div class="tiles">{t}</div>' if t else '')

    def section(self, sid, title, body, lead='', kind=None):
        """kind: 'do', 'code', 'uoc' hoặc 've', để người đọc biết tin tới đâu."""
        tag = f'<span class="tag">{KINDS[kind]}</span>' if kind else ''
        self.parts.append(f'<section id="{sid}"><h2>{title}{tag}</h2>' + (f'<p>{lead}</p>' if lead else '') + body + '</section>')

    def details(self, summary, body):
        """Khối gập ở cuối: bảng số, nguồn, điều chưa biết."""
        self.folds.append(f'<details><summary>{summary}</summary><div class="pad">{body}</div></details>')

    def html(self):
        defs = DEFS + ''.join(d() for d in EXTRA_DEFS)
        folds = f'<section>{"".join(self.folds)}</section>' if self.folds else ''
        return (f'<!doctype html><html lang="vi"><head><meta charset="utf-8">'
                '<meta name="viewport" content="width=device-width,initial-scale=1">'
                f'<title>{escape(self.title)}</title><style>{CSS}{self.css}</style></head><body>'
                f'<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>{defs}</defs></svg>'
                f'<main><header><h1>{self.title}</h1><p class="lead">{self.lead}</p>{self.head}</header>'
                + '\n'.join(self.parts) + folds + '</main></body></html>')

    def save(self, out, assets='.', inline=True):
        """Ghi trang. inline=True nhúng ảnh vào file (một file gửi đi được); False giữ tên file ảnh."""
        def put(m):
            path = os.path.join(assets, m.group(1))
            if not os.path.isfile(path):
                raise FileNotFoundError(f'không thấy ảnh: {path}')
            if not inline:
                return m.group(1)
            with open(path, 'rb') as f:
                return f'data:{mimetypes.guess_type(path)[0] or "image/png"};base64,' + base64.b64encode(f.read()).decode()
        page = re.sub(r'\{\{img:([^}]+)\}\}', put, self.html())
        with open(out, 'w', encoding='utf-8') as f:
            f.write(page)
        print(f'{os.path.getsize(out) // 1024} KB  {out}')
        for w in lint(page):
            print('  !', w)
        return out


def lint(page):
    """Kiểm nhanh trên mã trang; phần cần trình duyệt nằm ở check_page.mjs."""
    out = []
    body = page.split('</style>', 1)[-1]
    ids = set(re.findall(r'\bid="([^"]+)"', body))
    lost = sorted(set(re.findall(r'(?:href="#|url\(#)([^")]+)', body)) - ids)
    if lost:
        out.append(f'hình trỏ tới id không có: {", ".join(lost)}')
    for sid, sec in re.findall(r'<section id="([^"]+)">(.*?)</section>', body, re.S):
        plain = re.sub(r'<svg.*?</svg>|<table.*?</table>', ' ', sec, flags=re.S)
        words = len(re.sub(r'<[^>]+>', ' ', plain).split())
        pics = len(re.findall(r'<svg class="(?:scene|chart)|<img |class="(?:meter|seg|dec|road)"', sec))
        if not pics:
            out.append(f'mục "{sid}" không có hình')
        elif words / pics > 45:
            out.append(f'mục "{sid}" nhiều chữ: {words} chữ cho {pics} hình')
    return out


DEFS = ''.join(f'<marker id="{i}" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="7" markerHeight="7" '
               f'orient="auto-start-reverse"><path d="M0,0L8,4L0,8Z" fill="{c}"/></marker>' for i, c in (('ar', LIGHT), ('ard', INK)))

# Biến riêng bắt đầu bằng --v-. Nơi hiển thị có sẵn --background, --foreground... (khung chat Orca) thì trang ăn theo;
# mở bằng trình duyệt thường thì dùng màu dự phòng. Đừng khai các tên đó ở :root, không thì mất màu của nơi hiển thị.
CSS = '''
:root{--v-bg0:#fff;--v-fg0:#191919;--v-mu0:#666;--v-bd0:#e2e2e2;--v-c0:#257de0;--v-warn:#b86e00;--v-ok:#00701a;--v-no:#c02c2d}
@media(prefers-color-scheme:dark){:root{--v-bg0:#191919;--v-fg0:#efefef;--v-mu0:#a3a3a3;--v-bd0:#363636;--v-c0:#338ced;--v-warn:#fbb315;--v-ok:#43c95a;--v-no:#ff8080}}
body{--bg:var(--background,var(--v-bg0));--fg:var(--foreground,var(--v-fg0));--mu:var(--muted-foreground,var(--v-mu0));--bd:var(--border,var(--v-bd0));--c1:var(--chart-1,var(--v-c0));--rd:var(--radius,10px);--gy:color-mix(in srgb,var(--mu) 42%,var(--bg));margin:0;padding:28px 24px 56px;background:var(--bg);color:var(--fg);font:16px/1.5 var(--font-sans,system-ui,-apple-system,"Segoe UI",sans-serif)}
main{max-width:1080px;margin:auto}h1{font-size:32px;line-height:1.2;margin:0 0 8px;text-wrap:balance}h2{font-size:22px;line-height:1.3;margin:0 0 6px;display:flex;flex-wrap:wrap;align-items:center;gap:10px}h3{font-size:15px;margin:0 0 8px}
p{margin:0 0 14px;max-width:68ch}.lead{font-size:18px;margin-bottom:18px}section{margin-top:52px}.note{color:var(--mu);margin:14px 0 0}
figure{margin:0;min-width:0}figcaption{font-size:14px;line-height:1.45;margin-top:8px;color:var(--mu)}figcaption b{color:var(--fg)}figcaption b.yes{color:var(--v-ok)}figcaption b.no{color:var(--v-no)}
.scene,img{display:block;width:100%;height:auto;border-radius:var(--rd)}.scene{overflow:hidden;font-family:inherit}.flat-scene{border-radius:0}.chart{display:block;width:100%;height:auto}figure{overflow-x:auto}
@media(max-width:700px){section .wide>.scene,section .wide>img{min-width:620px}}.g2,.g3,.g4{display:grid;gap:20px;margin-top:14px;align-items:start}.g2{grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr))}.g3{grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))}.g4{grid-template-columns:repeat(auto-fit,minmax(min(100%,225px),1fr))}section>.wide{margin-top:14px}section>*+.wide,section>.wide+*{margin-top:22px}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;background:var(--bd);border:1px solid var(--bd);border-radius:var(--rd);overflow:hidden;margin-top:20px}.tiles div{background:var(--bg);padding:14px 16px}.tiles b{display:block;font-size:20px;line-height:1.3}.tiles span{font-size:14px;color:var(--mu)}@media(max-width:860px){.tiles{grid-template-columns:repeat(2,1fr)}}
.tag{font-size:12px;font-weight:600;padding:2px 9px;border-radius:99px;border:1px solid var(--bd);color:var(--mu)}
.rooms{list-style:none;margin:14px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px 20px}.rooms li{display:flex;gap:10px}.rooms li>b{flex:none;width:26px;height:26px;border-radius:50%;background:var(--fg);color:var(--bg);display:grid;place-items:center;font-size:14px}.rooms strong,.rooms span{display:block;font-size:14px}.rooms span{color:var(--mu)}
.split{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:24px;align-items:center;margin-top:14px}@media(max-width:720px){.split{grid-template-columns:minmax(0,1fr)}}
.keys{list-style:none;margin:0;padding:0;display:grid;gap:14px;font-size:15px}.keys li{display:flex;gap:12px;align-items:center}.keys svg{flex:none;width:34px;height:24px}.k{flex:none;width:28px;height:18px;border-radius:4px}
.seg{display:flex;gap:3px;margin:4px 0 14px}.seg i{color:#fff;font-weight:600;font-style:normal;font-size:13px;line-height:26px;text-align:center;min-width:0;overflow:hidden;white-space:nowrap}.seg i:first-child{border-radius:13px 0 0 13px}.seg i:last-child{border-radius:0 13px 13px 0}
.flat{transform:scaleY(.35)}.ct{fill:var(--fg)}.cs{fill:var(--mu)}.b{font-weight:700}.hl{fill:var(--c1)}.mu{fill:var(--gy)}.soft{fill-opacity:.55}.wash{fill-opacity:.14}.zone{fill:var(--c1);fill-opacity:.1}.lane{fill:var(--mu);fill-opacity:.09}.gr,.ax{stroke:var(--bd);fill:none}.ln{stroke:var(--c1);stroke-width:2.5;fill:none;stroke-linejoin:round}.solid{fill:var(--fg)}.hollow{fill:var(--bg);stroke:var(--fg);stroke-width:2}.ring{stroke:var(--bg);stroke-width:2}.mk:hover{filter:brightness(1.15)}
.lg{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:13px;color:var(--mu);margin-bottom:6px}.lg span{display:flex;align-items:center;gap:6px}.sw{width:12px;height:12px;border-radius:3px;box-sizing:border-box}.s-hl{background:var(--c1)}.s-soft{background:color-mix(in srgb,var(--c1) 55%,var(--bg))}.s-zone{background:color-mix(in srgb,var(--c1) 14%,var(--bg));border:1px solid var(--bd)}.s-mu{background:var(--gy)}.s-solid{border-radius:50%;background:var(--fg)}.s-hollow{border-radius:50%;border:2px solid var(--fg)}
.meters{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:22px}.mh{display:flex;justify-content:space-between;gap:12px;font-size:14px;margin-bottom:6px;align-items:end}.mh b{white-space:nowrap}.tr{height:12px;border-radius:6px;background:color-mix(in srgb,var(--c1) 20%,var(--bg));overflow:hidden}.tr i{display:block;height:100%;background:var(--c1);border-radius:6px}.tr i.wa{background:var(--v-warn)}
.road{list-style:none;margin:0;padding:0}.road li{position:relative;padding:0 0 16px 42px;font-size:14px}.road li:not(:last-child)::before{content:"";position:absolute;left:13px;top:28px;bottom:0;border-left:2px solid var(--bd)}.road li>b{position:absolute;left:0;top:0;width:28px;height:28px;border-radius:50%;border:2px solid var(--fg);box-sizing:border-box;display:grid;place-items:center;font-size:13px}.road .gate>b{background:var(--c1);border-color:var(--c1);color:#fff}.road strong{display:block;font-size:15px}.road span{color:var(--mu)}.road em{display:block;font-style:normal;font-weight:600}
.dec{border:1px solid var(--bd);border-radius:var(--rd);padding:16px}.dec p{font-size:14px;color:var(--mu);margin:10px 0 0}.op{border:1px solid var(--bd);border-radius:8px;padding:10px 12px;margin-top:8px;font-size:15px;display:flex;justify-content:space-between;gap:10px;align-items:center}.op.rec{border:2px solid var(--c1)}.op i{font-style:normal;font-size:12px;font-weight:600;white-space:nowrap;color:var(--mu)}
details{border-top:1px solid var(--bd);padding:12px 0}details:last-child{border-bottom:1px solid var(--bd)}summary{cursor:pointer;font-weight:600}.pad{padding:10px 0 6px}.pad ul{margin:0;padding-left:18px;font-size:14px}.tw{overflow-x:auto;margin-bottom:18px}table{border-collapse:collapse;font-size:14px;width:100%;max-width:640px}th,td{text-align:right;padding:6px 10px;border-bottom:1px solid var(--bd);font-variant-numeric:tabular-nums}th:first-child,td:first-child{text-align:left}code{font-family:var(--font-mono,ui-monospace,monospace);font-size:13px;overflow-wrap:anywhere}
'''
