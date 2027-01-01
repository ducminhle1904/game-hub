#!/usr/bin/env python3
# Ván có khoẻ không: dân, bậc thời kỳ, món hỏng và mất, lỗi trạng thái. python3 _tools/khoe.py <thư mục ...>
import json,glob,sys
for d in sys.argv[1:]:
    for f in sorted(glob.glob(f'/private/tmp/city/civic/out/{d}/*.json'),key=lambda f:(f.split('-')[-4],int(f.split('-')[-3]))):
        r=json.load(open(f)); h=r['hist']; n=r['n']; P=[x['pop'] for x in h]; top=drop=0; back=0; low=9
        for x in h:
            if x['idx']>=top: top=x['idx']
            if top-x['idx']>drop: drop=top-x['idx']
        k=lambda s:n.get(s,0)
        print(f"{d} {r['mode']:5s} seed {r['seed']}: dân {P[0]}, thấp nhất {min(P)}, cuối {P[-1]} | bậc {h[0]['idx']:.2f} tới {h[-1]['idx']:.2f}, lùi nhiều nhất {drop:.2f} | mất nghề chính {k('mất nghề chính')}, hỏng dần {k('món hỏng dần')}, mất {k('mất nghề')}, dựng lại {k('dựng lại món đã hỏng')} | quỹ thấp nhất {min(x['cash'] for x in h):.0f} | lỗi {len(r['bad'])} {r['bad'][:1]}")
