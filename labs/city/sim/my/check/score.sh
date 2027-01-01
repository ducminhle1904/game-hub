#!/bin/zsh
# CHẤM: chạy MỘT lần sau khi đã chỉnh xong, luật ở seeds.ts. Kết quả vào ../results/cang/2b/cham-*.txt, mỗi lượt thêm một dòng vào SO-CHAM.txt.
# Bốn lượt nối tiếp, mỗi lượt ba ván cùng lúc, nên không bao giờ quá ba tiến trình. zsh check/score.sh
cd "${0:A:h}/.."; O=../results/cang/2b; rm -f $O/cham-ma.txt; export WIDTH=3
n() { local f=$1; shift; nice -n 10 node check/2-balance.ts --score --years 50 "$@" > $O/cham-$f.txt 2>&1; echo "$f $?" >> $O/cham-ma.txt; }
n 1000-modern --seeds 10 --people 1000; n 300-modern --seeds 20 --people 300; n 600-medieval --seeds 10 --people 600 medieval; n 600-future --seeds 10 --people 600 future
echo XONG >> $O/cham-ma.txt
