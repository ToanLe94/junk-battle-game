# Chơi mạng (Networking)

Trạng thái: **đã code** (v1.9, 2026-12-30), là phần chính của mốc 3. Bản 1.3 theo bộ skill mới của chín xe: luồng phun giữ nút, khiên gạt đạn,
vệt lửa và vệt băng, húc, bay, bật nhảy. Tường, tia, nhát chém, cú lướt và dịch chuyển của bản cũ không còn. Bản 1.4 theo luật bẫy mới: bẫy đi
theo một viên đạn và mở ở nơi viên đó chạm (`skills.md` mục 3.6). Kết quả đo ở mục 8; phần về bẫy và phần "mỗi chuyện một lần" đã đo lại với
luật mới. Bản 1.5: mỗi phòng ở một sân (mục 3.7). Bản 1.6: bẫy rơi từ trên trời (mục 3.2, 3.3 và cuối mục 8). Bản 1.7: Hồi Chiêu Liên Tục, và
sét hay cùm giáng xuống mọi xe khác (cũng ở các mục đó). Bản 1.8: vòng xoáy của Bồn Cầu Khổng Lồ, khiên hất và giữ xe, và xe tàng hình
(mục 3.2, 3.3, 3.5, 3.6). Bản 1.9: những lát bánh nổ của giáp bánh mì (mục 3.3, 3.5 và 8), không thêm gì vào đường truyền. Còn thiếu: chơi
thử qua Internet với người ở xa. Bản 1.10
(2026-12-31): vòng đấu (`rounds.md`), nên người vào giữa round thì xem tới round sau (mục 3.7). Bản 1.11 (2027-01-01): tinh thể phá được (mục 3.2, 3.3
và 5).

Đọc kèm `car-handling.md` (luật lái), `skills.md` (skill, đạn, mìn) và `items.md` (vật phẩm rơi).

Quy ước: "tick" là một bước mô phỏng, 1/60 giây. Ping là thời gian đi và về.

### Chỗ bạn chưa nói rõ, và lựa chọn trong bản này

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Colyseus làm phần nào | Phòng, mã phòng, giữ chỗ khi rớt mạng. Trạng thái trận do game tự gửi bằng gói nhị phân | Máy người chơi phải tính lại cả trận từ một thời điểm nguyên vẹn, và phải biết input nào của mình đã tới. Cách đồng bộ có sẵn không cho hai điều đó |
| Chơi nhanh | Vào phòng chung còn chỗ, ở đúng sân đang chọn. Phòng có ít nhất 6 xe, bot lấp cho đủ | Vào là có người để bắn |
| Tạo phòng | Phòng riêng, chỉ vào được bằng mã hoặc link. Số bot theo thanh "Số bot trên sân" lúc tạo | Để 0 bot thì hai người bạn đấu tay đôi được |
| Mã phòng | 5 chữ cái, không có I và O | Đọc qua điện thoại không nhầm với số |
| Đổi xe giữa trận | Có tác dụng từ lần xuất hiện sau | Đổi ngay thì đổi xe thành một cách hồi máu |
| Bấm `Esc` | Mở menu, trận vẫn chạy, xe đứng yên và vẫn bị bắn được | Không ai dừng được trận của người khác |
| Link mời | `?arena=<sân>&room=<mã>` trên thanh địa chỉ. Tải lại trang cũng về lại phòng đó | Gửi một link là bạn bè vào được, đúng cả sân |

## 1. Tổng quan (Overview)

Server chạy đúng mã luật chơi trong `src/game/` và quyết định mọi thứ. Máy người chơi gửi lên những gì họ bấm, nhận về trạng
thái trận 20 lần mỗi giây.

Tin của server luôn cũ, và phím bấm luôn tới server trễ. Nên máy người chơi **chạy trước server một chút**: từ tin mới nhất, nó
tính tiếp bằng cùng mã luật tới thời điểm hiện tại, xe mình theo phím đã bấm, xe khác theo thứ họ đang giữ. Có tin mới thì nó làm
lại từ đó. Vì vậy xe mình phản hồi ngay, và xe địch được vẽ gần đúng chỗ server sẽ xét va chạm.

```
bàn phím ─► Guest (máy người chơi) ──input mỗi tick──► BattleRoom ─► Host (server)
                 ▲      vẽ, âm thanh, HUD                               │ advance(): luật trong src/game/
                 └──────────── snapshot, 20 lần mỗi giây ◄──────────────┘
```

| File | Làm gì |
| --- | --- |
| `src/net/host.ts` | Trận trên server: chỗ ngồi, bot lấp chỗ, ai được biết gì |
| `src/net/guest.ts` | Trận trên máy người chơi: đoán, tính lại, sửa mượt |
| `src/net/messages.ts`, `wire.ts` | Các gói tin và cách ghi từng con số. Một hàm cho cả hai đầu |
| `src/net/queue.ts`, `lead.ts`, `desk.ts`, `glide.ts` | Hàng chờ input, chạy trước bao nhiêu, kể một lần, kéo mượt |
| `server/` | Phòng Colyseus và chương trình server |
| `src/onlineMatch.ts` | Kết nối của trang game, tự nối lại |
| `src/match.ts` | Một trận nhìn từ trang game, offline hay online đều như nhau |

`host.ts` và `guest.ts` không biết gì về Colyseus hay trình duyệt, nên test chạy được cả trận trong một tiến trình, nhanh hơn thời
gian thật.

## 2. Chạy thử

```bash
npm run host      # build game và server, rồi chạy. Mở địa chỉ mà nó in ra
```

- Cùng mạng Wi-Fi: mỗi máy mở địa chỉ `http://192.168.…:2567` mà cửa sổ server in ra. Lần đầu Windows hỏi cho phép qua tường lửa.
- Tạo phòng từ trang mở bằng `localhost` thì link mời chỉ dùng được trên chính máy đó. Menu có nhắc.
- Đang sửa code: `npm run server` ở một cửa sổ, `npm run dev` ở cửa sổ khác. Sửa `src/game/`, `src/net/` hay `data/` thì phải chạy
  lại `npm run server`, không thì trang báo khác bản.
- `PORT` và `HOST` đổi cổng và địa chỉ. `HOST=127.0.0.1` thì chỉ máy này vào được.

## 3. Luật (Rules)

### 3.1 Input đi lên

- Mỗi tick một gói 11 byte: tick mà nó dành cho, ga, lái, hướng ngắm, 6 nút.
- Server dùng input đúng ở tick ghi trên đó. Máy người chơi tự đo và chạy trước vừa đủ để input tới kịp: lấy trung vị của 40 lần đo,
  cộng thêm một khoảng dự phòng 0.5–4 tick tùy đường truyền đều hay không.
- Lệch ít thì đồng hồ chạy nhanh hay chậm hơn 3% cho mỗi tick lệch. Lệch quá 15 tick thì nhảy luôn.
- Input chưa tới: server dùng lại cái cuối tối đa 0.25 giây, rồi coi như nhả hết phím.
- Input tới trễ thì bỏ, nhưng nút skill vừa bấm trong đó vẫn tính ở tick kế. Bấm một cái không bao giờ bị nuốt.

### 3.2 Snapshot đi xuống

- Mỗi 3 tick, mỗi người một gói riêng: mọi xe, và những gì mới với người đó.
- Xe mình gửi chính xác tới 32 bit, kèm phần chỉ chủ xe được biết. Xe khác mỗi xe 22 byte, lệch tối đa 2 mm. Máu, loại xe và điểm chỉ
  gửi khi đổi.
- Đạn, mìn, bẫy, vật phẩm gửi một lần lúc xuất hiện hoặc đổi hướng, và một lần lúc mất. Ở giữa thì máy nào cũng tự tính. Đạn là thứ
  nhiều nhất nên viết gọn nhất: khoảng 25 byte một viên.
- Bẫy rơi (`items.md` mục 10) nằm chung danh sách với vật phẩm: loại, chỗ rơi, bao lâu nữa chạm đất, nằm được bao lâu. Máy nào cũng tự đếm giờ
  của quả bom từ đó.
- Ba món ở `items.md` mục 11 cũng nằm trong danh sách đó. Nhặt xong thì chúng đi bằng hiệu ứng trên xe: `rapid` cho Hồi Chiêu Liên Tục, và
  `doom` cho cái sắp giáng xuống, kèm nó là món nào, ai nhặt và còn mấy tick.
- Bẫy chỉ mang loại xe đã đặt, có Nộ hay không, chỗ nằm và tuổi. Rộng bao nhiêu, làm gì, nằm bao lâu thì máy nào cũng tra được trong `data/`.
- Viên đạn mang bẫy là một viên đạn thường thêm hai cờ: nó mang bẫy, và bẫy đó có Nộ hay không. Không tốn thêm byte nào. Bẫy mở ra lấy
  số ngay sau số của viên đạn (số đó được giữ sẵn lúc bắn), nên máy nào cũng đặt cho nó cùng một số, dù xe đã bắn thêm gì trong lúc viên đạn
  bay.
- Vòng xoáy của Bồn Cầu Khổng Lồ (`items.md` mục 3.4) là một cái bẫy thêm một cờ. Nó lấy số ngay sau số của món đồ, giữ sẵn từ lúc ném,
  như bẫy của một viên đạn mang bẫy. Nó hút, cuốn và hất ra sao thì máy nào cũng tra được trong `data/`.
- Tàng hình là hiệu ứng `cloak` trong danh sách hiệu ứng của xe, đi như mọi hiệu ứng khác. Xe đang tàng hình **vẫn được gửi đủ** cho mọi
  người (mục 3.6).
- Đạn chạm tường hoặc hết tầm thì server không nói nó kết thúc ở đâu. Máy nào biết viên đạn đó thì tự tính ra.
- Vệt lửa và vệt băng gồm nhiều đoạn, mỗi đoạn được báo hai lần: lúc bắt đầu và lúc xong. Khi đoạn còn đang dài ra thì đầu xa của nó ở ngay
  chỗ xe. Số của mỗi đoạn tính từ xe và tick, nên máy nào cũng tự rải ra đúng đoạn đó trước khi server báo.
- Bẫy Dao Nhà Bếp được báo lại mỗi khi dao bật lên, kèm bao lâu nữa thì bật được lần sau.
- Hai xe vừa đâm nhau thì một lúc sau mới đâm nhau được nữa. Luật nhớ những cặp đó, nên snapshot nào cũng kể ra chúng. Không có cặp nào thì
  tốn một byte.
- Trận tới đâu (`match`: round, tick xuất phát, tick kết thúc, điểm từng xe) chỉ gửi khi đổi. Vòm thì không gửi: máy nào cũng tính ra từ tick
  xuất phát.
- Giáp, vũ khí nhặt, số đạn, bùa và Hoán Đổi (`items.md` mục 13) của mọi xe chỉ gửi khi đổi; xe không giữ gì thì tốn một byte. Bình gas và đĩa là đạn thường
  thêm một cờ. Vệ tinh đang rơi nằm trong danh sách vật phẩm, kèm người gọi.
- Máu và giáp gửi theo phần trăm của một điểm, không giới hạn trên, vì bảng chỉnh số cho máu tới hàng trăm.
- Người đã bị loại được gửi mọi cái bẫy, vì họ đang xem xe khác.
- Tinh thể (`arenas.md` mục 3.15): danh sách những cụm **không còn nguyên**, mỗi cụm là số thứ tự và máu còn lại. Chỉ gửi khi đổi; không đổi thì tốn một bit.
  Còn bao lâu thì nó mọc lại thì không gửi: chỉ server biết.
- Băng trơn thì không gửi gì: máy nào cũng đọc từ `data/arenas.json`.

### 3.3 Ai quyết định

| Máy người chơi tự tính trước | Chờ server nói |
| --- | --- |
| Lái, drift, cú đẩy khi đâm | Máu của mọi xe |
| Skill của mình: hồi chiêu, đạn, luồng phun, áp suất, bẫy, khiên, tăng tốc, húc, bật nhảy, bay | Hạ gục, bị loại, điểm, round bắt đầu và kết thúc |
| Bẫy làm trượt, hút, quay vòng, khóa bánh; lửa bám vào xe; luồng phun đẩy, hút, đóng băng, làm chậm | Bẫy, lửa và luồng phun làm mất bao nhiêu máu |
| Đạn chạm xe thì nổ ngay trên màn hình | Trúng đó mất bao nhiêu máu |
| Đạn chạm khiên thì dừng, bật lại hay trượt đi | Giáp còn đỡ được bao nhiêu, khi nào vỡ |
| Viên đạn mang bẫy bay tới đâu thì bẫy mở ở đó; phao bay và chạm đất | Ai nhặt được vật phẩm |
| Xe mình bị bẫy bắt | Xe khác bị bẫy bắt, dao bật lên khi nào |
| Món đồ của mình vỡ ở đâu thì vòng xoáy mở ở đó; vòng xoáy, quả cầu nước và cơn lốc hút, cuốn, hất xe nào | |
| Xe mình bị khiên hất, hoặc khiên của mình hất xe khác; bánh xe mình bị băng giữ | Xe khác hất nhau; bánh xe khác bị băng giữ |
| Lát bánh nào của giáp bánh mì nổ, lúc nào, đẩy ai: giáp của mình cũng như của người khác | |
| Xe mình chạm vào bẫy rơi; bom nổ vì hết giờ | Xe khác chạm vào bom; bom làm mất bao nhiêu máu |
| Vũ khí nhặt của mình: bắn, nảy, nổ, hết đạn. Vệ tinh rơi ở tick nào, với mọi xe | Hai xe đổi cho nhau; ai được bùa dựng dậy |
| Xe mình húc vỡ tinh thể rồi đi qua | Đạn, luồng phun, vụ nổ và xe khác làm tinh thể mất bao nhiêu máu, vỡ lúc nào; khi nào nó mọc lại |
| Sét và cùm tới **mọi xe** ở tick nào, khiên có đỡ được không, xe khựng lại hay bị trói | Ai nhặt được món cả sân; sét làm mất bao nhiêu máu |

Đã hạ gục thì không rút lại được, nên máy người chơi không bao giờ tự nói ai bị hạ. Tiếng nổ của quả bom cũng vậy: xe khác có chạm vào nó hay
không thì chờ server nói.

### 3.4 Sửa sai

- Trạng thái đổi ngay theo server. Chỉ hình vẽ được kéo dần tới chỗ đúng trong 0.2 giây, vận tốc không giật.
- Lệch quá 2.5 m, hoặc xe vừa được đặt sang chỗ khác (trở lại sân, gỡ kẹt) thì nhảy thẳng.
- Xe bật nhảy (Chảo, Lò Nướng Bánh có Nộ) là ngoại lệ: trong 0.25 giây sau khi biết tin thì xa mấy cũng được kéo tới. Người khác biết tin
  thì xe đã bay được một đoạn rồi. Nhảy thẳng thì trông như xe biến mất ở chỗ này và hiện ra ở chỗ kia; được kéo đi thì thấy đúng một cú nhảy.
- Chuyện xảy ra với một xe được vẽ ở chỗ xe đó đang hiện trên màn hình, không phải chỗ cũ trong tin của server.

### 3.5 Mỗi chuyện kể một lần

Một phát trúng được tính ở máy người chơi, rồi tính lại mỗi khi có snapshot, rồi server báo. Người chơi chỉ thấy và nghe một lần, ở
lần đầu tiên. Vì vậy sự kiện nào máy người chơi tự tính ra được cũng mang tên của thứ nó nói tới (số của viên đạn, của quả mìn).

- Cùng tên mà cách nhau dưới 0.25 giây thì là cùng một chuyện. Đạn, bẫy, vụ nổ và cú húc thì 0.5 giây, vì một gói tin mất có thể làm
  server bắn trễ hơn lúc bấm tới 0.4 giây.
- Một viên đạn có thể gặp nhiều xe: khiên này gạt đi rồi mới trúng xe kia. Nên lần bị gạt hay bật lại mang cả số viên đạn lẫn số xe, và luật
  phải giữ đúng một lần cho mỗi xe. Xe bị bẫy bắt cũng vậy: số của bẫy và số xe.
- Skill không có số, nên được đếm lượt thay vì nhìn giờ: Chảo và Lò Nướng Bánh có Nộ đáp xuống 0.25 giây là bấm nhảy tiếp được, mà lúc đáp
  xuống thì máy người chơi có thể đoán lệch vài tick. Tính lại thì lượt thứ hai vẫn là lượt thứ hai. Server báo một lượt thì lượt đoán cũ
  nhất coi như xong.
- Khiên nổ mang số của xe. Hai lần nổ của cùng một khiên cách nhau dưới 0.5 giây thì bị coi là một, nên `vent` của khiên (số giây ít nhất
  giữa hai lần nổ) **phải lớn hơn 0.5**: Lò Nướng Bánh 0.6, Nồi Cơm Điện 0.8. Có test giữ điều đó cho mọi xe.
- Nút mà người lái **đang giữ** là một lần bấm, dù mỗi lần tính lại thì nó "bắt đầu" ở một tick muộn hơn: trong 0.5 giây thì không kể lại.
  Còn thứ vừa bấm ở tick mới nhất thì luôn là chuyện mới.
- Sét hay cùm tới một chiếc xe (`struck`) mang tên của món đó, người nhặt và chiếc xe.
- Xe bị khiên hất (`tossed`) và bánh xe bị băng giữ (`held`) mang số của xe có khiên và của xe bị dính. Bị giữ thì 0.5 giây: không gì giữ
  cùng một xe lại sớm hơn thế. Bị hất thì 0.25 giây: xe bị ép vào tường cứ chạm đất là bị hất lần nữa, và mỗi lần là một chuyện mới.
- Vòng xoáy tan là một vụ nổ như mọi vụ nổ, mang số của vòng xoáy. Lúc nó mở ra thì đi bằng sự kiện món đồ vỡ, không có sự kiện riêng.
- `blocked` (bị khiên chặn) không có tên riêng. Nó mang tên của sự kiện ngay trước nó, nên luật phải kể thứ bị chặn trước, rồi mới kể
  `blocked`.
- Bẫy mở (`laid`) mang số của bẫy. Máy người chơi đoán trước được nó từ viên đạn đang bay, và server luôn kể lại. Riêng lúc đuổi theo
  snapshot thì máy người chơi **không** tự suy ra bẫy: ở đó nó cho đạn bay tiếp mà không có xe nào, trong khi trên server viên đạn có thể đã
  trúng một chiếc xe hay vỡ trên một cái khiên.

### 3.6 Điều gì được giữ kín

- Hồi chiêu và nút đang bấm của người khác. Trừ nút đang giữ để phun: ai cũng thấy luồng phun ra từ xe đó.
- Mìn đã nằm xuống từ trước khi mình vào, khi còn ở xa hơn `mineSight` (25 m).
- Đợt vật phẩm, đợt bẫy rơi và món cả sân kế tiếp là gì, bao giờ rơi và rơi ở đâu.

Vị trí của mọi xe thì ai cũng biết. Bản 1.8 có xe tàng hình (Xả Nước có Nộ của Bồn Cầu), nhưng **chỉ phần vẽ che nó đi:** server vẫn gửi
vị trí, máu và hiệu ứng của nó cho mọi người. Máy nào cũng cần những số đó để tính va chạm, đạn trúng nó, quả cầu nước của nó hất mình, và
vòng gợn nước dưới bánh nó. Một bản hack vì vậy vẽ lại được xe tàng hình. Muốn chặn thì phải thôi gửi nó, và trả giá bằng những cú va chạm
không đoán trước được (mục 10). Bẫy của chín xe và các vệt trên đường thì ai cũng thấy, kể cả người mới vào.

### 3.7 Phòng

- Tối đa 10 xe, tính cả bot. Người vào thì thế chỗ một bot; hết bot thì vào chỗ trống. Người đi thì bot trở lại nếu thiếu xe.
- **Mỗi phòng ở một sân**, là sân trên màn hình của người tạo. "Chơi nhanh" chỉ ghép người cùng sân (`filterBy` trong `server/start.ts`).
  Ai nhập mã mà đang ở sân khác thì server từ chối bằng mã 409 kèm tên sân của phòng, và trang tự mở sân đó.
- Bot lần lượt đi đủ mười xe (`lineUp` trong `src/net/lobby.ts`).
- Vào trước khi round xuất phát thì chơi luôn. Vào giữa round thì xem tới round sau, và lấy chỗ của bot đã bị loại trước (`rounds.md`). Mìn, bẫy và vệt trên đường của người lái cũ bị dọn, và lửa họ đã châm không tính điểm cho người mới.
- Tên dài tối đa 14 ký tự, một dòng, và không ai đặt được tên bắt đầu bằng "BOT".
- Trang và server phải cùng bản: cùng `src/game/`, `src/net/` và `data/`. Lúc build, `vite.config.ts` tự tính một dấu vân tay từ các
  thư mục đó. Khác thì server từ chối và trang nhắc tải lại.

### 3.8 Rớt mạng

| Lâu bao nhiêu | Người đó thấy | Người khác thấy |
| --- | --- | --- |
| 0.25 giây không có tin | Xe khác nhả ga | Xe đó nhả phím |
| 1 giây | Đứng hình, có dòng "Mất kết nối" | Xe đứng yên, vẫn bị bắn được |
| 3 giây | Trang tự mở kết nối mới, thử lại mỗi 0.5 giây | |
| Dưới 10 giây | Vào lại đúng xe cũ, giữ điểm (xe bị hạ trong lúc đó thì xem tới round sau) | Tên người đó vẫn ở trên xe |
| Trên 10 giây | Về menu. Phòng còn mở thì vào lại bằng mã, như người mới | Bot hoặc chỗ trống thay vào |

Đóng trang hay bấm "Rời phòng" thì xe rời sân ngay, không giữ chỗ. Đang giữa round thì đó là bị loại.

## 4. Số chỉnh được (Tuning)

Trong `data/net.json`. Đổi số ở đây hay ở bất kỳ file `data/` nào thì cả trang lẫn server phải build lại.

| Số | Nghĩa | Giá trị | Khoảng |
| --- | --- | --- | --- |
| `snapshotEvery` | Server gửi mỗi bao nhiêu tick | 3 | 1–12 |
| `inputHold` | Input chưa tới: dùng lại cái cuối, giây | 0.25 | 0–1 |
| `newsHold` | Mất tin: xe khác còn giữ ga và lái, giây | 0.25 | 0.1–2 |
| `aheadLimit` | Mất tin: tự chạy tiếp tối đa, giây | 1 | 0.3–3 |
| `easeTime` | Sửa sai mượt trong, giây | 0.2 | 0–0.5 |
| `snapDistance` | Lệch hơn thì nhảy thẳng, m | 2.5 | 0.5–10 |
| `seatHold` | Rớt mạng: giữ chỗ, giây | 10 | 0–60 |

Số bot của phòng chung (5) ở `server/battleRoom.ts`. Số chỗ (10), độ dài mã và tên ở `src/net/lobby.ts`.

## 5. Trường hợp đặc biệt (Edge cases)

| Tình huống | Xử lý |
| --- | --- |
| Hai người cùng hạ nhau trong một tick | Cả hai bị hạ, như offline |
| Bấm bắn đúng lúc mạng nghẽn | Phát bắn vẫn ra, trễ hơn |
| Màn hình thấy trúng mà server nói trượt | Có vệt nổ, không có số máu và dấu trúng. Khoảng 7% số phát ở ping 150 ms, mất gói 2% |
| Bấm khiên ngay lúc bị hạ | Màn hình mình thấy khiên lóe lên rồi xe nổ: server đã hạ xe trước khi biết nút bấm |
| Xe khác bật nhảy hay vừa bấm tăng tốc | Ở ping 150 ms, trên màn hình người khác xe đó đi tiếp đường cũ thêm khoảng 0.2 giây, rồi trượt tới chỗ mới trong 0.2 giây |
| Bẫy của người khác | Viên đạn của họ hiện ra trễ khoảng 0.2 giây ở ping 150 ms: không ai biết trước họ bấm nút. Từ đó máy mình tự tính nó bay tới đâu, nên bẫy mở đúng lúc. Ném ở gần quá thì bẫy tới cùng lúc với tin |
| Ném bẫy vào xe vừa bật khiên | Máy mình chưa biết khiên đã bật thì tưởng bẫy mở: nó bung ra rồi biến mất khi tin tới, tối đa 0.3 giây sau. Server mới là bên quyết định có bẫy hay không |
| Khiên của người khác vừa bật, đạn mình tới cùng lúc | Màn hình mình thấy trúng, server nói đã chặn. Tiếng chặn vẫn nghe được, một lần |
| Xe khác lao vào quả bom | Trên màn hình mình xe đó đã chạm vào bom mà bom nổ trễ khoảng 0.23 giây, ở ping 150 ms. Đó là để không cho nổ nhầm khi người kia kịp lái tránh (mục 8) |
| Đóng nắp vào phút chót trước khi sét tới | Máy mình thấy đỡ được ngay. Máy khác có thể thấy sét đánh trúng xe đó rồi mới biết nắp đã đóng. Máu thì không ai thấy mất |
| Tab chạy nền | Xe đứng yên. Quay lại thì nhảy tới hiện tại, chuyện cũ hơn 2 giây không phát lại |
| Kết nối chết mà không báo đóng (đổi Wi-Fi, rút dây) | Sau 3 giây im lặng thì trang tự nối lại, server bỏ kết nối cũ |
| Phòng đầy, hoặc mã sai | Trang nói rõ là trường hợp nào |
| Gói tin rác | Server đóng kết nối đó. Số ngoài khoảng không ghi vào gói được |
| Quá 300 tin một giây | Server đóng kết nối đó |
| Luật chơi gặp lỗi code giữa trận | Trận đó đóng, lỗi ghi vào cửa sổ server. Các phòng khác chạy tiếp |
| Bảng chỉnh số đang mở, có số khác `data/` | Trận online dùng số trong `data/`, bảng bị ẩn |
| `?arena=testTrack` | Không có phần chơi mạng: phòng chỉ có ở Mặt Trăng, Sao Mộc, Đảo Dung Nham và Vệ tinh Băng |
| Mã phòng của một sân khác | Trang báo "Phòng này ở sân …", tự mở sân đó với mã đã điền sẵn. Link mời đã mang tên sân nên không gặp |
| Xe rơi khỏi sân hở | Máy mình thấy xe rơi ngay, nhưng chờ server nói mới tính là bị hạ. Tin tới trễ thì xe rơi sâu thêm một chút trong mây |
| Xe cháy trong dung nham | Bỏng và chậm là hiệu ứng như mọi hiệu ứng khác, người gây là −1 (không ai). Nguyên nhân mới `lava` trong tin `hurt` |
| Đạn mình vừa làm vỡ tinh thể | Cụm đó còn đứng thêm một ping rồi mới vỡ. Đạn bắn theo trong lúc đó tắt trên nó, và server thì cho bay qua |
| Mình tưởng đã húc vỡ tinh thể mà server nói chưa | Xe được kéo lại trước cụm. Cụm hiện ra lại |
| Vào giữa trận khi vài cụm đã vỡ | Snapshot đầu tiên kể đủ. Không nghe tiếng vỡ của chuyện cũ |
| Máy chủ khựng một lúc | Chạy bù tối đa 15 tick, phần còn lại bỏ. Máy người chơi tự chậm lại theo |

## 6. Phụ thuộc (Dependencies)

- `src/game/`: phải tính ra cùng kết quả ở mọi máy. Không `Math.random`, không `Date`, trạng thái là dữ liệu thuần.
- Colyseus 0.18 (`@colyseus/core`, `ws-transport`, `sdk`) và Express 5. Chạy trên Node 22.12 trở lên.
- Đường truyền: WebSocket. Đo ở mục 8 cho thấy chưa cần WebTransport.
- Cần một server Node chạy liên tục. Chỗ đặt server chưa chọn.

Dựa vào tài liệu này: `rounds.md` (round, vòm và điểm); skill và xe mới (mục 9).

## 7. Tiêu chí nghiệm thu (Acceptance criteria)

Số trong ngoặc vuông của tên test là tiêu chí tương ứng. "Đường xấu" là ping 150 ms, dao động 10 ms, mất gói 2% mỗi chiều.

- **N1. Xe địch đúng chỗ.** Đường xấu, 4 người đánh nhau: xe địch trên màn hình lệch server có trung vị dưới 0.3 m, và dưới 2.5 m trong 99%
  trường hợp. Không tính nửa giây sau khi một xe bật nhảy. Trận chạy đúng 60 tick một giây.
- **N2. Xe mình nghe lời ngay.** Phím có tác dụng ở đúng tick bấm, với mọi skill của cả mười kit, thường và có Nộ. Không mất gói thì hai đầu
  tính ra cùng kết quả, cả đạn và mìn. Bẫy, vệt lửa và vệt băng nằm cùng một chỗ trên mọi màn hình.
- **N3. Trúng là trúng.** Đường xấu: ít nhất 9/10 phát người bắn thấy trúng được server xác nhận. Không ai mất máu, bị hạ, trở lại hay
  nhặt được đồ trước khi server nói. Giáp cũng vậy: chỉ server nói nó còn đỡ được bao nhiêu và khi nào vỡ.
- **N4. Mỗi chuyện một lần.** Không phát bắn, bẫy, skill, vụ nổ, lần bị khiên chặn hay gạt, cú húc, lần mất máu hay hạ gục nào bị kể hai lần
  hoặc bị bỏ sót.
- **N5. Mất tin.** Đúng bảng ở mục 3.8, và nút bấm tới trễ vẫn tính, đúng một lần.
- **N6. Kín và chắc.** Đúng mục 3.6. Gói rác bị từ chối, input không bao giờ vượt mức một người lái được.
- **N7. Nhẹ.** Phòng 10 xe: dưới 11 kB/s xuống và 4 kB/s lên cho mỗi người, tính cả phần đầu gói. Kể cả khi cả mười người giữ mọi nút.
- **N8. Đọc đúng những gì đã ghi.** Hai đầu có cùng con số cho mọi gói tin.
- **N9. Phòng.** Vào bằng chơi nhanh, mã và link; mỗi phòng ở một sân; đủ người; đổi xe; rời đi; rớt mạng rồi vào lại; khác bản; không có
  server. Vào giữa trận đang đánh, dù đúng lúc nào, thì thấy và nghe đủ mọi thứ đang diễn ra ngay từ khung hình đầu.
- **N10. Tinh thể.** Mọi máy thấy đúng những cụm server còn giữ, nghe mỗi cụm vỡ đúng một lần, và không ai bị kéo lại vì một cụm đã mất. Người húc vỡ thì
  thấy ngay và đi tiếp. Người vào sau thấy đúng hiện trạng.

## 8. Kết quả đo (2026-12-28)

Mọi tiêu chí đạt, đo lại hết với bộ skill mới. 155 test Vitest (`wire`, `net`, `server`) và 4 test trình duyệt (`online.spec.ts`), trong đó
hai trình duyệt chơi chung một phòng trên server thật.

**Xe địch lệch bao nhiêu,** chỉ tính xe chạy nhanh hơn 6 m/s, mét:

| Đường truyền | Xe | Trung vị | 90% | 99% |
| --- | --- | --- | --- | --- |
| Server thật, đường xấu, 4 người | Bồn Cầu, Lavabo, Chảo, Thớt | 0.15 | 0.91 | 2.3 |
| Server thật, đường xấu, 4 người | Tủ Lạnh, Máy Giặt, Lò Vi Sóng, Lò Nướng | 0.11 | 0.74 | 1.9 |
| Server thật, đường xấu, 4 người | Nồi Cơm, Máy Xay, Bồn Cầu, Lavabo | 0.17 | 0.98 | 2.4 |
| Server thật, ping 60 ms, mất 0.5%, 4 người và 5 bot | Mỗi người một xe, bot đi đủ các kit còn lại | 0.02 | 0.26 | 0.64 |
| Mô phỏng, đường xấu | Bồn Cầu, Lavabo, Chảo, Thớt | 0.10 | 0.75 | 2.28 |
| Mô phỏng, đường xấu | Tủ Lạnh, Máy Giặt, Lò Vi Sóng, Lò Nướng | 0.08 | 0.65 | 1.83 |
| Mô phỏng, đường xấu | Nồi Cơm, Máy Xay, Lavabo, Máy Giặt | 0.10 | 0.79 | 2.15 |

"Server thật" là chương trình server và kết nối WebSocket thật, đi qua một trạm làm chậm và giữ gói trên cùng máy. Ba dòng đường xấu là trung
bình của 2–3 lần đo, mỗi lần 45 giây; từng lần thì cột 99% đi từ 1.8 tới 2.9 m, tùy lần đó mất gói nhiều hay ít. Phần lệch còn lại là do không
ai biết trước người khác sắp bẻ lái hướng nào, và một gói mất thì cả màn hình phải đoán thêm 0.2–0.7 giây.

**Skill di chuyển.** Người khác biết tin thì xe đã đi rồi, và chỗ này không sửa được. Trong 0.4 giây sau khi bấm, xe đó bị vẽ lệch, mét:

| Skill | Đường xấu: trung vị, 90% | Ping 60 ms: trung vị, 90% |
| --- | --- | --- |
| Tăng tốc thường của mọi xe | 0.4, 1.4 | 0.1, 0.4 |
| Húc (Máy Giặt, Máy Xay, Thớt có Nộ) | 0.3, 1.1 | 0.1, 0.3 |
| Bay (Lavabo, Nồi Cơm có Nộ) | 0.3, 1.3 | 0.1, 0.4 |
| Bật nhảy (Chảo, Lò Nướng có Nộ), đo lại ở bản 1.9 | 1.6, 4.2 | 0.4, 2.0 |

**Bẫy và vệt trên đường** (đo lại với bẫy ném): cái nào nằm đó quá 0.8 giây thì giống nhau tới 3 mm trên mọi màn hình trong 99% trường hợp,
kể cả ở đường xấu. Trong 0.8 giây đầu thì bẫy của chính mình có thể lệch: 1% tệ nhất lệch 0.3–0.4 m, vì máy mình đoán nó rơi trúng một chiếc
xe mà trên server chiếc xe đó đã ở chỗ khác.

**Phát trúng.** Người bắn thấy trúng, server có xác nhận không. Khoảng 1 000 phát mỗi dòng, đủ mười kit:

| Đường truyền | Thấy trúng, đúng là trúng | Trúng thật, người bắn thấy ngay |
| --- | --- | --- |
| Ping 60 ms, mất 0.5% | 98% | 100% |
| Ping 150 ms, mất 2% | 93% | 98% |
| Ping 250 ms, mất 2% | 83% | 96% |

Ở ping 250 ms thì thấp hơn bản cũ (88%), vì đạn của bộ skill mới bay chậm hơn: xe bị bắn có thêm thời gian để đổi hướng mà người bắn chưa
biết.

**Mỗi chuyện một lần.** Tám trận một phút ở đường xấu, mỗi trận tám xe khác kit, hai trận trong đó xe nào cũng có đủ vật phẩm, cộng cả bốn màn
hình. Chuyện của người khác (bắn, ném bẫy, bẫy mở, skill, vụ nổ, khiên chặn, cú húc, mất máu, hạ gục): 33 700 lần, sót 3, thừa 34. Của mình:
4 700, sót 1, thừa 87. Đo lại với bẫy ném; bản trước là 32 900 lần không sót, thừa 28, và 4 600 không sót, thừa 55.

- Bốn lần sót là một chuyện duy nhất, nhìn từ bốn màn hình: hai xe cùng bật khiên phản đạn đứng sát nhau, một viên đạn mang bẫy nảy qua
  lại và chạm cùng một khiên hai lần trong 5 tick. Hai lần chạm cách nhau dưới 0.5 giây được coi là một, nên chớp sáng thứ hai không hiện.
- Lần thừa là vì xe vừa bị hạ trước khi server biết nút bấm, hoặc vì server làm trễ quá nên máy người chơi đã coi như chưa có.
- Thừa của "bẫy mở": 13 trong 365 lần ở hai trận ai cũng có đủ vật phẩm, 0 trong 752 lần ở sáu trận thường. Đó là bẫy ném vào xe vừa bật
  khiên (mục 5): máy người chơi tưởng nó đã mở.

Phép đếm này đã tìm ra hai lỗi thật của **luật**, cả khi chơi offline, chỉ có khi xe bật khiên đang chạy nhanh. Đã sửa, có test giữ:

- Khiên Hơi Nước của Nồi Cơm gạt cùng một viên đạn tới 13 lần liền: gạt ra 0.1 m, xe chạy tới, lại chạm. Viên đạn dính trước mũi xe 0.2 giây.
- Vòm có Nộ của Tủ Lạnh, Máy Giặt, Lò Vi Sóng và Máy Xay để lọt đạn: xe chạy tới nên giữa hai nhịp mép vòm lướt qua viên đạn, và luật tưởng nó
  được bắn từ bên trong.

**Bẫy rơi** (đo ngày 2026-12-29, đường xấu, 12 trận, bốn màn hình): không cái nào bị bỏ sót. Xe mình chạm vào bẫy và bom hết giờ thì hiện đúng
nhịp, lệch trung vị 1 tick. Bom nổ vì xe khác, và xe khác bị trói, thì hiện trễ 13–14 tick, khoảng 0.23 giây.

Lần đo đầu lộ ra một lỗi: khoảng 1 170 tiếng nổ người chơi thấy thì 42 tiếng không có thật. Máy người chơi đoán xe khác sẽ chạm vào bom, trong
khi người lái xe đó đã kịp bẻ lái. Giờ máy người chơi chỉ tự cho nổ quả bom mà **chính nó** chạm vào hoặc đã hết giờ (`Hazard.only` trong
`guest.ts`). Đo lại: 1 trong khoảng 1 140.

**Sét, cùm và Hồi Chiêu Liên Tục** (đo ngày 2026-12-29, ping 150 ms, ba màn hình):

- Có người nhặt thì 0.8 giây sau mới giáng xuống, nên tin luôn tới trước. Sét và cùm hiện ra trên **mọi màn hình ở đúng tick của server**, mỗi
  xe một lần. Xe mình khựng lại ở đúng tick đó, chỗ đứng lệch server dưới 2 cm.
- Số máu mất hiện 5–25 tick sau, khi server báo. Cùm bật ra ở cùng một tick trên mọi màn hình.
- Người có Hồi Chiêu Liên Tục thấy bẫy, khiên và skill di chuyển ra ở đúng những tick như trên server.
- Một chỗ lệch nhỏ còn lại, chưa tới 0.2% số lần so sánh: ném cái bẫy thứ sáu thì cái cũ nhất biến mất, và trên máy người ném nó có thể biến
  mất sớm hơn server vài tick. Không ai thấy thừa hay thiếu bẫy nào khác.

**Lát bánh nổ** (đo ngày 2026-12-30, mô phỏng, bốn người đánh nhau và luôn có Nộ cho khiên, bốn màn hình). Máy người chơi tự cho lát bánh nổ,
không chờ server:

| Đường truyền | Lần nổ thấy trên các màn hình | Thừa: server không có | Sót | Lệch so với server |
| --- | --- | --- | --- | --- |
| Ping 60 ms, mất 0.5% | 3 668 | 8 (0.2%) | 0 | 95% trong 6 tick |
| Ping 150 ms, mất 2% | 5 449 | 74 (1.4%) | 29 (0.5%) | trung vị 2 tick, 95% trong 14 tick |

Để so: hơi của Nồi Cơm Điện, đã có từ trước, ở đường xấu thừa 0.5% và sót 7%. Chờ server nói thì không thừa lần nào, nhưng khi đó xe chạm vào
giáp văng ra trước, một ping sau mới thấy lát bánh nổ, nên giữ cách này.

Vì vậy **không cần tua ngược thời gian khi xét trúng đạn**, và **chưa cần WebTransport**.

**Đường truyền và máy chủ.** Lên 3.4 kB/s. Xuống 4.1 kB/s với 4 xe, 8.1 kB/s với 10 xe đủ mười kit, 8.7 kB/s khi cả mười người giữ mọi nút,
tính cả 46 byte đầu gói cho mỗi tin. Nhẹ hơn bản cũ chừng nửa kB/s: không còn tường và tia, và mỗi loạt có ít đạn hơn. Một phòng 10 người tốn
khoảng 11 ms CPU mỗi giây trên máy dev: luật 2, viết snapshot 8, đọc input 1, chưa tính phần của hệ điều hành.

**Đã thử và bỏ:**

| Cách khác | Vì sao không |
| --- | --- |
| Gửi snapshot mỗi 2 tick thay vì 3 | Lệch gần như cũ (1.73 so với 1.78 m), tốn thêm một nửa đường truyền |
| Gộp hai input vào một gói | Rẻ hơn 1.5 kB/s nhưng 1% tệ nhất tăng từ 1.54 lên 1.68 m |
| Báo cho máy khác input server vừa dùng, thay vì cái mới nhất nó có | 1% tệ nhất 1.86 thay vì 1.54 m |
| Kéo hình vẽ về chỗ đúng theo hàm mũ 0.1 giây | Lệch như nhau, nhưng mắt thấy giật: vận tốc nhảy 23 m/s thay vì 9 |
| Nhận ra cú nhảy thứ hai nhờ nó cách cú đầu hơn 8 tick | Đo với cú lướt của bản cũ: cú đầu đâm trúng ai thì cú sau tới sớm hơn thế, nên 1/12 số cú của người khác không được kể, và ở đường xấu 1/6 số cú của mình bị kể hai lần |
| Xe bật nhảy cũng nhảy thẳng khi lệch quá 2.5 m | Đúng chỗ sớm hơn 0.2 giây, nhưng trên màn hình người khác thì xe nhảy cóc |

**Hai lỗi chỉ lộ ra trên server thật:**

- Tắt phần đồng bộ của Colyseus (`patchRate = null`) *trước* khi đặt vòng lặp thì nó để lại một bộ đếm thứ hai trên cùng chiếc đồng hồ, và
  trận gần như đứng yên. Phòng giờ tự đo thời gian, và có test giữ (N1).
- Kết nối chết mà không báo đóng thì phần tự nối lại của Colyseus không hay biết. Trang giờ tự nối lại (N9).

**Hai lỗi chỉ lộ ra khi đếm từng chuyện trên bốn màn hình** (bản 1.2):

- Hai xe vừa đâm nhau thì server nhớ và chưa cho đâm tiếp. Máy người chơi không biết, nên vẽ thêm một cú húc không có thật. Giờ snapshot kể
  ra các cặp đó.
- Giữ nút skill thay vì bấm một cái: mỗi lần tính lại thì skill bắt đầu muộn hơn vài tick, và quá 8 tick thì bị coi là lần bấm thứ hai.

**Một lỗi chỉ lộ ra khi vào phòng đúng lúc** (sửa ngày 2026-12-28). Ai vào trận đúng lúc một chiếc Chảo đang phụt lửa thì trang đứng hình
luôn. Hiệu ứng hỏi ống xả nằm ở đâu, mà chiếc xe chưa được vẽ lần nào nên chưa biết. Giờ:

- Hình của một chiếc xe có mẫu xe ngay từ lúc được tạo ra, không đợi lần vẽ đầu (`CarView`).
- Một khung hình bị lỗi không còn làm dừng cả trận. Lỗi được ghi ra console một lần, rồi khung sau vẽ tiếp (`carryOn` trong `main.ts`).
- Test cho người mới vào giữa trận của cả mười xe, 300 lần, mỗi lần cách nhau 4 tick. Test trình duyệt bắt lỗi trên trang của mọi người chơi,
  không chỉ của người thứ nhất.

## 9. Thêm skill, hiệu ứng, sự kiện mới: các bước

1. Viết luật trong `src/game/` như thường. Thứ gì bay hay nằm trên sân thì lấy số bằng `nextThing(car)` của `car.ts`: server và máy người
   chơi sẽ đặt cùng một số cho cùng một viên đạn. Thứ sinh ra **sau đó** từ một thứ đang bay (bẫy mở ở nơi viên đạn của nó chạm) thì giữ sẵn
   số cho nó ngay lúc bắn (`sow` trong `projectiles.ts`): lúc nó sinh ra, mỗi máy có thể đã đếm khác nhau. Ngoại lệ là thứ xe tự để lại khi
   skill đang chạy, như từng đoạn vệt lửa: máy khác cũng tính ra nó, mà không biết xe đó đã làm ra bao nhiêu thứ. Số của nó phải tính từ
   tick và số xe (`layTrail` trong `pools.ts`).
2. Trừ máu và hồi máu chỉ qua hàm trong `damage.ts`. Máy người chơi tính trước với máu vô hạn, nên đừng để máu quyết định xe đi đâu.
3. Trường mới của xe, đạn, mìn, hiệu ứng, sự kiện: ghi vào `src/net/messages.ts`. TypeScript báo gần hết những chỗ còn thiếu. Chọn xem ai được
   biết: mọi người, hay chỉ chủ xe. Để ý số lớn nhất: `fix(v, 1000)` chỉ tới 32, `fix(v, 100)` tới 327. Hiệu ứng có `amount` lớn (số máu, số
   nhịp) thì thêm vào `LARGE`. **Mọi thứ luật nhớ từ tick này sang tick khác đều phải gửi,** kể cả khi không ai nhìn thấy (`pairs`, `grow` và
   `rest` của bẫy): máy người chơi bắt đầu tính lại từ snapshot, và quên cái gì thì đoán sai cái đó.
4. Sự kiện mà máy người chơi tự tính ra được: đặt tên cho nó trong `nameOf` của `desk.ts`, không thì nó bị kể hai lần. Chuyện không có số mà
   có thể lặp lại ngay thì phải đếm, như `skill`. `blocked` thì phải đi ngay sau sự kiện nói tên thứ bị chặn. Sự kiện giữa hai xe khác, hay
   tùy vào máu và giáp còn lại, thì để server nói (`mayTell` trong `guest.ts`). Sự kiện về một chỗ trên sân chứ không về chiếc xe ở đó (bẫy
   mở, bom nổ) thì thêm vào `PLACED`, không thì nó bị vẽ ở chỗ chiếc xe đang hiện. Skill phải giữ nút: người khác chỉ biết nút đang giữ khi
   `active > 0`, nên cho `active` chạy ngay từ lúc bắt đầu giữ.
5. Danh sách mới trong `World`: gửi trong `host.ts` cùng một câu nói khi nào phải báo lại, dọn ở `renew` khi xe đổi người lái, nhận và cho già
   đi trong `guest.ts`.
6. Xe mới có kit thì tự vào trận thử, vì `netplay.ts` dùng `lineUp`. Chạy
   `npx vitest run tests/unit/net.test.ts tests/unit/wire.test.ts`. Test đỏ ở N7 nghĩa là kit mới gửi quá nhiều.
   Hình và tiếng của nó cũng tự vào bài thử người mới tới giữa trận (N9, `manyCars.test.ts`).

## 10. Để sau

- **Chỗ đặt server** và tên miền. Chạy qua `https` thì kết nối tự chuyển sang `wss`.
- **Đuổi người treo máy**, giới hạn số phòng và số người từ một địa chỉ: khi mở cho người lạ vào.
- **Gộp hiệu ứng khi ping cao:** trên 250 ms thì cứ 6 phát thấy trúng có 1 phát trượt. Cần hơn thì tua ngược thời gian ở server.
- **Giấu xe tàng hình với máy khác:** giờ chỉ phần vẽ che nó (mục 3.6). Thôi gửi vị trí của nó thì bản hack không thấy được, nhưng máy khác
  cũng không đoán trước được lúc đâm phải nó hay lúc đạn trúng nó: mọi chuyện đó phải chờ server, trễ đúng một ping.
- **Chat, danh sách phòng, mời lại sau trận:** chưa có trong brief.
