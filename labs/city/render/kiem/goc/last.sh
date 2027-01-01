cd __REPO__
B=http://localhost:5411; O=/tmp/cityspike/final; mkdir -p $O/shots; M=games/city/tools/measure.mjs
( node $M $B mem > $O/mem.txt 2>&1; echo "mem mã $?" ) &
( node $M $B film $O/shots/zoom-theo-chan.mp4 > $O/film.txt 2>&1; echo "film mã $?"; tail -3 $O/film.txt ) &
( node games/city/tools/shots.mjs $B $O/shots > $O/shots.txt 2>&1; echo "shots mã $?"; tail -3 $O/shots.txt ) &
wait; cut -c1-330 $O/mem.txt; ls -la $O/shots; grep -n "tris\|programs\|JS" $O/mem.txt | cut -c1-900 | tail -c 900
