#!/bin/bash
# pho.sh <cột> <rộng> <cao> tên=query ... : một trình duyệt, chụp trang thành phố, ghép vào _.png
cd __REPO__; O=/private/tmp/city/render/xe/anh/thu; C=$1; W=$2; H=$3; shift 3; A=(); F=(); for x in "$@"; do n=${x%%=*}; A+=("$O/$n.png" "hud=0&${x#*=}" "${JS:--}"); F+=("$O/$n.png"); done
nice -n 10 node games/city/tools/shot.mjs --size ${S:-1280x720} "${A[@]}" | cut -c1-${L:-260}; node /tmp/cityspike/ghep.mjs $O/_.png $C $W $H "${F[@]}"
