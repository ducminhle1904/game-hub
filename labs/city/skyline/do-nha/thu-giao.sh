#!/bin/bash
# thu-giao.sh: làm đúng ba bước của gui-render.md trên bản chép mã hiện có của render, rồi kiểm kiểu; không đụng cây thật
W=/private/tmp/city/render/wt; S=__REPO__/games/city-nha; T=$(mktemp -d)
mkdir -p "$T/games"; for f in "$W"/*; do b=$(basename "$f"); [ "$b" = games ] || ln -s "$(realpath "$f")" "$T/$b"; done; cp -R "$W/games/city" "$T/games/city"; L=$(realpath "$W/games/city/node_modules"); rm -rf "$T/games/city/node_modules"; ln -s "$L" "$T/games/city/node_modules"; C=$T/games/city/client/src
for f in build/bay build/do build/trong render/nha render/trong; do cp "$S/client/src/$f.ts" "$C/nha/$f.ts"; done # đúng danh sách trong do-nha2/gui-render.md: render có sửa riêng ở các file khác
cp "$S/assets/do.bin" "$T/games/city/assets/cang/"; node /private/tmp/city/skyline/do-nha/va/va.mjs "$C" || { echo "BẢN VÁ KHÔNG KHỚP"; exit 1; }
cd "$T/games/city" && nice -n 10 node "$W/node_modules/typescript/bin/tsc" --noEmit -p . > "$T/tsc.txt"; r=$?; head -20 "$T/tsc.txt"; echo "kiểm kiểu mã $r"; rm -rf "$T"; exit $r
