#!/bin/bash
# bo.sh [bậc] : chụp cả bộ xe hai phía, ghép vào _.png
L=${1:-0}; K=${2:-b}; O=/private/tmp/city/render/xe/anh/thu; A=(); F=(); for x in sedan:$L:4:0:7 police:$L:0:2:7 taxi:$L:0:0:7 ambulance:$L:0:2:9.5 schoolbus:$L:0:0:14 pod:$L:3:0:6.5; do IFS=: read n l c f d <<<"$x"; for y in .65:.2:t 3.85:.28:s; do IFS=: read yaw p k <<<"$y"; A+=("$n-$k" "kit=$K&show=$n:$l:$c:$f&far=$d&yaw=$yaw&pitch=$p&fov=28"); F+=("$O/$n-$k.png"); done; done
S=900x460 /tmp/cityspike/xem.sh $O "${A[@]}" | grep -v "tam giác" | grep -E "ERROR|không có" | sort | uniq -c | head -5; node /tmp/cityspike/ghep.mjs $O/_.png 2 900 460 "${F[@]}"
