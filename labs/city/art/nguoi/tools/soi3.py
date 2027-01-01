"""Đứng nghỉ, đủ đồ nghề: soi3.py <ra.png> <mức> <bậc> <động tác> <u> <tên...>"""
from canh import *
out, lv, lod, clip, u, *names = sys.argv[1:]; n = len(names)
snap(out, [who(k, lv, lod, clip, float(u), x=(i - (n - 1) / 2) * 1.0, yaw=16, props=GEAR.get(k, []) if clip != 'carry' else ['tool-baby'] if k == 'f' else []) for i, k in enumerate(names)], (0, -9, 1.3), (0, 0, .86), 13.2, 235 * n, 560, sun=dict(dir=(.55, -.8, .8)), samples=12)
