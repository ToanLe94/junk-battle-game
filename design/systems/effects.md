# Hiệu ứng và âm thanh của xe (Effects and sound)

Trạng thái: **đã làm trọn cho 1 xe** (v1.0, 2026-12-27). Bồn Cầu có đủ hiệu ứng hình và âm thanh cho 4 skill, đòn nộ, máy nổ và
lúc bị hạ. Chín xe còn lại chưa có kit nên chưa có gì riêng; khi mượn skill qua vật phẩm, chúng dùng hình và âm của skill đó.
Kết quả kiểm ở cuối mục 9.

Đọc kèm `skills.md` (luật của 4 skill), `items.md` (vật phẩm và đòn nộ) và `car-models.md` (mô hình xe). Tài liệu này không đổi
luật nào: mọi thứ ở đây chỉ để nhìn và nghe.

Quy ước: mét, giây. "Nhịp" là một bước mô phỏng, 1/60 giây.

### Chỗ bạn chưa nói rõ, và lựa chọn trong bản này

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Viên đạn hình poo | Dựng bằng khối trong code (4 tầng, chóp cong, mắt, miệng, má hồng), không gen bằng Tripo | Viên đạn nhỏ và bay nhanh, cần ít tam giác và phải ăn shader toon. Không tốn credit |
| Tốc độ đạn | Giữ 120 m/s như cũ | Đổi tốc độ là đổi cách ngắm và sức của bot. Muốn viên poo bay chậm cho dễ nhìn thì chỉnh "Tốc độ đạn" trong bảng chỉnh số |
| Màu người chơi trên đạn | Viên poo màu nâu cho mọi người; **vòng màu người chơi** nằm lại phía sau đường bay | Poo phải nâu mới ra poo. Đuôi lửa thì che mất viên đạn, vì người chơi luôn nhìn đạn của mình từ phía sau |
| Shader toon | Chỉ cho hiệu ứng (đạn, mìn, nước, khói, mảnh vỡ, vật phẩm, món đồ khổng lồ). Thân xe chưa đổi | Bạn yêu cầu shader toon cho hiệu ứng. Toon ramp cho thân xe là việc của mốc 5 (`car-models.md` mục 10) |
| Hậu kỳ (bloom, méo hình) | Không dùng cho hiệu ứng | Nét hoạt hình cần hình khối rõ, không cần quầng sáng. Thêm một lượt vẽ toàn màn hình thì tốn GPU của máy yếu và làm lệch các test đo màu. Từ 2026-12-27 map có bloom riêng, chỉ quanh đèn và ống neon, tắt được: `arenas.md` mục 3.6 |
| Tên skill "Súng Ray Đôi" | Giữ nguyên, chỉ đổi biểu tượng trên HUD thành hình poo | Bạn chưa yêu cầu đổi tên |
| Cột nước lúc trồi lên | Xe người khác có cột nước; **xe của chính mình không có** | Xe mình chạy tiếp ngay, cột nước sẽ đứng chắn giữa xe và camera |
| Âm thanh nào thuộc "xe Bồn Cầu" | Máy nổ, 4 skill, đòn nộ, lúc bị hạ. **Chưa làm** âm chung của mọi xe: va chạm, drift, tiếp đất, nhặt vật phẩm, giao diện, nhạc | Bạn yêu cầu bộ âm cho xe Bồn Cầu. Âm chung thuộc mốc 5 |
| Gen âm thanh | 18 file, mỗi âm một lần gen; hai âm hay lặp nhất (bắn, trúng) có 2 bản luân phiên | Tiết kiệm credit. Mỗi lần phát còn lệch cao độ một chút nên không nghe lặp |
| Âm của xe chưa có kit | Im lặng: không máy nổ, không tiếng nổ khi bị hạ | Dùng tạm tiếng của Bồn Cầu cho Chảo hay Tủ Lạnh thì sai chất |

## 1. Tổng quan (Overview)

Hiệu ứng đọc từ mô phỏng, không bao giờ ghi ngược lại. Mỗi nhịp, mô phỏng trả về danh sách sự kiện (bắn, trúng, mìn nổ, bật
skill…). Hai lớp đọc danh sách đó cùng với trạng thái trận đấu:

| Lớp | File | Việc |
| --- | --- | --- |
| Hình | `src/render/battleView.ts` | Vẽ đạn, mìn, khiên, vết bẩn, nước. Hình của đạn từng xe: `shotLooks.ts`. Hình của đòn nộ: `smashes.ts` |
| Hạt | `src/render/particles.ts`, `fx.ts` | Các mẩu sống ngắn: giọt, khói, vòng, vết, tia nước |
| Hình khối | `src/render/effectShapes.ts`, `shapes.ts` | Mesh của từng loại, mỗi loại một draw call |
| Shader | `src/render/toon.ts` | Chất hoạt hình (mục 3.1) |
| Mặt đất | `src/render/ground.ts`, `carShadows.ts` | Đặt bóng, vòng và vết bẩn nằm theo dốc, hố và mặt cầu (mục 3.9) |
| Tiếng | `src/audio/battleSounds.ts` | Quyết định âm nào, ở đâu, cho ai |
| Phát | `src/audio/soundPlayer.ts`, `sounds.ts` | Web Audio: to nhỏ theo khoảng cách, trái phải theo camera |

Cả hai lớp giữ cùng một luật với `skills.md` mục 3.6: **không gì được làm lộ xe đang tàng hình** (mục 3.8).

## 2. Cảm giác hướng tới (Player fantasy)

- Bắn là ném poo vào mặt nhau: buồn cười ngay từ viên đầu tiên, và ai trúng thì thấy rõ mình bị bẩn.
- Mỗi skill có một hình dáng riêng, nhìn bóng là biết: viên poo xoay, cái phao hút, bong bóng xà phòng, xoáy nước.
- Mọi thứ trông như tranh hoạt hình: mảng màu phẳng, viền đậm, điểm bóng trắng. Không có khói mờ hay quầng sáng nhòe; quầng
  sáng chỉ có quanh đèn neon của map.
- Nhắm mắt vẫn biết chuyện gì vừa xảy ra, và ở phía nào.

## 3. Luật (Rules)

### 3.1 Shader toon cho hiệu ứng

Một shader riêng (`toon.ts`), dùng cho mọi hình khối đặc của hiệu ứng. Mỗi bản sao tự mang vị trí, kích cỡ và màu.

- **Ánh sáng thành bậc.** Chỉ dùng hướng mặt trời của sân. Ba mảng phẳng, mép cứng: tối, vừa, sáng. Mảng tối bắt đầu hơi quá
  nửa khối, nên phần sáng nhiều hơn phần tối.
- **Bóng đổ ngả tím.** Mảng tối giữ 60% đỏ, 55% lục, 78% lam của màu gốc, như bóng trong phim hoạt hình.
- **Điểm bóng trắng** trên thứ gì ướt (nước, poo, sứ). Khói và bụi thì không có.
- **Viền.** Hình ghép từ khối (poo, phao, mảnh vỡ, món đồ khổng lồ) có lớp vỏ lộn ngược màu tối bọc ngoài. Hình tròn trơn
  (giọt, khói, tia nước) lấy viền từ chỗ bề mặt quay đi khỏi mắt. Viền của thứ ướt đậm, của khói nhạt.
- **Hình bị kéo giãn** (giọt nước dài ra theo hướng bay) vẫn bắt sáng đúng.
- **Bong bóng** (khiên) dùng shader thứ hai: trong ở giữa, hai dải cứng ở mép, hai ô sáng như cửa sổ in lên kính, và các vòng
  chạy dọc thân.

Thứ phát sáng (chớp, tia lấp lánh, đạn tia sáng của xe khác) và thứ trong mờ (vòng, cột sáng, làn mùi) không lấy sáng từ mặt
trời nên vẫn dùng vật liệu cũ.

### 3.2 Súng Ray Đôi: viên poo

| Lúc | Thấy gì | Nghe gì |
| --- | --- | --- |
| Rời nòng | Súng giật. Một vòng kem bung ra ở đầu nòng, chớp màu người chơi, vài giọt nâu và tia lấp lánh văng theo hướng bắn | `shot` (2 bản luân phiên) |
| Bay | Viên poo rộng 0.95 m, xoay như con quay và lắc lư, lớn dần trong 3 m đầu. Cứ 2.4 m để lại một vòng màu người chơi, vòng nở ra rồi tan trong 0.08 giây; không vòng nào gần viên poo hơn 1.5 m, để nhìn từ sau không bị che. Giọt nâu rơi dọc đường | |
| Trúng xe | Chớp kem 0.06 giây, vòng kem bung theo mặt xe, 9 giọt nâu văng ra, 3 tia lấp lánh. **Vết bẩn dính lên thân xe** đúng chỗ trúng, đi theo xe, chảy xuống và mất sau 1.5 giây (tối đa 5 vết mỗi xe). Hai làn mùi xanh bốc lên. Giọt rơi xuống đất để lại vết nhỏ 2.2 giây | `splat` (2 bản luân phiên) |
| Trúng khiên | Chớp và vòng màu khiên, giọt nâu văng ngược lại, khiên sáng lên. Không có vết bẩn | `deflect` |
| Trúng tường, đất | Vết bẩn nằm trên chính bề mặt đó, quay đúng hướng, mất sau 3.2 giây. Trúng đất thì có thêm tia nâu vọt lên | `splatWall` (nhỏ hơn, cao hơn) |
| Hết tầm 45 m | Viên poo tan thành 3 giọt, rơi tiếp và để lại vết nhỏ trên đất | không |
| Bị khiên vàng phản lại | Vẫn là viên poo, giờ để lại vòng màu của người phản | `mirror` |

Xe chưa có hình đạn riêng thì bắn **tia sáng màu người chơi** như trước.

### 3.3 Phao Thông Cống: mìn

| Lúc | Thấy gì | Nghe gì |
| --- | --- | --- |
| Thả | Cái phao bật ra và nảy, một vòng trắng và mấy tia nước nhỏ quanh chân | `mineSet` |
| Chờ 0.7 giây | Phao lắc lư. Vòng gạch đứt màu chủ quay và co dần vào | |
| Kích hoạt | Một vòng chạy ra tới đúng tầm nổ, tia lấp lánh. Từ đó: vòng gạch đứt nằm **đúng tầm nổ** 1.5 m, đèn nháy trên cán, cột sáng mảnh nhìn thấy từ xa | `mineArmed` |
| Bắt được xe | Chớp trắng, vương miện nước, hai vòng (trắng rồi màu chủ), giọt nước văng và để lại vết trên đất | `mineCatch` |
| Đang trói | Cái phao màu chủ hút trên nóc xe địch và nhún theo nhịp, vòng gạch đứt quay dưới gầm | |
| Nhả | Cái phao bật ra, bay lên, xoay và rơi xuống. Vòng trắng và tia lấp lánh | `mineRelease` |
| Bị bắn vỡ khi chưa kích hoạt | Chớp nhỏ, mảnh cao su và ít nước | `mineBreak` |

Mìn của người khác ở xa hơn 25 m (`mineSight`) thì không vẽ, không báo kích hoạt và **không phát tiếng thả, tiếng kích hoạt**.

### 3.4 Đậy Nắp: khiên

| Lúc | Thấy gì | Nghe gì |
| --- | --- | --- |
| Bật | Nắp sập (mô hình xe), chớp trắng chỗ nắp, vòng trắng trên đất. Bong bóng **phồng lên trong 0.2 giây**, hơi quá cỡ rồi co lại | `lidShut` |
| Đang bật | Bong bóng thở nhẹ, vòng sáng trên đất cho biết khiên tới đâu. Giữa bong bóng vẫn trong: nhìn rõ xe | |
| Chặn một đòn | Bong bóng sáng lên 0.12 giây, vòng gợn ngay chỗ trúng | `deflect` |
| 0.4 giây cuối | Bong bóng **nhấp nháy**: cả hai bên đều biết khiên sắp hết | |
| Hết | Bong bóng vỡ: một vòng ngang thân xe, 12 giọt văng ra. Nắp mở | `lidOpen` |
| Khiên Vàng (có vật phẩm) | Màu vàng, 4 tấm gương bay vòng quanh. Phản đạn thì chớp vàng, vòng vàng và tia lấp lánh | `mirror` |

### 3.5 Xả Nước: tàng hình

| Lúc | Thấy gì | Nghe gì |
| --- | --- | --- |
| Biến mất | Xoáy nước 0.6 giây cuộn vào lỗ cống, quay càng lúc càng nhanh. Vương miện nước, vòng trắng, 14 giọt bị hút vào tâm. Xe người khác xoay tròn chui xuống | `flush` |
| Đang ẩn (chỉ mình thấy) | Xe mình trong suốt, vòng gạch đứt màu nước dưới gầm, vòng gợn và giọt nước sau đuôi | `drain` chạy vòng; máy nổ nghe như dưới nước |
| Trồi lên (xe người khác) | Cột nước cao 4.6 m có sọc xoắn, vương miện nước, hai vòng, vũng nước xoáy 1.3 giây, giọt văng để lại vết, cột sáng 8 m | `geyser` |
| Trồi lên (xe mình) | Như trên nhưng **không có cột nước và cột sáng** | `geyser` |
| 0.4 giây bị khóa skill | Nước còn nhỏ giọt từ thân xe | |

### 3.6 Nộ: Bồn Cầu Khổng Lồ

Bay ra với tiếng `hurl`. Vỡ ra: chớp trắng, cột nước 8.5 m, vương miện nước rộng, hai vòng, vũng nước xoáy, 40 giọt để lại vết,
20 mảnh sứ, tia lấp lánh, tiếng `smash`. Chín món đồ còn lại (`items.md` mục 3.4) giữ hiệu ứng cũ, giờ vẽ bằng shader toon; tiếng
vỡ của chúng chưa có.

### 3.7 Âm thanh

**File.** 18 file MP3 (44.1 kHz, 128 kbps, tổng 350 KB) trong `assets/audio/sfx/`, gen bằng ElevenLabs. Danh sách, câu mô tả và độ
dài của từng âm nằm ở `tools/sfx.json`. `npm run sfx` gen những âm chưa có file; `npm run sfx -- <tên>` gen lại một âm;
`npm run sfx -- --list` chỉ liệt kê, không gửi gì. Âm đã có file thì không bao giờ bị gen lại nếu không gọi tên.

| Âm trong game | File | Dài (s) | To (0–1) | Nghe tới (m) | Khi nào |
| --- | --- | --- | --- | --- | --- |
| `engine` | `toilet-engine` | 3, vòng | 0.30 | 55 | Xe còn sống. Cao độ 0.8–1.78 theo tốc độ |
| `drain` | `toilet-drain` | 3, vòng | 0.50 | chỉ mình | Xe mình đang ẩn |
| `shot` | `poo-shot-1`, `-2` | 0.6 | 0.50 | 90 | Mỗi viên rời nòng |
| `splat` | `poo-splat-1`, `-2` | 0.8 | 0.70 | 80 | Viên poo làm xe mất máu |
| `splatWall` | hai file trên | 0.8 | 0.36 | 60 | Viên poo trúng tường, đất. Cao độ ×1.25 |
| `deflect` | `shield-deflect` | 0.6 | 0.60 | 80 | Khiên chặn một đòn |
| `mirror` | `mirror-ping` | 0.8 | 0.70 | 80 | Khiên vàng phản đạn |
| `mineSet` | `plunger-set` | 0.7 | 0.60 | 60 | Thả mìn |
| `mineArmed` | `plunger-pop` | 0.5 | 0.22 | 40 | Mìn kích hoạt. Cao độ ×1.7 |
| `mineCatch` | `plunger-catch` | 1.0 | 0.85 | 90 | Mìn bắt được xe. Mìn to thì trầm hơn |
| `mineBreak` | `plunger-pop` | 0.5 | 0.45 | 60 | Mìn bị bắn vỡ. Cao độ ×0.8 |
| `mineRelease` | `plunger-pop` | 0.5 | 0.65 | 70 | Hết trói |
| `lidShut` | `lid-shut` | 1.0 | 0.75 | 80 | Bật khiên |
| `lidOpen` | `lid-open` | 0.7 | 0.60 | 70 | Khiên hết |
| `flush` | `flush-down` | 1.6 | 0.85 | 100 | Biến mất |
| `geyser` | `geyser-up` | 1.2 | 0.90 | 110 | Trồi lên |
| `hurl` | `hurl-launch` | 0.8 | 0.80 | 100 | Ném món đồ khổng lồ |
| `smash` | `toilet-smash` | 1.5 | 1.00 | 130 | Bồn Cầu Khổng Lồ vỡ |
| `wreck` | `toilet-wreck` | 1.6 | 1.00 | 140 | Một xe Bồn Cầu bị hạ |

**Âm theo skill, không theo xe.** Tiếng mìn, khiên và xả nước đi theo skill: xe nào dùng (kể cả mượn qua vật phẩm) cũng phát.
Riêng máy nổ, tiếng bắn, tiếng trúng, tiếng món đồ vỡ và tiếng bị hạ là của từng loại xe (`voiceOf` trong `sounds.ts`).

**Nghe từ đâu.** Tai đặt ở xe của người chơi, quay theo hướng camera.

- To nhỏ: trong 9 m thì to hết cỡ, xa hơn thì giảm theo `9 / khoảng cách`, và tắt dần về 0 ở một phần tư cuối của tầm nghe.
- Trái phải: theo hướng nhìn của camera. Âm cách xe dưới 7 m thì dồn dần về giữa.
- Chuyện xảy ra với **xe của chính mình** (mình bắn, mình trúng đòn, mình bật khiên) thì luôn to hết cỡ và ở giữa.
- Vị trí tính một lần lúc âm bắt đầu. Âm dài nhất 1.6 giây nên không cần dõi theo.

**Phát.**

- Mỗi lần phát, cao độ lệch ngẫu nhiên tới ±5–12% tùy âm, để hai lần liền nhau không giống hệt.
- Cùng một âm lặp lại trong vòng 0.03 giây thì chỉ giữ lần to hơn.
- Máy nổ: xe mình cộng tối đa 4 xe gần nhất. Mỗi máy bắt đầu ở một chỗ khác nhau của vòng lặp.
- Lúc tải, mỗi file được cắt khoảng lặng ở đầu và nâng cho đỉnh âm lên 0.9. File chạy vòng còn được gấp 0.09 giây cuối chồng lên
  đầu để không nghe thấy chỗ nối.
- Trước loa có một bộ nén, để 10 xe bắn cùng lúc không vỡ tiếng.

**Bật, tắt.**

- Trình duyệt chỉ cho phát tiếng sau khi người chơi bấm. Cú bấm "Bấm để chơi" chính là cú bấm đó.
- Mở menu thì trận đứng yên và **mọi âm đứng yên theo**, đóng menu thì chạy tiếp từ đúng chỗ đó.
- Menu có thanh "Âm lượng" (0–100%, mặc định 70%), lưu cùng các cài đặt khác.
- Game không chờ âm thanh tải xong mới chạy: âm nào chưa tới thì chưa phát. File âm nào không tải được thì game vẫn chạy, chỉ
  thiếu âm đó, và console ghi rõ tên.

### 3.8 Không làm lộ xe đang tàng hình

Với người chơi khác, quanh một xe đang ẩn không có gì được vẽ và không có gì được phát, **trừ** chỗ nó biến mất và chỗ nó trồi
lên (`skills.md` mục 3.6).

| Thứ | Người khác | Chính người đang ẩn |
| --- | --- | --- |
| Xoáy nước, tiếng `flush`; cột nước, tiếng `geyser` | có | có |
| Vết bẩn đang dính trên xe | không | có |
| Khiên, vòng trên đất, tiếng `lidShut` và `lidOpen` | không | có |
| Máy nổ | không | có, nghe như dưới nước |
| Vòng gợn, giọt nước sau đuôi, tiếng `drain` | không | có |

Xe đang bị phao giữ thì không thể đang ẩn (bị bắt là lộ, và đang bị trói thì không Xả Nước được), nên tiếng và hình lúc phao nhả
không cần luật riêng.

### 3.9 Nằm theo mặt đất

Map có hố, vành đất, dốc và cầu, nên không gì được nằm ngang giữa trời hay chìm một nửa xuống đất.

- **Bóng dưới xe** và vầng sáng màu người chơi bám theo mặt đất từng điểm một: lượn xuống hố, lên dốc cùng xe. Hết mặt cầu thì hết
  bóng. Bóng không leo lên hộp hay hông dốc bên cạnh xe.
- **Vòng, sóng, vương miện, xoáy nước** là hình phẳng: nghiêng theo độ dốc khớp nhất với tám điểm quanh vành, rồi nhấc lên cho
  miệng hố không nuốt mất vành. Nổ cao hơn mặt đất 1.2 m thì nằm ngang.
- **Giọt và mảnh vỡ** rơi xuống thứ nằm ngay dưới nó: từ trên cầu thì đọng trên cầu, từ dưới gầm thì xuống đất. Vết bẩn nằm dọc
  theo dốc.

## 4. Con số (Formulas)

### 4.1 Hình khối

Mỗi loại là một mesh, vẽ bằng một draw call dù có bao nhiêu bản sao.

| Hình | Tam giác | Tối đa cùng lúc | Dùng cho |
| --- | --- | --- | --- |
| `poo` | 2 856 | 48 | Viên đạn của Bồn Cầu |
| `splat` | 404 | 96 | Vết bẩn trên đất, tường và xe |
| `ball` | 180 | 480 | Khói, bụi, giọt nước |
| `crown` | 882 | 24 | Vương miện nước |
| `jet` | 180 | 12 | Cột nước |
| `swirl` | 408 | 16 | Xoáy nước, vũng nước |
| `hoop`, `dashes` | 96, 80 | 160, 48 | Vòng nét liền, vòng gạch đứt |
| `glint`, `wisp` | 24, 56 | 120, 64 | Tia lấp lánh, làn mùi |
| `plunger`, `shell` | 608, 1 296 | 40, 12 | Phao, bong bóng |

10 viên poo, 56 vết, 480 quả cầu, 12 vương miện, 4 cột nước và 8 xoáy cùng lúc là 152 nghìn tam giác. Ngân sách cả khung hình
là 300 nghìn.

### 4.2 Giới hạn

| Thứ | Giới hạn | Khi vượt |
| --- | --- | --- |
| Hạt cùng lúc | 700 | Hạt cũ nhất mất |
| Vết bẩn trên đất và tường | 56 | Vết cũ nhất mất |
| Vết bẩn trên một xe | 5 | Vết cũ nhất mất |
| Máy nổ của xe khác | 4 | Chỉ 4 xe gần nhất |

### 4.3 Đo trong trận 10 xe (6 xe Bồn Cầu), máy dev

| Đo | Kết quả | Ngân sách |
| --- | --- | --- |
| Draw call | 41–63 | 150 |
| Tam giác | 116–184 nghìn | 300 nghìn |
| Hạt | 132–303 | 700 |
| CPU mỗi khung hình | trung vị 1.2 ms, 99% dưới 2.1 ms | |
| GPU mỗi khung hình | trung vị 1.7 ms, 99% dưới 5.8 ms | |
| Khung hình dưới 17 ms | 99.92–100% | 95% |

Trước khi có hiệu ứng mới (`car-models.md`): CPU 1.1–1.2 ms, GPU 1.6–1.8 ms. Tức là không đổi.

### 4.4 Mức âm đo ở đầu ra (âm lượng 70%)

Không ai nghe được trong lúc kiểm, nên đây là số đo ở ngay trước loa, sau bộ nén, trong một trận thật có 3 bot.

| Lúc | Đỉnh | Trung bình (RMS) |
| --- | --- | --- |
| Đứng yên, chỉ có máy nổ | 0.09 | 0.01 |
| Chạy hết ga | 0.14 | 0.02–0.03 |
| Vừa chạy vừa bắn, bot bắn trả | 0.52 | tới 0.11 |
| Thả mìn | 0.33 | tới 0.10 |
| Bật khiên, khiên chặn đạn, khiên hết | 0.45 | tới 0.12 |
| Xả nước | 0.56 | tới 0.16 |
| Trồi lên | 0.59 | tới 0.16 |
| Mở menu | đứng im, đồng hồ âm thanh dừng | |

Không lúc nào chạm 1.0 (vỡ tiếng).

### 4.5 Credit ElevenLabs

18 lần gen, tổng **20.8 giây** âm thanh, không lần nào phải gen lại. ElevenLabs tính **40 credit mỗi giây** khi đặt độ dài
(trang giá và tài liệu của họ, đọc ngày 2026-12-27), nên bộ âm này tốn khoảng **832 credit**. Để so: gói Free có 10 nghìn credit
mỗi tháng, Starter 30 nghìn, Creator 121 nghìn. Khóa API của dự án không có quyền đọc số dư, nên con số thật chỉ xem được trên
trang ElevenLabs.

Một xe mới cần chừng ấy âm (máy nổ, bắn, trúng, bị hạ, món đồ vỡ, và âm cho skill dùng khuôn mới) thì cũng tốn cỡ 800 credit.

## 5. Thông số chỉnh (Tuning knobs)

Chưa có trong bảng chỉnh số của game: đây là hằng số trong code.

| Thông số | Ở đâu | Giá trị |
| --- | --- | --- |
| To nhỏ, tầm nghe, độ lệch cao độ của từng âm | `src/audio/sounds.ts` | bảng ở mục 3.7 |
| Khoảng cách còn to hết cỡ; khoảng cách âm dồn về giữa | `NEAR`, `WIDE` trong `soundPlayer.ts` | 9 m, 7 m |
| Số máy nổ của xe khác | `ENGINES` trong `battleSounds.ts` | 4 |
| Cỡ viên poo; khoảng cách và tuổi thọ của vòng | `POO_SIZE`, `RING_GAP`, `RING_LIFE` trong `shotLooks.ts` | 0.95 m, 2.4 m, 0.08 s |
| Vết bẩn trên xe: tuổi thọ, số lượng | `STAIN_LIFE`, `STAINS` trong `battleView.ts` | 1.5 s, 5 |
| Khiên nhấp nháy trước khi hết | `WARNING` trong `battleView.ts` | 24 nhịp |
| Giới hạn hạt và vết | `LIMIT`, `BLOTS` trong `particles.ts` | 700, 56 |
| Bậc sáng, màu bóng đổ, độ dày viền | `toon.ts` | xem mục 3.1 |
| Màu của poo | `POO` trong `palette.ts` | nâu `#b9632c`, viền `#4a2412` |
| Câu mô tả và độ dài từng âm | `tools/sfx.json` | |

## 6. Trường hợp biên (Edge cases)

| Tình huống | Xử lý |
| --- | --- |
| Hai viên của một loạt trúng cùng một xe | Hai vết bẩn, hai tiếng `splat` |
| Viên poo trúng xe đã hết máu trong cùng nhịp | Vẫn vẽ như trúng thường. Không có tiếng, vì không ai mất máu |
| Xe bị bẩn rồi Xả Nước ngay | Người khác không còn thấy vết bẩn; chính chủ vẫn thấy |
| Xe bị hạ khi còn vết bẩn | Xe biến mất cùng vết bẩn. Trở lại là xe sạch |
| Viên poo trúng cạnh tường, không rõ mặt nào | Vết bẩn quay ngược hướng viên đạn bay tới |
| Bắn poo vào khiên vàng của xe chưa có kit | Viên poo bay ngược lại vẫn là viên poo, không thành tia sáng |
| Quá nhiều hạt (10 xe, nhiều món đồ vỡ cùng lúc) | Hạt cũ nhất mất trước. Không bao giờ quá 700 |
| 10 xe bắn cùng một nhịp | Cùng một âm trong 0.03 giây chỉ giữ lần to nhất; bộ nén giữ đỉnh dưới 1.0 |
| Người chơi bị hạ | Tai ở lại chỗ xác xe. Máy nổ của mình tắt |
| Vào trận bằng tay cầm, chưa bấm chuột hay phím | Trình duyệt có thể chưa cho phát tiếng. Phím hay nút chuột đầu tiên sau đó sẽ bật |
| Tab bị ẩn hoặc mở menu | Trận dừng, âm dừng |
| Một file âm bị thiếu hoặc hỏng | Game chạy bình thường, thiếu đúng âm đó, console ghi tên file |
| Test tự động (`?manual=1`) | Không tạo đầu ra âm thanh nào; vẫn ghi lại âm nào được gọi để test đọc |

## 7. Mạng (Networking)

Hiệu ứng và âm thanh **không gửi qua mạng**: mỗi máy tự dựng lại từ sự kiện và trạng thái mà server gửi.

- Ba sự kiện mới của viên đạn (`hit`, `spark`, `spent`) kèm loại xe đã bắn (`model`), để máy nào cũng vẽ đúng viên poo. Viên
  đạn trong trạng thái cũng mang `model`.
- Luật ẩn hình ở mục 3.8 hiện do máy khách tự giữ. Khi có server (mốc 3), server không gửi vị trí xe đang ẩn nên máy khách
  không thể vẽ hay phát gì về nó dù muốn.
- Số ngẫu nhiên của hạt và độ lệch cao độ là của riêng phần hiển thị, không dùng chung bộ sinh số với mô phỏng.

## 8. Phụ thuộc (Dependencies)

- `design/systems/skills.md`: 4 skill, luật tàng hình, mìn chỉ thấy trong 25 m. Đã có.
- `design/systems/items.md`: đòn nộ, khiên vàng. Đã có.
- `design/systems/car-models.md`: đầu nòng, nắp, tài xế của mô hình Bồn Cầu. Đã có.
- ElevenLabs (tài khoản của bạn, khóa `ELEVENLABS_API_KEY`) cho `npm run sfx`. Game lúc chạy không cần mạng: file âm nằm trong repo.
- Web Audio và WebGL 2 của trình duyệt.

## 9. Tiêu chí nghiệm thu (Acceptance criteria)

### Vitest

- **E1. Viên poo.** Đạn của Bồn Cầu vẽ bằng hình poo, màu của chính nó, có vòng màu người chơi nằm phía sau và quay mặt theo
  đường bay. Xe không có hình đạn riêng thì bắn tia sáng. Bị gương phản lại vẫn là viên poo. Mô phỏng báo rõ mỗi viên kết thúc
  ở đâu (xe, vật cứng, hết tầm) và do loại xe nào bắn.
- **E2. Vết bẩn trên xe.** Mỗi viên trúng để lại một vết ở phía viên đạn bay tới. Vết đi theo xe kể cả khi xe bị dời và quay,
  mất sau 1.5 giây. Tối đa 5 vết. Xe trở lại sau khi bị hạ thì sạch. Người khác không thấy vết trên xe đang ẩn.
- **E3. Vết bẩn trên sân.** Bắn xuống đất: vết nằm phẳng đúng chỗ trúng. Bắn vào tường: vết dựng đứng, quay về phía người bắn,
  còn sau 3 giây và mất sau 3.3 giây. Hết tầm: không có vết lơ lửng, chỉ có vết nhỏ trên đất phía xa hơn 45 m.
- **E4. Giới hạn.** Không bao giờ quá 700 hạt và 56 vết. Giọt rơi để lại vết đúng chỗ chạm đất rồi nằm yên.
- **E5. Mìn.** Vòng gạch đứt co dần rồi nằm đúng tầm nổ. Báo kích hoạt đúng một lần. Mìn của người khác ở xa thì không vẽ,
  không báo. Hết trói thì cái phao bay đi, mang màu của chủ mìn.
- **E6. Khiên.** Bong bóng phồng lên trong 0.2 giây, nhấp nháy trong 24 nhịp cuối, vỡ thì để lại một vòng. Khiên vàng có 4 gương
  bay cùng một bán kính.
- **E7. Xả Nước.** Chỗ biến mất có xoáy nước cho mọi người. Chỗ xe khác trồi lên có cột nước và cột sáng. Xe mình trồi lên thì
  không có hai thứ đó. Trong lúc ẩn, quanh xe địch không có gì.
- **E8. Hình khối.** Mọi mesh đủ đỉnh, pháp tuyến dài 1, đúng kích cỡ ghi trong code, quay mặt ra ngoài. Viền được đánh dấu cho
  shader toon. Mặt viên poo ở phía trước. Số tam giác trong mức ở mục 4.1. Hình đặc dùng shader toon.
- **E14. Vòng trên dốc.** Ở mọi chỗ trống của cả hai sân, vành của vòng 1–2 m không chìm quá 10 cm, vòng 3.5 m không quá 20 cm. Đất
  phẳng, trên cầu và dưới cầu thì nằm ngang. Càng cao càng bớt nghiêng, từ 1.2 m thì nằm ngang hẳn.
- **E15. Vết và mảnh vỡ.** Vết bẩn nằm dọc theo dốc. Rơi từ trên cầu thì nằm trên cầu, rơi từ dưới gầm thì nằm dưới đất.
- **E16. Bóng xe.** Cách mặt đất đúng 6 cm ở mọi góc, tại 1 500 chỗ trên mỗi sân. Lên dốc cùng xe, dừng ở mép cầu, không leo lên hộp
  hay hông dốc.
- **A1. File âm.** Mỗi âm có đủ file, không file nào thừa, và khớp với `tools/sfx.json`.
- **A2. Đúng âm, đúng lúc, đúng chỗ.** Từng dòng của các bảng ở mục 3.2–3.6.
- **A3. Tàng hình.** Đúng bảng ở mục 3.8. Mìn của người khác chỉ nghe được trong tầm nhìn thấy.
- **A4. Khoảng cách và hướng.** To hết cỡ trong 9 m, giảm đều không có bậc, hết ở cuối tầm. Trái phải theo camera.
- **A5. Máy nổ.** Xe mình và 4 xe gần nhất, cao độ tăng theo tốc độ. Xe bị hạ và xe chưa có âm thì im.
- **A6** (phần không cần trình duyệt). Không có Web Audio thì không phát gì, không lỗi, vẫn ghi lại âm nào được gọi.

### Playwright (game thật trong trình duyệt)

- **E9. Nhìn thấy thật.** Viên poo trên màn hình màu nâu, và không nâu ở chỗ cách nó 1.4 m. Xe địch sạch trước khi trúng, có màu
  nâu trên lưng sau khi trúng, sạch lại sau 2 giây. Một dải ngang qua cái phao (hình tròn) chỉ có 2–3 màu phẳng, không phải dải
  chuyển màu. Ô skill tấn công hiện hình poo, có nộ thì đổi sang ngọn lửa.
- **E10. Không biên dịch muộn.** Dùng cả 4 skill, bắn xuống đất, mìn bắt xe, hai vật phẩm, hạ một xe: không shader nào được
  dựng sau khi trận bắt đầu, và mọi âm của trận đều được gọi.
- **E11. Ngân sách.** 10 xe đánh nhau có vật phẩm: không quá 150 draw call, 300 nghìn tam giác, 700 hạt.
- **A6. File âm.** Trình duyệt đọc được cả 18 file, không thiếu file nào.
- **A7. Bật và dừng.** Chưa bấm thì chưa có âm. Bấm chơi thì chạy. Mở menu thì dừng ngay, kể cả khi chưa kịp vẽ
  khung hình nào. Bấm chơi tiếp thì chạy lại.
- **A8. Âm lượng.** Kéo thanh trong menu thì đổi ngay, tải lại trang vẫn giữ.

### Trên máy thật và với người thật

- **E12. Hiệu năng.** Trận 10 xe trên máy dev vẫn trong ngân sách của brief.
- **A9. Mức âm.** Có tín hiệu thật ở đầu ra khi chơi, không vỡ tiếng.
- **E13, A10. Mắt và tai của bạn.** Viên poo, vết bẩn và ba skill còn lại trông đúng ý. 18 âm nghe đúng việc của chúng.

### Kết quả (2026-12-27)

| Tiêu chí | Kết quả |
| --- | --- |
| E1–E8, A1–A6 | Đạt trong Vitest (58 test mới về hiệu ứng, hình khối và âm thanh; cả bộ 243 test) |
| E9–E11, A6–A8 | Đạt trong Playwright (7 test mới; cả bộ 40 test) |
| E14–E16 | Đạt trong Vitest (9 test mới, làm cùng arena Mặt Trăng) |
| Test có bắt được lỗi không | Cố tình làm hỏng 122 chỗ, từng chỗ một, trong bản sao của dự án: 96 ở tầng luật, hình khối và âm thanh, 26 ở tầng hình và tiếng trong trình duyệt. Lần đầu test bỏ sót 5 chỗ. Xe bị hạ vẫn giữ vết bẩn: code dọn vết ở hai nơi, một nơi thừa; đã bỏ nơi thừa và thêm kiểm "xe trở lại thì sạch". Viên poo màu trắng, và không có vết bẩn trên xe: test hình khi đó đo trúng vòng màu cam và giọt đang bay; đã siết lại. Game không chờ tải xong âm thanh: hóa ra là cách làm tốt hơn (một file âm bị treo không chặn được game), nên đã đổi game theo hướng đó. Vết bẩn sống 60 giây thay vì 1.5: trên hình không khác, vì vết đã trôi xuống gầm xe; tuổi thọ của vết được kiểm ở tầng luật (E2). Chạy lại: 120 chỗ bị bắt, 1 chỗ đã thành cách làm đúng, 1 chỗ không nhìn thấy được |
| E12 | Máy dev (RTX 4060 Ti, 1080p), 20 giây mỗi lượt: 99.92–100% khung hình dưới 17 ms, kể cả khi vật phẩm rơi liên tục và khi giả lập CPU chậm 4 lần (CPU trung vị 5.3 ms). Không shader nào biên dịch muộn trong 1 500 nhịp đổi qua cả 10 xe. **Chưa kiểm** trên card tích hợp |
| A9 | Đo ở đầu ra trong một trận thật: bảng ở mục 4.4. Mở menu thì đồng hồ âm thanh dừng |
| E13, A10 | **Chờ bạn xem và nghe.** Mình không nghe được âm thanh: chỉ đo được độ dài, độ to và lúc nào có tiếng. Âm nào nghe không đúng thì gen lại riêng âm đó bằng `npm run sfx -- <tên>` |

Chưa kiểm: trình duyệt khác ngoài Chromium, card tích hợp, loa và tai thật.

## 10. Để sau

- **Âm chung của mọi xe:** va chạm, drift, tiếp đất, nhặt vật phẩm, giao diện, nhạc, giọng phát thanh viên. Mốc 5, hỏi trước khi
  gen.
- **Âm và hình đạn riêng cho 9 xe còn lại,** cùng tiếng vỡ của 9 món đồ khổng lồ: làm cùng kit của từng xe (mốc 5 và 6).
- **Toon ramp và rim light cho thân xe:** mốc 5.
- **Đưa các hằng số ở mục 5 vào bảng chỉnh số** khi có người chơi thử thấy cần chỉnh.
- **Hiệu ứng toàn màn hình** (khung hình va chạm khi trúng đòn nộ, vệt tốc độ lúc Xả Nước): cân nhắc sau buổi chơi thử.
- **Âm thanh khi có mạng:** phát theo sự kiện server gửi, kèm đoán trước cho xe mình (mốc 3).

## 11. Làm hiệu ứng và âm thanh cho một xe mới: các bước

1. **Hình đạn.** Thêm một mục vào `SHOT_LOOKS` trong `src/render/shotLooks.ts`: vẽ lúc bay, lúc rời nòng, lúc trúng xe, trúng
   khiên, trúng tường, hết tầm. Cần mesh mới thì dựng trong `effectShapes.ts` và đăng ký trong `shapes.ts`.
2. **Giọng của xe.** Thêm một mục vào `VOICES` trong `src/audio/sounds.ts` (máy nổ, bắn, trúng, vỡ, bị hạ), thêm các âm vào
   `SOUNDS`.
3. **Gen âm.** Thêm câu mô tả và độ dài vào `tools/sfx.json`, chạy `npm run sfx`. Tốn credit: hỏi trước nếu là cả loạt xe.
4. **Skill dùng khuôn mới** (tia, vùng, đòn cận chiến…): vẽ trong `battleView.ts`, gọi âm trong `battleSounds.ts`, cả hai theo
   luật ở mục 3.8.
5. **Test.** Chạy `npm test`. Test A1 sẽ báo nếu thiếu file hoặc thừa file; E10 sẽ báo nếu có shader biên dịch muộn.
