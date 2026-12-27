# Mô hình 3D của xe (Car models)

Trạng thái: **đã làm thử trên 1 xe** (v1.0, 2026-12-27). Bồn Cầu đã có mô hình 3D đúng thiết kế và chạy trong game. Chín xe
còn lại vẫn là khối hộp, **chờ bạn đồng ý mới gen tiếp** vì mỗi xe tốn credit Tripo (mục 4.7). Kết quả kiểm ở cuối mục 9.

Brief yêu cầu "thử trên 1 xe trước khi làm hàng loạt", và nêu một rủi ro: không biết tách tháp pháo, bánh xe khỏi mô hình Tripo
có sạch không. Bản thử này trả lời: **tách sạch được**, nếu gen bằng Smart Mesh (mục 3.1).

Đọc kèm `skills.md` (ngắm, nắp, tàng hình) và `car-handling.md` (kích thước xe, camera).

Quy ước: mét, giây, độ. Trong game, x là bên phải xe, y là lên trên, z là phía mũi xe.

### Chỗ bạn chưa nói rõ, và lựa chọn trong bản này

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Làm mấy xe | 1 xe (Bồn Cầu), làm trọn từ ảnh tới trong game, rồi hỏi bạn | Brief và `CLAUDE.md` đều yêu cầu thử 1 xe và hỏi trước khi gen hàng loạt |
| Kiểu gen trên Tripo | **Smart Mesh P1** từ 4 góc nhìn, tối đa 7 500 tam giác, texture 2K | Smart Mesh ra mô hình gồm nhiều mảnh rời (Bồn Cầu: 67 mảnh), nên tách bánh, súng, nắp chỉ là gom mảnh, không phải cắt lưới |
| Màu của người chơi | **Vầng sáng màu người chơi dưới gầm xe**, cả xe hộp lẫn xe mô hình | Xe mô hình giữ màu thiết kế. Tô lại thân thì hỏng thiết kế; viền màu quanh từng mảnh thì rối mắt |
| Shader | Texture của Tripo, tự sáng 42%, viền đen 3.5 cm. Chưa có toon ramp và rim light | Hai thứ đó thuộc mốc 5. Texture vẽ sẵn sáng tối nên đã ra chất hoạt hình |
| Súng lúc nghỉ | Nằm ngang (thiết kế vẽ súng chếch lên 13°) | Game nâng súng theo góc ngắm. Súng chếch sẵn thì ngắm ngang mà nòng vẫn chĩa lên trời |
| Tháp pháo | Hai súng và đế của chúng quay quanh một trục ở giữa két nước | Thiết kế có hai đế súng riêng. Quay riêng từng đế thì hai nòng không cùng chĩa một hướng |
| Bồn Cầu dựng bằng khối cũ | Bỏ hẳn | Đã có mô hình thật |
| Đường đạn | Không đổi luật. Hình vẽ bắt đầu ở đầu nòng mô hình | Luật ở `skills.md` mục 3.2: đạn thật ra từ trục xe |

## 1. Tổng quan (Overview)

Mỗi xe có 4 ảnh thiết kế (trước, sau, trái, phải). Tripo dựng 4 ảnh thành mô hình 3D. Một công cụ trong repo cắt mô hình thành
các bộ phận có tên (thân, 4 bánh, tháp pháo, súng, nắp, tài xế) và ghi ra file GLB cho game. Game đọc file đó, thêm viền đen,
và cho từng bộ phận cử động theo trận đấu.

| Bước | Ai làm | Ở đâu | Ra gì |
| --- | --- | --- | --- |
| 1. Ảnh 4 góc | Bạn (đã có đủ 10 xe) | `Mockup-References/Cars/Views/<Xe>_{Front,Back,Left,Right}.png` | 4 ảnh PNG |
| 2. Gen | Claude, qua Tripo MCP | Tài khoản Tripo Studio của bạn | Mô hình trên Tripo, tốn credit |
| 3. Xuất | Claude, qua Tripo MCP | `assets/models/source/<id>.glb` | File gốc, không bao giờ sửa tay |
| 4. Rig | Claude | `tools/rigs/<id>.json` | Mảnh nào thuộc bộ phận nào |
| 5. Nướng | `npm run bake <id>` | `assets/models/<id>.glb` | File game đọc |
| 6. Trong game | Tự động | `src/render/carModel.ts` | Xe có `assets/models/<id>.glb` thì vẽ bằng mô hình, chưa có thì vẽ khối hộp |

`<id>` là id xe trong `data/cars.json`: `toilet`, `lavabo`, `pan`, `sink`, `refrigerator`, `washingMachine`, `microwave`,
`toaster`, `riceCooker`, `blender`.

## 2. Cảm giác hướng tới (Player fantasy)

Nhìn một cái là biết "xe bồn cầu có ông lái đeo kính". Xe phải sống: súng quay theo chuột, nắp sập xuống khi bật khiên, bánh
lăn và bẻ lái. Mười xe trên sân vẫn phân biệt được ai là ai nhờ vầng sáng màu dưới gầm.

## 3. Luật (Rules)

### 3.1 Gen trên Tripo

- Tải 4 ảnh lên rồi gọi `tripo_multiview_to_model` với đủ bốn mặt: `front`, `left`, `back`, `right`. Ảnh `<Xe>_Left.png` là
  mặt bên trái của xe (mũi xe quay về bên trái ảnh).
- Cài đặt: `family: smart_mesh`, `model_version: Nexus-v1.0-20260214` (Smart Mesh P1), `face_limit: 7500`, `texture: true`,
  `texture_quality: standard` (2K), `pbr: false`.
- Xem ảnh xem trước của Tripo, so với 4 ảnh thiết kế. Sai hình dạng thì gen lại (tốn credit lần nữa): hỏi bạn trước.
- Xuất bằng `tripo_export_model`: `format: glb`, `texture_size: 1024`. Lưu nguyên vẹn vào `assets/models/source/<id>.glb`.
- Gói Starter xuất được 45 mô hình mỗi tháng. Xuất không tốn credit.

File Tripo xuất ra bị nén (`EXT_meshopt_compression`, `KHR_mesh_quantization`), mũi xe hướng +x, cao khoảng 1 đơn vị. Game
không đọc thẳng file này.

### 3.2 Rig: mảnh nào thuộc bộ phận nào

`node tools/bake-car.mjs <id> --pieces` in ra từng mảnh rời: số tam giác, tâm, kích thước, theo tọa độ của file gốc. Dựa vào
đó viết `tools/rigs/<id>.json`:

```json
{
  "source": "Tripo Studio, Smart Mesh Nexus-v1.0-20260214, model <id trên Tripo>",
  "front": "+x",
  "parts": [
    { "name": "wheel.fl", "box": [[0.0, 0.0, -0.31], [0.26, 0.22, -0.2]] },
    { "name": "wheel.fr", "box": [[0.0, 0.0, 0.2], [0.26, 0.22, 0.31]], "like": "wheel.fl" },
    { "name": "gun", "parent": "turret", "box": [[-0.42, 0.77, -0.26], [0.25, 1.01, 0.26]], "origin": [-0.21, 0.81, 0], "level": 13 },
    { "name": "muzzle.0", "parent": "gun", "origin": [0.2, 0.92, -0.165] },
    { "name": "lid", "box": [[-0.17, 0.5, -0.05], [-0.11, 0.6, 0.05]], "origin": [-0.14, 0.405, 0], "extras": { "swing": 94 } }
  ]
}
```

| Trường | Nghĩa |
| --- | --- |
| `front` | Mũi xe trong file gốc: `+x`, `-x`, `+z` hoặc `-z` |
| `box`, `boxes` | Hộp theo tọa độ file gốc, `[[x, y, z nhỏ nhất], [x, y, z lớn nhất]]`. Mảnh nào có **tâm** nằm trong hộp thì thuộc bộ phận này. Một mảnh chỉ thuộc bộ phận đầu tiên nhận nó. Mảnh không ai nhận là thân xe |
| `parent` | Bộ phận nó gắn vào (súng gắn vào tháp pháo). Không ghi thì gắn vào xe |
| `origin` | Điểm bộ phận quay quanh, tọa độ file gốc. Không ghi thì lấy tâm các mảnh |
| `level` | Bộ phận đang chếch lên bấy nhiêu độ: xoay nó về nằm ngang quanh `origin` |
| `like` | Dùng lại mesh của bộ phận khác. Nằm bên kia xe thì quay ngược 180°, to nhỏ theo chiều cao mảnh gốc |
| `extras` | Số gửi kèm cho game, ví dụ nắp đóng bao nhiêu độ |

Bộ phận không có `box` chỉ là một điểm đánh dấu, như đầu nòng.

### 3.3 Nướng (`tools/bake-car.mjs`)

`npm run bake <id>` đọc file gốc và rig rồi ghi `assets/models/<id>.glb`:

- Giải nén, quay mũi xe về +z, đặt xe đứng trên mặt đất, tâm ở giữa.
- Phóng đều ba chiều, to nhất mà vẫn nằm trong dài × rộng × cao của xe trong `data/cars.json` (mục 4.1).
- Mỗi bộ phận thành một mesh riêng và một node có tên. Bốn bánh dùng chung một mesh.
- Giữ nguyên texture JPEG và nhãn "nội dung do AI tạo" mà Tripo ghi trong file.
- Kết quả là glTF 2.0 thường: không nén, không extension, số thực 32 bit.

`node tools/bake-car.mjs <id> --check` báo file game có còn khớp với file gốc và rig không. Test M1 cũng kiểm điều đó: sửa rig
mà quên nướng lại thì test đỏ.

### 3.4 Tên bộ phận và game làm gì với chúng

Game hiểu bộ phận qua **phần đầu của tên**. Tên lạ được coi là thân xe.

| Tên | Gắn vào | Game làm gì |
| --- | --- | --- |
| `body` | Thân (nghiêng khi vào cua, nhún khi tiếp đất) | Đứng yên so với thân |
| `wheel.fl`, `wheel.fr`, `wheel.rl`, `wheel.rr` | Gốc xe (không nghiêng theo thân) | Lăn theo quãng đường, `extras.radius` là bán kính. Bánh ở nửa trước xe bẻ lái tới 25°. `f` là trước, `r` là sau, `l` là trái, `r` cuối là phải |
| `turret…` | Thân | Quay ngang theo hướng ngắm. Ẩn khi có món đồ khổng lồ chờ trên nóc (vật phẩm Nộ) |
| `gun…` | Một `turret` | Ngẩng, chúi theo góc ngắm. Giật lùi 22 cm khi bắn |
| `muzzle.0`, `muzzle.1`… | Một `gun` | Đầu nòng. Bắn lần lượt theo thứ tự tên |
| `lid…` | Thân | Đóng xuống `extras.swing` độ khi xe bất tử |
| `driver…` | Thân | Thụp xuống 75 cm khi nắp đóng, ẩn hẳn khi nắp đóng được 80% |

Xe không có tháp pháo, nắp hay tài xế thì chỉ cần `body` và bốn bánh.

### 3.5 Hình ảnh trong game

- **Chất liệu.** Một material cho cả xe: texture của Tripo, không bóng loáng, tự sáng 42% để phía khuất nắng không bị đen.
- **Viền.** Mỗi mesh được nhân đôi ngay lúc tải: bản thứ hai phình ra 3.5 cm, màu đen, lộn mặt trong ra ngoài, nên chỉ lộ ra
  thành một đường viền. Hai bản nằm chung một mesh, nên có viền mà không tốn thêm draw call. Các đỉnh trùng chỗ được đẩy cùng
  một hướng, nên viền không rách ở cạnh sắc.
- **Màu người chơi.** Vầng sáng trên mặt đất quanh xe, rộng gấp rưỡi bóng xe, mờ dần khi xe bay lên. Cả 10 vầng sáng vẽ trong
  1 draw call.
- **Trúng đòn.** Cả xe trắng lên trong 0.09 giây, trừ bánh.
- **Tàng hình.** Người chơi thấy xe mình trong suốt, không có bánh. Người khác không thấy gì (luật ở `skills.md`).
- **Chưa có mô hình hoặc tải lỗi.** Xe vẽ bằng khối hộp cỡ thật, màu người chơi. Console ghi lý do. Game vẫn chạy.

## 4. Con số (Formulas)

### 4.1 Tỉ lệ

`tỉ lệ = nhỏ nhất của (rộng xe / rộng mô hình, cao xe / cao mô hình, dài xe / dài mô hình)`

Bồn Cầu: xe được phép 2.6 × 2.2 × 3.5 m (dài × rộng × cao). Mô hình gốc sau khi phóng: 2.60 × 1.99 × 3.26 m, vừa khít chiều dài.
1 đơn vị của file gốc = 3.271 m. Sau khi đặt súng nằm ngang, chỗ cao nhất của xe là 3.15 m.

### 4.2 Bồn Cầu sau khi nướng

| Bộ phận | Mảnh | Tam giác | Chỗ đặt (x, y, z) | Ghi chú |
| --- | --- | --- | --- | --- |
| `body` | 37 | 3 371 | 0, 0, 0 | Cao 2.26 m |
| `wheel.*` | 1 (vẽ 4 lần) | 196 | ±0.78, 0.34, 0.42 và ±0.79, 0.35, −0.75 | Bán kính 0.34 m trước, 0.36 m sau |
| `turret` | 6 | 262 | 0, 2.26, −0.89 | Trục quay ở giữa két nước |
| `gun` | 14 | 1 062 | 0, 2.65, −0.69 | Nòng dài 1.4 m tính từ trục |
| `muzzle.0`, `muzzle.1` | điểm | | ∓0.54, 2.70, 0.70 | Trái bắn trước |
| `lid` | 1 | 110 | 0, 1.32, −0.46 | Đóng 94° |
| `driver` | 5 | 1 592 | 0, 1.73, 0.09 | |

Tổng 7 181 tam giác vẽ ra, gấp đôi là 14 362 khi tính cả viền. File game nặng 611 628 byte (0.6 MB), trong đó texture chiếm
404 295 byte.

### 4.3 Đầu nòng ở đâu

Từ đầu nòng ngược về gốc xe, qua từng bộ phận nó gắn vào:

1. nhân với tỉ lệ của bộ phận,
2. nếu là súng: ngẩng lên theo góc ngắm đứng,
3. quay ngang theo góc xoay ghi trong file, cộng góc ngắm ngang nếu là tháp pháo,
4. cộng chỗ đặt của bộ phận.

Hàm `placeOf` trong `src/render/rig.ts` tính đúng như vậy. Test M9 so nó với chỗ Babylon thật sự đặt nòng súng, ở 8 hướng ngắm.

Bồn Cầu: ngắm ngang thì đầu nòng cao 2.70 m, ngẩng 15° thì cao 3.06 m.

### 4.4 Chi phí vẽ

| | Draw call | Tam giác |
| --- | --- | --- |
| Một xe mô hình | 5 (thân, tháp, súng, nắp, tài xế) | 14 362 |
| Bánh của mọi xe cùng loại | 1 | 392 mỗi bánh |
| Bóng, vầng sáng của mọi xe | 1 + 1 | |
| 10 xe cùng trong khung hình, 6 xe là Bồn Cầu, đang đánh nhau (đo) | nhiều nhất 56 | nhiều nhất 129 nghìn |
| Như trên nhưng toàn xe hộp (đo) | nhiều nhất 31 | nhiều nhất 50 nghìn |
| Cả 10 xe là mô hình (ước tính) | khoảng 80 | khoảng 190 nghìn |
| Ngân sách của brief | 150 | 300 nghìn |

### 4.5 Ngân sách mỗi xe (theo brief)

Tối đa 15 nghìn tam giác tính cả viền, tức 7 500 trong file. 1 material. Texture 1024². File dưới 1 MB. Test M2 kiểm cả bốn.

### 4.6 Dung lượng tải

Mỗi mô hình khoảng 0.6 MB. Đủ 10 xe là khoảng 6 MB, trong ngân sách 15 MB cho lần tải đầu của brief nhưng chiếm gần một nửa.
Mục 10 có cách giảm.

### 4.7 Credit Tripo

Theo bảng giá tham khảo đi kèm công cụ Tripo MCP (xem giá hiện hành trong Tripo Studio):

| Việc | Credit |
| --- | --- |
| Smart Mesh P1 từ 4 góc nhìn | 35 |
| Texture 2K | 10 |
| **Một xe** | **45** |
| Xuất GLB | 0, nhưng gói Starter chỉ xuất được 45 mô hình mỗi tháng |
| Chín xe còn lại | khoảng 405, và 9 lượt xuất |

Bồn Cầu đã dùng 1 lần gen và 1 lượt xuất. Số dư credit của tài khoản không đọc được qua MCP: xem trong Tripo Studio. Xe nào gen
ra sai hình phải gen lại thì tốn thêm 45.

## 5. Thông số chỉnh (Tuning knobs)

Chưa đưa vào bảng chỉnh trong game. Đây là hằng số trong code, đổi rồi tải lại trang:

| Số | Giá trị | Ở đâu |
| --- | --- | --- |
| Viền dày | 0.035 m | `OUTLINE`, `src/render/carModel.ts` |
| Tự sáng | 0.42 | `OWN_LIGHT`, cùng file |
| Súng giật | 0.22 m | `RECOIL`, cùng file |
| Tài xế thụp xuống | 0.75 m | `DUCK`, cùng file |
| Vầng sáng đậm | 0.6 | `GLOW`, `src/render/carView.ts` |
| Bẻ lái bánh trước | 25° | `FRONT_WHEEL_ANGLE`, `src/render/carBody.ts` |
| Nắp đóng | 94° | `extras.swing` trong `tools/rigs/toilet.json` (cần nướng lại) |
| Kích thước xe | theo xe | `size` trong `data/cars.json` (cần nướng lại) |

## 6. Trường hợp biên (Edge cases)

- **Để nhầm file Tripo chưa nướng vào `assets/models/`:** trình đọc từ chối ("bake the model first"), xe đó vẽ khối hộp. Test
  M1 và M6 báo đỏ.
- **Sửa rig, đổi kích thước xe hoặc sửa công cụ mà quên nướng lại:** test M1 báo đỏ.
- **Hộp trong rig không trúng mảnh nào, hoặc `parent` không tồn tại:** công cụ nướng dừng và nói rõ bộ phận nào.
- **Đổi xe giữa trận** (phím 1–0, sau này là vật phẩm Hoán Đổi): thân cũ bị gỡ sạch, thân mới dựng từ khuôn. Khuôn không mất.
- **Món đồ khổng lồ chờ trên nóc:** tháp pháo và súng ẩn đi. Món đồ đặt theo chiều cao nóc **không tính súng**.
- **Va chạm không đổi:** vẫn dùng khối đơn giản theo `data/cars.json`. Mô hình phải nằm trong khối đó (M3), nên luật camera
  của `car-handling.md` vẫn đúng. Súng có dựng thẳng đứng cũng chỉ cao 4.08 m, thấp hơn đường ngắm của camera (5.2 m, chỉnh
  thấp nhất là 4.5 m).
- **Đạn:** luật vẫn bắn từ trục xe ở độ cao 3.25 m. Vệt đạn trên màn hình bắt đầu ở đầu nòng mô hình (cao 2.70 m, lệch 0.54 m
  mỗi bên) rồi nhập vào đường bay thật trong 14 m đầu, như `skills.md` đã ghi.
- **Tháp pháo quay 90°:** một chân đế súng thò ra trước két nước. Chỉ xấu, không ảnh hưởng luật.
- **Bánh không đổi màu được** vì bánh của mọi xe cùng loại vẽ chung một lượt: lúc chớp trắng bánh giữ nguyên, lúc tàng hình
  bánh ẩn.
- **Shader biên dịch muộn:** kiểu mesh mới cần shader mới. Game vẽ thử mọi kiểu (mô hình thường, trắng, trong suốt, bánh)
  trước khi trận bắt đầu. Thiếu một kiểu thì xe biến mất một khung hình khi lần đầu cần tới nó. Test M8 kiểm.

## 7. Mạng (Networking)

Mô hình chỉ là hình ảnh ở máy người chơi. Không thêm gì vào trạng thái trận, không thêm gói tin, không đổi `src/game/`. Server
không tải mô hình. Hướng ngắm, nắp đóng, tàng hình và trúng đòn đã được đồng bộ theo `skills.md`; mô hình chỉ đọc chúng. Hai
máy vẽ cùng một xe có thể lệch nhau vài khung hình ở độ giật của súng và độ nhún của thân: những thứ đó không ảnh hưởng luật.

## 8. Phụ thuộc (Dependencies)

- `design/game-brief.md`: ngân sách hiệu năng, 10 xe, phong cách.
- `design/systems/car-handling.md`: kích thước xe và luật camera. `design/systems/skills.md`: ngắm, nắp, tàng hình, trúng đòn.
  `design/systems/items.md`: món đồ khổng lồ trên nóc.
- Tripo Studio qua MCP (skill `tripo-studio-mcp`), tài khoản Starter của bạn.
- `meshoptimizer` (chỉ công cụ nướng dùng, không vào game). Game tự đọc GLB bằng `src/render/glb.ts`, không cần
  `@babylonjs/loaders`.
- Code: `src/render/glb.ts` (đọc file), `outline.ts` (viền), `rig.ts` (tên bộ phận và phép tính), `carModel.ts` (xe mô hình),
  `carBody.ts` (xe hộp), `carView.ts` (nghiêng, nhún, bóng, vầng sáng).

## 9. Tiêu chí nghiệm thu (Acceptance criteria)

### Vitest

- **M1. Đủ và đúng.** Mỗi mô hình thuộc một xe trong `data/cars.json`, có file gốc và rig. File game giống từng byte với thứ
  công cụ nướng tạo ra từ file gốc và rig.
- **M2. Ngân sách.** Không quá 7 500 tam giác trước viền, một ảnh JPEG không quá 1024 điểm ảnh, file dưới 1 MB.
- **M3. Vừa xe.** Đứng trên mặt đất (lệch dưới 1 cm), ở giữa (lệch dưới 2 cm), nằm trong kích thước xe và vừa khít ít nhất một
  chiều. Súng dựng thẳng đứng vẫn thấp hơn 4.25 m: đường ngắm của camera đi qua điểm cao 5.2 m trên xe, chỉnh thấp nhất là 4.5 m.
- **M4. Bộ phận.** Có thân và đúng bốn bánh ở bốn góc, bánh có bán kính và đứng trên mặt đất, hai bánh cùng trục quay mặt ra
  ngoài. Súng gắn trên tháp pháo và nằm ngang (lệch dưới 2°). Đầu nòng ở phía trước tháp. Nắp biết đóng bao nhiêu độ.
- **M5. Bồn Cầu.** Hai nòng, trái bắn trước, cao 2.5–3.3 m. Quay tháp 90° thì nòng sang phải, 180° thì ra sau. Ngẩng súng thì
  nòng cao lên và thụt vào.
- **M6. Đọc file.** Từ chối file Tripo chưa nướng và file không phải GLB. Trục x là bên phải: cần gạt nước của Bồn Cầu nằm bên
  phải két nước như thiết kế.
- **M7. Viền.** Gấp đôi số đỉnh và tam giác, bản ngoài màu đen, cách bản trong đúng 3.5 cm, hướng ra ngoài ở hơn 97% số đỉnh,
  lộn mặt. Khối lập phương có cạnh sắc thì mỗi góc đi theo đường chéo, không rách.
- **M9. Cử động** (Babylon chạy không màn hình). Mỗi bộ phận có hình là một mesh, bánh gắn vào gốc xe, phần còn lại gắn vào
  thân. Đầu nòng trên hình trùng với chỗ game tính ở 8 hướng ngắm. Bắn thì súng giật lùi dọc nòng. Có món đồ khổng lồ thì tháp
  và súng ẩn. Nắp sập xuống phía trước, tài xế thụp xuống rồi ẩn. Bốn bánh lăn tới, chỉ bánh trước bẻ lái, đúng 25°. Trúng đòn
  thì trắng, tàng hình thì trong suốt và mất bánh. Đổi xe thì không sót mesh nào. Chiều cao nóc không tính súng. Bộ phận bị
  xoay hoặc phóng to trong file thì game cũng xoay và phóng đúng như vậy.

### Playwright (game thật trong trình duyệt)

- **M2.** 10 xe đánh nhau (6 xe là Bồn Cầu) không quá 150 draw call và 300 nghìn tam giác. Thêm một xe mô hình tốn đúng 5
  draw call.
- **M8.** Bồn Cầu vẽ từ mô hình: két nước trắng, lốp cao su, dưới gầm là ánh sáng màu người chơi (cam cho mình, xanh cho bot).
  Xe chưa có mô hình vẫn là khối hộp màu người chơi, cũng có vầng sáng. Xe mô hình bị bắn, tàng hình rồi đóng nắp: không shader
  nào được biên dịch sau khi trận bắt đầu.
- **S12** (của `skills.md`, đo lại). Bật khiên vẫn thấy xe: độ tương phản trên lưng xe còn hơn 40% so với lúc chưa bật.

### Trên máy thật và với người thật

- **M10. Hiệu năng.** 10 xe đánh nhau, 6 xe là mô hình: vẫn trong ngân sách của brief.
- **M11. Giống thiết kế.** Bạn nhìn xe trong game và thấy đúng là xe trong 4 ảnh thiết kế.

### Kết quả (2026-12-27)

| Tiêu chí | Kết quả |
| --- | --- |
| M1–M7, M9 | Đạt trong Vitest (21 test về mô hình; cả bộ 185 test) |
| M2, M8, S12 | Đạt trong Playwright (4 test về mô hình; cả bộ 33 test) |
| Test có bắt được lỗi không | Cố tình làm hỏng 80 chỗ, từng chỗ một, trong bản sao của dự án (63 ở tầng luật và file, 17 ở tầng hình ảnh). Lần đầu test bỏ sót 2 chỗ: bộ phận bị xoay trong file, và xe mất bánh. Đã thêm kiểm cho cả hai và chạy lại hai chỗ đó: giờ cả 80 chỗ đều bị bắt |
| M10 | Máy dev (RTX 4060 Ti, 1080p), 20 giây mỗi lượt, đo xen kẽ có và không có mô hình: gần như mọi khung hình dưới 17 ms ở cả hai. Có mô hình thì GPU mỗi khung hình trung vị 1.6–1.8 ms (không có: 1.3–1.4 ms), CPU 1.1–1.2 ms (không có: 0.9–1.1 ms). Không shader nào biên dịch muộn trong 1 500 nhịp đổi qua cả 10 xe. **Chưa kiểm** trên card tích hợp |
| M11 | **Chờ bạn xem.** Mình đã so 4 mặt của mô hình với 4 ảnh thiết kế và thấy khớp; các chi tiết phát sáng xanh trong ảnh thì trên mô hình chỉ là màu vẽ, chưa tự sáng |

Chưa kiểm: trình duyệt khác ngoài Chromium, card tích hợp, và mắt của người khác ngoài mình.

## 10. Để sau

- **Chín xe còn lại:** Lavabo, Chảo, Bồn Rửa, Tủ Lạnh, Máy Giặt, Lò Vi Sóng, Lò Nướng Bánh, Nồi Cơm Điện, Máy Xay. Chờ bạn đồng
  ý về credit. Mỗi xe cần rig riêng và một lần xem bằng mắt.
- **Toon ramp, rim light, chi tiết tự phát sáng** (lõi lục giác, đèn): mốc 5. Cần thêm một texture đánh dấu chỗ phát sáng.
- **Giảm dung lượng tải:** nén lưới và dùng texture WebP hoặc KTX2 có thể đưa mỗi xe từ 0.6 MB xuống khoảng 0.2–0.3 MB (ước
  tính, chưa thử). Làm khi đủ 10 xe.
- **Xe hỏng dần:** khói đã có. Mô hình móp méo hay rơi mảnh thì chưa. Các mảnh rời của Smart Mesh hợp để làm mảnh văng khi nổ.
- **Bánh chớp trắng:** cần bỏ vẽ chung một lượt, tốn thêm 4 draw call mỗi xe. Chỉ làm nếu chơi thử thấy thiếu.
- **Bảng chỉnh trong game** cho viền, tự sáng, vầng sáng: khi làm toon shader.

## 11. Thêm một xe: các bước

1. Gen và xuất theo mục 3.1 (hỏi trước về credit), lưu `assets/models/source/<id>.glb`.
2. `node tools/bake-car.mjs <id> --pieces`, viết `tools/rigs/<id>.json` theo mục 3.2. Bánh trước trái viết trước, ba bánh còn
   lại `like` nó.
3. `npm run bake <id>`. Đọc bản in: kích thước có trong giới hạn không, mỗi bộ phận có đúng số mảnh không.
4. `npm run dev`, mở `http://localhost:5173/?car=<id>&bots=0`: xoay chuột quanh xe, lái, bắn, bật khiên, tàng hình.
5. `npm run test:unit`: M1–M4, M6, M7 tự áp dụng cho mọi mô hình trong thư mục. Thêm test riêng cho xe đó kiểu M5.
6. `npm run build` rồi `npm run test:e2e`.
