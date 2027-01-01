#!/bin/bash
# nop.sh: đo và chụp lần cuối cho vòng nhà, tuần tự, một trình duyệt một lúc. Chừng ba phút.
cd __REPO__; S=.claude/skills/game-engine/scripts/scenes.mjs; O=/private/tmp/city/skyline/nha; G="nice -n 10"
for i in 1 2 3; do for v in moc modern/thanh-pho; do [ $v = moc ] && a=(--only homebound/camp) || a=(--only nha --add "nha=/games/city-nha/dev-nha.html?shot=1&era=modern&view=thanh-pho&mood=dusk&q={q}"); echo "lượt $i $($G node $S http://127.0.0.1:5431 $O/soi/ms --levels low --cost --size 1920x1080 "${a[@]}" | grep ' ms (' | cut -c1-140)"; done; done
$G node $S http://127.0.0.1:5431 $O/soi/mo --open --only nha --levels high,low --add "nha=/games/city-nha/dev-nha.html?shot=1&era=modern&view=pho&mood=day&q={q}" | grep đứng | cut -c1-200
$O/anh.sh; cd games/city-nha; $G node tools/so.mjs $O/anh/so-low.jpg low | tail -1; $G node tools/so.mjs $O/anh/so-high.jpg high | tail -1; uptime
