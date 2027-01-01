"""Ghép mọi ảnh dán của vài người để soi. tam.py <ra.png> <tên...>"""
import sys, glob
from PIL import Image, ImageDraw
R = '/private/tmp/city/art/nguoi/raw/rocketbox'; out, names = sys.argv[1], sys.argv[2:]; W = 640; S = Image.new('RGB', (W * 3, (W + 16) * len(names)), (255, 0, 255)); d = ImageDraw.Draw(S)
for k, n in enumerate(names):
    for j, p in enumerate(('head', 'body', 'opacity')):
        f = glob.glob(f'{R}/{n}/*{p}_color.tga')
        if f: i = Image.open(f[0]); t = i.resize((W, W)); S.paste(t.convert('RGB'), (j * W, k * (W + 16) + 16), t.split()[3] if t.mode == 'RGBA' else None); d.text((j * W + 3, k * (W + 16) + 2), f'{n} {p} {i.size}', fill='white')
S.save(out)
