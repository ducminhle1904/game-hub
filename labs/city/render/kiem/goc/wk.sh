# WebKit: chỉ soi lỗi và hình, không đo giờ nên ba nhóm chạy song song được
cd __REPO__
S=.claude/skills/game-engine/scripts/scenes.mjs; P='/games/city/dev-city.html?hud=0&q={q}&n=3000&m=400'; O=/tmp/cityspike/final; B=http://localhost:5411
wk() { local n=$1; shift; local A=() N=(); while [ $# -gt 0 ]; do A+=("$1=$P&$2"); N+=("$1"); shift 2; done; for i in "${!N[@]}"; do node $S $B /tmp/cityspike/soi2/wk/${N[$i]} --only ${N[$i]} --add "${A[$i]}" --engine webkit; echo "${N[$i]} thoát mã $?"; done > $O/wk-$n.txt 2>&1; }
wk a wk-z0 'h=12&z=0' wk-dem-z0 'h=21.5&z=0' wk-theo 'h=12&z=1&follow=-2' &
wk b wk-z33 'h=12&z=0.33' wk-dem-z33 'h=21.5&z=0.33' wk-tua 'h=12&z=0.8&speed=16' &
wk c wk-z66 'h=12&z=0.66' wk-dem-z66 'h=21.5&z=0.66' wk-nha 'h=21.5&z=0.96&open=-2' &
wait; cat $O/wk-*.txt | grep -v 'Mở ảnh'
