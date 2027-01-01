#!/usr/bin/env python3
# TU, DEN: chỉ xét từ năm nào tới năm nào. Theo từng vấn đề cấp thành phố: gánh nặng của mỗi bên và chênh so với mốc. python3 _tools/vande.py <mốc:chế độ> <bên:chế độ ...>
import json,glob,sys,statistics as st,os
O='/private/tmp/city/civic/out/'; Y=int(os.environ.get('Y','60')); S0=os.environ.get('ST','modern'); N=os.environ.get('N','400'); A=int(os.environ.get('TU','5')); E=int(os.environ.get('DEN',str(Y)))
def L(x): d,m=x.split(':'); return {int(f.split('-')[-3]):json.load(open(f)) for f in glob.glob(f'{O}{d}/{S0}-{m}-*-{N}-{Y}.json')}
V={x:L(x) for x in sys.argv[1:]}; B=sys.argv[1]; S=sorted(set.intersection(*[set(v) for v in V.values()])); keys=sorted({k for R in V.values() for r in R.values() for k in r['sev'] if k.startswith('city|')})
g=lambda r,k: st.mean((r['sev'].get(k) or [0]*Y)[A:E] or [0])
print(f'{len(S)} seed'); rows=[]
for k in keys:
    b=[g(V[B][s],k) for s in S]; row=[st.mean(b),k]
    for x in sys.argv[2:]: d=[g(V[x][s],k)-g(V[B][s],k) for s in S]; row+= [st.mean(d), st.mean(d)/(st.stdev(d)/len(d)**.5) if len(d)>1 and st.stdev(d)>0 else 0]
    rows.append(row)
for r in sorted(rows,key=lambda r:-max(r[0],r[0]+r[2])):
    if max(r[0],r[0]+r[2])>.01: print(f"{r[1][5:]:14s} mốc {r[0]:.3f} | "+' | '.join(f'{sys.argv[2+i]} {r[2+2*i]:+.3f} (t {r[3+2*i]:+.1f})' for i in range(len(sys.argv)-2)))
