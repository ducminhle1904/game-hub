cd __REPO__
O=/tmp/cityspike/final
for W in layers parts open; do games/city/tools/bench.sh http://localhost:5411 /tmp/cityspike/soi2 $W > $O/$W.txt 2>&1; echo "$W xong $(date +%H:%M:%S) tải $(sysctl -n vm.loadavg | awk '{print $2}')" | tee -a $O/log; done
cat $O/layers.txt $O/parts.txt $O/open.txt
