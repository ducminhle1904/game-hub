#!/bin/zsh
# mat.sh <ra.png> <mức> <bậc> <tên[:nét mặt]...>: cận mặt, 3 tiến trình một lúc
cd ${0:a:h}/..; out=$1 lv=$2 lod=$3; shift 3
printf '%s\n' $@ | xargs -P 3 -I{} sh -c 'k="{}"; n=${k%%:*}; m=${k#*:}; [ "$m" = "$k" ] && m=0; nice -n 10 ../venv/bin/python tools/mat1.py "'$out'.$k.png" '$lv' '$lod' $n idle 0 22 $m > "tmp/log-mat-$k.txt" 2>&1 || echo "$k hỏng $?"'
f=(); for k in $@; do f+=("$out.$k.png"); done; node tools/ghep.mjs $out 4 $f && rm -f $f
