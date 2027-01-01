#!/usr/bin/env python3
# Vấn đề tự khỏi bao nhiêu phần trăm? Mỗi việc cấp thành phố đã làm được ghép với mọi lúc ở các ván KHÔNG CHỮA mà cùng vấn đề ấy, mức trước khi làm lệch không quá 0,1, đã kéo dài cùng cỡ (dưới hay trên 2 năm).
# Rồi áp đúng cách chấm của `judge`: trước = 0,25 mức năm vừa rồi + 0,75 trung bình tới ba năm; sau = mức năm cuối, đo ở năm làm + độ trễ + 2; đỡ trên 0,2 là 'chữa được', sai số đọc ±0,125.
# python3 _tools/tu-khoi.py [thư mục không chữa] [thư mục có chữa ...]
import json,glob,sys,collections,random,statistics as st
O='/private/tmp/city/civic/out/'; off=sys.argv[1] if len(sys.argv)>1 else 'cham-off'; on=sys.argv[2:] or ['cham-moc','cham-mocbo','cham-hoc']; REM=json.load(open(O+'rem.json')); D={k:v['d'] for k,v in REM['o'].items()}
def L(s,y): # mức trung bình của năm vừa qua, tính tới lúc y
    i=int(y); f=y-i; a=s[i-1] if 1<=i<=len(s) else (s[0] if i<1 else s[-1]); b=s[i] if i<len(s) else s[-1]; return a*(1-f)+b*f
def before(s,y,age):
    n=max(1,min(3,int(age)+1)); return .25*L(s,y)+.75*st.mean(L(s,max(0,y-k)) for k in range(n))
def win(s,y,b,d): # xác suất judge nói 'chữa được'
    g=(b-L(s,y+d+2))/max(.15,b); return min(1,max(0,(g+.125-.2)/.25)),g
C=collections.defaultdict(list); nS=0
for f in glob.glob(f'{O}{off}/modern-off-*.json'):
    r=json.load(open(f)); nS+=1
    for k,s in r['sev'].items():
        if not k.startswith('city|'): continue
        s=s+[0]*(60-len(s)); on0=None
        for q in range(4,240):
            y=q/4; l=L(s,y)
            if on0 is None and l>.16: on0=y
            if on0 is not None and l<.05: on0=None
            if on0 is not None and l>.08: C[k[5:]].append((before(s,y,y-on0),y-on0>2,s,y))
T=collections.defaultdict(list); miss=0
for d in on:
    for f in glob.glob(f'{O}{d}/modern-*.json'):
        r=json.load(open(f)); sd=int(f.split('-')[-3]); N=[n for n in r['named'] if n['scope']=='c']
        for a in r['acts']:
            if a['scope']!='c' or a['got'] not in('worked','failed','meh') or a['rem'] not in D: continue
            t=[n['y'] for n in N if n['prob']==a['prob'] and n['y']<=a['y']]; age=a['y']-t[-1] if t else 0; s=r['sev'].get('city|'+a['prob']); dl=D[a['rem']]
            if not s or a['y']+dl+2>60: continue
            s=s+[0]*(60-len(s)); b=before(s,a['y'],age); m=[win(x[2],x[3],x[0],dl) for x in C[a['prob']] if abs(x[0]-b)<=.1 and x[1]==(age>2) and x[3]+dl+2<=60]
            if len(m)<8: miss+=1; continue
            T[a['prob'],a['rem']].append((sd,a['got']=='worked',win(s,a['y'],b,dl)[0],st.mean(x[0] for x in m),win(s,a['y'],b,dl)[1],st.mean(x[1] for x in m)))
A=[x for v in T.values() for x in v]; print(f'{nS} ván không chữa, {len(A)} việc ghép được, {miss} việc không có lúc nào giống ở ván không chữa')
print(f'chung: judge nói chữa được {st.mean(x[1] for x in A):.0%}, tính lại theo số đo năm {st.mean(x[2] for x in A):.0%}, tự khỏi {st.mean(x[3] for x in A):.0%}'); random.seed(1)
def diff(v): # chênh so với tự khỏi, sai số bằng rút lại theo seed
    S=collections.defaultdict(list); [S[x[0]].append(x[1]-x[3]) for x in v]; K=list(S); e=st.mean(x[1]-x[3] for x in v)
    B=[]; 
    for _ in range(400): q=[y for k in random.choices(K,k=len(K)) for y in S[k]]; B.append(st.mean(q))
    return e,(st.stdev(B) if len(K)>1 else 9)
P=collections.defaultdict(list); [P[p].append(r) for p,r in T]
for p in sorted(P,key=lambda p:-sum(len(T[p,r]) for r in P[p])):
    v=[x for r in P[p] for x in T[p,r]]; 
    if len(v)<12: continue
    print(f"\n{p} ({REM['p'][p]}): {len(v)} việc, chữa được {st.mean(x[1] for x in v):.0%}, tự khỏi {st.mean(x[3] for x in v):.0%}")
    for r in sorted(P[p],key=lambda r:-len(T[p,r])):
        w=T[p,r]
        if len(w)<5: continue
        e,se=diff(w); print(f"  {r:16s} {len(w):3d} việc  chữa được {st.mean(x[1] for x in w):4.0%}  tự khỏi {st.mean(x[3] for x in w):4.0%}  hơn {100*e:+4.0f} ± {100*se:.0f} điểm  {'HƠN' if e>2*se else 'KÉM' if e<-2*se else '-'}")
