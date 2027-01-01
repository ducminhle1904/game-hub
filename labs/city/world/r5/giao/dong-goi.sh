#!/bin/bash
# Sinh lại hai bản vá và thử vá lên bản sao sạch. bash dong-goi.sh
set -e; G=/private/tmp/city/world/r5/giao; T=/private/tmp/city/world/r5/thu; S=/private/tmp/city/sim/giao-cang-2b; R=/private/tmp/city/render/wt/games/city/client/src/live/carry.ts; W=$(mktemp -d)
mkdir -p $W/a $W/b; for f in core/narrate.ts core/gen.ts core/money.ts era/medieval.ts era/future.ts core/ve-sau.ts content/ten-noi.ts; do mkdir -p $W/a/$(dirname $f) $W/b/$(dirname $f); if [ -e $S/$f ]; then cp $S/$f $W/a/$f; fi; cp $T/sim/$f $W/b/$f; done
(cd $W; diff -ruN a b > $G/sim.patch || true; diff -u --label a/carry.ts --label b/carry.ts $R $T/client/src/live/carry.ts > $G/carry.patch || true)
mkdir $W/thu; cp -R $S $W/thu/sim; cp $R $W/thu/carry.ts; chmod -R u+w $W; cd $W/thu/sim; patch -p1 -s < $G/sim.patch; for f in core/narrate.ts core/gen.ts core/money.ts era/medieval.ts era/future.ts core/ve-sau.ts content/ten-noi.ts; do cmp $f $T/sim/$f; done; cd ..; patch -p1 -s carry.ts < $G/carry.patch; cmp carry.ts $T/client/src/live/carry.ts
cp $T/../../events/cau-ke.json $T/../../events/noi-chon.json $G/; echo "vá khớp; $(wc -l < $G/sim.patch) dòng sim, $(wc -l < $G/carry.patch) dòng carry"
