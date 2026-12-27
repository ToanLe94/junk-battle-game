# Hiệu ứng và âm thanh của xe (Effects and sound)

Trạng thái: **đã làm trọn cho 1 xe** (v2.0, 2026-12-27). Bồn Cầu có đủ hiệu ứng hình và âm thanh cho 4 skill, hai loại nộ, máy nổ
và lúc bị hạ. Bản 2.0 theo luật skill mới (yêu cầu 1.3): trap bay, Xả Nước không còn giấu xe, thêm Nộ Chùm. Chín xe còn lại chưa có
kit nên chưa có gì riêng; khi mượn skill qua vật phẩm, chúng dùng hình và âm của skill đó. Kết quả kiểm ở cuối mục 9.

Đọc kèm `skills.md` (luật của 4 skill), `items.md` (vật phẩm và hai loại nộ) và `car-models.md` (mô hình xe). Tài liệu này không đổi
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
| Xả Nước trông thế nào khi không còn giấu xe | Hai luồng nước phụt ra từ đuôi như tên lửa nước, nằm thấp và ở phía sau | Nhìn là biết xe đang tăng tốc, mà không che đường của người lái |
| Nộ Chùm trông thế nào | Vẫn là viên poo của súng, sáu viên cùng lúc với một tiếng nổ to ở đầu nòng. Màu cam, khác màu đỏ của Nộ Khổng Lồ | Đạn vẫn là đạn thường, chỉ nhiều hơn |
| Âm cho phần mới của bản 2.0 | **Chưa gen âm nào thêm.** Dùng lại 18 file cũ ở cao độ và độ to khác | Gen thì tốn credit: hỏi bạn trước |
| Âm thanh nào thuộc "xe Bồn Cầu" | Máy nổ, 4 skill, hai loại nộ, lúc bị hạ. **Chưa làm** âm chung của mọi xe: va chạm, drift, tiếp đất, nhặt vật phẩm, giao diện, nhạc | Bạn yêu cầu bộ âm cho xe Bồn Cầu. Âm chung thuộc mốc 5 |
| Gen âm thanh | 18 file, mỗi âm một lần gen; hai âm hay lặp nhất (bắn, trúng) có 2 bản luân phiên | Tiết kiệm credit. Mỗi lần phát còn lệch cao độ một chút nên không nghe lặp |
| Âm của xe chưa có kit | Im lặng: không máy nổ, không tiếng nổ khi bị hạ | Dùng tạm tiếng của Bồn Cầu cho Chảo hay Tủ Lạnh thì sai chất |

## 1. Tổng quan (Overview)

Hiệu ứng đọc từ mô phỏng, không bao giờ ghi ngược lại. Mỗi nhịp, mô phỏng trả về danh sách sự kiện (bắn, trúng, mìn nổ, bật
skill…). Hai lớp đọc danh sách đó cùng với trạng thái trận đấu:

| Lớp | File | Việc |
| --- | --- | --- |
| Hình | `src/render/battleView.ts` | Vẽ đạn, mìn, khiên, vết bẩn, nước. Hình của đạn từng xe: `shotLooks.ts`. Hình của món đồ khổng lồ: `smashes.ts` |
| Hạt | `src/render/particles.ts`, `fx.ts` | Các mẩu sống ngắn: giọt, khói, vòng, vết, tia nước |
| Hình khối | `src/render/effectShapes.ts`, `shapes.ts` | Mesh của từng loại, mỗi loại một draw call |
| Shader | `src/render/toon.ts` | Chất hoạt hình (mục 3.1) |
| Mặt đất | `src/render/ground.ts`, `carShadows.ts` | Đặt bóng, vòng và vết bẩn nằm theo dốc, hố và mặt cầu (mục 3.9) |
| Tiếng | `src/audio/battleSounds.ts` | Quyết định âm nào, ở đâu, cho ai |
| Phát | `src/audio/soundPlayer.ts`, `sounds.ts` | Web Audio: to nhỏ theo khoảng cách, trái phải theo camera |

Cả hai lớp giữ cùng một luật: **mìn không thấy được thì cũng không nghe được** (mục 3.8).

## 2. Cảm giác hướng tới (Player fantasy)

- Bắn là ném poo vào mặt nhau: buồn cười ngay từ viên đầu tiên, và ai trúng thì thấy rõ mình bị bẩn.
- Mỗi skill có một hình dáng riêng, nhìn bóng là biết: viên poo xoay, cái phao bay như mũi tên, bong bóng xà phòng, hai luồng nước
  sau đuôi.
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

### 3.3 Phao Thông Cống: trap

| Lúc | Thấy gì | Nghe gì |
| --- | --- | --- |
| Bắn ra | Súng giật. Chớp màu người chơi, vòng trắng, nước và bọt văng theo hướng bắn | `toss` |
| Bay | Phao rời xe còn nhỏ và lớn đủ cỡ trong 0.15 giây. Miệng phao đi trước như mũi tên, thân xoay và lắc. Nó để lại vòng màu chủ và giọt nước. Dưới đất có **vòng gạch đứt màu chủ ở đúng chỗ nó sắp rơi**, rộng đúng tầm nổ. Ai cũng thấy | |
| Chạm đất | Miệng phao bẹp xuống rồi nảy lại. Vòng trắng, vương miện nước nhỏ, vài giọt văng | `mineSet` |
| Chờ 0.7 giây | Phao lắc lư. Vòng gạch đứt màu chủ quay và co dần vào | |
| Kích hoạt | Một vòng chạy ra tới đúng tầm nổ, tia lấp lánh. Từ đó: vòng gạch đứt nằm **đúng tầm nổ** 1.5 m, đèn nháy trên cán, cột sáng mảnh nhìn thấy từ xa | `mineArmed` |
| Bắt được xe | Chớp trắng, vương miện nước, hai vòng (trắng rồi màu chủ), giọt nước văng và để lại vết trên đất. Bay trúng xe thì bắt ngay tại chỗ, không cần chạm đất hay chờ | `mineCatch` |
| Đang trói | Cái phao màu chủ hút trên nóc xe địch và nhún theo nhịp, vòng gạch đứt quay dưới gầm | |
| Nhả | Cái phao bật ra, bay lên, xoay và rơi xuống. Vòng trắng và tia lấp lánh | `mineRelease` |
| Bị bắn vỡ khi chưa kích hoạt | Chớp nhỏ, mảnh cao su và ít nước | `mineBreak` |
| Trúng Khiên Vàng khi đang bay | Chớp và vòng vàng. Phao bay về, mang màu của người có khiên; vòng dưới đất dời sang chỗ rơi mới | `mirror` |

Mìn của người khác ở xa hơn 25 m (`mineSight`) thì vẫn thấy lúc bay. Chạm đất rồi thì nó mờ hẳn trong 0.5 giây, không báo kích hoạt và
**không phát tiếng chạm đất, tiếng kích hoạt**.

### 3.4 Đậy Nắp: khiên

| Lúc | Thấy gì | Nghe gì |
| --- | --- | --- |
| Bật | Nắp sập (mô hình xe), chớp trắng chỗ nắp, vòng trắng trên đất. Bong bóng **phồng lên trong 0.2 giây**, hơi quá cỡ rồi co lại | `lidShut` |
| Đang bật | Bong bóng thở nhẹ, vòng sáng trên đất cho biết khiên tới đâu. Giữa bong bóng vẫn trong: nhìn rõ xe | |
| Mình bắn khi đang bật | Đạn và trap bay xuyên qua bong bóng. Bong bóng không sáng lên vì chúng | như thường |
| Chặn một đòn | Bong bóng sáng lên 0.12 giây, vòng gợn ngay chỗ trúng | `deflect` |
| 0.4 giây cuối | Bong bóng **nhấp nháy**: cả hai bên đều biết khiên sắp hết | |
| Hết | Bong bóng vỡ: một vòng ngang thân xe, 12 giọt văng ra. Nắp mở | `lidOpen` |
| Khiên Vàng (có vật phẩm) | Màu vàng, 4 tấm gương bay vòng quanh. Phản đạn thì chớp vàng, vòng vàng và tia lấp lánh | `mirror` |

### 3.5 Xả Nước: chạy bằng nước

| Lúc | Thấy gì | Nghe gì |
| --- | --- | --- |
| Bắt đầu | Thân xe nhún xuống. Xoáy nước 0.6 giây cuộn dưới gầm, vương miện nước ở đuôi, vòng trắng, 18 giọt nước và 7 cụm bọt phụt ra sau | `flush` |
| Đang chạy | Hai luồng nước có sọc xoắn, dài 2.6 m, phụt ra từ hai bên đuôi và rung nhẹ. Phía sau có giọt nước, bọt và vòng gợn; giọt rơi để lại vết ướt. Tất cả thấp hơn 2.2 m và nằm sau xe, nên người lái vẫn thấy đường và tâm ngắm | `water` chạy vòng |
| 0.25 giây cuối | Hai luồng nước cạn dần: ai cũng thấy là sắp hết | |
| Hết | Một cụm bọt, vài giọt và một vòng gợn ở đuôi | không |
| Có vật phẩm Siêu Tốc | Luồng nước to gấp 1.35 lần, 26 giọt lúc bắt đầu, thêm một vòng xanh lá chạy ra | `geyser` thay cho `flush` |

Xe không ẩn đi chút nào: tên, máu, vết bẩn, khiên và mìn của nó vẫn thấy như thường.

### 3.6 Hai loại nộ

Cả hai cho **mọi người** thấy trước thứ sắp bắn ra, nằm sẵn trên nóc, và một vòng sáng màu vật phẩm dưới gầm: đỏ cho Nộ Khổng Lồ, cam
cho Nộ Chùm.

**Nộ Khổng Lồ.** Bồn cầu bay ra với tiếng `hurl`. Vỡ ra: chớp trắng, cột nước 8.5 m, vương miện nước rộng, hai vòng, vũng nước xoáy,
40 giọt để lại vết, 20 mảnh sứ, tia lấp lánh, tiếng `smash`. Chín món đồ còn lại (`items.md` mục 3.4) giữ hiệu ứng cũ, giờ vẽ bằng
shader toon; tiếng vỡ của chúng chưa có.

**Nộ Chùm.**

| Lúc | Thấy gì | Nghe gì |
| --- | --- | --- |
| Sẵn sàng | Sáu viên poo nhỏ xòe trên nóc như quạt bài, nhún nối nhau | |
| Bắn | Một phát nổ to ở đầu nòng: chớp vàng, khói, và một vòng cam bung về phía trước. Súng giật mạnh hơn bắn thường. Nóc xe trống, rồi sáu viên hiện lại từng viên trong lúc chờ | `shot` một lần cho cả chùm, to gấp 1.7 và trầm hơn (×0.7) |
| Bay | Sáu viên poo như thường, tỏa ra từ đầu nòng. Xe có hai nòng thì nổ ở cả hai, và viên nào bay sang bên nào thì ra từ nòng bên đó | |
| Trúng | Như viên thường: mỗi viên một vết bẩn | `splat` |
| Trên màn hình người bắn | Hai vòng cung quanh tâm ngắm, mở rộng đúng bằng chùm đạn ở chỗ đang ngắm | |

### 3.7 Âm thanh

**File.** 18 file MP3 (44.1 kHz, 128 kbps, tổng 350 KB) trong `assets/audio/sfx/`, gen bằng ElevenLabs. Danh sách, câu mô tả và độ
dài của từng âm nằm ở `tools/sfx.json`. `npm run sfx` gen những âm chưa có file; `npm run sfx -- <tên>` gen lại một âm;
`npm run sfx -- --list` chỉ liệt kê, không gửi gì. Âm đã có file thì không bao giờ bị gen lại nếu không gọi tên.

| Âm trong game | File | Dài (s) | To (0–1) | Nghe tới (m) | Khi nào |
| --- | --- | --- | --- | --- | --- |
| `engine` | `toilet-engine` | 3, vòng | 0.30 | 55 | Xe còn sống. Cao độ 0.8–1.78 theo tốc độ |
| `water` | `toilet-drain` | 3, vòng | 0.50 | 60 | Xe đang Xả Nước. Cao độ ×1.35 |
| `shot` | `poo-shot-1`, `-2` | 0.6 | 0.50 | 90 | Mỗi viên rời nòng. Nộ Chùm: một lần cho cả sáu, to ×1.7, cao độ ×0.7 |
| `splat` | `poo-splat-1`, `-2` | 0.8 | 0.70 | 80 | Viên poo làm xe mất máu |
| `splatWall` | hai file trên | 0.8 | 0.36 | 60 | Viên poo trúng tường, đất. Cao độ ×1.25 |
| `deflect` | `shield-deflect` | 0.6 | 0.60 | 80 | Khiên chặn một đòn |
| `mirror` | `mirror-ping` | 0.8 | 0.70 | 80 | Khiên vàng phản đạn |
| `toss` | `hurl-launch` | 0.8 | 0.50 | 80 | Bắn trap ra. Cao độ ×1.6; trap to thì trầm hơn |
| `mineSet` | `plunger-set` | 0.7 | 0.60 | 60 | Trap chạm đất |
| `mineArmed` | `plunger-pop` | 0.5 | 0.22 | 40 | Mìn kích hoạt. Cao độ ×1.7 |
| `mineCatch` | `plunger-catch` | 1.0 | 0.85 | 90 | Mìn bắt được xe. Mìn to thì trầm hơn |
| `mineBreak` | `plunger-pop` | 0.5 | 0.45 | 60 | Mìn bị bắn vỡ. Cao độ ×0.8 |
| `mineRelease` | `plunger-pop` | 0.5 | 0.65 | 70 | Hết trói |
| `lidShut` | `lid-shut` | 1.0 | 0.75 | 80 | Bật khiên |
| `lidOpen` | `lid-open` | 0.7 | 0.60 | 70 | Khiên hết |
| `flush` | `flush-down` | 1.6 | 0.85 | 100 | Bắt đầu Xả Nước |
| `geyser` | `geyser-up` | 1.2 | 0.90 | 110 | Bắt đầu Xả Nước khi có Siêu Tốc |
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

### 3.8 Mìn không thấy thì không nghe

Mìn của người khác nằm xa hơn 25 m thì không thấy được (`skills.md` mục 3.5). Tiếng cũng không được mách chỗ có bẫy:

| Tiếng mìn của người khác | Trong 25 m | Xa hơn |
| --- | --- | --- |
| Bắn ra (`toss`) | có | có |
| Chạm đất (`mineSet`), kích hoạt (`mineArmed`) | có | **không** |
| Bắt được xe, bị bắn vỡ, nhả xe (`mineCatch`, `mineBreak`, `mineRelease`) | có | có |

Luật này đo từ xe của người chơi, không phải từ camera. Mìn của chính mình thì luôn nghe được, trong tầm nghe của từng âm.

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
| `poo` | 1 576 | 96 | Viên đạn của Bồn Cầu |
| `splat` | 404 | 96 | Vết bẩn trên đất, tường và xe |
| `ball` | 180 | 400 | Khói, bụi, bọt |
| `drop` | 80 | 480 | Giọt nước, giọt nâu |
| `crown` | 882 | 24 | Vương miện nước |
| `jet` | 180 | 32 | Cột nước, hai luồng nước sau đuôi |
| `swirl` | 408 | 16 | Xoáy nước, vũng nước |
| `hoop`, `dashes` | 96, 80 | 160, 48 | Vòng nét liền, vòng gạch đứt |
| `glint`, `wisp` | 24, 56 | 120, 64 | Tia lấp lánh, làn mùi |
| `plunger`, `shell` | 608, 1 296 | 40, 12 | Phao, bong bóng |

24 viên poo, 56 vết, 400 giọt, 200 cụm khói và bọt, 12 vương miện, 20 luồng nước và 8 xoáy cùng lúc là 146 nghìn tam giác. Ngân sách
cả khung hình là 300 nghìn. Bản 2.0 phải làm nhẹ viên poo (trước là 2 856) và tách riêng giọt nước, vì nhiều xe cùng có Nộ Chùm thì
trên màn hình có rất nhiều viên.

### 4.2 Giới hạn

| Thứ | Giới hạn | Khi vượt |
| --- | --- | --- |
| Hạt cùng lúc | 700 | Hạt cũ nhất mất |
| Vết bẩn trên đất và tường | 56 | Vết cũ nhất mất |
| Vết bẩn trên một xe | 5 | Vết cũ nhất mất |
| Máy nổ của xe khác | 4 | Chỉ 4 xe gần nhất |

### 4.3 Đo trong trận 10 xe trên Mặt Trăng, máy dev

20 giây mỗi lượt, 1080p, RTX 4060 Ti, có vật phẩm, người chơi giả dùng đủ bốn skill:

| Đo | Bình thường | Giả lập CPU chậm 4 lần | Ngân sách |
| --- | --- | --- | --- |
| Draw call, nhiều nhất | 68 | 77 | 150 |
| Tam giác, nhiều nhất | 230 nghìn | 278 nghìn | 300 nghìn |
| CPU mỗi khung hình | trung vị 1.5 ms, 99% dưới 4.4 ms | trung vị 5.8 ms, 99% dưới 9.9 ms | |
| Khung hình dưới 17 ms | 100% | 100% | 95% |

Cảnh nặng nhất dựng bằng tay, cả 10 xe chen nhau trong hình và cùng đánh:

| Số xe có Nộ Chùm | 0 | 3 | 6 |
| --- | --- | --- | --- |
| Tam giác | 258 nghìn | 284 nghìn | 312 nghìn |

Sáu xe cùng có thì vượt ngân sách 4%. Trong trận gần như không gặp: 10 xe thì mỗi đợt 12 giây chỉ rơi vài món, và năm loại ra đều nhau.

### 4.4 Mức âm đo ở đầu ra (âm lượng 70%)

Không ai nghe được trong lúc kiểm, nên đây là số đo ở ngay trước loa, sau bộ nén, trong một trận thật có 3 bot.

| Lúc | Đỉnh | Trung bình (RMS) lúc to nhất |
| --- | --- | --- |
| Đứng yên, chỉ có máy nổ | 0.09 | 0.01 |
| Chạy hết ga | 0.19 | 0.04 |
| Vừa chạy vừa bắn, bot bắn trả | 0.62 | 0.13 |
| Bắn trap | 0.47 | 0.10 |
| Bật khiên, khiên hết | 0.51 | 0.13 |
| Xả Nước | 0.59 | 0.19 |
| Vừa Xả Nước vừa bắn | 0.60 | 0.12 |
| Nộ Khổng Lồ, giữ chuột | 0.69 | 0.20 |
| Nộ Chùm, giữ chuột | 0.75 | 0.19 |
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
| Trap rời xe nhỏ cỡ nào, lớn đủ cỡ sau bao lâu | `TOSSED`, `TOSS_TIME` trong `battleView.ts` | 0.4 lần, 0.15 s |
| Mìn của người khác rơi ở xa thì mờ hẳn sau | `LOST` trong `battleView.ts` | 30 nhịp |
| Hai luồng nước: dày, dài, to thêm khi có vật phẩm | `JET` trong `battleView.ts` | 0.34 m, 2.6 m, ×1.35 |
| Tiếng của một phát Nộ Chùm | `VOLLEY` trong `battleSounds.ts` | to ×1.7, cao độ ×0.7 |
| Giới hạn hạt và vết | `LIMIT`, `BLOTS` trong `particles.ts` | 700, 56 |
| Bậc sáng, màu bóng đổ, độ dày viền | `toon.ts` | xem mục 3.1 |
| Màu của poo | `POO` trong `palette.ts` | nâu `#b9632c`, viền `#4a2412` |
| Câu mô tả và độ dài từng âm | `tools/sfx.json` | |

## 6. Trường hợp biên (Edge cases)

| Tình huống | Xử lý |
| --- | --- |
| Hai viên của một loạt trúng cùng một xe | Hai vết bẩn, hai tiếng `splat` |
| Viên poo trúng xe đã hết máu trong cùng nhịp | Vẫn vẽ như trúng thường. Không có tiếng, vì không ai mất máu |
| Xe bị bẩn rồi Xả Nước ngay | Vết bẩn vẫn còn đó và mất sau 1.5 giây như thường |
| Bắn trap vào xe ngay trước mũi | Không thấy phao bay: nó bắt luôn. Nghe `toss` rồi `mineCatch` |
| Bị trói khi đang Xả Nước | Xe đứng lại, hai luồng nước vẫn phụt cho hết 3 giây |
| Sáu viên Nộ Chùm trúng cùng một xe | Sáu tiếng `splat` trong một nhịp chỉ giữ một. Xe mang 5 vết, vết cũ nhất mất |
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
- Chỗ trap sắp rơi không cần gửi: máy nào cũng tính ra từ vị trí và vận tốc lúc nó được bắn.
- Luật ở mục 3.8 hiện do máy khách tự giữ. Khi có server (mốc 3), máy khách mới tới không được gửi mìn nằm ở xa (`skills.md` mục 7),
  nên không thể vẽ hay phát gì về nó dù muốn.
- Số ngẫu nhiên của hạt và độ lệch cao độ là của riêng phần hiển thị, không dùng chung bộ sinh số với mô phỏng.

## 8. Phụ thuộc (Dependencies)

- `design/systems/skills.md`: 4 skill, trap bắn ra, mìn chỉ thấy trong 25 m. Đã có.
- `design/systems/items.md`: hai loại nộ, Khiên Vàng, Siêu Tốc. Đã có.
- `design/systems/car-models.md`: đầu nòng, nắp, tài xế của mô hình Bồn Cầu. Đã có.
- ElevenLabs (tài khoản của bạn, khóa `ELEVENLABS_API_KEY`) cho `npm run sfx`. Game lúc chạy không cần mạng: file âm nằm trong repo.
- Web Audio và WebGL 2 của trình duyệt.

## 9. Tiêu chí nghiệm thu (Acceptance criteria)

### Vitest

- **E1. Viên poo.** Đạn của Bồn Cầu vẽ bằng hình poo, màu của chính nó, có vòng màu người chơi nằm phía sau và quay mặt theo
  đường bay. Xe không có hình đạn riêng thì bắn tia sáng. Bị gương phản lại vẫn là viên poo. Mô phỏng báo rõ mỗi viên kết thúc
  ở đâu (xe, vật cứng, hết tầm) và do loại xe nào bắn.
- **E2. Vết bẩn trên xe.** Mỗi viên trúng để lại một vết ở phía viên đạn bay tới. Vết đi theo xe kể cả khi xe bị dời và quay,
  mất sau 1.5 giây. Tối đa 5 vết. Xe trở lại sau khi bị hạ thì sạch.
- **E3. Vết bẩn trên sân.** Bắn xuống đất: vết nằm phẳng đúng chỗ trúng. Bắn vào tường: vết dựng đứng, quay về phía người bắn,
  còn sau 3 giây và mất sau 3.3 giây. Hết tầm: không có vết lơ lửng, chỉ có vết nhỏ trên đất phía xa hơn 45 m.
- **E4. Giới hạn.** Không bao giờ quá 700 hạt và 56 vết. Giọt rơi để lại vết đúng chỗ chạm đất rồi nằm yên.
- **E5. Trap.** Bay miệng đi trước, lớn dần trên đường. Vòng dưới đất nằm đúng chỗ nó sẽ rơi, ai cũng thấy; bị gương bật đi thì vòng
  dời theo. Vòng màu chủ nằm lại phía sau, không vòng nào nằm trên chiếc xe vừa bắn. Chạm đất thì miệng phao bẹp xuống. Vòng gạch đứt
  co dần rồi nằm đúng tầm nổ. Báo kích hoạt đúng một lần. Mìn của người khác ở xa thì mất nửa giây sau khi chạm đất và không báo. Hết
  trói thì cái phao bay đi, mang màu của chủ mìn.
- **E6. Khiên.** Bong bóng phồng lên trong 0.2 giây, nhấp nháy trong 24 nhịp cuối, vỡ thì để lại một vòng. Khiên vàng có 4 gương
  bay cùng một bán kính. Đạn của chính xe đó bay xuyên ra, và bong bóng không sáng lên vì chúng.
- **E7. Xả Nước.** Bắt đầu thì có xoáy nước, vương miện nước và một luồng nước ở mỗi bên đuôi, ai cũng thấy. Xe không ẩn gì: tên, vết
  bẩn, khiên và mìn vẫn như thường, súng vẫn bắn. Lúc chạy, nước nằm thấp và ở sau xe, không che tâm ngắm. Hết đúng lúc skill hết, để
  lại một cụm bọt. Có Siêu Tốc thì luồng nước to hơn và có vòng xanh lá.
- **E17. Hai loại nộ.** Nộ Khổng Lồ có một món trên nóc, Nộ Chùm có đúng số viên sắp bắn. Mỗi loại một vòng màu riêng dưới gầm, ai cũng
  thấy. Một phát Nộ Chùm là một tiếng nổ ở mỗi nòng, sáu viên đang bay, và nóc xe trống rồi đầy lại từng viên. Xe có hai nòng thì viên nào ra
  từ nòng ở phía nó bay tới; xe một nòng thì cả sáu ra từ đó.
- **E8. Hình khối.** Mọi mesh đủ đỉnh, pháp tuyến dài 1, đúng kích cỡ ghi trong code, quay mặt ra ngoài. Viền được đánh dấu cho
  shader toon. Mặt viên poo ở phía trước. Số tam giác trong mức ở mục 4.1. Hình đặc dùng shader toon.
- **E14. Vòng trên dốc.** Ở mọi chỗ trống của cả hai sân, vành của vòng 1–2 m không chìm quá 10 cm, vòng 3.5 m không quá 20 cm. Đất
  phẳng, trên cầu và dưới cầu thì nằm ngang. Càng cao càng bớt nghiêng, từ 1.2 m thì nằm ngang hẳn.
- **E15. Vết và mảnh vỡ.** Vết bẩn nằm dọc theo dốc. Rơi từ trên cầu thì nằm trên cầu, rơi từ dưới gầm thì nằm dưới đất.
- **E16. Bóng xe.** Cách mặt đất đúng 6 cm ở mọi góc, tại 1 500 chỗ trên mỗi sân. Lên dốc cùng xe, dừng ở mép cầu, không leo lên hộp
  hay hông dốc.
- **A1. File âm.** Mỗi âm có đủ file, không file nào thừa, và khớp với `tools/sfx.json`.
- **A2. Đúng âm, đúng lúc, đúng chỗ.** Từng dòng của các bảng ở mục 3.2–3.6.
- **A3. Mìn của người khác.** Đúng bảng ở mục 3.8.
- **A4. Khoảng cách và hướng.** To hết cỡ trong 9 m, giảm đều không có bậc, hết ở cuối tầm. Trái phải theo camera.
- **A5. Máy nổ.** Xe mình và 4 xe gần nhất, cao độ tăng theo tốc độ. Xe bị hạ và xe chưa có âm thì im.
- **A6** (phần không cần trình duyệt). Không có Web Audio thì không phát gì, không lỗi, vẫn ghi lại âm nào được gọi.

### Playwright (game thật trong trình duyệt)

- **E9. Nhìn thấy thật.** Viên poo trên màn hình màu nâu, và không nâu ở chỗ cách nó 1.4 m. Xe địch sạch trước khi trúng, có màu
  nâu trên lưng sau khi trúng, sạch lại sau 2 giây. Một dải ngang qua cái phao (hình tròn) chỉ có 2–3 màu phẳng, không phải dải
  chuyển màu. Ô skill tấn công hiện hình poo, có Nộ Khổng Lồ thì
  đổi sang ngọn lửa, có Nộ Chùm thì thành sáu chấm.
- **E10. Không biên dịch muộn.** Dùng cả 4 skill, bắn xuống đất, trap bay rồi bắt xe, cả năm vật phẩm, hạ một xe: không shader nào
  được dựng sau khi trận bắt đầu, và mọi âm của trận đều được gọi.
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
| E1–E8, E14–E17, A1–A6 | Đạt trong Vitest (cả bộ 341 test) |
| E9–E11, A6–A8 | Đạt trong Playwright (cả bộ 52 test) |
| Test có bắt được lỗi không, bản 2.0 | Nằm trong 131 chỗ cố tình làm hỏng của lần này: `skills.md` mục 9 |
| Test có bắt được lỗi không, bản 1.0 | Cố tình làm hỏng 122 chỗ, từng chỗ một, trong bản sao của dự án: 96 ở tầng luật, hình khối và âm thanh, 26 ở tầng hình và tiếng trong trình duyệt. Lần đầu test bỏ sót 5 chỗ. Xe bị hạ vẫn giữ vết bẩn: code dọn vết ở hai nơi, một nơi thừa; đã bỏ nơi thừa và thêm kiểm "xe trở lại thì sạch". Viên poo màu trắng, và không có vết bẩn trên xe: test hình khi đó đo trúng vòng màu cam và giọt đang bay; đã siết lại. Game không chờ tải xong âm thanh: hóa ra là cách làm tốt hơn (một file âm bị treo không chặn được game), nên đã đổi game theo hướng đó. Vết bẩn sống 60 giây thay vì 1.5: trên hình không khác, vì vết đã trôi xuống gầm xe; tuổi thọ của vết được kiểm ở tầng luật (E2). Chạy lại: 120 chỗ bị bắt, 1 chỗ đã thành cách làm đúng, 1 chỗ không nhìn thấy được |
| E12 | Bảng ở mục 4.3: mọi khung hình dưới 17 ms, kể cả khi giả lập CPU chậm 4 lần. Không shader nào biên dịch muộn. **Chưa kiểm** trên card tích hợp |
| A9 | Đo ở đầu ra trong một trận thật: bảng ở mục 4.4. Mở menu thì đồng hồ âm thanh dừng |
| E13, A10 | **Chờ bạn xem và nghe.** Mình không nghe được âm thanh: chỉ đo được độ dài, độ to và lúc nào có tiếng. Âm nào nghe không đúng thì gen lại riêng âm đó bằng `npm run sfx -- <tên>` |

Chụp lại từng khung hình đầu trận thì lộ một lỗi cũ: trong 1–3 khung đầu, bánh của mọi xe khối hộp nằm chồng ở giữa sân. Đã sửa: shader
của bánh giờ được dựng xong trước khi trận bắt đầu.

Chưa kiểm: trình duyệt khác ngoài Chromium, card tích hợp, loa và tai thật.

## 10. Để sau

- **Âm riêng cho phần mới của bản 2.0:** tiếng bắn trap, một phát Nộ Chùm, luồng nước. Hiện dùng lại file cũ ở cao độ khác. Gen thêm nếu
  bạn nghe thử thấy chưa ổn, chừng 40 credit mỗi giây âm thanh.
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
