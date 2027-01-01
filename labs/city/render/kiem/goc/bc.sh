# bash bc.sh <thư mục ra> [engine] : 16 cảnh B cạnh C (vỉa hè 6 m, con phố; ngày, đêm; high, low), ghép có nhãn, in lệnh vẽ và nghìn tam giác
set -e; cd /private/tmp/city/render/wt; O=$1; E=${2:-chrome}; mkdir -p $O; V="map=modern&n=2500&m=400&hud=0&speed=0"
J='const g=d.gfx.pipe.renderer.info.render; let c=0,t=0; for(let i=0;i<12;i++){ await new Promise(requestAnimationFrame); c=Math.max(c,g.calls); t=Math.max(t,g.triangles); } return {lenh:c,nghin:Math.round(t/1000),nguoi:d.crowd.stats.lod,xe:d.traffic.stats.lod};'
A=(); for q in high low; do for n in b c; do
A+=("$O/viahe-ngay-$q-$n.png" "$V&h=15&q=$q&nguoi=$n&cam=-29.59,2.1,-27.6,-23.6,0.95,-27.26" "$J" "$O/viahe-dem-$q-$n.png" "$V&h=20&q=$q&nguoi=$n&cam=-20.3,2.1,25.74,-20.53,0.95,19.74" "$J" "$O/pho-ngay-$q-$n.png" "$V&h=15&q=$q&nguoi=$n&x=-24&z0=14&yaw=0.35&z=0.72" "$J" "$O/pho-dem-$q-$n.png" "$V&h=20&q=$q&nguoi=$n&x=-24&z0=14&yaw=0.35&z=0.72" "$J"); done; done
nice -n 10 node games/city/tools/shot.mjs --engine $E "${A[@]}" | sort | sed "s#$O/##" | cut -c1-400
F=(); for c in viahe-ngay pho-ngay viahe-dem pho-dem; do for q in high low; do for n in b c; do F+=("$O/$c-$q-$n.png"); done; done; done
node /tmp/cityspike/ghep.mjs $O/ghep.png 4 960 540 "${F[@]}"
