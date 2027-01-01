#!/bin/bash
# ghep.sh <bộ>: sáu góc chuẩn thành một tấm
cd /tmp/cityspike/m7/$1 && ffmpeg -v error -y -i tp.png -i khu.png -i via-he.png -i ben.png -i bo-song.png -i pho.png -filter_complex "[0][1]hstack[a];[2][3]hstack[b];[4][5]hstack[c];[a][b][c]vstack=3,scale=1900:-1" -q:v 3 tam.jpg
