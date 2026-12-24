# Loại công việc: review

Trạng thái: đã chạy thật (thiết kế token Shopify, 9 thành viên, 3 việc, 2 vòng và tổng hợp).

Dùng khi: phản biện một đối tượng đã viết ra (thiết kế, giải pháp, tài liệu, đề xuất, thay đổi
code) để tìm chỗ sai, chỗ thiếu, chỗ mâu thuẫn. Đầu ra là finding có mức độ và kịch bản.

Quyền mặc định: read. Chọn full khi muốn thành viên chạy thử để chứng minh một kịch bản (gọi API
dev, chạy test); khi đó đề bài phải nói rõ server nào được gọi.

## Đầu vào cần gom

1. Đối tượng review và câu hỏi user muốn trả lời.
2. Nguồn quyết định, và người đọc đích của từng nguồn. Khác người đọc thì khác mức chi tiết, đó
   không phải lỗi; đây là chỗ reviewer hay hiểu sai nhất.
3. File không phải nguồn (lỗi thời, todo đã biết, sự thật đã xác minh), repo code để xác minh.

Chụp nguồn: có. Dùng init.sh --src để chụp và ghi md5, vì tác giả có thể đang sửa file gốc ở
session khác. File khó đọc (drawio, docx, xlsx) thì trích thêm bản text kèm id ô hoặc số dòng.

## Chia việc

Chia theo góc nhìn, không chia theo file. 2-4 việc là vừa; nhiều hơn thì vòng 2 và bản tổng hợp
loãng. Có từ hai nguồn trở lên thì gần như luôn có việc "Nhất quán giữa các nguồn": prompt ghi
rõ khác mức chi tiết không phải mâu thuẫn, mỗi finding trích nguyên văn hai chỗ lệch.

| Đối tượng | Việc gợi ý |
|---|---|
| Thiết kế hệ thống phân tán, lưu trạng thái | Đồng thời và sự cố (dựng kịch bản xen kẽ instance X, Y, thời điểm t0, t1); Tích hợp, bảo mật, vận hành; Nhất quán nguồn |
| Thiết kế interface, plugin, API cho bên thứ ba | Hợp đồng interface (đủ để code theo không phải hỏi lại, tiến hoá phiên bản); Bảo mật và mô hình đe doạ; Khớp với code hiện có và khả thi |
| Tài liệu cho người đọc cụ thể | Đúng sự thật (xác minh từng mệnh đề với nguồn); Đủ cho người đọc ra quyết định; Nhất quán nội bộ |
| Thay đổi code | Đúng và hồi quy; Ảnh hưởng tới luồng và bên đọc dữ liệu khác; Vận hành, deploy, rollback |

Mỗi prompt việc (chép từ JOB.md) nêu: phạm vi dưới dạng câu hỏi cụ thể, file trọng tâm, cách thử
phá, yêu cầu ghi cả điểm đã thử mà đối tượng chịu được, và phạm vi KHÔNG xét vì đã giao việc khác.
