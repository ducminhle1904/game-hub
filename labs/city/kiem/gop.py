import json,os,statistics as st,sys
A='/private/tmp/city/civic/out/'; B='/private/tmp/city/kiem/civic/out/'; K='/private/tmp/city/kiem/civic-kbo/out/'
def load(d,m,s):
    p=f'{d}modern-{m}-{s}-400-60.json'; return json.load(open(p)) if os.path.exists(p) else None
R={}
for s in range(1,21):
    for m in('off','blind','learn'): R[m,s]=load(A,m,s)
    R['kbo',s]=load(K,'learn',s)
for s in range(7001,7007):
    for m in('off','blind','learn'): R[m,s]=load(B,m,s)
    R['kbo',s]=load(K,'learn',s)
keys=sorted({k for r in R.values() if r for k in r['sev'] if k.startswith('city|')})
mean=lambda r,k: st.mean((r['sev'].get(k) or [0])[5:] or [0])
tot=lambda r: st.mean(mean(r,k) for k in keys)
def cmp(a,b,S,f=tot,n=''):
    S=[s for s in S if R[a,s] and R[b,s]]
    if len(S)<3: return
    x=[f(R[a,s]) for s in S]; y=[f(R[b,s]) for s in S]; d=[p-q for p,q in zip(x,y)]
    t=st.mean(d)/(st.stdev(d)/len(d)**.5); print(f'{n}{a} so {b}: {st.mean(x):.4f} / {st.mean(y):.4f}, nhẹ hơn {100*(st.mean(y)-st.mean(x))/st.mean(y):.0f}%, t {t:.1f}, hơn ở {sum(v<0 for v in d)}/{len(d)}')
old=list(range(1,21)); new=list(range(7001,7007))
for name,S in(('seed cũ',old),('seed lạ',new),('gộp',old+new)):
    print('==',name)
    for a,b in(('learn','off'),('learn','blind'),('blind','off'),('kbo','learn'),('kbo','blind'),('kbo','off')): cmp(a,b,S)
    for k in keys:
        if 'birth' in k or 'child' in k or 'road' in k or 'late' in k: cmp('learn','off',S,lambda r,k=k:mean(r,k),k+' ')
