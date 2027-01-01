# chép bản đã chạy ổn từ wt2 (5413) sang wt (5411, người dùng đang xem): mã, tài nguyên, trang; kiểm kiểu trước
set -e; A=/private/tmp/city/render/wt2/games/city B=/private/tmp/city/render/wt/games/city; cd /private/tmp/city/render/wt2; nice -n 10 npx tsc --noEmit -p games/city
rsync -a --delete --exclude node_modules "$A/" "$B/"; diff -rq --exclude node_modules "$A" "$B" && echo "5411 = 5413, lúc $(date +%H:%M)"
