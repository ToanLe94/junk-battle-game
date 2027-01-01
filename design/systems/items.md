# Vật phẩm rơi, bẫy rơi và Nộ (Items, falling traps and rage)

Trạng thái: **đã code** (v7.0, 2027-01-01), chờ bạn chơi thử. Bản 7.0 thêm phần còn lại của mốc 4: **đồ tiếp tế** (hồi máu, giáp, năm vũ khí
nhặt) và **đồ vàng** (Quá Tải, Bùa Hồi Sinh, Hoán Đổi), mục 13. Bản 6.3 theo yêu cầu của bạn: Khiên Vàng của **Máy Giặt** hút xe ở gần vào rồi
hất văng ra xa, không lấy máu (mục 3.7). Bản 6.2 cũng theo yêu cầu của bạn: Khiên Vàng của **Lò Nướng Bánh** là bảy lát bánh mì xoay quanh
xe, lát nào bị bắn hay bị chạm thì bật ra và nổ (mục 3.7); Siêu Tốc của **Chảo** nhảy cao 8 m, mỗi lần bấm một cú (mục 3.8). Bản 6.1 theo yêu
cầu của bạn: bốn bản có Nộ của **Bồn Cầu** làm lại (món đồ khổng lồ vỡ thành vòng xoáy, phao to gấp ba, Khiên Cầu Nước, Xả Nước Tàng Hình),
và Khiên Vàng của Lavabo, Tủ Lạnh, Nồi Cơm Điện, Máy Xay hất, hút hoặc giữ xe ở gần (mục 3.4, 3.6–3.8). Bản 6.0: vật phẩm cho skill rơi dày
hơn nhiều (mục 3.1), và ba món mới là **Hồi Chiêu Liên Tục**, **Sét Đánh**, **Trói Chân Tất Cả** (mục 11). Bản 5.0 thêm **bẫy rơi**: Bom Hẹn
Giờ, và ba thứ trói xe là Kẹo Cao Su, Dây Thừng, Xích Sắt (mục 10). Bản 4.1: Nộ Chùm của Bồn Cầu lên 7 ST mỗi viên, và bẫy của chín xe được
ném đi (`skills.md` mục 3.6). Bản 4.0 theo tài liệu kỹ năng của chín xe (`Mockup-References/Cars/Define-Skills-9-Cars.docx`): mỗi xe có chiêu
riêng cho "Nộ cấp 1", "Nộ cấp 2 (Ultimate)" và "Khi có Nộ" của bẫy, khiên, di chuyển, thay vì một công thức nhân chung. Bồn Cầu không có
trong tài liệu đó, nên tới bản 6.1 mới đổi. Kết quả kiểm ở cuối mục 9.

Đọc kèm `skills.md`: khung 4 ô skill, hiệu ứng, sát thương và luật của từng khuôn nằm ở đó.

**Số liệu ở đây từ đâu ra.** Mọi con số là số khởi điểm. Sức mạnh từng món đo bằng chính mô phỏng trong `src/game/`, với
bot. Chưa ai chơi thử.

Quy ước: đơn vị là mét, giây. "Nhịp" là một bước mô phỏng, 1/60 giây. ST = sát thương.

### Chỗ bạn chưa nói rõ, và lựa chọn trong bản này

Chưa thích điểm nào thì đổi điểm đó: phần lớn là một con số trong `data/`. Các lựa chọn của bản 6.1 và 6.2 nằm ở `skills.md`, bảng "Yêu cầu
ngày 2026-12-29" và "Yêu cầu ngày 2026-12-30".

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
| Tỉ lệ rơi | Sáu loại đều nhau (năm loại ở mục 1 và Hồi Chiêu Liên Tục), cứ 6 món thì đủ 6 loại | Không ai bị xui. Ô tấn công có hai loại nên được cường hóa nhiều gấp đôi ô khác |
| Bot | Bot đánh trả biết đi nhặt, nhưng chỉ giành khoảng một nửa số món ở gần nó. Món cả sân thì bảy phần mười | Để còn phần cho người chơi |

**Của bẫy rơi (bản 5.0).** Bạn đã cho: bom nổ sau khoảng 30 giây hoặc khi có xe chạm vào, ai trong phạm vi thì mất máu. Đồ trói giữ xe 3–5
giây và tự mất sau 30 giây. Phần còn lại là lựa chọn của bản này:

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Bom mạnh cỡ nào | 30 ST cho mọi xe trong 8 m, đứng đâu trong vòng cũng bằng nhau, và hất văng đi | Mất 22–38% máu tùy xe: đau, nhưng một quả không hạ được xe nào còn đầy máu. Bằng nhau thì vòng đỏ dưới đất nói đúng sự thật |
| Có mấy món trói | Ba: Kẹo Cao Su 3 giây, Dây Thừng 4 giây, Xích Sắt 5 giây | Trải hết khoảng 3–5 giây của bạn, và nhìn món nào là biết bị giữ bao lâu |
| Bị trói thì còn làm được gì | Ngắm, bắn, ném bẫy, bật khiên. Không chạy, không dùng skill di chuyển | 5 giây mà không làm được gì thì chỉ còn ngồi chờ. Cùng luật với kiểu Trói đã có trong `skills.md` |
| Bẫy là của ai | Không của ai, hại mọi xe như nhau | Rơi từ trời xuống, không ai đặt. Nhưng dồn địch vào bom thì vẫn được tính điểm (mục 10.5) |
| Rơi ở đâu | Đất trống, cách một xe nào đó 8–30 m. Cách bệ vật phẩm, chỗ xuất phát và đầu cầu ít nhất 5 m | Đủ gần để có chuyện, mà không chặn lối đi, không nằm sát món đồ người ta đang tranh |
| Rơi bao nhiêu | Từ giây 12, mỗi 12 giây một đợt, 1 bẫy cho mỗi 5 xe. Cứ 5 bẫy thì 2 quả là bom | Mười xe thì trên sân thường có 2–4 cái, nhiều nhất 6: đủ để phải để ý, chưa đủ để thành bãi mìn |
| Có né được không | Có: báo trước 3 giây, vòng gạch đỏ quanh bẫy, vòng 8 m và số giây trên bom | Dính bẫy mà chưa kịp thấy thì bực, không vui |
| Nhặt hay bắn nó được không | Không nhặt được, bắn trúng cũng không nổ | Giữ đúng hai cách nổ bạn tả. Bắn cho nổ từ xa nằm trong các gợi ý ở mục 12 |
| Khiên và miễn khống chế | Khiên đỡ ST của bom như mọi vụ nổ khác. Xe đang miễn khống chế mà chạm vào đồ trói thì nó đứt, xe không sao | Cùng luật với bẫy của người chơi, và là một cách dọn đường |
| Bot với bẫy | Lái vòng qua, tránh xa bom ở 3.5 giây cuối, nhưng cứ bốn cái thì bỏ sót một | Bot không bao giờ dính thì bẫy chỉ hại người chơi |

**Của bản 6.0.** Bạn đã cho: vật phẩm cho skill rơi dày hơn; một món làm mọi skill hồi trong 0.5 giây, kéo dài 10 giây; một món mà ai nhặt
được thì sét từ trên trời đánh xuống mọi người chơi khác; một món trói chân mọi người chơi khác 3–5 giây. Phần còn lại là lựa chọn của bản
này:

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Dày hơn là bao nhiêu | Đợt đầu báo ở giây 2 (trước là 6), rồi mỗi 5 giây một đợt (trước là 12), và đợt nào cũng thả cho đủ **ít nhất 4 món** trên sân | Trước đây hai xe trên Mặt Trăng thì 41% thời gian không có món nào trên sân, giờ còn 4%. Dày hơn nữa thì quá nửa thời gian ai cũng đang có nộ, và nộ hết đặc biệt (mục 11.9) |
| Hồi Chiêu Liên Tục rơi thế nào | Chung túi với năm món cho skill | Nó cũng là đồ cho skill của mình |
| 0.5 giây tính từ lúc nào | Như hồi chiêu thường: từ lúc dùng, riêng khiên và di chuyển thì từ lúc hết tác dụng | Tính từ lúc bấm thì khiên không bao giờ tắt: bất tử suốt 10 giây |
| Skill vốn hồi nhanh hơn 0.5 giây | Giữ nguyên | Món đồ tốt không được làm ai chậm đi |
| Bẫy | Được để 5 cái cùng lúc thay vì 2, trong lúc món đồ còn hiệu lực | Giữ mức 2 thì bẫy có hồi nhanh cũng bằng thừa |
| Sét mạnh cỡ nào | 20 ST cho mọi xe khác, và xe đang chạy chỉ còn 40% tốc độ | Mất 15–25% máu tùy xe. Khựng lại thì người nhặt có cơ hội đuổi theo |
| Trói bao lâu | 4 giây | Ở giữa khoảng 3–5 giây của bạn |
| Có đỡ được không | Có. Nhặt xong 0.8 giây thì mới giáng xuống, đủ để nhìn thấy và kịp bật khiên | Bị phạt vì việc người khác làm mà không cách nào tránh thì bực |
| Bao lâu một món | Món đầu báo ở giây 10, rồi mỗi 20 giây một món, dù sân có mấy xe | Một món đã đánh cả sân. Rơi theo số xe như món khác thì trận đông xe sẽ bị trói liên miên |
| Mọi người có biết không | Có: cột sáng to hơn hẳn, nhãn "Cả sân" thấy từ 90 m, và ai nhặt thì cả sân đọc được | Cả sân cùng đua tới một chỗ thì mới vui |
| Sét hạ được ai thì tính cho ai | Người nhặt, kể cả khi lúc đó chính họ vừa bị hạ | Như mọi đòn khác |
| "Người chơi khác" là ai | Mọi xe trừ xe của người nhặt, tính cả bot. Xe đang chờ hồi sinh thì không | Game chưa có đội |

## 1. Tổng quan (Overview)

Ba thứ rơi từ trên trời xuống, đều báo trước 3 giây:

- **Vật phẩm cho skill** rơi xuống các bệ đáp, lúc nào cũng có vài món trên sân. Xe nào chạm vào thì một trong bốn skill của xe đó mạnh lên
  trong 10 giây, hoặc cả bốn hồi gần như tức thì (bảng dưới, mục 3–8).
- **Vật phẩm cả sân** cũng rơi xuống bệ, 20 giây một món. Ai nhặt được thì **mọi xe khác** bị sét đánh hoặc bị trói chân (mục 11).
- **Bẫy rơi** rơi xuống đất trống gần các xe: Bom Hẹn Giờ nổ sau 30 giây hoặc khi có xe chạm vào, còn Kẹo Cao Su, Dây Thừng và Xích Sắt trói
  xe chạm vào 3, 4 và 5 giây. Mọi thứ về bẫy rơi nằm ở mục 10.

| Vật phẩm | Hình | Màu | Ô skill | Tác dụng |
| --- | --- | --- | --- | --- |
| **Nộ Cấp 1** | Quả ớt to | Đỏ | Tấn công | Bắn ra món đồ khổng lồ của chính chiếc xe (3.4) |
| **Nộ Cấp 2** | Chùm ba quả ớt nhỏ | Cam | Tấn công | Chiêu cuối của xe: bão đạn hoặc luồng phun hình nón (3.5) |
| **Trap Khổng Lồ** | Bẫy chuột | Tím | Trap | Bẫy to hơn, mạnh hơn, hồi nhanh gấp ba (3.6) |
| **Khiên Vàng** | Vung nồi | Vàng | Phòng thủ | Khiên che mọi phía, và làm thêm một việc nữa (3.7) |
| **Siêu Tốc** | Lon tăng lực | Xanh lá | Di chuyển | Bay, nhảy, lao húc hoặc để lại vệt, tùy xe. Hồi 2 giây trở xuống (3.8) |
| **Hồi Chiêu Liên Tục** | Đồng hồ báo thức | Xanh ngọc | Cả bốn | Skill nào cũng hồi trong 0.5 giây (11.2) |
| **Sét Đánh** | Đám mây dông | Xanh dương | Không ô nào: món cả sân | Sét đánh mọi xe khác: 20 ST và khựng lại (11.3) |
| **Trói Chân Tất Cả** | Quả tạ có cùm | Vàng chanh | Không ô nào: món cả sân | Trói bánh mọi xe khác 4 giây (11.4) |

## 2. Cảm giác hướng tới (Player fantasy)

- Thấy cột sáng là cả sân đổi hướng. Có thứ để tranh, không chỉ đuổi bắn nhau.
- "Nó nhặt được ớt rồi, chạy đi!": ai đang mạnh thì nhìn là biết, và 10 giây sau là hết.
- Bị một cái bồn cầu to hơn xe bay vào mặt thì phải bật cười.
- Mỗi xe có năm lần được làm trùm, và mỗi lần một kiểu.
- Một cột sáng to dựng lên giữa sân: cả đám bỏ đánh nhau mà đua tới đó. Một người tới trước, những người kia nghe sấm.
- Không phải thứ gì từ trời rơi xuống cũng tốt. Mải đuổi theo người khác mà đâm vào quả bom thì cả hai cùng cười.

## 3. Luật (Rules)

### 3.1 Rơi

- Đợt đầu báo ở giây thứ 2, sau đó mỗi 5 giây một đợt. Mỗi đợt có **1 món cho mỗi 4 xe còn sống**, làm tròn lên: 2 xe thì 1 món, 10 xe thì 3
  món. Nếu cộng với những món đang nằm hay đang rơi mà vẫn **chưa đủ 4 món** thì đợt đó thả thêm cho đủ. Vì vậy trận nào cũng bắt đầu với ít
  nhất 4 món, và nhặt nhanh tới đâu thì có lại nhanh tới đó.
- Rơi xuống một bệ đáp còn trống, chọn ngẫu nhiên. Sân thử có 8 bệ: 4 bệ cách tâm 16 m và 4 bệ cách tâm 36 m.
  Mặt Trăng cũng có 8 bệ: 4 bệ cách tâm 21–30 m, 4 bệ cách tâm 37–44 m. Sao Mộc có 2 bệ ở sàn giữa và mỗi sàn ngoài một bệ.
- Báo trước 3 giây: cột sáng tới trời và một vòng tròn khép dần dưới đất. Rồi món đồ rơi xuống.
- Nằm chờ 20 giây, nhấp nháy 4 giây cuối rồi mất.
- Sáu loại được trộn trong một túi, là năm món ở trên và Hồi Chiêu Liên Tục: cứ 6 món thì đủ 6 loại, thứ tự ngẫu nhiên.
- Sét Đánh và Trói Chân Tất Cả có túi và giờ riêng (mục 11.5). Chúng và bẫy rơi không tính vào 4 món nói trên.

### 3.2 Nhặt

- Tự nhặt khi mép xe vào gần 1.5 m, cùng tầng (chênh độ cao dưới 1.5 m). Đang bay cao thì không nhặt được.
- Hai xe cùng tới một nhịp thì xe gần hơn được.
- Đang bị khống chế hay đang dùng bất kỳ skill nào vẫn nhặt được.

### 3.3 Cường hóa

- Nhặt xong thì skill đó **hồi xong ngay** và mạnh lên trong 10 giây.
- Skill bắt đầu khi còn hiệu lực thì chạy hết theo bản mạnh, kể cả khi vật phẩm hết giờ giữa chừng.
- Vật phẩm tới khi skill thường đang chạy thì skill đó chạy nốt như cũ, nhưng hồi chiêu sau đó tính theo bản mạnh.
- Hai cấp nộ dùng chung ô tấn công: cái nhặt sau thay cái trước và đếm lại 10 giây.
- Trong 10 giây mở được 3 bẫy, bật được 2 lần khiên, dùng được 2–3 lần di chuyển (Lò Nướng Bánh nhảy 7 cú, Chảo 5 cú).
- Bị hạ thì mất hết. Hoán Đổi (mốc 4) thì vật phẩm đi theo xe, như mọi hiệu ứng khác.

### 3.4 Nộ Cấp 1: món đồ khổng lồ (khuôn `hurl`)

- Giữ chuột trái: cứ 1.2 giây ném một món, bay thẳng 45 m/s, xa 45 m. Món đồ to 3.2 m, dài hơn cả chiếc xe.
- Dễ trúng hơn đạn thường vì to (bán kính 1.6 m so với 0.25–0.4 m), nhưng bay chậm nên né được.
- Trúng xe, vật cứng, mìn hoặc bay hết tầm thì vỡ. Vỡ gần cũng dính, trừ viên cơm của Nồi Cơm Điện: nó chỉ bám vào xe trúng thẳng.
- Xe trúng thẳng văng theo hướng món đồ bay, xe ở gần văng ra xa chỗ vỡ. Lực đẩy chia cho khối lượng: xe nhẹ văng xa hơn xe nặng. Riêng Bồn
  Cầu Khổng Lồ không đẩy ngay mà để lại một vòng xoáy (dưới bảng).
- Đang bất tử thì chỉ còn lực đẩy.

| Xe | Món bay ra | ST | Lan | Trúng thì | Chữ hiện lên |
| --- | --- | --- | --- | --- | --- |
| Bồn Cầu | Bồn Cầu Khổng Lồ | 22 | 8 ST trong 5 m | Vỡ thành vòng xoáy: mọi xe gần đó bị hút vào, cuốn lên rồi hất văng ra | ÀO! |
| Lavabo | Lavabo Khổng Lồ | 18 | 10 ST trong 6 m | Nước nổ tung: mọi xe gần đó văng ra và trượt 0.8 giây | ÀO ÀO! |
| Chảo | Chảo Khổng Lồ Bốc Lửa | 20 | 10 ST trong 5 m | Nổ lửa, trứng văng: mọi xe gần đó văng ra | BÙNG! |
| Thớt | Dao Đầu Bếp Khổng Lồ | 25 | 8 ST trong 4 m | Nhát chém đau nhất, xe trúng văng xa nhất | PHẬP! |
| Tủ Lạnh | Kem Khổng Lồ | 18 | 10 ST trong 5.5 m | Vỡ thành mảnh băng: mọi xe gần đó chậm 30% trong 1.5 giây | RĂNG RẮC! |
| Máy Giặt | Bóng Quần Áo Khổng Lồ | 18 | 10 ST trong 6 m | Bung ra quần áo và bọt: mọi xe gần đó trượt 1.2 giây | BỤP! |
| Lò Vi Sóng | Bắp Rang Phát Nổ | 20 | 14 ST trong 6 m | Nổ thành cả đống bắp nóng, lan đau nhất | BỐP BỐP! |
| Lò Nướng Bánh | Bánh Mì Bơ Khổng Lồ | 18 | 9 ST trong 5 m | Bơ nóng bắn tung tóe: mọi xe gần đó trượt 1 giây | BẸP! |
| Nồi Cơm Điện | Viên Cơm Dẻo Khổng Lồ | 18 | không | Dính chặt vào xe trúng: chậm 50% trong 3 giây | DÍNH! |
| Máy Xay | Bom Trái Cây Khổng Lồ | 20 | 12 ST trong 6 m | Trái cây và nước ép nổ tung ra xung quanh | BÕM! |

**Vòng xoáy của Bồn Cầu Khổng Lồ** (bản 6.1):

- Món đồ vỡ thì sát thương tính ngay như cũ: 22 ST cho xe trúng thẳng, 8 ST trong 5 m. Trên mặt đất ngay bên dưới chỗ vỡ mở ra một vòng xoáy
  rộng 12 m, đứng 0.9 giây.
- Mọi xe địch có bánh cách tâm tới 6 m bị **nhấc khỏi mặt đất** (bị hất tung, một kiểu khống chế), bị **hút vào** với 12 m/s tới mép lõi cách
  tâm 1.8 m, và bị **cuốn quanh tâm** nửa vòng mỗi giây. Xe đang ở trên không, thấp hơn 10 m, cũng bị. Xe bị trúng thẳng nằm ngay giữa thì bị
  đưa ra mép lõi theo hướng mũi xe.
- Hết 0.9 giây thì vòng xoáy tan và **hất** mọi xe trong 6 m thẳng ra ngoài: 16 m/s với xe hạng trung, nhấc lên, trượt 0.8 giây. Không lấy
  thêm máu. Xe mới lọt vào trong 0.2 giây cuối thì không bị nhấc lên nữa, chỉ bị hất.
- Xe đang bất tử hay đang được miễn khống chế thì không bị nhấc lên, nhưng vẫn bị hút, bị cuốn và bị hất.
- Không bao giờ ép một xe vào trong tường. Chủ không bị gì. Vòng xoáy không tính vào giới hạn 2 mìn.
- Bên dưới chỗ vỡ không có sàn (sân hở) thì không có vòng xoáy: nước đẩy văng mọi xe gần đó ngay lúc vỡ.
- Trên sân hở, xe nào rơi xuống trong 5 giây sau khi bị vòng xoáy hút hay hất thì hạ gục tính cho người ném.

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

**Bồn Cầu:** phao to gấp ba (bản 6.1; trước là gấp đôi), bắn ra như phao thường. Tầm nổ 1.5 → 5.5 m (trước là 3.9 m), 8 → 16 ST, trói
1.5 → 2.1 giây. Lúc bay cũng to gấp ba nên dễ trúng thẳng vào xe hơn. Hồi chiêu 12 → 3.6 giây. Phao đã bắn ra thì giữ nguyên cỡ khi vật phẩm
hết giờ.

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

**Bồn Cầu:** Đậy Nắp thành **Khiên Cầu Nước** (bản 6.1), một quả cầu nước xoáy quanh xe: bất tử 1.5 → 3 giây, bật đạn, hút xe địch có mép
trong 6 m vào, và hất văng xe nào có mép vào trong 2.2 m. Không lấy máu của ai. Hồi chiêu 16 → 4.8 giây. Như khiên thường, trong lúc đó vẫn
đánh được.

**Chín xe kia:** 4 giây, che mọi phía, hồi 4.8–5 giây. Mỗi xe một kiểu, bảng ở `skills.md` mục 3.7, cột "Có Nộ".

| Kiểu | Xe |
| --- | --- |
| Bật đạn | Chảo trả về đúng đường cũ, Lò Nướng Bánh trả về chỗ kẻ bắn |
| Vòm chặn đạn từ xa | Tủ Lạnh, Máy Giặt (gạt đi), Lò Vi Sóng (hút lại), Máy Xay (nghiền) |
| Chặn sát người và giảm mọi sát thương khác | Lavabo |
| Cắt xe ở gần | Thớt, 10 ST mỗi giây |
| Hút xe ở gần vào rồi hất văng, không lấy máu | Bồn Cầu trong 6 m, Máy Xay và Máy Giặt trong 8 m |
| Giữ bánh xe chạm vào | Tủ Lạnh, 1.2 giây |
| Nổ | Tủ Lạnh và Lò Vi Sóng nổ khi hết giờ, Nồi Cơm nổ mỗi lần trúng đòn. Lò Nướng Bánh nổ một lát bánh mỗi lần bị bắn hay bị chạm: đẩy văng và làm chậm, không lấy máu |
| Hết giờ thì đẩy văng xe ở gần, không lấy máu | Lavabo (chén đĩa văng ra, 8 m), Nồi Cơm (bong bóng hơi nổ, 7 m) |

**Bật đạn** (Bồn Cầu, Chảo, Lò Nướng Bánh):

- Đạn và cả món đồ khổng lồ trúng khiên thì bay ngược lại. Từ lúc đó nó là đạn của chủ khiên: trúng thì chủ khiên được tính. Kẻ bắn vẫn né
  được. Kẻ bắn đã bị hạ thì đạn bật ngược đường cũ.
- **Phao đang bay** của Bồn Cầu trúng khiên cũng bị bật về chỗ người bắn, và từ đó là mìn của chủ khiên.
- Mìn nằm dưới đất, bẫy, luồng phun và đâm xe không bật lại.
- Với Lò Nướng Bánh thì mỗi thứ bị bật còn làm nổ lát bánh ở phía đó. Luồng phun và xe chạm vào cũng làm nổ. Hai lát cách nhau ít nhất
  0.6 giây (`skills.md` mục 3.7).

### 3.8 Siêu Tốc

**Bồn Cầu:** Xả Nước nhanh ×1.8 → ×2.07 (37 m/s). Trong 3 giây đi được 107 m thay vì 95 m. Hồi chiêu 9 → 1.8 giây. Bản 6.1: suốt 3 giây đó
xe **tàng hình** với mọi người khác, và vẫn bắn, vẫn dùng skill khác được. Luật đầy đủ ở `skills.md` mục 3.8.

**Chín xe kia,** luật ở `skills.md` mục 3.8:

| Kiểu | Xe | Dùng để |
| --- | --- | --- |
| Bay 3 giây | Lavabo, Nồi Cơm Điện | Qua mọi bẫy và vật cản, bắn từ trên xuống |
| Nhảy, mỗi lần bấm một cú | Chảo cao 8 m, xa 40 m. Lò Nướng Bánh cao 4 m, xa 30 m | Áp sát hoặc thoát thân, qua đầu mọi thứ. Chảo còn lên được nóc mọi vật |
| Lao húc | Thớt, Máy Giặt, Máy Xay | Chạm ai nấy văng |
| Chạy nhanh có vệt | Tủ Lạnh vệt băng, Lò Vi Sóng vệt lửa | Cắt đường kẻ đuổi theo |

Hồi chiêu 1.8–2 giây. Riêng Chảo và Lò Nướng Bánh đáp xuống 0.25 giây là bấm nhảy tiếp được.

### 3.9 Bot

- Bot "Đánh trả" quyết định một lần cho mỗi món mới: 50% là đi lấy, nếu món đó trong 60 m. Đã muốn thì gần như luôn lấy được. Đang đi lấy một
  món thì chỉ đổi ý vì món gần hơn, hoặc vì món cả sân (mục 11.6).
- Nhặt được rồi thì bot dùng skill đó hợp với kiểu của nó: áp sát để phun, giữ nút khi luồng còn trúng, lao thẳng khi có cú húc
  (`skills.md` mục 3.10).
- "Đứng yên" và "Chạy vòng" không đi nhặt, nhưng xe chạm vào thì vẫn được.
- Bot không thấy Bồn Cầu đang tàng hình: đang đuổi thì mất dấu, và không ngắm vào nó.
- Với bẫy rơi thì ngược lại, bot tìm đường vòng qua: mục 10.6.

### 3.10 Người chơi thấy gì

- **Trên món đồ:** nhãn có biểu tượng skill và phím bấm. Hồi Chiêu Liên Tục thì ghi "0.5s", món cả sân thì ghi "Cả sân". Món gần nhất nằm
  ngoài màn hình thì nhãn hiện ở mép trái hoặc phải.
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

Khi đấu với bot, cả vòng đấu lẫn luyện tập, sân nào cũng có:

- Phím `T` `Y` `U` `I` `O` `P` gọi ngay một món, rơi xuống chỗ xe mình: Nộ Cấp 1, Trap Khổng Lồ, Khiên Vàng, Siêu Tốc, Nộ Cấp 2, Hồi Chiêu
  Liên Tục. Phím `N` gọi Sét Đánh, phím `M` gọi Trói Chân Tất Cả.
- Phím `G` `H` `J` `K` thả ngay một cái bẫy cách 14 m về phía đang nhìn: Bom Hẹn Giờ, Kẹo Cao Su, Dây Thừng, Xích Sắt.
- Đổi xe (phím `1`–`0`) thì giữ vật phẩm đang có, để so mười xe cho nhanh.
- Menu có ô "Cho vật phẩm và bẫy rơi" để tắt hẳn tất cả.

### 3.12 Số của từng kit nằm ở đâu

- Mỗi kit trong `data/skills.json` có phần `strong` với bốn skill: `fan` (Nộ Cấp 2), `trap`, `defense`, `move`. Chúng là skill đầy đủ với tên,
  câu giải thích, khuôn và số riêng, không phải là phép nhân từ bản thường. Muốn một bản mạnh khác hẳn thì đổi luôn khuôn của nó.
- Nộ Cấp 1 nằm trong `data/items.json`: cách bay chung ở `kinds.giant`, từng món ở `things`.
- Xe chưa có kit thì mượn cả bốn skill mạnh của Bồn Cầu (`lender`). Giờ mười xe đều đã có, chỉ còn test dùng tới.

## 4. Công thức (Formulas)

### 4.1 Thứ tự trong nhịp

Vật phẩm chen vào giữa bước 3 và bước 4 của `skills.md` 4.1: hiệu ứng và thời gian cường hóa trừ một nhịp → **sét và cùm đã hẹn giờ thì giáng
xuống** → **vật phẩm rơi, nằm chờ, được nhặt** → phao, bẫy → skill → đạn. Vì vậy nhặt được là dùng được ngay trong nhịp đó, và đủ đúng 600
nhịp. Bẫy rơi chạy trong cùng bước đó: chạm vào nhịp nào thì nổ hoặc bị trói ngay nhịp đó.

### 4.2 Sức mạnh khi nộ

**Trúng hết:** ST lên một xe đứng yên cách 12 m trong mười giây, không ai chạy, không ai nấp:

|  | Bồn Cầu | Lavabo | Chảo | Thớt | Tủ Lạnh | Máy Giặt | Lò Vi Sóng | Lò Nướng | Nồi Cơm | Máy Xay |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Súng thường | 100 | 138 | 120 | 78 | 72 | 96 | 136 | 90 | 104 | 161 |
| Nộ Cấp 1 | 198 | 162 | 180 | 225 | 162 | 162 | 180 | 162 | 162 | 180 |
| Nộ Cấp 2 | 140 | 227 | 252 | 224 | 178 | 211 | 236 | 196 | 192 | 259 |

Bồn Cầu là ngoại lệ: ở 12 m chỉ hai trong sáu viên của Nộ Chùm trúng. Áp sát 6 m thì đủ sáu viên, 420 ST trong mười giây. Số 198 của Bồn
Cầu Khổng Lồ là khi cả chín lần ném đều trúng: từ bản 6.1 vòng xoáy hất xe đi sau mỗi lần trúng, nên muốn trúng tiếp phải ngắm lại.

**Trong tay bot** (đo lại cả bảng ở bản 6.1, Chảo và Lò Nướng Bánh ở bản 6.2): hai bot cùng loại đánh nhau trên Mặt Trăng, 60 trận mỗi ô,
không có vật phẩm rơi. Sau 8 giây một bên được vật phẩm. ST trong mười giây đó, so với khi không có gì. "Khiên" và "Siêu Tốc" ghi hai số:
gây thêm, và nhận ít đi.

| Xe | Không có gì | Nộ Cấp 1 | Nộ Cấp 2 | Trap | Khiên | Siêu Tốc |
| --- | --- | --- | --- | --- | --- | --- |
| Bồn Cầu | 31 | +19 | +21 | +9 | +4, đỡ 12 | +1, đỡ 4 |
| Lavabo | 20 | +11 | +13 | 0 | +2, đỡ 10 | +1, đỡ −1 |
| Chảo | 29 | +18 | +21 | +3 | +4, đỡ 13 | −5, đỡ 8 |
| Thớt | 42 | +36 | +49 | +21 | +4, đỡ 14 | +6, đỡ 5 |
| Tủ Lạnh | 21 | +21 | +21 | +2 | +1, đỡ 5 | 0, đỡ 0 |
| Máy Giặt | 33 | +33 | +25 | +7 | +3, đỡ 13 | +2, đỡ 0 |
| Lò Vi Sóng | 31 | +15 | +13 | +5 | 0, đỡ 14 | 0, đỡ 1 |
| Lò Nướng Bánh | 20 | +24 | +22 | +2 | +4, đỡ 8 | −1, đỡ 2 |
| Nồi Cơm Điện | 25 | +20 | +15 | +4 | +2, đỡ 8 | +1, đỡ −1 |
| Máy Xay | 29 | +17 | +11 | +9 | +1, đỡ 13 | +5, đỡ 2 |

- Hai cấp nộ làm xe đánh đau gấp 1.4 tới 2.2 lần. Nộ Chùm của Bồn Cầu thêm 21, nằm giữa chiêu cuối của chín xe kia (11–49).
- **Bản 6.1 đổi gì ở Bồn Cầu,** cùng cách đo, ngay trước và sau: Nộ Cấp 1 từ +22 xuống +19, Trap từ +6 lên +9, Khiên từ "+5, đỡ 14" thành
  "+4, đỡ 12", Siêu Tốc từ "0, đỡ 0" thành "+1, đỡ 4". Đánh tay đôi thì vòng xoáy và quả cầu nước gây ít ST hơn một chút: chúng hất đối thủ
  ra xa, và bot bắn phát kế tiếp hụt. Giá trị của chúng nằm ở trận đông và ở sân hở (`skills.md` 4.5).
- Bốn khiên kia gần như không đổi trong phép đo này: Lavabo +1 thành +2, Tủ Lạnh 0 thành +1, Nồi Cơm Điện +3 thành +2, và Máy Xay đỡ 15 thành
  đỡ 13 vì nó không còn cắt xe ở gần.
- Bẫy và di chuyển ít thấy trong số ST: chúng đáng giá ở chỗ giữ chân và thoát thân, mà bot không biết khai thác. Bẫy của Thớt thêm nhiều
  nhất, vì nó tự gây sát thương.
- Khiên của Máy Giặt (bản 6.3) từ "−1, đỡ 15" thành "+3, đỡ 13", trong khoảng sai số: hất đối thủ ra xa thì cả hai cùng bắn khó hơn.
- Chảo có Siêu Tốc thì gây ít hơn và cũng nhận ít hơn: nó bận nhảy, bot không vừa bay vừa ngắm tốt được. Nhảy cao hơn ở bản 6.2 thì đỡ được
  8 thay vì 5.
- Giáp nổ của Lò Nướng Bánh (bản 6.2) từ "+3, đỡ 10" thành "+4, đỡ 8", trong khoảng sai số: bot bị đẩy ra thì quay lại bắn tiếp. Cú đẩy
  đáng giá khi cần thoát thân và ở sân hở.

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
| Bồn Cầu, tính từ tâm vòng xoáy | 31.5 / 20.8 / 11.9 | 31.5 / 20.8 / 11.9 | 14.2 (đỗ cách 3 m) |
| Chảo Bốc Lửa | 9.8 / 6.3 / 3.1 | 4.4 / 3.1 / 2.6 | 3.6 |
| Lavabo | 9.7 / 6.2 / 3.1 | 6.3 / 5.1 / 3.7 | 4.6 |
| Bóng Quần Áo, Bánh Mì Bơ | 3.5 / 2.2 / 1.1 | 4.3 / 3.5 / 2.5 | 3.0 |
| Bắp Rang | 3.5 / 2.2 / 1.1 | 2.2 / 1.8 / 1.3 | 1.6 |
| Bom Trái Cây | 2.4 / 1.5 / 0.8 | 2.1 / 1.7 / 1.3 | 1.5 |
| Kem | 1.5 / 1.0 / 0.5 | 0.4 / 0.3 / 0.3 | 0.4 |
| Viên Cơm Dẻo | 0 | 0 | 0 |

Bồn Cầu Khổng Lồ không đẩy lúc vỡ nữa. Vòng xoáy của nó cuốn xe gần nửa vòng rồi mới hất, nên trúng dọc hay ngang thân thì xe cũng văng xa
như nhau. Trước bản 6.1 nó đẩy xe trúng thẳng đi 16.7 / 10.8 / 5.4 m.

## 5. Thông số chỉnh (Tuning knobs)

Mọi số chỉnh được ngay trong game bằng bảng chỉnh số. Vị trí bệ đáp ở `pads` trong `data/arenas.json`. Số của bẫy rơi ở mục 10.8, của ba
món mới ở mục 11.8.

### 5.1 Rơi và hiệu lực: `data/items.json`, phần `drops`, `boost`, `kinds.giant`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| `first` | Đợt đầu báo sau (s) | 2 | 1–30 | 1 |
| `every` | Mỗi đợt cách nhau (s) | 5 | 2–60 | 1 |
| `carsPerItem` | Mỗi đợt rơi 1 món cho mấy xe còn sống | 4 | 1–10 | 1 |
| `least` | Mỗi đợt rơi thêm cho đủ chừng này món trên sân. 0 thì bỏ luật này | 4 | 0–8 | 1 |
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
Nhóm `blast` là vụ nổ: `area` lan tới, `splash` ST, `push` đẩy, `lift` hất lên, `slip` trượt bánh. Nhóm `last` là vụ nổ lúc hết giờ của một
khiên đã dùng `blast` cho việc khác. Với khiên, `near` là tầm chạm tính từ mép xe, `fling` là tốc độ hất văng, `pull` và `reach` là hút từ
xa, `root` là giữ bánh. `vent` là số giây ít nhất giữa hai lần nổ vì trúng đòn, và `trip` là khoảng cách tới mép xe mà ai vào gần hơn thì
cũng làm nó nổ (lát bánh nằm ở đúng khoảng đó). `cloak` 1 là tàng hình.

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
| Bồn Cầu | Trap Khổng Lồ | `size` 3, `damage` 16, `root` 2.1, `reach` 5.5, `speed` 34, `range` 28, `cooldown` 3.6 |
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
| Bồn Cầu | Khiên Cầu Nước | `duration` 3, `mirror` 1, `near` 2.2, `fling` 20, `lift` 4, `slip` 0.8, `pull` 7, `reach` 6, `cooldown` 4.8 |
| Lavabo | Khiên Nước (Nộ) | `duration` 4, `angle` 180, `cut` 0.6, `cooldown` 4.8, `blast.area` 8, `blast.splash` 0, `blast.push` 18, `blast.lift` 3, `blast.slip` 0.8 |
| Chảo | Khiên Chảo (Nộ) | `duration` 4, `angle` 180, `mirror` 2, `cooldown` 4.8 |
| Thớt | Khiên Thớt Xoay (Nộ) | `duration` 4, `angle` 180, `near` 2, `grind` 10, `cooldown` 4.8 |
| Tủ Lạnh | Khiên Tủ Lạnh (Nộ) | `duration` 4, `radius` 3.5, `near` 2, `root` 1.2, `cooldown` 5, `blast.area` 6, `blast.splash` 8, `blast.push` 6, `blast.slow` 0.4, `blast.slowTime` 1.5 |
| Máy Giặt | Khiên Xoáy Nước (Nộ) | `duration` 4, `radius` 4, `aside` 40, `near` 2.5, `fling` 22, `lift` 4, `slip` 0.8, `pull` 8, `reach` 8, `cooldown` 4.8 |
| Lò Vi Sóng | Khiên Cửa Lò Vi Sóng (Nộ) | `duration` 4, `radius` 5, `gain` 0.5, `most` 25, `cooldown` 5, `blast.area` 7, `blast.splash` 6, `blast.push` 14, `blast.slip` 0.5 |
| Lò Nướng Bánh | Giáp Vỏ Bánh Mì (Nộ) | `duration` 4, `angle` 180, `mirror` 1, `trip` 1.2, `vent` 0.6, `cooldown` 4.8, `blast.area` 6, `blast.splash` 0, `blast.push` 16, `blast.lift` 2, `blast.slip` 0.5, `blast.slow` 0.4, `blast.slowTime` 1.5 |
| Nồi Cơm Điện | Khiên Hơi Nước (Nộ) | `duration` 4, `angle` 180, `vent` 0.8, `cooldown` 4.8, `blast.area` 6, `blast.splash` 4, `blast.push` 12, `blast.slip` 0.4, `last.area` 7, `last.splash` 0, `last.push` 18, `last.lift` 2, `last.slip` 0.6 |
| Máy Xay | Khiên Lưỡi Dao Xoay (Nộ) | `duration` 4, `radius` 4, `near` 2.8, `fling` 22, `lift` 4, `slip` 0.8, `pull` 8, `reach` 8, `cooldown` 4.8 |

**`move`: Siêu Tốc**

| Xe | Tên | Số |
| --- | --- | --- |
| Bồn Cầu | Xả Nước Tàng Hình | `speed` 2.07, `duration` 3, `cloak` 1, `cooldown` 1.8 |
| Lavabo | Động Cơ Phản Lực Nước (Nộ) | `height` 6.5, `speed` 1.4, `duration` 3, `cooldown` 2 |
| Chảo | Tăng Tốc Lò Xo (Nộ) | `height` 8, `distance` 40, `cooldown` 0.25 |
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
| `toilet` | 22 | 5 | 8 | 16 | 4 | 0.8 | | |
| `lavabo` | 18 | 6 | 10 | 10 | | 0.8 | | |
| `pan` | 20 | 5 | 10 | 8 | 3 | 0.3 | | |
| `choppingBoard` | 25 | 4 | 8 | 14 | 2 | 0.5 | | |
| `refrigerator` | 18 | 5.5 | 10 | 4 | | | 0.3 | 1.5 |
| `washingMachine` | 18 | 6 | 10 | 6 | | 1.2 | | |
| `microwave` | 20 | 6 | 14 | 6 | | 0.2 | | |
| `toaster` | 18 | 5 | 9 | 6 | | 1 | | |
| `riceCooker` | 18 | | | | | | 0.5 | 3 |
| `blender` | 20 | 6 | 12 | 5 | | 0.3 | | |

Của `toilet`, ba số `push`, `lift`, `slip` là cú hất lúc vòng xoáy tan. Nó còn nhóm `whirl`: `radius` 6 (hút xe có bánh cách tâm tới đó, m),
`life` 0.9 (đứng bao lâu rồi hất, giây), `pull` 12 (hút vào, m/s), `turns` 0.5 (cuốn quanh tâm, vòng mỗi giây). Xóa nhóm `whirl` thì món đồ
lại đẩy ngay lúc vỡ như chín món kia.

## 6. Trường hợp biên (Edge cases)

Của từng skill thì ở `skills.md` mục 6 (cả vòng xoáy, tàng hình và các khiên hất, hút, giữ của bản 6.1, lát bánh và cú nhảy của bản 6.2),
của bẫy rơi ở mục 10.10, của ba món mới ở mục 11.10. Của vật phẩm:

| Tình huống | Xử lý |
| --- | --- |
| Đang giữ chuột bắn thì nhặt được nộ | Phát nộ đầu tiên ra ngay |
| Nộ hết giờ khi món đồ còn đang bay | Món đồ vẫn bay và vẫn trúng |
| Nộ Cấp 2 hết giờ khi đang phun | Phun nốt lượt đó |
| Đang có cấp này mà nhặt cấp kia | Đổi ngay sang loại vừa nhặt, 10 giây đếm lại từ đầu |
| Món đồ khổng lồ trúng một xe đang bất tử | Xe đó không mất máu nhưng vẫn văng. Xe đứng gần vẫn dính |
| Vật phẩm hết giờ, hoặc người ném bị hạ, khi vòng xoáy đang đứng | Vòng xoáy vẫn đứng đủ 0.9 giây và vẫn hất. Hạ gục vẫn tính cho người ném |
| Món đồ khổng lồ trúng khiên thường của địch | Vỡ trên khiên. Xe sau khiên không sao, trừ khi khiên chỉ giảm sát thương |
| Phao trúng Khiên Vàng của Bồn Cầu, Chảo hay Lò Nướng | Quay về chỗ người bắn, và giờ bắt chính người đó |
| Người bắn đứng dí sát khiên phản đạn | Dính đạn của chính mình ngay |
| Hai người cùng bật khiên phản đạn, bắn qua lại | Đạn nảy qua nảy lại cho tới khi một khiên tắt. Với Lò Nướng Bánh thì lát bánh nổ còn đẩy hai xe ra xa nhau |
| Siêu Tốc hết giờ khi đang bay hay đang lao | Bay nốt, lao nốt cho đủ giờ |
| Nhặt Khiên Vàng khi khiên thường đang bật | Khiên cũ chạy nốt như cũ, hồi chiêu sau đó ngắn như bản mạnh. Lần bật kế tiếp mới là khiên mạnh |
| Mở bẫy thứ ba khi hai bẫy to còn trên sân | Cái cũ nhất mất. Bẫy sắp nổ mà bị thay kiểu này thì không nổ |
| Mọi bệ đều đang có đồ | Đợt đó không rơi thêm. Món cả sân thì mỗi giây thử lại một lần |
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

Bẫy rơi (bản 5.0):

- Nằm chung danh sách `items` với vật phẩm, nên gửi đi y như vậy: một lần lúc bắt đầu rơi, một lần lúc mất. Cái kế tiếp là gì và bao giờ rơi
  (`hazardTime`, `hazardBag`) không rời khỏi server.
- Có hai sự kiện mới: `boom` khi bom nổ và `snared` khi đồ trói chụp lấy một xe. Trói đi bằng hiệu ứng `root` đã có, `amount` ghi là món nào.
- Khác với việc nhặt, **máy mình đoán trước** khi chính xe mình chạm vào, và khi bom hết giờ: thấy ngay, không chờ server. Mất bao nhiêu máu
  thì vẫn chờ server nói.
- **Xe khác** chạm vào bom thì chờ server báo. Lúc đầu máy mình cũng đoán việc này, và cứ khoảng 22 lần xe khác chạm bom thì một lần nó cho nổ
  quả bom mà thật ra người kia đã kịp lái tránh. Một tiếng nổ như vậy không rút lại được. Chi tiết ở `network.md` mục 3.6 và 8.

Bản 6.1:

- Vòng xoáy của Bồn Cầu Khổng Lồ đi như một cái bẫy: một lần lúc mở, kèm một dấu cho biết nó là vòng xoáy. Nó hút và hất ra sao thì máy nào
  cũng tra được trong `data/`.
- Một hiệu ứng mới trên xe, `cloak`, và hai sự kiện mới, `tossed` và `held`. Xe tàng hình vẫn được gửi cho mọi máy: `skills.md` mục 7.

Bản 6.2 không thêm gì vào đường truyền: lát bánh nổ là sự kiện `blast` đã có, và còn bao lâu mới nổ được lát nữa thì đã nằm trong hiệu ứng
của khiên (`network.md` mục 3.5).

Ba món mới (bản 6.0):

- Vẫn nằm chung danh sách `items`. Món cả sân kế tiếp là gì và bao giờ rơi (`powerTime`, `powerBag`) không rời khỏi server.
- Hai hiệu ứng mới trên xe: `rapid` cho Hồi Chiêu Liên Tục, và `doom` cho cái sắp giáng xuống (`amount` ghi là món nào, `by` là ai nhặt). Một
  sự kiện mới, `struck`, cho mỗi xe một lần, lúc sét hay cùm tới nơi.
- Vì ai cũng nhận `doom` trước 0.8 giây nên sét và cùm hiện ra trên **mọi máy đúng cùng một nhịp với server**, kể cả ở ping 150 ms. Mất bao
  nhiêu máu thì chờ server nói, như với mọi đòn khác.

## 8. Phụ thuộc (Dependencies)

- `design/systems/skills.md`: 4 ô skill, mọi khuôn, hiệu ứng, sát thương, luật miễn khống chế.
- `design/systems/car-handling.md`: `impulse`, `launch`, `jump`, trượt bánh, bay.
- `design/game-brief.md`, mục "Item rơi từ quỹ đạo": bệ đáp, cột sáng, 1 món cho mỗi 4 xe.
- Asset: chưa cần. 10 món đồ và 5 vật phẩm dựng bằng khối đơn giản trong `src/render/things.ts`, 4 cái bẫy rơi trong
  `src/render/hazardShapes.ts`, ba món mới cùng tia sét và cùm trong `src/render/powerShapes.ts`. Mốc 5 có thể thay bằng GLB.

## 9. Tiêu chí nghiệm thu (Acceptance criteria)

Các bản có Nộ của chín xe được kiểm theo `skills.md` mục 9: S17–S19, S22, S24–S26, S28 và S29.

### Vitest (luật thuần)

- **I1. Rơi.** Báo ở giây 2, chạm đất ở giây 5, rồi mỗi 5 giây. Đợt đầu 4 món, sau đó 2, 5, 10 xe thì mỗi đợt 1, 2, 3 món, mỗi món một bệ.
  Nhặt hết thì đợt sau lại đủ 4; bẫy rơi và món cả sân đang nằm đó không làm đợt này rơi ít đi. Cứ 6 món đủ 6 loại; seed khác nhau thì thứ tự
  khác nhau.
- **I2. Nằm chờ.** Mất sau 20 giây. Tắt rơi đồ thì không có món nào. Mọi bệ của cả bốn sân còn trống ít nhất 3 m
  xung quanh.
- **I3. Nhặt.** Khi mép xe cách 1.5 m (±2 cm), không sớm hơn lúc chạm đất. Xe gần nhất được. Xe đã bị loại hay ở trên cầu thì không.
- **I4. Hiệu lực.** Hồi chiêu về 0, mạnh lên đúng 600 nhịp. Nhặt lại thì đếm lại từ đầu, nhặt cấp nộ kia thì đổi sang cấp đó. Bị hạ
  thì mất, đổi xe cho nhau thì đi theo xe.
- **I5. Mượn.** Xe chưa có skill (chỉ còn trong test) dùng được cả năm loại, hết giờ thì không còn gì.
- **I6. Mười món đồ.** Đủ mười, 1.2 giây một món, mỗi món đúng sát thương trong bảng. Trúng ở chỗ đạn thường bay lướt qua, cả theo chiều
  cao. Hết 45 m thì vỡ, và chỉ hại xe ở gần đó. Đang bất tử thì chỉ còn lực đẩy. Không bao giờ làm hại người ném. **Vòng xoáy của Bồn
  Cầu:** chỗ vỡ có một vòng xoáy đứng 54 nhịp, nhấc mọi xe trong 6 m lên, hút tới mép lõi và cuốn quanh tâm; hết giờ thì hất thẳng ra ngoài,
  xe nhẹ nhanh hơn xe nặng, không lấy thêm máu. Xe ở đúng tâm, hay lệch tâm một milimét, đều bị cuốn như nhau. Xe chạy vào sau và xe bay
  ngang bên trên cũng dính. Không ép ai vào tường. Không phải là bẫy: không thay mìn nào. Trên vực thì không có vòng xoáy, nước hất ngay.
- **I7. Phao to của Bồn Cầu.** Cỡ 3, tầm 5.5 m, 16 ST, trói 126 nhịp, chờ 216 nhịp. Lúc bay trúng được xe mà phao thường bay sượt qua.
- **I8. Khiên Cầu Nước của Bồn Cầu.** 180 nhịp bất tử. Đạn, món đồ và phao đang bay quay về chỗ kẻ bắn, kể cả khi kẻ bắn đã chạy sang chỗ
  khác. Xe địch có mép trong 2.2 m thì văng ra, xe nhẹ xa hơn xe nặng, không mất máu. Xe đỗ ở đâu trong 6 m quanh nó cũng bị hút vào rồi
  văng ra, xa hơn 6 m thì đứng yên. Lao tới hết ga cũng không chạm được vào. Xe ở tầng khác thì không sao. Chờ 288 nhịp.
- **I9. Xả Nước Tàng Hình của Bồn Cầu.** 37.3 m/s, hết 3 giây thì chờ 1.8 giây. Suốt 3 giây đó xe mang hiệu ứng tàng hình, cả khi nó chạy,
  bắn và dùng ba skill kia, và nó vẫn trúng đạn. Vật phẩm hết giờ giữa chừng thì vẫn chạy nốt.
- **I10. Bot.** Lấy khoảng một nửa số món ở gần và đã muốn thì lấy được, đang chạy hết ga thì biết giảm tốc. Bot chưa có skill biết bắn khi có
  nộ. Bot làm bia không đi nhặt. Bot không thấy xe đang tàng hình.
- **I16. Nộ Chùm của Bồn Cầu.** Sáu viên ra cùng một nhịp: một viên đúng chỗ ngắm, năm viên quanh nó, rộng 12°, cao bằng một phần ba. Giữ
  chuột thì mỗi giây một phát. Trúng 6 viên ở 6 m, 4 ở 11 m, 2 ở 20 m, 1 ở 44 m.
- **I18. Bẫy rơi lúc nào, ở đâu.** Báo ở giây 12, rồi mỗi 12 giây; 2 và 5 xe thì mỗi đợt 1 cái, 6 và 10 xe thì 2 cái. Cứ 5 cái thì đủ 2 quả
  bom và mỗi món trói một cái, seed khác nhau thì thứ tự khác nhau. Trên cả bốn sân, chỗ rơi cách một xe không quá 30 m, cách bệ, chỗ xuất
  phát, đầu cầu và mọi món đang nằm ít nhất 5 m, trống 2 m xung quanh và không có gì che bên trên. Không cái nào rơi xuống khe băng. Tắt rơi đồ thì không có cái nào. Vật phẩm
  vẫn rơi nhiều như khi chưa có bẫy.
- **I19. Bom hết giờ.** Nổ một lần, đúng 1 800 nhịp sau khi chạm đất. Xe có mép cách nó dưới 8 m mất 30 ST, xa hơn 1 cm thì không. Mọi xe
  trong vòng văng ra xa nó, xe nhẹ nhanh hơn xe nặng.
- **I20. Chạm vào bom.** Mép xe vào gần 0.8 m (±1 cm) thì nổ ngay, và mọi xe trong vòng đều dính. Xe ở cao hơn 1.5 m thì không kích nổ được.
- **I21. Trói.** Cả mười xe, từng món một: đứng yên đúng 3, 4, 5 giây, không mất máu, rồi chạy tiếp được. Lúc bị trói vẫn ngắm, bắn, ném bẫy,
  bật khiên được, nhưng không dùng được skill di chuyển. Trong 2.5 giây sau đó, hay khi đang bất tử hoặc bị khống chế kiểu khác, thì món tiếp
  theo chỉ đứt. Không ai chạm thì mất sau 30 giây, không gây tiếng động.
- **I22. Khiên với bom.** Bồn Cầu đang đóng nắp không mất máu. Khiên của Tủ Lạnh chịu 30 ST thay cho xe.
- **I23. Điểm.** Bom hạ một xe trong vòng 5 giây sau khi xe đó trúng đòn của ai thì người đó được tính. Không thì không ai được tính.
- **I24. Bot.** Lái vòng qua cái bẫy đã thấy (40 lần lái thẳng tới thì dính dưới 3 lần) và lao vào cái đã bỏ sót (trên 30 lần). Cứ bốn cái thì
  mỗi bot bỏ sót một. Ở những giây cuối của quả bom thì tránh ra xa. Không bao giờ đi nhặt bẫy.
- **I25. Mạng.** Chạm vào bẫy thì máy mình thấy ngay, máy khác thấy khi server báo, mỗi máy đúng một lần. Bom hết giờ thì mọi máy thấy nổ ở
  cùng một nhịp với server. Ai đó lao tới bom rồi phanh kịp thì không máy nào thấy nó nổ.
- **I26. Hình.** Vòng gạch đỏ và cột đỏ nhấp nháy báo trước đúng 3 giây. Đứng ngoài vòng gạch thì chắc chắn không dính. Bom lắc theo từng
  tiếng tích, phồng lên lúc cuối, vòng 8 m hiện suốt, và lửa lan đúng tới đó. Từng món trói nhìn thấy trên cả mười loại xe trong đúng thời
  gian trói, không món nào giống món nào, không đâm xuống đất hay trùm lên nóc.
- **I27. Tiếng.** Bom tích mỗi giây một tiếng, hai tiếng ở 10 giây cuối, năm tiếng ở 3 giây cuối, khớp với hình và số. Mỗi món trói một tiếng
  lúc chụp và một tiếng lúc đứt. Chỉnh giờ nhỏ từ server không làm tiếng nào kêu hai lần.
- **I31. Món cả sân rơi lúc nào.** Báo ở giây 10, 30, 50, 70, mỗi lần một món dù 2 hay 19 xe. Cứ hai món thì có đủ cả hai, seed khác nhau thì
  thứ tự khác nhau. Bệ nào cũng đầy thì chờ tới khi có bệ trống, và món kế tiếp tới sau đó 20 giây. Tắt rơi đồ thì không có món nào.
- **I32. Hồi Chiêu Liên Tục.** Cả bốn skill sẵn sàng ngay, rồi mỗi lần dùng xong chờ 30 nhịp, đủ 600 nhịp. Trên cả mười xe, có vật phẩm khác
  hay không, không skill nào phải chờ lâu hơn khi không có nó. Có 5 bẫy cùng lúc, và chúng nằm lại khi nó hết. Nhặt lại thì đếm lại, bị hạ thì
  mất. Không làm ai khác nhanh lên, không che chở gì cho xe.
- **I33. Sét Đánh.** Mọi xe khác dính cùng một nhịp, 48 nhịp sau khi nhặt, đúng một lần, mỗi xe 20 ST. Xe trên mặt đất còn 40% tốc độ, xe đang
  ở trên không giữ nguyên. Nắp đóng thì không sao, khiên và giáp chịu thay thì xe không bị khựng. Ai bị nó hạ thì tính cho người nhặt. Xe đang
  chờ hồi sinh lúc nhặt thì không dính, kể cả khi sống lại kịp. Hai người nhặt gần như cùng lúc thì ai cũng dính cái của người kia.
- **I34. Trói Chân Tất Cả.** Mọi xe khác đứng yên đúng 240 nhịp, không mất máu, rồi chạy tiếp được và miễn khống chế 2.5 giây. Trong lúc đó
  vẫn ngắm, bắn, ném bẫy, bật khiên được. Xe đang bay, đang bất tử hay đang miễn khống chế thì không bị trói.
- **I35. Bot.** 7 trong 10 bot đi giành món cả sân từ 90 m trở lại, 5 trong 10 với món khác từ 60 m. Đang đi lấy một món thì chỉ đổi sang món
  gần hơn hoặc món cả sân. Cứ ba bot thì một bot bật khiên ngay trước khi sét tới. Có Hồi Chiêu Liên Tục thì chúng ném bẫy, bật khiên, dùng
  skill di chuyển nhiều hơn.
- **I36. Mạng.** Với ping 150 ms, sét và cùm tới trên mọi máy cùng nhịp với server, mỗi xe một lần. Đóng nắp vào phút chót thì máy mình thấy
  đỡ được ngay. Dùng Hồi Chiêu Liên Tục thì skill ra đúng nhịp như trên server.
- **I37. Hình.** Món cả sân to hơn món thường, không có gì màu đỏ quanh nó để bị nhầm là bẫy. Sét từ 45 m trên cao đánh xuống đúng chỗ xe
  đứng, ba nhát trong nửa giây; bật giảm chuyển động thì một nhát, không nhấp nháy. Mây dông và bốn quả tạ đi theo xe tới lúc giáng xuống.
  Trên cả mười xe, mỗi bánh một cùm trong suốt thời gian bị trói, quả tạ nằm cạnh xe chứ không dưới gầm.
- **I38. Tiếng.** Sét đánh bao nhiêu xe cũng chỉ một tiếng sấm, ở xe mình hoặc xe gần nhất. Trước đó có tiếng rền to dần. Cùm một tiếng rơi,
  một tiếng khóa, mỗi xe một tiếng lúc mở. Đồng hồ kêu ở 3 giây cuối, chỉ người đang giữ nghe thấy.
- **I39. Đọc được (phần chữ).** Hiệu ứng "Sét sắp đánh" và "Sắp bị trói" hiện là xấu, "Hồi chiêu liên tục" là tốt. Câu giải thích lấy số từ
  `data/items.json`.

### Playwright (game thật trong trình duyệt)

- **I11.** Món đồ rơi xuống bệ, nhãn ghi đúng phím, nhìn đi chỗ khác thì có nhãn ở đúng phía. Lái xe chạm vào thì ô skill sáng lên.
- **I12.** Bằng chuột và phím thật: nhặt ớt, ném bồn cầu trúng bot, bot mất 22 máu, bị vòng xoáy nhấc lên ở mép lõi rồi hất đi hơn 8 m mà
  không mất thêm máu, bảng hạ gục ghi tên món đồ. Món đồ trên màn hình đúng màu và rộng hơn 2 m.
- **I13.** Vật phẩm của địch đọc được trên đầu nó. Đổi xe thì giữ vật phẩm, và ô skill hiện đúng skill của xe mới.
- **I17.** Nhặt Nộ Cấp 2 thì ô súng thành màu cam, tâm ngắm có hai vòng cung mở đúng bằng chùm đạn (±15%), cả khi ngắm gần lẫn ngắm xa. Với
  Bồn Cầu, một lần bấm là sáu viên; đứng cách 6 m thì bot mất 30 máu. Hết 10 giây thì mọi thứ trở lại như cũ.
- **I28. Đọc được bẫy rơi.** Trên bom chạy số giây còn lại, nhấp nháy ở 3 giây cuối. Bẫy ngoài màn hình thì không có nhãn chỉ hướng. Bị trói
  thì hiện tên món, số giây và những gì vẫn làm được. Bom nổ thì hiện "BÙM!", bị nó hạ thì bảng hạ gục ghi "Bạn trúng bom".
- **I29. Bằng phím và chuột thật.** `G` `H` `J` `K` thả đúng từng món trước mặt xe, lái vào thì nổ hoặc bị trói, không shader nào bị biên dịch
  muộn. Vòng đỏ quanh bom nằm đúng ở 8 m. Menu tả đủ bốn món, và ô tắt rơi đồ tắt cả bẫy.
- **I39. Đọc được ba món mới.** Có Hồi Chiêu Liên Tục thì cạnh các ô skill hiện đồng hồ đếm 10 giây và chữ "hồi 0.5s", không ô nào còn chờ.
  Bot nhặt món cả sân thì đọc được là ai, món gì, cái gì sắp tới; bật khiên kịp thì không mất máu. Bị sét hạ thì ghi "BOT 1 gọi sét đánh hạ
  bạn". Bị trói thì hiện giây và những gì vẫn làm được. Món cả sân có nhãn từ 70 m, và nhãn ở mép màn hình chỉ nó trước món gần hơn.
- **I40. Bằng phím thật.** `P` `N` `M` thả đúng từng món, lái vào thì đúng việc xảy ra, không shader nào bị biên dịch muộn. Trên đầu hai xe bị
  sét, phần ảnh vốn không có gì sáng thành sáng trắng đúng lúc đó rồi lại tắt. Menu tả đủ ba món, và ô tắt rơi đồ tắt cả chúng.

### Trên máy thật và với người thật

- **I14. Hiệu năng.** 10 xe đánh nhau, đồ rơi 2 giây một đợt mỗi đợt tới 8 món: vẫn trong ngân sách của brief.
- **I15. Người chơi thử:** sau 5 phút, không ai chỉ, nói được năm loại vật phẩm làm gì; và chấm từ 4/5 cho câu "nhặt được ớt thì vui".
- **I30. Người chơi thử với bẫy rơi:** lần đầu gặp, không ai chỉ, biết quả bom sắp nổ và biết phải tránh; và chấm từ 4/5 cho câu "có bẫy rơi
  thì trận đấu vui hơn".
- **I41. Người chơi thử với bản 6.0:** không ai còn nói phải chờ đồ rơi; bị sét đánh lần đầu thì biết là do ai và lần sau biết bật khiên; và
  chấm từ 4/5 cho câu "thấy cột sáng to thì tôi muốn tới trước".

### Kết quả (2026-12-30)

| Tiêu chí | Kết quả |
| --- | --- |
| I1–I10, I16, I18–I27, I31–I38, phần chữ của I39 | Đạt trong Vitest. I6–I9 là luật mới của bản 6.1 |
| I11–I13, I17, I28, I29, I39, I40 | Đạt trong Playwright |
| I14 | Đo ngày 2026-12-28, chưa có bẫy rơi (có bẫy thì xem mục 10.9, với bản 6.0 thì mục 11.9). Máy dev (RTX 4060 Ti, i7-13700F, 1080p), 10 xe đủ mười kit trên Mặt Trăng, đồ rơi 2 giây một đợt: mọi khung hình dưới 17 ms, kể cả khi giả lập CPU chậm 4 lần. Có một khung hình 305 nghìn tam giác, hơn ngân sách 5 nghìn (`effects.md` mục 4.3). Không shader nào bị biên dịch muộn. **Chưa kiểm** trên card tích hợp |
| I15, I30, I41 | **Chưa kiểm.** Cần người chơi thử |

## 10. Bẫy rơi (Falling traps)

Thêm ngày 2026-12-29 theo lời bạn. Vật phẩm là thứ để tranh, bẫy rơi là thứ để tránh, hoặc để dồn người khác vào. Luật ở `src/game/items.ts`,
số ở phần `hazards` trong `data/items.json`.

### 10.1 Bốn món

| Món | Hình | Có xe chạm vào | Không ai chạm |
| --- | --- | --- | --- |
| **Bom Hẹn Giờ** | Quả bom sắt mặt cau có, nghiến răng, ngòi đang cháy | Nổ ngay | Nổ sau 30 giây |
| **Kẹo Cao Su** | Bã kẹo hồng đang thổi bong bóng, còn dính giấy bạc | Dính bốn bánh xuống đất 3 giây | Tự mất sau 30 giây |
| **Dây Thừng** | Cuộn dây ngóc đầu lên như con rắn | Quấn quanh xe rồi thắt nơ, 4 giây | Tự mất sau 30 giây |
| **Xích Sắt** | Đống xích với một ổ khóa nhảy lách cách | Khóa cả xe lại, 5 giây | Tự mất sau 30 giây |

### 10.2 Rơi

- Đợt đầu báo ở giây 12 và chạm đất ở giây 15, sau đó mỗi 12 giây một đợt. Mỗi đợt có **1 bẫy cho mỗi 5 xe còn sống**, làm tròn lên: tới 5 xe
  thì 1 cái, 6–10 xe thì 2 cái.
- Bốc từ một túi năm cái: hai quả bom và mỗi món trói một cái, thứ tự ngẫu nhiên. Hết túi thì trộn túi mới.
- Chỗ rơi: chọn ngẫu nhiên một xe còn sống, rồi một chỗ cách xe đó 8–30 m. Chỗ đó phải nằm trong vòm, trống 2 m xung quanh, không có gì che
  bên trên, và cách ít nhất 5 m mọi bệ đáp, chỗ xuất phát, đầu cầu, cùng mọi món đang nằm trên sân. Không rơi xuống khe băng: nằm dưới đó thì
  nó chặn đường lên.
- Báo trước 3 giây như vật phẩm, nhưng màu đỏ (mục 10.7).

### 10.3 Bom Hẹn Giờ

- Mép xe vào gần 0.8 m thì chạm: bom nổ ngay, còn bao nhiêu giây cũng vậy. Vật phẩm thì 1.5 m đã nhặt được, vì thứ tốt nên dễ lấy, thứ xấu nên
  dễ tránh.
- Nổ thì mọi xe có mép cách nó dưới 8 m mất 30 ST, kể cả xe vừa chạm vào. Tường và gầm cầu không che được, cao hơn hay thấp hơn tới 8 m cũng
  dính.
- Mọi xe đó văng ra xa quả bom và trượt bánh 0.6 giây. Xe nhẹ văng xa hơn. Trên sân hở như Sao Mộc thì có thể văng xuống vực.

| Xe đỗ cách bom 5 m | Nhẹ (Lavabo) | Trung (Bồn Cầu) | Nặng (Tủ Lạnh) |
| --- | --- | --- | --- |
| Văng dọc theo thân xe | 26.4 m | 17.0 m | 8.6 m |
| Văng ngang thân xe | 11.2 m | 9.6 m | 6.4 m |
| Nảy lên khỏi mặt đất | 0.9 m | 0.6 m | 0.3 m |

### 10.4 Ba món trói

- Chạm vào (cũng 0.8 m) thì xe khựng lại trong 0.2 giây rồi đứng yên 3, 4 hoặc 5 giây. Không mất máu.
- Vẫn ngắm, bắn, ném bẫy và bật khiên được. Không chạy được và không dùng được skill di chuyển.
- Hết giờ thì nó đứt, và xe miễn khống chế 2.5 giây như sau mọi kiểu khống chế khác (`skills.md` mục 3.3).
- Xe đang miễn khống chế, đang bất tử hay đang bị khống chế kiểu khác mà chạm vào thì món đó đứt ngay, xe không sao.

### 10.5 Khiên và điểm

- Khiên đỡ hay giảm ST của bom như với mọi vụ nổ khác (`skills.md` mục 3.7). Đang bất tử thì không mất máu. Cả hai vẫn bị hất văng.
- Bẫy rơi không của ai, nên tự nó không cho ai điểm. Nhưng nếu nạn nhân vừa trúng đòn của bạn trong 5 giây trước đó thì bạn được tính, như khi
  đẩy địch xuống vực. Người đó thấy dòng "… dồn bạn vào bom".

### 10.6 Bot

- Bot thấy ba trong bốn cái bẫy và lái vòng qua, cái thứ tư thì bỏ sót. Mỗi cái bẫy có một bot trong bốn không thấy nó.
- Khi bom chỉ còn 3.5 giây thì bot bỏ việc đang làm mà chạy ra khỏi vòng nổ.
- Bot không đi nhặt bẫy, và cũng không biết dồn người khác vào bẫy.

### 10.7 Người chơi thấy và nghe gì

Tả đầy đủ ở `effects.md` mục 3.17 và 3.7. Ngắn gọn:

- **Phân biệt với vật phẩm:** vật phẩm bay lơ lửng trong cột sáng, bẫy đứng dưới đất trong vòng gạch đỏ, không có cột sáng. Nhãn của bẫy nền
  đen, có dấu "!"; của bom là số giây còn lại. Không có nhãn chỉ hướng tới bẫy ở mép màn hình.
- **Bom:** vòng đỏ 8 m cho thấy nổ tới đâu, vòng thứ hai bò dần ra tới đó là hết giờ. Bom lắc và tích mỗi giây một lần, nhanh dần ở 10 và 3
  giây cuối.
- **Bị trói:** nhìn xe là biết bị món nào trói. Giữa màn hình hiện tên món, dưới đó là "Bị trói 4 giây. Vẫn bắn, đặt bẫy và bật khiên được".

### 10.8 Thông số chỉnh: `data/items.json`, phần `hazards`

Báo trước mấy giây thì dùng chung `warning` với vật phẩm (mục 5.1).

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| `first` | Đợt đầu báo sau (s) | 12 | 1–60 | 1 |
| `every` | Mỗi đợt cách nhau (s) | 12 | 2–60 | 1 |
| `carsPerItem` | Mỗi đợt rơi 1 bẫy cho mấy xe còn sống | 5 | 1–10 | 1 |
| `reach` | Mép xe cách bẫy chừng này thì dính (m) | 0.8 | 0.2–3 | 0.1 |
| **Từng món, ở `kinds`** | | | | |
| `share` | Số cái trong mỗi túi. 0 thì món đó không rơi nữa | bom 2, món khác 1 | 0–5 | 1 |
| `life` | Chạm đất bao lâu thì nổ hoặc tự mất (s) | 30 | 3–120 | 1 |
| `root` | Trói bao lâu (s): Kẹo Cao Su, Dây Thừng, Xích Sắt | 3, 4, 5 | 0.5–10 | 0.5 |
| **Vụ nổ của bom, ở `kinds.bomb.blast`** | | | | |
| `area` | Nổ tới mép xe cách (m) | 8 | 1–20 | 0.5 |
| `splash` | ST | 30 | 0–100 | 1 |
| `push` | Đẩy văng (m/s, xe hạng trung) | 13 | 0–40 | 1 |
| `lift` | Hất lên (m/s, xe hạng trung) | 5 | 0–15 | 0.5 |
| `slip` | Trượt bánh (s) | 0.6 | 0–5 | 0.1 |

### 10.9 Đo được gì

Bot đánh nhau 24 phút trên mỗi sân (sáu trận 4 phút). Số tính trong một phút, trừ các dòng ghi khác. Sao Mộc đo sau khi sân bỏ lan can cầu và
rào ở mép sàn (`arenas.md` v2.1):

| | Mặt Trăng, 10 xe | Sao Mộc, 10 xe | Mặt Trăng, 4 xe | Sao Mộc, 4 xe |
| --- | --- | --- | --- | --- |
| Bẫy rơi xuống | 9.5 | 9.5 | 4.8 | 4.8 |
| Bom nổ vì bị chạm | 1.71 | 2.17 | 0.63 | 0.71 |
| Bom nổ vì hết giờ | 1.83 | 1.42 | 1.08 | 1.04 |
| Số xe dính mỗi quả bom | 0.69 | 0.86 | 0.46 | 0.55 |
| Lượt xe bị trói | 2.17 | 3.08 | 0.79 | 0.79 |
| Phần thời gian một xe bị bẫy rơi trói | 1.4% | 2.1% | 1.3% | 1.4% |
| Phần ST do bom gây ra | 3.2% | 3.3% | 3.3% | 3.0% |
| Số lần hạ gục do bom, trên tổng số | 0.54 / 20.9 | 0.79 / 25.8 | 0.25 / 6.5 | 0.17 / 8.8 |

- **Bẫy làm trận đấu nhộn hơn chứ không quyết định trận đấu.** Tổng số lần hạ gục gần như không đổi: không có bẫy là 20.9 trên Mặt Trăng và
  26.0 trên Sao Mộc. Vật phẩm vẫn được nhặt nhiều như trước.
- **Bom không làm xe rơi khỏi Sao Mộc nhiều hơn** một cách đáng kể: 4.15 lần mỗi phút, không có bẫy thì 3.98 (mười bot, 216 phút). Khoảng 0.33
  lần trong số đó xảy ra trong vòng 4 giây sau khi dính bom.
- **Với 20 xe** (19 bot trong menu) thì mỗi đợt có 4 bẫy. Nhiều nhất 14 cái cùng nằm trên sân. Hình nào cũng đủ bản sao.
- **Muốn dữ dội hơn** thì chỉnh `every` và `carsPerItem` trước: chúng đổi số bẫy trên sân mà không đổi những gì người chơi đã học về từng món.
- **Hiệu năng:** trên máy dev, 1080p, 99.86% khung hình dưới 17 ms, có bẫy hay không cũng vậy. Bẫy thêm 6–10 nghìn tam giác vào mỗi khung
  hình. Vì vậy hai trong sáu trận đo có 0.4% và 1.3% số khung hình vượt ngân sách 300 nghìn, nhiều nhất 305 nghìn (`effects.md` mục 4.3).

### 10.10 Trường hợp biên

| Tình huống | Xử lý |
| --- | --- |
| Bẫy rơi trúng ngay một xe | Dính lúc nó chạm đất |
| Hai xe cùng chạm một nhịp | Xe gần hơn bị trói. Với bom thì cả hai đều dính |
| Bay hay nhảy qua bẫy, chạy trên cầu ngay phía trên | Không chạm, nếu cao hơn 1.5 m. Nhưng bom hết giờ đúng lúc đó thì vẫn dính, vì nó nổ cao tới 8 m |
| Bị xe khác húc hay bị đòn hất vào bẫy | Tính như tự lái vào |
| Đang bị trói thì bom nổ bên cạnh | Vẫn mất máu và vẫn văng, nhưng chỉ xa bằng khoảng 40%, rồi bị trói tiếp cho đủ giờ |
| Đạn, món đồ khổng lồ, phao, bẫy của người chơi trúng bẫy rơi | Không có gì xảy ra |
| Hai quả bom nằm gần nhau | Quả này nổ không làm quả kia nổ. Nhưng nó có thể hất một xe vào quả kia |
| Chủ nhân của cú đánh gần nhất cũng đã bị hạ | Vẫn được tính, như mọi lần hạ gục khác |
| Không tìm được chỗ trống sau 500 lần thử | Đợt đó bớt một cái |
| Mọi `share` đều là 0 | Không cái nào rơi |
| Thả bẫy bằng phím khi trước mặt là tường hoặc vực | Rơi trước tường. Dưới đó không có sàn thì không có gì rơi |

### 10.11 Thêm một món bẫy mới

1. **Số:** một mục trong `hazards.kinds` của `data/items.json`, và tên của nó trong `HAZARDS` (`src/game/tuning.ts`). Món nào chỉ trói hoặc
   chỉ nổ thì phần luật tới đây là xong. Việc khác thì thêm một nhánh trong `spring()` ở `src/game/items.ts`.
2. **Hình:** dựng món đồ trong `src/render/hazardShapes.ts` và thêm vào `PICKUPS` (`src/render/things.ts`). Cách nó nhúc nhích ở `LIES`, mảnh
   văng ra ở `SCRAPS` (`src/render/itemLooks.ts`), nó trông thế nào trên xe bị trói ở `HELD` (`src/render/harmLooks.ts`). Màu ở `KIND_COLORS`,
   biểu tượng ở `HAZARD_ICONS`.
3. **Tiếng:** `TIES` trong `src/audio/skillSounds.ts` và `src/audio/sounds.ts`.
4. **Phím thử:** `ITEM_KEYS` trong `src/main.ts` và `HAZARD_KEYS` trong `src/ui/menu.ts`.
5. **Mạng:** nếu có sự kiện hoặc hiệu ứng mới thì theo các bước ở `network.md` mục 9.
6. **Test:** `fallingTraps.test.ts` và `trapItems.test.ts` chạy qua mọi món trong danh sách; viết thêm phần chỉ món đó có.

## 11. Hồi Chiêu Liên Tục, Sét Đánh, Trói Chân Tất Cả (Powers)

Thêm ngày 2026-12-29 theo lời bạn. Cả ba nằm trên bệ và được nhặt như mọi vật phẩm (mục 3.1, 3.2), nhưng không thuộc về ô skill nào. Hai món
sau là **món cả sân**: ai nhặt được thì mọi xe khác lãnh. Luật ở `src/game/powers.ts`, số ở phần `powers` trong `data/items.json`.

### 11.1 Ba món

| Món | Hình | Màu | Xe nào nhặt được thì |
| --- | --- | --- | --- |
| **Hồi Chiêu Liên Tục** | Đồng hồ báo thức đang rung | Xanh ngọc | Mọi skill của xe đó hồi trong 0.5 giây, kéo dài 10 giây |
| **Sét Đánh** | Đám mây dông, sét nhảy ra từ trong mây | Xanh dương | 0.8 giây sau, sét đánh mọi xe khác: 20 ST, và xe đang chạy chỉ còn 40% tốc độ |
| **Trói Chân Tất Cả** | Quả tạ sắt có xích và cùm | Vàng chanh | 0.8 giây sau, bốn quả tạ khóa bốn bánh của mọi xe khác trong 4 giây |

### 11.2 Hồi Chiêu Liên Tục

- Nhặt xong thì cả bốn skill sẵn sàng ngay. Từ đó tới hết 10 giây, dùng xong skill nào thì chỉ 0.5 giây sau là dùng lại được.
- 0.5 giây tính như hồi chiêu thường (`skills.md` mục 3.2): khiên và skill di chuyển thì tính từ lúc hết tác dụng.
- Skill nào vốn hồi nhanh hơn thì giữ nguyên. Vì vậy súng của Lavabo, Lò Vi Sóng và Máy Xay không bắn nhanh thêm.
- Đi cùng vật phẩm khác được: skill đang có nộ thì bản có nộ cũng hồi trong 0.5 giây.
- Được để 5 bẫy cùng lúc thay vì 2. Hết 10 giây thì cả 5 vẫn nằm đó, cho tới khi ném thêm một cái: lúc ấy chỉ giữ lại 2 cái mới nhất.
- Nhặt lần nữa thì đếm lại 10 giây, không cộng dồn. Bị hạ thì mất.

### 11.3 Sét Đánh

- Nhặt xong 0.8 giây thì sét đánh **mọi xe khác cùng một lúc**. Xe ở đâu trên sân cũng dính, dưới gầm cầu cũng vậy.
- Mỗi xe mất 20 ST. Xe đang chạy trên mặt đất chỉ còn 40% tốc độ. Xe đang ở trên không thì giữ nguyên tốc độ: mất đà giữa hai sàn của Sao Mộc
  là rơi xuống vực.
- Khiên có tác dụng như với mọi đòn khác (`skills.md` mục 3.7). Bất tử, như lúc nắp Bồn Cầu đóng, thì không sao cả. Khiên giảm ST thì giảm.
  Khiên đỡ hộ mà đỡ được hết thì xe cũng không bị khựng.
- Sét hạ được ai thì tính cho người nhặt. Người bị hạ đọc thấy "BOT 1 gọi sét đánh hạ bạn".

### 11.4 Trói Chân Tất Cả

- Nhặt xong 0.8 giây thì bốn quả tạ rơi xuống cạnh mỗi xe khác và khóa bánh lại 4 giây. Không mất máu.
- Trong lúc đó vẫn ngắm, bắn, ném bẫy và bật khiên được. Không chạy được và không dùng được skill di chuyển.
- Hết giờ thì cùm bật ra, và xe miễn khống chế 2.5 giây như sau mọi kiểu khống chế khác (`skills.md` mục 3.3).
- Xe đang bất tử, đang miễn khống chế, đang bay hay đang bị khống chế kiểu khác thì cùm vỡ ngay, xe không sao.

### 11.5 Rơi lúc nào

- Hồi Chiêu Liên Tục nằm chung túi với năm món ở mục 1: cứ sáu món thì có một.
- Món cả sân có giờ riêng: món đầu báo ở giây 10 và chạm đất ở giây 13, sau đó mỗi 20 giây một món. **Mỗi lần chỉ một món**, dù trên sân có 2
  hay 20 xe. Cứ hai món thì có đủ cả hai, thứ tự ngẫu nhiên.
- Nó rơi xuống một bệ trống bất kỳ, và cũng tự mất sau 20 giây nếu không ai nhặt. Bệ nào cũng đang có đồ thì mỗi giây thử lại một lần.

### 11.6 Bot

- Thấy món cả sân thì 7 trong 10 bot bỏ món đang định lấy mà chạy đi giành, nếu nó trong 90 m. Với món khác là 5 trong 10, trong 60 m.
- Cứ ba bot thì một bot kịp bật khiên ngay trước khi sét đánh.
- Có Hồi Chiêu Liên Tục thì bot dùng liên tục cả bốn skill: bị bắn là bật khiên và dùng skill di chuyển, không đợi tới lúc yếu máu như mọi
  khi.

### 11.7 Người chơi thấy và nghe gì

Tả đầy đủ ở `effects.md` mục 3.18 và 3.7. Ngắn gọn:

- **Món cả sân nằm trên sân:** to gần gấp rưỡi món thường, trong một cột sáng rộng thấy từ khắp sân, có vòng tròn lan ra trên đất và một tiếng
  báo riêng. Nhãn "Cả sân" thấy từ 90 m; ngoài màn hình thì nhãn ở mép chỉ hướng tới nó trước.
- **Có người nhặt:** bảng tin ghi ai nhặt món gì, giữa màn hình hiện "BOT 1 gọi sét!" hoặc "BOT 1 trói cả sân!". Trong 0.8 giây đó, trên đầu
  mỗi xe khác mây dông kéo tới, hoặc bốn quả tạ rơi xuống, và một vòng tròn khép dần quanh xe.
- **Sét:** đánh từ 45 m trên cao xuống xe ba nhát trong chưa tới nửa giây, với chữ "ĐOÀNG!". Sau đó điện còn chạy trên thân xe hơn một giây.
- **Cùm:** mỗi bánh một quả tạ, giật lách cách suốt 4 giây rồi văng ra.
- **Hồi Chiêu Liên Tục:** vòng số của đồng hồ và hai kim chạy đuổi nhau quanh xe, nên người khác nhìn là biết. Cạnh các ô skill hiện đồng hồ
  đếm 10 giây và chữ "hồi 0.5s". 3 giây cuối thì kêu tích tắc.

### 11.8 Thông số chỉnh: `data/items.json`, phần `powers`

Báo trước mấy giây và nằm trên sân bao lâu thì dùng chung `warning` và `life` với vật phẩm khác (mục 5.1).

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| `first` | Món cả sân đầu tiên báo sau (s) | 10 | 1–60 | 1 |
| `every` | Mỗi món cả sân cách nhau (s) | 20 | 2–120 | 1 |
| `delay` | Nhặt xong bao lâu thì giáng xuống (s) | 0.8 | 0–3 | 0.1 |
| **Từng món, ở `kinds`** | | | | |
| `share` | Số cái trong mỗi túi. 0 thì món đó không rơi nữa | 1 | 0–5 | 1 |
| `rapid.duration` | Hồi Chiêu Liên Tục kéo dài (s) | 10 | 2–60 | 1 |
| `rapid.cooldown` | Mỗi skill hồi trong (s) | 0.5 | 0.1–5 | 0.1 |
| `rapid.traps` | Được để mấy bẫy cùng lúc | 5 | 1–8 | 1 |
| `thunder.damage` | ST của sét | 20 | 0–100 | 1 |
| `thunder.keep` | Xe bị sét còn lại mấy phần tốc độ | 0.4 | 0–1 | 0.1 |
| `shackle.root` | Trói bao lâu (s) | 4 | 0.5–10 | 0.5 |

### 11.9 Đo được gì

**Rơi dày hơn thì ra sao.** Bot đánh nhau 12 phút mỗi cột (bốn trận 3 phút), trước và sau bản 6.0. Số lần rơi, nhặt và hạ gục tính trong một
phút:

| Trước → sau | Mặt Trăng, 2 xe | Sao Mộc, 2 xe | Mặt Trăng, 4 xe | Mặt Trăng, 10 xe | Sao Mộc, 10 xe |
| --- | --- | --- | --- | --- | --- |
| Vật phẩm cho skill rơi xuống | 5.0 → 12.8 | 5.0 → 12.4 | 5.0 → 15.2 | 13.7 → 28.1 | 12.8 → 25.3 |
| Mỗi xe nhặt được, kể cả món cả sân | 1.8 → 4.6 | 1.1 → 3.5 | 1.0 → 3.7 | 1.3 → 3.2 | 1.1 → 2.5 |
| Phần thời gian trên sân không có món nào | 41% → 4% | 22% → 4% | 56% → 7% | 51% → 12% | 36% → 4% |
| Món gần nhất cách xe | 42 → 30 m | 43 → 33 m | 37 → 33 m | 40 → 35 m | 44 → 35 m |
| Phần thời gian một xe đang có đồ | 26% → 48% | 17% → 40% | 16% → 42% | 18% → 37% | 16% → 29% |
| Số lần hạ gục | 1.8 → 1.6 | 2.7 → 2.3 | 6.2 → 5.4 | 20.1 → 22.8 | 25.3 → 28.0 |

- **Món đầu tiên chạm đất ở giây 5**, trước đây là giây 9.
- **Không dày hơn nữa**, vì ở trận hai xe thì mỗi xe đã có đồ gần nửa thời gian. Muốn thưa đi: `every` 8 với `least` 3 cho 8.9 món mỗi phút và
  36% thời gian có đồ (hai xe, Mặt Trăng).
- **Món cả sân không quyết định trận đấu.** Mỗi phút có 0.75–1.6 lần sét và 0.9–1.4 lần trói. Sét gây 5–9% tổng ST. Với mười xe thì nó hạ 2.4
  trong 22.8 lần hạ gục trên Mặt Trăng, và 1.7 trong 28 lần trên Sao Mộc. Một xe bị cùm 3–6% thời gian.
- **Hồi Chiêu Liên Tục mạnh ngang hai món nộ, nhưng theo cách khác.** Hai bot cùng loại xe đấu tay đôi, một bên nhặt được, tính trong 10 giây
  đó (trung bình mười xe, 60 trận mỗi xe):

| Nhặt được | Gây ST | Chịu ST |
| --- | --- | --- |
| Không có gì | 28 | 28 |
| Hồi Chiêu Liên Tục | 41 | 15 |
| Nộ Cấp 1 | 50 | 25 |
| Nộ Cấp 2 | 49 | 25 |

- **Nó giúp súng chậm nhiều nhất.** Giữ chuột 10 giây mà phát nào cũng trúng thì Thớt và Tủ Lạnh gây gấp 3.3 lần (78 → 260 và 72 → 240 ST),
  Chảo và Máy Giặt 2.5 lần, Lò Nướng Bánh 2.2 lần, Bồn Cầu 2 lần, Nồi Cơm Điện 1.5 lần. Súng của Lavabo, Lò Vi Sóng và Máy Xay vốn hồi dưới
  0.5 giây nên không đổi: ba xe này lợi ở bẫy, khiên và di chuyển. Muốn chúng cũng bắn nhanh hơn thì giảm `rapid.cooldown`.
- **Xe không rơi khỏi Sao Mộc nhiều hơn** một cách đáng kể: 4.4 lần mỗi phút, trước bản 6.0 là 4.15 (mười bot, 2 giờ mỗi bên). Khoảng 0.8 lần
  trong số đó xảy ra trong vòng 7 giây sau khi bị sét hay bị cùm.
- **Với 20 xe:** nhiều nhất 13 xe bị trói cùng lúc. Hình nào cũng đủ bản sao.
- **Hiệu năng:** trên máy dev, 1080p, mười xe đánh nhau thì 99.96–100% khung hình dưới 17 ms, kể cả khi gọi ba món mới bằng phím liên tục, 2.5
  giây một món. Đồ rơi dày làm khung hình nặng thêm, nên từ bản này những hình có nhiều bản sao nhất được vẽ đơn giản hơn khi ở xa. Trên Mặt
  Trăng vẫn còn 0.6–2.1% số khung hình vượt ngân sách 300 nghìn tam giác, nhiều nhất 316 nghìn (`effects.md` mục 4.3).

### 11.10 Trường hợp biên

| Tình huống | Xử lý |
| --- | --- |
| Đang chờ hồi sinh lúc có người nhặt | Không dính, kể cả khi sống lại trước lúc nó giáng xuống |
| Người nhặt bị hạ trong 0.8 giây chờ | Sét và cùm vẫn tới. Hạ được ai thì vẫn tính cho người đó |
| Hai người nhặt hai món cả sân gần như cùng lúc | Ai cũng dính cái của người kia. Xe thứ ba dính cả hai, mỗi cái đúng giờ của nó |
| Đang bay bằng skill di chuyển lúc sét tới | Vẫn mất 20 ST, tốc độ giữ nguyên |
| Đang bị trói hay đóng băng lúc sét tới | Vẫn mất 20 ST |
| Đang bị trói hay đóng băng lúc cùm tới | Cùm vỡ. Hai kiểu khống chế không bao giờ chồng lên nhau |
| Khiên còn đang mở lúc Hồi Chiêu Liên Tục hết | Khiên tắt rồi mới tính hồi chiêu, nên lần này phải chờ đủ như thường |
| Khiên mở trước khi nhặt Hồi Chiêu Liên Tục, và tắt sau đó | Chỉ chờ 0.5 giây |
| Trên sân chỉ có một mình | Nhặt món cả sân thì không có gì xảy ra |
| `share` của cả hai món cả sân đều là 0 | Không món nào rơi |

### 11.11 Thêm một món nữa

1. **Số:** một mục trong `powers.kinds` của `data/items.json`, và tên của nó trong `POWERS` (`src/game/tuning.ts`). Món cho riêng người nhặt
   thì thêm một nhánh trong `usePower()` (`src/game/powers.ts`) và thêm vào `FOR_SKILLS` (`src/game/items.ts`). Món cả sân thì thêm vào
   `strikesAll` (`tuning.ts`), vào túi ở cuối `stepItems()`, và một nhánh trong `strike()`.
2. **Hình:** dựng món đồ trong `src/render/powerShapes.ts` và thêm vào `PICKUPS` (`src/render/things.ts`). Cách nó nhúc nhích ở `MOODS`
   (`src/render/itemLooks.ts`), lúc giáng xuống ở `src/render/powerLooks.ts`, nó giữ xe thế nào ở `HELD` (`src/render/harmLooks.ts`). Màu ở
   `KIND_COLORS`, biểu tượng ở `POWER_ICONS`.
3. **Chữ:** `DOES` trong `src/ui/effectText.ts`, và câu báo lúc có người nhặt trong `src/ui/hud.ts`.
4. **Tiếng:** `taken` và `struck` trong `src/audio/battleSounds.ts`, các id trong `src/audio/sounds.ts`.
5. **Phím thử:** `ITEM_KEYS` trong `src/main.ts` và `POWER_KEYS` trong `src/ui/menu.ts`.
6. **Mạng:** nếu có sự kiện hoặc hiệu ứng mới thì theo các bước ở `network.md` mục 9.
7. **Test:** `powerItems.test.ts` cho luật, `powerLooks.test.ts` cho hình và tiếng, `powers.spec.ts` trong game thật.

## 12. Để sau

### 12.1 Gợi ý món mới (chưa làm, chờ bạn chọn)

"Rẻ" là luật đã có sẵn trong game, chỉ còn hình, tiếng và số. "Vừa" là phải thêm luật mới, và thêm vào phần mạng.

| Món | Chạm vào thì | Vui ở chỗ | Công |
| --- | --- | --- | --- |
| **Vỏ Chuối** (bẫy) | Xe xoay một vòng rồi trượt dài | Ai cũng hiểu ngay, và trượt vào quả bom bên cạnh thì ai cũng cười. Xoay và trượt đã có ở bẫy bơ của Lò Nướng | Rẻ |
| **Hộp Quà Bí Ẩn** | Nửa phần là một vật phẩm, nửa phần là một cái bẫy | Đánh cược: biết là có thể dính bom mà vẫn muốn mở | Rẻ |
| **Lò Xo Hất** (bẫy) | Nắm đấm lò xo bật khỏi hộp, hất xe lên trời 1 giây | Bay lên thì vẫn bắn được. Hất tung đã có ở bẫy của Lò Vi Sóng | Rẻ |
| **Nam Châm** (bẫy) | Hút mọi xe quanh đó vào một chỗ trong 3 giây | Gom cả đám vào một nơi, nhất là khi có quả bom nằm cạnh | Vừa |
| **Khoai Tây Nóng** | Quả bom dính lên nóc xe, đếm 10 giây. Húc xe khác thì chuyền sang | Cả sân chạy trốn một người, rồi đổi vai. Hợp nhất khi đông người thật | Vừa |
| **Đảo Lái** (bẫy) | Trái thành phải, tiến thành lùi trong 4 giây | Ý của chính bạn trong brief | Vừa |
| **Bắn Mực** (vật phẩm) | Kính của mọi địch ở gần bị che 4 giây | Bắn trượt hết, lái vào tường. Bot thì ngắm tệ đi | Vừa |
| **Gà Xổng Chuồng** (vật phẩm) | Con gà chạy trốn, ai bắt được thì cả bốn skill hồi xong ngay | Cả sân bỏ đánh nhau để đuổi một con gà | Vừa |
| **Bắn cho bom nổ**, nổ dây chuyền | Đạn trúng bom thì nổ ngay, bom gần đó nổ theo | Bom thành vũ khí của người bắn giỏi. Đổi luật "chỉ nổ khi chạm hoặc hết giờ" | Rẻ |

**Nên làm trước:** Vỏ Chuối và Hộp Quà Bí Ẩn, vì rẻ và vui ngay cả khi chơi với bot. Sau đó là Khoai Tây Nóng, món đáng công nhất khi có đông
người chơi. Hồi máu, Hoán Đổi và Bùa Hồi Sinh đã có (mục 13).

### 12.2 Việc khác

- **Nộ tự tích lũy:** nếu bạn muốn Nộ cấp 1 rồi cấp 2 đến từ việc gây và chịu sát thương thay vì nhặt đồ, thì chỉ cần đổi chỗ bật
  `boost` của ô tấn công. Skill và hình giữ nguyên.
- **Xe mới:** viết đủ bốn skill trong `strong` của nó, một món trong `things`, và test như ở `skills.md` mục 10.
- **Âm thanh** cho lúc rơi và lúc nhặt: mốc 5. Mười món đồ khổng lồ đều đã có tiếng vỡ riêng (`effects.md` mục 3.7), đồ tiếp tế và đồ vàng đã có tiếng lúc nhặt (mục 3.22 ở đó).

## 13. Đồ tiếp tế và đồ vàng (Gear)

Khác mọi món ở trên: xe **giữ** chúng, hoặc dùng hết ngay, chứ không làm skill mạnh lên. Luật ở `src/game/gear.ts`, số ở `data/gear.json`.

### 13.1 Chỗ brief chưa nói rõ, và lựa chọn trong bản này

| Chỗ | Chọn | Vì sao |
| --- | --- | --- |
| Nút bắn vũ khí nhặt | **Chuột trái**, thay súng của xe tới khi hết đạn. Đang có Nộ thì Nộ đi trước, vũ khí chờ phía sau | Đề xuất của brief. Không thêm nút mới |
| Quá Tải | **Mọi đòn đau gấp rưỡi, không gì trói, đóng băng hay làm xoay được xe, trong 12 giây** | Việc cũ của nó (hồi chiêu nhanh) Hồi Chiêu Liên Tục đã làm |
| Bùa Hồi Sinh | Đứng dậy **ngay lập tức**, không chờ 1.5 giây. Trong dung nham, ngoài vòm hoặc rơi khỏi sân thì đứng dậy ở chỗ an toàn gần nhất | Chờ nằm đó thì mạng và vòng đấu phải có thêm một trạng thái nửa sống nửa chết. Đứng dậy ngay trong dung nham thì bùa mất oan |
| Đồ tiếp tế rơi ở đâu | Đất trống **gần các xe**, không phải bệ | Bệ đã kín vật phẩm cho skill. Gần xe thì ai cũng có phần |
| Đồ vàng rơi ở đâu | Bệ trống **gần tâm vòm nhất** | Giữa Mặt Trăng là chiếc tủ lạnh, không có chỗ cho một bệ |
| Xe đầy máu chạm Hồi Máu | Món đó **vẫn nằm lại** | Không phí của người đang cần |

### 13.2 Mười món

| Món | Số khởi điểm |
| --- | --- |
| **Hồi Máu** | +35 máu |
| **Giáp Phế Liệu** | 30 giáp, chịu đòn thay máu, không cộng dồn. Vòm và cú rơi khỏi sân thì nó không đỡ |
| **Tên Lửa Bình Gas** | 3 quả. 26 ST xe trúng thẳng, 14 ST xe đứng trong 4 m, hất văng. 30 m/s |
| **Súng Bắn Đĩa** | 6 đĩa. 9 ST mỗi đĩa, nảy tường tối đa ba lần, bay tổng cộng 60 m |
| **Laze Remote** | 3 phát. Nạp 0.4 giây có vạch đỏ cho cả sân thấy, rồi 22 ST tức thì, tầm 80 m |
| **Bình Xịt Lửa** | 4 giây lửa. 16 ST mỗi giây trong 10 m, và cháy thêm 2 giây. Nhả nút thì lửa không hao |
| **Đèn Hiệu Vệ Tinh** | 1 lần. 1.8 giây sau vệ tinh rác rơi xuống chỗ đã ngắm (tới 40 m): 45 ST ở tâm, còn một nửa ở mép 8 m. Người gọi không bị thương |
| **Quá Tải** (vàng) | 12 giây, ST ×1.5, không bị khống chế |
| **Bùa Hồi Sinh** (vàng) | Hết máu thì đứng dậy với 50% máu và 2 giây bất tử, một lần. Người hạ vẫn được điểm |
| **Hoán Đổi** (vàng) | Giữ `F` (tay cầm: phím chữ thập lên) và ngắm một xe trong 40 m suốt 1 giây: hai người đổi xe, cả máu, giáp, skill, vũ khí, hiệu ứng. Vị trí, tên, điểm và bùa ở lại. Sau đó 10 giây hai xe không bị đổi nữa. Round sau ai về xe nấy |

Khiên nào chặn được đạn thì cũng chặn tên lửa, đĩa và laze. Gương (Nộ) bật tên lửa và đĩa lại.

### 13.3 Rơi lúc nào

- **Đồ tiếp tế:** đợt đầu ở giây 10, rồi 12 giây một đợt, mỗi đợt một món cho bốn xe còn sống. Vũ khí 55%, hồi máu 30%, giáp 15%.
- **Đồ vàng:** món đầu ở giây 50, rồi mỗi phút một món. Ba món đi hết một lượt mới lặp lại. Cả sân được báo.
- **Từ round 2,** có năm xe trở lên thì hai người cuối bảng bắt đầu với một vũ khí đầy đạn.

### 13.4 Bot

Bot dưới 80% máu thì đi tìm Hồi Máu, chạy đua giành đồ vàng, né vòng đỏ của vệ tinh, và dùng được cả năm vũ khí. Có Hoán Đổi thì nó ngắm thẳng vào xe
nào nhiều máu hơn nó từ 20 trở lên cho tới khi đổi được.

### 13.5 Người chơi thấy gì

- Ô chuột trái đổi sang hình vũ khí, kèm số đạn. Thứ đang giữ hiện cạnh tên xe. Giáp là lớp sáng trên thanh máu, và là mấy tấm tôn bắt trên xe.
- Xe có bùa thì có vòng sáng trên đầu, ai cũng thấy. Người bị ngắm để đổi xe được báo, và nghe tiếng nạp cao dần.
- **Bản đồ nhỏ** ở góc trái trên: `ui.md` mục 3.

### 13.6 Chỉ có khi chơi thử

Gọi ngay từng món: `Z X C V B L ;` cho hồi máu, giáp và năm vũ khí, `, . /` cho ba món vàng.

### 13.7 Đo được gì (2027-01-01)

Trận trọn vẹn toàn bot, ba sân, 6, 10 và 20 xe, tổng cộng 590 round: không lỗi nào.

| Sân, 10 xe | Round dài (ngắn nhất / giữa / dài nhất) | Round mà vòm đã bắt đầu co |
| --- | --- | --- |
| Mặt Trăng | 25 / 44 / 104 giây | 59 trên 63 |
| Sao Mộc | 18 / 32 / 78 giây | 38 trên 67 |
| Đảo Dung Nham | 30 / 46 / 108 giây | 41 trên 41 |

- Với 10 xe trên Mặt Trăng, mỗi round có chừng hai lần nhặt vũ khí. Vũ khí nhặt gây khoảng 7% sát thương của trận; súng của xe vẫn là chính, hơn 60%.
- Đồ vàng hiếm với bot, vì nhiều round xong trước giây 50. Muốn thấy nhiều hơn thì giảm "Món đầu báo sau" trong bảng chỉnh số.

### 13.8 Thêm một món

1. Một khóa trong `kinds` của `data/gear.json`, tên đó trong `GEAR` (`src/game/tuning.ts`), và việc nó làm trong `takeGear` hoặc một khuôn skill.
2. Hình: `src/render/gearShapes.ts`, `things.ts`, màu trong `palette.ts`. Biểu tượng: `src/ui/icons.ts`, vũ khí thì thêm `skillIcons.ts`.
3. Tiếng: `GEAR_SOUNDS` trong `src/audio/skillSounds.ts`, hoặc `TAKES` trong `battleSounds.ts`.
4. Phím thử: `ITEM_KEYS` trong `src/main.ts` và `GEAR_KEYS` trong `src/ui/menu.ts`. Mạng: `network.md` mục 9.

### 13.9 Tiêu chí

[G1] – [G20] trong `tests/unit/gear.test.ts`, [G21] (mạng) trong `net.test.ts`, hình và bản đồ trong `gearLooks.test.ts`, tiếng trong
`gearSounds.test.ts`, trong trình duyệt `tests/e2e/gear.spec.ts`.
