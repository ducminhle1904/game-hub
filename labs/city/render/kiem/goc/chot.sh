#!/bin/bash
# chạy lại mọi bằng chứng bằng mã cuối, tuần tự vì máy chỉ cho một trình duyệt một lúc
O=/private/tmp/city/render/ghep; L=$O/do; W=/private/tmp/city/render/wt; m(){ echo "$(date +%T) $*"; }
m kiểm; bash /tmp/cityspike/kiem-cuoi.sh
{ echo "# live-trong-nha.mjs | $(date '+%F %T')"; cd $W/games/city/tools && nice -n 10 node live-trong-nha.mjs; } > $L/v7-trong-nha.txt 2>&1
m trời; { echo "# troi.mjs | $(date '+%F %T')"; nice -n 10 node /tmp/cityspike/troi.mjs chrome; nice -n 10 node /tmp/cityspike/troi.mjs webkit; } > $L/v7-troi.txt 2>&1
m nhịp cháy; { echo "# nhip-chay.mjs | $(date '+%F %T') $(uptime | sed 's/.*load/load/')"; nice -n 10 node /tmp/cityspike/nhip-chay.mjs; } > $L/v7-nhip-chay.txt 2>&1
m ảnh sau; bash /tmp/cityspike/r6-anh.sh $O/sau 2>&1 | tail -3
m phim say; cd $W; nice -n 10 node games/city/tools/live-quay.mjs $O/vu-say-ruou.mp4 --from 2232210 --to 2234730 --shots /tmp/cityspike/canh-say.js --fps 24 --parts 3
m phim cháy; nice -n 10 node games/city/tools/live-quay.mjs $O/vu-chay.mp4 --from 7596228 --to 7597706 --shots /tmp/cityspike/canh-chay.js --fps 24 --parts 3
m hết
