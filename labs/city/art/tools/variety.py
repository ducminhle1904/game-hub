"""Hai bảng: (1) một cỡ nhà, tám hạt giống khác nhau mỗi thời; (2) nhà công cộng thu còn 48 điểm ảnh. In số cặp nhà liền kề trùng dáng."""
import json, sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
from stage import *; import sheet; from bld import house; from PIL import Image, ImageDraw
D = {}
for e, k, w, d, f in (('medieval', 'home', 7, 8, 2), ('medieval', 'shop', 8, 8, 2), ('modern', 'home', 10.5, 9, 2), ('modern', 'flats', 13, 12, 4), ('future', 'home', 10, 10, 2), ('future', 'flats', 13, 13, 6)):
    for i in range(8): D[f'{e[:3]}-{k}-{i}'] = dict(kind=k, w=w, d=d, floors=f, seed=1009 * i + 17, e=e)
if sys.argv[1] == 'variety': sheet.sheet(str(A / 'shots/variety.png'), list(D), 8, 30, 26, 220, 8, get=lambda q: house(D[q], D[q]['e']))
else:
    K = ['hospital', 'school', 'police', 'fire', 'factory', 'hall', 'worship', 'market', 'home', 'flats', 'shop']; L = {}
    for e in ('medieval', 'modern', 'future'):
        m = json.load(open(A / f'citygen/maps/{e}-1.json'))
        for k in K:
            h = next((b for b in m['buildings'] if b['kind'] == k), None)
            if h: L[f'{e}-{k}'] = (h, e)
    sheet.sheet('/tmp/_kn.png', list(L), len(L), 30, 38, 48, 16, get=lambda q: house(*L[q]), label=False); im = Image.open('/tmp/_kn.png'); S = Image.new('RGB', (11 * 100 + 110, 3 * 116 + 24), (236, 238, 232)); q = ImageDraw.Draw(S)
    for j, k in enumerate(K): q.text((112 + j * 100, 6), k, fill=(30, 30, 30))
    for i, n in enumerate(L):
        e, k = n.split('-'); r, c = ['medieval', 'modern', 'future'].index(e), K.index(k); t = im.crop((i * 48, 0, i * 48 + 48, 48)); px = t.load()
        S.paste(t.resize((96, 96), 0), (112 + c * 100, 24 + r * 116))
    for r, e in enumerate(('medieval', 'modern', 'future')): q.text((6, 66 + r * 116), e, fill=(30, 30, 30))
    S.save(A / 'shots/icons-48px.png')
