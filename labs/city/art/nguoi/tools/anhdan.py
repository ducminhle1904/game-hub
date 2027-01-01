"""Ghép ảnh dán gốc thành một tấm để chọn vùng màu. anhdan.py <ra.png> <tên...>"""
import sys, glob
from PIL import Image, ImageDraw
R = '/private/tmp/city/art/nguoi/raw/rocketbox'; out, names = sys.argv[1], sys.argv[2:]; S = Image.new('RGB', (1800, 460 * len(names)), 'magenta'); d = ImageDraw.Draw(S)
for k, n in enumerate(names):
    for j, part in enumerate(('head', 'body', 'opacity')):
        f = glob.glob(f'{R}/{n}/*{part}_color.tga')
        if not f: continue
        i = Image.open(f[0]); w, h = i.size; print(n, part, i.size, i.mode); t = i.resize((440, 440)); S.paste(t.convert('RGB'), (j * 450, k * 460 + 14), t.split()[3] if t.mode == 'RGBA' and part == 'opacity' else None)
    d.text((4, k * 460), n, fill='white')
S.save(out)
