G="glb=http://127.0.0.1:5412/out/thu/b.glb"; O=/private/tmp/city/render/xe/anh/thu; A=(); F=(); i=0
for r in 0 .28 .57 .85 1.13 1.42; do A+=("r$i" "$G&kit=b&show=wagon:0:1&yaw=1.57&pitch=.04&cam=5,1.1,2.1,0,1.1,2.1,30&v=2&roll=$r"); F+=("$O/r$i.png"); i=$((i+1)); done
A+=("l1" "$G&kit=b&gap=.8&show=wagon:0:0,wagon:1:0,wagon:2:0,wagon:3:0&yaw=.5&pitch=.3&far=22&y=1&fov=28" "l2" "$G&kit=c&gap=.8&show=wagon:0:4,wagon:1:4,wagon:2:4,wagon:3:4&yaw=3.7&pitch=.3&far=22&y=1&fov=28"); F+=("$O/l1.png" "$O/l2.png")
S=800x460 /tmp/cityspike/xem.sh $O "${A[@]}" | cut -c1-220 | tail -2; node /tmp/cityspike/ghep.mjs $O/_.png 2 900 517 "${F[@]}"
