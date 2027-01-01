#!/bin/sh
# Chụp bản ghép hiện tại thành _ban/<tên>, để vừa đo vừa sửa tiếp được. Kết quả vẫn về out/
cd "$(dirname "$0")/.."; B=_ban/$1; rm -rf "$B"; mkdir -p "$B"; cp -R ghep/proto ghep/schema.ts "$B"/; ln -s ../../out "$B/out"; echo "$B $(cd $B/proto && cat $(find core civ content era citygen -type f | sort) | shasum | cut -c1-12)"
