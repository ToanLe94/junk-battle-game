# Junk Battle — Game Brief

Trạng thái: **đã chốt** (v0.2, 2026-12-26). v0.2 sửa theo `design/reviews/game-brief-2026-12-26.md`, người
dùng đã duyệt; file đó cũng liệt kê những số mới thêm vào chỗ còn trống. v0.3 (2026-12-27) đổi luật skill chung và kit Bồn Cầu
theo yêu cầu 1.3 của bạn (nguyên văn ngay bên dưới), chờ bạn chơi thử.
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
| Item | Rơi từ quỹ đạo: 5 vật phẩm cường hóa skill (10 s), vũ khí nhặt, hồi máu, giáp, Quá Tải (30 s), Bùa Hồi Sinh, Hoán Đổi |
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
- **Giữa các round** nghỉ 10 giây, được đổi xe. Trong phòng từ 5 xe trở lên, hai người cuối bảng bắt đầu round với một vũ khí thường (không bao giờ là món hiếm).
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
| Vũ khí nhặt được | Chốt ở mốc 4, vì chuột phải giờ là trap | LB |
| Skill phòng thủ | `E` | B |
| Skill di chuyển | `Shift` | Y |
| Item chủ động (Hoán Đổi) | `F` | D-pad lên |
| Gỡ kẹt | `R` | D-pad xuống |
| Bảng điểm | `Tab` | View |

Xe luôn đáp bằng bánh, không bao giờ nằm ngửa. Khi bị hất, thân xe vẫn lộn vòng trên không nhưng chỉ là hình ảnh.

## 10 chiếc xe

Kit dựa trên vũ khí và chi tiết trong ảnh mẫu `Mockup-References/Cars/Views/`. Kit Bồn Cầu đã đổi theo yêu cầu 1.3
(2026-12-27). Chín kit còn lại giữ nguyên như dưới đây, theo luật chung mới ở mục sau; việc đổi skill hay vai trò của xe nào sẽ
quyết định sau khi chơi thử. Làm theo 3 đợt:
- **Đợt 1:** Bồn Cầu, Chảo, Tủ Lạnh
- **Đợt 2:** Lavabo, Lò Nướng Bánh, Nồi Cơm Điện
- **Đợt 3:** Bồn Rửa, Máy Giặt, Lò Vi Sóng, Máy Xay

| # | Xe (file ảnh) | Vai trò | HP | Tốc độ | Hạng | Điểm bắn (theo ảnh mẫu) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Bồn Cầu (Toilet) | Đa năng, vừa chạy vừa đánh | 100 | 18 m/s | Trung | Một nòng ở giữa nóc két nước |
| 2 | Lavabo (Lavabo) | Du kích kháng hiệu ứng | 85 | 20 m/s | Nhẹ | Hai vòi ở hai bên hông |
| 3 | Chảo (Pan) | Đấu sĩ áp sát | 105 | 18.5 m/s | Trung | Hai cụm ba nòng trên khung mui |
| 4 | Bồn Rửa (Sink) | Búa tạ cận chiến | 120 | 16.5 m/s | Nặng | Không bắn: hai búa ở hai bên hông, nện trước mũi xe |
| 5 | Tủ Lạnh (Refrigerator) | Xe tăng băng giá | 135 | 15 m/s | Nặng | Pháo trên nóc |
| 6 | Máy Giặt (WashingMachine) | Kẻ quấy rối lì đòn | 125 | 15.5 m/s | Nặng | Hai cụm bốn ống ở hai bên hông |
| 7 | Lò Vi Sóng (Microwave) | Xạ thủ tầm xa | 80 | 18 m/s | Nhẹ | Chảo ăng-ten trên nóc |
| 8 | Lò Nướng Bánh (Toaster) | Pháo thủ bắn vòng cung | 95 | 18.5 m/s | Trung | Hai nòng trên cần cẩu cao hơn đầu tài xế |
| 9 | Nồi Cơm Điện (RiceCooker) | Thủ thành | 100 | 17.5 m/s | Trung | Một nòng trên nắp nồi |
| 10 | Máy Xay (Blender) | Cơ động, tự hồi phục | 85 | 20 m/s | Nhẹ | Đầu phát sóng ở mũi xe |

**Điểm bắn** chỉ quyết định đạn bay ra từ đâu. Súng đặt ở đâu cũng xoay 360° theo tâm ngắm, và đạn không bao
giờ trúng xe mình. Vũ khí nhặt bắn từ nóc xe. Kích thước từng xe: `design/systems/car-handling.md` mục 5.2.

### 1. Bồn Cầu — Đa năng, vừa chạy vừa đánh
| Skill | Tên và tác dụng | CD |
| --- | --- | --- |
| Tấn công | **Súng Ray Đôi**: loạt 2 viên bay nhanh (120 m/s), 2 × 5 ST, tầm 45 m | 1.0 s |
| Trap | **Phao Thông Cống**: bắn tới chỗ đang ngắm, xa tới 28 m. Hút dính xe tại chỗ 1.5 s (trói) + 8 ST | 12 s |
| Phòng thủ | **Đậy Nắp**: bất tử 1.5 s, trong lúc đó vẫn đánh được | 16 s |
| Di chuyển | **Xả Nước**: chạy nhanh ×1.8 trong 3 s, trong lúc đó vẫn bắn và dùng skill khác | 9 s |

Xả Nước không giấu xe: ai cũng thấy hai luồng nước phụt ra sau đuôi. Đâm bằng tốc độ này đau hơn.
**Khắc chế:** đặt trap trên đường nó chạy, bị trói thì vẫn phải đứng lại; chờ nắp mở rồi mới dồn đòn.

### 2. Lavabo — Du kích kháng hiệu ứng
| Skill | Tên và tác dụng | CD |
| --- | --- | --- |
| Tấn công | **Vòi Rồng Đôi**: tia nước liên tục (60 m/s), 6 phát/giây × 1.5 ST, đẩy nhẹ, tầm 28 m | 0.17 s |
| Trap | **Vũng Xà Phòng**: vũng trơn rộng 5 m trong 8 s, xe chạy vào bị trượt, mất lái | 12 s |
| Phòng thủ | **Rửa Trôi**: xóa mọi hiệu ứng xấu, miễn hiệu ứng 3 s, hồi 8 HP | 14 s |
| Di chuyển | **Phản Lực Nước**: lướt 10 m, có 2 lần nạp | 6 s mỗi nạp |

**Khắc chế:** máu mỏng, từng phát yếu: dồn sát thương. Dụ nó dùng Rửa Trôi trước rồi mới khống chế.

### 3. Chảo — Đấu sĩ áp sát
| Skill | Tên và tác dụng | CD |
| --- | --- | --- |
| Tấn công | **Súng Ba Nòng**: chùm 9 mảnh × 2 ST (80 m/s), mạnh trong 10 m, tầm 16 m | 1.4 s |
| Trap | **Dầu Sôi**: vũng dầu 4.5 m trong 6 s, bỏng 7 ST/giây và thêm 2 s sau khi ra khỏi vũng | 13 s |
| Phòng thủ | **Khiên Tổ Ong**: khiên 120° trước mũi xe chặn đạn 3 s. Đâm xe lúc bật khiên +50% ST | 14 s |
| Di chuyển | **Đốt Hậu**: tăng tốc ×1.7 trong 2.5 s, để lại vệt lửa rộng 2 m, cháy 2 s, 5 ST/giây | 10 s |

**Khắc chế:** tầm ngắn, giữ khoảng cách. Khiên chỉ che phía trước: đánh sườn, đặt bẫy trên đường lao tới.

### 4. Bồn Rửa — Búa tạ cận chiến
| Skill | Tên và tác dụng | CD |
| --- | --- | --- |
| Tấn công | **Búa Tạ Đôi**: nện 16 ST và hất lùi, vòng cung 5 m trước mũi xe | 1.2 s |
| Trap | **Bãi Bọt**: bãi bọt 6 m trong 7 s, làm chậm 45% và che xe ở bên trong | 12 s |
| Phòng thủ | **Giáp Bọt**: hấp thụ 30 ST trong 4 s. Kẻ đâm hoặc đánh gần bị chậm 30% trong 1.5 s | 15 s |
| Di chuyển | **Lướt Bọt**: 3 s nhanh +50%, miễn làm chậm và bẫy mặt đất, để lại vệt bọt rộng 2.5 m trong 3 s, làm chậm 30% | 11 s |

**Khắc chế:** chỉ đánh được ở gần: bắn từ xa, khống chế lúc nó lao vào.

### 5. Tủ Lạnh — Xe tăng băng giá
| Skill | Tên và tác dụng | CD |
| --- | --- | --- |
| Tấn công | **Pháo Băng**: viên băng 14 ST (70 m/s), làm chậm 20% trong 1.5 s, tầm 50 m | 1.6 s |
| Trap | **Mìn Băng**: đóng băng 1.5 s trong bán kính 3.5 m, kèm 6 ST | 15 s |
| Phòng thủ | **Giáp Băng**: giảm 60% sát thương trong 3 s, không bị hất lùi. Hết giáp tỏa hơi lạnh làm chậm 30% trong 1.5 s các xe trong bán kính 6 m | 18 s |
| Di chuyển | **Húc Băng**: lao thẳng 1.5 s (×1.9, khó bẻ lái), miễn khống chế. Xe đầu tiên bị húc nhận 18 ST và văng xa | 12 s |

**Khắc chế:** chậm, bẻ lái kém: vòng ra sau, bào máu từ xa, tránh đường húc.

### 6. Máy Giặt — Kẻ quấy rối lì đòn
| Skill | Tên và tác dụng | CD |
| --- | --- | --- |
| Tấn công | **Tên Lửa Bột Giặt**: loạt 4 quả × 5 ST, bám mục tiêu nhẹ, bay chậm (26 m/s), tầm 45 m | 2.4 s |
| Trap | **Bẫy Vắt**: xe dính bẫy bị quay vòng 0.5 s rồi đảo ngược điều khiển 3 s | 14 s |
| Phòng thủ | **Lồng Hút Đạn**: hút đạn bay tới từ phía trước (90°) trong 2.5 s, rồi bắn trả 60% sát thương đã hút | 16 s |
| Di chuyển | **Chế Độ Vắt**: xoay tít 2.5 s, nhanh ×1.4, chạm xe nào thì hất văng và gây 10 ST | 12 s |

**Khắc chế:** tên lửa chậm, né bằng skill di chuyển. Lồng không hút đòn đánh gần hay cú đâm.

### 7. Lò Vi Sóng — Xạ thủ tầm xa
| Skill | Tên và tác dụng | CD |
| --- | --- | --- |
| Tấn công | **Tia Vi Sóng**: tia liên tục, trúng ngay. Giữ càng lâu trên một xe càng đau (6 → 14 ST/giây sau 1.5 s), tầm 55 m, bắn tối đa 3 s | 1.5 s quá nhiệt |
| Trap | **Mìn Nhiễu Sóng**: câm lặng 3.5 s, không dùng được skill và vũ khí nhặt | 14 s |
| Phòng thủ | **Trường Nhiệt**: vùng 6 m quanh xe đốt cháy đạn bay vào trong 2.5 s. Không chặn đòn gần và cú đâm | 16 s |
| Di chuyển | **Nhảy Sóng**: lướt tức thời 12 m theo hướng đang lái, xuyên qua xe và rào mỏng | 9 s |

**Khắc chế:** máu mỏng nhất game: áp sát và đâm; nấp sau vật cản để cắt tia.

### 8. Lò Nướng Bánh — Pháo thủ bắn vòng cung
| Skill | Tên và tác dụng | CD |
| --- | --- | --- |
| Tấn công | **Súng Cối Bánh Mì**: lát bánh cháy bay vòng cung 1.0–1.8 s qua vật cản, nổ rộng 3.5 m, 16 ST, tầm 6–40 m | 1.8 s |
| Trap | **Bom Hẹn Giờ**: nổ sau 2 s hoặc khi có xe chạm. 28 ST ở tâm, bán kính 6 m, hất văng. Chủ bom dính 50% | 11 s |
| Phòng thủ | **Tường Bánh Mì**: tường 7 m trước mũi xe (60 HP, 5 s), chặn đạn và xe | 15 s |
| Di chuyển | **Bật Lò Xo**: bật nhảy cao ~6 m, xa ~18 m, vượt bẫy, xe và vật cản. Đáp đất gây 8 ST | 10 s |

**Khắc chế:** không bắn được mục tiêu dưới 6 m. Đạn chậm: đổi hướng liên tục. Tường phá được.

### 9. Nồi Cơm Điện — Thủ thành
| Skill | Tên và tác dụng | CD |
| --- | --- | --- |
| Tấn công | **Đại Bác Hơi**: giữ để nén áp tới 1.2 s, 8 → 20 ST (60 m/s), nén càng lâu hất càng mạnh, tầm 35 m | 1.0 s |
| Trap | **Van Xì Hơi**: hất tung xe lên không 1.2 s, kèm 10 ST | 13 s |
| Phòng thủ | **Vung Năng Lượng**: khiên cầu 360° hấp thụ 40 ST trong 3 s | 15 s |
| Di chuyển | **Xả Áp**: giữ để nén rồi phóng đi 8–20 m, để lại đám hơi rộng 6 m che tầm nhìn 3 s | 11 s |

**Khắc chế:** khiên vỡ khi bị dồn sát thương. Phát nén có báo trước (đồng hồ áp suất sáng lên).

### 10. Máy Xay — Cơ động, tự hồi phục
| Skill | Tên và tác dụng | CD |
| --- | --- | --- |
| Tấn công | **Sóng Âm**: sóng rộng 4 m xuyên qua mọi xe trên đường bay (50 m/s), 10 ST, tầm 30 m | 1.1 s |
| Trap | **Lốc Xoáy**: lốc 8 m trong 3 s, hút xe vào tâm (6 m/s), 4 ST/giây | 15 s |
| Phòng thủ | **Sinh Tố Hồi Sức**: hồi 24 HP trong 4 s. Dính khống chế thì bị ngắt | 20 s |
| Di chuyển | **Lơ Lửng**: bay là là 3 s, bỏ qua bẫy mặt đất, đi ngang được, nhanh hơn 25% | 12 s |

**Khắc chế:** máu mỏng, sát thương đơn mục tiêu thấp: dồn nó trước, khống chế để ngắt hồi máu.

## Luật chung cho skill

- **Chỉ hồi chiêu, không mana.** Skill tấn công hồi nhanh (0.17–2.4 s) và là nguồn sát thương chính. Ba skill còn lại phần lớn hồi 9–20 s. Phòng thủ và di chuyển bắt đầu hồi chiêu khi hiệu ứng kết thúc.
- **Skill của mình không khóa skill khác của mình.** Đang bất tử hay đang chạy nhanh vẫn bắn và dùng skill khác như thường. Chỉ đối thủ mới khóa được skill của bạn, bằng khống chế.
- **Trap bắn ra** theo tâm ngắm, xa tới 28 m. Nằm xuống 0.7 s thì kích hoạt, sau đó nổ khi mép một xe địch vào trong 1.5 m; đang bay mà trúng xe thì nổ luôn. Tồn tại 20 s, mỗi người tối đa 2 mìn. Đối thủ thấy mìn từ 25 m, kèm một cột sáng mờ theo màu chủ, vì 8–14 m mặt đường ngay trước mũi xe bị chính xe mình che. Bắn vào thì mìn nổ. Trap không ảnh hưởng chủ, trừ bom.
- **Chống khống chế dây chuyền.** Sau khi hết đóng băng, trói, đảo lái, câm lặng hoặc hất tung, xe được miễn các hiệu ứng này 2.5 s. Làm chậm, trượt bánh và hất lùi không tính là khống chế.
- **Làm chậm không cộng dồn.** Chỉ cái chậm mạnh nhất có tác dụng, và tốc độ tối đa không bao giờ xuống dưới 40% bình thường.
- **Đâm xe là một đòn đánh.** Sát thương tính theo tốc độ tương đối và khối lượng, tối đa 20 ST mỗi cú; xe lao vào chịu ít hơn. Tốc độ của skill lướt không cộng vào sát thương đâm. Công thức ở `design/systems/car-handling.md` mục 3.6.
- **Mốc cân bằng.** HP 80–135. Skill tấn công ~9 ST/giây, tức hạ xe hạng trung ~11 s nếu trúng hết. Ví dụ: Bồn Cầu bắn Tủ Lạnh (135 HP) mất 13.5 s, có Giáp Băng ~15 s. Vũ khí nhặt, trap và đâm xe rút ngắn thời gian này.
- **40 skill dựng trên ~13 khuôn code** (đạn bay, tia, đòn cận chiến, mìn, vùng hiệu ứng, khiên, tăng tốc, lướt, nhảy…). Mỗi skill = một khuôn + bộ số trong `data/skills.json`.

## Item rơi từ quỹ đạo

Pod rác rơi xuống bệ đáp cố định: 4 bệ vòng trong (cách tâm 16 m) và 4 bệ vòng ngoài (cách tâm 36 m), đặt xen kẽ.
Cột sáng báo trước 3 giây. Bệ nằm ngoài vòm thì ngừng nhận pod: vòng ngoài nghỉ từ khoảng 1:26, vòng trong từ khoảng 2:21.
- **Pod thường**, mỗi 12 giây từ 0:10, một pod cho mỗi 4 xe còn sống (làm tròn lên: 10 xe được 3 pod, 4 xe được 1): vũ khí 55%, hồi máu 30%, giáp 15%. Ước tính ~26 pod và ~14 vũ khí mỗi round 10 xe, nếu số xe giảm đều.
- **Pod vàng**, 2 lần mỗi round (0:50 và 1:50), rơi giữa arena, báo cho cả phòng: một trong Quá Tải, Bùa Hồi Sinh, Hoán Đổi.

### Vật phẩm cường hóa skill (thêm ngày 2026-12-27, đã làm trên sân thử)

Mỗi món làm một skill mạnh lên trong 10 giây. Skill tấn công có hai loại nộ khác nhau. Luật, số liệu và mười món đồ khổng lồ:
`design/systems/items.md`.

| Item | Skill | Tác dụng | Khắc chế |
| --- | --- | --- | --- |
| Nộ Khổng Lồ | Tấn công | Bắn ra món đồ khổng lồ của chính chiếc xe, mỗi xe một hiệu ứng trúng riêng | Món đồ bay chậm: né ngang, bật khiên, hoặc trốn hết 10 giây |
| Nộ Chùm | Tấn công | Mỗi phát 6 viên tỏa hình nón, trúng hết là 30 ST | Chỉ đau khi áp sát: giữ khoảng cách trên 20 m |
| Trap Khổng Lồ | Trap | Mìn to gấp đôi, nổ rộng 3.9 m | To nên dễ thấy: bắn nổ từ xa |
| Khiên Vàng | Phòng thủ | Bất tử 3 giây, bật đạn và trap đang bay về kẻ bắn | Ngừng bắn, chờ khiên tắt |
| Siêu Tốc | Di chuyển | Nhanh hơn, hồi chiêu giảm 80% | Đặt mìn trên đường nó hay chạy |

Tỉ lệ rơi so với các món bên dưới sẽ chia lại ở mốc 4, khi có đủ mọi loại item.

### Power-up

| Item | Tác dụng | Khắc chế |
| --- | --- | --- |
| Hồi máu | +35 HP, dùng ngay khi nhặt | Canh bệ đáp, cướp trước |
| Giáp phế liệu | +30 giáp, chịu đòn thay máu, không tự hồi | Sát thương theo thời gian (bỏng) vẫn bào được |
| Quá Tải | 30 s, kích hoạt ngay khi nhặt. Skill tấn công bắn nhanh gấp đôi; trap, phòng thủ, di chuyển giảm 80% hồi chiêu (tối thiểu 1 s). Xe phát sáng, cả phòng được báo. Nếu chơi thử thấy quá mạnh: rút xuống 20 s | Né trong 30 s, khống chế, hoặc Hoán Đổi cướp luôn chiếc xe đang Quá Tải |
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

Bốn arena từ ảnh mẫu `Mockup-References/Arena_3dEnvironment/`, mỗi arena một nét riêng:

1. **Mặt Trăng** (`Environment_Moon_1`) — **làm trước**. Hố thiên thạch làm lòng chảo. Nền xám trung tính làm xe màu nào cũng nổi.
   **Trọng lực:** giai đoạn đầu dùng trọng lực bình thường của game (20 m/s²) để test lái và vật lý. Khi đã có arena thứ 2, mới bật trọng lực thấp cho Mặt Trăng (bay qua dốc lâu hơn). Trọng lực là thông số của từng arena trong `data/arenas.json`.
   **Đã vào game (2026-12-27)**, dựng bằng Blender theo ảnh mẫu: `design/systems/arenas.md`.
2. **Sao Hỏa** (`Environment_Mars_2`). Lốc bụi di chuyển, cuốn và hất xe. Vòm đá làm chỗ nấp.
3. **Hành tinh Lò Nung** (`Environment_3`). Miệng dung nham phun theo chu kỳ, gây sát thương và hất tung. Cầu chéo hai tầng.
4. **Vệ tinh Băng** (`Environment_4`). Mảng băng trơn làm xe trượt. Tinh thể là vật cản phá được.

Quy tắc dựng arena:
- Hình tròn, đường kính ~120 m, đối xứng xoay. 10 điểm xuất phát cách đều tâm.
- Hai tầng: dốc nhảy và cầu. Vật cản để nấp: thùng hàng, rào bê tông, đá.
- Đồ gia dụng khổng lồ làm mốc định hướng. Rào neon và vòm lục giác làm ranh giới.
- 8 bệ đáp pod thường (4 bệ cách tâm 16 m, 4 bệ cách tâm 36 m, xen kẽ) và 1 bệ vàng ở tâm.
- Va chạm dùng khối đơn giản (hộp, trụ, dốc, mặt cầu, lòng chảo), không dùng lưới của mô hình hiển thị.

Mặt Trăng theo ảnh mẫu nên lệch vài quy tắc trên: không đối xứng xoay; bệ thường cách tâm 21–30 m và 37–44 m; giữa sân là tủ lạnh nên
bệ vàng cần chỗ khác. Giờ nghỉ của từng bệ khi vòm co lại thì tính lại ở mốc 4.

## Hình ảnh (Look)

**Theo lời bạn:** cartoon, anime shader; xe làm từ đồ toilet, nhà bếp, đồ gia dụng; arena ngoài hành tinh.

**Art direction** (theo `.claude/docs/genres/car-combat-arena.md`):
- **Mood:** ồn ào, lộn xộn, vui nhộn — giải đấu rác ngoài vũ trụ.
- **Hình khối:** xe mập mạp, cường điệu, nhận ra ngay là đồ gia dụng nào. Mỗi xe một bóng riêng ở cỡ màn hình chơi.
- **Độ sáng:** xe và đạn sáng và rực nhất; arena dịu hơn, hơi giảm bão hòa.
- **Bảng màu:** mỗi người chơi một màu (10 màu) cho viền xe, đèn gầm và thẻ tên, vì nhiều người có thể chọn trùng xe. Bóng đổ ngả lạnh (xanh tím), ánh sáng ngả ấm.
- **Lưu ý từ ảnh mẫu:** 5/10 xe tông trắng và xanh nhạt (Bồn Cầu, Lavabo, Bồn Rửa, Tủ Lạnh, Máy Giặt), ở xa dễ lẫn. Khi làm 3D, tăng màu nhấn riêng cho từng xe.
- **Shader:** một toon ramp 2–3 dải, viền nét trên xe và item, rim light trên xe, glow chọn lọc cho đạn, item và rào neon.
- **Nét riêng (đã chọn):** khung hình va chạm kiểu anime kèm vạch tốc độ khi đâm mạnh hoặc hạ gục.

**HUD:** thanh máu và giáp; 4 ô skill có vòng hồi chiêu và phím; ô vũ khí kèm số đạn; ô item; biểu tượng
Hồi Sinh; bản đồ nhỏ có vòm và pod; "Còn 7/10"; dòng báo ai hạ ai; chấm round thắng; mũi tên hướng bị
bắn; tên, máu và hiệu ứng trên đầu xe địch. Đặt ở các góc và mép trên: giữa mép dưới để trống, vì xe mình
chiếm 31–38% chiều cao màn hình ở đó.

**Mô hình 3D:** 4 góc nhìn có sẵn của mỗi xe → Tripo MCP → GLB low-poly. Tháp pháo và bánh xe cần tách
khỏi thân để quay được: thử trên 1 xe trước khi làm hàng loạt. Mỗi lần gen tốn credit: hỏi trước.
Đã thử trên Bồn Cầu (2026-12-27) và tách sạch được: quy trình, tên bộ phận và chi phí ở
`design/systems/car-models.md`.

**Âm thanh:** động cơ, vũ khí, item và giọng phát thanh viên gen bằng ElevenLabs. Hỏi trước khi gen hàng loạt.
Đã làm trọn cho Bồn Cầu (2026-12-27): 18 âm cho máy nổ, 4 skill, hai loại nộ và lúc bị hạ, cùng bộ hiệu ứng hình dùng shader toon.
Danh sách âm, cách gen và chi phí ở `design/systems/effects.md`.

## Online

- **Đi theo hướng:** local + bot trước (mốc 1–2), rồi multiplayer theo phòng, server-authoritative (từ mốc 3).
- **Server quyết định mọi kết quả** (sát thương, hạ gục, item, điểm, ngẫu nhiên). Client chỉ gửi input.
- Client dự đoán xe mình và reconcile. Xe khác cũng chạy tiếp bằng cùng mô phỏng từ input cuối của họ, không nội suy: ở ping 150 ms, nội suy vẽ xe địch lệch ~4.4 m nên đâm xe sẽ trượt. Server gửi snapshot 20 lần/giây, mô phỏng bước cố định 60 Hz.
- Mìn của địch đã nằm xuống ở xa hơn 25 m: server không gửi cho người mới tới (`StateView` của Colyseus), để bản hack không quét được cả sân.
- `src/game/` là mô phỏng thuần TypeScript, chạy chung ở client và server Node. `src/render/` (Babylon.js) chỉ đọc state.
- **Vật lý xe:** xe arcade tự viết trong `src/game/` để client và server tính ra cùng kết quả. Havok chỉ dùng cho mảnh vỡ trang trí ở client. Kiểm chứng ở mốc 1 và 3.
- **Mục tiêu mạng:** chơi tốt ở ping 150 ms, mất gói 2%.
- **Server:** Colyseus (có sẵn phòng, mã phòng, kết nối lại). Cần một server Node chạy liên tục; hosting tĩnh là không đủ.
- **Đường truyền:** WebSocket (chạy trên TCP) trước. Đo độ khựng khi mất gói ở mốc 3 rồi mới quyết có chuyển sang WebTransport hay không, vì Colyseus còn ghi nó là thử nghiệm.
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
- [ ] Hệ skill 4 ô theo xe và hệ hiệu ứng trạng thái
- [ ] 10 xe đồ gia dụng, làm theo 3 đợt: 3 → 6 → 10
- [ ] Trận sinh tồn theo round: loại trực tiếp, vòm thu hẹp, tính điểm
- [ ] Item rơi từ quỹ đạo: vũ khí nhặt và power-up
- [ ] Online 10 người mỗi phòng, bot lấp chỗ, phòng theo mã
- [ ] Hình ảnh toon, arena Mặt Trăng, HUD, âm thanh

## Ngoài phạm vi (bản đầu)

Đấu đội. Mobile và cảm ứng. Tài khoản, xếp hạng, mở khóa, skin, cửa hàng. Chat và voice. Xem lại trận,
kill cam. Xe biến dạng khi va chạm. Khán giả tương tác. Arena 2–4 chỉ làm sau khi Mặt Trăng đã vui.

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
| 6. Mở rộng | Đợt xe 2 và 3, thêm vũ khí, arena 2–4. Khi có arena 2, bật trọng lực thấp cho Mặt Trăng. Kiểm cân bằng sau mỗi đợt | Đủ 10 xe, 4 arena, đạt ngân sách hiệu năng ở trên |

**Tới đâu rồi (2026-12-27):** mốc 1 xong, bạn đã lái và thấy ổn. Mốc 2 đã code và test xanh
(`design/systems/skills.md`). Theo yêu cầu 1.3, luật skill chung và kit Bồn Cầu đã thiết kế lại và đã vào game: Xả Nước không
còn tàng hình, bật khiên vẫn đánh được, trap bắn ra bằng chuột phải, hai loại nộ. Làm sớm một phần của mốc 4: năm vật phẩm cường hóa
skill (`design/systems/items.md`), chờ bạn chơi thử. Làm sớm một phần của mốc 5: Bồn Cầu đã có mô hình 3D từ Tripo, có
tháp pháo, nắp và bánh xe cử động (`design/systems/car-models.md`); chín xe còn lại vẫn là khối hộp, chờ bạn
đồng ý về credit. Bồn Cầu cũng đã có trọn bộ hiệu ứng và âm thanh: đạn là viên poo hoạt hình, shader toon cho mọi hiệu ứng,
18 âm gen bằng ElevenLabs (`design/systems/effects.md`), chờ bạn xem và nghe. Arena Mặt Trăng đã vào game và là sân mặc định, có
viền nét, bóng đổ và đèn neon tỏa sáng (`design/systems/arenas.md`), chờ bạn lái thử. Mốc 1 và 2 còn thiếu ba người chơi thử.

## Rủi ro chính

- **Khối lượng:** 10 xe × 4 skill = 40 skill, cộng netcode. Giảm bằng cách làm theo đợt và dựng skill trên khuôn chung.
- **Chết sớm phải ngồi chờ:** giữ round dưới ~3 phút, có camera theo dõi, vào round mới nhanh.
- **Quá Tải 30 s và hai loại nộ 10 s** có thể định đoạt cả round: đã có luật giới hạn, đo lại khi chơi thử.
- **Quá nhiều khống chế** gây ức chế: luật miễn khống chế 2.5 s và mìn nhìn thấy được.
- **Tách tháp pháo và bánh xe** từ mô hình Tripo: đã thử trên Bồn Cầu và tách sạch, vì Smart Mesh cho ra mô hình gồm các
  mảnh rời. Chín xe còn lại chưa gen, nên chưa chắc xe nào cũng sạch như vậy.
- **Vật lý xe trên dốc và cầu hai tầng**, lại phải khớp qua mạng: kiểm sớm ở mốc 1 và 3.
- **Mất gói trên TCP:** một gói mất thì các gói sau phải chờ. Ước tính ở ping 150 ms, mất gói 2% thì cứ vài giây khựng 0.2–0.3 s một lần. Đo ở mốc 3.

## Điều kiện dừng

Sau mốc 2, cho 3 người chơi thử. Trung bình câu "muốn chơi tiếp" dưới 3.5/5 thì dừng thêm nội dung, sửa cảm
giác lái và bắn trước. Mốc 3 không đạt thì giảm phòng xuống 6 người hoặc đổi cách đồng bộ rồi mới làm tiếp.

## Dành cho ai / cảm giác

Nhóm bạn muốn chơi nhanh trên trình duyệt: gửi mã phòng là vào, không cài đặt. Cảm giác hướng tới: hỗn
loạn, buồn cười, "thêm round nữa".

## Game bạn thích / không thích

*(sẽ bổ sung sau khi test game; chỉ để tham khảo hướng cảm giác lái và nhịp trận)*
