#!/bin/bash
# chang.sh <bộ> <giờ> <mức> <chặng...>: mỗi chặng ba góc (cả thành phố, khu, phố), ghép tam.jpg
cd /tmp/cityspike/m7; B=$1; H=$2; Q=$3; shift 3; a=(); i=(); f=""; n=0
for p in "$@"; do X="phase=$p&h=$H&q=$Q"; a+=("$p-tp|$X&z=0&x=10&z0=-10&yaw=1.15" "$p-khu|$X&z=0.5&x=-10&z0=-10&yaw=1.35" "$p-pho|$X&z=0.74&x=60&z0=-60&yaw=0.9"); i+=(-i $p-tp.png -i $p-khu.png -i $p-pho.png); f+="[$((n*3))][$((n*3+1))][$((n*3+2))]hstack=3[r$n];"; n=$((n+1)); done
nice -n 10 node cang.mjs $B ${PORT_:-5411} ${ENG:-chrome} "${a[@]}"; cd $B; r=""; for ((k=0;k<n;k++)); do r+="[r$k]"; done
if [ $n -gt 1 ]; then f+="${r}vstack=$n,scale=1950:-1"; else f+="[r0]scale=1950:-1"; fi; ffmpeg -v error -y "${i[@]}" -filter_complex "$f" -q:v 3 tam.jpg
