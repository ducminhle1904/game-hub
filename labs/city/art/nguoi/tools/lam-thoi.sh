#!/bin/zsh
# Dựng bộ người một thời: lam-thoi.sh <xua|mai> [tên...]. Không ghi tên: dựng hết. NUONG=1: chỉ nướng. TEN="a b": chỉ nướng mấy người này, ra tmp/muc-<thời>
cd ${0:a:h}/..; T=$1; shift; P=(nice -n 10 ../venv/bin/python); A=(${=$($P -c "import sys; sys.path.insert(0, 'tools'); import bo; print(*dict(xua=bo.XUA, mai=bo.MAI)['$T'])")})
[ -n "$NUONG" ] || printf '%s\n' ${@:-$A} | xargs -P 2 -I{} sh -c 'nice -n 10 ../venv/bin/python tools/nguoi_c.py -v {} > tmp/log-c-{}.txt 2>&1 || { echo "HỎNG {}"; tail -4 tmp/log-c-{}.txt | cut -c1-300; exit 1; }' || exit 1
if [ -n "$TEN" ]; then A=(${=TEN}); export RA=$PWD/tmp/muc-$T; else export RA=$PWD/muc-c-$T; fi
[ -n "$NUONG" ] || THOI=$T $P tools/dong.py m f boy girl ong ba > tmp/log-dong-c-$T.txt 2>&1 || { tail -3 tmp/log-dong-c-$T.txt; exit 1; }
THOI=$T nice -n 10 node tools/nuong.mjs C ${(j:,:)A} > tmp/log-n-$T.txt 2>&1 || tail -5 tmp/log-n-$T.txt | cut -c1-600; tail -n 1 tmp/log-n-$T.txt
