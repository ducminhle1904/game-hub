#!/bin/bash
# quet-trong.ts trên cả năm thời, hai tiến trình một lúc: quet-trong.sh [hạt]
D=$(cd "$(dirname "$0")" && pwd); O=$(mktemp -d); export D O HAT=${1:-8}; for p in 4:0/4 4:1/4 4:2/4 4:3/4 3:0/2 3:1/2 2:0/1 1:0/1 0:0/1; do echo "$p"; done | xargs -P 2 -n 1 bash -c 'IFS=: read -r t q <<< "$0"; f="$O/$t-${q%%/*}.txt"; PHAN=$q nice -n 10 node "$D/quet-trong.ts" $t > "$f" 2>&1 || echo "hỏng" >> "$f"'
cat "$O"/*.txt; ! grep -qs "^hỏng" "$O"/*.txt
