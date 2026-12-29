---
name: rdk-review
description: Đưa một nội dung (bản nháp, đề xuất, kế hoạch, câu trả lời dài) cho user đọc và comment trên web - ghi ra file markdown tạm, đưa file vào rdk (reviewdesk) của phiên, xử lý từng comment user gửi về, nhận bản đã duyệt, rồi dọn file. Dùng khi một skill khác cần user duyệt nội dung trên web (ví dụ create-mr), hoặc khi user nói mở rdk, mở reviewdesk, cho tôi review trên web, tôi sẽ comment vào file, đừng in ra chat.
---

# Review nội dung trên rdk

User đọc nội dung đã render trên trình duyệt và comment ngay vào đó, thay vì đọc trong chat.
rdk là CLI của reviewdesk. Mod dock chạy sẵn một rdk cho mỗi phiên Claude Code: file được đưa vào
review thì hiện trên trang đó, và comment user gửi về tới phiên dưới dạng một prompt.

## Đầu vào

- Nội dung markdown cần review. Skill gọi tới tự soạn nội dung theo luật của nó; skill này chỉ lo đường đi.
- Một slug ngắn cho tên thư mục, ví dụ task id. Không có thì dùng `review`.
- Tên file, mặc định `draft.md`.

## Các bước

1. Tạo thư mục tạm mới và ghi nội dung vào đó:
   `D=$(mktemp -d /tmp/rdk-review-<slug>-XXXX)`, file `$D/<tên file>`.
   Mỗi lần chạy một thư mục mới, không ghi đè thư mục của lần trước.
2. Gọi tool `mcp__dock__rdk_add_file` với đường dẫn đầy đủ của file. Tool trả về URL mở đúng file đó.
   Tool không có, hoặc trả lời rdk is not running: làm theo mục "Khi không có rdk của dock".
3. Báo user: URL và đường dẫn file, một hai dòng. Không lặp lại nội dung trong chat. Dừng, chờ user.
4. User gửi comment: prompt có từng comment kèm id dạng `[c_...]`, và các dòng - và + là chỗ user sửa
   thẳng trên trang. Đọc cả file và mọi comment trước khi sửa, rồi sửa file trong `$D`, gồm cả việc
   đưa chỗ sửa thẳng vào: trang phục vụ một bản sao và bản sao tự cập nhật theo file trong `$D`.
   Gọi `mcp__dock__reviewdesk_resolve_comment` cho từng comment. Lặp bước này cho tới khi user duyệt.
5. User duyệt: đọc lại file trong `$D` và dùng nội dung đó làm bản cuối. Trả bản cuối cho skill gọi tới.
6. Dọn dẹp sau khi skill gọi tới đã dùng xong bản cuối: xoá `$D`. Tab RDK sẽ ghi file là mất bản gốc,
   user bấm Bỏ để gỡ nó khỏi danh sách.

## Khi không có rdk của dock

1. Chạy `rdk "$D" --no-open` dưới dạng lệnh chạy nền để không chặn lượt. Đọc output lấy nguyên dòng URL,
   kể cả token: cổng mặc định 4321, bận thì rdk tự chọn cổng khác.
2. Trang này không gửi comment về phiên được. User báo đã comment thì đọc `$D/.reviewdesk/comments.md`:
   mỗi comment là một mục `### c_...`, dòng bắt đầu bằng `>` là đoạn trích, bên dưới là yêu cầu.
   Không sửa file comments.md.
3. Sửa thẳng file trong `$D`, trang tự hiện bản mới. Báo cách xử lý từng comment trong chat, mỗi
   comment một dòng, và nhớ id đã xử lý để vòng sau không làm lại.
4. User sửa trên trang là sửa vào chính file trong `$D`, nên đọc lại file ngay trước mỗi lần sửa.
5. Khi dọn dẹp thì dừng lệnh nền rdk trước, rồi mới xoá `$D`.

## Ràng buộc

- Nội dung chứa secret thì che trước khi ghi file: file nằm trong /tmp và được phục vụ qua web.
- rdk chỉ bind 127.0.0.1. Không thêm `--host`, `--allow-host` hay `--no-token` trừ khi user yêu cầu.
- User bỏ dở, không duyệt: vẫn làm bước 6 khi kết thúc việc.
