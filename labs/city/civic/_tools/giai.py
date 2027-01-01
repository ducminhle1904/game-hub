# Giải chỗ đụng: giai.py <file> <json {số: "sim"|"civ"|"both"|văn bản}>. Số không có trong bảng thì giữ nguyên chỗ đụng
import sys, json
f, spec = sys.argv[1], json.load(open(sys.argv[2])); L = open(f).read().split('\n'); o = []; i = n = 0; left = 0
while i < len(L):
    if L[i].startswith('<<<<<<< '):
        n += 1; s = i; a = []; b = []; c = []; cur = a; i += 1
        while not L[i].startswith('>>>>>>> '):
            if L[i].startswith('||||||| '): cur = b
            elif L[i] == '=======': cur = c
            else: cur.append(L[i])
            i += 1
        r = spec.get(str(n))
        if r is None: o += L[s:i + 1]; left += 1
        elif r == 'sim': o += a
        elif r == 'civ': o += c
        elif r == 'both': o += a + c
        elif isinstance(r, list): # [[cũ, mới], ...] sửa trên bản sim
            t = '\n'.join(a)
            for x, y in r:
                assert t.count(x) == 1, (f, n, t.count(x), x[:80]); t = t.replace(x, y)
            o += t.split('\n')
        else: o += r.split('\n')
    else: o.append(L[i])
    i += 1
open(f, 'w').write('\n'.join(o)); print(f, 'còn', left, 'chỗ')
