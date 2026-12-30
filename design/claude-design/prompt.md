# Prompt cho Claude Design

Mở https://claude.ai/artifacts/design, tải lên `design-system.md` và sáu ảnh trong `refs/`, rồi dán từng prompt dưới đây.
Prompt 1 tạo design system. Prompt 2 dùng design system đó để vẽ các màn hình.

---

## Prompt 1: Design system

```
Tạo design system cho "Junk Battle", game bắn nhau bằng xe trong đấu trường 3D, chạy trên trình duyệt (desktop, chuột và bàn phím).
Xe là đồ gia dụng có tài xế (bồn cầu, lavabo, chảo, thớt, tủ lạnh, máy giặt, lò vi sóng, lò nướng bánh, nồi cơm điện, máy xay),
hình hoạt hình viền mực kiểu anime. Mọi chữ trên giao diện là tiếng Việt có dấu.

Dùng đúng file design-system.md đính kèm: màu, chữ Chakra Petch, khung bảng kính tối góc vát với hai góc sáng cyan, nút cam,
quy tắc "cyan = đang chọn / của mình, cam = để bấm / gây đau". Ảnh trong refs/ là giao diện đang chạy thật; giữ phong cách của chúng,
chỉ làm cho gọn và đẹp hơn, không đổi hướng.

Trang design system cần có:
1. Bảng màu: nền và chữ, màu có nghĩa, màu 12 loại vật phẩm, 10 màu người chơi. Ghi mã hex và tên token.
2. Thang chữ với mẫu chữ tiếng Việt thật ("Bồn Cầu", "Vào trận", "Phao Thông Cống", "Hạ 0, bị hạ 0").
3. Khung bảng ở năm trạng thái: thường, mờ, đang chọn, nguy hiểm, HUD.
4. Thành phần, mỗi cái ở mọi trạng thái (thường, rê chuột, đang chọn, tắt, focus bàn phím): nút chính, nút phụ, công tắc hai/ba lựa chọn,
   tab, chip, thanh so sánh, thanh trượt, ô tích, thẻ sân, thẻ xe, dòng skill có phím, ô skill HUD (sẵn sàng / đang hồi có số giây /
   có vật phẩm với quầng màu), thanh máu mười vạch (đầy / dưới 35% chuyển cam / vừa mất máu), đồng hồ tốc độ, biển tên trên đầu xe,
   tin hạ gục (viền cyan khi mình hạ, viền cam khi mình bị hạ), biển ROOTED!.
5. Bộ biểu tượng nét trắng cho bốn loại skill (tấn công, bẫy, phòng thủ, di chuyển) và phím (chuột trái, chuột phải, Q, E, Shift).
6. Token xuất ra dạng biến CSS, khớp tên với file (--ink, --panel, --raised, --line, --text, --soft, --accent, --cyan, --good, --bad, --warn).

Không thêm tiền tệ, cấp độ, sao, cửa hàng hay nâng cấp: game không có những thứ đó.
```

---

## Prompt 2: Các màn hình của game

```
Dùng design system Junk Battle vừa tạo, vẽ các màn hình sau ở 1920×1080 (và kiểm tra ở 1366×768). Nền phía sau giao diện là
cảnh 3D của game: lấy từ ảnh refs/ hoặc để một khối nền tối có ghi "cảnh 3D". Xe ở giữa sảnh là mô hình 3D thật trong game,
nên chỉ cần để chỗ và dùng ảnh refs/05 làm hình tạm.

MÀN HÌNH ĐANG CÓ (làm lại cho đẹp, giữ bố cục):
1. Sảnh – Đấu với bot (ảnh refs/01). Trên: logo "Junk Battle", tab Sảnh / Vật phẩm / Điều khiển / Cài đặt, nút lớn "Vào trận" góc phải.
   Trái (330px): công tắc Đấu với bot / Chơi mạng, chọn sân (Mặt Trăng, Sao Mộc, Đảo Dung Nham), thanh "Số bot trên sân" 0–9,
   "Bot làm gì" (Đứng yên / Chạy vòng / Đánh trả), ô tích "Cho vật phẩm và bẫy rơi".
   Giữa: xe đang chọn, dòng gợi ý "Kéo để xoay xe. Bấm một skill để xem thử".
   Phải (420px): tên xe, chip vai trò và hạng, hai câu miêu tả, sáu thanh so sánh (Máu, Hỏa lực, Tầm bắn, Tốc độ, Tăng tốc, Sức húc),
   công tắc Skill / Khi nhặt vật phẩm, bốn dòng skill có phím và số liệu.
   Dưới: mười thẻ xe với tên và vai trò.
2. Sảnh – Chơi mạng (ảnh refs/02): ô tên, ô mã phòng, nút tạo phòng; khi đã vào phòng thì có link mời, mã phòng to và danh sách
   người chơi với xe họ lái. Nút lớn là "Chơi nhanh", hoặc "Vào phòng ABCDE" khi được mời.
3. Cài đặt (ảnh refs/03): Âm lượng, Độ nhạy chuột, Đảo trục dọc của chuột, Đèn neon tỏa sáng (tắt đi nếu máy chạy chậm),
   Giảm chuyển động (góc nhìn đứng yên, không rung).
4. Vật phẩm (ảnh refs/06): bảng giải thích từng vật phẩm với màu của nó (Nộ Cấp 1, Nộ Cấp 2, Bẫy, Khiên, Tăng tốc, Hồi Chiêu Liên Tục, Sét Đánh,
   Trói Chân Tất Cả, và bốn bẫy rơi: bom, kẹo cao su, dây, xích).
5. Điều khiển, mỗi dòng là phím (vẽ như nút bàn phím) và việc nó làm: W/S ga; phanh và lùi · A/D bẻ lái ·
   Space drift (giữ khi đang cua, nhả khi khói đổi màu để tăng tốc) · Chuột nhìn và ngắm · Chuột trái bắn, giữ để bắn liên tục ·
   Chuột phải hoặc Q đặt bẫy · E khiên · Shift lao nhanh · R gỡ kẹt (dừng xe rồi bấm) · Esc tạm dừng và về sảnh.
6. HUD trong trận (ảnh refs/04): trái dưới là xe của mình (hình, tên, "Hạ 0, bị hạ 0", thanh máu "40 / 100"); phải dưới là đồng hồ
   tốc độ "15 m/s" và bốn ô skill (một ô đang hồi "12", một ô có vật phẩm phát sáng); tâm ngắm giữa; vài biển tên trên đầu bot;
   một tin hạ gục. Vẽ thêm trạng thái máu thấp (khung cam) và biển ROOTED!.
7. Tạm dừng: chính là sảnh, nút lớn đổi thành "Chơi tiếp".

MÀN HÌNH ĐỀ XUẤT (game chưa có, đánh dấu rõ là "đề xuất"):
8. Màn hình tải: logo, thanh tiến độ, một mẹo chơi.
9. Bảng điểm giữ phím Tab: tên, màu người chơi, xe, số lần hạ, số lần bị hạ, độ trễ mạng.
10. Kết thúc trận: người thắng, bảng xếp hạng, nút "Chơi lại" và "Về sảnh".

Quy tắc: không thêm tiền, cấp độ, sao, cửa hàng hay nâng cấp. Chữ tiếng Việt có dấu, không bị cắt ở 1366×768.
Mỗi màn hình kèm ghi chú ngắn: thành phần nào của design system được dùng.
```
