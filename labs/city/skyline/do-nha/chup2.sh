#!/bin/bash
# chup2.sh <thư mục ra> <cảnh,cảnh,...> [cờ khác của mo-do.mjs]: mở lại cổng 5432 một lần rồi chia cảnh cho hai trình duyệt chạy cùng lúc
O=$1; IFS=, read -ra C <<< "$2"; shift 2; T=__REPO__/games/city-nha/tools/mo-do.mjs
/private/tmp/city/skyline/nha/chung/mo-lai.sh > /dev/null || exit 1
a=(); b=(); for i in "${!C[@]}"; do if ((i % 2)); then b+=("${C[i]}"); else a+=("${C[i]}"); fi; done
j() { local IFS=,; echo "$*"; }
nice -n 10 node "$T" "$O" --canh "$(j "${a[@]}")" "$@" & p=$!; r=0
if [ ${#b[@]} -gt 0 ]; then nice -n 10 node "$T" "$O" --canh "$(j "${b[@]}")" "$@" || r=1; fi
wait $p || r=1; exit $r
