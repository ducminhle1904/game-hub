# Sổ tay việc "mọi nhà đẹp như mẫu" (task_382058bd3b63 / ctx_a63b3a3faed8, coordinator orca_session_id:8457032f-ea7b-4315-8bb8-9a810f316643)
Đề: /private/tmp/city/specs/r5-skyline-nha.md. Làm ở games/city-nha/ (worktree city-render-spike), trang dev-nha.html cổng 5431. Không commit, không sửa games/city, nice -n 10, một trình duyệt.
## Thiết kế (chốt 23:35 31/12)
- Mẫu cũ: ĐÓNG BĂNG thành bản build tĩnh trong games/city-skyline (vẫn mở được ở 5431), nguồn chuyển sang city-nha, bản gốc lưu ở /private/tmp/city/skyline/mau-goc.
- Đỉnh đúng dạng Packed của render, 28 byte: pos f32x3; nor i8x4 (w = đèn hắt đêm 0..127); col u16x4 (a = toạ độ dọc tường, số ô cửa / 256); tag u8x4 = [dòng bảng mặt tiền, số nhà thấp, số nhà cao | kiểu<<4, loại mặt]. Biển ảnh: col.rg = uv. Kính tiệm: col.rgb = mét ngang, mét cao, mã tiệm.
- Loại mặt mới 60+ để không đụng số của render.
- Bảng mặt tiền TĨNH (facades.ts, tối đa 256 dòng), dùng chung mọi nhà. Bảng nhà uHouse RGBA32UI mỗi nhà một điểm ảnh: gốc bit đèn, số ô mỗi tầng, độ cao cắt (cm), cờ, hạt.
- Đèn: MỖI Ô CỬA MỘT BIT (tầng x ô quanh nhà). Worker trả bảng ô -> phòng, bên ngoài bật tắt theo phòng. Tầng thuê: ô -> công ty.
- Cắt và mọc nhà: vertex shader kẹp y <= độ cao cắt (không discard, không bóp méo cửa).
- Mỗi nhà một ngăn riêng trong kho, chọn bậc theo TỪNG NHÀ (không theo khu). Toạ độ trong nhà + ma trận.
- Bậc 0 gần (<40 m) đủ chi tiết; 1 (<110 m); 2 (<300 m); 3 xa; 4 bóng.
- Kính tiệm lõm 0,35 m (nội thất bắt đầu ngay sau tường). Bậc thềm nằm gọn trong lô (row lùi 1,5 m).
- Trong nhà: room.ts viết lại theo rise/base; đồ đạc import từ games/city/client/src/build/props.ts.
## Tiến độ
## Chốt với render (msg_24b4ac83ba88), không cần trả lời
- Bảng nhà của tôi tên `uNha` (họ đã có `uHouse` 48 bit). `uWin` giữ nguyên.
- Tôi xuất: `dat(b, k)` k 0..1 độ cao đang mọc, họ dùng cả để hạ nhà chắn camera; `den(b, phong, muc)` bật đèn theo phòng; `bo(b)` gỡ nhà. Họ giữ lịch gọi, tôi giữ bảng.
- Vật liệu nhà nhận thêm uGlow, uGlowC, uGlowN, uSoot, uSootN, uWet, uRim: khai ở U trong games/city/client/src/render/gfx.ts, mã dùng ở games/city/client/src/render/paint.ts.
- Trong nhà khi mở mái (vách, đồ, người) là của render. Vật liệu tôi chỉ cắt phần trên theo uOpen. BỎ việc viết lại room.ts.
- Trần nhà + biểu tượng + bóng: 420 / 220 / 120 nghìn (chặt hơn đề; người và xe họ cần 200 / 130 / 70, nền 180 / 100 / 60).
- Nền ở nen/ và nhánh shader đường, gạch, cỏ, ván, ruộng: render dời sang games/city, giữ một bản ở đó. Họ báo khi dev-city.html?map=cang chạy được thì tôi bỏ nền tạm.
## Nối tiếp 23:50
- Tầng trệt cao đúng `rise` (3,1 / 3,8), lối đi bộ cách tường 0,9..1,5 m: mặt tiệm ép còn 3,55 m, hàng bày lấn <= 0,5 m, bậc thềm nằm gọn 1,5 m.
- Lõi: build/nha.ts (lớp H, lưới ô cửa -> phòng), họ nhà ở build/ho-*.ts, luồng vẽ render/nha.ts (kho theo từng nhà), Worker build/worker.ts, trang dev-nha.html.
- Không lặp: mã 0..95 (12 màu x 8 dáng) cấp theo id, khác hết trong 60 m, không phụ thuộc công năng nên đổi việc không đổi nhà hàng xóm.
## 00:20 01/01/2027
- Trang dev-nha.html chạy (5431). Mã đủ: build/{mesh,facades,nha,cua,khoi,ho-pho,ho-cong,ho-cu,tower,house,landmarks,worker}, render/{paint,nha,gfx,stores}, nen/dat.ts (nền tạm). Hiện đại nhìn đạt ngày và đêm: 80 nghìn tam giác nhà, 16 lệnh.
- Công cụ: `node tools/tam.mjs <ra.jpg> "mood=day" góc...` (góc: `shop:7@lùi,lệch,cao,ngắm,fov` hay `cam=x,y,z,tx,ty,tz,fov`), ghép tấm trong một lần mở trang. Ảnh nháp ở nha/s1.
- Cảnh báo đã gặp: chú thích `//` giữa dòng dài nuốt code; `\b` của sed macOS; luôn chạy tsc trước khi chụp.
- CÒN: 9 công trình GLB (steeple lady mill stadium arches station tank garden ladder); soi thuộc địa, tương lai, hơi nước, điện; mở mái; không lặp 60 m (đo); trần 3 mức; phim xây; so với bản game cũ; scenes.mjs; báo cáo.
## 00:32 01/01/2027
- `node tools/quet.mjs <thời> <mức>`: 80 chỗ trong 13 giây (chạy từng trình duyệt; zsh không tách "$a", truyền hai tham số riêng). Nạp trước không được đuổi hình khác (lỗi đuổi nhau mãi đã sửa ở render/nha.ts).
- Quét đạt: hiện đại high 263/800, medium 245/450, low 232/250; thuộc địa high 179; tương lai high 291. Nhà nặng nhất 80..101 nghìn. `low` cần chừa 50 nghìn cho người xe -> phải hạ cây/nền tạm.
- Ảnh từng thời ở nha/anh/*.jpg.
- 00:45 Không lặp: /private/tmp/city/skyline/nha/lap.sh (25 giây): 30 thành phố, 29.853 cặp cùng loại trong 60 m, 0 giống hệt, 12 gần giống. Kho đổi sang bộ cấp chỗ ghép vùng trống (Dai).
- 00:55 `node tools/phim.mjs <ra.mp4>` (28 giây): phim xây + nâng tầng + đo khựng có đối chứng: đổi hình không thêm gì (nặng nhất bằng lúc không đổi), kho nhà 0,3 ms. Phim ở nha/anh/xay-nha.mp4, tấm ghép .jpg.
- Quãng bậc theo mức: SIZE[mức].far 1,7 / 1,4 / 0,75. Nhà gỗ ba hộ: homes luôn, mixed 1/3 (code%3), trừ nhà rộng >= 13,5 m có thang máy.
- render giữ đồ trong nhà (do-nha.ts), tôi không viết. Ảnh mở mái chụp ở dev-city.html?map=cang của họ (5411/5421).
- CÒN: so với bản game cũ (4 tầm nhìn x ngày đêm x high low), mở mái mỗi loại, scenes.mjs Chrome + WebKit + --cost + --open, báo cáo REPORT.md < 500 chữ, status các thời, worker_done.
- 01:00 Sửa đốm trắng trên kính tiệm (vách phòng giả 2,6 -> 8,5 m, paint.ts), mái hiên sọc ở bản xa (street.ts shopFar). Bản chép ở games/city/client/src/nha là bản 00:25 nguyên vẹn, KHÔNG có sửa riêng: xong mã thì nhắn render chép lại build/ và render/{may,nha,paint}.ts.
## 01/01/2027 09:55, đồ trong nhà
- Mã: build/{do,trong}.ts, render/trong.ts, tools/heroes/do/*.py -> assets/do.bin (gzip sẵn, mở bằng moKho). Bản vá cho render: do-nha/va/va.mjs. Báo cáo: DO-NHA.md.
- Chụp: do-nha/chup.sh (mở lại 5432 rồi mo-do.mjs). mo-do dời máy quay nhưng khung bóng của render vẫn theo máy thật, nên góc `rong` có mảng bóng cụt: không phải lỗi.
- Ghế: lưng ngả theo NGA ở ngoi.py, chọn bằng soi-ngoi.ts. Nhà GLB có phòng (steeple, station, capitol): chia() ẩn bệ móng lọt trong lòng nhà.
- Tên công ty thuê (tầng 5 trở lên): CHỈ lấy ở `/private/tmp/city/world/r5/giao/noi-chon.json`, khoá `modern.tenant`, `future.tenant` (49 tên, loai + bien). Không dùng khoá `office` (của sim), không đặt tên riêng trong mã; thiếu thì nhắn `world`. Mã hiện chỉ gọi bằng số thứ tự công ty, chưa vẽ tên nào.
## 01/01/2027 10:25, sau ba lượt chấm mù
- chup2.sh <ra> <cảnh,...> [cờ]: hai trình duyệt, 160 ảnh 57 giây (`--muc high,low --gio 13,21`). ghep-nop.sh ghép ảnh nộp. thu-giao.sh thử bàn giao trên bản chép mã render. live.mjs mở trang game thật. nha/chung/dong-bang.sh làm mới bản đóng băng của 5432.
- Mã chất liệu đồ 15 (HANG): hàng trên kệ có nhãn. gan() trong trong.ts: đồ gắn tường theo nơi. Đỉnh lẹm vách dưới 20 cm bị ép về mặt vách.
- `g` là alias trong zsh: viết hàm shell vào file bash.
- 01/01/2027 11:20: sim đổi địa chỉ sang dispatch:ctx_c5c13a0e1bad; render ở dispatch:ctx_fb083f642ac6.
## 01/01/2027 11:10, lượt task_c6828170fa96 / ctx_f80b57ad7e2b (đồ bày thêm, tương lai, sai thời)
- Mã mới: build/bay.ts (bày thêm theo nav/Spot), tools/quet-bay.{ts,sh} (không chặn lối, 5 thời), tools/quet-trong.{ts,sh} (trần + MB), heroes/do/{them,them2,cu}.py. Thư mục ảnh: do-nha2/{truoc,sau,mu4}; bảng do-nha2/{bo-phan,sai-thoi}.md.
- Chụp: `do-nha/chup2.sh $PWD/sau <phase:loại,...> --muc high,low --gio 13,21 --goc gan,rong` (dấu hai chấm, không phải gạch). Ghép: do-nha2/ghep.sh <ra> <cột> <rộng> ảnh...
- Người chấm mù thứ 4 (mu4, 11:03): 5/10, đồ "thấp hơn chút" so với người. Chê: người lún ghế (dáng người), thang xoắn 13, bệnh nhân nằm úp trên chăn, máy in nuốt người 8, rèm giường treo que lơ lửng 7/17, tường rau gai 9/14, hàng siêu thị khối + chai 1.
- Đã sửa lúc 11:06 (chưa ai chấm lại): xem ảnh sau. CÒN: chụp lại trọn bộ, kho lưới mục 4, WebKit, nhắn render, báo cáo < 300 chữ vào DO-NHA.md, worker_done.
- 11:25: thêm món giữa sàn cho văn phòng, sảnh; thảm có viền (trai() trong trong.ts). Người chấm thứ 5 xem do-nha2/mu5 (20 ảnh, thứ tự như mu4 + 3-office, 1-hospital).
- 11:30 Người chấm thứ 5 (mu5): 5,5/10; đồ "thấp hơn chút". Chê: thang xoắn 13; người xuyên đồ 16/11/06/08 (dáng người); mép tường cắt vụn 02/13/14/15; sàn trống 07/17; máy in to 08; biểu đồ treo ở nhà ở 09; thẻ đầu giường 20; máy hút mùi 15; tủ mát không cửa 01. ĐANG SỬA các mục này + bóng chân đồ (vành sàn tối dần quanh món, cùng chất liệu sàn, 10 tam giác/món). Xong thì chấm lần 6.
- Bảng lớp: bang_[smf] không được rút gọn (mất chữ ở low).
- 11:35 Đã sửa sau lượt chấm 5: ảnh bóng sàn `san` (trong.ts: dauOf, in_; render/trong.ts: TRONG.dung, TRONG.dat; render phải nhận bản vá do-nha2/va/va.mjs, hai chỗ trong roof.ts), thang xoắn bỏ thành ngoài, gờ tường liền qua cửa, máy dập thấp, tranh ở nhà tương lai, chụp hút có ống, tủ mát có vệt kính. Bày đồ nhanh gấp 4,7 (hộp bao tính một lần).
- Trọn bộ nghiệm thu: do-nha2/tron-bo.sh (chụp 240 ảnh + trần + lối đi, có khoá mã). Ảnh nộp: do-nha2/ghep-nop.sh.
- CÒN: chấm mù lần 6 (mu6), WebKit, nhắn render, báo cáo < 300 chữ, worker_done.
- 11:40 Người chấm thứ 6 (mu6): 5/10; đồ thấp hơn (nhẹ ở thời cũ, rõ ở hiện đại và tương lai). Trọn bộ tron-bo.sh đạt. Sửa nốt: vệt kính tủ mát (đọc ra que), gờ tường một màu; rồi dừng, báo điểm thật.
