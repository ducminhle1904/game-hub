#!/bin/sh
# dấu của mã: đổi một chữ trong lõi hay nội dung là khác
cd "$(dirname "$0")/../proto" && cat $(find core civ content era -type f | sort) | shasum | cut -c1-12
