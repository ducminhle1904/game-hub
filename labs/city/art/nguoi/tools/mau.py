"""Thử đổi màu: mau.py <ra.png> <tên> <ao|toc> <cách m>: cùng một người nhiều màu áo hoặc tóc, cùng nắng"""
import sys
from canh import *
out, k, what, far = sys.argv[1:5]; far = float(far); I = json.load(open(f'{N}/muc-c/people.json'))['looks'][k]; mau = I['mau']
AO = [None, 0xe4b04a, 0xf1efe9, 0xb8352e, 0x2f62b5, 0x2f8a5a]; TOC = [None, 0x17120f, 0x4f3420, 0x7d3b1e, 0xb99a6b, 0xb4b0aa]; L = AO if what == 'ao' else TOC; jobs = []; h = I.get('h', 1.7)
for i, c in enumerate(L):
    w = list(mau[1:]); 
    if c is not None: w[2 if what == 'ao' else 1] = c
    jobs.append(who(k, 'C', 'c', 'idle', .1 * i, x=(i - 2.5) * (.62 if what == 'ao' else .36), yaw=8, wear=w))
W = (.62 if what == 'ao' else .36) * 6; tall = k[:3] in ('nam', 'ong'); z = (1.3 if tall else 1.2) if what == 'ao' and far <= 2 else .9 if what == 'ao' else 1.55 if tall else 1.44; hgt = (1.02 if far <= 2 else 2.05) if what == 'ao' else .5; w = 1560; h = round(w * hgt / W); d = 9; fov = math.degrees(2 * math.atan(hgt / 2 / d))
snap(out, jobs, (0, -d, z + .12), (0, 0, z), fov, w, h, sun=dict(dir=(.55, -.8, .8)), samples=20)
if far > 2:  # thu nhỏ đúng cỡ nhìn từ xa trên màn 1080
    from PIL import Image
    i = Image.open(out).convert('RGB'); s = 1080 / (2 * far * math.tan(math.radians(20))) * W / w; i.resize((round(w * s), round(h * s)), Image.LANCZOS).save(out)
