# Hiệu ứng và âm thanh của xe (Effects and sound)

Trạng thái: **đã làm trọn cho cả mười xe** (v5.6, 2026-12-29). Bản 5.0 làm lại hình và tiếng của chín xe theo tài liệu
`Mockup-References/Cars/Define-Skills-9-Cars.docx` của bạn: skill mới, Nộ Cấp 1 và Nộ Cấp 2. Bồn Cầu không có trong tài liệu đó nên giữ
nguyên hình và tiếng. Bản 5.1 theo luật bẫy mới của bạn: bẫy mở ở nơi viên đạn của nó chạm, nên nó bung ra và kêu ở đó, không ở chỗ xe nữa
(mục 3.12). Bản 5.3 vẽ lại **hào quang** quanh xe đang có nộ theo video `Mockup-References/Vfx/AuraVfx.mp4` của bạn: mỗi ô skill một kiểu và
một màu (mục 3.10). Nó thay cho lửa kiểu Goku của bản 5.2. Bản 5.4 theo ý bạn: khiên dùng kiểu gió, màu vàng, thay cho lửa cam; Nộ Cấp 2 (Nộ
Chùm) màu cam. Bản 5.5 theo video `Mockup-References/Vfx/VfxTornado.mp4` của bạn: bồn cầu khổng lồ vỡ ra thành **lốc nước** thay cho cột
nước, và **nước tóe** lên như đóa hoa thay cho vương miện nước, ở cả bảy xe từng dùng nó (mục 3.15). Bản 5.6 thêm cú **rơi khỏi sân hở**
của Sao Mộc (mục 3.16). Có 21 file âm mới; 18 file cũ không còn ai dùng thì nằm ở `assets/audio/unused/`. Kết quả kiểm ở cuối mục 9.

Đọc kèm `skills.md` (luật của từng skill), `items.md` (vật phẩm, hai cấp nộ) và `car-models.md` (mô hình xe). Tài liệu này không đổi
luật nào: mọi thứ ở đây chỉ để nhìn và nghe.

Quy ước: mét, giây. "Nhịp" là một bước mô phỏng, 1/60 giây. "Màu chủ" là màu của người chơi đã bắn hay đặt thứ đó.

### Chỗ bạn chưa nói rõ, và lựa chọn trong bản này

Chung cho mọi xe, và Bồn Cầu:

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Viên đạn hình poo | Dựng bằng khối trong code (4 tầng, chóp cong, mắt, miệng, má hồng), không gen bằng Tripo | Viên đạn nhỏ và bay nhanh, cần ít tam giác và phải ăn shader toon. Không tốn credit. Đạn của chín xe kia cũng dựng như vậy |
| Màu người chơi trên đạn | Đạn giữ màu thật của nó: poo nâu, trứng trắng, cá xanh. **Vòng màu chủ** nằm lại phía sau đường bay | Poo phải nâu mới ra poo. Đuôi lửa thì che mất viên đạn, vì người chơi luôn nhìn đạn của mình từ phía sau |
| Shader toon | Chỉ cho hiệu ứng (đạn, bẫy, nước, khói, mảnh vỡ, vật phẩm, món đồ khổng lồ). Thân xe chưa đổi | Bạn yêu cầu shader toon cho hiệu ứng. Toon ramp cho thân xe là việc của mốc 5 (`car-models.md` mục 10) |
| Hậu kỳ (bloom, méo hình) | Không dùng cho hiệu ứng. Hơi nóng được vẽ bằng các làn khí lượn, không bóp méo hình. Quầng sáng của hào quang được vẽ ngay trong shader của nó | Nét hoạt hình cần hình khối rõ, không cần quầng sáng. Thêm một lượt vẽ toàn màn hình thì tốn GPU của máy yếu. Map có bloom riêng, chỉ quanh đèn và ống neon, tắt được: `arenas.md` mục 3.6 |
| Xả Nước trông thế nào | Hai luồng nước phụt ra từ đuôi như tên lửa nước, nằm thấp và ở phía sau | Nhìn là biết xe đang tăng tốc, mà không che đường của người lái |
| Âm thanh nào đã có | Máy nổ, bốn skill, hai cấp nộ và lúc bị hạ của từng xe. **Chưa làm** âm chung của mọi xe: va chạm, drift, tiếp đất, nhặt vật phẩm, giao diện, nhạc | Âm chung thuộc mốc 5 |
| Gen âm thanh | Mỗi âm một lần gen. Mỗi lần phát lệch cao độ một chút nên không nghe lặp | Tiết kiệm credit |

Của chín xe trong tài liệu mới (bản 5.0):

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Viên đạn mang bẫy trông thế nào | Là chính cái bẫy đó thu nhỏ: giọt dầu, chồng chén đĩa, quả cầu băng, bong bóng, cục bơ, tấm thớt gắn dao… Nó bay theo tâm ngắm, chạm đâu thì bẫy bung ra ở đó | Ai thấy nó bay tới là biết bẫy loại nào sắp mở, và ở đâu |
| Mép bẫy | Mỗi bẫy một mặt đất riêng (luật 5), và một **vòng gạch đứt màu chủ** đúng ở mép | Ai cũng phải nhìn ra mép để tránh, và biết bẫy của ai |
| Bẫy cao bao nhiêu | Mọi thứ trên bẫy thấp hay nhìn xuyên được. Chỉ phễu của Bẫy Lốc Xoáy cao 2–2.6 m, và nó gần như trong suốt | Bẫy hay mở ngay dưới một chiếc xe: người lái xe đó không được mất tầm nhìn |
| Luồng phun của Nộ Cấp 2 | Rộng và xa đúng bằng luật, nhưng **vẽ dẹt**: cao bằng 0.42 lần bề rộng | Vẽ tròn đều thì nó che kín màn hình của chính người đang phun |
| Khiên và người lái | Khiên hoặc nằm trước xe và thấp hơn tầm camera, hoặc nhìn xuyên được, hoặc hở ở phía trên | Đang đỡ đòn vẫn phải lái và ngắm |
| Chảo, thớt, lát bánh khổng lồ quanh xe | Vẽ quanh mô hình xe, xe vẫn thấy ở giữa | Đang đỡ đòn thì vẫn phải nhận ra đó là xe nào, của ai |
| Xe biến hình lúc di chuyển có nộ | Máy Giặt thành cuộn đồ giặt lăn, Thớt thành con dao khổng lồ: mô hình xe ẩn đi, thay bằng hình đó, kèm vòng màu chủ. Máy Xay thì cả xe xoay tít trong lốc | Tài liệu mục 4.4, 7.4 và 9.4 |
| Bị bẫy của Lavabo khóa bánh | Vòng năng lượng xanh ở bốn bánh, tia điện nối chúng lại, và chữ **ROOTED!** màu xanh trên đầu xe | Đúng hình trong tài liệu |
| Trứng, trái cây, đồ ăn có nảy, có xoay không | Trứng bay phẳng như đĩa ném; gà, lát bánh, trái cây lộn nhào; cá và dao bay mũi đi trước | Mỗi thứ một dáng bay thì nhìn bóng cũng biết của ai |
| Âm mới | 21 file mới cho những việc chưa âm nào hợp. Còn lại dùng file cũ ở cao độ khác: 100 file cho 159 âm trong game | Nghe vẫn đúng việc, đỡ chừng 80 giây âm, tức 3 200 credit |
| Âm cũ không còn dùng | Chuyển 18 file sang `assets/audio/unused/`, giữ cả câu mô tả ở mục `unused` của `tools/sfx.json` | Đã trả credit cho chúng. Cần lại thì chỉ việc chuyển về |

Của hào quang (bản 5.3):

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Nộ Cấp 1 và Nộ Cấp 2 | Cùng kiểu tia sáng và cùng vòng; Cấp 1 đỏ, Cấp 2 cam (bản 5.4, bạn chọn màu) | Cả hai là nộ của skill tấn công. Thứ nằm trên nóc, hoặc đầu súng sáng lên, cũng cho biết là cấp nào (mục 3.6) |
| Nhiều skill có nộ cùng lúc | Mỗi skill một hào quang, vòng này nằm trong vòng kia, cách nhau 16 cm. Hai vòng tia sáng ở ngoài, hai vòng gió ở trong | Hai kiểu khác hẳn nhau nên không trộn vào một được. Lồng vào nhau thì vẫn đếm được từng vòng. Hai vòng cùng kiểu phải nằm cạnh nhau vì chúng là bản sao của cùng một mesh, được vẽ liền một lượt |
| Màu của vật phẩm trên sân, của HUD và của hai vòng lúc nhặt | Giữ nguyên. Nay cả năm món đều cùng màu với hào quang của chúng: Khiên Vàng vàng, Nộ Cấp 2 cam | Bạn chỉ nói về hào quang. Muốn món đồ cùng màu với hào quang thì đổi `KIND_COLORS` trong `palette.ts` |
| Vòng rộng bao nhiêu | 1.4 tới 1.8 lần bề ngang xe | Trong video vòng rộng 2.1 lần cái cột. Rộng như vậy quanh xe thì đè lên xe bên cạnh |
| Phần nằm trước thân xe | Có, nhưng thưa | Trong video nó bao quanh cả phía trước. Xe thì vẫn phải nhận ra được |
| Hào quang của chính người đang lái | Thấp hơn (0.95 lần chiều cao xe, xe khác là 1.15), và không có ở quanh tâm ngắm | Mười giây có nộ là lúc phải thấy đường và ngắm rõ nhất |
| Tàn lửa hình ngôi sao, tia điện | Bỏ | Video không có |

Của lốc nước và nước tóe (bản 5.5):

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Lốc nước cao bao nhiêu, đứng bao lâu | Cao 10 m, vòng trên đỉnh cách tâm 6.2 m, 1.25 giây. Cột nước cũ cao 8.5 m, 0.75 giây | Cao 8.5 m thì người chơi nhìn ngang mép vòng trên đỉnh nên không ra cái vòng. Đứng lâu hơn thì mới kịp thấy nó xoáy |
| Viền tối quanh lốc | Có, mảnh, dù video không có | Mặt đất của Mặt Trăng rất sáng, không có viền thì mép trắng chìm vào nền. Mọi hiệu ứng khác của game cũng có viền |
| Dưới chân lốc | Ngoài váy nước như trong video còn có nước tóe và vũng nước xoáy có sẵn. Vũng rút đi sau cùng | Phần tỏa ra bên dưới là thứ bạn muốn đẹp hơn |
| Đổi vương miện nước ở đâu | Mọi nơi: 25 chỗ gọi của Bồn Cầu, Lavabo, Chảo, Máy Giặt, Lò Nướng Bánh, Nồi Cơm Điện, Máy Xay, và hai chỗ đứng yên của Lavabo (Khiên Nước, chân cột nước) | Bạn muốn các xe khác đổi theo |
| Nước tóe sống bao lâu | 0.35–0.75 giây, lâu hơn vương miện 0.05–0.15 giây | Nó còn phải xòe ra rồi rách, ngắn quá thì không kịp thấy |
| Cơm tóe | Màu kem thay cho trắng tinh | Trắng tinh thì không còn sắc nào sáng hơn để vẽ mép và vệt |
| Nước phụt ở ống xả, cột nước nâng Lavabo | Giữ nguyên | Bạn chưa nói tới (mục 10) |

## 1. Tổng quan (Overview)

Hiệu ứng đọc từ mô phỏng, không bao giờ ghi ngược lại. Mỗi nhịp, mô phỏng trả về danh sách sự kiện (bắn, trúng, bẫy mở, bật
skill…). Hai lớp đọc danh sách đó cùng với trạng thái trận đấu:

| Lớp | File | Việc |
| --- | --- | --- |
| Hình | `src/render/battleView.ts` | Đọc sự kiện và gọi các phần dưới đây. Tự vẽ vết bẩn trên xe và vật phẩm |
| | `src/render/kits/<xe>.ts` | **Mọi hình của một xe nằm trong một file:** đạn, luồng phun, viên đạn mang bẫy, bẫy, hai khiên, hai skill di chuyển, các vụ nổ. Khuôn chung ở `kits/kit.ts`, danh sách ở `kits/index.ts` |
| | `shots.ts`, `cones.ts`, `traps.ts` | Đạn, luồng phun, bẫy: cái nào đang có, ở đâu, ai thấy |
| | `shotKit.ts`, `coneKit.ts`, `trapKit.ts`, `skillKit.ts` | Mảnh dùng chung để dựng hình của một xe: vòng màu chủ, chớp và mảnh văng, làn gió của luồng phun, lửa ở ống xả, vòng dưới đất |
| | `puddles.ts` | Shader của mọi thứ loang trên đất |
| | `harmLooks.ts` | Hiệu ứng xấu trên xe: khóa bánh, đóng băng, chậm, bỏng, trượt, quay vòng |
| | `smashes.ts` | Món đồ khổng lồ của Nộ Cấp 1: lúc bay và lúc vỡ |
| | `aura.ts`, `auraKinds.ts` | Hào quang của xe đang có nộ: các phần và chỗ đứng của chúng, hai kiểu |
| | `liquid.ts`, `tornado.ts`, `splash.ts` | Chất lỏng tung lên (mục 3.15): phần chung, lốc nước, nước tóe |
| | `noise.ts` | Ảnh nhiễu mà hào quang và chất lỏng dùng để xé ra khói, tia mờ, vệt nước và mép rách |
| Thân xe | `src/render/carView.ts`, `carModel.ts` | Xe xoay tít hay ẩn đi khi biến hình, lồng giặt quay, dao vung |
| Hạt | `src/render/particles.ts`, `fx.ts` | Các mẩu sống ngắn: giọt, khói, vòng, vết, mảnh vỡ |
| Hình khối | `src/render/shapes.ts`, và `effectShapes.ts`, `skillShapes.ts`, `kitShapes.ts`, `foodShapes.ts`, `wareShapes.ts`, `things.ts` | Mesh của từng loại, mỗi loại một draw call. `foodShapes` là đồ ăn, `wareShapes` là đồ bếp, `things` là món đồ khổng lồ và vật phẩm |
| Shader | `src/render/toon.ts` | Chất hoạt hình (mục 3.1) |
| Mặt đất | `src/render/ground.ts`, `carShadows.ts` | Đặt bóng, vòng và vết bẩn nằm theo dốc, hố và mặt cầu (mục 3.9) |
| Tiếng | `src/audio/battleSounds.ts`, `skillSounds.ts` | Quyết định âm nào, ở đâu, cho ai; và mỗi skill có những âm nào |
| Phát | `src/audio/soundPlayer.ts`, `sounds.ts` | Web Audio: to nhỏ theo khoảng cách, trái phải theo camera |

Cả hai lớp giữ cùng một luật: **mìn không thấy được thì cũng không nghe được** (mục 3.8).

## 2. Cảm giác hướng tới (Player fantasy)

- Bắn là ném đồ gia dụng vào mặt nhau: buồn cười ngay từ viên đầu tiên, và ai trúng thì thấy rõ mình bị bẩn.
- Mỗi skill có một hình dáng riêng, nhìn bóng là biết.
- Mỗi xe một chất. Nhìn màu là biết ai đang đánh mình, và trên xe mình đang dính gì:

| Xe | Chất | Màu chính |
| --- | --- | --- |
| Bồn Cầu | Poo, phao cao su, sứ và nước | Nâu, trắng, xanh nước |
| Lavabo | Nước, bọt, chén đĩa bẩn, ánh sáng xanh ma thuật | Xanh dương |
| Chảo | Trứng ốp la, dầu ăn, lửa, tiếng kim loại | Trắng, vàng, cam |
| Tủ Lạnh | Đồ đông lạnh, tuyết, tinh thể băng | Xanh nhạt, trắng |
| Máy Giặt | Quần áo ướt, bong bóng xà phòng, xoáy nước | Xanh, hồng nhạt, nhiều màu vải |
| Lò Vi Sóng | Sóng nhiệt, tia, bắp rang | Đỏ, cam, vàng |
| Lò Nướng Bánh | Bánh mì, vụn bánh, bơ chảy | Nâu vàng, vàng bơ |
| Nồi Cơm Điện | Cơm, hơi nước, sợi cơm dẻo | Trắng, kem |
| Máy Xay | Trái cây, nước ép, xoáy gió, lưỡi dao | Hồng, vàng, đỏ |
| Thớt | Dao, gỗ, tia lửa, rau củ bị cắt | Bạc, nâu gỗ, vàng tia lửa |

- Mọi thứ trông như tranh hoạt hình: mảng màu phẳng, viền đậm, điểm bóng trắng. Không có khói mờ hay quầng sáng nhòe; quầng
  sáng chỉ có quanh đèn neon của map, và ở hào quang của xe đang có nộ, như trong video mẫu (mục 3.10).
- Nhắm mắt vẫn biết chuyện gì vừa xảy ra, và ở phía nào.

## 3. Luật (Rules)

### 3.1 Shader toon cho hiệu ứng

Một shader riêng (`toon.ts`), dùng cho mọi hình khối đặc của hiệu ứng. Mỗi bản sao tự mang vị trí, kích cỡ và màu.

- **Ánh sáng thành bậc.** Chỉ dùng hướng mặt trời của sân. Ba mảng phẳng, mép cứng: tối, vừa, sáng. Mảng tối bắt đầu hơi quá
  nửa khối, nên phần sáng nhiều hơn phần tối.
- **Bóng đổ ngả tím.** Mảng tối giữ 60% đỏ, 55% lục, 78% lam của màu gốc, như bóng trong phim hoạt hình.
- **Điểm bóng trắng** trên thứ gì ướt (nước, dầu, bơ, poo, sứ). Khói, cơm và bụi thì không có.
- **Viền.** Hình ghép từ khối (đồ ăn, đồ bếp, phao, mảnh vỡ, món đồ khổng lồ) có lớp vỏ lộn ngược màu tối bọc ngoài. Hình tròn trơn
  (giọt, khói, cột nước) lấy viền từ chỗ bề mặt quay đi khỏi mắt. Viền của thứ ướt đậm, của khói nhạt.
- **Hình bị kéo giãn** (giọt nước dài ra theo hướng bay) vẫn bắt sáng đúng.
- **Bong bóng** (khiên, bong bóng xà phòng) dùng shader thứ hai: trong ở giữa, hai dải cứng ở mép, hai ô sáng như cửa sổ in lên kính, và
  các vòng chạy dọc thân.

Thứ phát sáng (chớp, tia lấp lánh, lửa, tia vi sóng) và thứ trong mờ (vòng, cột sáng, luồng phun, dải xoáy, vệt dao, tia điện, làn khí nóng,
bông tuyết, khối băng) không lấy sáng từ mặt trời nên dùng vật liệu riêng. Thứ loang trên đất (mục 3.12), lốc nước và nước tóe (mục 3.15) có
shader riêng.

### 3.2 Súng Ray: viên poo

| Lúc | Thấy gì | Nghe gì |
| --- | --- | --- |
| Rời nòng | Súng giật. Một vòng kem bung ra ở đầu nòng, chớp màu người chơi, vài giọt nâu và tia lấp lánh văng theo hướng bắn | `shot` (2 bản luân phiên) |
| Bay | Viên poo rộng 0.95 m, xoay như con quay và lắc lư, lớn dần trong 3 m đầu. Cứ 2.4 m để lại một vòng màu người chơi, vòng nở ra rồi tan trong 0.08 giây; không vòng nào gần viên poo hơn 1.5 m, để nhìn từ sau không bị che. Giọt nâu rơi dọc đường | |
| Trúng xe | Chớp kem 0.06 giây, vòng kem bung theo mặt xe, 9 giọt nâu văng ra, 3 tia lấp lánh. **Vết bẩn dính lên thân xe** đúng chỗ trúng, đi theo xe, chảy xuống và mất sau 1.5 giây (tối đa 5 vết mỗi xe). Hai làn mùi xanh bốc lên. Giọt rơi xuống đất để lại vết nhỏ 2.2 giây | `splat` (2 bản luân phiên) |
| Trúng khiên | Chớp và vòng màu khiên, giọt nâu văng ngược lại, khiên sáng lên. Không có vết bẩn | Tiếng của chính cái khiên đó: `deflect` nếu là Đậy Nắp, `panHit` nếu là Khiên Chảo… |
| Trúng tường, đất | Vết bẩn nằm trên chính bề mặt đó, quay đúng hướng, mất sau 3.2 giây. Trúng đất thì có thêm tia nâu vọt lên | `splatWall` (nhỏ hơn, cao hơn) |
| Hết tầm 45 m | Viên poo tan thành 3 giọt, rơi tiếp và để lại vết nhỏ trên đất | không |
| Bị khiên phản đạn trả lại | Vẫn là viên poo, giờ để lại vòng màu của người phản | Tiếng phản của khiên đó: `mirror`, `panBack` hay `springBack` |

Đạn của chín xe kia theo cùng khuôn này: mục 3.11. Xe mới phải có hình riêng của nó, không có hình dự phòng: thiếu là test báo.

### 3.3 Phao Thông Cống: bẫy của Bồn Cầu

Phao bay theo đường cong tới chỗ đang ngắm rồi nằm chờ. Bẫy của chín xe kia đi theo một viên đạn bay thẳng, và mở ngay khi viên đó chạm
(mục 3.12).

| Lúc | Thấy gì | Nghe gì |
| --- | --- | --- |
| Bắn ra | Súng giật. Chớp màu người chơi, vòng trắng, nước và bọt văng theo hướng bắn | `toss` |
| Bay | Phao rời xe còn nhỏ và lớn đủ cỡ trong 0.15 giây. Miệng phao đi trước như mũi tên, thân xoay và lắc. Nó để lại vòng màu chủ và giọt nước. Dưới đất có **vòng gạch đứt màu chủ ở đúng chỗ nó sắp rơi**, rộng đúng tầm nổ. Ai cũng thấy | |
| Chạm đất | Miệng phao bẹp xuống rồi nảy lại. Vòng trắng, một chút nước tóe, vài giọt văng | `mineSet` |
| Chờ 0.7 giây | Phao lắc lư. Vòng gạch đứt màu chủ quay và co dần vào | |
| Kích hoạt | Một vòng chạy ra tới đúng tầm nổ, tia lấp lánh. Từ đó: vòng gạch đứt nằm **đúng tầm nổ** 1.5 m, đèn nháy trên cán, cột sáng mảnh nhìn thấy từ xa | `mineArmed` |
| Bắt được xe | Chớp trắng, nước tóe, hai vòng (trắng rồi màu chủ), giọt nước văng và để lại vết trên đất. Bay trúng xe thì bắt ngay tại chỗ, không cần chạm đất hay chờ | `mineCatch` |
| Đang trói | Cái phao màu chủ hút trên nóc xe địch và nhún theo nhịp, vòng gạch đứt quay dưới gầm | |
| Nhả | Cái phao bật ra, bay lên, xoay và rơi xuống. Vòng trắng và tia lấp lánh | `mineRelease` |
| Bị bắn vỡ khi chưa kích hoạt | Chớp nhỏ, mảnh cao su và ít nước | `mineBreak` |
| Trúng khiên phản đạn khi đang bay | Chớp và vòng vàng. Phao bay về, mang màu của người có khiên; vòng dưới đất dời sang chỗ rơi mới | Tiếng phản của khiên đó |

Mìn của người khác ở xa hơn 25 m (`mineSight`) thì vẫn thấy lúc bay. Chạm đất rồi thì nó mờ hẳn trong 0.5 giây, không báo kích hoạt và
**không phát tiếng chạm đất, tiếng kích hoạt**.

### 3.4 Đậy Nắp: khiên của Bồn Cầu

| Lúc | Thấy gì | Nghe gì |
| --- | --- | --- |
| Bật | Nắp sập (mô hình xe), chớp trắng chỗ nắp, vòng trắng trên đất. Bong bóng **phồng lên trong 0.2 giây**, hơi quá cỡ rồi co lại | `lidShut` |
| Đang bật | Bong bóng thở nhẹ, vòng sáng trên đất cho biết khiên tới đâu. Giữa bong bóng vẫn trong: nhìn rõ xe | |
| Mình bắn khi đang bật | Đạn và trap bay xuyên qua bong bóng. Bong bóng không sáng lên vì chúng | như thường |
| Chặn một đòn | Bong bóng sáng lên 0.12 giây, vòng gợn ngay chỗ trúng | `deflect` |
| 0.4 giây cuối | Bong bóng **nhấp nháy**: cả hai bên đều biết khiên sắp hết | |
| Hết | Bong bóng vỡ: một vòng ngang thân xe, 12 giọt văng ra. Nắp mở | `lidOpen` |
| Khiên Vàng (có vật phẩm) | Màu vàng, 4 tấm gương bay vòng quanh. Phản đạn thì chớp vàng, vòng vàng và tia lấp lánh | `mirror` |

### 3.5 Xả Nước: chạy bằng nước, của Bồn Cầu

| Lúc | Thấy gì | Nghe gì |
| --- | --- | --- |
| Bắt đầu | Thân xe nhún xuống. Xoáy nước 0.6 giây cuộn dưới gầm, nước tóe ở đuôi, vòng trắng, 18 giọt nước và 7 cụm bọt phụt ra sau | `flush` |
| Đang chạy | Hai luồng nước có sọc xoắn, dài 2.6 m, phụt ra từ hai bên đuôi và rung nhẹ. Phía sau có giọt nước, bọt và vòng gợn; giọt rơi để lại vết ướt. Tất cả thấp hơn 2.2 m và nằm sau xe, nên người lái vẫn thấy đường và tâm ngắm | `water` chạy vòng |
| 0.25 giây cuối | Hai luồng nước cạn dần: ai cũng thấy là sắp hết | |
| Hết | Một cụm bọt, vài giọt và một vòng gợn ở đuôi | không |
| Có vật phẩm Siêu Tốc | Luồng nước to gấp 1.35 lần, 26 giọt lúc bắt đầu, thêm một vòng xanh lá chạy ra | `geyser` thay cho `flush` |

Xe không ẩn đi chút nào: tên, máu, vết bẩn, khiên và mìn của nó vẫn thấy như thường.

### 3.6 Hai cấp nộ

Cả hai cho **mọi người** thấy trước: hào quang quanh xe, đỏ cho Cấp 1 và cam cho Cấp 2 (mục 3.10), và trên nóc là thứ sắp bắn (chiêu cuối
là luồng phun thì đầu súng sáng lên).

**Nộ Cấp 1: món đồ khổng lồ.** Món đồ nằm sẵn trên nóc và nhún nhẹ. Bấm bắn thì nó bay ra với tiếng `hurl`, lớn đủ cỡ trong 5 m đầu. Nóc
xe trống, rồi món mới hiện dần trong lúc chờ. Chỗ nó vỡ luôn có chớp trắng, một vòng trắng chạy xa hơn, và **một vòng màu rộng đúng tầm gây
sát thương**. Còn lại là thứ của riêng nó, với tiếng vỡ riêng:

| Xe | Món đồ, bay thế nào | Kéo theo trên đường | Vỡ ra |
| --- | --- | --- | --- |
| Bồn Cầu | Bồn cầu, lộn nhào | Nước nhỏ giọt | **Lốc nước** cao 10 m, nước tóe quanh chân (mục 3.15), vũng nước xoáy, 40 giọt để lại vết, 20 mảnh sứ |
| Lavabo | Chậu rửa đầy nước, lộn nhào | Nước, chớp xanh | Nước tóe, vành sáng xanh chạy ra, 40 giọt nước, bọt lăn trên đất, mảnh sứ |
| Chảo | Chảo đang cháy, xoay phẳng như đĩa ném | Lửa, khói đen | Vành lửa, 26 ngọn lửa, khói đen, bảy quả trứng bay tung, tia lửa |
| Tủ Lạnh | Cây kem, lộn nhào | Khí lạnh, bông tuyết | 13 tinh thể băng mọc vọt lên, vụn băng, sương lạnh lăn thấp, kem hồng và bạc hà bắn ra |
| Máy Giặt | Cuộn quần áo, lộn nhào | Nước, bong bóng | Nước tóe, 12 cái áo bay tứ phía, bong bóng, bọt |
| Lò Vi Sóng | Hạt bắp rang, lộn nhào | Bắp nhỏ, tia nóng | Vành lửa vàng, 34 hạt bắp rang bung ra, khói vàng |
| Lò Nướng Bánh | Lát bánh mì bơ, xoay phẳng | Bơ nhỏ giọt, hơi nóng | Bơ tóe, vết bơ to trên đất, năm lát bánh, vụn bánh |
| Máy Xay | Quả bom ghép từ trái cây, ngòi đang cháy | Nước ép, tia lửa ở ngòi | Nước ép tóe, chuối, dâu, táo bay lên, vết nước ép khắp nơi |
| Nồi Cơm Điện | Viên cơm nắm, lộn nhào | Hơi nóng, hạt cơm | Cơm tóe, văng ra và dính xuống đất, hơi nóng bốc lên. Kêu thêm tiếng `riceSet` |
| Thớt | Dao đầu bếp, mũi đi trước | Tia lửa | Hai nhát chém sáng dài 6–7 m, một ngang một dọc; vành sáng trắng; 34 tia lửa; mảnh thép |

**Nộ Cấp 2: cả loạt đạn, hoặc một luồng phun.**

Bồn Cầu (Nộ Chùm), Chảo, Lò Nướng Bánh và Thớt bắn **cả loạt đạn thường**:

| Lúc | Thấy gì | Nghe gì |
| --- | --- | --- |
| Sẵn sàng | Đạn của một loạt xòe trên nóc như quạt bài, nhún nối nhau: sáu viên poo, năm quả trứng, hai lát bánh, chín con dao | |
| Bắn | Một phát nổ to ở đầu mỗi nòng: chớp vàng, khói, một vòng cam bung về phía trước. Súng giật mạnh hơn bắn thường. Nóc xe trống, rồi đạn hiện lại từng viên trong lúc chờ | Tiếng của một phát, **một lần cho mỗi loạt**, to ×1.5 và trầm ×0.75 |
| Bay | Như đạn thường, tỏa ra từ đầu nòng. Chảo bắn bốn loạt liền, Lò Nướng Bánh mười loạt, Thớt hai loạt trong một mặt phẳng ngang. Xe có hai nòng thì viên nào bay sang bên nào ra từ nòng bên đó | |
| Trúng | Như viên thường | Như viên thường |

Sáu xe kia **phun thành luồng hình nón** (mục 3.11). Sẵn sàng thì ở đầu súng có một đốm sáng nhỏ viền cam.

Trên màn hình người bắn, hai vòng cung quanh tâm ngắm mở rộng đúng bằng chùm đạn hay luồng phun ở chỗ đang ngắm. Vòng quanh tâm ngắm cho biết
còn phun được bao lâu; lúc nén áp suất thì nó đầy dần.

### 3.7 Âm thanh

Danh sách và câu mô tả dùng để gen nằm trong `tools/sfx.json`: phần `sounds` là 100 file đang dùng, phần `unused` là 18 file cũ không còn
ai dùng, cất ở `assets/audio/unused/`. `npm run sfx` gen những âm chưa có vào `assets/audio/sfx/`; `npm run sfx -- <tên>` gen lại một âm.
Game không tự gen gì cả, chỉ phát file.

Tên âm trong game không trùng tên file, vì nhiều âm dùng chung một file ở cao độ khác. Cột "Dài" là độ dài đã gen, chưa tính cao độ; âm
chạy vòng ghi "vòng". Cột "Cao độ" trống nghĩa là phát đúng như file.

Bồn Cầu, và những âm mọi xe dùng chung:

| Âm trong game | File | Dài (s) | To (0–1) | Nghe tới (m) | Cao độ | Khi nào |
| --- | --- | --- | --- | --- | --- | --- |
| `engine` | `toilet-engine` | 3, vòng | 0.32 | 55 |  | Máy nổ, chừng nào xe còn sống. Cao độ ×0.8–1.78 theo tốc độ, như máy nổ của mọi xe |
| `shot` | `poo-shot-1`, `-2` | 0.6 | 0.50 | 90 |  | Mỗi viên rời nòng. Nộ Chùm: một lần cho cả sáu viên |
| `splat` | `poo-splat-1`, `-2` | 0.8 | 0.70 | 80 |  | Viên poo trúng xe |
| `splatWall` | `poo-splat-1`, `-2` | 0.8 | 0.36 | 60 | ×1.25 | Viên poo trúng tường, đất |
| `toss` | `hurl-launch` | 0.8 | 0.50 | 80 | ×1.6 | **Mọi xe:** bắn trap ra. Trap Khổng Lồ của Bồn Cầu thì trầm hơn |
| `mineSet` | `plunger-set` | 0.7 | 0.60 | 60 |  | Phao chạm đất |
| `mineArmed` | `plunger-pop` | 0.5 | 0.22 | 40 | ×1.7 | Phao kích hoạt |
| `mineCatch` | `plunger-catch` | 1 | 0.85 | 90 |  | Phao bắt được xe. Phao to thì trầm hơn |
| `mineBreak` | `plunger-pop` | 0.5 | 0.45 | 60 | ×0.8 | Phao bị bắn vỡ. Sợi cơm của Nồi Cơm Điện đứt |
| `mineRelease` | `plunger-pop` | 0.5 | 0.65 | 70 |  | Phao nhả xe |
| `plunge` | `steam-hit` | 0.6 | 1.00 | 140 | ×0.55 | **Mọi xe:** rơi khỏi sân hở, lúc mây khép lại (mục 3.16). Thay cho tiếng xe vỡ |
| `lidShut` | `lid-shut` | 1 | 0.75 | 80 |  | Bật khiên |
| `lidOpen` | `lid-open` | 0.7 | 0.60 | 70 |  | Khiên hết |
| `deflect` | `shield-deflect` | 0.6 | 0.60 | 80 |  | Đậy Nắp chặn một đòn |
| `mirror` | `mirror-ping` | 0.8 | 0.70 | 80 |  | Khiên Vàng phản đạn |
| `flush` | `flush-down` | 1.6 | 0.85 | 100 |  | Bắt đầu Xả Nước |
| `water` | `toilet-drain` | 3, vòng | 0.34 | 60 | ×1.35 | Suốt lúc Xả Nước, và Động Cơ Phản Lực Nước của Lavabo |
| `geyser` | `geyser-up` | 1.2 | 0.90 | 110 |  | Bắt đầu Siêu Tốc. Lavabo có Nộ phóng lên bằng cột nước |
| `hurl` | `hurl-launch` | 0.8 | 0.80 | 100 |  | **Mọi xe:** món đồ khổng lồ của Nộ Cấp 1 bay ra |
| `smash` | `toilet-smash` | 1.5 | 1.00 | 130 |  | Bồn Cầu Khổng Lồ vỡ |
| `wreck` | `toilet-wreck` | 1.6 | 1.00 | 140 |  | Một xe Bồn Cầu bị hạ |

Chảo:

| Âm trong game | File | Dài (s) | To (0–1) | Nghe tới (m) | Cao độ | Khi nào |
| --- | --- | --- | --- | --- | --- | --- |
| `panEngine` | `pan-engine` | 3, vòng | 0.36 | 60 |  | Máy nổ |
| `eggs` | `egg-shot` | 0.6 | 0.65 | 90 |  | Ba quả trứng, một tiếng. Bão Trứng Ốp La: mỗi loạt một tiếng |
| `eggHit` | `egg-splat` | 0.7 | 0.55 | 80 |  | Trứng trúng xe |
| `eggWall` | `egg-splat` | 0.7 | 0.22 | 50 | ×1.25 | Trứng trúng tường, đất |
| `oilSet` | `oil-splash` | 1.2 | 0.65 | 80 |  | Bẫy Dầu Ăn mở ra |
| `slip` | `soap-slip` | 0.7 | 0.34 | 60 |  | Bánh xe vừa trượt vào dầu, băng hay xà phòng, một lần |
| `panUp` | `pan-clang` | 0.9 | 0.65 | 80 | ×0.85 | Giơ khiên lên |
| `panHit` | `pan-clang` | 0.9 | 0.50 | 80 | ×1.15 | Khiên Chảo chặn đạn. Cửa của Lò Vi Sóng cũng kêu vậy |
| `panBack` | `pan-clang` | 0.9 | 0.75 | 90 | ×1.4 | Khiên Chảo (Nộ) phản đạn |
| `panDown` | `pan-clang` | 0.9 | 0.25 | 60 | ×0.65 | Khiên hết |
| `burner` | `burner-start` | 1.2 | 1.00 | 100 |  | Bắt đầu tăng tốc: Chảo, Lò Vi Sóng, Lò Nướng Bánh. Siêu Pháo Vi Sóng bắn ra |
| `roar` | `fire-burn` | 3, vòng | 0.54 | 45 | ×1.3 | Ống xả phụt lửa, suốt lúc tăng tốc: Chảo, Lò Vi Sóng, Lò Nướng Bánh, Thớt |
| `fire` | `fire-burn` | 3, vòng | 0.36 | 45 |  | Xe đang bỏng. Chỗ đang cháy gần nhất của các vệt lửa |
| `spring` | `spring-jump` | 1 | 0.90 | 90 |  | Mỗi lần bật lên: Chảo và Lò Nướng Bánh có Nộ |
| `stomp` | `stomp` | 0.9 | 0.70 | 100 |  | Mỗi lần đáp xuống sau cú bật |
| `panSmash` | `pan-smash` | 1.5 | 0.90 | 130 |  | Chảo Khổng Lồ vỡ |
| `fireBlast` | `fire-blast` | 1.4 | 0.90 | 130 |  | Chảo Khổng Lồ nổ. Bẫy Mặt Nhiệt (Nộ) và Siêu Pháo Vi Sóng nổ |
| `panWreck` | `pan-wreck` | 1.6 | 1.00 | 140 |  | Một Chảo bị hạ |

Lavabo:

| Âm trong game | File | Dài (s) | To (0–1) | Nghe tới (m) | Cao độ | Khi nào |
| --- | --- | --- | --- | --- | --- | --- |
| `lavaboEngine` | `lavabo-engine` | 3, vòng | 0.15 | 50 |  | Máy nổ. Thấp hơn các xe khác: tiếng rè trải từ 500 Hz tới 6 kHz nghe to hơn số đo |
| `waterShot` | `water-shot` | 0.6 | 0.55 | 90 |  | Mỗi phát Pháo Nước |
| `waterHit` | `water-splash` | 0.7 | 0.50 | 70 |  | Nước trúng xe. Luồng nước thì nhiều nhất 5 tiếng mỗi giây |
| `waterSpray` | `water-splash` | 0.7 | 0.20 | 40 | ×1.25 | Nước trúng tường, đất |
| `cannon` | `water-jet` | 3, vòng | 0.95 | 90 | ×0.8 | Suốt lúc Pháo Nước Hình Nón đang phun |
| `dishes` | `dishes-burst` | 1.2 | 0.80 | 80 |  | Bẫy Chén Đĩa Bẩn mở ra |
| `rootLock` | `root-lock` | 0.9 | 0.95 | 100 |  | Bẫy khóa bánh một xe |
| `dishesOff` | `dishes-burst` | 1.2 | 0.40 | 70 | ×1.4 | Hết bị khóa |
| `wash` | `wash-up` | 1.5 | 0.55 | 80 |  | Bật Khiên Nước |
| `waterWall` | `toilet-drain` | 3, vòng | 0.34 | 50 | ×1.15 | Suốt lúc Khiên Nước đang chảy |
| `waterStops` | `water-splash` | 0.7 | 0.45 | 70 | ×0.9 | Khiên Nước chặn đạn. Khiên của Máy Giặt cũng vậy |
| `waterFalls` | `water-splash` | 0.7 | 0.40 | 60 | ×0.7 | Khiên Nước đổ xuống. Cột nước dưới xe cạn |
| `dash` | `water-dash` | 0.9 | 0.85 | 90 |  | Bắt đầu Động Cơ Phản Lực Nước. Bắt đầu Pháo Nước Hình Nón |
| `waterColumn` | `water-jet` | 3, vòng | 0.60 | 80 | ×0.9 | Suốt lúc bay trên cột nước |
| `lavaboSmash` | `lavabo-smash` | 1.5 | 1.00 | 130 |  | Lavabo Khổng Lồ vỡ |
| `lavaboWreck` | `toilet-wreck` | 1.6 | 1.00 | 140 | ×1.14 | Một Lavabo bị hạ |

Tủ Lạnh:

| Âm trong game | File | Dài (s) | To (0–1) | Nghe tới (m) | Cao độ | Khi nào |
| --- | --- | --- | --- | --- | --- | --- |
| `fridgeEngine` | `fridge-engine` | 3, vòng | 0.34 | 65 |  | Máy nổ |
| `iceShot` | `ice-shot` | 0.8 | 0.45 | 100 |  | Mỗi phát Pháo Thực Phẩm Đông Lạnh |
| `iceHit` | `ice-hit` | 0.7 | 0.90 | 90 |  | Đồ đông lạnh trúng xe |
| `iceWall` | `ice-hit` | 0.7 | 0.40 | 60 | ×1.15 | Đồ đông lạnh trúng tường, đất |
| `chill` | `frost-burst` | 1.2 | 0.62 | 80 |  | Bão Tuyết bắt đầu |
| `blizzard` | `blizzard` | 2.5, vòng | 0.95 | 90 |  | Suốt lúc Bão Tuyết |
| `freeze` | `ice-freeze` | 1.2 | 0.95 | 100 |  | Một xe bị đóng băng |
| `thaw` | `ice-hit` | 0.7 | 0.60 | 70 | ×0.85 | Hết bị đóng băng. Khiên Tủ Lạnh tan |
| `iceSet` | `ice-mine-set` | 0.8 | 0.70 | 80 | ×0.75 | Bẫy Mặt Băng mở ra |
| `armorUp` | `ice-armor` | 1.2 | 0.95 | 80 |  | Bật Khiên Tủ Lạnh |
| `iceTick` | `ice-hit` | 0.7 | 0.40 | 60 | ×1.4 | Khiên Tủ Lạnh chặn đạn. Bão Tuyết trên xe, nhiều nhất 5 tiếng mỗi giây |
| `iceBurst` | `icecream-smash` | 1.4 | 0.80 | 100 | ×1.2 | Khối băng của Khiên Tủ Lạnh (Nộ) vỡ tung |
| `charge` | `ice-charge` | 1.5 | 0.80 | 100 |  | Bắt đầu Tăng Tốc Băng Giá |
| `frostJet` | `blizzard` | 2.5, vòng | 0.50 | 60 | ×1.3 | Suốt lúc Tăng Tốc Băng Giá |
| `fridgeSmash` | `icecream-smash` | 1.4 | 1.00 | 130 |  | Kem Khổng Lồ vỡ |
| `fridgeWreck` | `fridge-wreck` | 1.6 | 0.85 | 140 |  | Một Tủ Lạnh bị hạ |

Máy Giặt:

| Âm trong game | File | Dài (s) | To (0–1) | Nghe tới (m) | Cao độ | Khi nào |
| --- | --- | --- | --- | --- | --- | --- |
| `washerEngine` | `washer-engine` | 3, vòng | 0.32 | 60 |  | Máy nổ |
| `laundry` | `laundry-shot` | 0.6 | 0.60 | 90 |  | Mỗi cuộn quần áo rời nòng |
| `laundryHit` | `water-splash` | 0.7 | 0.70 | 80 | ×0.7 | Cuộn quần áo trúng xe |
| `laundryWall` | `water-splash` | 0.7 | 0.30 | 50 | ×0.85 | Cuộn quần áo trúng tường, đất. Lốc Xoáy Máy Giặt trên xe, nhiều nhất 5 tiếng mỗi giây |
| `spinUp` | `washer-spin` | 1 | 1.00 | 90 | ×0.85 | Lồng giặt quay lên: bắt đầu lốc, khiên và tăng tốc |
| `tornado` | `spin-cycle` | 3, vòng | 0.95 | 90 | ×1.15 | Suốt lúc Lốc Xoáy Máy Giặt |
| `soapSet` | `soap-splat` | 1 | 0.80 | 80 |  | Bẫy Bong Bóng Xà Phòng mở ra |
| `bubbled` | `shield-deflect` | 0.6 | 0.70 | 80 | ×0.75 | Bẫy (Nộ) nhốt một xe vào bong bóng |
| `bubblePop` | `lid-open` | 0.7 | 0.55 | 70 | ×1.25 | Bong bóng đó vỡ |
| `spinning` | `spin-cycle` | 3, vòng | 0.60 | 75 |  | Suốt lúc Khiên Xoáy Nước, và lúc Tăng Tốc Xoay |
| `whirlpool` | `drum-suck` | 3, vòng | 0.75 | 75 |  | Suốt lúc Khiên Xoáy Nước (Nộ) |
| `rolling` | `spin-cycle` | 3, vòng | 0.80 | 85 | ×0.75 | Suốt lúc lăn tròn thành cuộn đồ giặt |
| `fling` | `hurl-launch` | 0.8 | 0.75 | 100 | ×1.1 | Một xe bị húc văng đi: Máy Giặt, Máy Xay, Thớt có Nộ |
| `washerSmash` | `laundry-smash` | 1.4 | 1.00 | 130 |  | Bóng Quần Áo Khổng Lồ vỡ |
| `washerWreck` | `washer-wreck` | 1.6 | 1.00 | 140 |  | Một Máy Giặt bị hạ |

Lò Vi Sóng:

| Âm trong game | File | Dài (s) | To (0–1) | Nghe tới (m) | Cao độ | Khi nào |
| --- | --- | --- | --- | --- | --- | --- |
| `microwaveEngine` | `microwave-engine` | 3, vòng | 0.30 | 50 |  | Máy nổ |
| `zap` | `zap-shot` | 0.5 | 0.42 | 80 |  | Mỗi tia Pháo Vi Sóng |
| `zapHit` | `guard-down` | 0.6 | 0.38 | 70 | ×1.5 | Tia trúng xe. Siêu Pháo thì nhiều nhất 5 tiếng mỗi giây |
| `zapWall` | `guard-down` | 0.6 | 0.16 | 40 | ×1.8 | Tia trúng tường, đất |
| `charging` | `microwave-beam` | 3, vòng | 0.50 | 75 | ×1.1 | Siêu Pháo Vi Sóng đang nén: to dần và cao dần |
| `heatBeam` | `microwave-beam` | 3, vòng | 1.00 | 100 | ×0.65 | Suốt lúc Siêu Pháo Vi Sóng phun |
| `heatUp` | `burner-start` | 1.2 | 0.70 | 80 | ×1.1 | Bẫy Mặt Nhiệt mở ra |
| `heat` | `fire-burn` | 3, vòng | 0.45 | 55 | ×0.8 | Bẫy Mặt Nhiệt còn nằm đó. Có Nộ thì cao dần cho tới lúc nổ |
| `doorUp` | `dome-up` | 1 | 0.65 | 80 | ×0.85 | Cửa lò chắn lên |
| `doorDown` | `dome-up` | 1 | 0.30 | 60 | ×1.2 | Cửa lò đóng lại |
| `guardUp` | `guard-up` | 1 | 0.50 | 80 |  | Bật khiên năng lượng (Nộ) |
| `field` | `microwave-engine` | 3, vòng | 0.50 | 60 | ×1.35 | Suốt lúc khiên năng lượng. Hút càng nhiều thì càng cao |
| `absorb` | `microwave-blink` | 0.8 | 0.40 | 70 | ×1.4 | Khiên năng lượng hút một viên đạn |
| `pulse` | `sound-wave` | 0.7 | 1.00 | 110 | ×0.7 | Khiên năng lượng xả ra một xung |
| `microwaveSmash` | `popcorn-burst` | 1.5 | 1.00 | 130 |  | Bắp Rang Phát Nổ nổ |
| `microwaveWreck` | `microwave-wreck` | 1.6 | 0.85 | 140 |  | Một Lò Vi Sóng bị hạ |

Lò Nướng Bánh:

| Âm trong game | File | Dài (s) | To (0–1) | Nghe tới (m) | Cao độ | Khi nào |
| --- | --- | --- | --- | --- | --- | --- |
| `toasterEngine` | `toaster-engine` | 3, vòng | 0.26 | 50 |  | Máy nổ |
| `toast` | `toaster-shot` | 0.7 | 0.60 | 100 | ×1.1 | Mỗi lát bánh. Súng Máy Bánh Mì: mỗi loạt hai lát một tiếng |
| `toastHit` | `toast-hit` | 0.8 | 0.40 | 80 | ×1.2 | Lát bánh trúng xe |
| `toastWall` | `toast-hit` | 0.8 | 0.18 | 50 | ×1.4 | Lát bánh trúng tường, đất |
| `butterSet` | `poo-splat-1`, `-2` | 0.8 | 0.70 | 80 | ×0.75 | Bẫy Bơ Trơn Trượt mở ra |
| `skid` | `soap-slip` | 0.7 | 0.60 | 80 | ×0.85 | Một xe quay vòng trên bơ |
| `crustUp` | `bread-wall` | 1 | 0.80 | 80 | ×1.1 | Bật Giáp Vỏ Bánh Mì |
| `crustHit` | `toast-hit` | 0.8 | 0.35 | 70 | ×1.35 | Giáp đỡ một đòn |
| `springBack` | `spring-jump` | 1 | 0.50 | 80 | ×1.7 | Giáp (Nộ) bật đạn về phía người bắn |
| `crustDown` | `toast-hit` | 0.8 | 0.35 | 60 | ×0.85 | Giáp hết |
| `toasterSmash` | `butter-smash` | 1.4 | 1.00 | 130 |  | Bánh Mì Bơ Khổng Lồ vỡ |
| `toasterWreck` | `toaster-wreck` | 1.6 | 1.00 | 140 |  | Một Lò Nướng Bánh bị hạ |

Máy Xay:

| Âm trong game | File | Dài (s) | To (0–1) | Nghe tới (m) | Cao độ | Khi nào |
| --- | --- | --- | --- | --- | --- | --- |
| `blenderEngine` | `blender-engine` | 3, vòng | 0.30 | 55 |  | Máy nổ |
| `fruit` | `fruit-shot` | 0.5 | 0.45 | 80 |  | Mỗi miếng trái cây rời nòng |
| `fruitHit` | `fruit-splat` | 0.6 | 0.45 | 70 |  | Trái cây trúng xe. Bão Trái Cây thì nhiều nhất 5 tiếng mỗi giây |
| `fruitWall` | `fruit-splat` | 0.6 | 0.18 | 40 | ×1.3 | Trái cây trúng tường, đất |
| `whirlUp` | `washer-spin` | 1 | 0.80 | 90 | ×1.2 | Xoáy nổi lên: Bẫy Lốc Xoáy mở ra; Bão Trái Cây, khiên và tăng tốc có Nộ bắt đầu |
| `hurricane` | `vortex-grind` | 3, vòng | 0.85 | 85 | ×1.2 | Suốt lúc Bão Trái Cây, khiên (Nộ) và tăng tốc (Nộ) |
| `vortex` | `vortex-grind` | 3, vòng | 0.55 | 60 |  | Bẫy Lốc Xoáy còn quay. Có Nộ thì cao dần cho tới lúc nổ |
| `fruitBurst` | `fruit-smash` | 1.5 | 0.80 | 110 | ×1.15 | Bẫy Lốc Xoáy (Nộ) nổ thành sinh tố |
| `bladesOut` | `knife-slash` | 0.6 | 0.70 | 80 | ×0.85 | Bật Khiên Lưỡi Dao Xoay |
| `bladeHit` | `knife-hit` | 0.6 | 0.45 | 70 | ×1.25 | Lưỡi dao chém nát đạn. Khiên (Nộ) cắt xe lại gần, nhiều nhất 5 tiếng mỗi giây |
| `revUp` | `monster-start` | 1.4 | 0.65 | 90 | ×1.35 | Bắt đầu Tăng Tốc Máy Xay |
| `hover` | `hover-jets` | 3, vòng | 0.50 | 60 | ×1.1 | Suốt lúc Tăng Tốc Máy Xay |
| `blenderSmash` | `fruit-smash` | 1.5 | 1.00 | 130 |  | Bom Trái Cây Khổng Lồ nổ |
| `blenderWreck` | `blender-wreck` | 1.6 | 0.85 | 140 |  | Một Máy Xay bị hạ |

Nồi Cơm Điện:

| Âm trong game | File | Dài (s) | To (0–1) | Nghe tới (m) | Cao độ | Khi nào |
| --- | --- | --- | --- | --- | --- | --- |
| `cookerEngine` | `cooker-engine` | 3, vòng | 0.32 | 55 |  | Máy nổ |
| `riceShot` | `steam-shot` | 0.9 | 0.55 | 90 | ×1.3 | Mỗi viên cơm |
| `riceHit` | `poo-splat-1`, `-2` | 0.8 | 0.50 | 80 | ×1.3 | Viên cơm trúng xe |
| `riceWall` | `poo-splat-1`, `-2` | 0.8 | 0.22 | 50 | ×1.5 | Viên cơm trúng tường, đất |
| `pressure` | `pressure-build` | 3, vòng | 0.45 | 65 |  | Hơi đang nén, to dần và cao dần: trước Nổ Áp Suất, và trước Tên Lửa Hơi Nước (Nộ) |
| `valveBurst` | `valve-burst` | 1.2 | 0.90 | 110 | ×0.9 | Hơi bật ra khi nén xong |
| `steamJet` | `water-jet` | 3, vòng | 0.70 | 90 | ×0.7 | Suốt lúc Nổ Áp Suất phun |
| `steamHit` | `steam-hit` | 0.6 | 0.50 | 80 |  | Luồng hơi trúng xe, nhiều nhất 5 tiếng mỗi giây |
| `riceSet` | `poo-splat-2` | 0.8 | 0.75 | 80 | ×0.6 | Bẫy Cơm Dẻo mở ra. Viên Cơm Dẻo Khổng Lồ bết xuống đất |
| `stick` | `poo-splat-1` | 0.8 | 0.35 | 60 | ×0.9 | Bánh xe vừa dính vào cơm, một lần |
| `stuck` | `plunger-catch` | 1 | 0.80 | 90 | ×0.85 | Bẫy (Nộ) giữ chặt một xe |
| `steamUp` | `steam-dash` | 1 | 0.60 | 80 | ×1.2 | Bật Khiên Hơi Nước |
| `domeUp` | `dome-up` | 1 | 0.65 | 80 |  | Bật Khiên Hơi Nước (Nộ) |
| `steam` | `pressure-build` | 3, vòng | 0.40 | 60 | ×0.9 | Suốt lúc Khiên Hơi Nước, và lúc Tên Lửa Hơi Nước |
| `steamStops` | `steam-hit` | 0.6 | 0.45 | 70 | ×1.15 | Khiên Hơi Nước đẩy lệch một viên đạn |
| `vent` | `steam-dash` | 1 | 0.90 | 100 |  | Van xả hơi: bắt đầu Tên Lửa Hơi Nước; Khiên (Nộ) xả một vòng hơi khi bị trúng |
| `steamColumn` | `hover-jets` | 3, vòng | 0.65 | 80 | ×0.85 | Suốt lúc bay trên cột hơi |
| `cookerSmash` | `rice-smash` | 1.3 | 1.00 | 120 |  | Viên Cơm Dẻo Khổng Lồ vỡ |
| `cookerWreck` | `cooker-wreck` | 1.6 | 1.00 | 140 |  | Một Nồi Cơm Điện bị hạ |

Thớt:

| Âm trong game | File | Dài (s) | To (0–1) | Nghe tới (m) | Cao độ | Khi nào |
| --- | --- | --- | --- | --- | --- | --- |
| `boardEngine` | `board-engine` | 3, vòng | 0.28 | 55 |  | Máy nổ |
| `knife` | `knife-slash` | 0.6 | 0.75 | 80 |  | Mỗi con dao. Bão Dao: mỗi loạt chín con một tiếng |
| `knifeHit` | `knife-hit` | 0.6 | 0.85 | 80 |  | Dao trúng xe |
| `knifeWall` | `knife-hit` | 0.6 | 0.30 | 50 | ×1.3 | Dao trúng tường, đất |
| `boardsDown` | `board-armor` | 1 | 0.50 | 70 | ×0.75 | Bẫy Dao Nhà Bếp mở ra. Khiên Thớt Xoay hạ xuống |
| `knivesUp` | `knife-trap` | 0.9 | 0.85 | 80 |  | Dao trong bẫy bật lên |
| `boardsUp` | `board-armor` | 1 | 0.90 | 80 |  | Bật Khiên Thớt Xoay |
| `knock` | `wood-knock` | 0.5 | 0.90 | 80 |  | Khiên thớt chặn đạn. Khiên (Nộ) chém xe lại gần, nhiều nhất 5 tiếng mỗi giây |
| `blades` | `blade-whirl` | 2, vòng | 0.50 | 60 |  | Dao xoay quanh Khiên Thớt Xoay (Nộ). Khiên Lưỡi Dao Xoay của Máy Xay |
| `knivesOut` | `knife-trap` | 0.9 | 0.80 | 90 | ×1.15 | Bắt đầu Lao Tới Bằng Dao |
| `bladeDash` | `blade-whirl` | 2, vòng | 0.75 | 80 | ×1.25 | Suốt lúc lao đi thành con dao khổng lồ |
| `boardSmash` | `knife-smash` | 1.3 | 1.00 | 130 |  | Dao Đầu Bếp Khổng Lồ chém xuống |
| `boardWreck` | `board-wreck` | 1.6 | 1.00 | 140 |  | Một Thớt bị hạ |

**Skill nào có âm nào:** `src/audio/skillSounds.ts`, mỗi xe một mục. Máy nổ, tiếng bắn, tiếng trúng, tiếng món đồ vỡ và tiếng bị hạ nằm
trong `voiceOf` của `src/audio/sounds.ts`. Bản mô tả chạy thử của từng xe (nhịp nào kêu gì, to và cao bao nhiêu) nằm ở `tests/unit/sounds/`.

**Cùng một âm, nghe khác nhau:**

| Khi nào | To | Cao độ |
| --- | --- | --- |
| Cả một loạt đạn của Nộ Cấp 2, một tiếng cho mỗi loạt | ×1.5 | ×0.75 |
| Khiên hay skill di chuyển có Nộ mà dùng chung tiếng với skill thường | ×1.15 | ×0.85 |
| Bẫy có Nộ mở ra | ×1.15 | ×0.85 |
| Khiên hấp thụ vỡ vì hết sức chịu | ×1.4 | ×0.75 |
| Áp suất đang nén | 0.5 lên 1.1 | 0.75 lên 1.5 |
| Bẫy sắp nổ (Bẫy Mặt Nhiệt và Bẫy Lốc Xoáy có Nộ) | 1 lên 1.4 | 1 lên 1.7, nhanh dần về cuối |
| Khiên năng lượng của Lò Vi Sóng, càng hút nhiều | như cũ | 1 lên 1.4 |

**Đau liên tục thì không kêu liên tục.** Luồng phun và khiên biết cắt chỉ kêu nhiều nhất 5 tiếng mỗi giây trên một xe, và 5 tiếng mỗi giây
trên khiên của nó. Bẫy chỉ kêu lúc bánh vừa lăn vào, lúc khóa được xe và lúc nhả ra.

**Nghe từ đâu.** Tai đặt ở xe của người chơi, quay theo hướng camera.

- To nhỏ: trong 9 m thì to hết cỡ, xa hơn thì giảm theo `9 / khoảng cách`, và tắt dần về 0 ở một phần tư cuối của tầm nghe.
- Trái phải: theo hướng nhìn của camera. Âm cách xe dưới 7 m thì dồn dần về giữa.
- Chuyện xảy ra với **xe của chính mình** (mình bắn, mình trúng đòn, mình bật khiên) thì luôn to hết cỡ và ở giữa.
- Vị trí tính một lần lúc âm bắt đầu. Âm dài nhất 1.6 giây nên không cần dõi theo.

**Phát.**

- Mỗi lần phát, cao độ lệch ngẫu nhiên tới ±4–15% tùy âm, để hai lần liền nhau không giống hệt.
- Cùng một âm lặp lại trong vòng 0.03 giây thì chỉ giữ lần to hơn.
- Thứ kêu liên tục đếm riêng từng loại: máy nổ, luồng phun, khiên, skill di chuyển, xe đang bỏng. Mỗi loại là xe mình cộng tối đa 4 xe
  gần nhất. Bẫy trên đất: 4 cái gần nhất. Vệt lửa: chỉ nghe chỗ gần nhất. Mỗi cái bắt đầu ở một chỗ khác nhau của vòng lặp.
- Lúc tải, mỗi file được cắt khoảng lặng ở đầu và đưa về cùng một mức. Âm phát một lần: đỉnh lên 0.9. Âm chạy vòng: mức trung bình về
  0.085, vì tai nghe tiếng kéo dài theo mức trung bình, và tiếng máy lạch cạch có đỉnh rất cao mà nghe vẫn nhỏ.
- File chạy vòng còn được gấp 0.09 giây cuối chồng lên đầu để không nghe thấy chỗ nối.
- Trước loa có một bộ nén, để 10 xe bắn cùng lúc không vỡ tiếng.

**Bật, tắt.**

- Trình duyệt chỉ cho phát tiếng sau khi người chơi bấm. Cú bấm "Bấm để chơi" chính là cú bấm đó.
- Mở menu thì trận đứng yên và **mọi âm đứng yên theo**, đóng menu thì chạy tiếp từ đúng chỗ đó. Trận online không dừng, nên tiếng vẫn
  chạy.
- Menu có thanh "Âm lượng" (0–100%, mặc định 70%), lưu cùng các cài đặt khác.
- Game không chờ âm thanh tải xong mới chạy: âm nào chưa tới thì chưa phát. File âm nào không tải được thì game vẫn chạy, chỉ
  thiếu âm đó, và console ghi rõ tên.

### 3.8 Mìn không thấy thì không nghe

Mìn của người khác nằm xa hơn 25 m thì không thấy được (`skills.md` mục 3.5). Tiếng cũng không được mách chỗ có bẫy. Giờ chỉ Bồn Cầu còn
đặt mìn:

| Tiếng mìn của người khác | Trong 25 m | Xa hơn |
| --- | --- | --- |
| Bắn ra (`toss`) | có | có |
| Chạm đất (`mineSet`), kích hoạt (`mineArmed`) | có | **không** |
| Bắt được xe, bị bắn vỡ, nhả xe (`mineCatch`, `mineBreak`, `mineRelease`) | có | có |

Luật này đo từ xe của người chơi, không phải từ camera. Mìn của chính mình thì luôn nghe được, trong tầm nghe của từng âm. **Bẫy của chín
xe kia và mọi vệt trên đất thì ai cũng thấy, nên ai cũng nghe.**

### 3.9 Nằm theo mặt đất

Map có hố, vành đất, dốc và cầu, nên không gì được nằm ngang giữa trời hay chìm một nửa xuống đất.

- **Bóng dưới xe** và vầng sáng màu người chơi bám theo mặt đất từng điểm một: lượn xuống hố, lên dốc cùng xe. Hết mặt cầu thì hết
  bóng. Bóng không leo lên hộp hay hông dốc bên cạnh xe. **Bẫy và vệt trên đất** cũng vậy.
- **Vòng, sóng, nước tóe, xoáy nước** nghiêng theo độ dốc khớp nhất với tám điểm quanh vành, rồi nhấc lên cho miệng hố không nuốt mất
  vành. Nổ cao hơn mặt đất 1.2 m thì nằm ngang. **Lốc nước** thì luôn đứng thẳng, chân chìm xuống đủ sâu để phía thấp của dốc không hở.
- **Giọt và mảnh vỡ** rơi xuống thứ nằm ngay dưới nó: từ trên cầu thì đọng trên cầu, từ dưới gầm thì xuống đất. Vết bẩn nằm dọc
  theo dốc.
- **Thứ mọc trên bẫy và vệt** (chén đĩa, tinh thể, dao, ngọn lửa, cục cơm) đứng trên mặt đất ngay dưới chính nó, từng cái một.
- **Luồng phun** nằm dẹt nhưng đầu của nó luôn cao hơn mặt đất ít nhất 0.5 m, để không chui xuống dốc.

### 3.10 Hào quang của xe được cường hóa

Theo video mẫu `Mockup-References/Vfx/AuraVfx.mp4`. Cả năm vật phẩm đều có, ai cũng thấy. Kiểu cho biết **ô skill nào** đang có nộ, màu cho
biết vật phẩm nào:

| Ô skill | Hào quang | Trong video là | Vật phẩm |
| --- | --- | --- | --- |
| Tấn công | Tia sáng **đỏ** (Nộ Cấp 1), **cam** (Nộ Cấp 2) | Cái xanh dương ngoài cùng bên phải, đổi màu | Nộ Cấp 1, Nộ Cấp 2 |
| Trap | Tia sáng **tím** | Cũng cái đó, đổi sang tím | Trap Khổng Lồ |
| Phòng thủ | Gió **vàng** | Cái màu xanh lá, đổi sang vàng (bản 5.4; bản 5.3 là lửa cam) | Khiên Vàng |
| Di chuyển | Gió **xanh lá** | Cái màu xanh lá | Siêu Tốc |

| Kiểu | Dưới đất | Quanh thân xe |
| --- | --- | --- |
| Tia sáng | Một bó sáu vòng mảnh, không vòng nào tròn hẳn, quay ngược chiều nhau | Bốn chuỗi vạch sáng lượn sóng, chậm rãi bay lên. Đốm sáng phụt lên nhanh hơn. Ba vệt sáng lượn quanh xe, đầu vệt là một đốm. Tia mờ chạy dọc lên |
| Gió | Một vòng mảnh, bên trong là khói cuộn, mép khói bắt sáng | Khói thấp, cao nhất cũng chỉ chừng nửa thân xe. Bốn luồng gió mảnh lao quanh xe, ở ngoài vòng |

| Lúc | Thấy gì |
| --- | --- |
| Nhặt | Hào quang bùng cao gấp 1.5 lần và sáng hơn, rồi hạ xuống trong 0.7 giây. Hai vòng (trắng, màu vật phẩm) chạy ra trên đất, đá vụn và tia lấp lánh văng lên. Xe khác nhặt thì có thêm cột sáng 16 m; xe mình thì không, vì nó che đường |
| Đang có | Cao gấp 1.15 lần chiều cao xe. Thân xe vẫn rõ, và vẫn thấy ánh đèn màu chủ dưới gầm |
| Đang có, xe mình | Chỉ cao 0.95 lần chiều cao xe, và quanh tâm ngắm không có gì |
| Đang chạy | Ngả về sau theo tốc độ |
| Có nhiều vật phẩm | Mỗi ô một hào quang, **vòng này nằm trong vòng kia**: tấn công ngoài cùng, rồi trap, phòng thủ, di chuyển. Mỗi ô luôn ở đúng vòng của nó, nên một cái hết thì những cái còn lại không nhảy chỗ |
| 2 giây cuối | Hào quang của ô đó yếu đi và chập chờn, của ô khác thì không |

- Hào quang không lấy sáng từ mặt trời, nên trông như nhau trên mọi sân. Nét nào cũng có mép đậm hơn lõi, để còn rõ trên nền đất sáng của
  Mặt Trăng.
- Mỗi hào quang là một bản sao của một mesh: tấm nằm trên đất, vách tròn, dải bay, đốm sáng. Shader đặt và tô tất cả theo đồng hồ của trận.
- Khói và tia mờ được xé ra từ một ảnh nhiễu 128 × 128 mà game tự tính lúc mở, không có file ảnh nào.
- Mỗi ô skill của mỗi xe có một con số riêng, nên hai hào quang cạnh nhau không bao giờ cháy giống nhau.
- Luôn vẽ từ trong ra ngoài: gió rồi tia sáng, để mặt trước của vòng ngoài đè lên vòng trong. Cả hai vẽ sau hàng rào và trước mọi hiệu ứng
  trong suốt khác (`alphaIndex` trong `shapes.ts`). Không đặt số này thì Babylon xếp chúng theo chỗ của camera trên sân, và màu sẽ nhảy khi
  xe đang chạy.

### 3.11 Đạn và luồng phun của chín xe

**Viên đạn nào cũng theo cùng một khuôn** (`shotKit.ts`):

| Lúc | Thấy gì |
| --- | --- |
| Rời nòng | Súng giật, xe nhún, mạnh hay nhẹ tùy súng. Chớp, một vòng màu chủ ở đầu nòng, vài mẩu văng theo hướng bắn và đi theo xe |
| Bay | Đạn chỉ hiện khi đã ra khỏi nòng, và đủ cỡ sau 3 m. Đường bay thật đi từ giữa xe, nên hình nhập dần vào đó trong 14 m đầu. Vòng màu chủ nằm lại phía sau, cứ 2.4 m một vòng, không vòng nào gần đạn hơn 1.5 m |
| Trúng xe | Chớp, một vòng trắng, đạn vỡ thành mẩu. Đạn ướt hay bẩn để lại vết trên thân xe: trứng, nước, đồ đông lạnh, xà phòng, nước ép |
| Trúng khiên | Chớp và vòng màu khiên, 60% số mẩu |
| Trúng tường, đất | Vết bẩn 2.6 giây, hoặc một vòng sáng nếu đạn không làm bẩn. 75% số mẩu |
| Hết tầm | Chớp nhỏ, một nửa số mẩu rơi tiếp một đoạn |

| Xe, skill | Viên đạn | Rơi lại trên đường | Vỡ thành |
| --- | --- | --- | --- |
| Chảo: Phóng Trứng Ốp La | Trứng ốp la 1.05 m, xoay phẳng như đĩa ném, vệt vàng phía sau | Giọt lòng đỏ | Lòng đỏ, lòng trắng bắn tung |
| Lavabo: Pháo Nước | Ba cục nước nối đuôi nhau, cục đầu to nhất | Giọt nước | Nước và bọt |
| Tủ Lạnh: Pháo Thực Phẩm Đông Lạnh | Cá đông lạnh (mũi đi trước) và gà đông lạnh (lộn nhào) thay phiên nhau, 1.25 m | Khói lạnh, bông tuyết | Vụn băng, khí lạnh |
| Máy Giặt: Pháo Quần Áo | Cuộn quần áo đủ màu, cứ ba viên có một bánh xà phòng. Lộn nhào, 1 m | Bong bóng, giọt nước | Nước, bọt, và một cái áo đúng màu đó bay ra |
| Lò Vi Sóng: Pháo Vi Sóng | Tia năng lượng dài tới 1.7 m, đầu là một ngôi sao, hai vòng sóng theo sau | | Tia lấp lánh vàng, cam, đỏ |
| Lò Nướng Bánh: Pháo Bánh Mì Nướng | Lát bánh mì 1.05 m, lộn nhào | Vụn bánh | Vụn bánh, chút khói |
| Máy Xay: Pháo Trái Cây | Chuối, dâu, táo thay phiên nhau, lộn nhào, 1 m | Nước ép đúng màu quả đó | Nước ép và mảnh quả, đúng màu |
| Nồi Cơm Điện: Pháo Cơm | Viên cơm 0.95 m bốc hơi, lộn nhào | Hơi nóng, hạt cơm | Hạt cơm, hơi nóng |
| Thớt: Phóng Dao | Dao bếp 1.3 m, mũi đi trước. Tay dao của mô hình vung lên | Tia lấp lánh | Tia lửa, mảnh thép |

**Luồng phun của Nộ Cấp 2** (`coneKit.ts`, `cones.ts`):

- Hai lớp gió hay nước chạy nối nhau từ đầu súng tới cuối tầm, **rỗng ở giữa** nên người phun nhìn thấy mục tiêu.
- Rộng và xa đúng bằng luật, nhưng chỉ cao bằng 0.42 lần bề rộng.
- Gặp tường hay hộp thì dừng ở đó, không bao giờ vẽ ngắn hơn 0.8 m. Gặp mặt đất thì chạy tiếp là là trên mặt đất, cũng như luật.
- Người phun thấy luồng chỉ đúng tâm ngắm ở mọi khung hình. Người khác thấy hướng ngắm của nhịp vừa rồi.
- Thả nút thì phần đã phun chạy nốt trong 0.45 giây.
- Lò Vi Sóng và Nồi Cơm Điện phải nén trước: quả cầu sáng lớn dần và rung ở đầu súng, vòng co vào, tia sáng tụ về đó.
- Xe đứng trong luồng chỉ nháy trắng một lần mỗi 0.4 giây, dù nó mất máu nhiều lần hơn.

| Xe, skill | Phun ra từ đâu | Luồng | Bay theo | Cuối luồng, hay lúc hết |
| --- | --- | --- | --- | --- |
| Lavabo: Pháo Nước Hình Nón | Vòi rồng ở mũi xe | Lũ nước xanh, lõi trắng | Giọt nước, bọt | Nước tóe lên trên đất |
| Tủ Lạnh: Bão Tuyết | Hai cánh cửa tủ mở ra ở đầu súng | Gió tuyết trắng và xanh nhạt | Bông tuyết, vụn băng, khói lạnh | Tinh thể băng mọc lên ở chỗ luồng đi qua |
| Máy Giặt: Lốc Xoáy Máy Giặt | Lồng giặt trước mặt. Ngắm ra sau thì từ súng trên nóc | Lốc nước xanh, trắng, hồng, xoay nhanh | Áo, cuộn đồ, bong bóng, bọt | |
| Lò Vi Sóng: Siêu Pháo Vi Sóng | Đầu súng, cửa lò mở toang bên cạnh | Nhiệt đỏ, cam, lõi vàng trắng | Lửa, tia sáng, khói đen | **Cầu lửa nổ ở cuối luồng**, vòng ra tới đúng tầm nổ |
| Máy Xay: Bão Trái Cây | Đầu súng | Lốc hồng, vàng, xanh lá, lõi trắng, xoay nhanh | Chuối, dâu, táo, nước ép | |
| Nồi Cơm Điện: Nổ Áp Suất | Đầu súng, và hơi vọt lên từ miệng nồi | Hơi trắng | Cụm hơi, hạt cơm | Các vòng sóng xung kích chạy trước luồng |

### 3.12 Bẫy của chín xe

**Bắn ra, chạm đâu thì mở ở đó.**

1. Bấm nút thì một viên đạn nhỏ bay theo tâm ngắm, kèm tiếng `toss` ở xe. Nó là chính cái bẫy thu nhỏ. Lúc này chưa có gì trên mặt đất.
2. Viên đạn chạm tường, mặt đất hay một chiếc xe, hoặc bay hết tầm: nó tắt, và bẫy bung ra ngay ở đó, kèm tiếng mở bẫy ở đó. Rơi trên đất
   thì bẫy loang đủ rộng trong 0.35 giây. Trúng thẳng một xe thì bẫy mở đủ rộng tức thì dưới xe đó.
3. Khiên chặn được viên đạn thì nó vỡ trên khiên như mọi viên đạn: không có bẫy, không có tiếng mở bẫy.

**Bẫy nào cũng có:**

- Một mặt đất riêng, nhìn từ xa cũng biết loại nào (`puddles.ts`): mảng màu phẳng, mép cứng, viền đậm, bám theo dốc và hố.
- Một vòng gạch đứt màu chủ quay chậm ngay ngoài mép. Trong vòng là dính.
- Nửa giây cuối thì teo lại và khô đi. Bẫy sắp nổ thì chập chờn suốt giây cuối.
- Lúc khóa được ai: chớp trắng, một vòng trắng và một vòng màu chủ ở xe đó. Thứ giữ bánh xe: mục 3.14.
- Ai cũng thấy nó, ở bất cứ đâu trên map.

| Xe, skill | Viên đạn mang bẫy | Bẫy trên đất | Có Nộ |
| --- | --- | --- | --- |
| Chảo: Bẫy Dầu Ăn | Giọt dầu sáng bóng, hai giọt nhỏ theo sau | **Vũng dầu vàng óng.** 7 bong bóng phồng lên rồi vỡ, ánh sáng loáng trên mặt | 11 bong bóng |
| Lavabo: Bẫy Chén Đĩa Bẩn | Nồi, đĩa, tô và nĩa, bó trong hai vòng sáng xanh, lửa xanh phía sau: đúng hình trong tài liệu | **Vòng chén đĩa bẩn.** 8 món nằm sát mép, tia điện xanh nhảy từ món này sang món kia, dưới là cặn bẩn và bọt. Giữa vòng để trống cho xe mình | 12 món, to hơn |
| Tủ Lạnh: Bẫy Mặt Băng | Quả cầu băng, ba tinh thể xoay quanh | **Mặt băng** với 6 cụm tinh thể ở mép, tuyết rơi lất phất | 9 cụm, tuyết dày hơn |
| Máy Giặt: Bẫy Bong Bóng Xà Phòng | Bong bóng to chứa bong bóng nhỏ | **Bãi bọt.** 6 bong bóng phồng lên, bay đi rồi vỡ. Cục bọt nằm dọc mép | 10 bong bóng, có quả to như bánh xe |
| Lò Vi Sóng: Bẫy Mặt Nhiệt | Quả cầu nhiệt kéo đuôi lửa | **Mặt đất đỏ rực,** 9 ngọn lửa nhỏ ở mép, làn khí nóng, tàn lửa bay lên | 14 ngọn lửa. Cuối cùng thì **nổ:** cầu lửa, cột lửa cao 9 m, vòng ra tới đúng tầm nổ |
| Lò Nướng Bánh: Bẫy Bơ Trơn Trượt | Cục bơ nhỏ giọt | **Bơ chảy** với 3 cục bơ tan dần trong 7 giây, vụn bánh, một vệt sáng chạy qua | 5 cục bơ |
| Máy Xay: Bẫy Lốc Xoáy | Xoáy nhỏ khoan trong không khí, giữa là quả dâu | **Xoáy nước ép.** Phễu gió gần như trong suốt cao 2 m, 6 quả bị hút vào giữa, vệt gió chạy từ ngoài vào | Phễu 2.6 m, 9 quả. Cuối cùng thì **nổ thành sinh tố** |
| Nồi Cơm Điện: Bẫy Cơm Dẻo | Cục cơm to, ba sợi dẻo kéo sau | **Cơm dẻo.** 8 cục phập phồng, sợi cơm chùng giữa các cục, sợi khác vươn lên tìm bánh xe, bong bóng hơi | 13 cục |
| Thớt: Bẫy Dao Nhà Bếp | Tấm thớt gắn hai con dao, xoay như đĩa | **Mặt thớt** với rau củ cắt dở và 7 con dao giấu, chỉ ló mũi. Có xe vào thì cả loạt **bật lên** trong 0.45 giây, tia lửa và rau củ văng | 14 con, cứ bốn con thì một là muỗng nĩa |

**Vệt trên đường.** Hai skill di chuyển có Nộ để lại vệt:

- Vệt lửa của Lò Vi Sóng: dải đất cháy đen, lửa mọc trên đó, cách nhau 1.1 m.
- Vệt băng của Tủ Lạnh: dải băng, tinh thể mọc dọc hai mép.
- Dải liền mạch, luôn chạm tới chiếc xe đang chạy. Mỗi chỗ tàn trong 0.5 giây cuối của chính nó, nên đuôi vệt lụi trước.
- Mọi vệt trên sân cộng lại có nhiều nhất 200 chỗ mọc lửa hay tinh thể. Nhiều vệt quá thì chúng thưa ra đều, dải đất vẫn đủ.

### 3.13 Khiên và di chuyển của chín xe

**Khiên.** Khiên nào cũng bật lên trong khoảng 0.2 giây, sáng lên và rung ở đúng chỗ bị trúng, rồi nhấp nháy trong 0.4 giây cuối. Khiên
quanh xe có vòng dưới đất cho biết nó tới đâu. Khiên chắn phía trước có vành sáng màu khiên.

| Xe, skill | Khiên thường | Có Nộ |
| --- | --- | --- |
| Chảo: Khiên Chảo | Cái chảo rộng 2.3 m dựng trước mũi, đáy quay về phía địch. Trúng đòn thì giật lùi, tóe lửa | Xe ngồi trong một cái chảo khổng lồ xoay 1.1 vòng mỗi giây, vành vàng, cạnh quẹt đất tóe lửa. Phản đạn thì chớp vàng |
| Lavabo: Khiên Nước | Một lớp nước rung rinh quanh xe, nước sủi lên ở chân, 6 giọt bay vòng | Hai lớp dày hơn, 12 giọt, nước ở chân cao gần gấp đôi |
| Tủ Lạnh: Khiên Tủ Lạnh | 5 tấm băng và 6 tinh thể. **Đỡ càng nhiều thì càng ít tấm** | Khối băng lớn bọc cả xe. Đạn chạm vào thì đông cứng rồi rơi xuống. Hết thì vỡ tung, khí lạnh lăn ra tới đúng tầm nổ |
| Máy Giặt: Khiên Xoáy Nước | Hai dải nước xoáy quanh xe, nước văng ngang | Xoáy nước rộng 4 m, thấp ở mép và cao dần vào gần xe. Đạn trượt lệch đi, nước bắn lên chỗ trúng |
| Lò Vi Sóng: Khiên Cửa Lò Vi Sóng | Cửa lò rộng 2.5 m bật ra trước mũi, sóng tỏa ra từ nó | Vòm năng lượng trong suốt 5 m. **Hút càng nhiều thì từ vàng sang cam rồi đỏ,** quả cầu năng lượng trên nóc to dần. Hết thì một xung sóng, không có lửa |
| Lò Nướng Bánh: Giáp Vỏ Bánh Mì | 10 lát bánh mì nướng áp quanh xe, ăn đòn thì rơi dần từng lát | Bốn vỏ bánh khổng lồ 2.5 m, ruột rỗng để nhìn xuyên qua, vành vàng. Vỏ nào trúng đạn thì bật ra như lò xo rồi về chỗ |
| Máy Xay: Khiên Lưỡi Dao Xoay | Hai vòng dao, mỗi vòng 4 lưỡi, xoay ngược chiều nhau | Lốc sinh tố rộng 4 m, ba lớp, 6 quả bay vòng. Đạn vào là thành nước ép |
| Nồi Cơm Điện: Khiên Hơi Nước | Một vòng 11 cụm hơi cuộn quanh xe | Ba vòng, mỗi vòng 13 cụm, thấp hơn tầm camera. Trúng đòn thì xả hơi ra tứ phía tới đúng tầm của nó |
| Thớt: Khiên Thớt Xoay | Tấm thớt cao 2.15 m dựng lên trước mũi, trúng thì rung, dăm gỗ văng | 5 tấm thớt quay quanh xe, trên mỗi tấm hai con dao quay như chong chóng |

**Tăng tốc thường.** Lửa, nước hay hơi phụt ra ở đúng hai ống xả của mô hình (`vent.l`, `vent.r`). Lúc bắt đầu có chớp ở ống xả, vòng trắng
dưới xe và một đám mẩu phụt ra sau. Lúc chạy thì rơi lại mẩu của riêng xe đó. 0.25 giây cuối thì cạn dần.

**Có Nộ** thì thêm một vòng xanh lá chạy ra lúc bắt đầu, và xe biến dạng:

| Xe, skill | Thường | Có Nộ |
| --- | --- | --- |
| Chảo: Tăng Tốc Lò Xo | Lửa dài 2.2 m, tàn lửa, khói đen | Xe ngồi trong lò xo: kéo dài khi bật lên, bẹp xuống khi chạm đất. Vòng gạch đứt cam dưới đất là chỗ sắp đáp. Đáp xuống thì chớp, hai vòng, bụi, rồi bật tiếp |
| Lavabo: Động Cơ Phản Lực Nước | Hai luồng nước 2.8 m, đường ướt | Cột nước áp suất cao nâng xe lên, lõi xoay ngược chiều vỏ. Nước sủi lên quanh chân cột và rơi như mưa quanh xe |
| Tủ Lạnh: Tăng Tốc Băng Giá | Lửa xanh 2.3 m, khói lạnh, bông tuyết | Nửa dưới xe nằm trong khối băng, 7 tinh thể làm lưỡi cày ở mũi, vụn băng văng hai bên, vệt băng phía sau. Nóc xe chừa ra để còn nhận ra là xe nào |
| Máy Giặt: Tăng Tốc Xoay | Nước 2.5 m, bong bóng, bọt | Xe cuộn thành quả cầu quần áo 3.1 m, lăn 2.6 vòng mỗi giây |
| Lò Vi Sóng: Tăng Tốc Quá Nhiệt | Lửa 2.3 m, khói đen | Cả thân xe đỏ rực, 7 ngọn lửa liếm dọc thân, vệt lửa phía sau |
| Lò Nướng Bánh: Bật Bánh Mì | Lửa 2 m, hơi nóng, vụn bánh | Mỗi lần bật lên, hai lát bánh khổng lồ 2.1 m phóng khỏi khe lò và dạt ra hai bên trong 0.75 giây. Vòng gạch đứt là chỗ sắp đáp |
| Máy Xay: Tăng Tốc Máy Xay | Nước ép 2.1 m, hai xoáy nằm ngang ở đuôi | Cả xe quay 2.4 vòng mỗi giây trong ba lớp lốc nước ép, 6 quả bay vòng |
| Nồi Cơm Điện: Tên Lửa Hơi Nước | Nắp nồi xì hơi trước, rồi hai luồng hơi 2.7 m | Hơi nén dần ở hai ống xả, rồi cột hơi nâng xe lên, hơi lăn xa trên mặt đất |
| Thớt: Lao Tới Bằng Dao | Lửa 2.7 m, ba con dao dài 1.9 m xòe ra mỗi bên | Xe hóa thành con dao khổng lồ, to gấp 1.5 lần con dao của Nộ Cấp 1, cạnh dao quẹt đất tóe lửa, để lại những nhát cắt lơ lửng |

- Xe biến hình (Máy Giặt, Máy Xay, Thớt) có vòng gạch đứt màu chủ dưới đất, để vẫn biết đó là ai.
- **Húc trúng ai:** chớp to, hai vòng dựng theo hướng xe kia bị hất, nước, nước ép hay tia lửa văng theo hướng đó. Thớt thì có thêm hai
  nhát chém.
- Mọi thứ ở mục này hoặc thấp, hoặc nằm sau xe, hoặc nhìn xuyên được. Người lái luôn thấy đường và tâm ngắm.

### 3.14 Hiệu ứng xấu trên xe

Nhìn xe là biết nó đang dính gì, và của ai: **cùng một hiệu ứng mà xe nào gây ra thì trông khác xe đó** (`harmLooks.ts`).

| Hiệu ứng | Trên xe | Âm |
| --- | --- | --- |
| Bị trói bánh, của Lavabo | Vòng năng lượng xanh ở bốn bánh, tia điện nối bánh này sang bánh kia, đốm sáng. Chữ ROOTED! trên đầu xe | `rootLock`, `dishesOff` |
| Bị trói bánh, của Máy Giặt | Bong bóng to bọc cả xe, bọt ngập bánh. Hết thì bong bóng vỡ | `bubbled`, `bubblePop` |
| Bị trói bánh, của Nồi Cơm Điện | Cục cơm ở bánh, mỗi bánh bốn sợi căng xuống đất. Hết thì sợi đứt, hạt cơm văng | `stuck`, `mineBreak` |
| Bị trói bánh, của Bồn Cầu | Cái phao màu chủ hút trên nóc, nhún theo nhịp. Hết thì bật ra và bay đi | `mineCatch`, `mineRelease` |
| Đóng băng | Khối băng trong bọc cả xe, chín tinh thể mọc quanh | `freeze`, `thaw` |
| Bị chậm | Bám ở bốn bánh: dầu (Chảo), cục băng có tinh thể và sương lạnh (Tủ Lạnh), bọt (Máy Giặt), cơm kéo sợi (Nồi Cơm Điện), xoáy gió nhỏ (Máy Xay), dao cắm vào lốp và vết cắt tóe lửa (Thớt), nước (xe khác) | `slip` hay `stick`, lúc vừa lăn vào |
| Bị quay vòng | Sao và miếng bơ quay quanh nóc, hai vệt màu bơ xoáy trên đất | `skid` |
| Bị trượt | Tung lên từ bánh: dầu, bơ, sương lạnh và vụn băng, bọt và bong bóng, hay nước nếu bị hất. Bơ còn chảy dưới bánh | `slip` |
| Bỏng | Sáu ngọn lửa trên thân xe, gió thổi ngả về sau, khói đen | `fire` |
| Dao trong bẫy đâm trúng | Chớp trắng, một nhát chém 1.9 m, tia lửa, mảnh vỡ màu xe và mảnh thép | `knivesUp` |

Mọi kiểu trói bánh còn có một vòng gạch đứt màu chủ quay dưới gầm. Bị đau nhiều lần liền (bỏng, luồng phun, khiên cắt) thì xe chỉ nháy
trắng một lần mỗi 0.4 giây.

### 3.15 Lốc nước và nước tóe

Lốc nước theo video mẫu `Mockup-References/Vfx/VfxTornado.mp4`. Nước tóe thay cho vương miện nước (một vòng ngón tay nước cứng).

| Hình | Trông thế nào | Ở đâu |
| --- | --- | --- |
| **Lốc nước** | Phễu nước thắt eo ở giữa, loe rộng ở trên, mép là những gai nhọn cuốn lên. Hai dải trắng mép rách quấn quanh. Một vòng nước rách bay quanh đỉnh, rời khỏi phễu. Dưới chân là hai lớp váy nước và gợn sóng | Bồn cầu khổng lồ của Bồn Cầu vỡ ra |
| **Nước tóe** | Hai lớp nước bật lên quanh chỗ chạm rồi xòe ra như đóa hoa: lớp ngoài 9 cánh, lớp trong 7 cánh, cao thấp khác nhau, mép có bọt. Một làn sóng mép rách chạy ra trên đất | Mọi chỗ có chất lỏng tung lên: đạn, bẫy, khiên, di chuyển, món đồ khổng lồ của bảy xe. Mang màu của chất đó: nước, dầu, bơ, nước ép, bọt, cơm, poo |

| Lúc | Lốc nước, 1.25 giây | Nước tóe, 0.35–0.75 giây |
| --- | --- | --- |
| Đầu | Vọt lên trong 0.2 giây, miệng phễu mở hết sau 0.25 giây | Bật lên đủ cao trong ba phần mười đầu |
| Giữa | Xoáy, hai dải trắng chạy lên, ngọn đung đưa | Cánh ngả ra ngoài, sóng chạy xa dần |
| Cuối | Từ giây 0.78: phễu mảnh đi và đứt ở eo trước, nửa trên bay lên, vòng trên đỉnh tung ra | Rách dần rồi đổ xuống, sóng tan thành bọt |

- Đặc như mọi hiệu ứng khác: mảng màu phẳng, viền tối (mục 3.1). Sắc sáng, sắc tối và viền đều tính từ một màu, màu của chất đó.
- Mỗi hình là vài tấm mỏng trong một mesh, vẽ bằng một draw call. Mesh chỉ ghi mỗi đỉnh ở đâu trên tấm. Shader đặt đỉnh vào chỗ theo đồng hồ
  của trận, tô màu, và xé mép bằng ảnh nhiễu của hào quang. Dáng phễu lấy từ số đo trong video ở 13 độ cao.
- Một bản sao chỉ cần màu của nó và một con số: đã sống được mấy phần, và là cái thứ mấy, để hai cái cạnh nhau không giống nhau.
- Khiên Nước và cột nước của Lavabo cần nước tóe đứng tại chỗ. `packStill` giữ nó ở một lúc của đời nó: nước vẫn sủi và chảy, còn sóng trên
  đất chỉ là một gợn mảnh, không thành một cái đĩa trắng.
- Vẽ sau vũng và bóng xe, trước mọi thứ trong suốt khác (`alphaIndex` trong `shapes.ts`), và có ghi độ sâu. Nhờ vậy nó che thứ ở sau lưng
  nó như một hình đặc, mà mép rách vẫn mịn.

### 3.16 Rơi khỏi sân hở

Chỉ có trên Sao Mộc. Luật (rơi sâu bao nhiêu thì bị hạ, ai được tính): `arenas.md` mục 3.8. Lúc bị hạ thì xe không nổ:

| Lúc | Thấy | Nghe |
| --- | --- | --- |
| Đang rơi, chưa bị hạ | Xe rơi, camera của người lái ngửa xuống nhìn theo | Máy nổ của xe vẫn kêu |
| Bị hạ | Thân xe rơi tiếp với đúng tốc độ đang có, vừa rơi vừa lộn. Người khác thấy một **cột sáng màu của xe đó** cao 16 m vọt lên từ dưới mép sân | Máy nổ tắt |
| 0.8 giây sau | Mây khép lại trên xe: khói màu mây phủ lên chỗ đó, một vòng sáng tỏa ra | `plunge`: tiếng hơi nước hạ giọng, thay cho tiếng xe vỡ |

- Phần rơi tiếp chỉ để nhìn (`src/render/sinking.ts`). Theo luật thì xe đã bị hạ từ trước đó.
- Không có mảnh vỡ và khói đen: dưới đó không có gì để rơi xuống.

## 4. Con số (Formulas)

### 4.1 Hình khối

Mỗi loại là một mesh, vẽ bằng một draw call dù có bao nhiêu bản sao.

| Hình | Tam giác | Tối đa cùng lúc | Dùng cho |
| --- | --- | --- | --- |
| `poo` | 1 576 | 96 | Viên đạn của Bồn Cầu |
| `egg`, `fish`, `chicken` | 498, 1 180, 1 488 | 180, 60, 60 | Đạn của Chảo và Tủ Lạnh |
| `bundle`, `soap`, `shirt`, `roller` | 1 044, 864, 120, 1 568 | 80, 24, 120, 12 | Đạn của Máy Giặt; áo bay ra; cả xe lúc lăn tròn |
| `toast`, `crust`, `butter` | 288, 288, 576 | 220, 24, 160 | Lát bánh mì; vỏ bánh rỗng ruột của giáp có Nộ; cục bơ |
| `banana`, `strawberry`, `apple` | 208, 688, 632 | 120 mỗi loại | Trái cây của Máy Xay |
| `rice`, `popcorn` | 1 328, 864 | 120, 160 | Viên cơm; bắp rang của món khổng lồ Lò Vi Sóng |
| `knife`, `cutlery`, `board` | 448, 264, 164 | 440, 100, 160 | Dao, muỗng nĩa, tấm thớt |
| `dish`, `pot`, `skillet`, `door` | 380, 992, 992, 264 | 260, 100, 60, 24 | Chén đĩa và nồi bẩn; cái chảo; cửa lò vi sóng |
| `blade`, `spring` | 108, 700 | 80, 12 | Lưỡi dao của Máy Xay; lò xo của Chảo |
| `drop`, `ball` | 80, 180 | 1 300, 680 | Giọt nước, dầu, hạt cơm, sợi cơm, khói nhỏ; hơi, bọt, khói to hơn 0.6 m |
| `suds`, `shell` | 80, 1 296 | 260, 36 | Bong bóng nhỏ; bong bóng khiên, lớp nước, vòm năng lượng |
| `flame`, `wisp` | 180, 56 | 700, 120 | Lửa trên xe, ở ống xả, trên bẫy và vệt; làn mùi, làn khí nóng |
| `cube`, `spike`, `ice`, `flake` | 112, 36, 12, 36 | 240, 640, 32, 160 | Tấm băng và vụn băng; tinh thể; khối băng bọc xe; bông tuyết |
| `gush`, `gale`, `whirl` | 672, 384, 324 | 150, 150, 240 | Luồng nước, hơi, nhiệt; luồng gió, tuyết, lốc; dải xoáy quanh xe và trong phễu |
| `tornado`, `splash` | 1 232, 704 | 24, 60 | Lốc nước; nước tóe (mục 3.15) |
| `jet`, `swirl` | 180, 408 | 56, 32 | Nước phụt sau đuôi và cột nước nâng Lavabo; xoáy nước dưới đất |
| `arc`, `bolt`, `crescent` | 84, 48, 120 | 200, 80, 220 | Tia điện; tia của Pháo Vi Sóng; vệt dao |
| `hoop`, `dashes`, `wall` | 96, 80, 80 | 320, 140, 120 | Vòng nét liền, vòng gạch đứt, vành và cột sáng |
| `star`, `glint`, `scrap` | 60, 24, 24 | 120, 240, 320 | Chớp; tia lấp lánh; mảnh vỡ, vụn bánh, rau củ |
| `splat`, `plunger` | 404, 560 | 96, 40 | Vết bẩn; phao của Bồn Cầu |
| `auraSpark`, `auraWind` | 540, 380 | 20, 20 | Hào quang: tia sáng (tấn công và trap), gió (phòng thủ và di chuyển). Mỗi ô skill của mỗi xe một bản sao |
| Món đồ khổng lồ, mười loại | 448 (dao) tới 4 192 (bom trái cây) | 24 mỗi loại | Nộ Cấp 1. Con dao còn là hình của Thớt lúc lao đi |
| Vật phẩm, năm loại | 440 tới 2 912 | 12 mỗi loại | Vật phẩm trên sân (`items.md`) |
| `puddles` | tùy số lượng | một mesh cho cả sân | Mọi thứ loang trên đất |

Bản sao nào vượt quá số tối đa thì không được vẽ, nên số đó phải đủ cho lúc đông nhất. Có test cho mười xe **cùng loại**, với từng loại trong
mười loại, bốn xe mang mọi vật phẩm: không hình nào thiếu bản sao (E8).

Ngân sách cả khung hình là 300 nghìn tam giác. Sân và xe cần một nửa, nên hiệu ứng được nửa còn lại, 150 nghìn. Tính trên giấy, xe nào
cũng dùng mọi skill ngay khi hồi xong và giữ nút suốt:

| Cảnh | Trung vị | Nhiều nhất |
| --- | --- | --- |
| Mười xe khác nhau, không vật phẩm. Có test giữ mức 150 nghìn (E8) | 56 nghìn | 120 nghìn |
| Mười xe khác nhau, ba xe mang mọi vật phẩm | 124 nghìn | 187 nghìn |
| Mười xe cùng loại, không vật phẩm: Chảo, Tủ Lạnh, Máy Giặt, Lò Vi Sóng, Lò Nướng Bánh, Thớt, Bồn Cầu | 29–92 nghìn | 100–143 nghìn |
| Mười xe cùng loại, không vật phẩm: Máy Xay, Nồi Cơm Điện, Lavabo | 59–120 nghìn | 155, 196, 203 nghìn |

Hai dòng vượt 150 nghìn là cảnh dựng bằng tay. Trong trận thật thì xem mục 4.3. Bảng này đo lại ở bản 5.5. Nước tóe nhẹ hơn vương miện cũ
(704 so với 882 tam giác); lốc nước nặng hơn cột nước cũ (1 232 so với 180) nhưng mỗi cú vỡ chỉ có một cái. Lúc đông nhất thì không cảnh
nào nặng hơn bản 5.4.

### 4.2 Giới hạn

| Thứ | Giới hạn | Khi vượt |
| --- | --- | --- |
| Hạt cùng lúc | 700 | Hạt cũ nhất mất |
| Vết bẩn trên đất và tường | 56 | Vết cũ nhất mất |
| Vết bẩn trên một xe | 5 | Vết cũ nhất mất |
| Ngọn lửa và tinh thể của mọi vệt trên đường | 200 | Thưa ra đều |
| Đạn xòe trên nóc khi có Nộ Cấp 2 | 9 | Chỉ xòe 9 viên |
| Máy nổ, luồng phun, khiên, skill di chuyển, lửa của xe khác | 4 mỗi loại | Chỉ 4 xe gần nhất |
| Bẫy đang kêu | 4 | Chỉ 4 cái gần nhất |
| Vệt lửa đang cháy | 1 | Chỉ chỗ gần nhất |

### 4.3 Đo trong trận 10 xe trên Mặt Trăng, máy dev

Mười xe đều có mô hình 3D, đủ mười kit mới, và đang đánh nhau; người chơi giả dùng đủ bốn skill. 14 giây mỗi lượt, 1080p, RTX 4060 Ti, CPU
i7-13700F, bản build thật:

| Đo | Bình thường | Đồ rơi 2 giây một đợt | CPU chậm 4 lần | Cả hai | Ngân sách |
| --- | --- | --- | --- | --- | --- |
| Khung hình dưới 17 ms | 100% | 100% | 100% | 100% | 95% |
| Khung hình chậm nhất | 17 ms | 17 ms | 17 ms | 17 ms | 50 ms |
| CPU mỗi khung hình: trung vị, 99% | 1.9, 3.2 ms | 2.0, 3.1 ms | 8.3, 13.4 ms | 8.8, 13.1 ms | |
| GPU mỗi khung hình: trung vị, 99% | 2.6, 7.9 ms | 3.5, 8.7 ms | 2.6, 11.3 ms | 2.6, 10.2 ms | |

Khung hình nặng tới đâu, trong trận 40 giây có vật phẩm, mười xe khác nhau:

| Đo | Người chơi lái Lavabo | Người chơi lái Máy Xay | Ngân sách |
| --- | --- | --- | --- |
| Tam giác: trung vị, 99%, nhiều nhất | 234, 283, 289 nghìn | 235, 271, 280 nghìn | 300 nghìn |
| Draw call: trung vị, nhiều nhất | 79, 102 | 77, 95 | 150 |
| Hạt: trung vị, nhiều nhất | 345, 584 | 359, 655 | 700 |

Riêng sân Mặt Trăng đã 97 nghìn tam giác. Kit mới vẽ nhiều hơn kit cũ (nhiều nhất 252 nghìn), nên giờ **sát ngân sách**: lượt đồ rơi dày đặc
có một khung hình 305 nghìn. Máy dev vẫn chạy nhẹ. Nếu sau này máy yếu bị giật thì bớt ở đây trước: số món trên bẫy, số giọt, nước tóe.

**Hào quang (bản 5.3)** được đo luân phiên với bản 5.2, trong cùng một trận trên cùng máy. Chạy bình thường: 100% khung hình dưới 17 ms ở cả
hai bản. CPU chậm 4 lần: 95% (mới) và 97% (cũ). Thêm đồ rơi dày đặc: 92% (mới) và 85% (cũ). Ở hai mức sau thì cả hai bản đều thấp hơn bảng
trên, nên đó là do máy lúc đo chứ không phải do hào quang. Phần GPU của riêng nó, đo xen kẽ từng khung hình có và không có hào quang:

| Cảnh | Cả khung hình, không có hào quang | Thêm một cái: tia sáng, lửa (bỏ ở bản 5.4), gió | Thêm cả bốn |
| --- | --- | --- | --- |
| Xe mình, một mình trên đường | 0.43 ms | 0.03, 0.02, 0.02 ms | 0.17 ms |
| Chín xe cùng có hào quang trong khung hình | 0.65 ms | 0.07, 0.05, 0.04 ms | 0.36 ms |
| Bốn xe có hào quang đứng sát camera | 0.70 ms | 0.09, 0.07, 0.07 ms | 0.45 ms |

**Lốc nước và nước tóe (bản 5.5):** GPU mỗi khung hình, cùng một cảnh trên Mặt Trăng, không có rồi có chúng:

| Cảnh | Không có | Có |
| --- | --- | --- |
| Một bồn cầu khổng lồ vỡ cách xe 16 m | 0.37 ms | 0.41 ms |
| Vỡ ngay trước mũi xe, cách 5 m | 0.49–0.54 ms | 0.60 ms |
| Mười cái vỡ cùng lúc, cách 10–30 m | 0.56 ms | 0.81 ms |
| Ba mươi chỗ nước tóe cùng lúc, cách 6–30 m | 0.58 ms | 0.72 ms |

Bản 4.0 còn được đo khi chỉ cho game dùng 8 nhân tiết kiệm điện của CPU (98.1% khung hình dưới 17 ms). Bản 5.0 **chưa đo lại** kiểu đó.

### 4.4 Mức âm đo ở đầu ra (âm lượng 70%)

Không ai nghe được trong lúc kiểm, nên đây là số đo ở ngay trước loa, sau bộ nén. Một người chơi và một bot đứng yên. Mỗi ô: đỉnh, rồi
trung bình (RMS) lúc to nhất.

| Lúc | Bồn Cầu | Lavabo | Chảo | Tủ Lạnh | Máy Giặt |
| --- | --- | --- | --- | --- | --- |
| Đứng yên, chỉ có máy nổ | 0.10, 0.015 | 0.05, 0.014 | 0.08, 0.017 | 0.07, 0.019 | 0.06, 0.017 |
| Chạy hết ga | 0.20, 0.021 | 0.05, 0.013 | 0.07, 0.019 | 0.08, 0.021 | 0.08, 0.019 |
| Giữ chuột bắn trúng xe | 0.58, 0.134 | 0.27, 0.059 | 0.38, 0.086 | 0.61, 0.126 | 0.41, 0.096 |
| Bẫy | 0.33, 0.088 | 0.52, 0.148 | 0.41, 0.104 | 0.46, 0.091 | 0.59, 0.107 |
| Khiên | 0.44, 0.085 | 0.36, 0.091 | 0.36, 0.060 | 0.51, 0.052 | 0.44, 0.140 |
| Di chuyển | 0.55, 0.197 | 0.42, 0.134 | 0.55, 0.157 | 0.54, 0.161 | 0.43, 0.141 |
| Nộ Cấp 2, giữ chuột | 0.65, 0.170 | 0.45, 0.136 | 0.56, 0.133 | 0.41, 0.107 | 0.52, 0.185 |
| Nộ Cấp 1, giữ chuột | 0.51, 0.171 | 0.56, 0.165 | 0.46, 0.166 | 0.48, 0.166 | 0.48, 0.168 |

| Lúc | Lò Vi Sóng | Lò Nướng Bánh | Máy Xay | Nồi Cơm Điện | Thớt |
| --- | --- | --- | --- | --- | --- |
| Đứng yên, chỉ có máy nổ | 0.05, 0.015 | 0.06, 0.015 | 0.11, 0.017 | 0.05, 0.014 | 0.08, 0.017 |
| Chạy hết ga | 0.07, 0.020 | 0.07, 0.016 | 0.06, 0.016 | 0.09, 0.019 | 0.14, 0.023 |
| Giữ chuột bắn trúng xe | 0.29, 0.053 | 0.40, 0.074 | 0.33, 0.056 | 0.38, 0.073 | 0.56, 0.148 |
| Bẫy | 0.44, 0.115 | 0.60, 0.124 | 0.35, 0.111 | 0.47, 0.097 | 0.44, 0.099 |
| Khiên | 0.32, 0.093 | 0.52, 0.121 | 0.48, 0.125 | 0.28, 0.050 | 0.57, 0.069 |
| Di chuyển | 0.53, 0.158 | 0.56, 0.157 | 0.44, 0.123 | 0.37, 0.073 | 0.49, 0.106 |
| Nộ Cấp 2, giữ chuột | 0.79, 0.232 | 0.68, 0.125 | 0.47, 0.126 | 0.58, 0.177 | 0.81, 0.228 |
| Nộ Cấp 1, giữ chuột | 0.54, 0.166 | 0.50, 0.165 | 0.47, 0.164 | 0.55, 0.169 | 0.46, 0.166 |

Cùng một việc thì mười xe to gần bằng nhau. Súng bắn nhanh (Lavabo, Lò Vi Sóng, Máy Xay) nhỏ hơn từng phát, vì tiếng của chúng nối liền nhau.
Không lúc nào chạm 1.0 (vỡ tiếng); gần nhất là Bão Dao, 0.81. Mở menu thì đồng hồ âm thanh dừng.

### 4.5 Credit ElevenLabs

ElevenLabs tính **40 credit mỗi giây** khi đặt độ dài (trang giá và tài liệu của họ, đọc ngày 2026-12-27).

| Bộ âm | Giây đã gen | Credit, ước tính |
| --- | --- | --- |
| Bồn Cầu, 18 âm | 20.8 | 832 |
| Lavabo, Chảo, Tủ Lạnh, 29 âm | 52.3, tính cả 7 lần gen lại | 2 092 |
| Sáu xe cuối, 50 âm | 86.7, tính cả 6 lần gen lại | 3 468 |
| Skill mới của chín xe (bản 5.0), 21 âm | 26.8, tính cả các lần gen lại | 1 072 |
| Cộng | 186.6 | 7 464 |

Để so: gói Free có 10 nghìn credit mỗi tháng, Starter 30 nghìn, Creator 121 nghìn. Khóa API của dự án không có quyền đọc số dư, nên con số
thật chỉ xem được trên trang ElevenLabs. Âm nào phải gen lại là vì phép đo cho thấy không dùng được: quá nhỏ, gần như chỉ có tiếng trầm,
hoặc im lặng ở đoạn đầu.

Trong 118 file đã gen, 100 file đang dùng (2.4 MB) và 18 file cất ở `assets/audio/unused/` (0.4 MB, không đi theo game).

Một xe mới cần chừng tám tới mười âm (máy nổ, bắn, trúng, bị hạ, món đồ vỡ, và âm cho skill chưa xe nào có), tức 600–700 credit.

## 5. Thông số chỉnh (Tuning knobs)

Chưa có trong bảng chỉnh số của game: đây là hằng số trong code.

| Thông số | Ở đâu | Giá trị |
| --- | --- | --- |
| To nhỏ, tầm nghe, độ lệch cao độ của từng âm | `src/audio/sounds.ts` | bảng ở mục 3.7 |
| Âm nào thuộc skill nào | `src/audio/skillSounds.ts` | mục 3.7 |
| Khoảng cách còn to hết cỡ; khoảng cách âm dồn về giữa | `NEAR`, `WIDE` trong `soundPlayer.ts` | 9 m, 7 m |
| Mức chung của mọi file: đỉnh của âm phát một lần, trung bình của âm chạy vòng | `PEAK`, `AVERAGE` trong `soundPlayer.ts` | 0.9, 0.085 |
| Số xe khác nghe được cùng lúc, cho mỗi thứ kêu liên tục; số bẫy | `OTHERS` trong `battleSounds.ts` | 4 |
| Tiếng của cả một loạt đạn; tiếng của skill có Nộ dùng chung file | `VOLLEY`, `STRONG` trong `battleSounds.ts` | ×1.5 và ×0.75; ×1.15 và ×0.85 |
| Bẫy sắp nổ thì kêu cao thêm | `TENSE` trong `battleSounds.ts` | 70% |
| Đau liên tục thì gõ một tiếng mỗi | `KNOCKS` trong `battleSounds.ts` | 12 nhịp |
| Vòng màu chủ sau viên đạn: cách nhau, tuổi thọ, không gần đạn hơn | `RING_GAP`, `RING_LIFE`, `RING_CLEAR` trong `shotKit.ts` | 2.4 m, 0.08 s, 1.5 m |
| Đạn rời nòng rồi nhập vào đường bay thật sau | `STRAIGHTEN` trong `shots.ts` | 14 m |
| Luồng phun: cao so với rộng, chạy nốt trong | `LOW`, `CONE_TAIL` trong `coneKit.ts` | 0.42, 0.45 s |
| Luồng phun: ngắn nhất, cuối luồng cao hơn mặt đất ít nhất | `SHORTEST`, `OVER_GROUND` trong `cones.ts` | 0.8 m, 0.5 m |
| Phao rời xe nhỏ cỡ nào, lớn đủ cỡ sau bao lâu | `TOSSED`, `TOSS_TIME` trong `traps.ts` | 0.4 lần, 0.15 s |
| Mìn của người khác rơi ở xa thì mờ hẳn sau; bẫy và vệt tàn trong; bẫy sắp nổ chập chờn | `LOST`, `DRY`, `FUSE` trong `traps.ts` | 30, 30, 60 nhịp |
| Lửa và tinh thể trên vệt: cách nhau, lệch sang bên, cao, nhiều nhất | `FLAMES` trong `traps.ts` | 1.1 m, 0.5 lần bán kính, 0.95 m, 200 |
| Khiên nhấp nháy trước khi hết | `WARNING` trong `skillKit.ts` | 0.4 s |
| Vết bẩn trên xe: tuổi thọ, số lượng | `STAIN_LIFE`, `STAINS` trong `battleView.ts` | 1.5 s, 5 |
| Khiên sáng lên sau một đòn trong; xe đau liên tục thì nháy cách nhau | `LIT`, `STROBE` trong `battleView.ts` | 0.3 s, 0.4 s |
| Món đồ khổng lồ: cỡ trên nóc, lớn đủ cỡ sau | `LOADED`, `GROWN` trong `battleView.ts` | 0.36 lần, 5 m |
| Đốm sáng ở đầu súng khi luồng phun đã sẵn sàng: như áp suất mới nén chừng này; số đạn xòe trên nóc nhiều nhất | `PRIMED`, `HAND` trong `battleView.ts` | 18%, 9 |
| Hào quang: vòng của từng ô skill cách xe; cao so với xe (xe khác, xe mình); bùng lên mấy lần và bao lâu; tàn trong mấy nhịp | `AURA_GAPS` trong `aura.ts`, `AURA` trong `battleView.ts` | 1.0, 0.84, 0.68, 0.52 m (tấn công, trap, phòng thủ, di chuyển); ×1.15, ×0.95; ×1.5, 0.7 s; 120 |
| Năm màu hào quang, một cho mỗi vật phẩm, mỗi màu bốn sắc từ mép tối vào lõi sáng | `AURA_TONES` trong `palette.ts` | |
| Tia sáng: số chuỗi vạch, số vạch mỗi chuỗi, đốm phụt lên, vệt lượn | `STRINGS`, `DASHES`, `SHOTS`, `LINES` trong `auraKinds.ts` | 4, 24, 9, 3 |
| Gió: số luồng gió, số đốm | `bands`, `drops` trong `auraKinds.ts` | 4, 6 |
| Lốc nước: dáng phễu; lúc vọt lên, mở miệng, tan đi | `PROFILE` và đầu hàm `spot` trong `tornado.ts` | đo trong video; tới 16%, tới 20%, từ 62% thời gian sống |
| Nước tóe: số cánh của lớp ngoài, lớp trong | `TONGUES` trong `splash.ts` | 9, 7 |
| Cỡ, chiều cao, thời gian của lốc nước; của nước tóe lúc món đồ khổng lồ vỡ | `LOOKS` trong `smashes.ts` | 6.2 m, 10 m, 1.25 s; bán kính lúc bật lên 2.2–3.4 m, 0.65–0.75 s |
| Xe quay tít, lồng giặt quay; xe nào ẩn hay quay khi lao đi | `WHIRL`, `DRUM`, `RUSHING` trong `carView.ts` | 2.4 và 3 vòng mỗi giây |
| Tay dao của Thớt: lùi lại, chém, về chỗ; vung sang mỗi bên | `CUT`, `ARC` trong `carView.ts` | tới giây 0.04, 0.17, 0.5; 70° |
| Cỡ viên đạn của từng xe | `SIZE` (Máy Giặt: `BALL`, Bồn Cầu: `POO_SIZE`) trong `kits/<xe>.ts` | mục 3.11 |
| Cỡ khiên chắn phía trước | `PAN`, `DOOR`, `BOARD` trong `kits/<xe>.ts` | 2.3 m, 2.5 m, 2.15 m |
| Chảo khổng lồ; thớt quay; vỏ bánh | `BIG`, `MILL`, `CRUSTS` trong `kits/<xe>.ts` | 1.1 vòng/s; 5 tấm, 0.9 vòng/s; 2.5 m |
| Lò xo; lát bánh phóng ra; dao hai bên | `COIL`, `EJECT`, `WINGS` trong `kits/<xe>.ts` | dài tới 1.7 m dưới gầm; 0.75 s, 2.1 m; 1.9 m |
| Cuộn đồ giặt lăn; con dao khổng lồ | `ROLL`, `GIANT` trong `kits/<xe>.ts` | 3.1 m, 2.6 vòng/s; ×1.5 |
| Dao trong bẫy bật lên trong | `UP` trong `kits/choppingBoard.ts` | 0.45 s |
| Giới hạn hạt và vết | `LIMIT`, `BLOTS` trong `particles.ts` | 700, 56 |
| Bậc sáng, màu bóng đổ, độ dày viền | `toon.ts` | xem mục 3.1 |
| Màu của từng chất (trứng, dầu, nước, băng, xà phòng, sóng nhiệt, bơ, trái cây, cơm, thép…) | `palette.ts` | |
| Câu mô tả và độ dài từng âm | `tools/sfx.json` | |

## 6. Trường hợp biên (Edge cases)

| Tình huống | Xử lý |
| --- | --- |
| Hai viên của một loạt trúng cùng một xe | Hai vết bẩn, hai tiếng trúng |
| Viên đạn trúng xe đã hết máu trong cùng nhịp | Vẫn vẽ và kêu như trúng thường |
| Xe bị bẩn rồi tăng tốc ngay | Vết bẩn vẫn còn đó và mất sau 1.5 giây như thường |
| Bắn phao vào xe ngay trước mũi | Không thấy phao bay: nó bắt luôn. Nghe `toss` rồi `mineCatch` |
| Ném bẫy vào xe hay tường ngay trước mũi | Viên đạn tắt ngay ở đó, và bẫy bung ra ở đó: dưới xe kia, hoặc sát chân tường |
| Ném bẫy lên trời | Viên đạn tắt ở cuối tầm, bẫy bung ra trên mặt đất bên dưới chỗ đó |
| Ném bẫy vào khiên chặn đạn | Viên đạn vỡ trên khiên. Không có bẫy, không có tiếng mở bẫy |
| Xe đang bay thì ném bẫy | Viên đạn bay xuống theo tâm ngắm. Bẫy nằm trên mặt đất ở chỗ nó chạm, không treo giữa trời |
| Bẫy mở ở mép cầu | Hết mặt cầu thì hết bẫy. Món nào sẽ rơi ra ngoài mép thì đứng lùi vào trong |
| Bẫy mở trên dốc | Mặt đất của bẫy lượn theo dốc, mỗi món đứng trên đất ngay dưới nó, vòng ở mép nghiêng theo dốc |
| Bồn cầu khổng lồ vỡ trên dốc | Lốc nước vẫn đứng thẳng và chân không hở. Nước tóe quanh chân thì nghiêng theo dốc |
| Bồn cầu khổng lồ vỡ ngay trên xe mình | Lốc nước đứng quanh xe 1.25 giây, che chừng bằng cột nước cũ. Vẫn thấy tên và máu của xe địch |
| Mười xe cùng để vệt lửa hay vệt băng | Không quá 200 ngọn lửa và tinh thể: thưa ra đều, dải trên đất vẫn liền |
| Phun khi mũi xe sát tường | Luồng ngắn nhất là 0.8 m, vẫn chỉ đúng hướng ngắm |
| Phun xuống đất hay xuống dốc | Luồng chạy là là trên mặt đất cho tới hết tầm |
| Máy Giặt phun ra sau lưng | Không thể phun xuyên qua xe mình từ lồng giặt: phun từ súng trên nóc |
| Bị hạ giữa lúc đang phun, đang nén, đang bật khiên | Hình và tiếng tắt cùng lúc với xe |
| Bị đóng băng hay khóa bánh giữa lúc phun | Luật quyết định skill có dừng không (`skills.md` mục 3.2); hình và tiếng theo đúng luật |
| Khiên hấp thụ vỡ vì luồng phun hay dao trong bẫy | Khiên kêu tiếng vỡ của chính nó, kể cả khi vừa kêu tiếng chặn trong cùng nhịp đó |
| Đạn trúng khiên từ phía không được che | Trúng thẳng vào xe: hình và tiếng của viên đạn, không phải của khiên |
| Khiên Xoáy Nước (Nộ) và Khiên Hơi Nước làm đạn trượt đi | Viên đạn đi tiếp từ đúng chỗ chạm khiên, không nhảy |
| Người lái ngồi trong khiên có Nộ | Mọi thứ quanh xe thấp hơn mắt camera hoặc nhìn xuyên được |
| Bị trói khi đang tăng tốc | Xe đứng lại, ống xả vẫn phụt cho hết giờ |
| Sáu viên Nộ Chùm trúng cùng một xe | Sáu tiếng `splat` trong một nhịp chỉ giữ một. Xe mang 5 vết, vết cũ nhất mất |
| Xe bị hạ khi còn vết bẩn | Xe biến mất cùng vết bẩn. Trở lại là xe sạch |
| Đạn trúng cạnh tường, không rõ mặt nào | Vết bẩn quay ngược hướng viên đạn bay tới |
| Đạn bị phản lại | Vẫn là đạn của xe đã bắn ra nó, nhưng để lại vòng màu của người phản |
| Quá nhiều hạt (10 xe, nhiều món đồ vỡ cùng lúc) | Hạt cũ nhất mất trước. Không bao giờ quá 700 |
| 10 xe bắn cùng một nhịp | Cùng một âm trong 0.03 giây chỉ giữ lần to nhất; bộ nén giữ đỉnh dưới 1.0 |
| Người chơi bị hạ | Tai ở lại chỗ xác xe. Máy nổ của mình tắt |
| Rơi khỏi sân khi đang bật khiên, phun hay có hào quang | Khiên, luồng phun và hào quang tắt lúc bị hạ. Chỉ thân xe rơi tiếp |
| Vào trận bằng tay cầm, chưa bấm chuột hay phím | Trình duyệt có thể chưa cho phát tiếng. Phím hay nút chuột đầu tiên sau đó sẽ bật |
| Tab bị ẩn hoặc mở menu | Trận dừng, âm dừng. Trận online: tab ẩn thì im, mở menu thì vẫn nghe |
| Một file âm bị thiếu hoặc hỏng | Game chạy bình thường, thiếu đúng âm đó, console ghi tên file |
| Test tự động (`?manual=1`) | Không tạo đầu ra âm thanh nào; vẫn ghi lại âm nào được gọi để test đọc |

## 7. Mạng (Networking)

Hiệu ứng và âm thanh **không gửi qua mạng**: mỗi máy tự dựng lại từ sự kiện và trạng thái mà server gửi.

- Sự kiện của viên đạn (`hit`, `spark`, `spent`, `stopped`) kèm loại xe đã bắn (`model`), để máy nào cũng vẽ đúng viên trứng hay con dao.
  Viên đạn trong trạng thái cũng mang `model`.
- Bẫy trong trạng thái mang loại xe và cờ "có Nộ". Từ đó máy nào cũng biết mặt đất, món đồ trên bẫy, tầm, tuổi thọ và lúc nó nổ.
- Vệt trên đường thì máy nào cũng tự rải theo chiếc xe đang chạy. Số của mỗi đoạn tính từ xe và nhịp nên khớp với server mà không cần báo.
- Bẫy và vệt chỉ biết được sau khi vào phòng thì vẽ đúng tuổi của nó: đã loang hết, không loang lại từ đầu.
- Luồng phun không gửi hình: ai đang phun, ngắm hướng nào và đã nén tới đâu là đủ để máy nào cũng tự vẽ.
- Luật ở mục 3.8 do máy khách tự giữ. Khi chơi mạng, máy khách mới tới còn không được gửi mìn nằm ở xa (`skills.md` mục 7), nên không
  thể vẽ hay phát gì về nó dù muốn.
- Mỗi chuyện chỉ vẽ và phát một lần, ngay khi máy khách tự tính ra hoặc khi server báo, tùy cái nào tới trước (`network.md` mục 3.5). Viên
  đạn nổ trên xe và tiếng trúng có ngay; số máu và dấu trúng ở tâm ngắm chờ server.
- Số ngẫu nhiên của hạt và độ lệch cao độ là của riêng phần hiển thị, không dùng chung bộ sinh số với mô phỏng.

## 8. Phụ thuộc (Dependencies)

- `Mockup-References/Cars/Define-Skills-9-Cars.docx`: tài liệu của bạn, nguồn của mọi hình ở mục 3.11–3.14.
- `design/systems/skills.md`: mười kit, luật của bẫy, khiên, luồng phun; mìn chỉ thấy trong 25 m. Đã có.
- `design/systems/items.md`: hai cấp nộ và ba vật phẩm kia. Đã có.
- `design/systems/car-models.md`: đầu nòng, vòi rồng, ống xả, nắp, lồng giặt, dao và tài xế của mô hình. Đã có cho cả mười xe.
- ElevenLabs (tài khoản của bạn, khóa `ELEVENLABS_API_KEY`) cho `npm run sfx`. Game lúc chạy không cần mạng: file âm nằm trong repo.
- `design/systems/arenas.md`: sân hở, và lúc nào thì một chiếc xe rơi khỏi nó. Đã có.
- Web Audio và WebGL 2 của trình duyệt.

## 9. Tiêu chí nghiệm thu (Acceptance criteria)

### Vitest

- **E1. Viên poo.** Đạn của Bồn Cầu vẽ bằng hình poo, màu của chính nó, có vòng màu người chơi nằm phía sau và quay mặt theo
  đường bay. Bị gương phản lại vẫn là viên poo. Mô phỏng báo rõ mỗi viên kết thúc ở đâu (xe, vật cứng, hết tầm) và do loại xe nào bắn.
- **E2. Vết bẩn trên xe.** Mỗi viên trúng để lại một vết ở phía viên đạn bay tới. Vết đi theo xe kể cả khi xe bị dời, quay hay lộn vòng,
  mất sau 1.5 giây. Tối đa 5 vết. Xe trở lại sau khi bị hạ thì sạch.
- **E3. Vết bẩn trên sân.** Bắn xuống đất: vết nằm phẳng đúng chỗ trúng. Bắn vào tường: vết dựng đứng, quay về phía người bắn,
  còn sau 3 giây và mất sau 3.3 giây. Hết tầm: không có vết lơ lửng, chỉ có vết nhỏ trên đất phía xa hơn.
- **E4. Giới hạn.** Không bao giờ quá 700 hạt và 56 vết. Giọt rơi để lại vết đúng chỗ chạm đất rồi nằm yên.
- **E5. Phao Thông Cống.** Bay miệng đi trước, lớn dần trên đường. Vòng dưới đất nằm đúng chỗ nó sẽ rơi, ai cũng thấy; bị gương bật đi thì
  vòng dời theo. Vòng màu chủ nằm lại phía sau, không vòng nào nằm trên chiếc xe vừa bắn. Chạm đất thì miệng phao bẹp xuống. Vòng gạch đứt
  co dần rồi nằm đúng tầm nổ. Báo kích hoạt đúng một lần. Mìn của người khác ở xa thì mất nửa giây sau khi chạm đất và không báo. Hết
  trói thì cái phao bay đi, mang màu của chủ mìn.
- **E6. Đậy Nắp.** Bong bóng phồng lên trong 0.2 giây, nhấp nháy trong 24 nhịp cuối, vỡ thì để lại một vòng. Khiên vàng có 4 gương
  bay cùng một bán kính. Đạn của chính xe đó bay xuyên ra, và bong bóng không sáng lên vì chúng.
- **E7. Xả Nước.** Bắt đầu thì có xoáy nước, nước tóe và một luồng nước ở mỗi bên đuôi, ai cũng thấy. Xe không ẩn gì: tên, vết
  bẩn, khiên và mìn vẫn như thường, súng vẫn bắn. Lúc chạy, nước nằm thấp và ở sau xe, không che tâm ngắm. Hết đúng lúc skill hết, để
  lại một cụm bọt. Có Siêu Tốc thì luồng nước to hơn và có vòng xanh lá.
- **E8. Hình khối.** Mọi mesh đủ đỉnh, pháp tuyến dài 1, đúng kích cỡ ghi trong code, quay mặt ra ngoài. Đồ ăn và đồ bếp dài chừng 1 m, tâm ở
  0. Thứ có đầu đuôi thì đầu đi trước: đầu cá, mũi dao. Luồng phun vừa khít hình nón, không thò ra ngoài. Tia điện không bao giờ nhìn thành
  một sợi chỉ. Viền được đánh dấu cho shader toon; hình đặc dùng shader toon. Số tam giác trong mức ở mục 4.1. Mười xe cùng loại, với từng
  loại, bốn xe mang mọi vật phẩm: không hình nào thiếu bản sao, không bản sao nào bị lộn trong ra ngoài. Mười xe khác nhau: hiệu ứng không
  quá nửa ngân sách tam giác.
- **E14. Vòng trên dốc.** Ở mọi chỗ trống của cả hai sân, vành của vòng 1–2 m không chìm quá 10 cm, vòng 3.5 m không quá 20 cm. Đất
  phẳng, trên cầu và dưới cầu thì nằm ngang. Càng cao càng bớt nghiêng, từ 1.2 m thì nằm ngang hẳn. Nước tóe nằm theo dốc như vòng; lốc
  nước đứng thẳng, và chân nó không hở ở phía thấp.
- **E15. Vết và mảnh vỡ.** Vết bẩn nằm dọc theo dốc. Rơi từ trên cầu thì nằm trên cầu, rơi từ dưới gầm thì nằm dưới đất.
- **E16. Bóng xe.** Cách mặt đất đúng 6 cm ở mọi góc, tại 1 500 chỗ trên mỗi sân. Lên dốc cùng xe, dừng ở mép cầu, không leo lên hộp
  hay hông dốc.
- **E17. Hai cấp nộ của Bồn Cầu.** Nộ Khổng Lồ có một món trên nóc, Nộ Chùm có đúng số viên sắp bắn. Vật phẩm nào cũng thắp hào quang quanh
  xe cho đúng ô skill của nó, ai cũng thấy: tia sáng đỏ cho Nộ Cấp 1 và cam cho Nộ Cấp 2, tia sáng tím cho trap, gió vàng cho phòng thủ, gió
  xanh lá cho di chuyển. Một phát Nộ Chùm là một tiếng nổ ở mỗi nòng, sáu viên đang bay, và nóc xe trống rồi đầy lại từng viên. Xe có hai
  nòng thì viên nào ra từ nòng ở phía nó bay tới; xe một nòng thì cả sáu ra từ đó.
- **E18. Hào quang.** Mỗi ô skill có nộ một cái, vòng này nằm trong vòng kia, đều ở ngoài thân xe; một cái hết thì những cái khác không nhúc
  nhích. Người lái nhìn qua được phía trên nó. Nhặt thì bùng lên, chưa tới một giây sau thì như thường. Chạy thì ngả ra sau. 2 giây cuối thì
  yếu và chập chờn, còn của ô khác thì không; hết cường hóa thì tắt.
- **E19. Đạn thường của chín xe.** Mỗi xe bắn đồ của riêng nó, không xe nào giống xe nào, lần lượt ra từ các nòng. Vòng màu chủ nằm sau viên
  đạn, không bao giờ ở gần nó. Trúng xe thì chớp và văng mẩu; trúng xe đang bất tử thì vỡ trong ánh sáng xanh. Đạn ướt, mềm hay lạnh để
  lại vết đúng màu; dao, sóng, bánh mì và cơm thì không.
- **E20. Loạt đạn của Nộ Cấp 2.** Xe nào cũng có hào quang cho đúng những ô skill đang có nộ. Đạn xòe trên nóc đúng số viên sắp bắn, trống
  sau mỗi loạt.
- **E21. Luồng phun.** Sáu luồng, không luồng nào giống luồng nào. Bắt đầu ở đầu súng (Lavabo: ở mũi xe), dài và rộng đúng tầm tác dụng, theo
  đúng chỗ người phun đang ngắm ở khung hình này, dừng ở tường. Nửa giây sau khi hết thì không còn gì. Xe bị hạ thì luồng hết theo.
- **E22. Viên đạn mang bẫy.** Mỗi xe một hình riêng, bay theo tâm ngắm từ nòng của nó; bản có Nộ cũng là hình đó. Lúc nó bay thì chưa có gì
  trên đất, nó tắt ở đâu thì bẫy bung ra ở đó. Khiên chặn đạn thì nó vỡ và không có bẫy. Nắp đậy của Bồn Cầu không chặn đạn: bẫy mở dưới nó.
- **E23. Bẫy trên đất.** Mở ở nơi viên đạn chạm, rộng đúng tầm tác dụng, ai cũng thấy, vòng màu chủ ở mép. Mỗi xe một mặt đất. Bẫy có Nộ thì
  nhiều món hơn. Trên dốc mọi món đứng trên đất; ở mép cầu không gì treo giữa trời. Hết giờ thì khô đi, không để lại gì. Dao của Thớt chỉ ló
  mũi, bật lên khi có xe vào rồi hạ xuống.
- **E24. Bẫy nổ.** Bẫy Mặt Nhiệt và Bẫy Lốc Xoáy có Nộ chập chờn giây cuối rồi nổ, vòng ra tới đúng tầm nổ.
- **E25. Vệt băng, vệt lửa.** Không có khe, đoạn mới nhất luôn chạm tới xe. Mười vệt cùng lúc vẫn đủ hình để vẽ.
- **E26. Khiên.** Không xe nào giống xe nào; có Nộ thì to hơn hoặc nhiều hơn. Khiên chắn phía trước đứng ở phía trước, khiên khác thì quanh
  xe. Bật lên ngay, thấp hơn mắt người lái, sáng ở chỗ trúng, chỉ nhấp nháy ở đoạn cuối, hết thì mất.
- **E27. Khiên có Nộ.** Vòng dưới đất nằm đúng tầm khiên. Vòm của Lò Vi Sóng đổi từ vàng sang đỏ theo lượng đã hút, quả cầu trên nóc to dần.
- **E28. Tăng tốc.** Không xe nào giống xe nào. Phụt ra sau từ cả hai ống xả. Người lái thấy đường suốt lúc đó. Có Nộ thì thêm một vòng màu
  vật phẩm chạy ra.
- **E29. Di chuyển có Nộ.** Lò xo của Chảo kéo dài lúc bật, có vòng ở chỗ sắp đáp. Hai lát bánh phóng ra ở mỗi cú bật của Lò Nướng Bánh. Ba xe
  húc: quả cầu to bằng xe, con dao mũi đi trước, lốc quanh xe.
- **E30. Hiệu ứng xấu trên xe.** Cùng một hiệu ứng, xe nào gây ra thì trông khác xe đó. Nằm trên đúng xe bị dính, và mất khi hết. Xe đau liên
  tục không nháy liên tục.
- **E31. Món đồ khổng lồ.** Nằm chờ trên nóc, lớn dần khi bay, mỗi món vỡ một kiểu, rộng đúng tầm gây sát thương.
- **E32. Chữ trên HUD.** Mọi hiệu ứng đều có tên, nói rõ xấu hay tốt, còn bao lâu. Giáp ghi còn đỡ được bao nhiêu. Mỗi skill một hình,
  không hai skill nào của một xe giống nhau. Bị bẫy của Lavabo thì có chữ ROOTED! trên xe.
- **E33. Bản mô tả của mọi hình.** Mỗi skill của mười xe, thường và có Nộ, chạy qua một kịch bản cố định; mọi hình được vẽ (loại nào, bao
  nhiêu, to cỡ nào, ở đâu, màu gì) ghi ra `tests/unit/looks/<xe>.txt`. Sửa gì làm hình đổi thì test đỏ và chỉ ra chỗ đổi.
- **E34. Hào quang làm bằng gì.** Ảnh nhiễu không có đường ghép, dùng hết dải sáng tối, và lần nào cũng như nhau. Thứ gì đi quanh xe thì
  khớp lại ở chỗ bắt đầu. Mỗi kiểu có tấm trên đất, vách, và đủ số dải, số đốm. Mỗi ô skill đúng kiểu của nó, và shader có đúng bốn sắc của
  nó. Đủ bản sao cho mọi ô skill của mười xe. Chạy theo đồng hồ của trận. Luôn được vẽ từ trong ra ngoài.
- **E35. Lốc nước và nước tóe làm bằng gì.** Đúng cỡ ghi trong code. Lốc nước thắt eo, chân rộng gần gấp đôi eo, miệng gần gấp bốn, vòng trên
  đỉnh rời khỏi phễu. Nước tóe xòe ra như hoa, sóng chỉ chạy ra ngoài. Cả hai mọc lên từ mặt đất và không bao giờ chìm xuống dưới. Cuối
  cùng thì nước đổ xuống, còn lốc đứt ở eo và nửa trên bay lên. Thứ gì đi quanh thì khớp lại ở chỗ bắt đầu; mặt ngoài quay ra ngoài. Một
  con số đủ cho biết bản sao đã sống được mấy phần, là cái thứ mấy, và có đứng yên không: nước ở chân Khiên Nước và cột nước của Lavabo thì
  đứng ở lúc cao nhất, còn lại thì sống đúng một đời. Vẽ sau vũng nước và trước mọi thứ trong suốt khác, che được thứ ở sau lưng, chạy theo
  đồng hồ của trận.
- **A1. File âm.** Mỗi âm có đủ file, không file nào thừa, và khớp với `tools/sfx.json`. Âm chạy vòng được gen để chạy vòng.
- **A2. Bồn Cầu: đúng âm, đúng lúc, đúng chỗ.** Từng dòng của các bảng ở mục 3.2–3.5.
- **A3. Mìn của người khác.** Đúng bảng ở mục 3.8. Bẫy trên đất của chín xe kia thì ai cũng nghe, kể cả ở xa.
- **A4. Khoảng cách và hướng.** To hết cỡ trong 9 m, giảm đều không có bậc, hết ở cuối tầm. Trái phải theo camera. Mọi file về cùng một
  mức: âm phát một lần theo đỉnh, âm chạy vòng theo trung bình.
- **A5. Thứ kêu liên tục.** Xe mình và 4 xe gần nhất, đếm riêng từng loại. 4 bẫy gần nhất, một chỗ cháy gần nhất. Cao độ máy nổ tăng theo tốc
  độ. Xe bị hạ thì im.
- **A6** (phần không cần trình duyệt). Không có Web Audio thì không phát gì, không lỗi, vẫn ghi lại âm nào được gọi.
- **A11. Giọng của từng xe.** Cả mười xe có máy nổ, tiếng bắn, tiếng trúng, tiếng vỡ và tiếng bị hạ riêng. Mọi việc skill làm đều có tiếng.
- **A12. Súng.** Cả loạt rời nòng cùng lúc là một tiếng; mỗi viên trúng xe là một tiếng.
- **A13. Luồng phun.** Mở đầu, gầm suốt lúc phun, gõ lên xe nhiều nhất 5 lần mỗi giây. Thả nút thì tắt. Áp suất đã nén thì vẫn bung ra.
- **A14. Bẫy.** Tiếng ném ở xe. Tiếng mở bẫy ở nơi nó mở: dưới xe bị trúng, trên đất, hay dưới chỗ viên đạn hết tầm. Khiên chặn viên đạn
  thì chỉ nghe tiếng khiên. Vào bẫy, bị giữ, được nhả: mỗi việc một tiếng của chính
  bẫy đó. Chủ bẫy lái qua thì không kêu.
- **A15. Khiên.** Bật, kêu suốt lúc còn, tắt. Mỗi thứ bị chặn kêu tiếng của khiên chứ không phải của viên đạn. Giáp vỡ thì nghe thấy vỡ, kể cả
  khi luồng phun làm vỡ.
- **A16. Di chuyển.** Mở đầu, suốt lúc chạy, kết thúc. Chảo bật liên tục thì mỗi lần bật và mỗi lần đáp một tiếng. Húc ai thì cả hai người
  nghe to hết cỡ.
- **A17. Món đồ khổng lồ và lúc bị hạ.** Mỗi xe một tiếng riêng cho từng việc.
- **A18. Bản mô tả của mọi tiếng.** Như E33, cho âm thanh: `tests/unit/sounds/<xe>.txt`.

### Playwright (game thật trong trình duyệt)

- **E17. Màu hào quang trên màn hình.** Gọi từng vật phẩm rồi so với ảnh lúc chưa có: hơn 95% số điểm thay đổi ở hai bên xe là đỏ, vàng, cam
  hay xanh lá, đúng theo vật phẩm. Hơn nửa lưng xe vẫn để lộ ra. Hết nộ thì ảnh trở lại như cũ.
- **E18. Quanh tâm ngắm.** Cúi nhìn xuống hết cỡ, cả bốn hào quang cùng cháy: chúng có trong ảnh, mà quanh tâm ngắm không điểm nào đổi.
- **E35. Lốc nước trên màn hình.** Bắn bồn cầu khổng lồ xuống đất: nước tóe quanh chân rộng hơn 4.5 m, giữa lốc rộng 1 tới 3 m, trên đỉnh
  rộng hơn 5 m, và hai bên đỉnh còn cái vòng bay rời khỏi phễu. Sau đó ảnh trở lại như cũ.
- **E9. Nhìn thấy thật.** Viên poo trên màn hình màu nâu, và không nâu ở chỗ cách nó 1.4 m. Xe địch sạch trước khi trúng, có màu
  nâu trên lưng sau khi trúng, sạch lại sau 2 giây. Một dải ngang qua cái phao (hình tròn) chỉ có 2–3 màu phẳng, không phải dải
  chuyển màu. Ô skill tấn công hiện hình poo, có Nộ Khổng Lồ thì đổi sang ngọn lửa, có Nộ Chùm thì thành sáu chấm.
- **E10. Không biên dịch muộn.** Dùng cả 4 skill, thường và có Nộ, bắn xuống đất, bẫy bắt xe, cả năm vật phẩm, hạ một xe: không shader nào
  được dựng sau khi trận bắt đầu, và mọi âm của trận đều được gọi. Làm với cả mười xe.
- **E11. Ngân sách.** 10 xe đánh nhau có vật phẩm: không quá 150 draw call, 300 nghìn tam giác, 700 hạt.
- **A6. File âm.** Trình duyệt đọc được cả 100 file, không thiếu file nào.
- **A7. Bật và dừng.** Chưa bấm thì chưa có âm. Bấm chơi thì chạy. Mở menu thì dừng ngay, kể cả khi chưa kịp vẽ
  khung hình nào. Bấm chơi tiếp thì chạy lại.
- **A8. Âm lượng.** Kéo thanh trong menu thì đổi ngay, tải lại trang vẫn giữ.

### Trên máy thật và với người thật

- **E12. Hiệu năng.** Trận 10 xe trên máy dev vẫn trong ngân sách của brief.
- **A9. Mức âm.** Có tín hiệu thật ở đầu ra khi chơi, không vỡ tiếng.
- **E13, A10. Mắt và tai của bạn.** Mười kit trông đúng ý. 100 âm nghe đúng việc của chúng (`tools/soundboard.html`).

### Kết quả (2026-12-29)

| Tiêu chí | Kết quả |
| --- | --- |
| E1–E8, E14–E35, A1–A6, A11–A18 | Đạt trong Vitest (cả bộ 1 382 test) |
| E9–E11, E17, E18, E35, A6–A8 | Đạt trong Playwright (cả bộ 86 test) |
| Test có bắt được lỗi không, bản 5.1 | Cố tình làm hỏng 808 chỗ của luật, hình, tiếng, mạng và HUD, từng chỗ một, trong bản sao của dự án: 804 chỗ bị bắt, 4 chỗ còn lại không đổi điều gì người chơi thấy hay nghe được. Trong đó có 19 chỗ về hình và tiếng của bẫy ném. Chi tiết: `skills.md` mục 9. Khi viết test cho những chỗ lúc đầu bị bỏ sót thì lộ một lỗi thật: giáp bị luồng phun phá vỡ kêu tiếng "ting" của Bồn Cầu. Đã sửa |
| Test có bắt được lỗi không, bản 5.3 và 5.4 | Cố tình làm hỏng 38 chỗ của hào quang, 35 chỗ thử bằng Vitest và 3 chỗ của shader thử bằng Playwright: chỗ nào cũng bị bắt. Bản 5.4 thêm 2 chỗ (vẽ gió sau tia sáng; tô màu theo ô skill thay vì theo vật phẩm): cả hai bị bắt |
| Test có bắt được lỗi không, bản 5.5 | Cố tình làm hỏng 54 chỗ của lốc nước và nước tóe, 49 chỗ thử bằng Vitest và 5 chỗ của shader thử bằng Playwright. Lúc đầu 9 chỗ lọt: số bản sao tối đa của cả hai; nước tóe không xòe ra, không già đi, cái nào cũng giống hệt nhau; ba chỗ của nước ở chân khiên và cột nước Lavabo; lốc mất cái vòng trên đỉnh. Đã viết thêm test, giờ chỗ nào cũng bị bắt |
| Lốc nước có giống video không | Đặt cạnh nhau: dáng phễu (đo ở 13 độ cao), độ dốc của hai dải trắng, vòng trên đỉnh, gai ở mép và các sắc xanh đều rất gần. Khác: của game có viền tối, và có nước tóe quanh chân |
| Màu cam và xanh lá có giống video không | Đo sắc độ (0 là đỏ, 60 là vàng, 120 là xanh lá) của các điểm tối, vừa và sáng. Cam (lửa của bản 5.3): video 21, 24, 31; trong game 25, 25, 36. Xanh lá: video 129, 133, 141; trong game 135, 137, 140 |
| E12 | Bảng ở mục 4.3: mọi khung hình dưới 17 ms, kể cả khi giả lập CPU chậm 4 lần. Không shader nào biên dịch muộn. **Chưa kiểm** trên card tích hợp |
| A9 | Đo ở đầu ra: bảng ở mục 4.4. Mở menu thì đồng hồ âm thanh dừng |
| E13, A10 | **Chờ bạn xem và nghe.** Mình không nghe được âm thanh: chỉ đo được độ dài, độ to và lúc nào có tiếng. Âm nào nghe không đúng thì gen lại riêng âm đó bằng `npm run sfx -- <tên>` |

Chưa kiểm: trình duyệt khác ngoài Chromium, card tích hợp, loa và tai thật.

## 10. Để sau

- **Âm chung của mọi xe:** va chạm, drift, tiếp đất, nhặt vật phẩm, giao diện, nhạc, giọng phát thanh viên. Mốc 5, hỏi trước khi
  gen.
- **Âm riêng cho phần đang dùng lại file cũ:** tiếng bắn trap, máy của Thớt lúc lao đi, lốc của Máy Xay… Hiện là file cũ ở cao độ khác. Gen
  thêm nếu bạn nghe thử thấy chưa ổn, chừng 40 credit mỗi giây âm thanh.
- **Hình và tiếng mới cho Bồn Cầu,** nếu bạn muốn nó theo cùng kiểu với chín xe kia (bẫy mở tại xe, Nộ Cấp 2 mạnh hơn).
- **Nước phụt ở ống xả (Bồn Cầu, Lavabo, Máy Giặt) và cột nước nâng Lavabo** vẫn là khối cũ, cùng kiểu với cột nước đã bỏ. Đổi sang kiểu
  lốc nước nếu bạn thấy chúng lệch với phần mới.
- **Toon ramp và rim light cho thân xe:** mốc 5.
- **Đưa các hằng số ở mục 5 vào bảng chỉnh số** khi có người chơi thử thấy cần chỉnh.
- **Hiệu ứng toàn màn hình** (khung hình va chạm khi trúng đòn nộ, vệt tốc độ lúc lao đi): cân nhắc sau buổi chơi thử.

## 11. Làm hiệu ứng và âm thanh cho một xe mới: các bước

1. **Hình: một file.** Thêm `src/render/kits/<xe>.ts` theo khuôn `KitLook` trong `kits/kit.ts`: viên đạn, luồng phun (nếu Nộ Cấp 2 là luồng),
   viên đạn mang bẫy, bẫy, hai khiên, hai skill di chuyển, các vụ nổ. Dùng lại mảnh có sẵn trong `shotKit.ts`, `coneKit.ts`, `trapKit.ts`,
   `skillKit.ts`. Chất lỏng tung lên thì gọi `fx.splash` với màu của nó (mục 3.15). Đăng ký ở `kits/index.ts`.
2. **Mặt đất của bẫy:** thêm một kiểu trong shader của `puddles.ts`.
3. **Thứ bám trên xe bị dính:** thêm vào `CLOGGED`, `HELD` hay `SPLASHES` trong `harmLooks.ts`. Tên hiện trên HUD của hiệu ứng mới:
   `src/ui/effectText.ts`. Icon của skill: `src/ui/icons.ts`.
4. **Món đồ khổng lồ:** hình ở `things.ts`, cách bay và cách vỡ ở `smashes.ts`.
5. **Hình khối mới:** dựng trong `foodShapes.ts` hay `wareShapes.ts`, đăng ký trong `shapes.ts` với số bản sao đủ cho mười xe cùng loại.
6. **Giọng của xe:** các âm vào `SOUNDS` và một mục vào `VOICES` trong `src/audio/sounds.ts`; âm của skill là một mục trong
   `src/audio/skillSounds.ts`. Cả hình và tiếng theo luật ở mục 3.8.
7. **Gen âm.** Thêm câu mô tả và độ dài vào `tools/sfx.json`, chạy `npm run sfx`. Tốn credit: hỏi trước nếu là cả loạt xe. Trước đó xem trong
   `unused` đã có âm nào hợp chưa.
8. **Test.** Chạy `npm test`: A1 báo thiếu file hay thừa file, E8 báo nếu mười xe loại đó cần nhiều bản sao hơn số đã đăng ký, E19–E31 báo nếu
   giống xe khác hay che mắt người lái. Rồi ghi bản mô tả mới: `npx vitest run tests/unit/lookTable.test.ts tests/unit/soundTable.test.ts -u`,
   và đọc lại hai file vừa ghi. Thêm xe vào danh sách của E10 trong `tests/e2e/effects.spec.ts`.
