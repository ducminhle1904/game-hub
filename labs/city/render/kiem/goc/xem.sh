#!/bin/bash
# xem.sh <thư mục ra> <tên> <query> [<tên> <query>...] : một trình duyệt, chụp lần lượt phòng xem xe
cd __REPO__; O=$1; shift; mkdir -p $O; A=(); while [ $# -gt 1 ]; do A+=("$O/$1.png" "hud=${HUD:-0}&$2" "${JS:--}"); shift 2; done
nice -n 10 node games/city/tools/shot.mjs --dir /games/city/dev-xe.html --size ${S:-900x500} "${A[@]}"
