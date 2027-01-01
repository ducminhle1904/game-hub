#!/usr/bin/env python3
# Bảng gốc × cách chữa từ out/goc/<vấn đề>.jsonl: python3 _tools/goc.py <vấn đề> [ngưỡng mức đầu]. 'hơn' = phần đỡ thêm so với bản không làm gì cùng thành phố, tính trên mức đầu, lấy trung bình mùa 9 tới 12
import json,sys,statistics as st,collections
q=sys.argv[1]; lo=float(sys.argv[2]) if len(sys.argv)>2 else 0.1; L=[json.loads(x) for x in open(f'/private/tmp/city/civic/out/goc/{q}.jsonl')]
now=lambda r: st.mean(r['at'][8:12]); base={(r['start'],r['seed'],r['scene']):r for r in L if not r['rem']}; T=collections.defaultdict(list)
for r in L:
    b=base[(r['start'],r['seed'],r['scene'])]
    if r['rem'] and b['before']>=lo: T[(r['scene'],r['rem'])].append(((now(b)-now(r))/max(.15,b['before']), (b['before']-now(r))/max(.15,b['before'])>.2, (b['before']-now(b))/max(.15,b['before'])>.2, r['made']))
for s in dict.fromkeys(r['scene'] for r in L):
    B=[r for k,r in base.items() if k[2]==s]; H=[r for r in B if r['before']>=lo]
    if not H: print(f'\n[{s}] không thành phố nào khổ tới {lo}'); continue
    R=collections.Counter(); [R.update(r['roots']) for r in H]; print(f"\n[{s}] {len(H)}/{len(B)} thành phố khổ, mức đầu {st.mean(r['before'] for r in H):.2f}, không làm gì thì còn {st.mean(now(r) for r in H):.2f} | gốc "+' '.join(f'{k} {v/len(H):.2f}' for k,v in R.most_common()))
    for (a,rem),v in sorted(T.items(),key=lambda x:-st.mean(i[0] for i in x[1])):
        if a==s: print(f"   {rem:14s} {len(v):2d} lần  đỡ thêm {100*st.mean(i[0] for i in v):+4.0f}% ± {100*(st.stdev([i[0] for i in v])/len(v)**.5 if len(v)>1 else 0):.0f}   chữa được {100*st.mean(i[1] for i in v):3.0f}% / tự khỏi {100*st.mean(i[2] for i in v):3.0f}%"+('' if min(i[3] for i in v) else '  (có lần không làm được)'))
