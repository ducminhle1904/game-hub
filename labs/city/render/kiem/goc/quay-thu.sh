# quay thử thưa khung rồi ghép tấm: bash quay-thu.sh <fps> <mỗi mấy khung lấy một> <ô ngang>x<ô dọc> [bắt đầu] [kết thúc] (giây từ 20:03:30)
cd /private/tmp/city/render/wt; B=$((25*86400+20*3600+210)); rm -f /tmp/cityspike/thu-*.jpg
nice -n 10 node games/city/tools/live-quay.mjs /tmp/cityspike/thu.mp4 --from $((B+${4:-0})) --to $((B+${5:-2400})) --shots /tmp/cityspike/canh-say.js --fps $1 --size 1280x720 --parts 3 --q medium
ffmpeg -v error -y -i /tmp/cityspike/thu.mp4 -vf "select='not(mod(n,$2))',scale=640:-1,tile=$3" -fps_mode vfr -q:v 4 /tmp/cityspike/thu-%d.jpg; ls /tmp/cityspike/thu-*.jpg
