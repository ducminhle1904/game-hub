"""Tư thế gốc, nhìn thẳng, có lưới 10 cm để đặt chi tiết. soi2.py <ra.png> <mức> <bậc> <tên...>"""
from canh import *
from PIL import Image, ImageDraw
out, lv, lod, *names = sys.argv[1:]; s = .78; W, H = 330 * len(names), 440; ims = []
for back in (0, 1):
    reset(); light(dict(MOODS['day'], dir=(.4, -.9, .7))); folk([who(n, lv, lod, 'bind', x=(i - (len(names) - 1) / 2) * 1.35, yaw=180 * back, wear=[*(WEAR.get(n) or [0xe0b090, 0x3a2418, 0x9aa4b0, 0x5a6478, 0x30302e, 0xe8e6e0, 0x3aa6a0])]) for i, n in enumerate(names)]); camera((0, -20, .9), (0, 0, .9), ortho=1.8); f = f'{N}/tmp/_b{back}.png'; shoot(f, dict(MOODS['day'], fog=(90, 220)), W, H, 6, bloom=0, vig=0); i = Image.open(f); d = ImageDraw.Draw(i); k = H / 1.8
    for z in range(0, 19): d.line([(0, H - z * .1 * k), (W, H - z * .1 * k)], fill=(255, 60, 60) if z % 5 == 0 else (200, 200, 200), width=1)
    ims.append(i)
S = Image.new('RGB', (W, 2 * H)); [S.paste(i, (0, k * H)) for k, i in enumerate(ims)]; S.save(out)
