#!/bin/zsh
# thu.sh <xua|mai> <ra> <tên...>: dựng nhanh mấy người, nướng riêng, chụp, ghép một ảnh. KIEU="hang sau"; CHUP=1: chỉ chụp lại
cd ${0:a:h}/..; T=$1; O=$2; shift 2; export NHANH=1; t0=$EPOCHSECONDS; zmodload zsh/datetime; t0=$EPOCHREALTIME; [ -n "$CHUP" ] || TEN="$*" zsh tools/lam-thoi.sh $T $@ || exit 1; t1=$EPOCHREALTIME; export GOI=$PWD/tmp/muc-$T; K=(${=KIEU:-hang sau})
for k in $K; do nice -n 10 ../venv/bin/python tools/hang.py tmp/$O-$k.png $k $@ > tmp/log-$O-$k.txt 2>&1 || tail -3 tmp/log-$O-$k.txt | cut -c1-300 & done; wait
printf 'dựng %.0fs, chụp %.0fs\n' $((t1-t0)) $((EPOCHREALTIME-t1)); ../venv/bin/python - $O $# $K <<'P'
import sys
from PIL import Image
o, n, ks = sys.argv[1], int(sys.argv[2]), sys.argv[3:]; A = [Image.open(f'tmp/{o}-{k}.png').convert('RGB') for k in ks]; w = 1900 // (len(A) if n < 4 else 1); A = [a.resize((w, round(a.height * w / a.width)), Image.LANCZOS) for a in A]
m = Image.new('RGB', (w * (len(A) if n < 4 else 1), max(a.height for a in A) if n < 4 else sum(a.height for a in A))); y = 0
for i, a in enumerate(A): m.paste(a, (i * w, 0) if n < 4 else (0, y)); y += a.height
m.save(f'tmp/{o}.png'); print(m.size)
P
