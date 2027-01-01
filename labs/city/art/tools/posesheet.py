"""Ảnh từng dáng từ chính people.glb + people.bin. posesheet.py <thư mục ra> [clip...]"""
import json, os, subprocess, sys, tempfile; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
import numpy as np; from stage import *; from geom import B; import sheet
REPO = os.environ['REPO']; INFO = json.load(open(A / 'engine/out/people.json')); P1 = [0xeab893, 0x5a3a28, 0x3f7fd0, 0x4a4f5c, 0x3a3036]; P2 = [0xf6d3b3, 0xb5502f, 0xe2503f, 0x35507a, 0xe9e6e0]; KID = [0xf6d3b3, 0x8a5a34, 0xf0b040, 0x2f9e8f, 0xe9e6e0]
def people(jobs):
    a, b = tempfile.mktemp('.json'), tempfile.mktemp('.json'); json.dump(jobs, open(a, 'w')); subprocess.run(['node', str(A / 'engine/dump-people.mjs'), a, b], check=True, env={**os.environ, 'REPO': REPO}); out = {}
    for o in json.load(open(b)):
        p = np.array(o['p']).reshape(-1, 3); c = np.array(o['c']).reshape(-1, 3); t = np.array(o['i'], int).reshape(-1, 3); m = M(np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1), t, c[t]); out[o['name']] = join([out[o['name']], m]) if o['name'] in out else m
    return out
if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); ks = sys.argv[2:] or [k for k in INFO['clips'] if k not in ('carried', 'stand', 'stroll')]; jobs, names = [], []
    for k in ks:
        c = INFO['clips'][k]; N = [0, .33, .66] if c['loop'] else [.2, .5, 1]; pr = INFO['pairs'].get(k)
        for i, u in enumerate(N):
            n = f'{k} {u:.2f}'; names.append(n); f = k in ('hug', 'carry', 'cry', 'slumpCry', 'wave', 'dance', 'sleep'); jobs.append(dict(name=n, who='f1' if f else 'm1', clip=k, u=u, colors=P2 if f else P1, hats=['hat-nurse'] if k == 'treat' else ['hat-worker'] if k == 'hammer' else []))
            if pr: jobs.append(dict(name=n, who='m1' if k == 'hug' else 'f2', clip=pr['with'], u=u, colors=P1 if k == 'hug' else KID, at=pr['at'], yaw=pr['yaw'], scale=pr.get('scale', 1)))
    G = people(jobs); C = 3
    from PIL import Image
    for i in range(0, len(names), 24):
        f = tempfile.mktemp('.png'); L = names[i:i + 24]; sheet.sheet(f, L, 6, 24, 16, 300, 10, get=lambda n: G[n]); im = Image.open(f)
        for q in range(0, len(L), 3): r, c = divmod(q, 6); im.crop((c * 300, r * 300, c * 300 + 900, r * 300 + 300)).save(out / f"{L[q].split()[0]}.png")
