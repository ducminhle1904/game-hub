#!/bin/sh
# Sửa mã trong lúc đo thì đo trên bản chụp: sh _tools/chup.sh <tên bản>, rồi BAN=_ban/<tên bản>/proto sh _tools/thu.sh ...
# Chạy một biến thể: sh _tools/thu.sh <tên> '<núm=giá trị,...>' <chế độ> '<seed ...>' [năm] [xuất phát] [người]. Số tiến trình theo tải máy: 4 khi dưới 20, 2 khi trên
renice -n 10 $$ >/dev/null 2>&1; cd "$(dirname "$0")/../${BAN:-proto}"; T=$1; K=$2; M=$3; S=$4; Y=${5:-60}; ST=${6:-modern}; N=${7:-400}
L=$(uptime | sed 's/.*averages: //' | cut -d. -f1 | cut -d, -f1); P=${JOBS:-$([ "$L" -lt 20 ] && echo 4 || echo 2)}
for m in $M; do for s in $S; do echo "$s $N $Y $ST $m"; done; done | KNOB="$K" TAG="$T" xargs -P "$P" -L 1 node check/civ-run.ts > /private/tmp/city/civic/out/log-$T.txt 2>&1; echo "$T xong: $(grep -c 'lỗi 0' /private/tmp/city/civic/out/log-$T.txt) sạch, $(grep -vc 'lỗi 0' /private/tmp/city/civic/out/log-$T.txt) khác"
