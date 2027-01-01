#!/bin/bash
# wt2 -> 5421 (người dùng xem). Giữ bản trước ở m9/5421-truoc-b; lùi lại: rsync -ac --delete 5421-truoc-b/ vào games/city/
set -e; S=/private/tmp/city/render/wt2/games/city/; D=__REPO__/games/city/
[ -d /tmp/cityspike/m9/5421-truoc-b ] || rsync -a --exclude node_modules "$D" /tmp/cityspike/m9/5421-truoc-b/
rsync -ac --exclude node_modules "$S" "$D"; diff -rq --exclude node_modules "$S" "$D" && echo "5421 = wt2, lúc $(date +%H:%M)"
