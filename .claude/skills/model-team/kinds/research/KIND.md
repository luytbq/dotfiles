# Loại công việc: nghiên cứu

Trạng thái: chưa chạy thật. Lần đầu dùng thì chạy thử với một câu hỏi nhỏ, sửa template theo kết
quả, rồi cập nhật dòng này.

Dùng khi: cần trả lời một câu hỏi mà câu trả lời nằm ở code, tài liệu, hệ thống đang chạy hoặc
trên web, và muốn nhiều nguồn độc lập đối chiếu nhau thay vì tin một model. Ví dụ: hành vi thật
của một API bên ngoài, nguyên nhân một lỗi, hiện trạng một luồng qua nhiều service.

Đầu ra: các mệnh đề, mỗi mệnh đề có độ tin cậy CAO / VỪA / THẤP và bằng chứng (file:dòng, lệnh đã
chạy và kết quả, URL). Mệnh đề không có bằng chứng không được nhãn CAO.

Quyền mặc định: read. Chọn full khi câu trả lời phải lấy từ hệ thống đang chạy (gọi API, đọc
log, chạy lệnh trên dev); đề bài nêu rõ được gọi server nào, cấm gì.

## Đầu vào cần gom

1. Câu hỏi nghiên cứu, viết thành 1-5 câu hỏi con trả lời được.
2. Nơi tìm: repo, tài liệu, môi trường được phép đụng tới.
3. Điều đã biết chắc (để không nghiên cứu lại) và điều đã biết là sai.

Chụp nguồn: chỉ khi có tài liệu đầu vào cố định cần đối chiếu; thường không cần.

## Chia việc

- Câu hỏi hẹp: một việc, cả đội cùng trả lời, vòng 2 đối chiếu bằng chứng của nhau.
- Câu hỏi rộng: mỗi việc một câu hỏi con hoặc một loại nguồn (code; tài liệu và web; hệ thống
  đang chạy). Câu hỏi con phụ thuộc nhau thì chạy nối tiếp, việc sau đọc tổng hợp của việc trước.
