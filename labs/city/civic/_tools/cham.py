#!/usr/bin/env python3
# Cách chấm nào đáng tin nhất? Cùng những việc đã làm trong ván bốc đại, chấm lại bằng nhiều cửa sổ trước/sau, trên vấn đề riêng hay trên tổng. Tin = phần lệch thật giữa các cách / (thật + nhiễu một lần chấm)
import json,glob,statistics as st,collections
R=[json.load(open(f)) for f in glob.glob('out/modern-blind-*-400-60.json')+glob.glob('/private/tmp/city/kiem/civic/out/modern-blind-*-400-60.json')]
keys=sorted({k for r in R for k in r['sev'] if k.startswith('city|')})
def ser(r,k): s=r['sev'].get(k) or []; return s+[0]*(60-len(s))
avg={k:[st.mean(ser(r,k)[y] for r in R) for y in range(60)] for k in keys}
def got(r,a,b,f,own,did):
    y=int(a['y']); 
    if y-b<0 or y+1+f>60: return None
    K=['city|'+a['prob']] if own else keys; d=0
    for k in K:
        s=ser(r,k); m=avg[k]; pre=st.mean(s[y-b:y] or [s[y]]); post=st.mean(s[y+1:y+1+f]); d+=pre-post
        if did: d-=st.mean(m[y-b:y] or [m[y]])-st.mean(m[y+1:y+1+f])
    return d
def rel(b,f,own,did):
    D=collections.defaultdict(lambda:collections.defaultdict(list))
    for r in R:
        for a in r['acts']:
            if a['scope']=='c':
                g=got(r,a,b,f,own,did)
                if g is not None: D[a['prob'] if own else 'x'][a['rem']].append(g)
    N=V=Tt=0
    for p,Q in D.items():
        Q={k:L for k,L in Q.items() if len(L)>=4}
        if len(Q)<2: continue
        n=sum(map(len,Q.values())); g=sum(sum(L) for L in Q.values())/n; v=sum(sum((x-st.mean(L))**2 for x in L) for L in Q.values())/(n-len(Q)); o=sum(len(L)*(st.mean(L)-g)**2 for L in Q.values())/n; N+=n; V+=n*v; Tt+=n*max(0,o-v*(len(Q)-1)/n)
    V/=N; Tt/=N; return N,V**.5,Tt**.5,Tt/(Tt+V)
for own in (1,0):
    for did in (0,1):
        for b,f in ((1,1),(1,2),(2,3),(3,3),(3,5),(5,5),(5,8)):
            n,v,t,q=rel(b,f,own,did); print('vấn đề riêng' if own else 'tổng gánh nặng','so với thành phố khác' if did else 'chỉ trước/sau      ',f'trước {b} sau {f}: nhiễu {v:.3f} thật {t:.3f} tin {q:.2f}  ({n} việc)')
