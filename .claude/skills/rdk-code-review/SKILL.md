---
name: rdk-code-review
description: Đưa thay đổi code lên rdk (reviewdesk) của phiên để user review ngay trong từng file - Claude tự chạy git diff theo baseline user nói (prod, main, HEAD...), ghi patch ra file, gọi tool rdk_show_diff, rồi xử lý comment user gửi về và gửi lại diff sau mỗi lần sửa. Dùng khi user nói đưa thay đổi code lên rdk, cho tôi review code trên rdk, dock rdk đưa diff lên, review thay đổi so với prod/main, hoặc muốn xóa diff đã đưa lên.
---

# Review thay đổi code trên rdk

Mod dock chạy sẵn một rdk cho mỗi phiên. Tool mcp__dock__rdk_show_diff đưa diff của một repo lên trang đó: rdk mở repo như một thư mục gốc mới, hiện từng file nguyên vẹn, tô dòng thêm và dòng sửa, vẽ dòng bị xóa thành hàng đỏ. User comment ngay trên file, kể cả trên hàng đỏ.

Claude quyết định toàn bộ nội dung: repo nào, so với đâu, file nào. rdk chỉ hiển thị.

## Các bước

1. Xác định repo.
   - Repo user nêu tên. Không nêu thì các repo Claude đã sửa trong phiên.
   - Chưa chắc repo nào thì hỏi user, không đoán.

2. Đổi baseline thành ref, trong từng repo.
   - Tên nhánh (prod, main, master...): so với điểm rẽ, giống trang MR. Dùng origin/<nhánh> nếu có, không thì <nhánh> ở máy. Không tự fetch.

     ```bash
     git -C <repo> rev-parse --verify --quiet origin/prod || git -C <repo> rev-parse --verify --quiet prod
     BASE=$(git -C <repo> merge-base HEAD origin/prod)
     ```

   - HEAD hoặc "chưa commit": BASE=HEAD.
   - Repo không có ref đó: bỏ repo, nói với user.
   - Baseline id viết thường: base:prod, base:main, head. Label là chữ user chọn trên trang: "Since prod", "Uncommitted".

3. Ghi patch ra file, gồm cả thay đổi chưa commit và file mới chưa được theo dõi. Không dán diff vào lời gọi tool.

   ```bash
   mkdir -p /tmp/rdk && P=/tmp/rdk/<repo>-<baseline>.patch
   git -C <repo> -c core.quotepath=off diff --no-color --no-ext-diff "$BASE" -- > "$P"
   git -C <repo> ls-files --others --exclude-standard -z | while IFS= read -r -d '' f; do
     (cd <repo> && git -c core.quotepath=off diff --no-color --no-index -- /dev/null "$f") >> "$P"
   done
   ```

   Lệnh diff --no-index trả mã 1 khi có khác biệt, đó không phải lỗi.

4. Chọn file.
   - Mặc định đưa mọi file đã đổi.
   - Bỏ file sinh tự động và lockfile (package-lock.json, go.sum, file trong target/, dist/, generated): thêm pathspec loại trừ vào lệnh diff, ví dụ -- . ':!package-lock.json'. Nói với user những file đã bỏ.
   - Không bao giờ cắt bớt hunk trong một file: hunk bị giấu là thay đổi user không thấy.

5. Gọi mcp__dock__rdk_show_diff, mỗi repo một lần: repo (đường dẫn tuyệt đối), patch, baseline, label, note (một hai câu: thay đổi gì, cần chú ý chỗ nào).
   - Tool trả về URL. Báo user URL và danh sách file trong một hai dòng. Không lặp lại diff trong chat. Dừng, chờ user.
   - Gọi lại với cùng repo và baseline thì thay toàn bộ diff cũ.

6. User gửi comment: mỗi comment có id [c_...], đường dẫn thật của file, location (dòng, method), đoạn trích.
   - "trên các dòng đã xóa ngay trước <location>" nghĩa là user hỏi về code đã bị bỏ, không còn trong file.
   - Đọc cả file và mọi comment trước khi sửa. Sửa file thật trong repo.
   - Chạy lại đúng lệnh ở bước 3 vào cùng file patch, rồi gọi lại rdk_show_diff với cùng repo và baseline. Kết quả của tool nhắc lại lệnh này.
   - Gọi mcp__dock__reviewdesk_resolve_comment cho từng comment.

7. User bảo xóa diff, hoặc review xong và muốn dọn: gọi mcp__dock__rdk_clear_diff (repo, baseline, hoặc bỏ trống để xóa hết). Không tự xóa khi user không yêu cầu; muốn ẩn tạm thì user chọn "No diff" trên trang.

## Khi tool không có hoặc báo rdk chưa chạy

Tool không có nghĩa là mod dock chưa nạp phiên bản mới: bảo user chạy /reload-plugins. Tool báo "rdk chưa chạy với plugin Claude": bảo user mở tab RDK của dock, và nếu cần thì chạy rdk plugin enable claude.
