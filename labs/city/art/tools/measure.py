"""Đo mọi model: cỡ gốc, số tam giác, số màu khác nhau. Ra measure.json."""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
A = Path('/private/tmp/city/art')
HOME = Path.home() / 'git/game-assets-raw'

def one(p):
    from gltf import load
    try:
        v, t, c, m = load(p)
    except Exception as e:
        return str(p), {'err': f'{type(e).__name__}: {e}'}
    s = v.max(0) - v.min(0)
    return str(p), {'s': [round(float(x), 3) for x in s], 'z0': round(float(v[:, 2].min()), 3), 't': len(t), 'cols': len(np.unique((c.mean(1) * 40).round(), axis=0))}

if __name__ == '__main__':
    ps = [p for r in (A / 'raw', HOME / 'kaykit', HOME / 'polypizza') for p in r.rglob('*') if p.suffix in ('.glb', '.gltf')]
    with ProcessPoolExecutor(6) as ex:
        d = dict(ex.map(one, ps, chunksize=20))
    (A / 'measure.json').write_text(json.dumps(d, indent=0))
    bad = {k: v for k, v in d.items() if 'err' in v}
    print(len(d), 'model,', len(bad), 'lỗi'); [print(k[-70:], v) for k, v in list(bad.items())[:10]]
