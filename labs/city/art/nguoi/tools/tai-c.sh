#!/bin/zsh
# Tải người mẫu của bộ hiện đại (MIT): FBX có nét mặt và ảnh màu. Có rồi thì bỏ qua. raw/rocketbox/danh-sach.txt: danh sách file của kho, lấy bằng GitHub API.
cd ${0:a:h}/../raw/rocketbox; B=https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master
N=(Male_Adult_12 Male_Adult_16 Male_Adult_10 Male_Adult_04 Male_Adult_17 Business_Male_01 Female_Adult_01 Female_Adult_03 Business_Female_01 Female_Adult_15 Female_Adult_06 Female_Party_02 Male_Child_01 Male_Child_02 Female_Child_01 Female_Child_02 Male_Adult_03 Business_Male_07 Female_Adult_02 Business_Female_02 Medical_Female_01 Police_Male_03 Fire_Male_06 Medical_Female_03 Construction_Male_08 $@)
for n in $N; do grep -E "/$n/(Export/${n}_facial\.fbx|Textures/[^/]*_color[^/]*\.tga)$" danh-sach.txt | sed -E 's/^[0-9]+ //'; done | while read -r f; do n=$(echo $f | sed -E 's#.*/([^/]+)/(Export|Textures)/.*#\1#'); mkdir -p $n; o=$n/${f:t}; [ -s $o ] || echo "$o $B/$f"; done | awk "!s[\$1]++" | xargs -P 6 -L1 sh -c 'curl -sfL -m 300 -o $0.part $1 && mv $0.part $0 || echo "HỎNG $0"'
echo "đủ: $(for n in $N; do [ -s $n/${n}_facial.fbx ] && echo $n; done | wc -l) / ${#N}"
