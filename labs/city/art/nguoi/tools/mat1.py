"""Cận mặt một người: mat1.py <ra.png> <mức> <bậc> <tên> [động tác] [u] [yaw]"""
import sys
from canh import *
out, lv, lod, k, *r = sys.argv[1:]; clip, u, yaw, mood = (r + ['idle', '0', '22', '0'][len(r):]); h = dict(child=1.1, elder=1.53, m=1.62, settler=1.62).get(k, 1.52)
snap(out, [who(k, lv, lod, clip, float(u), yaw=float(yaw), mood=float(mood), props=GEAR.get(k, []))], (0, -2.2, h + .06), (0, 0, h), 10.5, 300, 360, sun=dict(dir=(.55, -.8, .8)), samples=16)
