# In từng chỗ đụng: bản sim giữ nguyên, và phần civ đã đổi so với gốc (từng từ, [-bỏ-]{+thêm+})
import sys, re, difflib
f = sys.argv[1]; only = set(map(int, sys.argv[2].split(','))) if len(sys.argv) > 2 else None
L = open(f).read().split('\n'); i = 0; n = 0
def tok(s): return re.findall(r'\w+|\s+|[^\w\s]', s)
def wd(a, b):
    A, B = tok(a), tok(b); o = []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, A, B, autojunk=False).get_opcodes():
        x, y = ''.join(A[i1:i2]), ''.join(B[j1:j2])
        if op == 'equal': o.append(x if len(x) < 120 else x[:50] + ' … ' + x[-50:])
        else: o.append((f'[-{x}-]' if x else '') + (f'{{+{y}+}}' if y else ''))
    return ''.join(o)
while i < len(L):
    if L[i].startswith('<<<<<<< '):
        n += 1; s = i; a = []; b = []; c = []; cur = a; i += 1
        while not L[i].startswith('>>>>>>> '):
            if L[i].startswith('||||||| '): cur = b
            elif L[i] == '=======': cur = c
            else: cur.append(L[i])
            i += 1
        if only is None or n in only:
            print(f'### {n} dòng {s+1}\nSIM:\n' + '\n'.join(a) + '\nCIV:\n' + wd('\n'.join(b), '\n'.join(c)) + '\n')
    i += 1
