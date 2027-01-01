#!/bin/zsh
# Dựng lại từ lưới nguồn tới file giao. lam.sh [rut] : thêm `rut` để rút lại từ FBX
cd ${0:a:h}/..; P="nice -n 10 ../venv/bin/python"; j() { local l=tmp/log-$1.txt; shift; "$@" > $l 2>&1 || { echo "HỎNG $*"; tail -5 $l; return 1; }; }
if [ "$1" = rut ]; then
  j r1 nice -n 10 ../venv/bin/python tools/rut.py nguoi Male_Adult_12 Male_Child_02 Male_Adult_03 & j r2 nice -n 10 ../venv/bin/python tools/rut.py nguoi Female_Adult_01 Medical_Female_01 Female_Adult_13 & j r3 nice -n 10 ../venv/bin/python tools/rut.py nguoi Female_Adult_14 Male_Adult_08 Male_Adult_15 & wait
fi
j n1 nice -n 10 ../venv/bin/python tools/nguoi.py m child settler & j n2 nice -n 10 ../venv/bin/python tools/nguoi.py f elder nurse & j n3 nice -n 10 ../venv/bin/python tools/nguoi.py future goodwife & wait
j atlas nice -n 10 ../venv/bin/python tools/atlas.py m f &
j dong nice -n 10 ../venv/bin/python tools/dong.py
j nb nice -n 10 node tools/nuong.mjs B m,f,child,elder,nurse,future,settler,goodwife & j nc nice -n 10 node tools/nuong.mjs C m,f & j na nice -n 10 node tools/nuong.mjs A m,f & wait
tail -qn 2 tmp/log-na.txt tmp/log-nb.txt tmp/log-nc.txt | cut -c1-900
