#!/bin/zsh
# anh-thoi.sh <xua|mai> [mẫu]: ảnh nộp của bộ người một thời, đọc đúng file đang giao ở muc-c-<thời>. Có mẫu (grep -E) thì chỉ chụp lại ảnh có tên khớp rồi ghép lại hết
T=$1; M=${2:-.}; cd ${0:a:h}/..; export GOI=$PWD/muc-c-$T; X=tmp/t-$T
if [ $T = xua ]; then A=(xnam1 xnam2 xnam3 xnam4 xnam5); B=(xnu1 xnu2 xnu3 xnu4 xba); C=(xong xtrai1 xtrai2 xgai1 xgai2); HA="dân chài, nông dân, thợ thùng, người Wampanoag, chủ tàu"; HB="vợ nông dân, thợ may buồm, người Wampanoag, bà bán cá, bà đỡ"; HC="lão lái tàu, hai bé trai, bé gái, bé gái Wampanoag"
  P1=(walk:xnu2 run:xtrai1 sit:xba eat:xnam3 cook:xnu1); P2=(hoe:xnam2 carry:xnu3 pray:xong mourn:xnam5 shop:xnu4); S1=(xnam5 xnam4 xnu1 xnu3 xba xgai2)
else A=(mnam1 mnam2 mnam3 mong mtrai); B=(mnu1 mnu2 mnu3 mba mgai); C=(); HA="thợ giữ vỏ nhà, người trồng vườn mái, người giao hàng, ông cụ, bé trai"; HB="người chăm sóc sức khoẻ, người đi làm, người chơi nhạc, bà cụ, bé gái"
  P1=(walk:mnu2 run:mtrai sit:mong eat:mnam3 cook:mba); P2=(drink:mnu1 carry:mnu3 wait:mnam1 dance:mgai teach:mnam2); S1=(mnam1 mnam2 mnu2 mnu3 mong mba); fi
{ for k in hang sau mat; do echo "hang.py $X-$k-1.png $k $A"; echo "hang.py $X-$k-2.png $k $B"; [ -n "$C" ] && echo "hang.py $X-$k-3.png $k $C"; done; echo "phim-c.py $X-phim-1.png $GOI 6 $P1"; echo "phim-c.py $X-phim-2.png $GOI 6 $P2"; echo "tuthe.py $X-ngoi.png sit 0 48 $S1"; } | grep -E -- "$M" | xargs -P 2 -L1 sh -c 'n=$(echo $1 | tr / _); nice -n 10 ../venv/bin/python tools/$0 "$@" > tmp/log-anh-$n.txt 2>&1 || echo "HỎNG $1"'
G=(node tools/ghep-c.mjs); L() { echo "$1=$X-$2-1.png"; echo "$3=$X-$2-2.png"; [ -n "$C" ] && echo "$4=$X-$2-3.png"; }
for k n in hang ca-bo sau sau-lung mat mat; do R=("${(@f)$(L "$HA" $k "$HB" "$HC")}"); $G anh/$T-$n.png 1800 $R; done
$G anh/$T-phim.png 1800 "Động tác, thời gian chạy từ trái sang phải=$X-phim-1.png" " =$X-phim-2.png" "Ngồi, ghế 0,48 m=$X-ngoi.png"
