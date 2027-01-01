#!/bin/bash
# Đo ms, lệnh vẽ, tam giác ở bốn mức zoom, xen với cảnh mốc dungeon/3: bench.sh <thư mục ra> [cổng] [số người...]
cd "$(dirname "$0")/../../.."; O=${1:?thư mục ra}; P=${2:-5411}; shift 2; mkdir -p "$O"
for n in ${@:-1000 2500}; do
  m=$([ "$n" = 1000 ] && echo 150 || echo 400); add=""; for z in 0 0.33 0.66 1; do add="$add${add:+;;}z$z=/games/city/dev-city.html?map=modern&n=$n&m=$m&z=$z&hud=0&q={q}"; done
  for c in "1 high" "1 medium" "1 low" "2 high"; do set -- $c; echo "== $n người, dpr $1, $2, tải $(uptime | sed 's/.*averages: //')"; node games/city/tools/cost.mjs http://127.0.0.1:$P "$O/$n-$2-d$1" --only "z,dungeon/3" --add "$add" --levels $2 --cost --size 1920x1080 --dpr $1 | grep -v "Mở ảnh"; done
done
