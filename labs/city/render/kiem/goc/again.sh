cd __REPO__
B=http://localhost:5411; O=/tmp/cityspike/final; M=games/city/tools/measure.mjs
note() { echo "$1 $(date +%H:%M:%S) tải $(sysctl -n vm.loadavg | awk '{print $2}')" | tee -a $O/log; }
note 'chuan lại'; games/city/tools/bench.sh $B /tmp/cityspike/soi2 chuan > $O/chuan.txt 2>&1; note 'chuan xong'
node $M $B cpu --slow 6 > $O/cpu-cham-6.txt 2>&1; note 'cpu chậm xong'
node $M $B zoom > $O/zoom.txt 2>&1; note 'zoom xong'
node $M $B pace > $O/pace.txt 2>&1; note 'pace xong'
mkdir -p $O/pop; node $M $B pop $O/pop > $O/pop.txt 2>&1; note 'pop xong'
cat $O/chuan.txt $O/cpu-cham-6.txt $O/zoom.txt $O/pace.txt; sort -t'|' -k4 -r $O/pop.txt | head -5; ls $O/pop
