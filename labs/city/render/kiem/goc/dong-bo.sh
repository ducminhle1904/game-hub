#!/bin/bash
# chép bản đang làm sang worktree thật, chỉ games/city, sau khi kiểu sạch
set -e; W=/private/tmp/city/render/wt; R=__REPO__; cd $W; node_modules/.bin/tsc -p games/city --noEmit; rsync -a --exclude node_modules games/city/ $R/games/city/; echo "đã chép $(date +%H:%M)"
