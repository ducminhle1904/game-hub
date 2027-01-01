#!/bin/zsh
# loang-bo.sh: độ loang áo (vùng 3) của mọi thường dân khi đổi sang vàng, trắng, đỏ, xanh; 4 tiến trình. In: lệch chung / lệch mảng 4 cm / lệch sắc
cd ${0:a:h}/..; printf '%s\n' nam1 nam2 nam3 nam4 nam5 nam6 nu1 nu2 nu3 nu4 nu5 nu6 trai1 trai2 gai1 gai2 ong1 ong2 ba1 ba2 | xargs -P 4 -I{} sh -c 'nice -n 10 ../venv/bin/python tools/loang.py {} muc-c {} muc-c/{}.webp 2>&1 | tail -1' | sort
