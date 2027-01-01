B=http://localhost:5411; O=/tmp/cityspike/bench; D=/private/tmp/city/render/do
for w in cost night layers parts open; do games/city/tools/bench.sh $B $O $w > $D/$w.txt 2>&1; done
for m in cpu zoom pace mem; do node games/city/tools/measure.mjs $B $m > $D/$m.txt 2>&1; done
node games/city/tools/measure.mjs $B cpu --slow 6 > $D/cpu-cham-6.txt 2>&1
node games/city/tools/measure.mjs $B pop /private/tmp/city/render/do > $D/pop.txt 2>&1
echo xong
