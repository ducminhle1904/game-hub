#!/bin/bash
# snap.sh <tên> <query> <mức> [thêm...]
N=$1; Q=$2; L=$3; shift 3
node .claude/skills/game-engine/scripts/scenes.mjs http://localhost:5411 /tmp/cityspike/s/$N --only $N --levels $L --add "$N=/games/city/dev-city.html?hud=0&q={q}&$Q" "$@" 2>&1 | tail -25
