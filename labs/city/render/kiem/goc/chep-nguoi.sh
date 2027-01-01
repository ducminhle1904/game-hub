#!/bin/bash
# chép người của art sang bản thử, kiểm các khối hàng bằng nhau
cd __REPO__; for k in b c; do cp /private/tmp/city/art/nguoi/muc-$k/* games/city/assets/nguoi/$k/; python3 - games/city/assets/nguoi/$k <<'P'
import json,os,sys
p=sys.argv[1]; d=json.load(open(p+'/people.json')); r=sorted({v['rows'] for v in d['looks'].values()}|{d['height']}); print(p, 'khớp' if os.path.getsize(p+'/people.bin')==d['width']*d['height']*8 and len({b-a for a,b in zip(r,r[1:])})==1 else 'LỆCH', r)
P
done
