"""Cận mặt: mat.py <ra.png> <mức> <bậc> <tên...>; mỗi người một ô 300x360, chụp riêng rồi ghép"""
import sys, os
from canh import *
from PIL import Image
out, lv, lod, *names = sys.argv[1:]; H = dict(child=1.07, elder=1.53, m=1.62, settler=1.62, f=1.5, nurse=1.5, future=1.5, goodwife=1.5); ims = []
for k in names:
    f = f'{out}.{k}.png'; h = H[k]; snap(f, [who(k, lv, lod, 'idle', 0, yaw=22, props=GEAR.get(k, []))], (0, -2.2, h + .06), (0, 0, h), 10.5, 300, 360, sun=dict(dir=(.55, -.8, .8)), samples=16); ims.append(Image.open(f).convert('RGB')); os.remove(f)
S = Image.new('RGB', (300 * len(ims), 360)); [S.paste(i, (300 * k, 0)) for k, i in enumerate(ims)]; S.save(out)
