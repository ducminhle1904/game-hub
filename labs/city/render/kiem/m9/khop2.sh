#!/bin/bash
# khớp lời chia hai nửa song song: khop2.sh <thời> <giờ bắt đầu> <nhãn> [rộng cao]. Mỗi nửa 10 cảnh liên tiếp; nửa sau bắt đầu chừng 90 phút thành phố sau nửa đầu
cd /tmp/cityspike/m8; S=$SECONDS
THOI=$1 nice -n 10 node khop.mjs $2 10 $3a 1 $4 $5 > ../m9/khop-$3a.txt 2>&1 & THOI=$1 nice -n 10 node khop.mjs $(($2+5400)) 10 $3b 1 $4 $5 > ../m9/khop-$3b.txt 2>&1 & wait
grep -h "LỆCH\|KẾT\|LẶP" ../m9/khop-$3a.txt ../m9/khop-$3b.txt | cut -c1-330; echo "$((SECONDS-S)) giây"
