#!/bin/bash
# soi 25 người trong engine: bash live-dam.sh <ra> [webkit]
cd /private/tmp/city/render/wt; mkdir -p $1; S="nice -n 10 node games/city/tools/shot.mjs --dir /games/city/dev-live.html --timeout 60000 --engine ${2:-chrome}"
J='d.hold(); const F=d.folk.folk, L=d.crowd.lookOfName; const seen=new Set(), row=[]; for(const p of F){ if(p.who<0) continue; const n=L(p.id); if(seen.has(n)) continue; seen.add(n); row.push(p); } row.sort((a,b)=>L(a.id)<L(b.id)?-1:1); const cx=-24, cz=20; row.forEach((p,i)=>{ p.state=2; p.inside=-2; p.way=null; p.then=null; p.ride=-1; p.act=[1,2,2,1][i%4]; p.x=cx+(i%9)*0.95-3.8; p.z=cz-Math.floor(i/9)*1.5; p.yaw=0.25; }); d.eye.go(cx,cz-1,1); d.eye.turn(0.2); d.eye.snap(); d.speed=0; for(let i=0;i<40;i++) d.frame(1/30); return {n:row.length, ten:row.map(p=>L(p.id)).join(" ")}'
$S --size 1600x900 --par 3 $1/25-high.png "q=high&t=2289600" "$J" $1/25-dem.png "q=high" "$J" $1/25-low.png "q=low&t=2289600" "$J"
