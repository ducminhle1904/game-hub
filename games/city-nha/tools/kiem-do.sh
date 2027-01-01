#!/bin/bash
# dò khe hở và pháp tuyến hỏng của đồ trong nhà, hai nhóm một lúc, không chụp ảnh: kiem-do.sh [nhóm ...]
D=$(cd "$(dirname "$0")" && pwd); O=$(mktemp -d); N=("$@"); [ $# = 0 ] && N=($(cd "$D/heroes/do" && ls *.py | grep -v '^_' | sed 's/\.py//'))
export D O NHANH=1
printf '%s\n' "${N[@]}" | xargs -P 2 -n 1 sh -c 'nice -n 10 "$D/bpy.sh" "$D/soi.py" "$D/heroes/do/$0.py" --no-render > "$O/$0.txt" 2>&1'
for n in "${N[@]}"; do echo "== $n: $(grep -c 'object,' "$O/$n.txt") món"; grep -B1 "RỜI\|Error\|HỎNG\|cụm rời" "$O/$n.txt" | grep -v "^--\|^chưa"; done
