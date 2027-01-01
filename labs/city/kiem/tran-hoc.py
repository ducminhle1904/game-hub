# Trần của việc học: nếu biết trước cách tốt nhất thì hơn bốc đại bao nhiêu. Chọn cách trên nửa số seed, chấm trên nửa kia, để khỏi tự khen
import json,glob,collections,random,statistics as st
R={}
for d in('cham-moc','cham-mocbo','cham-hoc'):
    for f in glob.glob(f'/private/tmp/city/civic/out/{d}/modern-*.json'): R[d,int(f.split('-')[-3])]=json.load(open(f))['acts']
al=[(s,a) for (d,s),A in R.items() for a in A if a['scope'][0]=='c']
print('việc cấp thành phố',len(al),collections.Counter(a['got'] for _,a in al))
ok=lambda a: a['got']=='worked'
done=[(s,a) for s,a in al if a['got'] not in('','open','pending',None)]
P=collections.defaultdict(lambda:collections.defaultdict(list))
for s,a in done: P[a['prob']][a['rem']].append((s,ok(a)))
for p,M in sorted(P.items(),key=lambda x:-sum(len(v) for v in x[1].values()))[:9]:
    print(p,sum(len(v) for v in M.values()),' '.join(f"{r}:{sum(o for _,o in v)}/{len(v)}" for r,v in sorted(M.items(),key=lambda x:-len(x[1]))))
random.seed(1); S=sorted({s for s,_ in done}); best=[];avg=[]
for _ in range(400):
    h=set(random.sample(S,len(S)//2)); b=n=0; g=0
    for p,M in P.items():
        tr={r:[o for s,o in v if s in h] for r,v in M.items()}; te={r:[o for s,o in v if s not in h] for r,v in M.items()}
        c=[r for r in M if len(tr[r])>=4 and len(te[r])>=2]
        if len(c)<2: continue
        k=max(c,key=lambda r:st.mean(tr[r])); w=sum(len(te[r]) for r in c); b+=w*st.mean(te[k]); g+=w*st.mean(st.mean(te[r]) for r in c); n+=w
    if n: best.append(b/n); avg.append(g/n)
print(f'chữa được: bốc đại {st.mean(avg):.0%}, biết trước cách tốt nhất {st.mean(best):.0%}')
for d in('cham-moc','cham-mocbo','cham-hoc'):
    A=[a for (dd,s),X in R.items() if dd==d for a in X if a['scope'][0]=='c' and a['got'] not in('','open','pending',None)]
    print(d,len(A),f"chữa được {sum(map(ok,A))/len(A):.0%}",'theo quãng',[f"{sum(map(ok,B))/max(1,len(B)):.0%} ({len(B)})" for B in ([a for a in A if i*15<=a['y']<(i+1)*15] for i in range(4))])
