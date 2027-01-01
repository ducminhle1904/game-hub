#!/bin/zsh
# Tải nguồn, mỗi gói một thư mục. Chạy lại thì bỏ qua file đã có.
cd ${0:a:h}/../raw
( [ -s mh-assets/a.zip ] || curl -sL -m 1500 -o mh-assets/a.zip https://files2.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip; echo "mh-assets $?" ) &
( [ -s mh-base/a.tgz ] || curl -sL -m 900 -o mh-base/a.tgz https://codeload.github.com/makehumancommunity/makehuman/tar.gz/refs/heads/master; echo "mh-base $?" ) &
( [ -s mpfb2/a.tgz ] || curl -sL -m 900 -o mpfb2/a.tgz https://codeload.github.com/makehumancommunity/mpfb2/tar.gz/refs/heads/master; echo "mpfb2 $?" ) &
( B=https://raw.githubusercontent.com/kirbycope/godot-3d-player-controller-v2/$1; grep -vE '^0 |Unreal|_Normal|_Roughness|_ORM|tscn|\.md$' /tmp/kc.txt | sed -E 's/^[0-9]+ //' | while read -r f; do o="quaternius/${f#assets/}"; [ -s "$o" ] && continue; mkdir -p "${o:h}"; curl -sL -m 120 -o "$o" "$B/${f// /%20}"; done; echo "quaternius xong" ) &
( B=https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master; grep -E 'Assets/Avatars/(Adults|Children|Professions)/[^/]+/[^/]+\.png$' /tmp/rb.txt | sed -E 's/^[0-9]+ //' | xargs -P 6 -I{} sh -c 'o=rocketbox/xem/$(basename {}); [ -s $o ] || curl -sL -m 60 -o $o '$B'/{}'; curl -sL -o rocketbox/LICENSE.md $B/LICENSE.md; echo "rocketbox ảnh xong" ) &
wait
