#!/bin/bash
# nop.sh <chặng> <ra.jpg>: ba mức nhìn (từ biển, khu, vỉa hè) x (high ngày, high đêm, low ngày, low đêm), chụp trên 5421
cd /tmp/cityspike/m7; P=$1; B=nop$1; C=$(node -e 'console.log(JSON.parse(require("fs").readFileSync("goc.json"))[process.argv[1]].quan)' $P); a=(); i=(); f=""; n=0
for v in "tp|z=0&x=10&z0=-10&yaw=1.15" "khu|z=0.5&x=-10&z0=-10&yaw=1.35" "vh|$C"; do r=""; for s in "high 11" "high 21" "low 11" "low 21"; do set -- $s; k=${v%%|*}-$1-$2; a+=("$k|phase=$P&q=$1&h=$2&${v#*|}"); i+=(-i $k.png); r+="[$n]"; n=$((n+1)); done; f+="${r}hstack=4[r$((n/4))];"; done
nice -n 10 node cang.mjs $B 5421 chrome "${a[@]}" | awk '{print $1,$2,$3,$NF}'; cd $B; ffmpeg -v error -y "${i[@]}" -filter_complex "${f}[r1][r2][r3]vstack=3,scale=2880:-1" -q:v 2 /private/tmp/city/render/ghep/$ANH
