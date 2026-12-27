# Arena: map và cách đưa map vào game (Arenas)

Trạng thái: **Mặt Trăng đã vào game** (v1.0, 2026-12-27) và là sân mặc định. Sân thử cũ vẫn còn ở `?arena=testTrack`. Ba arena
kia trong brief chưa làm. Kết quả kiểm ở cuối mục 7.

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

## 1. Tổng quan (Overview)

Một arena là một lòng chảo rộng 120 m, có tường ngoài, địa hình, và những món đồ đứng trên đó. Nó gồm hai nửa:

| Nửa | Ở đâu | Ai đọc |
| --- | --- | --- |
| **Luật:** địa hình, khối va chạm, điểm xuất phát, bệ rơi đồ | `data/arenas.json` | `src/game/arena.ts`, và script Blender |
| **Hình:** mọi thứ nhìn thấy | `assets/arenas/<id>.glb` | `src/render/arenaModel.ts` |

Hình không bao giờ tham gia va chạm. Arena chưa có file hình, hoặc file không tải được, thì game vẽ thẳng các khối va chạm và
vẫn chơi được.

```
data/arenas.json ──► tools/arena/ (Blender) ──► assets/arenas/moon.glb ──► hình trong game
        └──────────────────► src/game/arena.ts ──► xe, đạn, bot, camera
```

## 2. Cảm giác hướng tới (Player fantasy)

- Bãi phế liệu trên Mặt Trăng: đồ gia dụng to hơn cả nhà, rỉ sét, cắm xiên xuống đất, Trái Đất treo trên trời đen.
- Lạc đường thì nhìn lên: tủ lạnh ở giữa, lò nướng phía nam, máy giặt phía tây, ba cây thông cống ở ba góc.
- Đang bị đuổi thì luôn có chỗ để chạy: chui gầm cầu, vọt qua vành đá, vòng sau tủ lạnh.
- Nền xám dịu, rào neon rực quanh rìa. Xe và đạn vẫn là thứ sáng nhất.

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

Mọi arena, kể cả sân thử, phải theo. Test kiểm hết (mục 7).

- Mặt chạy được dốc tối đa 25°. Chỗ dốc nhất của Mặt Trăng là 24.9°, ở lưng vành đá.
- Dưới cầu có ít nhất 4 m. Ống thì 3.75 m: vừa đủ cho xe cao nhất chui qua.
- Chân dốc nằm trên mặt đất, đầu dốc nối đúng mặt cầu. Mọi xe qua được mọi cầu từ đứng yên, cả hai chiều, không vấp.
- Mỗi điểm xuất phát trống, có 8 m đường thẳng phía trước, cách điểm bên cạnh hơn 20 m.
- Quanh mỗi bệ rơi đồ trống 3 m.
- **Không có chỗ kẹt.** Xe rơi vào bất cứ đâu cũng tự chạy ra được, không cần bấm `R`. Hai mặt phẳng song song thì hoặc chạm nhau,
  hoặc cách nhau từ 3 m: hẹp hơn thì xe rơi ngang vào khe là mắc lại.
- Dưới 64 món đồ. Hơn thì phải tăng `MOST_THINGS` trong `src/render/arenaToon.ts`.

Địa hình (hố, gờ, vành, bờ) và các loại khối: `car-handling.md` mục 3.11.

### 3.3 Hình phải khớp luật

- Mặt đất nhìn thấy lệch mặt đất xe chạy dưới 4 cm.
- Món đồ: 95% bề mặt trong tầm xe lệch khối va chạm dưới 0.35 m, chỗ lệch nhất dưới 0.8 m (dây điện của tủ lạnh). Ngược lại,
  chỗ nào xe đụng được thì phải có thứ để thấy ở gần đó.
- Khối của ba món to phải bọc hình tới tận nóc. Xe không lên tới đó, nhưng camera bay ở tầm ấy và chỉ biết tránh khối.
- Thứ không có trong luật thì không được cản đường: sỏi, tia lửa điện của tủ lạnh, đá và cột đèn ngoài rào.

### 3.4 Vẽ map

Giống ảnh Blender bạn đã duyệt, cùng một bộ số ánh sáng.

- **Ánh sáng ba bậc** như xe hoạt hình: tối, vừa, sáng, mép cứng. Hướng mặt trời giống mọi hiệu ứng khác.
- **Bóng đổ tính một lần** lúc tải map, vì mặt trời và đồ đạc không bao giờ dời. Mặt đất giữ bóng của nó trong một ảnh riêng.
- **Viền đen** dày khoảng một điểm ảnh ở xa, dày hơn một chút khi lại gần.
- **Bốn ảnh:** mặt đất, bụi (lặp lại mỗi 12 m để nhìn gần vẫn có hạt), vết bẩn của ba món máy, Trái Đất.
- Mọi thứ cùng loại là một mesh, nên cả map chỉ tốn khoảng mười draw call.
- **Bóng dưới xe, vòng sóng, vết bẩn** bám theo mặt đất: nằm nghiêng trên dốc, lượn xuống hố, dừng ở mép cầu (`effects.md`).

### 3.5 Vật che xe

- Mọi thứ nằm giữa camera và xe mờ còn 22% trong khoảng 0.2 giây, kể cả viền của nó. Hết che thì hiện lại.
- Ba món to (`blocksCamera` trong JSON) và tường ngoài còn đẩy camera lại gần xe, sát tới đâu cũng được. Camera không bao giờ lọt vào
  trong hay ra sau lưng chúng. Khi nó sát quá thì không thấy xe mình, nhưng luôn thấy sân.
- Lan can cầu (`open`) không che gì: mắt và đạn xuyên qua, xe thì không. Khi cầu mờ thì lan can mờ theo. Camera nằm ngay trong lan
  can thì cả cầu mờ.

### 3.6 Đèn neon tỏa sáng (bloom)

- Chỉ đèn và ống neon tỏa sáng: rào, cổng laser, đèn pha, đèn trong tủ lạnh, màn hình máy giặt. Không thứ gì khác bị nhòe.
- Ánh sáng bị che đúng cách: xe hay tủ lạnh đứng trước rào thì che quầng sáng sau lưng nó.
- Có công tắc trong Cài đặt: "Đèn neon tỏa sáng (tắt đi nếu máy chạy chậm)". Tắt thì ống neon vẫn sáng, chỉ mất quầng.
- Xem thử không cần vào menu: `?glow=0`.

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

### 4.2 Ngân sách

| | Mặt Trăng | Mức cho phép |
| --- | --- | --- |
| Tam giác trong file | 59 152 | 60 000 |
| Dung lượng file | 2.97 MB, trong đó ảnh 0.85 MB | 3.5 MB |
| Draw call, map và một xe | 29 | |
| Draw call, 10 xe đánh nhau, lúc nặng nhất | 73 | 150 (brief) |
| Tam giác, 10 xe (6 xe là mô hình), lúc nặng nhất | 262 nghìn | 300 nghìn (brief) |

**Rủi ro cần biết:** khi cả mười xe đều có mô hình 3D và cùng nằm trong khung hình, ước tính khoảng 315 nghìn tam giác, tức vượt
mức. Lúc đó cần bản ít chi tiết cho xe ở xa.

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
| Đổi kích thước cửa sổ | Quầng sáng tính lại cỡ, không nháy |
| Sửa `data/arenas.json` mà chưa dựng lại map | Game vẫn chạy với luật mới, hình cũ. Test báo đỏ |

## 6. Mạng và phụ thuộc (Networking, Dependencies)

- Arena cố định suốt trận, nên mạng chỉ gửi `id` của arena một lần. Server đọc cùng `data/arenas.json`, không cần file hình.
- `design/game-brief.md`: ngân sách, bốn arena. `car-handling.md`: khối va chạm, độ dốc. `items.md`: bệ rơi đồ.
- Blender 4.5 LTS, chỉ để dựng map. Game và test không cần Blender.
- Code: `src/render/arenaFile.ts` (đọc file), `arenaModel.ts` (dựng và làm mờ), `arenaToon.ts` (shader), `sunlight.ts` (bóng),
  `neonGlow.ts` (quầng sáng), `ground.ts` (đặt đồ nằm theo dốc), `arenaView.ts` (vẽ khối khi không có hình).

## 7. Tiêu chí nghiệm thu (Acceptance criteria)

### Vitest

- **R1. Bố cục.** Mục 3.2, cho cả hai sân. Chỗ kẹt: thả xe hẹp nhất và xe rộng nhất vào mọi khe hẹp dưới 3 m, mũi chĩa
  thẳng vào vật, và vào hơn 1 000 chỗ ngẫu nhiên nằm giữa hai món. Lần nào xe cũng phải tự ra được.
- **R2. Lên xuống.** Mười xe qua ba cầu của Mặt Trăng, cả hai chiều, từ đứng yên, dưới 8 giây và không chạm gì. Dốc 15°, 20°, 25° dẫn
  lên mặt cầu hay hộp đều không vấp. Đâm trên dốc không làm xe nảy lên quá 10 cm. Dốc không giúp leo lên vật đứng cạnh nó.
- **R3. Tra cứu.** Bảng tra "vật nào ở gần" không bỏ sót vật nào ở 8 000 điểm ngẫu nhiên. Mười xe mỗi nhịp dưới 0.1 ms.
- **R4. File hình.** Dựng từ đúng dữ liệu hiện tại, dưới 60 000 tam giác và 3.5 MB, đủ 8 mesh và 4 ảnh.
- **R5. Thấy sao đụng vậy.** Mục 3.3.
- **R6** (phần không cần trình duyệt). File thiếu, sai hoặc cụt: không sót mesh nào, không đụng tới xe, console ghi lý do.

### Playwright (game thật trong trình duyệt)

- **R6. Vào sân.** Người chơi không chỉnh gì thì vào Mặt Trăng, có hình đầy đủ. File hỏng thì vẽ khối, xe vẫn là mô hình.
- **R7. Ngân sách.** 10 xe đánh nhau có vật phẩm: không quá 150 draw call và 300 nghìn tam giác, không shader nào biên dịch muộn, kể
  cả khi cầu mờ đi.
- **R8. Vật che.** Chui gầm cầu, hay đứng khuất sau lò nướng: lúc đầu xe bị che gần hết, 20 nhịp sau thấy hơn một nửa. Tựa lưng vào tủ
  lạnh, lò nướng, máy giặt, cột rào (12 chỗ): không chỗ nào khung hình bị một màu phủ kín.
- **R9. Bloom.** Bật thì chỗ quanh neon sáng lên, hơn 40% khung hình không đổi, không chỗ nào tối đi. Quầng sáng không xuyên qua tủ
  lạnh.
- **R12. Viền đen.** Đồ trên sân có viền: viền chiếm từ 0.4% tới 3% khung hình.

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
| R11 | **Chờ bạn lái thử** |

Chưa kiểm: trình duyệt khác ngoài Chromium, card tích hợp.

## 8. Để sau

- **Pod vàng** (mốc 4) theo brief rơi ở giữa arena, nhưng giữa Mặt Trăng là tủ lạnh. Cần chọn chỗ khác, ví dụ trên vành đá.
- **Vòm thu hẹp** (mốc 4) và trọng lực thấp (mốc 6).
- **Âm nền** của Mặt Trăng. Hỏi trước khi gen.
- **Ba arena còn lại.** Dùng lại toàn bộ `tools/arena/` trừ `moon.py`.

## 9. Sửa map hoặc thêm một arena: các bước

1. Sửa `data/arenas.json`: địa hình, `shapes` (mỗi loại đồ gồm những khối nào), `things` (món nào đứng ở đâu). Mở game với
   `?arena=<id>` khi chưa có file hình thì lái thử được ngay trên các khối.
2. Arena mới thì viết `tools/arena/<id>.py` theo mẫu `moon.py`.
3. Dựng: `blender --background --factory-startup --python tools/arena/build.py -- <id> --views none`. Khoảng 15 giây, ra file
   `.glb` cho game và `.blend` để mở xem. Bỏ `--views none` thì có thêm ảnh bốn phía; `--views fridge` thì chụp gần một món.
4. `npm run test:unit`: R1–R6 báo chỗ nào dốc quá, thấp quá, hoặc hình lệch khỏi khối va chạm.
5. `npm run dev`, lái một vòng, rồi `npm run build` và `npm run test:e2e`.
