#!/bin/bash
# xe.sh <ra.png> <query> [js] : chụp phòng xem xe
cd __REPO__; node games/city/tools/shot.mjs --dir /games/city/dev-xe.html --size ${S:-1100x560} "$1" "hud=${HUD:-1}&$2" "${3:--}"
