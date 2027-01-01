# Đồ trong nhà theo thời

**Ảnh** ở `do-nha/anh/`, mỗi hàng trước rồi sau, cùng góc: [1700](do-nha/anh/thoi-0.jpg) · [hơi nước](do-nha/anh/thoi-1.jpg) · [điện](do-nha/anh/thoi-2.jpg) · [hiện đại](do-nha/anh/thoi-3.jpg) · [tương lai](do-nha/anh/thoi-4.jpg), hai cột trái ban ngày, hai cột phải ban đêm, mức `high`. [Mức `low`, cùng cách xếp](do-nha/anh/low.jpg). Ảnh cỡ đủ ở `do-nha/sau/`.

## Đã có
- 180 món dựng bằng Blender cho năm thời, dựng hai lần trùng từng byte. Tải 1,9 MB khi mở mái lần đầu.
- Sàn, tường, rèm, tranh, cửa sổ, cầu thang cũng theo thời. Vân gỗ, vải, nhãn hàng vẽ bằng shader.
- Nhà ở và 13 loại nơi công cộng, mỗi nơi có đồ gắn tường riêng.
- Chỗ ngồi, đứng, nằm giữ nguyên số hiệu và vị trí.

## Số
| | `high` | `medium` | `low` |
|---|---|---|---|
| Nghìn tam giác một tầng đang mở, kể cả bóng, nặng nhất / trần | 59,6 / 60 | 39,9 / 40 | 25,0 / 25 |
| Kho lưới nhà, MB / trần | 52 / 60 | 38 / 40 | 24 / 25 |
| Lưới của tầng đang mở, MB, cộng thêm vào kho | 3,3 | 2,1 | 1,5 |

- Đo trên 2.352 tầng: 0 vượt trần, 0 món thiếu hình. Tầng quá đông tự đổi sang hình gọn. Cộng cả tầng đang mở thì `medium` hơn trần kho 0,1 MB, `low` hơn 0,5 MB.
- Dựng một tầng trong Worker: giữa dưới 2 ms, 95% dưới 13 ms, lâu nhất 51 ms (máy tải khoảng 20).
- Mở mái không thêm khựng: khung dài nhất 23 tới 25 ms, bằng lúc chưa mở (12 nhà, `high`).
- Không ghế nào bị lưng người lấn, không lưng ghế nào còn lẹm qua vách.
- Chrome 160 ảnh, WebKit 40 ảnh, trang game `dev-live.html`: 0 lỗi.
- **Chưa đo ms vẽ** vì máy bận. **Chưa thử** iPhone thật.

## Người lạ chấm mù, ba lần, ba người
Điểm so với game indie tốt trên Steam: **5, rồi 5, rồi 5,5 trên 10**. Đồ đạc so với người: thấp hơn, thấp hơn chút, rồi **ngang**. Theo người cuối, **đồ hiện đại vẫn kém**. Sau đó tôi sửa ba món họ chê nhất (bàn máy tính, hàng siêu thị, lò sưởi), chưa ai chấm lại.

Vậy chuẩn "không thấy lệch" đạt ở đồ gỗ thời cũ, chưa chắc ở hiện đại và tương lai.

## Còn kém, nặng nhất trước
1. Dáng ngồi: váy phồng cứng, có người như lún vào ghế. Phần của người mẫu.
2. Lá cây vỉa hè xuyên vách kính. Phần của `render`, đã nhắn.
3. Phòng lớn thưa: văn phòng, bệnh viện chỉ có bàn hay giường xếp đều.
4. Thang xoắn đứng giữa tiệm, che hàng. Vị trí do bản đồ.

## Bàn giao
`render` nhận theo `do-nha/gui-render.md`; đã làm thử trên mã của họ lúc 10:20, kiểm kiểu sạch. Chụp lại: `do-nha/chup2.sh`, `ghep-nop.sh`. Chưa commit.

---
# Vòng 2, 01/01/2027: phòng dày hơn, tương lai rõ hơn, đúng thời

**Ảnh** trước rồi sau, cùng góc; bốn cột trái `high`, phải `low`, ngày rồi đêm: [phòng thưa](do-nha2/anh/1-phong-thua.jpg) · [tương lai](do-nha2/anh/2-tuong-lai.jpg) · [đúng thời](do-nha2/anh/3-dung-thoi.jpg) · [hiện đại](do-nha2/anh/5-hien-dai.jpg)

1. **Phòng thưa**: đồ bày thêm tính lúc dựng, không đụng bản đồ hay số hiệu. Đo 2.320 tầng, 13.799 món: 0 món chặn lối đi hay lấn chỗ người. Giữa phòng vẫn trống vì phải chừa lối.
2. **Tương lai**: kính liền khổ, tường rau, màn hình mỏng, đèn hắt chân tường, người máy giúp việc. Ba người chấm đều nhận ra thời này.
3. **Sai thời**: đúng là bảng đen sai (Mỹ sớm nhất 1801). Đã thay cả 12 dòng sai thời, nguồn ở [sai-thoi.md](do-nha2/sai-thoi.md).
4. **Kho lưới** kể cả tầng đang mở: 55,9 / 39,5 / 24,6 MB, trần 60 / 40 / 25. Tam giác: 0 tầng vượt trần.
5. **Chấm mù**, ba người mới: **5, rồi 5,5, rồi 5 trên 10. Không đạt 6,5.** Sau người cuối tôi sửa gờ tường trước, vệt sáng tủ mát và hai món sai thời; chưa ai chấm lại.

**Vì sao chưa đạt**, theo người chấm:
- Bàn, giường giống hệt nhau xếp thành lưới, sàn trống. Do bản đồ đặt; muốn hết phải đổi cách xếp trong bản đồ.
- Người lún vào ghế, nằm trên mặt chăn. Phần người mẫu.
- Thang xoắn che nửa tiệm. Vị trí do bản đồ.
- Hàng siêu thị, hộc bàn, giường tương lai còn là khối trơn. Phần của tôi.

**Lỗi trang**: Chrome 240 ảnh, WebKit 48, trang game của `render`: 0 lỗi. **Chưa đo ms** (tải máy chưa xuống dưới 4). **Chưa thử** iPhone thật. Bàn giao, **chưa gửi**: `do-nha2/gui-render.md`.
