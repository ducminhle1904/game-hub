#!/bin/bash
# so-mau.sh <lượt> [thư mục ra] : chụp hai góc mẫu ngày, đêm (bốn ảnh song song), ghép cặp với ảnh mẫu
R=$(cd "$(dirname "$0")/../../.." && pwd); (cd $R && node_modules/.bin/tsc -p games/city --noEmit) || exit 1
L=$1; O=${2:-/private/tmp/city/render/r2/so}; V=/private/tmp/city/art/shots/v2; N="node $R/games/city/tools/shot.mjs --size 1600x900"
FAR='map=mau-1&n=1000&m=110&q=high&hud=0&cam=-47.9,83.7,126.9,14.4,2,17.6,34&sun=.329,.719,.612'; NEAR='map=mau-1&n=1000&m=110&q=high&hud=0&stage=crash&cam=50.46,10.35,56.48,43.26,1,36.74,36&sun=-.307,.788,.533'
$N $O/$L-xa-ngay.png "$FAR&h=12" - & $N $O/$L-gan-ngay.png "$NEAR&h=12" - & $N $O/$L-xa-dem.png "${FAR%&sun*}&h=21.5" - & $N $O/$L-gan-dem.png "${NEAR%&sun*}&h=21.5" - & wait
node $R/games/city/tools/tile.mjs $O/$L-cap.png 2 1100 $V/modern-far.png $O/$L-xa-ngay.png $V/modern-near.png $O/$L-gan-ngay.png & node $R/games/city/tools/tile.mjs $O/$L-dem.png 2 1100 $O/$L-xa-dem.png $O/$L-gan-dem.png & wait
