#!/bin/bash
# Ảnh nộp: mỗi hàng trước rồi sau, cùng góc; bốn cột: high ngày trước, sau, low đêm trước, sau
cd "$(dirname "$0")"; mkdir -p anh
tam() { local ra=$1; shift; local a=(); for n in "$@"; do local c=${n%%:*} k=gan; [[ $n == *:* ]] && k=rong; for q in 13-high 21-high 13-low 21-low; do a+=(truoc/$c-$k-$q.jpg sau/$c-$k-$q.jpg); done; done; ./ghep.sh "anh/$ra.jpg" 8 400 "${a[@]}"; }
tam 1-phong-thua 3-hospital:r 4-hospital:r 1-hospital:r 3-office:r 4-office:r 2-office:r 1-school 3-school 3-market &
tam 2-tuong-lai 4-home 4-flats 4-office 4-hospital 4-school 4-eatery 4-market & wait
tam 3-dung-thoi 0-school 0-home 0-hospital 0-shop 1-home 1-shop 1-school 1-office &
tam 5-hien-dai 3-office 3-market 3-flats 3-hospital 3-school & wait
