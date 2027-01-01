#!/bin/sh
# go.sh <nhãn> <số ngày một năm> <WARM> : 4 ván song song rồi gộp
cd __REPO__
for s in 1 2 3 4; do YD=$2 WARM=$3 pnpm --silent --filter @hub/server exec tsx /private/tmp/city/world/r2/boards.ts $s 40 > /private/tmp/city/world/r2/out/$1-$s.json & done; wait
node /private/tmp/city/world/r2/agg.mjs /private/tmp/city/world/r2/out/$1-*.json
