#!/bin/bash
# tm.sh <bộ> <chặng> <giờ> <mức> [cổng] [nhân]: sáu góc tầm mắt lấy từ goc.json rồi ghép tam.jpg
cd /tmp/cityspike/m7; a=(); while IFS= read -r l; do a+=("$l"); done < <(node -e 'const g=JSON.parse(require("fs").readFileSync("goc.json"))[process.argv[1]];for(const k in g)console.log(`${k}|phase=${process.argv[1]}&h=${process.argv[2]}&q=${process.argv[3]}&${g[k]}`)' "$2" "$3" "$4")
nice -n 10 node cang.mjs "$1" "${5:-5411}" "${6:-chrome}" "${a[@]}"; cd "$1"; f=($(ls *.png | head -6)); n=${#f[@]}; i=(); for x in "${f[@]}"; do i+=(-i "$x"); done
ffmpeg -v error -y "${i[@]}" -filter_complex "[0][1]hstack[a];[2][3]hstack[b];[4][5]hstack[c];[a][b][c]vstack=3,scale=1900:-1" -q:v 3 tam.jpg; echo "${f[@]}"
