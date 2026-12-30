# Tab RDK: đặc tả hoạt động

## 1. Tab RDK giải quyết việc gì

Khi bàn một kế hoạch, câu trả lời của Claude thường dài và nhiều ý. Muốn góp ý vào vài chỗ trong đó, trước đây phải chép đoạn chữ vào ô chat rồi viết ý kiến bên cạnh.

Tab RDK cho phép đọc câu trả lời của Claude trên trình duyệt bằng rdk (reviewdesk), bôi chọn đoạn chữ để comment như trên một tài liệu, rồi gửi toàn bộ comment về Claude bằng một nút bấm. Ngoài câu trả lời, các file markdown sinh ra trong lúc làm việc (plan, notes, spec) cũng được đưa lên rdk để comment theo cùng cách.

Việc ghi file, chạy rdk, đếm comment và mở trình duyệt đều do mod chạy, không qua model, nên không tốn token. Claude chỉ nhận một tin nhắn chứa quote và comment, không đọc lại file.

## 2. Thuật ngữ

1. Phiên: một phiên Claude Code, định danh bằng session id. Resume một phiên thì vẫn là phiên đó.
2. Thư mục phiên: thư mục riêng của mỗi phiên, nơi mod ghi mọi file cho rdk phục vụ.
3. File câu trả lời: một câu trả lời cuối của Claude, ghi thành một file .md trong thư mục phiên.
4. File theo dõi: một file markdown nằm ngoài thư mục phiên (file nguồn) được đưa vào review. rdk chỉ phục vụ file trong thư mục gốc của nó, nên mod chép file nguồn vào thư mục phiên thành bản sao.
5. Bản gốc: bản chụp nội dung lúc mod ghi file, nằm trong thư mục .orig. Mod so file trên rdk với bản gốc để biết người dùng đã sửa thẳng gì.
6. Comment: một góp ý trên đoạn chữ được bôi chọn (quote). reviewdesk giữ comment trong .reviewdesk/comments.md của thư mục phiên, kèm id, trạng thái và lịch sử trả lời, không ghi vào file được review.
7. Nhận xét chung: comment cho cả file, đặt trên dòng nhận xét chung ở cuối file (mục 8).
8. Sửa thẳng: chỗ người dùng sửa trực tiếp nội dung ở chế độ Edit của rdk thay vì comment.
9. Plugin Claude: plugin có sẵn trong gói reviewdesk, nối trang rdk và sổ comment của reviewdesk với mod (mục 8a).

## 3. Thư mục phiên chứa gì

Thư mục phiên là thư mục rdk-chat nằm trong thư mục cùng tên với file transcript của phiên (file transcript bỏ đuôi .jsonl). Chỉ user chạy Claude Code ghi được vào đó. Thư mục dưới /tmp thì user khác trên máy có thể tạo trước, rồi tráo file bên trong. Phiên không có transcript mới dùng /tmp/rdk-chat/<8 ký tự đầu của session id>/. Các phiên chạy song song có thư mục riêng nên không ghi đè lẫn nhau.

Mod sinh một token truy cập cho rdk khi chạy rdk lần đầu trong phiên, giữ nó trong state, và truyền qua biến môi trường REVIEWDESK_TOKEN mỗi lần chạy rdk. Mọi liên kết mod mở hay hiện ra đều kèm token. Token không đổi suốt phiên nên rdk chạy lại cùng cổng (đổi tiêu đề, Reload rdk) không làm tab trình duyệt đang mở mất quyền.

| Đường dẫn trong thư mục phiên | Nội dung |
|---|---|
| 001-1601.md, 002-1602.md, ... | File câu trả lời |
| files/<tên file> | Bản sao của file theo dõi |
| .orig/<tên file câu trả lời> | Bản gốc của file câu trả lời |
| .orig/files/<tên file> | Bản gốc của bản sao |
| .orig/files.json | Manifest: danh sách file theo dõi |
| .orig/status.json | File trạng thái mod ghi cho plugin Claude |
| .orig/batch-<id>.json | Các comment plugin giao cho một lần gửi, tab đọc xong thì xoá |
| .orig/title.json | Title của tab trình duyệt |
| .orig/compacted.json | Danh sách file câu trả lời đã bị compaction nén khỏi context |
| .reviewdesk/comments.md | Sổ comment, do reviewdesk quản lý |

rdk bỏ qua thư mục bắt đầu bằng dấu chấm, nên Explorer của rdk chỉ hiện file câu trả lời và thư mục files/.

/tmp trên máy này là tmpfs, bị xoá khi khởi động lại máy. Ngoài ra systemd-tmpfiles dọn file cũ hơn 10 ngày.

## 4. Khi phiên bắt đầu

Mỗi khi phiên bắt đầu, và mỗi khi mod dock nạp lại, tab chạy lần lượt:

1. Kiểm tra rdk bằng sh -c "command -v rdk", chờ tối đa 5 giây. Không thấy thì tab vào trạng thái lỗi "rdk is not on PATH" và dừng tại đây: không chạy rdk, không ghi file (mục 12).
2. Tạo thư mục phiên và thư mục .orig.
3. Chạy rdk --help. Nếu output có --title thì rdk hỗ trợ đặt title. Chạy rdk --plugin-api: in ra JSON có apiVersions chứa 1 thì rdk nạp được plugin Claude (mục 8a).
4. Đọc title từ .orig/title.json. Chưa có thì tính title mặc định và lưu lại (mục 10).
5. Ghi file trạng thái lần đầu nếu rdk nạp được plugin. Chạy rdk <thư mục phiên> --no-open, kèm --title \<title\> nếu rdk hỗ trợ, và kèm --require-plugin claude --plugin-opt claude.status=\<file trạng thái\> nếu rdk nạp được plugin. Mod không truyền cổng, rdk tự chọn. Mod đọc output của rdk và lấy địa chỉ đầu tiên khớp dạng http://127.0.0.1:<cổng>/.
6. Đăng ký hai tool cho Claude: rdk_add_file (mục 6) và reviewdesk_resolve_comment (mục 8).
7. Bật bộ đếm 2 giây. Mỗi nhịp đồng bộ file theo dõi (mục 7) rồi đếm lại chỗ sửa thẳng chưa gửi (mục 8).

rdk sống cùng mod: phiên kết thúc hoặc mod nạp lại thì rdk tắt theo. Khi đó rdk chạy lại với cổng có thể khác, nên tab trình duyệt đang mở phải mở lại từ nút Mở rdk.

### Reload rdk

Nút Reload rdk dùng sau khi cập nhật bản cài rdk, để phiên đang chạy dùng ngay bản mới mà không phải khởi động lại Claude Code.

1. Kiểm tra lại rdk trong PATH và kiểm tra lại rdk --help có --title hay không, như bước 1 và 3 ở trên.
2. Không thấy rdk: tab vào trạng thái lỗi, và rdk đang chạy (nếu có) bị tắt.
3. rdk đang chạy: tắt rồi chạy lại với --port <cổng cũ>, nên tab trình duyệt đang mở chỉ cần tải lại trang.
4. rdk chưa chạy, vì lúc phiên bắt đầu không thấy rdk hoặc rdk đã tắt giữa chừng: chạy toàn bộ các bước khi phiên bắt đầu.
5. Tab hiện thông báo "rdk reloaded (<phiên bản>)".

## 5. Ghi câu trả lời thành file

Mỗi khi một lượt kết thúc (sự kiện turn.complete), tab ghi câu trả lời cuối của lượt đó thành một file.

1. Chỉ ghi lượt của phiên chính. Lượt của subagent, lượt không có chữ và lượt diễn ra khi tab đang lỗi đều bị bỏ qua.
2. Nội dung là phần chữ cuối cùng người dùng thấy trong lượt. Những đoạn Claude viết xen giữa các lần gọi tool không được ghi.
3. Câu trả lời giống hệt file câu trả lời gần nhất thì không ghi. Sau khi mod nạp lại, mod lấy bản gốc của file gần nhất để so.
4. Tên file là số thứ tự 3 chữ số, gạch nối, rồi giờ phút theo giờ máy, ví dụ 012-1702.md. Số thứ tự bằng số của file gần nhất cộng 1, nên vẫn đúng sau khi mod nạp lại. Explorer xếp file theo tên nên đúng thứ tự thời gian.
5. Cuối file có thêm một đường kẻ ngang và dòng "Nhận xét chung (bôi đen dòng này để comment)".
6. Mod ghi bản gốc trước, rồi mới ghi file chính.

## 6. Đưa file khác vào review

Có ba lối thêm một file theo dõi:

1. Tự động: khi tool Write, Edit hoặc MultiEdit ghi thành công một file .md hoặc .markdown, và file đó thoả một trong hai điều kiện:
   1. Đường dẫn chứa /projects/onepay/tasks/ (thư mục task).
   2. Tên file chứa plan, note, notes, spec, dev-analysis, proposal hoặc todo, không phân biệt hoa thường.

   Lối này áp dụng cho cả subagent và không tốn token. Nếu file đã được theo dõi thì mod chỉ đánh dấu để nhịp đồng bộ kế tiếp xem lại nó.
2. Claude tự thêm: tool rdk_add_file nhận một đường dẫn. Tool để ở chế độ deferred, nên không chiếm chỗ trong prompt mỗi lượt. Claude dùng nó cho những file nằm ngoài quy tắc tự động.
3. Người dùng tự thêm: ô "Thêm file" trong tab RDK. Ô này nhận cả đường dẫn tương đối theo thư mục làm việc của phiên.

Khi thêm, mod:

1. Giải đường dẫn thành đường dẫn thật (đi theo symlink). Đó là file nguồn.
2. Từ chối khi đường dẫn không phải file, không phải markdown, hoặc nằm sẵn trong thư mục phiên.
3. Không thêm lần hai một file nguồn đã có trong manifest.
4. Đặt tên bản sao theo tên file nguồn. Trùng tên thì thêm hậu tố -2, -3 trước phần đuôi.
5. Ghi bản gốc và bản sao, cả hai đều là nội dung file nguồn cộng dòng nhận xét chung ở cuối.
6. Thêm một dòng vào manifest .orig/files.json, gồm: tên bản sao (name), đường dẫn file nguồn (source), trạng thái (status), ai thêm (by: auto, ai hoặc user), lúc thêm (addedAt), mtime và size của file nguồn ở lần đồng bộ gần nhất.

Manifest là nguồn sự thật duy nhất: mod chỉ đọc trạng thái từ đây, không suy từ tên file hay thư mục.

Nút Bỏ của một file xoá dòng của nó khỏi manifest, xoá bản sao và bản gốc. File nguồn không bị đụng tới.

## 7. Đồng bộ file theo dõi với file nguồn

Mỗi nhịp 2 giây, với từng file trong manifest:

1. Không stat được file nguồn: trạng thái thành missing (mất bản gốc). Bản sao được giữ nguyên.
2. mtime và size không đổi, và trạng thái đang là synced: bỏ qua.
3. Nội dung file nguồn trùng bản gốc (bỏ dòng nhận xét chung): trạng thái thành synced, cập nhật mtime và size.
4. File nguồn đã đổi, và bản sao khác bản gốc, tức người dùng đã sửa thẳng mà chưa gửi: không ghi đè, trạng thái thành diverged (lệch bản gốc). Nhịp sau xét lại từ đầu.
5. File nguồn đã đổi và bản sao không có sửa thẳng chưa gửi: ghi đè bản sao bằng nội dung mới, rồi ghi bản gốc, trạng thái thành synced.

Ở hướng 5, bản sao chỉ được ghi khi nó vẫn đúng phiên bản mod vừa đọc (điều kiện ifVersion). Nếu người dùng lưu trên rdk vào giữa lúc mod đọc và lúc mod ghi, lần ghi bị bỏ, và nhịp sau xét lại.

## 8. Gửi comment về Claude

Nút "Gửi N comment" chỉ hiện khi có thứ chưa gửi. N bằng số comment plugin báo qua dòng pending, cộng 1 cho mỗi file có sửa thẳng.

### Mod gom gì

1. Comment, kể cả nhận xét chung: plugin Claude chọn comment cần gửi và ghi vào file .orig/batch-<id>.json, rồi in dòng send-comments mang id đó. Tab đọc file batch một lần rồi xoá.
2. Sửa thẳng: các dòng khác nhau giữa bản gốc và file hiện tại, sau khi bỏ \r cuối dòng. Mod so theo dãy con chung dài nhất và bỏ qua dòng trống. Dòng bị thay ghi "- <dòng cũ>", dòng được viết vào ghi "+ <dòng mới>". Đổi một chữ thì vẫn gửi nguyên cả dòng. File không có bản gốc trong .orig thì không gửi sửa thẳng nào.

Bấm nút trên CLI thì tab ghi một lệnh send vào danh sách calls của file trạng thái, và plugin trả lời bằng một yêu cầu send-comments như khi bấm trên trang. Không có plugin thì nút chỉ gửi chỗ sửa thẳng.

### Định dạng tin nhắn

Tin nhắn được gửi dưới danh nghĩa người dùng, gồm:

1. Câu mở đầu giải thích định dạng và nhắc Claude gọi tool reviewdesk_resolve_comment cho từng comment đã xử lý. Có sửa thẳng thì thêm câu "Dòng - và + là chỗ tôi sửa thẳng."
2. Comment, nhóm theo file. Tiêu đề nhóm:
   1. File câu trả lời: Về câu trả lời mở đầu "<50 ký tự đầu của câu trả lời>":. Nhóm không có tiêu đề khi toàn bộ tin nhắn chỉ có comment trên câu trả lời gần nhất, và câu trả lời đó chưa bị nén.
   2. File câu trả lời đã bị compaction nén: thêm dòng "Câu trả lời này đã bị nén khỏi context, đọc <đường dẫn file>" (mục 9).
   3. File theo dõi: Về file <đường dẫn file nguồn>:.
   4. File của repo Claude đưa lên bằng rdk_show_diff: Về file <đường dẫn thật trong repo>:, lấy từ trường file của batch.
3. Mỗi comment một dòng [id] "quote" -->, nội dung thụt lề bên dưới, rồi lịch sử trả lời trong ngoặc. Nhận xét chung ghi [id] Nhận xét chung: thay cho quote. Comment trên file của repo có thêm location trước quote: [id] <location>: "quote" -->. Comment trên hàng đỏ (dòng bị xóa) ghi [id] trên các dòng đã xóa ngay trước <location>: "quote" -->.
4. Sau các nhóm comment, mỗi file có sửa thẳng một nhóm, gồm tiêu đề như trên và khối "Tôi sửa trực tiếp:" với các dòng - và +. File nguồn đã mất thì thêm dòng "File gốc không còn ở đường dẫn này."

Đường dẫn file, câu mở đầu và quote đều nằm trên một dòng. Ký tự điều khiển và ký tự xuống dòng trong đó được thay bằng dấu cách, để chúng không mở được một dòng riêng trong tin nhắn. Thêm file có đường dẫn chứa các ký tự này thì bị từ chối ngay.

Ví dụ phần sau câu mở đầu của một tin nhắn có hai nhóm:

```
Về câu trả lời mở đầu "Kế hoạch đã sửa theo 5 comment":
[c_7f3a2b1c] "Cổng 4380 tránh 4321" -->
   không cố định cổng được

Về file /home/luytbq/projects/onepay/tasks/2026/T1/T1-plan.md:
[c_12ab34cd] "bước 1" -->
   làm trước bước 2
```

### Sau khi gửi

1. Plugin đánh dấu comment là đã gửi khi đọc thấy yêu cầu đó được nhận trong file trạng thái. Engine bỏ prompt thì comment vẫn chờ gửi. Tab không bao giờ xoá comment: comment ở lại tới khi người dùng bấm Accept hoặc Reopen trên trang.
2. Với file có sửa thẳng, bản gốc được đặt bằng nội dung vừa gửi, nên lần gửi sau không gửi trùng. File vừa được lưu thêm lần nữa thì giữ bản gốc cũ, và chỗ sửa đi theo lần gửi sau.
3. Với file theo dõi có sửa thẳng, mod đánh dấu để nhịp đồng bộ kế tiếp đưa bản sao về đúng file nguồn. Chỗ sửa thẳng trên bản sao vì thế biến mất khỏi rdk, chúng đã tới Claude qua các dòng - và +, và Claude sửa file nguồn nếu đồng ý.
4. Tin nhắn từ nút trên CLI được gửi qua một timer, sau khi nút đã chạy xong. Gửi ngay trong lúc nút còn chạy sẽ treo, vì tin nhắn phải chờ chính lượt mà nút đang giữ.

### Claude ghi lại cách xử lý

Tool reviewdesk_resolve_comment(id, outcome, note) ghi lại cách xử lý một comment: fixed, answered hoặc declined. Tab ghi một lệnh resolve vào calls rồi chờ dòng reply mang đúng id, tối đa 10 giây. Plugin chỉ nhận comment đã gửi cho Claude, và trả lời ok hoặc lý do từ chối. Tool trả lại kết quả đó cho Claude.

### Claude đưa diff code lên review

Tool rdk_show_diff(repo, patch, baseline, label, note): Claude tự chạy git diff, ghi patch của một repo ra file, rồi gọi tool với đường dẫn tuyệt đối của repo và file patch, không bao giờ dán diff vào lời gọi. Tab kiểm tra hai đường dẫn tuyệt đối và baseline viết thường, ghi lệnh show-diff vào calls, chờ reply tối đa 60 giây. Plugin thêm repo làm thư mục gốc của rdk, tách patch theo file, đẩy diff từng file, chép patch vào .orig/diffs/ để khôi phục khi rdk khởi động lại, rồi trả về file đã hiện và file bỏ qua. Tool trả cho Claude số file đã hiện, URL mở file đầu tiên, file bỏ qua, và câu nhắc chạy lại đúng lệnh diff vào cùng file patch sau khi sửa. Gọi lại với cùng repo và baseline thì thay toàn bộ lần trước.

Tool rdk_clear_diff(repo?, baseline?) ghi lệnh clear-diff: plugin xóa diff, bản chép và thư mục gốc không còn diff nào. Không truyền gì thì xóa hết. Quy trình phía Claude nằm trong skill rdk-code-review.

## 8a. Plugin Claude trên trang rdk

Plugin Claude nằm sẵn trong gói reviewdesk nên luôn khớp phiên bản với rdk đang chạy. Người dùng bật nó một lần bằng rdk plugin enable claude; mod không bao giờ tự sửa danh sách plugin của reviewdesk. Mục này chỉ ghi phần mod làm.

1. rdk chuyển yêu cầu từ trang cho mod bằng dòng stdout bắt đầu bằng "reviewdesk-plugin: ". Mod chỉ đọc phần stdout, ghép mảnh theo dòng, bỏ dòng dài hơn 64 KiB, và xử lý yêu cầu qua cùng hàng đợi với nút gửi comment trong CLI. Yêu cầu từ lần chạy rdk cũ bị bỏ.
2. Prompt gõ trên trang bị từ chối khi vòng lặp chính đang chạy, vì nó có thể mở một việc đụng với việc của lượt. Comment thì gửi được khi đang chạy: tab gửi với wait: false, comment vào ngay lượt đó sau các tool call đang chạy, vì comment nói về thứ Claude đã viết. Cả hai bị từ chối khi phiên đang chờ người dùng trong CLI hoặc khi mod đang xử lý yêu cầu khác. Agent nền không tính.
3. Dừng gọi turn.abort với turnId của lượt đang chạy. Mod nạp lại giữa lượt thì không biết turnId, nên yêu cầu dừng bị từ chối.
4. Gửi comment từ trang kèm chữ trong ô prompt thì chữ đó, bỏ khoảng trắng đầu cuối, được nối vào cuối tin nhắn sau một dòng trống.
5. File trạng thái nằm ở .orig/status.json, mod ghi lại mỗi 2 giây và ngay khi có thay đổi, ghi file tạm rồi đổi tên. Trường pendingComments chỉ đếm chỗ sửa thẳng, vì plugin tự cộng số comment của nó.
6. rdk từ chối plugin, ví dụ khi plugin chưa bật (dòng stderr "plugin claude: not enabled; run rdk plugin enable claude"): mod chạy lại rdk không có plugin và ghi lý do trên tab RDK. Reload rdk thử lại plugin.

## 9. Khi compaction xảy ra

Compaction thay các message cũ của cuộc trò chuyện bằng một bản tóm tắt. Câu trả lời bị nén thì không còn nguyên văn trong context, nên Claude không tìm được quote.

1. Sau mỗi compaction của phiên chính (trigger manual, auto hoặc plugin, không tính precompute), mod xem danh sách message được giữ lại. File câu trả lời nào có nội dung không nằm trong message nào được giữ thì bị đánh dấu vào .orig/compacted.json.
2. Khi gửi, chỉ nhóm của file đã bị đánh dấu mới có đường dẫn file kèm chỉ dẫn đọc file. Các nhóm khác không có đường dẫn, nên Claude không có lý do đọc file nào.
3. File theo dõi không cần đánh dấu: tiêu đề nhóm của nó luôn là đường dẫn file nguồn.

## 10. Title của tab trình duyệt

rdk ghép title với tên file đang mở, title đứng trước, ví dụ "sửa lỗi refund · 012-1702". Các tab của cùng một phiên vì thế đứng cạnh nhau.

1. Title mặc định là những từ đầu tiên trong prompt đầu tiên của phiên, tối đa 20 ký tự, cắt ở ranh giới từ.
2. Phiên chưa có prompt nào thì tạm dùng tên thư mục phiên. Hết lượt đầu tiên, mod đổi sang title lấy từ prompt.
3. Ô "Title" trong tab cho phép đặt title tuỳ ý, tối đa 60 ký tự. Để trống rồi Enter là quay về title mặc định.
4. Chạy /rename trong Claude Code thì title đổi theo tên phiên mới, tối đa 60 ký tự như ô Title. /rename có tham số thì lấy tham số; /rename không tham số (Claude Code tự đặt tên) thì mod đọc dòng custom-title cuối cùng trong transcript của phiên. Tên mới trùng title đang có thì mod không chạy lại rdk.
5. Title được lưu trong .orig/title.json, nên vẫn giữ sau khi mod nạp lại hoặc khi resume phiên.
6. Đổi title thì mod chạy lại rdk với --port <cổng cũ>, nên tab đang mở chỉ cần tải lại trang. Nếu cổng cũ bị chiếm, rdk chạy lại không kèm --port và tự chọn cổng khác.
7. rdk chưa hỗ trợ --title thì mod không truyền title, và tab thay ô Title bằng dòng "rdk này chưa có --title".

## 11. Giao diện tab RDK

Tab RDK là một tab của dock, dải nằm phía trên ô nhập của Claude Code.

### Nhãn tab

1. Bình thường: RDK.
2. Có thứ chưa gửi: RDK kèm "N cmt" và biểu tượng ▲ màu vàng.
3. Lỗi: RDK kèm "off" và biểu tượng ✖ màu đỏ.

### Nội dung tab, từ trên xuống

1. Ô "Title:", điền sẵn title hiện tại, Enter để đổi.
2. Nút "Mở rdk": mở trình duyệt vào file câu trả lời mới nhất. Chưa có file nào thì mở trang gốc của rdk. rdk chưa có địa chỉ thì nút không làm gì.
3. Nút "Reload rdk", cùng hàng với nút "Mở rdk" (mục 4).
4. Nút "Gửi N comment", cùng hàng, chỉ hiện khi N lớn hơn 0.
5. Ô "Thêm file:", gợi ý "đường dẫn file .md", Enter để thêm.
6. Tối đa 5 file theo dõi, mỗi file một hàng: tên bản sao · trạng thái (đồng bộ, lệch bản gốc, mất bản gốc, hai trạng thái sau màu vàng), nút "Mở" mở đúng file đó trên rdk, nút "Bỏ". Nhiều hơn 5 file thì có dòng "+K file nữa trong thư mục files/".
7. Dòng chữ mờ: địa chỉ rdk · số file câu trả lời · thư mục phiên.

### Thao tác bằng bàn phím

alt+shift+a focus vào dock. Trong dock, Tab hoặc mũi tên trái phải chuyển giữa các phần tử, Enter bấm nút hoặc gửi ô nhập, Esc quay về ô nhập của Claude Code.

## 12. Lỗi và trạng thái bất thường

| Tình huống | Hành vi |
|---|---|
| Không có rdk trong PATH | Nhãn tab "off" màu đỏ. Nội dung tab là dòng lỗi màu đỏ, lệnh cài npm install -g reviewdesk, link https://github.com/luytbq/reviewdesk và nút Reload rdk để thử lại sau khi cài. Không ghi file, không gửi được comment. |
| rdk tắt giữa phiên | Tab vào trạng thái lỗi "rdk stopped: <200 ký tự cuối của output rdk>". Nút Reload rdk chạy lại rdk. |
| File nguồn của file theo dõi biến mất | Trạng thái mất bản gốc. Bản sao vẫn comment và gửi được, tin nhắn ghi rõ file gốc không còn. |
| File nguồn đổi trong lúc bản sao có sửa thẳng chưa gửi | Trạng thái lệch bản gốc. Bản sao giữ nội dung cũ tới khi chỗ sửa được gửi, sau đó nhịp đồng bộ kế tiếp đưa bản sao về nội dung mới. |

## 13. Giới hạn đã biết

1. Dòng nhận xét chung là quy ước của mod, rdk không biết tới nó. Comment có quote không nằm gọn trong dòng đó thì được gửi như comment thường, có quote.
2. Lượt của subagent không được ghi thành file câu trả lời.
3. Compaction chạy ngay sau khi tin nhắn đã gửi đi thì tin nhắn không có đường dẫn file. Claude sẽ không tìm được quote, và phải nói rõ là không tìm được rồi hỏi lại người dùng.
4. Mod nạp lại hoặc phiên khởi động lại thì rdk chạy với cổng mới, và tab trình duyệt cũ không còn dùng được.
5. Tab chỉ liệt kê 5 file theo dõi. Các file còn lại vẫn được đồng bộ và vẫn hiện trong thư mục files/ trên rdk.
