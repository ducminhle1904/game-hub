#!/usr/bin/env python3
# Tác dụng thật của từng cách lên TỔNG gánh nặng cấp thành phố, hồi quy trên các ván bốc đại (không bỏ việc): mỗi hàng một năm một ván, có hệ số riêng cho mỗi ván và mỗi 10 năm
import json,glob,random,statistics as st,sys
F=glob.glob('out/modern-blind-*-400-60.json')+glob.glob('/private/tmp/city/kiem/civic/out/modern-blind-*-400-60.json')
R=[json.load(open(f)) for f in F]; keys=sorted({k for r in R for k in r['sev'] if k.startswith('city|')})
rems=sorted({a['rem'] for r in R for a in r['acts'] if a['scope']=='c'}); rems=[m for m in rems if sum(any(a['rem']==m and a['scope']=='c' for a in r['acts']) for r in R)>=5]; ix={m:i for i,m in enumerate(rems)}; k=len(rems)
def rows(r):
    first={}
    for a in r['acts']:
        if a['scope']=='c' and a['rem'] in ix: first.setdefault(a['rem'],a['y'])
    out=[]
    for y in range(3,60):
        x=[0.0]*(k+5); x[k+min(4,y//12)]=1
        for m,t in first.items():
            if y>=t+1: x[ix[m]]=1
        out.append((x,sum((r['sev'].get(q) or [0]*60)[y] if len(r['sev'].get(q) or [])>y else 0 for q in keys)/len(keys)))
    n=len(out); mx=[sum(o[0][j] for o in out)/n for j in range(k+5)]; my=sum(o[1] for o in out)/n   # bỏ trung bình ván
    return [([a-b for a,b in zip(x,mx)],y-my) for x,y in out]
D=[rows(r) for r in R]
def gram(rs):
    n=k+5; A=[[0.0]*n for _ in range(n)]; b=[0.0]*n
    for x,y in rs:
        nz=[(i,v) for i,v in enumerate(x) if v]
        for i,v in nz:
            b[i]+=v*y; Ai=A[i]
            for j,u in nz: Ai[j]+=v*u
    return A,b
G=[gram(d) for d in D]
def fit(ids,lam=8):
    n=k+5; A=[[sum(G[i][0][r][c] for i in ids) for c in range(n)]+[sum(G[i][1][r] for i in ids)] for r in range(n)]
    for i in range(n): A[i][i]+=lam
    for i in range(n):
        p=max(range(i,n),key=lambda r:abs(A[r][i])); A[i],A[p]=A[p],A[i]; d=A[i][i]
        for r in range(i+1,n):
            f=A[r][i]/d
            if f:
                for c in range(i,n+1): A[r][c]-=f*A[i][c]
    x=[0]*n
    for i in reversed(range(n)): x[i]=(A[i][n]-sum(A[i][c]*x[c] for c in range(i+1,n)))/A[i][i]
    return x[:k]
b=fit(range(len(D))); random.seed(1); BS=[fit([random.randrange(len(D)) for _ in D]) for _ in range(40)]
T=json.load(open('out/truth.json')); print(f'{len(R)} ván bốc đại, {k} cách. Số âm là cả thành phố nhẹ đi (đơn vị: phần nghìn gánh nặng, tổng khoảng 106)')
for m in sorted(rems,key=lambda m:b[ix[m]]):
    i=ix[m]; se=st.stdev([x[i] for x in BS]); tr=[f"{q.split('|')[1]} {v:.2f}" for q,v in T.items() if q.startswith('city|') and q.endswith('|'+m)]; print(f'{m:16s} {1000*b[i]:6.1f} ± {1000*se:4.1f}  {"**" if abs(b[i])>2*se else "":2s}  chấm: {", ".join(tr)}')
