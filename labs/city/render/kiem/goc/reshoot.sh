cd __REPO__
S=.claude/skills/game-engine/scripts/scenes.mjs; P='/games/city/dev-city.html?hud=0&q={q}&n=3000&m=400'; O=/tmp/cityspike/soi2/rs; B=http://localhost:5411
one() { node $S $B $O/$1 --only $1 --levels high --dpr 2 --add "$1=$P&$2" > $O-$1.log 2>&1; echo "$1 mã $?"; }
mkdir -p $O
for t in "ngay 10" "dem 21.5"; do set -- $t; ( one $1-1-thanh-pho "h=$2&z=0"; one $1-2-khu-pho "h=$2&z=0.33"; one $1-3-con-pho "h=$2&z=0.66"; one $1-4-via-he "h=$2&z=1&follow=-2" ) & done; wait
