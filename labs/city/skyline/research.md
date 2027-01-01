# Nghiên cứu: đường chân trời kiểu SimCity 2013

Nhãn: **[đọc]** đọc từ nguồn, **[mã]** đọc trong mã nguồn, **[đoán]** phán đoán. Chưa có số đo của mình ở file này.

## 1. SimCity 2013 đẹp nhờ gì
Nguồn chính là buổi nói của Ocean Quigley ở GDC 2013. Tôi đọc hai bài thuật lại, chưa xem [bản quay](https://gdcvault.com/play/1017823/Building-SimCity-Art-in-the).

| Việc cụ thể | Nguồn | Ta lấy gì |
|---|---|---|
| Nhà 16 x 32 m chỉ tới 256 tam giác, chừng 0,5 mỗi m² nền | [GAME Watch](https://game.watch.impress.co.jp/docs/news/593946.html), [Habrador](https://blog.habrador.com/2015/03/the-secrets-behind-art-of-city-building_16.html) [đọc] | Trần của nhà cao: thân 2 tam giác mỗi mặt, tiền để dành cho đỉnh và bệ |
| Tường tháp là **một mặt phẳng**; cửa sổ, phòng, gờ nổi đều do shader | như trên [đọc] | Đúng cách `paint.ts` đang làm, thêm chiều sâu |
| Vài kiểu cửa sổ, đổi theo **có người hay không**, đọc như biểu tượng | như trên [đọc] | Đèn cửa sổ phải có nghĩa |
| Phòng sau kính nằm chung một ảnh, sâu nông khác nhau | [Joost van Dongen](https://joostdevblog.blogspot.com/2018/09/interior-mapping-real-rooms-without.html) [đọc] | Chỉ bật ở gần |
| Vẻ đẹp chủ yếu do **bảng màu, che khuất, độ sâu trường ảnh**; kỹ thuật vẽ thì phổ thông | GAME Watch [đọc] | Chỉnh màu và bóng trước, thêm shader sau |
| Kiểu chụp mô hình thu nhỏ | [PC Gamer](https://www.pcgamer.com/simcity-e3-trailer-and-screens-show-off-the-glassbox-engines-tilt-shifted-world-a-purple-monster) [đọc] | `tilt` của core, nhẹ |
| "Chi tiết nào cũng phải có việc", vật thể là giao diện | Habrador [đọc] | Đỉnh nhà, đèn, đồ mái nói được toà này là gì |

Không tìm được nguồn về bóng nắng và tầm nhìn xa.

## 2. Nhiều cửa sổ, ít tam giác

| Cách | Tam giác một mặt 40 tầng | Được | Mất |
|---|---|---|---|
| Cửa thật từng ô | trên 2.000 | gờ thật ở vỉa hè | hết ngân sách sau vài toà [đoán] |
| Mô-đun lặp bằng `InstancedMesh` | mỗi ô vẫn trả tiền | gần thì đẹp | dưới vài điểm ảnh là bị tô nhiều lần, lấm tấm |
| **Vẽ bằng toán trong shader** | 2 | nét ở mọi quãng, không tải ảnh, đổi đèn từng tầng | mọi điểm ảnh của tường trả tiền |
| **Hốc cửa giả trong shader** | 2 | tường có bề dày, có bóng dưới lanh tô | chỉ đáng ở gần |
| **Interior mapping** | 2 | thấy phòng, trần sáng, sàn | một phép dò tia vào hộp; xa thì vô ích |

**Chọn**: ba cách in đậm, bật dần theo số điểm ảnh của một ô cửa: dưới 1 chỉ lấy trung bình; từ 3 vẽ ô; từ 12 có hốc và phòng [đoán, sẽ chỉnh khi có ảnh]. Hình thật chỉ cho chỗ làm đổi **đường viền**: thụt bậc, gờ mái, cánh sườn, cột chống, bệ có cửa.

## 3. Dự án đã xem
Đọc README và mã mặt tiền; không chạy cái nào.

| Dự án | Sao | Giấy phép | Cách làm | Lấy gì |
|---|---|---|---|---|
| [neon-zenith](https://github.com/billpwchan/neon-zenith) | 92 | MIT | 9.373 nhà. Tháp vẽ bằng toán: mỗi toà một nhịp cột, chiều cao tầng, tỉ lệ kính, màu dải tường. | **Ý chính**: đèn văn phòng sáng **theo công ty thuê**, từng cụm ô trên một tầng; lọc mép bằng tích phân nên xa không lấm tấm. Viết cho WebGPU nên phải viết lại |
| [fable-cities](https://github.com/rawprogress/fable-cities) | 120 | MIT | Vá `MeshStandardMaterial`, WebGL2. Hốc cửa sâu 0,07 tới 0,22 m bằng shader, bóng dưới bậu; sáu kiểu đỉnh | Cách tối dần trong hốc; cảnh báo: nhìn từ trên, kính soi xuống đất nên **đen**, phải tự tính màu trời. Ngân sách 8 triệu tam giác, không theo được |
| [three-fenestra](https://github.com/codedgar/three-fenestra) | 87 | MIT | Interior mapping gắn vào `MeshStandardMaterial`, lùi về ảnh phẳng khi xa | Công thức hộp phòng. Không lấy ảnh phòng: ta vẽ bằng màu |
| [ProceduralBuildingsThreeJS](https://github.com/achrefelouafi/ProceduralBuildingsThreeJS) | 180 | MIT | Nhà góc phố New York từ đồ thị Blender | Danh sách chi tiết mái và mặt tiền |
| [citygen](https://github.com/hxtnv/citygen) | 34 | MIT | Hộp `InstancedMesh`, shader cửa sổ 10 dòng, chia vùng theo khoảng cách tới tâm | Cách thấp dần ra ngoài |
| [MONUMENT](https://github.com/emollick/monument-brutalist-city-builder) | 15 | MIT | Chín cách ghép khối, sáu kiểu mọc | Tách ghép khối khỏi mặt tiền |
| [Low Poly City Kit](https://github.com/kayquer/kit-cidade-lowpoly) | 12 | CC0 | 207 GLB màu phẳng, dưới 1.500 tam giác | Dự phòng cho trạm xăng, sân bóng |
| [Civitas](https://github.com/reneodlt/civitas) | 10 | AGPL-3.0 | Mô phỏng từng người | Không đọc mã, không chép |

## 4. Kết luận
1. Không dự án nào dùng thẳng được. Tự viết trên khung vá vật liệu của `paint.ts`, học ý từ hai dự án đầu.
2. Mỗi toà là **một dòng số** (nhịp cột, cao tầng, tỉ lệ kính, sọc đứng hay ngang, màu) cộng một chồng khối. Vài chục toà vẫn là một lệnh vẽ.
3. Đẹp hay không nằm ở đường viền, màu và bóng, không ở số cửa sổ.
