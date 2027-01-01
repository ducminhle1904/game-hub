#!/bin/sh
# Chép nội dung mới nhất của `world` vào bản thử. sh _tools/lay-world.sh [thư mục proto]. Hai vấn đề chờ số đo (VD_CHO) được nạp luôn vì lõi đã có số `bill` và `taxload`
cd "$(dirname "$0")/.."; P=${1:-proto}; W=../world/events; T=$P/content/world
for f in data-v2.mjs data.mjs hoc-v2.mjs su-kien-v2.mjs ten-nguoi.mjs; do cp $W/$f $T/$f; done; cp $W/vung.json $T/vung.json
sed -i '' 's/import { PM, LUAT, CT, VD, CC } from/import { PM, LUAT, CT, VD, VD_CHO, CC } from/; s/rows(VD)\.map/rows(VD + VD_CHO).map/' $T/data-v2.mjs; grep -c 'rows(VD + VD_CHO)' $T/data-v2.mjs
