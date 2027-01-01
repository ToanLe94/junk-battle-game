# Lái xe (Car handling)

Trạng thái: **đã duyệt**, phần của mốc 1 và mốc 2 **đã code** (v1.9, 2027-01-01). Bạn đã lái sân thử và thấy cách di chuyển ổn.
v1.9 thêm **băng trơn** và **húc vỡ tinh thể** (3.4, 3.5, 4.2, 5.3) cho Vệ tinh Băng. Cách lái ở chỗ khác không đổi.
v1.8 thêm **khe băng** (3.4, 3.7, 3.11) cho Vệ tinh Băng. Cách lái và bốn sân cũ không đổi.
v1.7 thêm **bờ và dung nham** (3.4, 3.7, 3.11) cho Đảo Dung Nham. Cách lái và ba sân cũ không đổi.
v1.6 thêm **sân hở** (3.4, 3.11): trên Sao Mộc, rơi khỏi sàn là bị hạ. Cách lái không đổi, và Mặt Trăng chơi y như trước.
v1.5 đi theo bộ skill mới của chín xe (`skills.md` v5.0): thêm **lao húc** (3.6) và **bay** (3.10), bỏ lướt, dịch chuyển tức thời và đảo
lái vì không skill nào còn dùng. Cách lái trên bánh giữ nguyên, không số nào đổi. Mọi luật ở đây đều có trong game. Kết quả kiểm ở cuối
mục 11. Còn thiếu: ba người lái thử và laptop card tích hợp. Là nền cho skill (`skills.md`) và mạng (`network.md`).

**Số liệu ở đây từ đâu ra.** Luật lái, va chạm và các hàm cho skill đã chạy trong một mô phỏng nháp bằng Node: 10 xe,
60 bước mỗi giây, 600 phút xe chạy với hiệu ứng ngẫu nhiên. Mô phỏng cho biết luật có chạy đúng và có kẽ hở hay
không. Nó không cho biết lái có vui hay không. Các con số đã qua một người lái thử (bạn); có cần chỉnh nữa không thì chờ
tiêu chí 22.

Quy ước: đơn vị là mét, giây. "Nhịp" là một bước mô phỏng, 1/60 giây. ST = sát thương.

### Đã đổi so với brief v0.1

Bạn đã duyệt các điểm này, và brief v0.2 ghi theo.

| Điểm | Brief v0.1 ghi | Tài liệu này dùng | Vì sao |
| --- | --- | --- | --- |
| Vị trí camera | Cách ~8 m, cao ~3.5 m | Sau xe 9.8 m, cao 6.9 m | Xe cao 2.6–3.6 m (mục 5.2). Với camera cũ, nóc Bồn Cầu, Máy Giặt và Nồi Cơm che luôn tâm ngắm, và xe nào cũng che hết mặt đường gần hơn 28 m. Với camera mới, đường lộ ra từ 8–14 m |
| Góc nhìn | 75°, nở tới 85°, không nói ngang hay dọc | 62° nở tới 70° theo chiều dọc, tức 94° tới 102° theo chiều ngang trên màn 16:9 | Babylon tính theo chiều dọc. 75° dọc thành 107° ngang, bị méo; 75° ngang thì hẹp như mặc định, không "rộng" như bạn muốn |
| Lật xe | Phím `R` "Lật xe, gỡ kẹt" | Xe luôn đáp bằng bánh. `R` chỉ để gỡ kẹt | Nhiều xe cao hơn dài, lật thật sẽ xảy ra liên tục. Khi bị hất, thân xe vẫn lộn vòng trên không, nhưng chỉ là hình ảnh |
| Khối va chạm | Hộp, trụ, dốc | Thêm lòng chảo và mặt cầu | Hố thiên thạch và cầu hai tầng không dựng được từ ba khối kia |
| Trọng lực "bình thường" | Không có số | 20 m/s² (khoảng gấp đôi Trái Đất) | Dốc cao 3 m cho xe bay ~0.9 s. Ở 9 m/s² là 1.6–1.9 s, quá lơ lửng cho arena đầu tiên |
| Drift | Chỉ có phím | Drift đủ lâu rồi nhả thì được tăng tốc ngắn | Mặc định `easy-drift` trong genre sheet: drift phải đáng dùng |
| Xe đối thủ khi chơi mạng | "Được nội suy" | Client chạy tiếp mô phỏng từ input cuối của họ | Ở ping 150 ms, nội suy vẽ xe địch lệch 4.4 m, đâm xe sẽ trượt |

## 1. Tổng quan (Overview)

Xe là một hình trụ trượt trên mặt đất và có mũi xe quay được. Không mô phỏng từng bánh, lò xo hay lật xe. Luật tự
viết bằng TypeScript thuần trong `src/game/`, chạy cố định 60 nhịp mỗi giây, dùng chung cho client và server.
Babylon.js chỉ đọc trạng thái để vẽ. Havok không tham gia.

Ba hạng xe (nhẹ, trung, nặng) khác nhau về gia tốc, phanh, bẻ lái, độ bám và khối lượng. Mười xe chỉ khác nhau
thêm ở tốc độ tối đa và kích thước.

## 2. Cảm giác hướng tới (Player fantasy)

- Trông nặng và lộc cộc, nhưng nghe lời: bấm `A`/`D` thì mũi xe quay được 10° sau khoảng 0.2 giây.
- Cua gắt là một lựa chọn: phanh bớt hoặc drift.
- Đụng tường hay bị hất thì mất nhịp, không mất cả round.
- Lái và ngắm là hai việc riêng: xe quay không kéo tâm ngắm theo.

## 3. Luật (Rules)

### 3.1 Ga, phanh, lùi

- Giữ `W`: tăng tốc mạnh khi chậm, yếu dần khi gần tốc độ tối đa. Đạt 90% tốc độ tối đa sau 1.0–1.6 giây.
- Giữ `S` khi đang chạy tới: phanh. Từ tốc độ tối đa dừng hẳn trong khoảng 0.5 giây, 3.4–4.6 m.
- Giữ `S` khi gần đứng yên: lùi, tối đa 45% tốc độ tối đa.
- Nhả cả hai: xe tự chậm dần, trôi 14–25 m mới dừng. Giữ cả `W` và `S` cũng tính như nhả.
- Tốc độ tối đa tính trên **tổng** tốc độ ngang, kể cả phần trượt sang bên. Vì vậy drift hay lượn zíc-zắc không
  nhanh hơn chạy thẳng.

### 3.2 Bẻ lái

- Tay lái đi từ giữa tới hết cỡ trong 0.12 giây và trả về trong 0.08 giây, nên bàn phím không bị giật.
- Càng chậm cua càng gắt: bán kính 3–5 m ở 8 m/s, 11–15 m ở tốc độ tối đa.
- Đứng yên thì không xoay tại chỗ. Dưới 4 m/s, tốc độ quay giảm dần theo tốc độ.
- Khi lùi, đuôi xe đi về phía phím đang bấm, như xe thật.

### 3.3 Drift và tăng tốc sau drift

- **Vào drift:** chạy trên 8 m/s, giữ `Space` và bẻ lái. Giữ `Space` mà không bẻ lái là phanh tay.
- **Trong drift:** mũi xe quay nhanh hơn 45%, đuôi văng ra, xe giữ lại phần lớn tốc độ. Quay đầu 180° nhanh hơn
  bẻ lái thường khoảng 20% và còn giữ 91–99% tốc độ.
- **Ra khỏi drift:** nhả `Space`, chậm dưới 5 m/s, ở trên không quá 0.25 giây, hoặc bị trượt bánh, bị hất. Độ bám
  trở lại trong 0.25 giây.
- **Phần thưởng:** trượt đủ 0.7 giây (chỉ tính lúc thân xe lệch hướng chạy trên 12°) rồi nhả `Space` thì tốc độ
  tối đa lên 120% trong 0.8 giây. Từ lúc nhả, 2 giây sau mới tích lại được. Bị đánh văng khỏi drift thì mất phần
  đang tích.

### 3.4 Dốc, nhảy, rơi

- Xe rời mặt đất khi mặt đất tụt quá 0.35 m dưới bánh, hoặc khi lao qua đỉnh dốc.
- Trên không: giữ nguyên tốc độ ngang, không ga, phanh hay drift được, chỉ xoay mũi xe được (40% bình thường).
- Luôn đáp bằng bánh, không mất máu dù rơi từ đâu. Đáp trúng nóc thùng hàng hay trụ thì đứng và chạy tiếp được trên đó.
- **Sân hở (Sao Mộc) thì khác:** ngoài sàn và cầu không có đất. Rơi xuống dưới 14 m (`fallDepth`) là bị hạ. Luật đầy đủ: `arenas.md` mục 3.8.
- **Dung nham (Đảo Dung Nham)** là một mặt phẳng thấp hơn đất 2 m, lái được như đất. Nó đốt xe và làm chậm: `arenas.md` mục 3.11.
- **Khe băng (Vệ tinh Băng)** sâu 2.4 m, vách đứng. Đáy lái được và không lấy máu, nhưng chỉ lên được bằng dốc tuyết: `arenas.md` mục 3.13.
- **Băng trơn (Vệ tinh Băng)**: gần như mất bám ngang, phanh còn 35%, ga còn 60%. Tốc độ tối đa và drift như thường. Chỉ trơn khi bánh ở ngay trên mặt băng:
  `arenas.md` mục 3.14.
- Lỡ trôi khỏi mép thì vẫn lái được thêm 0.1 giây. Bị hất hoặc bật nhảy thì không có khoảng này.
- Dốc kéo xe xuống bằng nửa trọng lực. Mọi xe leo được dốc 30° từ đứng yên.
- Dốc dẫn tới đâu thì xe lên được tới đó, không vấp ở mép mặt cầu. Đâm phải vật cản trên dốc thì xe dừng, không nảy lên.

### 3.5 Đụng tường

Không mất máu. Xe trượt dọc tường và mũi xe tự xoay cho song song với tường, trừ khi đâm gần như vuông góc.

| Góc đâm so với mặt tường | 20° | 30° | 45° | 60° | 90° |
| --- | --- | --- | --- | --- | --- |
| Tốc độ còn lại sau 0.5 s | 95–99% | 79–83% | 44–52% | 14–21% | 0% |

Đâm thẳng vào tường rồi lùi, quay ra và đạt 10 m/s mất 1.3–2.0 giây.

Tinh thể trên Vệ tinh Băng cũng là tường, nhưng húc nhanh hơn 8 m/s thì nó mất máu. Cú húc làm nó vỡ thì xe đi tiếp với 80% tốc độ (`arenas.md` mục 3.15).

### 3.6 Đâm xe

- Xe nặng đẩy xe nhẹ. Hai xe tiến sát nhau nhanh hơn 8 m/s thì có sát thương, và cả hai trượt bánh 0.25 giây.
- Xe lao vào chịu ít hơn hẳn xe bị đâm. Đâm trực diện thì cả hai cùng đau.
- Bám đuôi một xe đang chạy cùng hướng thường không gây sát thương, vì tốc độ tiến sát thấp.
- Tối đa 20 ST mỗi cú. Cùng một cặp xe thì cách ít nhất 1 giây mới có sát thương lần nữa; trong lúc đó vẫn đẩy nhau.

| Tình huống | Tốc độ tiến sát | Xe bị đâm nhận | Xe lao vào nhận |
| --- | --- | --- | --- |
| Hạng trung 18 m/s vào hạng trung đang đỗ | 18 | 7.0 | 1.4 |
| Lavabo 20 m/s vào xe nặng đang đỗ | 20 | 6.3 | 2.2 |
| Tủ Lạnh 15 m/s vào xe nhẹ đang đỗ | 15 | 6.5 | 0.7 |
| Chảo đang Tăng Tốc Lò Xo 31 m/s vào xe nhẹ đang đỗ | 31 | 18.4 | 2.9 |
| Hai xe hạng trung đâm trực diện | 36 | 11.8 | 11.8 |

Với skill:
- **Skill tăng tốc** (skill `Shift` của cả mười xe): tính đủ tốc độ thật. Bồn Cầu đang Xả Nước húc xe hạng trung đang đỗ gây 17 ST.
- **Lao húc** (skill `Shift` có Nộ của Máy Giặt 12 ST, Máy Xay 10 ST, Thớt 18 ST): số của skill **thay cho** công thức, không cộng thêm.
  **Chạm là đủ**, từ hướng nào và chậm mấy cũng tính, và cứ thế tới hết skill. Mỗi xe dính nhiều nhất một lần mỗi giây.
  - Xe bị chạm văng đi. Máy Giặt và Thớt hất ra xa mình, nhanh hơn chính mình: xe hạng trung đang đỗ văng 56–66 m. Máy Xay hất ngang, về
    phía xe kia đang ở, khoảng 13 m, rồi chạy tiếp.
  - Xe lao húc không mất máu vì cú đó và gần như không chậm lại: lúc va nó nặng gấp 20 lần (`FIRM` trong `src/game/collide.ts`).
  - Hai xe cùng đang lao húc thì cả hai cùng dính.
- **Khiên:** bất tử của Bồn Cầu chặn hết sát thương đâm. Khiên Xoáy Nước (Máy Giặt) và Khiên Nước có Nộ (Lavabo) bớt 60%. Khiên Tủ Lạnh và
  Giáp Vỏ Bánh Mì (Lò Nướng Bánh) đỡ hộ tới khi cạn. Các khiên khác không cản cú đâm. Khiên nào thì xe vẫn bị đẩy như thường.

### 3.7 Gỡ kẹt (`R`)

- Dùng được khi chạy dưới 3 m/s và không bị khống chế.
- Bấm `R`, giữ nguyên dưới 3 m/s trong 0.6 giây thì xe được đặt sang chỗ trống gần nhất. Bị hất, bị trói hoặc
  chạy đi trong lúc chờ thì hủy, không tốn hồi chiêu.
- Hồi chiêu 5 giây. Không bất tử, không hồi máu.
- **Chỗ trống** được tìm theo thứ tự khoảng cách 3, 4.5, 6, 8, 10 m, mỗi khoảng cách 16 hướng, bắt đầu từ hướng về
  tâm arena. Một chỗ hợp lệ khi: đường thẳng tới đó không xuyên vật cản hay rơi khỏi mép, cách vật cản ít nhất
  0.4 m, cách xe khác ít nhất 0.5 m, và nằm trong vòm thu hẹp. Trên sân hở và gần khe băng thì quanh xe còn phải có ít nhất 1.5 m đất hay sàn.
- Riêng sân hở và sân có bờ: không có chỗ nào như vậy thì tìm lần hai trên dải đất hẹp, rồi lần ba xuyên qua vật cản (`arenas.md` mục 3.11).
  Xe đang trong dung nham hay dưới khe băng thì chỗ mới cũng ở dưới đó.
- Mũi xe quay về hướng gần tâm arena nhất mà phía trước còn trống 6 m.
- Không có chỗ nào hợp lệ thì `R` không làm gì và không tốn hồi chiêu.

### 3.8 Camera và ngắm

Đã kiểm trong game với khối hộp cỡ thật của cả 10 xe (tiêu chí 16–18). Mô hình thật phải nằm trong khối hộp đó, và súng có
dựng thẳng đứng cũng không được chạm đường ngắm: `car-models.md`, tiêu chí M3. Mô hình của cả 10 xe
đều đạt.

- **Vị trí.** Camera xoay quanh một điểm cao 5.2 m so với chân xe và lùi ra 10 m; xe nhảy thì camera lên theo, nên tâm
  ngắm không bị nóc xe che. Mặc định nhìn chúi 10°, nên camera ở sau xe 9.8 m và cao 6.9 m. Mặt đường lộ ra từ 8 m (Lavabo)
  tới 14 m (Máy Giặt) trước xe, tính xe như khối hộp. Mô hình thật vát hơn nên thấy gần hơn.
- **Khung hình.** Cả xe nằm gọn dưới tâm ngắm, chiếm 31–38% chiều cao màn hình và gần chạm mép dưới. Vì vậy HUD đặt ở
  hai góc dưới, không đặt ở giữa.
- **Góc ngẩng, cúi** giới hạn từ chúi 35° tới ngẩng 15°. Trong khoảng đó đường ngắm luôn qua trên nóc cả 10 xe (sát
  nhất 0.4 m, ở chúi 35°).
- **Hướng ngắm đứng yên khi xe quay.** Chỉ chuột hoặc cần phải xoay nó.
- **Tự về sau đuôi.** Không đụng chuột và không bắn trong 2 giây, xe chạy trên 5 m/s: camera trôi về hướng xe đang
  chạy (khi lùi thì theo mũi xe). Bắt đầu nhẹ trong 0.3 giây, từ lệch 90° về còn 5° mất khoảng 1.2 giây. Chuột nhúc
  nhích là dừng ngay.
- **Góc nhìn dọc** 62° khi chạy dưới 60% tốc độ tối đa, tăng đều tới 70° ở 150%.
- **Rung.** Điểm xoay bám cứng theo xe ở chiều ngang và mượt 0.12 giây ở chiều đứng, để gờ và bậc không làm rung
  tâm ngắm.
- **Vật che.** Mọi vật nằm giữa camera và xe thì mờ đi. Vật lớn có đánh dấu `blocksCamera` (sân thử: hai trụ to) và
  tường ngoài còn đẩy camera lại gần xe, sát tới đâu cũng được: camera không bao giờ lọt vào trong vật, vì trong đó
  người chơi không thấy gì. Camera luôn cao hơn mặt đất ít nhất 0.6 m (cần ở mép hố).
- **Điểm ngắm** là điểm đầu tiên mà tia từ camera qua tâm màn hình chạm vào, bỏ qua xe mình và mọi thứ gần camera
  hơn xe mình. Không chạm gì thì lấy điểm cách xe 60 m. Tháp pháo quay về điểm này.
- **Rơi khỏi sân hở.** Xe xuống thấp hơn mặt sân 1 m thì camera ngửa lên phía trên nó và nhìn chúi 75° theo xe. Lên lại được sàn thì
  camera về góc cũ.
- **Giảm chuyển động** (theo cài đặt hệ điều hành, có công tắc trong game): góc nhìn đứng yên ở 62°, tắt rung, vạch
  tốc độ, khung hình va chạm và cú ngửa camera khi rơi khỏi sân.

### 3.9 Phản hồi hình ảnh

Chỉ có ở client, không ảnh hưởng luật.

- Thân xe nghiêng tối đa 6° khi cua, chúi khi phanh, nhún khi đáp.
- **Bị hất tung** (Bẫy Mặt Nhiệt có Nộ): xe lộn đúng một vòng ngửa ra sau, quanh giữa thân, vừa xong lúc bánh chạm đất. Chạm đất sớm hơn thì
  lộn nốt thật nhanh.
- Drift có khói bánh. Đủ 0.7 giây thì khói đổi sang màu người chơi, báo là đã có tăng tốc.
- Tiến sát từ 20 m/s hoặc hạ gục: khung hình va chạm và vạch tốc độ, dưới 0.25 giây, tối đa 2 lần mỗi giây, không
  dừng mô phỏng. Rung là nghiêng cả hình quanh tâm màn hình, tối đa 1.3°, nên tâm ngắm không lệch.
- Vẽ xe ở vị trí nội suy giữa hai nhịp gần nhất, để màn 144 Hz không giật.
- Đạp ga hoặc lùi 1 giây mà xe không nhúc nhích thì HUD nhắc phím `R`.

### 3.10 Skill tác động lên xe thế nào

Skill không tự sửa vị trí hay vận tốc xe mà gọi các hàm dưới đây, trong `src/game/effects.ts` và `src/game/moves.ts`. Số
trong ngoặc là kết quả mô phỏng. Khi nào hiệu ứng dính được, chồng nhau ra sao và ai được miễn: `skills.md` mục 3.3.

| Hàm | Tác động | Skill dùng |
| --- | --- | --- |
| `give('speed', nhịp, nhân)` | Nhân tốc độ tối đa, gia tốc ×4 (đạt 95% sau 0.25–0.6 s). Nhiều cái cùng lúc, kể cả tăng tốc sau drift, thì chỉ cái mạnh nhất tính | Skill `Shift` của cả mười xe: ×1.6–1.8, có Nộ ×1.9–2.2, mỗi lần đi 67–112 m. Bay: ×1.4 |
| `slow(phần, nhịp, ai)` | Chỉ cái mạnh nhất có tác dụng. Tốc độ tối đa không bao giờ xuống dưới 40% bình thường | Bẫy Dầu Ăn, Cơm Dẻo, Dao Nhà Bếp, Bong Bóng, Lốc Xoáy; Bão Tuyết; Kem và Viên Cơm Khổng Lồ; vụ nổ của Khiên Tủ Lạnh có Nộ |
| `control('root', nhịp, ai)` | Không ga, lái, drift. Hãm rất mạnh (dừng trong 0.13–0.18 s, trượt thêm 0.8–1.5 m) | Phao Thông Cống, Bẫy Chén Đĩa Bẩn. Có Nộ: thêm bẫy của Máy Giặt và Nồi Cơm |
| `control('freeze', nhịp, ai)` | Như `root`, thêm không dùng được skill (`skills.md` 3.3) | Bão Tuyết |
| `control('spin', nhịp, ai)` | Mũi xe quay đúng một vòng trong bấy nhiêu thời gian. Bánh trượt suốt lúc đó, tay lái không làm gì được | Bẫy Bơ Trơn Trượt: 0.6 s, có Nộ 1 s |
| `launch(giây, ai)` | Hất thẳng lên, ở trên không đúng số giây đó dù trọng lực bao nhiêu | Bẫy Mặt Nhiệt có Nộ, lúc nổ: 1 s |
| `slipTime` | Trượt bánh: gần như mất bám ngang, ga còn 30%, lái còn 60% | Bẫy Mặt Băng, Bơ, Bong Bóng, Dầu Ăn có Nộ; vệt băng; mọi cú hất |
| `nudge(vận tốc)` | Đẩy một cái mà bánh không trượt, drift vẫn tiếp tục. Lực chia cho khối lượng xe | Pháo Nước, Pháo Bánh Mì Nướng, Súng Máy Bánh Mì |
| `impulse(vận tốc, nhịp trượt)` | Cộng vận tốc rồi trượt bánh. Cần khoảng 0.35 s trượt mới thấy rõ: hất ngang 10 m/s đẩy khoảng 3.7 m, không trượt thì chỉ 0.8–1.0 m | Lao húc, mọi vụ nổ, chín món đồ khổng lồ (`items.md` mục 3.4), Pháo Nước Hình Nón, Nổ Áp Suất |
| `jump(cao, xa, ít nhất)` | Bật nhảy đúng độ cao và quãng đường ở mọi trọng lực. `ít nhất` là tốc độ dọc mũi xe không được chậm hơn: xe đang chạy nhanh hơn thì bay xa hơn | Có Nộ, mỗi lần bấm một cú: Chảo cao 8 m, xa 40 m; Lò Nướng Bánh cao 4 m, xa 30 m |
| `steerLeap(…)` | Giữa cú nhảy xe vẫn bay theo mũi xe. Bị vật cản chặn lại thì cứ đẩy tiếp (45 m/s²), đủ cao là qua. Đang bị đẩy (còn trượt bánh) thì không lái được | Hai xe nhảy ở trên |
| `drag(vận tốc)` | Kéo trôi vị trí, không đổi vận tốc xe | Bẫy Lốc Xoáy 6 m/s, có Nộ 9: xe đứng ở mép vào tới tâm sau 0.8 s, đạp ga thoát ra từ tâm sau 1.3–2.2 s, có Nộ thì phải chờ nó tan. Lốc Xoáy Máy Giặt 9 m/s. Khiên có Nộ của Bồn Cầu, Máy Xay và Máy Giặt không dùng cái này: chúng kéo xe bằng `haul`, dừng ở vật cản, rồi hất bằng `impulse` |
| `swapCars(xe kia)` | Hai người đổi xe cho nhau. Vị trí, hướng và vận tốc giữ theo người chơi. Xóa drift và tăng tốc | Hoán Đổi (mốc 4) |

**Bay lái khác hẳn** (`float` và `rise` trong `src/game/car.ts`), vì xe không còn bánh để bám đường. Hai xe bay được khi có Nộ: Lavabo (cao
6.5 m) và Nồi Cơm Điện (cao 7 m), đều nhanh ×1.4.

- `W` `S` `A` `D` đẩy xe đi tới, lui, sang trái, sang phải so với mũi xe. Hướng nào cũng nhanh như nhau. Vận tốc đổi thẳng từ hướng này
  sang hướng kia, không có bán kính cua.
- Mũi xe tự quay theo tâm ngắm, tối đa 5 radian mỗi giây (`FLY_TURN`). Không drift được.
- Độ cao tính từ mặt đất bên dưới, và luôn trên mọi vật cản ít nhất 1 m (`OVER`). Lên tối đa 11 m/s, xuống 8 m/s. Đang ở dưới cầu thì gầm
  cầu chặn lại.
- Trượt bánh làm yếu cả lực đẩy lẫn tốc độ quay, làm chậm vẫn có tác dụng. Bị trói hoặc đóng băng giữa chừng thì rơi xuống; hết trói mà còn
  giờ thì lại bay lên.
- Hết giờ thì rơi như mọi xe khác, sau 0.8 giây là chạm đất.

### 3.11 Địa hình xe hiểu được

Arena khai báo va chạm bằng các khối sau trong `data/arenas.json`. Mô hình hiển thị không tham gia va chạm.

| Khối | Thông số | Ghi chú |
| --- | --- | --- |
| Tường ngoài | bán kính | Đặc, cao vô hạn. Khác với vòm thu hẹp: vòm đi xuyên qua được, chỉ gây sát thương |
| Lòng chảo | tâm, bán kính `R`, sâu `D`, gờ `lip` | Độ cao `−D/2 · (1 + cos(π·d/R))`, với `d` là khoảng cách tới tâm. Độ dốc lớn nhất `π·D/(2R)`. `lip` là gờ đất quanh miệng, rộng 2 m mỗi bên |
| Vành đất | tâm, bán kính, cao, chân trong, chân ngoài | Một vòng đất nhô lên, thoải cả hai bên. Công thức ở `arenas.md` mục 4.1 |
| Bờ | từ, tới, cao | Đất dâng dần về phía tường ngoài |
| Dốc | tâm, hướng, rộng, dài, cao | Thoải từ 0 lên `cao`. Hai bên hông và đầu cao là tường |
| Mặt cầu | tâm, hướng, rộng, dài, cao, dày | Chạy được cả trên lẫn dưới. Gầm cầu cao ít nhất 4 m |
| Sàn | tâm, hướng, độ cao, các góc | Chỉ có ở sân hở. Đa giác lồi, đặc xuống vô tận: xe rơi sát vách bị đẩy ra, không chui được xuống dưới |
| Gò | tâm, hướng, rộng, dài, cao | Một ngọn đồi thoải hình bầu dục. Công thức ở `arenas.md` mục 4.1 |
| Vách bờ | một đoạn đường viền của đất | Tự sinh ra từ `coast`, không ghi tay. Mỏng bằng không: chặn xe ở dưới, xe ở trên thì đi qua được và rơi xuống. Chỗ bờ thoải thì đoạn ngắn dưới 0.75 m, để vách ôm sát mặt đất cong. Vách khe băng cũng là loại này |
| Hộp, trụ | tâm, hướng, kích thước, cao, đáy `base` | Vật cản, đứng được trên nóc. Có `base` thì phần dưới để trống, xe thấp chui qua được. Có thể đánh dấu `blocksCamera` (đẩy camera lại gần xe). `thin` chỉ đổi màu của khối trên sân thử, luật không đọc |

`bridge` trong JSON là cách viết gọn: một mặt cầu và hai dốc nối hai đầu, góc dốc là `rampAngle`. `closed` thì đặc tới đất. `rails`
là lan can cao bấy nhiêu mét: chặn xe, không chặn đạn và mắt. `legs` là số cặp chân cầu.

Arena có `floors` là **sân hở**: đất nằm sâu 100 m, tức coi như không có. `bridges` liệt kê sàn nào nối với sàn nào; cầu tự tìm mép của hai
sàn, và là một dốc nếu hai sàn cao thấp khác nhau. Xe bay từ dưới lên thì dừng ở gầm cầu, không xuyên qua.

Arena có `coast` là **sân có bờ**: `shore` là đường viền của đất, `rim` là đường viền của cả tảng đá. Giữa hai đường là dung nham, cao `level`.
Ngoài `rim` là vực, như sân hở. Hố có `flat` có đáy phẳng: đặt ở bờ thì thành bờ thoải.

`coast` có `pits` mà không có `rim` là **sân có khe**: mỗi phần tử của `pits` là đường viền một cái khe, đáy cao `level`, và `slopes` là những dốc
dẫn lên. Sân đó không có dung nham và không có vực.

`slick` là những hình bầu dục trên mặt đất, trong đó thì trơn. `crystals` cho biết loại đồ nào phá được, máu của nó và bao lâu thì mọc lại.

`shapes` đặt tên cho một loại đồ gồm vài khối, `things` liệt kê món nào đứng ở đâu. Độ cao trong `shapes` tính từ mặt đất chỗ món đồ
đứng, nên đặt dưới hố hay trên vành đều đúng. Cách dựng hình cho chúng: `arenas.md`.

Mặt để chạy lên dốc tối đa 25°. Mỗi arena có trọng lực riêng; mặc định 20 m/s².

## 4. Công thức (Formulas)

Tên thông số khớp với bảng ở mục 5. `yaw = 0` nhìn về +z, tăng là quay sang phải. `approach(a, b, s)` đưa `a` về
phía `b` tối đa `s`.

Mọi bộ đếm thời gian (`charge`, `airTime` và các biến có đuôi `Time`, `Wait`) lưu bằng **số nhịp nguyên**: giây × 60, làm
tròn. Lưu bằng số thực thì sai số làm tròn khiến client và server hết giờ lệch nhau một nhịp. Công thức dưới đây vẫn viết
bằng giây cho dễ đọc. Góc trong bảng ghi bằng độ, đổi sang radian khi tính.

Skill chỉ tác động qua các biến sau. `speedBuff` (bình thường là 1) là số của hiệu ứng `speed` mạnh nhất đang có, `slow` (0) là số của
hiệu ứng `slow` mạnh nhất, `spin` là tốc độ quay của hiệu ứng đó, `height` là độ cao đang bay. `rooted` là đang bị trói hoặc đóng băng. Riêng
`slipTime` là một bộ đếm của xe.

### 4.1 Mỗi nhịp

1. Từng xe chạy 4.2, theo thứ tự id.
2. Từng cặp xe chạy 4.4, theo thứ tự id cố định.

Sau đó tới hiệu ứng, mìn, skill, đạn và hạ gục: `skills.md` mục 4.1.

Xe đang nhảy (`leap`) vẫn chạy 4.2 như xe trên không. Tới bước skill thì vận tốc ngang được đặt lại theo mũi xe (`steerLeap`, 3.10).

### 4.2 Một xe

```ts
// 1. Input
if (rooted) { throttle = 0; steerIn = 0; drift = false }
if (spin > 0) { steerIn = 0; drift = false; yaw += spin * dt }   // spin = 2π / thời gian của hiệu ứng
steer = approach(steer, steerIn, dt / (đang trả lái || đổi bên ? steerOutTime : steerInTime))

// 2. Tốc độ tối đa lúc này
vmax = topSpeed * max(max(speedBuff, boostTime > 0 ? boostMultiplier : 1) * (1 - slow), minSpeedMultiplier)
if (rooted) vmax = 0

// Đang bay (height > 0, không bị trói): thay cho bước 3–7
//   yaw quay về hướng ngắm, tối đa 5 rad/s * (slipping ? slipSteer : 1)
//   v tiến về vmax * (fwd * throttle + right * steer), tối đa accel * skillAccel * (slipping ? slipThrottle : 1) * dt

// 3. Tách vận tốc: u dọc thân xe, w ngang thân xe
fwd = (sin yaw, cos yaw); right = (cos yaw, -sin yaw)
u = dot(v, fwd); w = dot(v, right); speed = hypot(u, w)
slipping = slipTime > 0
slick = tâm xe nằm trong một mảng băng trơn, và bánh ở ngay trên mặt đất đó

if (grounded || airTime < coyoteTime) {
  // 4. Drift
  if (!drifting && drift && !slipping && abs(steer) > driftSteerThreshold && u > driftMinSpeed) { drifting = true; charge = 0 }
  if (drifting) {
    if (boostWait == 0 && abs(atan2(w, u)) > driftChargeAngle) charge += dt
    if (!drift || u < driftExitSpeed) {
      if (!drift && charge >= driftChargeTime) { boostTime = boostDuration; boostWait = boostCooldown }
      drifting = false; charge = 0
    }
  }

  // 5. Quay mũi xe
  rate = lerp(turnLow, turnHigh, clamp(speed / topSpeed, 0, 1)) * min(1, speed / pivotSpeed)
  if (drifting) rate *= driftYawMultiplier
  rate *= min(slipping ? slipSteer : 1, slick ? iceSteer : 1)
  yaw += steer * rate * (u < -reverseThreshold ? -1 : 1) * dt
  // tính lại fwd, right, u, w theo yaw mới

  // 6. Máy và phanh
  a = accel * (speedBuff > 1 ? skillAccel : 1) * (boostTime > 0 ? boostAccelMultiplier : 1) * min(slipping ? slipThrottle : 1, slick ? iceThrottle : 1)
  // trên băng thì mọi chữ brake, handbrakeDecel và coastDecel dưới đây còn nhân với iceBrake
  total = hypot(u, w)
  if (drift && !drifting && abs(steer) <= driftSteerThreshold) u = approach(u, 0, handbrakeDecel * dt)
  // dưới ngưỡng thì chạy tới luôn: dốc kéo xe đang đỗ lùi một chút mỗi nhịp, chỉ phanh thì không bao giờ lên dốc được
  else if (throttle > 0 && u < -reverseThreshold) u = min(0, u + brake * throttle * dt)
  // cộng 0.01: xe drift hay nằm đúng ở vmax, so sánh khít sẽ rẽ nhánh theo sai số làm tròn
  else if (throttle > 0 && total < vmax + 0.01)   u = min(vmax, u + a * throttle * (1 - accelFade * (total / vmax) ** 2) * dt)
  else if (throttle < 0 && u > reverseThreshold)  u = max(0, u + brake * throttle * dt)
  else if (throttle < 0 && u > -vmax * reverseSpeedFraction)
                                                  u = max(-vmax * reverseSpeedFraction, u + a * reverseAccelFraction * throttle * dt)
  else if (throttle == 0)                         u = approach(u, 0, coastDecel * dt)
  if (rooted) // rút ngắn vectơ (u, w) đi rootDecel * dt, dừng ở 0

  // 7. Bám ngang
  target = min(slipping ? slipGrip : drifting ? driftGrip : classGrip, slick ? iceGrip : vô cùng)
  grip = target < grip ? target : approach(grip, target, (classGrip - driftGrip) / gripRecoverTime * dt)
  before = hypot(u, w); w *= exp(-grip * dt)
  if (drifting && u > 0) u += (before - hypot(u, w)) * driftSpeedKeep
  if (hypot(u, w) > vmax) // rút ngắn vectơ (u, w) đi tối đa overspeedDecel * dt, không xuống dưới vmax
  v = fwd * u + right * w
} else {
  yaw += steer * lerp(turnLow, turnHigh, clamp(speed / topSpeed, 0, 1)) * airYawMultiplier * dt
}

// 8. Dốc và trần tốc độ
if (grounded && !rooted) v.xz -= gravity * slopePull * gradient * dt      // gradient của mặt đất dưới xe
if (grounded) v.y = dot(gradient, v.xz)   // leo nhanh bằng tốc độ lúc này: giữ tốc độ từ trước cú đâm thì xe nảy lên
if (length(v.xz) > hardSpeedLimit) // rút ngắn về hardSpeedLimit

// 9. Di chuyển, rồi xét mặt đất bằng một điểm dưới tâm xe
pos.xz += v.xz * dt
// ground: mặt cao nhất tại pos.xz trong số đất, lòng chảo, dốc, mặt cầu, nóc hộp, nóc trụ,
// mà không cao hơn pos.y + stepUpHeight
vyFall = max(-terminalFallSpeed, v.y - gravity * dt)
vyGround = dot(ground.gradient, v.xz)
if (đang bay) {
  off = max(đất dưới xe + height, ground.y + 1) - pos.y
  v.y = approach(v.y, clamp(off * 2.5, -8, 11), 45 * dt); pos.y = max(ground.y, pos.y + v.y * dt); grounded = false
} else if (grounded) {
  if (pos.y - ground.y > stepUpHeight || vyFall > vyGround + launchMargin) {
    grounded = false; v.y = vyFall; pos.y = max(ground.y, pos.y + v.y * dt)
  } else { pos.y = ground.y; v.y = vyGround }
} else {
  v.y = vyFall; pos.y += v.y * dt
  // đang bay lên mà pos.y + bodyHeight chạm gầm cầu: giữ dưới gầm, v.y = 0
  if (pos.y <= ground.y) { pos.y = ground.y; v.y = vyGround; grounded = true }
}
airTime = grounded ? 0 : airTime + dt
if (airTime > driftAirCancelTime) { drifting = false; charge = 0 }

// 10. Va chạm vật tĩnh (4.3), rồi trừ một nhịp vào boostTime, boostWait, slipTime
```

`impulse`, `launch` và `jump` đặt luôn `airTime = coyoteTime` khi hất xe lên, để xe không phanh lại giữa không trung.
Chúng cũng tắt drift. Đòn đánh, đạn và bẫy gọi chúng ở các bước khác của nhịp, không phải trong hàm này.
 `launch(T)` đặt `v.y = gravity · T / 2`. `jump(h, d)` dùng `T = 2·√(2h / gravity)` và tốc độ ngang
`d / T`.

### 4.3 Va chạm vật tĩnh

Xe là hình tròn bán kính `radius`. `n` là hướng đẩy ra khỏi vật, `pen` là độ lún.

```ts
pos.xz += n * min(pen, maxPushOutPerStep)
vn = dot(v.xz, n)
if (vn < 0) {
  v.xz -= (1 + wallRestitution) * vn * n
  // thành phần dọc tường vt giảm đi min(abs(vt), wallFriction * abs(vn))
  // mũi xe lệch hướng trượt dưới wallAlignMaxAngle: quay về hướng trượt, tối đa wallAlignSpeed * dt
}
```

Bỏ qua vật có đáy cao hơn đầu xe (đi dưới gầm), và vật mà xe bước lên được:

```ts
// p là điểm của vật gần tâm xe nhất, top là độ cao của vật tại đó
climb = pos.y - ground.y <= stepUpHeight ? max(0, dot(ground.gradient, p - pos.xz)) : 0
if (top <= pos.y + stepUpHeight + climb) // không phải tường
```

`climb` là độ cao mà con dốc sẽ đưa xe lên khi tới `p`. Thiếu nó thì xe đang lên dốc vấp vào mép mặt cầu: lúc mũi xe chạm mép, tâm xe
vẫn còn thấp hơn mặt cầu khoảng 0.6 m.

### 4.4 Hai xe chạm nhau

```ts
// mi, mj là mass; ri, rj là radius
// bỏ qua nếu một xe đã bị loại, hoặc abs(yi - yj) >= bodyHeight
n = hướng từ i sang j; pen = ri + rj - khoảng cách; nếu pen <= 0 thì thôi
// đẩy tách theo tỉ lệ khối lượng, tổng tối đa 2 * maxPushOutPerStep
V = dot(vi - vj, n); nếu V <= 0 thì thôi
J = (1 + carRestitution) * V / (1 / mi + 1 / mj)
vi -= J / mi * n; vj += J / mj * n
if (V > ramMinSpeed) { slipTime của cả hai ít nhất bumpSlipTime; tính sát thương nếu cặp này đã qua ramPairCooldown }
```

Sát thương xe `i` nhận:

```
ci = max(0, dot(vi, n)),  cj = max(0, −dot(vj, n))          phần tốc độ mỗi xe góp vào, đo trước va chạm
ST = min(ramDamageCap, ramDamagePerSpeed · (V − ramMinSpeed) · √(mj / mi) · lerp(ramAttackerShare, 1, cj / (ci + cj)))
```

Xe đang lao húc thì không dùng công thức này. Xe bị chạm mất đúng `damage` của skill và nhận `impulse`:

```
Máy Giặt, Thớt   ngang = (V + push / mj) · n                        lên = lift / mj
Máy Xay          ngang = (push / mj) · (hướng ngang của xe lao, về phía xe kia)   lên = lift / mj
```

`J` ở trên cũng không áp dụng cho cú đó. Trong 1 giây còn lại của cặp xe ấy, hai xe vẫn đẩy nhau như thường, với khối lượng của xe lao húc
nhân 20.

**Ví dụ tính tay.** Bồn Cầu (khối lượng 1.0) chạy 18 m/s đâm Tủ Lạnh (1.4) đang đỗ. `V` = 18, phần gốc là
0.7 × (18 − 8) = 7.0. Tủ Lạnh nhận 7.0 × √(1.0/1.4) × 1 = **5.9 ST**, tức 4% máu. Bồn Cầu nhận 7.0 × √(1.4/1.0) × 0.2
= **1.7 ST**. Sau cú đâm, Bồn Cầu còn 4.3 m/s, Tủ Lạnh bị đẩy đi 9.8 m/s.

## 5. Thông số chỉnh (Tuning knobs)

Mỗi thông số ghi trong JSON dạng `{ value, min, max, step }`. Cột "Khoảng" là min–max.

### 5.1 Hạng xe: `data/cars.json`

| Thông số | Nghĩa | Nhẹ | Trung | Nặng | Khoảng | Bước |
| --- | --- | --- | --- | --- | --- | --- |
| `mass` | Khối lượng khi va chạm | 0.8 | 1.0 | 1.4 | 0.6–2.0 | 0.1 |
| `accel` | Gia tốc lúc bắt đầu, m/s² | 20 | 16 | 12 | 8–30 | 1 |
| `brake` | Phanh, m/s² | 42 | 38 | 32 | 20–60 | 2 |
| `turnLow` | Tốc độ quay khi chậm, rad/s | 3.0 | 2.6 | 2.2 | 1.5–4.0 | 0.1 |
| `turnHigh` | Tốc độ quay ở tốc độ tối đa, rad/s | 1.6 | 1.35 | 1.1 | 0.8–2.5 | 0.05 |
| `classGrip` | Bám ngang, càng lớn càng ít trượt | 12 | 11 | 9 | 5–20 | 0.5 |
| `radius` | Bán kính va chạm, m | 1.2 | 1.3 | 1.5 | 1.0–1.8 | 0.1 |

### 5.2 Từng xe: `data/cars.json`

Tốc độ tối đa và máu lấy nguyên từ brief. Tỉ lệ dài, rộng, cao đo từ ảnh trong `Mockup-References/Cars/Views/`. Cỡ thật là
đề xuất, chọn sao cho √(dài × cao) bằng 2.7, 3.0 và 3.3 m cho hạng nhẹ, trung và nặng. Dùng để đặt tỉ lệ GLB và kiểm camera.
Hai xe hạng nhẹ to hơn mức đó từ 2026-12-28, theo yêu cầu của bạn sau khi xem trong game: Máy Xay có cùng khung với Thớt, Lò Vi Sóng to
tới mức súng của nó dựng thẳng lên còn dưới đường ngắm của camera (`car-models.md` mục 4.1). Trước đó chúng là 2.6 × 2.0 × 2.8 và
2.3 × 1.9 × 3.2 m. Cách lái và bán kính va chạm của chúng không đổi; chỉ hình và khối trúng đạn to lên.

| Xe | Hạng | `topSpeed` (m/s) | Dài × rộng × cao (m) |
| --- | --- | --- | --- |
| Bồn Cầu | Trung | 18 | 2.6 × 2.2 × 3.5 |
| Lavabo | Nhẹ | 20 | 2.8 × 2.5 × 2.6 |
| Chảo | Trung | 18.5 | 2.9 × 2.4 × 3.1 |
| Thớt | Nặng | 16.5 | 3.3 × 2.3 × 3.3 |
| Tủ Lạnh | Nặng | 15 | 3.3 × 2.7 × 3.3 |
| Máy Giặt | Nặng | 15.5 | 3.0 × 2.9 × 3.6 |
| Lò Vi Sóng | Nhẹ | 18 | 2.6 × 2.15 × 3.6 |
| Lò Nướng Bánh | Trung | 18.5 | 2.7 × 2.2 × 3.4 |
| Nồi Cơm Điện | Trung | 17.5 | 2.5 × 2.2 × 3.6 |
| Máy Xay | Nhẹ | 20 | 3.3 × 2.3 × 3.3 |

### 5.3 Lái chung: `data/handling.json`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| **Ga và lái** | | | | |
| `steerInTime` / `steerOutTime` | Thời gian đánh lái / trả lái, s | 0.12 / 0.08 | 0.03–0.3 | 0.01 |
| `pivotSpeed` | Dưới tốc độ này quay chậm dần, m/s | 4 | 1–8 | 0.5 |
| `accelFade` | Gia tốc mất bao nhiêu khi gần tốc độ tối đa | 0.65 | 0–0.9 | 0.05 |
| `coastDecel` | Tự chậm khi nhả ga, m/s² | 8 | 2–20 | 1 |
| `overspeedDecel` | Hãm khi vượt tốc độ tối đa, m/s² | 20 | 5–60 | 5 |
| `handbrakeDecel` | Phanh tay, m/s² | 14 | 5–30 | 1 |
| `reverseSpeedFraction` | Tốc độ lùi so với tốc độ tối đa | 0.45 | 0.2–0.8 | 0.05 |
| `reverseAccelFraction` | Gia tốc lùi so với gia tốc tới | 0.7 | 0.3–1 | 0.05 |
| `reverseThreshold` | Dưới tốc độ này `S` chuyển từ phanh sang lùi, `W` chuyển từ phanh sang chạy tới, m/s | 0.5 | 0.2–2 | 0.1 |
| `hardSpeedLimit` | Trần cho mọi nguồn tốc độ, cắt trước khi di chuyển, m/s | 45 | 40–60 | 1 |
| **Drift** | | | | |
| `driftMinSpeed` / `driftExitSpeed` | Tốc độ vào / ra drift, m/s | 8 / 5 | 2–12 | 0.5 |
| `driftSteerThreshold` | Bẻ lái ít nhất bao nhiêu mới vào drift | 0.3 | 0.1–0.6 | 0.05 |
| `driftYawMultiplier` | Quay nhanh hơn trong drift | 1.45 | 1–2 | 0.05 |
| `driftGrip` | Bám ngang trong drift | 2.8 | 1–6 | 0.2 |
| `driftSpeedKeep` | Phần tốc độ mất do trượt được trả lại | 0.85 | 0–1 | 0.05 |
| `gripRecoverTime` | Thời gian bám trở lại, s | 0.25 | 0.05–0.6 | 0.05 |
| `driftChargeAngle` | Góc trượt tối thiểu để tích, độ | 12 | 5–25 | 1 |
| `driftChargeTime` | Tích đủ để có tăng tốc, s | 0.7 | 0.4–1.5 | 0.05 |
| `driftAirCancelTime` | Trên không quá lâu thì hủy drift, s | 0.25 | 0.1–0.5 | 0.05 |
| `boostDuration` | Tăng tốc kéo dài, s | 0.8 | 0.2–2 | 0.1 |
| `boostCooldown` | Chờ để tích lại, tính từ lúc nhả, s | 2.0 | 0–5 | 0.25 |
| `boostMultiplier` | Nhân tốc độ tối đa khi tăng tốc | 1.2 | 1–1.5 | 0.05 |
| `boostAccelMultiplier` | Nhân gia tốc khi tăng tốc | 1.5 | 1–4 | 0.1 |
| **Trên không và mặt đất** | | | | |
| `terminalFallSpeed` | Tốc độ rơi tối đa, m/s | 40 | 20–60 | 5 |
| `fallDepth` | Sân hở: rơi khỏi sân sâu tới mức này thì bị hạ, m | 14 | 5–40 | 1 |
| `airYawMultiplier` | Xoay mũi xe trên không | 0.4 | 0–1 | 0.1 |
| `coyoteTime` | Còn lái được sau khi rời mép, s | 0.1 | 0–0.2 | 0.02 |
| `launchMargin` | Ngưỡng bay khỏi đỉnh dốc, m/s | 0.3 | 0–1 | 0.1 |
| `stepUpHeight` | Bậc cao nhất xe leo được, m | 0.35 | 0.1–0.6 | 0.05 |
| `slopePull` | Dốc kéo xe, so với trọng lực | 0.5 | 0–1 | 0.1 |
| `bodyHeight` | Chiều cao va chạm, m | 3.0 | 2–4 | 0.1 |
| **Tường** | | | | |
| `wallRestitution` / `wallFriction` | Độ nảy / ma sát | 0.2 / 0.25 | 0–0.6 | 0.05 |
| `wallAlignSpeed` | Mũi xe tự xoay theo tường, rad/s | 2.5 | 0–6 | 0.5 |
| `wallAlignMaxAngle` | Lệch quá góc này thì không tự xoay, độ | 70 | 30–85 | 5 |
| `maxPushOutPerStep` | Đẩy ra tối đa mỗi nhịp, m | 0.2 | 0.1–0.5 | 0.05 |
| **Đâm xe** | | | | |
| `carRestitution` | Độ nảy giữa hai xe | 0.3 | 0–0.8 | 0.05 |
| `bumpSlipTime` | Trượt bánh sau cú đâm, s | 0.25 | 0–0.6 | 0.05 |
| `ramMinSpeed` | Tiến sát nhanh hơn mức này mới có sát thương, m/s | 8 | 4–14 | 0.5 |
| `ramDamagePerSpeed` | ST cho mỗi m/s vượt ngưỡng | 0.7 | 0.2–1.5 | 0.05 |
| `ramAttackerShare` | Phần sát thương xe lao vào phải chịu | 0.2 | 0–0.5 | 0.05 |
| `ramDamageCap` | Trần mỗi cú, ST | 20 | 10–40 | 1 |
| `ramPairCooldown` | Giãn cách sát thương của một cặp xe, s | 1.0 | 0–3 | 0.25 |
| **Skill tác động lên xe** | | | | |
| `slipGrip` | Bám ngang khi trượt bánh | 1.5 | 0.5–4 | 0.25 |
| `slipThrottle` / `slipSteer` | Ga / lái còn lại khi trượt bánh | 0.3 / 0.6 | 0–1 | 0.1 |
| `minSpeedMultiplier` | Làm chậm không xuống dưới mức này | 0.4 | 0.2–0.6 | 0.05 |
| `skillAccel` | Nhân gia tốc khi có `speedBuff` | 4 | 1–6 | 0.5 |
| `rootDecel` | Hãm khi bị trói, m/s² | 90 | 40–200 | 10 |
| **Băng trơn** | | | | |
| `iceGrip` | Bám ngang | 1.2 | 0.3–8 | 0.1 |
| `iceThrottle` / `iceBrake` | Ga / phanh còn lại | 0.6 / 0.35 | 0.1–1 | 0.05 |
| `iceSteer` | Lái còn lại | 0.85 | 0.3–1 | 0.05 |
| **Gỡ kẹt** | | | | |
| `unstickMaxSpeed` | Phải chậm hơn mức này, m/s | 3 | 1–6 | 0.5 |
| `unstickDelay` | Đứng chờ sau khi bấm `R`, s | 0.6 | 0.2–2 | 0.1 |
| `unstickCooldown` | Hồi chiêu, s | 5 | 1–15 | 1 |

Khi chỉnh, giữ `hardSpeedLimit` không quá 60: ở mức đó xe đi 1 m mỗi nhịp, vẫn nhỏ hơn bán kính xe nhẹ (1.2 m) nên không
xuyên tường.

### 5.4 Camera: `data/camera.json`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| `pivotHeight` | Điểm xoay cao hơn chân xe, m | 5.2 | 4.5–6 | 0.1 |
| `distance` | Camera lùi ra từ điểm xoay, m | 10 | 6–14 | 0.5 |
| `pitchDefault` | Góc nhìn đứng mặc định, âm là chúi, độ | −10 | −20–0 | 1 |
| `pitchMin` | Chúi nhiều nhất, độ | −35 | −40–−15 | 1 |
| `pitchMax` | Ngẩng nhiều nhất, độ | 15 | 0–30 | 1 |
| `fovVertical` / `fovVerticalFast` | Góc nhìn dọc thường / lúc nhanh, độ | 62 / 70 | 45–80 | 1 |
| `fovFrom` / `fovTo` | Bắt đầu nở / nở hết, so với tốc độ tối đa | 0.6 / 1.5 | 0.3–2 | 0.1 |
| `fovSmoothTime` | Làm mượt góc nhìn, s | 0.25 | 0–1 | 0.05 |
| `recenterDelay` | Không đụng chuột bao lâu thì tự về sau đuôi, s | 2.0 | 0.5–5 | 0.5 |
| `recenterTime` | Hằng số thời gian khi trôi về, s | 0.35 | 0.1–1 | 0.05 |
| `recenterMinSpeed` | Chạy nhanh hơn mức này mới tự về, m/s | 5 | 0–10 | 1 |
| `verticalSmoothTime` | Làm mượt chiều đứng, s | 0.12 | 0–0.5 | 0.02 |
| `groundClearance` | Cao hơn mặt đất ít nhất, m | 0.6 | 0.3–2 | 0.1 |
| `mouseSensitivity` | Radian mỗi pixel; người chơi chỉnh được | 0.0022 | 0.0005–0.006 | 0.0001 |

## 6. Số đo kỳ vọng

Kết quả mô phỏng trên mặt phẳng với thông số ở mục 5. Đây là số để test tự động so vào. Chỉnh thông số thì cập nhật
bảng này cùng lúc.

| Xe | 0 tới 90% (s) | Phanh dừng (m) | Bán kính cua ở tốc độ tối đa / 8 m/s (m) | Quay 180° thường / drift (s) | Tốc độ còn sau drift 180° |
| --- | --- | --- | --- | --- | --- |
| Bồn Cầu | 1.28 | 4.1 | 13.3 / 3.9 | 2.47 / 1.97 | 99% |
| Lavabo, Máy Xay | 1.15 | 4.6 | 12.5 / 3.3 | 2.08 / 1.68 | 91% |
| Chảo, Lò Nướng Bánh | 1.32 | 4.3 | 13.7 / 3.9 | 2.47 / 1.97 | 98% |
| Thớt | 1.57 | 4.1 | 15.0 / 4.8 | 3.02 / 2.33 | 99% |
| Tủ Lạnh | 1.43 | 3.4 | 13.6 / 4.9 | 3.02 / 2.33 | 98% |
| Máy Giặt | 1.48 | 3.6 | 14.1 / 4.9 | 3.02 / 2.33 | 98% |
| Lò Vi Sóng | 1.03 | 3.7 | 11.3 / 3.4 | 2.08 / 1.68 | 94% |
| Nồi Cơm Điện | 1.25 | 3.9 | 13.0 / 3.9 | 2.47 / 1.97 | 99% |

Các số khác:
- **Dốc nhảy** 20°, cao 3 m, chạy hết tốc độ: bay 0.87–1.0 giây, xa 13 m (Tủ Lạnh) tới 20 m (Lavabo).
- **Lượn zíc-zắc bằng drift:** cách tốt nhất tìm được chỉ đạt 99.5% tốc độ chạy thẳng, nên không có lợi.
- **Trong vòm cuối bán kính 12 m**, mọi xe vẫn chạy vòng được ở 87–93% tốc độ tối đa.
- **Né một vật nằm giữa đường** (lách ngang 3.5 m, phản xạ 0.25 giây) ở tốc độ tối đa cần thấy trước 15–16 m.
- **Chi phí:** 10 xe mỗi nhịp hết khoảng 0.04 ms trên máy dev, tức khoảng 0.2% một khung hình.

## 7. Sân thử mốc 1 và 2

Từ 2026-12-27, sân mặc định là **Mặt Trăng** (`arenas.md`). Sân thử vẫn còn ở `?arena=testTrack`: khối màu trơn, đủ để thử mọi luật ở
trên, và là sân đã dùng để mô phỏng. Tọa độ là (x, z); góc là hướng của khối, tính theo `yaw`.

| Khối | Vị trí và kích thước | Để thử |
| --- | --- | --- |
| Tường ngoài | Bán kính 60 | Trượt dọc tường |
| Lòng chảo giữa sân | (0, 0), R 10, sâu 2.5 | Lên xuống dốc cong |
| Lòng chảo nhỏ | (34, 20), R 8, sâu 2 | Chạy cắt ngang mép hố |
| Dốc nhảy | (−30, −28), 135°, 6 × 8.24, cao 3 | Nhảy. Có 24 m lấy đà và 26 m trống để đáp |
| Cầu 1 | (−28, 0), 0°: mặt cầu 7 × 10, cao 4.5, dày 0.4, hai đầu nối dốc 20° dài 12.36 | Hai tầng, chui gầm, rơi khỏi cầu |
| Cầu 2 | (12, −34), 80°, cùng kích thước | Như trên, đặt chéo |
| Trụ | (20, 0) r 2.5 cao 6; (−10, 30) r 3 cao 8; (−5, −20) r 1.5 cao 5 | Vòng số 8, nấp |
| Hộp | (5, 22), 25°, 6 × 2.5, cao 2.5; (−40, 36), 45°, 4 × 4, cao 3 | Góc cạnh, che camera |
| Rào mỏng (`thin`) | (40, −10), −40°, 0.6 × 8, cao 1.2; (14, 44), 0°, 10 × 0.6, cao 1.2 | Rào thấp: chạy vào thì dừng, nhảy hay bay thì qua |
| Điểm xuất phát | 10 điểm trên vòng bán kính 48, cách nhau 36°, điểm đầu ở (0, 48), nhìn về tâm | |

Có một xe người lái, đổi giữa 10 bộ số trong menu hoặc bằng phím `1`–`0`, và 0–9 bot. Từ mốc 2 có thêm máu, sát thương và
skill, và bot có ba kiểu: đứng yên, chạy vòng, đánh trả (`skills.md` mục 3.10).

## 8. Trường hợp biên (Edge cases)

| Tình huống | Xử lý |
| --- | --- |
| Vừa có tăng tốc vừa bị làm chậm | Nhân với nhau: ×1.7 và chậm 45% còn ×0.94. Không bao giờ dưới ×0.4 |
| Bị trói khi đang trên không | Bay hết đà, chạm đất mới bị hãm. Ngoài mép sân hở thì cứ rơi tiếp |
| Xe thò nửa thân ra ngoài mép sàn | Vẫn đứng vững: chỉ tính đất dưới tâm xe. Tâm xe qua mép là rơi |
| Bị hất khi đang trói | Vẫn bị hất. Chạm đất thì hãm lại nếu còn thời gian trói |
| Hết drift đúng lúc bị đâm | Không có tăng tốc, mất phần đang tích |
| Chạy vào hông hoặc đầu cao của dốc | Như đụng tường |
| Bị bẫy làm trượt khi đang trên băng trơn | Số nào trơn hơn thì lấy, không nhân với nhau |
| Drift ra khỏi băng trơn | Bám lại dần như khi hết drift, không khựng |
| Rơi trúng nóc xe khác | Hai xe bị đẩy tách theo chiều ngang. Chỉ tốc độ ngang tính vào sát thương |
| Hai xe trùng tâm (sau Hoán Đổi) | Đẩy tách theo hướng mũi xe có id nhỏ hơn |
| Nhiều xe kẹp nhau, hoặc kẹp giữa xe và tường | Xử lý từng cặp theo thứ tự cố định, có thể lún tạm rồi được đẩy ra dần ở các nhịp sau |
| Đổi sang xe to hơn khi sát tường | Lún tối đa 0.3 m, được đẩy ra trong 2 nhịp |
| Lao vào vật cản khi bị hất, 40 m/s trở lên | Có thể lún tới khoảng 1 m rồi được đẩy ra trong dưới 0.1 giây. Chấp nhận, che bằng hiệu ứng va chạm |
| Xe bị loại | Hết va chạm ngay nhịp đó. Mảnh vỡ chỉ là hình ảnh ở client |
| Đếm ngược đầu round | Input lái bị bỏ qua, camera vẫn xoay được |
| Cửa sổ mất focus | Coi như nhả mọi phím. Hiện menu "Bấm để chơi tiếp"; chơi tiếp thì phải bấm phím lại |
| Bấm `Esc` (chuột thoát pointer lock) | Hiện menu, xe không nhận input. Phím nào vẫn đang giữ thì có tác dụng lại khi chơi tiếp |
| Trận đấu trong lúc menu mở | Sân thử: đứng yên. Chơi mạng: vẫn chạy, xe không nhận input |
| Trình duyệt chưa cho khóa chuột (khoảng 1 giây sau `Esc`) | Vào chơi ngay, xoay góc nhìn bằng con trỏ thường, và xin khóa lại vài lần |
| Tab chạy nền rồi quay lại | Offline: chạy bù tối đa 5 nhịp mỗi khung hình, phần còn lại bỏ. Online: nhảy tới hiện tại (`network.md` mục 5) |
| Input hỏng (NaN, ngoài khoảng −1 tới 1) | Đổi NaN thành 0, cắt về khoảng. Server cũng kiểm tra |

## 9. Mạng (Networking)

Cách chơi mạng, số liệu và kết quả đo nằm ở `network.md`. Ở đây chỉ còn những gì luật lái phải giữ để mạng chạy được:
- Hàm mỗi nhịp chỉ nhận trạng thái và input rồi trả trạng thái mới. Không dùng `Math.random`, `Date`, hay đối tượng
  Babylon trong `src/game/`.
- Trạng thái là dữ liệu thuần, chuyển thành JSON được, gồm cả các bộ đếm thời gian.
- Người và bot dùng chung một kiểu input: ga, lái, drift, hướng ngắm, các nút.

**Ai quyết định.** Server chạy cùng mã này và quyết định vị trí, sát thương đâm, hạ gục. Client chỉ gửi input. Client
đoán trước chuyển động và cú đẩy khi đâm, nhưng không tự trừ máu.

**Xe mình.** Đoán ngay bằng cùng mã. Khi có snapshot thì đặt lại theo server rồi chạy lại các input server chưa xử lý.

**Xe khác.** Cũng chạy tiếp bằng cùng mã, giả sử họ giữ nguyên input cuối, để cả hai xe nằm ở cùng một thời điểm trên
màn hình. Khoảng lệch giữa xe địch trên màn hình và trên server, đo trong mô phỏng nháp ở ping 150 ms, trước khi có mạng thật:

| Cách vẽ xe khác | Trung vị | 1% tệ nhất |
| --- | --- | --- |
| Nội suy giữa hai snapshot (như brief v0.1) | 4.4 m | trên 5.6 m |
| Kéo thẳng theo vận tốc | 0.2 m | trên 1.4 m |
| Chạy tiếp mô phỏng từ input cuối | gần 0 | trên 1.3 m |

**Sửa sai.** Trạng thái đổi ngay, hình vẽ được kéo dần trong 0.2 giây. Trên 2.5 m, hoặc sau `R`, Hoán Đổi, đầu round thì đặt
thẳng vào chỗ mới: luật nào dời xe đi như vậy phải tăng `teleports`.

**Không dùng lockstep.** Cùng máy, cùng input thì kết quả giống hệt. Nhưng chỉ cần làm tròn trạng thái về số 32 bit là
sau 30 giây đã lệch 6 m. Hai trình duyệt khác nhau cũng có thể lệch như vậy, nên luôn phải sửa theo server.

## 10. Phụ thuộc (Dependencies)

- `design/game-brief.md` v0.2: tốc độ, hạng, máu, skill, vòm. Đã có và khớp với tài liệu này.
- Skill `babylon-scaffold`: khung dự án, `window.game`, Vitest, Playwright. Đã có.
- Thư viện: Babylon.js 9.40. Không cần thư viện vật lý.
- Asset: không cần ở mốc 1.

Dựa vào tài liệu này: `skills.md`, `items.md`, `arenas.md`, `network.md`.

## 11. Tiêu chí nghiệm thu (Acceptance criteria)

### Vitest (luật thuần)

1. Mười xe đạt đúng tốc độ tối đa (±0.1 m/s), và mọi số trong bảng mục 6 đúng trong khoảng ±5%.
2. Với mọi xe, bán kính cua ở tốc độ tối đa lớn hơn ở 8 m/s ít nhất 2.5 lần.
3. Drift quay 180° nhanh hơn bẻ lái thường ít nhất 15% và còn ít nhất 85% tốc độ.
4. Drift 0.5 giây không có tăng tốc. Drift 1.0 giây có, tốc độ đỉnh 120% (±1%). Lần tăng tốc thứ hai cách lần đầu ít
   nhất 2.7 giây.
5. Quét các kiểu lượn zíc-zắc bằng drift: không kiểu nào tiến nhanh hơn chạy thẳng.
6. Đâm tường: tốc độ còn lại khớp bảng 3.5 (±5 điểm phần trăm), không mất máu. Thoát khỏi tường tới 10 m/s dưới 2.2
   giây.
7. Lao 45 m/s vào tường dày 0.5 m, 1600 lần với góc và vị trí khác nhau: không lần nào xuyên qua.
8. Dốc nhảy 20° cao 3 m: bay 0.8–1.1 giây và đáp bằng bánh. Mọi xe leo được dốc 30° từ đứng yên.
9. (Mốc 2) Đâm xe: khớp bảng 3.6 (±0.1 ST). Bám đuôi xe chạy cùng hướng không có sát thương. Không cú nào quá 20 ST.
   Hai lần có sát thương của cùng một cặp cách nhau ít nhất 1 giây. Lao húc, bay và nhảy: tiêu chí của `skills.md` mục 9.
10. (Mốc 2) Hiệu ứng: trói dừng xe trong 0.2 giây; hai cái chậm 45% và 20% cho kết quả như một cái 45%; chậm 80% còn
    40% tốc độ; `launch(1.2)` giữ xe trên không 1.2 giây (±0.05) ở trọng lực 9 và 20.
11. Gỡ kẹt: từ 5000 vị trí ngẫu nhiên trên mỗi sân (sân thử, Mặt Trăng, Sao Mộc, Đảo Dung Nham, Vệ tinh Băng) với 9 xe khác, chỗ mới không bao giờ chạm vật cản hay
    xe khác, và luôn nằm trong vòm. Với vòm 60 m, lúc nào cũng tìm được chỗ.
12. Cùng seed, cùng input, 10 xe, 60 giây: hai lần chạy cho trạng thái giống hệt nhau.
13. Trên cả năm sân, mười xe chạy ngẫu nhiên, từ mốc 2 kèm hiệu ứng ngẫu nhiên, 5 seed, mỗi seed 3 phút: không NaN, không ra khỏi sân,
    không chìm quá 0.4 m dưới mặt đất quá 2 nhịp liền, không lún vào vật cản quá 0.3 m lâu hơn 0.5 giây, không kẹt quá
    5 giây.
14. Mười xe mỗi nhịp hết trung bình dưới 0.1 ms, trên cả năm sân.

Lên dốc, qua cầu, đâm trên dốc: tiêu chí R2 của `arenas.md`.

### Playwright (qua `window.game`)

15. `hold('KeyW', true)` rồi `step(120)`: xe đạt ít nhất 90% tốc độ tối đa. `hold('KeyD', true)` thì xe rẽ phải.
16. Với khối hộp cỡ của cả 10 xe, ở góc chúi 35°, 10°, 0° và ngẩng 15°: tia tâm ngắm không cắt xe mình. Ở góc mặc định,
    phần mặt đường bị xe che không kéo dài quá 15 m trước tâm xe, và cả xe nằm trong khung hình 16:9.
17. Góc nhìn dọc là 62° khi đứng yên và 70° ở 150% tốc độ tối đa. Bật giảm chuyển động thì luôn 62°.
18. Chạy thẳng, ngắm lệch 90°, không đụng chuột: sau 2 giây camera bắt đầu trôi, sau 3.5 giây còn lệch dưới 5°. Có chuột
    là dừng ngay.
19. Bấm `KeyR` khi đứng sát tường: sau 0.6 giây xe ở chỗ mới, đạp ga đạt 10 m/s trong 1 giây.
20. Cửa sổ mất focus khi đang giữ `W`: mọi phím được nhả, xe tự chậm dần, không chạy tiếp.

### Trên máy thật và với người thật

21. Laptop card tích hợp, 1080p, 10 xe hộp trên sân thử, 60 giây: 95% khung hình dưới 17 ms, không khung nào quá 50 ms.
22. Ba người chưa lái bao giờ, mỗi người 5 phút tự do rồi 2 phút chạy vòng số 8 quanh hai trụ (20, 0) và (−10, 30). Đạt
    khi mỗi người bấm `R` không quá 1 lần trong 2 phút đó, và trung bình chấm từ 4/5 cho cả hai câu "xe nghe lời tay lái"
    và "muốn lái tiếp". Đây là bản đo được của câu "Lái 2 phút không bực" trong brief v0.1.

### Kết quả tới mốc 2 (2026-12-26, thêm Mặt Trăng 2026-12-27, đủ mười kit 2026-12-28, thêm Sao Mộc 2026-12-29, thêm Đảo Dung Nham 2026-12-30, thêm Vệ tinh Băng 2026-12-31)

| Tiêu chí | Kết quả |
| --- | --- |
| 1–14 | Đạt trong Vitest. 11, 13 và 14 chạy trên cả năm sân. 13 chạy kèm skill và hiệu ứng ngẫu nhiên. 14: 0.02–0.05 ms mỗi nhịp trên máy dev khi 10 xe đánh nhau bằng mười kit mới |
| 15–20 | Đạt trong Playwright. Mức 70° của 17 kiểm bằng toán trong Vitest |
| 21 | **Chưa kiểm.** Máy dev không có card tích hợp. Số đo trên máy dev ở `skills.md` mục 9, tiêu chí S13 |
| 22 | **Chưa kiểm.** Bạn đã lái và thấy ổn. Còn thiếu ba người chưa lái bao giờ |

### Mốc 3

23. Ping 150 ms, mất gói 2%: xe địch trên màn hình lệch server có trung vị dưới 0.3 m, 1% tệ nhất dưới 2 m. Đo trên server
    thật với bộ skill mới: trung vị 0.11–0.17 m, **đạt**; 1% tệ nhất 1.9–2.4 m tùy bốn xe nào đánh nhau, **vượt một chút** vì xe bay, nhảy và
    bị hất nhiều. Test giữ mức 2.5 m (`network.md`, tiêu chí N1).

## 12. Để sau

- **Trọng lực thấp cho Mặt Trăng.** Đã có arena thứ hai nên bật được rồi, nhưng **chưa bật, chờ bạn quyết**. Ở 9 m/s², xe đang Xả Nước bay
  qua dốc 3 m xa tới 91 m, gần hết sân. Lúc bật cần hạ dốc hoặc giới hạn tốc độ lúc rời dốc.
- **Mặt băng trơn** cho phần băng của Đảo Dung Nham, nếu bạn muốn: luật đã có, chỉ cần khai `slick` (`arenas.md` mục 8).
- **Trợ ngắm cho gamepad:** `skills.md` mục 10.
