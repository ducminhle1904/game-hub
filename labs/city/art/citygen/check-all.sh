#!/bin/zsh
# Chạy trọn bộ kiểm, chia nhỏ cho nhiều tiến trình. check-all.sh [số tiến trình, mặc định 5]. Ghi check-output.txt, thoát mã 1 khi có bản hỏng.
cd ${0:a:h}; T=$(mktemp -d); { for e in medieval modern future; do for f in 1 31 61 91; do echo "a-found-$e-$f 30 $e $f"; done; for f in 1 11 21 31; do echo "b-grow-$e-$f grow 10 $e $f"; done; done
for f in 1 11 21 31 41 51 61 71 81 91; do echo "c-ages-$f ages 10 $f"; done; for f in 1 6 11 16; do echo "d-ages3000-$f ages 5 $f 3000"; done; for f in 1 16 31 46 61 76 91 106; do echo "d-start-$f start 15 $f"; done; for e in medieval modern future; do echo "e-tamper-$e tamper 1 $e"; done; } > $T/jobs
xargs -P ${1:-5} -L 1 zsh -c 'node check.ts ${@:3} > $1/$2.txt 2>&1 || echo $2 >> $1/hong' _ $T < $T/jobs
cat $(ls $T/*.txt | sort -V) > check-output.txt; if [ -f $T/hong ]; then echo "HỎNG: $(cat $T/hong | tr '\n' ' ')"; exit 1; fi; echo "ĐẠT $(wc -l < $T/jobs | tr -d ' ') phần"
