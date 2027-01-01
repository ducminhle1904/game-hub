B=http://localhost:5411; O=/tmp/cityspike/final
load() { sysctl -n vm.loadavg | awk '{print $2}'; }
quiet() { for i in $(seq 1 ${1:-60}); do L=$(load); awk "BEGIN{exit !($L<7)}" && { echo "tải $L, đo" >> $O/log; return 0; }; sleep 10; done; echo "hết giờ chờ, tải $(load), vẫn đo" >> $O/log; }
for W in chuan cost night; do quiet 90; date "+$W bắt đầu %H:%M:%S tải $(load)" >> $O/log; games/city/tools/bench.sh $B /tmp/cityspike/soi2 $W > $O/$W.txt 2>&1; date "+$W xong %H:%M:%S tải $(load)" >> $O/log; done
quiet 30; node games/city/tools/measure.mjs $B cpu > $O/cpu.txt 2>&1; date "+cpu xong %H:%M:%S tải $(load)" >> $O/log
