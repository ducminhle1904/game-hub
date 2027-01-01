#!/bin/sh
# Chạy lại mọi phép đo trên đúng một bản mã, một hàng đợi, tối đa 3 tiến trình, ưu tiên thấp. Kết quả ở ../out. Đo tốc độ thì chạy riêng: node check/m7-speed.ts 1000
renice -n 10 $$ >/dev/null; cd "$(dirname "$0")/../proto"; O=../out; mkdir -p $O; ../_tools/sha.sh > $O/code.sha; export WIDTH=1
{
  echo "node check/1-seed.ts > $O/1-seed.txt"; echo "node check/6-cause.ts > $O/6-cause.txt"; echo "node check/2-balance.ts medieval > $O/2-medieval.txt"; echo "node check/2-balance.ts > $O/2-modern.txt"
  for s in 1 2 3; do echo "node check/m6-chains.ts $s 400 60 modern 8 > $O/m6-modern-$s.txt"; echo "node check/m6-chains.ts $s 400 80 medieval 8 > $O/m6-medieval-$s.txt"; done
  echo "node check/m9-step.ts > $O/m9-modern.txt"; echo "node check/m9-step.ts --years 80 medieval > $O/m9-medieval.txt"
  for s in $(seq 1 20); do for m in learn off blind; do echo "node check/civ-run.ts $s 400 60 modern $m >> $O/log.txt"; done; done
  for s in 1 2 3 4 5 6 7 8 9 10; do echo "node check/civ-run.ts $s 600 100 modern learn >> $O/log.txt"; done
  for s in 1 2 3; do echo "node check/civ-run.ts $s 400 60 future learn >> $O/log.txt"; done
  for s in 1 2 3 4 5 6 7 8 9 10; do echo "node check/civ-run.ts $s 600 350 medieval learn >> $O/log.txt"; done
} | tr '\n' '\0' | xargs -0 -P 3 -I{} sh -c '{} 2>&1 || echo "THOAT LOI: {}" >> ../out/log.txt'
echo "XONG, mã $(cat $O/code.sha), mã bây giờ $(../_tools/sha.sh)" >> $O/log.txt
