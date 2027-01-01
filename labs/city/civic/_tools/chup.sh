#!/bin/sh
# Chụp mã hiện tại thành _ban/<tên>, để vừa đo vừa sửa tiếp được. Kết quả vẫn về out/
cd "$(dirname "$0")/.."; B=_ban/$1; rm -rf "$B"; mkdir -p "$B"; cp -R proto schema.ts "$B"/; ln -s ../../out "$B/out"; echo "$B $(cd $B/proto && cat $(find core civ content era -type f | sort) | shasum | cut -c1-12)"
