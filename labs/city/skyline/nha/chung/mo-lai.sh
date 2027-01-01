#!/bin/bash
# khởi động lại cổng 5432 (vite ghép mã nhà vào trang của render), chỉ tắt đúng PID đã ghi
P=/private/tmp/city/skyline/nha/chung; kill $(cat $P/pid) 2>/dev/null; sleep 0.7; cd $P/wt-anh; nohup nice -n 10 node node_modules/vite/bin/vite.js --config $P/vite.config.ts --configLoader runner > $P/vite.log 2>&1 & echo $! > /private/tmp/city/skyline/nha/chung/pid
for i in $(seq 20); do sleep 0.4; [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:5432/games/city/dev-city.html)" = 200 ] && exit 0; done; exit 1
