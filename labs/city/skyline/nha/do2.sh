#!/bin/bash
cd __REPO__; S=.claude/skills/game-engine/scripts/scenes.mjs; O=/private/tmp/city/skyline/nha/soi/ms
for i in 1 2 3; do for v in moc future/pho modern/thanh-pho; do [ $v = moc ] && a=(--only homebound/camp) || a=(--only nha --add "nha=/games/city-nha/dev-nha.html?shot=1&era=${v%/*}&view=${v#*/}&mood=dusk&q={q}"); echo "lượt $i $v $(nice -n 10 node $S http://127.0.0.1:5431 $O --levels high,medium,low --cost --size 1920x1080 "${a[@]}" | grep ' ms (' | awk -F'|' '{split($1,a," "); print a[1], $3}' | tr '\n' ';')"; done; done; uptime
