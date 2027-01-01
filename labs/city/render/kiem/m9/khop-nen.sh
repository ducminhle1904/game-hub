#!/bin/bash
# chạy cả chín lượt khớp lời, ghi log
export BASE=${BASE:-http://127.0.0.1:5413}; bash /tmp/cityspike/m9/khop-het.sh > /tmp/cityspike/m9/khop-het.log 2>&1; echo xong >> /tmp/cityspike/m9/khop-het.log
