#!/bin/sh
# BAN=_ban/<tên> để chạy trên bản chụp. Chạy phép thử gốc cho một vấn đề: sh _tools/goc.sh <vấn đề> "<seed...>" "<cảnh|cảnh>" [xuất phát]. 3 tiến trình, nice 10; ván dài của civic tạm đứng trong lúc đó
cd "$(dirname "$0")/../${BAN:-.}/proto"; T=/private/tmp/city/civic; sh $T/_tools/nhuong.sh STOP >/dev/null; rm -f "$T/out/goc/$1.jsonl"
echo "$3" | tr '|' '\n' | while read -r c; do for s in $2; do printf '%s\0%s\0%s\0%s\0' "$1" "$s" "$c" "${4:-modern}"; done; done | nice -n 10 xargs -0 -n 4 -P 3 node check/goc-thu.ts
python3 $T/_tools/goc.py "$1" "${LO:-0.1}"
