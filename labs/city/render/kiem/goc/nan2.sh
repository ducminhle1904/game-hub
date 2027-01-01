cd /private/tmp/city/render/wt
eval "$(sed -n '/^TO=/,/^CR=/p' /tmp/cityspike/r6-anh.sh)"
A=(); for y in 0 1.6 3.1 4.7; do A+=("/tmp/cityspike/v$y.png" "q=high&t=2232210&z=0.8" "$TO await to(2233400); $CR const p=d.folk.of(sc.down[0]), a=d.crowd.at; d.eye.go(a[p.id*3],a[p.id*3+2],0.98); d.eye.turn($y); d.eye.snap(); await live(3); return [a[p.id*3],a[p.id*3+2],p.act,p.yaw,p.state,p.scene]"); done
nice -n 10 node games/city/tools/shot.mjs --dir /games/city/dev-live.html --timeout 60000 --engine chrome --base http://127.0.0.1:5411 --size 900x600 --par 4 "${A[@]}"
