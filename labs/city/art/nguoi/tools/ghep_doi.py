"""Hai người chung một ảnh: nửa trên của người thứ nhất, nửa dưới của người thứ hai -> tmp/c/<tên ảnh>.webp. ghep_doi.py [tên...]"""
import os, sys, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__)); from bo import TAT
C = '/private/tmp/city/art/nguoi/tmp/c'; L = sys.argv[1:] or list(TAT); G = {}
for n, c in TAT.items():
    if 'doi_anh' in c: G.setdefault(c['doi_anh'][0], {})[c['doi_anh'][1]] = n
for a, p in G.items():
    if not any(n in L for n in p.values()): continue
    I = {i: np.asarray(Image.open(f'{C}/{n}.png')) for i, n in p.items() if os.path.exists(f'{C}/{n}.png')}; o = next(iter(I.values())).copy(); h = o.shape[0] // 2; [o.__setitem__(slice(i * h, (i + 1) * h), q[i * h:(i + 1) * h]) for i, q in I.items()]; Image.fromarray(o).save(f'{C}/{a}.webp', quality=82, alpha_quality=100, method=0 if os.environ.get('NHANH') else 6, exact=True); print(a, p)
