#!/bin/bash
# ghép ảnh: r6-ghep.sh <ra.jpg> <cột> <rộng mỗi ô> ảnh...
O=$1; C=$2; W=$3; shift 3; N=$#; R=$(( (N + C - 1) / C )); I=(); F=""; k=0; for f in "$@"; do I+=(-i "$f"); F+="[$k:v]scale=$W:-2,setsar=1[v$k];"; k=$((k+1)); done
L=""; for ((i=0;i<N;i++)); do L+="[v$i]"; done; P=""; for ((i=0;i<N;i++)); do c=$((i%C)); r=$((i/C)); X="0"; for ((j=0;j<c;j++)); do X+="+w0"; done; Y="0"; for ((j=0;j<r;j++)); do Y+="+h0"; done; P+="${X}_${Y}|"; done
if [ $N = 1 ]; then ffmpeg -v error -y -i "$1" -vf scale=$W:-2 -q:v 3 $O; else ffmpeg -v error -y "${I[@]}" -filter_complex "$F${L}xstack=inputs=$N:layout=${P%|}:fill=black" -q:v 3 $O; fi
