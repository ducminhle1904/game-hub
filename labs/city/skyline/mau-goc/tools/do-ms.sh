#!/usr/bin/env bash
# Đo ms mỗi khung ở năm góc, ba mức đồ hoạ, kèm hai cảnh có sẵn làm mốc. Chỉ chạy khi máy rảnh (tải dưới 6); `--ban` để đo lúc bận rồi quy đổi theo mốc trong speed.md. Cần vite ở cổng 5431.
#   do-ms.sh [--ban] [góc...]   mỗi góc chừng 20 giây, thêm 35 giây cho hai mốc; bỏ trống là cả năm góc
set -euo pipefail; cd "$(dirname "$0")/../../.."; load=$(sysctl -n vm.loadavg | awk '{print int($2)}'); ban=; [ "${1:-}" = --ban ] && { ban=1; shift; }; [ "$load" -lt 6 ] || [ -n "$ban" ] || { echo "tải máy $load, số đo sẽ sai; để sau" >&2; exit 1; }
S=.claude/skills/game-engine/scripts/scenes.mjs; O=/private/tmp/city/skyline/shots/ms
node $S http://127.0.0.1:5431 $O --only dungeon/1,homebound/camp --cost --size 1920x1080 | grep ' ms ('
[ $# -gt 0 ] || set -- thanh-pho khu-pho via-he bac-them cua-tiem
for v; do node $S http://127.0.0.1:5431 $O --only troi --cost --size 1920x1080 --add "troi=/games/city-skyline/dev-skyline.html?shot=1&view=$v&mood=dusk&q={q}" | grep ' ms (' | sed "s/troi    /$v/"; done
