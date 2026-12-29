# Arena: map và cách đưa map vào game (Arenas)

Trạng thái: **Mặt Trăng và Sao Mộc đã vào game** (v2.0, 2026-12-29). Người chơi chọn sân trong menu; ai chưa chọn thì vào Mặt Trăng.
Sân thử cũ vẫn còn ở `?arena=testTrack`. Ba arena còn lại trong brief chưa làm. Kết quả kiểm ở cuối mục 7.

Đọc kèm `car-handling.md` (mục 3.11: các khối xe đụng được, mục 4.3: va chạm) và `effects.md` (bóng và vòng nằm trên dốc).

Quy ước: mét, giây, độ. x là đông, z là bắc, y là lên. Hướng 0° nhìn về bắc, tăng là quay sang phải.

### Chỗ bạn chưa nói rõ, và lựa chọn trong bản này

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Map dựng bằng gì | Script Blender trong repo (`tools/arena/`), không gen bằng Tripo | Bạn muốn thử Blender trước. Sửa một con số là dựng lại cả map trong 15 giây, không tốn credit |
| Ai quyết định chỗ va chạm | `data/arenas.json`. Blender và luật chơi cùng đọc file đó | Hình và chỗ va chạm không thể lệch nhau. Sửa JSON mà quên dựng lại map thì test báo đỏ |
| Bố cục | Theo ảnh mẫu, nên **không đối xứng** | Brief muốn đối xứng để công bằng. Ảnh bạn duyệt thì mỗi góc một khác. Bù lại, mọi xe xuất phát cách tâm bằng nhau và đều có đường trống |
| Vành đá giữa sân | Cao 2.2 m, thoải hai bên, xe chạy qua được | Trong ảnh là một vòng đá gồ ghề. Dựng thành tường thì giữa sân thành ngõ cụt |
| Hai cổng của rào | Đóng bằng tia laser đỏ | Trong ảnh có hai chỗ hở. Xe không ra ngoài được, nên phải nhìn là biết |
| Hai cầu và dốc | Cầu cao 4.6 m, gầm 4 m. Dốc 24.5° có ván bít hai bên. Dốc giữa sân bít kín, không chui được | Gầm 4 m là mức thấp nhất của `car-handling.md`. Dốc hở bên dưới thì xe trông như chui lọt mà lại đụng |
| Trọng lực | 20 m/s² như sân thử | Brief: chỉ bật trọng lực thấp khi đã có arena thứ hai |
| Bloom | Chỉ quanh đèn và ống neon, tắt được trong Cài đặt | Sáng nhòe cả màn hình thì mất nét hoạt hình và che xe |
| Vật che xe | Thứ gì che xe thì mờ đi. Tủ lạnh, lò nướng, máy giặt còn đẩy camera lại gần xe | Ba món đó to hơn khoảng cách từ camera tới xe. Không đẩy thì camera lọt vào trong và màn hình tối đen |

Riêng cho **Sao Mộc**, sân treo trên trời:

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Rơi khỏi sân | Bị hạ. Ai đẩy, đâm hay bắn trúng xe đó sau cùng trong 5 giây thì được tính hạ gục; không có ai thì không ai được điểm | Đúng luật tính hạ gục trong brief. Rơi mà không mất gì thì mép sân chẳng để làm gì |
| Khiên và bất tử | Không cứu được xe đã rơi | Nếu cứu được thì xe treo lơ lửng dưới mây |
| Tự cứu | Còn cứu được khi chưa rơi quá 14 m: chiêu bay hoặc nhảy đưa xe lên lại sàn thì sống | Chiêu di chuyển có thêm một cách dùng, người chơi có hơn một giây để kịp nghĩ |
| Đẩy nhẹ không mất máu | Vẫn tính công, nhưng chỉ trên sân hở | Ủi từ từ ra mép là cách chơi hay của sân này |
| Cổng phía nam | Đóng bằng tường năng lượng màu cam | Trong ảnh là đường vào sân, bên ngoài chỉ có một con dốc cụt |
| Bố cục | Sàn, cầu, cột và rào năng lượng đúng như ảnh Blender bạn đã duyệt. 41 trong 126 món nhỏ (thùng, rào bê tông, thùng phuy) dời đi, đa số dưới 3 m, xa nhất 11 m | Đứng ở chỗ cũ thì giữa chúng có những khe giữ xe lại, hoặc chắn lối lên cầu |
| Điểm xuất phát | Cách tâm 42 m, mỗi xe xoay về phía có đường trống | 46 m như Mặt Trăng thì đứng sát mép; nhìn thẳng vào tâm thì trước mặt là khoảng không |
| Tiếng rơi vào mây | Dùng lại tiếng hơi nước đã có, hạ giọng | Không tốn credit. Muốn tiếng riêng thì gen sau |

## 1. Tổng quan (Overview)

Một arena rộng khoảng 120 m, thuộc một trong hai kiểu:

- **Có đất** (Mặt Trăng, sân thử): lòng chảo có tường ngoài, địa hình, và những món đồ đứng trên đó.
- **Hở** (Sao Mộc): những sàn treo trên trời, nối nhau bằng cầu. Ngoài sàn và cầu không có gì cả (mục 3.8).

Kiểu nào cũng gồm hai nửa:

| Nửa | Ở đâu | Ai đọc |
| --- | --- | --- |
| **Luật:** địa hình, khối va chạm, điểm xuất phát, bệ rơi đồ | `data/arenas.json` | `src/game/arena.ts`, và script Blender |
| **Hình:** mọi thứ nhìn thấy | `assets/arenas/<id>.glb` | `src/render/arenaModel.ts` |

Hình không bao giờ tham gia va chạm. Arena chưa có file hình, hoặc file không tải được, thì game vẽ thẳng các khối va chạm và
vẫn chơi được.

```
data/arenas.json ──► tools/arena/ (Blender) ──► assets/arenas/<id>.glb ──► hình trong game
        └──────────────────► src/game/arena.ts ──► xe, đạn, bot, camera
```

## 2. Cảm giác hướng tới (Player fantasy)

- Bãi phế liệu trên Mặt Trăng: đồ gia dụng to hơn cả nhà, rỉ sét, cắm xiên xuống đất, Trái Đất treo trên trời đen.
- Lạc đường thì nhìn lên: tủ lạnh ở giữa, lò nướng phía nam, máy giặt phía tây, ba cây thông cống ở ba góc.
- Đang bị đuổi thì luôn có chỗ để chạy: chui gầm cầu, vọt qua vành đá, vòng sau tủ lạnh.
- Nền xám dịu, rào neon rực quanh rìa. Xe và đạn vẫn là thứ sáng nhất.

Sao Mộc:

- Bến cảng treo giữa biển mây cam. Mép sàn nào không có rào là chỗ để ủi người khác xuống, và cũng là chỗ để mình rơi.
- Cầu là cổ chai: qua cầu là lộ mặt, nhưng không có đường nào khác.
- Lạc đường thì nhìn ba cột sét ở bắc, nam và đông nam; sàn giữa cao hơn sáu sàn kia.

## 3. Luật (Rules)

### 3.1 Mặt Trăng có gì

Con số từng món nằm trong `data/arenas.json`, mục `moon`: 52 món đồ, 109 khối va chạm.

| Phần | Chi tiết |
| --- | --- |
| Tường ngoài | Bán kính 60, rào neon cam và xanh, hai cổng laser đỏ |
| Bờ | Từ 49 m ra tới rìa, đất dâng lên 3 m |
| Giữa sân | Vành đá bán kính 13, cao 2.2, có 5 tảng đá trên lưng. Trong vành là tủ lạnh cao 13.4 m, cửa mở hé |
| Hố thiên thạch | 6 hố, bán kính 4–11.5, sâu 0.8–1.9, có gờ 0.25–0.3 m |
| Món to | Lò nướng nằm trong hố phía nam, máy giặt phía tây, ba cây thông cống cắm trong hố |
| Đường trên cao | Hai cầu có lan can (tây bắc, đông bắc) và một dốc kín (đông nam) |
| Chỗ nấp | 9 rào bê tông quanh vành đá, 7 thùng gỗ, 6 đống gạch, 7 chồng lốp, 7 tảng đá, 2 đoạn ống |
| Bệ rơi đồ | 8 bệ: 4 bệ cách tâm 21–30 m, 4 bệ cách tâm 37–44 m, một bệ nằm dưới đáy hố |
| Xuất phát | 10 điểm cách tâm 46 m, nhìn vào tâm |

### 3.2 Quy tắc bố cục

Mọi arena, kể cả sân thử, phải theo. Test kiểm hết (mục 7). Sân hở có thêm vài điều ở mục 3.8.

- Mặt chạy được dốc tối đa 25°. Chỗ dốc nhất của Mặt Trăng là 24.9°, ở lưng vành đá.
- Dưới cầu có ít nhất 4 m. Ống thì 3.75 m: vừa đủ cho xe cao nhất chui qua.
- Chân dốc nằm trên mặt đất, đầu dốc nối đúng mặt cầu. Mọi xe qua được mọi cầu từ đứng yên, cả hai chiều, không vấp.
- Mỗi điểm xuất phát trống, có 8 m đường thẳng phía trước, cách điểm bên cạnh hơn 20 m.
- Quanh mỗi bệ rơi đồ trống 3 m.
- **Không có chỗ kẹt.** Xe rơi vào bất cứ đâu cũng tự chạy ra được, không cần bấm `R`. Hai mặt phẳng song song thì hoặc chạm nhau,
  hoặc cách nhau từ 3.2 m: hẹp hơn thì xe rơi ngang vào khe là mắc lại.
- Dưới 200 món đồ. Hơn thì phải tăng `MOST_THINGS` trong `src/render/arenaToon.ts`; mỗi món tốn một chỗ trong bộ nhớ của shader.

Địa hình (hố, gờ, vành, bờ) và các loại khối: `car-handling.md` mục 3.11.

### 3.3 Hình phải khớp luật

- Mặt đất nhìn thấy lệch mặt đất xe chạy dưới 4 cm.
- Món đồ: 95% bề mặt trong tầm xe lệch khối va chạm dưới 0.35 m, chỗ lệch nhất dưới 0.8 m (dây điện của tủ lạnh). Ngược lại,
  chỗ nào xe đụng được thì phải có thứ để thấy ở gần đó.
- Khối của ba món to phải bọc hình tới tận nóc. Xe không lên tới đó, nhưng camera bay ở tầm ấy và chỉ biết tránh khối.
- Bề rộng của một hàng rào năng lượng (`wide`) tính cả hai cột của nó.
- Thứ không có trong luật thì không được cản đường: sỏi, tia lửa điện của tủ lạnh, đá và cột đèn ngoài rào.

### 3.4 Vẽ map

Giống ảnh Blender bạn đã duyệt, cùng một bộ số ánh sáng. Mỗi sân có bộ số riêng trong `src/render/arenaTones.ts`. Dưới đây là Mặt
Trăng; Sao Mộc khác ở đâu thì xem mục 3.7.

- **Ánh sáng ba bậc** như xe hoạt hình: tối, vừa, sáng, mép cứng. Hướng mặt trời giống mọi hiệu ứng khác.
- **Bóng đổ tính một lần** lúc tải map, vì mặt trời và đồ đạc không bao giờ dời. Mặt đất giữ bóng của nó trong một ảnh riêng.
- **Viền đen** dày khoảng một điểm ảnh ở xa, dày hơn một chút khi lại gần.
- **Bốn ảnh:** mặt đất, bụi (lặp lại mỗi 12 m để nhìn gần vẫn có hạt), vết bẩn của ba món máy, Trái Đất.
- Mọi thứ cùng loại là một mesh, nên cả map chỉ tốn khoảng mười draw call.
- **Bóng dưới xe, vòng sóng, vết bẩn** bám theo mặt đất: nằm nghiêng trên dốc, lượn xuống hố, dừng ở mép cầu (`effects.md`).

### 3.5 Vật che xe

- Mọi thứ nằm giữa camera và xe mờ còn 22% trong khoảng 0.2 giây, kể cả viền của nó. Hết che thì hiện lại.
- Ba món to của Mặt Trăng, thùng chồng hai tầng trở lên của Sao Mộc (`blocksCamera` trong JSON) và tường ngoài còn đẩy camera lại gần
  xe, sát tới đâu cũng được. Camera không bao giờ lọt vào trong hay ra sau lưng chúng. Khi nó sát quá thì không thấy xe mình, nhưng luôn
  thấy sân.
- Lan can cầu (`open`) không che gì: mắt và đạn xuyên qua, xe thì không. Khi cầu mờ thì lan can mờ theo. Camera nằm ngay trong lan
  can thì cả cầu mờ.

### 3.6 Đèn neon tỏa sáng (bloom)

- Chỉ đèn và ống neon tỏa sáng: rào, cổng laser, đèn pha, đèn trong tủ lạnh, màn hình máy giặt. Không thứ gì khác bị nhòe.
- Ánh sáng bị che đúng cách: xe hay tủ lạnh đứng trước rào thì che quầng sáng sau lưng nó.
- Có công tắc trong Cài đặt: "Đèn neon tỏa sáng (tắt đi nếu máy chạy chậm)". Tắt thì ống neon vẫn sáng, chỉ mất quầng.
- Xem thử không cần vào menu: `?glow=0`.
- Trên Sao Mộc là rào năng lượng, ba cột sét, mũi tên trên sàn và vạch sáng trên cầu.

### 3.7 Sao Mộc có gì

Con số từng món nằm trong `data/arenas.json`, mục `jupiter`: 7 sàn, 12 cầu, 126 món đồ.

| Phần | Chi tiết |
| --- | --- |
| Sàn giữa | Đa giác rộng 26 m, cao 1.36 m, có 9 rào bê tông và 2 bệ rơi đồ |
| Sáu sàn ngoài | Mỗi sàn rộng 33 m, tâm cách giữa sân 43.5 m, mặt sàn ở độ cao 0. Xa nhất cách tâm 60 m |
| Cầu | Rộng 8.6 m, lan can 1.05 m. Sáu cầu từ sàn giữa ra (thoải, lên 1.36 m), sáu cầu nối các sàn ngoài thành vòng |
| Rào năng lượng | 19 tấm cao 4.8 m ở phía ngoài. Tấm màu cam chắn cổng phía nam. Phía trong và cạnh các cầu để hở |
| Chỗ nấp | 43 chồng thùng từ một tới ba tầng, 51 rào bê tông, 4 thùng phuy, một đống sắt vụn |
| Cột sét | Ba cột cao 14 m: bắc, nam, đông nam |
| Bệ rơi đồ | 8 bệ: 2 ở sàn giữa, 6 sàn ngoài mỗi sàn một bệ |
| Xuất phát | 10 điểm cách tâm 42 m, trên sáu sàn ngoài, mỗi xe xoay về phía có đường trống |

**Vẽ.** Vẫn là ba bậc sáng, bóng đổ tính một lần, viền đen. Khác Mặt Trăng ở chỗ:

- Mặt quay về phía mây nhận thêm một bậc sáng phụ, vì mây hắt sáng lên.
- Càng xa thì ngả sang màu không khí, càng sâu thì chìm vào mây.
- Bầu trời là một ảnh trên mái vòm, cộng 115 tấm mây có chiều sâu thật. Mây nhìn xuyên qua được, nên được sắp từ xa tới gần mỗi khi
  camera dời.
- Rào là tấm sáng hình tổ ong. Tia sét ở ba cột và dưới sàn chớp tắt.
- Sáu ảnh: vết mòn, thép, vết ố, cáu bẩn, bầu trời, mây. Thùng gỗ được sơn bằng ảnh, không dựng từng thanh.

### 3.8 Sân hở và rơi khỏi sân

**Bố cục.** Thêm vào mục 3.2:

- Sàn là đa giác lồi (`floors`), cầu nối hai sàn (`bridges`). Cầu tự tìm mép của hai sàn và tự dốc nếu hai sàn cao thấp khác nhau, nên
  không có khe và không có bậc.
- Điểm xuất phát và bệ rơi đồ có ít nhất 3 m sàn quanh mình.

**Rơi.**

- Xe rời mép thì rơi như mọi cú rơi khác. Chưa sâu quá 14 m (`fallDepth`, khoảng 1.2 giây) mà bay hoặc nhảy lên lại được thì không sao.
- Sâu tới 14 m là bị hạ: mất hết máu còn lại, dù đang có khiên hay bất tử. Hồi sinh như mọi lần bị hạ.
- **Tính hạ gục:** người gây sát thương hoặc đẩy trúng xe đó sau cùng, trong vòng 5 giây (`creditTime`). Đẩy nhẹ cũng tính.
- Mìn, trap và vật phẩm rơi ra ngoài sàn thì mất. Đạn bay qua khoảng trống bình thường, và chui được dưới gầm cầu.
- `R` không bao giờ đặt xe sát mép: phải còn 1.5 m sàn quanh xe.

**Nhìn và nghe.**

- Camera ngửa xuống nhìn theo xe đang rơi, trừ khi bật "Giảm chuyển động". Trở lại sàn thì camera về chỗ cũ.
- Bị hạ rồi xe vẫn rơi tiếp 0.8 giây, vừa rơi vừa lộn, rồi mây khép lại trên nó. Không có vụ nổ. Người khác thấy một cột sáng màu của xe
  đó vọt lên khỏi mép.
- Tiếng vang lên khi mây khép lại, không phải tiếng xe vỡ.
- Bảng tin ghi "… rơi khỏi sân", hoặc "… hạ …" nếu có người được tính.

**Bot.** Đi từ sàn này sang sàn kia theo đường cầu ngắn nhất. Tới gần mép thì phanh lại, không drift, và không nhảy nếu chỗ đáp không có
sàn. Bị đẩy mạnh thì vẫn rơi, và đang rơi mà có chiêu bay hoặc nhảy thì dùng.

### 3.9 Chọn sân

- Menu có hai ô ảnh dưới nút chơi. Bấm ô kia thì trang tải lại ở sân đó, và lần sau mở game vẫn vào sân đó.
- `?arena=<id>` trong địa chỉ thắng lựa chọn đã lưu, nên gửi link là gửi luôn cả sân.
- **Chơi mạng:** phòng thuộc về sân lúc nó được tạo. "Chơi nhanh" chỉ ghép với người cùng sân. Nhập mã của phòng ở sân khác thì trang tự
  mở sân đó, bấm vào phòng là xong.
- Sân thử không có trong menu và không chơi mạng được.

## 4. Con số (Formulas)

### 4.1 Địa hình

Độ cao của đất tại một điểm là tổng của các phần sau. `d` là khoảng cách tới tâm của phần đó.

| Phần | Độ cao | Dốc nhất |
| --- | --- | --- |
| Hố bán kính `R`, sâu `D` | `−D/2 · (1 + cos(π·d/R))` | `π·D/(2R)` |
| Vành hoặc gờ cao `h` ở bán kính `R`, chân rộng `w` | `h · (1 − t²)²` với `t = (d − R)/w` | `1.54 · h/w` |
| Bờ cao `h`, từ `a` tới `b` | `h · t² · (3 − 2t)` với `t = (d − a)/(b − a)` | `1.5 · h/(b − a)` |

Ví dụ: vành đá cao 2.2, chân rộng 7.3: `1.54 × 2.2 / 7.3 = 0.464`, tức 24.9°.

`src/game/arena.ts` và `tools/arena/moon.py` tính cùng công thức này. Sửa một bên thì phải sửa cả hai; test so hai bên.

Sân hở không có địa hình: ngoài sàn và cầu, đất tính là sâu 100 m (`BOTTOM`), tức sâu hơn mọi thứ rơi được trước khi biến mất. Bị hạ sau
`√(2 × 14 / 20) = 1.18` giây kể từ lúc rời mép.

### 4.2 Ngân sách

| | Mặt Trăng | Sao Mộc | Mức cho phép |
| --- | --- | --- | --- |
| Tam giác trong file | 59 152 | 36 174 | 60 000 |
| Dung lượng file | 2.97 MB, trong đó ảnh 0.85 MB | 2.61 MB, trong đó ảnh 1.14 MB | 3.5 MB |
| Draw call, map và một xe | 29 | 28–32 | |
| Draw call, 10 xe đánh nhau, lúc nặng nhất | 99 | 103 | 150 (brief) |
| Tam giác, 10 xe đều là mô hình, đủ mười kit, lúc nặng nhất | 278 nghìn | 285 nghìn | 300 nghìn (brief) |

Đo trong trận thật: Mặt Trăng ngày 2026-12-28, Sao Mộc ngày 2026-12-29. Riêng Mặt Trăng chiếm khoảng 97 nghìn tam giác, Sao Mộc khoảng 87
nghìn. Rủi ro ghi ở bản trước đã xảy ra: mười xe đều là mô hình thì có 5–9% khung hình vượt 300 nghìn. Vì vậy xe ở xa giờ được vẽ bằng
khoảng nửa số tam giác (`car-models.md` mục 3.6), và không khung hình nào vượt nữa. Dồn cả mười xe cùng 700 hạt vào một khung hình bằng tay
thì Mặt Trăng có một chỗ phía nam còn tới 324 nghìn; trong trận thật chưa gặp.

## 5. Trường hợp biên (Edge cases)

| Tình huống | Xử lý |
| --- | --- |
| File hình không có, tải lỗi, hoặc hỏng giữa chừng | Dọn những gì đã dựng, vẽ khối va chạm thay thế, ghi lý do ra console. Luật không đổi |
| Card đồ họa không vẽ được bóng sau 30 giây | Như trên |
| Hai vật cùng che xe | Cả hai cùng mờ |
| Xe tựa lưng vào vật to hoặc tường ngoài | Camera tiến tới sát trên đầu xe |
| Vật to nằm sau lưng xe mà thấp hơn camera (lò nướng) | Camera bay trên nóc nó, và nó mờ đi như cầu |
| Camera ở trong một vật (chui qua ống) | Tâm ngắm bắt đầu nhìn từ phía sau vật đó, không dính vào nó |
| Vòng sóng nổ ở mép cầu | Nằm phẳng theo mặt cầu. Bóng xe thì cắt ở mép cầu, không rơi xuống đất |
| Hai xe đẩy nhau rồi cùng rơi | Cùng bị hạ, và xe nọ được tính hạ xe kia |
| Rơi sát vách sàn, chưa đủ sâu để bị hạ | Vách sàn đẩy xe ra. Không xe nào chui được xuống dưới sàn |
| Bay từ dưới lên, ngay dưới một cây cầu | Nóc xe chạm gầm cầu thì dừng ở đó. Phải lái ra ngoài hông cầu mới lên được |
| Đang rơi thì hết giờ bay, hay bị trói | Rơi tiếp như thường |
| Bánh xe thò ra ngoài mép | Xe đứng vững chừng nào tâm xe còn trên sàn |
| Địa chỉ có `?arena=` lạ | Mở sân đã chọn lần trước |
| Đổi kích thước cửa sổ | Quầng sáng tính lại cỡ, không nháy |
| Sửa `data/arenas.json` mà chưa dựng lại map | Game vẫn chạy với luật mới, hình cũ. Test báo đỏ |

## 6. Mạng và phụ thuộc (Networking, Dependencies)

- Arena cố định suốt trận, nên không gửi gì về nó qua mạng. Server đọc cùng `data/arenas.json`, không cần file hình. Mỗi phòng nhớ sân lúc
  được tạo; các sân chơi mạng được liệt kê ở `ARENAS` trong `src/net/lobby.ts`. Vào nhầm sân thì server từ chối bằng mã 409, kèm tên
  sân của phòng (`network.md` mục 3.7).
- **Chỉ server nói xe nào đã rơi.** Máy người chơi thấy xe rơi ngay, nhưng không tự loại ai: gói tin tới sau có thể nói xe đó đã kịp lên lại.
- `design/game-brief.md`: ngân sách, các arena. `car-handling.md`: khối va chạm, độ dốc. `items.md`: bệ rơi đồ. `effects.md`: hình và tiếng
  lúc rơi.
- Blender 4.5 LTS dựng Mặt Trăng, Blender 5.3 dựng Sao Mộc. Game và test không cần Blender.
- Code phần luật: `src/game/arena.ts` (đất, sàn, cầu, tia), `roads.ts` (đường đi giữa các sàn cho bot), `damage.ts` (bị hạ vì rơi).
- Code phần hình: `src/render/arenaFile.ts` (đọc file), `arenaModel.ts` (dựng và làm mờ), `arenaTones.ts` (ánh sáng của từng sân),
  `arenaToon.ts` (shader), `arenaAir.ts` (bầu trời, mây, rào năng lượng, sét), `sunlight.ts` (bóng), `neonGlow.ts` (quầng sáng),
  `ground.ts` (đặt đồ nằm theo dốc), `sinking.ts` (xe chìm vào mây), `arenaView.ts` (vẽ khối khi không có hình).

## 7. Tiêu chí nghiệm thu (Acceptance criteria)

### Vitest

- **R1. Bố cục.** Mục 3.2, cho cả ba sân, và phần bố cục của mục 3.8 cho Sao Mộc. Chỗ kẹt: thả xe hẹp nhất và xe rộng nhất vào mọi khe
  hẹp dưới 3 m, mũi chĩa thẳng vào vật, và vào hơn 1 000 chỗ ngẫu nhiên nằm giữa hai món. Lần nào xe cũng phải tự ra được.
- **R2. Lên xuống.** Mười xe qua ba cầu của Mặt Trăng và 12 cầu của Sao Mộc, cả hai chiều, từ đứng yên, dưới 8 giây và không chạm gì. Dốc
  15°, 20°, 25° dẫn lên mặt cầu hay hộp đều không vấp. Đâm trên dốc không làm xe nảy lên quá 10 cm. Dốc không giúp leo lên vật đứng cạnh nó.
- **R3. Tra cứu.** Bảng tra "vật nào ở gần" không bỏ sót vật nào ở 8 000 điểm ngẫu nhiên. Mười xe mỗi nhịp dưới 0.1 ms.
- **R4. File hình.** Của cả hai sân: dựng từ đúng dữ liệu hiện tại, dưới 60 000 tam giác và 3.5 MB, đủ mesh và ảnh.
- **R5. Thấy sao đụng vậy.** Mục 3.3, cho cả hai sân. Chỗ nào xe đứng được thì có sàn để thấy.
- **R6** (phần không cần trình duyệt). File thiếu, sai hoặc cụt: không sót mesh nào, không đụng tới xe, console ghi lý do.
- **R13. Sân hở.** Mục 3.8: ngoài sàn và cầu không có đất; rơi quá 14 m là bị hạ, dù có khiên; ai được tính; mìn, trap và vật phẩm rơi ra
  ngoài thì mất; `R` tránh mép; camera nhìn xuống; hình và tiếng lúc rơi. Bot chạy quanh Sao Mộc mà hầu như không tự rơi. Qua mạng: xe rơi
  tiếp cho tới khi server nói đã bị hạ.
- **R15. Mây.** Các tấm mây luôn được vẽ từ xa tới gần, đủ mặt, và chỉ gửi lại cho card đồ họa khi thứ tự đổi.

### Playwright (game thật trong trình duyệt)

- **R6. Vào sân.** Người chơi không chỉnh gì thì vào Mặt Trăng, có hình đầy đủ. File hỏng thì vẽ khối, xe vẫn là mô hình; Sao Mộc thì vẽ
  sàn, cầu và đồ đạc, bên dưới để trống.
- **R7. Ngân sách.** Trên cả hai sân, 10 xe đều là mô hình, đánh nhau có vật phẩm: không quá 150 draw call và 300 nghìn tam giác, không
  shader nào biên dịch muộn, kể cả khi cầu mờ đi.
- **R8. Vật che.** Chui gầm cầu, hay đứng khuất sau lò nướng: lúc đầu xe bị che gần hết, 20 nhịp sau thấy hơn một nửa. Tựa lưng vào tủ
  lạnh, lò nướng, máy giặt, cột rào (12 chỗ): không chỗ nào khung hình bị một màu phủ kín. Cột của sân thử cũng mờ đi như vậy, và shader
  cho việc đó đã có sẵn từ đầu trận.
- **R9. Bloom.** Bật thì chỗ quanh neon sáng lên, hơn 40% khung hình không đổi, không chỗ nào tối đi. Quầng sáng không xuyên qua tủ
  lạnh.
- **R12. Viền đen.** Đồ trên cả hai sân có viền: viền chiếm từ 0.4% tới 3% khung hình.
- **R13. Rơi, từ ghế người lái.** Lao khỏi mép Sao Mộc: thấy xe mình rơi, bị hạ, rồi trở lại trên một sàn.
- **R14. Chọn sân.** Bấm ảnh sân kia trong menu thì trang mở sân đó, tải lại vẫn còn. Nhập mã phòng ở sân khác thì trang tự mở sân đó, và vào
  được phòng. Ở `server.test.ts` (Vitest): chơi nhanh chỉ ghép người cùng sân.

### Trên máy thật và với người thật

- **R10. Hiệu năng.** Như S13 của `skills.md`: 10 xe, 1080p, 95% khung hình dưới 17 ms.
- **R11. Giống ảnh.** Bạn lái một vòng và thấy đúng là map đã duyệt.

### Kết quả (2026-12-27)

| Tiêu chí | Kết quả |
| --- | --- |
| R1–R6 | Đạt trong Vitest. Cả dự án: 310/310 |
| R6–R9, R12 | Đạt trong Playwright. Cả dự án: 48/48 |
| Chỗ kẹt (R1) | Tìm kỹ hơn test: 116 406 lần thả xe vào các khe, không lần nào mắc. Trước đó có một khe 14 cm giữa hai thùng gỗ giữ được xe; đã dời thùng |
| Khung hình tối đen (R8) | Chụp ở 6 000 chỗ, hai phần ba nằm sát vật to hoặc tường ngoài: không chỗ nào bị vật che kín. Trước khi sửa camera: 17 trong 1 500 chỗ |
| R10 | Máy dev (RTX 4060 Ti, 1080p), giả lập CPU chậm 4 lần, đánh nhau 20 giây: 99.8–100% khung hình dưới 17 ms, chậm nhất 33 ms, không shader nào biên dịch muộn. Card đồ họa mất 0.20–0.25 ms mỗi khung, bật quầng sáng thì 0.30–0.35 ms. **Chưa kiểm** trên card tích hợp |
| Test có bắt được lỗi không | Cố tình làm hỏng 84 chỗ, từng chỗ một: 72 ở tầng luật và camera, 12 trong trình duyệt. Test bỏ sót đúng một chỗ: bỏ bước vẽ nháp phần mờ đi lúc tải map. Bỏ nó thì máy dev cũng không chậm hơn; vẫn giữ để phòng card khác |
| Shader muộn trên sân thử (2026-12-28) | Lần đầu một cột của sân thử mờ đi, trình duyệt mới dựng shader cho nó. Lỗi này có từ trước, giờ mới lộ ra khi test E10 của `effects.md` cho xe quay sang ngang. Đã sửa trong `src/render/arenaView.ts`. Mặt Trăng không bị |
| R11 | **Chờ bạn lái thử** |

### Kết quả của Sao Mộc và của việc chọn sân (2026-12-29)

| Tiêu chí | Kết quả |
| --- | --- |
| R1–R8, R12–R15 | Đạt trong Vitest và Playwright. Playwright cả dự án: 92/92 |
| Chỗ kẹt (R1) | Tìm kỹ hơn test: 372 078 lần thả xe vào các khe, không lần nào mắc. Trước đó có nhiều khe giữ được xe, nên 41 món đã dời |
| Tự rơi (R13) | Mười bot chạy quanh sân 200 phút-xe: 2 lần tự rơi. Đánh nhau 200 phút-xe: 21 lần rơi trong 476 lần bị hạ, 14 lần có người được tính |
| Khung hình tối đen (R8) | Chụp ở 900 chỗ: không màu nào phủ quá 13% khung hình |
| R10 | Máy dev (RTX 4060 Ti, 1080p), mười xe đánh nhau: trang mất 1.0 ms mỗi khung (95% dưới 2.3 ms), ngang Mặt Trăng (1.1 và 2.0 ms). Mười xe đứng yên: card đồ họa mất 0.5–0.8 ms, gấp đôi Mặt Trăng, vì mây và rào nhìn xuyên qua được. **Chưa kiểm** trên card tích hợp |
| Luật cho mười xe | 0.054 ms mỗi nhịp, mức cho phép là 0.1 ms |
| Mặt Trăng có đổi gì không | Không. Hình giống từng điểm ảnh ở 5 góc nhìn, và cùng một hạt ngẫu nhiên thì trận đấu diễn ra y như trước. Sân thử cũng vậy |
| Quậy phá ngẫu nhiên (tiêu chí 13 của `car-handling.md`) | 56 trận 3 phút, mười xe bị hất, trói, đổi chỗ, cho bay lung tung: không luật nào bị vi phạm. Lần đầu chạy thì lộ một lỗi thật: xe đang rơi mà bật chiêu bay thì bay xuyên từ dưới lên qua cầu dốc. Đã sửa, có test giữ |
| Test có bắt được lỗi không | Cố tình làm hỏng 31 chỗ, từng chỗ một: 30 bị bắt. Chỗ còn lại đổi một giá trị mặc định mà không ai dùng tới, nên trong game không có gì khác |
| Cân bằng giữa mười xe | Bot đấu tay đôi trên Sao Mộc: xe thắng nhiều nhất 60%, ít nhất 38% (`skills.md` mục 4.5) |
| R11 | **Chờ bạn lái thử** |

Chưa kiểm ở cả hai sân: trình duyệt khác ngoài Chromium, card tích hợp, người chơi thật.

## 8. Để sau

- **Trọng lực thấp cho Mặt Trăng.** Brief hẹn bật khi có arena thứ hai, tức là từ bây giờ. Chưa bật: nó đổi cảm giác lái, tầm nhảy và cân
  bằng của sân mà bạn đang thử. **Chờ bạn quyết.** Chỉnh thử được ngay bằng bảng chỉnh số, thông số "Trọng lực (m/s²)".
- **Pod vàng** (mốc 4) theo brief rơi ở giữa arena, nhưng giữa Mặt Trăng là tủ lạnh. Cần chọn chỗ khác, ví dụ trên vành đá. Trên Sao Mộc thì
  giữa sân trống, bán kính 3.7 m.
- **Vòm thu hẹp** (mốc 4). Trên Sao Mộc, vòm ép mọi người qua sáu cây cầu về sàn giữa: cần chừa đủ giờ để qua cầu.
- **Âm nền** của hai sân, và tiếng riêng cho cú rơi vào mây. Hỏi trước khi gen.
- **Ba arena còn lại.** Sân có đất thì dùng lại `tools/arena/` trừ `moon.py`; sân hở thì theo `tools/arena/jupiter/`.
- **Một khe hẹp trên Mặt Trăng** (tìm ra ngày 2026-12-28, chưa sửa): giữa bức tường thấp ở (−7.6, −10.8) và cây cột ở (−5.7, −7.7) hẹp hơn
  bề ngang một chiếc xe. Không xe nào lái vào đó được, nhưng xe bị hất rơi vào từ trên cao thì bị hai khối đẩy qua lại tới 0.8 giây mới
  ra. Sửa thì phải đổi bố cục trong `data/arenas.json` và dựng lại mô hình. `tests/unit/world.test.ts` ghi lại lỗi này bằng một test
  "biết là hỏng" (`it.fails`): khe được nới hay bịt thì test đó báo, và lúc ấy đổi nó thành test thường.

## 9. Sửa map hoặc thêm một arena: các bước

1. Sửa `data/arenas.json`: địa hình (hoặc `floors` và `bridges` của sân hở), `shapes` (mỗi loại đồ gồm những khối nào), `things` (món nào
   đứng ở đâu; trên sân hở thì `on` cho biết nó thuộc sàn nào, và vị trí tính từ tâm sàn đó). Mở game với `?arena=<id>` khi chưa có file
   hình thì lái thử được ngay trên các khối.
2. Arena mới thì viết `tools/arena/<id>.py` theo mẫu `moon.py`, hoặc một thư mục như `tools/arena/jupiter/` cho sân hở.
3. Dựng:
   - Mặt Trăng, Blender 4.5: `blender --background --factory-startup --python tools/arena/build.py -- moon --views none`. Khoảng 15 giây, ra
     file `.glb` cho game và `.blend` để mở xem. Bỏ `--views none` thì có thêm ảnh bốn phía; `--views fridge` thì chụp gần một món.
   - Sao Mộc, Blender 5.3: `blender --background --factory-startup --python tools/arena/jupiter/build.py`. Lần đầu mất vài phút để vẽ các
     ảnh, sau đó dưới 15 giây. Những dòng "strokes set empty" không phải lỗi. Ảnh như bạn đã duyệt thì chạy `render.py` ở cùng thư mục.
4. `npm run test:unit`: R1–R6 báo chỗ nào dốc quá, thấp quá, hoặc hình lệch khỏi khối va chạm.
5. Arena mới còn cần: bộ số ánh sáng trong `src/render/arenaTones.ts`, tên trong `ARENAS` của `src/net/lobby.ts` (để hiện trong menu và
   chơi mạng được), và ảnh cho menu `assets/arenas/<id>.jpg`, 480 × 240.
6. `npm run dev`, lái một vòng, rồi `npm run build` và `npm run test:e2e`.
