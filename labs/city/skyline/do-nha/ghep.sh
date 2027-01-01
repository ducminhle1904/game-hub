#!/bin/bash
# ghep.sh <ra.jpg> <số cột> <rộng mỗi ô> ảnh... : ghép tấm bằng ffmpeg
o=$1; c=$2; w=$3; shift 3; n=$#; i=(); f=""; k=0; for a in "$@"; do i+=(-i "$a"); x=$((k%c)); y=$((k/c)); f+="[$k:v]scale=$w:-2,setsar=1[v$k];"; k=$((k+1)); done
l=""; s=""; for ((k=0;k<n;k++)); do s+="[v$k]"; x=0; for ((j=0;j<k%c;j++)); do x="$x+w$j"; done; y=0; for ((j=0;j<k/c;j++)); do y="$y+h$((j*c))"; done; l+="${l:+|}${x/#0+/}_${y/#0+/}"; done
[ $n = 1 ] && { ffmpeg -v error -y "${i[@]}" -vf scale=$w:-2 -q:v 3 "$o"; exit; }; ffmpeg -v error -y "${i[@]}" -filter_complex "$f${s}xstack=inputs=$n:layout=$l:fill=black" -q:v 3 "$o"
