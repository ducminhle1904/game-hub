#!/bin/bash
# soi.sh <chrome|webkit>: scenes.mjs ở cả năm thời, ba mức, mỗi máy chừng 40 giây
cd __REPO__; S=.claude/skills/game-engine/scripts/scenes.mjs; O=/private/tmp/city/skyline/nha/soi; E=${1:-chrome}; x=0
for v in "era=medieval&mood=night&view=pho" "phase=1&mood=day&view=khu" "phase=2&mood=night&view=pho" "era=modern&mood=dusk&view=via-he" "era=future&mood=day&view=thanh-pho"; do n=${v%%&*}; r=$(nice -n 10 node $S http://127.0.0.1:5431 $O/$E-${n#*=} $([ $E = webkit ] && echo --engine webkit) --only nha --add "nha=/games/city-nha/dev-nha.html?shot=1&$v&q={q}" 2>&1) || x=1; echo "$r" | grep -v "Mở ảnh\|^ *$" | cut -c1-200 | sed "s/^/$E $n /"; echo "$r" | grep -o "[0-9]* cảnh, .*lỗi" | sed "s/^/$E $n /"; done; exit $x
