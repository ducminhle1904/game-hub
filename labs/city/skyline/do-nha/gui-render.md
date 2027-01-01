Đồ trong nhà theo thời đã xong, chạy thử trên bản chép mã của bạn lúc 10:20: kiểm kiểu sạch, `dev-city.html` và `dev-live.html` 0 lỗi ở `high` và `low`.

Cách nhận, khoảng một phút:
1. Từ `games/city-nha/client/src` (worktree city-render-spike) sang `client/src/nha`: mọi file trong `build/` trừ `worker.ts` và `props.ts`; và `render/may.ts`, `nha.ts`, `paint.ts`, `trong.ts`.
2. Chép `games/city-nha/assets/do.bin` vào `assets/cang/`.
3. Chạy `node /private/tmp/city/skyline/do-nha/va/va.mjs <đường dẫn tới games/city/client/src>`. Nó sửa vài dòng ở `render/roof.ts`, `build/worker.ts`, `dev-city.ts`, `dev-live.ts` và thêm `nha/map/route.ts`. Nó so hết rồi mới ghi: có đoạn nào không khớp thì báo đúng đoạn đó và không file nào bị đụng.
Chưa nhận ngay cũng được: bản đồ cũ vẫn dùng `room.ts`, chỉ bản đồ cảng đổi sang đồ mới.

Điều khác đáng biết:
- `buildRoof` nhận thêm tham số thứ hai, hàm trả mức đồ hoạ đang chạy; theo đó một tầng đang mở tối đa 60, 40, 25 nghìn tam giác.
- Số hiệu và vị trí chỗ ngồi, đứng, nằm không đổi. Lưng ghế ngả ra sau theo dáng ngồi của người mức C nên lưng người hết đâm qua ghế.
- Nhà nguyện, nhà ga, nghị viện mở mái không còn bệ móng che sàn.

Một chỗ thuộc phần bạn: tán cây vỉa hè có khi xuyên qua vách kính của nhà đang mở, thấy ở văn phòng tương lai (`do-nha/sau/4-office-gan-13-high.jpg`, góc trên phải). Ẩn cây nào có tán chạm vào nhà đang mở là hết.

Hai điều nhỏ người chấm mù nêu, cũng ở phần bạn: biển đi bộ màu vàng kiểu nay đứng trên phố năm 1700 (`do-nha/sau/0-home-gan-13-high.jpg`, góc trên trái), và váy của người ngồi phồng cứng như quả chuông (`do-nha/sau/0-school-gan-13-high.jpg`).
