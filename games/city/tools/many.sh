#!/bin/bash
# many.sh <ra.png> <cột> <rộng> <cỡ> <js> <query>... : chụp song song rồi ghép
T=$(cd "$(dirname "$0")" && pwd); O=$1; C=$2; W=$3; S=$4; J=$5; shift 5; i=0; L=()
for q in "$@"; do i=$((i+1)); f=/tmp/_m$$-$i.png; L+=("$f"); node $T/shot.mjs --size $S ${ENG:+--engine $ENG} "$f" "$q" "$J" & [ $((i%4)) = 0 ] && wait; done; wait
node $T/tile.mjs "$O" $C $W "${L[@]}"
