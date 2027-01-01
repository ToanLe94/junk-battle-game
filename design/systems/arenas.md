# Arena: map và cách đưa map vào game (Arenas)

Trạng thái: **Mặt Trăng, Sao Mộc, Đảo Dung Nham và Vệ tinh Băng đã vào game** (v4.1, 2027-01-01: Vệ tinh Băng có
băng trơn và tinh thể phá được, mục 3.14 và 3.15). Người chơi chọn sân trong menu; ai chưa
chọn thì vào Mặt Trăng. Sân thử cũ vẫn còn ở `?arena=testTrack`. Hai arena còn lại trong brief chưa làm. Kết quả kiểm ở cuối mục 7.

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
| Lan can cầu và rào ở mép sàn | Bỏ hết lan can của 12 cầu, và 31 rào bê tông ở mép sàn giữa các cầu | Bạn yêu cầu, để sân nguy hiểm hơn: 20 chỗ bạn gạch đỏ trên ảnh. Rào nằm giữa sàn, thùng, rào năng lượng phía ngoài và lan can quanh cổng nam giữ nguyên |
| Điểm xuất phát | Cách tâm 42 m, mỗi xe xoay về phía có đường trống | 46 m như Mặt Trăng thì đứng sát mép; nhìn thẳng vào tâm thì trước mặt là khoảng không |
| Tiếng rơi vào mây | Dùng lại tiếng hơi nước đã có, hạ giọng | Không tốn credit. Muốn tiếng riêng thì gen sau |

Riêng cho **Đảo Dung Nham**, sân gộp Mặt Trăng, Sao Hỏa, băng và dung nham trên một tảng đá (`mix`). Bạn đã duyệt hình, bảo chỉ bỏ lan can
cầu, và "xe rơi xuống dung nham thì bị mất máu dần":

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Mất máu bao nhiêu | 10% máu đầy mỗi giây, xe nào cũng vậy | Xe to không lợi hơn xe nhỏ. Đủ 10 giây để tìm đường lên, mà lội qua một lần vẫn đau |
| Trong dung nham lái thế nào | Vẫn lái, bắn và dùng skill. Tốc độ tối đa còn 70% | Rơi xuống là bị phạt chứ không phải hết lượt |
| Ra bằng đường nào | Chín bờ thoải, mỗi bờ rộng từ 5 m. Bờ khác là vách đứng cao 2 m. Bay hoặc nhảy qua vách cũng được | Có đường lên thì mới là "mất máu dần", không thì là án tử chậm |
| Bị đẩy xuống rồi cháy hết máu | Người đẩy được tính hạ, dù xe đó cháy bao lâu. Tự lái xuống thì không ai được điểm | Như rơi khỏi Sao Mộc |
| Khiên và bất tử | Bất tử thì không cháy. Khiên thì đỡ được như đỡ lửa | Dung nham là lửa. Chỉ vực thẳm mới không gì cứu được |
| Mép ngoài của tảng đá | Rơi ra là bị hạ, y như Sao Mộc | Hình là một hòn đảo giữa không gian, không có gì đỡ ở dưới |
| Lan can | Bỏ ở ba cầu. Rào bê tông trên đất giữ nguyên | Bạn chọn vậy. Dốc cụt phía tây cũng không có lan can, cho cùng kiểu |
| Mặt băng | Bám đường như đất | Bạn chưa yêu cầu trơn. Muốn trơn thì xem mục 8 |
| Cầu | Thấp hơn ảnh một chút: mặt cầu 2.6 m, dốc 24° | Ảnh dốc hơn mức 25° mà mọi sân phải theo |
| Bố cục | Đúng như ảnh đã duyệt. Khoảng một chục món dời 1–2 m, đoạn đường gãy cao thêm 0.35 m | Chỗ cũ có khe giữ xe lại |
| Trời | Trái Đất, mặt trời, hành tinh có vành và các mặt trăng nằm rải quanh trời. Không có cột khói, vệ tinh và tàn lửa bay của ảnh | Trong ảnh chúng chen vào một góc nhìn. Trong game người chơi quay đủ vòng |
| Tiếng cháy trong dung nham | Dùng lại tiếng lửa đã có | Không tốn credit |

Riêng cho **Vệ tinh Băng** (`ice`), dựng theo `Mockup-References/Arena_3dEnvironment/Environment_4`. Bạn bảo dựng 3D bằng Blender 5.3 rồi đưa
vào game luôn, rồi (2027-01-01) bảo làm băng trơn và tinh thể phá được. Những điều dưới đây là Claude chọn và **bạn chưa duyệt**:

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Theo ảnh nào | 4_1 và 4_4: cùng một bố cục, một ảnh chụp ngang, một ảnh chụp từ trên. 4_2 và 4_3 là một bố cục khác | Hai bố cục không gộp được thành một sân |
| Khe băng | Ba khe sâu 2.4 m, vách đứng. Rơi xuống không mất máu, không bị hạ. Lên bằng bốn dốc tuyết | Trong ảnh thấy đáy băng, nên đó là khe chứ không phải vực. Vực đã có ở Sao Mộc, dung nham có ở Đảo Dung Nham |
| Khe không y như ảnh | Khe nam dài ra tới dưới cầu, hai khe đông bắc nối làm một. Khe nào cũng rộng khoảng 7 m trở lên | Có chỗ trong ảnh khe hẹp hơn chiếc xe: rơi xuống là kẹt, và không đủ chỗ cho dốc lên |
| Cầu đông nam | Xoay thêm 19° so với ảnh, mặt cầu cao 2.6 m | Để cầu bắc ngang khe nam và hai đầu nằm trên đất phẳng. Từ mặt cầu xuống đáy khe là 5 m |
| Bốn cổng ở rào | Hai cổng to ở hai bên: đường dốc lên sàn cao 4.6 m. Hai dốc phía bắc chạy dọc theo rào | Trong ảnh dốc bắc đâm thẳng vào rào: lên tới nơi là hết đường |
| Đồ đạc | Đúng loại và đúng chỗ như ảnh; món nào chặn đường hoặc tạo khe kẹt thì dời, xa nhất khoảng 5 m. Thùng ở rìa áp sát vào rào | Quy tắc ở mục 3.2 |
| Lan can | Không cầu nào có, chỉ có gờ thấp màu vàng | Bạn đã bỏ lan can trên hai sân trước |
| Băng trơn ở đâu | Bảy mảng nhỏ, 4% mặt sân, nằm trên các đường hay chạy. Tuyết và đáy khe thì bám như đất | Bạn bảo làm, không nói chỗ. Cả sân trơn thì mọi trận đều là trượt; đáy khe mà trơn thì khó lên dốc |
| Trơn bao nhiêu | Phanh còn 35%, ga còn 60%, gần như mất bám ngang. Tốc độ tối đa giữ nguyên | Vào thẳng thì qua thẳng, không bị phạt. Bẻ lái hay phanh trên đó thì phải tính trước |
| Tinh thể nào phá được | Cả 13 cụm, to nhỏ đều được. Cụm càng to càng nhiều máu (30–130) | Người chơi không phải đoán cụm nào phá được |
| Vỡ rồi thì sao | Còn gốc thấp, xe chạy qua được. Mọc lại sau 45 giây, và nguyên vẹn khi vào round mới | Sân không trống dần về cuối trận |
| Mảnh văng | Không làm ai mất máu | Bạn chưa yêu cầu. Thêm thì cụm to ở giữa thành quả bom ai cũng kích được |
| Hành tinh có vành | Treo cao hơn ảnh | Đúng chỗ trong ảnh thì từ ghế lái nó khuất sau rào |
| Dòng nhắc khi xuống khe | Không có | Dưới đó không có gì hại xe, và dốc nhìn thấy được |

## 1. Tổng quan (Overview)

Một arena rộng 120–165 m, thuộc một trong ba kiểu:

- **Có đất** (Mặt Trăng, sân thử): lòng chảo có tường ngoài, địa hình, và những món đồ đứng trên đó.
- **Hở** (Sao Mộc): những sàn treo trên trời, nối nhau bằng cầu. Ngoài sàn và cầu không có gì cả (mục 3.8).
- **Có bờ** (Đảo Dung Nham): một mảnh đất hình gì cũng được, có địa hình như kiểu đầu, có sông dung nham chảy qua, và ngoài mép là vực
  như kiểu thứ hai (mục 3.10 và 3.11).

Sân có đất còn có thể có **khe** (Vệ tinh Băng): những lỗ sâu có vách đứng, xuống được và lên được, trong một lòng chảo có tường ngoài
(mục 3.12 và 3.13).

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

Đảo Dung Nham:

- Bốn vùng đất vá lại thành một hòn đảo trôi giữa không gian: nhìn màu đất dưới bánh là biết mình đang ở đâu.
- Dung nham là chỗ để ủi người khác xuống, và cũng là đường tắt cho ai chịu mất máu.
- Ba cây cầu là chỗ ai cũng phải qua. Đứng chờ ở đầu cầu thì có lợi, nhưng sau lưng là dung nham.
- Sân rộng nhất: có chỗ để chạy trốn, và mười xe không giẫm lên nhau.

Vệ tinh Băng:

- Lòng chảo tuyết trên một vệ tinh lạnh: cụm tinh thể xanh cao hơn cả nhà ở giữa sân, rào tổ ong sáng quanh rìa, hành tinh có vành trên đầu.
- Ba khe băng là chỗ để ủi người khác xuống. Xuống đó không chết, nhưng bị bắn từ trên đầu trong lúc tìm dốc lên.
- Hai cổng to ở hai bên và hai cây cầu là chỗ cao để bắn xuống. Ai ở trên đó thì cũng lộ mặt với cả sân.
- Lạc đường thì nhìn cụm tinh thể ở giữa, máy rửa chén phía tây, máy giặt phía đông.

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
- Mỗi điểm xuất phát trống, có 8 m đường thẳng phía trước, cách điểm bên cạnh hơn 20 m. Đất ở đó phẳng nên xe không tự trôi, và sau lưng đủ
  trống để camera lùi hết cỡ.
- Quanh mỗi bệ rơi đồ trống 3 m.
- **Không có chỗ kẹt.** Xe rơi vào bất cứ đâu cũng tự chạy ra được, không cần bấm `R`. Hai mặt phẳng song song thì hoặc chạm nhau,
  hoặc cách nhau từ 3.2 m: hẹp hơn thì xe rơi ngang vào khe là mắc lại. Trên Đảo Dung Nham có vài kẽ đá mà xe không ngang bằng vẫn nằm
  gọn: ở đó `R` phải đưa ra được.
- Xe xuất phát quay lệch khỏi tâm tối đa 66°.
- Dưới 200 món đồ. Hơn thì phải tăng `MOST_THINGS` trong `src/render/arenaToon.ts`; mỗi món tốn một chỗ trong bộ nhớ của shader.

Địa hình (hố, gờ, vành, bờ) và các loại khối: `car-handling.md` mục 3.11.

### 3.3 Hình phải khớp luật

- Mặt đất nhìn thấy lệch mặt đất xe chạy dưới 4 cm.
- Món đồ: 95% bề mặt trong tầm xe lệch khối va chạm dưới 0.35 m, chỗ lệch nhất dưới 0.8 m (dây điện của tủ lạnh). Ngược lại,
  chỗ nào xe đụng được thì phải có thứ để thấy ở gần đó: 90% chỗ dưới 0.65 m, chỗ xa nhất dưới 0.95 m. Đảo Dung Nham được nới tới 0.8 và
  1.15 m, vì đá và cột đèn của nó thon dần lên trên.
- Khối của món nào đẩy camera (`blocksCamera`) thì phải bọc hình tới tận nóc: ở tầm 2.6–9 m, 90% bề mặt cách khối dưới 0.5 m. Xe không lên tới
  đó, nhưng camera bay ở tầm ấy và chỉ biết tránh khối. Món nằm nghiêng thì chia khối thành bậc.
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
- Ba món to của Mặt Trăng, thùng chồng hai tầng trở lên của Sao Mộc, hai cái máy, thùng to, hai cụm tinh thể và hai cổng to của Vệ tinh Băng
  (`blocksCamera` trong JSON) và tường ngoài còn đẩy camera lại gần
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

Con số từng món nằm trong `data/arenas.json`, mục `jupiter`: 7 sàn, 12 cầu, 95 món đồ.

| Phần | Chi tiết |
| --- | --- |
| Sàn giữa | Đa giác rộng 26 m, cao 1.36 m, có 3 rào bê tông ở giữa và 2 bệ rơi đồ. Mép để hở cả vòng |
| Sáu sàn ngoài | Mỗi sàn rộng 33 m, tâm cách giữa sân 43.5 m, mặt sàn ở độ cao 0. Xa nhất cách tâm 60 m |
| Cầu | Rộng 8.6 m, không lan can (`rails` 0). Sáu cầu từ sàn giữa ra (thoải, lên 1.36 m), sáu cầu nối các sàn ngoài thành vòng |
| Rào năng lượng | 19 tấm cao 4.8 m ở phía ngoài. Tấm màu cam chắn cổng phía nam. Phía trong và cạnh các cầu để hở |
| Chỗ nấp | 43 chồng thùng từ một tới ba tầng, 20 rào bê tông, 4 thùng phuy, một đống sắt vụn |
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
sàn. Đi chậm mà sắp ra mép thì dừng rồi lùi lại, vì không còn gì chặn xe. Bị đẩy mạnh thì vẫn rơi, và đang rơi mà có chiêu bay hoặc nhảy thì dùng.

### 3.9 Chọn sân

- Menu có một ô ảnh cho mỗi sân, dưới nút chơi. Bấm ô nào thì trang tải lại ở sân đó, và lần sau mở game vẫn vào sân đó. Số sân lẻ thì ô cuối
  nằm ngang hết hàng.
- `?arena=<id>` trong địa chỉ thắng lựa chọn đã lưu, nên gửi link là gửi luôn cả sân.
- **Chơi mạng:** phòng thuộc về sân lúc nó được tạo. "Chơi nhanh" chỉ ghép với người cùng sân. Nhập mã của phòng ở sân khác thì trang tự
  mở sân đó, bấm vào phòng là xong.
- Sân thử không có trong menu và không chơi mạng được.

### 3.10 Đảo Dung Nham có gì

Con số từng món nằm trong `data/arenas.json`, mục `mix`: 133 món đồ, 243 khối va chạm và 704 đoạn vách bờ. Đất rộng 14 700 m², dung nham
1 400 m² (Mặt Trăng rộng 11 300 m²).

| Phần | Chi tiết |
| --- | --- |
| Tảng đá | Hình méo, nơi xa nhất cách tâm 83 m. Ngoài mép là vực |
| Bốn vùng | Đất xám Mặt Trăng phía tây, đất đỏ Sao Hỏa ở bắc, tây nam và đông nam, băng ở giữa, nam và đông bắc. Chỉ khác màu |
| Sông dung nham | Một sông chính chạy từ bắc xuống nam qua giữa sân, một sông phía tây, một sông phía đông. Mặt dung nham thấp hơn đất 2 m. Vài chỗ chảy qua mép đảo thành thác |
| Cầu | Ba cầu qua sông chính, rộng 7 m, mặt cầu cao 2.6 m, không lan can |
| Đường trên cao | Một dốc cụt phía tây, một vòm và một đoạn đường gãy phía đông |
| Bờ thoải | Chín chỗ dốc từ dung nham lên đất |
| Món to | Tủ lạnh, lò nướng, máy giặt, hai ống lớn, bốn cụm tinh thể băng, ba mỏm đá, ba dàn đèn, chảo ăng-ten |
| Chỗ nấp | 32 rào bê tông, 22 tảng đá, thùng hàng và đồ lặt vặt |
| Địa hình | 7 hố, có gờ; 14 gò thấp ở rìa, dốc nhất 24.7° |
| Bệ rơi đồ | 8 bệ, rải cả bốn vùng |
| Xuất phát | 10 điểm cách tâm 45 m, đều trên đất phẳng |

**Vẽ.** Ba bậc sáng, bóng đổ tính một lần và viền đen như hai sân kia. Khác ở chỗ:

- **Dung nham** chảy theo dòng sông, có vỏ nguội trôi và kẽ sáng (`lavaToon.ts`). Bật "Giảm chuyển động" thì nó đứng yên.
- Vách bờ ngả đỏ ở chỗ gần dung nham, và mặt đất sát bờ hắt ánh cam.
- Mặt đất là một ảnh chụp từ trên xuống, 3072 × 3072.

### 3.11 Bờ, vực và dung nham

**Bờ.** `coast` trong JSON là hai đường viền: của đất (`shore`) và của cả tảng đá (`rim`). Trong đất là đất, trong đá mà ngoài đất là dung
nham, ngoài đá là vực. Mỗi đoạn viền là một vách: chặn xe ở dưới, không là gì cả với xe ở trên. Đạn và mắt bay qua sông được, và dừng ở
vách hay mặt dung nham.

**Trong dung nham** (`burn`, `slow`, chỉnh được trong bảng chỉnh số):

- Xe chạy trên mặt dung nham, mất **10% máu đầy mỗi giây**, tốc độ tối đa còn 70%. Lên bờ thì còn cháy và chậm thêm 0.6 giây.
- Chạy trên cầu hay bay ngang phía trên thì không sao. Bất tử thì không cháy.
- Đang bị người khác đốt mà rơi xuống thì cháy theo cái mạnh hơn, không cộng dồn.
- **Tính hạ gục:** ai đẩy hoặc bắn trúng xe đó trong 5 giây trước khi nó xuống thì được tính, dù nó cháy lâu bao nhiêu. Lên được bờ quá một
  giây thì thôi. Không ai đẩy thì bảng tin ghi "… cháy trong dung nham", và không ai được điểm.
- Mìn, vật phẩm và bẫy rơi xuống dung nham thì mất. Bẫy phun ra mà chạm dung nham thì không mở.
- `R` không kéo xe lên khỏi dung nham: nó chỉ dời xe sang chỗ khác dưới đó. Nếu không thì bấm `R` là đường lên nhanh nhất.
- Màn hình ghi "Dung nham đốt xe! Tìm bờ thoải để lên".

**Ra khỏi mép đảo** thì theo luật rơi của mục 3.8. Theo dòng dung nham trôi qua mép cũng vậy.

**`R` trên dải đất hẹp.** Giữa rào và dung nham có những dải không đủ 1.5 m đất quanh xe. Ở đó `R` tìm lần hai với đòi hỏi thấp hơn (0.2 m
tới mép, 48 hướng, xa tới 16 m, sang bờ kia cũng được), rồi lần ba xuyên qua cả vật cản, cho xe nằm trong kẽ kín.

**Bot** biết đất được chia thành những mảnh không lõm (`areas`), nên đi vòng quanh sông và qua cầu. Rơi xuống dung nham thì nó theo dòng tới
bờ thoải đáng đi nhất, phanh lại, chỉnh thẳng rồi mới lên. Bị ép giữa rào và dung nham, sau lưng không còn 2.5 m để quay đầu, thì nó chịu
bỏng mà lội qua. Trước một đỉnh dốc mà với tốc độ đang có nó sẽ bay ra khỏi đảo thì nó phanh, và không bấm skill lao về phía đó.

### 3.12 Vệ tinh Băng có gì

Con số từng món nằm trong `data/arenas.json`, mục `ice`: 75 món đồ, 144 khối va chạm và 78 đoạn vách khe. Rộng 11 300 m² như Mặt Trăng, trong đó
khe chiếm 600 m².

| Phần | Chi tiết |
| --- | --- |
| Tường ngoài | Bán kính 60, rào năng lượng hình tổ ong màu xanh và tím cao 5.75 m, có cột và đèn cam |
| Khe băng | Tây 134 m², nam 231 m², đông bắc 230 m². Sâu 2.4 m |
| Dốc lên khỏi khe | Bốn dốc tuyết 24°, rộng 8.2–9 m: khe tây một, khe nam một, khe đông bắc hai |
| Cầu | Đông nam: mặt cầu cao 2.6 m, bắc qua khe nam. Tây bắc: vòm cao 4.6 m, chui qua được. Cả hai không lan can |
| Đường trên cao | Hai cổng to ở phía tây nam và đông nam, hai dốc dọc rào phía bắc: sàn cao 4.6 m |
| Dốc nhảy | Một tấm dốc cao 1.4 m trên dải đất giữa khe tây và khe nam |
| Món to | Cụm tinh thể cao 11 m ở giữa sân, sáu cụm lớn khác, máy rửa chén phía tây, máy giặt phía đông, hai container |
| Chỗ nấp | 28 rào bê tông (9 cái có màn hình, 4 cái có mũi tên, 2 cái có biển báo), thùng hàng, sáu cụm tinh thể nhỏ |
| Băng trơn | Bảy mảng, 490 m²: mục 3.14 |
| Tinh thể | 13 cụm, cụm nào cũng phá được: mục 3.15 |
| Địa hình | 5 hố, sâu 0.5–2.55; 11 gò tuyết thấp. Chỗ dốc nhất 24.1° |
| Bệ rơi đồ | 8 bệ, cách tâm 21–50 m, không bệ nào nằm trong khe |
| Xuất phát | 10 điểm cách tâm 45 m, đều trên đất phẳng |

**Vẽ.** Ba bậc sáng, bóng đổ tính một lần (tính lại khi một cụm tinh thể vỡ hay mọc lại) và viền đen như các sân kia. Khác ở chỗ:

- Tuyết sáng nhất sân, nên bậc tối ngả xanh chứ không ngả xám: xe màu nào đứng trên đó cũng nổi.
- Băng dưới khe và tinh thể sáng thêm ở mép và ở phía ngược sáng, như có ánh sáng đi xuyên qua.
- Rào tổ ong là tấm sáng nhìn xuyên qua được, có ánh sáng chạy nhẹ trên đó. Bật "Giảm chuyển động" thì đứng yên.
- Vết bẩn chỉ có trên đồ do người làm. Tuyết, băng và tinh thể thì sạch.

### 3.13 Khe băng

**Khe** là `coast` có `pits` mà không có `rim` và không có `burn`: một mảnh đất tròn có lỗ, dưới lỗ là đáy phẳng ở độ cao `level`, ngoài rìa là
tường. Vách mỏng như vách bờ ở mục 3.11: chặn xe ở dưới, không là gì cả với xe ở trên. Đạn và mắt bay qua khe được, và dừng ở vách hay ở đáy.

- Xe rơi xuống khe thì chạy tiếp dưới đáy, không mất máu, không chậm, không ai được tính gì.
- Dưới đó là đất như mọi chỗ khác: bẫy ném xuống thì mở, mìn và vật phẩm nằm được. Riêng **bẫy từ trên trời** thì không rơi xuống khe: dưới đó
  chỉ có một, hai lối ra, bẫy nằm giữa đường là chắn mất lối.
- Ra bằng **dốc** (`slopes`), hoặc bay, nhảy, bị hất lên. Vách thì không xe nào leo được.
- `R` không kéo xe lên khỏi khe: nó dời xe sang chỗ khác dưới đó, như trong dung nham. Ở trên thì nó giữ 1.5 m đất quanh xe, như cạnh vực.
- Muốn chui dưới cầu đông nam thì phải đi dưới khe: từ đáy tới gầm cầu 4.4 m.

**Bot** coi mép khe như vật cản: đi vòng qua, phanh khi sắp lao xuống, đi chậm mà sát mép thì lùi lại, không nhảy vào khe. Ở dưới rồi thì nó tìm
dốc gần nhất. Đang nhắm một món đồ hay một chiếc xe nằm dưới khe thì nó chạy thẳng xuống.

### 3.14 Băng trơn

**`slick`** trong `data/arenas.json` là những hình bầu dục: tâm, hướng, rộng, dài. Xe có tâm ở trong đó, và đứng ngay trên mặt đất, thì trượt. Trên
cầu, trên dốc hay trên nóc một vật bắc qua đó thì không. Sân nào cũng khai được; giờ chỉ Vệ tinh Băng có.

| | Đất thường | Băng trơn |
| --- | --- | --- |
| Phanh từ 18 m/s (xe nhẹ / vừa / nặng) | 4.1 / 3.7 / 4.7 m | 12.1 / 11.0 / 12.9 m |
| Từ đứng yên tới 15 m/s | 1.1 / 0.9 / 1.6 giây | 1.9 / 1.4 / 2.6 giây |
| Quay mũi 90° ở 18 m/s: còn trôi theo hướng cũ | 1.6–2.6 m/s | 8.9–12.6 m/s |
| Tốc độ tối đa, drift | như thường | như thường |

- Không phải là hiệu ứng xấu: không có biểu tượng, không miễn được, không ai được tính gì. Ra khỏi băng là bám lại.
- Trượt bánh vì bẫy hay cú đâm (`slipTime`) mà đang trên băng thì lấy số nào trơn hơn, không nhân với nhau.
- **Bot** biết phanh ở đó không ăn, nên phanh sớm hơn trước khi tới mép khe.
- Số chỉnh: nhóm "Băng trơn" trong `data/handling.json` (`car-handling.md` mục 5.3) và trong bảng chỉnh số.

**Vẽ.** Băng trong xanh đậm, có vệt xước và viền tuyết đắp quanh mép. Vệt bóng trên đó chạy theo góc nhìn. Bản đồ nhỏ tô xanh sáng. Xe trượt ngang nhanh
hơn 2.5 m/s thì hất bụi tuyết.

### 3.15 Tinh thể phá được

**`crystals`** trong `data/arenas.json` cho biết loại đồ nào phá được và máu của nó. Món nào mang loại đó thì phá được.

| Cụm | Máu | | Thứ làm nó mất máu | Mất bao nhiêu |
| --- | --- | --- | --- | --- |
| Giữa sân, tây nam | 130 | | Đạn, đạn của vũ khí nhặt | Như trúng xe |
| Nam, đông nam | 90 | | Luồng phun | Như phun vào xe |
| Đông, tây, trong hố | 70 | | Mọi thứ nổ: món đồ khổng lồ, bom, bình gas, vệ tinh, khiên và bẫy có Nộ khi vỡ tung | Như một chiếc xe ở chỗ đó |
| Hai cụm ở cổng | 50 | | Xe húc nhanh hơn 8 m/s | 6 × phần vượt 8 m/s × khối lượng xe |
| Cột đơn, cụm nhỏ | 40, 30 | | Phao, dao, lửa, vũng, vệt trên đường | Không |

- **Nứt:** dính phát đầu là có vết nứt. Mất một phần ba rồi hai phần ba máu thì thêm vết, và vết nào cũng to ra.
- **Vỡ:** khối va chạm mất ngay, với xe, đạn, mắt và camera. Mảnh bắn ra không làm ai mất máu. Còn lại một gốc thấp để biết chỗ; xe chạy qua được.
- **Húc vỡ** thì xe đi tiếp với 80% tốc độ. Húc mà chưa vỡ thì dừng như đụng tường.
- Thứ đang nằm trên nóc cụm (mìn, vật phẩm) thì rơi xuống đất. Vũng nằm trên đó thì mất.
- **Mọc lại** sau 45 giây, khi trong tầm của nó không có xe, vật phẩm hay mìn nào. Có thì chờ. Round mới thì mọi cụm nguyên vẹn.
- Phá tinh thể không được điểm và không hồi máu.
- Thời gian mọc lại, sát thương của cú húc và tốc độ giữ lại chỉnh được trong bảng chỉnh số, nhóm "Tinh thể".
- **Luật hỏi sân thì hỏi `standing(arena, world.crystals)`**, không hỏi sân gốc: đó là sân đang có thật lúc này. `stepWorld` đã làm sẵn cho mọi luật nó gọi.

**Bot** coi tinh thể như vật cản, không cố ý phá. Cụm vỡ rồi thì nó đi thẳng qua.

**Hình và tiếng.** Mảnh băng nhọn văng theo cỡ cụm, chớp trắng, sương, rồi bóng đổ của cụm biến mất khỏi mặt đất. Tiếng lấy từ hai file đã có
(`effects.md` mục 3.7). Trên bản đồ nhỏ, cụm còn đứng là một dấu sáu cạnh.

## 4. Con số (Formulas)

### 4.1 Địa hình

Độ cao của đất tại một điểm là tổng của các phần sau. `d` là khoảng cách tới tâm của phần đó.

| Phần | Độ cao | Dốc nhất |
| --- | --- | --- |
| Hố bán kính `R`, sâu `D` | `−D/2 · (1 + cos(π·d/R))` | `π·D/(2R)` |
| Vành hoặc gờ cao `h` ở bán kính `R`, chân rộng `w` | `h · (1 − t²)²` với `t = (d − R)/w` | `1.54 · h/w` |
| Bờ cao `h`, từ `a` tới `b` | `h · t² · (3 − 2t)` với `t = (d − a)/(b − a)` | `1.5 · h/(b − a)` |
| Hố có đáy phẳng bán kính `f` | `−D/2 · (1 + cos(π·t))` với `t = max(0, d − f)/(R − f)` | `π·D/(2(R − f))` |
| Gò cao `h`, nửa rộng `w`, nửa dài `l` | `h · (1 − a² − b²)²` với `a` = ngang/`w`, `b` = dọc/`l` | `1.54 · h/w` |

Ví dụ: vành đá cao 2.2, chân rộng 7.3: `1.54 × 2.2 / 7.3 = 0.464`, tức 24.9°.

`src/game/arena.ts`, `tools/arena/moon.py`, `tools/arena/mix/relief.py` và `tools/arena/ice/relief.py` tính cùng công thức này. Sửa một bên thì
phải sửa cả bốn; test so hình với luật.

Sân hở không có địa hình: ngoài sàn và cầu, đất tính là sâu 100 m (`BOTTOM`), tức sâu hơn mọi thứ rơi được trước khi biến mất. Bị hạ sau
`√(2 × 14 / 20) = 1.18` giây kể từ lúc rời mép.

### 4.2 Ngân sách

| | Mặt Trăng | Sao Mộc | Đảo Dung Nham | Vệ tinh Băng | Mức cho phép |
| --- | --- | --- | --- | --- | --- |
| Tam giác trong file | 59 152 | 32 584 | 43 071 | 42 435 | 60 000 |
| Dung lượng file | 2.97 MB, trong đó ảnh 0.85 MB | 2.45 MB, trong đó ảnh 1.14 MB | 2.76 MB, trong đó ảnh 0.99 MB | 2.87 MB, trong đó ảnh 0.88 MB | 3.5 MB |
| Draw call, map và một xe | 29 | 28–32 | 25–31 | 19–25 | |
| Draw call, 10 xe đánh nhau, lúc nặng nhất | 99 | 103 | 125 | 118 | 150 (brief) |
| Tam giác, 10 xe đều là mô hình, đủ mười kit, lúc nặng nhất | 278 nghìn | 272 nghìn | 291–345 nghìn | 295 nghìn | 300 nghìn (brief) |

Vệ tinh Băng đo ngày 2026-12-31: hai trận 2 phút, 1 440 khung hình, mười xe, có vật phẩm. Trung vị 75 draw call và 197 nghìn tam giác, không
khung hình nào vượt mức.

**Đo lại cả ba sân ngày 2026-12-30** (mỗi trận 2 phút, 720 khung hình, mười xe, có vật phẩm): trung vị Mặt Trăng 254 nghìn tam giác, Sao Mộc
201 nghìn, Đảo Dung Nham 235–244 nghìn. **Vượt 300 nghìn:** Mặt Trăng 3.6% khung hình (nặng nhất 349 nghìn), Đảo Dung Nham 0–2.4%, Sao Mộc
không. Các hiệu ứng thêm từ ngày 28 đã ăn hết phần dư của Mặt Trăng. Card đồ họa vẫn thừa sức (R10), nên chưa cắt gì.

Số cũ trong bảng đo trong trận thật: Mặt Trăng ngày 2026-12-28, Sao Mộc ngày 2026-12-29. Riêng Mặt Trăng chiếm khoảng 97 nghìn tam giác, Sao Mộc khoảng 76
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
| Xe trong dung nham mà bay hay nhảy | Lên được bờ như thường, còn cháy thêm 0.6 giây |
| Xe chui dưới cầu bằng đường dung nham | Được: gầm cầu cách mặt dung nham 4 m |
| Đang trong dung nham thì bị trói, đóng băng | Vẫn cháy. Hết trói mới lái ra được |
| Trôi theo dung nham qua mép đảo | Rơi, và bị hạ như rơi khỏi mép |
| Rơi xuống khe băng | Chạy tiếp dưới đáy, không mất máu. Lên bằng dốc tuyết |
| Dừng xe ngay trên gốc một cụm đã vỡ | Cụm không mọc lại cho tới khi xe đi |
| Camera đang ở chỗ một cụm vừa mọc lại | Cụm đó mờ đi như mọi vật che xe |
| Hai xe húc cùng một cụm trong một nhịp | Cả hai đi qua. Người làm nó vỡ là xe tới trước |
| Băng trơn sát mép khe | Không có: mảng nào cũng cách mép khe ít nhất một chiếc xe. Trôi xuống khe thì là vì vào quá nhanh |
| Trên cầu đông nam, ngay phía trên khe | Như trên mọi cây cầu. Bot cũng không coi đó là mép khe |
| Bay ngang khe mà hụt | Rơi xuống khe, hoặc đập vào vách rồi trượt xuống |
| Tắt "Đèn neon tỏa sáng" trên Vệ tinh Băng | Tinh thể và rào vẫn sáng, chỉ mất quầng |
| Hồi sinh | Luôn trên đất, không bao giờ trong dung nham |
| Địa chỉ có `?arena=` lạ | Mở sân đã chọn lần trước |
| Đổi kích thước cửa sổ | Quầng sáng tính lại cỡ, không nháy |
| Sửa `data/arenas.json` mà chưa dựng lại map | Game vẫn chạy với luật mới, hình cũ. Test báo đỏ |

## 6. Mạng và phụ thuộc (Networking, Dependencies)

- Arena cố định suốt trận, nên không gửi gì về nó qua mạng, trừ tinh thể: cụm nào không còn nguyên thì snapshot kể máu của nó, và chỉ khi có thay đổi
  (`network.md` mục 3.2). Server đọc cùng `data/arenas.json`, không cần file hình. Mỗi phòng nhớ sân lúc
  được tạo; các sân chơi mạng được liệt kê ở `ARENAS` trong `src/net/lobby.ts`. Vào nhầm sân thì server từ chối bằng mã 409, kèm tên
  sân của phòng (`network.md` mục 3.7).
- **Chỉ server nói xe nào đã rơi.** Máy người chơi thấy xe rơi ngay, nhưng không tự loại ai: gói tin tới sau có thể nói xe đó đã kịp lên lại.
- `design/game-brief.md`: ngân sách, các arena. `car-handling.md`: khối va chạm, độ dốc. `items.md`: bệ rơi đồ. `effects.md`: hình và tiếng
  lúc rơi.
- Blender 4.5 LTS dựng Mặt Trăng, Blender 5.3 dựng Sao Mộc, Đảo Dung Nham và Vệ tinh Băng. Game và test không cần Blender.
- Code phần luật: `src/game/arena.ts` (đất, sàn, cầu, vách bờ, băng trơn, tia), `crystals.ts` (tinh thể: máu, vỡ, mọc lại), `coast.ts` (chỗ nào là đất, dung nham, khe hay vực), `roads.ts` (đường đi
  giữa các sàn cho bot), `trails.ts` (đường đi quanh sông và khe, và đường ra khỏi đó, cho bot), `damage.ts` (bị hạ vì rơi, cháy trong dung nham).
- Code phần hình: `src/render/arenaFile.ts` (đọc file), `arenaModel.ts` (dựng và làm mờ), `arenaTones.ts` (ánh sáng của từng sân),
  `arenaToon.ts` (shader), `lavaToon.ts` (dung nham), `arenaAir.ts` (bầu trời, mây, rào năng lượng, sét), `sunlight.ts` (bóng),
  `neonGlow.ts` (quầng sáng),
  `ground.ts` (đặt đồ nằm theo dốc), `sinking.ts` (xe chìm vào mây), `arenaView.ts` (vẽ khối khi không có hình).

## 7. Tiêu chí nghiệm thu (Acceptance criteria)

### Vitest

- **R1. Bố cục.** Mục 3.2, cho cả năm sân, và phần bố cục của mục 3.8 cho Sao Mộc. Chỗ kẹt: thả xe hẹp nhất và xe rộng nhất vào mọi khe
  hẹp dưới 3 m, mũi chĩa thẳng vào vật, và vào hơn 1 000 chỗ ngẫu nhiên nằm giữa hai món. Lần nào xe cũng phải tự ra được.
- **R2. Lên xuống.** Mười xe qua mọi cầu của bốn sân, cả hai chiều, từ đứng yên, dưới 8 giây và không chạm gì. Dốc
  15°, 20°, 25° dẫn lên mặt cầu hay hộp đều không vấp. Đâm trên dốc không làm xe nảy lên quá 10 cm. Dốc không giúp leo lên vật đứng cạnh nó.
- **R3. Tra cứu.** Bảng tra "vật nào ở gần" không bỏ sót vật nào ở 8 000 điểm ngẫu nhiên. Mười xe mỗi nhịp dưới 0.1 ms.
- **R4. File hình.** Của cả bốn sân: dựng từ đúng dữ liệu hiện tại, dưới 60 000 tam giác và 3.5 MB, đủ mesh và ảnh.
- **R5. Thấy sao đụng vậy.** Mục 3.3, cho cả bốn sân. Chỗ nào xe đứng được thì có đất, sàn hay dung nham để thấy. Ở mép đảo, hình lệch đường viền
  tối đa 8 cm.
- **R8** (phần không cần trình duyệt). Mục 3.3, cho cả bốn sân: khối bọc hình tới tầm bay của camera.
- **R6** (phần không cần trình duyệt). File thiếu, sai hoặc cụt: không sót mesh nào, không đụng tới xe, console ghi lý do.
- **R13. Sân hở.** Mục 3.8: ngoài sàn và cầu không có đất; rơi quá 14 m là bị hạ, dù có khiên; ai được tính; mìn, trap và vật phẩm rơi ra
  ngoài thì mất; `R` tránh mép; camera nhìn xuống; hình và tiếng lúc rơi. Bot chạy quanh Sao Mộc mà hầu như không tự rơi. Qua mạng: xe rơi
  tiếp cho tới khi server nói đã bị hạ.
- **R15. Mây.** Các tấm mây luôn được vẽ từ xa tới gần, đủ mặt, và chỉ gửi lại cho card đồ họa khi thứ tự đổi.
- **R16. Bờ.** Mục 3.11: ở 20 000 điểm ngẫu nhiên, bảng tra đất, dung nham hay vực cho cùng câu trả lời như đếm cạnh. Vách chặn xe ở dưới, không
  chặn xe ở trên. Đạn bay qua sông và dừng ở vách.
- **R17. Dung nham.** Mười xe đều mất 10% máu đầy mỗi giây, đi chậm hơn gần 30%, cháy thêm 0.6 giây sau khi lên. Trên cầu, trên không, bất tử:
  không sao. Ai được tính. Mìn, vật phẩm, bẫy rơi xuống thì mất. `R` không kéo lên. Camera không ngửa xuống. Dòng nhắc trên màn hình.
- **R18. Đường ra.** Chín bờ thoải, tâm xe có từ 5 m bề ngang để lên. Từ mọi chỗ tới mọi chỗ trên đất đều có đường. Bot rơi xuống bất cứ đâu
  cũng lái ra được với phần lớn máu. Bot lao nhanh tới cầu thì phanh trước đỉnh, không bay khỏi đảo.
- **R19. Khe băng.** Mục 3.13: xe chạy qua mép thì rơi xuống, không mất máu, không leo được vách. Mọi xe lên và xuống được cả bốn dốc. Đạn và mắt
  bay qua khe, dừng ở vách và ở đáy. Dưới đó bẫy mở được, vật phẩm nằm được. Bẫy từ trên trời không rơi xuống. `R` không kéo lên, và ở trên thì
  tránh mép khe. Các sân khác không có khe nào.
- **R21. Băng trơn.** Mục 3.14: trên băng phanh dài hơn gấp đôi, tốc độ tối đa không đổi, ra khỏi băng là bám lại. Trên vật bắc qua băng thì không trơn.
  Bot phanh kịp trước mép khe khi vừa rời băng.
- **R22. Tinh thể.** Mục 3.15: đúng thứ nào làm nó mất máu, mất bao nhiêu. Vỡ thì xe, đạn và mắt đi qua. Mọc lại đúng giờ, không bao giờ đè lên xe. Round mới
  thì nguyên vẹn. Qua mạng (N10 của `network.md`): chỉ server nói cụm nào vỡ, và mọi máy thấy như nhau.
- **R20. Bot và khe.** Nó đi vòng qua, phanh trước mép, và chạy xuống khi đích nằm dưới đó. Rơi xuống bất cứ đâu cũng tự lên được. Từ mọi chỗ tới
  mọi chỗ trên đất đều có đường.

### Playwright (game thật trong trình duyệt)

- **R6. Vào sân.** Người chơi không chỉnh gì thì vào Mặt Trăng, có hình đầy đủ. File hỏng thì vẽ khối, xe vẫn là mô hình; Sao Mộc thì vẽ
  sàn, cầu và đồ đạc, bên dưới để trống; Đảo Dung Nham thì vẽ đất, dung nham màu cam và để trống ngoài mép; Vệ tinh Băng thì vẽ đất và ba khe.
- **R7. Ngân sách.** Trên cả bốn sân, 10 xe đều là mô hình, đánh nhau có vật phẩm: không quá 150 draw call và 300 nghìn tam giác, không
  shader nào biên dịch muộn, kể cả khi cầu mờ đi.
- **R8. Vật che.** Chui gầm cầu, hay đứng khuất sau lò nướng: lúc đầu xe bị che gần hết, 20 nhịp sau thấy hơn một nửa. Tựa lưng vào tủ
  lạnh, lò nướng, máy giặt, cột rào (12 chỗ): không chỗ nào khung hình bị một màu phủ kín. Cột của sân thử cũng mờ đi như vậy, và shader
  cho việc đó đã có sẵn từ đầu trận.
- **R9. Bloom.** Bật thì chỗ quanh neon sáng lên, hơn 40% khung hình không đổi, không chỗ nào tối đi. Quầng sáng không xuyên qua tủ
  lạnh.
- **R12. Viền đen.** Đồ trên cả bốn sân có viền: viền chiếm từ 0.15% (Sao Mộc) hay 0.4% tới 3% khung hình.
- **R13. Rơi, từ ghế người lái.** Lao khỏi mép Sao Mộc: thấy xe mình rơi, bị hạ, rồi trở lại trên một sàn.
- **R17. Dung nham, từ ghế người lái.** Máu tụt, màn hình ghi phải làm gì, dung nham chảy.

- **R19. Khe băng, từ ghế người lái.** Dưới đáy khe vẫn thấy đường, giữ ga thì lên hết dốc, máu còn nguyên.
- **R21. Băng trơn, từ ghế người lái.** Phanh từ 8 m/s: trên băng xe trôi xa gần gấp đôi trở lên. Mảng băng khác màu hẳn với tuyết cạnh nó.
- **R22. Tinh thể, từ ghế người lái.** Bắn vỡ một cụm: hình của nó biến mất, rồi lái thẳng qua chỗ đó.
- **R14. Chọn sân.** Bấm ảnh sân khác trong menu thì trang mở sân đó, tải lại vẫn còn. Nhập mã phòng ở sân khác thì trang tự mở sân đó, và vào
  được phòng. Ở `server.test.ts` (Vitest): chơi nhanh chỉ ghép người cùng sân.

### Trên máy thật và với người thật

- **R10. Hiệu năng.** Như S13 của `skills.md`: 10 xe, 1080p, 95% khung hình dưới 17 ms.
- **R11. Giống ảnh.** Bạn lái một vòng và thấy đúng là map đã duyệt.

### Kết quả của Vệ tinh Băng (2026-12-31)

| Tiêu chí | Kết quả |
| --- | --- |
| R1–R8, R12, R14, R19, R20 | Đạt trong Vitest và Playwright. Vitest cả dự án: 1 805 test, không test nào đỏ. Playwright: 117/118. Test đỏ là E9 của `effects.md`: nó đếm hình trong một icon đã được vẽ lại, đỏ từ trước khi có sân này |
| Chỗ kẹt (R1) | Tìm kỹ hơn test: 14 454 lần thả xe vào các khe hẹp, và 53 711 lần thả từ trên xuống mặt đất, đáy khe, mặt cầu, nóc vật. Không lần nào mắc |
| Khung hình tối đen (R8) | Chụp ở 6 000 chỗ, một phần ba sát vật to, có cả đáy khe và nóc vật: không chỗ nào một màu chiếm quá 35% khung hình. Lần đầu thì có 7 trong 3 000 chỗ: camera nằm trong máy giặt và máy rửa chén, vì hai cái máy nghiêng ra ngoài khối của chúng tới 1.1 m. Giờ khối của chúng chia thành bậc, và có test canh cho mọi sân |
| Đường ra (R20) | Thả 180 bot xuống khắp ba khe: xe nào cũng ra được, nửa số xe sau 3.5 giây, chín phần mười sau 5.5 giây, chậm nhất 19 giây |
| Bot tự rơi xuống khe | Mười bot chạy vòng 240 phút-xe: 102 lần, 1.9% thời gian ở dưới. Đánh nhau 240 phút-xe: 39 lần, 0.7% thời gian. Trước khi bot biết coi mép khe là vật cản thì 13.7% |
| Bot đứng yên | 216 trận 3 phút, bị hất, trói, đổi chỗ lung tung: không xe nào đứng tại chỗ quá 5 giây mà không bị trói |
| Đấu tay đôi | 2 700 trận, trung bình 36 giây, 4 trận không ngã ngũ. Xe thắng 38–58% (cùng phép đo, Mặt Trăng 41–57%): Máy Xay và Lavabo mạnh nhất, Lò Nướng Bánh yếu nhất |
| Luật cho mười xe | 0.04–0.05 ms mỗi nhịp, mức cho phép là 0.1 ms |
| R10 | Máy dev (RTX 4060 Ti, 1080p), mười xe đánh nhau 20 giây: 100% khung hình dưới 17 ms. Card đồ họa mất 3.4 ms mỗi khung (Mặt Trăng 3.3), trang mất 2.4 ms (Mặt Trăng 2.2). **Chưa kiểm** trên card tích hợp |
| Chơi mạng | Hai trình duyệt thật trong một phòng: một xe lao xuống khe tây rồi lên dốc, cả hai màn hình thấy nó ở cùng một chỗ, máu còn nguyên |
| Bốn sân cũ | Hình giống từng điểm ảnh ở 20 góc nhìn, và cùng một hạt ngẫu nhiên thì trận đấu diễn ra y như trước. Chỉ khác một chỗ, sửa cho mọi sân: Bẫy Lốc Xoáy không còn kéo xe xuyên qua vật cứng (`skills.md` mục 3.6) |
| R11 | **Chờ bạn lái thử** |

### Kết quả của băng trơn và tinh thể phá được (2027-01-01)

Đo trên bản đã có vòng đấu, đồ nhặt, máu, giáp và bản đồ nhỏ.

| Tiêu chí | Kết quả |
| --- | --- |
| R21, R22, N10 và mọi tiêu chí cũ | Đạt. Vitest 1 932 test, Playwright 130/130, không test nào đỏ |
| Chỗ kẹt | 69 000 lần thả xe, một nửa khi cả 13 cụm đã vỡ: không lần nào mắc |
| Chơi mạng | Hai trình duyệt thật trong một phòng: cụm phía nam vỡ sau 34 lần trúng đạn, hai máy thấy nó vỡ cùng lúc, cùng nghe tiếng, và xe lái qua chỗ đó được |
| Bot | Rơi xuống khe khi đánh nhau: 84 lần có băng trơn, 80 lần không có, trong 400 phút-xe. Không khác |
| Đấu tay đôi | 5 400 trận, trung bình 36 giây, 7 trận không ngã ngũ. Xe thắng 40–60% (Mặt Trăng cùng phép đo: 44–57%): Máy Xay mạnh nhất, Lò Nướng Bánh yếu nhất. Bảng ở `skills.md` mục 4.5 |
| Luật cho mười xe | 0.07 ms mỗi nhịp, mức cho phép 0.1 ms. Mặt Trăng 0.04 |
| R10 | Máy dev, 1080p, mười xe đánh nhau 20 giây: 100% khung hình dưới 17 ms, card đồ họa mất 3.4 ms. Bóng đổ chỉ vẽ lại khi có cụm vỡ hay mọc lại: 1.6 ms trong đúng khung hình đó |
| Ngân sách | Hai trận, 1 200 khung hình: trung vị 78–83 draw call và 209–219 nghìn tam giác, nặng nhất 121 và 317 nghìn (0.3% khung hình vượt 300 nghìn) |
| Ba sân kia | Hình giống từng điểm ảnh ở 15 góc nhìn, trận đấu cùng hạt ngẫu nhiên diễn ra y như trước |
| Cảm giác lái, tiếng vỡ, card tích hợp | **Chờ bạn lái và nghe** |

### Kết quả của Đảo Dung Nham (2026-12-30)

| Tiêu chí | Kết quả |
| --- | --- |
| R1–R8, R12, R14, R16–R18 | Đạt trong Vitest và Playwright. Playwright cả dự án: 113/113 |
| Chỗ kẹt (R1) | 35 500 lần thả xe vào các khe, không lần nào mắc. Trước đó có vài khe giữ được xe, nên khoảng một chục món đã dời |
| Đường ra (R18) | Thả 180 bot xuống khắp các sông: không xe nào cháy hết máu, nửa số xe ra sau 2.7 giây, chín phần mười sau 4.7 giây |
| `R` | Từ 28 000 chỗ trên đất: chỗ nào cũng tìm được nơi trống. Chỉ với luật cũ thì 172 chỗ không có |
| Mười bot đánh nhau 2 giờ | 2 599 lần bị hạ: 73 vì dung nham, 68 vì rơi khỏi mép, còn lại vì vũ khí. 124 trong 141 lần đó có người được tính. Xe ở trong dung nham khoảng 1% thời gian |
| Bot đứng yên | 30 trận 3 phút: không xe nào đứng tại chỗ quá 4 giây mà không bị trói |
| Đấu tay đôi | 540 trận, trung bình 38 giây. Xe thắng 44–56%, cân hơn Sao Mộc. 10% số trận kết thúc bằng dung nham hoặc cú rơi |
| Luật cho mười xe | 0.05 ms mỗi nhịp, mức cho phép là 0.1 ms |
| R10 | Máy dev (RTX 4060 Ti, 1080p), mười xe đánh nhau 25 giây: 99.9% khung hình dưới 17 ms, chậm nhất 50 ms. Card đồ họa mất 2.9 ms mỗi khung (Mặt Trăng 3.0), trang mất 3.0 ms (Mặt Trăng 2.5). **Chưa kiểm** trên card tích hợp |
| Chơi mạng | Hai trình duyệt thật trong một phòng: một xe lái xuống dung nham, cả hai màn hình thấy cùng số máu tụt 10 mỗi giây, rồi "… cháy trong dung nham" |
| Ba sân cũ | Cùng một hạt ngẫu nhiên thì trận đấu diễn ra y như trước, từng con số |
| Test có bắt được lỗi không | Cố tình làm hỏng 27 chỗ, từng chỗ một: 24 bị bắt. Ba chỗ còn lại làm hỏng thì trận đấu gần như không đổi |
| R11 | **Chờ bạn lái thử** |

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

### Kết quả sau khi bỏ lan can và rào mép sàn (v2.1, 2026-12-29)

| Tiêu chí | Kết quả |
| --- | --- |
| R1–R8, R12–R15 | Đạt trong Vitest và Playwright. Test mới: lao ngang qua mép cầu và mép sàn giữa hai cầu thì rơi, không chạm gì |
| Bot rơi | Mười bot đánh nhau: 0.46 lần mỗi phút-xe (trước là 0.11). 167 lần rơi trong 360 phút-xe: 116 bị đẩy, 47 do phóng nhanh, 4 tự rơi |
| Đấu tay đôi | 23% số trận kết thúc bằng một cú rơi (trước là 4%), trung bình 21 giây một trận (trước là 26). Xe thắng 41–59% |
| Chỗ kẹt (R1) | 8 865 lần thả xe vào các khe còn lại, không lần nào mắc |
| Mặt Trăng, sân thử | Cùng một hạt ngẫu nhiên thì trận đấu diễn ra y như trước |
| R11 | **Chờ bạn lái thử** |

### Kết quả của Sao Mộc và của việc chọn sân (2026-12-29, trước khi bỏ lan can)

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

Chưa kiểm ở cả bốn sân: trình duyệt khác ngoài Chromium, card tích hợp, người chơi thật.

## 8. Để sau

- **Trọng lực thấp cho Mặt Trăng.** Brief hẹn bật khi có arena thứ hai, tức là từ bây giờ. Chưa bật: nó đổi cảm giác lái, tầm nhảy và cân
  bằng của sân mà bạn đang thử. **Chờ bạn quyết.** Chỉnh thử được ngay bằng bảng chỉnh số, thông số "Trọng lực (m/s²)".
- **Đồ vàng** đã có: rơi xuống bệ trống gần tâm vòm nhất (`items.md` mục 13). Arena mới không phải làm gì thêm.
- **Vòm co lại** đã có (`rounds.md` mục 2.3). Arena mới cần trường `dome`: tâm và bốn cỡ. Mọi chỗ xuất phát nằm trong cỡ đầu, và quanh tâm có đất trống
  cho cỡ cuối, thêm ít nhất một bệ. Test [R13] kiểm điều đó.
- **Âm nền** của ba sân, tiếng riêng cho cú rơi vào mây, tiếng dung nham sôi. Hỏi trước khi gen.
- **Băng trơn và tinh thể phá được trên Đảo Dung Nham:** luật đã có (mục 3.14, 3.15), chỉ cần khai `slick` và `crystals` trong dữ liệu, vẽ băng và gốc tinh thể, rồi dựng
  lại. Chưa làm vì bạn chưa yêu cầu.
- **Ba arena còn lại.** Sân có đất thì dùng lại `tools/arena/` trừ `moon.py`; sân hở thì theo `tools/arena/jupiter/`; sân có bờ và dung nham thì
  theo `tools/arena/mix/`. Một trong ba, Vệ tinh Băng, đã xong ngày 2026-12-31, nên còn Sao Hỏa và Hành tinh Lò Nung. Sân có khe thì theo
  `tools/arena/ice/`.
- **Một khe hẹp trên Mặt Trăng** (tìm ra ngày 2026-12-28, chưa sửa): giữa bức tường thấp ở (−7.6, −10.8) và cây cột ở (−5.7, −7.7) hẹp hơn
  bề ngang một chiếc xe. Không xe nào lái vào đó được, nhưng xe bị hất rơi vào từ trên cao thì bị hai khối đẩy qua lại tới 0.8 giây mới
  ra. Sửa thì phải đổi bố cục trong `data/arenas.json` và dựng lại mô hình. `tests/unit/world.test.ts` ghi lại lỗi này bằng một test
  "biết là hỏng" (`it.fails`): khe được nới hay bịt thì test đó báo, và lúc ấy đổi nó thành test thường.
- **Mảnh tinh thể văng trúng xe:** chưa làm đau ai. Muốn thì thêm một vụ nổ nhỏ vào `crack` trong `src/game/crystals.ts`. **Chờ bạn quyết** sau khi lái thử.

## 9. Sửa map hoặc thêm một arena: các bước

1. Sửa `data/arenas.json`: địa hình (hoặc `floors` và `bridges` của sân hở, `coast` của sân có bờ), `shapes` (mỗi loại đồ gồm những khối nào), `things` (món nào
   đứng ở đâu; trên sân hở thì `on` cho biết nó thuộc sàn nào, và vị trí tính từ tâm sàn đó). Mở game với `?arena=<id>` khi chưa có file
   hình thì lái thử được ngay trên các khối.
2. Arena mới thì viết `tools/arena/<id>.py` theo mẫu `moon.py`, hoặc một thư mục như `tools/arena/jupiter/` cho sân hở.
3. Dựng:
   - Mặt Trăng, Blender 4.5: `blender --background --factory-startup --python tools/arena/build.py -- moon --views none`. Khoảng 15 giây, ra
     file `.glb` cho game và `.blend` để mở xem. Bỏ `--views none` thì có thêm ảnh bốn phía; `--views fridge` thì chụp gần một món.
   - Sao Mộc, Blender 5.3: `blender --background --factory-startup --python tools/arena/jupiter/build.py`. Lần đầu mất vài phút để vẽ các
     ảnh, sau đó dưới 15 giây. Những dòng "strokes set empty" không phải lỗi. Ảnh như bạn đã duyệt thì chạy `render.py` ở cùng thư mục.
   - Đảo Dung Nham, Blender 5.3: `blender --background --factory-startup --python tools/arena/mix/build.py`. Khoảng một phút, vì ảnh mặt đất
     được chụp lại mỗi khi dữ liệu đổi.
   - Vệ tinh Băng, Blender 5.3: `blender --background --factory-startup --python tools/arena/ice/build.py`. Khoảng 20 giây. Ảnh năm góc và file
     `.blend`: `… --python tools/arena/ice/render.py -- all --blend assets/arenas/ice.blend`. Đổi hình một khe thì trong `coast` phải đổi cả `lines`,
     `slopes` và `areas` (đất chia thành những mảnh không lõm cho bot); R20 báo khi `areas` để sót chỗ.
     Đổi `slick` hay chỗ của một cụm tinh thể thì chỉ cần dựng lại. Loại đồ mới trong `crystals.health` thì phải có trong `shapes`.
4. `npm run test:unit`: R1–R6 báo chỗ nào dốc quá, thấp quá, hoặc hình lệch khỏi khối va chạm.
5. Arena mới còn cần: bộ số ánh sáng trong `src/render/arenaTones.ts`, tên trong `ARENAS` của `src/net/lobby.ts` (để hiện trong menu và
   chơi mạng được), và ảnh cho menu `assets/arenas/<id>.jpg`, 480 × 240.
6. `npm run dev`, lái một vòng, rồi `npm run build` và `npm run test:e2e`.
