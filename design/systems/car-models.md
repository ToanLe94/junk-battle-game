# Mô hình 3D của xe (Car models)

Trạng thái: **đã làm cả 10 xe** (v2.5, 2026-12-30). Mọi xe có mô hình 3D và chạy trong game; khối hộp chỉ còn hiện khi một file tải lỗi.
Mô hình của năm xe cuối và của Tủ Lạnh bản mới **chờ bạn xem và duyệt**. Kết quả kiểm ở cuối mục 9.

| Bản | Có gì mới |
| --- | --- |
| v1.2 | Gen lại Bồn Cầu theo bộ ảnh thiết kế thứ ba của bạn: một súng ở giữa thay cho hai súng |
| v1.3 | Bỏ ống mềm sau lưng súng của Bồn Cầu, theo yêu cầu của bạn |
| v1.4 | Lò Nướng Bánh, theo bộ ảnh mới |
| v1.5 | Lavabo, Chảo, Tủ Lạnh, theo bộ ảnh mới. Súng nằm hai bên hông và trên mũi (mục 4.8). Ở xa thì xe được vẽ bằng ít tam giác hơn (mục 3.6) |
| v2.0 | Máy Giặt, Nồi Cơm Điện, Máy Xay, Thớt, Lò Vi Sóng, theo bộ ảnh mới. Lồng giặt quay, dao chém |
| v2.1 | Theo bộ skill mới của chín xe (`skills.md` v5.0). Hình xe giữ nguyên, không gen lại. Dao của Thớt bay ra từ hai đèn bên cạnh tài xế thay cho chai tương. Bỏ bánh to ra và bay là là; xe đang lao húc thì xoay tít hoặc hóa thành thứ khác (mục 3.5) |
| v2.2 | Theo ba góp ý của bạn sau khi xem trong game. Kính trước của Tủ Lạnh và kính sau của Lò Vi Sóng là kính thật: trong suốt, thấy tài xế ngồi bên trong (mục 3.5). Máy Xay và Lò Vi Sóng to hơn (mục 4.1). Không gen lại xe nào |
| v2.3 | Tủ Lạnh gen lại theo ảnh thiết kế mới của bạn (`Mockup-References/Cars/RefrigeratorCar.png`): thùng xanh bạc hà, nóc kem, khung gầm xám sẫm, dàn ngưng sau lưng, không còn ánh xanh. Rig viết lại từ đầu (mục 3.2). Bốn ảnh của bản trước nằm ở `Views/old/Refrigerator_v2_*.png` |
| v2.4 | Tài xế của Tủ Lạnh, bị Tripo nặn móp, được thay bằng tài xế của Bồn Cầu, theo góp ý của bạn (mục 3.2, `guest`). Không gen lại, không tốn credit |
| v2.5 | Đầu tài xế của Lò Vi Sóng, phẳng và gãy góc, được thay bằng cái đầu tròn của tài xế Bồn Cầu, nhuộm sang màu của xe này, theo góp ý của bạn (mục 3.2, `of`, `dye`, `sharp`). Thân, tay và áo cam giữ nguyên. Không gen lại, không tốn credit |

Brief yêu cầu "thử trên 1 xe trước khi làm hàng loạt", và nêu một rủi ro: không biết tách tháp pháo, bánh xe khỏi mô hình Tripo
có sạch không. Bản thử này trả lời: **tách sạch được**, nếu gen bằng Smart Mesh (mục 3.1).

Đọc kèm `skills.md` (ngắm, nắp) và `car-handling.md` (kích thước xe, camera).

Quy ước: mét, giây, độ. Trong game, x là bên phải xe, y là lên trên, z là phía mũi xe.

### Chỗ bạn chưa nói rõ, và lựa chọn trong bản này

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Làm mấy xe | Làm trọn từ ảnh tới trong game những xe bạn yêu cầu, rồi hỏi bạn về xe kế tiếp. Đã xong cả mười | Brief và `CLAUDE.md` đều yêu cầu hỏi trước khi gen hàng loạt |
| Kiểu gen trên Tripo | **Smart Mesh P1** từ 4 góc nhìn, tối đa 7 500 tam giác, texture 2K | Smart Mesh ra mô hình gồm nhiều mảnh rời (Bồn Cầu: 93 mảnh), nên tách bánh, súng, tài xế chỉ là gom mảnh, không phải cắt lưới |
| Tripo gen sai vài mảnh | Sửa lúc nướng bằng `fix` trong rig (mục 3.2), không gen lại | Gen lại tốn thêm 45 credit và có thể ra lỗi khác. Bồn Cầu đúng hình dạng, chỉ sai vài chỗ nhỏ |
| Cần gạt nước Tripo không vẽ ra | Ghép từ bản sao của hai mảnh có sẵn: nửa trục bánh sau và mặt bích trên lưng két | Thiết kế có cần gạt. Gen lại chỉ vì một chi tiết nhỏ thì không đáng |
| Màu của người chơi | **Vầng sáng màu người chơi dưới gầm xe**, cả xe hộp lẫn xe mô hình | Xe mô hình giữ màu thiết kế. Tô lại thân thì hỏng thiết kế; viền màu quanh từng mảnh thì rối mắt |
| Shader | Texture của Tripo, tự sáng 42%, viền đen 3.5 cm. Chưa có toon ramp và rim light | Hai thứ đó thuộc mốc 5. Texture vẽ sẵn sáng tối nên đã ra chất hoạt hình |
| Súng lúc nghỉ | Nằm ngang (thiết kế vẽ súng chếch lên 12°) | Game nâng súng theo góc ngắm. Súng chếch sẵn thì ngắm ngang mà nòng vẫn chĩa lên trời |
| Súng nằm ngay trên đầu tài xế | Ngắm thẳng tới trước thì súng luôn ngẩng ít nhất 3°. Xoay sang bên thì chúi dần xuống được (mục 4.8) | Chúi theo góc ngắm thì loa súng xuyên qua mũ bảo hiểm. Chỉ là hình vẽ: đạn vẫn bay theo tâm ngắm |
| Tháp pháo của Bồn Cầu | Súng, hai má đỡ và phễu poo quay quanh một trục ở giữa két nước. Tấm đế và ống cong bên trái đứng yên | Ống cong nằm xa trục: quay theo súng thì nó lơ lửng ngoài két |
| Ống mềm từ đuôi súng xuống lưng két | Bỏ, cả mặt bích của nó, dù thiết kế có vẽ | Ống là khối cứng nên không thể vừa quay theo súng vừa dính vào két: súng xoay là ống lơ lửng ngoài két |
| Bồn Cầu dựng bằng khối cũ | Bỏ hẳn | Đã có mô hình thật |
| Súng của Lò Nướng Bánh | Cả cụm kẹp bánh mì là súng: xoay cùng đầu cột, ngẩng chúi quanh trục nối hai tay kẹp. Đạn rời nòng ngay trước lát bánh | Thiết kế không vẽ nòng súng. Hai ống mềm bám vào đúng trục đó, nên xoay hay ngẩng đều không bung ra |
| Cột cần cẩu của Lò Nướng Bánh | Dài hơn thiết kế 19 cm | Để như thiết kế thì lúc xoay sang bên, một tay kẹp xuyên qua mũ tài xế |
| Lò Nướng Bánh giật khi bắn | Cần cẩu hất lên 10° rồi hạ xuống | Nó treo trên một trục: lùi lại như súng thường thì rời khỏi trục |
| Đường đạn | Không đổi luật. Hình vẽ bắt đầu ở đầu nòng mô hình | Luật ở `skills.md` mục 3.4: đạn thật ra từ trục xe |

Của ba xe mới (v1.5). Những dòng về Tủ Lạnh của bản này và của bản v2.2 đã bỏ: mô hình đó được thay ở bản v2.3, xem bảng cuối.

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Lửa, tia băng, khiên tổ ong có trong ảnh thiết kế | Xóa khỏi **bản sao** của ảnh trước khi đưa cho Tripo. Ảnh gốc giữ nguyên | Đó là hiệu ứng, không phải thân xe. Tripo sẽ nặn chúng thành khối đặc dính vào xe. Game vẽ chúng khi skill chạy (`effects.md` mục 3.13) |
| Ba khẩu súng của Lavabo | Hai khẩu bên hông là Pháo Nước. Khẩu trên mũi bắn viên mở Bẫy Chén Đĩa Bẩn | Brief: "2 vòi hai bên hông". Khẩu trên mũi vừa đúng việc còn lại |
| Hai khẩu bên hông | Mỗi khẩu chỉ quay được ở phía của nó. Ngắm sang trái thì khẩu bên trái bắn. Ngắm thẳng tới hoặc thẳng lui, lệch dưới 20°, thì cả hai cùng bắn | Quay ngược vào trong thì nòng xuyên qua thân xe |
| Hai khẩu bên hông nằm ngang | Thiết kế vẽ chúng chúi 10° và xòe ra 14° | Cùng lý do với súng của Bồn Cầu: game tự quay theo tâm ngắm |
| Khẩu bên trái của Lavabo | Ảnh gương của khẩu bên phải | Tripo nặn khẩu bên trái thành hai nòng dính nhau |
| Ống mềm của Lavabo | Ngắn hơn thiết kế, và cả khẩu súng xa thân xe thêm 10 cm | Để như thiết kế thì quay sang bên là ống xuyên qua vỏ sau lưng tài xế |
| Khẩu trên mũi của Lavabo | Một khẩu ở giữa, cao hơn thiết kế một chút | Tripo nặn ra hai khẩu: một theo ảnh trước, một theo ảnh bên |
| Ba nòng của Chảo | Một nòng trên, hai nòng dưới, như ảnh mặt trước. Ba ống phát sáng nối nòng với thân súng cũng được ghép thêm | Tripo chỉ nặn một nòng dưới và bỏ mất ba ống |
| Ống mềm sau súng của Chảo | Bỏ | Giống Bồn Cầu: súng quay là ống tuột khỏi xe |
| Mười xe cùng là mô hình thì vượt 300 nghìn tam giác | Xe cách camera từ 14 m trở đi vẽ bằng khoảng nửa số tam giác, cùng những đỉnh đó | Đo trên Mặt Trăng: 5–9% khung hình vượt ngân sách. Ở 14 m thì chỗ lệch nhất chỉ bằng ba điểm ảnh (mục 3.6) |

Của năm xe cuối (v2.0):

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Hai hộp súng của Máy Giặt | Cao hơn thiết kế 19 cm, ra ngoài thêm 8 cm, nằm ngang. Hộp phải là ảnh gương của hộp trái | Để như thiết kế thì xoay sang bên là hộp đâm vào thân và thanh chắn sau lưng tài xế. Hộp phải Tripo nặn bị móp |
| Máy Giặt nhỏ hơn 4% | Chấp nhận | Hai hộp súng ra ngoài thêm, mà xe chỉ được rộng 2.9 m |
| Cửa lồng giặt | Là một bộ phận riêng, có tấm tối phía sau | Nó quay mỗi khi một skill của xe đang chạy, và Lốc Xoáy Máy Giặt cuộn ra từ đó |
| Đại bác của Nồi Cơm Điện | Cao hơn 14 cm, nhô ra trước 10 cm, nằm ngang (thiết kế vẽ chếch lên 14°) | Để như thiết kế thì lúc xoay ra sau, đuôi súng cắt vào nắp nồi |
| Hai ống nối đại bác với nắp nồi | Bỏ cả hai, vá kín lỗ | Như Bồn Cầu: súng xoay là ống bung ra |
| Súng của Máy Xay | Cao hơn 12 cm, ra trước 3 cm. Quay được 120° mỗi bên. Ngắm ra sau thì trái cây rời xe từ trên miệng cối | Súng nằm trên nắp ca-pô, sau lưng nó là cái cối. Quay quá 120° là nòng đâm vào cối |
| Hai tua-bin của Máy Xay | Không có cánh quạt, chỉ có vòng tối với chóp ở giữa | Tripo nặn ra như vậy. Dựng cánh quạt bằng tay thì không đáng: chúng nằm sau xe và nhỏ |
| Mũi xe của Thớt | Một con dao ở giữa, vòng sáng quanh cán dựng lại từ phần tư còn nét. Nửa phải thân xe là ảnh gương của nửa trái | Tripo nặn hai con dao, không con nào ở giữa, một con mọc dính vào nửa phải |
| Dao phay cắm trên lưng Thớt | Ở bên trái xe, như ảnh mặt trước. Trên khay có 5 chai thay vì 4 | Ảnh mặt sau vẽ nó ở bên phải: hai ảnh không khớp nhau |
| Dao của Thớt bay ra từ đâu | Từ trước hai đèn bên cạnh tài xế, phải trái luân phiên. Viên mở bẫy cũng vậy. Mỗi lần phóng thì con dao trên mũi xe chém một nhát | Xe không có súng, và tài liệu kỹ năng không nói dao ra từ đâu |
| Súng của Lò Vi Sóng | Cao hơn 11 cm, nằm ngang, trên giá đỡ cao hơn. Hai dây cáp chỉ gắn vào súng | Chảo phóng sóng cần chỗ để chúi xuống. Cáp gắn vào thân thì bung ra khi xoay |
| Hai cột kính chắn gió của Lò Vi Sóng | Thêm vào | Tripo để mái trước lơ lửng, không có gì đỡ |
| Bánh của Lò Vi Sóng | Mâm, sáu nan, vòng vàng và trục ghép từ những mảnh có sẵn | Tripo để lại một lỗ thủng ở giữa lốp |

Của bản v2.2 (kính và kích thước):

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Kính "trong suốt" trông thế nào | Trong, ánh xanh rất nhạt, có hai vệt sáng chéo như kính trong phim hoạt hình. Nhìn được từ cả hai phía | Trong hẳn thì không ai biết ở đó có kính. Vệt sáng nằm lệch về một bên để không che mặt tài xế |
| Quanh ô kính | Một dải sẫm màu như gioăng cao su, rộng khoảng 4 cm | Kính không có viền đen như các mảnh khác. Dải sẫm thay cho nét mực đó |
| Vách trong sau lưng tài xế Lò Vi Sóng | Bỏ phần phía trên cái kệ sau ghế | Thùng sau cabin rỗng và dày nửa mét. Vách trong của nó đứng giữa tài xế và ô kính, trên đó cũng in một cái mũ |
| Máy Xay "bằng Thớt" | Cùng khung kích thước với Thớt, 3.3 × 2.3 × 3.3 m. Mô hình ra 3.03 × 2.30 × 3.22 m, to hơn trước 16% | Hai xe khác dáng, nên không bằng nhau ở cả ba chiều được. Máy Xay vừa khít chiều rộng của khung |
| Lò Vi Sóng "bằng Thớt" | To hơn trước 13%: 2.52 × 2.15 × 3.58 m, trong khung 2.6 × 2.15 × 3.6 m. Thân xe vẫn ngắn hơn Thớt | Chảo phóng sóng dựng thẳng lên thì cao 4.22 m, sát mức 4.25 m mà đường ngắm của camera cho phép (M3). Đặt vào khung của Thớt thì xe chỉ to thêm 4%, vì khung đó thấp so với khẩu súng này |
| Va chạm của hai xe to lên | Không đổi: vẫn là vòng tròn bán kính 1.2 m của hạng Nhẹ | Đổi bán kính là đổi cách lái và những khe xe chui lọt trên sân. Mũi và đuôi Máy Xay giờ lấn ra ngoài vòng đó 31 cm (trước 10 cm), Lò Vi Sóng 6 cm |
| Trúng đạn | Theo cỡ mới: khối trúng đạn và chỗ đạn rời xe cao lên cùng xe (mục 6) | Luật lấy chiều cao từ `data/cars.json`. Xe to hơn thì dễ trúng hơn một chút |
| Kính lúc xe trúng đòn | Không chớp trắng | Tài xế và cabin sau kính đã trắng. Kính chớp theo thì phải dựng thêm một shader |

Của Tủ Lạnh bản mới (v2.3):

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Hai bên hông | Bên trái là ảnh gương của bên phải: một động cơ ngắn có đai sáng, và một bình đá in bông tuyết ở góc sau | Tripo nặn bên phải theo hai ảnh bên hông, còn bên trái theo ảnh mặt sau: động cơ dài hơn, có ống trên lưng, không có bình đá. Hai ảnh bên hông khớp nhau, và là hai mặt người chơi thấy nhiều |
| Mặt sau | Hai bình đá đứng ở hai góc, che miệng hai động cơ. Ảnh mặt sau của thiết kế vẽ hai miệng động cơ mà không có bình | Hệ quả của dòng trên: ba ảnh đó không cùng tả một chiếc xe |
| Pháo cao hơn thiết kế | Mọi thứ quay được nằm cao hơn 17 cm, trên một cột tròn. Tấm đế dưới hai tay đỡ cao thêm 3 cm nữa | Hai tay đỡ và tấm đế rộng hơn nóc cabin, mà thùng tủ sau cabin lại cao hơn nóc đó: để như Tripo nặn thì xoay ngang là chúng đâm vào thùng |
| Nòng pháo | Lúc nghỉ nằm ngang (thiết kế vẽ chếch lên 12°). Phía trước và hai bên chúi nhiều nhất 8°. Quay ra sau thì gần như nằm ngang, trên hai quai của nóc thùng (mục 4.8) | Chúi quá 8° là ống dưới nòng chạm đế của chính khẩu pháo |
| Ống từ phễu xuống nóc thùng | Bỏ. Vết tròn nó để lại trên nóc được tô bằng màu nóc | Như Bồn Cầu: súng xoay là ống tuột ra |
| Ống vòng dưới nòng | Ôm sát nòng, sâu bằng nửa thiết kế | Thõng như thiết kế thì đâm vào tấm đế ngay khi nòng chúi |
| Kính trước | Một tấm kính làm mới, nằm trong khung, ngả ra sau 19° như hai trụ. Mép trên dừng dưới mái hiên của nóc cabin 7 cm | Tripo để khung kính trống, thiết kế thì vẽ kính. Mái hiên chìa ra trước khung 18 cm, nên camera của game, vốn luôn nhìn chúi xuống, không thấy khe đó |
| Tài xế (v2.4) | Là tài xế của Bồn Cầu, cùng vô lăng, nhỏ bằng hai phần ba, ngồi đúng giữa cabin. Ghế dịch vào giữa theo | Tài xế Tripo nặn có cái đầu hẹp, nhọn và nghiêng, mặt có vết lõm. Cỡ mới là cỡ thiết kế vẽ: mũ rộng 56 cm, gần nửa ô kính |
| Tam giác cho tài xế mới | Đầu giữ nguyên từng đỉnh. Áo, tay và vô lăng được tỉa bớt, phần không ai thấy thì bỏ: 1 588 còn 1 104. Hai móc kéo, vỏ xe và dàn ngưng nhường lại 196 tam giác | Xe chỉ được 7 500 tam giác. Tỉa cả cái đầu thì viền đen quanh mũ lởm chởm |
| Mảng tối trên vách trái của thùng | Tô lại bằng màu vách, cùng một đốm đen phía trên | Tripo vẽ tối chỗ động cơ dài áp vào vách, rộng hơn động cơ mới |
| Chiếc lá cạnh quả táo trong phễu | Bỏ | Nó mỏng tới mức bản ít tam giác làm mất nó: ở xa không có lá, lại gần thì có (M13) |
| Bánh xe | Bánh trước phải làm mẫu cho cả bốn. Không thay nửa nào bằng ảnh gương | Lốp và mặt ngoài của mâm đều nét. Mặt trong của mâm nhòe, nhưng chỉ lộ khi nhìn xuyên gầm xe; sửa thì mỗi bánh tốn thêm khoảng 70 tam giác |
| Dàn ngưng sau lưng | Giữ như Tripo nặn: một tấm lưới mịn trong khung ống | Thiết kế vẽ ống uốn chữ chi trên lá tản nhiệt. Ở texture 1024 điểm ảnh thì chỉ còn là lưới |

Của tài xế Lò Vi Sóng (v2.5):

| Điểm | Đã chọn | Vì sao |
| --- | --- | --- |
| Đầu | Mũ, kính và mặt của tài xế Bồn Cầu, nhỏ bằng 0.7 lần: rộng 65 cm, cao 60 cm. Thân, tay, áo cam và vô lăng vẫn là của xe này | Tripo nặn cái đầu cũ chỉ bằng khoảng 60 tam giác: mặt phẳng, chỏm mũ nhọn và thấp hơn cặp kính. Nắn lại cũng không tròn được. Áo của Bồn Cầu màu trắng, còn thiết kế của xe này vẽ áo cam |
| Màu mũ | Vàng, có sọc xám chạy dọc giữa mũ, dây kính sẫm | Như thiết kế. Mũ của Bồn Cầu màu trắng và xanh |
| Cỡ | Chỏm mũ cách trần cabin 9 cm | To hơn nữa thì viền đen của mũ dính vào viền của trần |
| Tam giác cho cái đầu mới | 572. Hai ống cam trên động cơ nhường lại 242, lệch nhiều nhất 7 mm | Hai ống đó mịn hơn mọi thứ khác trên xe. Xe chỉ được 7 500 tam giác |

## 1. Tổng quan (Overview)

Mỗi xe có 4 ảnh thiết kế (trước, sau, trái, phải). Tripo dựng 4 ảnh thành mô hình 3D. Một công cụ trong repo cắt mô hình thành
các bộ phận có tên (thân, 4 bánh, tháp pháo, súng, nắp, tài xế) và ghi ra file GLB cho game. Game đọc file đó, thêm viền đen,
và cho từng bộ phận cử động theo trận đấu.

| Bước | Ai làm | Ở đâu | Ra gì |
| --- | --- | --- | --- |
| 1. Ảnh 4 góc | Bạn (đã có đủ 10 xe) | `Mockup-References/Cars/Views/<Xe>_{Front,Back,Left,Right}.png` | 4 ảnh PNG. Có lửa, khói hay khiên trong ảnh thì Claude xóa ở bản sao |
| 2. Gen | Claude, qua Tripo MCP | Tài khoản Tripo Studio của bạn | Mô hình trên Tripo, tốn credit |
| 3. Xuất | Claude, qua Tripo MCP | `assets/models/source/<id>.glb` | File gốc, không bao giờ sửa tay |
| 4. Rig | Claude | `tools/rigs/<id>.json` | Mảnh nào thuộc bộ phận nào, chỗ nào Tripo sai thì sửa ra sao |
| 5. Nướng | `npm run bake <id>` | `assets/models/<id>.glb` | File game đọc |
| 6. Trong game | Tự động | `src/render/carModel.ts` | Xe có `assets/models/<id>.glb` thì vẽ bằng mô hình, chưa có thì vẽ khối hộp |

`<id>` là id xe trong `data/cars.json`: `toilet`, `lavabo`, `pan`, `choppingBoard`, `refrigerator`,
`washingMachine`, `microwave`, `toaster`, `riceCooker`, `blender`.

## 2. Cảm giác hướng tới (Player fantasy)

Nhìn một cái là biết "xe bồn cầu có ông lái đeo kính". Xe phải sống: súng quay theo chuột, nắp sập xuống khi bật khiên, bánh
lăn và bẻ lái. Mười xe trên sân vẫn phân biệt được ai là ai nhờ vầng sáng màu dưới gầm.

## 3. Luật (Rules)

### 3.1 Gen trên Tripo

- Tải 4 ảnh lên rồi gọi `tripo_multiview_to_model` với đủ bốn mặt: `front`, `left`, `back`, `right`. Ảnh `<Xe>_Left.png` là
  mặt bên trái của xe (mũi xe quay về bên trái ảnh).
- Ảnh có lửa, tia, khói hay khiên thì xóa chúng ở bản sao trước khi tải lên: Tripo nặn mọi thứ trong ảnh thành khối đặc.
- Cài đặt: `family: smart_mesh`, `model_version: Nexus-v1.0-20260214` (Smart Mesh P1), `face_limit: 7500`, `texture: true`,
  `texture_quality: standard` (2K), `pbr: false`.
- Xem ảnh xem trước của Tripo, so với 4 ảnh thiết kế. Sai hình dạng thì gen lại (tốn credit lần nữa): hỏi bạn trước. Chỉ sai
  vài mảnh thì sửa bằng `fix` trong rig (mục 3.2), không tốn credit.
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
  "fix": [
    { "why": "a second dial, across the first", "box": [[-0.31, 0.84, 0.045], [-0.3, 0.86, 0.055]], "drop": true }
  ],
  "parts": [
    { "name": "wheel.rl", "box": [[-0.28, 0.1, -0.27], [-0.16, 0.12, -0.25]] },
    { "name": "wheel.rr", "box": [[-0.23, 0.1, 0.25], [-0.21, 0.12, 0.27]], "like": "wheel.rl" },
    { "name": "gun", "parent": "turret", "box": [[-0.31, 0.8, 0], [-0.05, 0.86, 0.01]], "origin": [-0.219, 0.785, 0.003], "level": 12, "extras": { "floor": [[16, 3], [59, -40]] } },
    { "name": "muzzle.0", "parent": "gun", "origin": [0.19, 0.875, 0.003] },
    { "name": "lid", "box": [[-0.1, 0.51, -0.01], [-0.07, 0.54, 0.02]], "origin": [-0.0515, 0.384, 0.006], "extras": { "swing": 96 } }
  ]
}
```

| Trường | Nghĩa |
| --- | --- |
| `front` | Mũi xe trong file gốc: `+x`, `-x`, `+z` hoặc `-z` |
| `box`, `boxes` | Hộp theo tọa độ file gốc, `[[x, y, z nhỏ nhất], [x, y, z lớn nhất]]`. Mảnh nào có **tâm** nằm trong hộp thì thuộc bộ phận này. Một mảnh chỉ thuộc bộ phận đầu tiên nhận nó. Mảnh không ai nhận là thân xe. Mảnh mà một dòng `fix` đã giao bằng `part` thì không hộp nào nhận được nữa |
| `parent` | Bộ phận nó gắn vào (súng gắn vào tháp pháo). Không ghi thì gắn vào xe |
| `origin` | Điểm bộ phận quay quanh, tọa độ file gốc. Không ghi thì lấy tâm các mảnh |
| `level` | Bộ phận đang chếch lên bấy nhiêu độ (số âm: chúi xuống): xoay nó về nằm ngang quanh `origin` |
| `turn` | Bộ phận đang quay sang phải bấy nhiêu độ (số âm: sang trái): xoay nó về nhìn thẳng tới trước, cùng mọi thứ gắn vào nó |
| `like` | Dùng lại mesh của bộ phận khác. Nằm bên kia xe thì quay ngược 180°, to nhỏ theo chiều cao mảnh gốc |
| `extras` | Số gửi kèm cho game: nắp đóng bao nhiêu độ (`swing`), tháp pháo quay được từ đâu tới đâu (`reach`), súng được chúi thấp tới đâu (`floor`), súng hất lên mấy độ khi bắn thay vì giật lùi (`kick`). `reach` và `floor`: mục 4.8 |

Bộ phận không có `box` chỉ là một điểm đánh dấu, như đầu nòng hay miệng ống xả, trừ khi một dòng `fix` giao mảnh cho nó (ô
kính).

**Sửa lỗi của Tripo: `fix`** (không bắt buộc). Mô hình gen ra có thể thừa hay thiếu một mảnh, có mảnh nằm sai chỗ, hai mảnh dính nhau, hoặc
bị nhòe, bị đen ở chỗ không ảnh nào thấy. Mỗi dòng chọn mảnh bằng `box` (mảnh nào có tâm nằm trong hộp), rồi làm một hay nhiều việc:

| Trường | Nghĩa |
| --- | --- |
| `why` | Sửa cái gì, viết cho người đọc. Công cụ in ra khi nướng và khi báo lỗi |
| `cut` | Hộp thứ hai: chỉ lấy phần của mảnh nằm trong hộp này, cắt đúng theo mặt hộp. Phần cắt ra thành một mảnh riêng |
| `outline` | Đi kèm `cut`: trong phần nằm trong hộp, chỉ lấy phần nằm trong hình này nữa. Hình được nhìn dọc theo một trục của file gốc: `{ "x": [[y, z], …] }` là các góc của nó, lần lượt, mỗi góc ghi hai trục còn lại theo thứ tự x, y, z. Hình không được lõm. Nhờ nó ô kính có cạnh xiên và góc vát. Hình đi qua đúng các góc của một tấm thì lấy đúng tấm đó, không lẹm vào mảnh bên cạnh |
| `snap` | Đi kèm `cut`: đỉnh nào cách mặt hộp chưa tới chừng này thì được đặt lên đúng mặt hộp trước khi cắt. Không có nó thì cắt sát một hàng đỉnh sẽ để lại những mảnh vụn rất mỏng, và viền đen lộ ra qua chúng |
| `copy` | Giữ nguyên mảnh đó và làm tiếp với một bản sao của nó: to gấp `size` lần (một số, hoặc ba số cho ba trục), rồi xoay `turn` `[x, y, z]` độ quanh ba trục của file gốc, lần lượt; hoặc là ảnh của nó trong gương đặt ngang một trục, ví dụ `{ "mirror": { "x": -0.2197 } }` |
| `drop` | `true`: bỏ đi |
| `move` | Dời đi `[x, y, z]`, theo tọa độ file gốc |
| `paint` | Tô một màu: màu ở điểm `[u, v]` của texture, từ 0 đến 1 tính từ góc trên bên trái |
| `thin` | Vẽ bằng ít tam giác hơn, trên những đỉnh nó đã có, không chỗ nào lệch quá chừng này (đơn vị của file gốc). Để dành tam giác cho chỗ khác |
| `part` | Từ đây mảnh này thuộc bộ phận có tên đó, hộp của các bộ phận nói gì cũng vậy. Ô kính cắt ra từ giữa một vách có tâm trùng với phần vách còn lại, nên không hộp nào tách được hai thứ |

Các dòng làm lần lượt từ trên xuống, trước khi chia bộ phận, nên hộp trong `parts` tính theo mô hình đã sửa. File gốc không bị
đụng tới.

Bồn Cầu có mười lăm dòng: tách hai bánh trước đang dính vào cản, thay nửa lốp bị nhòe bằng ảnh gương của nửa nét (hai dòng), tách nắp khỏi
miệng bồn và xóa bóng vẽ trên nắp, xóa hình tài xế bị in lên mặt trước két nước, bỏ đồng hồ thừa và một đốm bám trên đống poo, ghép cần gạt
nước từ hai bản sao (hai dòng), bỏ ống mềm và mặt bích của nó (hai dòng), rồi xóa ba vệt mà ống để lại trên két và tấm đế (ba dòng).

Lò Nướng Bánh có tám dòng: bỏ nửa phải của cụm kẹp vì bị thủng và ngắn hơn, rồi thay bằng ảnh gương của nửa trái (hai dòng); nâng cụm
kẹp cùng đầu cột lên 19 cm và lấp chỗ hở của cột bằng một khúc chép từ chính nó (ba dòng); thay nửa lốp bị nhòe bằng ảnh gương của
nửa nét, có `snap` (hai dòng); chép hai lò xo sang bên trái vì bên đó bị thiếu (một dòng). Thứ tự quan trọng: mảnh vừa dời có thể rơi
vào hộp của dòng sau và bị dời thêm lần nữa.

Lavabo có mười tám dòng: nửa lốp nhòe (hai dòng); bỏ khẩu súng bên trái hỏng cùng giá đỡ của nó (hai dòng); đưa khẩu bên phải ra xa thân
xe, thay ống mềm bằng ống ngắn hơn, dẹp mọi thứ nó chạm phải khi quay, và cho nó một chân đế với một đĩa quay (chín dòng); soi gương khẩu
đó sang bên trái, cùng chân đế (hai dòng); trên mũi thì bỏ khẩu thừa và đặt khẩu còn lại vào giữa (ba dòng).

Chảo có mười hai dòng: nửa lốp nhòe (hai dòng); bỏ ống mềm và đầu cắm của nó (hai dòng); hai nòng dưới thay cho một (năm dòng); ba ống
phát sáng (ba dòng).

Tủ Lạnh có hai mươi bốn dòng: bỏ ống từ phễu xuống nóc thùng (một dòng); dựng tấm kính trước từ một tấm nhỏ bên hông xe, cắt theo hình khung
kính lúc còn đứng thẳng rồi ngả ra sau (năm dòng); thay cả bên trái bằng ảnh gương của bên phải (hai dòng); tô lại mảng tối và đốm đen trên
vách trái, và vết tròn trên nóc (ba dòng); nâng mọi thứ quay được lên, tấm đế thêm chút nữa, cho ống dưới nòng ôm sát nòng, và kéo cái đĩa
giữa hai tay đỡ thành một cột xuống tới nóc cabin (sáu dòng); bỏ chiếc lá trong phễu (một dòng); bỏ tài xế móp và vô lăng của anh ta, dịch
ghế vào giữa cabin (ba dòng); tỉa hai móc kéo, vỏ xe và dàn ngưng (ba dòng). Tấm kính là mảnh duy nhất trong mười xe không có sẵn trong file
gốc: `copy` một tấm phẳng, `cut` theo `outline`, rồi `copy` lần nữa với `turn`.

Máy Giặt có mười chín dòng: nửa lốp nhòe (ba dòng); cửa lồng giặt tách khỏi thân, với tấm tối phía sau (bốn dòng); tấm sau lưng có nửa
phải là ảnh gương của nửa trái (hai dòng); hộp súng bên trái được dọn sạch, đưa lên và ra ngoài, có tay đỡ dài hơn và một trục để xoay
(tám dòng); hộp bên phải bỏ đi và thay bằng ảnh gương của hộp trái (hai dòng).

Nồi Cơm Điện có ba mươi lăm dòng: lốp và mâm (bốn dòng); chỗ nhòe trên chắn bùn, vách và nắp (mười dòng); hai ống bỏ đi và lỗ chúng để lại
(năm dòng); đồng hồ, núm và tay cầm trên đại bác (bảy dòng); đại bác nâng lên (một dòng) trên một giá đỡ mới, thẳng đứng và cao hơn (tám
dòng).

Máy Xay có mười chín dòng: lốp và mâm (bốn dòng); chân đỡ tua-bin bên phải bị thiếu (một dòng); hai tấm bên ghế mọc ra gai dài (ba dòng);
vệt tối trong cối thủy tinh (một dòng); khẩu súng nâng lên trên một vòng xoay nằm ngang, với hai tay đỡ thẳng đứng (mười dòng).

Thớt có hai mươi dòng: con dao, vòng sáng quanh cán và nửa phải của thân, dựng lại từ những phần còn tốt (chín dòng); chai lọ trên khay
(bốn dòng); hình con dao phay in lem lên tấm thớt (một dòng); cả chiếc lốp dựng lại từ một phần tư còn nét (sáu dòng).

Lò Vi Sóng có bốn mươi lăm dòng: nửa lốp nhòe (hai dòng); mâm, nan và trục bánh (bảy dòng); tay nắm thừa trên cửa lò (ba dòng); hai cột
kính chắn gió (hai dòng); khẩu súng, vì mỗi mảnh của nó chếch lên một góc khác nhau nên phải đưa từng mảnh về nằm ngang trên một trục rồi
ráp lại (mười sáu dòng); giá đỡ cao hơn và tấm đế thấp hơn (tám dòng); kính sau: tấm có in hình mũ thành dải gioăng sẫm, ô kính cắt ra
từ giữa nó, và bỏ vách trong sau lưng tài xế (ba dòng); bỏ cái đầu cũ và cặp kính của nó (hai dòng); tỉa hai ống cam (hai dòng).

**Mượn bộ phận của xe khác: `guest`** (không bắt buộc, hiện có Tủ Lạnh và Lò Vi Sóng). Một xe chỉ có một texture, nên bộ phận mượn phải mang theo phần
texture của nó. `node tools/guest.mjs <xe nhận> <xe cho> <bộ phận>` làm việc đó rồi ghi `assets/models/source/guests/<xe nhận>.glb`:

- Bỏ những tam giác mà từ ngoài xe, qua mọi ô cửa, không hướng nào nhìn thấy. Tỉa phần còn lại xuống còn `triangles`.
- Chép các mảng texture của nó vào chỗ mà xe nhận không dùng tới, to nhất có thể (tài xế của Tủ Lạnh: 0.64 lần, mũ
  của Lò Vi Sóng: 0.48 lần). Texture của Tủ Lạnh mới dùng 40%.
- Cần Chromium của Playwright để đọc và ghi ảnh JPEG. Chạy lại khi sửa `fix` hay `guest` của xe nhận, hoặc sửa bộ phận đó ở xe cho, rồi
  nướng lại.

| Trường | Nghĩa |
| --- | --- |
| `why`, `from` | Vì sao, và lấy từ đâu. Viết cho người đọc |
| `size` | To bằng mấy lần ở xe cho, tính theo đơn vị của hai file gốc |
| `at` | Tâm của nó nằm ở đâu, tọa độ file gốc của xe nhận |
| `whole` | Mảnh nào có tâm trong hộp này thì không bị tỉa. Tọa độ file gốc của xe cho |
| `triangles` | Được nhiều nhất bấy nhiêu tam giác |
| `of` | Không bắt buộc. Chỉ lấy những mảnh có tâm trong hộp này, ví dụ cái đầu mà không lấy thân. Tọa độ file gốc của xe cho |
| `dye` | Không bắt buộc. Nhuộm các mảnh có tâm trong `box`: chỗ sáng và gần như không màu thành `plain`, chỗ có màu thành `bright`, sáng tối giữ như cũ. Chỗ sẫm để nguyên. `light`: hai độ sáng (0–255) mà ở đó ra đúng `plain` và đúng `bright`. `dark`: dưới số đầu thì để nguyên, trên số sau thì nhuộm hẳn |
| `sharp` | Không bắt buộc. Mảnh có tâm trong hộp này giữ texture đúng cỡ cũ, dù phần còn lại phải thu nhỏ. Dành cho mặt và kính: con mắt chỉ rộng vài điểm ảnh |

Nó vào xe sau khi mọi dòng `fix` đã xong, nên không hộp nào của `fix` hay `parts` đụng tới nó. Nó thuộc thân xe.

### 3.3 Nướng (`tools/bake-car.mjs`)

`npm run bake <id>` đọc file gốc và rig rồi ghi `assets/models/<id>.glb`:

- Giải nén, sửa theo `fix`, đặt `guest` vào chỗ của nó nếu có, quay mũi xe về +z, đặt xe đứng trên mặt đất, tâm ở giữa.
- Phóng đều ba chiều, to nhất mà vẫn nằm trong dài × rộng × cao của xe trong `data/cars.json` (mục 4.1). Bộ phận có `turn` thì đo lúc
  đã nhìn thẳng tới trước. Bộ phận có `level` thì vẫn đo lúc còn chếch, nên một khẩu súng chếch lên mà là chỗ cao nhất thì kéo cả xe nhỏ lại.
- Mỗi bộ phận thành một mesh riêng và một node có tên. Bốn bánh dùng chung một mesh.
- Mỗi mesh, trừ bánh và kính, có thêm một danh sách tam giác ngắn hơn để vẽ lúc ở xa (mục 3.6). Nó nằm trong `extras.far` của mesh.
- Giữ nguyên texture JPEG (xe có `guest` thì lấy ảnh trong file của nó) và nhãn "nội dung do AI tạo" mà Tripo ghi trong file.
- Kết quả là glTF 2.0 thường: không nén, không extension, số thực 32 bit.

`node tools/bake-car.mjs <id> --check` báo file game có còn khớp với file gốc và rig không. Test M1 cũng kiểm điều đó: sửa rig
mà quên nướng lại thì test đỏ.

### 3.4 Tên bộ phận và game làm gì với chúng

Game hiểu bộ phận qua **phần đầu của tên**. Tên lạ được coi là thân xe.

| Tên | Gắn vào | Game làm gì |
| --- | --- | --- |
| `body` | Thân (nghiêng khi vào cua, nhún khi tiếp đất) | Đứng yên so với thân |
| `wheel.fl`, `wheel.fr`, `wheel.rl`, `wheel.rr` | Gốc xe (không nghiêng theo thân) | Lăn theo quãng đường, `extras.radius` là bán kính. Bánh ở nửa trước xe bẻ lái tới 25°. `f` là trước, `r` là sau, `l` là trái, `r` cuối là phải |
| `turret…` | Thân | Quay ngang theo hướng ngắm, trong tầm `extras.reach` nếu file có ghi (mục 4.8). Ẩn khi có món đồ khổng lồ chờ trên nóc (vật phẩm Nộ) |
| `gun…` | Một `turret` | Ngẩng, chúi theo góc ngắm, nhưng không thấp hơn giới hạn ghi trong file (mục 4.8). Khi bắn thì giật lùi 22 cm, hoặc hất lên `extras.kick` độ nếu file có ghi số đó. Xe có nhiều súng thì chỉ khẩu vừa bắn mới giật |
| `muzzle.0`, `muzzle.1`… | Một `gun`, hoặc thân (Thớt) | Đầu nòng, hay chỗ đạn rời xe. Bắn lần lượt theo thứ tự tên, trong những nòng quay được tới chỗ đang ngắm |
| `muzzle.trap` | Một `gun`, hoặc thân | Chỗ viên mở bẫy bay ra, khi không phải từ súng thường. Giờ chỉ Lavabo có: khẩu trên mũi |
| `vent.l`, `vent.r` | Thân | Miệng ống xả: lửa hay nước phụt ra ở đó khi xe tự lao đi. Không có thì dùng hai điểm thấp ở đuôi xe, cách giữa xe 0.24 bề rộng, cao 0.72 m |
| `drum` | Thân | Cửa lồng giặt: quay 3 vòng mỗi giây khi một skill của xe đang chạy, rồi chậm dần. Lốc Xoáy Máy Giặt cuộn ra từ giữa nó |
| `blade` | Thân | Dao: giật về một bên, chém sang bên kia trong 0.17 giây, 70° mỗi bên, rồi về chỗ. Mỗi lần phóng dao là một nhát, đổi chiều |
| `lid…` | Thân | Đóng xuống `extras.swing` độ khi xe bất tử |
| `driver…` | Thân | Thụp xuống 75 cm khi nắp đóng, ẩn hẳn khi nắp đóng được 80% |
| `glass…` | Thân | Ô kính: trong suốt, có vệt sáng, không có viền đen (mục 3.5). Không chớp trắng khi xe trúng đòn, ở gần hay ở xa đều vẽ như nhau. Mỗi ô kính là một bộ phận riêng |

Xe không có tháp pháo, nắp hay tài xế thì chỉ cần `body` và bốn bánh. Xe không có nắp thì để tài xế trong thân: không có gì để thụp xuống
tránh, và đỡ tốn 1 draw call. Chỉ Bồn Cầu có nắp. Chỉ Tủ Lạnh và Lò Vi Sóng có kính. Xe không có súng nào quay tới được chỗ đang ngắm (Máy
Xay ngắm ra sau) thì mọi thứ bay ra từ giữa nóc xe. Đầu nòng gắn thẳng vào thân thì không quay: dao của Thớt luôn rời xe ở hai đèn, ngắm
hướng nào cũng vậy.

### 3.5 Hình ảnh trong game

- **Chất liệu.** Một material cho cả xe: texture của Tripo, không bóng loáng, tự sáng 42% để phía khuất nắng không bị đen.
- **Viền.** Mỗi mesh được nhân đôi ngay lúc tải: bản thứ hai phình ra 3.5 cm, màu đen, lộn mặt trong ra ngoài, nên chỉ lộ ra
  thành một đường viền. Hai bản nằm chung một mesh, nên có viền mà không tốn thêm draw call. Các đỉnh trùng chỗ được đẩy cùng
  một hướng, nên viền không rách ở cạnh sắc.
- **Kính.** Bộ phận `glass` vẽ bằng một chất liệu riêng, mọi xe dùng chung: màu xanh rất nhạt phủ lên thứ ở phía sau, 10% ở mép dưới
  tới 30% ở mép trên, và hai vệt sáng trắng nghiêng 24°, đậm ở trên, nhạt ở dưới. Nhìn từ ngoài vào thì hai vệt nằm ở nửa bên phải của ô
  kính, để không che tài xế ngồi giữa. Kính không có viền đen, không ăn đèn của sân, và nhìn được từ cả trong ra. Vệt sáng do game tự dựng
  lúc tải, từ hình dạng của ô kính (`src/render/glass.ts`), nên ô kính nào cũng có, không cần vẽ vào rig.
- **Màu người chơi.** Vầng sáng trên mặt đất quanh xe, rộng gấp rưỡi bóng xe, mờ dần khi xe bay lên. Cả 10 vầng sáng vẽ trong
  1 draw call.
- **Trúng đòn.** Cả xe trắng lên trong 0.09 giây, trừ bánh và kính.
- **Cả xe cử động theo skill** (`src/render/carView.ts`): rung nhẹ khi đang dồn (Siêu Pháo Vi Sóng, Nổ Áp Suất, Tên Lửa Hơi Nước có Nộ); bị
  hất tung thì lộn một vòng ngửa ra sau quanh giữa thân, vừa xong lúc chạm đất. Đang lao húc thì mỗi xe một kiểu: Máy Xay xoay tít 2.4 vòng
  mỗi giây mà súng vẫn chĩa đúng chỗ ngắm, hết thì quay nốt cho đủ vòng; Máy Giặt và Thớt thì thân xe ẩn đi, thay bằng quả bóng quần áo và
  con dao khổng lồ (`effects.md` mục 3.13). Bóng và vầng sáng dưới đất vẫn còn. Vết bẩn dính trên xe và món đồ chờ trên nóc đi theo mọi cử
  động đó.
- **Tải lỗi, hoặc xe thêm sau này chưa có mô hình.** Xe vẽ bằng khối hộp cỡ thật, màu người chơi. Console ghi lý do. Game vẫn chạy.

### 3.6 Ở xa thì vẽ ít tam giác hơn

Mười xe cùng là mô hình thì có 5–9% khung hình vượt ngân sách 300 nghìn tam giác trên Mặt Trăng. Vì vậy mỗi mô hình mang theo một bản nhẹ.

- Bản nhẹ là **một danh sách tam giác ngắn hơn trên cùng những đỉnh đó**, nằm trong cùng file. Không thêm đỉnh, không thêm texture, không
  thêm material, không thêm draw call. Mỗi file nặng thêm 14–17 kB.
- Công cụ nướng làm ra nó, bỏ bớt tam giác chừng nào bề mặt chưa lệch quá 3 cm.
- Xe cách **camera** từ 14 m trở đi thì vẽ bản nhẹ, và trở lại bản đầy đủ khi vào gần hơn 12.5 m. Hai mốc khác nhau để xe ở ngay ranh giới
  không nhấp nháy. Xe của người chơi luôn gần camera hơn thế.
- Viền đen, màu, bóng, bộ phận cử động: không đổi gì. Bánh xe giữ nguyên, vì bánh của mọi xe cùng loại vẽ chung một lượt. Kính cũng giữ
  nguyên: một ô chỉ có mươi tam giác.
- Đo được ở bản v1.5: chỗ lệch nhất giữa hai bản là 4.6 cm. Một điểm ảnh ở 14 m là 1.4 cm. Tủ Lạnh bản v2.3 lệch nhiều nhất 7.8 cm, ở
  một góc dưới sàn cabin, và 5.9 cm ở phễu trái cây trên khẩu pháo.

## 4. Con số (Formulas)

### 4.1 Tỉ lệ

`tỉ lệ = nhỏ nhất của (rộng xe / rộng mô hình, cao xe / cao mô hình, dài xe / dài mô hình)`

Bồn Cầu: xe được phép 2.6 × 2.2 × 3.5 m (dài × rộng × cao). Mô hình sau khi sửa và phóng: 2.56 × 2.20 × 3.35 m, vừa khít chiều rộng. 1 đơn
vị của file gốc = 3.353 m. Kích thước tính theo thứ được vẽ ra: bánh mượn mesh của bánh khác thì tính theo bánh nó mượn. Chỗ cao nhất là
chóp poo trên phễu, nên đặt súng nằm ngang không làm xe thấp đi.

Lò Nướng Bánh: xe được phép 2.7 × 2.2 × 3.4 m. Mô hình sau khi sửa và phóng, trong dáng của thiết kế: 2.59 × 1.96 × 3.40 m, vừa khít
chiều cao. 1 đơn vị của file gốc = 3.213 m. Trong game cần cẩu nghỉ ở tư thế nằm ngang, nên lúc đó xe cao 3.21 m.

| Xe | Được phép (dài × rộng × cao) | Sau khi phóng | Vừa khít chiều | 1 đơn vị của file gốc |
| --- | --- | --- | --- | --- |
| Lavabo | 2.8 × 2.5 × 2.6 m | 2.58 × 2.43 × 2.60 m | cao | 2.605 m |
| Chảo | 2.9 × 2.4 × 3.1 m | 2.90 × 2.18 × 2.98 m | dài | 2.988 m |
| Tủ Lạnh | 3.3 × 2.7 × 3.3 m | 3.30 × 2.34 × 3.28 m | dài | 3.306 m |
| Máy Giặt | 3.0 × 2.9 × 3.6 m | 2.87 × 2.90 × 3.27 m | rộng | 3.272 m |
| Nồi Cơm Điện | 2.5 × 2.2 × 3.6 m | 2.47 × 2.14 × 3.60 m | cao | 3.468 m |
| Máy Xay | 3.3 × 2.3 × 3.3 m | 3.03 × 2.30 × 3.22 m | rộng | 3.226 m |
| Thớt | 3.3 × 2.3 × 3.3 m | 3.30 × 2.26 × 3.30 m | dài và cao | 3.306 m |
| Lò Vi Sóng | 2.6 × 2.15 × 3.6 m | 2.52 × 2.15 × 3.58 m | rộng | 3.609 m |

Máy Xay và Lò Vi Sóng to lên ở bản v2.2; trước đó chúng là 2.60 × 1.98 × 2.77 m và 2.22 × 1.90 × 3.16 m. Máy Xay có cùng khung với Thớt.
Lò Vi Sóng to tới mức chảo phóng sóng dựng thẳng lên còn dưới 4.25 m (M3). Đổi cỡ một xe là đổi `size` của nó trong `data/cars.json` rồi
nướng lại; luật trúng đạn đi theo (mục 6). Tủ Lạnh bản v2.3: nòng nằm ngang thì đuôi phễu trái cây nhô lên, xe cao 3.30 m, vừa chạm mức
được phép. Vì vậy khẩu pháo không nâng cao hơn được nữa.

### 4.2 Mười xe sau khi nướng

Cột tam giác: lúc ở gần, và lúc ở xa (mục 3.6).

**Bồn Cầu**

| Bộ phận | Mảnh | Tam giác | Chỗ đặt (x, y, z) | Ghi chú |
| --- | --- | --- | --- | --- |
| `body` | 71 | 3 578 → 1 639 | 0, 0, 0 | Cao 2.66 m, tính cả ống cong trên nóc két nước |
| `wheel.*` | 2 (vẽ 4 lần) | 174 | ±0.92, 0.33, 0.43 và ±0.88, 0.37, −0.80 | Bán kính 0.33 m trước, 0.37 m sau |
| `turret` | 5 | 462 → 136 | 0, 2.38, −0.80 | Trục quay ở giữa két nước. Gồm cả phễu và đống poo |
| `gun` | 4 | 837 → 232 | 0, 2.63, −0.80 | Nòng dài 1.4 m tính từ trục |
| `muzzle.0` | điểm | | 0, 2.64, 0.60 | Lúc nòng nằm ngang. Ngắm thẳng tới trước thì cao 2.72, vì súng ngẩng 3° |
| `lid` | 1 | 42 | 0, 1.29, −0.24 | Đóng 96° |
| `driver` | 13 | 1 588 → 636 | 0, 1.71, 0.18 | Gồm cả vô lăng |

**Lò Nướng Bánh**

| Bộ phận | Mảnh | Tam giác | Chỗ đặt (x, y, z) | Ghi chú |
| --- | --- | --- | --- | --- |
| `body` | 42 | 3 624 → 1 599 | 0, 0, 0 | Cao 2.27 m, tính cả tài xế và cột cần cẩu |
| `wheel.*` | 2 (vẽ 4 lần) | 324 | ±0.80, 0.31, 0.49 và ±0.80, 0.31, −0.59 | Bán kính 0.31 m |
| `turret` | 5 | 320 → 86 | 0, 2.40, −0.53 | Trục quay ở giữa cột. Gồm đầu cột và trục nối hai tay kẹp |
| `gun` | 26 | 1 876 → 580 | 0, 2.40, −0.51 | Cụm kẹp và lát bánh mì. Chúi thấp nhất 17° khi ngắm thẳng, hất lên 10° khi bắn |
| `muzzle.0` | điểm | | 0, 2.74, 1.09 | Lúc ngắm ngang |

**Lavabo**

| Bộ phận | Mảnh | Tam giác | Chỗ đặt (x, y, z) | Ghi chú |
| --- | --- | --- | --- | --- |
| `body` | 73 | 4 743 → 2 117 | 0, 0, 0 | Cao 2.60 m, tính cả tài xế |
| `wheel.*` | 2 (vẽ 4 lần) | 140 | ±0.83, 0.37, 0.47 và ±0.83, 0.36, −0.76 | Bán kính 0.36 m |
| `turret.r`, `turret.l` | 2 mỗi bên | 64 → 26 | ±1.00, 1.54, −0.86 | Chỉ quay ở phía của nó |
| `gun.r`, `gun.l` | 6 mỗi bên | 568 → 156 | ±1.00, 1.54, −0.86 | Pháo Nước |
| `muzzle.0`, `muzzle.1` | điểm | | ±1.00, 1.54, −0.09 | Phải, trái. Lúc ngắm ngang |
| `turret.nose` | 1 | 44 → 26 | 0, 1.43, 0.59 | Quay 70° mỗi bên |
| `gun.nose` | 5 | 479 → 123 | 0, 1.58, 0.59 | Bắn viên mở Bẫy Chén Đĩa Bẩn |
| `muzzle.trap` | điểm | | 0, 1.59, 1.29 | |
| `vent.l`, `vent.r` | điểm | | −0.39 và +0.44, 0.94, −1.29 | Nước của Động Cơ Phản Lực Nước |

**Chảo**

| Bộ phận | Mảnh | Tam giác | Chỗ đặt (x, y, z) | Ghi chú |
| --- | --- | --- | --- | --- |
| `body` | 47 | 5 650 → 2 100 | 0, 0, 0 | Cao 2.40 m, tính cả tài xế và cột súng |
| `wheel.*` | 2 (vẽ 4 lần) | 216 | ±0.89, 0.37, 0.58 và ±0.88, 0.39, −0.66 | Bán kính 0.37 m trước, 0.39 m sau |
| `turret` | 1 | 112 → 42 | 0, 2.39, −0.18 | Quay đủ vòng |
| `gun` | 16 | 624 → 250 | 0, 2.62, −0.18 | Ba nòng. Chúi thấp nhất 20° |
| `muzzle.0` | điểm | | 0, 2.75, 0.76 | Nòng trên |
| `muzzle.1`, `muzzle.2` | điểm | | −0.07 và +0.06, 2.61, 0.76 | Hai nòng dưới |
| `vent.l`, `vent.r` | điểm | | ∓0.60, 0.99, −1.04 | Lửa của Tăng Tốc Lò Xo |

**Tủ Lạnh**

| Bộ phận | Mảnh | Tam giác | Chỗ đặt (x, y, z) | Ghi chú |
| --- | --- | --- | --- | --- |
| `body` | 53 | 5 475 → 2 584 | 0, 0, 0 | Thùng tủ cao 2.52 m. Tài xế, ghế và vô lăng nằm trong thân, sau kính |
| `wheel.*` | 1 (vẽ 4 lần) | 200 | ±0.83, 0.45, 0.78 và ±0.81, 0.43, −0.92 | Bán kính 0.43 m |
| `turret` | 4 | 186 → 126 | 0, 2.48, 0.23 | Cột, tấm đế và hai tay đỡ. Quay đủ vòng |
| `gun` | 19 | 1 012 → 386 | 0, 2.75, 0.22 | Pháo Thực Phẩm Đông Lạnh, phễu trái cây trên lưng. Chúi nhiều nhất 8° |
| `muzzle.0` | điểm | | −0.01, 2.81, 1.14 | Giữa miệng nòng, lúc nòng nằm ngang |
| `glass` | 1 | 8 | 0.01, 1.53, 0.72 | Kính trước: rộng 1.25 m, cao 0.71 m theo mặt kính, ngả ra sau 19° |
| `vent.l`, `vent.r` | điểm | | ∓0.95, 1.30, −1.20 | Miệng hai động cơ bên hông: hơi lạnh của Tăng Tốc Băng Giá |

**Máy Giặt**

| Bộ phận | Mảnh | Tam giác | Chỗ đặt (x, y, z) | Ghi chú |
| --- | --- | --- | --- | --- |
| `body` | 35 | 5 214 → 1 826 | 0, 0, 0 | Cao 3.27 m, tính cả tài xế |
| `wheel.*` | 4 (vẽ 4 lần) | 212 | ±0.93, 0.35, 0.44 và ±0.93, 0.42, −0.74 | Bán kính 0.35 m trước, 0.42 m sau |
| `drum` | 3 | 182 → 127 | 0, 1.14, 0.98 | Cửa lồng giặt, quay quanh trục dọc xe |
| `turret.l`, `turret.r` | 1 mỗi bên | 43 → 13 | ∓1.12, 2.21, −0.80 | Chỉ quay ở phía của nó |
| `gun.l`, `gun.r` | 14 mỗi bên | 552 → 192 | ∓1.12, 2.21, −0.80 | Pháo Quần Áo, mỗi hộp bốn ống |
| `muzzle.0`, `muzzle.1` | điểm | | ∓1.28, 2.52, −0.30 | Ống trên, trái rồi phải |
| `muzzle.2`, `muzzle.3` | điểm | | ∓0.99, 2.32, −0.29 | Ống dưới, trái rồi phải |
| `vent.l`, `vent.r` | điểm | | ∓0.37, 0.50, −1.45 | Nước của Tăng Tốc Xoay |

**Nồi Cơm Điện**

| Bộ phận | Mảnh | Tam giác | Chỗ đặt (x, y, z) | Ghi chú |
| --- | --- | --- | --- | --- |
| `body` | 52 | 5 205 → 2 224 | 0, 0, 0 | Cao 2.89 m, tới đỉnh nắp nồi |
| `wheel.*` | 5 (vẽ 4 lần) | 230 | ±0.88, 0.34, 0.56 và ±0.88, 0.34, −0.70 | Bán kính 0.34 m |
| `turret` | 3 | 146 → 105 | 0, 2.88, −0.31 | Trên nắp nồi. Quay đủ vòng |
| `gun` | 11 | 994 → 367 | 0, 3.08, −0.31 | Pháo Cơm và Nổ Áp Suất |
| `muzzle.0` | điểm | | 0, 3.21, 0.61 | Lúc nòng nằm ngang |
| `vent.l`, `vent.r` | điểm | | ∓0.72, 1.04, −1.23 | Hơi của Tên Lửa Hơi Nước, và hơi tụ lại khi đang dồn |

**Máy Xay**

| Bộ phận | Mảnh | Tam giác | Chỗ đặt (x, y, z) | Ghi chú |
| --- | --- | --- | --- | --- |
| `body` | 62 | 6 220 → 2 448 | 0, 0, 0 | Cao 3.22 m, tính cả nắp cối |
| `wheel.*` | 5 (vẽ 4 lần) | 174 | ±0.84, 0.35, 0.67 và ±0.88, 0.39, −0.79 | Bán kính 0.35 m trước, 0.39 m sau |
| `turret` | 3 | 168 → 56 | 0, 1.07, 0.91 | Trên nắp ca-pô. Quay 120° mỗi bên |
| `gun` | 4 | 298 → 114 | 0, 1.31, 0.91 | Pháo Trái Cây và Bão Trái Cây. Hất lên 10° khi bắn |
| `muzzle.0` | điểm | | 0, 1.32, 1.51 | |
| `vent.l`, `vent.r` | điểm | | ∓0.83, 1.25, −1.47 | Hai tua-bin, nước ép của Tăng Tốc Máy Xay |

**Thớt**

| Bộ phận | Mảnh | Tam giác | Chỗ đặt (x, y, z) | Ghi chú |
| --- | --- | --- | --- | --- |
| `body` | 23 | 5 461 → 2 351 | 0, 0, 0 | Cao 3.30 m, tới mép trên tấm thớt |
| `wheel.*` | 4 (vẽ 4 lần) | 380 | ±0.85, 0.47, 0.23 và ±0.80, 0.50, −1.06 | Bán kính 0.46 m trước, 0.50 m sau |
| `blade` | 1 | 119 → 81 | −0.02, 1.08, 0.73 | Dao trên mũi xe, dài thêm 0.9 m ra trước |
| `muzzle.0`, `muzzle.1` | điểm | | +0.82 và −0.87, 1.80, 0.13 | Trước hai đèn bên cạnh tài xế: dao và viên mở bẫy bay ra từ đây |
| `vent.l`, `vent.r` | điểm | | −0.69 và +0.65, 0.99, −1.58 | Lửa của Lao Tới Bằng Dao |

**Lò Vi Sóng**

| Bộ phận | Mảnh | Tam giác | Chỗ đặt (x, y, z) | Ghi chú |
| --- | --- | --- | --- | --- |
| `body` | 63 | 4 759 → 2 376 | 0, 0, 0 | Cao 2.36 m. Tài xế ngồi trong thân, trước kính sau |
| `wheel.*` | 8 (vẽ 4 lần) | 342 | ±0.81, 0.34, 0.56 và ±0.84, 0.37, −0.76 | Bán kính 0.34 m trước, 0.36 m sau |
| `turret` | 2 | 86 → 64 | 0.02, 2.36, −0.56 | Giá đỡ. Quay đủ vòng |
| `gun` | 15 | 1 166 → 546 | 0.02, 2.82, −0.66 | Chảo phóng sóng và bốn thanh dẫn |
| `muzzle.0` | điểm | | 0.02, 3.04, 0.71 | Lúc ngắm ngang |
| `glass` | 1 | 16 | 0.01, 1.73, −0.97 | Kính sau: rộng 0.83 m, cao 0.65 m |
| `vent.l`, `vent.r` | điểm | | ∓0.85, 1.42, −1.21 | Lửa của Tăng Tốc Quá Nhiệt |

| Xe | Tam giác vẽ ra, ở gần → ở xa | Tính cả viền | File game | Trong đó texture |
| --- | --- | --- | --- | --- |
| Bồn Cầu | 7 203 → 3 381 | 14 406 → 6 762 | 713 456 byte | 473 825 |
| Lò Nướng Bánh | 7 116 → 3 561 | 14 232 → 7 122 | 632 328 byte | 416 497 |
| Lavabo | 7 090 → 3 190 | 14 180 → 6 380 | 630 780 byte | 392 661 |
| Chảo | 7 250 → 3 256 | 14 500 → 6 512 | 531 344 byte | 307 352 |
| Tủ Lạnh | 7 499 → 3 922 | 14 990 → 7 836 | 601 732 byte | 349 911 |
| Máy Giặt | 7 434 → 3 211 | 14 868 → 6 422 | 637 828 byte | 402 592 |
| Nồi Cơm Điện | 7 265 → 3 616 | 14 530 → 7 232 | 614 568 byte | 373 772 |
| Máy Xay | 7 382 → 3 314 | 14 764 → 6 628 | 635 180 byte | 397 965 |
| Thớt | 7 100 → 3 952 | 14 200 → 7 904 | 574 164 byte | 365 228 |
| Lò Vi Sóng | 7 395 → 4 370 | 14 774 → 8 724 | 684 772 byte | 438 860 |

Kính không có viền, nên cột "tính cả viền" của Tủ Lạnh và Lò Vi Sóng không đúng gấp đôi cột trước. Bản ở xa của một xe to hơn giữ lại
nhiều tam giác hơn, vì mức được phép lệch tính bằng xăng-ti-mét chứ không theo cỡ xe: Lò Vi Sóng giữ 58%, nhiều nhất trong mười xe.

### 4.3 Đầu nòng ở đâu

Từ đầu nòng ngược về gốc xe, qua từng bộ phận nó gắn vào:

1. nhân với tỉ lệ của bộ phận,
2. nếu là súng: ngẩng lên theo góc ngắm đứng, trong giới hạn ở mục 4.8,
3. quay ngang theo góc xoay ghi trong file, cộng góc ngắm ngang nếu là tháp pháo (trong tầm quay của nó),
4. cộng chỗ đặt của bộ phận.

Hàm `placeOf` trong `src/render/rig.ts` tính đúng như vậy. Test M9 so nó với chỗ Babylon thật sự đặt nòng súng, ở 8 hướng ngắm.

| Xe | Đầu nòng cao, ngắm ngang và thẳng tới trước | Ngẩng 15° |
| --- | --- | --- |
| Bồn Cầu | 2.72 m (súng vẫn ngẩng 3°) | 3.01 m |
| Lò Nướng Bánh | 2.74 m | 3.14 m |
| Lavabo | 1.54 m | 1.73 m |
| Chảo | 2.75 m, hai nòng dưới 2.61 m | 2.99 m và 2.85 m |
| Tủ Lạnh | 2.81 m | 3.04 m |
| Máy Giặt | 2.52 m, hai ống dưới 2.32 m | 2.64 m và 2.45 m |
| Nồi Cơm Điện | 3.21 m | 3.45 m |
| Máy Xay | 1.32 m | 1.47 m |
| Lò Vi Sóng | 3.04 m | 3.39 m |

Thớt không có nòng: dao rời xe ở độ cao 1.80 m, ngắm lên hay xuống cũng vậy.

### 4.4 Chi phí vẽ

| | Draw call |
| --- | --- |
| Một Bồn Cầu | 5 (thân, tháp, súng, nắp, tài xế) |
| Một Lavabo | 7 (thân, ba tháp, ba súng) |
| Một Máy Giặt | 6 (thân, lồng, hai tháp, hai hộp súng) |
| Một Tủ Lạnh hoặc Lò Vi Sóng | 4 (thân, tháp, súng, kính) |
| Một Chảo, Lò Nướng Bánh, Nồi Cơm Điện hoặc Máy Xay | 3 (thân, tháp, súng) |
| Một Thớt | 2 (thân, dao) |
| Một xe hộp | 1 |
| Bánh của mọi xe cùng loại | 1 |
| Bóng, vầng sáng của mọi xe | 1 + 1 |

Đo mười xe **đều là mô hình**, đang đánh nhau trên Mặt Trăng, đủ hiệu ứng của bộ skill cũ. Sân chiếm khoảng 97 nghìn tam giác. Một khung
hình vẽ cả mười xe thì hiếm: camera chỉ nhìn một phía. Cột cuối là sáu trận, mỗi trận 40 giây, **mười xe khác nhau với đủ mười kit** và
người chơi lái sáu xe khác nhau.

| | Trước v1.5, mọi xe luôn vẽ đủ tam giác | v1.5, xe ở xa vẽ bản nhẹ | v2.0, đủ mười loại xe | Ngân sách |
| --- | --- | --- | --- | --- |
| Tam giác, trung vị | 252 nghìn | 215–222 nghìn | 197–211 nghìn | |
| Tam giác, 95% khung hình dưới | 310 nghìn | 243–258 nghìn | 231–260 nghìn | |
| Tam giác, nhiều nhất | 335 nghìn | 253–282 nghìn | 247–278 nghìn | 300 nghìn |
| Khung hình vượt ngân sách | 5.4–8.8% | 0 | 0 | |
| Draw call, nhiều nhất | như bên phải | 88–98 | 85–99 | 150 |
| Hạt, nhiều nhất | như bên phải | 482–611 | 512–577 | 700 |

Trường hợp xấu nhất dựng bằng tay, cả mười xe dồn vào một khung hình cùng 700 hạt: 247–263 nghìn ở ba chỗ, **324 nghìn ở một chỗ phía nam**
(đo với bản v2.0). Trong trận thật chưa gặp.

**Bộ skill mới vẽ nhiều hơn:** trong trận thật tới 294 nghìn tam giác, một lượt đồ rơi dày đặc có một khung hình 305 nghìn, tức là sát ngân
sách. Mô hình xe không đổi, phần thêm là hiệu ứng: `effects.md` mục 4.3.

**Bản v2.2 chưa đo lại bảng trên.** Tính từ file: thêm 1 draw call cho mỗi Tủ Lạnh và mỗi Lò Vi Sóng, và khi cả ba xe đã đổi cùng ở trong
hình thì thêm nhiều nhất 1.3 nghìn tam giác (0.4% ngân sách). Test M2 trên trình duyệt, mười xe đánh nhau, vẫn đạt.

### 4.5 Ngân sách mỗi xe (theo brief)

Tối đa 15 nghìn tam giác tính cả viền, tức 7 500 trong file. 1 material. Texture 1024². File dưới 1 MB. Test M2 kiểm cả bốn.

### 4.6 Dung lượng tải

Mỗi mô hình 0.5–0.7 MB, cả mười xe là 6.3 MB. Trong ngân sách 15 MB cho lần tải đầu của brief nhưng chiếm hơn 40%. Mục 10 có cách giảm.

### 4.7 Credit Tripo

Theo bảng giá tham khảo đi kèm công cụ Tripo MCP (xem giá hiện hành trong Tripo Studio):

| Việc | Credit |
| --- | --- |
| Smart Mesh P1 từ 4 góc nhìn | 35 |
| Texture 2K | 10 |
| **Một xe** | **45** |
| Xuất GLB | 0, nhưng gói Starter chỉ xuất được 45 mô hình mỗi tháng |

Bồn Cầu đã dùng 3 lần gen (mỗi bộ ảnh thiết kế một lần) và 3 lượt xuất, Tủ Lạnh 2 lần gen và 2 lượt xuất (bộ ảnh thứ hai của nó, ngày
2026-12-29). Tám xe kia mỗi xe 1 lần gen và 1 lượt xuất. Cộng lại 13 lần gen, khoảng 585 credit, và 13 lượt xuất; riêng năm xe cuối là 225
credit. Số dư credit của tài khoản không đọc được qua MCP: xem trong Tripo Studio. Xe nào gen ra sai hình phải gen lại thì tốn thêm 45.

### 4.8 Súng không được xuyên qua xe của nó

Súng của Bồn Cầu nằm ngay trên mũ bảo hiểm, còn người chơi thường ngắm hơi chúi xuống. Súng mà chúi theo thì loa súng xuyên qua đầu
tài xế. Súng bên hông của Lavabo thì có cả chiếc xe ở một phía. Vì vậy rig ghi được hai giới hạn. Chúng chỉ là hình vẽ: đạn vẫn bay theo
tâm ngắm. Chỗ đạn rời nòng trên hình tính theo góc được vẽ. Không ghi gì thì súng theo đúng tâm ngắm.

**`extras.floor`: chúi thấp nhất tới đâu.** Một danh sách `[súng quay khỏi mũi xe bao nhiêu độ, chúi thấp nhất tới bao nhiêu độ]`. Giữa hai
điểm thì nội suy thẳng, ngoài hai đầu thì giữ nguyên. Tính đều cho hai bên mũi xe. Hàm `liftOf` trong `src/render/rig.ts`:

`góc súng = số lớn hơn trong hai số: góc ngắm đứng, và floor tại góc súng đang quay`

| Xe | `floor` | Nghĩa |
| --- | --- | --- |
| Bồn Cầu | `[[16, 3], [59, -40]]` | Trong 16° quanh mũi xe thì ngẩng ít nhất 3°. Quay tới 59° thì chúi theo hết cỡ |
| Lò Nướng Bánh | `[[34, -17], [57, -40]]` | Cần cẩu cao hơn đầu tài xế, nên ngắm thẳng vẫn chúi được 17° |
| Chảo | `[[0, -20]]` | Mọi hướng: chúi nhiều nhất 20° |
| Tủ Lạnh | `[[116, -8], [120, -6], [129, -2], [135, 0], [148, 0], [156, -3], [162, -5], [180, -5]]` | Phía trước và hai bên chúi được 8°: dưới nòng là đế của chính nó. Chếch ra sau thì nằm ngang trên hai quai của nóc thùng, thẳng ra sau chúi được 5° |
| Lavabo, bên phải | `[[-20, -3], [-10, -10], [0, -30], [10, -40]]` | Càng quay vào phía xe thì càng ít chúi. Bên trái là ảnh gương |
| Lavabo, trên mũi | `[[-70, -9], [-20, -18], [15, -18], [32, 2], [70, 2]]` | Bên phải có thứ cao hơn bên trái |
| Máy Giặt, bên trái | `[[-200, -36], [-190, -40], [10, -40], [20, -30]]` | Chúi gần hết cỡ ở mọi hướng. Bên phải là ảnh gương |
| Nồi Cơm Điện | `[[0, -16], [30, -18], [50, -20], [60, -22], [80, -24], [90, -26], [100, -28]]` | Thẳng tới trước chúi được 16°, ra sau 28° |
| Máy Xay | `[[-120, -8], [-114, -20], [-106, -25], [106, -25], [114, -20], [120, -8]]` | Ở hai đầu tầm quay thì súng sát cối nên ít chúi |
| Lò Vi Sóng | `[[0, -18]]` | Mọi hướng: chúi nhiều nhất 18° |

**`extras.reach`: tháp pháo quay được từ đâu tới đâu,** độ, 0 là mũi xe, bên phải là số dương. Hàm `turnOf`:

| Tháp | `reach` |
| --- | --- |
| Lavabo, bên phải | −20° tới 200°, tức cả nửa bên phải, cộng 20° sang phía bên kia ở mũi và ở đuôi |
| Lavabo, bên trái | −200° tới 20° |
| Lavabo, trên mũi | −70° tới 70° |
| Máy Giặt | Như Lavabo: mỗi hộp nửa vòng ở phía của nó, cộng 20° ở mũi và ở đuôi |
| Máy Xay | −120° tới 120° |

- Ngắm ngoài tầm thì tháp dừng ở đầu gần hơn. Đổi từ đầu này sang đầu kia thì nó quét qua trong khoảng 0.07 giây, không nhảy.
- Có `reach` thì `floor` tính theo góc trong tầm đó, không tính đều hai bên.
- Nòng nào không quay tới được chỗ đang ngắm thì không bắn. Lavabo và Máy Giặt ngắm hướng nào cũng có ít nhất một bên bắn được.
  Máy Xay ngắm ra sau thì trái cây rời xe từ trên miệng cối.
- Khẩu trên mũi của Lavabo bắn viên mở bẫy ra sau thì viên đó vẫn rời nòng ở phía trước rồi nhập vào đường bay của luật.

**Khe hở hẹp nhất** giữa súng và xe, đo ở mọi hướng, ngắm từ chúi 40° tới ngẩng 15°: Bồn Cầu và Lò Nướng Bánh 7 cm; Lavabo hơn 3 cm (phải),
1.6 cm (trái) và 2.0 cm (mũi); Chảo 2.3 cm; Tủ Lạnh 4.4 cm; Máy Giặt 2.2 cm (trái) và 3.3 cm (phải); Nồi Cơm Điện 2.5 cm; Máy Xay 3.5 cm; Lò
Vi Sóng 2.5 cm. Dao của Thớt lúc vung hết cỡ còn cách vòng sáng quanh cán 0.5 cm, cách thân xe hơn 3 cm và cách bánh hơn 30 cm. Viền đen dày
3.5 cm, nên ở những chỗ hẹp nhất hai viền chạm nhau, còn hai khối thì không.

Với Tủ Lạnh còn hai khe nữa, vì thứ ở gần khẩu pháo nhất là đế của chính nó: nòng chúi hết cỡ thì ống dưới nòng cách đĩa trên đế 3.2 cm,
và tấm đế lúc quay cách mép trước của thùng tủ 2.5 cm. Test M5 đo cả hai.

## 5. Thông số chỉnh (Tuning knobs)

Chưa đưa vào bảng chỉnh trong game. Đây là hằng số trong code, đổi rồi tải lại trang:

| Số | Giá trị | Ở đâu |
| --- | --- | --- |
| Viền dày | 0.035 m | `OUTLINE`, `src/render/carModel.ts` |
| Tự sáng | 0.42 | `OWN_LIGHT`, cùng file |
| Súng giật | 0.22 m | `RECOIL`, cùng file |
| Xe xoay tít, lồng giặt quay | 2.4 và 3 vòng mỗi giây | `WHIRL`, `DRUM`, `src/render/carView.ts` |
| Dao vung mỗi bên, và nhịp của nhát chém | 70° | `ARC`, `CUT`, cùng file |
| Tháp có `reach` quét sang đầu kia | 0.07 giây | `SWING`, cùng file |
| Từ đâu thì vẽ bản ít tam giác | 14 m tính từ camera, trở lại ở 12.5 m | `FAR`, `src/render/carView.ts` |
| Bản ít tam giác được lệch tới đâu | 0.03 m | `FAR_OFF`, `tools/bake-car.mjs` (cần nướng lại) |
| Cần cẩu của Lò Nướng Bánh, loa của Máy Xay hất lên khi bắn | 10° | `extras.kick` trong rig của xe đó (cần nướng lại) |
| Tài xế thụp xuống | 0.75 m | `DUCK`, `src/render/carModel.ts` |
| Kính: màu, độ phủ, vệt sáng | Xanh nhạt, phủ 10–30%; hai vệt rộng 10% và 3.5% ô kính, nghiêng 24°, đậm 16–62% | `TINT`, `VEIL`, `STREAKS`, `LEAN`, `SHINE`, `src/render/glass.ts` |
| Vầng sáng đậm | 0.6 | `GLOW`, `src/render/carView.ts` |
| Bẻ lái bánh trước | 25° | `FRONT_WHEEL_ANGLE`, `src/render/carBody.ts` |
| Nắp đóng | 96° | `extras.swing` trong `tools/rigs/toilet.json` (cần nướng lại) |
| Súng chúi thấp nhất, tháp quay từ đâu tới đâu | bảng ở mục 4.8 | `extras.floor` và `extras.reach` trong rig của xe đó (cần nướng lại) |
| Kích thước xe | theo xe | `size` trong `data/cars.json` (cần nướng lại) |

## 6. Trường hợp biên (Edge cases)

- **Để nhầm file Tripo chưa nướng vào `assets/models/`:** trình đọc từ chối ("bake the model first"), xe đó vẽ khối hộp. Test
  M1 và M6 báo đỏ.
- **Sửa rig, đổi kích thước xe hoặc sửa công cụ mà quên nướng lại:** test M1 báo đỏ.
- **Hộp trong rig không trúng mảnh nào, hoặc `parent` không tồn tại:** công cụ nướng dừng và nói rõ bộ phận hay dòng `fix` nào.
- **Gen lại một xe:** mảnh nằm chỗ khác, nên phải viết lại cả rig. Rig cũ không dùng được cho file mới.
- **Đổi xe giữa trận** (phím 1–0, sau này là vật phẩm Hoán Đổi): thân cũ bị gỡ sạch, thân mới dựng từ khuôn. Khuôn không mất.
- **Món đồ khổng lồ chờ trên nóc:** tháp pháo và súng ẩn đi. Món đồ đặt theo chiều cao nóc **không tính súng**.
- **Va chạm không đổi:** vẫn dùng khối đơn giản theo `data/cars.json`. Mô hình phải nằm trong khối đó (M3), nên luật camera của
  `car-handling.md` vẫn đúng. Súng có dựng thẳng đứng cũng chỉ cao 4.22 m (Lò Vi Sóng), 4.09 m (Lò Nướng Bánh), 4.07 m (Bồn Cầu), 4.05 m
  (Nồi Cơm Điện), 3.68 m (Tủ Lạnh), 3.58 m (Chảo), 2.86 m (Máy Giặt), 2.30 m (Lavabo) và 1.91 m (Máy Xay), thấp hơn đường ngắm của
  camera (5.2 m, chỉnh thấp nhất là 4.5 m). Lò Vi Sóng vì thế không to hơn được nữa.
- **Xe to hơn vòng va chạm của nó:** Máy Xay dài 3.03 m mà vòng va chạm của hạng Nhẹ rộng 2.4 m. Húc thẳng vào tường thì mũi xe lấn vào
  tường 31 cm (Thớt, Tủ Lạnh, Chảo: 15 cm). Chỉ là hình, luật không đổi.
- **Đạn:** luật vẫn bắn từ trục xe, thấp hơn chiều cao của xe 25 cm (Bồn Cầu: 3.25 m). Chiều cao đó là `size.height`, cũng là chiều cao của
  khối trúng đạn. Máy Xay và Lò Vi Sóng to lên thì cả hai cao lên theo: đạn rời xe ở 3.05 m và 3.35 m (trước 2.55 m và 2.95 m), khối trúng
  đạn cao 3.3 m và 3.6 m (trước 2.8 m và 3.2 m). Vệt đạn trên màn hình bắt đầu ở đầu nòng mô hình rồi
  nhập vào đường bay thật, như `skills.md` đã ghi. Hai viên của một loạt Bồn Cầu ra từ cùng một nòng, ba quả trứng của Chảo mỗi quả một nòng,
  ba cục quần áo của Máy Giặt mỗi cục một ống. Viên nước của Lavabo và dao của Thớt trái phải luân phiên.
- **Ngắm chúi mạnh hơn súng chịu được** (mục 4.8): viên đạn rời nòng chếch xuống so với nòng.
- **Tháp pháo quay:** không mảnh nào quay theo súng mà thõng xuống két, nên không có gì bung ra. Ngắm sang trái thì nòng đè lên ống cong,
  nhìn như ống đó cấp cho súng. Chỉ là hình, không ảnh hưởng luật.
- **Bốn bánh dùng chung một mesh**, nên chỗ nhòe của bánh mẫu hiện ra ở cả bốn. Nửa trước của lốp mẫu không ảnh nào thấy và bị
  nhòe: nó được thay bằng ảnh gương của nửa sau. Chín xe bị như vậy. Tủ Lạnh bản v2.3 thì lốp nét cả vòng; chỉ mặt trong của mâm nhòe.
- **Xe xoay tít:** tháp pháo phải đuổi theo tâm ngắm trong khi xe quay dưới nó. Tháp có `reach` thì phải quét từ đầu này sang đầu kia mỗi
  vòng, nên trễ trung bình 8°, nhiều nhất 21°. Đạn vẫn bay đúng chỗ ngắm.
- **Xe đứng ngay ranh giới 14 m:** đổi sang bản ít tam giác rồi thì phải vào gần hơn 12.5 m mới đổi lại, nên không nhấp nháy.
- **File cũ không có `extras.far`:** xe luôn được vẽ đủ tam giác. Nướng lại là có.
- **Kính và những thứ trong suốt khác** (khiên, khói, vũng): tất cả vẽ sau phần đặc, xa trước gần sau, tính theo tâm của từng thứ. Kính
  không ghi độ sâu nên không che thứ gì. Ở vài góc, thứ nằm sau kính được vẽ đè lên lớp phủ xanh rất nhạt của nó: mắt không nhận ra.
- **Nhìn từ trong ra:** ô kính vẽ cả hai mặt, nên qua hai cửa sổ bên hông của Tủ Lạnh vẫn thấy vệt sáng trên kính trước.
- **File không có bộ phận `glass`:** xe vẽ như trước, không tốn gì thêm.
- **Bánh không đổi màu được** vì bánh của mọi xe cùng loại vẽ chung một lượt: lúc chớp trắng bánh giữ nguyên.
- **Shader biên dịch muộn:** kiểu mesh mới cần shader mới. Game vẽ thử mọi kiểu (mô hình thường, trắng, bánh)
  trước khi trận bắt đầu. Thiếu một kiểu thì xe biến mất một khung hình khi lần đầu cần tới nó. Test M8 kiểm.

## 7. Mạng (Networking)

Mô hình chỉ là hình ảnh ở máy người chơi. Không thêm gì vào trạng thái trận, không thêm gói tin, không đổi `src/game/`. Server
không tải mô hình. Hướng ngắm, nắp đóng và trúng đòn đã được đồng bộ theo `skills.md`; mô hình chỉ đọc chúng. Hai
máy vẽ cùng một xe có thể lệch nhau vài khung hình ở độ giật của súng và độ nhún của thân: những thứ đó không ảnh hưởng luật.

## 8. Phụ thuộc (Dependencies)

- `design/game-brief.md`: ngân sách hiệu năng, 10 xe, phong cách.
- `design/systems/car-handling.md`: kích thước xe và luật camera. `design/systems/skills.md`: ngắm, nắp, trúng đòn.
  `design/systems/items.md`: món đồ khổng lồ trên nóc.
- Tripo Studio qua MCP (skill `tripo-studio-mcp`), tài khoản Starter của bạn.
- `meshoptimizer` (chỉ công cụ nướng dùng, không vào game). Game tự đọc GLB bằng `src/render/glb.ts`, không cần
  `@babylonjs/loaders`.
- `design/systems/effects.md` đọc đầu nòng, ống xả và chiều cao nóc để đặt hiệu ứng. `design/systems/arenas.md`: phần tam giác của sân.
- Code: `src/render/glb.ts` (đọc file), `outline.ts` (viền), `glass.ts` (ô kính), `rig.ts` (tên bộ phận và phép tính), `carModel.ts` (xe mô
  hình), `carBody.ts` (xe hộp), `carView.ts` (nghiêng, nhún, bóng, vầng sáng, gần hay xa). Đo khe hở: `tests/unit/clearance.ts`. Danh sách
  file mô hình cho test: `tests/unit/modelFiles.ts`.

## 9. Tiêu chí nghiệm thu (Acceptance criteria)

### Vitest

- **M1. Đủ và đúng.** Mười xe đều có mô hình. Mỗi mô hình thuộc một xe trong `data/cars.json`, có file gốc và rig. File game giống
  từng byte với thứ công cụ nướng tạo ra từ file gốc và rig.
- **M2. Ngân sách.** Không quá 7 500 tam giác trước viền, một ảnh JPEG không quá 1024 điểm ảnh, file dưới 1 MB.
- **M3. Vừa xe.** Đứng trên mặt đất (lệch dưới 1 cm), ở giữa (lệch dưới 2 cm), nằm trong kích thước xe. Trong dáng của thiết kế thì
  vừa khít ít nhất một chiều; hạ súng nằm ngang rồi thì có chiều vẫn đạt trên 95%. Súng dựng thẳng đứng vẫn thấp hơn 4.25 m: đường ngắm
  của camera đi qua điểm cao 5.2 m trên xe, chỉnh thấp nhất là 4.5 m.
- **M4. Bộ phận.** Có thân và đúng bốn bánh ở bốn góc, bánh tròn đủ cả hai nửa, có bán kính và đứng trên mặt đất, hai bánh cùng
  trục quay mặt ra ngoài. Súng gắn trên tháp pháo, nòng nằm ngang (lệch dưới 2°). Đầu nòng ở phía trước tháp. Nắp biết đóng bao nhiêu độ.
- **M5. Bồn Cầu.** Một nòng ở giữa xe, cao 2.5–3.3 m. Quay tháp 90° thì nòng sang phải, 180° thì ra sau. Ngẩng súng thì nòng cao lên và thụt
  vào. Ngắm chúi hết cỡ, ở cả 90 hướng quanh xe, súng vẫn cách mũ tài xế hơn 5 cm. Không thứ gì quay theo súng thõng xuống dưới nóc két nước.
  Đống poo nằm trong phễu trên súng và là chỗ cao nhất của xe. Nắp chỉ có một màu. **Lò Nướng Bánh:** một nòng ở giữa xe, quay và ngẩng như
  trên. Tháp quay ở đúng giữa cột (lệch dưới 1 cm), cột liền một khúc từ nóc xe lên. Cụm kẹp xoay quanh đúng trục nối hai tay kẹp, và hai ống
  mềm bám vào trục đó. Hai bên cụm kẹp giống nhau; lát bánh ở giữa, cao hơn và nhô ra trước hơn đầu kẹp. Ở 60 hướng quanh xe, ngắm từ −40°
  tới +30°, cần cẩu cách tài xế, cần gạt và cột hơn 6 cm. Hai bên xe đều có lò xo. **Lavabo:** mỗi bên hông một khẩu, khẩu này là ảnh gương
  của khẩu kia, cộng một khẩu trên mũi cho viên mở bẫy. Mỗi khẩu bên hông quay ra phía của nó; ngắm thẳng tới hoặc thẳng lui thì cả hai bắn
  được; hướng nào cũng có ít nhất một khẩu. **Chảo:** ba nòng sát nhau, một trên hai dưới. **Tủ Lạnh:** một nòng ở giữa, quay và ngẩng như
  Bồn Cầu. Cả năm khẩu súng của ba xe này không bao giờ chạm vào xe của chúng, ở mọi hướng và mọi góc ngắm. **Máy Giặt:** hai hộp, hộp này là
  ảnh gương của hộp kia, mỗi hộp hai đầu nòng, bắn luân phiên. Lồng quay đúng quanh tâm của nó, ở mũi xe. **Nồi Cơm Điện:** đại bác quay đủ
  vòng, cao hơn mọi thứ khác trên xe. **Máy Xay:** súng ở mũi xe, trước cối, quay được hai phần ba vòng. **Thớt:** không có súng; dao bay ra
  từ trước hai đèn bên cạnh tài xế mà không xuyên qua thứ gì của xe; con dao trên mũi chém sang cả hai bên mà không chạm thân và bánh. Bốn xe
  có súng trong năm xe này, ngắm mọi hướng và mọi góc cũng không bao giờ chạm vào chính mình. Xe nào cần ống xả thì có hai miệng ở đuôi, mỗi
  bên một cái. **Kính của Tủ Lạnh và Lò Vi Sóng:** mỗi xe một ô kính, phẳng, nhìn tới trước hoặc ra sau; vách ở chỗ đó để trống, và sau kính
  là cabin chứ không phải một vách nữa; không thứ gì của xe thò ra trước mặt kính. Kính trước của Tủ Lạnh ngả ra sau 19° như khung của nó,
  hai trụ đứng sát hai đầu kính và nóc cabin ở ngay trên. Sau kính là tài xế, đúng giữa cabin (lệch dưới 3 cm ở mọi độ cao), đầu rộng gần nửa
  ô kính: kính bảo hộ cách ô kính một gang tay, mặt lùi sau nó, hai bên mũ nhìn suốt tới vách sau, vành vô lăng ở trước ngực, hai tay ở hai
  bên vành. Qua kính sau của Lò Vi Sóng, thứ đầu tiên gặp là mũ tài xế, và hai bên mũ thì nhìn suốt qua cabin. Tám xe kia không có kính.
  **Riêng Tủ Lạnh bản v2.3:** tấm đế và hai tay đỡ quay đủ vòng mà luôn cách thùng tủ hơn 1.2 cm; nòng chúi hết cỡ (8° ở phía trước và hai
  bên) vẫn cách đế của nó hơn 1.2 cm; đạn rời xe ở giữa miệng nòng, hơi lạnh ở giữa miệng hai động cơ; bên trái là ảnh gương của bên phải, cả
  động cơ lẫn bình đá; ba chỗ Tripo vẽ tối (vách trái, đốm phía trên, vết tròn trên nóc) chỉ còn một màu.
- **M6. Đọc file.** Từ chối file Tripo chưa nướng và file không phải GLB. Trục x là bên phải: núm cần gạt nước của Bồn Cầu ở bên
  phải két nước như thiết kế.
- **M7. Viền.** Gấp đôi số đỉnh và tam giác, bản ngoài màu đen, cách bản trong đúng 3.5 cm, hướng ra ngoài ở hơn 90% số đỉnh của
  mỗi bộ phận (ở mép cắt hở, vài đỉnh bị kéo vào trong), lộn mặt. Khối lập phương có cạnh sắc thì mỗi góc đi theo đường chéo, không rách.
- **M9. Cử động** (Babylon chạy không màn hình). Mỗi bộ phận có hình là một mesh, bánh gắn vào gốc xe, phần còn lại gắn vào thân. Đầu nòng
  trên hình trùng với chỗ game tính ở 8 hướng ngắm. Bắn thì súng giật lùi dọc nòng; cần cẩu thì hất lên mà không rời trục. Có món đồ khổng
  lồ thì tháp và súng ẩn. Nắp sập xuống phía trước, tài xế thụp xuống rồi ẩn. Bốn bánh lăn tới, chỉ bánh trước bẻ lái, đúng 25°. Trúng đòn
  thì trắng, trừ bánh. Súng có `floor` thì hình vẽ và đầu nòng theo cùng một giới hạn; súng khác thì theo đúng góc ngắm. Tháp có `reach` thì
  dừng ở đầu gần hơn, và quét sang đầu kia chứ không nhảy. Lavabo chỉ bắn từ khẩu quay tới được chỗ ngắm, và ném trap từ khẩu trên mũi. Xe
  có nhiều súng thì chỉ khẩu vừa bắn mới giật. Đổi xe thì không sót mesh nào. Chiều cao nóc không tính súng. Bộ phận bị xoay hoặc phóng to
  trong file thì game cũng xoay và phóng đúng như vậy. Lồng giặt quay khi một skill của xe đang chạy, rồi dừng. Dao giật về, chém ngang rồi về
  chỗ, trái phải luân phiên. Máy Xay lao húc thì xoay đúng 2.4 vòng mỗi giây, súng vẫn chĩa đúng chỗ ngắm, và dừng lại nhìn thẳng tới trước.
  Máy Giặt và Thớt lao húc thì ẩn thân xe. Đang dồn thì xe rung mạnh dần, xả ra là hết. Súng không quay tới được thì bắn từ nóc. Bị hất
  tung thì cỡ xe nào cũng lộn đúng một vòng ngửa ra sau quanh giữa thân, không chạm đất, và đáp bằng bánh. Thứ dính trên thân xe theo đúng
  mọi cử động.
- **M12. Sửa lỗi của Tripo.** Cắt đúng theo mặt hộp, không mất và không nhân đôi mặt lưới hay texture, kể cả khi mặt hộp đi qua đỉnh, trùng
  với tam giác, hoặc mảnh đã bị dời. `snap` đặt đúng những đỉnh gần mặt hộp lên mặt đó, kể cả khi mảnh đã bị dời. Dời, tô, bỏ đúng mảnh được
  chọn, không đụng mảnh khác. Bản sao to đúng `size`, kể cả khi mỗi trục một số, xoay đúng `turn` quanh tâm của nó, và ánh sáng trên nó vẫn
  đúng. Ảnh gương nằm đúng chỗ và không lộn mặt, mảnh gốc giữ nguyên. Súng đang xòe sang bên được đưa về nhìn thẳng, cùng mọi thứ gắn vào nó.
  `fix` không trúng gì thì công cụ nướng báo lỗi. Cắt theo `outline` có cạnh xiên: chỉ lấy phần vừa trong hộp vừa trong hình, không mất và
  không nhân đôi mặt lưới hay texture, kể cả khi mảnh đã bị dời; hình đi qua đúng các góc của một tấm thì không tam giác nào bị cắt. Hình
  lõm, hình có hai góc trùng nhau hoặc chưa đủ ba góc thì bị từ chối. `part` giao mảnh cho đúng bộ phận đó dù hộp của bộ phận khác chứa tâm
  của nó, mảnh giữ tên ấy khi bị dời hay chép, và tên không có trong rig thì báo lỗi. `thin` chỉ dùng lại đỉnh có sẵn, giữ diện tích, và
  không đụng mảnh khác.
- **M13. Ở xa.** Mỗi mesh, trừ bánh và kính, có một danh sách tam giác ngắn hơn trên cùng những đỉnh đó. Cả xe còn 30–59%. Hình dạng giữ
  nguyên: một nửa số điểm lệch dưới 2.5 cm, không điểm nào quá 6 cm (thân Tủ Lạnh: 8 cm, vì một góc dưới sàn cabin), kích thước lệch dưới 5
  cm. Xe cách camera 14 m thì đổi sang, vào gần hơn 12.5 m thì đổi lại. Không gì khác của xe thay đổi. Riêng khẩu pháo của Tủ Lạnh bản v2.3:
  xét mọi đỉnh chứ không lấy mẫu, không đỉnh nào quá 8 cm, để không mảnh mỏng nào trong phễu có mặt lúc gần mà biến mất lúc xa.
- **M14. Kính.** Ô kính là đúng mảnh đã cắt ra, màu xanh nhạt, phủ ít ở mép dưới và nhiều hơn ở mép trên, chưa tới 40%. Vệt sáng màu trắng,
  nằm trong ô kính và trên mặt kính, chiếm 5–30% ô kính, ở nửa bên phải khi nhìn từ ngoài vào, nghiêng về bên phải, đậm dần lên trên. Điều đó
  đúng với kính trước, kính sau, kính bên hông, kính ngả ra sau, kính nằm ngang và kính tròn. Trong game (Babylon chạy không màn hình): ô
  kính là một mesh bằng chất liệu kính dùng chung, trong suốt, vẽ cả hai mặt, không ghi độ sâu, không có lớp viền đen; xe trúng đòn hay ở
  xa thì kính không đổi; xe đi thì mang kính của nó theo, khuôn giữ lại bản gốc.
- **M16. Mượn bộ phận.** Xe có `guest` trong rig và file trong `guests/` phải đi đôi, thiếu một bên thì công cụ nướng báo lỗi. Tài xế của Tủ
  Lạnh có đầu trùng từng đỉnh với tài xế của Bồn Cầu (lệch dưới 1 cm), nhỏ bằng 60–75%, không quá số tam giác đã ghi, và không điểm ảnh nào
  của texture bị dùng chung với phần khác của xe. Đầu tài xế của Lò Vi Sóng cũng vậy, nhỏ bằng 70–80%. Nhìn từ trước, đầu đó tròn: hướng nó
  vươn ra xa nhất không quá 1.25 lần hướng gần nhất (đầu cũ: 1.67 lần). Trong đầu mới không còn gì của đầu cũ ngoài phần cổ, và không gì của
  nóc cabin chạm vào mũ.

### Playwright (game thật trong trình duyệt)

- **M2.** 10 xe đánh nhau, cả mười là mô hình, không quá 150 draw call và 300 nghìn tam giác. Mỗi bộ phận tốn đúng một draw call: Lavabo
  7, Máy Giặt 6, Bồn Cầu 5, Tủ Lạnh và Lò Vi Sóng 4, Thớt 2, bốn xe kia 3.
- **M8.** Bồn Cầu vẽ từ mô hình: két nước trắng, lốp cao su, dưới gầm là ánh sáng màu người chơi (cam cho mình, xanh cho bot). Lò Nướng Bánh
  của một bot màu xanh cũng vậy: hai lõi đẩy vẫn sáng cam, lưng xe xám, có cột cần cẩu trên nóc. Tám xe kia cũng vẽ từ mô hình, với màu của
  thiết kế trên lưng xe. Xe có file mô hình tải lỗi là khối hộp màu người chơi, cũng có vầng sáng, và vẫn đánh được. Xe mô hình bị bắn, tăng
  tốc rồi đóng nắp: không shader nào được biên dịch sau khi trận bắt đầu. **Kính:** nhìn Lò Vi Sóng từ phía sau, ở giữa ô kính là mũ vàng
  của tài xế, và hai bên mũ thấy chiếc xe màu xanh đứng phía trước. Nhìn Tủ Lạnh từ phía trước: một vệt sáng trên kính ở một bên tài xế,
  bên kia là cabin tối, và ở giữa là mặt tài xế dưới cặp kính xanh. Nhìn nó từ phía sau: dàn ngưng màu xanh bạc hà, hai bình đá sẫm ở hai
  bên. Giữa trận, đổi sang xe có kính, xoay quanh kính của nó, rồi đổi sang
  xe có kính kia và bắn tới khi một xe chớp trắng: không shader nào được biên dịch muộn.
- **S12** (của `skills.md`, đo lại). Bật khiên vẫn thấy xe: độ tương phản trên lưng xe còn hơn 40% so với lúc chưa bật.

### Trên máy thật và với người thật

- **M10. Hiệu năng.** 10 xe đánh nhau, cả mười là mô hình: vẫn trong ngân sách của brief.
- **M11. Giống thiết kế.** Bạn nhìn xe trong game và thấy đúng là xe trong 4 ảnh thiết kế.

### Kết quả (2026-12-28; bản v2.3: 2026-12-29; bản v2.4 và v2.5: 2026-12-30)

| Tiêu chí | Kết quả |
| --- | --- |
| M1–M7, M9, M12–M16, bản v2.5 (2026-12-30) | Đạt trong Vitest (cả bộ 1 757 test; một trong số đó chỉ ghi lại một hốc đã biết trên Mặt Trăng). Năm test mới: ba test của M16 chạy thêm cho Lò Vi Sóng, và hai test riêng cho cái đầu của nó |
| M2, M8, bản v2.5 | 113 trong 114 test trình duyệt đạt trên bản build có mô hình cuối. Test đỏ là E9 (`effects.md`), về hình trên ô súng của HUD: bộ icon mới đang làm dở lúc đó chưa có ba vòng mà test chờ. Mô hình xe không liên quan. Test M8 về kính sau của Lò Vi Sóng giờ soi mũ vàng ở hai bên và sọc xám ở giữa |
| Test có bắt được lỗi không, bản v2.5 | Cố tình làm hỏng 9 chỗ, từng chỗ một: đầu quá to, quá nhỏ, lệch sang bên, quá cao, quá thấp; giữ đầu cũ, giữ kính cũ; không tỉa ống; mượn cả thân. Cả 9 đều bị bắt |
| M11, bản v2.5 | **Chờ bạn xem.** Khác thiết kế: chỏm mũ lộ ra trên cặp kính ít hơn, và gọng kính xanh sẫm như tài xế Bồn Cầu |
| M1–M7, M9, M12–M16, bản v2.4 (2026-12-30) | Đạt trong Vitest (cả bộ 1 688 test; một trong số đó chỉ ghi lại một hốc đã biết trên Mặt Trăng). Bốn test mới: `thin`, và ba test của M16. Test về tài xế Tủ Lạnh viết lại cho tài xế mới |
| M2, M8, bản v2.4 | Cả 107 test trình duyệt đạt trên bản build có mô hình cuối |
| Test có bắt được lỗi không, bản v2.4 | Cố tình làm hỏng 12 chỗ, từng chỗ một: tài xế quá to, quá nhỏ, lệch sang bên, quá thấp, lộn ngược, xuyên qua kính; giữ tài xế cũ hay vô lăng cũ; texture đè lên nhau; `thin` không làm gì hay làm quá tay; thiếu file mà không báo. Cả 12 đều bị bắt |
| M11, bản v2.4 | **Chờ bạn xem.** Đã so với tài xế của Bồn Cầu và với ảnh thiết kế, từ phía trước, chéo hai bên, bên hông và từ trên xuống, lúc gần và lúc xa. Khác thiết kế: chỏm mũ có mảng xanh nhạt và dây kính màu sẫm như tài xế Bồn Cầu, thiết kế vẽ mũ trắng có hai tai nghe viền xanh |
| M1–M7, M9, M12–M14, bản v2.3 (2026-12-29) | Đạt trong Vitest, chạy trong bản sao riêng của dự án trước khi gộp (cả bộ 1 594 test; một trong số đó chỉ ghi lại một hốc đã biết trên Mặt Trăng). Có bảy test mới cho Tủ Lạnh, và hai test về kính của nó được viết lại cho khung kính trống và tài xế 3D |
| M2, M8, bản v2.3 | 17 test của `models.spec.ts` và test skill của Tủ Lạnh đạt trên bản build có mô hình cuối. 65 test trình duyệt khác không cần server (hiệu ứng, đánh nhau, menu, lái, sân, vật phẩm) đạt trên một bản build chỉ khác bản cuối ở chỗ đầu nòng cao hơn 1.3 cm. Test chơi mạng chưa chạy lại trong bản sao này |
| Test có bắt được lỗi không, bản v2.3 | Cố tình làm hỏng 16 chỗ của rig mới, từng chỗ một: bỏ `floor`, hạ tháp pháo, để ống dưới nòng thõng như Tripo nặn, không soi gương bên trái, soi thiếu bình đá, kính dựng đứng, kính lệch ra trước, tài xế để nguyên chỗ, vô lăng để nguyên chỗ, giữ chiếc lá, nòng để chếch, đầu nòng sai chỗ, miệng ống xả sai chỗ, giữ ống xuống nóc, không tô lại ba mảng tối, giữ nan hoa. Lần đầu sót 1: chiếc lá, vì M13 chỉ xét một đỉnh trong 23; đã thêm test xét mọi đỉnh của khẩu pháo. Một chỗ khác lần đầu làm hỏng sai cách (ống biến mất thay vì thõng xuống) và đã làm lại. Giờ bắt cả 16. Giữ nan hoa chỉ bị bắt vì vượt ngân sách tam giác, không phải vì hình |
| M10, bản v2.3 | **Chưa đo lại.** Tính từ file: Tủ Lạnh vẽ ít hơn trước 53 tam giác lúc gần và 293 lúc xa, số draw call không đổi (4), file nhẹ hơn 44 kB |
| M11, bản v2.3 | **Chờ bạn xem.** Mình đã so bốn mặt của mô hình với ảnh mới, và nhìn nó trong game từ camera lái, từ phía trước qua kính và lúc dùng từng skill. Khác thiết kế: bảng "Của Tủ Lạnh bản mới" ở đầu tài liệu. Rõ nhất: khẩu pháo cao hơn 17 cm trên một cột tròn và nằm ngang lúc nghỉ; mặt sau có hai bình đá thay cho hai miệng động cơ; dàn ngưng là lưới mịn chứ không phải ống chữ chi; ảnh bên hông vẽ kính trước chìa ra tới nắp ca-pô, còn trên mô hình nó nằm trong khung |
| M1–M7, M9, M12–M14 | Đạt trong Vitest (cả bộ 1 361 test; một trong số đó chỉ ghi lại một hốc đã biết trên Mặt Trăng) |
| M2, M8, S12 | Đạt trong Playwright (cả bộ 83 test) |
| Test có bắt được lỗi không | Cố tình làm hỏng 80 chỗ, từng chỗ một, trong bản sao của dự án (63 ở tầng luật và file, 17 ở tầng hình ảnh). Lần đầu test bỏ sót 2 chỗ: bộ phận bị xoay trong file, và xe mất bánh. Đã thêm kiểm cho cả hai và chạy lại hai chỗ đó: giờ cả 80 chỗ đều bị bắt. Với v1.1, thêm 20 chỗ ở phần `fix` và rig mới: lần đầu sót 3, đã thêm kiểm và giờ bắt cả 20. Với v1.2, thêm 38 chỗ ở `copy`, giới hạn chúi của súng và rig mới: lần đầu sót 1 (cần gạt nước mất núm), đã siết test và giờ bắt cả 38. Với v1.4, thêm 37 chỗ (32 ở rig của Lò Nướng Bánh, `snap` và `kick`, 5 ở hình ảnh): lần đầu sót 5, đã siết test và giờ bắt cả 37. M8 vẫn báo đỏ khi xe mất bánh hoặc mất texture. Với v1.5, v2.0 và v2.1: nằm trong số chỗ của `skills.md` mục 9. Với v2.2, thêm 41 chỗ ở ô kính, cách cắt theo `outline`, `part`, rig của Tủ Lạnh và Lò Vi Sóng, và cỡ của hai xe to lên: lần đầu sót 1 (ô kính có các góc chạy ngược chiều thì quay mặt trong ra ngoài, vệt sáng sang nhầm bên), đã thêm test và giờ bắt cả 41. Thêm 8 chỗ ở tầng trình duyệt (kính không được vẽ, ô kính hay vách trong còn nguyên, mất vệt sáng, mất gioăng, mỗi xe tự làm kính bằng một shader khác): lần đầu test về shader của kính không bắt được chỗ nào, vì trong test xe có kính đã có mặt từ đầu trận; đã viết lại cho xe đổi giữa trận, và giờ bắt 7. Chỗ thứ tám, bỏ lượt vẽ thử kính trước trận, không đổi gì mà test đo được: Babylon dựng sẵn shader của kính cùng mọi mesh khác trong scene. Lượt vẽ thử vẫn được giữ, để card đồ họa đã dùng shader đó một lần trước khi trận cần tới |
| M10, v2.2 | **Chưa đo lại.** Tính từ file: thêm 1 draw call cho mỗi Tủ Lạnh và Lò Vi Sóng, và nhiều nhất 1.3 nghìn tam giác khi cả ba xe đã đổi cùng ở trong hình (mục 4.4). Test M2 trên trình duyệt, mười xe đánh nhau, vẫn dưới 150 draw call và 300 nghìn tam giác |
| M10, v2.0 | Máy dev (RTX 4060 Ti, i7-13700F, 1080p), Mặt Trăng, **đủ mười loại xe** và đang đánh nhau, 40 giây mỗi lượt: mọi khung hình dưới 17 ms, GPU trung vị 2.8 ms, CPU 2.1 ms. Giả lập CPU chậm 4 lần: vẫn mọi khung hình, CPU 6.8 ms. Tam giác và draw call: bảng ở mục 4.4. Đo lại với bộ skill mới: `effects.md` mục 4.3. **Chưa kiểm** trên card tích hợp |
| M10, v1.5 | Máy dev (RTX 4060 Ti, 1080p), Mặt Trăng, **cả mười xe là mô hình** và đang đánh nhau, 40 giây mỗi lượt: 99.96% khung hình dưới 17 ms, GPU trung vị 3.1 ms, CPU 1.7 ms. Giả lập CPU chậm 4 lần: 99.83%, CPU 7.0 ms |
| M10, các bản trước | Máy dev (RTX 4060 Ti, 1080p), 20 giây mỗi lượt, đo xen kẽ có và không có mô hình: gần như mọi khung hình dưới 17 ms ở cả hai. Có mô hình thì GPU mỗi khung hình trung vị 1.6–1.8 ms (không có: 1.3–1.4 ms), CPU 1.1–1.2 ms (không có: 0.9–1.1 ms). Không shader nào biên dịch muộn trong 1 500 nhịp đổi qua cả 10 xe. Mô hình v1.1 so với v1.0, đo xen kẽ 3 lượt, mỗi lượt 11 giây: GPU trung vị 1.6–1.7 ms (v1.0: 1.5–1.6 ms), CPU 1.2–1.8 ms (v1.0: 1.3–1.6 ms), ít nhất 99.8% khung hình dưới 17 ms. Mô hình v1.2 so với v1.1, đo xen kẽ 2 lượt, mỗi lượt 10 giây: GPU trung vị 1.8 ms (v1.1: 1.8 và 2.8 ms), CPU 2.0 ms ở cả hai, ít nhất 99.8% khung hình dưới 17 ms. Với v1.4 trên Mặt Trăng, 15 giây mỗi lượt, 10 xe đánh nhau: xe mình là Lò Nướng Bánh thì GPU trung vị 2.3 ms, CPU 2.2 ms; là Bồn Cầu thì 2.1 ms và 2.3 ms; ít nhất 99.8% khung hình dưới 17 ms. **Chưa kiểm** trên card tích hợp |
| M11, v2.2 | **Chờ bạn xem.** Mình đã so trong game thật, cùng một góc nhìn trước và sau: kính trước của Tủ Lạnh và kính sau của Lò Vi Sóng nhìn xuyên được, thấy tài xế bên trong; Máy Xay ngang cỡ Thớt, Lò Vi Sóng to hơn trước nhưng vẫn ngắn hơn Thớt. Khác thiết kế: mũ của tài xế Tủ Lạnh sẫm màu (thiết kế: trắng, sọc xanh); kính sau của Lò Vi Sóng nằm sâu hơn lưng tài xế nửa mét, vì thùng sau cabin là một khối rỗng |
| M11, năm xe cuối | **Chờ bạn xem.** Mình đã so bốn mặt của từng xe với ảnh thiết kế: khớp, trừ những chỗ ghi ở bảng đầu tài liệu và vài chỗ nhỏ này. Thớt: dao và mũi xe lệch trái 2 cm, tấm thớt ngả ra sau nhiều hơn, một mảng tối trơn trên cản trước. Nồi Cơm Điện: vài gai đen nhỏ ở viền trên chắn bùn trước. Máy Xay: một mảng phẳng trong cối phía trên mũ, vân lốp hơi mờ. Lò Vi Sóng: kính sau từng là ô tối có vẽ sẵn mũ bảo hiểm, bản v2.2 đã thay bằng kính thật |
| M11, năm xe trước | **Chờ bạn xem.** Mình đã so bốn mặt của Lavabo, Chảo, Tủ Lạnh với ảnh thiết kế: khớp, trừ những chỗ ghi ở bảng đầu tài liệu. Lò Nướng Bánh khớp bốn ảnh thiết kế mới, trừ cột cần cẩu dài hơn 19 cm. Với Bồn Cầu, mình đã so 4 mặt của mô hình v1.2 với 4 ảnh thiết kế mới và thấy khớp; v1.3 khác thiết kế ở chỗ không còn ống mềm; các chi tiết phát sáng xanh trong ảnh thì trên mô hình chỉ là màu vẽ, chưa tự sáng |

Chưa kiểm: trình duyệt khác ngoài Chromium, card tích hợp, và mắt của người khác ngoài mình.

## 10. Để sau

- **Pháo của Tủ Lạnh chỉ chúi 8°** (bản cũ cũng vậy): dưới nòng là cái đĩa trên đế của chính nó. Muốn chúi sâu hơn thì hạ cái đĩa đó xuống
  ngang tấm đế, hoặc bỏ ống vòng dưới nòng.
- **Mặt trong của mâm bánh Tủ Lạnh bị nhòe:** chỉ thấy khi nhìn xuyên gầm xe. Sửa bằng ảnh gương thì mỗi bánh thêm khoảng 70 tam giác.
- **Toon ramp, rim light, chi tiết tự phát sáng** (lõi lục giác, đèn): mốc 5. Cần thêm một texture đánh dấu chỗ phát sáng.
- **Giảm dung lượng tải:** nén lưới và dùng texture WebP hoặc KTX2 có thể đưa mỗi xe từ 0.7 MB xuống khoảng 0.2–0.3 MB (ước
  tính, chưa thử). Giờ đã đủ 10 xe: nên làm trước khi đưa game cho người lạ chơi qua mạng.
- **Xe hỏng dần:** khói đã có. Mô hình móp méo hay rơi mảnh thì chưa. Các mảnh rời của Smart Mesh hợp để làm mảnh văng khi nổ.
- **Bánh chớp trắng:** cần bỏ vẽ chung một lượt, tốn thêm 4 draw call mỗi xe. Chỉ làm nếu chơi thử thấy thiếu.
- **Bảng chỉnh trong game** cho viền, tự sáng, vầng sáng: khi làm toon shader.

## 11. Thêm một xe: các bước

1. Xem bốn ảnh: có lửa, tia, khói hay khiên thì xóa ở bản sao. Ảnh nào cho thấy tài xế qua một ô kính thì nhớ lấy: Tripo sẽ in tài xế lên
   một tấm đặc ở chỗ đó (bước 3). Gen và xuất theo mục 3.1 (hỏi trước về credit), lưu
   `assets/models/source/<id>.glb`.
2. `node tools/bake-car.mjs <id> --pieces`, viết `tools/rigs/<id>.json` theo mục 3.2. Viết trước bánh có texture nét nhất (Bồn Cầu: sau
   trái), ba bánh còn lại `like` nó. Nửa lốp nào nhòe thì thay bằng ảnh gương của nửa nét. Đánh dấu miệng ống xả (`vent.l`, `vent.r`): xe
   nào cũng có skill tăng tốc. Súng ở bên hông thì cần `reach`. Xe không có súng thì đặt `muzzle.0` thẳng lên thân. Dao và lồng quay thì đặt
   tên `blade` và `drum`. Súng chếch lên trong thiết kế thì đưa về nằm ngang bằng `level`.
3. `npm run bake <id>`. Đọc bản in: kích thước có trong giới hạn không, mỗi bộ phận có đúng số mảnh không. So mô hình với 4 ảnh
   thiết kế, nhất là chỗ không ảnh nào thấy (sau nắp, dưới súng): thừa mảnh, thiếu mảnh, sai chỗ, nhòe hay đen thì viết thêm `fix`.
   Ô kính bị in hình: cắt nó ra bằng `cut` với `outline`, giao cho bộ phận `glass` bằng `part`, để lại một dải sẫm quanh nó. Rồi nhìn qua
   kính: có vách thứ hai nào chắn không, có thứ gì thò ra trước mặt kính không, tài xế bên trong có đủ mắt mũi không (Tủ Lạnh bản trước và Lò
   Vi Sóng thiếu cả ba). Tài xế nặn hỏng thì mượn của xe khác bằng `guest` (mục 3.2). Khung kính để trống (Tủ Lạnh bản v2.3): dựng một tấm
   kính cho nó, xem dòng `fix` của xe đó. Mỗi lần cắt tốn tam giác: xem lại ngân sách ở mục 4.5.
   Rồi quay súng đủ một vòng, ở góc chúi thấp nhất, nằm ngang và ngẩng cao nhất: có chạm tài xế, cột hay thân không? Ảnh thiết kế chỉ
   vẽ súng nhìn thẳng tới trước nên không lộ ra lỗi này. Đo cả tấm đế và tay đỡ lúc quay, và khẩu súng với đế của chính nó lúc chúi: ở Tủ
   Lạnh bản v2.3 cả hai đều chạm. Chạm thì nâng súng, hoặc đặt `floor` (mục 4.8). Hàm `clearance` trong
   `tests/unit/clearance.ts` đo được khe hở.
4. `npm run dev`, mở `http://localhost:5173/?car=<id>&bots=0`: xoay chuột quanh xe, lái, bắn, tăng tốc, bật khiên.
5. `npm run test:unit`: M1–M4, M6, M7, M13 tự áp dụng cho mọi mô hình trong thư mục. Thêm test riêng cho xe đó kiểu M5.
6. `npm run build` rồi `npm run test:e2e`.
