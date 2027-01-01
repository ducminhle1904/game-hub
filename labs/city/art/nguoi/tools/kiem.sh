#!/bin/zsh
# kiem.sh: mọi phép kiểm trên file giao của B và C, chạy song song. In dòng hỏng và tổng kết
cd ${0:a:h}/..; { for n in m f child elder nurse future settler goodwife; do echo "B $n"; done; echo "C m"; echo "C f"; echo "A m"; echo "A f"; } | xargs -P 4 -L1 sh -c 'nice -n 10 ../venv/bin/python tools/kiem.py $0 $1 > tmp/k-$0-$1.txt 2>&1'; grep -h "<<" tmp/k-[ABC]-*.txt; echo "động tác: $(grep -lE '^. ĐẠT' tmp/k-[ABC]-*.txt | wc -l | tr -d ' ')/12 đạt, $(grep -hE '^  ' tmp/k-[ABC]-*.txt | wc -l | tr -d ' ') phép đo"
tools/nguoc.sh B m f child elder nurse future settler goodwife | tail -1; tools/nguoc.sh C m f | tail -1; tools/nguoc.sh A m f | tail -1
