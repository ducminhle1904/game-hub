#!/bin/bash
# Chép bản nháp games/city-on (lõi đang chạy) sang 5421, trả lại đường dẫn /games/city/. Giữ bản trước ở /tmp/cityspike/m9/5421-truoc
set -e; S=/private/tmp/city/render/wt/games/city-on/; D=__REPO__/games/city/; T=/tmp/cityspike/m9/len; rsync -a --delete --exclude node_modules "$S" $T/; grep -rl "games/city-on" $T --include=*.ts --include=*.html --include=*.mjs --include=*.sh | xargs sed -i '' 's#games/city-on#games/city#g'
rsync -a --exclude node_modules "$D" /tmp/cityspike/m9/5421-truoc/; rsync -ac --exclude node_modules "$T/" "$D"; diff -rq $T "$D" | grep -v node_modules || true; echo "đã chép $(date +%H:%M)"
