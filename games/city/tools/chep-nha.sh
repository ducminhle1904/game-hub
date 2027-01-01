#!/bin/bash
# Chép nhà của `skyline` (games/city-nha) sang client/src/nha/. Bản chép: đừng sửa, sửa ở bản gốc rồi chép lại.
set -e; D=$(cd "$(dirname "$0")/.." && pwd); S=$D/../city-nha
mkdir -p "$D/client/src/nha/build" "$D/client/src/nha/render" "$D/client/src/nha/map" "$D/assets/cang"
rsync -a --delete --exclude worker.ts --exclude props.ts "$S/client/src/build/" "$D/client/src/nha/build/"
cp "$S/client/src/render/"{nha,paint,may,trong}.ts "$D/client/src/nha/render/"; cp "$S/client/src/map/types.ts" "$D/client/src/nha/map/"; cp "$S/assets/bieu-tuong.glb" "$S/assets/do.bin" "$D/assets/cang/"
echo "đã chép nhà $(date +%H:%M)"
