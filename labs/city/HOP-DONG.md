# Hợp đồng giữa các nhóm: thành phố đổi hình

Chốt ngày 31/12/2026, 16 giờ 10, vì `civic` (`CityMsg`) và `art` (`Step`) đang tả cùng một việc bằng hai kiểu. Bản này thắng khi tài liệu của nhóm nào ghi khác.

1. **Một nguồn duy nhất cho hình của thành phố: `Step` ở `art/citygen/types.ts`.** Bản lưu, tua lại và phần vẽ đều dựa vào sổ `Step`. `civic` quyết định việc gì xảy ra, rồi phát `Step`.
2. **Bỏ khỏi `CityMsg`: `site`, `place`, `gone`, `road`, `era`.** Thay bằng `build`, `civic`, `merge`, `renew`, `raise`, `convert`, `raze`, `stage`, `open`, `widen`, `bridge`, `signal`, `calm`, `phase`.
3. **Giữ lại hai gói không đổi mặt bằng: `wear`** (mức cũ nát) và **`tech`** (món của phát minh gắn lên nhà). Mỗi gói mang giây mô phỏng `at`. `Step` khi gửi đi cũng bọc `{ at, ev, step }`, với `ev` là sự kiện gây ra nó, để nút "Vì sao" trả lời được cho từng ngôi nhà.
4. **Giai đoạn xây**: `art` 0 móng, 1 khung, 2 bọc tường, `null` là xong. Quy đổi từ `civic`: 1, 2, 3, 4. Giai đoạn 0 của `civic` (cắm mốc, chưa khởi công) chỉ nằm trong `civic`; lúc khởi công mới phát `build`.
5. **`tier` của `civic` là `floors` của `art`**, số tầng thật. Không gửi `tier`.
6. **Số hiệu**: nhà, lô, đường dùng số hiệu của `art`, không dùng lại, tối đa 16.384 nhà mỗi ván. Tên riêng, năm dựng, chủ sở hữu nằm ở `civic`, tra theo số hiệu nhà.
