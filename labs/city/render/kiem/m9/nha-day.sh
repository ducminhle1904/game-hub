# ảnh nhà nhỏ cho dãy phố: bash nha-day.sh
cd /tmp/cityspike/m9; O=/private/tmp/city/render/wt2/games/city/assets/thoi; a=(); one() { n=$1; c=$2; shift 2; i=0; for h in "$@"; do a+=("nha/c$c-$h.png" 168 "$O/day-$n-$i.webp"); i=$((i+1)); done; }; one thuoc-dia 0 10 12 18 93; one hien-dai 3 206 215 261 338; one tuong-lai 4 390 423 437 438; node nha-webp.mjs "${a[@]}"
