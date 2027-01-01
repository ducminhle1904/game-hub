#!/bin/zsh
# Kéo bản `sim/my` đang viết vào `ghep/proto`: trộn ba chiều, gốc là lần kéo trước (ghep/_sim-snap). Chạy lại bao nhiêu lần cũng được
set -e; cd /private/tmp/city/civic/ghep; S=${1:-/private/tmp/city/sim/my}
for f in $(cd $S && find . \( -name '*.ts' -o -name '*.mjs' -o -name '*.json' -o -name '*.sh' \) -not -path './web/*' -not -path './node_modules/*' -not -name package.json -not -name tsconfig.json); do
  if [[ ! -e _sim-snap/$f ]]; then mkdir -p _sim-snap/$(dirname $f) proto/$(dirname $f); cp $S/$f _sim-snap/$f; [[ -e proto/$f ]] && echo "TRÙNG TÊN $f" || { cp $S/$f proto/$f; echo "mới $f"; }; continue; fi
  cmp -s _sim-snap/$f $S/$f && continue
  cp $S/$f /tmp/keo-moi; if git merge-file -L civ -L goc -L sim proto/$f _sim-snap/$f /tmp/keo-moi; then echo "trộn $f"; else echo "ĐỤNG $f"; fi; cp /tmp/keo-moi _sim-snap/$f
done
grep -c '^<<<<<<< ' proto/*/*.ts | grep -v ':0$' || true
