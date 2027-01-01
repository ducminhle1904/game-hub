#!/bin/bash
# khớp lời: khop-het.sh <dòng cấu hình...>, mỗi dòng "thời giờ nhãn [rộng cao]"; không có thì cả chín lượt, chừng 80 giây
cd /tmp/cityspike/m9
if [ $# = 0 ]; then set -- "thuoc-dia 2190600 td" "tuong-lai 2190600 tl" "hien-dai 2190600 hd" "thuoc-dia 2190600 tdp 390 844" "tuong-lai 2190600 tlp 390 844" "hien-dai 2190600 hdp 390 844" "thuoc-dia 2232000 tdt" "tuong-lai 2232000 tlt" "hien-dai 2232000 hdt"; fi
for x in "$@"; do echo "== $x"; bash khop2.sh $x; done
