#!/bin/bash
# soi ba thời trên 5421: p5421.sh <engine> <nhãn>; 12 ảnh + màn chọn
cd /tmp/cityspike/m9; export BASE=${BASE:-http://127.0.0.1:5421} GOC=${BASE:-http://127.0.0.1:5421}; e=$1; k=$2; a=(); d=()
for x in "thuoc-dia td" "hien-dai hd" "tuong-lai tl"; do set -- $x; a+=("p-$k-$2-ngay|thoi=$1&t=2203200||1200" "p-$k-$2-dem|thoi=$1&t=2232000||1200"); d+=("p-$k-$2-dt-ngay|thoi=$1&t=2203200||1200" "p-$k-$2-dt-dem|thoi=$1&t=2232000||1200"); done
nice -n 10 node soi.mjs $e 1280x800 "${a[@]}"; nice -n 10 node soi.mjs $e 390x844 "${d[@]}"; nice -n 10 node chon.mjs $e
