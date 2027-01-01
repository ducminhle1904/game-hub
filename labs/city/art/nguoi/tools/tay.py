"""Cận bàn tay trái: tay.py <ra.png> <mức> <tên>"""
import sys
from canh import *
out, lv, k = sys.argv[1:]; j = who(k, lv, 'c', 'talk', .35, yaw=28, props=[]); o = dump([j])[0]; p = np.array(o['p']).reshape(-1, 3); b = np.array(o['b']); h = p[np.isin(b, [8, 9])].mean(0); c = (h[0], -h[2], h[1])
snap(out, [j], (c[0] + .1, c[1] - 1.3, c[2] + .28), c, 12.5, 300, 360, sun=dict(dir=(.55, -.8, .8)), samples=16)
