# Gói Claude Design cho Junk Battle

Claude Code tạo được Claude Design bằng công cụ Artifact, khi mục "Claude Artifacts" trong Settings của Orca đang bật (mặc định tắt; bật xong phải mở session mới). Gói này là nguyên liệu cho việc đó, hoặc để bạn tự mang sang claude.ai:

| File | Là gì |
| --- | --- |
| `design-system.md` | Design system lấy từ giao diện đang chạy: màu, chữ, khung, thành phần, bố cục, nội dung |
| `prompt.md` | Hai prompt để dán: 1) tạo design system, 2) vẽ các màn hình của game |
| `refs/01-sanh-chon-xe.jpg` | Sảnh, chọn xe, bảng miêu tả |
| `refs/02-sanh-choi-mang.jpg` | Sảnh khi chọn Chơi mạng |
| `refs/03-cai-dat.jpg` | Trang Cài đặt |
| `refs/04-hud-trong-tran.jpg` | HUD trong trận trên Mặt Trăng |
| `refs/05-concept-xe-bon-cau.jpg` | Concept bốn mặt của xe Bồn Cầu, cho phong cách nhân vật |
| `refs/06-vat-pham.jpg` | Trang Vật phẩm: bảng lớn, tiêu đề, icon |

## Cách dùng

1. Mở https://claude.ai/artifacts/design.
2. Tải lên `design-system.md` và sáu ảnh trong `refs/`.
3. Dán **Prompt 1** trong `prompt.md` → được design system. Lưu nó làm design system của dự án.
4. Dán **Prompt 2** → được các màn hình: bảy màn đang có và ba màn đề xuất (tải, bảng điểm, kết thúc trận).
5. Muốn đưa kết quả về game thì gửi Claude Code link hoặc file xuất ra; đổi màu và chữ phải sửa cả `src/ui/style.css`.

Ảnh chụp ngày 2026-12-30, sau khi đổi sang khung neon và bộ icon mới.
