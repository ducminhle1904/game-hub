#!/bin/bash
# Kiểm trang cũ và trang live sau khi đụng mã chung, ba nhánh song song, log v9-*
cd /private/tmp/city/render/wt/games/city/tools; L=/private/tmp/city/render/ghep/do
run(){ n=$1; shift; { echo "# $* | $(date '+%F %T') | $(uptime | sed 's/.*load/load/')"; nice -n 10 node "$@"; echo "# mã thoát $? | $(date +%T)"; } > $L/v9-$n.txt 2>&1; }
(run dung-nguoi live-dung-nguoi.mjs) & (run dem-chrome live-dem.mjs) & (cd /tmp/cityspike/m7; nice -n 10 node city.mjs; cd - >/dev/null; run dem-webkit live-dem.mjs --engine webkit) & wait
tail -n 6 $L/v9-dung-nguoi.txt; echo; tail -n 7 $L/v9-dem-chrome.txt | cut -c1-260; echo; tail -n 7 $L/v9-dem-webkit.txt | cut -c1-260
