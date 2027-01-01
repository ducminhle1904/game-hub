#!/bin/zsh
# Chạy lại mọi phép kiểm của vòng 2. Ba làn không phụ thuộc nhau chạy cùng lúc, tổng cộng tối đa 5 tiến trình. Kết quả ở ../results/r2/. zsh check/all.sh
cd "${0:A:h}/.."; O=../results/r2; mkdir -p $O; rm -f $O/DONE; date +%s > $O/BAT-DAU
n() { local f=$1; shift; nice node "$@" > $O/$f.txt 2>&1; echo "$f $?" >> $O/MA-THOAT; }
rm -f $O/MA-THOAT
# làn 1: một tiến trình
{ n long-300 check/long.ts --years 300 --every 10; n worker check/worker.mjs --days 24; n seedpack-modern check/seedpack.ts; n seedpack-medieval check/seedpack.ts medieval; } &
# làn 2: hai tiến trình
{ export WIDTH=2; n pace-modern check/pace.ts --seeds 6 --years 20; n pace-medieval check/pace.ts --seeds 4 --years 20 --people 600 --s 30 medieval; n pace-future check/pace.ts --seeds 2 --years 20 --s 30 future; n screen check/screen.ts; BLAZE=40 n screen-chay check/screen.ts --seeds 8 --days 5; n skim check/skim.ts --years 3; } &
# làn 3: hai tiến trình
{ export WIDTH=2; n 2-balance-modern check/2-balance.ts --seeds 4 --people 1000 --years 50; n 2-balance-medieval check/2-balance.ts --seeds 4 --people 600 --years 50 medieval; n 2-balance-future check/2-balance.ts --seeds 2 --people 1000 --years 50 future; n 1-seed check/1-seed.ts --years 3; n 6-cause check/6-cause.ts --years 6
  n warm check/warm.ts --years 40; n future check/future.ts; n era-plug check/era-plug.ts --years 5; n swap check/swap.ts; n bytes check/bytes.ts; n homes check/homes.ts; for e in modern medieval future; do n stairs-$e check/stairs.ts $e; done; } &
wait; echo "$(( $(date +%s) - $(cat $O/BAT-DAU) )) giây" > $O/DONE; rm $O/BAT-DAU
