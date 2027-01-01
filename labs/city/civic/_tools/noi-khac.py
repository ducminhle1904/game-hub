#!/usr/bin/env python3
# Sinh content/far.ts: ở các thành phố bốc đại, mỗi cách đỡ được bao nhiêu cho từng vấn đề. CHỈ lấy seed của bộ chỉnh. python3 _tools/noi-khac.py <thư mục ...>
import json,glob,sys,collections
t=collections.Counter(); g=collections.Counter(); S=set()
for d in sys.argv[1:]:
    for f in glob.glob(f'/private/tmp/city/civic/out/{d}/*-blind-*.json'):
        s=int(f.split('-')[-3]); assert s<9000,'seed chấm không được dùng'; S.add(s)
        for k,v in json.load(open(f))['n'].items():
            if k.startswith('thử city|'): t[k[9:]]+=v
            elif k.startswith('đỡ city|'): g[k[8:]]+=v
# ít lần thử thì co về trung bình chung
M=sum(g.values())/max(1,sum(t.values())); L=[f"  '{k}': {(g[k]+3*M)/(t[k]+3):.2f}," for k in sorted(t)]
head=f"// MÁY SINH, đừng sửa tay: python3 _tools/noi-khac.py {' '.join(sys.argv[1:])}. Chuyện nơi khác: mỗi cách đỡ được bao nhiêu phần ở {len(S)} thành phố bốc đại thuộc bộ chỉnh, đã trừ phần tự khỏi\n/** trung bình mọi cách */\nexport const COMMON = {M:.2f};\nexport const FAR: Record<string, number> = {{\n"
open('/private/tmp/city/civic/proto/content/far.ts','w').write(head+'\n'.join(L)+'\n};\n')
