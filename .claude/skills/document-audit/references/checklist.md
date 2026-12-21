# Checklist rà từng đoạn

Soi theo thứ tự này. Mỗi dòng của bảng đề xuất gắn với một mục dưới đây.

## 1. Người đọc có cần đoạn này không

- Người duyệt cần đoạn này để quyết, hoặc có thể bác nó bằng lập luận nghiệp vụ: giữ.
- Chi tiết implementation, hạ tầng mạng, bằng chứng điều tra: đề xuất chuyển sang file đi kèm (spec, notes) nếu tài liệu có.
- Một ý đã nói ở chỗ khác trong tài liệu: đề xuất giữ một chỗ, chỗ cao nhất hoặc chỗ người đọc cần nó nhất.

## 2. Đúng với nguồn

- Con số (số lần, thời hạn, timeout, ngưỡng) đối chiếu với code hoặc config. Lỗi hay gặp: "tối đa N lần gửi lại" trong khi code đếm cả lần đầu.
- Tên cột, đường dẫn API, tên job: đọc code hoặc query DB để chắc, không suy từ tên.
- Câu khẳng định "đã kiểm tra" phải phủ đúng phạm vi đã kiểm tra. Phần lấy từ tài liệu đối tác thì ghi nguồn là tài liệu.
- Trạng thái quy trình (đã duyệt, đã gửi, đang chờ) phải đúng thời điểm hiện tại. "Bảng PO duyệt" khi bảng còn chờ duyệt là sai.
- Ca biên dễ gây hiểu nhầm cho người tra cứu (cột lưu giá trị thay thế khi đối tác không trả dữ liệu) thì nêu.
- Một hệ quả người đọc cần để đánh giá rủi ro mà đoạn chưa nêu thì đề xuất thêm.

## 3. Không mập mờ

- Câu đọc được hai cách thì viết lại cho chỉ còn một cách. Ví dụ "Mã lỗi trả merchant khi VPBank đã có kết quả theo bảng map" (theo bảng gắn với "kết quả" hay với "mã lỗi").
- Cụm chỉ trỏ chung chung ("lệnh sau", "API sync", "như các hệ thống khác", "theo chiều ngược lại") thay bằng tên cụ thể.
- Cụm danh từ thiếu động từ ("Vận hành tra cứu") viết thành việc người đọc làm ("Tra cứu khi có sự cố").
- Placeholder còn trong tài liệu thì liệt kê, không bỏ qua.
- Câu giải thích lý do phải đủ chuỗi "có gì, thiếu gì, nên xảy ra gì", kèm một ví dụ cụ thể. Câu nhảy thẳng từ tiền đề tới kết luận thì đề xuất viết lại đủ các bước. Ví dụ "cấu hình merchant 3B không có cột kiểu xác thực, nên chặn bằng cấu hình không đủ" thiếu mắt xích filter giữ mọi route không ghi kiểu xác thực, và thiếu hậu quả: giao dịch 3D của merchant 3B trỏ sang acquirer đó vẫn đi vào.
- Khái niệm nội bộ (merchant 3B, Switch v3, rule group) xuất hiện lần đầu mà người đọc chưa được giới thiệu thì đề xuất giải thích bằng lời thường ngay tại chỗ.

## 4. Văn phong tài liệu kỹ thuật tiếng Việt

Đủ 12 anti-pattern ở ~/.claude/skills/write-document/references/vietnamese.md. Hay gặp nhất:

- Câu kể về chính tài liệu hoặc task ("Task thêm...", "Tài liệu này mô tả...").
- Bị động thừa ("X được thêm vào Y" thay vì "Y thêm X").
- Câu nhồi hơn 2 mệnh đề: tách câu hoặc tách bullet.
- Câu dẫn lủng củng, cụm thời gian mơ hồ ("Tới lúc đó" thay vì "Khi chưa có X").
- Các bảng cùng loại phải cùng cách ghi: cùng tên cột, cùng mức chi tiết trong ô.
- Giữ thuật ngữ tiếng Anh phổ biến (API, request, refund, pending), không Việt hoá gượng.
- Luật trình bày riêng của loại tài liệu (ví dụ dev-analysis cấm bold và inline code ngoài fenced block) áp theo skill của loại đó.

## 5. Nhất quán giữa các mục

- Một luật nghiệp vụ thường xuất hiện ở ba chỗ: tổng quan, mục riêng, bảng phạm vi hoặc bảng behavior. Mọi chỗ phải cùng nghĩa.
- Cùng một tình huống xử lý khác nhau ở hai ngữ cảnh (gọi trực tiếp và job gửi lại) thì kiểm tra code có đúng như vậy, rồi báo là khác có chủ đích.
- Tên gọi một thứ phải giống nhau trong cả tài liệu.
