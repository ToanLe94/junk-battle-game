# Vật phẩm rơi và skill cường hóa (Items and boosts)

Trạng thái: **đã code** (v1.0, 2026-12-27) trên sân thử, chờ bạn chơi thử và duyệt bảng ngay bên dưới. Kết quả kiểm ở cuối
mục 9. Hồi máu, giáp, vũ khí nhặt và pod vàng trong brief chưa làm, vẫn ở mốc 4.

Đọc kèm `skills.md`: khung 4 ô skill, hiệu ứng và sát thương nằm ở đó.

**Số liệu ở đây từ đâu ra.** Mọi con số là số khởi điểm. Sức mạnh từng món đo bằng chính mô phỏng trong `src/game/`, với
bot đánh một xe đang chạy lượn. Chưa ai chơi thử.

Quy ước: đơn vị là mét, giây. "Nhịp" là một bước mô phỏng, 1/60 giây. ST = sát thương.

### Chỗ bạn chưa nói rõ, và lựa chọn trong bản này

Chưa thích điểm nào thì đổi điểm đó: phần lớn là một con số trong `data/items.json`.

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Chín xe chưa có skill | Vật phẩm **cho mượn** skill đã cường hóa trong 10 giây. Đòn tấn công là món đồ của chính xe đó, ba skill kia mượn của Bồn Cầu | Xe nào nhặt món nào cũng dùng được. Khi xe có kit thật thì vật phẩm cường hóa kit đó |
| Đòn tấn công khi nộ | Thay hẳn đòn cũ bằng một món đồ khổng lồ, 1.2 giây một món | "đổi hiệu ứng tấn công" |
| Món đồ trúng thì sao | Mỗi xe một hiệu ứng riêng, theo tính cách xe trong brief (mục 3.4) | "hiệu ứng va chạm tương ứng" |
| Skill đang hồi lúc nhặt | Hồi xong ngay | Trap hồi 12 giây, vật phẩm chỉ 10 giây: không hồi ngay thì nhặt được cũng như không |
| Nhặt cùng loại lần nữa | Tính lại 10 giây từ đầu, không cộng dồn | Tránh giữ một loại quá lâu |
| Nhặt nhiều loại | Mỗi loại đếm giờ riêng, dùng cùng lúc được | |
| Khiên cường hóa | Bất tử lâu gấp đôi và **bật đạn về phía kẻ bắn** | Chỉ kéo dài thì người chơi khó thấy khác biệt |
| Di chuyển cường hóa | Hồi chiêu giảm 80%, nhanh thêm 15%, hiện hình là đánh được ngay | Bạn gợi ý giảm hồi chiêu |
| Tỉ lệ rơi | Bốn loại đều nhau, cứ 4 món thì đủ 4 loại | Không ai bị xui |
| Bot | Bot đánh trả biết đi nhặt, nhưng chỉ giành khoảng một nửa số món ở gần nó | Để còn phần cho người chơi |

## 1. Tổng quan (Overview)

Vật phẩm rơi từ trên trời xuống các bệ đáp, có cột sáng báo trước 3 giây. Xe nào chạm vào thì một trong bốn skill của xe đó
mạnh lên trong 10 giây.

| Vật phẩm | Hình | Màu | Skill | Tác dụng |
| --- | --- | --- | --- | --- |
| **Nộ** | Quả ớt | Đỏ | Tấn công | Bắn ra món đồ khổng lồ của chính chiếc xe |
| **Trap Khổng Lồ** | Bẫy chuột | Tím | Trap | Mìn to gấp đôi, nổ rộng 3.9 m, 16 ST, trói 2.1 giây |
| **Khiên Vàng** | Vung nồi | Vàng | Phòng thủ | Bất tử 3 giây, bật đạn về phía kẻ bắn |
| **Siêu Tốc** | Lon tăng lực | Xanh lá | Di chuyển | Tàng hình nhanh hơn, hồi chiêu giảm 80% |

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
- Bốn loại được trộn trong một túi: cứ 4 món thì đủ 4 loại, thứ tự ngẫu nhiên.

### 3.2 Nhặt

- Tự nhặt khi mép xe vào gần 1.5 m, cùng tầng (chênh độ cao dưới 1.5 m).
- Hai xe cùng tới một nhịp thì xe gần hơn được.
- Đang tàng hình thì không nhặt được (luật của brief). Đang bị khống chế hay đang đậy nắp vẫn nhặt được.

### 3.3 Cường hóa

- Nhặt xong thì skill đó **hồi xong ngay** và mạnh lên trong 10 giây.
- Skill bắt đầu khi còn hiệu lực thì chạy hết theo bản mạnh, kể cả khi vật phẩm hết giờ giữa chừng.
- Vật phẩm tới khi skill thường đang chạy thì skill đó chạy nốt như cũ, nhưng hồi chiêu sau đó tính theo bản mạnh.
- Bị hạ thì mất hết. Hoán Đổi (mốc 4) thì vật phẩm đi theo xe, như mọi hiệu ứng khác.

### 3.4 Nộ: món đồ khổng lồ (khuôn `hurl`)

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

### 3.5 Trap Khổng Lồ

Mìn to gấp đôi: tầm nổ 1.5 → 3.9 m, 8 → 16 ST, trói 1.5 → 2.1 giây. Hồi chiêu 12 → 3.6 giây, nên thả được 3 quả trong 10
giây (vẫn tối đa 2 quả trên sân). Mìn đã thả thì giữ nguyên cỡ khi vật phẩm hết giờ.

### 3.6 Khiên Vàng

- Bất tử 1.5 → 3 giây, hồi chiêu 16 → 4.8 giây.
- **Bật đạn:** đạn và cả món đồ khổng lồ trúng khiên thì bay ngược về chỗ kẻ bắn đang đứng. Từ lúc đó nó là đạn của chủ khiên:
  trúng thì chủ khiên được tính. Kẻ bắn vẫn né được, và không nhìn thấy kẻ bắn (đã bị hạ, đang ẩn) thì đạn bật ngược đường cũ.
- Mìn và đâm xe không bật lại, chỉ bị chặn như khiên thường.

### 3.7 Siêu Tốc

Xả Nước nhanh ×1.8 → ×2.07 (37 m/s). Hồi chiêu còn 1.6 giây cộng 0.4 giây cho mỗi giây đã trốn: trốn 3 giây thì chờ 2.8 thay
vì 14. Hiện hình là dùng skill được ngay, không bị khóa 0.4 giây.

### 3.8 Bot

- Bot "Đánh trả" quyết định một lần cho mỗi món mới: 50% là đi lấy, nếu món đó trong 60 m. Đã muốn thì gần như luôn lấy được.
- Bot chưa có skill thì đâm xe như cũ, nhặt được món nào thì dùng món đó.
- "Đứng yên" và "Chạy vòng" không đi nhặt, nhưng xe chạm vào thì vẫn được.

### 3.9 Người chơi thấy gì

- **Trên món đồ:** nhãn có biểu tượng skill và phím bấm. Món gần nhất nằm ngoài màn hình thì nhãn hiện ở mép trái hoặc phải.
- **Khi nhặt:** tên vật phẩm hiện to giữa màn hình, một câu giải thích ngay trên ô skill trong 5 giây.
- **Ô skill:** đổi màu theo vật phẩm, thanh thời gian phía trên rút dần. Xe chưa có skill thì chỉ hiện ô đang mượn.
- **Quanh xe, ai cũng thấy:** mỗi vật phẩm một vòng sáng cùng màu. Đang nộ thì món đồ sắp ném nằm sẵn trên nóc. Tên vật phẩm
  hiện trên đầu xe địch. Xe đang tàng hình thì không lộ gì.
- **Khi trúng:** món đồ vỡ theo chất liệu của nó (nước, bọt, băng, lửa, hơi nước…), chữ tượng thanh bật lên, và xe bị dính hiện
  rõ hiệu ứng: khối băng, sao xoay quanh đầu, tia điện, bọt ở bánh.
- **Bảng hạ gục** ghi luôn món đồ: "Bạn hạ BOT 1 · tủ lạnh".

### 3.10 Chỉ có khi chơi thử

Chưa có round (mốc 4), nên trên sân nào cũng có:

- Phím `T` `Y` `U` `I`: gọi ngay từng loại, rơi xuống chỗ xe mình.
- Đổi xe (phím `1`–`0`) thì giữ vật phẩm đang có, để so mười món đồ cho nhanh.
- Menu có ô "Cho vật phẩm rơi" để tắt hẳn.

## 4. Công thức (Formulas)

### 4.1 Thứ tự trong nhịp

Vật phẩm chen vào giữa bước 3 và bước 4 của `skills.md` 4.1: hiệu ứng và thời gian cường hóa trừ một nhịp → **vật phẩm rơi,
nằm chờ, được nhặt** → mìn → skill → đạn. Vì vậy nhặt được là dùng được ngay trong nhịp đó, và đủ đúng 600 nhịp.

### 4.2 Sức mạnh khi nộ

Bot đánh một xe đang chạy lượn, 10 trận × 40 giây cho mỗi xe. Tính cả lúc bot nghỉ và lúc bắn trượt.

| | Trúng | ST mỗi giây |
| --- | --- | --- |
| Súng Ray Đôi, không có vật phẩm | 80% | 3.5 |
| Bồn Cầu | 61% | 5.3 |
| Lavabo | 68% | 5.4 |
| Chảo | 63% | 5.8 |
| Bồn Rửa | 87% | 5.7 |
| Tủ Lạnh | 76% | 5.1 |
| Máy Giặt | 76% | 5.4 |
| Lò Vi Sóng | 69% | 5.3 |
| Lò Nướng Bánh | 67% | 5.1 |
| Nồi Cơm Điện | 62% | 4.9 |
| Máy Xay | 74% | 5.1, và hồi 3.0 máu |

Tức là nộ mạnh khoảng gấp rưỡi súng thường, cộng thêm hiệu ứng. Trúng hết thì hạ một xe 100 máu trong 5.2–7.6 giây, so với 9.3
giây bằng súng.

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

### 5.2 Bốn loại: `kinds`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| **`attack`: Nộ** | | | | |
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
| **`move`: nhân vào tàng hình của xe** | | | | |
| `speed` | Tốc độ | 1.15 | 1–1.4 | 0.05 |
| `recover` | Thời gian khóa skill lúc hiện hình | 0 | 0–1 | 0.1 |
| `cooldown` | Hồi chiêu, cả phần cộng thêm mỗi giây | 0.2 | 0–1 | 0.05 |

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
| Đang giữ chuột bắn thì nhặt được Nộ | Món đồ đầu tiên bay ra ngay |
| Nộ hết giờ khi món đồ còn đang bay | Món đồ vẫn bay và vẫn trúng |
| Hai người cùng bật Khiên Vàng, bắn qua lại | Đạn nảy qua nảy lại cho tới khi một khiên tắt |
| Người bắn đứng dí sát khiên | Dính đạn của chính mình ngay |
| Bồn cầu trúng một xe đang bất tử | Xe đó không mất máu nhưng vẫn văng. Xe đứng gần vẫn dính nước |
| Máy Xay trúng xe chỉ còn 5 máu | Chỉ hồi theo 5 máu đó |
| Món đồ bay qua xe đang tàng hình | Xuyên qua. Nhưng vỡ ở gần thì vẫn dính phần lan và lộ hình |
| Xe chưa có skill, Siêu Tốc hết giờ khi đang tàng hình | Vẫn ẩn cho tới khi bấm hiện hình hoặc đủ 10 giây |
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
- Asset: chưa cần. 10 món đồ và 4 vật phẩm dựng bằng khối đơn giản trong `src/render/things.ts`. Mốc 5 có thể thay bằng GLB.

## 9. Tiêu chí nghiệm thu (Acceptance criteria)

### Vitest (luật thuần)

- **I1. Rơi.** Báo ở giây 6, chạm đất ở giây 9, rồi mỗi 12 giây. 2, 5, 10 xe thì mỗi đợt 1, 2, 3 món, mỗi món một bệ. Cứ 4 món
  đủ 4 loại; seed khác nhau thì thứ tự khác nhau.
- **I2. Nằm chờ.** Mất sau 20 giây. Tắt rơi đồ thì không có món nào. Mọi bệ của cả hai sân còn trống ít nhất 3 m
  xung quanh.
- **I3. Nhặt.** Khi mép xe cách 1.5 m (±2 cm), không sớm hơn lúc chạm đất. Xe gần nhất được. Xe đang ẩn, đã bị loại hay ở trên cầu
  thì không.
- **I4. Hiệu lực.** Hồi chiêu về 0, mạnh lên đúng 600 nhịp. Nhặt lại thì đếm lại từ đầu. Bị hạ thì mất, đổi xe cho nhau thì đi
  theo xe.
- **I5. Mượn.** Xe chưa có skill dùng được cả bốn loại, hết giờ thì không còn gì.
- **I6. Mười món đồ.** Đủ mười, mỗi món đúng sát thương và hiệu ứng ở mục 3.4. Trúng ở chỗ đạn thường bay lướt qua. Hết 45 m thì
  vỡ. Đang bất tử thì chỉ còn lực đẩy. Không bao giờ làm hại người ném.
- **I7. Trap.** Cỡ 2, tầm 3.9 m, 16 ST, trói 126 nhịp, chờ 216 nhịp.
- **I8. Khiên.** 180 nhịp. Đạn và món đồ bay về trúng kẻ bắn, kể cả khi kẻ bắn đã chạy sang chỗ khác. Chờ 288 nhịp.
- **I9. Di chuyển.** 37.3 m/s, hiện hình là bắn được ngay, trốn 3 giây thì chờ 2.8 giây.
- **I10. Bot.** Lấy khoảng một nửa số món ở gần và đã muốn thì lấy được. Bot chưa có skill biết bắn khi có Nộ. Bot làm bia không đi nhặt.

### Playwright (game thật trong trình duyệt)

- **I11.** Món đồ rơi xuống bệ, nhãn ghi đúng phím, nhìn đi chỗ khác thì có nhãn ở đúng phía. Lái xe chạm vào thì ô skill sáng lên.
- **I12.** Bằng chuột và phím thật: nhặt ớt, ném bồn cầu trúng bot, bot mất 22 máu và văng ra, bảng hạ gục ghi "bồn cầu". Món đồ
  trên màn hình đúng màu và rộng hơn 2 m.
- **I13.** Xe chưa có skill hiện đúng một ô đang mượn rồi mất. Vật phẩm của địch đọc được trên đầu nó.

### Trên máy thật và với người thật

- **I14. Hiệu năng.** 10 xe đánh nhau, đồ rơi 2 giây một đợt mỗi đợt tới 8 món: vẫn trong ngân sách của brief.
- **I15. Người chơi thử:** sau 5 phút, không ai chỉ, nói được bốn loại vật phẩm làm gì; và chấm từ 4/5 cho câu "nhặt được ớt thì vui".

### Kết quả (2026-12-27)

| Tiêu chí | Kết quả |
| --- | --- |
| I1–I10 | Đạt trong Vitest |
| I11–I13 | Đạt trong Playwright |
| I14 | Máy dev (RTX 4060 Ti, 1080p): mọi khung hình dưới 17 ms, cả khi giả lập CPU chậm 4 lần. 23–36 draw call, 76–85 nghìn tam giác. Không shader nào bị biên dịch muộn. **Chưa kiểm** trên card tích hợp |
| I15 | **Chưa kiểm.** Cần người chơi thử |

## 10. Để sau

- **Hồi máu, giáp, vũ khí nhặt, pod vàng** (Quá Tải, Bùa Hồi Sinh, Hoán Đổi): mốc 4, dùng chung bệ đáp và cách rơi này. Lúc đó
  phải chia lại tỉ lệ giữa các loại, vì brief mới tính vũ khí 55%, hồi máu 30%, giáp 15%.
- **Quá Tải và bốn vật phẩm này trùng ý:** Quá Tải là "cả bốn skill hồi nhanh trong 30 giây". Khi làm mốc 4 nên quyết xem còn giữ
  Quá Tải không, hay đổi thành "nhặt đủ cả bốn món một lúc".
- **Kit của 9 xe còn lại:** khi có trap, khiên, skill di chuyển kiểu khác (vũng dầu, tường, lướt…) thì thêm cách cường hóa cho từng
  khuôn trong `strengthen()` ở `src/game/tuning.ts`.
- **Âm thanh** cho lúc rơi, lúc nhặt và chín kiểu vỡ còn lại: mốc 5. Bồn Cầu Khổng Lồ đã có tiếng ném và tiếng vỡ, và hiệu ứng
  vỡ mới (`effects.md` mục 3.6). Cả mười món giờ vẽ bằng shader toon.
