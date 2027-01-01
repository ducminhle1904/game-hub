#!/bin/bash
cd /private/tmp/city/render/wt/games/city/tools; L=/private/tmp/city/render/ghep/do
run(){ n=$1; shift; { echo "# $* | $(date '+%F %T') | $(uptime | sed 's/.*load/load/')"; nice -n 10 node "$@"; echo "# mã thoát $? | $(date +%T)"; } > $L/v7-$n.txt 2>&1; }
run dung-nguoi live-dung-nguoi.mjs
run the live-the.mjs
run xe live-xe.mjs
run nhip live-nhip.mjs
run dem-chrome live-dem.mjs
run dem-webkit live-dem.mjs --engine webkit
echo xong
