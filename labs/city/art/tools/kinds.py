"""Ảnh thẻ: mọi loại nhà của một thời kỳ. kinds.py <thời kỳ> <ra.png> [cỡ ô]"""
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
import json
from stage import *; from bld import house; import sheet
era, out = sys.argv[1], sys.argv[2]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 330
m = json.load(open(A / f'citygen/maps/{era}-1.json')); seen = {}; 
for b in m['buildings']: seen.setdefault(b['kind'], []).append(b)
L = []
for k in ['home', 'flats', 'shop', 'eatery', 'tavern', 'workshop', 'office', 'inn', 'market', 'depot', 'hospital', 'school', 'police', 'fire', 'hall', 'worship', 'factory']:
    for b in seen.get(k, [])[:3 if k in ('home', 'flats') else 1]: L.append(b)
D = {f"{b['kind']}#{b['id']}": b for b in L}
sheet.sheet(out, list(D), 6, 28, 26, W, 10, get=lambda q: house(D[q], era))
