#!/bin/zsh
# kiem-c.sh: mọi phép kiểm của bộ mức C: động tác và mặt lưới từng người, rồi dạng file, ảnh, bộ nhớ, tải về. Mỗi tiến trình Blender kiểm nhiều người (mở Blender 4 lần thay vì 50), 2 tiến trình một lúc. kiem-c.sh [thư mục giao]
cd ${0:a:h}/..; K=2; D0=${1:-$PWD/muc-c}; export DIR=$D0; NG=$(../venv/bin/python -c "import json, sys; print(*json.load(open(sys.argv[1] + '/people.json'))['looks'])" $D0); A=(${=NG}); rm -f tmp/kc-*.txt(N)
{ for t in kiem nguoc; do for i in {1..$K}; do g=(); for ((j = i; j <= $#A; j += K)); do g+=($A[j]); done; echo "$t kc-$t-$i C $g"; done; done; } | xargs -P 2 -L1 sh -c 't=$0; f=$1; shift; nice -n 10 ../venv/bin/python tools/$t.py "$@" > tmp/$f.txt 2>&1; echo "XONG $?" >> tmp/$f.txt' &
nice -n 10 node tools/dangc.mjs $D0 > tmp/kc-f.txt 2>&1; nice -n 10 node tools/kiem-mat.mjs $D0 > tmp/kc-m.txt 2>&1; wait
D=(tmp/kc-kiem-*.txt) M=(tmp/kc-nguoc-*.txt); grep -h "<<" $D tmp/kc-f.txt tmp/kc-m.txt; grep -hE "^    " $M; grep -hE "Error|Traceback" $D $M
ok=0 mok=0; for n in $A; do [ "$(grep -hE "^  $n *cao, đầu" $D | wc -l)" -eq 1 ] && ! grep -hE "^  $n *[a-zđ]" $D | grep -q "<<" && ok=$((ok + 1)); grep -qhE "^$n \{" $M && ! grep -qhE "^    $n " $M && mok=$((mok + 1)); done
echo "động tác $ok/$#A, $(grep -hE '^  ' $D | wc -l | tr -d ' ') phép đo; mặt lưới $mok/$#A; $(tail -1 tmp/kc-f.txt); $(tail -1 tmp/kc-m.txt)"
[ "$(grep -lE '^XONG 0' $D $M | wc -l | tr -d ' ')" = 4 ] || { echo "HỎNG: có tiến trình kiểm không chạy hết"; exit 1; }; [ $ok -eq $#A -a $mok -eq $#A ] && ! grep -q "<<" tmp/kc-f.txt tmp/kc-m.txt
