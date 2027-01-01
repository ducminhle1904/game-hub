#!/bin/bash
# lap.sh [hạt...]: đo lặp cả năm thời, 3 tiến trình một lúc, chừng 25 giây
S="${*:-8 21 34 70001 81234 555}"; for g in "medieval modern future" "1 2"; do for e in $g; do nice -n 10 node --no-warnings /private/tmp/city/skyline/nha/lap.ts $e $S & done; wait; done
