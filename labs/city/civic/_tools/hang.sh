#!/bin/sh
# Chạy một hàng đợi trộn nhiều biến thể, để xem giữa chừng cũng so được trên cùng seed. sh _tools/hang.sh <file hàng> <bản> [năm] [xuất phát] [người]
# Mỗi dòng: tên|núm|chế độ|seed|file đáp án. Tối đa 4 tiến trình khi tải máy dưới 20, 2 khi trên (xét lúc bắt đầu, hoặc đặt JOBS)
cd "$(dirname "$0")/../$2/proto" || exit 1; Y=${3:-60}; ST=${4:-modern}; N=${5:-400}
L=$(uptime | sed 's/.*averages: //' | cut -d. -f1 | cut -d, -f1); P=${JOBS:-$([ "$L" -lt 20 ] && echo 4 || echo 2)}; export Y ST N
tr '\n' '\0' < "$1" | xargs -0 -P "$P" -n 1 sh -c 'IFS="|"; set -- $0; TAG=$1 KNOB=$2 TRUTH=$5 node check/civ-run.ts $4 $N $Y $ST $3'
