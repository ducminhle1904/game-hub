#!/bin/bash
# ghep-nop.sh: ghép ảnh nộp. Mỗi hàng một nơi: trước, sau ban ngày, rồi trước, sau ban đêm
cd "$(dirname "$0")" || exit 1
tam() { o=$1; m=$2; shift 2; L=(); for p in "$@"; do L+=(truoc/$p-gan-13-$m.jpg sau/$p-gan-13-$m.jpg truoc/$p-gan-21-$m.jpg sau/$p-gan-21-$m.jpg); done; ./ghep.sh anh/$o.jpg 4 560 "${L[@]}"; }
tam thoi-0 high 0-home 0-tavern 0-worship 0-school & tam thoi-1 high 1-home 1-shop 1-factory 1-hospital & wait
tam thoi-2 high 2-flats 2-office 2-eatery 2-hall & tam thoi-3 high 3-flats 3-market 3-hospital 3-school & wait
tam thoi-4 high 4-flats 4-hospital 4-eatery 4-office & tam low low 0-home 0-tavern 1-home 1-shop 2-flats 2-eatery 3-flats 3-market 4-flats 4-eatery & wait
