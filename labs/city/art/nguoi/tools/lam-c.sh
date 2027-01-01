#!/bin/zsh
# Dựng bộ mức C: lam-c.sh [tên...]: dựng lại lưới gốc và ảnh của những người đó rồi nướng cả bộ. Không ghi tên: dựng hết. NUONG=1: chỉ nướng.
cd ${0:a:h}/..; P=(nice -n 10 ../venv/bin/python); A=(${=$($P -c "import sys; sys.path.insert(0, 'tools'); from bo import BO; print(*BO)")})
[ -n "$NUONG" ] || printf '%s\n' ${@:-$A} | xargs -P 2 -I{} sh -c 'nice -n 10 ../venv/bin/python tools/nguoi_c.py -v {} > tmp/log-c-{}.txt 2>&1 || { echo "HỎNG {}"; tail -4 tmp/log-c-{}.txt; }'
nice -n 10 ../venv/bin/python tools/ghep_doi.py $A > /dev/null
F=(${=$($P -c "import sys; sys.path.insert(0, 'tools'); from bo import BO; print(*dict.fromkeys(v['fam'] for v in BO.values()))")})
[ -n "$NUONG" -a -s tmp/dong-c.npy ] || $P tools/dong.py $F > tmp/log-dong-c.txt 2>&1 || tail -4 tmp/log-dong-c.txt
nice -n 10 node tools/nuong.mjs C ${(j:,:)A} > tmp/log-nc.txt 2>&1 || tail -5 tmp/log-nc.txt; tail -n 1 tmp/log-nc.txt
