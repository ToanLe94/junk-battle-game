# Skill, sát thương và hiệu ứng (Skills and combat)

Trạng thái: phần của mốc 2 **đã code** (v1.0, 2026-12-26): khung 4 ô skill, hệ hiệu ứng, máu và sát thương, đủ kit Bồn
Cầu, bot biết bắn trả. Kết quả kiểm ở cuối mục 9. Còn thiếu: bạn duyệt bảng ngay bên dưới, và ba người chơi thử. Chín kit
còn lại làm ở mốc 5 và 6, trên cùng khung này.

Vật phẩm rơi làm một skill mạnh lên trong 10 giây: `items.md`. Từng skill trông và nghe ra sao: `effects.md`.

Đọc kèm `car-handling.md`: lái, đâm xe (mục 3.6) và các hàm để skill đẩy, kéo, hất xe (mục 3.10) nằm ở đó, ở đây không
chép lại.

**Số liệu ở đây từ đâu ra.** Số của skill lấy nguyên từ brief. Thời gian hạ xe, quãng đường tàng hình và sức của bot đo
bằng chính mô phỏng trong `src/game/`. Chưa ai chơi thử bản có skill, nên mọi con số vẫn là số khởi điểm.

Quy ước: đơn vị là mét, giây. "Nhịp" là một bước mô phỏng, 1/60 giây. ST = sát thương.

### Chỗ brief chưa nói hoặc nói khác, và lựa chọn trong bản này

Chưa thích điểm nào thì đổi điểm đó: phần lớn là một con số trong `data/` hoặc một dòng luật.

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Đang bị khống chế thì dính thêm khống chế nữa | Cái sau không có tác dụng. Hết cái đầu mới bắt đầu 2.5 giây miễn | Brief muốn chặn khống chế dây chuyền. Nếu cho chồng thì hai mìn cạnh nhau thành trói 3 giây |
| Bất tử chặn những gì | Sát thương, làm chậm và khống chế. Không chặn lực đẩy | Đang bất tử mà vẫn dính trói thì mở nắp ra là chết. Bị xe nặng húc văng thì vẫn hợp lý |
| Đậy nắp cấm những gì | Chỉ cấm bắn. Vẫn thả mìn và Xả Nước được | Brief chỉ ghi "không bắn được" |
| Bị trói thì làm được gì | Vẫn bắn, thả mìn, đậy nắp. Không Xả Nước được | Phao hút dính bánh xe, không khóa súng. Người bị trói vẫn còn việc để làm |
| Tàng hình: cái gì làm lộ hình | Mọi thứ có hại: mìn, sát thương, làm chậm, khống chế. Riêng đạn bắn thẳng bay xuyên qua | Brief ghi "không bị ngắm bắn, nhưng vẫn dính bẫy, nổ lan" |
| 0.4 giây sau khi hiện hình | Khóa cả 4 skill, vẫn lái được | Brief ghi "chưa làm gì được". Khóa luôn tay lái khi xe đang chạy 32 m/s thì chỉ thêm đâm tường |
| Loạt 2 viên | Cách nhau 0.08 giây. Bấm một cái là ra đủ loạt | Brief không ghi khoảng cách |
| Bấm sớm | Bấm trước khi hồi xong tối đa 0.15 giây vẫn tính | Không để phím bị "nuốt" |
| Ai bắn mìn thì mìn nổ | Đạn của ai cũng được, kể cả chủ. Mìn chưa kích hoạt thì chỉ vỡ, không hại ai | Có cách gỡ mìn từ xa. Chủ có thể tự kích nổ đúng lúc |
| Chủ đã bị hạ | Mìn và đạn đã ra khỏi xe vẫn có tác dụng, vẫn tính hạ gục cho chủ | Viên đạn đang bay mà biến mất thì trông như lỗi |
| Vòng hồi chiêu trên ô skill | Màn tối rút dần lên, kèm số giây | Vẽ vòng quay làm trình duyệt khựng tới 0.2 giây ở lần dùng đầu tiên |
| Bot | Có thêm bot biết bắn trả, và là mặc định. Brief chỉ cần "một bot làm bia" (vẫn có, chọn "Đứng yên" trong menu) | Đậy Nắp và Xả Nước chỉ đáng dùng khi có kẻ bắn mình. Không có bot này thì không chấm được hai skill đó |
| Mở menu | Cả trận đứng yên cho tới khi bấm chơi | Để trận chạy thì bot bắn trúng người đang đọc menu sau khoảng 6.5 giây, và hạ sau khoảng 25 giây. Khi chơi mạng (mốc 3) thì không dừng được |
| Sân thử | Bị hạ thì 3 giây sau trở lại, ở điểm xuất phát xa các xe khác nhất. Đổi xe thì được xe mới nguyên | Chỉ để thử. Mốc 4 thay bằng luật round |

## 1. Tổng quan (Overview)

Mỗi xe có 4 ô skill cố định: tấn công, trap, phòng thủ, di chuyển. Mỗi ô có một phím và hồi chiêu riêng, không có mana.
Một skill là một **khuôn** code cộng một bộ số trong `data/skills.json`. Mốc 2 có 4 khuôn: `gun` (súng), `mine` (mìn),
`ward` (bất tử), `stealth` (tàng hình).

Skill tác động lên xe khác bằng ba đường: sát thương (3.1), hiệu ứng (3.3), và các hàm đẩy xe trong `car-handling.md`
mục 3.10. Tất cả nằm trong `src/game/`, chạy cùng mô phỏng lái xe. Babylon.js và HUD chỉ đọc kết quả.

## 2. Cảm giác hướng tới (Player fantasy)

- Bắn là việc làm liên tục. Ba skill kia là những quyết định: dùng đúng lúc thì lật được thế, dùng phí thì phải chờ lâu.
- Mất máu thì biết ngay: từ hướng nào, do ai, bằng gì.
- Bị khống chế vẫn còn việc để làm, và không bị dính lần nữa ngay sau đó.
- Xả Nước giống một trò lừa: biến mất ở đây, trồi lên sau lưng đối thủ.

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
| Trap | `Q` | X | Mỗi lần bấm dùng một lần |
| Phòng thủ | `E` | B | Mỗi lần bấm dùng một lần |
| Di chuyển | `Shift` | Y | Mỗi lần bấm dùng một lần. Đang tàng hình thì bấm để hiện hình |

- **Hồi chiêu** của súng và mìn tính từ lúc dùng. Của Đậy Nắp và Xả Nước tính từ lúc hết tác dụng.
- Bấm trước khi hồi xong tối đa 0.15 giây thì skill tự ra ngay khi hồi xong.
- Bị câm lặng hoặc đậy nắp giữa một loạt đạn thì mất phần còn lại của loạt, hồi chiêu vẫn chạy.

**Khi nào không dùng được:**

| Đang | Tấn công | Trap | Phòng thủ | Di chuyển |
| --- | --- | --- | --- | --- |
| Bị trói | được | được | được | **không** |
| Bị câm lặng, bị đóng băng | **không** | **không** | **không** | **không** |
| Bị đảo lái, bị hất tung, trên không, drift | được | được | được | được |
| Đậy nắp | **không** | được | đang dùng | được |
| Tàng hình | **không** | **không** | **không** | hiện hình |
| 0.4 giây sau khi hiện hình | **không** | **không** | **không** | **không** |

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
| `mirror` | Phản đạn | Đạn bay ngược về kẻ bắn. Chỉ có cùng Khiên Vàng (`items.md`) | Tốt |
| `stealth` | Tàng hình | Mục 3.6 | Tốt |

- **Khống chế** chỉ dính một cái một lúc: cái tới trước thắng, cái tới sau bị bỏ qua. Hết khống chế thì được miễn mọi
  khống chế 2.5 giây.
- **Chậm và nhanh:** có nhiều cái cùng loại thì chỉ cái mạnh nhất tính; cái yếu vẫn đếm giờ và có tác dụng lại nếu cái
  mạnh hết trước. Chậm và nhanh nhân với nhau. Tốc độ tối đa không bao giờ xuống dưới 40% bình thường.
- Trượt bánh và lực đẩy không nằm trong danh sách này, và không tính là khống chế.
- Hiệu ứng dài n nhịp thì đổi đúng n nhịp lái, không hơn không kém.
- Kit Bồn Cầu dùng `root`, `speed`, `invulnerable`, `stealth` và `steady`. Các loại kia đang có trong mười món đồ khổng lồ
  của `items.md`, và chờ kit của xe khác.

### 3.4 Đạn thẳng (khuôn `gun`)

- Bay thẳng, không rơi, 120 m/s, xa tối đa 45 m. Dừng ở thứ đầu tiên chạm phải: vật cứng, xe hoặc mìn. Không xuyên xe.
- Không bao giờ trúng xe mình. Bay xuyên qua xe đang tàng hình.
- Khi xét trúng đạn, xe là một hình trụ cao bằng xe thật, bán kính là bán kính va chạm cộng 0.3 m.
- Trong mô phỏng, đạn ra từ **trục xe**, không phải từ đầu nòng, nên dí mũi xe vào tường thì không bắn xuyên tường được.
  Trên màn hình, viên đạn bắt đầu ở đầu nòng rồi nhập vào đường bay thật trong 14 m đầu. Đạn của Bồn Cầu là viên poo hoạt
  hình (`effects.md` mục 3.2); xe chưa có hình đạn riêng thì bắn tia sáng.
- Mỗi nhịp xét cả đoạn 2 m mà viên đạn đi qua, nên không lọt qua vật mỏng.

### 3.5 Mìn (khuôn `mine`)

- Rơi cách đuôi xe 0.9 m, nằm trên mặt đất. Sau lưng có tường thì rơi gần hơn, không lọt qua tường.
- **0.7 giây đầu** chưa kích hoạt. Một vòng sáng co lại báo còn bao lâu.
- **Sau đó** nổ khi mép một xe địch vào trong 1.5 m và cùng tầng (chênh độ cao dưới 1.5 m). Mọi xe địch đang ở trong tầm
  đều dính. Không ảnh hưởng chủ.
- Nằm được 20 giây. Mỗi người tối đa 2 mìn, thả thêm thì cái cũ nhất biến mất.
- Trúng đạn của bất kỳ ai thì nổ ngay. Chưa kích hoạt thì chỉ vỡ.
- Đối thủ thấy mìn từ 25 m. Chủ luôn thấy mìn của mình. Cột sáng báo mìn mờ dần từ 12 m và tắt ở 6 m để không che đường.

### 3.6 Tàng hình (khuôn `stealth`)

- Chạy nhanh ×1.8, đi xuyên xe khác, không xuyên tường. Trên đường thẳng: 3 giây đi 95 m, 10 giây đi 322 m.
- **Người khác không thấy gì:** không xe, bóng, tên, máu, khiên, khói hay bụi. Tâm ngắm không đổi màu khi rê qua. Bot
  cũng không thấy. Riêng chỗ biến mất và chỗ trồi lên thì ai cũng thấy: xoáy nước và cột nước.
- **Hết tàng hình** khi bấm lần nữa, khi đủ 10 giây, hoặc khi dính bất cứ thứ gì có hại.
- Sau đó 0.4 giây không dùng được skill. Tốc độ về bình thường trong 0.7 giây.
- **Hồi chiêu** 8 giây, cộng 2 giây cho mỗi giây đã tàng hình: trốn 3 giây thì chờ 14, trốn đủ 10 giây thì chờ 28.
- Hiện hình đè lên xe khác thì hai xe bị đẩy tách ra dần, không ai mất máu.

### 3.7 Bất tử (khuôn `ward`)

- 1.5 giây không mất máu, không bị chậm, không bị khống chế. Vẫn bị xe khác húc văng. Xe lao vào vẫn tự chịu phần sát
  thương của nó.
- Không bắn được. Bấm bắn và đậy nắp cùng một nhịp thì viên đầu vẫn ra, viên sau mất.

### 3.8 Kit Bồn Cầu

| Ô | Skill | Tóm tắt | Hồi chiêu |
| --- | --- | --- | --- |
| Tấn công | Súng Ray Đôi | 2 viên × 5 ST | 1 giây |
| Trap | Phao Thông Cống | 8 ST và trói 1.5 giây | 12 giây |
| Phòng thủ | Đậy Nắp | Bất tử 1.5 giây, không bắn được | 16 giây |
| Di chuyển | Xả Nước | Tàng hình, nhanh ×1.8, tối đa 10 giây | 8 giây + 2 giây mỗi giây trốn |

Một xe chạy 18 m/s dính Phao thì trượt thêm 1.3 m rồi đứng yên. Trong lúc nó bị trói, chủ bắn trúng được 2 loạt: tổng cộng
28 ST.

### 3.9 Bot trên sân thử

"Sân thử" trong tài liệu này là lúc chơi thử, chưa có round, trên arena nào cũng vậy.

Bot dùng cùng kiểu input như người và chỉ biết những gì nằm trong tầm mắt. Nó tìm lối thoáng trong 14 m trước mặt, lách sang bên
khi bị chắn, và phanh khi sắp đụng mà chưa quay kịp. Cầu và dốc là đường đi như mọi đường khác. Menu có ba kiểu:

- **Đứng yên:** làm bia.
- **Chạy vòng:** chạy quanh sân, không đánh.
- **Đánh trả** (mặc định, 1 bot): tìm xe gần nhất trong tầm nhìn 80 m, giữ khoảng cách 9–20 m, ngắm đón đầu, bắn 3 giây rồi
  nghỉ 2 giây. Thả mìn khi bị đuổi, đậy nắp khi vừa trúng đòn và còn dưới 70% máu, Xả Nước khi còn dưới 45%. Bot lái xe
  chưa có skill thì lao vào đâm.

Đo với người chơi giả lập: bot trúng khoảng 70% số viên, gây 2–3 ST mỗi giây lên xe đang chạy và 3.6 lên xe đứng yên, trúng
phát đầu tiên sau 4–6 giây. Người chơi giả bắn liên tục, ngắm lệch trung bình 2°, thắng bot 17–7 trong 9 phút. Muốn bot khó
hay dễ hơn thì đổi `AIM_ERROR` và `REACTION` ở đầu phần đánh nhau trong `src/game/bots.ts`.

Khi có nhiều bot đánh trả, cứ hai con có một con là Bồn Cầu, để luôn có kẻ biết bắn.

### 3.10 Người chơi thấy gì

- **Quanh tâm ngắm:** đỏ khi rê vào địch trong tầm, "Ngoài tầm" khi xa hơn 45 m; vòng nhỏ báo lúc bắn được loạt tiếp; dấu ✕
  khi trúng; mũi tên cong chỉ hướng vừa bị bắn.
- **Góc dưới phải:** 4 ô skill kèm phím. Sáng là dùng được; màn tối rút dần là đang hồi; xanh là đang chạy; mờ là bị cấm.
  Bấm khi chưa hồi xong thì ô lắc.
- **Góc dưới trái:** máu, số lần hạ và bị hạ, các hiệu ứng đang dính kèm số giây.
- **Trên đầu xe địch:** tên, máu, hiệu ứng. Chỉ hiện khi thấy tận mắt và gần hơn 80 m. Trúng thì số sát thương bật ra bên cạnh.
- **Góc trên phải:** ai hạ ai, bằng gì.
- **Trên xe:** nắp đóng và khiên khi bất tử, cái phao dính trên nóc khi bị trói, xe nhấp nháy trắng khi trúng đòn, bốc khói
  đen khi còn dưới 35% máu, nổ tung khi bị hạ. Mìn của ai mang màu của người đó. Viên poo của Bồn Cầu màu nâu cho mọi người,
  màu của người bắn nằm ở các vòng nó để lại phía sau; trúng xe nào thì xe đó dính vết bẩn 1.5 giây (`effects.md`). Xe khối hộp
  mang màu người chơi; xe đã có mô hình thì giữ màu thiết kế. Dưới gầm mọi xe có vầng sáng màu người chơi (`car-models.md`).
- **Xe chưa có kit** không gắn súng, HUD ghi "Chưa có skill. Nhặt vật phẩm để mượn".

## 4. Công thức (Formulas)

### 4.1 Thứ tự một nhịp

1. Bot nghĩ ra input. Input của người được kiểm lại.
2. Từng xe lái (`car-handling.md` 4.2), rồi từng cặp xe va nhau (4.4), cập nhật lướt và gỡ kẹt.
3. Hiệu ứng trừ một nhịp. Rồi tới vật phẩm: rơi, nằm chờ, được nhặt (`items.md` 4.1).
4. Mìn: trừ giờ, nổ nếu có xe trong tầm.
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

## 5. Thông số chỉnh (Tuning knobs)

Mọi số nằm trong JSON dạng `{ value, min, max, step, label }` và chỉnh được ngay trong game bằng bảng chỉnh số
(`npm run dev`, menu, "Mở bảng chỉnh số").

### 5.1 Luật chung: `data/skills.json`, phần `rules`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| `controlImmunity` | Miễn khống chế sau khi hết khống chế, s | 2.5 | 0–6 | 0.5 |
| `creditTime` | Gây sát thương xong còn được tính hạ gục trong, s | 5 | 1–10 | 1 |
| `pressBuffer` | Bấm sớm vẫn tính, s | 0.15 | 0.02–0.4 | 0.01 |
| `mineArmTime` | Mìn chờ kích hoạt, s | 0.7 | 0–2 | 0.1 |
| `mineLife` | Mìn tồn tại, s | 20 | 5–60 | 5 |
| `mineLimit` | Mìn tối đa mỗi người | 2 | 1–5 | 1 |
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
| `cooldown` | Hồi chiêu, s | 12 | 1–30 | 1 |
| **`defense`: Đậy Nắp** | | | | |
| `duration` | Bất tử, s | 1.5 | 0.3–5 | 0.1 |
| `cooldown` | Hồi chiêu, tính từ lúc mở nắp, s | 16 | 1–40 | 1 |
| **`move`: Xả Nước** | | | | |
| `speed` | Nhân tốc độ tối đa | 1.8 | 1–2.5 | 0.1 |
| `maxTime` | Tàng hình tối đa, s | 10 | 1–20 | 1 |
| `recover` | Khóa skill sau khi hiện hình, s | 0.4 | 0–2 | 0.1 |
| `cooldown` | Hồi chiêu, tính từ lúc hiện hình, s | 8 | 1–30 | 1 |
| `cooldownPerSecond` | Cộng thêm cho mỗi giây tàng hình, s | 2 | 0–5 | 0.5 |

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
| Đậy nắp rồi Xả Nước ngay | Được cả hai. Khiên không hiện ra với người khác. Mìn không làm lộ hình khi còn bất tử |
| Đang tàng hình thì trúng mìn | Mất máu, bị trói, lộ hình, và Xả Nước bắt đầu hồi chiêu từ lúc đó |
| Đang bị trói thì bị húc | Vẫn bị đẩy, rồi hãm lại nếu còn thời gian trói |
| Hiện hình khi đang ở trong lòng xe khác | Hai xe tách ra dần. Trong lúc đó không gây sát thương cho nhau |
| Mìn nằm dưới gầm cầu, xe chạy trên cầu | Không nổ: khác tầng |
| Đứng quay lưng sát tường rồi thả mìn | Mìn nằm ngay dưới đuôi xe |
| Vừa bấm hiện hình vừa giữ chuột | Bắn ngay khi hết 0.4 giây khóa |
| Giữ `Q` từ lúc còn đang hồi | Không tự ra mìn khi hồi xong. Phải nhả rồi bấm lại |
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
- **Client đoán trước** cho xe mình: hồi chiêu, đạn ra khỏi nòng, nắp đóng, tàng hình. Server nói khác thì sửa theo server.
- **Không tua ngược thời gian khi xét trúng đạn.** Xe địch trên màn hình được chạy tiếp tới hiện tại (`car-handling.md` mục
  9), nên chỗ người chơi thấy gần như là chỗ server thấy. Mốc 3 đo lại điều này trước khi tin.
- **Đạn:** gửi một lần lúc bắn (vị trí, hướng, nhịp, loại xe đã bắn), hai bên tự cho bay thẳng.
- **Mìn:** gửi lúc thả và lúc mất. Mìn của địch ở xa hơn 25 m thì không gửi, để bản hack không thấy được.
- **Xe tàng hình:** không gửi vị trí cho người khác (`StateView` của Colyseus). Lúc hiện hình thì gửi như xe vừa dịch chuyển.
- **Gửi cho mọi xe:** máu, danh sách hiệu ứng. **Chỉ gửi cho chủ xe:** hồi chiêu 4 ô và thời gian khóa skill.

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
- **S4. Mìn.** Rơi sau đuôi, trên mặt đất. Kích hoạt sau 0.7 giây. Nổ khi mép xe địch vào trong 1.5 m (±2 cm), ở mọi tốc độ
  từ 5 tới 45 m/s: 8 ST, trói đúng 90 nhịp. Không hại chủ. Hết sau 20 giây. Mìn thứ ba thay mìn cũ nhất của chính người đó.
  Bắn trúng thì nổ, chưa kích hoạt thì chỉ vỡ. Xe trên cầu không kích mìn dưới gầm.
- **S5. Đậy Nắp.** Đúng 90 nhịp không mất máu trước đạn, mìn, đâm xe; không bị trói, không bị chậm; vẫn bị đẩy. Không bắn
  được. Hồi 16 giây từ lúc mở nắp.
- **S6. Khống chế.** Không dính hai cái chồng nhau. Hết cái đầu, đúng 2.5 giây sau mới dính lại được. Làm chậm và lực đẩy
  không bị luật này chặn.
- **S7. Xả Nước.** Chạy 32.4 m/s, đi xuyên xe, không xuyên tường. Tự hết sau 10 giây và chờ 28 giây; trốn 3 giây thì chờ 14.
  Khóa skill đúng 0.4 giây sau khi hiện hình, kể cả khi bị lộ. Đạn thẳng bay xuyên qua; mìn, làm chậm và khống chế làm lộ.
  Hiện hình đè lên xe khác thì tách ra, không thành cú đâm. Không có gì được vẽ quanh xe địch đang ẩn.
- **S8. Hạ gục.** Tính cho người gây sát thương cuối trong 5 giây, quá 5 giây thì không cho ai. Đòn tới sau trong cùng nhịp
  không cướp được. Hai xe hạ nhau trong cùng một nhịp được. Xe bị loại không làm gì và không cản đường. Sân thử: trở lại sau 3 giây, nguyên vẹn, xa xe khác.
- **S9. Bot.** Trúng 50–80% số viên và gây 1.5–4 ST mỗi giây lên người đang chạy (ngắm hoàn hảo thì trúng khoảng 90%). Bot
  không có skill thì đâm. Bot yếu máu biết đậy nắp, biết trốn và biết quay lại. Bot không thấy xe tàng hình. Bia thì không làm gì.

Cùng với tiêu chí 9, 10, 13 và 14 của `car-handling.md`.

### Playwright (game thật trong trình duyệt)

- **S10.** Bằng chuột và phím thật: bắn trúng, đậy nắp, Xả Nước xuyên qua bot, thả mìn trúng bot, rồi hạ được bot.
- **S11.** HUD đúng: số giây hồi chiêu, ô đang chạy và ô bị cấm, hiệu ứng, máu, bảng hạ gục, "Bạn bị hạ" rồi trở lại. Bot
  đang ẩn thì không có tên và tâm ngắm không đỏ.
- **S12.** Mìn có màu của chủ. Khiên không che mất xe. Xe chưa có kit thì HUD nói rõ và chuột không bắn. Mở menu thì trận
  không nhích một nhịp nào, bấm chơi thì chạy tiếp từ đúng chỗ đó.

### Trên máy thật và với người thật

- **S13. Hiệu năng.** 10 xe đánh nhau, 1080p: 95% khung hình dưới 17 ms, không khung nào quá 50 ms, không quá 150 draw call,
  300 nghìn tam giác, 2000 hạt (ngân sách trong brief). Đo trên laptop card tích hợp.
- **S14. Ba người chơi thử,** mỗi người 10 phút với Bồn Cầu và 1 bot "Đánh trả", không ai chỉ gì ngoài menu. Đạt khi câu
  "muốn chơi tiếp" trung bình từ 3.5/5 (điều kiện dừng của brief). Ghi thêm: sau bao lâu mỗi người đã dùng đủ 4 skill, và
  điểm cho hai câu "biết vì sao mình mất máu", "bắn trúng là do mình ngắm". Dưới 3.5 thì sửa cảm giác lái và bắn trước khi
  làm thêm nội dung.

### Kết quả mốc 2 (2026-12-26)

| Tiêu chí | Kết quả |
| --- | --- |
| S1–S9 | Đạt trong Vitest |
| S10–S12 | Đạt trong Playwright |
| S13 | **Chưa kiểm** trên card tích hợp, máy dev không có. Máy dev (RTX 4060 Ti): 99.9% khung hình dưới 17 ms, chậm nhất 33 ms; giả lập CPU chậm 4 lần: 99.8%, chậm nhất 33 ms. Lúc đo có 23–36 draw call, 50–72 nghìn tam giác; code giới hạn 700 hạt |
| S14 | **Chưa kiểm.** Cần ba người chơi thử |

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
- **Ô vũ khí nhặt (chuột phải) và item (`F`):** mốc 4.
