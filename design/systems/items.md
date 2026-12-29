# Vật phẩm rơi và Nộ (Items and rage)

Trạng thái: **đã code** (v4.1, 2026-12-28), chờ bạn chơi thử. Bản 4.1: Nộ Chùm của Bồn Cầu lên 7 ST mỗi viên, và bẫy của chín xe được ném
đi (`skills.md` mục 3.6). Bản 4.0 theo tài liệu kỹ năng của chín xe
(`Mockup-References/Cars/Define-Skills-9-Cars.docx`): mỗi xe có chiêu riêng cho "Nộ cấp 1", "Nộ cấp 2 (Ultimate)" và "Khi có Nộ" của bẫy,
khiên, di chuyển, thay vì một công thức nhân chung. Bồn Cầu không có trong tài liệu đó nên giữ nguyên. Kết quả kiểm ở cuối mục 9. Hồi máu,
giáp, vũ khí nhặt và pod vàng trong brief chưa làm, vẫn ở mốc 4.

Đọc kèm `skills.md`: khung 4 ô skill, hiệu ứng, sát thương và luật của từng khuôn nằm ở đó.

**Số liệu ở đây từ đâu ra.** Mọi con số là số khởi điểm. Sức mạnh từng món đo bằng chính mô phỏng trong `src/game/`, với
bot. Chưa ai chơi thử.

Quy ước: đơn vị là mét, giây. "Nhịp" là một bước mô phỏng, 1/60 giây. ST = sát thương.

### Chỗ bạn chưa nói rõ, và lựa chọn trong bản này

Chưa thích điểm nào thì đổi điểm đó: phần lớn là một con số trong `data/`.

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Nộ đến từ đâu | Từ vật phẩm nhặt được, như trước. Mỗi vật phẩm làm mạnh một ô skill trong 10 giây | Tài liệu kỹ năng tả Nộ làm gì, không tả lấy ở đâu. Cách nhặt đã có và đã chạy tốt |
| Nộ cấp 1 và cấp 2 | Là **hai vật phẩm khác nhau** cho cùng ô tấn công, mỗi món một hình một màu. Không phải leo từ cấp 1 lên cấp 2 | Nhìn món đồ dưới đất là biết, và có lý do để chọn món mà tranh |
| Đang có loại này mà nhặt loại kia | Đổi sang loại vừa nhặt, đếm lại 10 giây | Một nút chỉ bắn được một kiểu |
| "Khi có Nộ" của bẫy, khiên, di chuyển | Ba vật phẩm riêng, mỗi món một ô. Tên giữ như cũ: Trap Khổng Lồ, Khiên Vàng, Siêu Tốc | Một món làm mạnh cả bốn ô thì ai nhặt trước là thắng |
| Skill đang hồi lúc nhặt | Hồi xong ngay | Bẫy hồi 12 giây, vật phẩm chỉ 10 giây: không hồi ngay thì nhặt được cũng như không |
| Nhặt cùng loại lần nữa | Tính lại 10 giây từ đầu, không cộng dồn | Tránh giữ một loại quá lâu |
| Nhặt nhiều loại | Mỗi loại đếm giờ riêng, dùng cùng lúc được | |
| Món đồ khổng lồ bay thế nào | Mười món bay như nhau: 45 m/s, xa 45 m, 1.2 giây một món. Khác nhau ở lúc vỡ | Người chơi chỉ phải học một lần cách né |
| Khiên Vàng có luôn bật đạn không | Chỉ của Bồn Cầu, Chảo và Lò Nướng Bánh. Bảy xe kia theo đúng tài liệu: chặn, hút, gạt, nghiền | Mỗi khiên một hình riêng nên nhìn là biết, không cần một màu chung |
| Tỉ lệ rơi | Năm loại đều nhau, cứ 5 món thì đủ 5 loại | Không ai bị xui. Ô tấn công có hai loại nên được cường hóa nhiều gấp đôi ô khác |
| Bot | Bot đánh trả biết đi nhặt, nhưng chỉ giành khoảng một nửa số món ở gần nó | Để còn phần cho người chơi |

## 1. Tổng quan (Overview)

Vật phẩm rơi từ trên trời xuống các bệ đáp, có cột sáng báo trước 3 giây. Xe nào chạm vào thì một trong bốn skill của xe đó
mạnh lên trong 10 giây.

| Vật phẩm | Hình | Màu | Ô skill | Tác dụng |
| --- | --- | --- | --- | --- |
| **Nộ Cấp 1** | Quả ớt to | Đỏ | Tấn công | Bắn ra món đồ khổng lồ của chính chiếc xe (3.4) |
| **Nộ Cấp 2** | Chùm ba quả ớt nhỏ | Cam | Tấn công | Chiêu cuối của xe: bão đạn hoặc luồng phun hình nón (3.5) |
| **Trap Khổng Lồ** | Bẫy chuột | Tím | Trap | Bẫy to hơn, mạnh hơn, hồi nhanh gấp ba (3.6) |
| **Khiên Vàng** | Vung nồi | Vàng | Phòng thủ | Khiên che mọi phía, và làm thêm một việc nữa (3.7) |
| **Siêu Tốc** | Lon tăng lực | Xanh lá | Di chuyển | Bay, nhảy, lao húc hoặc để lại vệt, tùy xe. Hồi chỉ còn 2 giây (3.8) |

## 2. Cảm giác hướng tới (Player fantasy)

- Thấy cột sáng là cả sân đổi hướng. Có thứ để tranh, không chỉ đuổi bắn nhau.
- "Nó nhặt được ớt rồi, chạy đi!": ai đang mạnh thì nhìn là biết, và 10 giây sau là hết.
- Bị một cái bồn cầu to hơn xe bay vào mặt thì phải bật cười.
- Mỗi xe có năm lần được làm trùm, và mỗi lần một kiểu.

## 3. Luật (Rules)

### 3.1 Rơi

- Đợt đầu báo ở giây thứ 6, sau đó mỗi 12 giây một đợt. Mỗi đợt có **1 món cho mỗi 4 xe còn sống**, làm tròn lên: 2 xe thì 1
  món, 10 xe thì 3 món.
- Rơi xuống một bệ đáp còn trống, chọn ngẫu nhiên. Sân thử có 8 bệ: 4 bệ cách tâm 16 m và 4 bệ cách tâm 36 m.
  Mặt Trăng cũng có 8 bệ: 4 bệ cách tâm 21–30 m, 4 bệ cách tâm 37–44 m. Sao Mộc có 2 bệ ở sàn giữa và mỗi sàn ngoài một bệ.
- Báo trước 3 giây: cột sáng tới trời và một vòng tròn khép dần dưới đất. Rồi món đồ rơi xuống.
- Nằm chờ 20 giây, nhấp nháy 4 giây cuối rồi mất.
- Năm loại được trộn trong một túi: cứ 5 món thì đủ 5 loại, thứ tự ngẫu nhiên.

### 3.2 Nhặt

- Tự nhặt khi mép xe vào gần 1.5 m, cùng tầng (chênh độ cao dưới 1.5 m). Đang bay cao thì không nhặt được.
- Hai xe cùng tới một nhịp thì xe gần hơn được.
- Đang bị khống chế hay đang dùng bất kỳ skill nào vẫn nhặt được.

### 3.3 Cường hóa

- Nhặt xong thì skill đó **hồi xong ngay** và mạnh lên trong 10 giây.
- Skill bắt đầu khi còn hiệu lực thì chạy hết theo bản mạnh, kể cả khi vật phẩm hết giờ giữa chừng.
- Vật phẩm tới khi skill thường đang chạy thì skill đó chạy nốt như cũ, nhưng hồi chiêu sau đó tính theo bản mạnh.
- Hai cấp nộ dùng chung ô tấn công: cái nhặt sau thay cái trước và đếm lại 10 giây.
- Trong 10 giây mở được 3 bẫy, bật được 2 lần khiên, dùng được 2–3 lần di chuyển (Lò Nướng Bánh nhảy được 7 cú).
- Bị hạ thì mất hết. Hoán Đổi (mốc 4) thì vật phẩm đi theo xe, như mọi hiệu ứng khác.

### 3.4 Nộ Cấp 1: món đồ khổng lồ (khuôn `hurl`)

- Giữ chuột trái: cứ 1.2 giây ném một món, bay thẳng 45 m/s, xa 45 m. Món đồ to 3.2 m, dài hơn cả chiếc xe.
- Dễ trúng hơn đạn thường vì to (bán kính 1.6 m so với 0.25–0.4 m), nhưng bay chậm nên né được.
- Trúng xe, vật cứng, mìn hoặc bay hết tầm thì vỡ. Vỡ gần cũng dính, trừ viên cơm của Nồi Cơm Điện: nó chỉ bám vào xe trúng thẳng.
- Xe trúng thẳng văng theo hướng món đồ bay, xe ở gần văng ra xa chỗ vỡ. Lực đẩy chia cho khối lượng: xe nhẹ văng xa hơn xe nặng.
- Đang bất tử thì chỉ còn lực đẩy.

| Xe | Món bay ra | ST | Lan | Trúng thì | Chữ hiện lên |
| --- | --- | --- | --- | --- | --- |
| Bồn Cầu | Bồn Cầu Khổng Lồ | 22 | 8 ST trong 5 m | Nước xối: mọi xe gần đó văng ra | ÀO! |
| Lavabo | Lavabo Khổng Lồ | 18 | 10 ST trong 6 m | Nước nổ tung: mọi xe gần đó văng ra và trượt 0.8 giây | ÀO ÀO! |
| Chảo | Chảo Khổng Lồ Bốc Lửa | 20 | 10 ST trong 5 m | Nổ lửa, trứng văng: mọi xe gần đó văng ra | BÙNG! |
| Thớt | Dao Đầu Bếp Khổng Lồ | 25 | 8 ST trong 4 m | Nhát chém đau nhất, xe trúng văng xa nhất | PHẬP! |
| Tủ Lạnh | Kem Khổng Lồ | 18 | 10 ST trong 5.5 m | Vỡ thành mảnh băng: mọi xe gần đó chậm 30% trong 1.5 giây | RĂNG RẮC! |
| Máy Giặt | Bóng Quần Áo Khổng Lồ | 18 | 10 ST trong 6 m | Bung ra quần áo và bọt: mọi xe gần đó trượt 1.2 giây | BỤP! |
| Lò Vi Sóng | Bắp Rang Phát Nổ | 20 | 14 ST trong 6 m | Nổ thành cả đống bắp nóng, lan đau nhất | BỐP BỐP! |
| Lò Nướng Bánh | Bánh Mì Bơ Khổng Lồ | 18 | 9 ST trong 5 m | Bơ nóng bắn tung tóe: mọi xe gần đó trượt 1 giây | BẸP! |
| Nồi Cơm Điện | Viên Cơm Dẻo Khổng Lồ | 18 | không | Dính chặt vào xe trúng: chậm 50% trong 3 giây | DÍNH! |
| Máy Xay | Bom Trái Cây Khổng Lồ | 20 | 12 ST trong 6 m | Trái cây và nước ép nổ tung ra xung quanh | BÕM! |

### 3.5 Nộ Cấp 2: chiêu cuối của từng xe

Bốn xe bắn cả loạt đạn (khuôn `gun`), sáu xe phun thành hình nón (khuôn `cone`). Số đầy đủ ở `skills.md` mục 3.4 và 3.9.

| Xe | Chiêu | Bấm thế nào | Làm gì |
| --- | --- | --- | --- |
| Bồn Cầu | Nộ Chùm | Giữ: mỗi giây một phát | Sáu viên cùng lúc, tỏa hình nón 12° mỗi bên |
| Lavabo | Pháo Nước Hình Nón | Giữ để phun, tới 3 giây | Đau liên tục và đẩy lùi cả đám |
| Chảo | Bão Trứng Ốp La | Giữ: 1.2 giây một lượt | Bốn chùm năm quả nối nhau, tỏa 18° mỗi bên, không chùm nào giống chùm nào |
| Thớt | Bão Dao | Giữ: 1.5 giây một lượt | Hai loạt chín con dao dàn ngang 30° mỗi bên |
| Tủ Lạnh | Bão Tuyết | Giữ để phun, tới 3 giây | Đau liên tục, đóng băng 1 giây rồi làm chậm |
| Máy Giặt | Lốc Xoáy Máy Giặt | Giữ để phun, tới 3 giây | Cuốn cả đám vào giữa luồng và giữ ở đó |
| Lò Vi Sóng | Siêu Pháo Vi Sóng | Bấm: dồn 0.5 giây rồi tự phóng | Một luồng thật mạnh, chạm là nổ |
| Lò Nướng Bánh | Súng Máy Bánh Mì | Giữ: 1.5 giây một lượt | Hai mươi lát trong 0.9 giây, dàn ngang 20° mỗi bên |
| Nồi Cơm Điện | Nổ Áp Suất | Bấm: dồn 0.6 giây rồi tự bật nắp | Một luồng hơi đẩy lùi rất mạnh |
| Máy Xay | Bão Trái Cây | Giữ để phun, tới 3 giây | Luồng đau nhất |

Hai vòng cung quanh tâm ngắm cho thấy chùm đạn hay luồng phun tỏa rộng tới đâu ở chỗ đang ngắm.

**Nộ Chùm của Bồn Cầu** là viên poo thường nhưng đau hơn: 7 ST thay vì 5, vẫn 120 m/s, xa 45 m. Một viên đi đúng tâm ngắm, năm viên còn lại
chia đều trên một vành quanh nó, cao bằng một phần ba bề ngang. **Càng gần càng đau.** Ngắm giữa một xe hạng trung đang đứng yên:

| Khoảng cách | 6 m | 11 m | 20 m | 44 m |
| --- | --- | --- | --- | --- |
| Số viên trúng | 6 | 4 | 2 | 1 |
| ST mỗi phát | 42 | 28 | 14 | 7 |

### 3.6 Trap Khổng Lồ

**Bồn Cầu:** phao to gấp đôi, bắn ra như phao thường. Tầm nổ 1.5 → 3.9 m, 8 → 16 ST, trói 1.5 → 2.1 giây. Lúc bay cũng to gấp đôi nên dễ trúng
thẳng vào xe hơn. Hồi chiêu 12 → 3.6 giây. Phao đã bắn ra thì giữ nguyên cỡ khi vật phẩm hết giờ.

**Chín xe kia:** vẫn là bẫy của xe đó, ném đi như thường, rộng gấp rưỡi. Viên đạn mang loại bẫy lúc rời xe: vật phẩm hết giờ giữa chừng thì
bẫy vẫn là bẫy có Nộ. Bảng đầy đủ ở `skills.md` mục 3.6, cột "Có Nộ".

| Kiểu mạnh lên | Xe |
| --- | --- |
| Giữ lâu hơn | Lavabo trói 2 giây, Lò Nướng quay 1 giây rồi trượt 1.6 giây, Tủ Lạnh ra rồi còn trượt 1.6 giây |
| Giữ thêm kiểu khác | Chảo trượt thêm bánh, Máy Giặt nhốt trong bong bóng 1 giây, Nồi Cơm trói bằng sợi cơm 1.3 giây |
| Đánh nhiều lần | Thớt: dao bật lại sau mỗi 0.7 giây |
| Hết giờ thì nổ | Lò Vi Sóng hất tung lên trời, Máy Xay hất văng ra xa |

Hồi chiêu 3.6 giây (Lò Vi Sóng 4, Máy Xay 4.5). Vẫn tối đa 2 bẫy trên sân, cái thứ ba làm mất cái cũ nhất.

### 3.7 Khiên Vàng

**Bồn Cầu:** bất tử 1.5 → 3 giây và bật đạn, hồi chiêu 16 → 4.8 giây. Như khiên thường, trong lúc đó vẫn đánh được.

**Chín xe kia:** 4 giây, che mọi phía, hồi 4.8–5 giây. Mỗi xe một kiểu, bảng ở `skills.md` mục 3.7, cột "Có Nộ".

| Kiểu | Xe |
| --- | --- |
| Bật đạn | Chảo trả về đúng đường cũ, Lò Nướng Bánh trả về chỗ kẻ bắn |
| Vòm chặn đạn từ xa | Tủ Lạnh, Máy Giặt (gạt đi), Lò Vi Sóng (hút lại), Máy Xay (nghiền) |
| Chặn sát người và giảm mọi sát thương khác | Lavabo |
| Đẩy hay cắt xe ở gần | Máy Giặt, Máy Xay, Thớt |
| Nổ | Tủ Lạnh và Lò Vi Sóng nổ khi hết giờ, Nồi Cơm nổ mỗi lần trúng đòn |

**Bật đạn** (Bồn Cầu, Chảo, Lò Nướng Bánh):

- Đạn và cả món đồ khổng lồ trúng khiên thì bay ngược lại. Từ lúc đó nó là đạn của chủ khiên: trúng thì chủ khiên được tính. Kẻ bắn vẫn né
  được. Kẻ bắn đã bị hạ thì đạn bật ngược đường cũ.
- **Phao đang bay** của Bồn Cầu trúng khiên cũng bị bật về chỗ người bắn, và từ đó là mìn của chủ khiên.
- Mìn nằm dưới đất, bẫy, luồng phun và đâm xe không bật lại.

### 3.8 Siêu Tốc

**Bồn Cầu:** Xả Nước nhanh ×1.8 → ×2.07 (37 m/s). Trong 3 giây đi được 107 m thay vì 95 m. Hồi chiêu 9 → 1.8 giây.

**Chín xe kia,** luật ở `skills.md` mục 3.8:

| Kiểu | Xe | Dùng để |
| --- | --- | --- |
| Bay 3 giây | Lavabo, Nồi Cơm Điện | Qua mọi bẫy và vật cản, bắn từ trên xuống |
| Nhảy | Chảo nảy liên tục, Lò Nướng Bánh từng cú | Áp sát hoặc thoát thân, qua đầu mọi thứ |
| Lao húc | Thớt, Máy Giặt, Máy Xay | Chạm ai nấy văng |
| Chạy nhanh có vệt | Tủ Lạnh vệt băng, Lò Vi Sóng vệt lửa | Cắt đường kẻ đuổi theo |

Hồi chiêu 1.8–2 giây, riêng Lò Nướng 0.25 giây.

### 3.9 Bot

- Bot "Đánh trả" quyết định một lần cho mỗi món mới: 50% là đi lấy, nếu món đó trong 60 m. Đã muốn thì gần như luôn lấy được.
- Nhặt được rồi thì bot dùng skill đó hợp với kiểu của nó: áp sát để phun, giữ nút khi luồng còn trúng, lao thẳng khi có cú húc
  (`skills.md` mục 3.10).
- "Đứng yên" và "Chạy vòng" không đi nhặt, nhưng xe chạm vào thì vẫn được.

### 3.10 Người chơi thấy gì

- **Trên món đồ:** nhãn có biểu tượng skill và phím bấm. Món gần nhất nằm ngoài màn hình thì nhãn hiện ở mép trái hoặc phải.
- **Khi nhặt:** tên vật phẩm hiện to giữa màn hình. Ngay trên ô skill hiện tên chiêu của xe đó và một câu nó làm gì, trong 5 giây.
- **Ô skill:** đổi màu theo vật phẩm, thanh thời gian phía trên rút dần. Nộ Cấp 1 hiện ngọn lửa. Nộ Cấp 2 hiện biểu tượng của chiêu cuối.
- **Quanh xe, ai cũng thấy:** mỗi ô skill đang có nộ là một hào quang: tia sáng đỏ cho Nộ Cấp 1 và cam cho Nộ Cấp 2, tia sáng tím cho trap,
  gió vàng cho phòng thủ, gió xanh lá cho di chuyển. Có mấy ô thì các vòng lồng vào nhau (`effects.md` mục 3.10). Có Nộ Cấp 1 thì món đồ sắp
  ném nằm sẵn trên nóc. Có Nộ Cấp 2 thì đạn xòe ra trên nóc như quạt bài, hoặc đầu súng sáng lên nếu là luồng phun (`effects.md` mục 3.6).
  Tên vật phẩm hiện trên đầu xe địch.
- **Khi trúng:** món đồ vỡ theo chất liệu của nó (nước, băng, lửa, bơ, trái cây…), chữ tượng thanh bật lên, và xe bị dính hiện
  rõ hiệu ứng.
- **Bảng hạ gục** ghi luôn tên chiêu: "Bạn hạ BOT 1 · kem khổng lồ".

### 3.11 Chỉ có khi chơi thử

Chưa có round (mốc 4), nên trên sân nào cũng có:

- Phím `T` `Y` `U` `I` `O` gọi ngay một món, rơi xuống chỗ xe mình: Nộ Cấp 1, Trap Khổng Lồ, Khiên Vàng, Siêu Tốc, Nộ Cấp 2.
- Đổi xe (phím `1`–`0`) thì giữ vật phẩm đang có, để so mười xe cho nhanh.
- Menu có ô "Cho vật phẩm rơi" để tắt hẳn.

### 3.12 Số của từng kit nằm ở đâu

- Mỗi kit trong `data/skills.json` có phần `strong` với bốn skill: `fan` (Nộ Cấp 2), `trap`, `defense`, `move`. Chúng là skill đầy đủ với tên,
  câu giải thích, khuôn và số riêng, không phải là phép nhân từ bản thường. Muốn một bản mạnh khác hẳn thì đổi luôn khuôn của nó.
- Nộ Cấp 1 nằm trong `data/items.json`: cách bay chung ở `kinds.giant`, từng món ở `things`.
- Xe chưa có kit thì mượn cả bốn skill mạnh của Bồn Cầu (`lender`). Giờ mười xe đều đã có, chỉ còn test dùng tới.

## 4. Công thức (Formulas)

### 4.1 Thứ tự trong nhịp

Vật phẩm chen vào giữa bước 3 và bước 4 của `skills.md` 4.1: hiệu ứng và thời gian cường hóa trừ một nhịp → **vật phẩm rơi,
nằm chờ, được nhặt** → phao, bẫy → skill → đạn. Vì vậy nhặt được là dùng được ngay trong nhịp đó, và đủ đúng 600 nhịp.

### 4.2 Sức mạnh khi nộ

**Trúng hết:** ST lên một xe đứng yên cách 12 m trong mười giây, không ai chạy, không ai nấp:

|  | Bồn Cầu | Lavabo | Chảo | Thớt | Tủ Lạnh | Máy Giặt | Lò Vi Sóng | Lò Nướng | Nồi Cơm | Máy Xay |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Súng thường | 100 | 138 | 120 | 78 | 72 | 96 | 136 | 90 | 104 | 161 |
| Nộ Cấp 1 | 198 | 162 | 180 | 225 | 162 | 162 | 180 | 162 | 162 | 180 |
| Nộ Cấp 2 | 140 | 227 | 252 | 224 | 178 | 211 | 236 | 196 | 192 | 259 |

Bồn Cầu là ngoại lệ: ở 12 m chỉ hai trong sáu viên của Nộ Chùm trúng. Áp sát 6 m thì đủ sáu viên, 420 ST trong mười giây.

**Trong tay bot:** hai bot cùng loại đánh nhau trên Mặt Trăng, một bên có vật phẩm. ST trong mười giây đó, so với khi không có gì. "Khiên" và
"Siêu Tốc" ghi hai số: gây thêm, và nhận ít đi.

| Xe | Không có gì | Nộ Cấp 1 | Nộ Cấp 2 | Trap | Khiên | Siêu Tốc |
| --- | --- | --- | --- | --- | --- | --- |
| Bồn Cầu | 29 | +29 | +34 | +9 | +5, đỡ 8 | −2, đỡ 3 |
| Lavabo | 27 | +15 | +30 | +3 | 0, đỡ 6 | +2, đỡ 0 |
| Chảo | 28 | +22 | +35 | +2 | +4, đỡ 7 | −9, đỡ 12 |
| Thớt | 32 | +39 | +46 | +11 | +2, đỡ 11 | +6, đỡ 5 |
| Tủ Lạnh | 22 | +32 | +37 | +2 | 0, đỡ 1 | −1, đỡ 3 |
| Máy Giặt | 25 | +30 | +41 | +5 | 0, đỡ 9 | +6, đỡ 0 |
| Lò Vi Sóng | 34 | +27 | +40 | +11 | +1, đỡ 4 | +1, đỡ 2 |
| Lò Nướng Bánh | 27 | +24 | +33 | +2 | +6, đỡ 1 | −3, đỡ 7 |
| Nồi Cơm Điện | 27 | +27 | +26 | +4 | 0, đỡ 5 | −1, đỡ 1 |
| Máy Xay | 33 | +19 | +29 | +8 | −1, đỡ 5 | +4, đỡ 3 |

- Hai cấp nộ làm xe đánh đau gấp 1.6 tới 2.7 lần. Nộ Chùm của Bồn Cầu thêm 34, nằm giữa chiêu cuối của chín xe kia (26–46). Lúc mỗi viên
  còn 5 ST nó chỉ thêm 15, nên bạn đã cho tăng lên 7 ST.
- Bẫy và di chuyển ít thấy trong số ST: chúng đáng giá ở chỗ giữ chân và thoát thân, mà bot không biết khai thác. Bẫy của Thớt và
  Lò Vi Sóng thêm nhiều nhất, vì chúng tự gây sát thương. Khiên của Thớt đỡ được nhiều nhất.
- Chảo có Siêu Tốc thì gây ít hơn và cũng nhận ít hơn: nó bận nảy, bot không vừa nảy vừa ngắm tốt được.

### 4.3 Ngắm đón đầu

Món đồ bay 45 m/s nên phải đón đầu nhiều hơn đạn thường. Với xe chạy ngang 18 m/s:

| Khoảng cách | 10 m | 20 m | 30 m | 45 m |
| --- | --- | --- | --- | --- |
| Thời gian bay (s) | 0.22 | 0.44 | 0.67 | 1.00 |
| Phải ngắm trước (m) | 4 | 8 | 12 | 18 |

### 4.4 Món đồ khổng lồ hất xe đi bao xa

Trúng thẳng một xe đang đỗ, người lái không làm gì. Ba số là xe nhẹ / trung / nặng, mét:

| Món đồ | Trúng dọc thân | Trúng ngang thân | Xe trung đứng ngay bên cạnh |
| --- | --- | --- | --- |
| Dao Đầu Bếp (Thớt) | 23.4 / 14.9 / 7.5 | 9.9 / 7.6 / 5.2 | 8.2 |
| Bồn Cầu | 16.7 / 10.8 / 5.4 | 7.6 / 5.9 / 4.0 | 6.4 |
| Chảo Bốc Lửa | 9.8 / 6.3 / 3.1 | 4.4 / 3.1 / 2.6 | 3.6 |
| Lavabo | 9.7 / 6.2 / 3.1 | 6.3 / 5.1 / 3.7 | 4.6 |
| Bóng Quần Áo, Bánh Mì Bơ | 3.5 / 2.2 / 1.1 | 4.3 / 3.5 / 2.5 | 3.0 |
| Bắp Rang | 3.5 / 2.2 / 1.1 | 2.2 / 1.8 / 1.3 | 1.6 |
| Bom Trái Cây | 2.4 / 1.5 / 0.8 | 2.1 / 1.7 / 1.3 | 1.5 |
| Kem | 1.5 / 1.0 / 0.5 | 0.4 / 0.3 / 0.3 | 0.4 |
| Viên Cơm Dẻo | 0 | 0 | 0 |

## 5. Thông số chỉnh (Tuning knobs)

Mọi số chỉnh được ngay trong game bằng bảng chỉnh số. Vị trí bệ đáp ở `pads` trong `data/arenas.json`.

### 5.1 Rơi và hiệu lực: `data/items.json`, phần `drops`, `boost`, `kinds.giant`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| `first` | Đợt đầu báo sau (s) | 6 | 1–30 | 1 |
| `every` | Mỗi đợt cách nhau (s) | 12 | 2–60 | 1 |
| `carsPerItem` | Mỗi đợt rơi 1 món cho mấy xe còn sống | 4 | 1–10 | 1 |
| `warning` | Cột sáng báo trước (s) | 3 | 1–6 | 0.5 |
| `life` | Nằm chờ người nhặt (s) | 20 | 5–60 | 5 |
| `reach` | Mép xe cách món đồ chừng này thì nhặt được (m) | 1.5 | 0.5–4 | 0.1 |
| `duration` | Hiệu lực (s) | 10 | 2–60 | 1 |
| **`kinds.giant`: Nộ Cấp 1, mười món như nhau** | | | | |
| `speed` | Tốc độ bay (m/s) | 45 | 20–120 | 5 |
| `range` | Tầm bay (m) | 45 | 10–90 | 1 |
| `size` | Bán kính món đồ, cả lúc vẽ lẫn lúc xét trúng xe (m) | 1.6 | 0.5–3 | 0.1 |
| `cooldown` | Hồi chiêu (s) | 1.2 | 0.2–5 | 0.1 |

### 5.2 Bản có Nộ của từng skill: `data/skills.json`, phần `kits.<xe>.strong`

Nghĩa của từng thông số, khoảng và bước như ở bản thường (`skills.md` mục 5.2 và 5.4–5.12); bảng chỉnh số trong game ghi đủ cho từng cái.
Nhóm `blast` là vụ nổ: `area` lan tới, `splash` ST, `push` đẩy, `lift` hất lên, `slip` trượt bánh.

**`fan`: Nộ Cấp 2**

| Xe | Tên | Số |
| --- | --- | --- |
| Bồn Cầu | Nộ Chùm | `damage` 7, `shots` 6, `spread` 12, `speed` 120, `range` 45, `thickness` 0.3, `cooldown` 1 |
| Lavabo | Pháo Nước Hình Nón | `damage` 28, `range` 20, `angle` 28, `duration` 3, `push` 16, `cooldown` 1 |
| Chảo | Bão Trứng Ốp La | `damage` 3, `shots` 5, `shotGap` 0.2, `spread` 18, `volleys` 4, `speed` 75, `range` 32, `thickness` 0.35, `cooldown` 1.2 |
| Thớt | Bão Dao | `damage` 8, `shots` 9, `shotGap` 0.25, `spread` 30, `flat` 1, `volleys` 2, `speed` 80, `range` 26, `thickness` 0.3, `cooldown` 1.5 |
| Tủ Lạnh | Bão Tuyết | `damage` 22, `range` 18, `angle` 28, `duration` 3, `slow` 0.3, `slowTime` 0.6, `freeze` 1, `cooldown` 1 |
| Máy Giặt | Lốc Xoáy Máy Giặt | `damage` 26, `range` 18, `angle` 26, `duration` 3, `pull` 9, `cooldown` 1 |
| Lò Vi Sóng | Siêu Pháo Vi Sóng | `damage` 50, `range` 20, `angle` 22, `windup` 0.5, `duration` 0.8, `cooldown` 1.2, `blast.area` 4, `blast.splash` 14, `blast.push` 8, `blast.slip` 0.3 |
| Lò Nướng Bánh | Súng Máy Bánh Mì | `damage` 4, `shots` 2, `shotGap` 0.1, `spread` 20, `flat` 1, `volleys` 10, `speed` 90, `range` 50, `thickness` 0.35, `push` 2, `cooldown` 1.5 |
| Nồi Cơm Điện | Nổ Áp Suất | `damage` 80, `range` 16, `angle` 35, `windup` 0.6, `duration` 0.6, `push` 40, `cooldown` 1.2 |
| Máy Xay | Bão Trái Cây | `damage` 32, `range` 18, `angle` 30, `duration` 3, `cooldown` 1 |

**`trap`: Trap Khổng Lồ**

| Xe | Tên | Số |
| --- | --- | --- |
| Bồn Cầu | Trap Khổng Lồ | `size` 2, `damage` 16, `root` 2.1, `reach` 3.9, `speed` 34, `range` 28, `cooldown` 3.6 |
| Lavabo | Bẫy Chén Đĩa Bẩn (Nộ) | `radius` 4.5, `life` 14, `root` 2, `cooldown` 3.6 |
| Chảo | Bẫy Dầu Ăn (Nộ) | `radius` 6, `life` 12, `slow` 0.6, `slowTime` 0.8, `slip` 0.8, `cooldown` 3.6 |
| Thớt | Bẫy Dao Nhà Bếp (Nộ) | `radius` 4.5, `life` 14, `slow` 0.35, `slowTime` 1, `stab` 8, `stabGap` 0.7, `cooldown` 3.6 |
| Tủ Lạnh | Bẫy Mặt Băng (Nộ) | `radius` 6, `life` 12, `slip` 1.6, `cooldown` 3.6 |
| Máy Giặt | Bẫy Bong Bóng Xà Phòng (Nộ) | `radius` 6, `life` 12, `slow` 0.35, `slowTime` 0.8, `slip` 1, `root` 1, `cooldown` 3.6 |
| Lò Vi Sóng | Bẫy Mặt Nhiệt (Nộ) | `radius` 5, `life` 3, `burn` 9, `burnTime` 1, `cooldown` 4, `blast.area` 5.5, `blast.splash` 16, `blast.launch` 1 |
| Lò Nướng Bánh | Bẫy Bơ Trơn Trượt (Nộ) | `radius` 5.5, `life` 12, `slip` 1.6, `spin` 1, `cooldown` 3.6 |
| Nồi Cơm Điện | Bẫy Cơm Dẻo (Nộ) | `radius` 5, `life` 12, `slow` 0.55, `slowTime` 1, `root` 1.3, `cooldown` 3.6 |
| Máy Xay | Bẫy Lốc Xoáy (Nộ) | `radius` 7, `life` 3.5, `slow` 0.4, `slowTime` 0.5, `pull` 9, `cooldown` 4.5, `blast.area` 7, `blast.splash` 14, `blast.push` 14, `blast.lift` 4, `blast.slip` 0.8 |

**`defense`: Khiên Vàng**

| Xe | Tên | Số |
| --- | --- | --- |
| Bồn Cầu | Khiên Vàng | `duration` 3, `mirror` 1, `cooldown` 4.8 |
| Lavabo | Khiên Nước (Nộ) | `duration` 4, `angle` 180, `cut` 0.6, `cooldown` 4.8 |
| Chảo | Khiên Chảo (Nộ) | `duration` 4, `angle` 180, `mirror` 2, `cooldown` 4.8 |
| Thớt | Khiên Thớt Xoay (Nộ) | `duration` 4, `angle` 180, `near` 2, `grind` 10, `cooldown` 4.8 |
| Tủ Lạnh | Khiên Tủ Lạnh (Nộ) | `duration` 4, `radius` 3.5, `cooldown` 5, `blast.area` 6, `blast.splash` 8, `blast.push` 6, `blast.slow` 0.4, `blast.slowTime` 1.5 |
| Máy Giặt | Khiên Xoáy Nước (Nộ) | `duration` 4, `radius` 4, `aside` 40, `near` 3, `shove` 8, `cooldown` 4.8 |
| Lò Vi Sóng | Khiên Cửa Lò Vi Sóng (Nộ) | `duration` 4, `radius` 5, `gain` 0.5, `most` 25, `cooldown` 5, `blast.area` 7, `blast.splash` 6, `blast.push` 14, `blast.slip` 0.5 |
| Lò Nướng Bánh | Giáp Vỏ Bánh Mì (Nộ) | `duration` 4, `angle` 180, `mirror` 1, `cooldown` 4.8 |
| Nồi Cơm Điện | Khiên Hơi Nước (Nộ) | `duration` 4, `angle` 180, `vent` 0.8, `cooldown` 4.8, `blast.area` 6, `blast.splash` 4, `blast.push` 12, `blast.slip` 0.4 |
| Máy Xay | Khiên Lưỡi Dao Xoay (Nộ) | `duration` 4, `radius` 4, `near` 2.5, `shove` 8, `grind` 6, `cooldown` 4.8 |

**`move`: Siêu Tốc**

| Xe | Tên | Số |
| --- | --- | --- |
| Bồn Cầu | Siêu Tốc | `speed` 2.07, `duration` 3, `cooldown` 1.8 |
| Lavabo | Động Cơ Phản Lực Nước (Nộ) | `height` 6.5, `speed` 1.4, `duration` 3, `cooldown` 2 |
| Chảo | Tăng Tốc Lò Xo (Nộ) | `height` 3, `distance` 28, `duration` 3.5, `cooldown` 1.8 |
| Thớt | Lao Tới Bằng Dao (Nộ) | `speed` 2.2, `duration` 2, `damage` 18, `push` 8, `lift` 4, `slip` 0.6, `cooldown` 2 |
| Tủ Lạnh | Tăng Tốc Băng Giá (Nộ) | `speed` 2, `duration` 3, `trailWidth` 3, `trailLife` 4, `slip` 0.8, `cooldown` 2 |
| Máy Giặt | Tăng Tốc Xoay (Nộ) | `speed` 2, `duration` 3, `damage` 12, `push` 8, `lift` 4, `slip` 0.8, `cooldown` 2 |
| Lò Vi Sóng | Tăng Tốc Quá Nhiệt (Nộ) | `speed` 2.1, `duration` 3, `trailWidth` 2.5, `trailLife` 3, `burn` 5, `burnTime` 1, `cooldown` 2 |
| Lò Nướng Bánh | Bật Bánh Mì (Nộ) | `height` 4, `distance` 30, `cooldown` 0.25 |
| Nồi Cơm Điện | Tên Lửa Hơi Nước (Nộ) | `windup` 0.5, `height` 7, `speed` 1.4, `duration` 3, `cooldown` 2 |
| Máy Xay | Tăng Tốc Máy Xay (Nộ) | `speed` 1.9, `duration` 3, `damage` 10, `push` 16, `lift` 4, `slip` 0.8, `apart` 1, `cooldown` 2 |

### 5.3 Mười món đồ: `data/items.json`, phần `things`

Ô trống là 0. `push` và `lift` tính bằng m/s cho xe hạng trung, thời gian tính bằng giây.

| Xe | `damage` | `area` | `splash` | `push` | `lift` | `slip` | `slow` | `slowTime` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `toilet` | 22 | 5 | 8 | 11 | 3 | 0.4 | | |
| `lavabo` | 18 | 6 | 10 | 10 | | 0.8 | | |
| `pan` | 20 | 5 | 10 | 8 | 3 | 0.3 | | |
| `choppingBoard` | 25 | 4 | 8 | 14 | 2 | 0.5 | | |
| `refrigerator` | 18 | 5.5 | 10 | 4 | | | 0.3 | 1.5 |
| `washingMachine` | 18 | 6 | 10 | 6 | | 1.2 | | |
| `microwave` | 20 | 6 | 14 | 6 | | 0.2 | | |
| `toaster` | 18 | 5 | 9 | 6 | | 1 | | |
| `riceCooker` | 18 | | | | | | 0.5 | 3 |
| `blender` | 20 | 6 | 12 | 5 | | 0.3 | | |

## 6. Trường hợp biên (Edge cases)

Của từng skill thì ở `skills.md` mục 6. Của vật phẩm:

| Tình huống | Xử lý |
| --- | --- |
| Đang giữ chuột bắn thì nhặt được nộ | Phát nộ đầu tiên ra ngay |
| Nộ hết giờ khi món đồ còn đang bay | Món đồ vẫn bay và vẫn trúng |
| Nộ Cấp 2 hết giờ khi đang phun | Phun nốt lượt đó |
| Đang có cấp này mà nhặt cấp kia | Đổi ngay sang loại vừa nhặt, 10 giây đếm lại từ đầu |
| Món đồ khổng lồ trúng một xe đang bất tử | Xe đó không mất máu nhưng vẫn văng. Xe đứng gần vẫn dính |
| Món đồ khổng lồ trúng khiên thường của địch | Vỡ trên khiên. Xe sau khiên không sao, trừ khi khiên chỉ giảm sát thương |
| Phao trúng Khiên Vàng của Bồn Cầu, Chảo hay Lò Nướng | Quay về chỗ người bắn, và giờ bắt chính người đó |
| Người bắn đứng dí sát khiên phản đạn | Dính đạn của chính mình ngay |
| Hai người cùng bật khiên phản đạn, bắn qua lại | Đạn nảy qua nảy lại cho tới khi một khiên tắt |
| Siêu Tốc hết giờ khi đang bay hay đang lao | Bay nốt, lao nốt cho đủ giờ |
| Nhặt Khiên Vàng khi khiên thường đang bật | Khiên cũ chạy nốt như cũ, hồi chiêu sau đó ngắn như bản mạnh. Lần bật kế tiếp mới là khiên mạnh |
| Mở bẫy thứ ba khi hai bẫy to còn trên sân | Cái cũ nhất mất. Bẫy sắp nổ mà bị thay kiểu này thì không nổ |
| Mọi bệ đều đang có đồ | Đợt đó không rơi thêm |
| Đang chạy trên cầu, món đồ nằm dưới gầm | Không nhặt được: khác tầng |
| Gọi vật phẩm bằng phím khi đang lao vào tường | Rơi trước tường, không lọt ra sau |
| Gọi vật phẩm bằng phím khi đang ở ngoài mép sân hở | Không có gì rơi xuống: bên dưới không có sàn |

## 7. Mạng (Networking)

Đã code ở mốc 3 (`network.md`). Phần dành cho vật phẩm:

- **Server quyết định** lúc nào rơi, rơi ở đâu, loại gì, ai nhặt được. Danh sách `items` và thời gian cường hóa của từng ô đã nằm
  trong trạng thái, là dữ liệu thuần.
- Gửi một lần khi một món bắt đầu rơi (chỗ, loại, nhịp chạm đất) và khi nó mất. Client tự vẽ phần rơi.
- Đợt kế tiếp là loại gì thì **không gửi trước**, để không ai biết trước mà chờ sẵn.
- Client không đoán trước việc nhặt: chờ server báo. Ở ping 150 ms là trễ khoảng 0.15 giây, chấp nhận.
- Món đồ khổng lồ gửi như đạn: một lần lúc ném. Lúc bị khiên bật thì server gửi lại hướng mới.
- Ai cũng cần biết vật phẩm của mọi xe, vì nó hiện ra ngoài.

## 8. Phụ thuộc (Dependencies)

- `design/systems/skills.md`: 4 ô skill, mọi khuôn, hiệu ứng, sát thương, luật miễn khống chế.
- `design/systems/car-handling.md`: `impulse`, `launch`, `jump`, trượt bánh, bay.
- `design/game-brief.md`, mục "Item rơi từ quỹ đạo": bệ đáp, cột sáng, 1 món cho mỗi 4 xe.
- Asset: chưa cần. 10 món đồ và 5 vật phẩm dựng bằng khối đơn giản trong `src/render/things.ts`. Mốc 5 có thể thay bằng GLB.

## 9. Tiêu chí nghiệm thu (Acceptance criteria)

Các bản có Nộ của chín xe được kiểm theo `skills.md` mục 9: S17–S19, S22, S24–S26, S28 và S29.

### Vitest (luật thuần)

- **I1. Rơi.** Báo ở giây 6, chạm đất ở giây 9, rồi mỗi 12 giây. 2, 5, 10 xe thì mỗi đợt 1, 2, 3 món, mỗi món một bệ. Cứ 5 món
  đủ 5 loại; seed khác nhau thì thứ tự khác nhau.
- **I2. Nằm chờ.** Mất sau 20 giây. Tắt rơi đồ thì không có món nào. Mọi bệ của cả ba sân còn trống ít nhất 3 m
  xung quanh.
- **I3. Nhặt.** Khi mép xe cách 1.5 m (±2 cm), không sớm hơn lúc chạm đất. Xe gần nhất được. Xe đã bị loại hay ở trên cầu thì không.
- **I4. Hiệu lực.** Hồi chiêu về 0, mạnh lên đúng 600 nhịp. Nhặt lại thì đếm lại từ đầu, nhặt cấp nộ kia thì đổi sang cấp đó. Bị hạ
  thì mất, đổi xe cho nhau thì đi theo xe.
- **I5. Mượn.** Xe chưa có skill (chỉ còn trong test) dùng được cả năm loại, hết giờ thì không còn gì.
- **I6. Mười món đồ.** Đủ mười, 1.2 giây một món, mỗi món đúng sát thương trong bảng. Trúng ở chỗ đạn thường bay lướt qua, cả theo chiều
  cao. Hết 45 m thì vỡ, và chỉ hại xe ở gần đó. Đang bất tử thì chỉ còn lực đẩy. Không bao giờ làm hại người ném.
- **I7. Phao to của Bồn Cầu.** Cỡ 2, tầm 3.9 m, 16 ST, trói 126 nhịp, chờ 216 nhịp. Lúc bay trúng được xe mà phao thường bay sượt qua.
- **I8. Khiên Vàng của Bồn Cầu.** 180 nhịp. Đạn, món đồ và phao đang bay quay về chỗ kẻ bắn, kể cả khi kẻ bắn đã chạy sang chỗ khác. Chờ 288
  nhịp.
- **I9. Siêu Tốc của Bồn Cầu.** 37.3 m/s, hết 3 giây thì chờ 1.8 giây. Vật phẩm hết giờ giữa chừng thì vẫn chạy nốt.
- **I10. Bot.** Lấy khoảng một nửa số món ở gần và đã muốn thì lấy được, đang chạy hết ga thì biết giảm tốc. Bot chưa có skill biết bắn khi có
  nộ. Bot làm bia không đi nhặt.
- **I16. Nộ Chùm của Bồn Cầu.** Sáu viên ra cùng một nhịp: một viên đúng chỗ ngắm, năm viên quanh nó, rộng 12°, cao bằng một phần ba. Giữ
  chuột thì mỗi giây một phát. Trúng 6 viên ở 6 m, 4 ở 11 m, 2 ở 20 m, 1 ở 44 m.

### Playwright (game thật trong trình duyệt)

- **I11.** Món đồ rơi xuống bệ, nhãn ghi đúng phím, nhìn đi chỗ khác thì có nhãn ở đúng phía. Lái xe chạm vào thì ô skill sáng lên.
- **I12.** Bằng chuột và phím thật: nhặt ớt, ném bồn cầu trúng bot, bot mất 22 máu và văng ra, bảng hạ gục ghi tên món đồ. Món đồ
  trên màn hình đúng màu và rộng hơn 2 m.
- **I13.** Vật phẩm của địch đọc được trên đầu nó. Đổi xe thì giữ vật phẩm, và ô skill hiện đúng skill của xe mới.
- **I17.** Nhặt Nộ Cấp 2 thì ô súng thành màu cam, tâm ngắm có hai vòng cung mở đúng bằng chùm đạn (±15%), cả khi ngắm gần lẫn ngắm xa. Với
  Bồn Cầu, một lần bấm là sáu viên; đứng cách 6 m thì bot mất 30 máu. Hết 10 giây thì mọi thứ trở lại như cũ.

### Trên máy thật và với người thật

- **I14. Hiệu năng.** 10 xe đánh nhau, đồ rơi 2 giây một đợt mỗi đợt tới 8 món: vẫn trong ngân sách của brief.
- **I15. Người chơi thử:** sau 5 phút, không ai chỉ, nói được năm loại vật phẩm làm gì; và chấm từ 4/5 cho câu "nhặt được ớt thì vui".

### Kết quả (2026-12-28)

| Tiêu chí | Kết quả |
| --- | --- |
| I1–I10, I16 | Đạt trong Vitest |
| I11–I13, I17 | Đạt trong Playwright |
| I14 | Máy dev (RTX 4060 Ti, i7-13700F, 1080p), 10 xe đủ mười kit trên Mặt Trăng, đồ rơi 2 giây một đợt: mọi khung hình dưới 17 ms, kể cả khi giả lập CPU chậm 4 lần. Có một khung hình 305 nghìn tam giác, hơn ngân sách 5 nghìn (`effects.md` mục 4.3). Không shader nào bị biên dịch muộn. **Chưa kiểm** trên card tích hợp |
| I15 | **Chưa kiểm.** Cần người chơi thử |

## 10. Để sau

- **Hồi máu, giáp, vũ khí nhặt, pod vàng** (Quá Tải, Bùa Hồi Sinh, Hoán Đổi): mốc 4, dùng chung bệ đáp và cách rơi này. Lúc đó
  phải chia lại tỉ lệ giữa các loại, vì brief mới tính vũ khí 55%, hồi máu 30%, giáp 15%.
- **Quá Tải và năm vật phẩm này trùng ý:** Quá Tải là "cả bốn skill hồi nhanh trong 30 giây". Khi làm mốc 4 nên quyết xem còn giữ
  Quá Tải không, hay đổi thành "cả bốn ô cùng mạnh lên một lúc".
- **Nộ tự tích lũy:** nếu bạn muốn Nộ cấp 1 rồi cấp 2 đến từ việc gây và chịu sát thương thay vì nhặt đồ, thì chỉ cần đổi chỗ bật
  `boost` của ô tấn công. Skill và hình giữ nguyên.
- **Xe mới:** viết đủ bốn skill trong `strong` của nó, một món trong `things`, và test như ở `skills.md` mục 10.
- **Âm thanh** cho lúc rơi và lúc nhặt: mốc 5. Mười món đồ khổng lồ đều đã có tiếng vỡ riêng (`effects.md` mục 3.7).
