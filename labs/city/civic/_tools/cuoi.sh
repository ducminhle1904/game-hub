#!/bin/sh
# Đo nốt trên bản đã chấm: ván dài, luật, và bảy phép. Một hàng đợi, tối đa 3 tiến trình, nice 10. sh _tools/cuoi.sh <bản> <phần: dai|luat|phep>. Kết quả ở out/cuoi
renice -n 10 $$ >/dev/null; R=$(cd "$(dirname "$0")/.." && pwd); cd "$R/$1/proto"; O=$R/out/cuoi; mkdir -p "$O"; export WIDTH=1 TAG=cuoi
{
  case $2 in
    dai) for s in 1 2 3 4 5 6 7 8 9 10; do echo "node check/civ-run.ts $s 600 350 medieval learn >> $O/log.txt"; done;;
    luat) WIDTH=3; export WIDTH; echo "node check/m10-law.ts --seeds 12 --years 90 > $O/m10.txt";;
    phep) echo "node check/1-seed.ts > $O/1-seed.txt"; echo "node check/6-cause.ts > $O/6-cause.txt"; echo "node check/2-balance.ts medieval > $O/2-medieval.txt"; echo "node check/2-balance.ts > $O/2-modern.txt"; echo "node check/m9-step.ts > $O/m9-modern.txt"; echo "node check/m9-step.ts --years 80 medieval > $O/m9-medieval.txt"
      for s in 1 2 3 4 5 6 7 8 9 10; do echo "node check/civ-run.ts $s 600 100 modern learn >> $O/log.txt"; done; for s in 1 2 3; do echo "node check/civ-run.ts $s 400 60 future learn >> $O/log.txt"; done;;
  esac
} | tr '\n' '\0' | xargs -0 -P 3 -I{} sh -c '{} 2>&1 || echo "THOAT LOI: {}" >> '"$O"'/log.txt'
echo "HẾT $2" >> "$O/log.txt"
