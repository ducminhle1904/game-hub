#!/bin/bash
# chup.sh <bộ> [thêm tham số] [cổng] [nhân]: bộ góc chuẩn của bản đồ cảng
cd /tmp/cityspike/m7; X="${2:-phase=3&h=11&q=high}"; nice -n 10 node cang.mjs $1 ${3:-5411} ${4:-chrome} "tp|$X&z=0&x=10&z0=-10&yaw=1.15" "khu|$X&z=0.5&x=-10&z0=-10&yaw=1.35" "via-he|$X&z=0.97&x=18&z0=-8&yaw=1.5" "ben|$X&z=0.6&x=150&z0=-40&yaw=1.9" "bo-song|$X&z=0.62&x=50&z0=40&yaw=1.1" "pho|$X&z=0.9&x=60&z0=-60&yaw=0.3"
