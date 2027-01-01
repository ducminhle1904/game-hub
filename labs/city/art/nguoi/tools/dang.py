"""Một ảnh dàn hàng: dang.py <ra.png> <mức> <bậc> <động tác> <u> <giãn> <yaw> <rộng> <cao> <tên...>"""
from canh import *
out, lv, lod, clip, u, gap, yaw, w, h, *names = sys.argv[1:]; n = len(names); gap = float(gap); w, h = int(w), int(h)
H = 1.98; snap(out, [who(k, lv, lod, clip, float(u), x=(i - (n - 1) / 2) * gap, yaw=float(yaw), props=GEAR.get(k, []) if clip != 'carry' else ['tool-baby'] if k == 'f' else []) for i, k in enumerate(names)], (0, -12, 1.25), (0, 0, .87), 2 * math.degrees(math.atan(H / 2 / 12)), w, h, sun=dict(dir=(.55, -.8, .8)), samples=12)
