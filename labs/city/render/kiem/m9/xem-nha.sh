# ghép các ảnh nhà của một chặng trên nền xám lam để xem: bash xem-nha.sh <chặng> <tấm ra>
cd /tmp/cityspike/m9/nha; L=(c$1-*.png); n=${#L[@]}; a=(); f=""; h=""; for i in "${!L[@]}"; do a+=(-i "${L[$i]}"); f+="[$i]split[u$i][v$i];[u$i]drawbox=c=0x6f8f9f:t=fill:replace=1,format=rgba[w$i];[w$i][v$i]overlay=format=auto,scale=340:520:force_original_aspect_ratio=decrease,pad=360:540:(ow-iw)/2:oh-ih:0x6f8f9f[a$i];"; h+="[a$i]"; done
ffmpeg -y -v error "${a[@]}" -filter_complex "$f${h}hstack=$n" "$2" && echo "${L[@]}"
