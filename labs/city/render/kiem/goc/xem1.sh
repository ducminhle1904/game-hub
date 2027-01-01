#!/bin/bash
cd /private/tmp/city/render/xe/nguon/objaverse; /private/tmp/city/art/venv/bin/python3 -I ../../py/xem.py $PWD/../anhmau/o/$1.png $1/m.glb 2>&1 | grep 'cỡ' | sed "s/^/${1:0:8} /"
