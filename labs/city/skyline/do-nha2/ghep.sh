#!/bin/bash
# ghep.sh <ra.jpg> <cột> <cỡ ngang mỗi ảnh> ảnh...
O=$1; C=$2; W=$3; shift 3; n=$#; a=(); f=""; i=0; for x in "$@"; do a+=(-i "$x"); f+="[$i:v]scale=$W:-2,setsar=1[v$i];"; i=$((i+1)); done
H=$(ffprobe -v error -show_entries stream=height,width -of csv=p=0 "$1" | awk -F, -v w="$W" '{h=int($2*w/$1/2+.5)*2;print h}'); l=""; s=""; for ((k=0;k<n;k++)); do s+="[v$k]"; l+="$(( (k%C)*W ))_$(( (k/C)*H ))|"; done
ffmpeg -v error -y "${a[@]}" -filter_complex "$f${s}xstack=inputs=$n:layout=${l%|}:fill=black" -q:v 4 "$O"
