#!/bin/bash
# chụp bộ trước/sau vòng 6: bash r6-anh.sh <thư mục ra> [tên cảnh...] ; E=webkit đổi nhân
cd /private/tmp/city/render/wt; O=$1; shift; mkdir -p $O; ONLY=" $* "; E=${E:-chrome}
TO='const nap=()=>new Promise(f=>setTimeout(f,0)), to=async(T)=>{ d.hold(); d.speed=1; while(d.clock<T-1e-6){ const s=Math.min(3,T-d.clock); while(d.clock+s>d.have+1e-6){ d.play(0); await nap(); } d.play(s/30); } }, live=async(n)=>{ for(let i=0;i<n;i++){ while(d.clock+1>d.have){ d.play(0); await nap(); } d.frame(1/30); if(i%8===0) await nap(); } };'
CR='const sc=d.scenes().find(k=>k.kind==="crash"); d.goScene(sc); d.eye.snap(); await live(120);'
FI='const sc=d.scenes().find(k=>k.kind==="fire"); d.goScene(sc); d.eye.snap(); await live(150);'
EAT='const c={}; for(const p of d.folk.folk) if(p.state===0&&p.inside>=0) c[p.inside]=(c[p.inside]??0)+1; const h=d.map.buildings.filter(b=>b.kind==="eatery"||b.kind==="tavern").sort((x,y)=>(c[y.id]??0)-(c[x.id]??0))'
A=(); D=(); P=()
add(){ [[ "$ONLY" == "  " || "$ONLY" == *" $2 "* ]] || return 0; if [ $1 = pc ]; then P+=("$O/$2.png" "$3" "$TO $4"); else D+=("$O/$2.png" "$3" "$TO $4"); fi; }
add pc dem-nan "q=high&t=2232210&z=0.8" "await to(2233400); $CR"
add pc dem-cuuho "q=high&t=2232210&z=0.8" "await to(2234300); $CR"
add pc dem-pho "q=high&t=2234700&z=0.72&x=-24&z0=14" "await live(60);"
add pc nha-hang "q=high&z=0.5" "await live(20); $EAT; d.openHouse(h[0].id); d.eye.snap(); await live(150); return {h:h[0].id,n:c[h[0].id]}"
add pc nha-hang2 "q=high&z=0.5" "await live(20); $EAT; d.openHouse(h[1].id); d.eye.snap(); await live(150); return {h:h[1].id,n:c[h[1].id]}"
add pc mai-ngay "q=high&t=2202000&z=0.3" "await live(30);"
add pc mai-tp "q=high&t=2202000&z=0.05" "await live(30);"
add pc mua-ngay "q=high&t=2289600&z=0.78&x=-24&z0=14" "await live(150);"
add pc mua-dem "q=high&t=2322000&z=0.72&x=-24&z0=14" "await live(150);"
add pc tuyet "q=high&t=3067200&z=0.6&x=-24&z0=14" "await live(150);"
add pc chay "q=high&t=7596300&z=0.7" "await to(7596348+420); $FI"
add dt dt-dem "q=low&t=2232210&z=0.8" "await to(2234300); $CR"
add dt dt-nan "q=low&t=2232210&z=0.8" "await to(2233400); $CR"
add dt dt-mua "q=low&t=2289600&z=0.72&x=-24&z0=14" "await live(150);"
S="nice -n 10 node games/city/tools/shot.mjs --dir /games/city/dev-live.html --timeout 100000 --engine $E --base ${BASE:-http://127.0.0.1:5411}"
[ ${#P[@]} -gt 0 ] && $S --size 1280x720 --par 4 "${P[@]}"; [ ${#D[@]} -gt 0 ] && $S --size 390x844 --dpr 2 --par 2 "${D[@]}"; true
