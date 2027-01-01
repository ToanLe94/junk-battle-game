# Giao diện: sảnh, chọn xe, HUD (UI)

Trạng thái: **đã code** (v1.0, 2026-12-30), chờ bạn xem. Theo yêu cầu của bạn: hoàn thiện giao diện, có sảnh, chọn xe, bấm vào xe thì có miêu
tả. Hai ảnh bạn gửi được dùng thế này: ảnh thứ nhất (bảng kính tối, góc vát, xanh và cam) cho phong cách, ảnh thứ hai (sảnh của một game
robot) chỉ cho cách sắp xếp chung của thể loại: nhân vật ở giữa, dải lựa chọn ở dưới, nút vào trận ở góc trên bên phải.

## 1. Phong cách

- Bảng kính xanh đậm, góc vát, viền sáng như đèn neon, theo ảnh mẫu trang Vật phẩm bạn gửi (2026-12-30). Khung là hình SVG trong `assets/ui/`,
  cắt chín phần (`border-image`) nên vừa mọi kích thước. `board` cho trang lớn (Vật phẩm, Điều khiển, Cài đặt), `frame` cho bảng trong sảnh,
  `card` cho thẻ xe, `hud` và `hot` cho HUD, `row` và `button` cho hàng và nút, `heading` là tên lớp của tiêu đề (hình `plate`).
- **Mười hai icon vật phẩm** (`ITEM_ICONS` trong `src/ui/icons.ts`) vẽ ba sắc độ: màu của món, nửa màu đó, và `--lit` cho chỗ sáng. Cùng một
  hình dùng trong bảng, trong miêu tả xe, trên nhãn ở sân và trên đồng hồ hồi chiêu. Màu lấy từ `KIND_COLORS`, không theo ảnh mẫu: ở ảnh đó
  Kẹo Cao Su (bẫy, phải tránh) có cùng màu tím với Trap Khổng Lồ (món nên nhặt).
- **Năm mươi hình skill** (`src/ui/skillIcons.ts`) cùng ba sắc độ đó. Nhìn dáng là biết loại: khiên viền đôi có thứ làm ra nó ở giữa, bẫy nằm trong
  vũng, tăng tốc có mũi tên chỉ sang phải. Ô đang chạy hay được cường hóa chỉ còn một màu, nên chỗ sáng nào nằm trên hình khác phải có khe hở
  hoặc viền khoét quanh nó.
- `--tile`, `--edge`, `--lit` phải là màu đơn: icon tô bằng chính các màu đó, và SVG không nhận gradient của CSS.
- **Xanh** là thứ đang chọn hoặc của mình. **Cam** là thứ để bấm, và thứ gây đau. Màu của vật phẩm và của người chơi giữ như cũ.
- Chữ: Chakra Petch (giấy phép OFL, có đủ dấu tiếng Việt), nằm sẵn trong `assets/fonts/`, không tải từ ngoài.

## 2. Sảnh

Sảnh cũng là màn hình tạm dừng. Bốn trang: **Sảnh**, **Vật phẩm**, **Điều khiển**, **Cài đặt**. Nút lớn góc trên bên phải có ở mọi trang.

| Chỗ | Có gì |
| --- | --- |
| Trái | Đấu với bot hay Chơi mạng. Kiểu chơi (vòng đấu hay luyện tập), sân, số bot, bot làm gì, vật phẩm. Chơi mạng thì có tên, mã phòng, tạo phòng; trong phòng thì có link mời và danh sách ai đang lái xe nào |
| Giữa | Xe đang chọn, là xe 3D thật. Kéo để xoay |
| Phải | Miêu tả xe: vai trò, hạng, cách chơi, sáu thanh so sánh, bốn skill với phím và số liệu, và mỗi vật phẩm làm gì cho xe đó |
| Dưới | Mười xe. Bấm là chọn |

- **Nút lớn làm gì:** "Vào trận" khi mới vào, "Chơi tiếp" khi đang tạm dừng, "Chơi nhanh" khi chọn Chơi mạng, "Vào phòng ABCDE" khi được mời.
- **Bấm một skill thì xe ở giữa diễn thử.** Xe đó đứng trong một thế giới riêng, chạy đúng luật của trận (`src/showroom.ts`), nên đổi số trong
  `data/` là màn diễn đổi theo. Trận đang tạm dừng không bị ảnh hưởng.
- **Hình nhỏ của mười xe** chụp từ chính mô hình lúc mở game (`GameView.portraits`), nên đổi mô hình thì hình tự đổi.
- **Số liệu** trong bảng tính từ `data/` (`src/ui/carStats.ts`). Hỏa lực = sát thương × số viên ÷ thời gian hồi, nếu mọi viên đều trúng. Thanh của
  xe cao nhất đầy, của xe thấp nhất còn một phần tư, vì thanh rỗng trông như bằng không.
- **Vai trò và câu miêu tả** nằm ở `role` và `text` trong `data/cars.json`. Câu nào nói "nhất sân" thì có test canh: đổi số làm câu đó sai là test đỏ.

### Chưa có, và vì sao

Tiền, nâng cấp, cấp độ, sao và cửa hàng trong ảnh mẫu không đưa vào: game chưa có các luật đó, và để nút giả thì người chơi bấm vào không được gì.

## 3. HUD

Vị trí mọi thứ giữ như cũ, chỉ đổi hình:

- Góc trái dưới: hình xe, tên, số lần hạ, thanh máu chia mười vạch. Dưới 35% máu thì cả khung chuyển cam.
- Góc phải dưới: đồng hồ tốc độ (đầy ở 1.8 lần tốc độ tối đa, tức mức của skill lao), cung mỏng bên trong là drift. Bốn ô skill nền tối, biểu tượng
  sáng khi sẵn sàng, xám khi đang hồi.
- Tâm ngắm chia bốn phần. Tin hạ gục có viền xanh khi bạn hạ được xe, viền cam khi bạn bị hạ. Biển ROOTED! màu cam.
- Vòng đấu: dòng trên cùng, đếm ngược, cảnh báo ngoài vòm, "Đang xem …" và bảng điểm (`src/ui/roundBoard.ts`, `rounds.md` mục 3).
- **Bản đồ nhỏ** (`src/ui/minimap.ts`), góc trái trên: hướng đang nhìn là phía trên. Có mặt đất, dung nham, vòm đang co, vòng đứt là cỡ kế tiếp, vật phẩm và
  bẫy. Xe địch chỉ hiện khi ở gần (24 m) hoặc đang thấy được, xe tàng hình thì không. Món cả sân và món vàng ở xa thì nằm ở mép bản đồ.
- Vũ khí nhặt, giáp, bùa và Hoán Đổi: `items.md` mục 13.5.

## 4. Tiêu chí

- Sảnh vừa màn hình 1920×1080, 1366×768 và 1280×720, không bảng nào đè bảng nào. Hẹp hơn 1060 điểm thì xếp dọc và cuộn.
- Bấm vào xe nào thì bảng bên phải nói về đúng xe đó. Mười hình nhỏ khác nhau và không hình nào trống.
- Xe diễn được cả bốn skill và năm bản có vật phẩm của cả mười xe, không rời chỗ, diễn xong thì dọn sạch.

Test: `tests/unit/lobby.test.ts`, `tests/e2e/menu.spec.ts`, `tests/e2e/online.spec.ts`.

## 5. Thêm một thứ mới

- **Xe mới:** thêm `role` và `text` vào `data/cars.json`. Hình nhỏ, thanh so sánh và màn diễn tự có.
- **Lựa chọn mới:** `src/settings.ts`, rồi trang "Cài đặt" trong `src/ui/menu.ts`.
- **Trang mới:** `PAGES` trong `src/ui/menu.ts`.
