#!/bin/bash
# ghep.sh <ra.jpg> <cột> <rộng> <cao> ảnh...: ghép ảnh thành lưới
o=$1; c=$2; w=$3; h=$4; shift 4; n=$#; i=(); f=; for a; do f+="[$((${#i[@]}/2))]scale=$w:$h:force_original_aspect_ratio=decrease,pad=$w:$h:(ow-iw)/2:(oh-ih)/2[v$((${#i[@]}/2))];"; i+=(-i "$a"); done
l=; for ((k=0;k<n;k++)); do f+="[v$k]"; x=$((k%c*w)); y=$((k/c*h)); l+="${l:+|}${x}_${y}"; done; ffmpeg -y -v error "${i[@]}" -filter_complex "${f}xstack=inputs=$n:layout=$l:fill=black" -frames:v 1 -q:v 3 "$o" && echo "$o"
