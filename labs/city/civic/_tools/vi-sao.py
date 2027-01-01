#!/usr/bin/env python3
# Có học hơn, thua bốc đại ở vấn đề nào, và lựa chọn có dồn dần về cách đã chứng tỏ không. python3 _tools/vi-sao.py <có học:chế độ> <mốc:chế độ>
import json,glob,sys,statistics as st,collections
O='/private/tmp/city/civic/out/'
L=lambda x:{int(f.split('-')[-3]):json.load(open(f)) for f in glob.glob(f"{O}{x.split(':')[0]}/modern-{x.split(':')[1]}-*-400-60.json")}
A,B=L(sys.argv[1]),L(sys.argv[2]); S=sorted(set(A)&set(B)); K=sorted({k for R in (A,B) for r in R.values() for k in r['sev'] if k.startswith('city|')})
m=lambda r,k:st.mean((r['sev'].get(k) or [0]*60)[5:] or [0]); rows=[]
for k in K:
    d=[m(A[s],k)-m(B[s],k) for s in S]; a=st.mean(m(A[s],k) for s in S); b=st.mean(m(B[s],k) for s in S); rows.append((st.mean(d)/len(K),k[5:],a,b,st.mean(d)/((st.stdev(d) or 1e-9)/len(d)**.5)))
print(f'{len(S)} seed. Cột: vấn đề, có học, mốc, t. Xếp theo phần góp vào chênh lệch'); [print(f'  {k:14s} {a:.3f} {b:.3f}  t {t:5.1f}') for _,k,a,b,t in sorted(rows) if max(a,b)>.03]
print('từng seed:',' '.join(f"{s}:{st.mean(m(A[s],k) for k in K)-st.mean(m(B[s],k) for k in K):+.3f}" for s in S))
# lựa chọn: so số lần chọn một cách với số lần nếu bốc đều; cách đã 'đỡ' trung bình > 0,15 ở chính ván ấy
for nm,R in (('có học',A),('mốc',B)):
    o=[]
    for blk in range(3):
        got=exp=0
        for r in R.values():
            n=r['n']; good={k[3:] for k in n if k.startswith('đỡ city|') and n[k]/max(1,n.get('thử '+k[3:],1))>.15}
            for k,v in n.items():
                if k.startswith(f'chọn {blk}|city|'): _,p,x=k[5:].split('|')[0],k[5:].split('|')[2],k[5:].split('|')[3]; got+=v*(f'city|{p}|{x}' in good)
                if k.startswith(f'có {blk}|city|'): p,x=k[3:].split('|')[2],k[3:].split('|')[3]; exp+=v*(f'city|{p}|{x}' in good)
        o.append(f'{got/max(1e-9,exp):.2f}')
    print(f'{nm}: chọn cách từng đỡ thật, gấp bốc đều mấy lần, mỗi 20 năm: {" ".join(o)}')
