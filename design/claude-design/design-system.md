# Junk Battle — Design System (UI)

Lấy từ giao diện đang chạy trong game (`src/ui/style.css`, `src/render/palette.ts`, `design/systems/ui.md`), ngày 2026-12-30.
Ảnh chụp thật nằm trong `refs/`. Mọi con số ở đây là con số trong code; đổi ở đây thì đổi cả code.

## 1. Tinh thần

Game đua xe bắn nhau trong đấu trường 3D, xe là đồ gia dụng (bồn cầu, chảo, tủ lạnh…), hình hoạt hình viền mực kiểu anime.
Giao diện thì **ngược lại với thế giới**: thế giới rực màu và vui nhộn, còn giao diện là **bảng kính tối, góc vát, gọn như buồng lái**,
để xe và hiệu ứng nổi lên trên nó.

- **Bảng kính tối, góc vát, hai góc sáng** (trên trái và dưới phải).
- **Xanh cyan = đang chọn, của mình.** **Cam = thứ để bấm, và thứ gây đau.** Không dùng hai màu này cho việc khác.
- Màu của **vật phẩm** và của **người chơi** là màu riêng, giữ nguyên ở mọi nơi.
- Không nút giả: game chưa có tiền, nâng cấp, cấp độ, sao, cửa hàng, nên giao diện không có chúng.
- Chữ tiếng Việt có dấu đầy đủ, mọi chỗ.

## 2. Màu

### Nền và chữ

| Token | Giá trị | Dùng cho |
| --- | --- | --- |
| `--ink` | `#06121d` | Nền trang, viền chữ (stroke) của chữ trên HUD |
| (nền bảng) | `#061a30` → `#030e1c` → `#07294a`, 95% | Nền bảng kính, nằm trong SVG của khung |
| `--raised` | `#0f3450` | Chip mờ, ô nổi |
| (nút phụ) | `#12466a` → `#0a2b47`, viền `#2f86b0` | Nút phụ, lựa chọn chưa chọn |
| `--line` | `#2a6d95` | Viền bảng, thanh cuộn |
| `--text` | `#f1fbff` | Chữ chính |
| `--soft` | `#a9cbdd` | Chữ phụ, nhãn |
| (nền thanh đo) | `#020b14` | Rãnh của thanh so sánh |

### Màu có nghĩa

| Token | Giá trị | Nghĩa |
| --- | --- | --- |
| `--cyan` | `#5fe3ff` | Đang chọn, của mình, viền sáng của khung (quầng `#0e9dff`), thanh so sánh (gradient từ `#1587c4`) |
| (cyan sáng) | `#d2fbff` | Góc sáng của khung đang chọn |
| `--accent` | `#ff7a2c` | Nút chính, chip vai trò, tin bị hạ, máu thấp |
| (nút chính) | gradient `#ff9a2e` → `#f0640f` → `#c93a02`, viền vàng `#ffd046` có quầng, chữ trắng | Nút lớn "Vào trận" |
| (vạch vàng) | `#ffb21e` | Chỉ trang trí ở góc khung |
| `--good` | `#7fe05e` | Máu, điều tốt |
| `--bad` | `#ff5a4a` | Lỗi, nguy hiểm |
| `--warn` | `#ffd23f` | Cảnh báo |

### Màu vật phẩm (`KIND_COLORS`)

| Vật phẩm | Màu |
| --- | --- |
| Nộ Cấp 1 (đồ khổng lồ) | `#ff3b4e` đỏ |
| Bẫy | `#c266ff` tím |
| Khiên | `#ffc933` vàng |
| Tăng tốc | `#37e08b` xanh lá |
| Nộ Cấp 2 (tuyệt chiêu) | `#ff8a1f` cam |
| Bẫy rơi: bom / kẹo cao su / dây / xích | `#ff4a2e` / `#ff86cb` / `#e6b873` / `#a9bfec` |
| Hồi Chiêu Liên Tục (đồng hồ báo thức) | `#2fe0ff` |
| Sét Đánh | `#5f8bff` (lõi `#ffffff`, `#c3d8ff`) |
| Trói Chân Tất Cả | `#c4f52e` |

### Màu người chơi (`PLAYER_COLORS`, 10 người, kề nhau thì khác xa nhau)

`#ff5a36` `#2fa8ff` `#ffd23f` `#35d07f` `#c45cff` `#ff6fb5` `#19d3c5` `#ff9d2e` `#8a7dff` `#b6e34b`

### Màu thế giới (để giao diện không đè lên nó)

Mực viền nhân vật `#171a2b`. Mặt đất xám tím `#868b9b`, dốc nhảy cam đất `#d9a05b`, neon tường `#59d5ff`, dung nham `#f0641f`.
Trời Mặt Trăng tím đỏ đậm. Đèn cột vật phẩm là những cột sáng dọc màu của vật phẩm.

## 3. Chữ

- **Chakra Petch** (OFL, có dấu tiếng Việt), đậm 500 / 600 / 700, file nằm sẵn trong game. Dự phòng: `'Segoe UI', system-ui, sans-serif`.
- Cỡ gốc **15px / 1.42**, đậm 500.

| Vai trò | Cỡ | Đậm |
| --- | --- | --- |
| Logo "Junk **Battle**" (chữ Battle màu cam) | 30px | 700 |
| Tên xe trên bảng miêu tả | 27px | 700 |
| Nút lớn, tiêu đề bảng (h2) | 22px | 700 |
| Tab trên cùng (Sảnh, Vật phẩm…) | 16px | 600 |
| Chữ thường | 15px | 500 |
| Nhãn, số liệu, chip, biển tên | 13–14px | 600 |
| Số trên HUD: tốc độ 38px, giây hồi trong ô skill 25px, máu 16px | | 700, số đều (`tabular-nums`) |
| Thông báo lớn giữa màn hình | 40–46px | 700 |
| Mã phòng chơi mạng | 34px | 700 |

**Chữ trên HUD** phải đọc được trên mọi màu: đậm 700, viền mực `-webkit-text-stroke: 5px #06121d` vẽ dưới chữ (`paint-order: stroke fill`).
Chữ khác trên HUD có bóng `0 1px 2px #000a, 0 0 6px #0006`.

## 4. Hình khối

- **Khung:** SVG trong `assets/ui/`, cắt chín phần (`border-image`), viền sáng có quầng xanh `#0e9dff` tràn ra ngoài.
  - `board`: bảng lớn của trang Vật phẩm, Điều khiển, Cài đặt. Góc vát to có dải kim loại, vạch vàng trái trên và phải dưới, khối cyan nhỏ.
  - `frame`: bảng trong sảnh. Vát ở góc trên trái và dưới phải, hai góc đó sáng.
  - `card` / `card-on`: thẻ xe thường / đang chọn. `hud` / `hot`: khung HUD thường / máu thấp (cam).
  - `row`: một hàng trong bảng. `button` / `button-on`: nút và lựa chọn thường / đang chọn. `plate`: tiêu đề, lục giác có ô biểu tượng bên trái.
  - `play`: nút chính, lục giác nghiêng cam viền vàng.
- **Ô icon** (skill, vật phẩm): bát giác, viền mảnh với bốn góc dày (`rim.svg` làm mặt nạ, màu là `--edge`), nền là màu của món pha rất tối.
- **Icon vật phẩm:** ba sắc độ của một màu: màu chính, nửa màu, và gần trắng cho chỗ sáng. Nộ Cấp 1 lửa, Trap Khổng Lồ bẫy gấu, Khiên Vàng khiên,
  Siêu Tốc mũi tên, Nộ Cấp 2 ba quả đạn, Hồi Chiêu đồng hồ có mũi tên vòng, Sét Đánh tia sét vào vòng ngắm, Trói Chân bánh xe bị khóa, rồi bom, vũng kẹo,
  dây thừng, ổ khóa có xích.
- **Khoảng cách:** bậc 4 / 7 / 10 / 14 / 16 / 24px. Lề trang 24px.

## 5. Thành phần

| Thành phần | Mô tả |
| --- | --- |
| **Nút chính** (`.play`) | Lục giác cam viền vàng phát sáng, chữ trắng 22px đậm, hai mũi tên bên phải, rộng tối thiểu 230px. Góc trên phải, có ở mọi trang của sảnh. Chữ đổi theo lúc: "Vào trận", "Chơi tiếp", "Chơi nhanh", "Vào phòng ABCDE" |
| **Nút phụ** (`.plain`) | Khung `button`, chữ 600 |
| **Công tắc hai lựa chọn** | Hai nút liền nhau, cái đang chọn nền cyan chữ tối ("Đấu với bot / Chơi mạng", "Skill / Khi nhặt vật phẩm", "Đứng yên / Chạy vòng / Đánh trả") |
| **Tab** | Chữ `--soft`, đang chọn thì chữ `--text` và gạch dưới cyan |
| **Chip** | Vai trò xe: cam, chữ tối. Hạng: `--raised`, chữ sáng |
| **Thanh so sánh** (`.meter`) | Cao 6px, rãnh `#020b14`, gradient cyan. Xe thấp nhất vẫn còn 1/4 thanh |
| **Thanh trượt, ô tích** | Thanh cyan, ô tích cyan với dấu tích tối |
| **Thẻ sân** | Ảnh sân, tên đậm, một dòng miêu tả; đang chọn thì viền cyan |
| **Thẻ xe** (dải dưới) | Hình xe chụp từ mô hình 3D, tên, vai trò; đang chọn thì `card-on` |
| **Dòng skill** | Biểu tượng trắng trong ô, tên đậm, câu miêu tả, dòng số liệu màu cyan, phím ở góc phải (chuột trái/phải, Q, E, Shift) |
| **Ô skill HUD** (`.face`) | 60×60, ô icon bát giác, nền `#0c3a57`, viền cyan, biểu tượng 38px. Đang hồi: xám, số giây to ở giữa. Có vật phẩm: viền và quầng sáng màu vật phẩm, thanh thời gian 6px dưới ô |
| **Thanh máu HUD** | Mười vạch, chữ "40 / 100" đậm có viền mực, phần vừa mất trắng một lúc rồi rút. Dưới 35% máu thì cả khung chuyển `hot` |
| **Đồng hồ tốc độ** | Cung cyan ngả cam, số to "15 m/s"; đầy ở 1.8 lần tốc độ tối đa; cung mỏng bên trong là drift |
| **Tâm ngắm** | Chia bốn phần |
| **Biển trên đầu xe** | Tên bot/người, thanh máu màu người chơi, dòng trạng thái màu vật phẩm ("Tăng tốc", "Khiên - Miễn không chế") |
| **Tin hạ gục** | Viền cyan khi bạn hạ được xe, viền cam khi bạn bị hạ |
| **Biển ROOTED!** | Cam, đậm 20px |

## 6. Bố cục

**Sảnh** (cũng là màn hình tạm dừng), lưới ba cột + một hàng:

```
[ logo ] [ Sảnh | Vật phẩm | Điều khiển | Cài đặt ]                [ NÚT LỚN ]
[ cài đặt trận 330px ] [ xe 3D thật ở giữa, kéo để xoay ] [ miêu tả xe 420px ]
[ mười thẻ xe                                                                  ]
```

**HUD:** trái dưới là xe của mình (hình, tên, số lần hạ, máu); phải dưới là đồng hồ tốc độ và bốn ô skill; giữa là tâm ngắm; trên đầu
mỗi xe là biển tên. Không có gì ở trên cùng trừ tin hạ gục.

Màn hình phải vừa 1920×1080, 1366×768, 1280×720. Hẹp hơn 1060px thì xếp dọc và cuộn.

## 7. Nội dung

- **Mười xe** (tên, vai trò): Bồn Cầu (Đa năng), Lavabo (Quấy rối), Chảo (Áp sát), Thớt (Phục kích), Tủ Lạnh (Đỡ đòn), Máy Giặt (Khống chế),
  Lò Vi Sóng (Bắn từ xa), Lò Nướng Bánh (Bắn tỉa), Nồi Cơm Điện (Kìm chân), Máy Xay (Cận chiến).
- **Bốn skill mỗi xe:** Tấn công (chuột trái), Bẫy (chuột phải / Q), Phòng thủ (E), Di chuyển (Shift).
- **Ba sân:** Mặt Trăng, Sao Mộc, Đảo Dung Nham.
- **Sáu số so sánh:** Máu, Hỏa lực, Tầm bắn, Tốc độ, Tăng tốc, Sức húc.
- **Cài đặt:** Âm lượng, Độ nhạy chuột, Đảo trục dọc của chuột, Đèn neon tỏa sáng, Giảm chuyển động.
- Lời ngắn, nói thẳng, xưng "bạn".
