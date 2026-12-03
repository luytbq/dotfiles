---
name: review-document
description: Rà toàn văn một tài liệu kỹ thuật tiếng Việt (design doc, dev-analysis, spec, đề xuất, báo cáo, bảng cho PO duyệt) - đọc tuyến tính từ đầu tới cuối, xác minh từng mệnh đề với nguồn thật (code, DB, log, tài liệu đối tác), soi văn phong, chỗ mập mờ và độ nhất quán giữa các mục, rồi trả một bảng đề xuất đánh số để user duyệt trước khi sửa. Dùng khi user nói rà toàn văn, rà soát tài liệu, review tài liệu, soát lại doc, đọc lại toàn bộ doc, kiểm tra văn phong tài liệu, hoặc trước khi gửi tài liệu cho reviewer, PO, đối tác.
---

# Rà toàn văn tài liệu

Mục tiêu: người duyệt tài liệu không phải tự đọc lại và sửa tay. Rà xong thì mọi câu trong tài liệu đúng với nguồn, đọc một lần là hiểu, và các mục không nói ngược nhau.

Checklist từng đoạn: [references/checklist.md](references/checklist.md). Văn phong tiếng Việt: anti-pattern ở ~/.claude/skills/write-document/references/vietnamese.md.

## Thủ tục

1. Xác định người đọc và mục đích của tài liệu: ai duyệt, họ cần gì để quyết. Tài liệu có skill riêng (ví dụ dev-analysis) thì nạp skill đó trước, luật của nó thắng luật chung ở đây.
2. Đọc lại tài liệu từ file ngay lúc rà, không dựa vào trí nhớ: user có thể đã sửa giữa các lượt. Đọc cả file đi kèm chứa fact (notes, spec, bảng dữ liệu) để biết nguồn của từng mệnh đề.
3. Đọc tuyến tính từ đầu tới cuối, từng mục, từng đoạn, theo đúng thứ tự người đọc gặp. Không nhảy tới mục mình nhớ là vừa sửa. Grep chỉ để thu hẹp vùng cần đọc, không thay cho việc đọc.
4. Mỗi đoạn soi theo checklist. Mệnh đề nào chưa chắc thì xác minh ngay bằng nguồn thật: đọc code, chạy SELECT trên DB dev, xem log, đọc tài liệu đối tác. Không giữ một câu vì nó nghe hợp lý.
5. Đối chiếu chéo: lập danh sách các luật, con số, tên gọi then chốt; tìm mọi chỗ nhắc tới từng thứ; mọi chỗ phải nói cùng một điều.
6. Chỗ còn phân vân giữa hai hướng hợp lý (giữ trong tài liệu hay chuyển sang file khác, hai cách diễn đạt ngang nhau) thì dùng skill ask-jev-skill làm trọng tài. Kết quả act thì theo; uncertain thì đưa thành việc cần user quyết, kèm khuyến nghị.
7. Trả kết quả theo mục Đầu ra rồi dừng. Không sửa trước khi user duyệt.
8. User duyệt thì sửa đúng các dòng đã duyệt, không viết lại phần không nằm trong bảng. Cùng một lỗi có ở file khác (bản gửi PO, file sinh ra từ nguồn md) thì sửa cả ở đó và sinh lại file. Ghi mốc nếu task có lịch sử hoạt động.

## Đầu ra

- Kết quả xác minh: các điểm đã kiểm tra lại, mỗi điểm một dòng, nêu đúng hay sai và nguồn.
- Bảng đề xuất: STT | Đoạn (mục + vài chữ đầu) | Đề xuất (câu viết lại cụ thể, không chỉ "sửa cho rõ") | Lý do (luật nào trong checklist, hoặc sai so với nguồn nào).
- Việc cần user quyết: đánh số tiếp theo STT của bảng, mỗi việc kèm khuyến nghị và call_id của Jev nếu có.
- Danh sách các mục đã đọc mà không có đề xuất. Bắt buộc: đây là bằng chứng đã đọc hết.
- Kết quả đối chiếu chéo: các luật đã soát, chỗ khác nhau có chủ đích thì nói rõ là có chủ đích.

STT đánh liên tục qua mọi bảng và mọi việc cần quyết trong lượt, để user trả lời bằng số.

## Ràng buộc

- Không tự xoá, rút gọn hay chuyển nội dung đã có: chỉ đề xuất.
- Nhấn mạnh, bold, cách trình bày do user tự thêm thì giữ, không đề xuất bỏ trừ khi user hỏi.
- Đề xuất user đã bác ở lượt trước thì không đề xuất lại.
- Không đề xuất thêm nội dung chỉ để "đầy đủ hơn" khi người đọc không cần nó để quyết.
