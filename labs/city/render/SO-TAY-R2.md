# Sổ tay vòng 2 (render) - để nối lại khi mất ngữ cảnh
Worktree: __REPO__, chỉ sửa games/city/. Vòng 1 cất ở render/vong1-ma-nguon.tgz.
task_4d72cbbb57e0 / ctx_eca56438e850. Cổng 5411-5419.
## Kiến trúc
- build/ chạy trong Worker: kit.ts, modern.ts (house() của art + 15 loại tạm), medieval.ts, future.ts, props.ts, ground.ts, chunk.ts, worker.ts, room.ts (nội thất).
- Mảnh = khu (block) + đường, nút nó sở hữu. Mỗi mảnh 6 hình: đất, bậc 0-3, bóng. Kho hình trên GPU: BatchedMesh + ngăn theo cỡ (setGeometryAt), tải từng phần mỗi khung rồi mới lật.
- Texture RG32UI mỗi nhà: 48 bit cửa sổ + 8 bit cao + 8 bit cờ. Tường xa tự vẽ cửa sổ bằng shader (_TAG.w = 20 + bit mỗi tầng).
- render/: gfx, paint, city.ts (thay town), roof.ts (thay house), crowd, traffic. sim.ts viết lại theo lưới đi bộ và làn của art.
- Góc mẫu far: eye (-47.9,-126.9,83.7) at (14.4,-17.6,2) fov 34; near: eye (50.46,-56.48,10.35) at (43.26,-36.74,1) fov 36 (toạ độ bản đồ x đông y bắc z cao; bản đồ cũ maps-r1/modern-1.json). Nắng far dir (.329,-.612,.719), near (-.307,-.533,.788), power 3.2 hemi 1.15 fog 150-680 exposure 1.03
## Tiến độ (31/12, chiều)
- XONG mục 1 bản đầu: dev-city.ts, city.ts, store.ts, crowd.ts, traffic.ts, roof.ts, sim.ts, phone.ts chạy, tsc 0, Chrome + WebKit không lỗi. Mở mái bệnh viện, căn hộ, văn phòng đã chạy (mục 5 cơ bản có).
- Bản đứng yên games/city-xem/ ĐÃ GIAO điều phối (reply msg_18552aba5ad1). Không sửa nó nữa.
- LUAT-ENGINE.md: 9 điểm. Đang làm: 1 water.ts+mirror, 2 LEAFY (define = biểu thức theo tag 13) + buildGrass, 3 air.sun/mist/extra, 6 store.ts viết lại bằng API công khai của BatchedMesh (addGeometry dự trữ, setGeometryAt, setVisibleAt trong onBeforeShadow), 4 suggest+restored, 5 pending=0.
- Công cụ tạm: /tmp/cityspike/shot.mjs <ra.png> <query> <js|-> ... ; tile.mjs ra cột rộng ảnh...; vite 5411 pid ở /tmp/cityspike/vite.pid
- Bản đồ mẫu cũ maps-r1/modern-1.json cần đổi định dạng -> assets/maps/mau-1.json để chụp đúng góc (cam=, sun=).
- !!! KHÔNG sửa games/city-xem/, KHÔNG tắt server 5421 (PID 52231, điều phối mở) tới khi điều phối báo, kể cả khi xong.
- Điều phối thêm 3 lỗi phải sửa ở games/city/: (1) mức cả thành phố như đồ chơi, nền cỏ trống, mái việc công quá gắt; (2) theo người thì camera phải thấy mặt và phố; (3) mép cắt mái bị cong ở góc trái -> cắt phẳng theo từng bức tường.
- XONG điểm 6: store.ts chỉ dùng API công khai (three 0.187.0), chạy tour 12 việc/giây không lỗi, pending 0. Sổ lịch sử dài 900 việc (map=log&seed=8&from=60).
- ĐANG: nước (water.ts, mesh riêng), lawn.ts (buildGrass bám camera, mặt nạ từ worker), LEAFY tag 13, ruộng ở khu chưa mở, CIV dịu 30%, roof cắt phẳng theo tường, camera theo người thấy mặt, đêm tối phố + air.extra.
- 15:40: ảnh so mẫu: r2/so/luot1..3 (so.sh <lượt>, 8 giây). Lượt 3: reskin() trong modern.ts thay cửa sổ nhợt của bậc vừa, xa; đêm 80% ở nhà còn thức.
- 15:45 ĐIỀU PHỐI NHỜ (msg_0479163b826a): ghép citygen mới của art vào games/city/: Building.nav (cây lối đi từ cửa tới chỗ), cửa phòng khoét vách, stairU/stairSpiral + lỗ sàn tầng trên, đồ đạc đủ 17 loại, số hiệu Room/Spot/Item lệch. Điểm 7 LUAT-ENGINE đã đóng (giữ geo.ts cho nhà trong Worker).
- 16:00 XONG ghép nav/cửa/cầu thang: sim.within(), roof.stand(), room.ts (slab trừ lỗ, giếng thang, lan can), props stairU/stairSpiral, sim.seat + ?fill=. Ảnh r2/anh/loi-di-trong-nha.jpg. Script: /tmp/cityspike/many.sh (nhiều cảnh song song), walkin.mjs.
- TIẾP: mục 4 ba thời (map=log), mục 3 đổi hình đo khung dài nhất, rồi đo cost, webkit, ROUND2.md.
- 16:20 XONG mục 4 (ảnh r2/anh/ba-thoi*.png), mục 5 (mo-mai-*.png). Mục 3: /tmp/cityspike/morph.mjs <ra> <viec|luot> <mức> <z> [--flash] ra r2/so-do/*.json. Đã sửa: nháy về bậc xa (city.ts fallback), nhà lún rồi mọc lúc nâng tầng (height()), low thiếu chỗ kho. Kết quả nháy: 0/719 và 0/737 khung. CPU thêm tối đa ~2 ms.
- GPU bị Brave của người dùng chiếm ~98%: mọi số ms GPU đánh dấu MÁY BẬN; đo xen dungeon/3 (mốc 3,8-4,2 ms) để quy đổi.
- Đã thêm q=auto (pipe.suggest). Mất context: hồi đủ, tụt về medium theo luật core.
- CÒN: so mẫu lượt cuối; cost ba mức x 4 zoom x 1000/2500 x dpr 1/2; webkit; trang điện thoại chạy thử; ROUND2.md <900 chữ; tắt vite 5411 (PID /tmp/cityspike/vite.pid), không tắt 5421.
- XONG vòng 2 (16:09): ROUND2.md, r2/so-do.md, viec-ba-thoi.md. Server 5411 đã tắt, 5421 để nguyên cho điều phối.
