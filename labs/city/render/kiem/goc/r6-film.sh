#!/bin/bash
# soi nháy, khựng, lệch nhịp của lửa và đèn còi: r6-film.sh <chay|coi> <thư mục ra>
F=__REPO__/.claude/skills/game-vfx/scripts/film.mjs; cd /private/tmp/city/render/wt; O=$2; mkdir -p $O; B=${BASE:-http://127.0.0.1:5411}
prep(){ echo "(window.__prep ??= (async()=>{ while(document.title!=='ready') await new Promise(f=>setTimeout(f,50)); const d=window.dev, nap=()=>new Promise(f=>setTimeout(f,0)), T=$1; d.hold(); d.speed=1; let went=false; while(d.clock<T){ while(d.clock+1.2>d.have){ d.play(0); await nap(); } if(d.clock<T-240) d.play(1/10); else d.frame(1/30); if(!went){ const s=d.scenes().find(k=>k.kind==='$2'); if(s){ went=true; d.goScene(s); d.eye.snap(); } } } const u=d.fx.update; window.__on=false; d.fx.update=(v)=>{ u.call(d.fx,v); const on=window.__on; d.fx.group.visible=on; if(!on){ d.U.uGlowN.value=0; d.U.uSootN.value=0; } }; d.run(); window.__ok=1; })(), window.__ok===1)"; }
case $1 in
 chay) U="$B/games/city/dev-live.html?q=high&t=7596300&z=0.7"; R="$(prep 7597140 fire)";;
 coi) U="$B/games/city/dev-live.html?q=high&t=2232210&z=0.8"; R="$(prep 2234300 crash)";;
esac
nice -n 10 node $F "$U" $O/$1 --ready "$R" --do "window.__on=true" --len ${LEN:-2.4} --warm 0.2 --rates ${RATES:-30,144} --full
