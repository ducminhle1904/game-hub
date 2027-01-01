#!/bin/zsh
# nguoc.sh <mức> <tên...>: kiểm mặt lưới quay ngược, 4 tiến trình
cd ${0:a:h}/..; lv=$1; shift; printf '%s\n' $@ | xargs -P 4 -I{} sh -c "nice -n 10 ../venv/bin/python tools/nguoc.py $lv {} > tmp/log-ng-$lv-{}.txt 2>&1"; for k in $@; do grep -v freed tmp/log-ng-$lv-$k.txt | grep -vE '^(đạt|HỎNG)'; done; grep -qh HỎNG tmp/log-ng-$lv-${^@}.txt && { echo "$lv HỎNG"; exit 1; } || echo "$lv ĐẠT"
