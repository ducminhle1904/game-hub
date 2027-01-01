#!/usr/bin/env python3
# Đọc một lượt chỉnh: python3 _tools/gx.py <thư mục mốc:chế độ> <thư mục:chế độ ...>. Chỉ so trên seed cả hai cùng có. Gánh nặng: trung bình mọi vấn đề cấp thành phố, bỏ 5 năm đầu
import json,glob,sys,statistics as st
O='/private/tmp/city/civic/out/'; Y=__import__('os').environ.get('Y','60'); S0=__import__('os').environ.get('ST','modern'); N=__import__('os').environ.get('N','400')
def L(x): d,m=x.split(':'); return {int(f.split('-')[-3]):json.load(open(f)) for f in glob.glob(f'{O}{d}/{S0}-{m}-*-{N}-{Y}.json')}
V={x:L(x) for x in sys.argv[1:]}; keys=sorted({k for R in V.values() for r in R.values() for k in r['sev'] if k.startswith('city|')}); y=int(Y)
seg=lambda r,a,b: st.mean(st.mean((r['sev'].get(k) or [0]*y)[a:b] or [0]) for k in keys)
B=sys.argv[1]
for x in V:
    R=V[x]
    if not R: print(f'{x:18s} chưa có ván'); continue
    S=sorted(set(R)&set(V[B])); T=''
    if x!=B and len(S)>2:
        d=[seg(R[s],5,y)-seg(V[B][s],5,y) for s in S]; T=f'so mốc: nhẹ hơn {-100*sum(d)/sum(seg(V[B][s],5,y) for s in S):.0f}%, t {st.mean(d)/(st.stdev(d)/len(d)**.5):.1f}, {sum(i<0 for i in d)}/{len(d)} seed'
    c=[a for r in R.values() for a in r['acts'] if a['scope'][0]=='c']; q=y//4
    print(f"{x:18s} {len(R)} ván | theo quãng "+' '.join(f'{st.mean(seg(r,i*q,(i+1)*q) for r in R.values()):.3f}' for i in range(4))+f" | việc/ván {len(c)/len(R):.0f}, bỏ {sum(a['dropped'] for a in c)/max(1,len(c)):.0%} | {T}")
