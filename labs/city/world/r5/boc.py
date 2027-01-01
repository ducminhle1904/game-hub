# python3 boc.py <moi.jsonl> <chuoi.jsonl> <ra.txt> <hạt>: 150 lời hai vế (40 lúc ngủ, 110 lúc thức, như mẫu lần đầu) + 60 câu bảng tin (mỗi thời 10 câu đơn, 10 chuỗi; bệnh vặt tối đa một câu mỗi thời)
import json,random,sys
a,b,o,h=sys.argv[1:]; random.seed(int(h)); L=[json.loads(l) for l in open(a)]; Z=[l for l in L if 'đang ngủ' in l['loi']]; T=[l for l in L if 'đang ngủ' not in l['loi']]
S=random.sample(Z,40)+random.sample(T,110); random.shuffle(S); out=[dict(loi=l['loi'],ev=l['ev'],loai=l['loai']) for l in S]
C=[json.loads(l) for l in open(b)]
for era in ['medieval','modern','future']:
    E=[c for c in C if c['era']==era and c['k']!='ill']; X=random.sample(E,20)
    out+=[dict(loi=c['one'],ev=c['id'],loai=c['k']) for c in X[:10]]+[dict(loi=c['text'],ev=c['id'],loai=c['k']) for c in X[10:]]
open(o,'w').write('\n'.join(f"{i+1}. {x['loi']}" for i,x in enumerate(out))+'\n'); json.dump(out,open(o.replace('.txt','-goc.json'),'w'),ensure_ascii=False); print(len(out))
