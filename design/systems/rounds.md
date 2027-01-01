# Vòng đấu: loại xe, vòm co lại, tính điểm (Rounds)

Trạng thái: **đã code** (v1.0, 2026-12-31), chờ bạn chơi thử. Là phần chính của mốc 4. Luật lấy từ `design/game-brief.md`, mục "Luật trận, thắng
và thua" và "Dòng thời gian một round". Mọi con số nằm trong `data/match.json` và trong bảng chỉnh số (nhóm "Trận đấu" và "Vòm co lại").

Đọc kèm `network.md` (ai quyết định), `arenas.md` (sân), `items.md` (thứ gì rơi).

### Chỗ brief chưa nói rõ, và lựa chọn trong bản này

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Nghỉ giữa hai round | 7 giây xem bảng, rồi 3 giây đếm ngược, tổng cộng 10 giây như brief | Trong 3 giây đếm ngược thấy được chỗ mình đứng và xe quanh mình |
| Chỉ có một người, không có bot | "Chạy thử": lái tự do, bị hạ thì trở lại. Có xe thứ hai là vào round 1 | Một mình thì round kết thúc ngay |
| Sau trận | Bảng kết quả 15 giây, rồi trận mới tự bắt đầu, điểm về 0 | Phòng không phải chờ ai bấm nút |
| Vào giữa round | Lấy chỗ một bot đã bị loại, hết thì một bot còn sống, hết nữa thì chỗ trống. Xem tới round sau | Ít làm hỏng trận của người khác nhất. Còn hai xe cuối thì không đụng tới xe nào |
| Rời phòng giữa round | Xe bị loại như bình thường. Round sau bot thay vào, bắt đầu từ 0 điểm | Người còn lại vẫn được điểm |
| Đổi xe | Trong lúc đếm ngược thì đổi ngay, còn lại là từ round sau | Không ai được đầy máu lại giữa round |
| Vòm và khiên | Không khiên nào đỡ được vòm | Nếu đỡ được thì round có thể kéo dài mãi |
| Tâm vòm | Mỗi sân một tâm cố định | Người chơi học được chỗ đứng. Trên Đảo Dung Nham nó lệch về phía có đất cả hai bờ và cầu |
| Chế độ cũ | Còn nguyên, là "Luyện tập" trong mục "Kiểu chơi". Phòng trên mạng luôn chơi vòng đấu | Để thử xe và skill, không bị ngắt |

## 1. Tổng quan

Mười xe đứng trên vòng xuất phát, đếm ngược 3 giây rồi đánh nhau. Ai hết máu là bị loại tới hết round và chuyển sang xem xe khác. Một vòm năng lượng
co lại và đốt ai ở ngoài, nên round nào cũng phải kết thúc. Xe cuối cùng thắng round. Thắng 3 round là thắng trận, hoặc nhiều điểm nhất sau 5 round.

## 2. Luật

### 2.1 Các giai đoạn (`phaseOf` trong `src/game/rounds.ts`)

| Giai đoạn | Dài | Có gì |
| --- | --- | --- |
| `warmUp` | tới khi có 2 xe | Lái tự do, bị hạ thì 3 giây sau trở lại. Không tính điểm |
| `ready` | 3 giây | Xe đứng yên ở chỗ xuất phát, xoay súng được, ngoài ra không làm gì được |
| `fight` | tới khi còn 1 xe | Bị hạ là bị loại |
| `rest` | 7 giây | Bảng điểm. Xe thắng vẫn chạy được. Vòm tắt |
| `finale` | 15 giây | Bảng kết quả, rồi trận mới |

- Đầu mỗi round: mọi xe đầy máu, hồi chiêu và hiệu ứng về 0, sân sạch đạn, bẫy, vệt và vật phẩm. Thứ tự chỗ đứng trộn lại.
- Vật phẩm và bẫy rơi bắt đầu đếm giờ từ lúc xuất phát, và chỉ rơi trong vòm.

### 2.2 Điểm

- +1 cho **mỗi xe còn sống** khi có một xe bị loại, +2 cho mỗi lần hạ gục, +4 cho xe thắng round.
- Các xe cuối cùng bị loại cùng một tick thì chia đều 4 điểm (làm tròn xuống), và không ai được tính thắng round.
- Bị vòm, dung nham hay cú rơi giết trong 5 giây sau khi bị ai đánh hoặc đẩy thì người đó được tính hạ gục.
- Xếp hạng: ai đủ 3 round thắng đứng đầu, rồi tới điểm, số round thắng, số lần hạ.

### 2.3 Vòm (`src/game/dome.ts`)

| Từ lúc xuất phát | Vòm | Ở ngoài, mỗi giây mất |
| --- | --- | --- |
| 0:00–0:30 | cỡ 1, cả sân | không mất |
| 0:30–1:00 | co về cỡ 2 | 4% máu tối đa |
| 1:00–1:15 | đứng yên | 4% |
| 1:15–1:45 | co về cỡ 3 | 8% |
| 1:45–2:00 | đứng yên | 8% |
| 2:00–2:30 | co về cỡ 4 | 15% |
| 2:30–2:45 | đứng yên | 15% |
| 2:45–3:15 | khép kín | 25% |

| Sân | Tâm (x, z) | Bốn cỡ (bán kính, m) |
| --- | --- | --- |
| Mặt Trăng | 0, 0 | 60, 42, 26, 12 |
| Sao Mộc | 0, 0 | 64, 44, 27, 13 |
| Đảo Dung Nham | 22, −8 | 108, 62, 34, 13 |

- Tâm và cỡ là trường `dome` của sân trong `data/arenas.json`. Sân không có trường đó thì tâm ở (0, 0), và các cỡ là 100%, 70%, 43%, 20% bán kính sân.
- Vòm chỉ phụ thuộc thời gian từ lúc xuất phát, nên máy nào cũng tự tính ra cùng một vòm.
- Bot nhìn trước 5 giây và quay vào trong khi còn cách mép dưới 4 m.

### 2.4 Bị loại rồi thì xem (`src/spectator.ts`)

Nhìn xác xe mình gần 2 giây, rồi tự chuyển sang xe đã hạ mình (nếu còn sống), không thì xe gần nhất. Bấm chuột trái hoặc phải để đổi xe. Người đang
xem thấy mọi cái bẫy, kể cả bẫy đang giấu: họ không còn gì để lợi dụng, trừ khi mách người khác.

## 3. Trên màn hình

- Dòng trên cùng: round mấy, còn mấy xe, vòm co sau bao lâu.
- Đếm ngược và "CHẠY!". "MATCH POINT" khi có người còn thiếu một round. "ĐẤU TAY ĐÔI" khi còn 2 xe.
- Ở ngoài vòm: viền màn hình tím, mũi tên chỉ đường vào, còn bao nhiêu mét và mất bao nhiêu máu.
- Vòm là bức tường tổ ong màu tím, đi xuyên qua được. Vạch đứt trên mặt đất là cỡ kế tiếp (`src/render/domeWall.ts`, 2 lượt vẽ).
- Bảng điểm hiện sau mỗi round, và khi giữ `Tab`.

## 4. Qua mạng

- Chỉ server chạy `referee`. Snapshot mang `match` (round, tick xuất phát, tick kết thúc, điểm từng xe) khi nó đổi. Máy người chơi không tự nói ai bị
  loại hay ai thắng.
- `?rounds=0` hoặc `?rounds=1` trên địa chỉ để ép kiểu chơi khi đấu với bot.

## 5. Tiêu chí

Số trong ngoặc vuông của tên test là tiêu chí tương ứng (`tests/unit/rounds.test.ts`, `spectator.test.ts`, `tests/e2e/rounds.spec.ts`).

| Số | Tiêu chí |
| --- | --- |
| R1 | Xuất phát trên vòng tròn, thứ tự khác nhau mỗi round, không ai nhúc nhích trước khi hết đếm ngược |
| R2 | Bị loại thì nằm ngoài tới round sau, rồi mọi người trở lại nguyên vẹn |
| R3, R4, R5 | Điểm đúng như mục 2.2, kể cả hòa và bị đẩy ra ngoài vòm |
| R6 | Đầu round sân sạch, và đồ chỉ rơi sau khi xuất phát |
| R7, R8 | Ba round thắng là thắng trận. Sau năm round thì tính điểm |
| R9, R20 | Một mình thì chạy thử |
| R10, R11, R12 | Vòm đi đúng giờ, đốt đúng phần trăm, tắt khi round đã xong |
| R13 | Lúc đầu mọi chỗ xuất phát nằm trong vòm. Lúc cuối giữa vòm có chỗ chạy và chỗ cho vật phẩm |
| R14 | Bot tránh được vòm, và round nào cũng xong trước 3 phút 30 giây |
| R15 | Không gì rơi ngoài vòm |
| R16 – R19 | Vào và rời phòng đúng như bảng ở đầu tài liệu |
| R21 | Mạng xấu (ping 150 ms, mất gói 2%) thì mọi máy vẫn cùng điểm, cùng vòm, cùng tick xuất phát |
| R22 | Bị loại thì xem xe khác, đổi được xe |

## 6. Đã đo (2026-12-31)

- Trận trọn vẹn với 10 bot, ba sân, mỗi sân hai lần: không lỗi. Round dài **20–77 giây**. Vòm bắt đầu co ở giây 30, nên với bot nó ít khi quyết định. Từ khi có
  hồi máu và giáp thì round dài hơn một chút: `items.md` mục 13.7. Muốn vòm vào sớm hơn hay xe trâu hơn: mục 7.
- Bot được cho máu gấp 20 lần để gần như không ai chết: round nào cũng xong ở khoảng 183 giây, dưới giới hạn 210 giây.
- Bốn người giả lập và 6 bot qua mạng xấu, ba sân: không lỗi, khoảng 8 kB/giây tải xuống cho mỗi người.

## 7. Chỉnh nhanh (2027-01-01)

Trên cùng của **bảng chỉnh số** (menu, trang Cài đặt, nút "Mở bảng chỉnh số"; có ở `npm run dev`, hoặc thêm `?debug=1` vào địa chỉ), nhóm "Vòm và máu"
và "Máu từng xe" mở sẵn:

| Thông số | Ở đâu trong `data/` | Mặc định |
| --- | --- | --- |
| Vòm bắt đầu co sau (s) | `match.json`, `quick.first` | 30 |
| Vòm co nhanh gấp (×) | `match.json`, `quick.pace` | 1 |
| Nhân máu của mọi xe (×) | `match.json`, `quick.health` | 1 |
| Máu từng xe | `cars.json`, `hp` | 80 – 135 |

- Đổi là có tác dụng ngay trong trận đang chơi, và trình duyệt nhớ. Xe đang mất bao nhiêu phần máu thì vẫn mất bấy nhiêu phần.
- **Phòng chơi mạng không đọc bảng này,** vì mọi người phải chơi cùng một bộ số. Ưng số nào thì bấm "Chép các số đã đổi" rồi ghi vào `data/`,
  và chạy lại `npm run host`.

## 8. Tiếng của vòng đấu

`src/audio/matchSounds.ts`: mỗi số đếm ngược một tiếng, CHẠY, chuông khi còn hai xe (trầm hơn khi là match point), còi khi vòm bắt đầu co, tiếng điện rè
chừng nào còn ở ngoài vòm, nhạc ngắn khi thắng round, nhạc dài khi thắng trận, và một tiếng khác khi người khác thắng. File và số đo: `effects.md` mục 3.22.

## 9. Để sau

- **Nhạc dồn** khi đấu tay đôi: gói ElevenLabs hiện tại không gen được nhạc nền.
