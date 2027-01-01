#!/bin/bash
# chụp các màn của bản ghép: bash live-man.sh <thư mục ra> [webkit]
cd /private/tmp/city/render/wt; O=$1; E=${2:-chrome}; mkdir -p $O; S="nice -n 10 node games/city/tools/shot.mjs --dir /games/city/dev-live.html --timeout 60000 --engine $E"
W='await new Promise(f=>setTimeout(f,'
$S --size 1440x900 --par 3 $O/pho-ngay.png "q=high&t=2289600&z=0.3" "$W 2500));" \
  $O/nguoi.png "q=high&t=2289600&z=0.55" "$W 1500)); const p=d.folk.folk.filter(p=>p.state===1&&p.who>=0&&p.age>16&&p.unit<0&&p.n>1).sort((a,b)=>b.path[b.n*4-2]-a.path[a.n*4-2])[0]; d.pick(p.who); $W 4500)); return {who:p.who}" \
  $O/nha.png "q=high&z=0.5" "$W 1500)); const c={}; for(const p of d.folk.folk) if(p.state===0&&p.inside>=0) c[p.inside]=(c[p.inside]??0)+1; const h=d.map.buildings.filter(b=>b.kind==='eatery'||b.kind==='tavern').sort((x,y)=>(c[y.id]??0)-(c[x.id]??0))[0]; d.openHouse(h.id); $W 3500)); return {h:h.id,k:h.kind,n:c[h.id]}" \
  $O/viec.png "q=high&t=2289600&z=0.55" "$W 1500)); const p=d.folk.folk.find(p=>p.state===0&&p.who>=0&&p.inside>=0&&d.map.buildings[p.inside].kind==='office'); d.pick(p.who); $W 4500)); return {who:p.who}"
$S --size 390x844 --dpr 2 --par 3 $O/dt-pho.png "q=low&t=2289600&z=0.35" "$W 1500));" $O/dt-visao.png "q=low&z=0.4" "$W 800)); await d.askWhy(d.rows()[1].ev); $W 900));" \
  $O/dt-nguoi.png "q=low&t=2289600&z=0.55" "$W 1500)); const p=d.folk.folk.filter(p=>p.state===1&&p.who>=0&&p.age>16&&p.unit<0&&p.n>1).sort((a,b)=>b.path[b.n*4-2]-a.path[a.n*4-2])[0]; d.pick(p.who); $W 4500));"
