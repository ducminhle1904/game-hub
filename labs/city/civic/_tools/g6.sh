#!/bin/sh
# Một lượt chỉnh trọn: bốc đại (có và không bỏ việc) → sinh lại tin nơi khác từ chính các ván ấy → có học. sh _tools/g6.sh <tên lượt> <bản bốc đại>
cd "$(dirname "$0")/.."; G=$1
python3 _tools/hang.py out/hang-${G}a.txt _ban/$2 && python3 _tools/noi-khac.py $G-moc $G-mocbo && rm -rf _ban/${G}b && cp -R _ban/$2 _ban/${G}b && cp proto/content/far.ts _ban/${G}b/proto/content/far.ts && python3 _tools/hang.py out/hang-${G}b.txt _ban/${G}b; echo "XONG $G"
