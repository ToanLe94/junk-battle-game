# Junk Battle — Game Brief

Trạng thái: **đã chốt** (v0.2, 2026-12-26). v0.2 sửa theo `design/reviews/game-brief-2026-12-26.md`, người
dùng đã duyệt; file đó cũng liệt kê những số mới thêm vào chỗ còn trống. v0.3 (2026-12-27) đổi luật skill chung và kit Bồn Cầu
theo yêu cầu 1.3 của bạn (nguyên văn ngay bên dưới), chờ bạn chơi thử. v0.4 (2026-12-27) thay xe Bồn Rửa bằng xe Thớt theo yêu cầu
của bạn. v0.5 (2026-12-28) làm trọn Lavabo, Chảo và Tủ Lạnh: mô hình, skill, hiệu ứng, âm thanh. v0.6 (2026-12-28): bạn đã duyệt xe Thớt;
súng của Bồn Cầu tên là Súng Ray; sáu xe cuối cũng làm trọn, nên cả mười xe đều chơi được đủ bộ. v0.7 (2026-12-28): **chín xe có bộ skill mới
theo tài liệu của bạn** (`Mockup-References/Cars/Define-Skills-9-Cars.docx`), Bồn Cầu giữ nguyên. Từ bản này brief chỉ tả skill bằng lời, còn
số nằm ở `design/systems/skills.md` và `data/skills.json`. v0.8 (2026-12-28): theo yêu cầu tiếp theo của bạn, **bẫy của chín xe không mở tại
chỗ nữa mà mở ở nơi viên đạn của nó chạm**, và Nộ Chùm của Bồn Cầu mạnh lên. v0.9 (2026-12-29): arena thứ hai, **Sao Mộc**, theo yêu cầu
của bạn. v0.10 (2026-12-29): theo yêu cầu của bạn, thêm **bẫy rơi**: bom hẹn giờ và ba món trói xe. v0.11 (2026-12-29): theo yêu cầu của bạn,
**vật phẩm cho skill rơi dày hơn**, và ba món mới: Hồi Chiêu Liên Tục, Sét Đánh, Trói Chân Tất Cả. v0.12 (2026-12-30): theo yêu cầu của
bạn, **giáp bánh mì có Nộ của Lò Nướng Bánh nổ khi bị chạm**, và **lò xo của Chảo** nằm dưới đuôi xe, bấm một lần nhảy một cú, cao 8 m. v0.13
(2026-12-30): theo yêu cầu của bạn, **lốc nước có Nộ của Máy Giặt** hút xe ở gần vào rồi hất văng ra xa. v0.14 (2026-12-30): arena thứ ba,
**Đảo Dung Nham**, theo yêu cầu của bạn: rơi xuống dung nham thì mất máu dần. v0.15 (2026-12-31): arena thứ tư, **Vệ tinh Băng**, theo yêu cầu của
bạn. v0.16 (2027-01-01): theo yêu cầu của bạn, sân đó có **băng trơn** và **tinh thể phá được**.
Mọi con số là số khởi điểm, sẽ chỉnh khi chơi thử, và chuyển dần vào `data/*.json` khi code tới.
Lái xe, va chạm và camera có tài liệu riêng: `design/systems/car-handling.md`.
Viết tắt: HP = máu, ST = sát thương, CD = hồi chiêu.

## Lời của bạn (nguyên văn)

> Tôi muốn lên ý tưởng cho game battle car trong môi trường arena các người chơi sẽ điều khiển xe car của mình và dùng các skill mặc định để tấn công đối phương , trong map sẽ rơi các item vũ khí để người chơi lụm và dùng vũ khí để tấn công đối phương.
>
> *) xe có tầm 10 loại car với các đặc điểm khác nhau về skill. Mỗi car sẽ có 4 skill mặc định:
> - Tấn công (dùng vũ khí tầm gần, dùng vũ khí tầm xa như súng...)
> - Đặt trap (đặt bom, đặt trap gây đóng băng, đặt trap gây giảm tốc độ, đặt trap gây rối loạn di chuyển đối phương - đảo ngược hướng di chuyển đối phương...)
> - Phòng thủ (có thể là khiên chống đạn, kháng hiệu ứng ...)
> - Skill về di chuyển (Có thể là chạy nhanh, lướt liên tục, tốc biến tới vị trí chọn...)
> -> mỗi skill sẽ có thời gian hồi chiêu
>
> *) Trong map sẽ có rơi thêm các item: tăng máu, vô hạn thời gian hồi chiêu - được xài chiêu liên tục trong 30s, được hồi sinh 1 lần khi chết, swap xe với đối phương (cả máu, skills, mana),  ...
>
> *) Game style sẽ là cartoon, anime shader
>
> *) Game sẽ được build trên web dùng babylon.js engine. Game multiplayer  1 room được chơi tối đa 10 người chơi
>
> *) Về model car thiết kế với style dùng các thiết bị vật dùng trong toilet, nhà bếp, hoặc các vật dụng trong nhà: Đã gen 10 model image cho car, tham khảo trước Mockup-References\Cars\Views
>
> *) về môi trường 3d arena: đã gen theo chủ đề môi trường 3d ngoài hành tinh Mockup-References\Arena_3dEnvironment

Câu trả lời thêm:
- **Luật trận:** Sinh tồn theo round.
- **Camera:** "Chase cam sau xe nhưng góc nhìn Thirdperson view nhưng góc nên rộng 1 chút, khi dùng skill tốc biến thì nhấn skill bằng phim thì xe sẽ bắt đầu tàn hình và dùng phím di chuyển để di chuyển nhanh tới điểm muốn chọn để tốc biến (thời gian tốc biến cho 10s) khi click lần nữa xác nhận sẽ hiện ra như bình thường"
- **Thiết bị:** Desktop trước.
- **Mana:** Chỉ hồi chiêu, bỏ mana.
- **Chốt:** "Ok chốt theo đề xuất".
- **Vật phẩm cường hóa (2026-12-27):** "Tôi muốn thêm vật phẩm rơi cho gameplay:  sẽ có một số vật phẩm cường hóa một trong các skill của player và có hiệu lực trong vòng 10s :
  -Tân công: cường hóa skill tấn công -> sẽ tăng kích thước của skill này ra to hơn và đổi hiệu ứng tấn công (vd: xe bồn cầu khi được nộ sẽ bắn ra bồn cầu với kích thước to khi trúng đối phương sẽ có hiệu ứng va chạm tương ứng, thực hiện cho các model xe còn lại)
  - Trap: cường hóa skill trap lên , có thể tăng kích thước trap to lên
  - Phòng thủ: cường hóa skill phòng thủ lên
  - Di chuyển: cường hóa skill di lên ( có thể là giảm hồi chiêu)"
- **Thiết kế lại skill (2026-12-27):** "1.3 Design lại skill chung và cho xe bồn cầu:
  - 1.3.1 Skill siêu tốc của bồn cầu đổi lại không tàng hình nữa nhưng sẽ chạy nhanh và có thể bắn và dùng skill khác bình thường
  - 1.3.2 Skill bật giáp có thể tấn công tương ứng
  - 1.3.3 Skill nộ có 2 loại:
  - 1.3.3.1 Nộ loại 1: có tăng kích thước và sát thường và đổi vfx của skill (ví dụ: xe bồn cầu sẽ bắn ra bồn cầu)
  - 1.3.3.2 Nộ loại 2: Bắn 1 lần ra nhiều đạn theo hình nón (6 đạn)
  - 1.3.3: Skill trap (Q) bây giờ có thể bắn ra, có thể đổi sang chuột phải để bắn trap"
- **Thay xe (2026-12-27):** "1. Please note: i removed Sink car 2. Redesign for Blender, Lavabo, Pan, Toaster and add more ChoppingBoard
  car." Rồi: "Yes remove sink out of the game data. brief and tests and put ChoppingBoard in"
- **Ba xe tiếp theo (2026-12-28):** "1. Generate Pan, Refrigerator, Lavabo in Tripo from the new views 2. Handle skills, sfx, vfx for
  above 3 cars"
- **Các xe còn lại (2026-12-28):** "1. Yes, keep Thớt and its kit, rename to Súng Ray 2. Generate remains of cars (Ricecooker,
  washingMachine, Blender, choppingBoard, microwave) in Tripo from the new views 2. Handle skills, sfx, vfx for all new cars". Lò Nướng Bánh
  đã có mô hình từ trước nhưng chưa có skill, nên được làm luôn trong đợt này.
- **Định nghĩa lại skill của chín xe (2026-12-28):** "Check document này để define lại skills cho 9 xe. Update vfx, sfx tương ứng". Tài liệu
  kèm theo là `Mockup-References/Cars/Define-Skills-9-Cars.docx`. Chỗ nào tài liệu để ngỏ thì đã chọn ra sao: bảng ở đầu
  `design/systems/skills.md`.
- **Bẫy ném đi, Nộ Chùm mạnh lên (2026-12-28):** "1. Tăng sức cho Nộ Chùm của Bồn Cầu 2. Sửa lại design skill cho skill trap cho tất cả các xe: Bỏ yêu cầu này "2. Bẫy được triển khai ngay tại vị trí hiện tại của xe khi kích hoạt skill." -> Khi skill trap được kích hoạt bằng cách bắn projectile -> khi va chạm mới kích hoạt bẫy chứ không kích hoạt tại chỗ . Sửa theo yêu cầu này cho tất cả các xe"
- **Bẫy rơi (2026-12-29):** "update item rơi: bổ sung thêm các item bẫy như là:
  - bơm: sau khi chạm đất bơm sẽ hẹn giờ khoảng 30 giây sẽ phát nổ, những player trong phạm vi bơm nổ sẽ bị trừ máu hoặc player di chuyển chạm vào bơm cũng sẽ kích hoạt bơm nổ
  - Các item trói: di chuyển va chạm phải item này sẽ bị trói tương ứng khoảng 3-5s. Item nãy sẽ tự biến mất sau 30 giây
  -> Có thể cho tôi thêm gợi ý item khác để game hấp dẫn và vui nhộn hơn…"
- **Vật phẩm dày hơn, ba món mới (2026-12-29):** "Update item:
  - Các item cho skills của người chơi nên rơi dày hơn (hiện tại rất lâu mới xuất hiện)
  - Thêm item hồi chiêu liên tục (0.5s cho tất cả các skills) trong vòng 10s
  - Thêm item set đánh: khi người chơi nào lụm được thì các player khác đều bị dính sét đánh (vfx sét đánh từ trên đánh xuống)
  - Thêm item trói chân tất cả: khi người chơi nào lụm được thì các player khác đều bị trói  chân (3-5s)"
- **Giáp bánh mì và lò xo (2026-12-30):** "Update skill:
  - Xe lò nướng bánh - Skill giáp (E): khi có nộ, Nhiều lát bánh mì nướng khổng lồ xuất hiện và xoay quanh xe, tạo thành lớp giáp bảo vệ. Khi
    đối thủ va chạm hoặc tấn công vào giáp, bánh mì sẽ bật ra và phát nổ -> Vụ nổ bắn ra vụn bánh mì nóng và bơ tan chảy -> Đối thủ trong phạm
    vi bị đẩy lùi và giảm tốc độ trong thời gian ngắn.
  - Xe chảo: - Skill chạy nhanh (Shift): Khi có nộ -> update lại hiệu ứng lò xo , nên hiện ở dưới đít xe. Update lại điều khiển cho lò xo, chỉ
    khi click shift mới nhả. Tăng độ cao khi nhảy lên cao hơn nữa"
- **Lốc của Máy Giặt (2026-12-30):** "Update Xe máy giặt:
  - Skill giáp (E): khi có nộ, những player ở gần sẽ bị hút vào và hắt văng ra xa (chỉ có hiệu ứng hút và đẩy không làm mất máu đối phương)"

## Tên tạm · Pitch

**Junk Battle.** Độ bồn cầu, tủ lạnh, nồi cơm thành xe chiến. 10 người lao vào đấu trường ngoài hành tinh,
chiếc xe cuối cùng còn lăn bánh là kẻ thắng.

**Bối cảnh:** Trái Đất đổ rác gia dụng lên các hành tinh. Dân nhặt rác độ xe từ đồ bỏ đi và đấu giải
sinh tồn trong các vòm năng lượng.

## Tóm tắt

| | |
| --- | --- |
| Thể loại | Car combat arena, sinh tồn theo round, đấu tự do (ai cũng là đối thủ) |
| Người chơi | 2–10 người mỗi phòng. Bot lấp chỗ trống, tên có chữ BOT |
| Nền tảng | Web, Babylon.js + TypeScript. Desktop trước: bàn phím + chuột, có gamepad |
| Camera | Chase cam third-person sau xe, góc rộng |
| Xe | 10 xe từ đồ toilet, nhà bếp, đồ gia dụng. Mỗi xe 4 skill: tấn công, trap, phòng thủ, di chuyển. Chỉ hồi chiêu, không mana |
| Item | Rơi từ quỹ đạo: 5 vật phẩm cường hóa skill (10 s), Hồi Chiêu Liên Tục (10 s), 2 vật phẩm cả sân (sét đánh, trói chân mọi xe khác), 4 bẫy rơi (bom, 3 món trói), vũ khí nhặt, hồi máu, giáp, Quá Tải (30 s), Bùa Hồi Sinh, Hoán Đổi |
| Hình ảnh | Cartoon, toon/anime shader, arena ngoài hành tinh |
| Độ dài | Round tối đa ~3 phút 15 giây, trận 3–5 round (thường ~8–15 phút, dài nhất ~17.5 phút) |

## Điểm khác biệt (Hooks)

- **Xe là đồ gia dụng có tính cách.** Bồn cầu gắn súng ray, máy giặt xoay lồng, nồi cơm bật khiên: nhìn bóng xe là biết nó làm gì.
- **Mỗi xe là một "tướng" 4 skill trên bánh xe.** Chọn xe là chọn lối chơi.
- **Rác rơi từ quỹ đạo, vòm năng lượng thu hẹp.** Cả phòng bị dồn vào tranh cùng một món.
- **Những pha lật kèo.** Hoán Đổi cướp nguyên chiếc xe của kẻ đang dẫn đầu; nhặt được ớt đỏ thì súng bắn ra cả một cái bồn cầu.

## Vòng lặp chơi

1. **Chọn xe**: một trong 10 xe, mỗi xe một bộ 4 skill.
2. **Lao vào đấu**: lái, ngắm bắn, bắn trap chặn đường, bật phòng thủ, né bằng skill di chuyển. Bốn skill dùng cùng lúc được.
3. **Tranh item**: pod rác rơi từ quỹ đạo; vòm thu hẹp dồn mọi người lại gần nhau.
4. **Sống sót cuối cùng**: thắng round, cộng điểm, vào round mới ngay.

## Luật trận, thắng và thua

- **Round sinh tồn.** Mọi xe xuất phát trên một vòng tròn, cách đều tâm arena. Hết máu là bị loại tới hết round. Xe cuối cùng còn sống thắng round.
- **Hòa round.** Các xe cuối cùng chết cùng một nhịp thì chia đều 4 điểm thắng round, và không ai được tính một round thắng.
- **Thắng trận.** Ai thắng 3 round trước thì thắng trận.
- **Giới hạn 5 round.** Sau 5 round mà chưa ai đủ 3 round thắng thì xếp hạng theo tổng điểm (tránh trận kéo tới 21 round khi 10 người mỗi người thắng một round). Bằng điểm thì xét số round thắng, rồi số lần hạ gục.
- **Điểm mỗi round.** +1 cho mỗi xe bị loại trước bạn, +2 mỗi lần hạ gục, +4 khi thắng round.
  Ví dụ phòng 10 người: thắng round và hạ 1 xe = 9 + 2 + 4 = 15; về nhì và hạ 2 xe = 8 + 4 = 12.
- **Ai được tính hạ gục.** Người gây sát thương cuối cùng trong vòng 5 giây trước đó, kể cả khi xe chết vì vòm, vì bẫy hay vì bị đẩy ra ngoài vòm. Không có ai thì không ai được điểm.
- **Người bị loại** chuyển sang camera theo dõi xe còn sống, bấm chuột để đổi xe theo dõi.
- **Giữa các round** nghỉ 10 giây (7 giây xem bảng, 3 giây đếm ngược), được đổi xe. Trong phòng từ 5 xe trở lên, hai người cuối bảng bắt đầu round với một vũ khí thường (không bao giờ là món hiếm).
- **Phòng.** Chơi nhanh, hoặc tạo phòng riêng và gửi mã. Người vào giữa trận xem trước, vào chơi từ round kế. Rớt mạng: xe đứng yên 10 giây rồi bị loại, round sau vào lại được.
- **Báo hiệu.** Đếm ngược 3 giây đầu round (xe bị khóa). Còn 2 xe: "ĐẤU TAY ĐÔI", nhạc dồn. Có người đã thắng 2 round: "MATCH POINT".

### Dòng thời gian một round

Sát thương ngoài vòm tính theo **phần trăm máu tối đa**, để xe nặng và xe nhẹ chịu như nhau.

| Giai đoạn | Thời gian | Bán kính vòm | Ở ngoài vòm, mỗi giây |
| --- | --- | --- | --- |
| Tự do | 0:00–0:30 | 60 m (cả arena) | — |
| Co 1 | 0:30–1:00 | 60 → 42 m | −4% |
| Giữ | 1:00–1:15 | 42 m | −4% |
| Co 2 | 1:15–1:45 | 42 → 26 m | −8% |
| Giữ | 1:45–2:00 | 26 m | −8% |
| Co 3 | 2:00–2:30 | 26 → 12 m | −15% |
| Giữ | 2:30–2:45 | 12 m | −15% |
| Khép kín | 2:45–3:15 | 12 → 0 m | −25% |

Pod thường rơi theo đợt, mỗi 12 giây từ 0:10. Pod vàng rơi lúc 0:50 và 1:50. Xem "Item rơi từ quỹ đạo".

## Camera và điều khiển

**Camera:** chase cam third-person, sau xe 9.8 m, cao 6.9 m, nhìn chúi 10°. Góc nhìn dọc 62° (94° ngang trên
màn 16:9), nở tới 70° (102° ngang) khi chạy nhanh; bật chế độ giảm chuyển động thì đứng yên ở 62°.
Chuột xoay camera quanh xe và ngắm. Tâm ngắm ở giữa màn hình và luôn nằm trên nóc xe mình. Tháp pháo quay
theo tâm ngắm, thân xe lái riêng bằng WASD, nên bắn ngang và bắn ra sau được. Không đụng chuột 2 giây khi
đang chạy thì camera tự trôi về sau đuôi xe. Chi tiết ở `design/systems/car-handling.md` mục 3.8.

| Hành động | Bàn phím + chuột | Gamepad |
| --- | --- | --- |
| Ga / phanh, lùi | `W` / `S` | RT / LT |
| Bẻ lái | `A` / `D` | Cần trái |
| Drift (phanh tay) | `Space` | A |
| Ngắm, xoay camera | Chuột | Cần phải (aim assist nhẹ, chỉ gamepad) |
| Skill tấn công | Chuột trái | RB |
| Skill trap (bắn ra chỗ đang ngắm) | Chuột phải hoặc `Q` | X |
| Vũ khí nhặt được | Chuột trái, thay súng của xe tới khi hết đạn | RB |
| Skill phòng thủ | `E` | B |
| Skill di chuyển | `Shift` | Y |
| Item chủ động (Hoán Đổi) | `F` | D-pad lên |
| Gỡ kẹt | `R` | D-pad xuống |
| Bảng điểm | `Tab` | View |

Xe luôn đáp bằng bánh, không bao giờ nằm ngửa. Khi bị hất, thân xe vẫn lộn vòng trên không nhưng chỉ là hình ảnh.

## 10 chiếc xe

Kit của chín xe theo tài liệu kỹ năng của bạn (2026-12-28). Kit Bồn Cầu theo yêu cầu 1.3 (2026-12-27), tài liệu đó không nhắc tới nên giữ
nguyên. Hình xe, máu, tốc độ và hạng không đổi. Thớt thay cho Bồn Rửa từ v0.4.

**Đã chơi được cả mười xe**, mỗi xe bốn skill thường và năm bản có Nộ, hiệu ứng, âm thanh và mô hình. Luật và số của từng kit:
`design/systems/skills.md` mục 3.12 và 5. Trông và nghe ra sao: `design/systems/effects.md`.

**Nộ** là vật phẩm cường hóa nhặt được, mỗi món làm mạnh một ô skill trong 10 giây (bảng ở mục "Item rơi từ quỹ đạo"). Ô tấn công có hai món:
Nộ Cấp 1 bắn ra một món đồ khổng lồ, Nộ Cấp 2 là chiêu cuối của xe.

**Bẫy của chín xe** được ném đi: bấm trap thì một viên đạn bay ra theo tâm ngắm, và nó chạm vào đâu thì bẫy mở ở đó. Trúng thẳng một xe thì
bẫy mở ngay dưới xe đó. Phao của Bồn Cầu cũng bay tới chỗ đang ngắm, rồi nằm chờ.

Làm theo 3 đợt, đều đã xong:
- **Đợt 1:** Bồn Cầu, Chảo, Tủ Lạnh
- **Đợt 2:** Lavabo, Lò Nướng Bánh, Nồi Cơm Điện
- **Đợt 3:** Thớt, Máy Giặt, Lò Vi Sóng, Máy Xay

| # | Xe (file ảnh) | Vai trò | HP | Tốc độ | Hạng | Điểm bắn |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Bồn Cầu (Toilet) | Đa năng, vừa chạy vừa đánh | 100 | 18 m/s | Trung | Một nòng ở giữa nóc két nước |
| 2 | Lavabo (Lavabo) | Khống chế đám đông, kiểm soát diện rộng | 85 | 20 m/s | Nhẹ | Hai vòi ở hai bên hông. Súng trên mũi xe bắn viên đạn mang bẫy |
| 3 | Chảo (Pan) | Cân bằng, phản công | 105 | 18.5 m/s | Trung | Một súng ba nòng trên nóc |
| 4 | Thớt (ChoppingBoard) | Cận chiến, sát thương cao | 120 | 16.5 m/s | Nặng | Hai đèn hai bên tài xế: dao bay ra từ đó |
| 5 | Tủ Lạnh (Refrigerator) | Khống chế, làm suy yếu đối thủ | 135 | 15 m/s | Nặng | Pháo trên nóc |
| 6 | Máy Giặt (WashingMachine) | Kiểm soát diện rộng, phá rối đối thủ | 125 | 15.5 m/s | Nặng | Hai cụm bốn ống ở hai bên hông |
| 7 | Lò Vi Sóng (Microwave) | Sát thương bùng nổ, diện rộng | 80 | 18 m/s | Nhẹ | Chảo ăng-ten trên nóc |
| 8 | Lò Nướng Bánh (Toaster) | Tấn công tầm xa, đẩy lùi đối thủ | 95 | 18.5 m/s | Trung | Kẹp bánh mì trên cần cẩu, cao hơn đầu tài xế |
| 9 | Nồi Cơm Điện (RiceCooker) | Phòng thủ, phá rối đối thủ | 100 | 17.5 m/s | Trung | Một nòng trên nắp nồi |
| 10 | Máy Xay (Blender) | Sát thương diện rộng, hút đối thủ | 85 | 20 m/s | Nhẹ | Loa ở mũi xe |

**Điểm bắn** chỉ quyết định đạn bay ra từ đâu. Xe nào cũng bắn được mọi hướng, và đạn không bao giờ trúng xe mình. Trên mô hình, mỗi vòi
của Lavabo chỉ quay ở phía hông của nó: ngắm bên nào thì vòi bên đó phun. Vũ khí nhặt bắn từ nóc xe. Kích thước từng xe: `design/systems/car-handling.md` mục 5.2.

### 1. Bồn Cầu — Đa năng, vừa chạy vừa đánh
| Skill | Thường | Có Nộ |
| --- | --- | --- |
| Tấn công | **Súng Ray**: loạt 2 viên bay rất nhanh, tầm xa | Cấp 1 **Bồn Cầu Khổng Lồ**: vỡ thành vòng xoáy, hút xe vào, cuốn lên rồi hất văng. Cấp 2 **Nộ Chùm**: 6 viên một lúc, tỏa hình nón |
| Trap | **Phao Thông Cống**: bắn tới chỗ đang ngắm, hút dính xe tại chỗ | Phao to gấp ba, bắt xe từ xa hơn, trói lâu hơn |
| Phòng thủ | **Đậy Nắp**: bất tử, trong lúc đó vẫn đánh được | **Khiên Cầu Nước**: lâu gấp đôi, bật đạn về kẻ bắn, hút ai ở gần vào rồi hất văng |
| Di chuyển | **Xả Nước**: chạy nhanh, trong lúc đó vẫn bắn và dùng skill khác | Nhanh hơn, và **tàng hình** với người khác. Gần như không phải chờ hồi |

Xả Nước thường không giấu xe: ai cũng thấy hai luồng nước phụt ra sau đuôi. Có Nộ thì xe biến mất, chỉ còn vòng gợn nước dưới bánh. Đâm bằng
tốc độ này đau hơn.
**Khắc chế:** đang chạy nhanh mà dính trói thì nó vẫn phải đứng lại; chờ nắp mở rồi mới dồn đòn. Xe tàng hình vẫn trúng đạn và dính bẫy: bắn
theo vòng gợn nước, trúng là nó lóe trắng lên.

### 2. Lavabo — Khống chế đám đông, kiểm soát diện rộng
| Skill | Thường | Có Nộ |
| --- | --- | --- |
| Tấn công | **Pháo Nước**: viên nước bắn đều, đẩy nhẹ | Cấp 1 **Lavabo Khổng Lồ**: vỡ thành vụ nổ nước. Cấp 2 **Pháo Nước Hình Nón**: phun liên tục, đẩy lùi cả đám |
| Trap | **Bẫy Chén Đĩa Bẩn**: chén đĩa quấn bánh xe, trói tại chỗ (ROOTED) | Rộng hơn, trói lâu hơn |
| Phòng thủ | **Khiên Nước**: chặn đạn từ mọi phía | Dày hơn: bớt thêm mọi sát thương khác. Hết giờ thì nồi, chảo, chén đĩa văng ra, đẩy xe ở gần |
| Di chuyển | **Động Cơ Phản Lực Nước**: chạy nhanh | Cột nước nâng xe **bay** qua bẫy và vật cản |

**Khắc chế:** máu mỏng. Bẫy của nó chỉ mở dưới chân nó: đừng bám sát đuôi. Luồng nước ngắn, lách sang bên là thoát.

### 3. Chảo — Cân bằng, phản công
| Skill | Thường | Có Nộ |
| --- | --- | --- |
| Tấn công | **Phóng Trứng Ốp La**: 3 quả trứng tỏa ra | Cấp 1 **Chảo Khổng Lồ Bốc Lửa**: nổ lửa. Cấp 2 **Bão Trứng Ốp La**: nhiều chùm trứng liền nhau, tỏa rộng |
| Trap | **Bẫy Dầu Ăn**: vũng dầu làm chậm | Rộng, lâu và chậm hơn, thêm trượt bánh |
| Phòng thủ | **Khiên Chảo**: chặn đạn từ trước mũi | Chảo xoay quanh xe, bật đạn ngược lại đúng đường cũ |
| Di chuyển | **Tăng Tốc Lò Xo**: chạy nhanh | Lò xo dưới đuôi xe, bấm một lần **nhảy một cú thật cao** qua bẫy và vật cản, lên được cả nóc của chúng |

**Khắc chế:** trứng tỏa ra nên ở xa yếu hẳn. Khiên thường chỉ che phía trước: đánh sườn. Thấy chảo quay quanh xe thì ngừng bắn.

### 4. Thớt — Cận chiến, sát thương cao
| Skill | Thường | Có Nộ |
| --- | --- | --- |
| Tấn công | **Phóng Dao**: mỗi con dao rất đau, tầm ngắn nhất | Cấp 1 **Dao Đầu Bếp Khổng Lồ**: chém và hất văng rất xa. Cấp 2 **Bão Dao**: hai loạt dao hình quạt |
| Trap | **Bẫy Dao Nhà Bếp**: dao bật lên từ tấm thớt, đau và chậm | Thớt to hơn, dao bật liên tục |
| Phòng thủ | **Khiên Thớt Xoay**: tấm thớt chặn đạn từ trước mũi | Thớt gắn dao quay quanh xe, chém ai lại gần |
| Di chuyển | **Lao Tới Bằng Dao**: chạy nhanh | Xe thành con dao khổng lồ, **lao húc** và hất văng |

**Khắc chế:** súng ngắn: giữ khoảng cách. Bẫy dao ném xa hơn súng của nó: thấy nó ném thì né ngang, hoặc bật khiên chặn viên đạn.

### 5. Tủ Lạnh — Khống chế, làm suy yếu đối thủ
| Skill | Thường | Có Nộ |
| --- | --- | --- |
| Tấn công | **Pháo Thực Phẩm Đông Lạnh**: gà, cá đông lạnh, thưa mà nặng | Cấp 1 **Kem Khổng Lồ**: vỡ thành mảnh băng, làm chậm. Cấp 2 **Bão Tuyết**: luồng tuyết làm đóng băng |
| Trap | **Bẫy Mặt Băng**: trượt bánh | Rộng, lâu và trượt hơn |
| Phòng thủ | **Khiên Tủ Lạnh**: lớp băng đỡ hộ sát thương | Khối băng chặn mọi thứ bay vào, đóng băng bánh xe nào chạm vào, rồi vỡ tung |
| Di chuyển | **Tăng Tốc Băng Giá**: chạy nhanh | Nhanh hơn, để lại **vệt băng** làm trượt |

**Khắc chế:** chậm nhất, bẻ lái kém: vòng ra sau, bào máu từ xa. Khối băng: đứng xa hơn 6 m chờ nó vỡ, hoặc áp sát vào trong rồi bắn, và
chịu bị băng giữ bánh hơn một giây.

### 6. Máy Giặt — Kiểm soát diện rộng, phá rối đối thủ
| Skill | Thường | Có Nộ |
| --- | --- | --- |
| Tấn công | **Pháo Quần Áo**: loạt 3 cục quần áo và xà phòng | Cấp 1 **Bóng Quần Áo Khổng Lồ**: bung ra, trượt bánh. Cấp 2 **Lốc Xoáy Máy Giặt**: cuốn cả đám vào giữa |
| Trap | **Bẫy Bong Bóng Xà Phòng**: chậm và trượt | Rộng hơn, bong bóng to nhốt xe lại |
| Phòng thủ | **Khiên Xoáy Nước**: bớt mọi sát thương | Lốc nước gạt đạn lệch đi, hút xe ở gần vào rồi hất văng ra xa |
| Di chuyển | **Tăng Tốc Xoay**: chạy nhanh | Xe cuộn tròn thành quả bóng, **lao húc** và hất văng |

**Khắc chế:** đạn bay chậm nhất: ở xa mà đổi hướng liên tục thì nó bắn không trúng.

### 7. Lò Vi Sóng — Sát thương bùng nổ, diện rộng
| Skill | Thường | Có Nộ |
| --- | --- | --- |
| Tấn công | **Pháo Vi Sóng**: viên năng lượng nhỏ, bắn nhanh và xa | Cấp 1 **Bắp Rang Phát Nổ**: bắp nổ khắp nơi. Cấp 2 **Siêu Pháo Vi Sóng**: dồn rồi phụt, chạm là nổ |
| Trap | **Bẫy Mặt Nhiệt**: mặt đất nóng, bỏng | Nóng hơn, rồi **nổ và hất tung** |
| Phòng thủ | **Khiên Cửa Lò Vi Sóng**: cửa lò chặn đạn từ trước mũi | Mái vòm hút đạn, rồi xả ra thành vụ nổ |
| Di chuyển | **Tăng Tốc Quá Nhiệt**: chạy nhanh | Rất nhanh, để lại **vệt lửa** |

**Khắc chế:** máu mỏng nhất game: áp sát và đâm. Đừng bắn vào mái vòm, bắn bao nhiêu nó trả lại một nửa.

### 8. Lò Nướng Bánh — Tấn công tầm xa, đẩy lùi đối thủ
| Skill | Thường | Có Nộ |
| --- | --- | --- |
| Tấn công | **Pháo Bánh Mì Nướng**: loạt 2 lát, tầm xa nhất, đẩy lùi | Cấp 1 **Bánh Mì Bơ Khổng Lồ**: bơ nóng văng ra, trượt. Cấp 2 **Súng Máy Bánh Mì**: hàng loạt lát bánh hình quạt |
| Trap | **Bẫy Bơ Trơn Trượt**: xe quay một vòng, mất lái | Rộng hơn, mất lái lâu hơn |
| Phòng thủ | **Giáp Vỏ Bánh Mì**: đỡ hộ sát thương | Lát bánh khổng lồ xoay quanh xe, bật đạn về phía kẻ bắn. Lát nào bị bắn hay bị chạm thì **bật ra và nổ**: đẩy lùi và làm chậm xe ở gần |
| Di chuyển | **Bật Bánh Mì**: chạy nhanh | **Nhảy vọt** nhiều cú liền nhau |

**Khắc chế:** áp sát: ở gần thì tầm xa của nó vô ích. Vòng ra chỗ có vật cản che.

### 9. Nồi Cơm Điện — Phòng thủ, phá rối đối thủ
| Skill | Thường | Có Nộ |
| --- | --- | --- |
| Tấn công | **Pháo Cơm**: viên cơm trắng, vừa tầm vừa sức | Cấp 1 **Viên Cơm Dẻo Khổng Lồ**: dính vào xe, làm chậm hẳn. Cấp 2 **Nổ Áp Suất**: dồn rồi phụt, đẩy lùi rất mạnh |
| Trap | **Bẫy Cơm Dẻo**: dính bánh, chậm | Chậm hơn, sợi cơm giữ xe lại một lúc |
| Phòng thủ | **Khiên Hơi Nước**: gạt đạn lệch đi | Đám mây hơi chặn mọi phía, trúng đòn thì xả hơi đẩy văng. Hết giờ thì bong bóng hơi nổ, đẩy văng lần nữa |
| Di chuyển | **Tên Lửa Hơi Nước**: chạy nhanh | Cột hơi nước nâng xe **bay** |

**Khắc chế:** Nổ Áp Suất phải dồn hơn nửa giây: thấy nắp nồi rung thì lách khỏi trước mũi.

### 10. Máy Xay — Sát thương diện rộng, hút đối thủ
| Skill | Thường | Có Nộ |
| --- | --- | --- |
| Tấn công | **Pháo Trái Cây**: bắn nhanh nhất, phải lại gần | Cấp 1 **Bom Trái Cây Khổng Lồ**: nổ nước ép. Cấp 2 **Bão Trái Cây**: phun liên tục, rộng và đau |
| Trap | **Bẫy Lốc Xoáy**: hút xe vào giữa, chậm | Hút mạnh hơn, hết giờ thì **nổ** |
| Phòng thủ | **Khiên Lưỡi Dao Xoay**: chặn đạn từ mọi phía | Lốc sinh tố nghiền đạn, hút ai ở gần vào rồi hất văng ra xa |
| Di chuyển | **Tăng Tốc Máy Xay**: chạy nhanh | Xe thành cơn lốc, **lao húc**, hất văng sang hai bên |

**Khắc chế:** máu mỏng và phải lại gần: giữ khoảng cách, dồn nó trước. Khiên thường rất ngắn, chờ nó tắt.

## Luật chung cho skill

- **Chỉ hồi chiêu, không mana.** Skill tấn công hồi nhanh (0.22–1.95 s) và là nguồn sát thương chính. Ba skill còn lại hồi 9–16 s, có Nộ thì từ 5 s trở xuống. Có Hồi Chiêu Liên Tục thì mọi skill hồi trong 0.5 s. Phòng thủ và di chuyển bắt đầu hồi chiêu khi hiệu ứng kết thúc.
- **Skill của mình không khóa skill khác của mình.** Đang bất tử hay đang chạy nhanh vẫn bắn và dùng skill khác như thường. Chỉ đối thủ mới khóa được skill của bạn, bằng khống chế.
- **Bẫy của chín xe** đi theo một viên đạn bay thẳng theo tâm ngắm, xa nhất 28 m, và mở ở nơi viên đó chạm: chân tường, mặt đất, hoặc ngay dưới chiếc xe bị trúng. Khiên chặn được viên đạn thì không có bẫy, khiên phản đạn gửi cả bẫy về. Mỗi bẫy một kiểu mặt đất riêng, mép bẫy có vòng màu của chủ. Tồn tại 3–14 s tùy xe. Không hại chủ. Đang bay hay đang nhảy thì không dính.
- **Phao của Bồn Cầu** bắn theo tâm ngắm, xa tới 28 m. Nằm xuống 0.7 s thì kích hoạt, sau đó nổ khi mép một xe địch vào trong 1.5 m; đang bay mà trúng xe thì nổ luôn. Tồn tại 20 s, mỗi người tối đa 2 cái (5 khi có Hồi Chiêu Liên Tục). Đối thủ thấy nó từ 25 m, kèm một cột sáng mờ theo màu chủ, vì 8–14 m mặt đường ngay trước mũi xe bị chính xe mình che. Bắn vào thì nó nổ. Không hại chủ.
- **Chống khống chế dây chuyền.** Sau khi hết đóng băng, trói, quay vòng hoặc hất tung, xe được miễn các hiệu ứng này 2.5 s. Làm chậm, trượt bánh và hất lùi không tính là khống chế.
- **Làm chậm không cộng dồn.** Chỉ cái chậm mạnh nhất có tác dụng, và tốc độ tối đa không bao giờ xuống dưới 40% bình thường.
- **Đâm xe là một đòn đánh.** Sát thương tính theo tốc độ tương đối và khối lượng, tối đa 20 ST mỗi cú; xe lao vào chịu ít hơn. Ba xe có Nộ thì biến thành thứ khác mà **lao húc**: chạm là đủ, và hất văng. Công thức ở `design/systems/car-handling.md` mục 3.6.
- **Mốc cân bằng.** HP 80–135. Skill tấn công 6–16 ST/giây, tức hạ xe hạng trung trong 6–16 s nếu trúng hết: súng nhanh thì phải lại gần và giữ tâm ngắm, súng chậm thì đi với xe nhiều máu. Bản trước nhắm 9–11 s cho mọi xe. Vũ khí nhặt, trap, Nộ và đâm xe rút ngắn thời gian này.
- **40 skill thường và 50 bản có Nộ dựng trên 11 khuôn code** (đạn bay, món đồ khổng lồ, luồng phun, mìn, bẫy, bất tử, khiên, chạy nhanh, lao húc, bay, nhảy). Mỗi skill = một khuôn + bộ số trong `data/skills.json` và `data/items.json`.

## Item rơi từ quỹ đạo

Pod rác rơi xuống bệ đáp cố định: 4 bệ vòng trong (cách tâm 16 m) và 4 bệ vòng ngoài (cách tâm 36 m), đặt xen kẽ.
Cột sáng báo trước 3 giây. Bệ nằm ngoài vòm thì ngừng nhận pod: vòng ngoài nghỉ từ khoảng 1:26, vòng trong từ khoảng 2:21.
- **Pod thường**, mỗi 12 giây từ 0:10, một pod cho mỗi 4 xe còn sống (làm tròn lên: 10 xe được 3 pod, 4 xe được 1): vũ khí 55%, hồi máu 30%, giáp 15%. Ước tính ~26 pod và ~14 vũ khí mỗi round 10 xe, nếu số xe giảm đều.
- **Pod vàng**, 2 lần mỗi round (0:50 và 1:50), rơi giữa arena, báo cho cả phòng: một trong Quá Tải, Bùa Hồi Sinh, Hoán Đổi.

### Vật phẩm cường hóa skill (thêm ngày 2026-12-27, đã làm trên sân thử)

Mỗi món làm một skill mạnh lên trong 10 giây. Skill tấn công có hai loại Nộ khác nhau. Món nào làm gì trên từng xe: bảng của từng xe ở trên.
Đợt đầu rơi ở giây 2, rồi mỗi 5 giây một đợt, đợt nào cũng thả cho đủ ít nhất 4 món trên sân. Luật, số liệu và mười món đồ khổng lồ:
`design/systems/items.md`.

| Item | Skill | Tác dụng | Khắc chế |
| --- | --- | --- | --- |
| Nộ Cấp 1 | Tấn công | Bắn ra món đồ khổng lồ của chính chiếc xe, mỗi xe một hiệu ứng trúng riêng | Món đồ bay chậm: né ngang, bật khiên, hoặc trốn hết 10 giây |
| Nộ Cấp 2 | Tấn công | Chiêu cuối của xe: bão đạn, hoặc luồng phun hình nón trước mũi | Phần lớn chỉ tới 16–26 m, riêng Lò Nướng Bánh 50 m: giữ khoảng cách |
| Trap Khổng Lồ | Trap | Bẫy rộng hơn, mạnh hơn, hồi nhanh gấp ba | Bẫy mở dưới chân nó: đừng bám đuôi. Phao thì to nên dễ bắn nổ từ xa |
| Khiên Vàng | Phòng thủ | Che mọi phía, và làm thêm một việc: bật đạn, hút đạn, đẩy ra, nổ… | Ngừng bắn, chờ khiên tắt. Vòm thì áp sát vào trong rồi bắn |
| Siêu Tốc | Di chuyển | Bay, nhảy, lao húc hoặc để lại vệt, tùy xe. Hồi chỉ còn khoảng 2 giây | Đang lao húc thì lách sang bên, đừng chạy cùng đường |
| Hồi Chiêu Liên Tục | Cả bốn | Skill nào cũng hồi trong 0.5 giây, để được 5 bẫy cùng lúc | Quanh nó đầy bẫy, và khiên bật gần như liên tục: chạy xa 10 giây |

Tỉ lệ rơi so với các món bên dưới sẽ chia lại ở mốc 4, khi có đủ mọi loại item.

### Vật phẩm cả sân (thêm ngày 2026-12-29, đã làm trên sân thử)

Ai nhặt được thì **mọi xe khác** lãnh, 0.8 giây sau. Món đầu báo ở giây 10, rồi mỗi 20 giây một món, dù sân có mấy xe. Cột sáng to thấy từ
khắp sân, để ai cũng muốn tới trước. Luật và số liệu: `design/systems/items.md` mục 11.

| Item | Mọi xe khác | Khắc chế |
| --- | --- | --- |
| Sét Đánh | Sét từ trên trời đánh xuống: mất 20 ST, xe đang chạy gần như khựng lại | Tới trước mà cướp. Bật khiên lúc mây dông kéo tới |
| Trói Chân Tất Cả | Bốn quả tạ khóa bốn bánh trong 4 giây | Tới trước mà cướp. Bay lên hoặc bất tử thì thoát. Bị khóa thì vẫn bắn, ném bẫy và bật khiên được |

### Bẫy rơi (thêm ngày 2026-12-29, đã làm trên sân thử)

Từ trời không chỉ rơi đồ tốt. Từ giây 12, cứ 12 giây có một bẫy cho mỗi 5 xe, rơi xuống đất trống gần các xe chứ không xuống bệ. Báo trước
3 giây bằng vòng gạch đỏ. Không nhặt được, không của ai, ai chạm vào cũng dính. Luật, số liệu và gợi ý món mới: `design/systems/items.md`
mục 10 và 12.

| Bẫy | Chạm vào thì | Không ai chạm | Khắc chế |
| --- | --- | --- | --- |
| Bom Hẹn Giờ | Nổ ngay: mọi xe trong 8 m mất 30 ST và văng đi | Nổ sau 30 giây | Nhìn số giây và vòng đỏ mà tránh xa. Bật khiên. Hoặc dồn địch vào |
| Kẹo Cao Su | Dính 3 giây | Tự mất sau 30 giây | Lái vòng qua. Bị dính thì vẫn bắn, ném bẫy và bật khiên được |
| Dây Thừng | Bị trói 4 giây | Tự mất sau 30 giây | Như trên |
| Xích Sắt | Bị khóa 5 giây | Tự mất sau 30 giây | Như trên |

### Power-up

| Item | Tác dụng | Khắc chế |
| --- | --- | --- |
| Hồi máu | +35 HP, dùng ngay khi nhặt | Canh bệ đáp, cướp trước |
| Giáp phế liệu | +30 giáp, chịu đòn thay máu, không tự hồi | Sát thương theo thời gian (bỏng) vẫn bào được |
| Quá Tải | 30 s, kích hoạt ngay khi nhặt. Skill tấn công bắn nhanh gấp đôi; trap, phòng thủ, di chuyển giảm 80% hồi chiêu (tối thiểu 1 s). Xe phát sáng, cả phòng được báo. Nếu chơi thử thấy quá mạnh: rút xuống 20 s. **Hồi Chiêu Liên Tục đã làm gần đúng việc này,** nên bản đã code làm việc khác: đòn đau gấp rưỡi và không bị khống chế trong 12 s (`design/systems/items.md` mục 13) | Né trong 30 s, khống chế, hoặc Hoán Đổi cướp luôn chiếc xe đang Quá Tải |
| Bùa Hồi Sinh | Thêm 1 mạng trong round. Hết máu thì 1.5 s sau xe ráp lại tại chỗ với 50% HP và 2 s bất tử. Giữ tối đa 1 bùa, hết round là mất. Người hạ vẫn được điểm hạ gục | Biểu tượng bùa hiện trên đầu xe; để dành sát thương cho lần hạ thứ hai |
| Hoán Đổi | Item chủ động (`F`). Giữ tâm ngắm trên một xe địch trong 40 m suốt 1 s, hai xe đổi cho nhau nguyên chiếc tại chỗ: loại xe, máu, giáp, 4 skill kèm hồi chiêu đang chạy, vũ khí nhặt, hiệu ứng đang dính. Giữ nguyên: vị trí, điểm số, tên và màu người chơi, Bùa Hồi Sinh | Mục tiêu thấy tia cảnh báo: nấp sau vật cản, bật bất tử, miễn hiệu ứng. Sau khi đổi, 10 s không bị đổi lần nữa |

### Vũ khí nhặt

Mỗi xe có 1 ô vũ khí. Hết đạn thì mất. Nhặt món mới thay món cũ. Nút bắn chốt ở mốc 4, vì chuột phải giờ là trap. Đề xuất: vũ khí
nhặt tạm thay súng của xe trên chuột trái cho tới khi hết đạn.

| Vũ khí | Đạn | Tác dụng | Khắc chế |
| --- | --- | --- | --- |
| Tên Lửa Bình Gas | 3 | 26 ST trúng trực tiếp, nổ lan 4 m, bay khá chậm (30 m/s), tầm 60 m | Né ngang, nấp sau vật cản |
| Súng Bắn Đĩa | 6 | Đĩa sứ 9 ST (50 m/s), nảy tường tối đa 3 lần, bay tổng cộng 60 m | Tránh hành lang hẹp |
| Laze Remote | 3 | Bắn tỉa 22 ST, trúng tức thì, tầm 80 m. Nạp 0.4 s và lộ vạch laze | Thấy vạch laze thì lách |
| Bình Xịt Lửa | 4 s | Phun lửa hình nón 10 m, 16 ST/giây, gây bỏng | Giữ khoảng cách |
| Đèn Hiệu Vệ Tinh | 1 | Đánh dấu một điểm trong 40 m; 1.8 s sau vệ tinh rác rơi: 45 ST ở tâm, bán kính 8 m | Vòng đỏ hiện cho mọi người: chạy khỏi vòng |

## Arena

Sáu arena từ ảnh mẫu `Mockup-References/Arena_3dEnvironment/`, mỗi arena một nét riêng:

1. **Mặt Trăng** (`Environment_Moon_1`) — **làm trước**. Hố thiên thạch làm lòng chảo. Nền xám trung tính làm xe màu nào cũng nổi.
   **Trọng lực:** giai đoạn đầu dùng trọng lực bình thường của game (20 m/s²) để test lái và vật lý. Khi đã có arena thứ 2, mới bật trọng lực
   thấp cho Mặt Trăng (bay qua dốc lâu hơn). Giờ đã có Sao Mộc nhưng **chưa bật, chờ bạn quyết**. Trọng lực là thông số của từng arena trong
   `data/arenas.json`.
   **Đã vào game (2026-12-27)**, dựng bằng Blender theo ảnh mẫu: `design/systems/arenas.md`.
2. **Sao Hỏa** (`Environment_Mars_2`). Lốc bụi di chuyển, cuốn và hất xe. Vòm đá làm chỗ nấp.
3. **Hành tinh Lò Nung** (`Environment_3`). Miệng dung nham phun theo chu kỳ, gây sát thương và hất tung. Cầu chéo hai tầng.
4. **Vệ tinh Băng** (`Environment_4`). Mảng băng trơn làm xe trượt. Tinh thể là vật cản phá được.
   **Đã vào game (2026-12-31)** theo ảnh mẫu, dựng bằng Blender: `design/systems/arenas.md`. Có ba khe băng vách đứng, rơi xuống thì không mất máu
   nhưng phải tìm dốc tuyết để lên. (2027-01-01) Theo yêu cầu của bạn, có thêm bảy mảng băng trơn và 13 cụm tinh thể phá được, mọc lại sau 45 giây.
5. **Sao Mộc** (`Environment_5`). Bảy sàn treo trên mây, nối nhau bằng 12 cầu. Cầu không có lan can. Rơi khỏi sàn là bị hạ, ai đẩy xuống thì
   được tính.
   **Đã vào game (2026-12-29)** theo ảnh Blender bạn đã duyệt: `design/systems/arenas.md`. Người chơi chọn sân trong menu.
6. **Đảo Dung Nham** (`Environment_Mix_Big`). Đất Mặt Trăng, Sao Hỏa và băng trên một tảng đá trôi giữa không gian, sông dung nham chảy qua. Rơi
   xuống dung nham thì mất 10% máu mỗi giây cho tới khi tìm được bờ thoải để lên. Rơi khỏi mép đảo là bị hạ.
   **Đã vào game (2026-12-30)** theo ảnh Blender bạn đã duyệt: `design/systems/arenas.md`.

Quy tắc dựng arena:
- Hình tròn, đường kính ~120 m, đối xứng xoay. 10 điểm xuất phát cách đều tâm.
- Hai tầng: dốc nhảy và cầu. Vật cản để nấp: thùng hàng, rào bê tông, đá.
- Đồ gia dụng khổng lồ làm mốc định hướng. Rào neon và vòm lục giác làm ranh giới.
- 8 bệ đáp pod thường (4 bệ cách tâm 16 m, 4 bệ cách tâm 36 m, xen kẽ) và 1 bệ vàng ở tâm.
- Va chạm dùng khối đơn giản (hộp, trụ, dốc, mặt cầu, lòng chảo), không dùng lưới của mô hình hiển thị.

Mặt Trăng theo ảnh mẫu nên lệch vài quy tắc trên: không đối xứng xoay; bệ thường cách tâm 21–30 m và 37–44 m; giữa sân là tủ lạnh nên
bệ vàng cần chỗ khác. Vòm co lại thì đồ chỉ rơi ở bệ còn nằm trong vòm.

Sao Mộc cũng theo ảnh mẫu: không có lòng chảo và tường ngoài, 10 điểm xuất phát cách tâm 42 m, 2 bệ thường ở sàn giữa và mỗi sàn ngoài một
bệ. Vòm co lại thì mọi người phải qua cầu về sàn giữa. Tâm và cỡ vòm của từng sân: `design/systems/rounds.md` mục 2.3.

Đảo Dung Nham rộng hơn, tới 165 m, và không tròn; xuất phát cách tâm 45 m. Vệ tinh Băng rộng như Mặt Trăng, cũng xuất phát cách tâm 45 m, và
không bệ nào nằm trong khe.

## Hình ảnh (Look)

**Theo lời bạn:** cartoon, anime shader; xe làm từ đồ toilet, nhà bếp, đồ gia dụng; arena ngoài hành tinh.

**Art direction** (theo `.claude/docs/genres/car-combat-arena.md`):
- **Mood:** ồn ào, lộn xộn, vui nhộn — giải đấu rác ngoài vũ trụ.
- **Hình khối:** xe mập mạp, cường điệu, nhận ra ngay là đồ gia dụng nào. Mỗi xe một bóng riêng ở cỡ màn hình chơi.
- **Độ sáng:** xe và đạn sáng và rực nhất; arena dịu hơn, hơi giảm bão hòa.
- **Bảng màu:** mỗi người chơi một màu (10 màu) cho viền xe, đèn gầm và thẻ tên, vì nhiều người có thể chọn trùng xe. Bóng đổ ngả lạnh (xanh tím), ánh sáng ngả ấm.
- **Lưu ý từ ảnh mẫu:** 4/10 xe tông trắng và xanh nhạt (Bồn Cầu, Lavabo, Tủ Lạnh, Máy Giặt), ở xa dễ lẫn. Khi làm 3D, tăng màu nhấn riêng cho từng xe.
- **Shader:** một toon ramp 2–3 dải, viền nét trên xe và item, rim light trên xe, glow chọn lọc cho đạn, item và rào neon.
- **Nét riêng (đã chọn):** khung hình va chạm kiểu anime kèm vạch tốc độ khi đâm mạnh hoặc hạ gục.

**HUD:** thanh máu và giáp; 4 ô skill có vòng hồi chiêu và phím; ô vũ khí kèm số đạn; ô item; biểu tượng
Hồi Sinh; bản đồ nhỏ có vòm và pod; "Còn 7/10"; dòng báo ai hạ ai; chấm round thắng; mũi tên hướng bị
bắn; tên, máu và hiệu ứng trên đầu xe địch. Đặt ở các góc và mép trên: giữa mép dưới để trống, vì xe mình
chiếm 31–38% chiều cao màn hình ở đó.

**Mô hình 3D:** 4 góc nhìn có sẵn của mỗi xe → Tripo MCP → GLB low-poly. Tháp pháo và bánh xe cần tách
khỏi thân để quay được: thử trên 1 xe trước khi làm hàng loạt. Mỗi lần gen tốn credit: hỏi trước.
Đã làm đủ mười xe (2026-12-28). Cả mười tách sạch được, mỗi xe cần sửa vài chỗ Tripo gen sai.
Quy trình, tên bộ phận và chi phí ở `design/systems/car-models.md`.

**Âm thanh:** động cơ, vũ khí, item và giọng phát thanh viên gen bằng ElevenLabs. Hỏi trước khi gen hàng loạt.
Đã làm trọn cho mười xe theo bộ skill mới (2026-12-28): 100 file âm cho máy nổ, skill, Nộ và lúc bị hạ, cùng bộ hiệu ứng hình dùng shader toon. Danh sách âm, cách
gen và chi phí ở `design/systems/effects.md`.

## Online

- **Đi theo hướng:** local + bot trước (mốc 1–2), rồi multiplayer theo phòng, server-authoritative (từ mốc 3).
- **Server quyết định mọi kết quả** (sát thương, hạ gục, item, điểm, ngẫu nhiên). Client chỉ gửi input.
- Client dự đoán xe mình và reconcile. Xe khác cũng chạy tiếp bằng cùng mô phỏng từ input cuối của họ, không nội suy: ở ping 150 ms, nội suy vẽ xe địch lệch ~4.4 m nên đâm xe sẽ trượt. Server gửi snapshot 20 lần/giây, mô phỏng bước cố định 60 Hz.
- Mìn của địch đã nằm xuống ở xa hơn 25 m: server không gửi cho người mới tới, để bản hack không quét được cả sân.
- `src/game/` là mô phỏng thuần TypeScript, chạy chung ở client và server Node. `src/render/` (Babylon.js) chỉ đọc state.
- **Vật lý xe:** xe arcade tự viết trong `src/game/` để client và server tính ra cùng kết quả. Havok chỉ dùng cho mảnh vỡ trang trí ở client. Kiểm chứng ở mốc 1 và 3.
- **Mục tiêu mạng:** chơi tốt ở ping 150 ms, mất gói 2%.
- **Server:** Colyseus lo phòng, mã phòng, kết nối lại; trạng thái trận do game tự gửi (`design/systems/network.md`). Cần một server Node chạy liên tục; hosting tĩnh là không đủ.
- **Đường truyền:** WebSocket (chạy trên TCP). Đã đo ở mốc 3: đạt mục tiêu ở ping 150 ms, mất gói 2%, nên chưa cần WebTransport.
- **Số liệu cân bằng** trong `data/*.json`: xe, skill, vũ khí, item, trận, arena.
- **Bộ khung:** Vite + TypeScript + Babylon.js, Vitest + Playwright (skill `babylon-scaffold`).

**Ngân sách hiệu năng:** 60 fps ở 1080p trên laptop card tích hợp. Tối đa 150 draw call, 300 nghìn tam
giác mỗi khung hình. Mỗi xe tối đa 15 nghìn tam giác, 1 material, texture 1024². Tối đa 2000 hạt cùng
lúc. Lần tải đầu dưới 15 MB. Viền nét gộp sẵn vào mesh (inverted hull) và bánh xe dùng instance: dùng
`renderOutline` của Babylon thì mỗi mesh tốn 3 draw call, 10 xe kèm bóng đổ đã hết khoảng 120 trong 150.

## Câu hỏi bản chơi thử đầu tiên phải trả lời

Lái chase cam, ngắm bắn và dùng 4 skill có vui và dễ đọc ở 60 fps không? Một round 10 xe (có bot) có
kết thúc gọn trong ~3 phút không?

## Tính năng (bản đầu)

- [x] Lái xe arcade với chase cam: drift, đâm xe, gỡ kẹt
- [x] Hệ skill 4 ô theo xe và hệ hiệu ứng trạng thái
- [x] 10 xe đồ gia dụng, làm theo 3 đợt: 3 → 6 → 10
- [x] Trận sinh tồn theo round: loại trực tiếp, vòm thu hẹp, tính điểm
- [ ] Item rơi từ quỹ đạo: vũ khí nhặt và power-up
- [ ] Online 10 người mỗi phòng, bot lấp chỗ, phòng theo mã
- [ ] Hình ảnh toon, arena Mặt Trăng, HUD, âm thanh

## Ngoài phạm vi (bản đầu)

Đấu đội. Mobile và cảm ứng. Tài khoản, xếp hạng, mở khóa, skin, cửa hàng. Chat và voice. Xem lại trận,
kill cam. Xe biến dạng khi va chạm. Khán giả tương tác. Arena 2–4 chỉ làm sau khi Mặt Trăng đã vui
(Sao Mộc làm sớm theo yêu cầu của bạn).

## Tránh

- Mana (bạn đã bỏ: chỉ dùng hồi chiêu).
- Sao chép nhân vật, xe, logo hay hình ảnh của game có tên. Game khác chỉ để tham khảo hướng.

## Thứ tự làm (rủi ro lớn trước)

| Mốc | Làm gì | Qua mốc khi |
| --- | --- | --- |
| 1. Lái xe | Dựng khung dự án. Xe khối hộp với 10 bộ số trên sân thử có dốc và cầu, chase cam, drift, gỡ kẹt | Đạt mục 11 của `design/systems/car-handling.md` (trừ 9, 10, 23): test tự động xanh, giữ 60 fps, ba người lái thử chấm trung bình từ 4/5 |
| 2. Bắn và skill | Tháp pháo ngắm bằng chuột, khung skill 4 ô, hệ hiệu ứng, đủ kit Bồn Cầu, máu, sát thương, đâm xe, một bot làm bia | Hạ được bot bằng cả 4 skill. Test tự động cho luật sát thương, hiệu ứng và hồi chiêu chạy xanh (gồm tiêu chí 9 và 10 của car-handling) |
| 3. Thử mạng | Server Colyseus chạy chung mô phỏng. 2–4 máy cùng lái, bắn, đâm nhau | Ở ping 150 ms, mất gói 2%: xe địch trên màn hình lệch server có trung vị dưới 0.3 m, 1% tệ nhất dưới 2 m |
| 4. Vòng round | Loại trực tiếp, vòm thu hẹp, pod item, tính điểm, 3–5 round, HUD, bot biết đánh, phòng theo mã | Chơi trọn một trận 10 xe gồm người và bot, không lỗi, mọi round kết thúc trong 3 phút 30 giây |
| 5. Đợt xe 1 và hình ảnh | Bồn Cầu, Chảo, Tủ Lạnh hoàn chỉnh. GLB từ Tripo, toon shader, arena Mặt Trăng, hiệu ứng và âm thanh cơ bản | Buổi chơi thử với ít nhất 4 người thật: trung bình từ 4/5 cho câu "muốn chơi thêm round nữa" |
| 6. Mở rộng | Đợt xe 2 và 3, thêm vũ khí, arena 2–4 (Sao Mộc, Đảo Dung Nham và Vệ tinh Băng đã xong). Trọng lực thấp cho Mặt Trăng: chờ bạn quyết. Kiểm cân bằng sau mỗi đợt | Đủ 10 xe, 5 arena, đạt ngân sách hiệu năng ở trên |

**Tới đâu rồi (2026-12-28):** mốc 1 xong, bạn đã lái và thấy ổn. Mốc 2 đã code và test xanh (`design/systems/skills.md`). Theo yêu cầu 1.3,
luật skill chung và kit Bồn Cầu đã thiết kế lại và đã vào game: Xả Nước không còn tàng hình, bật khiên vẫn đánh được, trap bắn ra bằng chuột
phải, hai loại nộ. (2026-12-29: theo yêu cầu mới của bạn, **chỉ khi có Nộ** thì Xả Nước lại tàng hình; Bồn Cầu và khiên có Nộ của bốn xe
khác mạnh lên, `skills.md` bản 5.5.) Chín xe kia có bộ skill mới theo tài liệu của bạn, mỗi xe một chiêu cuối riêng. Làm sớm một phần của
mốc 4: năm vật phẩm cường hóa skill (`design/systems/items.md`). Tất cả chờ bạn chơi thử.

Làm sớm phần lớn của mốc 5 và phần xe của mốc 6: **cả mười xe đã hoàn chỉnh**. Mỗi xe có mô hình 3D từ Tripo với súng và bánh xe cử động
(`design/systems/car-models.md`), bốn skill (`design/systems/skills.md`), hiệu ứng với shader toon và âm thanh gen bằng ElevenLabs
(`design/systems/effects.md`), chờ bạn chơi, xem và nghe. Arena Mặt Trăng đã vào game và là sân mặc định, có viền nét, bóng đổ và đèn neon
tỏa sáng (`design/systems/arenas.md`), chờ bạn lái thử. Mốc 1, 2 và 5 còn thiếu người chơi thử.

Mốc 3 đã code và đạt số đo (`design/systems/network.md`): server Colyseus chạy chung mô phỏng, chơi nhanh, tạo phòng bằng mã hoặc
link, bot lấp chỗ trống, rớt mạng vào lại đúng xe. Ở ping 150 ms, mất gói 2%, xe địch lệch trung vị 0.11–0.17 m, 1% tệ nhất 1.9–2.4 m tùy
bốn xe nào đánh nhau, tức vượt mốc 2 m một chút: bộ skill mới có nhiều xe bay, nhảy và bị hất. "Phòng theo mã" của mốc 4 làm sớm
ở đây. Chờ bạn chơi thử với người khác.

Làm sớm thêm một phần của mốc 4 (2026-12-29): **bẫy rơi**, gồm bom hẹn giờ và ba món trói xe (`design/systems/items.md` mục 10); **Hồi Chiêu
Liên Tục**, **Sét Đánh** và **Trói Chân Tất Cả** (`design/systems/items.md` mục 11); vật phẩm cho skill rơi dày hơn. Chờ bạn chơi thử.

Làm sớm một phần của mốc 6 (2026-12-29): arena thứ hai, **Sao Mộc**, đã vào game cùng luật rơi khỏi sân. Menu cho chọn sân, chơi mạng thì
mỗi phòng ở một sân. Chờ bạn lái thử. (2026-12-30) Arena thứ ba, **Đảo Dung Nham**, và (2026-12-31) arena thứ tư, **Vệ tinh Băng**, cũng
đã vào game. (2027-01-01) Sân băng có thêm băng trơn và tinh thể phá được. Chờ bạn lái thử.

Phần chính của mốc 4 (2026-12-31): **vòng đấu** với loại xe, vòm co lại, tính điểm, camera theo dõi và bảng điểm
(`design/systems/rounds.md`). Chờ bạn chơi thử.

**Mốc 4 đã code đủ** (2027-01-01): năm vũ khí nhặt, hồi máu, giáp, ba món vàng (`design/systems/items.md` mục 13), bản đồ nhỏ, và tiếng cho vòng
đấu. Quá Tải làm việc khác với bảng ở trên, và Bùa Hồi Sinh dựng xe dậy ngay. Chờ bạn chơi thử.

## Rủi ro chính

- **Khối lượng:** bộ skill của mười xe và netcode đã xong. Năm vũ khí nhặt và bốn arena cũng đã có. Còn lại nhiều nhất là hai arena: Sao Hỏa và Hành tinh Lò Nung.
- **Chết sớm phải ngồi chờ:** giữ round dưới ~3 phút, có camera theo dõi, vào round mới nhanh.
- **Quá Tải 30 s và hai loại nộ 10 s** có thể định đoạt cả round: đã có luật giới hạn, đo lại khi chơi thử.
- **Quá nhiều khống chế** gây ức chế: luật miễn khống chế 2.5 s và mìn nhìn thấy được. Bẫy rơi trói tới 5 s; đo với bot thì mỗi xe bị nó trói
  1–2% thời gian. Trói Chân Tất Cả trói 4 s, và chiếm 3–6% thời gian của mỗi xe.
- **Cân bằng:** khi bot đấu tay đôi với bot trên Mặt Trăng, xe nào cũng thắng 42–55% số trận (bộ skill cũ: 10–86%). Trên Sao Mộc thì
  41–59%, Nồi Cơm yếu nhất. Trên sân trống thì 37–65%, Máy Giặt yếu nhất (`design/systems/skills.md` mục 4.5). Bot chỉ biết lượn quanh và
  bắn, nên đây mới là điểm bắt đầu: xem lại khi có người chơi thử.
- **Vật lý xe trên dốc và cầu hai tầng**, lại phải khớp qua mạng: đã kiểm ở mốc 1 và 3.
- **Mất gói trên TCP:** một gói mất thì các gói sau phải chờ. Đã đo ở mốc 3: máy người chơi tự tính tiếp trong lúc chờ, nên vẫn đạt mục tiêu.

## Điều kiện dừng

Sau mốc 2, cho 3 người chơi thử. Trung bình câu "muốn chơi tiếp" dưới 3.5/5 thì dừng thêm nội dung, sửa cảm
giác lái và bắn trước. Mốc 3 không đạt thì giảm phòng xuống 6 người hoặc đổi cách đồng bộ rồi mới làm tiếp.

## Dành cho ai / cảm giác

Nhóm bạn muốn chơi nhanh trên trình duyệt: gửi mã phòng là vào, không cài đặt. Cảm giác hướng tới: hỗn
loạn, buồn cười, "thêm round nữa".

## Game bạn thích / không thích

*(sẽ bổ sung sau khi test game; chỉ để tham khảo hướng cảm giác lái và nhịp trận)*
