#!/bin/zsh
# Soi nhanh nhiều thành phố song song: zsh _tools/vd.sh <file kiểm trong ghep/proto/check> "<tham số ván 1>" "<tham số ván 2>" ... 3 tiến trình, nice 10. In từng ván theo thứ tự
cd /private/tmp/city/civic/ghep/proto; f=$1; shift; D=$(mktemp -d); i=0; for a in "$@"; do i=$((i+1)); printf '%02d|%s\n' $i "$a"; done | nice -n 10 xargs -P ${JOBS:-3} -I{} sh -c 'x="{}"; node check/'$f'.ts ${x#*|} > '$D'/${x%%|*} 2>&1'; cat $D/*; rm -rf $D
