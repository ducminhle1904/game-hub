"""Tiến trình con của town.houses: dựng nhà, ghi ra cache."""
import json, os, pickle, sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
import bld
f = Path(sys.argv[1])
for k, (h, era, near, lit) in json.loads(f.read_text()):
    m = bld.house(h, era, near, lit); t = f.parent / f'{k}.tmp{os.getpid()}'; t.write_bytes(pickle.dumps((m.v, m.t, m.c, m.e), 4)); t.rename(f.parent / k)
