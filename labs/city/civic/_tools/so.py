#!/usr/bin/env python3
# So các biến thể trên cùng seed. python3 _tools/so.py [năm] [xuất phát] [người] [--chi-tiet a,b]. Gốc: off, blind, learn ở out/ (và kiem/civic/out cho seed 7001..7006 khi 60 năm)
import json,os,sys,statistics as st,glob
a=[x for x in sys.argv[1:] if not x.startswith('--')]; Y=a[0] if a else '60'; S0=a[1] if len(a)>1 else 'modern'; N=a[2] if len(a)>2 else '400'
O='/private/tmp/city/civic/out/'; K='/private/tmp/city/kiem/civic/out/'
def files(d): return {int(os.path.basename(f).split('-')[2]):f for f in glob.glob(d)}
V={}
def add(name,pats):
    F={}
    for p in pats: F.update(files(p))
    if F: V[name]={s:json.load(open(f)) for s,f in F.items()}
base=os.environ.get('BASE','')
for m in ('off','blind','learn'): add(m,[f'{O}{base}{S0}-{m}-*-{N}-{Y}.json']+([f'{K}{S0}-{m}-*-{N}-{Y}.json'] if not base and Y=='60' else []))
for d in sorted(glob.glob(O+'*/')):
    t=os.path.basename(d[:-1])
    for m in ('off','blind','learn'):
        add(t+('' if m=='learn' else ':'+m),[f'{d}{S0}-{m}-*-{N}-{Y}.json'])
keys=sorted({k for r in V.values() for x in r.values() for k in x['sev'] if k.startswith('city|')})
mean=lambda r,k: st.mean((r['sev'].get(k) or [0])[5:] or [0])
tot=lambda r: st.mean(mean(r,k) for k in keys)
def line(p,q,f=tot):
    S=sorted(set(V[p])&set(V[q]))
    if len(S)<3: return None
    x=[f(V[p][s]) for s in S]; y=[f(V[q][s]) for s in S]; d=[i-j for i,j in zip(x,y)]; sd=st.stdev(d) or 1e-9
    return f'{st.mean(x):.4f} / {st.mean(y):.4f} nhẹ hơn {100*(st.mean(y)-st.mean(x))/max(1e-6,st.mean(y)):4.0f}%  t {st.mean(d)/(sd/len(d)**.5):5.1f}  {sum(i<0 for i in d)}/{len(d)}'
print(f'{S0} {N} người {Y} năm; {len(keys)} vấn đề')
for v in V:
    for q in ('blind','learn','off'):
        if v!=q and q in V and not (v in('off','blind') and q=='learn') and not (v=='off'):
            l=line(v,q)
            if l: print(f'{v:16s} so {q:6s} {l}')
for x in sys.argv[1:]:
    if x.startswith('--chi-tiet='):
        p,q=x.split('=')[1].split(',')
        for k in keys:
            l=line(p,q,lambda r,k=k:mean(r,k))
            if l and max(float(l.split()[0]),float(l.split()[2]))>.02: print(f'  {k:22s} {l}')
