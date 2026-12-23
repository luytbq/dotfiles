---
name: mdv-review
description: Đưa một nội dung (bản nháp, đề xuất, kế hoạch, câu trả lời dài) cho user đọc và comment trên web - ghi ra file markdown tạm, mở mdv (markdown-explorer) trên thư mục đó, xử lý comment bằng skill resolve-md-comments, nhận bản đã duyệt, rồi tắt mdv và dọn file. Dùng khi một skill khác cần user duyệt nội dung trên web (ví dụ create-mr), hoặc khi user nói mở mdv, cho tôi review trên web, tôi sẽ comment vào file, đừng in ra chat.
---

# Review nội dung trên mdv

User đọc nội dung đã render trên trình duyệt và comment ngay vào đó, thay vì đọc trong chat.
mdv là CLI của markdown-explorer: phục vụ các file markdown trong một thư mục qua web, comment
được lưu vào chính file.

## Đầu vào

- Nội dung markdown cần review. Skill gọi tới tự soạn nội dung theo luật của nó; skill này chỉ lo đường đi.
- Một slug ngắn cho tên thư mục, ví dụ task id. Không có thì dùng `review`.
- Tên file, mặc định `draft.md`.

## Các bước

1. Tạo thư mục tạm mới và ghi nội dung vào đó:
   `D=$(mktemp -d /tmp/mdv-review-<slug>-XXXX)`, file `$D/<tên file>`.
   Mỗi lần chạy một thư mục mới, không ghi đè thư mục của lần trước.
2. Chạy `mdv "$D" --no-open` dưới dạng lệnh chạy nền để không chặn lượt. Đọc output của lệnh đó lấy
   dòng URL (cổng mặc định 4321, bận thì mdv tự chọn cổng khác, nên luôn đọc từ output).
3. Báo user: URL và đường dẫn file, một hai dòng. Không lặp lại nội dung trong chat. Dừng, chờ user.
4. User báo đã comment: xử lý theo skill resolve-md-comments trên file đó. Sửa file tại chỗ và giữ
   mdv chạy, trang sẽ hiện bản mới. Lặp bước này cho tới khi user duyệt.
5. User duyệt: đọc lại file, vì user có thể đã sửa trực tiếp trên mdv, và dùng nội dung đó làm bản
   cuối, bỏ mọi comment còn sót. Trả bản cuối cho skill gọi tới.
6. Dọn dẹp sau khi skill gọi tới đã dùng xong bản cuối: dừng lệnh nền mdv, xoá `$D`.

## Ràng buộc

- Nội dung chứa secret thì che trước khi ghi file: file nằm trong /tmp và được phục vụ qua web.
- mdv chỉ bind 127.0.0.1. Không thêm `--host` hay `--allow-host` trừ khi user yêu cầu.
- User bỏ dở, không duyệt: vẫn làm bước 6 khi kết thúc việc, không để mdv chạy mồ côi.
