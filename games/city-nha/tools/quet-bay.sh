#!/bin/bash
# quet-bay.ts trên cả năm thời, hai tiến trình một lúc: quet-bay.sh [hạt ...]
D=$(cd "$(dirname "$0")" && pwd); O=$(mktemp -d); export D O; for h in "${@:-8}"; do for p in 4:0/3 4:1/3 4:2/3 3:0/1 2:0/1 1:0/1 0:0/1; do echo "$h:$p"; done; done | xargs -P 2 -n 1 bash -c 'IFS=: read -r h t q <<< "$0"; f="$O/$h-$t-${q%%/*}.txt"; HAT=$h PHAN=$q nice -n 10 node "$D/quet-bay.ts" $t > "$f" 2>&1 || echo "hỏng" >> "$f"'
for f in $(ls "$O" | sort -n); do echo "hạt ${f%%-*} $(cat "$O/$f")"; done; ! grep -qs "^hỏng" "$O"/*.txt
