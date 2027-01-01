#!/usr/bin/env python3
# Phần chọn có khá lên theo năm không. Tác dụng của một cách = trung bình đo được ở các thành phố bốc đại KHÁC seed này (không lấy từ chính ván đang xét).
# In: tác dụng trung bình của cách được chọn trừ đi của bốc đều trong cùng danh sách, mỗi 20 năm. Bốc đại phải ra quanh 0. python3 _tools/chon.py <thư mục:chế độ ...>
import json,glob,sys,collections,statistics as st
O='/private/tmp/city/civic/out/'; Y=__import__('os').environ.get('Y','60'); N=__import__('os').environ.get('N','400')
L=lambda x:{int(f.split('-')[-3]):json.load(open(f))['n'] for f in glob.glob(f"{O}{x.split(':')[0]}/modern-{x.split(':')[1]}-*-{N}-{Y}.json")}
src=[(s,n) for d in glob.glob(O+'g[4-9]*/') for s,n in L(f"{d.split('/')[-2]}:blind").items()]
def truth(ex):
    t=collections.Counter(); g=collections.Counter()
    for s,n in src:
        if s==ex: continue
        for k,v in n.items():
            if k.startswith('thử city|'): t[k[4:]]+=v
            elif k.startswith('đỡ city|'): g[k[3:]]+=v
    return {k:g[k]/(t[k]+1) for k in t} # co về 0 khi mới thử ít lần
for x in sys.argv[1:]:
    R=L(x); out=[]
    for b in range(int(Y)//20):
        d=[]
        for s,n in R.items():
            T=truth(s); a=c=0
            for k,v in n.items():
                if k.startswith(f'chọn {b}|city|'): a+=v*T.get('city|'+k.split('|',2)[2],0); c+=v
                elif k.startswith(f'có {b}|city|'): a-=v*T.get('city|'+k.split('|',2)[2],0)
            if c: d.append(a/c)
        out.append(f'{st.mean(d):+.3f} (t {st.mean(d)/(st.stdev(d)/len(d)**.5):.1f})')
    print(f'{x:18s} {len(R)} ván: '+'  '.join(out))
