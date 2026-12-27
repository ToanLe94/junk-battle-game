# Vật phẩm rơi và skill cường hóa (Items and boosts)

Trạng thái: **đã code** (v2.0, 2026-12-27), chờ bạn chơi thử và duyệt bảng ngay bên dưới. Bản 2.0 theo yêu cầu 1.3 của bạn: nộ tách
thành hai loại, ba món còn lại theo luật skill mới (`skills.md`). Kết quả kiểm ở cuối mục 9. Hồi máu, giáp, vũ khí nhặt và pod vàng
trong brief chưa làm, vẫn ở mốc 4.

Đọc kèm `skills.md`: khung 4 ô skill, hiệu ứng và sát thương nằm ở đó.

**Số liệu ở đây từ đâu ra.** Mọi con số là số khởi điểm. Sức mạnh từng món đo bằng chính mô phỏng trong `src/game/`, với
bot đánh một xe đang chạy lượn. Chưa ai chơi thử.

Quy ước: đơn vị là mét, giây. "Nhịp" là một bước mô phỏng, 1/60 giây. ST = sát thương.

### Chỗ bạn chưa nói rõ, và lựa chọn trong bản này

Chưa thích điểm nào thì đổi điểm đó: phần lớn là một con số trong `data/items.json`.

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Chín xe chưa có skill | Vật phẩm **cho mượn** skill đã cường hóa trong 10 giây. Đòn tấn công là món đồ của chính xe đó, ba skill kia mượn của Bồn Cầu | Xe nào nhặt món nào cũng dùng được. Khi xe có kit thật thì vật phẩm cường hóa kit đó |
| Hai loại nộ xuất hiện thế nào | Là **hai vật phẩm khác nhau** cho cùng ô tấn công, mỗi món một hình một màu. Nhặt món nào thì 10 giây tới bắn kiểu đó | Nhìn món đồ dưới đất là biết, và có lý do để chọn món mà tranh |
| Đang có loại này mà nhặt loại kia | Đổi sang loại vừa nhặt, đếm lại 10 giây | Một nút chỉ bắn được một kiểu |
| Nộ Khổng Lồ | Thay hẳn đòn cũ bằng một món đồ khổng lồ, 1.2 giây một món | "đổi hiệu ứng tấn công" |
| Nộ Chùm bắn đạn gì | Đạn của chính súng đó, vẫn 5 ST mỗi viên. Mỗi phát 6 viên cùng lúc, mỗi giây một phát | Trúng hết là 30 ST, gấp ba một loạt thường, nhưng phải áp sát thì mới trúng hết |
| Sáu viên bay đi đâu | Một viên đúng tâm ngắm, năm viên chia đều trên một vành bẹt quanh nó | Bắn xa thì vẫn trúng được viên giữa. Vành bẹt vì xe chạy dưới đất, viên bay cao quá là phí |
| Món đồ trúng thì sao | Mỗi xe một hiệu ứng riêng, theo tính cách xe trong brief (mục 3.4) | "hiệu ứng va chạm tương ứng" |
| Skill đang hồi lúc nhặt | Hồi xong ngay | Trap hồi 12 giây, vật phẩm chỉ 10 giây: không hồi ngay thì nhặt được cũng như không |
| Nhặt cùng loại lần nữa | Tính lại 10 giây từ đầu, không cộng dồn | Tránh giữ một loại quá lâu |
| Nhặt nhiều loại | Mỗi loại đếm giờ riêng, dùng cùng lúc được | |
| Khiên cường hóa | Bất tử lâu gấp đôi và **bật đạn về phía kẻ bắn**, kể cả trap đang bay | Chỉ kéo dài thì người chơi khó thấy khác biệt |
| Di chuyển cường hóa | Hồi chiêu giảm 80%, nhanh thêm 15% | Bạn gợi ý giảm hồi chiêu |
| Tỉ lệ rơi | Năm loại đều nhau, cứ 5 món thì đủ 5 loại | Không ai bị xui. Ô tấn công có hai loại nên được cường hóa nhiều gấp đôi ô khác |
| Bot | Bot đánh trả biết đi nhặt, nhưng chỉ giành khoảng một nửa số món ở gần nó | Để còn phần cho người chơi |

## 1. Tổng quan (Overview)

Vật phẩm rơi từ trên trời xuống các bệ đáp, có cột sáng báo trước 3 giây. Xe nào chạm vào thì một trong bốn skill của xe đó
mạnh lên trong 10 giây.

| Vật phẩm | Hình | Màu | Skill | Tác dụng |
| --- | --- | --- | --- | --- |
| **Nộ Khổng Lồ** | Quả ớt to | Đỏ | Tấn công | Bắn ra món đồ khổng lồ của chính chiếc xe |
| **Nộ Chùm** | Chùm ba quả ớt nhỏ | Cam | Tấn công | Mỗi phát 6 viên, tỏa thành hình nón |
| **Trap Khổng Lồ** | Bẫy chuột | Tím | Trap | Mìn to gấp đôi, nổ rộng 3.9 m, 16 ST, trói 2.1 giây |
| **Khiên Vàng** | Vung nồi | Vàng | Phòng thủ | Bất tử 3 giây, bật đạn về phía kẻ bắn |
| **Siêu Tốc** | Lon tăng lực | Xanh lá | Di chuyển | Chạy còn nhanh hơn, hồi chiêu giảm 80% |

## 2. Cảm giác hướng tới (Player fantasy)

- Thấy cột sáng là cả sân đổi hướng. Có thứ để tranh, không chỉ đuổi bắn nhau.
- "Nó nhặt được ớt rồi, chạy đi!": ai đang mạnh thì nhìn là biết, và 10 giây sau là hết.
- Bị một cái bồn cầu to hơn xe bay vào mặt thì phải bật cười.

## 3. Luật (Rules)

### 3.1 Rơi

- Đợt đầu báo ở giây thứ 6, sau đó mỗi 12 giây một đợt. Mỗi đợt có **1 món cho mỗi 4 xe còn sống**, làm tròn lên: 2 xe thì 1
  món, 10 xe thì 3 món.
- Rơi xuống một bệ đáp còn trống, chọn ngẫu nhiên. Sân thử có 8 bệ: 4 bệ cách tâm 16 m và 4 bệ cách tâm 36 m.
  Mặt Trăng cũng có 8 bệ: 4 bệ cách tâm 21–30 m, 4 bệ cách tâm 37–44 m.
- Báo trước 3 giây: cột sáng tới trời và một vòng tròn khép dần dưới đất. Rồi món đồ rơi xuống.
- Nằm chờ 20 giây, nhấp nháy 4 giây cuối rồi mất.
- Năm loại được trộn trong một túi: cứ 5 món thì đủ 5 loại, thứ tự ngẫu nhiên.

### 3.2 Nhặt

- Tự nhặt khi mép xe vào gần 1.5 m, cùng tầng (chênh độ cao dưới 1.5 m).
- Hai xe cùng tới một nhịp thì xe gần hơn được.
- Đang bị khống chế, đang đậy nắp hay đang Xả Nước vẫn nhặt được.

### 3.3 Cường hóa

- Nhặt xong thì skill đó **hồi xong ngay** và mạnh lên trong 10 giây.
- Skill bắt đầu khi còn hiệu lực thì chạy hết theo bản mạnh, kể cả khi vật phẩm hết giờ giữa chừng.
- Vật phẩm tới khi skill thường đang chạy thì skill đó chạy nốt như cũ, nhưng hồi chiêu sau đó tính theo bản mạnh.
- Hai loại nộ dùng chung ô tấn công: cái nhặt sau thay cái trước và đếm lại 10 giây.
- Bị hạ thì mất hết. Hoán Đổi (mốc 4) thì vật phẩm đi theo xe, như mọi hiệu ứng khác.

### 3.4 Nộ Khổng Lồ: món đồ khổng lồ (khuôn `hurl`)

- Giữ chuột trái: cứ 1.2 giây ném một món, bay thẳng 45 m/s, xa 45 m. Món đồ to khoảng 3.5 m, tức cỡ bằng cả chiếc xe.
- Dễ trúng hơn đạn thường vì to (bán kính 1.6 m so với 0.3 m), nhưng bay chậm hơn gần 3 lần nên né được.
- Trúng xe, vật cứng, mìn hoặc bay hết tầm thì vỡ. Món nào có sát thương lan thì vỡ gần cũng dính.
- Thứ tự khi trúng: khống chế và làm chậm, rồi sát thương, rồi lực đẩy. Đang bất tử thì chỉ còn lực đẩy.
- Lực đẩy chia cho khối lượng: xe nhẹ văng xa hơn xe nặng.

| Xe | Món bay ra | ST | Trúng thì | Chữ hiện lên |
| --- | --- | --- | --- | --- |
| Bồn Cầu | Bồn cầu sứ | 22 | Nước xối: văng mọi xe trong 5 m, lan 8 ST | ÀO! |
| Lavabo | Bồn rửa mặt | 20 | Trượt bánh 2 giây, mất lái | OẠCH! |
| Chảo | Chảo gang có trứng ốp | 24 | Văng thật xa | BOONG! |
| Bồn Rửa | Bồn đầy bọt | 15 | Chậm 40% trong 2.5 giây | PHỤP! |
| Tủ Lạnh | Tủ lạnh | 17 | Đóng băng 1.2 giây: không lái, không skill | ĐÔNG CỨNG! |
| Máy Giặt | Máy giặt | 18 | Đảo lái 3 giây | QUAY CUỒNG! |
| Lò Vi Sóng | Lò vi sóng | 20 | Câm lặng 3 giây | TING! |
| Lò Nướng Bánh | Lò nướng | 20 | Nổ 6 m, lan 12 ST | BÙM! |
| Nồi Cơm Điện | Nồi cơm | 22 | Hất tung 1.2 giây | PHỤT! |
| Máy Xay | Máy xay | 18 | Hồi cho người ném 60% số máu đã lấy | XAY! |

Luật miễn khống chế 2.5 giây (`skills.md` 3.3) áp dụng như thường: ném liên tục cũng không đóng băng liên tục được.

**Đóng băng** (`freeze`) là hiệu ứng mới: giống bị trói, thêm không dùng được skill nào. Nó thuộc nhóm khống chế.

### 3.5 Nộ Chùm: sáu viên hình nón (khuôn `gun`, bắn cả chùm)

- Giữ chuột trái: mỗi giây một phát, sáu viên rời nòng cùng lúc. Vẫn là đạn thường của súng: Bồn Cầu bắn viên poo, 5 ST, 120 m/s,
  xa 45 m.
- Một viên đi đúng tâm ngắm. Năm viên còn lại chia đều trên một vành quanh nó, rộng 12° mỗi bên và cao bằng một phần ba.
- **Càng gần càng đau.** Ngắm giữa một xe hạng trung đang đứng yên:

| Khoảng cách | 6 m | 11 m | 20 m | 44 m |
| --- | --- | --- | --- | --- |
| Số viên trúng | 6 | 4 | 2 | 1 |
| ST mỗi phát | 30 | 20 | 10 | 5 |

- Hai xe đứng cạnh nhau thì một phát trúng được cả hai.
- Hai vòng cung quanh tâm ngắm cho thấy chùm đạn tỏa rộng tới đâu ở chỗ đang ngắm.
- Xe chưa có súng thì mượn súng của Bồn Cầu.

### 3.6 Trap Khổng Lồ

Mìn to gấp đôi, bắn ra như mìn thường: tầm nổ 1.5 → 3.9 m, 8 → 16 ST, trói 1.5 → 2.1 giây. Lúc bay cũng to gấp đôi nên dễ trúng thẳng
vào xe hơn. Hồi chiêu 12 → 3.6 giây, nên bắn được 3 quả trong 10 giây (vẫn tối đa 2 quả trên sân). Mìn đã bắn ra thì giữ nguyên cỡ
khi vật phẩm hết giờ.

### 3.7 Khiên Vàng

- Bất tử 1.5 → 3 giây, hồi chiêu 16 → 4.8 giây. Như khiên thường, trong lúc đó vẫn đánh được.
- **Bật đạn:** đạn và cả món đồ khổng lồ trúng khiên thì bay ngược về chỗ kẻ bắn đang đứng. Từ lúc đó nó là đạn của chủ khiên:
  trúng thì chủ khiên được tính. Kẻ bắn vẫn né được. Kẻ bắn đã bị hạ thì đạn bật ngược đường cũ.
- **Trap đang bay** trúng khiên cũng bị bật về chỗ người bắn, và từ đó là mìn của chủ khiên.
- Mìn nằm dưới đất và đâm xe không bật lại, chỉ bị chặn như khiên thường.

### 3.8 Siêu Tốc

Xả Nước nhanh ×1.8 → ×2.07 (37 m/s): 3 giây đi được 107 m thay vì 95 m. Hồi chiêu 9 → 1.8 giây, nên trong 10 giây chạy được 3 lượt.

### 3.9 Bot

- Bot "Đánh trả" quyết định một lần cho mỗi món mới: 50% là đi lấy, nếu món đó trong 60 m. Đã muốn thì gần như luôn lấy được.
- Bot chưa có skill thì đâm xe như cũ, nhặt được món nào thì dùng món đó.
- "Đứng yên" và "Chạy vòng" không đi nhặt, nhưng xe chạm vào thì vẫn được.

### 3.10 Người chơi thấy gì

- **Trên món đồ:** nhãn có biểu tượng skill và phím bấm. Món gần nhất nằm ngoài màn hình thì nhãn hiện ở mép trái hoặc phải.
- **Khi nhặt:** tên vật phẩm hiện to giữa màn hình, một câu giải thích ngay trên ô skill trong 5 giây.
- **Ô skill:** đổi màu theo vật phẩm, thanh thời gian phía trên rút dần. Nộ Khổng Lồ hiện ngọn lửa, Nộ Chùm hiện sáu chấm tỏa ra. Xe
  chưa có skill thì chỉ hiện ô đang mượn.
- **Quanh xe, ai cũng thấy:** mỗi vật phẩm một vòng sáng cùng màu. Có Nộ Khổng Lồ thì món đồ sắp ném nằm sẵn trên nóc. Có Nộ Chùm thì sáu
  viên đạn xòe ra trên nóc như quạt bài, bắn xong thì hiện lại từng viên. Tên vật phẩm hiện trên đầu xe địch.
- **Khi trúng:** món đồ vỡ theo chất liệu của nó (nước, bọt, băng, lửa, hơi nước…), chữ tượng thanh bật lên, và xe bị dính hiện
  rõ hiệu ứng: khối băng, sao xoay quanh đầu, tia điện, bọt ở bánh.
- **Bảng hạ gục** ghi luôn món đồ: "Bạn hạ BOT 1 · tủ lạnh".

### 3.11 Chỉ có khi chơi thử

Chưa có round (mốc 4), nên trên sân nào cũng có:

- Phím `T` `Y` `U` `I` `O` gọi ngay một món, rơi xuống chỗ xe mình: Nộ Khổng Lồ, Trap Khổng Lồ, Khiên Vàng, Siêu Tốc, Nộ Chùm.
- Đổi xe (phím `1`–`0`) thì giữ vật phẩm đang có, để so mười món đồ cho nhanh.
- Menu có ô "Cho vật phẩm rơi" để tắt hẳn.

## 4. Công thức (Formulas)

### 4.1 Thứ tự trong nhịp

Vật phẩm chen vào giữa bước 3 và bước 4 của `skills.md` 4.1: hiệu ứng và thời gian cường hóa trừ một nhịp → **vật phẩm rơi,
nằm chờ, được nhặt** → mìn → skill → đạn. Vì vậy nhặt được là dùng được ngay trong nhịp đó, và đủ đúng 600 nhịp.

### 4.2 Sức mạnh khi nộ

ST mỗi giây của Bồn Cầu trong tay bot, 20 trận × 40 giây mỗi ô, tính cả lúc bot nghỉ và lúc bắn trượt:

| Đánh một xe đang | Chạy lượn | Chạy vòng | Đứng yên |
| --- | --- | --- | --- |
| Súng Ray Đôi, không có vật phẩm | 3.3 | 3.6 | 4.7 |
| Nộ Khổng Lồ | 5.3 | 4.4 | 10.8 |
| Nộ Chùm | 4.6 | 5.9 | 7.5 |

Đánh xe đang chạy thì cả hai loại mạnh hơn súng thường 1.2–1.6 lần, nên không loại nào ăn đứt loại nào. Nộ Khổng Lồ đau nhất khi trúng
và đẩy xe văng đi, nhưng bay chậm nên né được. Nộ Chùm khó né hết, và mạnh nhất khi áp sát.

Mười món đồ khổng lồ, đánh xe chạy lượn:

| | Trúng | ST mỗi giây |
| --- | --- | --- |
| Bồn Cầu | 60% | 5.3 |
| Lavabo | 70% | 4.8 |
| Chảo | 60% | 5.0 |
| Bồn Rửa | 81% | 4.3 |
| Tủ Lạnh | 86% | 4.9 |
| Máy Giặt | 82% | 5.0 |
| Lò Vi Sóng | 87% | 6.3 |
| Lò Nướng Bánh | 60% | 5.1 |
| Nồi Cơm Điện | 64% | 4.8 |
| Máy Xay | 84% | 5.9, và hồi 3.6 máu |

Nộ Khổng Lồ trúng hết thì hạ một xe 100 máu trong 5.2–7.6 giây, Nộ Chùm áp sát thì khoảng 3 giây, so với 9.3 giây bằng súng thường.

### 4.3 Ngắm đón đầu

Món đồ bay 45 m/s nên phải đón đầu nhiều hơn đạn thường. Với xe chạy ngang 18 m/s:

| Khoảng cách | 10 m | 20 m | 30 m | 45 m |
| --- | --- | --- | --- | --- |
| Thời gian bay (s) | 0.22 | 0.44 | 0.67 | 1.00 |
| Phải ngắm trước (m) | 4 | 8 | 12 | 18 |

### 4.4 Văng xa bao nhiêu

Một phát trúng xe đang đỗ, người lái không làm gì:

| | Xe nhẹ | Xe trung | Xe nặng |
| --- | --- | --- | --- |
| Chảo | 37 m | 24 m | 13 m |
| Bồn Cầu | 17 m | 11 m | 5 m |
| Lavabo | 10 m | 6 m | 3 m |
| Lò Nướng Bánh | 5 m | 3 m | 1.5 m |

## 5. Thông số chỉnh (Tuning knobs)

Mọi số nằm trong `data/items.json` và chỉnh được ngay trong game bằng bảng chỉnh số. Vị trí bệ đáp ở `pads` trong
`data/arenas.json`.

### 5.1 Rơi và hiệu lực: `drops`, `boost`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| `first` | Đợt đầu báo sau, s | 6 | 1–30 | 1 |
| `every` | Mỗi đợt cách nhau, s | 12 | 2–60 | 1 |
| `carsPerItem` | Mỗi đợt rơi 1 món cho mấy xe còn sống | 4 | 1–10 | 1 |
| `warning` | Báo trước, s | 3 | 1–6 | 0.5 |
| `life` | Nằm chờ, s | 20 | 5–60 | 5 |
| `reach` | Mép xe cách món đồ chừng này thì nhặt được, m | 1.5 | 0.5–4 | 0.1 |
| `duration` | Hiệu lực, s | 10 | 2–60 | 1 |

### 5.2 Năm loại: `kinds`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| **`giant`: Nộ Khổng Lồ** | | | | |
| `speed` | Tốc độ bay, m/s | 45 | 20–120 | 5 |
| `range` | Tầm bay, m | 45 | 10–90 | 1 |
| `size` | Bán kính món đồ, cả lúc vẽ lẫn lúc xét trúng, m | 1.6 | 0.5–3 | 0.1 |
| `cooldown` | Hồi chiêu, s | 1.2 | 0.2–5 | 0.1 |
| **`trap`: nhân vào mìn của xe** | | | | |
| `size` | Kích thước | 2 | 1–4 | 0.1 |
| `reach` | Tầm nổ | 2.6 | 1–5 | 0.1 |
| `damage` | ST | 2 | 1–5 | 0.25 |
| `root` | Thời gian trói | 1.4 | 1–3 | 0.1 |
| `cooldown` | Hồi chiêu | 0.3 | 0–1 | 0.05 |
| **`defense`: nhân vào khiên của xe** | | | | |
| `duration` | Thời gian bất tử | 2 | 1–4 | 0.1 |
| `cooldown` | Hồi chiêu | 0.3 | 0–1 | 0.05 |
| **`move`: nhân vào skill chạy nhanh của xe** | | | | |
| `speed` | Tốc độ | 1.15 | 1–1.4 | 0.05 |
| `cooldown` | Hồi chiêu | 0.2 | 0–1 | 0.05 |
| **`fan`: Nộ Chùm** | | | | |
| `shots` | Số viên mỗi phát | 6 | 2–12 | 1 |
| `spread` | Tỏa ra mỗi bên, độ | 12 | 2–30 | 1 |
| `damage` | Nhân ST mỗi viên của súng | 1 | 0.2–3 | 0.1 |
| `cooldown` | Nhân hồi chiêu của súng | 1 | 0.2–3 | 0.1 |

### 5.3 Mười món đồ: `things`

Ô trống là 0. `push` tính bằng m/s cho xe khối lượng 1, thời gian tính bằng giây.

| Xe | `damage` | `area` | `splash` | `push` | `lift` | `slip` | Khác |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `toilet` | 22 | 5 | 8 | 11 | 3 | 0.4 | |
| `lavabo` | 20 | | | 10 | | 2 | |
| `pan` | 24 | | | 17 | 4 | 0.6 | |
| `sink` | 15 | | | | | | `slow` 0.4, `slowTime` 2.5 |
| `refrigerator` | 17 | | | | | | `freeze` 1.2 |
| `washingMachine` | 18 | | | | | | `invert` 3 |
| `microwave` | 20 | | | | | | `silence` 3 |
| `toaster` | 20 | 6 | 12 | 7 | | 0.3 | |
| `riceCooker` | 22 | | | | | | `launch` 1.2 |
| `blender` | 18 | | | | | | `heal` 0.6 |

## 6. Trường hợp biên (Edge cases)

| Tình huống | Xử lý |
| --- | --- |
| Đang giữ chuột bắn thì nhặt được nộ | Phát nộ đầu tiên ra ngay |
| Nộ hết giờ khi món đồ còn đang bay | Món đồ vẫn bay và vẫn trúng |
| Đang có loại nộ này mà nhặt loại kia | Đổi ngay sang loại vừa nhặt, 10 giây đếm lại từ đầu |
| Trap bay trúng Khiên Vàng | Quay về chỗ người bắn, và giờ bắt chính người đó |
| Hai người cùng bật Khiên Vàng, bắn qua lại | Đạn nảy qua nảy lại cho tới khi một khiên tắt |
| Người bắn đứng dí sát khiên | Dính đạn của chính mình ngay |
| Bồn cầu trúng một xe đang bất tử | Xe đó không mất máu nhưng vẫn văng. Xe đứng gần vẫn dính nước |
| Máy Xay trúng xe chỉ còn 5 máu | Chỉ hồi theo 5 máu đó |
| Xe chưa có skill, Siêu Tốc hết giờ khi đang chạy nhanh | Vẫn chạy nốt cho đủ 3 giây |
| Mọi bệ đều đang có đồ | Đợt đó không rơi thêm |
| Đang chạy trên cầu, món đồ nằm dưới gầm | Không nhặt được: khác tầng |
| Gọi vật phẩm bằng phím khi đang lao vào tường | Rơi trước tường, không lọt ra sau |

## 7. Mạng (Networking)

Chưa code. Cách mốc 3 và 4 sẽ làm:

- **Server quyết định** lúc nào rơi, rơi ở đâu, loại gì, ai nhặt được. Danh sách `items` và thời gian cường hóa của từng ô đã nằm
  trong trạng thái, là dữ liệu thuần.
- Gửi một lần khi một món bắt đầu rơi (chỗ, loại, nhịp chạm đất) và khi nó mất. Client tự vẽ phần rơi.
- Đợt kế tiếp là loại gì thì **không gửi trước**, để không ai biết trước mà chờ sẵn.
- Client không đoán trước việc nhặt: chờ server báo. Ở ping 150 ms là trễ khoảng 0.15 giây, chấp nhận.
- Món đồ khổng lồ gửi như đạn: một lần lúc ném. Lúc bị khiên bật thì server gửi lại hướng mới.
- Ai cũng cần biết vật phẩm của mọi xe, vì nó hiện ra ngoài.

## 8. Phụ thuộc (Dependencies)

- `design/systems/skills.md`: 4 ô skill, hiệu ứng, sát thương, luật miễn khống chế. Đã có.
- `design/systems/car-handling.md`: `impulse`, `launch`, trượt bánh. Đã có.
- `design/game-brief.md`, mục "Item rơi từ quỹ đạo": bệ đáp, cột sáng, 1 món cho mỗi 4 xe. Đã có.
- Asset: chưa cần. 10 món đồ và 5 vật phẩm dựng bằng khối đơn giản trong `src/render/things.ts`. Mốc 5 có thể thay bằng GLB.

## 9. Tiêu chí nghiệm thu (Acceptance criteria)

### Vitest (luật thuần)

- **I1. Rơi.** Báo ở giây 6, chạm đất ở giây 9, rồi mỗi 12 giây. 2, 5, 10 xe thì mỗi đợt 1, 2, 3 món, mỗi món một bệ. Cứ 5 món
  đủ 5 loại; seed khác nhau thì thứ tự khác nhau.
- **I2. Nằm chờ.** Mất sau 20 giây. Tắt rơi đồ thì không có món nào. Mọi bệ của cả hai sân còn trống ít nhất 3 m
  xung quanh.
- **I3. Nhặt.** Khi mép xe cách 1.5 m (±2 cm), không sớm hơn lúc chạm đất. Xe gần nhất được. Xe đã bị loại hay ở trên cầu thì không.
- **I4. Hiệu lực.** Hồi chiêu về 0, mạnh lên đúng 600 nhịp. Nhặt lại thì đếm lại từ đầu, nhặt loại nộ kia thì đổi sang loại đó. Bị hạ
  thì mất, đổi xe cho nhau thì đi theo xe.
- **I5. Mượn.** Xe chưa có skill dùng được cả năm loại, hết giờ thì không còn gì.
- **I6. Mười món đồ.** Đủ mười, mỗi món đúng sát thương và hiệu ứng ở mục 3.4. Trúng ở chỗ đạn thường bay lướt qua. Hết 45 m thì
  vỡ. Đang bất tử thì chỉ còn lực đẩy. Không bao giờ làm hại người ném.
- **I7. Trap.** Cỡ 2, tầm 3.9 m, 16 ST, trói 126 nhịp, chờ 216 nhịp. Lúc bay trúng được xe mà mìn thường bay sượt qua.
- **I8. Khiên.** 180 nhịp. Đạn, món đồ và trap đang bay quay về chỗ kẻ bắn, kể cả khi kẻ bắn đã chạy sang chỗ khác. Chờ 288 nhịp.
- **I9. Di chuyển.** 37.3 m/s, hết 3 giây thì chờ 1.8 giây. Vật phẩm hết giờ giữa chừng thì vẫn chạy nốt.
- **I10. Bot.** Lấy khoảng một nửa số món ở gần và đã muốn thì lấy được. Bot chưa có skill biết bắn khi có nộ. Bot làm bia không đi nhặt.
- **I16. Nộ Chùm.** Sáu viên ra cùng một nhịp: một viên đúng chỗ ngắm, năm viên quanh nó, rộng 12°, cao bằng một phần ba, không lệch về
  bên nào. Xe có hai nòng thì viên bay sang trái ra từ nòng trái. Giữ chuột thì mỗi giây một phát. Trúng 6 viên ở 6 m, 4 ở 11 m, 2 ở 20 m, 1 ở 44 m.

### Playwright (game thật trong trình duyệt)

- **I11.** Món đồ rơi xuống bệ, nhãn ghi đúng phím, nhìn đi chỗ khác thì có nhãn ở đúng phía. Lái xe chạm vào thì ô skill sáng lên.
- **I12.** Bằng chuột và phím thật: nhặt ớt, ném bồn cầu trúng bot, bot mất 22 máu và văng ra, bảng hạ gục ghi "bồn cầu". Món đồ
  trên màn hình đúng màu và rộng hơn 2 m.
- **I13.** Xe chưa có skill hiện đúng một ô đang mượn rồi mất. Vật phẩm của địch đọc được trên đầu nó.
- **I17.** Nhặt Nộ Chùm thì ô súng thành màu cam, tâm ngắm có hai vòng cung mở đúng bằng chùm đạn (±15%), cả khi ngắm gần lẫn ngắm xa. Một
  lần bấm là sáu viên; đứng cách 6 m thì bot mất 30 máu. Hết 10 giây thì mọi thứ trở lại như cũ.

### Trên máy thật và với người thật

- **I14. Hiệu năng.** 10 xe đánh nhau, đồ rơi 2 giây một đợt mỗi đợt tới 8 món: vẫn trong ngân sách của brief.
- **I15. Người chơi thử:** sau 5 phút, không ai chỉ, nói được năm loại vật phẩm làm gì; và chấm từ 4/5 cho câu "nhặt được ớt thì vui".

### Kết quả (2026-12-27)

| Tiêu chí | Kết quả |
| --- | --- |
| I1–I10, I16 | Đạt trong Vitest |
| I11–I13, I17 | Đạt trong Playwright |
| I14 | Máy dev (RTX 4060 Ti, 1080p), 10 xe trên Mặt Trăng, có vật phẩm: mọi khung hình dưới 17 ms, cả khi giả lập CPU chậm 4 lần. Dựng tay cảnh nặng nhất, 10 xe chen nhau trong hình: 258 nghìn tam giác; thêm 3 xe cùng có Nộ Chùm thì 284 nghìn (ngân sách 300). Không shader nào bị biên dịch muộn. **Chưa kiểm** trên card tích hợp |
| I15 | **Chưa kiểm.** Cần người chơi thử |

## 10. Để sau

- **Hồi máu, giáp, vũ khí nhặt, pod vàng** (Quá Tải, Bùa Hồi Sinh, Hoán Đổi): mốc 4, dùng chung bệ đáp và cách rơi này. Lúc đó
  phải chia lại tỉ lệ giữa các loại, vì brief mới tính vũ khí 55%, hồi máu 30%, giáp 15%.
- **Quá Tải và năm vật phẩm này trùng ý:** Quá Tải là "cả bốn skill hồi nhanh trong 30 giây". Khi làm mốc 4 nên quyết xem còn giữ
  Quá Tải không, hay đổi thành "cả bốn ô cùng mạnh lên một lúc".
- **Kit của 9 xe còn lại:** khi có trap, khiên, skill di chuyển kiểu khác (vũng dầu, tường, lướt…) thì thêm cách cường hóa cho từng
  khuôn trong `strengthen()` ở `src/game/tuning.ts`.
- **Âm thanh** cho lúc rơi, lúc nhặt và chín kiểu vỡ còn lại: mốc 5. Bồn Cầu Khổng Lồ đã có tiếng ném và tiếng vỡ, và hiệu ứng
  vỡ mới (`effects.md` mục 3.6). Cả mười món giờ vẽ bằng shader toon.
