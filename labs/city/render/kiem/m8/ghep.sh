#!/bin/bash
# ghep.sh <ra.jpg> <rộng mỗi ô> <cột> ảnh...
out=$1; w=$2; c=$3; shift 3; n=$#; r=$(( (n + c - 1) / c )); a=(); f=""; i=0; h=$((w*9/16)); for p in "$@"; do a+=(-i "$p"); f+="[$i:v]scale=$w:$h[v$i];"; i=$((i+1)); done
l=""; for ((k=0;k<n;k++)); do x=$((k%c*w)); y=$((k/c*h)); l+="${x}_${y}"; [ $k -lt $((n-1)) ] && l+="|"; done; v=""; for ((k=0;k<n;k++)); do v+="[v$k]"; done
ffmpeg -y -loglevel error "${a[@]}" -filter_complex "$f${v}xstack=inputs=$n:layout=$l:fill=black" -q:v 3 "$out"
