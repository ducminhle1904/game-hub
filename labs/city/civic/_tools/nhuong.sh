#!/bin/sh
# Cho các ván dài của civic (hàng cuoi.sh) tạm đứng hay chạy tiếp, để phép thử ngắn không vượt 3 tiến trình: sh _tools/nhuong.sh STOP | CONT
ps -Ao pid,command | grep -E "^ *[0-9]+ node check/civ-run.ts [0-9]+ 600 350 medieval learn" | awk '{print $1}' | while read p; do kill -$1 "$p" && echo "$1 $p"; done
