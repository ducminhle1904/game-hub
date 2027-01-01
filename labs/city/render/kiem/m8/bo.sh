#!/bin/bash
# bo.sh <bộ> [cổng] [nhân] [nhóm: chang|mua|goc|all]: bộ ảnh vùng quanh thành phố
cd /tmp/cityspike/m8; B=$1; P=${2:-5411}; E=${3:-chrome}; G=${4:-all}; a=()
if [ $G = all ] || [ $G = chang ]; then for p in 0 1 2 3 4; do a+=("c$p|phase=$p&q=high&h=11&z=0&yaw=1.2"); done; a+=("c3-low|phase=3&q=low&h=11&z=0&yaw=1.2" "c3-dem|phase=3&q=high&h=21&z=0&yaw=1.2" "c3-low-dem|phase=3&q=low&h=21&z=0&yaw=1.2"); fi
if [ $G = all ] || [ $G = goc ]; then a+=("g-tay|phase=3&q=high&h=11&z=0.12&x=-120&z0=20&yaw=1.57" "g-ria|phase=3&q=high&h=11&z=0.42&x=-215&z0=30&yaw=1.4" "g-ria0|phase=0&q=high&h=11&z=0.4&x=-150&z0=30&yaw=1.4" "g-bac|phase=3&q=high&h=11&z=0.1&x=0&z0=-120&yaw=0.2"); fi
if [ $G = mua ]; then for m in 0 1 2 3; do a+=("m$m|phase=3&q=high&h=11&z=0&yaw=1.2&mua=$m" "mg$m|phase=3&q=high&h=11&z=0.42&x=-215&z0=30&yaw=1.4&mua=$m"); done; fi
nice -n 10 node chup.mjs "$B" "$P" "$E" "${a[@]}"
