#!/bin/bash
# canh.sh <bộ> "tên|tham số"...: vài cảnh lẻ
B=$1; shift; cd /tmp/cityspike/m8; nice -n 10 node chup.mjs "$B" ${P:-5411} ${E:-chrome} "$@" | cut -c1-260
