#!/bin/bash
# chup.sh [cờ của mo-do.mjs...]: mở lại cổng 5432 (không tự nạp lại mã) rồi chụp bộ "sau"
/private/tmp/city/skyline/nha/chung/mo-lai.sh || exit 1
nice -n 10 node __REPO__/games/city-nha/tools/mo-do.mjs "$@"
