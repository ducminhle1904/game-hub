#!/bin/bash
cd /private/tmp/city/render/xe/nguon/objaverse
node /tmp/cityspike/anh.mjs 20f9*/m.glb ../anh-dan/sedan '^(Body_5|Optics_5|Wheel_4)$'
node /tmp/cityspike/anh.mjs fcc1*/m.glb ../anh-dan/amb .
node /tmp/cityspike/anh.mjs a959*/m.glb ../anh-dan/bus .
cd ../anh-dan; ls -la */* | awk '{print $5,$9}'; node /tmp/cityspike/ghep.mjs ../anhmau/dan.png 3 640 640 sedan/*mau* amb/*mau* bus/*mau*
