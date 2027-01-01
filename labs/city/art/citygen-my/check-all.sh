#!/bin/zsh
# Chạy trọn bộ kiểm, chia nhỏ cho nhiều tiến trình. check-all.sh [số tiến trình, mặc định 2]. Ghi check-output.txt, thoát mã 1 khi có bản hỏng.
cd ${0:a:h}; T=$(mktemp -d); { for e in medieval modern future; do for f in 1 31 61 91; do echo "a-found-$e-$f 30 $e $f"; done; for f in 1 11 21 31; do echo "b-grow-$e-$f grow 10 $e $f"; done; done
for f in 1 11 21 31 41 51 61 71 81 91; do echo "c-ages-$f ages 10 $f"; done; for f in 1 6 11 16; do echo "d-ages3000-$f ages 5 $f 3000"; done; for f in 1 16 31 46 61 76 91 106; do echo "d-start-$f start 15 $f"; done; for e in medieval modern future; do echo "e-tamper-$e tamper 1 $e"; done
# hạt chưa từng dùng lúc chỉnh
for e in medieval modern future; do echo "f-moi-found-$e 30 $e 2001"; echo "f-moi-grow-$e grow 5 $e 2001"; done; echo "f-moi-ages-2001 ages 5 2001"; echo "f-moi-ages3000-2006 ages 3 2006 3000"; echo "f-moi-start-2001 start 15 2001"; } > $T/jobs
xargs -P ${1:-2} -L 1 zsh -c 'nice -n 10 node check.ts ${@:3} > $1/$2.txt 2>&1 && echo $2 >> $1/xong || echo $2 >> $1/hong' _ $T < $T/jobs
cat $(ls $T/*.txt | sort -V) > check-output.txt; N=$(wc -l < $T/jobs | tr -d ' '); K=$(cat $T/xong 2>/dev/null | wc -l | tr -d ' ')
# đếm số phần chạy xong thật: bị tắt giữa chừng thì không được báo đạt
if [ -f $T/hong ] || [ $K -ne $N ]; then echo "HỎNG: xong $K/$N phần. $(cat $T/hong 2>/dev/null | tr '\n' ' ')" | tee -a check-output.txt; exit 1; fi; echo "ĐẠT $K/$N phần" | tee -a check-output.txt
