#!/bin/bash
# chạy nhiều ván xem nhanh, tối đa 4 cùng lúc: peek.sh "seed người năm xuấtphát chếđộ trần" ...
cd /private/tmp/city/civic/proto; mkdir -p /tmp/civpeek; i=0
for a in "$@"; do f="/tmp/civpeek/$(echo $a | tr ' ' '-').txt"; node check/civ-peek.ts $a > "$f" 2>&1 & i=$((i+1)); [ $((i%4)) = 0 ] && wait; done; wait
for a in "$@"; do echo "=== $a"; cut -c1-${CUT:-900} "/tmp/civpeek/$(echo $a | tr ' ' '-').txt"; done
