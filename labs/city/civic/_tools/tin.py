#!/usr/bin/env python3
# Một lần chấm đáng tin bao nhiêu, tách theo lúc làm thì vấn đề nặng hay nhẹ. Đọc các ván bốc đại. python3 _tools/tin.py <thư mục ...>
import json,glob,statistics as st,collections,sys
A=[]
for d in sys.argv[1:]:
    for f in glob.glob(f'/private/tmp/city/civic/out/{d}/*-blind-*.json'):
        r=json.load(open(f))
        for a in r['acts']:
            if a['scope']=='c' and a['got']: s=r['sev'].get('city|'+a['prob']); y=int(a['y']); A.append((a['prob'],a['rem'],max(-1,min(1,a['x']/100)),st.mean(s[max(0,y-2):y] or [0]) if s else 0))
def rel(A,W=lambda b:1):
    D=collections.defaultdict(lambda:collections.defaultdict(list)); [D[p][m].append((x,W(b))) for p,m,x,b in A]; N=V=T=0
    for Q in D.values():
        Q={k:v for k,v in Q.items() if len(v)>=3}
        if len(Q)<2: continue
        n=sum(map(len,Q.values())); m={k:sum(x*w for x,w in L)/sum(w for _,w in L) for k,L in Q.items()}; g=sum(len(L)*m[k] for k,L in Q.items())/n
        v=sum(sum(w*(x-m[k])**2 for x,w in L)/sum(w for _,w in L)*len(L) for k,L in Q.items())/max(1,n-len(Q)); o=sum(len(L)*(m[k]-g)**2 for k,L in Q.items())/n; N+=n;V+=n*v;T+=n*max(0,o-v*(len(Q)-1)/n)
    return (N,(V/N)**.5,(T/N)**.5,T/(T+V)) if N else (0,0,0,0)
for n,F in (('mọi việc',lambda b:True),('trước đó nhẹ, dưới 0,2',lambda b:b<.2),('vừa, 0,2 tới 0,4',lambda b:.2<=b<.4),('nặng, từ 0,4',lambda b:b>=.4)):
    r=rel([a for a in A if F(a[3])]); print(f'{n:24s} {r[0]:4d} việc  nhiễu {r[1]:.2f}  khác nhau thật {r[2]:.2f}  tin {r[3]:.2f}')
r=rel(A,lambda b:min(1.5,max(.1,(b/.4)**2))); print(f'nặng nhẹ tính theo cân    {r[0]:4d} việc  nhiễu {r[1]:.2f}  khác nhau thật {r[2]:.2f}  tin {r[3]:.2f}')
