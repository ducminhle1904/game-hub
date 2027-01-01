G="v=1"; O=/private/tmp/city/render/xe/anh/thu
S=1400x620 /tmp/cityspike/xem.sh $O l1 "$G&kit=b&gap=.8&show=wagon:0:0,wagon:1:0,wagon:2:0,wagon:3:0&yaw=.5&pitch=.3&far=16&y=1&fov=28&v=2&roll=.6" l2 "$G&kit=c&gap=.8&show=wagon:0:3,wagon:1:3,wagon:2:3,wagon:3:3&yaw=1.2&pitch=.2&far=16&y=1&fov=28" | cut -c1-220; node /tmp/cityspike/ghep.mjs $O/_.png 1 1400 620 $O/l1.png $O/l2.png
