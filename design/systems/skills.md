# Skill, sát thương và hiệu ứng (Skills and combat)

Trạng thái: **đã code** (v5.7, 2026-12-30). Bản 5.0 viết lại bộ skill của chín xe theo tài liệu bạn gửi
(`Mockup-References/Cars/Define-Skills-9-Cars.docx`, dưới đây gọi là "tài liệu kỹ năng"). Bồn Cầu không có trong tài liệu đó nên giữ nguyên.
Bản 5.1 làm hai việc bạn yêu cầu sau đó: **bẫy không mở tại chỗ xe nữa, mà mở ở nơi viên đạn của nó chạm** (mục 3.6), và Nộ Chùm của Bồn Cầu
mạnh lên, 7 ST mỗi viên. Bản 5.2 thêm luật cho **sân hở** của Sao Mộc: ai đẩy xe khác xuống cũng được tính hạ gục, mìn và bẫy rơi ra ngoài sàn
thì mất (3.1, 3.5, 3.6). Bản 5.3: **bẫy rơi** từ trên trời cũng lấy máu và trói xe (`items.md` mục 10). Bản 5.4: **Hồi Chiêu Liên Tục** rút
mọi hồi chiêu xuống 0.5 giây, **Sét Đánh** lấy máu và **Trói Chân Tất Cả** trói mọi xe khác (`items.md` mục 11). Không số nào của skill đổi.
Bản 5.5 theo yêu cầu của bạn: **Bồn Cầu có Nộ mạnh hơn** (vòng xoáy, phao to gấp ba, quả cầu nước, xả nước tàng hình), và khiên có Nộ của
Lavabo, Tủ Lạnh, Nồi Cơm Điện, Máy Xay **hất, hút hoặc giữ xe ở gần** (3.7, 3.8, 3.12). Skill thường không đổi số nào. Bản 5.6 cũng theo yêu
cầu của bạn: **Giáp Vỏ Bánh Mì có Nộ** là bảy lát bánh khổng lồ xoay quanh xe, lát nào bị bắn hay bị chạm thì bật ra và nổ (3.7); **lò xo của
Chảo** nằm dưới đuôi xe, chỉ nhả khi bấm `Shift`, và bật xe lên cao 8 m (3.8). Bản 5.7 cũng vậy: **Khiên Xoáy Nước có Nộ** của Máy Giặt hút
xe ở gần vào rồi hất văng ra xa, không lấy máu (3.7).
Khung 4 ô skill, hệ hiệu ứng, máu, sát thương và bot có từ các bản trước. Kết quả kiểm ở cuối mục 9. Còn thiếu: ba người chơi thử.

Vật phẩm rơi làm một skill mạnh lên trong 10 giây: `items.md`. Từng skill trông và nghe ra sao: `effects.md`.

| Tài liệu kỹ năng | Trong game | Chi tiết |
| --- | --- | --- |
| Tấn công thường, Nộ cấp 1, Nộ cấp 2 (Ultimate) | Nộ đến từ vật phẩm nhặt được. Hai vật phẩm của ô tấn công đổi tên thành **Nộ Cấp 1** (món đồ khổng lồ) và **Nộ Cấp 2** (chiêu cuối) | `items.md` 3.4, 3.5 |
| "Khi có Nộ" của bẫy, phòng thủ, di chuyển | Ba vật phẩm còn lại: Trap Khổng Lồ, Khiên Vàng, Siêu Tốc | `items.md` 3.6–3.8 |
| Bẫy kích hoạt bằng projectile | Bấm trap thì một viên đạn bay ra theo tâm ngắm, và nó chạm vào đâu thì bẫy mở ở đó. Tài liệu ghi bẫy mở tại chỗ xe: bạn đã bỏ điều đó | mục 3.6 |
| Phòng thủ là `E`, di chuyển là `Shift` | Như cũ | mục 3.2 |
| Mỗi bẫy có hiệu ứng mặt đất riêng | Chín kiểu mặt đất khác nhau, mép bẫy có vòng màu của chủ | `effects.md` 3.12 |

Đọc kèm `car-handling.md`: lái, đâm xe (mục 3.6) và các hàm để skill đẩy, kéo, hất xe (mục 3.10) nằm ở đó, ở đây không
chép lại.

**Số liệu ở đây từ đâu ra.** Tài liệu kỹ năng tả skill bằng lời, không ghi con số nào. Mọi con số của chín xe là số khởi điểm: chọn theo
vai trò ghi trong tài liệu ("cận chiến / sát thương cao", "tấn công tầm xa"…), rồi chỉnh cho mười xe ngang nhau khi bot lái
(mục 4.5). Số của Bồn Cầu giữ như bản 2.0. Tất cả còn chờ người chơi thử.

Quy ước: đơn vị là mét, giây. "Nhịp" là một bước mô phỏng, 1/60 giây. ST = sát thương. "Có Nộ" là đang có vật phẩm cho ô đó.

### Chỗ tài liệu chưa nói rõ, và lựa chọn trong bản này

Chưa thích điểm nào thì đổi điểm đó: phần lớn là một con số trong `data/` hoặc một dòng luật.

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Tên skill | Tên tiếng Việt trong tài liệu kỹ năng. Bản có Nộ của bẫy, khiên, di chuyển cùng tên, thêm "(Nộ)" | Nhìn màn hình là tra được trong tài liệu |
| Bồn Cầu | Giữ nguyên cả bốn skill. Riêng Nộ Chùm mạnh lên theo yêu cầu của bạn: 7 ST mỗi viên thay vì 5 | Tài liệu chỉ có chín xe. Với 5 ST, Nộ Chùm yếu hơn hẳn Nộ Cấp 2 của các xe khác (`items.md` 4.2) |
| Viên đạn mang bẫy bay thế nào | Thẳng theo tâm ngắm, 60 m/s, xa nhất 28 m. Trúng xe thì xe đó mất thêm 4 ST | Bay thẳng thì nhìn đâu rơi đó. Tầm bằng Phao Thông Cống của Bồn Cầu |
| Viên đạn trúng thẳng một xe | Bẫy mở ngay dưới xe đó và bung đủ rộng tức thì, không chờ loang | Bắn trúng mà xe kia chạy thoát trước khi bẫy kịp loang thì trông như lỗi |
| Viên đạn bay hết tầm mà không chạm gì | Bẫy mở trên mặt đất ngay bên dưới chỗ đó | Bẫy là vùng trên mặt đất, và đã bấm thì phải có bẫy |
| Khiên với viên đạn mang bẫy | Khiên chặn đạn: không có bẫy. Khiên gạt đạn: bẫy mở ở nơi viên đạn rơi sau đó. Khiên phản đạn: viên đạn quay lại, bẫy mở ở chỗ nó rơi và thuộc về xe có khiên | Viên đạn mang bẫy cũng là projectile, nên "chặn" và "phản ngược trở lại" trong tài liệu áp dụng cho cả nó |
| Bẫy có hại chủ không | Không | Ném sát chân mình để chặn kẻ đuổi theo vẫn là một cách dùng |
| "Hấp thụ sát thương từ projectile" (Tủ Lạnh, Lò Nướng) | Đỡ hộ 35 ST, của mọi đòn và từ mọi phía. Cạn thì vỡ | Một con số, hiện luôn trên màn hình. Mỗi loại đòn một luật thì không ai nhớ |
| "Giảm sát thương từ projectile" (Máy Giặt) | Bớt 60% của mọi sát thương | Như trên |
| Khiên trước mũi và khiên quanh xe | Khiên trước mũi (Chảo, Lò Vi Sóng, Thớt) 3 giây. Khiên quanh xe (Lavabo, Máy Xay, Nồi Cơm) 2 tới 2.5 giây | Che mọi phía mà lâu bằng nhau thì hơn hẳn |
| Khiên Chảo có Nộ: "phản ngược trở lại theo hướng bắn ban đầu" | Đạn quay lại đúng đường nó đã bay tới | Đúng lời tài liệu. Kẻ bắn đã chạy đi chỗ khác thì thoát |
| Giáp Vỏ Bánh Mì có Nộ: "phản lại projectile về phía đối thủ" | Đạn bay về chỗ kẻ bắn đang đứng lúc đó | Đúng lời tài liệu, và khác hẳn khiên của Chảo |
| Mái vòm, khối băng, vòng xoáy, lốc sinh tố | Là một quả cầu quanh xe, chặn mọi thứ **bay từ ngoài vào**. Bắn từ bên trong thì lọt. Luồng phun hình nón đi qua được | Phải có cách phá: áp sát vào trong |
| Mái vòm Lò Vi Sóng "chuyển hóa thành năng lượng" | Nửa số ST bị chặn cộng vào vụ nổ lúc vòm tắt, nhiều nhất 25 | Không có mức trần thì đỡ một món đồ khổng lồ là trả lại quá nhiều |
| Khiên Hơi Nước có Nộ "khi bị tấn công thì xả hơi" | Mỗi lần trúng đòn thì nổ hơi ra quanh xe, nhưng sau đó 0.8 giây mới nổ lại được | Súng bắn 4 phát mỗi giây sẽ làm nó nổ liên tục |
| Quả bóng, cơn lốc, con dao khổng lồ (di chuyển có Nộ của Máy Giặt, Máy Xay, Thớt) | Chạm là đủ, không cần đâm mạnh. Vẫn lái, vẫn bắn, vẫn dùng skill khác | Luật chung: không skill nào của mình khóa skill khác của mình |
| Máy Xay hất "sang hai bên", Máy Giặt và Thớt "hất văng" | Máy Xay hất ngang rồi chạy tiếp giữa đám xe. Hai xe kia hất văng về phía trước | Đúng lời tài liệu |
| "Bay lên không trung" (Lavabo, Nồi Cơm) | 3 giây ở độ cao 6.5 m và 7 m trên mặt đất. Đi ngang được, mũi xe theo tâm ngắm. Đạn vẫn trúng | Bay qua được bẫy và vật cản, nhưng không phải là bất tử |
| "Liên tục nhảy" (Chảo), "nhiều cú nhảy liên tiếp" (Lò Nướng) | Mỗi lần bấm một cú, đáp xuống 0.25 giây là bấm tiếp được. Chảo bật cao và xa hơn hẳn, Lò Nướng đáp xuống sớm hơn nên nhảy được nhiều cú hơn | Trước bản 5.6 Chảo tự nảy suốt 3.5 giây. Bạn đã đổi: chỉ bấm `Shift` thì lò xo mới nhả |
| "Sợi cơm kéo bánh xe xuống", "bong bóng lớn bao quanh đối thủ" | Trói 1.3 giây và 1 giây, thêm vào làm chậm | "Gần như không thể di chuyển trong thời gian ngắn" |
| Luồng phun của Nộ Cấp 2 kéo dài bao lâu | Lavabo, Tủ Lạnh, Máy Giặt, Máy Xay: giữ chuột để phun, nhiều nhất 3 giây một lượt. Lò Vi Sóng, Nồi Cơm: bấm một cái, dồn 0.5 giây rồi tự phụt ra | "Liên tục phun nước" khác với "tích tụ áp suất rồi bật nắp" |
| Bão Tuyết đóng băng bao lâu | 1 giây, rồi 2.5 giây miễn khống chế như mọi khống chế. Trong lúc đó vẫn bị chậm | "Đóng băng đối thủ trong thời gian ngắn". Không có luật miễn thì đứng yên cho tới chết |
| Viên cơm khổng lồ có nổ lan không | Không. Chỉ xe trúng bị dính, chậm 50% trong 3 giây | "Khi trúng đối thủ, viên cơm dính chặt vào xe" |
| Âm thanh cũ không còn dùng | 18 file chuyển vào `assets/audio/unused/`, không xóa | Bạn đã trả credit cho chúng |

Yêu cầu ngày 2026-12-29 của bạn (Bồn Cầu mạnh hơn, khiên có Nộ của bốn xe) cũng có chỗ chưa nói rõ. Bản 5.5 đã chọn:

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| "Kẻ địch sẽ bị hút vào vòng xoáy và văng ra" | Bồn Cầu Khổng Lồ vỡ thành vòng xoáy rộng 12 m, đứng 0.9 giây: hút mọi xe địch trong đó vào, nhấc lên, cuốn quanh tâm, rồi hất thẳng ra ngoài. Sát thương như cũ (22 ST, lan 8 ST), vòng xoáy tự nó không lấy máu | Bạn muốn skill mạnh hơn bằng hút và hất, không phải bằng máu |
| Trap có Nộ "to hơn" | Phao to gấp ba (trước là gấp đôi), và bắt xe có mép trong 5.5 m (trước là 3.9 m) | Hình to mà tầm bắt như cũ thì người chơi chạy qua "trong" cái phao mà không dính |
| "Tàn hình" | 3 giây. Người khác không thấy xe, tên, máu, hào quang; tâm ngắm không bắt dính; bot không thấy. Còn dấu vết: vòng gợn nước dưới xe, những gì xe bắn ra, và xe lóe trắng 0.25 giây khi trúng đòn. Xe vẫn trúng đạn, vẫn va chạm | Không còn dấu vết nào thì không ai chống được. Còn dấu vết thì người tinh mắt vẫn bắn trúng |
| Người lái thấy gì khi tàng hình | Xe mình mờ đi, kèm chữ "Tàng hình" và số giây | Phải thấy xe mới lái được |
| Khiên của Bồn Cầu có Nộ: "hắt văng ra xa (chỉ có hiệu ứng hút và đẩy)" | Quả cầu nước 3 giây: vẫn bất tử và bật đạn như Đậy Nắp có Nộ trước đây, thêm: hút xe địch có mép trong 6 m vào với 7 m/s, chạm quả cầu thì văng ra | Đúng lời bạn. Hút yếu và gần hơn Máy Xay (8 m, 8 m/s): hút là sở trường của Máy Xay |
| Chén đĩa của Lavabo "bay ra xung quanh, va chạm các xe ở gần" | Khiên hết giờ thì chén đĩa văng ra: mọi xe địch trong 8 m bị đẩy văng, không mất máu | Xét từng cái đĩa trúng ai thì người bị đẩy không hiểu vì sao. Một vòng 8 m thì nhìn là biết |
| Nồi Cơm Điện: "gần hết thời gian, bong bóng hơi sẽ phát nổ và đẩy" | Bong bóng phồng lên trong 1.1 giây cuối, hết giờ thì nổ: đẩy văng mọi xe địch trong 7 m, không mất máu. Vẫn xả hơi 4 ST mỗi lần trúng đòn như trước | Hai vụ nổ khác nhau: một cái trả đòn, một cái báo trước rồi mới nổ |
| Nồi Cơm Điện không Nộ: "shield dày hơn" | Chỉ đổi hình: hơi dày và cao hơn. Luật như cũ | Bạn nói về hiệu ứng |
| Máy Xay: "đẩy mạnh hơn nữa", "hút vào và hắt văng", "không làm mất máu" | Lốc hút xe địch có mép trong 8 m vào với 8 m/s, chạm lốc thì văng. Bỏ 6 ST mỗi giây và lực đẩy đều của bản cũ | Đúng lời bạn |
| Tủ Lạnh: "chạm vào băng thì bị đóng băng trói chân giống như trap" | Xe địch có mép trong 2 m bị trói bánh 1.2 giây, bằng Bẫy Chén Đĩa Bẩn. Vẫn bắn được, sau đó miễn khống chế 2.5 giây | "Giống như trap" là trói bánh (`root`), không phải khóa cả skill (`freeze`) như Bão Tuyết |
| Mục 3 (Lò Nướng Bánh) | Bị cắt giữa chừng trong tin nhắn đó. Bạn đã gửi lại, và bản 5.6 làm theo: xem bảng dưới | |
| Dòng "Xe máy giặt" | Cũng bị cắt giữa chừng. Bạn đã gửi lại, và bản 5.7 làm theo: xem bảng dưới | |

Yêu cầu ngày 2026-12-30 của bạn (giáp bánh mì của Lò Nướng Bánh, lò xo của Chảo). Bản 5.6 đã chọn:

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| "Nhiều lát bánh mì nướng khổng lồ xoay quanh xe" | Bảy lát, cách mép xe 1.2 m. Đó cũng là số lần nổ nhiều nhất trong 4 giây của giáp | Còn mấy lát là còn nổ được mấy lần: nhìn là biết |
| "Va chạm hoặc tấn công vào giáp" | Mép xe địch vào trong 1.2 m là chạm. Mọi đòn mà giáp đỡ được cũng tính: đạn, phao, viên đạn mang bẫy, món đồ khổng lồ, luồng phun. Đạn **vẫn bật về** chỗ kẻ bắn như trước | Tài liệu kỹ năng cho giáp này bật đạn, và bạn không bảo bỏ |
| "Bánh mì sẽ bật ra và phát nổ" | Chỉ lát ở phía bị chạm bật ra rồi nổ. Hai lát nổ cách nhau ít nhất 0.6 giây | Súng bắn 4 phát mỗi giây sẽ ăn hết giáp trong chưa đầy hai giây |
| "Đối thủ trong phạm vi" | Mọi xe địch có mép trong 6 m, tính từ lát bánh nổ | Nổ ở đâu thì tính từ đó |
| "Bị đẩy lùi và giảm tốc độ trong thời gian ngắn" | Đẩy 16 m/s (xe vừa), chậm 40% trong 1.5 giây. **Không lấy máu** | Bạn chỉ nói đẩy và chậm. Muốn có máu thì tăng `splash` |
| Người lái nhìn đường qua giáp | Lát bánh của xe mình vẽ nhỏ và thấp hơn (2 m thay vì 2.5 m). Luật thì như nhau | Lát bánh to che mất đường |
| Lò xo "nên hiện ở dưới đít xe" | Có Nộ là thấy ngay: lò xo cam nén chặt dưới đuôi xe, rung nhẹ. Bấm thì nó duỗi ra đẩy xe lên, treo dưới đuôi lúc bay, rồi nén lại khi xe đáp xuống | Thấy lò xo nén lại là biết bấm được |
| "Chỉ khi click shift mới nhả" | Một lần bấm một cú. Giữ phím thì không nhảy tiếp | Đúng lời bạn |
| "Tăng độ cao khi nhảy lên cao hơn nữa" | Cao 8 m (trước là 3 m), gấp đôi Lò Nướng Bánh. Xa 40 m (trước là 28 m), và hồi 0.25 giây thay vì 1.8 giây | Bay lâu hơn mà xa như cũ thì chậm hơn cả chạy thường. Và giờ phải bấm từng cú, nên hồi lâu thì mỗi lần đáp xuống lại phải chờ |

Yêu cầu ngày 2026-12-30 của bạn cho Máy Giặt. Bản 5.7 đã chọn:

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| "Những player ở gần sẽ bị hút vào" | Hút xe địch có mép trong 8 m, 8 m/s: đúng số của Máy Xay | Hai cơn lốc cùng một luật thì học một lần là biết cả hai |
| "Hắt văng ra xa" | Chạm lốc (mép trong 2.5 m, tức đúng 4 m từ tâm xe) thì văng 22 m/s với xe vừa | Như Máy Xay, mạnh hơn quả cầu nước của Bồn Cầu |
| "Chỉ có hiệu ứng hút và đẩy không làm mất máu" | Không ST. Bỏ lực đẩy đều 8 m/s của bản cũ | Đúng lời bạn |
| Đạn bắn vào khiên | **Vẫn bị gạt lệch đi 40°** ở mép 4 m như trước | Tài liệu kỹ năng cho khiên này gạt đạn, và bạn không bảo bỏ |

Các lựa chọn cũ của luật chung và của Bồn Cầu, vẫn như vậy:

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Đang bị khống chế thì dính thêm khống chế nữa | Cái sau không có tác dụng. Hết cái đầu mới bắt đầu 2.5 giây miễn | Nếu cho chồng thì hai bẫy cạnh nhau thành trói gấp đôi |
| Bất tử chặn những gì | Sát thương, làm chậm, bỏng và khống chế. Không chặn lực đẩy | Đang bất tử mà vẫn dính trói thì mở nắp ra là chết. Bị xe nặng húc văng thì vẫn hợp lý |
| Bị trói thì làm được gì | Vẫn bắn, đặt bẫy, bật khiên. Chỉ không dùng được skill di chuyển | Người bị trói vẫn còn việc để làm |
| Phao rơi ở đâu | Đúng chỗ tâm ngắm chỉ, dù là mặt đất, vật cứng hay xe. Trong 28 m không có gì thì rơi ở 28 m | Nhìn đâu rơi đó, không phải tự canh góc ném |
| Phím trap | Chuột phải hoặc `Q` | Brief dành chuột phải cho vũ khí nhặt, nên vũ khí nhặt dùng chuột trái, thay súng tới khi hết đạn (`items.md` mục 13) |
| Bấm sớm | Bấm trước khi hồi xong tối đa 0.15 giây vẫn tính | Không để phím bị "nuốt" |
| Ai bắn mìn thì mìn nổ | Đạn của ai cũng được, kể cả chủ. Chưa kích hoạt thì chỉ vỡ, không hại ai. Đang bay thì không bắn rơi được | Có cách gỡ mìn từ xa |
| Chủ đã bị hạ | Bẫy và đạn đã ra khỏi xe vẫn có tác dụng, vẫn tính hạ gục cho chủ | Viên đạn đang bay mà biến mất thì trông như lỗi |
| Vòng hồi chiêu trên ô skill | Màn tối rút dần lên, kèm số giây | Vẽ vòng quay làm trình duyệt khựng tới 0.2 giây ở lần dùng đầu tiên |
| Bot | Bot đánh trả là mặc định, và lần lượt lấy đủ mười xe. "Đứng yên" vẫn có trong menu | Khiên và chạy nhanh chỉ đáng dùng khi có kẻ bắn mình |
| Mở menu | Cả trận đứng yên cho tới khi bấm chơi. Khi chơi mạng thì không dừng được: xe đứng yên và vẫn bị bắn | Để trận chạy thì bot hạ người đang đọc menu |
| Sân thử | Bị hạ thì 3 giây sau trở lại, ở điểm xuất phát xa các xe khác nhất. Đổi xe thì được xe mới nguyên | Chỉ còn trong "Luyện tập". Vòng đấu có luật riêng: `rounds.md` |

## 1. Tổng quan (Overview)

Mỗi xe có 4 ô skill cố định: tấn công, trap, phòng thủ, di chuyển. Mỗi ô có một phím và hồi chiêu riêng, không có mana.
Một skill là một **khuôn** code cộng một bộ số trong `data/skills.json`. Bốn mươi skill của mười xe và năm mươi bản có Nộ của chúng dùng
chung 11 khuôn:

| Ô | Khuôn | Chỉ khi có Nộ |
| --- | --- | --- |
| Tấn công | `gun` (súng: từng viên, từng loạt, cả chùm, hoặc hình quạt) | `hurl` (món đồ khổng lồ), `cone` (luồng phun hình nón) |
| Trap | `pool` (vùng bẫy mở ở nơi viên đạn của nó chạm, của chín xe), `mine` (phao bay tới chỗ ngắm, của Bồn Cầu) | |
| Phòng thủ | `shield` (khiên, của chín xe), `ward` (bất tử, của Bồn Cầu) | |
| Di chuyển | `sprint` (chạy nhanh, có thể để lại vệt) | `rush` (lao húc), `fly` (bay), `leap` (nhảy) |

Các khuôn khác nhau là để luật khác nhau. Còn vì sao hai vùng bẫy hay hai cái khiên khác nhau thì nằm ở con số: một khiên có `angle` thì che
trước mũi, có `radius` thì là vòm, có `absorb` thì đỡ hộ sát thương.

Skill tác động lên xe khác bằng ba đường: sát thương (3.1), hiệu ứng (3.3), và các hàm đẩy xe trong `car-handling.md`
mục 3.10. Tất cả nằm trong `src/game/`, chạy cùng mô phỏng lái xe. Babylon.js và HUD chỉ đọc kết quả.

## 2. Cảm giác hướng tới (Player fantasy)

- Mỗi xe là một món đồ gia dụng nổi giận, và đánh bằng chính thứ nó chứa: trứng, nước, đồ đông lạnh, quần áo, cơm, dao.
- Bắn là việc làm liên tục. Ba skill kia là những quyết định: dùng đúng lúc thì lật được thế, dùng phí thì phải chờ lâu.
- Bẫy là thứ bỏ lại sau lưng khi bị đuổi, hoặc mở ra khi địch sắp lao vào mình. Nhìn mặt đất là biết bẫy gì, của ai.
- Có Nộ thì mười giây sau đó là của mình: ai cũng thấy, và ai cũng nên tránh.
- Mất máu thì biết ngay: từ hướng nào, do ai, bằng gì.
- Bị khống chế vẫn còn việc để làm, và không bị dính lần nữa ngay sau đó.
- Không skill nào của mình bắt mình ngừng đánh. Đang bật khiên hay đang lao đi vẫn bắn, vẫn đặt bẫy.

## 3. Luật (Rules)

### 3.1 Máu, sát thương, hạ gục

- Mỗi xe có máu riêng (mục 5.3). Máu không tự hồi.
- Những thứ lấy máu: đạn, món đồ khổng lồ, luồng phun, vụ nổ, mìn, dao trong bẫy, bỏng, khiên có lưỡi dao, xe đâm (gồm cả bị lao húc), quả bom
  rơi từ trên trời (`items.md` mục 10.3), sét (`items.md` mục 11.3) và dung nham (`arenas.md` mục 3.11). Đụng tường, rơi từ cao và phím `R` không mất máu. Riêng **sân hở** (Sao
  Mộc): rơi khỏi sân là bị hạ, kể cả khi đang có khiên hay bất tử (`arenas.md` mục 3.8).
- Không đòn nào của mình hại chính mình.
- **Hạ gục** tính cho người gây sát thương cuối cùng trong 5 giây trước đó. Đòn đưa máu về 0 là đòn cuối; đòn tới sau
  trong cùng nhịp không cướp được. Trên sân hở, đẩy trúng một xe cũng được tính như gây sát thương, dù nhẹ tới đâu.
  Quả bom rơi thì không của ai: nó hạ xe nào thì người vừa làm xe đó đau trong 5 giây trước được tính, không có thì không ai được tính.
- Xe hết máu bị loại ở **cuối nhịp**, nên hai xe có thể hạ nhau cùng lúc, và cả hai đều được tính.
- Xe đã bị loại không còn va chạm, không dùng skill, không bị trúng đạn.
- **Chỉ ở sân thử:** 3 giây sau xe trở lại với đầy máu, mọi skill sẵn sàng.

### 3.2 Bốn ô skill

| Ô | Phím | Gamepad | Cách bấm |
| --- | --- | --- | --- |
| Tấn công | Chuột trái | RB | Giữ thì bắn liên tục |
| Trap | Chuột phải hoặc `Q` | X | Mỗi lần bấm dùng một lần |
| Phòng thủ | `E` | B | Mỗi lần bấm dùng một lần |
| Di chuyển | `Shift` | Y | Mỗi lần bấm dùng một lần |

**Hồi chiêu**

- Súng, món đồ khổng lồ, bẫy và phao: tính từ lúc dùng.
- Khiên và skill di chuyển: tính từ lúc hết tác dụng, kể cả khi hết sớm (khiên vỡ, nhảy bị vật cản chặn lại).
- Luồng phun: phun bao nhiêu thì chờ bấy nhiêu. Phun đủ giờ mới phải chờ hết hồi chiêu, phun một phần ba thì chờ một phần ba.
- Bấm trước khi hồi xong tối đa 0.15 giây thì skill tự ra ngay khi hồi xong.
- Skill bắt đầu lúc có Nộ thì giữ bản mạnh tới cùng, dù Nộ hết giữa chừng.
- Đang có **Hồi Chiêu Liên Tục** (`items.md` mục 11.2) thì mọi hồi chiêu chỉ còn tối đa 0.5 giây, kể cả của bản có Nộ. Cái nào vốn ngắn hơn
  thì giữ nguyên.

**Khi nào không dùng được.** Skill của chính mình không bao giờ khóa skill khác của mình. Chỉ khống chế của địch mới khóa:

| Đang | Tấn công | Trap | Phòng thủ | Di chuyển |
| --- | --- | --- | --- | --- |
| Dùng skill của mình, một hay nhiều cái cùng lúc | được | được | được | được |
| Bị trói bánh | được | được | được | **không** |
| Bị đóng băng | **không** | **không** | **không** | **không** |
| Bị hất tung, bị quay vòng, trên không, drift, trượt bánh | được | được | được | được |

**Bị khống chế giữa lúc đang dùng skill:**

- Đóng băng cắt ngang loạt đạn và luồng phun. Phần còn lại mất, hồi chiêu vẫn chạy.
- Đang nhảy mà bị đóng băng hay trói bánh thì vẫn đáp xuống như thường, và hết khống chế mới nhảy tiếp được. Xe đang bay thì hạ xuống đất,
  hết khống chế mà còn giờ thì bay lên tiếp.
- Khiên vẫn đứng, chạy nhanh và lao húc vẫn đếm giờ trong lúc xe đứng yên.

### 3.3 Hiệu ứng

Mỗi xe có một danh sách hiệu ứng: loại, số nhịp còn lại, độ mạnh, do ai. Danh sách này hiện lên HUD, đi theo xe khi Hoán Đổi và
gửi qua mạng nguyên như vậy.

| Trong code | Trên màn hình | Tác dụng | Loại |
| --- | --- | --- | --- |
| `root` | Bị trói bánh | Không ga, không lái, không drift. Dừng trong 0.2 giây. Bẫy của xe trói 1–2.1 giây, khối băng Tủ Lạnh 1.2 giây, bẫy rơi trói 3–5 giây, Trói Chân Tất Cả trói 4 giây | Khống chế |
| `freeze` | Đóng băng | Như bị trói, thêm không dùng được skill nào. Chỉ có Bão Tuyết gây ra | Khống chế |
| `launch` | Bị hất tung | Bay lên đúng số giây đó | Khống chế |
| `spin` | Bị quay vòng | Xe quay đúng một vòng rồi mới lái lại được, bánh trượt suốt lúc đó | Khống chế |
| `steady` | Miễn khống chế | Không khống chế nào dính được | Tốt |
| `slow` | Bị chậm | Giảm tốc độ tối đa | Xấu |
| `burn` | Bỏng | Mất máu nửa giây một lần. Hạ gục tính cho người đốt | Xấu |
| `speed` | Tăng tốc | Nhân tốc độ tối đa, gia tốc ×4 | Tốt |
| `invulnerable` | Bất tử | Chặn sát thương, làm chậm, bỏng, khống chế. Chỉ Bồn Cầu có | Tốt |
| `shield` | Khiên, kèm số ST còn đỡ được nếu là loại đỡ hộ | Theo từng khiên (3.7) | Tốt |
| `mirror` | Phản đạn | Đạn, phao và món đồ khổng lồ quay ngược về | Tốt |
| `rush` | Lao húc | Chạm xe nào thì hất văng xe đó (3.8) | Tốt |
| `fly` | Đang bay | Bay trên mọi thứ (3.8) | Tốt |
| `rapid` | Hồi chiêu liên tục | Mọi skill hồi trong 0.5 giây (3.2) | Tốt |
| `cloak` | Tàng hình | Người khác không thấy xe (3.8). Chỉ Xả Nước có Nộ của Bồn Cầu gây ra | Tốt |
| `doom` | Sét sắp đánh, hoặc Sắp bị trói | Chưa làm gì. Hết giờ thì sét hay cùm giáng xuống (`items.md` mục 11) | Xấu |

- **Khống chế** chỉ dính một cái một lúc: cái tới trước thắng, cái tới sau bị bỏ qua. Hết khống chế thì được miễn mọi
  khống chế 2.5 giây. Hết miễn mà vẫn còn trong bẫy thì bị bẫy bắt lần nữa.
- **Chậm và nhanh:** có nhiều cái cùng loại thì chỉ cái mạnh nhất tính; cái yếu vẫn đếm giờ và có tác dụng lại nếu cái
  mạnh hết trước. Chậm và nhanh nhân với nhau. Tốc độ tối đa không bao giờ xuống dưới 40% bình thường.
- **Bỏng** không cộng dồn: đứng trong hai vùng lửa vẫn chỉ mất như một. Cùng một người đốt lại thì chỉ cháy lâu thêm.
- **Trượt bánh** và lực đẩy không nằm trong danh sách này, và không tính là khống chế: đang được miễn vẫn trượt, vẫn văng. Xe trượt thì gần
  như không bẻ lái, không phanh được: bẻ lái hết cỡ trong 1 giây chỉ quay được 25° thay vì 68°.
- Hiệu ứng dài n nhịp thì đổi đúng n nhịp lái, không hơn không kém.

### 3.4 Đạn thẳng (khuôn `gun`, `hurl`)

| Súng | Tốc độ | Tầm | Mỗi lần bắn | Hồi chiêu | Thêm |
| --- | --- | --- | --- | --- | --- |
| Súng Ray (Bồn Cầu) | 120 m/s | 45 m | 2 viên × 5 ST, cách nhau 0.08 giây | 1 giây | |
| Pháo Nước (Lavabo) | 70 m/s | 36 m | 1 viên 5.5 ST | 0.4 giây | Đẩy nhẹ |
| Phóng Trứng Ốp La (Chảo) | 75 m/s | 32 m | 3 quả × 5 ST cùng lúc, tỏa 4.5° mỗi bên | 1.25 giây | |
| Phóng Dao (Thớt) | 80 m/s | 22 m | 1 con dao 13 ST | 1.8 giây | |
| Pháo Thực Phẩm Đông Lạnh (Tủ Lạnh) | 60 m/s | 45 m | 1 viên 12 ST | 1.95 giây | |
| Pháo Quần Áo (Máy Giặt) | 50 m/s | 38 m | 3 cục × 4 ST, cách nhau 0.12 giây | 1.25 giây | |
| Pháo Vi Sóng (Lò Vi Sóng) | 110 m/s | 45 m | 1 viên 4 ST | 0.3 giây | |
| Pháo Bánh Mì Nướng (Lò Nướng Bánh) | 90 m/s | 60 m | 2 lát × 5 ST, cách nhau 0.15 giây | 1.15 giây | Đẩy nhẹ |
| Pháo Cơm (Nồi Cơm Điện) | 60 m/s | 40 m | 1 viên 8 ST | 0.8 giây | |
| Pháo Trái Cây (Máy Xay) | 65 m/s | 32 m | 1 viên 3.5 ST | 0.22 giây | |

Bốn xe có Nộ Cấp 2 là súng:

| Chiêu cuối | Mỗi lần bắn | Tầm | Hồi chiêu |
| --- | --- | --- | --- |
| Nộ Chùm (Bồn Cầu) | 6 viên × 7 ST cùng lúc, tỏa hình nón 12° mỗi bên | 45 m | 1 giây |
| Bão Trứng Ốp La (Chảo) | 4 chùm liền nhau trong 0.6 giây, mỗi chùm 5 quả × 3 ST, tỏa 18° mỗi bên | 32 m | 1.2 giây |
| Bão Dao (Thớt) | 2 loạt cách nhau 0.25 giây, mỗi loạt 9 con dao × 8 ST, dàn ngang 30° mỗi bên | 26 m | 1.5 giây |
| Súng Máy Bánh Mì (Lò Nướng Bánh) | 10 đợt trong 0.9 giây, mỗi đợt 2 lát × 4 ST, dàn ngang 20° mỗi bên | 50 m | 1.5 giây |

- Bay thẳng, không rơi. Dừng ở thứ đầu tiên chạm phải: vật cứng, xe, mìn đang nằm, mép một cái vòm. Vật cứng là tinh thể của Vệ tinh Băng thì nó mất
  máu như một chiếc xe (`arenas.md` mục 3.15).
- Không bao giờ trúng xe mình.
- Khi xét trúng đạn, xe là một hình trụ cao bằng xe thật, bán kính là bán kính va chạm cộng 0.25–0.4 m tùy súng (`thickness`).
- Trong mô phỏng, đạn ra từ **trục xe**, không phải từ đầu nòng, nên dí mũi xe vào tường thì không bắn xuyên tường được.
  Trên màn hình, viên đạn bắt đầu ở đầu nòng rồi nhập vào đường bay thật trong 14 m đầu (`effects.md` mục 3.2 và 3.11).
- Mỗi nhịp xét cả đoạn mà viên đạn đi qua, nên không lọt qua vật mỏng.
- **Bắn cả chùm** (`spread`): mọi viên ra cùng một nhịp. Viên đầu đi đúng chỗ ngắm, các viên còn lại chia đều trên một vành quanh
  nó, dẹt theo chiều đứng.
- **Hình quạt** (`flat`): mọi viên nằm ngang một hàng, mỗi viên một khoảng bằng nhau, không có khe trống.
- **Nhiều chùm liền nhau** (`volleys`): mỗi chùm xoay lệch đi so với chùm trước, nên không chùm nào giống chùm nào và không ai đứng yên trong
  khe được mãi.
- **Đẩy** (`push`): mỗi phát trúng cộng cho xe đó một chút tốc độ theo hướng bay, xe càng nặng càng ít. Người lái vẫn bám đường,
  vẫn drift được.

**Món đồ khổng lồ** (`hurl`, Nộ Cấp 1) bay 45 m/s, xa 45 m, to 3.2 m, hồi 1.2 giây. Trúng gì cũng vỡ. Mỗi xe một món và một kiểu vỡ:
`items.md` mục 3.4.

### 3.5 Phao Thông Cống (khuôn `mine`)

Chỉ Bồn Cầu có. Bẫy của chín xe kia theo luật ở mục 3.6.

**Lúc bay**

- Bay vòng cung tới đúng chỗ tâm ngắm chỉ: mặt đất, vật cứng hay xe. Trong 28 m không có gì thì rơi xuống mặt đất ở đó.
- Tốc độ 34 m/s. Cách 10 m thì bay 0.3 giây, 20 m là 0.6 giây, 28 m là 0.8 giây.
- Ai cũng thấy nó bay, và thấy một vòng tròn màu của chủ ở chỗ nó sắp rơi.
- **Trúng thẳng vào xe địch thì dính ngay**, không cần chờ kích hoạt. Không bao giờ trúng chủ.
- Đụng tường thì rơi xuống chân tường, phía người bắn. Đụng gầm cầu thì rơi thẳng xuống. Không bao giờ lọt qua tường.
- Trên sân hở mà bay ra ngoài sàn thì rơi mất trong mây.
- Khiên phản đạn bật nó về chỗ người bắn đang đứng; từ đó nó là mìn của người có khiên (`items.md` mục 3.7).
- Gặp khiên chặn đạn hay mép một cái vòm thì nó vỡ ở đó, không bắt được ai.

**Lúc nằm dưới đất**

- **0.7 giây đầu** sau khi chạm đất chưa kích hoạt. Một vòng gạch co lại báo còn bao lâu.
- **Sau đó** bắt mọi xe địch có mép vào trong 1.5 m và cùng tầng (chênh độ cao dưới 1.5 m): 8 ST, trói 1.5 giây. Không ảnh hưởng chủ.
- Nằm được 20 giây. Mỗi người tối đa 2 quả, tính cả quả đang bay; bắn thêm thì quả cũ nhất biến mất. Đang có Hồi Chiêu Liên Tục thì được 5.
- Trúng đạn hay luồng phun của bất kỳ ai thì nổ ngay. Chưa kích hoạt thì chỉ vỡ.
- Đối thủ thấy mìn từ 25 m. Rơi xa hơn thế thì họ thấy nó chạm đất rồi mờ hẳn trong 0.5 giây. Chủ luôn thấy mìn của mình. Cột
  sáng báo mìn mờ dần từ 12 m và tắt ở 6 m để không che đường.

Ngắm vào mép trên của một vật cao thì phao có thể bay sượt qua và rơi xa hơn 28 m. Hiếm: 1–7 lần trong 4 000 lần bắn ngẫu nhiên,
xa nhất 39 m.

### 3.6 Bẫy và vệt trên đường (khuôn `pool`, `sprint` có vệt)

**Ném bẫy**

- Bấm một cái thì một viên đạn bay ra theo tâm ngắm: thẳng, 60 m/s, xa nhất 28 m. Nó **mang theo bẫy**: chạm vào đâu thì bẫy mở ở đó.
  Lúc bấm thì chưa có gì dưới xe mình.
- **Chạm tường, vật cản hay mặt đất:** bẫy mở trên mặt đất ngay dưới chỗ chạm, lùi lại 0.4 m để tâm bẫy không nằm trong tường. Từ đó nó
  loang ra trong 0.35 giây. Loang tới đâu có tác dụng tới đó, không phải chờ kích hoạt.
- **Trúng một xe:** xe đó mất 4 ST, và bẫy mở **ngay dưới xe đó**, bung đủ rộng tức thì. Xe bị trúng nằm sẵn trong bẫy.
- **Bay hết tầm mà không chạm gì:** bẫy mở trên mặt đất bên dưới chỗ đó. Trên sân hở, bên dưới không có sàn hay cầu thì không có bẫy.
- Bẫy nằm trên thứ ở ngay bên dưới: mặt cầu nếu viên đạn rơi trên cầu, mặt đất nếu rơi dưới gầm cầu.
- **Khiên:** khiên chặn được viên đạn thì không có bẫy. Khiên gạt đạn lệch đi thì bẫy mở ở nơi viên đạn rơi sau đó. Khiên phản đạn thì
  viên đạn quay lại, bẫy mở ở chỗ nó rơi và từ đó là bẫy của xe có khiên: chính kẻ ném dính bẫy của mình. Nắp đậy của Bồn Cầu không chặn
  đạn, nên bẫy vẫn mở dưới nó, chỉ là không làm gì được nó cho tới khi mở nắp.
- Viên đạn chạm một quả mìn đang nằm thì mìn nổ, và bẫy mở ở đó.
- Viên đạn đã rời xe thì không phụ thuộc vào chủ nữa: chủ bị hạ, hay vật phẩm hết giờ giữa chừng, bẫy vẫn mở và vẫn đúng loại đã ném.
- Mỗi người tối đa 2 bẫy. Bẫy thứ ba mở ra thì cái cũ nhất biến mất. Đang có Hồi Chiêu Liên Tục thì được 5. Không bắn vỡ được.

**Ai dính**

- Xe địch đang **chạm đất, cùng tầng** (chênh dưới 1.5 m) và có **bánh** nằm trong bẫy. Thân xe chờm qua mép thì chưa sao.
- Chủ, xe đang bay, đang nhảy và đang bị hất lên thì không bị gì.
- Mọi người luôn thấy bẫy, kể cả ở xa.

| Bẫy | Rộng | Nằm | Tác dụng | Có Nộ |
| --- | --- | --- | --- | --- |
| Bẫy Chén Đĩa Bẩn (Lavabo) | 6 m | 10 giây | Trói bánh 1.2 giây | Rộng 9 m, 14 giây, trói 2 giây |
| Bẫy Dầu Ăn (Chảo) | 8 m | 8 giây | Chậm 40%, và thêm 0.6 giây sau khi ra | Rộng 12 m, 12 giây, chậm 60% và trượt bánh |
| Bẫy Dao Nhà Bếp (Thớt) | 6 m | 10 giây | Dao bật lên: 9 ST, 3 giây mới bật lại. Chậm 35%, và thêm 1.5 giây sau khi ra | Rộng 9 m, 14 giây. Dao 8 ST, bật lại sau mỗi 0.7 giây |
| Bẫy Mặt Băng (Tủ Lạnh) | 8 m | 8 giây | Trượt bánh, và thêm 0.6 giây sau khi ra | Rộng 12 m, 12 giây, ra rồi còn trượt 1.6 giây |
| Bẫy Bong Bóng Xà Phòng (Máy Giặt) | 8 m | 8 giây | Chậm 25% và trượt, thêm 0.5 giây sau khi ra | Rộng 12 m, 12 giây, chậm 35%, bong bóng nhốt lại 1 giây |
| Bẫy Mặt Nhiệt (Lò Vi Sóng) | 7 m | 6 giây | Bỏng 6 ST mỗi giây, và thêm 1 giây sau khi ra | Rộng 10 m, bỏng 9. Sau 3 giây thì nổ: 16 ST và hất tung lên trời 1 giây |
| Bẫy Bơ Trơn Trượt (Lò Nướng Bánh) | 7 m | 8 giây | Xe quay một vòng trong 0.6 giây, rồi còn trượt 1 giây | Rộng 11 m, 12 giây, quay 1 giây, trượt 1.6 giây |
| Bẫy Cơm Dẻo (Nồi Cơm Điện) | 7 m | 8 giây | Chậm 45%, và thêm 1 giây sau khi ra | Rộng 10 m, 12 giây, chậm 55%, sợi cơm trói 1.3 giây |
| Bẫy Lốc Xoáy (Máy Xay) | 10 m | 3.5 giây | Hút vào giữa 6 m/s, chậm 30% | Rộng 14 m, hút 9 m/s, chậm 40%. Hết giờ thì nổ: 14 ST và hất văng ra xa |

- Lốc kéo cả chiếc xe đi, chứ không giảm ga của nó. Bản thường: chạy hết ga thì vẫn ra được. Bản có Nộ: đã ở giữa thì phải dùng skill di
  chuyển mới ra được.
- Lốc không kéo xe xuyên qua vật cứng: bị rào, thùng hay vách chặn thì xe trượt dọc theo đó. (2026-12-31. Trước đó vài cái lốc cùng kéo thì lôi
  được xe qua một rào bê tông.)
- Xe bị bẫy khóa rồi thoát ra thì được miễn khống chế 2.5 giây. Còn đứng trong bẫy quá lúc đó thì bị khóa lần nữa.
- Bẫy sắp nổ thì chập chờn trong giây cuối. Nổ trúng mọi xe địch trong tầm nổ, kể cả xe vừa bay lên.

**Vệt** là một dải chạy theo sau xe trong lúc chạy nhanh có Nộ. Dải liền mạch, không có khe. Đoạn nào xe bay trên không thì không có vệt.
Vệt không tính vào giới hạn số bẫy.

| Vệt | Rộng | Nằm | Tác dụng |
| --- | --- | --- | --- |
| Vệt băng (Tủ Lạnh) | 3 m | 4 giây | Trượt bánh, và thêm 0.8 giây sau khi ra |
| Vệt lửa (Lò Vi Sóng) | 2.5 m | 3 giây | Bỏng 5 ST mỗi giây, và thêm 1 giây sau khi ra |

### 3.7 Khiên (khuôn `ward`, `shield`)

**Đậy Nắp** của Bồn Cầu là bất tử (`ward`): 1.5 giây không mất máu, không bị chậm, không bỏng, không bị khống chế. Vẫn bị húc văng. Có Nộ
thì nó là **Khiên Cầu Nước**: 3 giây bất tử, bật đạn về phía kẻ bắn, hút xe địch có mép trong 6 m vào với 7 m/s, và hất văng xe nào có mép
vào trong 2.2 m.

Chín khiên kia không phải bất tử. Mỗi cái chặn một kiểu:

| Khiên | Lâu | Làm gì | Có Nộ (4 giây) |
| --- | --- | --- | --- |
| Khiên Nước (Lavabo) | 2 giây | Chặn đạn từ mọi phía | Vẫn chặn, và bớt 60% của mọi sát thương khác. Hết giờ thì chén đĩa văng ra: đẩy văng mọi xe trong 8 m, không lấy máu |
| Khiên Chảo (Chảo) | 3 giây | Chặn đạn từ trước mũi, 80° mỗi bên | Bật đạn từ mọi phía ngược lại đúng đường cũ |
| Khiên Thớt Xoay (Thớt) | 3 giây | Chặn đạn từ trước mũi, 75° mỗi bên | Chặn mọi phía. Xe địch có mép trong 2 m mất 10 ST mỗi giây |
| Khiên Tủ Lạnh (Tủ Lạnh) | 4 giây | Đỡ hộ 35 ST của mọi đòn, cạn thì vỡ | Vòm 3.5 m chặn mọi thứ bay vào. Xe địch có mép trong 2 m bị trói bánh 1.2 giây. Hết giờ thì nổ: 8 ST, đẩy và làm chậm 40% mọi xe trong 6 m |
| Khiên Xoáy Nước (Máy Giặt) | 3 giây | Bớt 60% mọi sát thương | Lốc nước 4 m gạt đạn lệch đi. Xe địch có mép trong 8 m bị hút vào 8 m/s, chạm lốc (mép trong 2.5 m) thì bị hất văng. Không lấy máu |
| Khiên Cửa Lò Vi Sóng (Lò Vi Sóng) | 3 giây | Chặn đạn từ trước mũi, 70° mỗi bên | Vòm 5 m hút đạn. Hết giờ thì nổ trong 7 m: 6 ST cộng nửa số ST đã hút (nhiều nhất 25), và đẩy văng |
| Giáp Vỏ Bánh Mì (Lò Nướng Bánh) | 4 giây | Đỡ hộ 35 ST của mọi đòn, cạn thì vỡ | Bật đạn từ mọi phía về chỗ kẻ bắn. Bảy lát bánh xoay quanh xe: bị bắn, hay có xe địch tới gần trong 1.2 m, thì lát ở phía đó bật ra và nổ. Nổ thì đẩy văng và làm chậm 40% mọi xe trong 6 m, không lấy máu. 0.6 giây sau mới nổ lát nữa |
| Khiên Hơi Nước (Nồi Cơm Điện) | 2.5 giây | Gạt đạn từ mọi phía lệch đi 40° | Chặn mọi phía. Trúng đòn thì xả hơi: 4 ST và đẩy văng mọi xe trong 6 m, 0.8 giây sau mới xả lại được. Hết giờ thì bong bóng hơi nổ: đẩy văng mọi xe trong 7 m, không lấy máu |
| Khiên Lưỡi Dao Xoay (Máy Xay) | 2 giây | Chặn đạn từ mọi phía | Lốc 4 m nghiền nát đạn. Xe địch có mép trong 8 m bị hút vào 8 m/s, chạm lốc (mép trong 2.8 m) thì bị hất văng. Không lấy máu |

**"Chặn đạn" là chặn mọi thứ bay tới:** đạn, viên đạn mang bẫy, phao, món đồ khổng lồ. Thứ bị chặn không gây sát thương, không đẩy, không
làm chậm. Viên đạn mang bẫy bị chặn thì bẫy của nó cũng mất. Khiên không chặn xe đâm, bẫy dưới đất, hay vụ nổ ngay bên cạnh.

- **Hướng của đòn** là hướng nó bay tới, không phải chỗ kẻ bắn đứng. Khiên trước mũi quay theo mũi xe, không quay theo tâm ngắm.
- **Vòm** (có `radius`) chặn ngay ở mép vòm. Bắn từ bên trong thì lọt: đó là cách phá. Xe chạy nhanh lao qua một viên đạn thì viên đó không
  được tính là đã ở bên trong.
- **Luồng phun** bị khiên có góc che và khiên phản đạn chặn. Vòm thì không chặn được, vì luồng phun không bay từ ngoài vào.
- **Gạt đạn** (`aside`): viên đạn bay tiếp theo hướng khác, hơi chếch lên, và vẫn là đạn của kẻ đã bắn. Mỗi viên chỉ bị gạt một lần.
- **Phản đạn** (`mirror`): viên đạn đổi chủ. Nó quay về đủ quãng đã bay thêm 10 m, và có thể trúng chính kẻ bắn.
- **Đỡ hộ** (`absorb`): đỡ cả bỏng, mìn, vụ nổ và xe đâm. Phần dư khi vỡ thì trừ vào máu, và hồi chiêu bắt đầu ngay. Không chặn khống chế,
  làm chậm hay lực đẩy.
- **Món đồ khổng lồ** vỡ trên khiên thì xe sau khiên không sao, nhưng xe khác ở cạnh đó vẫn bị vụ vỡ lan tới.
- **Hất văng** (`fling`: Bồn Cầu, Máy Xay, Máy Giặt): xe địch chạm vào thì rời đi ít nhất bằng tốc độ hất chia cho khối lượng của nó, lao tới
  nhanh cỡ nào cũng vậy, và bị nhấc khỏi mặt đất một chút nên trượt đi xa. Không lấy máu, không phải khống chế: đang được miễn vẫn văng. Xe
  đang ở trên không và xe đang văng ra thì không bị hất lần nữa.
- **Hút** (`pull`, `reach`: Bồn Cầu, Máy Xay, Máy Giặt): kéo cả chiếc xe lại gần, như Bẫy Lốc Xoáy. Chỉ kéo xe đang chạm đất, và không kéo xe
  xuyên vào vật cứng. Tới chỗ quả cầu hay cơn lốc là bị hất ngay trong nhịp đó.
- **Giữ bánh** (`root` của khiên: Tủ Lạnh): trói như bẫy. Hết trói thì được miễn 2.5 giây, nên trong 4 giây của khối băng một xe bị giữ nhiều
  nhất hai lần.
- **Nổ lúc hết giờ mà không lấy máu** (Lavabo, Nồi Cơm Điện): đẩy văng mọi xe địch trong tầm, kể cả xe đang ở trên không.
- **Lát bánh** (`trip`: Lò Nướng Bánh): nổ ở phía bị chạm, cách mép xe 1.2 m, và 6 m tính từ chỗ đó. Xe nào chạm vào thì bị chặn lại rồi mới
  bị đẩy ra, nên lao tới nhanh cỡ nào cũng không tới được chiếc xe. Hai xe cùng chạm thì lát bánh ở phía xe gần hơn nổ. Trong 0.6 giây giữa
  hai lần nổ thì đạn vẫn bật về như thường, chỉ không có lát nào nổ thêm. Giáp hết giờ thì những lát còn lại rơi xuống, không nổ.
- Hất, hút, giữ và chạm lát bánh chỉ tính xe **cùng tầng** (chênh dưới 3 m, bằng chiều cao va chạm của xe), từ mép xe này tới mép xe kia.
  Trên sân hở, hất hay hút một xe được tính như gây sát thương: nó rơi xuống trong 5 giây sau đó thì hạ gục tính cho xe có khiên (3.1).
- Đang bật khiên thì bắn, đặt bẫy và chạy nhanh như thường. Đạn của mình đi ra không bị khiên của mình chặn.

### 3.8 Di chuyển (khuôn `sprint`, `rush`, `fly`, `leap`)

**Chạy nhanh** (`sprint`): cả mười xe. Nhân tốc độ tối đa, gia tốc ×4 nên lên tốc độ trong khoảng 0.4 giây.

| Xe | Thường | Hồi chiêu | Có Nộ |
| --- | --- | --- | --- |
| Bồn Cầu: Xả Nước | ×1.8 trong 3 giây | 9 giây | ×2.07 trong 3 giây, và **tàng hình** suốt lúc đó |
| Lavabo: Động Cơ Phản Lực Nước | ×1.7 trong 3 giây | 9 giây | **Bay** cao 6.5 m, ×1.4, 3 giây |
| Chảo: Tăng Tốc Lò Xo | ×1.7 trong 3 giây | 9 giây | **Nhảy** cao 8 m, xa 40 m. Đáp xuống 0.25 giây là nhảy tiếp được |
| Thớt: Lao Tới Bằng Dao | ×1.8 trong 2.5 giây | 9 giây | **Lao húc** ×2.2 trong 2 giây: 18 ST, hất văng tới trước |
| Tủ Lạnh: Tăng Tốc Băng Giá | ×1.7 trong 3 giây | 10 giây | ×2 trong 3 giây, để lại vệt băng |
| Máy Giặt: Tăng Tốc Xoay | ×1.7 trong 3 giây | 10 giây | **Lao húc** ×2 trong 3 giây: 12 ST, hất văng tới trước |
| Lò Vi Sóng: Tăng Tốc Quá Nhiệt | ×1.8 trong 3 giây | 9 giây | ×2.1 trong 3 giây, để lại vệt lửa |
| Lò Nướng Bánh: Bật Bánh Mì | ×1.7 trong 3 giây | 9 giây | **Nhảy** cao 4 m, xa 30 m. Đáp xuống 0.25 giây là nhảy tiếp được |
| Nồi Cơm Điện: Tên Lửa Hơi Nước | ×1.7 trong 3 giây | 9 giây | Dồn 0.5 giây rồi **bay** cao 7 m, ×1.4, 3 giây |
| Máy Xay: Tăng Tốc Máy Xay | ×1.6 trong 3 giây | 9 giây | **Lao húc** ×1.9 trong 3 giây: 10 ST, hất văng sang hai bên |

- **Chỉ có tốc độ đổi.** Súng, bẫy và khiên dùng như thường. Đạn vẫn trúng, vẫn va vào xe khác. Xe vẫn hiện trên màn hình của mọi người, trừ
  Bồn Cầu đang Xả Nước có Nộ (xem "Tàng hình" bên dưới).
- Đâm bằng tốc độ này đau hơn: Bồn Cầu đang Xả Nước húc một xe hạng trung đang đỗ thì lấy 17 ST thay vì 7 (`car-handling.md` mục 3.6).
- Bấm lần nữa không có tác dụng gì. Muốn chậm lại thì phanh. Hết giờ thì về tốc độ thường trong 0.7 giây.
- Đang bị trói thì không bắt đầu được. Bị trói giữa chừng thì đứng lại, và giờ vẫn trôi.

**Tàng hình** (`cloak`: Xả Nước có Nộ của Bồn Cầu):

- Suốt 3 giây, người khác không thấy chiếc xe, bóng của nó, tên và máu trên đầu nó, hào quang, khói và vết bẩn trên nó. Rê tâm ngắm qua chỗ
  nó thì tâm ngắm không đỏ lên và không bắt dính.
- **Luật không đổi gì khác.** Xe vẫn trúng đạn, vẫn dính bẫy và mìn, vẫn va chạm, vẫn bắn và dùng ba skill kia.
- Dấu vết ai cũng thấy: nước tóe lên lúc xe biến mất và lúc nó hiện ra, một vòng gợn nước dưới xe cứ 0.15 giây một lần, những gì xe bắn ra,
  hình của skill khác nó đang dùng, và thứ đang giữ nó (phao, băng, dây). Trúng đòn thì xe lóe trắng 0.25 giây.
- Người lái thấy xe mình mờ đi, và đọc được "Tàng hình" kèm số giây ở góc dưới trái.
- Bot không thấy xe tàng hình: đang đuổi thì mất dấu, và không ngắm vào nó. Đạn lạc vẫn trúng.

**Lao húc** (`rush`):

- **Chạm là đủ**, kể cả khi xe kia đứng yên hay đi cùng chiều. Xe bị chạm mất máu và văng đi, thay cho sát thương đâm xe. Xe lao tới không
  mất máu và gần như không chậm lại: lúc va nó nặng gấp 20 lần.
- Máy Giặt và Thớt hất về phía trước, nhanh hơn chính nó. Máy Xay hất ngang, về phía xe kia đang ở, rồi chạy tiếp giữa đám xe.
- Mỗi xe dính nhiều nhất một lần mỗi giây. Hai xe cùng lao húc đụng nhau thì cả hai cùng văng.

**Bay** (`fly`):

- Lên độ cao đó trong khoảng 1.3 giây, giữ độ cao theo mặt đất bên dưới, và luôn cách nóc vật cản ít nhất 1 m. Hết giờ thì rơi xuống
  trong 0.8 giây.
- Đi ngang và đi lùi nhanh như đi thẳng. Mũi xe quay theo tâm ngắm. Không gì dưới đất chạm tới: bẫy, mìn, vật cản, xe bên dưới.
- Đạn, luồng phun và vụ nổ đủ cao vẫn trúng.

**Nhảy** (`leap`):

- **Bấm `Shift` một lần là một cú.** Giữ phím thì không nhảy tiếp: phải nhả ra rồi bấm lại. Đáp xuống 0.25 giây là nhảy tiếp được.
- Theo hướng mũi xe. Đang chạy nhanh hơn tốc độ của cú nhảy thì giữ tốc độ đó, nên bay xa hơn. Trên không vẫn lái được bằng mũi xe.
- Bẫy, mìn, vật cản và xe bên dưới không chạm tới. Bị chặn giữa chừng thì cứ đẩy tiếp, đủ cao là qua. Bị húc trên không thì vẫn văng lệch.

### 3.9 Luồng phun (khuôn `cone`)

Chiêu cuối của sáu xe. Nó không phải là đạn: mỗi nhịp game tính lại ai đang đứng trong hình nón trước mũi súng, theo tâm ngắm.

| Luồng phun | Xa | Góc mỗi bên | ST | Kéo dài | Thêm |
| --- | --- | --- | --- | --- | --- |
| Pháo Nước Hình Nón (Lavabo) | 20 m | 28° | 28 mỗi giây | Giữ, tới 3 giây | Đẩy lùi |
| Bão Tuyết (Tủ Lạnh) | 18 m | 28° | 22 mỗi giây | Giữ, tới 3 giây | Đóng băng 1 giây, rồi chậm 30% |
| Lốc Xoáy Máy Giặt (Máy Giặt) | 18 m | 26° | 26 mỗi giây | Giữ, tới 3 giây | Cuốn vào giữa luồng, 9 m/s |
| Bão Trái Cây (Máy Xay) | 18 m | 30° | 32 mỗi giây | Giữ, tới 3 giây | |
| Siêu Pháo Vi Sóng (Lò Vi Sóng) | 20 m | 22° | 45 mỗi lượt | Dồn 0.5 giây, phụt 0.8 giây | Nổ khi chạm: thêm 14 ST trong 4 m, và đẩy |
| Nổ Áp Suất (Nồi Cơm Điện) | 16 m | 35° | 48 mỗi lượt | Dồn 0.6 giây, phụt 0.6 giây | Đẩy lùi rất mạnh |

- Trúng **mọi** xe địch trong hình nón cùng lúc. Chỉ cần mép xe lọt vào. Vật cứng che được.
- Cứ 0.15 giây cắn một lần, nên lướt ngang qua thì đau ít, đứng lì trong đó thì đau nhiều.
- **Giữ để phun:** nhả chuột là tắt. Hồi chiêu tính theo số giây đã phun (3.2).
- **Dồn rồi phụt:** bấm một cái là đủ, dồn xong thì tự ra, dù đã nhả chuột. Trong lúc dồn vẫn lái và vẫn xoay hướng ngắm được.
- **Nổ khi chạm** của Lò Vi Sóng: một lần mỗi lượt, ngay lúc phụt ra, ở xe gần nhất trong luồng. Không có xe thì ở vật cứng trước mặt, không
  có gì thì không nổ.
- Mìn đang nằm trong luồng thì nổ. Khiên quay về phía luồng và khiên phản đạn thì chặn được.
- Ngắm chếch lên thì luồng với xa theo mặt đất ngắn đi, và xe thấp bên dưới có thể thoát.

### 3.10 Bot trên sân thử

"Sân thử" trong tài liệu này là kiểu chơi "Luyện tập", không có round, trên arena nào cũng vậy. Trong vòng đấu bot đánh y như thế, và biết tránh
vòm (`rounds.md` mục 2.3).

Bot dùng cùng kiểu input như người và chỉ biết những gì nằm trong tầm mắt. Nó tìm lối thoáng trong 14 m trước mặt, lách sang bên
khi bị chắn, và phanh khi sắp đụng mà chưa quay kịp. Cầu và dốc là đường đi như mọi đường khác. Trên sân hở nó còn biết tìm cầu và dừng
trước mép (`arenas.md` mục 3.8). Menu có ba kiểu:

- **Đứng yên:** làm bia.
- **Chạy vòng:** chạy quanh sân, không đánh.
- **Đánh trả** (mặc định, 1 bot): tìm xe gần nhất trong tầm nhìn 80 m, lượn quanh nó ở khoảng cách 9–20 m, ngắm đón đầu rồi bắn. Xe có súng
  ngắn thì lượn gần hơn: khoảng cách đó không quá nửa tầm súng.

Bot đánh trả dùng skill như sau:

| Skill | Khi nào |
| --- | --- |
| Súng | Địch trong 90% tầm súng. Súng bận được 3 giây thì nghỉ một lúc bằng hai phần ba thời gian đó |
| Phao Thông Cống | Địch cách 6–22 m. Quay súng tới chỗ địch sắp chạy tới rồi mới bắn, ngắm lệch gấp 4 lần lúc bắn súng |
| Bẫy của chín xe | Địch trong 80% tầm ném (22 m). Ngắm xuống chân địch, đón đầu chỗ nó sắp chạy tới, lệch gấp 4 lần lúc bắn súng. Ném hụt thân xe thì bẫy vẫn mở sát bên |
| Khiên | Vừa trúng đòn và còn dưới 70% máu. Có Nộ thì bật ngay khi trúng đòn. Khiên trước mũi thì chỉ bật khi địch ở phía đó |
| Di chuyển | Vừa trúng đòn và còn dưới 50% máu. Đang có luồng phun ngắn (16–18 m) mà địch ở thẳng trước mũi, ngoài tầm: chạy nhanh để áp sát |
| Di chuyển có Nộ | Lao húc khi địch ở thẳng trước mũi trong 25 m, rồi lái thẳng vào địch. Nhảy khi địch ở trước mũi xa hơn 15 m |

Bot thấy vật phẩm rơi trong 60 m thì cứ hai món đi nhặt một món (`items.md` mục 3.9), món cả sân thì từ 90 m và mười món đi giành bảy
(`items.md` mục 11.6). Bẫy rơi thì bot lái vòng qua, nhưng cứ bốn cái lại bỏ sót một (`items.md` mục 10.6). Có Hồi Chiêu Liên Tục thì bot bật
khiên và dùng skill di chuyển ngay khi trúng đòn, còn bao nhiêu máu cũng vậy. Xe đang tàng hình thì bot không thấy (3.8).

Đo với một người chơi giả chỉ biết chạy, mỗi ô là chạy lượn / chạy vòng / đứng yên:

| Bot lái | ST mỗi giây, sân thử | ST mỗi giây, Mặt Trăng | Trúng phát đầu sau, sân thử (s) |
| --- | --- | --- | --- |
| Bồn Cầu | 4.5 / 5.0 / 6.4 | 3.6 / 3.3 / 5.4 | 8.8 / 6.5 / 6.4 |
| Chín xe kia | 2.7–6.2 / 3.1–6.1 / 4.4–8.8 | 2.1–4.8 / 1.9–4.6 / 3.4–6.9 | 8.0–14.4 / 5.9–8.2 / 6.0–8.0 |

Súng nhanh đứng đầu các khoảng đó (Máy Xay, Lò Vi Sóng), Tủ Lạnh và Thớt đứng cuối. Bù lại hai xe này nhiều máu: 135 và 120. Mặt Trăng
nhiều chỗ nấp nên trận chậm hơn: phát đầu trúng sau 10–22 giây. Muốn bot khó hay dễ hơn thì đổi `AIM_ERROR` và `REACTION` ở đầu phần đánh
nhau trong `src/game/bots.ts`.

### 3.11 Người chơi thấy gì

- **Quanh tâm ngắm:** đỏ khi rê vào địch trong tầm, "Ngoài tầm" khi xa hơn tầm của vũ khí đang cầm; dấu ✕ khi trúng; mũi tên cong chỉ
  hướng vừa bị bắn. Vòng nhỏ báo lúc bắn được loạt tiếp. Với luồng phun, vòng đó là áp suất đang dồn, rồi là phần còn phun được.
- **Góc dưới phải:** 4 ô skill kèm phím, hai nút chuột vẽ bằng hình con chuột. Sáng là dùng được; màn tối rút dần là đang hồi; xanh
  là đang chạy; mờ là đang bị khống chế nên không dùng được. Bấm khi chưa hồi xong thì ô lắc. Đang dồn áp suất thì ô đầy dần lên.
- **Góc dưới trái:** máu, số lần hạ và bị hạ, các hiệu ứng đang dính kèm số giây. Khiên loại đỡ hộ kèm thêm số ST còn đỡ được.
- **Trên đầu xe địch:** tên, máu, hiệu ứng. Chỉ hiện khi thấy tận mắt và gần hơn 80 m, và không hiện trên xe đang tàng hình. Trúng thì số
  sát thương bật ra bên cạnh.
  Xe nào bị trói bánh thì có biển **ROOTED!** màu xanh trên đầu, đúng hình trong tài liệu kỹ năng.
- **Góc trên phải:** ai hạ ai, bằng gì.
- **Dưới đất:** vòng tròn màu của chủ quanh mỗi bẫy. Bước vào trong vòng là dính. Phao của Bồn Cầu thì có vòng ở chỗ sắp rơi.
- **Trên xe:** mỗi skill và mỗi hiệu ứng có hình riêng, ai cũng thấy (`effects.md` mục 3). Xe nhấp nháy trắng khi trúng đòn, bốc khói
  đen khi còn dưới 35% máu, nổ tung khi bị hạ. Đạn giữ màu của nó cho mọi người, màu của người bắn nằm ở các vòng nó để lại phía sau.
  Xe giữ màu thiết kế, dưới gầm mọi xe có vầng sáng màu người chơi (`car-models.md`).

### 3.12 Mười kit

Cột "Hồi" là hồi chiêu, tính bằng giây. Chi tiết của từng khuôn nằm ở các mục 3.4 tới 3.9, thông số đầy đủ ở mục 5.

**Bồn Cầu.** Không có trong tài liệu kỹ năng. Skill thường giữ nguyên; bốn bản có Nộ làm lại ở bản 5.5 theo yêu cầu của bạn.

| Ô | Thường | Hồi | Có Nộ | Hồi |
| --- | --- | --- | --- | --- |
| Tấn công | **Súng Ray:** 2 viên × 5 ST, xa 45 m | 1 | **Bồn Cầu Khổng Lồ:** 22 ST, nước văng 8 ST trong 5 m. Vỡ thành vòng xoáy 12 m: hút vào, nhấc lên và cuốn đi 0.9 giây, rồi hất văng | 1.2 |
| | | | **Nộ Chùm:** 6 viên × 7 ST cùng lúc, hình nón 12° mỗi bên | 1 |
| Trap | **Phao Thông Cống:** Bay tới chỗ tâm ngắm, xa 28 m. 8 ST và trói 1.5 giây | 12 | Phao to gấp ba: 16 ST, trói 2.1 giây, bắt xe trong 5.5 m | 3.6 |
| Phòng thủ | **Đậy Nắp:** Bất tử 1.5 giây, vẫn đánh được | 16 | **Khiên Cầu Nước:** 3 giây bất tử, bật đạn về phía kẻ bắn, hút xe trong 6 m vào rồi hất văng, không lấy máu | 4.8 |
| Di chuyển | **Xả Nước:** Chạy nhanh ×1.8 trong 3 giây | 9 | **Xả Nước Tàng Hình:** ×2.07 trong 3 giây, người khác không thấy xe | 1.8 |

Một xe chạy 18 m/s dính Phao thì trượt thêm 1.3 m rồi đứng yên. Trong lúc nó bị trói, chủ bắn trúng được 2 loạt: tổng cộng 28 ST.

**Lavabo.** Khống chế đám đông, kiểm soát diện rộng.

| Ô | Thường | Hồi | Có Nộ | Hồi |
| --- | --- | --- | --- | --- |
| Tấn công | **Pháo Nước:** 5.5 ST mỗi 0.4 giây, xa 36 m, đẩy nhẹ | 0.4 | **Lavabo Khổng Lồ:** 18 ST, nước nổ 10 ST trong 6 m, văng và trượt 0.8 giây | 1.2 |
| | | | **Pháo Nước Hình Nón:** Giữ để phun tới 3 giây: 28 ST mỗi giây, xa 20 m, đẩy lùi cả đám | 1 |
| Trap | **Bẫy Chén Đĩa Bẩn:** Rộng 6 m, 10 giây. Ai lọt vào bị trói bánh 1.2 giây | 12 | Rộng 9 m, 14 giây, trói 2 giây | 3.6 |
| Phòng thủ | **Khiên Nước:** 2 giây chặn đạn từ mọi phía | 15 | 4 giây, và bớt 60% của mọi sát thương khác. Hết giờ chén đĩa văng ra, đẩy văng xe trong 8 m | 4.8 |
| Di chuyển | **Động Cơ Phản Lực Nước:** Chạy nhanh ×1.7 trong 3 giây | 9 | Bay cao 6.5 m trong 3 giây, nhanh ×1.4 | 2 |

Pháo Nước Hình Nón xô một xe hạng trung đi 26 m, nên bình thường không ai ăn đủ cả lượt. Trừ xe đang bị trói: luồng nước không xô nó đi được,
trói 2 giây rồi phun vào là 59 ST.

**Chảo.** Cân bằng, phản công.

| Ô | Thường | Hồi | Có Nộ | Hồi |
| --- | --- | --- | --- | --- |
| Tấn công | **Phóng Trứng Ốp La:** 3 quả trứng × 5 ST, xa 32 m | 1.25 | **Chảo Khổng Lồ Bốc Lửa:** 20 ST, lửa nổ 10 ST trong 5 m | 1.2 |
| | | | **Bão Trứng Ốp La:** 4 chùm liền nhau, mỗi chùm 5 quả × 3 ST, tỏa 18° mỗi bên | 1.2 |
| Trap | **Bẫy Dầu Ăn:** Rộng 8 m, 8 giây, chậm 40% | 12 | Rộng 12 m, 12 giây, chậm 60% và trượt bánh | 3.6 |
| Phòng thủ | **Khiên Chảo:** 3 giây chặn đạn từ trước mũi, 80° mỗi bên | 14 | 4 giây bật đạn từ mọi phía ngược lại đúng đường cũ | 4.8 |
| Di chuyển | **Tăng Tốc Lò Xo:** Chạy nhanh ×1.7 trong 3 giây | 9 | Lò xo dưới đuôi bật xe lên cao 8 m, xa 40 m. Đáp xuống là bấm nhảy tiếp được | 0.25 |

Trứng tỏa ra: tới 15 m thì trúng đủ ba quả, từ 20 m chỉ còn một quả trúng xe hạng nhẹ và hạng trung.

**Thớt.** Cận chiến, sát thương cao.

| Ô | Thường | Hồi | Có Nộ | Hồi |
| --- | --- | --- | --- | --- |
| Tấn công | **Phóng Dao:** 13 ST mỗi 1.8 giây, chỉ xa 22 m | 1.8 | **Dao Đầu Bếp Khổng Lồ:** 25 ST và hất văng rất xa, lan 8 ST trong 4 m | 1.2 |
| | | | **Bão Dao:** 2 loạt, mỗi loạt 9 con dao × 8 ST, dàn ngang 30° mỗi bên, xa 26 m | 1.5 |
| Trap | **Bẫy Dao Nhà Bếp:** Rộng 6 m, 10 giây. Dao bật lên 9 ST, 3 giây một lần, và chậm 35% | 12 | Rộng 9 m, 14 giây. Dao 8 ST, bật mỗi 0.7 giây | 3.6 |
| Phòng thủ | **Khiên Thớt Xoay:** 3 giây chặn đạn từ trước mũi, 75° mỗi bên | 14 | 4 giây chặn mọi phía, chém xe trong 2 m: 10 ST mỗi giây | 4.8 |
| Di chuyển | **Lao Tới Bằng Dao:** Chạy nhanh ×1.8 trong 2.5 giây | 9 | Lao húc ×2.2 trong 2 giây: 18 ST, hất văng tới trước | 2 |

Xe duy nhất mà bẫy tự gây nhiều sát thương. Ai đuổi sát phía sau thì quay súng lại, ném bẫy ngay trước mũi họ.

**Tủ Lạnh.** Khống chế, làm suy yếu đối thủ.

| Ô | Thường | Hồi | Có Nộ | Hồi |
| --- | --- | --- | --- | --- |
| Tấn công | **Pháo Thực Phẩm Đông Lạnh:** 12 ST mỗi 1.95 giây, xa 45 m | 1.95 | **Kem Khổng Lồ:** 18 ST, mảnh băng 10 ST trong 5.5 m, chậm 30% trong 1.5 giây | 1.2 |
| | | | **Bão Tuyết:** Giữ để phun tới 3 giây: 22 ST mỗi giây, xa 18 m, đóng băng 1 giây rồi chậm 30% | 1 |
| Trap | **Bẫy Mặt Băng:** Rộng 8 m, 8 giây, trượt bánh | 12 | Rộng 12 m, 12 giây, ra rồi còn trượt 1.6 giây | 3.6 |
| Phòng thủ | **Khiên Tủ Lạnh:** 4 giây đỡ hộ 35 ST | 16 | Khối băng 3.5 m chặn mọi thứ bay vào trong 4 giây, trói bánh xe nào chạm vào 1.2 giây, rồi vỡ tung: 8 ST và chậm 40% trong 6 m | 5 |
| Di chuyển | **Tăng Tốc Băng Giá:** Chạy nhanh ×1.7 trong 3 giây | 10 | ×2 trong 3 giây, để lại vệt băng rộng 3 m | 2 |

Nhiều máu nhất và chậm nhất. Mỗi viên đạn đều nặng, nên hợp với đánh từ sau chỗ nấp: ló ra, bắn một viên, lùi vào.

**Máy Giặt.** Kiểm soát diện rộng, phá rối đối thủ.

| Ô | Thường | Hồi | Có Nộ | Hồi |
| --- | --- | --- | --- | --- |
| Tấn công | **Pháo Quần Áo:** 3 cục quần áo và xà phòng × 4 ST, xa 38 m | 1.25 | **Bóng Quần Áo Khổng Lồ:** 18 ST, bung ra 10 ST trong 6 m, trượt 1.2 giây | 1.2 |
| | | | **Lốc Xoáy Máy Giặt:** Giữ để phun tới 3 giây: 26 ST mỗi giây, xa 18 m, cuốn cả đám vào giữa | 1 |
| Trap | **Bẫy Bong Bóng Xà Phòng:** Rộng 8 m, 8 giây, chậm 25% và trượt bánh | 12 | Rộng 12 m, 12 giây, chậm 35%, bong bóng nhốt lại 1 giây | 3.6 |
| Phòng thủ | **Khiên Xoáy Nước:** 3 giây bớt 60% mọi sát thương | 14 | Lốc nước 4 m gạt đạn lệch đi trong 4 giây, hút xe trong 8 m vào rồi hất văng | 4.8 |
| Di chuyển | **Tăng Tốc Xoay:** Chạy nhanh ×1.7 trong 3 giây | 10 | Cuộn tròn lao húc ×2 trong 3 giây: 12 ST, hất văng tới trước | 2 |

Đạn chậm nhất trong mười xe: từ 20 m trở ra phải ngắm trước hơn 7 m (4.3). Trên sân trống nó yếu hơn hẳn các xe khác (4.5).

**Lò Vi Sóng.** Sát thương bùng nổ, sát thương diện rộng.

| Ô | Thường | Hồi | Có Nộ | Hồi |
| --- | --- | --- | --- | --- |
| Tấn công | **Pháo Vi Sóng:** 4 ST mỗi 0.3 giây, xa 45 m | 0.3 | **Bắp Rang Phát Nổ:** 20 ST, bắp nổ 14 ST trong 6 m | 1.2 |
| | | | **Siêu Pháo Vi Sóng:** Dồn 0.5 giây rồi phụt: 45 ST, xa 20 m. Chạm là nổ, thêm 14 ST trong 4 m | 1.2 |
| Trap | **Bẫy Mặt Nhiệt:** Rộng 7 m, 6 giây, bỏng 6 ST mỗi giây | 12 | Rộng 10 m, bỏng 9 ST mỗi giây. Sau 3 giây thì nổ: 16 ST và hất tung | 4 |
| Phòng thủ | **Khiên Cửa Lò Vi Sóng:** 3 giây chặn đạn từ trước mũi, 70° mỗi bên | 14 | Vòm 5 m hút đạn trong 4 giây, rồi xả ra trong 7 m: 6 ST cộng nửa số đã hút, đẩy văng | 5 |
| Di chuyển | **Tăng Tốc Quá Nhiệt:** Chạy nhanh ×1.8 trong 3 giây | 9 | ×2.1 trong 3 giây, để lại vệt lửa 5 ST mỗi giây | 2 |

Ít máu nhất, bắn nhanh và xa. Đứng yên trong bẫy của nó từ đầu tới cuối thì mất 42 máu, có Nộ thì 52.

**Lò Nướng Bánh.** Tấn công tầm xa, đẩy lùi đối thủ.

| Ô | Thường | Hồi | Có Nộ | Hồi |
| --- | --- | --- | --- | --- |
| Tấn công | **Pháo Bánh Mì Nướng:** 2 lát × 5 ST, xa 60 m, đẩy lùi | 1.15 | **Bánh Mì Bơ Khổng Lồ:** 18 ST, bơ nóng 9 ST trong 5 m, trượt 1 giây | 1.2 |
| | | | **Súng Máy Bánh Mì:** 10 đợt liền nhau, mỗi đợt 2 lát × 4 ST, dàn ngang 20° mỗi bên, xa 50 m | 1.5 |
| Trap | **Bẫy Bơ Trơn Trượt:** Rộng 7 m, 8 giây. Xe lọt vào quay một vòng rồi trượt | 12 | Rộng 11 m, 12 giây, mất lái lâu gần gấp đôi | 3.6 |
| Phòng thủ | **Giáp Vỏ Bánh Mì:** 4 giây đỡ hộ 35 ST | 15 | 4 giây bật đạn từ mọi phía về chỗ kẻ bắn. Lát bánh khổng lồ quanh xe bị bắn hay bị chạm thì bật ra và nổ: đẩy văng, chậm 40% trong 6 m | 4.8 |
| Di chuyển | **Bật Bánh Mì:** Chạy nhanh ×1.7 trong 3 giây | 9 | Nhảy cao 4 m, xa 30 m. Đáp xuống là bấm nhảy tiếp được | 0.25 |

Súng xa nhất, và bánh bay nhanh nên vẫn dễ trúng ở xa. Giữ khoảng cách trên 48 m thì không xe nào khác bắn tới.

**Nồi Cơm Điện.** Phòng thủ, phá rối đối thủ.

| Ô | Thường | Hồi | Có Nộ | Hồi |
| --- | --- | --- | --- | --- |
| Tấn công | **Pháo Cơm:** 8 ST mỗi 0.8 giây, xa 40 m | 0.8 | **Viên Cơm Dẻo Khổng Lồ:** 18 ST, dính vào xe trúng: chậm 50% trong 3 giây. Không lan | 1.2 |
| | | | **Nổ Áp Suất:** Dồn 0.6 giây rồi phụt: 48 ST, xa 16 m, đẩy lùi rất mạnh | 1.2 |
| Trap | **Bẫy Cơm Dẻo:** Rộng 7 m, 8 giây, chậm 45% | 12 | Rộng 10 m, 12 giây, chậm 55%, sợi cơm trói 1.3 giây | 3.6 |
| Phòng thủ | **Khiên Hơi Nước:** 2.5 giây gạt đạn từ mọi phía lệch đi | 15 | 4 giây chặn mọi phía. Trúng đòn thì xả hơi: 4 ST và đẩy văng trong 6 m. Hết giờ bong bóng hơi nổ, đẩy văng xe trong 7 m | 4.8 |
| Di chuyển | **Tên Lửa Hơi Nước:** Chạy nhanh ×1.7 trong 3 giây | 9 | Dồn 0.5 giây rồi bay cao 7 m trong 3 giây, nhanh ×1.4 | 2 |

Nổ Áp Suất đẩy một xe hạng trung đi 26 m nếu trúng dọc thân, 9 m nếu trúng ngang.

**Máy Xay.** Sát thương diện rộng, hút đối thủ.

| Ô | Thường | Hồi | Có Nộ | Hồi |
| --- | --- | --- | --- | --- |
| Tấn công | **Pháo Trái Cây:** 3.5 ST mỗi 0.22 giây, xa 32 m | 0.22 | **Bom Trái Cây Khổng Lồ:** 20 ST, nước ép nổ 12 ST trong 6 m | 1.2 |
| | | | **Bão Trái Cây:** Giữ để phun tới 3 giây: 32 ST mỗi giây, xa 18 m, rộng 30° mỗi bên | 1 |
| Trap | **Bẫy Lốc Xoáy:** Rộng 10 m, 3.5 giây. Hút vào giữa và chậm 30% | 13 | Rộng 14 m, hút mạnh hơn, chậm 40%. Hết giờ thì nổ: 14 ST và hất văng | 4.5 |
| Phòng thủ | **Khiên Lưỡi Dao Xoay:** 2 giây chặn đạn từ mọi phía | 15 | Lốc 4 m nghiền đạn trong 4 giây. Hút xe trong 8 m vào rồi hất văng, không lấy máu | 4.8 |
| Di chuyển | **Tăng Tốc Máy Xay:** Chạy nhanh ×1.6 trong 3 giây | 9 | Lao húc ×1.9 trong 3 giây: 10 ST, hất văng sang hai bên | 2 |

Bắn nhanh nhất và gây nhiều sát thương nhất khi giữ được tâm ngắm trên địch, nhưng máu mỏng
và phải lại gần. Hút địch vào giữa bẫy rồi quay lại phun thì hai skill bổ trợ nhau.

## 4. Công thức (Formulas)

### 4.1 Thứ tự một nhịp

1. Bot nghĩ ra input. Input của người được kiểm lại.
2. Từng xe lái (`car-handling.md` 4.2), rồi từng cặp xe va nhau (4.4), cú lao húc cũng tính ở đây. Rồi gỡ kẹt.
3. Hiệu ứng trừ một nhịp, rồi xe đang cháy mất máu nếu tới lượt. Sét và cùm đã hẹn giờ thì giáng xuống. Rồi tới vật phẩm và bẫy rơi: rơi, nằm
   chờ, được nhặt hay bị chạm vào (`items.md` 4.1).
4. Phao và mìn: cái đang bay thì bay tiếp, cái nằm dưới đất thì trừ giờ, bắt xe nếu có xe trong tầm. Rồi tới bẫy và vệt.
5. Skill của từng xe: skill đang chạy trước (luồng phun và khiên có lưỡi dao đánh ở đây), rồi tới lần bấm mới.
6. Đạn bay, gặp vòm, khiên, xe, mìn hay vật cứng.
7. Xe bị hạ từ trước trở lại nếu đủ giờ. Xe vừa hết máu bị loại.

Hiệu ứng trừ **trước** khi skill mới bắt đầu, nên skill nào cũng kéo dài đủ thời gian của nó.

Mọi thời gian lưu bằng số nhịp nguyên: giây × 60, làm tròn.

### 4.2 Thời gian hạ xe

Đo trong mô phỏng, giữ chuột, xe bị bắn đứng yên, **trúng hết**, kể cả thời gian bay (giây). Bắn từ xa hơn mà vẫn trong tầm thì lâu thêm chưa
tới 1 giây, trừ Chảo:

| Súng | ST mỗi giây | Lavabo (85 máu) | Bồn Cầu (100 máu) | Tủ Lạnh (135 máu) |
| --- | --- | --- | --- | --- |
| Pháo Trái Cây (Máy Xay) | 15.9 | 5.3 | 6.2 | 8.4 |
| Pháo Nước (Lavabo) | 13.8 | 6.1 | 7.3 | 9.7 |
| Pháo Vi Sóng (Lò Vi Sóng) | 13.3 | 6.4 | 7.3 | 10.0 |
| Phóng Trứng Ốp La (Chảo), tới 15 m | 12 | 6.4 | 7.6 | 10.1 |
| – từ 20 m, chỉ một quả trúng | 4 | 20.3 | 24.0 | 10.3 (vẫn đủ ba quả) |
| Súng Ray (Bồn Cầu) | 10 | 8.1 | 9.2 | 13.1 |
| Pháo Cơm (Nồi Cơm Điện) | 10 | 8.2 | 9.8 | 12.9 |
| Pháo Quần Áo (Máy Giặt) | 9.6 | 8.9 | 10.2 | 13.9 |
| Pháo Bánh Mì Nướng (Lò Nướng Bánh) | 8.7 | 9.3 | 10.6 | 15.1 |
| Phóng Dao (Thớt) | 7.2 | 10.9 | 12.7 | 18.1 |
| Pháo Thực Phẩm Đông Lạnh (Tủ Lạnh) | 6.2 | 13.8 | 15.8 | 21.6 |

Brief muốn khoảng 9–11 giây với xe hạng trung. Bản này trải rộng hơn, từ 6 tới 16 giây, và đó là cố ý:

- **Súng nhanh phải giữ tâm ngắm trên địch suốt cả lượt.** Máy Xay, Lavabo và Chảo còn phải lại gần: tầm chỉ 32–36 m.
- **Súng chậm dồn sát thương vào một viên.** Ló ra khỏi chỗ nấp một giây thì Tủ Lạnh vẫn gây đủ 12 ST, còn Máy Xay bắn được 5 viên và phải
  trúng ít nhất 4 thì mới hơn. Tủ Lạnh và Thớt cũng nhiều máu hơn.

Mười xe ngang nhau khi bot lái trên Mặt Trăng (4.5), nơi có nhiều chỗ nấp. Với người chơi trên sân trống thì chưa biết. Nếu thấy Tủ Lạnh hay
Thớt bắn yếu quá thì tăng `damage` của súng trước.

Súng Ray của Bồn Cầu bắn từng xe, cách 20 m:

| Lò Vi Sóng | Lavabo, Máy Xay | Lò Nướng Bánh | Bồn Cầu, Nồi Cơm Điện | Chảo | Thớt | Máy Giặt | Tủ Lạnh |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 7.3 | 8.2 | 9.2 | 9.3 | 10.2 | 11.3 | 12.2 | 13.2 |

### 4.3 Ngắm đón đầu

Quãng đón đầu = tốc độ ngang của mục tiêu × khoảng cách / tốc độ đạn. Với xe chạy ngang 18 m/s, phải ngắm trước (m):

| Súng | 10 m | 20 m | 30 m | 40 m |
| --- | --- | --- | --- | --- |
| Súng Ray, 120 m/s | 1.5 | 3.0 | 4.5 | 6.0 |
| Pháo Vi Sóng, 110 m/s | 1.6 | 3.3 | 4.9 | 6.5 |
| Pháo Bánh Mì Nướng, 90 m/s | 2.0 | 4.0 | 6.0 | 8.0 |
| Phóng Dao, 80 m/s | 2.3 | 4.5 | – | – |
| Phóng Trứng Ốp La, 75 m/s | 2.4 | 4.8 | 7.2 | – |
| Pháo Nước, 70 m/s | 2.6 | 5.1 | 7.7 | – |
| Pháo Trái Cây, 65 m/s | 2.8 | 5.5 | 8.3 | – |
| Pháo Thực Phẩm Đông Lạnh, Pháo Cơm, 60 m/s | 3.0 | 6.0 | 9.0 | 12.0 |
| Pháo Quần Áo, 50 m/s | 3.6 | 7.2 | 10.8 | – |
| Món đồ khổng lồ, 45 m/s | 4.0 | 8.0 | 12.0 | 16.0 |

Một xe dài khoảng 2.6 m, nên trong 10 m gần như ngắm đâu trúng đó với mọi súng. Luồng phun thì không cần đón đầu.

Phao Thông Cống bay chậm hơn đạn 3.5 lần. Cũng với xe chạy ngang 18 m/s:

| Khoảng cách | 5 m | 10 m | 20 m | 28 m |
| --- | --- | --- | --- | --- |
| Thời gian bay (s) | 0.15 | 0.29 | 0.59 | 0.82 |
| Phải ngắm trước (m) | 2.6 | 5.3 | 10.6 | 14.8 |

### 4.4 Skill, đo trong mô phỏng

Ba số liền nhau là xe nhẹ / trung / nặng (Lavabo / Bồn Cầu / Tủ Lạnh). "Văng" là quãng đường từ lúc bị đẩy tới lúc đứng yên.

**Bẫy.** Xe trung chạy 18 m/s thẳng qua giữa bẫy, giữ ga:

| Bẫy | Thường | Có Nộ |
| --- | --- | --- |
| Bẫy Chén Đĩa Bẩn | Đứng lại, mất 1.8 giây | Đứng lại, mất 2.6 giây |
| Bẫy Dầu Ăn | Còn 10.8 m/s, mất 0.6 giây | Còn 7.2 m/s, mất 1.5 giây |
| Bẫy Dao Nhà Bếp | 9 ST, còn 11.7 m/s, mất 0.8 giây. Đỗ trong đó tới hết: 36 ST | 16 ST. Đỗ trong đó tới hết: 136 ST |
| Bẫy Mặt Băng | Không chậm, nhưng bẻ lái hết cỡ 1 giây chỉ quay được 25° thay vì 68° | Quay được 21° |
| Bẫy Bong Bóng Xà Phòng | Còn 13.5 m/s, mất 0.3 giây, quay được 26° | Đứng lại, mất 3.1 giây |
| Bẫy Mặt Nhiệt | 9 ST. Đỗ trong đó tới hết: 42 ST | 13.5 ST. Đỗ trong đó tới lúc nổ: 52 ST, bay lên 2.4 m |
| Bẫy Bơ Trơn Trượt | Quay một vòng, còn 6 m/s, mất 1 giây | Quay một vòng, gần như đứng lại, mất 2.3 giây |
| Bẫy Cơm Dẻo | Còn 9.9 m/s, mất 0.8 giây | Đứng lại, mất 3 giây |
| Bẫy Lốc Xoáy | Còn 12.6 m/s, mất 0.7 giây | Mất 1.3 giây, và 14 ST vì còn trong tầm nổ |

- Lốc Xoáy hút một xe đang đỗ ở mép vào tới giữa trong 0.8 giây. Đang ở giữa mà đạp hết ga: bản thường ra sau 1.3 / 1.6 / 2.2 giây. Bản có Nộ
  thì ga thường không ra được, dùng skill di chuyển thì 0.9 tới 1.6 giây.
- Lốc có Nộ nổ lúc hết giờ: xe ở cách tâm 1 m văng 28 / 14 / 8 m.
- Cắt ngang vệt lửa mất 5 máu, bám đuôi ngay trong vệt mất 32.5. Cắt ngang vệt băng thì trượt 1 giây.

**Đẩy và hất** một xe đang đỗ:

| Đòn | Trúng dọc thân | Trúng ngang thân |
| --- | --- | --- |
| Pháo Nước bắn 2 giây | 1.0 / 0.6 / 0.3 m | 0.7 / 0.6 / 0.5 m |
| Pháo Bánh Mì Nướng bắn 2 giây | 2.2 / 1.3 / 0.5 m | 0.7 / 0.7 / 0.6 m |
| Pháo Nước Hình Nón, cả lượt 3 giây, từ 8 m | 36 / 28 / 20 m | 17 / 16 / 15 m |
| Nổ Áp Suất, từ 8 m | 36 / 26 / 14 m | 11 / 9 / 7 m |
| Siêu Pháo Vi Sóng, từ 8 m | 6 / 4 / 2 m | 3 / 3 / 2 m |
| Vòm Lò Vi Sóng xả ra, cách 1 m | 19 / 12 / 6 m | |
| Hơi của Nồi Cơm Điện xả ra, cách 1 m | 14 / 9 / 5 m | |
| Khối băng Tủ Lạnh vỡ, cách 1 m | 3.5 / 2.2 / 1.1 m | |
| Khiên Cầu Nước của Bồn Cầu, cách 1 m | 41 / 29 / 17 m | 20 / 15 / 10 m |
| Lốc của Máy Xay và của Máy Giặt, cách 1 m | 45 / 32 / 19 m | 22 / 17 / 11 m |
| Chén đĩa của Lavabo văng ra, cách 1 m | 35 / 26 / 13 m | 17 / 13 / 9 m |
| Bong bóng hơi của Nồi Cơm Điện nổ, cách 1 m | 33 / 24 / 12 m | 14 / 11 / 7 m |
| Lát bánh của Lò Nướng Bánh nổ, xe chạm vào nó | 19 / 13 / 8 m | 10 / 8 / 6 m |

Trúng ngang thì lốp bám đường nên đi ngắn hơn nhiều.

**Lao húc** vào một xe đang đỗ, đã lên tốc độ:

| Xe | ST | Xe kia bay với (m/s) | Văng (m) |
| --- | --- | --- | --- |
| Máy Giặt | 12 | 41 / 39 / 37 | 68 / 56 / 44 |
| Thớt | 18 | 46 / 44 / 42 | 76 / 66 / 53 |
| Máy Xay, hất ngang | 10 | 20 / 16 / 11 | 17 / 13 / 8 |

Đo trên mặt đất trống vô hạn. Sân thật rộng 120 m nên xe bị húc thường dừng ở vật cản hay ở mép sân, và đâm vào đó không mất thêm máu.

**Luồng phun:**

| Đo gì | Kết quả |
| --- | --- |
| Trúng trọn một lượt, xe không bị xô đi | Lavabo 84 ST, Tủ Lạnh 66, Máy Giặt 78, Máy Xay 96, Lò Vi Sóng 59, Nồi Cơm Điện 48 |
| Lavabo phun vào xe đang đỗ cách 8 m | 42 / 50 / 76 ST trước khi nó văng ra khỏi tầm |
| Lavabo phun vào xe trung đang lao thẳng tới với 18 m/s | Sau 1 giây nó còn chạy 5 m/s |
| Máy Giặt phun vào xe đỗ cách 16 m | Bị cuốn vào giữa luồng sau 0.8 giây |
| Xe đang chạy hết ga ra xa, cách Máy Giặt 10 m | Ra khỏi luồng sau 0.8 / 1.0 / 1.6 giây |

**Khiên cắt xe ở gần:** đứng sát Thớt đang bật khiên có Nộ suốt 4 giây thì mất 40 máu.

**Khiên hất, hút, giữ và nổ** (bản 5.5 tới 5.7), không đòn nào lấy máu:

- Lốc của Máy Xay hút một xe đang đỗ có mép cách 8 m tới chỗ bị hất trong 0.63 giây (cách 6 m: 0.38 giây, cách 4 m: 0.13 giây). Bị hất ngang
  thân, nó dừng lại cách Máy Xay 28 / 22 / 17 m. Quả cầu nước của Bồn Cầu hút một xe cách 6 m trong 0.53 giây (cách 4 m: 0.25 giây), và nó
  dừng lại cách Bồn Cầu 25 / 20 / 15 m.
- Lốc của Máy Giặt hút từ 8 m trong 0.67 giây (từ 6 m: 0.43 giây, từ 4 m: 0.18 giây), rồi xe kia dừng lại cách nó 28 / 22 / 17 m. Xe lao
  thẳng tới hết ga không chạm được vào nó: mép xe tới gần nhất là 2.4 / 2.5 / 2.5 m. Đang quay mũi ra ngoài mà đạp hết ga ngay lúc lốc nổi
  lên thì thoát được từ 5 m (xe nhẹ, xe vừa) hay từ 7 m (xe nặng). Từ 3 m thì không kịp. Máy Xay cũng đúng như vậy.
- Xe lao thẳng tới hết ga không chạm được vào quả cầu nước hay cơn lốc. Mép xe tới gần nhất là 2.2 / 2.1 m với Bồn Cầu (xe nhẹ / trung, xe
  nặng chạy 80 m không kịp tới trong 3 giây) và 2.8 / 2.5 / 2.6 m với Máy Xay. Không có va chạm nào.
- Xe lao hết ga vào khối băng của Tủ Lạnh thì bánh bị giữ 1.2 giây, nhưng đà còn lại đưa nó trượt tới chạm Tủ Lạnh và đẩy Tủ Lạnh đi 1.1 m
  (xe nhẹ) hay 0.3 m (xe trung). Cú chạm đó không lấy máu của ai.
- Xe lao thẳng tới hết ga không chạm được vào Lò Nướng Bánh đang bật giáp. Mép xe tới gần nhất là 1.0 / 1.0 / 1.1 m, rồi một lát bánh đẩy
  nó ra. Trong 4 giây xe nhẹ và xe trung quay lại kịp để ăn lát thứ hai, và bị chậm tổng cộng 1.9 / 1.6 / 0.7 giây. Xe nằm lì sát giáp cả
  4 giây thì cả bảy lát đều nổ.
- Bắn Lò Nướng Bánh từ gần (tâm hai xe cách nhau 4 tới 8 m) thì viên đạn bật về, và lát bánh nổ đẩy kẻ bắn ra xa như khi chạm vào. Cách 10 m
  thì chỉ xe nặng, vốn to nhất, còn trong tầm nổ. Xa hơn nữa thì chỉ còn viên đạn bật về.
- Vòng xoáy của Bồn Cầu Khổng Lồ giữ xe 0.9 giây, nhấc nó lên 1.9 m, cuốn nó gần nửa vòng quanh tâm, rồi hất thẳng ra ngoài. Xe bị trúng
  thẳng dừng lại cách tâm 32 / 21 / 12 m. Xe đỗ cách đó 3 m bị hút vào, rồi bị hất ngang thân: nó dừng lại cách tâm 19 / 14 / 10 m.

**Bay và nhảy** (không phụ thuộc trọng lực của sân):

| Skill | Kết quả |
| --- | --- |
| Lavabo bay | Gần đủ 6.5 m sau 1.3 giây. Trong 3 giây đi được 84 m, rồi chạm đất sau 0.8 giây |
| Nồi Cơm Điện bay | Dồn 0.5 giây, gần đủ 7 m sau 1.9 giây. Trong 3 giây đi được 73 m |
| Chảo nhảy | Một cú 1.8 giây, cao 7.9 m, xa 39.9 m, bay ngang 22 m/s. Bấm liên tục trong 10 giây của vật phẩm: 5 cú, 221 m |
| Lò Nướng Bánh nhảy | Một cú 1.27 giây, cao 3.9 m, xa 29.7 m, bay ngang 24 m/s. Bấm liên tục trong 10 giây: 7 cú, 233 m |

Quãng đường trong 5 giây chạy hết ga (m). Mỗi skill bấm một lần, lúc bắt đầu:

| | Bồn Cầu | Lavabo | Chảo | Thớt | Tủ Lạnh | Máy Giặt | Lò Vi Sóng | Lò Nướng | Nồi Cơm | Máy Xay |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Không skill | 90 | 100 | 93 | 83 | 75 | 78 | 90 | 93 | 88 | 100 |
| Skill thường | 136 | 145 | 134 | 117 | 107 | 111 | 136 | 134 | 126 | 138 |
| Có Nộ | 153 | 132 | 99 | 126 | 122 | 126 | 156 | 99 | 115 | 159 |

Bốn xe bay hoặc nhảy (Lavabo, Chảo, Lò Nướng, Nồi Cơm) có Nộ thì đi được ít hơn bản thường. Đổi lại chúng qua được vật cản và bẫy, và hồi
chiêu ngắn nên dùng được nhiều lần trong 10 giây. Đáp xuống là bấm nhảy tiếp thì trong 5 giây đó Chảo đi được 110 m, Lò Nướng 116 m.

**Nhảy cao 8 m thì lên được nóc mọi vật** (đo bằng 90 000 lượt lái nhảy ngẫu nhiên trên hai sân): từ mặt đất lên nóc lò nướng bánh khổng lồ
(6.6 m), rồi từ nóc này sang nóc kia tới nóc tủ lạnh (13.4 m), cao nhất 22 m. Không chỗ nào giữ xe lại: có 27 lượt xe rơi vào khe giữa hai
vật và trượt ra sau hơn nửa giây, lâu nhất 1.1 giây. Cú nhảy cũ cũng vậy. Không ai vượt được mép sân. Trên Sao Mộc, 36% số hướng nhảy đáp
trúng sàn (cú nhảy cũ 33%), và từ chỗ nào cũng có ít nhất một hướng như thế.

### 4.5 Mười kit đánh nhau

Cho bot lái từng cặp xe đánh tay đôi trên **Mặt Trăng**, không có vật phẩm: 80 trận mỗi cặp, 3 600 trận, trung bình 43 giây một trận. Mỗi ô là
tỉ lệ (%) xe ở đầu hàng thắng xe ở đầu cột:

|  | Bồn Cầu | Lavabo | Chảo | Thớt | Tủ Lạnh | Máy Giặt | Lò Vi Sóng | Lò Nướng | Nồi Cơm | Máy Xay | Chung |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Bồn Cầu | – | 65 | 51 | 39 | 40 | 52 | 68 | 55 | 52 | 58 | **53** |
| Lavabo | 35 | – | 41 | 32 | 50 | 51 | 40 | 57 | 56 | 42 | **45** |
| Chảo | 49 | 59 | – | 46 | 62 | 62 | 47 | 48 | 64 | 51 | **54** |
| Thớt | 61 | 68 | 54 | – | 47 | 45 | 59 | 57 | 61 | 47 | **55** |
| Tủ Lạnh | 60 | 50 | 38 | 53 | – | 48 | 38 | 60 | 58 | 42 | **49** |
| Máy Giặt | 48 | 49 | 38 | 55 | 52 | – | 49 | 54 | 51 | 31 | **47** |
| Lò Vi Sóng | 32 | 60 | 53 | 41 | 62 | 51 | – | 56 | 65 | 53 | **53** |
| Lò Nướng | 45 | 43 | 52 | 43 | 40 | 46 | 44 | – | 51 | 45 | **45** |
| Nồi Cơm | 48 | 44 | 36 | 39 | 42 | 49 | 35 | 49 | – | 34 | **42** |
| Máy Xay | 42 | 58 | 49 | 53 | 58 | 69 | 47 | 55 | 66 | – | **55** |

Bộ skill cũ trải từ 10% tới 86%, bộ này từ 42% tới 55%. Bẫy ném đi được làm Thớt mạnh hẳn lên (64% khi dao trong bẫy còn 12 ST), nên dao
giảm còn 9 ST, và Thớt về lại ngang các xe khác. Các bảng ở mục này đo với cỡ xe mới của Máy Xay và Lò Vi Sóng (`car-models.md`, bản 2.2).

**Có đủ vật phẩm, mười xe cùng lúc** (đo lại ở bản 5.6, có cả bẫy rơi và ba vật phẩm cả sân): 45 trận 4 phút trên Mặt Trăng, mỗi trận đủ
mười xe khác nhau. Số xe hạ được chia cho số lần bị hạ:

|  | Bồn Cầu | Lavabo | Chảo | Thớt | Tủ Lạnh | Máy Giặt | Lò Vi Sóng | Lò Nướng | Nồi Cơm | Máy Xay |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hạ được / bị hạ | 1.20 | 0.91 | 1.01 | 1.14 | 0.90 | 1.02 | 0.98 | 0.85 | 0.95 | 1.02 |
| Hạ được mỗi trận | 10.4 | 8.8 | 9.8 | 10.8 | 7.2 | 9.4 | 11.0 | 8.0 | 8.6 | 10.0 |
| Hạ được / bị hạ, bản 5.5 | 1.26 | 0.95 | 0.98 | 1.03 | 0.91 | 0.98 | 1.03 | 0.90 | 0.94 | 0.99 |
| Hạ được / bị hạ, ngay trước bản 5.5 | 1.12 | 0.97 | 0.96 | 1.20 | 0.95 | 0.95 | 1.08 | 0.87 | 0.83 | 1.00 |

Bồn Cầu mạnh lên ở bản 5.5 như bạn muốn, và vẫn đứng đầu. Các xe khác xê dịch trong khoảng sai số của 45 trận: đổi một luật nhỏ là cả 45 trận
diễn ra khác đi, và hai lần đo liền nhau của cùng một bản lệch nhau tới 0.09 ở cùng một xe. Giáp và cú nhảy của bản 5.6 cũng vậy: Chảo 0.98
thành 1.01, Lò Nướng Bánh 0.90 thành 0.85. Bot bị đẩy ra thì quay lại bắn tiếp, nên giáp nổ gần như không giúp nó hạ thêm ai. Người biết
dùng cú đẩy để thoát thân hay ủi nhau xuống vực thì khác. Mỗi phút có 2.1 lần một xe bị khiên hất văng và 0.3 lần bị băng giữ bánh.

**Bản 5.7** chỉ đổi khiên có Nộ của Máy Giặt. Cũng 45 trận đó: Máy Giặt 1.02 thành 0.96 trên Mặt Trăng, và 0.90 thành 0.94 trên Sao Mộc,
trong khoảng sai số. Mỗi phút giờ có 3.0 lần một xe bị khiên hất văng trên Mặt Trăng, và 2.1 lần trên Sao Mộc. Số lần rơi khỏi sân Sao Mộc là
5.3 mỗi phút, trước là 5.2. Hai bảng ở đây là của bản 5.6.

Cũng 45 trận như vậy trên **Sao Mộc**:

|  | Bồn Cầu | Lavabo | Chảo | Thớt | Tủ Lạnh | Máy Giặt | Lò Vi Sóng | Lò Nướng | Nồi Cơm | Máy Xay |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hạ được / bị hạ | 1.13 | 0.96 | 0.84 | 0.94 | 0.87 | 0.90 | 1.01 | 0.79 | 0.86 | 1.19 |
| Hạ được / bị hạ, bản 5.5 | 1.11 | 0.89 | 0.87 | 1.00 | 0.89 | 0.92 | 1.03 | 0.80 | 0.86 | 1.16 |
| Hạ được / bị hạ, ngay trước bản 5.5 | 0.95 | 0.89 | 0.96 | 1.05 | 0.89 | 0.97 | 1.04 | 0.94 | 0.91 | 0.96 |

Trên sân hở, hất một xe là dễ hạ nó: ở bản 5.5 số lần rơi khỏi sân tăng từ 4.5 lên 5.1 mỗi phút (giờ là 5.2), và **Máy Xay với Bồn Cầu lên
đầu** vì bot bật khiên có Nộ ngay khi trúng đòn, rồi khiên hất đối thủ khỏi sàn. Chảo và Lò Nướng Bánh đứng cuối, 0.84 và 0.79. Bot lái Chảo
giờ dám dùng lò xo ở đây (103 cú trong 45 trận, trước là 9: nó không nảy liên tục khi có vực), và chỉ nhảy tới chỗ có sàn. Nó rơi 109 lần,
trước là 99, trong khoảng sai số. Chưa chỉnh số nào theo sân này. Muốn hạ hai xe đứng đầu ở đây thì giảm `fling` hoặc `reach` của khiên có
Nộ (`items.md` 5.2).

**Trên sân thử trống trải** thì lệch hơn. Cũng 80 trận mỗi cặp:

| Bồn Cầu | Lavabo | Chảo | Thớt | Tủ Lạnh | Máy Giặt | Lò Vi Sóng | Lò Nướng | Nồi Cơm | Máy Xay |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 65 | 52 | 42 | 51 | 45 | 37 | 58 | 54 | 44 | 52 |

Không có chỗ nấp thì đạn nhanh lợi hẳn, đạn chậm thiệt hẳn: Bồn Cầu (120 m/s) lên đầu, Máy Giặt (50 m/s) xuống cuối. Đấu trường thật đều có
chỗ nấp như Mặt Trăng, nên số được chỉnh theo Mặt Trăng. Nếu sau này có arena trống thì tăng tốc độ đạn của Máy Giặt trước.

**Trên Vệ tinh Băng** (2027-01-01, có băng trơn và tinh thể phá được), 120 trận mỗi cặp, cạnh Mặt Trăng cùng phép đo:

| | Bồn Cầu | Lavabo | Chảo | Thớt | Tủ Lạnh | Máy Giặt | Lò Vi Sóng | Lò Nướng | Nồi Cơm | Máy Xay |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Vệ tinh Băng | 51 | 56 | 52 | 44 | 50 | 48 | 56 | 40 | 43 | 60 |
| Mặt Trăng | 53 | 44 | 53 | 54 | 51 | 47 | 52 | 46 | 44 | 57 |

Lavabo mạnh lên, Thớt và Lò Nướng Bánh yếu đi. Khe băng không phải là lý do: xe nào cũng chỉ ở dưới đó 2.7–2.9% thời gian (đo ngày 2026-12-31).
Chưa rõ vì sao, và chưa chỉnh số nào theo sân này.

**Trên Sao Mộc** (2026-12-29, 160 trận mỗi cặp, 7 200 trận, trung bình 21 giây một trận), sau khi sân bỏ lan can cầu và rào mép sàn:

| Bồn Cầu | Lavabo | Chảo | Thớt | Tủ Lạnh | Máy Giặt | Lò Vi Sóng | Lò Nướng | Nồi Cơm | Máy Xay |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 43 | 54 | 56 | 48 | 53 | 59 | 42 | 49 | 41 | 55 |

Lệch hơn Mặt Trăng, ít hơn sân thử, và trận ngắn hơn. 23% số trận kết thúc bằng một cú rơi (4% khi còn lan can). Xe nặng ít bị đẩy xuống hơn
xe nhẹ. Chưa chỉnh số nào theo sân này: bot không biết cố ý ủi nhau xuống, người thì biết. Chờ người chơi
thử.

Bot chỉ biết lượn quanh và bắn, nên các bảng này gần như chỉ đo **máu, sát thương và tầm súng**. Người thật biết giữ khoảng cách, nấp, dụ địch
vào bẫy, vòng ra sau một chiếc xe quay chậm. Vì vậy đây là điểm bắt đầu công bằng, chưa phải là cân bằng xong. Ba điều cần để ý khi chơi thử:

| Để ý | Vì sao | Muốn chỉnh thì thử |
| --- | --- | --- |
| Tủ Lạnh và Thớt trong tay người | Bắn chậm, ST mỗi giây thấp nhất. Bot dùng tốt vì hai xe này nhiều máu | Tăng `damage` của súng |
| Bẫy ném trúng thẳng xe | Bẫy bung ngay dưới xe bị trúng, nên trói và chậm thành đòn đánh xa. Bot ném lệch gấp 4 lần lúc bắn súng, người thì không | Giảm tầm ném (`seedRange`, đang 28 m), hoặc tăng hồi chiêu bẫy của xe nào trội lên |
| Tủ Lạnh trong trận đông | Đánh tay đôi 49%, trận mười xe thì hạ ít nhất: chậm nên tới trễ, và hay bị bắn từ nhiều phía | Tăng tốc độ xe, hoặc hồi súng nhanh hơn |

## 5. Thông số chỉnh (Tuning knobs)

Mọi số nằm trong JSON dạng `{ value, min, max, step, label }` và chỉnh được ngay trong game bằng bảng chỉnh số
(`npm run dev`, menu, "Mở bảng chỉnh số").

**Lưu ý:** bảng chỉnh số nhớ các số đã đổi trong trình duyệt, và số đó thắng số trong file. Trước đây từng chỉnh số của một skill thì bấm
"Về số gốc" để thấy bộ số mới.

### 5.1 Luật chung: `data/skills.json`, phần `rules`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| `controlImmunity` | Miễn khống chế sau khi vừa hết khống chế (s) | 2.5 | 0–6 | 0.5 |
| `creditTime` | Gây sát thương xong, còn được tính hạ gục trong (s) | 5 | 1–10 | 1 |
| `pressBuffer` | Bấm sớm trước khi hồi xong vẫn tính (s) | 0.15 | 0.02–0.4 | 0.01 |
| `seedDamage` | Viên đạn mang bẫy: sát thương | 4 | 0–30 | 1 |
| `seedSpeed` | Viên đạn mang bẫy: tốc độ bay (m/s) | 60 | 20–150 | 5 |
| `seedRange` | Viên đạn mang bẫy: bay xa nhất (m) | 28 | 5–90 | 1 |
| `mineFall` | Mìn bay: rơi nhanh (m/s²) | 30 | 10–80 | 5 |
| `mineArmTime` | Mìn: chạm đất rồi chờ kích hoạt (s) | 0.7 | 0–2 | 0.1 |
| `mineLife` | Mìn: tồn tại (s) | 20 | 5–60 | 5 |
| `mineLimit` | Mìn, bẫy: tối đa mỗi người. Có Hồi Chiêu Liên Tục thì theo `rapid.traps` (`items.md` mục 11.8) | 2 | 1–5 | 1 |
| `mineSight` | Mìn: đối thủ thấy từ (m) | 25 | 10–60 | 5 |
| `respawnDelay` | Sân thử: bị hạ rồi trở lại sau (s) | 3 | 1–10 | 1 |

### 5.2 Kit Bồn Cầu: `data/skills.json`, phần `kits.toilet`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| **`attack`: Súng Ray** | | | | |
| `damage` | Sát thương mỗi viên | 5 | 0.5–40 | 0.5 |
| `shots` | Số viên mỗi loạt | 2 | 1–12 | 1 |
| `shotGap` | Cách nhau giữa hai lần bắn trong một loạt (s) | 0.08 | 0.02–1 | 0.01 |
| `speed` | Tốc độ đạn (m/s) | 120 | 20–200 | 5 |
| `range` | Tầm bắn (m) | 45 | 10–90 | 1 |
| `thickness` | Bán kính viên đạn khi xét trúng xe (m) | 0.3 | 0–1 | 0.05 |
| `cooldown` | Hồi chiêu (s) | 1 | 0.1–5 | 0.01 |
| **`trap`: Phao Thông Cống** | | | | |
| `damage` | Sát thương | 8 | 0–40 | 1 |
| `root` | Trói (s) | 1.5 | 0–4 | 0.1 |
| `reach` | Nổ khi mép xe địch vào trong (m) | 1.5 | 0.5–6 | 0.1 |
| `speed` | Tốc độ bay (m/s) | 34 | 10–80 | 2 |
| `range` | Bắn xa nhất (m) | 28 | 8–60 | 1 |
| `cooldown` | Hồi chiêu (s) | 12 | 1–30 | 0.1 |
| **`defense`: Đậy Nắp** | | | | |
| `duration` | Bất tử (s) | 1.5 | 0.3–8 | 0.1 |
| `cooldown` | Hồi chiêu, tính từ lúc mở nắp (s) | 16 | 1–40 | 0.1 |
| **`move`: Xả Nước** | | | | |
| `speed` | Nhân tốc độ tối đa | 1.8 | 1–3 | 0.01 |
| `duration` | Kéo dài (s) | 3 | 0.3–8 | 0.1 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 9 | 0.5–40 | 0.1 |

### 5.3 Máu: `data/cars.json`, `hp` của từng xe

| Bồn Cầu | Lavabo | Chảo | Thớt | Tủ Lạnh | Máy Giặt | Lò Vi Sóng | Lò Nướng Bánh | Nồi Cơm Điện | Máy Xay |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 100 | 85 | 105 | 120 | 135 | 125 | 80 | 95 | 100 | 85 |

Khoảng chỉnh 40–250, bước 5.

Các bảng dưới đây là skill thường. Bản có Nộ nằm trong `strong` của từng kit: `items.md` mục 5.2 và 5.3.

### 5.4 Kit Lavabo: `data/skills.json`, phần `kits.lavabo`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| **`attack`: Pháo Nước** | | | | |
| `damage` | Sát thương mỗi viên | 5.5 | 0.5–40 | 0.5 |
| `speed` | Tốc độ đạn (m/s) | 70 | 20–200 | 5 |
| `range` | Tầm bắn (m) | 36 | 10–90 | 1 |
| `thickness` | Bán kính viên đạn khi xét trúng xe (m) | 0.3 | 0–1 | 0.05 |
| `push` | Đẩy xe trúng đạn (m/s, xe vừa) | 1.5 | 0–20 | 0.5 |
| `cooldown` | Hồi chiêu (s) | 0.4 | 0.1–5 | 0.01 |
| **`trap`: Bẫy Chén Đĩa Bẩn** | | | | |
| `radius` | Bán kính bẫy (m) | 3 | 1–12 | 0.5 |
| `life` | Nằm trên đất (s) | 10 | 1–30 | 0.5 |
| `root` | Giữ chặt bánh xe (s) | 1.2 | 0–4 | 0.1 |
| `cooldown` | Hồi chiêu (s) | 12 | 0.5–30 | 0.1 |
| **`defense`: Khiên Nước** | | | | |
| `duration` | Khiên kéo dài (s) | 2 | 0.3–8 | 0.1 |
| `angle` | Che mỗi bên mũi xe, 180 là quanh xe (độ) | 180 | 0–180 | 5 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 15 | 0.5–40 | 0.1 |
| **`move`: Động Cơ Phản Lực Nước** | | | | |
| `speed` | Nhân tốc độ tối đa | 1.7 | 1–3 | 0.01 |
| `duration` | Kéo dài (s) | 3 | 0.3–8 | 0.1 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 9 | 0.5–40 | 0.1 |

### 5.5 Kit Chảo: `data/skills.json`, phần `kits.pan`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| **`attack`: Phóng Trứng Ốp La** | | | | |
| `damage` | Sát thương mỗi viên | 5 | 0.5–40 | 0.5 |
| `shots` | Số viên mỗi loạt | 3 | 1–12 | 1 |
| `spread` | Tỏa ra mỗi bên (độ) | 4.5 | 0–60 | 0.5 |
| `speed` | Tốc độ đạn (m/s) | 75 | 20–200 | 5 |
| `range` | Tầm bắn (m) | 32 | 10–90 | 1 |
| `thickness` | Bán kính viên đạn khi xét trúng xe (m) | 0.35 | 0–1 | 0.05 |
| `cooldown` | Hồi chiêu (s) | 1.25 | 0.1–5 | 0.01 |
| **`trap`: Bẫy Dầu Ăn** | | | | |
| `radius` | Bán kính bẫy (m) | 4 | 1–12 | 0.5 |
| `life` | Nằm trên đất (s) | 8 | 1–30 | 0.5 |
| `slow` | Bớt tốc độ tối đa (0,4 là 40%) | 0.4 | 0–0.9 | 0.05 |
| `slowTime` | Chậm thêm sau khi ra khỏi bẫy (s) | 0.6 | 0–5 | 0.1 |
| `cooldown` | Hồi chiêu (s) | 12 | 0.5–30 | 0.1 |
| **`defense`: Khiên Chảo** | | | | |
| `duration` | Khiên kéo dài (s) | 3 | 0.3–8 | 0.1 |
| `angle` | Che mỗi bên mũi xe, 180 là quanh xe (độ) | 80 | 0–180 | 5 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 14 | 0.5–40 | 0.1 |
| **`move`: Tăng Tốc Lò Xo** | | | | |
| `speed` | Nhân tốc độ tối đa | 1.7 | 1–3 | 0.01 |
| `duration` | Kéo dài (s) | 3 | 0.3–8 | 0.1 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 9 | 0.5–40 | 0.1 |

### 5.6 Kit Tủ Lạnh: `data/skills.json`, phần `kits.refrigerator`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| **`attack`: Pháo Thực Phẩm Đông Lạnh** | | | | |
| `damage` | Sát thương mỗi viên | 12 | 0.5–40 | 0.5 |
| `speed` | Tốc độ đạn (m/s) | 60 | 20–200 | 5 |
| `range` | Tầm bắn (m) | 45 | 10–90 | 1 |
| `thickness` | Bán kính viên đạn khi xét trúng xe (m) | 0.4 | 0–1 | 0.05 |
| `cooldown` | Hồi chiêu (s) | 1.95 | 0.1–5 | 0.01 |
| **`trap`: Bẫy Mặt Băng** | | | | |
| `radius` | Bán kính bẫy (m) | 4 | 1–12 | 0.5 |
| `life` | Nằm trên đất (s) | 8 | 1–30 | 0.5 |
| `slip` | Trượt bánh thêm sau khi ra khỏi bẫy (s) | 0.6 | 0–5 | 0.1 |
| `cooldown` | Hồi chiêu (s) | 12 | 0.5–30 | 0.1 |
| **`defense`: Khiên Tủ Lạnh** | | | | |
| `duration` | Khiên kéo dài (s) | 4 | 0.3–8 | 0.1 |
| `absorb` | Đỡ được bấy nhiêu sát thương rồi vỡ | 35 | 0–150 | 5 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 16 | 0.5–40 | 0.1 |
| **`move`: Tăng Tốc Băng Giá** | | | | |
| `speed` | Nhân tốc độ tối đa | 1.7 | 1–3 | 0.01 |
| `duration` | Kéo dài (s) | 3 | 0.3–8 | 0.1 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 10 | 0.5–40 | 0.1 |

### 5.7 Kit Thớt: `data/skills.json`, phần `kits.choppingBoard`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| **`attack`: Phóng Dao** | | | | |
| `damage` | Sát thương mỗi viên | 13 | 0.5–40 | 0.5 |
| `speed` | Tốc độ đạn (m/s) | 80 | 20–200 | 5 |
| `range` | Tầm bắn (m) | 22 | 10–90 | 1 |
| `thickness` | Bán kính viên đạn khi xét trúng xe (m) | 0.3 | 0–1 | 0.05 |
| `cooldown` | Hồi chiêu (s) | 1.8 | 0.1–5 | 0.01 |
| **`trap`: Bẫy Dao Nhà Bếp** | | | | |
| `radius` | Bán kính bẫy (m) | 3 | 1–12 | 0.5 |
| `life` | Nằm trên đất (s) | 10 | 1–30 | 0.5 |
| `slow` | Bớt tốc độ tối đa (0,4 là 40%) | 0.35 | 0–0.9 | 0.05 |
| `slowTime` | Chậm thêm sau khi ra khỏi bẫy (s) | 1.5 | 0–5 | 0.1 |
| `stab` | Sát thương mỗi lần dao bật lên | 9 | 0–40 | 1 |
| `stabGap` | Dao bật lại sau (s) | 3 | 0.1–10 | 0.1 |
| `cooldown` | Hồi chiêu (s) | 12 | 0.5–30 | 0.1 |
| **`defense`: Khiên Thớt Xoay** | | | | |
| `duration` | Khiên kéo dài (s) | 3 | 0.3–8 | 0.1 |
| `angle` | Che mỗi bên mũi xe, 180 là quanh xe (độ) | 75 | 0–180 | 5 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 14 | 0.5–40 | 0.1 |
| **`move`: Lao Tới Bằng Dao** | | | | |
| `speed` | Nhân tốc độ tối đa | 1.8 | 1–3 | 0.01 |
| `duration` | Kéo dài (s) | 2.5 | 0.3–8 | 0.1 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 9 | 0.5–40 | 0.1 |

### 5.8 Kit Máy Giặt: `data/skills.json`, phần `kits.washingMachine`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| **`attack`: Pháo Quần Áo** | | | | |
| `damage` | Sát thương mỗi viên | 4 | 0.5–40 | 0.5 |
| `shots` | Số viên mỗi loạt | 3 | 1–12 | 1 |
| `shotGap` | Cách nhau giữa hai lần bắn trong một loạt (s) | 0.12 | 0.02–1 | 0.01 |
| `speed` | Tốc độ đạn (m/s) | 50 | 20–200 | 5 |
| `range` | Tầm bắn (m) | 38 | 10–90 | 1 |
| `thickness` | Bán kính viên đạn khi xét trúng xe (m) | 0.4 | 0–1 | 0.05 |
| `cooldown` | Hồi chiêu (s) | 1.25 | 0.1–5 | 0.01 |
| **`trap`: Bẫy Bong Bóng Xà Phòng** | | | | |
| `radius` | Bán kính bẫy (m) | 4 | 1–12 | 0.5 |
| `life` | Nằm trên đất (s) | 8 | 1–30 | 0.5 |
| `slow` | Bớt tốc độ tối đa (0,4 là 40%) | 0.25 | 0–0.9 | 0.05 |
| `slowTime` | Chậm thêm sau khi ra khỏi bẫy (s) | 0.5 | 0–5 | 0.1 |
| `slip` | Trượt bánh thêm sau khi ra khỏi bẫy (s) | 0.6 | 0–5 | 0.1 |
| `cooldown` | Hồi chiêu (s) | 12 | 0.5–30 | 0.1 |
| **`defense`: Khiên Xoáy Nước** | | | | |
| `duration` | Khiên kéo dài (s) | 3 | 0.3–8 | 0.1 |
| `cut` | Bớt mọi sát thương còn lại (0,6 là 60%) | 0.6 | 0–0.95 | 0.05 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 14 | 0.5–40 | 0.1 |
| **`move`: Tăng Tốc Xoay** | | | | |
| `speed` | Nhân tốc độ tối đa | 1.7 | 1–3 | 0.01 |
| `duration` | Kéo dài (s) | 3 | 0.3–8 | 0.1 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 10 | 0.5–40 | 0.1 |

### 5.9 Kit Lò Vi Sóng: `data/skills.json`, phần `kits.microwave`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| **`attack`: Pháo Vi Sóng** | | | | |
| `damage` | Sát thương mỗi viên | 4 | 0.5–40 | 0.5 |
| `speed` | Tốc độ đạn (m/s) | 110 | 20–200 | 5 |
| `range` | Tầm bắn (m) | 45 | 10–90 | 1 |
| `thickness` | Bán kính viên đạn khi xét trúng xe (m) | 0.25 | 0–1 | 0.05 |
| `cooldown` | Hồi chiêu (s) | 0.3 | 0.1–5 | 0.01 |
| **`trap`: Bẫy Mặt Nhiệt** | | | | |
| `radius` | Bán kính bẫy (m) | 3.5 | 1–12 | 0.5 |
| `life` | Nằm trên đất (s) | 6 | 1–30 | 0.5 |
| `burn` | Bỏng: sát thương mỗi giây | 6 | 0–30 | 1 |
| `burnTime` | Bỏng thêm sau khi ra khỏi bẫy (s) | 1 | 0–5 | 0.1 |
| `cooldown` | Hồi chiêu (s) | 12 | 0.5–30 | 0.1 |
| **`defense`: Khiên Cửa Lò Vi Sóng** | | | | |
| `duration` | Khiên kéo dài (s) | 3 | 0.3–8 | 0.1 |
| `angle` | Che mỗi bên mũi xe, 180 là quanh xe (độ) | 70 | 0–180 | 5 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 14 | 0.5–40 | 0.1 |
| **`move`: Tăng Tốc Quá Nhiệt** | | | | |
| `speed` | Nhân tốc độ tối đa | 1.8 | 1–3 | 0.01 |
| `duration` | Kéo dài (s) | 3 | 0.3–8 | 0.1 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 9 | 0.5–40 | 0.1 |

### 5.10 Kit Lò Nướng Bánh: `data/skills.json`, phần `kits.toaster`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| **`attack`: Pháo Bánh Mì Nướng** | | | | |
| `damage` | Sát thương mỗi viên | 5 | 0.5–40 | 0.5 |
| `shots` | Số viên mỗi loạt | 2 | 1–12 | 1 |
| `shotGap` | Cách nhau giữa hai lần bắn trong một loạt (s) | 0.15 | 0.02–1 | 0.01 |
| `speed` | Tốc độ đạn (m/s) | 90 | 20–200 | 5 |
| `range` | Tầm bắn (m) | 60 | 10–90 | 1 |
| `thickness` | Bán kính viên đạn khi xét trúng xe (m) | 0.35 | 0–1 | 0.05 |
| `push` | Đẩy xe trúng đạn (m/s, xe vừa) | 2 | 0–20 | 0.5 |
| `cooldown` | Hồi chiêu (s) | 1.15 | 0.1–5 | 0.01 |
| **`trap`: Bẫy Bơ Trơn Trượt** | | | | |
| `radius` | Bán kính bẫy (m) | 3.5 | 1–12 | 0.5 |
| `life` | Nằm trên đất (s) | 8 | 1–30 | 0.5 |
| `slip` | Trượt bánh thêm sau khi ra khỏi bẫy (s) | 1 | 0–5 | 0.1 |
| `spin` | Xoay vòng, không lái được (s) | 0.6 | 0–3 | 0.1 |
| `cooldown` | Hồi chiêu (s) | 12 | 0.5–30 | 0.1 |
| **`defense`: Giáp Vỏ Bánh Mì** | | | | |
| `duration` | Khiên kéo dài (s) | 4 | 0.3–8 | 0.1 |
| `absorb` | Đỡ được bấy nhiêu sát thương rồi vỡ | 35 | 0–150 | 5 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 15 | 0.5–40 | 0.1 |
| **`move`: Bật Bánh Mì** | | | | |
| `speed` | Nhân tốc độ tối đa | 1.7 | 1–3 | 0.01 |
| `duration` | Kéo dài (s) | 3 | 0.3–8 | 0.1 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 9 | 0.5–40 | 0.1 |

### 5.11 Kit Nồi Cơm Điện: `data/skills.json`, phần `kits.riceCooker`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| **`attack`: Pháo Cơm** | | | | |
| `damage` | Sát thương mỗi viên | 8 | 0.5–40 | 0.5 |
| `speed` | Tốc độ đạn (m/s) | 60 | 20–200 | 5 |
| `range` | Tầm bắn (m) | 40 | 10–90 | 1 |
| `thickness` | Bán kính viên đạn khi xét trúng xe (m) | 0.35 | 0–1 | 0.05 |
| `cooldown` | Hồi chiêu (s) | 0.8 | 0.1–5 | 0.01 |
| **`trap`: Bẫy Cơm Dẻo** | | | | |
| `radius` | Bán kính bẫy (m) | 3.5 | 1–12 | 0.5 |
| `life` | Nằm trên đất (s) | 8 | 1–30 | 0.5 |
| `slow` | Bớt tốc độ tối đa (0,4 là 40%) | 0.45 | 0–0.9 | 0.05 |
| `slowTime` | Chậm thêm sau khi ra khỏi bẫy (s) | 1 | 0–5 | 0.1 |
| `cooldown` | Hồi chiêu (s) | 12 | 0.5–30 | 0.1 |
| **`defense`: Khiên Hơi Nước** | | | | |
| `duration` | Khiên kéo dài (s) | 2.5 | 0.3–8 | 0.1 |
| `angle` | Che mỗi bên mũi xe, 180 là quanh xe (độ) | 180 | 0–180 | 5 |
| `aside` | Gạt đạn lệch đi (độ) | 40 | 0–90 | 5 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 15 | 0.5–40 | 0.1 |
| **`move`: Tên Lửa Hơi Nước** | | | | |
| `speed` | Nhân tốc độ tối đa | 1.7 | 1–3 | 0.01 |
| `duration` | Kéo dài (s) | 3 | 0.3–8 | 0.1 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 9 | 0.5–40 | 0.1 |

### 5.12 Kit Máy Xay: `data/skills.json`, phần `kits.blender`

| Thông số | Nghĩa | Giá trị | Khoảng | Bước |
| --- | --- | --- | --- | --- |
| **`attack`: Pháo Trái Cây** | | | | |
| `damage` | Sát thương mỗi viên | 3.5 | 0.5–40 | 0.5 |
| `speed` | Tốc độ đạn (m/s) | 65 | 20–200 | 5 |
| `range` | Tầm bắn (m) | 32 | 10–90 | 1 |
| `thickness` | Bán kính viên đạn khi xét trúng xe (m) | 0.3 | 0–1 | 0.05 |
| `cooldown` | Hồi chiêu (s) | 0.22 | 0.1–5 | 0.01 |
| **`trap`: Bẫy Lốc Xoáy** | | | | |
| `radius` | Bán kính bẫy (m) | 5 | 1–12 | 0.5 |
| `life` | Nằm trên đất (s) | 3.5 | 1–30 | 0.5 |
| `slow` | Bớt tốc độ tối đa (0,4 là 40%) | 0.3 | 0–0.9 | 0.05 |
| `slowTime` | Chậm thêm sau khi ra khỏi bẫy (s) | 0.5 | 0–5 | 0.1 |
| `pull` | Hút vào giữa (m/s) | 6 | 0–20 | 0.5 |
| `cooldown` | Hồi chiêu (s) | 13 | 0.5–30 | 0.1 |
| **`defense`: Khiên Lưỡi Dao Xoay** | | | | |
| `duration` | Khiên kéo dài (s) | 2 | 0.3–8 | 0.1 |
| `angle` | Che mỗi bên mũi xe, 180 là quanh xe (độ) | 180 | 0–180 | 5 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 15 | 0.5–40 | 0.1 |
| **`move`: Tăng Tốc Máy Xay** | | | | |
| `speed` | Nhân tốc độ tối đa | 1.6 | 1–3 | 0.01 |
| `duration` | Kéo dài (s) | 3 | 0.3–8 | 0.1 |
| `cooldown` | Hồi chiêu, tính từ lúc hết (s) | 9 | 0.5–40 | 0.1 |

## 6. Trường hợp biên (Edge cases)

| Tình huống | Xử lý |
| --- | --- |
| **Bẫy và mìn** | |
| Ném bẫy khi đang dí mũi xe vào tường | Viên đạn tắt ngay ở tường. Bẫy mở sát chân tường, ngay dưới mũi xe mình |
| Ném bẫy khi đang bay hay đang nhảy | Viên đạn bay từ trên cao xuống theo tâm ngắm, bẫy mở trên mặt đất ở chỗ nó chạm |
| Ném bẫy lên trời | Viên đạn bay hết 28 m rồi tắt, bẫy mở trên mặt đất bên dưới chỗ đó |
| Viên đạn mang bẫy trúng xe đang bay | Xe đó mất 4 ST. Bẫy mở trên mặt đất bên dưới, xe đang bay không dính |
| Viên đạn mang bẫy trúng xe đang đậy nắp | Nắp không chặn đạn nên bẫy mở dưới xe. Xe không mất máu và không dính gì cho tới khi mở nắp |
| Ném bẫy vào khiên phản đạn | Viên đạn quay lại. Nó rơi ở đâu thì bẫy mở ở đó, và là bẫy của xe có khiên: kẻ ném dính bẫy của chính mình |
| Vật phẩm hết giờ, hoặc chủ bị hạ, khi viên đạn đang bay | Bẫy vẫn mở, vẫn là loại đã ném, vẫn tính cho chủ |
| Bẫy ở dưới gầm cầu, xe chạy trên cầu, hay ngược lại | Không dính: khác tầng. Mìn cũng vậy |
| Đứng trong hai bẫy lửa, hay trong bẫy lửa và vệt lửa | Bỏng như một cái, theo cái mạnh nhất |
| Đứng trong bẫy khi đang được miễn khống chế | Không bị trói, không quay. Vẫn chậm, vẫn mất máu, vẫn trượt, vẫn bị hút |
| Đậy nắp rồi chạy qua bẫy | Không gì bám vào được. Vẫn trượt trên băng và bơ, vẫn bị lốc kéo đi |
| Đang bỏng thì đậy nắp | Không mất máu trong 1.5 giây, và lửa vẫn cháy hết giờ của nó |
| Lốc có Nộ nổ khi một xe đang ở đúng tâm | Xe đó văng theo hướng mũi xe, nhanh như những xe khác |
| Bẫy Mặt Nhiệt có Nộ sắp nổ mà xe vừa nhảy lên | Vẫn trúng nếu còn trong tầm nổ |
| Bị hạ khi còn bẫy, mìn hay vệt trên sân | Vẫn hoạt động cho tới hết giờ, hạ gục vẫn tính cho chủ |
| Đổi xe (sân thử) khi bẫy của xe cũ còn đó | Bẫy vẫn là của xe cũ, cả hình lẫn luật |
| Hai mìn nổ cùng lúc dưới một xe | Dính đủ sát thương cả hai, chỉ bị trói một lần |
| Mìn nổ dưới xe đang đậy nắp | Không có gì xảy ra với xe, mìn vẫn mất |
| Súng chạm tường hay chạm gầm cầu mà bắn phao | Phao rơi ngay xuống chỗ mình đứng, không lọt sang bên kia |
| Ngắm phao lên trời | Rơi xuống mặt đất bên dưới điểm cách 28 m theo hướng ngắm: ngắm càng cao thì rơi càng gần |
| Bị hạ khi phao đang bay | Phao vẫn bay, vẫn rơi và vẫn bắt được xe |
| Nhiều xe đứng cạnh chỗ phao trúng thẳng | Mọi xe địch trong 1.5 m đều dính |
| **Khiên** | |
| Món đồ khổng lồ chạm mép vòm Tủ Lạnh, Lò Vi Sóng, Máy Xay | Biến mất ở đó, không vỡ, xe đứng cạnh cũng không sao |
| Món đồ khổng lồ chạm vòm Máy Giặt | Bị gạt sang bên như viên đạn, rồi vỡ ở chỗ khác |
| Món đồ khổng lồ trúng khiên không phải vòm | Vỡ trên khiên. Xe sau khiên không sao, xe đứng cạnh vẫn bị lan |
| Món đồ khổng lồ gặp khiên phản đạn | Bay ngược lại, và vỡ vào kẻ ném nếu còn đứng đó |
| Hai xe cùng bật khiên phản đạn | Viên đạn qua lại cho tới khi một khiên hết giờ |
| Viên đạn bị Khiên Hơi Nước gạt đi rồi trúng xe khác | Tính cho kẻ đã bắn. Không bao giờ trúng chính kẻ bắn |
| Xe bật khiên đang chạy rất nhanh | Mỗi viên chỉ bị gạt một lần, và không viên nào lọt qua mép vòm |
| Khiên đỡ hộ vỡ giữa một đòn | Phần dư trừ vào máu |
| Xe địch ở trên cầu, mình ở dưới gầm bật khiên có lưỡi dao | Không đẩy, không cắt: khác tầng |
| Đậy nắp rồi Xả Nước ngay | Được cả hai: 1.5 giây đầu vừa nhanh vừa bất tử, vẫn bắn được |
| Xe lao hết ga vào Khiên Cầu Nước, lốc của Máy Xay hay của Máy Giặt | Văng ra trước khi chạm: rời đi ít nhất bằng tốc độ hất, cộng cả tốc độ nó lao tới |
| Xe bị hất rồi bị tường chặn lại, vẫn trong tầm | Chạm đất rồi mới bị hất lần nữa, không phải mỗi nhịp một lần |
| Xe đỗ đúng ở mép tầm hút của một cơn lốc hay quả cầu nước | Bị kéo tới nơi và bị hất ngay trong nhịp đó, không bị bỏ lại ở mép |
| Hút một xe đứng sau tường | Xe bị kéo tới sát tường rồi dừng, không xuyên qua |
| Xe đang ở trên không cạnh quả cầu nước hay cơn lốc | Không bị hất, không bị hút. Chạm đất trong tầm thì bị |
| Xe đang được miễn khống chế chạm khối băng Tủ Lạnh | Không bị giữ. Vụ nổ lúc hết giờ vẫn đẩy và làm chậm nó |
| Xe ở trên cầu, xe có quả cầu nước, lốc hay khối băng ở dưới gầm | Không hất, không hút, không giữ: khác tầng |
| Xe đã đứng sát Lò Nướng Bánh từ trước khi nó bật giáp | Lát đầu tiên nổ ngay |
| Xe bay hay nhảy qua phía trên giáp bánh mì | Không làm lát nào nổ. Nhưng một lát nổ vì chuyện khác mà nó còn trong tầm thì vẫn bị đẩy |
| Giáp bánh mì đỡ món đồ khổng lồ, phao hay viên đạn mang bẫy | Bay ngược lại như viên đạn, và một lát nổ |
| Xe đậy nắp (bất tử) chạm giáp bánh mì | Lát bánh vẫn nổ và vẫn đẩy nó. Nó không bị chậm |
| Hai Lò Nướng Bánh cùng bật giáp chạm nhau | Mỗi bên mất một lát, cả hai cùng văng ra |
| **Di chuyển** | |
| Lao húc vào xe đang đậy nắp, hay đang có khiên đỡ hộ | Không mất máu, hay khiên đỡ thay. Vẫn bị hất văng |
| Đang lao húc thì bị trói | Đứng lại, nhưng ai chạm vào vẫn văng |
| Đang bay thì bị trói hay đóng băng | Hạ xuống đất. Hết khống chế mà còn giờ thì bay lên tiếp |
| Hết giờ bay khi đang ở trên nóc một vật | Đáp xuống nóc đó, rồi lái xuống như thường |
| Đang nhảy thì bị đóng băng hay trói bánh | Đáp xuống như thường. Hết khống chế rồi bấm mới nhảy tiếp được |
| Giữ `Shift` khi đang có lò xo | Nhảy đúng một cú. Đáp xuống thì phải nhả ra rồi bấm lại |
| Nhảy lên nóc máy giặt, nóc tủ lạnh | Đứng trên đó được, lái xuống như thường, hay nhảy tiếp từ đó |
| Nhảy đụng một vật cao | Cứ đẩy tiếp trong lúc lên. Đủ cao thì qua, không thì rơi xuống ngay đó |
| Chạy nhanh có vệt mà bay qua một con dốc | Đoạn trên không không có vệt. Chạm đất thì vệt mới bắt đầu |
| Đang Xả Nước thì trúng mìn | Mất máu và bị trói. Hết trói mà chưa hết 3 giây thì chạy nhanh tiếp |
| Đang bị trói thì bị húc | Vẫn bị đẩy, rồi hãm lại nếu còn thời gian trói |
| Tàng hình rồi bắn, ném phao, bật Khiên Cầu Nước | Đạn, phao và quả cầu nước hiện ra như thường, nên ai cũng đoán được xe ở đâu |
| Xe tàng hình dính mìn, bẫy hay bẫy rơi | Dính như mọi xe. Thứ đang giữ nó (phao, băng, dây) hiện ra, chiếc xe thì vẫn không |
| Xe tàng hình trúng đạn | Mất máu như thường, số sát thương bật ra, và xe lóe trắng 0.25 giây |
| Xe tàng hình đâm vào xe khác | Va chạm như thường, cả hai mất máu theo luật đâm xe |
| Tàng hình hết giờ khi vật phẩm còn | Hồi 1.8 giây rồi tàng hình tiếp được: lần hai ở giây 4.8, lần ba ở giây 9.6 của vật phẩm |
| **Vòng xoáy của Bồn Cầu Khổng Lồ** | |
| Món đồ vỡ ở chỗ bên dưới không có sàn (sân hở) | Không có vòng xoáy. Nước đẩy văng mọi xe gần đó ngay lúc vỡ, như trước bản 5.5 |
| Vòng xoáy mở sát tường | Xe bị cuốn không bao giờ bị ép sâu vào trong tường |
| Xe bay hay nhảy ngang phía trên vòng xoáy | Thấp hơn 10 m thì bị cuốn vào như xe dưới đất |
| Xe bị trúng thẳng, nằm đúng tâm vòng xoáy | Bị đưa ra mép lõi (cách tâm 1.8 m) theo hướng mũi xe, cuốn gần nửa vòng, rồi văng thẳng ra từ đó. Lệch tâm vài milimét cũng vậy |
| Chủ của vòng xoáy lái vào nó | Không bị gì |
| Vòng xoáy và giới hạn 2 mìn | Không tính vào đó, không làm mìn nào biến mất |
| **Nộ** | |
| Đang dồn áp suất thì bị đóng băng | Mất phần đã dồn. Hết băng thì bấm lại được ngay |
| Nhả chuột trong lúc Lò Vi Sóng hay Nồi Cơm Điện đang dồn | Vẫn phụt ra |
| Nộ hết giữa lúc skill mạnh đang chạy | Skill đó chạy tới hết như bản mạnh |
| Nhặt được Nộ khi skill thường đang chạy | Lượt đang chạy vẫn là bản thường. Hết lượt thì chờ theo hồi chiêu của bản mạnh |
| Bão Tuyết phun mãi vào một xe | Đóng băng 1 giây, 2.5 giây sau mới đóng băng lại được. Suốt lúc đó vẫn bị chậm |
| **Phím và cửa sổ** | |
| Giữ chuột phải hoặc `Q` từ lúc còn đang hồi | Không tự bắn khi hồi xong. Phải nhả rồi bấm lại |
| Bấm chuột để vào chơi từ menu | Không bắn viên nào |
| Cửa sổ mất focus khi đang giữ chuột | Coi như nhả, và trận đứng yên. Quay lại phải bấm lại |
| Bấm `Shift` 5 lần liền trên Windows | Windows hỏi bật Sticky Keys và lấy mất focus, nên trận đứng yên. Có phím khác xen giữa thì không bị |
| Đổi xe giữa trận (sân thử) | Xe mới đầy máu, mọi skill sẵn sàng, hết hiệu ứng |
| Chỉnh số khi đang chơi | Áp dụng cho lần dùng kế tiếp. Mìn và đạn đã ra khỏi xe giữ số cũ. Bẫy đang nằm thì đổi theo ngay |

## 7. Mạng (Networking)

Chi tiết ở `network.md`. Phần dành cho skill:

- **Server quyết định** mọi sát thương, hiệu ứng, hồi chiêu, hạ gục. Client không bao giờ tự trừ máu của ai.
- **Client đoán trước** cho xe mình: hồi chiêu, đạn, luồng phun, áp suất, bẫy, khiên, chạy nhanh, lao húc, bay, nhảy; và những gì bẫy hay
  luồng phun của địch làm với cách lái của xe mình. Server nói khác thì sửa theo server.
- **Không tua ngược thời gian khi xét trúng đạn.** Xe địch trên màn hình được chạy tiếp tới hiện tại, nên chỗ người chơi thấy gần như
  là chỗ server thấy. Số phát người bắn thấy trúng mà server xác nhận: 98% ở ping 60 ms, 93% ở 150 ms, 83% ở 250 ms.
- **Đạn:** gửi một lần lúc bắn (vị trí, hướng, nhịp, loại xe đã bắn), gửi lần nữa khi khiên đổi hướng nó. Ở giữa thì máy nào cũng tự cho bay.
- **Bẫy:** gửi một lần lúc mở: chỗ, loại xe, có Nộ hay không. Rộng bao nhiêu, làm gì, nằm bao lâu thì máy nào cũng tra được trong `data/`. Ai
  cũng được biết mọi bẫy và vệt, ở mọi khoảng cách. Vệt gồm nhiều đoạn 0.2 giây, mỗi đoạn báo hai lần: lúc bắt đầu và lúc xong.
- **Phao:** gửi lúc bắn ra, rồi lúc nổ hoặc mất. Mìn của địch đã nằm xuống ở xa hơn 25 m thì người mới tới không được gửi, để bản hack
  không quét được cả sân. Ai đã thấy nó bay thì biết chỗ nó rơi, người thật cũng nhớ được như vậy.
- **Luồng phun** kéo dài đúng bằng lúc giữ nút, nên người khác được biết nút đó đang giữ. Đó là ngoại lệ duy nhất: các nút khác của người
  khác luôn được giữ kín.
- **Gửi cho mọi xe:** vị trí, máu, danh sách hiệu ứng. **Chỉ gửi cho chủ xe:** hồi chiêu 4 ô.
- **Vòng xoáy** của Bồn Cầu Khổng Lồ đi như một cái bẫy, kèm một dấu cho biết nó là vòng xoáy. Người ném đoán trước chỗ nó mở: trong 0.2 giây
  đầu, vòng xoáy trên máy họ có thể lệch vài mét so với server (đo được 3.3 m trong 3 nhịp), rồi về đúng chỗ.
- **Bị hất, bị băng giữ** là hai sự kiện mới (`tossed`, `held`), chỉ để vẽ và phát tiếng. Máy của người bị hất tự đoán trước cú hất như mọi
  lực đẩy khác.
- **Tàng hình** là một hiệu ứng trong danh sách hiệu ứng, nên máy nào cũng biết xe nào đang tàng hình và **vẫn nhận vị trí của nó**: máy nào
  cũng phải tính va chạm, đạn và gợn nước. Che chiếc xe đi là việc của phần vẽ. Một bản hack vì vậy vẽ lại được xe tàng hình (mục 10).

## 8. Phụ thuộc (Dependencies)

- `Mockup-References/Cars/Define-Skills-9-Cars.docx`: tài liệu kỹ năng của chín xe, nguồn của mọi tên và mọi tác dụng ở mục 3.12.
- `design/game-brief.md`: "Luật chung cho skill", phím bấm, máu.
- `design/systems/car-handling.md`: đâm xe (3.6), các hàm đẩy xe (3.10), thứ tự lái và va chạm (4.1).
- Asset: mô hình của mười xe trong `assets/models/`. Tháp pháo, súng, đầu nòng, ống xả, nắp, lồng giặt, dao và tài xế là các bộ phận có tên
  trong file đó; game cho chúng cử động theo `car-models.md` mục 3.4.

Đang dựa vào tài liệu này: `items.md` (vật phẩm cho Nộ), `effects.md` (hình và tiếng của từng skill), `network.md`.

Cũng dựa vào tài liệu này: `rounds.md`. Sẽ dựa vào: các item còn lại (mốc 4: Quá Tải đổi hồi chiêu, Hoán Đổi dùng `swapCars`, Bùa Hồi
Sinh dùng luật hạ gục), vũ khí nhặt.

## 9. Tiêu chí nghiệm thu (Acceptance criteria)

"Đúng số trong bảng" nghĩa là test đọc số từ `data/` rồi đo lại trong mô phỏng, nên chỉnh số không làm hỏng test.

### Vitest (luật thuần)

- **S1. Súng.** Giữ chuột: Súng Ray mỗi giây một loạt 2 viên cách nhau 5 nhịp. Bấm một cái: đúng một loạt. Mỗi viên lấy 5 máu của xe
  đầu tiên trên đường bay, chỉ xe đó. Tới 45 m, không xa hơn. Hạ Tủ Lạnh trong 13–14 giây khi trúng hết.
- **S2. Không xuyên tường.** 400 lần bắn vào rào dày 0.6 m với góc và khoảng cách ngẫu nhiên: không viên nào lọt. Dí mũi xe
  vào tường cũng không bắn xuyên. Bắn xuống đất thì trúng đúng chỗ.
- **S3. Bấm phím.** Bấm sớm 8 nhịp vẫn tính, sớm 12 nhịp thì không. Giữ phím chỉ dùng một lần, trừ tấn công. Đóng băng chặn
  cả 4 ô và cắt ngang loạt đạn.
- **S4. Phao.** Rơi đúng chỗ tâm ngắm, 34 m/s, xa nhất 28 m. Không lọt qua rào: rơi xuống chân rào. Bắn vào gầm cầu thì rơi thẳng xuống.
  1 500 lần bắn ngẫu nhiên trên mỗi sân đều kết thúc ở chỗ trống, trên mặt đất hoặc trên nóc một vật. Trúng thẳng vào xe thì nổ
  ngay, mọi xe địch quanh đó cùng dính. Đang bay thì không bắn rơi được. Nằm xuống 0.7 giây mới kích hoạt. Nổ khi mép xe địch vào
  trong 1.5 m (±2 cm), ở mọi tốc độ từ 5 tới 45 m/s: 8 ST, trói đúng 90 nhịp. Không hại chủ. Hết sau 20 giây. Mìn thứ ba thay mìn cũ
  nhất của chính người đó, kể cả cái đang bay. Bắn trúng thì nổ, chưa kích hoạt thì chỉ vỡ. Xe trên cầu không kích mìn dưới gầm.
- **S5. Đậy Nắp.** Đúng 90 nhịp không mất máu trước đạn, mìn, đâm xe; không bị trói, không bị chậm; vẫn bị đẩy. Súng bắn đều như
  không có khiên, hai skill kia cũng dùng được. Hồi 16 giây từ lúc mở nắp.
- **S6. Khống chế.** Không dính hai cái chồng nhau. Hết cái đầu, đúng 2.5 giây sau mới dính lại được. Làm chậm và lực đẩy
  không bị luật này chặn.
- **S7. Xả Nước.** Chạy 32.4 m/s đúng 3 giây rồi chờ 9 giây. Súng, trap và khiên dùng được trong lúc chạy; bấm lần nữa không đổi gì.
  Người khác bắn trúng, trói và đâm được nó như mọi xe. Húc một xe đang đỗ: 17 ST thay vì 7. Đang bị trói thì không bắt đầu được.
- **S8. Hạ gục.** Tính cho người gây sát thương cuối trong 5 giây, quá 5 giây thì không cho ai. Đòn tới sau trong cùng nhịp không cướp được.
  Hai xe hạ nhau trong cùng một nhịp được. Xe bị loại không làm gì và không cản đường. Sân thử: trở lại sau 3 giây, nguyên vẹn, xa xe khác.
- **S9. Bot với Bồn Cầu.** Trúng 50–80% số viên và gây 1.5–4 ST mỗi giây lên người đang chạy. Bắn phao vào
  chỗ địch sẽ tới, 30–70% số phao bắt được xe. Yếu máu thì biết đậy nắp và bỏ chạy, không yếu thì không. Bot không có skill thì đâm.
- **S15. Đủ chín kit, đúng tên.** Cả chín xe bắn, đặt bẫy, bật khiên và chạy nhanh được. Mỗi nút mang đúng tên trong tài liệu kỹ năng.
- **S16. Súng.** Số viên, khoảng cách giữa các viên, hồi chiêu, sát thương và tầm đúng số trong bảng. Thớt đau nhất và gần nhất, Lò Nướng Bánh
  xa nhất. Ba quả trứng của Chảo cùng trúng xe ở gần, một quả trúng xe ở xa. Nước và bánh mì đẩy xe, xe nhẹ đi xa hơn.
- **S17. Bão đạn.** Bão Trứng: từng chùm nối nhau, không chùm nào giống chùm nào. Bão Dao và Súng Máy Bánh Mì: dàn ngang đều, không có khe.
  Mỗi loại trúng được nhiều xe đứng cạnh nhau. Đóng băng giữa chừng thì phần còn lại mất.
- **S18. Món đồ khổng lồ.** Trúng thẳng và lan ra đúng số trong bảng của từng xe. Viên cơm chỉ dính vào xe trúng. Dao Thớt đau nhất và hất
  xa nhất. Xe trúng văng theo hướng bay, kể cả khi chỉ sượt hông. Trúng mìn thì mìn nổ.
- **S19. Luồng phun.** Trúng mọi xe trong hình nón cùng lúc, đúng ST mỗi giây, đúng tầm, không qua vật cứng. Đẩy, hút, đóng băng, nổ đúng
  như bảng ở 3.9, xe nặng bị đẩy ít hơn đúng theo khối lượng. Loại giữ thì nhả ra là tắt và chờ ít hơn; loại dồn thì tự phụt. Khiên quay về
  phía đó và khiên phản đạn chặn được. Mìn trong luồng thì nổ, mìn đang bay và mìn trên cầu thì không. Ngắm lên thì với không xa bằng.
- **S20. Ném bẫy.** Viên đạn bay theo tâm ngắm, và chưa có bẫy nào cho tới khi nó chạm. Bẫy mở ở chân tường, trên đất chỗ ngắm, dưới chỗ
  viên đạn hết tầm, và ngay dưới xe bị trúng (xe đó nằm sẵn trong bẫy, bung đủ rộng tức thì). Rơi trên đất thì loang trong 0.35 giây, nằm
  đúng số giây trong bảng, không đụng tới chủ. Khiên chặn đạn thì không có bẫy, khiên gạt thì bẫy rơi chỗ khác. Chủ bị hạ giữa chừng vẫn
  có bẫy. Số của bẫy không đổi dù xe bắn thêm gì trong lúc đó. Nhiều nhất hai, cái cũ nhất mất trước. Phải có bánh trong bẫy, và cùng tầng.
- **S21. Chín bẫy thường.** Mỗi bẫy làm đúng một việc của nó, đúng số trong bảng: trói, chậm, dao, trượt, trượt và chậm, bỏng, quay một vòng,
  chậm nhất, hút vào giữa. Xe đang bất tử thì không dính gì.
- **S22. Chín bẫy có Nộ.** Rộng hơn, hồi nhanh hơn nhiều. Bảy cái nằm lâu hơn và mạnh hơn. Bẫy Mặt Nhiệt và Lốc Xoáy nổ khi hết giờ, Lốc hất
  mọi xe ra xa, kể cả xe ở đúng tâm. Viên đạn mang bẫy rộng dù vật phẩm hết giờ giữa chừng. Khiên phản đạn gửi cả bẫy về: nó mở ở chỗ viên
  đạn rơi, thành bẫy của xe có khiên, và kẻ ném dính bẫy của chính mình.
- **S23. Chín khiên thường.** Đúng số giây, rồi mới bắt đầu chờ. Khiên trước mũi chặn từ trước, không chặn từ sau. Khiên Nước và Khiên Lưỡi
  Dao chặn mọi phía. Máy Giặt bớt đúng một phần của mọi sát thương. Tủ Lạnh và Lò Nướng đỡ hộ tới khi vỡ. Hơi nước gạt đạn đi, mỗi viên một
  lần dù xe chạy nhanh cỡ nào. Chặn cả phao và món đồ khổng lồ.
- **S24. Chín khiên có Nộ.** Che mọi phía. Chảo trả đạn về đường cũ, Lò Nướng trả về chỗ kẻ bắn đang đứng, và mất một lát bánh: lát ở phía bị
  chạm nổ, cách mép xe đúng 1.2 m, đẩy văng và làm chậm mọi xe trong 6 m, không lấy máu. Xe lao tới nhanh cỡ nào cũng không chạm được vào nó.
  Hai lát nổ cách nhau ít nhất 0.6 giây, và không nhiều hơn số lát đang có. Xác xe và xe khác tầng không tính. Bốn vòm chặn ở mép, bắn từ bên
  trong thì lọt, xe chạy nhanh cũng không để lọt viên nào từ ngoài vào. Tủ Lạnh và Lò Vi Sóng nổ khi hết giờ, Lò Vi Sóng mạnh lên theo số đạn
  đã hút. Hơi nước nổ mỗi lần trúng đòn, không nổ liền nhau, và nổ lần cuối lúc hết giờ mà không lấy máu. Chén đĩa của Lavabo văng ra lúc hết
  giờ, cũng không lấy máu. Thớt cắt xe ở gần. Máy Xay và Máy Giặt hút xe trong 8 m vào rồi hất văng, xe đỗ ở đâu quanh chúng cũng vậy, và
  không lấy máu. Băng của Tủ Lạnh giữ bánh xe chạm vào đúng 1.2 giây, không giữ xe đang được miễn.
- **S25. Chạy nhanh và vệt.** Nhân đúng tốc độ, đúng số giây, bản thường không để lại gì. Vệt băng và vệt lửa liền mạch, bắt đầu đúng chỗ bấm,
  không có ở chỗ xe bay qua, chỉ người khác dính. Bẫy mới không xóa vệt.
- **S26. Lao húc.** Chạm là văng, kể cả xe đứng yên, mỗi xe một lần mỗi giây. Máy Giặt và Thớt hất tới trước, Máy Xay hất ngang, và không bị
  chậm lại. Hai xe cùng lao thì cả hai văng. Xe nào đứng trước trong danh sách cũng vậy.
- **S27. Bot với chín kit.** Gây 1–8 ST mỗi giây lên người đang chạy, và dùng mỗi skill trên 3 lần trong 4 phút. Ném bẫy xuống chân địch
  trong tầm, đón đầu xe đang chạy ngang, không ném cho địch ở quá xa. Khiên trước mũi chỉ khi đòn tới từ đó. Có Nộ thì: bật khiên ngay khi
  trúng đòn, lao thẳng vào địch, áp sát khi luồng phun không với tới, giữ nút khi luồng còn trúng ai. Không thấy xe đang tàng hình.
- **S28. Bay.** Lên đúng độ cao, giữ đó, rồi xuống. Bẫy, mìn, vật cản và xe bên dưới không chạm tới. Đi ngang nhanh như đi thẳng, mũi theo tâm
  ngắm, đạn vẫn trúng. Không bao giờ chui vào dốc.
- **S29. Nhảy.** Mỗi lần bấm một cú, giữ phím thì không nhảy tiếp, đáp xuống là bấm tiếp được. Chảo cao gấp đôi Lò Nướng, qua được rào, bẫy và
  xe. Cả hai cao và xa đúng số trong bảng. Lái được trên không, bị húc thì lệch, bị chặn thì đẩy tiếp. Đang chạy nhanh thì giữ tốc độ. Đang bị
  đóng băng thì không nhảy tiếp được.
- **S30. Mọi kit.** Bốn skill bấm cùng một nhịp đều ra, không cái nào chặn cái nào. Vật phẩm chỉ đổi ô của nó. Mười xe bấm loạn 40 giây với đủ
  vật phẩm không để lại số hỏng, và thứ gì trên sân rồi cũng hết.

Bốn bản có Nộ của Bồn Cầu (vòng xoáy, phao to gấp ba, quả cầu nước, tàng hình) có tiêu chí I6–I9 trong `items.md` mục 9.

Cùng với tiêu chí 9, 10, 13 và 14 của `car-handling.md`.

### Playwright (game thật trong trình duyệt)

- **S10.** Bằng chuột và phím thật: bắn trúng, đậy nắp mà súng vẫn bắn, chuột phải bắn phao trúng bot, rồi hạ được bot. `Shift` chỉ là
  chạy nhanh: súng vẫn bắn, xe vẫn hiện trên màn hình, húc vào bot thì bot mất máu. Chuột phải không mở menu của trình duyệt.
- **S11.** HUD đúng: số giây hồi chiêu, ô đang chạy, không ô nào bị khóa khi đậy nắp hay Xả Nước, hiệu ứng, máu, bảng hạ gục, "Bạn bị
  hạ" rồi trở lại. Bot đang chạy nhanh vẫn có tên trên đầu và vẫn ngắm được.
- **S12.** Mìn có màu của chủ, vòng quanh bẫy của địch có màu của địch. Khiên không che mất xe. Mở menu thì trận
  không nhích một nhịp nào, bấm chơi thì chạy tiếp từ đúng chỗ đó.
- **S19, S20 bằng nút thật.** Lavabo: giữ chuột thì phun, nhả là tắt, bot mất máu và bị đẩy lùi. Lò Vi Sóng: bấm một cái rồi nhả, ô skill
  đầy dần rồi tự phụt. Chuột phải ném bẫy tới chỗ đang ngắm, và vòng màu rộng đúng bằng tầm của bẫy.
- **I12, E36, E37 bằng nút thật** (`items.md`, `effects.md`): Bồn Cầu Khổng Lồ vỡ thành vòng xoáy, nhấc bot lên rồi hất nó đi. Quả cầu nước
  và lốc của Máy Xay hất bot ra xa mà bot không mất máu. Xả Nước có Nộ: người lái đọc được "Tàng hình", vẫn bắn và đậy nắp được.

### Trên máy thật và với người thật

- **S13. Hiệu năng.** 10 xe đánh nhau, 1080p: 95% khung hình dưới 17 ms, không khung nào quá 50 ms, không quá 150 draw call,
  300 nghìn tam giác, 2000 hạt (ngân sách trong brief). Đo trên laptop card tích hợp.
- **S14. Ba người chơi thử,** mỗi người 10 phút với một xe tự chọn và 1 bot "Đánh trả", không ai chỉ gì ngoài menu. Đạt khi câu
  "muốn chơi tiếp" trung bình từ 3.5/5 (điều kiện dừng của brief). Ghi thêm: sau bao lâu mỗi người đã dùng đủ 4 skill, và
  điểm cho hai câu "biết vì sao mình mất máu", "bắn trúng là do mình ngắm". Dưới 3.5 thì sửa cảm giác lái và bắn trước khi
  làm thêm nội dung.

### Kết quả (2026-12-30)

| Tiêu chí | Kết quả |
| --- | --- |
| S1–S9, S15–S30 | Đạt trong Vitest (cả bộ 1 684 test; một test trong đó ghi lại một lỗi đã biết của sân Mặt Trăng, xem dòng cuối bảng) |
| S10–S12, S19, S20 | Đạt trong Playwright (cả bộ 107 test) |
| Test có bắt được lỗi không, bản 5.7 | Cố tình làm hỏng 11 chỗ của lốc Máy Giặt, từng chỗ một, trong bản sao của dự án. 10 chỗ bị bắt ngay, chỗ thứ 11 (lốc không chớp lúc sắp hết) đã thêm test và giờ bị bắt |
| Test có bắt được lỗi không, bản 5.6 | Cố tình làm hỏng 43 chỗ của lát bánh, của cú nhảy, của bot, của hình và tiếng mới, từng chỗ một, trong bản sao của dự án. 38 chỗ bị bắt ngay, 5 chỗ lọt thì đã thêm hoặc mở rộng test và giờ bị bắt |
| Trường hợp biên của bản 5.6 | Từng dòng mới ở mục 6 đã được chạy thử bằng luật thật, không chỉ suy ra |
| Test có bắt được lỗi không, bản 5.5 | Cố tình làm hỏng 213 chỗ của luật, hình, tiếng và mạng mới, từng chỗ một, trong bản sao của dự án. 166 chỗ bị bắt ngay, 41 chỗ lọt thì đã thêm 24 test và giờ bị bắt. Bốn chỗ không đổi điều gì người chơi thấy được, hai chỗ chỉ thấy trong trình duyệt |
| Lỗi thật tìm ra khi đo ở bản 5.5 | Đã sửa cả, có test giữ. Xe đỗ yên có lúc bị lốc của Máy Xay kéo tới đúng mép rồi bỏ đó, không hất. Xe nặng vừa bị hất ra lại bị lốc kéo về. Vòng xoáy ép một xe vào trong tường gần một giây. Xe bị trúng thẳng nằm đúng tâm vòng xoáy, lệch vài milimét là văng theo hướng ngẫu nhiên. Chơi mạng, hai vòng xoáy tan sát nhau thì cái sau không hiện, không kêu |
| Test có bắt được lỗi không | Bản 5.1: cố tình làm hỏng 808 chỗ của luật, hình, tiếng, mạng và HUD, từng chỗ một, trong bản sao của dự án, trong đó 63 chỗ là của luật bẫy ném. Chỗ nào lúc đầu bị sót thì đã thêm kiểm. Giờ bắt được 804, bốn chỗ còn lại không đổi điều gì người chơi thấy được |
| Lỗi thật của luật tìm ra khi đo | Ba lỗi, đã sửa và có test giữ. Khiên Hơi Nước gạt cùng một viên đạn tới 13 lần khi xe chạy nhanh. Vòm của xe đang chạy nhanh để lọt đạn. Xe ở đúng tâm Lốc Xoáy không bị hất văng khi nó nổ |
| S13 | Máy dev (RTX 4060 Ti, i7-13700F, 1080p), 10 xe đủ mười kit đánh nhau trên Mặt Trăng: mọi khung hình dưới 17 ms, kể cả khi giả lập CPU chậm 4 lần. Tới 104 draw call, 700 hạt, 294 nghìn tam giác. Lượt đồ rơi dày đặc có một khung hình 305 nghìn tam giác, tức là **sát ngân sách** (`effects.md` 4.3). **Chưa kiểm** trên card tích hợp, máy dev không có |
| S14 | **Chưa kiểm.** Cần ba người chơi thử |
| Tìm ra thêm ở bản 5.1 | Một khe trên Mặt Trăng hẹp hơn bề ngang chiếc xe: xe bị hất rơi vào đó kẹt tới 0.8 giây. Có từ trước, không liên quan tới bẫy. **Chưa sửa**, đã ghi lại bằng một test (`arenas.md` mục 8) |

## 10. Để sau

**Thêm một skill mới:**

1. Ghi số vào `data/skills.json`, dưới `kits.<id xe>`. Bảng chỉnh số tự có thêm nhóm mới.
2. Dùng khuôn có sẵn thì không cần thêm code luật. Khuôn mới: khai báo trong `src/game/tuning.ts`, viết phần bắt đầu và phần chạy trong
   `src/game/skills.ts`.
3. Hình và tiếng: một file trong `src/render/kits/`, một mục trong `src/audio/skillSounds.ts`, biểu tượng trong `src/ui/icons.ts`, tên hiệu
   ứng trong `src/ui/effectText.ts`. Từng bước: `effects.md` mục 11.
4. Trạng thái hay sự kiện mới phải đi qua mạng: `network.md` mục 9.
5. Viết test trước khi chỉnh số, và ghi luật của khuôn vào mục 3.
6. Xem bot có biết dùng nó không (`fight` trong `src/game/bots.ts`), và bản có Nộ của nó ra sao (`items.md` mục 5.2).

**Chưa làm:**

- **Bồn Cầu trong tài liệu kỹ năng:** chưa có. Nếu muốn nó cũng có vùng bẫy và luồng phun như các xe khác thì cần thêm một mục cho nó.
- **Giấu vị trí xe tàng hình với máy khác:** giờ chỉ phần vẽ che xe đi. Muốn chặn bản hack thì server phải thôi gửi vị trí của nó, và khi đó
  đạn và va chạm với xe tàng hình sẽ không đoán trước được trên máy người khác.
- **Cân bằng trên Sao Mộc sau bản 5.5:** lốc của Máy Xay, giờ cả của Máy Giặt, hất xe khỏi sàn (mục 4.5). Chờ người chơi thử rồi mới chỉnh.
- **Cân bằng mười kit:** chờ người chơi thử (mục 4.5).
- **Trợ ngắm cho gamepad:** cần người thử bằng tay cầm thật.
- **Âm thanh chung của mọi xe** (va chạm, drift, giao diện, nhạc): mốc 5, hỏi trước khi gen. Âm của mười kit đã có
  (`effects.md` mục 3.7).
- **Bot chơi khôn hơn:** giờ nó lái mười xe gần như giống nhau. Nấp để hồi chiêu, giữ khoảng cách bằng tường, dụ địch vào lốc: chưa biết.
- **Vũ khí nhặt và item (`F`):** mốc 4. Chuột phải giờ là trap, nên vũ khí nhặt cần chỗ khác. Đề xuất: nhặt được thì nó tạm thay súng
  ở chuột trái cho tới khi hết đạn, không cần nhớ thêm phím.
