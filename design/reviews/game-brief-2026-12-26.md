# Design Review: Junk Battle — Game Brief

Ngày review: 2026-12-26, trên brief v0.1. Người dùng duyệt cùng ngày: "Ok sửa brief theo đề xuất".
Trạng thái: **mọi điểm bên dưới đã sửa trong brief v0.2.**

## Kết luận: NEEDS REVISION (không chặn mốc 1)

- **Đủ mục:** 6/6 (Pitch, Core loop, Match format, Features, Out of scope, Build order).
- **Phụ thuộc:** genre sheet ✓, ảnh mẫu ✓, `design/systems/car-handling.md` ✓, `data/*.json` ✗ (tạo ở mốc 1).
- **Quy mô:** XL. 40 skill cộng netcode, nên phải làm theo mốc và theo đợt xe.

## Phải sửa trước khi code

### Mốc 1: lái xe

| # | Vấn đề | Sửa thành |
| --- | --- | --- |
| 1 | Camera cách ~8 m, cao ~3.5 m: nóc Bồn Cầu, Máy Giặt, Nồi Cơm che tâm ngắm | Sau xe 9.8 m, cao 6.9 m, chúi 10° |
| 2 | Góc nhìn 75° không nói ngang hay dọc | Dọc 62° nở tới 70°, tức 94° tới 102° ngang trên màn 16:9 |
| 3 | "Lật xe" bằng `R`: nhiều xe cao hơn dài, sẽ lật liên tục | Xe luôn đáp bằng bánh, `R` chỉ gỡ kẹt |
| 4 | Khối va chạm thiếu cho hố thiên thạch và cầu hai tầng | Thêm lòng chảo và mặt cầu |

### Mốc 2: bắn và skill

| # | Vấn đề | Sửa thành |
| --- | --- | --- |
| 5 | Xả Nước: không nói có xuyên xe, xuyên tường không | Xuyên xe, không xuyên tường. Hiện hình đè lên xe khác thì bị đẩy tách ra, không sát thương |
| 6 | Làm chậm, trượt, hất lùi nằm ngoài luật chống khống chế, có thể cộng dồn tới đứng yên | Chỉ cái chậm mạnh nhất có tác dụng, tốc độ không dưới 40% |
| 7 | Nhiều skill thiếu số | Xem bảng "Số mới thêm" bên dưới |
| 8 | Không biết đạn bay ra từ đâu | Bảng xe có cột điểm bắn theo ảnh mẫu |

### Mốc 4: vòng round

| # | Vấn đề | Sửa thành |
| --- | --- | --- |
| 9 | Vòm trừ máu cố định thì lợi xe nặng (ở −25 HP/giây: 135 HP chịu 5.4 s, 80 HP chịu 3.2 s) | Trừ theo phần trăm máu tối đa |
| 10 | Chưa có luật hòa | Cùng chết thì chia đều điểm thắng round, không ai được tính một round thắng |
| 11 | Chết vì vòm, bẫy hay bị đẩy: chưa biết ai được điểm. Chưa có luật khi bằng điểm | Người gây sát thương cuối trong 5 giây. Bằng điểm thì xét số round thắng, rồi số hạ gục |
| 12 | Chưa có vị trí bệ. Cả round ~16 pod, tức ~9 vũ khí cho 10 người | 4 bệ vòng trong, 4 bệ vòng ngoài. Còn đông xe thì mỗi đợt rơi nhiều pod hơn |
| 13 | Lò Nướng Bánh có tầm tối thiểu 12 m, mà từ 3:00 vòm chỉ còn rộng chưa tới 12 m: không bắn được ai | Tầm tối thiểu 6 m |

## Nên sửa

- Mìn hiện từ 25 m kèm cột sáng, không phải 15 m: ở tốc độ tối đa cần thấy trước 15–16 m để né, mà 8–14 m đầu bị xe mình che.
- Hoán Đổi khóa 1 giây thay vì 0.6: ở ping 150 ms, 0.6 giây chỉ còn chưa tới 0.2 giây cho mục tiêu phản ứng.
- Trận dài nhất ~17.5 phút, không phải 15.
- "Hai người cuối bảng có vũ khí" chỉ áp dụng từ 5 xe: phòng 2 người thì cả hai đều là cuối bảng.
- Tiêu chí qua mốc viết lại cho đo được.

## Rủi ro khi chơi mạng

- **Nội suy xe khác** làm xe địch trên màn hình lệch ~4.4 m ở ping 150 ms (đo trong mô phỏng). Chạy tiếp mô phỏng từ input
  cuối thì trung vị gần 0, 1% tệ nhất trên 1.3 m. Brief v0.2 chọn cách sau.
- **Colyseus chạy trên WebSocket (TCP).** Mất gói 2% ước tính làm khựng 0.2–0.3 giây, vài giây một lần. WebTransport còn thử
  nghiệm. Đo ở mốc 3 rồi quyết.
- **Xe tàng hình** lộ vị trí với client đã bị sửa, trừ khi server giấu bằng `StateView`.

## Ghi chú Babylon.js

- `renderOutline` tốn 3 draw call mỗi mesh. 10 xe kèm bóng đổ ước tính ~120 trên ngân sách 150: gộp viền vào mesh
  (inverted hull) và dùng instance cho bánh xe.
- Góc nhìn camera của Babylon tính theo chiều dọc.

## Số mới thêm

Brief v0.1 để trống các chỗ này. Claude chọn số khởi điểm, **bạn chưa xem từng số**, và chưa số nào được chơi thử.

| Chỗ | Số |
| --- | --- |
| Tốc độ đạn (m/s) | Súng Ray 120, Vòi Rồng 60, Súng Ba Nòng 80, Pháo Băng 70, Tên Lửa Bột Giặt 26, Đại Bác Hơi 60, Sóng Âm 50, Bình Gas 30, Đĩa 50. Cối Bánh Mì bay 1.0–1.8 s. Tia Vi Sóng và Laze trúng ngay |
| Tầm | Tên Lửa Bột Giặt 45 m, Bình Gas 60 m, Đĩa 60 m tổng, Laze 80 m, Đèn Hiệu 40 m |
| Mìn | Nổ khi mép xe vào trong 1.5 m |
| Đốt Hậu | Vệt lửa rộng 2 m, cháy 2 s, 5 ST/giây |
| Giáp Bọt | Làm chậm 30% kéo dài 1.5 s |
| Lướt Bọt | Vệt bọt rộng 2.5 m trong 3 s, chậm 30% |
| Giáp Băng | Hơi lạnh bán kính 6 m, chậm 30% trong 1.5 s |
| Bẫy Vắt | Quay vòng 0.5 s trước khi đảo lái |
| Tia Vi Sóng | Lên mức 14 ST/giây sau 1.5 s giữ trên một xe |
| Lốc Xoáy | Hút 6 m/s |
| Bệ đáp | Cách tâm 16 m và 36 m. Một pod cho mỗi 4 xe còn sống, làm tròn lên |
| Vũ khí nhặt | Bắn từ nóc xe |

## Nguồn đã đọc

- https://docs.colyseus.io/server/transport/webtransport
- https://docs.colyseus.io/state/view
- https://docs.colyseus.io/netcode/client-prediction
- https://docs.colyseus.io/room/reconnection
