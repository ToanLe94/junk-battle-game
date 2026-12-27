# Skill, sát thương và hiệu ứng (Skills and combat)

Trạng thái: **đã code** (v2.0, 2026-12-27). Bản 2.0 đổi luật skill và kit Bồn Cầu theo yêu cầu 1.3 của bạn (bảng ngay bên
dưới). Khung 4 ô skill, hệ hiệu ứng, máu, sát thương và bot có từ bản 1.0. Kết quả kiểm ở cuối mục 9. Còn thiếu: ba người chơi
thử. Chín kit còn lại làm ở mốc 5 và 6, trên cùng khung này.

Vật phẩm rơi làm một skill mạnh lên trong 10 giây: `items.md`. Từng skill trông và nghe ra sao: `effects.md`.

| Bạn yêu cầu (1.3) | Bây giờ | Chi tiết |
| --- | --- | --- |
| Siêu tốc của Bồn Cầu không tàng hình nữa, chạy nhanh, vẫn bắn và dùng skill khác | Xả Nước: 3 giây chạy nhanh ×1.8, ai cũng thấy xe. Súng, trap và khiên dùng như thường | mục 3.6 |
| Bật giáp mà vẫn tấn công được | Đậy Nắp: trong 1.5 giây bất tử vẫn bắn, vẫn bắn trap, vẫn Xả Nước | mục 3.7 |
| Nộ có hai loại | Hai vật phẩm khác nhau cho ô tấn công: **Nộ Khổng Lồ** (món đồ to, ST cao, hiệu ứng riêng) và **Nộ Chùm** (mỗi phát 6 viên hình nón) | `items.md` 3.4, 3.5 |
| Trap bắn ra được, thêm chuột phải | Phao Thông Cống bay tới chỗ tâm ngắm, xa tới 28 m. Bấm chuột phải hoặc `Q` | mục 3.5 |

Đọc kèm `car-handling.md`: lái, đâm xe (mục 3.6) và các hàm để skill đẩy, kéo, hất xe (mục 3.10) nằm ở đó, ở đây không
chép lại.

**Số liệu ở đây từ đâu ra.** Số của súng và khiên lấy nguyên từ brief; số của trap bắn ra và Xả Nước là số mới của bản 2.0. Thời
gian hạ xe, quãng đường chạy, đường bay của trap và sức của bot đo bằng chính mô phỏng trong `src/game/`. Mọi con số vẫn là số
khởi điểm, chờ chơi thử.

Quy ước: đơn vị là mét, giây. "Nhịp" là một bước mô phỏng, 1/60 giây. ST = sát thương.

### Chỗ brief và yêu cầu chưa nói rõ, và lựa chọn trong bản này

Chưa thích điểm nào thì đổi điểm đó: phần lớn là một con số trong `data/` hoặc một dòng luật.

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Đang bị khống chế thì dính thêm khống chế nữa | Cái sau không có tác dụng. Hết cái đầu mới bắt đầu 2.5 giây miễn | Brief muốn chặn khống chế dây chuyền. Nếu cho chồng thì hai mìn cạnh nhau thành trói 3 giây |
| Bất tử chặn những gì | Sát thương, làm chậm và khống chế. Không chặn lực đẩy | Đang bất tử mà vẫn dính trói thì mở nắp ra là chết. Bị xe nặng húc văng thì vẫn hợp lý |
| Vừa bất tử vừa bắn có quá mạnh không | Giữ 1.5 giây bất tử, hồi 16 giây như cũ | 1.5 giây đó chỉ đủ 2 loạt, tức 20 ST. Chơi thử thấy quá tay thì giảm "Bất tử (s)" trong bảng chỉnh số |
| Bị trói thì làm được gì | Vẫn bắn, bắn trap, đậy nắp. Không Xả Nước được | Phao hút dính bánh xe, không khóa súng. Người bị trói vẫn còn việc để làm |
| Xả Nước chạy bao lâu | 3 giây, hồi 9 giây, không dừng sớm được | Bản cũ cho 10 giây vì phải lái tới chỗ hiện hình. Ở tốc độ này 3 giây đi được 95 m, mà sân rộng 120 m |
| Trap rơi ở đâu | Đúng chỗ tâm ngắm chỉ, dù là mặt đất, vật cứng hay xe. Trong 28 m không có gì thì rơi ở 28 m | Nhìn đâu rơi đó, không phải tự canh góc ném |
| Trap bay trúng thẳng vào xe | Dính ngay, không chờ 0.7 giây | Trúng xe đang chạy vốn đã khó, và ai cũng thấy vòng tròn báo chỗ nó sắp rơi |
| Chuột phải hay `Q` | Cả hai | Bạn ghi "có thể đổi sang chuột phải". Brief dành chuột phải cho vũ khí nhặt, nên mốc 4 phải tìm chỗ khác cho nó (mục 10) |
| Loạt 2 viên | Cách nhau 0.08 giây. Bấm một cái là ra đủ loạt | Brief không ghi khoảng cách |
| Bấm sớm | Bấm trước khi hồi xong tối đa 0.15 giây vẫn tính | Không để phím bị "nuốt" |
| Ai bắn mìn thì mìn nổ | Đạn của ai cũng được, kể cả chủ. Chưa kích hoạt thì chỉ vỡ, không hại ai. Đang bay thì không bắn rơi được | Có cách gỡ mìn từ xa. Chủ có thể tự kích nổ đúng lúc |
| Chủ đã bị hạ | Mìn và đạn đã ra khỏi xe vẫn có tác dụng, vẫn tính hạ gục cho chủ | Viên đạn đang bay mà biến mất thì trông như lỗi |
| Vòng hồi chiêu trên ô skill | Màn tối rút dần lên, kèm số giây | Vẽ vòng quay làm trình duyệt khựng tới 0.2 giây ở lần dùng đầu tiên |
| Bot | Có thêm bot biết bắn trả, và là mặc định. Brief chỉ cần "một bot làm bia" (vẫn có, chọn "Đứng yên" trong menu) | Đậy Nắp và Xả Nước chỉ đáng dùng khi có kẻ bắn mình. Không có bot này thì không chấm được hai skill đó |
| Mở menu | Cả trận đứng yên cho tới khi bấm chơi | Để trận chạy thì bot bắn trúng người đang đọc menu sau khoảng 6.5 giây, và hạ sau khoảng 25 giây. Khi chơi mạng (mốc 3) thì không dừng được |
| Sân thử | Bị hạ thì 3 giây sau trở lại, ở điểm xuất phát xa các xe khác nhất. Đổi xe thì được xe mới nguyên | Chỉ để thử. Mốc 4 thay bằng luật round |

## 1. Tổng quan (Overview)

Mỗi xe có 4 ô skill cố định: tấn công, trap, phòng thủ, di chuyển. Mỗi ô có một phím và hồi chiêu riêng, không có mana.
Một skill là một **khuôn** code cộng một bộ số trong `data/skills.json`. Đang có 5 khuôn: `gun` (súng, bắn từng loạt hoặc cả
chùm), `mine` (mìn bắn ra), `ward` (bất tử), `sprint` (chạy nhanh) và `hurl` (món đồ khổng lồ, chỉ có trong vật phẩm).

Skill tác động lên xe khác bằng ba đường: sát thương (3.1), hiệu ứng (3.3), và các hàm đẩy xe trong `car-handling.md`
mục 3.10. Tất cả nằm trong `src/game/`, chạy cùng mô phỏng lái xe. Babylon.js và HUD chỉ đọc kết quả.

## 2. Cảm giác hướng tới (Player fantasy)

- Bắn là việc làm liên tục. Ba skill kia là những quyết định: dùng đúng lúc thì lật được thế, dùng phí thì phải chờ lâu.
- Mất máu thì biết ngay: từ hướng nào, do ai, bằng gì.
- Bị khống chế vẫn còn việc để làm, và không bị dính lần nữa ngay sau đó.
- Không skill nào của mình bắt mình ngừng đánh. Đang đậy nắp hay đang lao đi vẫn bắn, vẫn bắn trap.

## 3. Luật (Rules)

### 3.1 Máu, sát thương, hạ gục

- Mỗi xe có máu riêng (mục 5.3). Máu không tự hồi.
- Chỉ ba thứ lấy máu: đạn, mìn và đâm xe. Đụng tường, rơi từ cao và phím `R` không mất máu.
- **Hạ gục** tính cho người gây sát thương cuối cùng trong 5 giây trước đó. Đòn đưa máu về 0 là đòn cuối; đòn tới sau
  trong cùng nhịp không cướp được.
- Xe hết máu bị loại ở **cuối nhịp**, nên hai xe có thể hạ nhau cùng lúc, và cả hai đều được tính.
- Xe đã bị loại không còn va chạm, không dùng skill, không bị trúng đạn.
- **Chỉ ở sân thử:** 3 giây sau xe trở lại với đầy máu, mọi skill sẵn sàng.

### 3.2 Bốn ô skill

| Ô | Phím | Gamepad | Cách bấm |
| --- | --- | --- | --- |
| Tấn công | Chuột trái | RB | Giữ thì bắn liên tục |
| Trap | Chuột phải hoặc `Q` | X | Mỗi lần bấm dùng một lần |
| Phòng thủ | `E` | B | Mỗi lần bấm dùng một lần |
| Di chuyển | `Shift` | Y | Mỗi lần bấm dùng một lần |

- **Hồi chiêu** của súng và trap tính từ lúc dùng. Của Đậy Nắp và Xả Nước tính từ lúc hết tác dụng.
- Bấm trước khi hồi xong tối đa 0.15 giây thì skill tự ra ngay khi hồi xong.
- Bị câm lặng hoặc đóng băng giữa một loạt đạn thì mất phần còn lại của loạt, hồi chiêu vẫn chạy.

**Khi nào không dùng được.** Skill của chính mình không bao giờ khóa skill khác của mình. Chỉ khống chế của địch mới khóa. Luật này
áp dụng cho cả chín kit sắp làm.

| Đang | Tấn công | Trap | Phòng thủ | Di chuyển |
| --- | --- | --- | --- | --- |
| Đậy nắp, Xả Nước, hoặc cả hai cùng lúc | được | được | được | được |
| Bị trói | được | được | được | **không** |
| Bị câm lặng, bị đóng băng | **không** | **không** | **không** | **không** |
| Bị đảo lái, bị hất tung, trên không, drift | được | được | được | được |

Một skill đang chạy thì phải hết và hồi xong mới dùng lại chính nó được.

### 3.3 Hiệu ứng

Mỗi xe có một danh sách hiệu ứng: loại, số nhịp còn lại, độ mạnh. Danh sách này hiện lên HUD, đi theo xe khi Hoán Đổi và
gửi qua mạng nguyên như vậy.

| Trong code | Trên màn hình | Tác dụng | Loại |
| --- | --- | --- | --- |
| `root` | Dính tại chỗ | Không ga, không lái, không drift. Dừng trong 0.2 giây | Khống chế |
| `freeze` | Đóng băng | Như bị trói, thêm không dùng được skill nào | Khống chế |
| `invert` | Đảo lái | Đảo ga và lái, không đảo ngắm | Khống chế |
| `silence` | Câm lặng | Không dùng được skill nào | Khống chế |
| `launch` | Bị hất tung | Bay lên đúng số giây đó | Khống chế |
| `steady` | Miễn khống chế | Không khống chế nào dính được | Tốt |
| `slow` | Bị chậm | Giảm tốc độ tối đa | Xấu |
| `speed` | Tăng tốc | Nhân tốc độ tối đa, gia tốc ×4 | Tốt |
| `invulnerable` | Bất tử | Chặn sát thương, làm chậm, khống chế | Tốt |
| `mirror` | Phản đạn | Đạn và trap đang bay quay ngược về kẻ bắn. Chỉ có cùng Khiên Vàng (`items.md`) | Tốt |

- **Khống chế** chỉ dính một cái một lúc: cái tới trước thắng, cái tới sau bị bỏ qua. Hết khống chế thì được miễn mọi
  khống chế 2.5 giây.
- **Chậm và nhanh:** có nhiều cái cùng loại thì chỉ cái mạnh nhất tính; cái yếu vẫn đếm giờ và có tác dụng lại nếu cái
  mạnh hết trước. Chậm và nhanh nhân với nhau. Tốc độ tối đa không bao giờ xuống dưới 40% bình thường.
- Trượt bánh và lực đẩy không nằm trong danh sách này, và không tính là khống chế.
- Hiệu ứng dài n nhịp thì đổi đúng n nhịp lái, không hơn không kém.
- Kit Bồn Cầu dùng `root`, `speed`, `invulnerable` và `steady`. Các loại kia đang có trong mười món đồ khổng lồ của `items.md`,
  và chờ kit của xe khác.

### 3.4 Đạn thẳng (khuôn `gun`)

- Bay thẳng, không rơi, 120 m/s, xa tối đa 45 m. Dừng ở thứ đầu tiên chạm phải: vật cứng, xe hoặc mìn. Không xuyên xe.
- Không bao giờ trúng xe mình.
- Khi xét trúng đạn, xe là một hình trụ cao bằng xe thật, bán kính là bán kính va chạm cộng 0.3 m.
- Trong mô phỏng, đạn ra từ **trục xe**, không phải từ đầu nòng, nên dí mũi xe vào tường thì không bắn xuyên tường được.
  Trên màn hình, viên đạn bắt đầu ở đầu nòng rồi nhập vào đường bay thật trong 14 m đầu. Đạn của Bồn Cầu là viên poo hoạt
  hình (`effects.md` mục 3.2); xe chưa có hình đạn riêng thì bắn tia sáng.
- Mỗi nhịp xét cả đoạn 2 m mà viên đạn đi qua, nên không lọt qua vật mỏng.
- **Bắn cả chùm** (`spread`): mọi viên ra cùng một nhịp. Viên đầu đi đúng chỗ ngắm, các viên còn lại chia đều trên một vành quanh
  nó. Hiện chỉ Nộ Chùm dùng (`items.md` mục 3.5).

### 3.5 Trap bắn ra (khuôn `mine`)

**Lúc bay**

- Bay vòng cung tới đúng chỗ tâm ngắm chỉ: mặt đất, vật cứng hay xe. Trong 28 m không có gì thì rơi xuống mặt đất ở đó.
- Tốc độ 34 m/s. Cách 10 m thì bay 0.3 giây, 20 m là 0.6 giây, 28 m là 0.8 giây.
- Ai cũng thấy nó bay, và thấy một vòng tròn màu của chủ ở chỗ nó sắp rơi.
- **Trúng thẳng vào xe địch thì nổ ngay**, không cần chờ kích hoạt. Không bao giờ trúng chủ.
- Đụng tường thì rơi xuống chân tường, phía người bắn. Đụng gầm cầu thì rơi thẳng xuống. Không bao giờ lọt qua tường.
- Khiên Vàng bật nó về chỗ người bắn đang đứng; từ đó nó là mìn của người có khiên (`items.md` mục 3.7).

**Lúc nằm dưới đất**

- **0.7 giây đầu** sau khi chạm đất chưa kích hoạt. Một vòng gạch co lại báo còn bao lâu.
- **Sau đó** nổ khi mép một xe địch vào trong 1.5 m và cùng tầng (chênh độ cao dưới 1.5 m). Mọi xe địch đang ở trong tầm
  đều dính. Không ảnh hưởng chủ.
- Nằm được 20 giây. Mỗi người tối đa 2 mìn, tính cả cái đang bay; bắn thêm thì cái cũ nhất biến mất.
- Trúng đạn của bất kỳ ai thì nổ ngay. Chưa kích hoạt thì chỉ vỡ.
- Đối thủ thấy mìn từ 25 m. Rơi xa hơn thế thì họ thấy nó chạm đất rồi mờ hẳn trong 0.5 giây. Chủ luôn thấy mìn của mình. Cột
  sáng báo mìn mờ dần từ 12 m và tắt ở 6 m để không che đường.

Ngắm vào mép trên của một vật cao thì trap có thể bay sượt qua và rơi xa hơn 28 m. Hiếm: 1–7 lần trong 4 000 lần bắn ngẫu nhiên,
xa nhất 39 m.

### 3.6 Chạy nhanh (khuôn `sprint`)

- Nhanh ×1.8 trong 3 giây. Bồn Cầu đang chạy thì lên 32 m/s sau 0.4 giây và đi được 95 m; từ lúc đứng yên thì 0.7 giây và 88 m.
- **Chỉ có tốc độ đổi.** Ai cũng thấy xe, tên và máu. Đạn và mìn vẫn trúng, vẫn va vào xe khác. Súng, trap và khiên dùng như thường.
- Đâm bằng tốc độ này đau hơn: húc một xe hạng trung đang đỗ lấy 17 ST thay vì 7 (công thức ở `car-handling.md` mục 3.6).
- Bấm lần nữa không có tác dụng gì. Muốn chậm lại thì phanh.
- Hết 3 giây thì về tốc độ thường trong 0.7 giây. **Hồi chiêu** 9 giây tính từ lúc đó.
- Bị trói thì vẫn đứng lại, và 3 giây kia vẫn trôi.

### 3.7 Bất tử (khuôn `ward`)

- 1.5 giây không mất máu, không bị chậm, không bị khống chế. Vẫn bị xe khác húc văng. Xe lao vào vẫn tự chịu phần sát
  thương của nó.
- **Vẫn đánh được:** bắn, bắn trap, Xả Nước. Bật khiên giữa một loạt đạn thì loạt đó vẫn ra đủ.

### 3.8 Kit Bồn Cầu

| Ô | Skill | Tóm tắt | Hồi chiêu |
| --- | --- | --- | --- |
| Tấn công | Súng Ray Đôi | 2 viên × 5 ST, xa 45 m | 1 giây |
| Trap | Phao Thông Cống | Bắn ra xa tới 28 m. 8 ST và trói 1.5 giây | 12 giây |
| Phòng thủ | Đậy Nắp | Bất tử 1.5 giây, vẫn đánh được | 16 giây |
| Di chuyển | Xả Nước | Chạy nhanh ×1.8 trong 3 giây, vẫn đánh được | 9 giây |

Một xe chạy 18 m/s dính Phao thì trượt thêm 1.3 m rồi đứng yên. Trong lúc nó bị trói, chủ bắn trúng được 2 loạt: tổng cộng
28 ST.

### 3.9 Bot trên sân thử

"Sân thử" trong tài liệu này là lúc chơi thử, chưa có round, trên arena nào cũng vậy.

Bot dùng cùng kiểu input như người và chỉ biết những gì nằm trong tầm mắt. Nó tìm lối thoáng trong 14 m trước mặt, lách sang bên
khi bị chắn, và phanh khi sắp đụng mà chưa quay kịp. Cầu và dốc là đường đi như mọi đường khác. Menu có ba kiểu:

- **Đứng yên:** làm bia.
- **Chạy vòng:** chạy quanh sân, không đánh.
- **Đánh trả** (mặc định, 1 bot): tìm xe gần nhất trong tầm nhìn 80 m, giữ khoảng cách 9–20 m, ngắm đón đầu, bắn 3 giây rồi
  nghỉ 2 giây. Trap hồi xong và địch cách 6–22 m thì nó quay súng tới chỗ địch sắp chạy tới rồi bắn trap, ngắm lệch gấp 4 lần lúc
  bắn súng. Vừa trúng đòn thì đậy nắp nếu còn dưới 70% máu, Xả Nước nếu còn dưới 50%. Bot lái xe chưa có skill thì lao vào đâm.

Đo với người chơi giả lập, mỗi ô là xe chạy lượn / chạy vòng / đứng yên:

| | ST bot gây mỗi giây | Trúng phát đầu sau (s) | Người chơi giả – bot, trong 9 phút |
| --- | --- | --- | --- |
| Sân thử | 3.5 / 4.0 / 5.0 | 9.4 / 6.9 / 6.0 | 19–9 |
| Mặt Trăng | 2.9 / 2.4 / 3.8 | 17.5 / 18.5 / 12.9 | 9–3 |

Bot trúng khoảng 80% số viên, và 51–71% số trap bắt được xe. Mặt Trăng nhiều chỗ nấp nên trận chậm hơn. "Người chơi giả" bắn liên
tục, ngắm lệch trung bình 2° và dùng đủ bốn skill. Muốn bot khó hay dễ hơn thì đổi `AIM_ERROR` và `REACTION` ở đầu phần đánh nhau
trong `src/game/bots.ts`.

Khi có nhiều bot đánh trả, cứ hai con có một con là Bồn Cầu, để luôn có kẻ biết bắn.

### 3.10 Người chơi thấy gì

- **Quanh tâm ngắm:** đỏ khi rê vào địch trong tầm, "Ngoài tầm" khi xa hơn 45 m; vòng nhỏ báo lúc bắn được loạt tiếp; dấu ✕
  khi trúng; mũi tên cong chỉ hướng vừa bị bắn.
- **Góc dưới phải:** 4 ô skill kèm phím, hai nút chuột vẽ bằng hình con chuột. Sáng là dùng được; màn tối rút dần là đang hồi; xanh
  là đang chạy; mờ là đang bị khống chế nên không dùng được. Bấm khi chưa hồi xong thì ô lắc.
- **Góc dưới trái:** máu, số lần hạ và bị hạ, các hiệu ứng đang dính kèm số giây.
- **Trên đầu xe địch:** tên, máu, hiệu ứng. Chỉ hiện khi thấy tận mắt và gần hơn 80 m. Trúng thì số sát thương bật ra bên cạnh.
- **Góc trên phải:** ai hạ ai, bằng gì.
- **Dưới đất:** vòng tròn màu của chủ ở chỗ một quả trap sắp rơi xuống.
- **Trên xe:** nắp đóng và khiên khi bất tử, hai luồng nước phụt ra sau khi Xả Nước, cái phao dính trên nóc khi bị trói, xe nhấp nháy
  trắng khi trúng đòn, bốc khói đen khi còn dưới 35% máu, nổ tung khi bị hạ. Mìn của ai mang màu của người đó. Viên poo của Bồn Cầu màu nâu cho mọi người,
  màu của người bắn nằm ở các vòng nó để lại phía sau; trúng xe nào thì xe đó dính vết bẩn 1.5 giây (`effects.md`). Xe khối hộp
  mang màu người chơi; xe đã có mô hình thì giữ màu thiết kế. Dưới gầm mọi xe có vầng sáng màu người chơi (`car-models.md`).
- **Xe chưa có kit** không gắn súng, HUD ghi "Chưa có skill. Nhặt vật phẩm để mượn".

## 4. Công thức (Formulas)

### 4.1 Thứ tự một nhịp

1. Bot nghĩ ra input. Input của người được kiểm lại.
2. Từng xe lái (`car-handling.md` 4.2), rồi từng cặp xe va nhau (4.4), cập nhật lướt và gỡ kẹt.
3. Hiệu ứng trừ một nhịp. Rồi tới vật phẩm: rơi, nằm chờ, được nhặt (`items.md` 4.1).
4. Mìn: cái đang bay thì bay tiếp, trúng xe là nổ; cái nằm dưới đất thì trừ giờ, nổ nếu có xe trong tầm.
5. Skill của từng xe: skill đang chạy trước, rồi tới lần bấm mới.
6. Đạn bay và trúng.
7. Xe bị hạ từ trước trở lại nếu đủ giờ. Xe vừa hết máu bị loại.

Hiệu ứng trừ **trước** khi skill mới bắt đầu, nên skill nào cũng kéo dài đủ thời gian của nó.

Mọi thời gian lưu bằng số nhịp nguyên: giây × 60, làm tròn.

### 4.2 Thời gian hạ xe

Súng Ray Đôi gây 10 ST mỗi giây. Với `n = trần(máu / 5)` viên, viên cuối ra khỏi nòng ở giây `trần(n / 2) − 1`, cộng 0.08
nếu `n` chẵn. Bảng đo trong mô phỏng, cách 20 m, trúng hết, kể cả thời gian bay:

| Xe bị bắn | Máu | Số viên | Hạ sau (s) |
| --- | --- | --- | --- |
| Lò Vi Sóng | 80 | 16 | 7.3 |
| Lavabo, Máy Xay | 85 | 17 | 8.2 |
| Lò Nướng Bánh | 95 | 19 | 9.2 |
| Bồn Cầu, Nồi Cơm Điện | 100 | 20 | 9.3 |
| Chảo | 105 | 21 | 10.2 |
| Bồn Rửa | 120 | 24 | 11.3 |
| Máy Giặt | 125 | 25 | 12.2 |
| Tủ Lạnh | 135 | 27 | 13.2 |

Khớp mốc của brief: hạng trung khoảng 9–11 giây, Tủ Lạnh khoảng 13.5 giây.

### 4.3 Ngắm đón đầu

Quãng đón đầu = tốc độ ngang của mục tiêu × khoảng cách / 120. Với xe chạy ngang 18 m/s:

| Khoảng cách | 10 m | 20 m | 30 m | 45 m |
| --- | --- | --- | --- | --- |
| Thời gian bay (s) | 0.08 | 0.17 | 0.25 | 0.38 |
| Phải ngắm trước (m) | 1.5 | 3.0 | 4.5 | 6.8 |

Trong 10 m gần như ngắm đâu trúng đó. Từ 20 m trở lên phải ngắm trước khoảng một thân xe.

Trap bay chậm hơn đạn 3.5 lần, nên phải đón đầu nhiều hơn. Cũng với xe chạy ngang 18 m/s:

| Khoảng cách | 5 m | 10 m | 20 m | 28 m |
| --- | --- | --- | --- | --- |
| Thời gian bay (s) | 0.15 | 0.29 | 0.59 | 0.82 |
| Phải ngắm trước (m) | 2.6 | 5.3 | 10.6 | 14.8 |

## 5. Thông số chỉnh (Tuning knobs)

Mọi số nằm trong JSON dạng `{ value, min, max, step, label }` và chỉnh được ngay trong game bằng bảng chỉnh số
(`npm run dev`, menu, "Mở bảng chỉnh số").

### 5.1 Luật chung: `data/skills.json`, phần `rules`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| `controlImmunity` | Miễn khống chế sau khi hết khống chế, s | 2.5 | 0–6 | 0.5 |
| `creditTime` | Gây sát thương xong còn được tính hạ gục trong, s | 5 | 1–10 | 1 |
| `pressBuffer` | Bấm sớm vẫn tính, s | 0.15 | 0.02–0.4 | 0.01 |
| `mineFall` | Mìn đang bay rơi nhanh, m/s² (càng lớn thì vòng cung càng cao) | 30 | 10–80 | 5 |
| `mineArmTime` | Mìn chạm đất rồi chờ kích hoạt, s | 0.7 | 0–2 | 0.1 |
| `mineLife` | Mìn nằm được, s | 20 | 5–60 | 5 |
| `mineLimit` | Mìn tối đa mỗi người, cả cái đang bay | 2 | 1–5 | 1 |
| `mineSight` | Đối thủ thấy mìn từ, m | 25 | 10–60 | 5 |
| `respawnDelay` | Sân thử: trở lại sau, s | 3 | 1–10 | 1 |

### 5.2 Kit Bồn Cầu: `data/skills.json`, phần `kits.toilet`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| **`attack`: Súng Ray Đôi** | | | | |
| `damage` | ST mỗi viên | 5 | 1–20 | 0.5 |
| `shots` | Số viên mỗi loạt | 2 | 1–6 | 1 |
| `shotGap` | Cách nhau giữa hai viên, s | 0.08 | 0.02–0.3 | 0.02 |
| `speed` | Tốc độ đạn, m/s | 120 | 20–200 | 5 |
| `range` | Tầm bắn, m | 45 | 10–90 | 1 |
| `thickness` | Cộng vào bán kính xe khi xét trúng, m | 0.3 | 0–1 | 0.05 |
| `cooldown` | Hồi chiêu, tính từ viên đầu, s | 1 | 0.1–5 | 0.1 |
| **`trap`: Phao Thông Cống** | | | | |
| `damage` | ST | 8 | 0–40 | 1 |
| `root` | Trói, s | 1.5 | 0–4 | 0.1 |
| `reach` | Nổ khi mép xe địch vào trong, m | 1.5 | 0.5–6 | 0.1 |
| `speed` | Tốc độ bay tính theo mặt đất, m/s | 34 | 10–80 | 2 |
| `range` | Bắn xa nhất, m | 28 | 8–60 | 1 |
| `cooldown` | Hồi chiêu, tính từ lúc bắn, s | 12 | 1–30 | 1 |
| **`defense`: Đậy Nắp** | | | | |
| `duration` | Bất tử, s | 1.5 | 0.3–5 | 0.1 |
| `cooldown` | Hồi chiêu, tính từ lúc mở nắp, s | 16 | 1–40 | 1 |
| **`move`: Xả Nước** | | | | |
| `speed` | Nhân tốc độ tối đa | 1.8 | 1–2.5 | 0.1 |
| `duration` | Chạy nhanh trong, s | 3 | 0.5–10 | 0.5 |
| `cooldown` | Hồi chiêu, tính từ lúc hết nhanh, s | 9 | 1–30 | 1 |

### 5.3 Máu: `data/cars.json`, `hp` của từng xe

| Bồn Cầu | Lavabo | Chảo | Bồn Rửa | Tủ Lạnh | Máy Giặt | Lò Vi Sóng | Lò Nướng Bánh | Nồi Cơm Điện | Máy Xay |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 100 | 85 | 105 | 120 | 135 | 125 | 80 | 95 | 100 | 85 |

Khoảng chỉnh 40–250, bước 5.

## 6. Trường hợp biên (Edge cases)

| Tình huống | Xử lý |
| --- | --- |
| Hai mìn nổ cùng lúc dưới một xe | Dính đủ sát thương cả hai, chỉ bị trói một lần |
| Dính mìn khi đang được miễn khống chế | Vẫn mất 8 máu, không bị trói |
| Mìn nổ dưới xe đang đậy nắp | Không có gì xảy ra với xe, mìn vẫn mất |
| Đậy nắp rồi Xả Nước ngay | Được cả hai: 1.5 giây đầu vừa nhanh vừa bất tử, vẫn bắn được |
| Đang Xả Nước thì trúng mìn | Mất máu và bị trói. Hết trói mà chưa hết 3 giây thì chạy nhanh tiếp |
| Đang bị trói thì bị húc | Vẫn bị đẩy, rồi hãm lại nếu còn thời gian trói |
| Mìn nằm dưới gầm cầu, xe chạy trên cầu | Không nổ: khác tầng |
| Súng đang chạm tường hay chạm gầm cầu mà bắn trap | Trap rơi ngay xuống chỗ mình đứng, không lọt sang bên kia |
| Ngắm trap lên trời | Rơi xuống mặt đất bên dưới điểm cách 28 m theo hướng ngắm: ngắm càng cao thì rơi càng gần |
| Bị hạ khi trap đang bay | Trap vẫn bay, vẫn rơi và vẫn bắt được xe |
| Nhiều xe đứng cạnh chỗ trap trúng thẳng | Mọi xe địch trong 1.5 m đều dính |
| Giữ chuột phải hoặc `Q` từ lúc còn đang hồi | Không tự bắn khi hồi xong. Phải nhả rồi bấm lại |
| Bị hạ khi còn mìn trên sân | Mìn vẫn hoạt động cho tới hết 20 giây |
| Bấm chuột để vào chơi từ menu | Không bắn viên nào |
| Cửa sổ mất focus khi đang giữ chuột | Coi như nhả, và trận đứng yên. Quay lại phải bấm lại |
| Bấm `Shift` 5 lần liền trên Windows | Windows hỏi bật Sticky Keys và lấy mất focus, nên trận đứng yên. Có phím khác xen giữa thì không bị |
| Đổi xe giữa trận (sân thử) | Xe mới đầy máu, mọi skill sẵn sàng, hết hiệu ứng |
| Chỉnh số khi đang chơi | Áp dụng cho lần dùng kế tiếp. Mìn và đạn đã ra khỏi xe giữ số cũ |

## 7. Mạng (Networking)

Chưa code. Đây là cách mốc 3 sẽ làm, để phần của mốc 2 không phải viết lại. Trạng thái đã là dữ liệu thuần, chuyển thành
JSON được, và 4 nút skill đã nằm trong cùng gói input với ga và lái.

- **Server quyết định** mọi sát thương, hiệu ứng, hồi chiêu, hạ gục. Client không bao giờ tự trừ máu của ai.
- **Client đoán trước** cho xe mình: hồi chiêu, đạn và trap ra khỏi nòng, nắp đóng, chạy nhanh. Server nói khác thì sửa theo server.
- **Không tua ngược thời gian khi xét trúng đạn.** Xe địch trên màn hình được chạy tiếp tới hiện tại (`car-handling.md` mục
  9), nên chỗ người chơi thấy gần như là chỗ server thấy. Mốc 3 đo lại điều này trước khi tin.
- **Đạn:** gửi một lần lúc bắn (vị trí, hướng, nhịp, loại xe đã bắn), hai bên tự cho bay thẳng.
- **Trap:** gửi một lần lúc bắn ra (chỗ, vận tốc, nhịp), mọi máy tự cho bay như đạn; rồi gửi lúc nó nổ hoặc mất. Mìn của địch đã nằm
  xuống ở xa hơn 25 m thì người mới tới không được gửi, để bản hack không quét được cả sân. Ai đã thấy nó bay thì biết chỗ nó rơi,
  người thật cũng nhớ được như vậy.
- **Không còn xe tàng hình,** nên vị trí của mọi xe được gửi cho mọi người.
- **Gửi cho mọi xe:** máu, danh sách hiệu ứng. **Chỉ gửi cho chủ xe:** hồi chiêu 4 ô.

## 8. Phụ thuộc (Dependencies)

- `design/game-brief.md` v0.2: kit, "Luật chung cho skill", phím bấm, máu. Đã có.
- `design/systems/car-handling.md`: đâm xe (3.6), các hàm đẩy xe (3.10), thứ tự lái và va chạm (4.1). Đã có.
- Asset: mô hình Bồn Cầu, `assets/models/toilet.glb`. Tháp pháo, súng, đầu nòng, nắp và tài xế là các bộ phận có tên trong file
  đó; game cho chúng cử động theo `car-models.md` mục 3.4.

Đang dựa vào tài liệu này: `items.md` (vật phẩm cường hóa skill), `effects.md` (hình và tiếng của từng skill).

Sẽ dựa vào tài liệu này: mạng (mốc 3); round, vòm và item (mốc 4: Quá Tải đổi hồi chiêu, Hoán Đổi dùng `swapCars`, Bùa Hồi
Sinh dùng luật hạ gục); mọi kit còn lại.

## 9. Tiêu chí nghiệm thu (Acceptance criteria)

### Vitest (luật thuần)

- **S1. Súng.** Giữ chuột: mỗi giây một loạt 2 viên cách nhau 5 nhịp. Bấm một cái: đúng một loạt. Mỗi viên lấy 5 máu của xe
  đầu tiên trên đường bay, chỉ xe đó. Trúng xe đứng cách 46 m (mép xe còn trong 45 m), không trúng ở 47 m. Hạ Tủ Lạnh trong
  13–14 giây khi trúng hết.
- **S2. Không xuyên tường.** 400 lần bắn vào rào dày 0.6 m với góc và khoảng cách ngẫu nhiên: không viên nào lọt. Dí mũi xe
  vào tường cũng không bắn xuyên. Bắn xuống đất thì trúng đúng chỗ.
- **S3. Bấm phím.** Bấm sớm 8 nhịp vẫn tính, sớm 12 nhịp thì không. Giữ phím chỉ dùng một lần, trừ tấn công. Câm lặng chặn
  cả 4 ô và cắt ngang loạt đạn.
- **S4. Trap.** Rơi đúng chỗ tâm ngắm, 34 m/s, xa nhất 28 m. Không lọt qua rào: rơi xuống chân rào. Bắn vào gầm cầu thì rơi thẳng xuống.
  1 500 lần bắn ngẫu nhiên trên mỗi sân đều kết thúc ở chỗ trống, trên mặt đất hoặc trên nóc một vật. Trúng thẳng vào xe thì nổ
  ngay, mọi xe địch quanh đó cùng dính. Đang bay thì không bắn rơi được. Nằm xuống 0.7 giây mới kích hoạt. Nổ khi mép xe địch vào
  trong 1.5 m (±2 cm), ở mọi tốc độ từ 5 tới 45 m/s: 8 ST, trói đúng 90 nhịp. Không hại chủ. Hết sau 20 giây. Mìn thứ ba thay mìn cũ
  nhất của chính người đó, kể cả cái đang bay. Bắn trúng thì nổ, chưa kích hoạt thì chỉ vỡ. Xe trên cầu không kích mìn dưới gầm.
- **S5. Đậy Nắp.** Đúng 90 nhịp không mất máu trước đạn, mìn, đâm xe; không bị trói, không bị chậm; vẫn bị đẩy. Súng bắn đều như
  không có khiên, hai skill kia cũng dùng được. Hồi 16 giây từ lúc mở nắp.
- **S6. Khống chế.** Không dính hai cái chồng nhau. Hết cái đầu, đúng 2.5 giây sau mới dính lại được. Làm chậm và lực đẩy
  không bị luật này chặn.
- **S7. Xả Nước.** Chạy 32.4 m/s đúng 3 giây rồi chờ 9 giây. Súng, trap và khiên dùng được trong lúc chạy; bấm lần nữa không đổi gì.
  Người khác bắn trúng, trói và đâm được nó như mọi xe. Húc một xe đang đỗ: 17 ST thay vì 7. Đang bị trói thì không bắt đầu được.
- **S8. Hạ gục.** Tính cho người gây sát thương cuối trong 5 giây, quá 5 giây thì không cho ai. Đòn tới sau trong cùng nhịp
  không cướp được. Hai xe hạ nhau trong cùng một nhịp được. Xe bị loại không làm gì và không cản đường. Sân thử: trở lại sau 3 giây, nguyên vẹn, xa xe khác.
- **S9. Bot.** Trúng 50–80% số viên và gây 1.5–4 ST mỗi giây lên người đang chạy (ngắm hoàn hảo thì trúng khoảng 90%). Bắn trap vào
  chỗ địch sẽ tới, 30–70% số trap bắt được xe. Yếu máu thì biết đậy nắp và bỏ chạy, không yếu thì không. Bot không có skill thì đâm.
  Bia thì không làm gì.

Cùng với tiêu chí 9, 10, 13 và 14 của `car-handling.md`.

### Playwright (game thật trong trình duyệt)

- **S10.** Bằng chuột và phím thật: bắn trúng, đậy nắp mà súng vẫn bắn, chuột phải bắn trap trúng bot, rồi hạ được bot. `Shift` chỉ là
  chạy nhanh: súng vẫn bắn, xe vẫn hiện trên màn hình, húc vào bot thì bot mất máu. Chuột phải không mở menu của trình duyệt.
- **S11.** HUD đúng: số giây hồi chiêu, ô đang chạy, không ô nào bị khóa khi đậy nắp hay Xả Nước, hiệu ứng, máu, bảng hạ gục, "Bạn bị
  hạ" rồi trở lại. Bot đang Xả Nước vẫn có tên trên đầu và vẫn ngắm được.
- **S12.** Mìn có màu của chủ, ai nhìn cũng vậy. Khiên không che mất xe. Xe chưa có kit thì HUD nói rõ và chuột không bắn. Mở menu thì trận
  không nhích một nhịp nào, bấm chơi thì chạy tiếp từ đúng chỗ đó.

### Trên máy thật và với người thật

- **S13. Hiệu năng.** 10 xe đánh nhau, 1080p: 95% khung hình dưới 17 ms, không khung nào quá 50 ms, không quá 150 draw call,
  300 nghìn tam giác, 2000 hạt (ngân sách trong brief). Đo trên laptop card tích hợp.
- **S14. Ba người chơi thử,** mỗi người 10 phút với Bồn Cầu và 1 bot "Đánh trả", không ai chỉ gì ngoài menu. Đạt khi câu
  "muốn chơi tiếp" trung bình từ 3.5/5 (điều kiện dừng của brief). Ghi thêm: sau bao lâu mỗi người đã dùng đủ 4 skill, và
  điểm cho hai câu "biết vì sao mình mất máu", "bắn trúng là do mình ngắm". Dưới 3.5 thì sửa cảm giác lái và bắn trước khi
  làm thêm nội dung.

### Kết quả (2026-12-27)

| Tiêu chí | Kết quả |
| --- | --- |
| S1–S9 | Đạt trong Vitest (cả bộ 341 test) |
| S10–S12 | Đạt trong Playwright (cả bộ 52 test) |
| Test có bắt được lỗi không | Cố tình làm hỏng 131 chỗ của bản 2.0, từng chỗ một, trong bản sao của dự án: 111 ở tầng luật, 20 ở giao diện. Lần đầu test bỏ sót 16 chỗ; đã thêm kiểm tra. Giờ bắt được 130. Chỗ còn lại không thể xảy ra trong game |
| S13 | Máy dev (RTX 4060 Ti, 1080p), 10 xe trên Mặt Trăng: mọi khung hình dưới 17 ms, kể cả khi giả lập CPU chậm 4 lần. 68–77 draw call, tới 278 nghìn tam giác. **Chưa kiểm** trên card tích hợp, máy dev không có |
| S14 | **Chưa kiểm.** Cần ba người chơi thử |

Viết test cho trap bắn ra thì lộ một lỗi: bắn từ dưới gầm cầu lên thì trap nhảy ngang ra ngoài, xa tới 4 m. Đã sửa, giờ nó rơi thẳng
xuống.

## 10. Để sau

**Thêm một skill mới:**
1. Ghi số vào `data/skills.json`, dưới `kits.<id xe>`. Bảng chỉnh số tự có thêm nhóm mới.
2. Dùng khuôn có sẵn thì không cần thêm code luật. Khuôn mới: khai báo trong `src/game/tuning.ts`, viết phần bắt đầu và phần
   chạy trong `src/game/skills.ts`, vẽ trong `src/render/battleView.ts`, gọi âm trong `src/audio/battleSounds.ts`, thêm biểu
   tượng trong `src/ui/icons.ts`. Các bước cho hình và tiếng: `effects.md` mục 11.
3. Viết test trước khi chỉnh số, và ghi luật của khuôn vào mục 3.

**Chưa làm:**
- **Trợ ngắm cho gamepad:** cần người thử bằng tay cầm thật.
- **Âm thanh chung của mọi xe** (va chạm, drift, giao diện, nhạc): mốc 5, hỏi trước khi gen. Âm của kit Bồn Cầu đã có
  (`effects.md` mục 3.7).
- **Các khuôn còn lại** (tia, vùng, khiên một hướng, nổ lan, đòn cận chiến, đạn vòng cung…): làm cùng kit đầu tiên cần tới.
- **Hình xe lộn vòng khi bị hất tung:** làm cùng Van Xì Hơi. Luật hất tung đã có.
- **Vũ khí nhặt và item (`F`):** mốc 4. Chuột phải giờ là trap, nên vũ khí nhặt cần chỗ khác. Đề xuất: nhặt được thì nó tạm thay súng
  ở chuột trái cho tới khi hết đạn, không cần nhớ thêm phím.
