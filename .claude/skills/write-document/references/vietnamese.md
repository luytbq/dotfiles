# Văn phong tiếng Việt

Companion to [SKILL.md](../SKILL.md). Áp dụng cho toàn bộ prose, table, và ghi chú trong diagram.

Viết như người, không phải như máy dịch. Mỗi pattern kèm ví dụ sai và đúng.

## 1. Passive thừa

Chủ động khi không có lý do đặc biệt để dùng bị động.

- Sai: "Giá trị sẽ được resolve bởi MSP rồi được ghi vào payment_data."
- Đúng: "MSP resolve giá trị rồi ghi vào payment_data."

## 2. Câu nhồi nhiều ý

Mỗi câu một ý chính. Tách khi câu có hơn 2 mệnh đề.

- Sai: "MSP resolve vpc_AuthIndicator theo thứ tự ưu tiên từ request merchant, sau đó từ merchant config, và nếu không có thì dùng default là Pre-auth."
- Đúng: "MSP resolve vpc_AuthIndicator theo thứ tự: request merchant, merchant config, default Pre-auth."

## 3. Từ thừa

Dùng từ ngắn nhất đủ nghĩa.

| Sai | Đúng |
|---|---|
| tiến hành thực hiện | thực hiện |
| cần phải | cần |
| trong trường hợp | khi |
| nhằm mục đích | để |
| có thể sử dụng | dùng được |
| thực hiện việc kiểm tra | kiểm tra |

## 4. Văn phong dẫn dắt

Đừng dẫn dắt, đi thẳng vào nội dung.

- Sai: "Điều này có nghĩa là hệ thống sẽ không gửi authIndicator."
- Đúng: "Hệ thống không gửi authIndicator."
- Sai: "Như đã đề cập ở trên, luồng token đi qua TSP."
- Đúng: "Luồng token đi qua TSP."
- Sai: "Tóm lại, có 3 pattern chính."
- Đúng: "Có 3 pattern chính." Hoặc bỏ hẳn câu dẫn nếu đã rõ từ context.

## 5. Danh từ hóa thừa

Dùng động từ trực tiếp thay vì bọc trong "việc" hay "quá trình".

| Sai | Đúng |
|---|---|
| việc thực hiện kiểm tra | kiểm tra |
| quá trình xử lý giao dịch | xử lý giao dịch |
| việc đọc vpc_AuthIndicator | đọc vpc_AuthIndicator |

## 6. Hedge không cần

Nói thẳng fact khi đã biết chắc.

- Sai: "Giá trị này có thể sẽ được gửi đến CyberSource."
- Đúng: "Giá trị này được gửi đến CyberSource."
- Sai: "Dường như luồng Apple đọc từ payment_data."
- Đúng: "Luồng Apple đọc từ payment_data."

## 7. Cấu trúc dịch từ tiếng Anh

Tránh các mẫu câu nghe như dịch máy.

- Sai: "Điều quan trọng cần lưu ý là luồng token không forward payment_data."
- Đúng: "Luồng token không forward payment_data."
- Sai: "Có thể thấy rằng PSP đọc từ raw_data trước."
- Đúng: "PSP đọc từ raw_data trước."

## 8. "Đối với" thừa

"Đối với X, cần Y" thành "X cần Y", hoặc "Với X, Y" khi ngắn hơn.

- Sai: "Đối với trường hợp này, hệ thống cần gửi Final-auth."
- Đúng: "Trường hợp này hệ thống gửi Final-auth."
- Sai: "Đối với MPGS, không cần sửa code."
- Đúng: "MPGS không cần sửa code."

## 9. Từ formal khi không cần

Dùng từ đơn giản khi context không đòi hỏi formal.

| Sai | Đúng |
|---|---|
| nhằm mục đích | để |
| thực thể | tên cụ thể (invoice, payment) |
| sử dụng (khi "dùng" đủ) | dùng |
| hiện tại đang | đang |

## 10. Lặp connective

Một từ nối là đủ.

- Sai: "Tuy nhiên, mặc dù vậy, nhưng luồng token vẫn cần thêm bước này."
- Đúng: "Nhưng luồng token vẫn cần thêm bước này."
- Sai: "Vì vậy, do đó, hệ thống cần deploy theo thứ tự."
- Đúng: "Vì vậy hệ thống cần deploy theo thứ tự."

## 11. Ẩn dụ dịch từ tiếng Anh

Danh từ trừu tượng trong tiếng Việt không nhận tính từ vật lý. Giá trị không mỏng, lập luận không dày, rủi ro không nặng theo nghĩa đen. Ẩn dụ tiếng Anh (thin value, jump through the hoop, name of the game) phải dịch ý, không dịch hình ảnh.

| Sai | Đúng |
|---|---|
| giá trị thật cho Đơn vị mỏng | gần như không mang lại lợi ích gì thêm cho Đơn vị |
| hai hình hài được chấp nhận | các hình thức được chấp nhận |
| làm đúng khuôn Shopify đã chỉ | làm đúng hình thức Shopify đã nêu |
| khả năng qua cửa 5.3.2 | khả năng vượt qua được lý do đã chặn lần nộp trước |
| app cài vào không cầm quyền nào cả | app cài vào chưa được cấp quyền nào |
| thứ app làm ngay khi cài | việc app làm ngay sau khi cài |
| giao dịch nằm lại không có số đơn hàng | giao dịch không có số đơn hàng |
| biến phần này từ bảng kể tội thành chỗ sửa dữ liệu | biến phần này từ một bảng liệt kê sự cố thành nơi khắc phục được sự cố đó |

## 12. Đếm hộ người đọc

Không nêu số lượng trong tiêu đề, câu dẫn hay nhãn ảnh. Dùng "các" hoặc "những", rồi tách các ý con thành gạch đầu dòng riêng để người đọc tự nắm được số lượng.

| Sai | Đúng |
|---|---|
| Ba trạng thái của thẻ | Các trạng thái của thẻ |
| Ba lý do nên hỏi trước | Lý do nên hỏi trước |
| Hai việc cần nghiệp vụ quyết | Những việc cần nghiệp vụ quyết |
| Bốn dạng badge | Các dạng badge |

Không nhồi các ý con vào một câu theo kiểu "Một là, Hai là, Ba là". Mỗi ý một gạch đầu dòng.

Luật chỉ nhắm vào chỗ số lượng đi trước các ý, tức tiêu đề, câu dẫn, nhãn ảnh. Nhắc lại số lượng trong prose sau khi các ý đã hiện ra thì không sao: "Hai phương án nhắm vào những mục tiêu khác nhau" là câu bình thường, vì lúc đó người đọc đã tự đếm được.

Ngoại lệ: nội dung soạn để gửi cho người khác trả lời, ở đó "Thứ nhất, Thứ hai, Thứ ba" giúp người nhận bám vào từng ý mà trả lời.
