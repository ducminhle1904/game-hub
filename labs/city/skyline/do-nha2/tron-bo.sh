#!/bin/bash
# Trọn bộ nghiệm thu, nối tiếp để không quá hai tiến trình: chụp 240 ảnh, lối đi, trần. Kết quả ở /tmp/nha2/{chup,bay,tran}.txt
cd "$(dirname "$0")"; N=__REPO__/games/city-nha; r=0
(cd $N && find client assets tools -type f | sort | xargs shasum) > /tmp/nha2/khoa1.txt
../do-nha/chup2.sh $PWD/sau "$(cat canh.txt),0:tavern,0:worship,1:factory,2:hall,2:eatery,2:flats" --muc high,low --gio 13,21 --goc gan,rong > /tmp/nha2/chup.txt 2>&1 || r=1; echo "chụp: $r"
$N/tools/quet-trong.sh 8 > /tmp/nha2/tran.txt 2>&1 || r=1; echo "trần: $r"
$N/tools/quet-bay.sh 8 > /tmp/nha2/bay.txt 2>&1 || r=1; echo "lối đi: $r"
(cd $N && find client assets tools -type f | sort | xargs shasum) | diff -q - /tmp/nha2/khoa1.txt > /dev/null && echo "mã không đổi trong lúc kiểm" || { echo "MÃ ĐÃ ĐỔI"; r=1; }
exit $r
