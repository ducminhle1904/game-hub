#!/usr/bin/env bash
# Đo ms mỗi khung ở ba mức đồ hoạ, 1920 x 1080, kèm hai cảnh có sẵn làm mốc. Chỉ tin khi máy rảnh (tải dưới 6); `--ban` để đo lúc bận rồi quy đổi theo mốc trong speed.md. Cần vite ở cổng 5431.
#   do-ms.sh [--ban] [thời/góc...]   mỗi góc chừng 15 giây, hai mốc 30 giây. Mặc định: modern/via-he modern/khu modern/thanh-pho future/pho
set -euo pipefail; cd "$(dirname "$0")/../../.."; load=$(sysctl -n vm.loadavg | awk '{print int($2)}'); ban=; [ "${1:-}" = --ban ] && { ban=1; shift; }; [ "$load" -lt 6 ] || [ -n "$ban" ] || { echo "tải máy $load, số đo sẽ sai; để sau" >&2; exit 1; }
S=.claude/skills/game-engine/scripts/scenes.mjs; O=/private/tmp/city/skyline/nha/soi/ms; [ $# -gt 0 ] || set -- moc modern/via-he modern/khu modern/thanh-pho future/pho
for v; do if [ "$v" = moc ]; then node $S http://127.0.0.1:5431 $O --only dungeon/1,homebound/camp --cost --size 1920x1080 | grep ' ms ('; else node $S http://127.0.0.1:5431 $O --only nha --cost --size 1920x1080 --add "nha=/games/city-nha/dev-nha.html?shot=1&era=${v%/*}&view=${v#*/}&mood=dusk&q={q}" | grep ' ms (' | sed "s#nha                 #$(printf '%-20s' "$v")#"; fi; done
