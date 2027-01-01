#!/bin/bash
# thu-chay.sh: bàn giao đúng như gui-render.md lên bản clone mã đang sống của render, chạy vite của họ ở cổng 5433, mở trang game thật hai mức và mở mái ba nhà. Không đụng cây thật.
S=__REPO__/games/city-nha; W=/private/tmp/city/render/wt; D=$(mktemp -d)
for x in games packages apps tsconfig.base.json package.json vite.config.ts pnpm-workspace.yaml; do cp -Rc $W/$x $D/; done; ln -s "$(cd $W/node_modules && pwd -P)" $D/node_modules; C=$D/games/city/client/src
for f in build/bay build/do build/trong render/nha render/trong; do cp $S/client/src/$f.ts $C/nha/$f.ts; done; cp $S/assets/do.bin $D/games/city/assets/cang/; node /private/tmp/city/skyline/do-nha2/va/va.mjs $C || exit 1
cat > $D/v.config.ts <<V
import base from './vite.config.ts'; export default { ...(base as any), cacheDir: '$D/.vite', server: { ...(base as any).server, port: 5433, strictPort: true, hmr: false, watch: null } };
V
cd $D; nice -n 10 node node_modules/vite/bin/vite.js --config v.config.ts --configLoader runner > $D/vite.log 2>&1 & P=$!
for i in $(seq 25); do sleep 0.4; [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:5433/games/city/dev-city.html)" = 200 ] && break; done; r=0
sed 's/5432/5433/; s#/tmp/live-#/tmp/nha2/live-#' /private/tmp/city/skyline/do-nha/live.mjs > /tmp/nha2/live.mjs; nice -n 10 node /tmp/nha2/live.mjs || r=1
sed 's/5432/5433/g' $S/tools/mo-do.mjs > $S/tools/mo-do-5433.tmp.mjs; nice -n 10 node $S/tools/mo-do-5433.tmp.mjs /tmp/nha2/giao --canh 0:shop,3:office,4:home --muc high,low --gio 13 --goc gan || r=1; rm $S/tools/mo-do-5433.tmp.mjs
kill $P; tail -3 $D/vite.log | cut -c1-200; rm -rf "$D"; echo "thử chạy: mã $r"; exit $r
