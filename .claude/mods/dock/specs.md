# Tab MDV: đặc tả hoạt động

## 1. Tab MDV giải quyết việc gì

Khi bàn một kế hoạch, câu trả lời của Claude thường dài và nhiều ý. Muốn góp ý vào vài chỗ trong đó, trước đây phải chép đoạn chữ vào ô chat rồi viết ý kiến bên cạnh.

Tab MDV cho phép đọc câu trả lời của Claude trên trình duyệt bằng mdv (markdown-explorer), bôi chọn đoạn chữ để comment như trên một tài liệu, rồi gửi toàn bộ comment về Claude bằng một nút bấm. Ngoài câu trả lời, các file markdown sinh ra trong lúc làm việc (plan, notes, spec) cũng được đưa lên mdv để comment theo cùng cách.

Việc ghi file, chạy mdv, đếm comment và mở trình duyệt đều do mod chạy, không qua model, nên không tốn token. Claude chỉ nhận một tin nhắn chứa quote và comment, không đọc lại file.

## 2. Thuật ngữ

1. Phiên: một phiên Claude Code, định danh bằng session id. Resume một phiên thì vẫn là phiên đó.
2. Thư mục phiên: thư mục riêng của mỗi phiên, nơi mod ghi mọi file cho mdv phục vụ.
3. File câu trả lời: một câu trả lời cuối của Claude, ghi thành một file .md trong thư mục phiên.
4. File theo dõi: một file markdown nằm ngoài thư mục phiên (file nguồn) được đưa vào review. mdv chỉ phục vụ file trong thư mục gốc của nó, nên mod chép file nguồn vào thư mục phiên thành bản sao.
5. Bản gốc: bản chụp nội dung lúc mod ghi file, nằm trong thư mục .orig. Mod so file trên mdv với bản gốc để biết người dùng đã comment hay sửa gì.
6. Comment: một ghi chú mdv lưu ngay trong file, dạng một dòng HTML comment bắt đầu bằng [markdown-explorer-comment], kèm đoạn chữ được bôi chọn (quote) và nội dung góp ý.
7. Nhận xét chung: comment cho cả file, không gắn với đoạn chữ nào (mục 8).
8. Sửa thẳng: chỗ người dùng sửa trực tiếp nội dung ở chế độ Edit của mdv thay vì comment.

## 3. Thư mục phiên chứa gì

Thư mục phiên là thư mục mdv-chat nằm trong thư mục cùng tên với file transcript của phiên (file transcript bỏ đuôi .jsonl). Chỉ user chạy Claude Code ghi được vào đó. Thư mục dưới /tmp thì user khác trên máy có thể tạo trước, rồi tráo file bên trong, kể cả bản gốc .orig quyết định comment nào là của người dùng. Phiên không có transcript mới dùng /tmp/mdv-chat/<8 ký tự đầu của session id>/. Các phiên chạy song song có thư mục riêng nên không ghi đè lẫn nhau.

Mod sinh một token truy cập cho mdv khi chạy mdv lần đầu trong phiên, giữ nó trong state, và truyền qua biến môi trường MDV_TOKEN mỗi lần chạy mdv. Mọi liên kết mod mở hay hiện ra đều kèm token. Token không đổi suốt phiên nên mdv chạy lại cùng cổng (đổi tiêu đề, Reload mdv) không làm tab trình duyệt đang mở mất quyền. mdv bản cũ không biết MDV_TOKEN thì bỏ qua nó và tham số token trong liên kết.

| Đường dẫn trong thư mục phiên | Nội dung |
|---|---|
| 001-1601.md, 002-1602.md, ... | File câu trả lời |
| files/<tên file> | Bản sao của file theo dõi |
| .orig/<tên file câu trả lời> | Bản gốc của file câu trả lời |
| .orig/files/<tên file> | Bản gốc của bản sao |
| .orig/files.json | Manifest: danh sách file theo dõi |
| .orig/title.json | Title của tab trình duyệt |
| .orig/compacted.json | Danh sách file câu trả lời đã bị compaction nén khỏi context |

mdv bỏ qua thư mục bắt đầu bằng dấu chấm, nên Explorer của mdv chỉ hiện file câu trả lời và thư mục files/.

/tmp trên máy này là tmpfs, bị xoá khi khởi động lại máy. Ngoài ra systemd-tmpfiles dọn file cũ hơn 10 ngày.

## 4. Khi phiên bắt đầu

Mỗi khi phiên bắt đầu, và mỗi khi mod dock nạp lại, tab chạy lần lượt:

1. Kiểm tra mdv bằng sh -c "command -v mdv", chờ tối đa 5 giây. Không thấy thì tab vào trạng thái lỗi "mdv is not on PATH" và dừng tại đây: không chạy mdv, không ghi file (mục 12).
2. Tạo thư mục phiên và thư mục .orig.
3. Chạy mdv --help. Nếu output có --title thì mdv hỗ trợ đặt title (từ markdown-explorer 0.1.15). Chạy mdv --plugin-api: in ra JSON có apiVersions chứa 1 thì mdv nạp được plugin Claude (mục 8a).
4. Đọc title từ .orig/title.json. Chưa có thì tính title mặc định và lưu lại (mục 10).
5. Ghi file trạng thái lần đầu nếu mdv nạp được plugin. Chạy mdv <thư mục phiên> --no-open, kèm --title \<title\> nếu mdv hỗ trợ, và kèm --plugin \<thư mục mdv-plugin của mod\> --plugin-opt claude.status=\<file trạng thái\> nếu mdv nạp được plugin. Mod không truyền cổng, mdv tự chọn. Mod đọc output của mdv và lấy địa chỉ đầu tiên khớp dạng http://127.0.0.1:<cổng>/.
6. Đăng ký tool mdv_add_file cho Claude (mục 6).
7. Bật bộ đếm 2 giây. Mỗi nhịp đồng bộ file theo dõi (mục 7) rồi đếm comment chưa gửi (mục 8).

mdv sống cùng mod: phiên kết thúc hoặc mod nạp lại thì mdv tắt theo. Khi đó mdv chạy lại với cổng có thể khác, nên tab trình duyệt đang mở phải mở lại từ nút Mở mdv.

### Reload mdv

Nút Reload mdv dùng sau khi cập nhật bản cài mdv, để phiên đang chạy dùng ngay bản mới mà không phải khởi động lại Claude Code.

1. Kiểm tra lại mdv trong PATH và kiểm tra lại mdv --help có --title hay không, như bước 1 và 3 ở trên.
2. Không thấy mdv: tab vào trạng thái lỗi, và mdv đang chạy (nếu có) bị tắt.
3. mdv đang chạy: tắt rồi chạy lại với --port <cổng cũ>, nên tab trình duyệt đang mở chỉ cần tải lại trang.
4. mdv chưa chạy, vì lúc phiên bắt đầu không thấy mdv hoặc mdv đã tắt giữa chừng: chạy toàn bộ các bước khi phiên bắt đầu.
5. Tab hiện thông báo "mdv reloaded (<phiên bản>)".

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
2. Claude tự thêm: tool mdv_add_file nhận một đường dẫn. Tool để ở chế độ deferred, nên không chiếm chỗ trong prompt mỗi lượt. Claude dùng nó cho những file nằm ngoài quy tắc tự động.
3. Người dùng tự thêm: ô "Thêm file" trong tab MDV. Ô này nhận cả đường dẫn tương đối theo thư mục làm việc của phiên.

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
4. File nguồn đã đổi, và bản sao khác bản gốc, tức người dùng đã comment hoặc sửa thẳng mà chưa gửi: không ghi đè, trạng thái thành diverged (lệch bản gốc). Nhịp sau xét lại từ đầu.
5. File nguồn đã đổi và bản sao không có gì chưa gửi: ghi đè bản sao bằng nội dung mới, rồi ghi bản gốc, trạng thái thành synced.

Ở hướng 5, bản sao chỉ được ghi khi nó vẫn đúng phiên bản mod vừa đọc (điều kiện ifVersion). Nếu người dùng lưu trên mdv vào giữa lúc mod đọc và lúc mod ghi, lần ghi bị bỏ, và nhịp sau xét lại.

## 8. Gửi comment về Claude

Nút "Gửi N comment" chỉ hiện khi có thứ chưa gửi. N bằng tổng số comment và nhận xét chung, cộng 1 cho mỗi file có sửa thẳng, tính trên mọi file câu trả lời và mọi bản sao.

### Mod gom gì từ mỗi file

1. Comment có quote: mỗi dòng comment nằm trước dòng nhận xét chung. Mod tách quote và nội dung. Thẻ \<br\> thành xuống dòng, các chuỗi &amp;lt; &amp;gt; &amp;amp; được trả về dạng gốc.
2. Nhận xét chung: mỗi dòng comment nằm sau dòng nhận xét chung. Mod chỉ lấy nội dung, bỏ quote. Mod phân loại theo vị trí của dòng comment trong file, không đọc quote.
3. Sửa thẳng: các dòng khác nhau giữa bản gốc và file hiện tại, cả hai đều đã bỏ dòng comment. Mod so theo dãy con chung dài nhất và bỏ qua dòng trống. Dòng bị thay ghi "- <dòng cũ>", dòng được viết vào ghi "+ <dòng mới>". Đổi một chữ thì vẫn gửi nguyên cả dòng.

File không có gì trong ba loại trên thì không có mặt trong tin nhắn.

### Chỉ gửi comment do người dùng thêm

Một file theo dõi, hoặc một câu trả lời trích nội dung lạ, có thể chứa sẵn dòng comment. Gửi dòng đó thì lời của người khác đến tay Claude như lời người dùng, Claude làm theo. Vì vậy:

1. Mod đếm các dòng comment trong bản gốc. Một dòng xuất hiện k lần trong bản gốc thì k lần đầu của nó trong file hiện tại bị bỏ qua, chỉ các lần sau mới được gửi.
2. File không có bản gốc trong .orig thì không gửi comment hay nhận xét chung nào của file đó. Mod luôn ghi bản gốc cùng lúc ghi file câu trả lời hoặc chép bản sao, nên thiếu bản gốc là trạng thái lỗi.
3. Dòng comment bị bỏ qua vẫn bị xoá khỏi file khi gửi, như mọi dòng comment khác.
4. Mod so dòng sau khi cắt khoảng trắng hai đầu, và so phần sửa thẳng sau khi bỏ \r cuối dòng. Một lần lưu trong mdv đổi kiểu xuống dòng của mọi dòng theo kiểu chiếm đa số trong file, nên dòng cài sẵn có thể thêm \r mà vẫn phải bị nhận ra là dòng cài sẵn.
5. Đường dẫn file và câu mở đầu đi vào tiêu đề nhóm, mỗi thứ trên một dòng. Ký tự điều khiển và ký tự xuống dòng trong đó được thay bằng dấu cách, để chúng không mở được một dòng riêng trong tin nhắn. Thêm file có đường dẫn chứa các ký tự này thì bị từ chối ngay.

### Định dạng tin nhắn

Tin nhắn được gửi dưới danh nghĩa người dùng, gồm:

1. Câu mở đầu. Khi chỉ có file câu trả lời: "Comment của tôi trên các câu trả lời của bạn. Mỗi dòng "quote" --> comment: quote trích từ câu trả lời của bạn, đã bỏ định dạng, đoạn dài rút thành đầu … cuối; comment là việc cần làm hoặc câu hỏi về đoạn đó." Khi có file theo dõi, câu này nói "trên các câu trả lời và file của bạn" và "quote trích từ câu trả lời hoặc file ở tiêu đề nhóm". Có sửa thẳng thì thêm câu "Dòng - và + là chỗ tôi sửa thẳng."
2. Mỗi file một nhóm. Tiêu đề nhóm:
   1. File câu trả lời: Về câu trả lời mở đầu "<50 ký tự đầu của câu trả lời>":. Nhóm không có tiêu đề khi toàn bộ tin nhắn chỉ có comment trên câu trả lời gần nhất, và câu trả lời đó chưa bị nén.
   2. File câu trả lời đã bị compaction nén: thêm dòng "Câu trả lời này đã bị nén khỏi context, đọc <đường dẫn file>" (mục 9).
   3. File theo dõi: Về file <đường dẫn file nguồn>:. File nguồn đã mất thì thêm dòng "File gốc không còn ở đường dẫn này."
3. Trong mỗi nhóm, theo thứ tự: comment có quote đánh số dạng 1. "quote" --> nội dung, rồi khối "Tôi sửa trực tiếp:" với các dòng - và +, cuối cùng là các dòng "Nhận xét chung: <nội dung>".

Ví dụ một tin nhắn có hai nhóm:

```
Comment của tôi trên các câu trả lời và file của bạn. Mỗi dòng "quote" --> comment: quote trích từ câu trả lời hoặc file ở tiêu đề nhóm, đã bỏ định dạng, đoạn dài rút thành đầu … cuối; comment là việc cần làm hoặc câu hỏi về đoạn đó.

Về câu trả lời mở đầu "Kế hoạch đã sửa theo 5 comment":
1. "Cổng 4380 tránh 4321" --> không cố định cổng được
Nhận xét chung: ổn, triển khai đi

Về file /home/luytbq/projects/onepay/tasks/2026/T1/T1-plan.md:
1. "bước 1" --> làm trước bước 2
```

### Sau khi gửi

1. Mỗi file đã gom được ghi lại không còn dòng comment, và bản gốc được đặt bằng đúng nội dung đó, nên lần gửi sau không gửi trùng.
2. Với file theo dõi, mod đánh dấu để nhịp đồng bộ kế tiếp đưa bản sao về đúng file nguồn. Chỗ sửa thẳng trên bản sao vì thế biến mất khỏi mdv, chúng đã tới Claude qua các dòng - và +, và Claude sửa file nguồn nếu đồng ý.
3. Tin nhắn được gửi qua một timer, sau khi nút đã chạy xong. Gửi ngay trong lúc nút còn chạy sẽ treo, vì tin nhắn phải chờ chính lượt mà nút đang giữ.
4. Tab hiện thông báo "Sent N comment(s) from M file(s).". Không có gì để gửi thì thông báo "No comments or edits found. Save in mdv first.".

## 8a. Plugin Claude trên trang mdv

Thư mục mdv-plugin của mod là một plugin của mdv. Nó thêm vào trang mdv một tab Claude ở dock đáy: trạng thái phiên (đang chạy, chờ bạn trong CLI, xong, sẵn sàng, mất kết nối), ô gửi prompt, nút Dừng và nút gửi comment. Thiết kế đầy đủ, gồm bảng trạng thái và luồng dữ liệu, nằm ở mục 14 của docs/plugin-design.md trong repo markdown-explorer; mục này chỉ ghi phần mod làm.

1. mdv chuyển yêu cầu từ trang cho mod bằng dòng stdout bắt đầu bằng "mdv-plugin: ". Mod chỉ đọc phần stdout, ghép mảnh theo dòng, bỏ dòng dài hơn 64 KiB, và xử lý yêu cầu qua cùng hàng đợi với nút gửi comment trong CLI. Yêu cầu từ lần chạy mdv cũ bị bỏ.
2. Prompt và gửi comment bị từ chối khi vòng lặp chính đang chạy, khi phiên đang chờ người dùng trong CLI, hoặc khi mod đang xử lý yêu cầu khác. Agent nền không tính.
3. Dừng gọi turn.abort với turnId của lượt đang chạy. Mod nạp lại giữa lượt thì không biết turnId: trang hiện Đang chạy nhưng không có nút Dừng.
4. Gửi comment từ trang đi đúng đường của nút trong CLI (mục 8), và chỉ xoá comment khỏi file khi engine nhận prompt. Engine bỏ prompt thì comment còn nguyên. Ô prompt trên panel có chữ thì chữ đó (bỏ khoảng trắng đầu cuối, tối đa 32 KiB) đi kèm, nối vào cuối tin nhắn sau một dòng trống; nhãn nút thêm "kèm prompt", và ô prompt được xoá khi mdv nhận yêu cầu.
5. File trạng thái nằm ở .orig/status.json, mod ghi lại mỗi 2 giây và ngay khi có thay đổi, ghi file tạm rồi đổi tên. updatedAt cũ hơn 10 giây thì trang báo mất kết nối với Claude Code.
6. mdv từ chối plugin (dòng stderr "plugin claude: ..."): mod chạy lại mdv không có plugin và ghi lý do trên tab MDV. Reload mdv thử lại plugin.
7. Số comment trên nút "Gửi N comment" cập nhật ngay khi comment được lưu, không chờ nhịp 2 giây. Nửa server của plugin theo dõi thư mục phiên (đệ quy, trừ .orig) và mỗi khi một file .md đổi thì in dòng files-changed, gộp các thay đổi trong 50ms. Mod nhận dòng đó thì đếm lại comment và ghi file trạng thái, ngoài hàng đợi yêu cầu để không phải chờ một prompt đang gửi; không thêm gì vào requests. Nửa server cũng theo dõi thư mục .orig để đọc file trạng thái ngay khi mod ghi, nhịp đọc 500ms vẫn giữ để kiểm tra nhịp sống.
8. Trên panel, nút Gửi, nút gửi comment và dòng nhắc nằm ở nhóm bên trái, nút Dừng đứng riêng ở bên phải, cách xa các nút gửi.

## 9. Khi compaction xảy ra

Compaction thay các message cũ của cuộc trò chuyện bằng một bản tóm tắt. Câu trả lời bị nén thì không còn nguyên văn trong context, nên Claude không tìm được quote.

1. Sau mỗi compaction của phiên chính (trigger manual, auto hoặc plugin, không tính precompute), mod xem danh sách message được giữ lại. File câu trả lời nào có nội dung không nằm trong message nào được giữ thì bị đánh dấu vào .orig/compacted.json.
2. Khi gửi, chỉ nhóm của file đã bị đánh dấu mới có đường dẫn file kèm chỉ dẫn đọc file. Các nhóm khác không có đường dẫn, nên Claude không có lý do đọc file nào.
3. File theo dõi không cần đánh dấu: tiêu đề nhóm của nó luôn là đường dẫn file nguồn.

## 10. Title của tab trình duyệt

mdv ghép title với tên file đang mở, title đứng trước, ví dụ "sửa lỗi refund · 012-1702". Các tab của cùng một phiên vì thế đứng cạnh nhau.

1. Title mặc định là những từ đầu tiên trong prompt đầu tiên của phiên, tối đa 20 ký tự, cắt ở ranh giới từ.
2. Phiên chưa có prompt nào thì tạm dùng tên thư mục phiên. Hết lượt đầu tiên, mod đổi sang title lấy từ prompt.
3. Ô "Title" trong tab cho phép đặt title tuỳ ý, tối đa 60 ký tự. Để trống rồi Enter là quay về title mặc định.
4. Chạy /rename trong Claude Code thì title đổi theo tên phiên mới, tối đa 60 ký tự như ô Title. /rename có tham số thì lấy tham số; /rename không tham số (Claude Code tự đặt tên) thì mod đọc dòng custom-title cuối cùng trong transcript của phiên. Tên mới trùng title đang có thì mod không chạy lại mdv.
5. Title được lưu trong .orig/title.json, nên vẫn giữ sau khi mod nạp lại hoặc khi resume phiên.
6. Đổi title thì mod chạy lại mdv với --port <cổng cũ>, nên tab đang mở chỉ cần tải lại trang. Nếu cổng cũ bị chiếm, mdv chạy lại không kèm --port và tự chọn cổng khác.
7. mdv chưa hỗ trợ --title thì mod không truyền title, và tab thay ô Title bằng dòng "mdv cũ chưa có --title, cần markdown-explorer 0.1.15 trở lên".

## 11. Giao diện tab MDV

Tab MDV là một tab của dock, dải nằm phía trên ô nhập của Claude Code.

### Nhãn tab

1. Bình thường: MDV.
2. Có thứ chưa gửi: MDV kèm "N cmt" và biểu tượng ▲ màu vàng.
3. Lỗi: MDV kèm "off" và biểu tượng ✖ màu đỏ.

### Nội dung tab, từ trên xuống

1. Ô "Title:", điền sẵn title hiện tại, Enter để đổi.
2. Nút "Mở mdv": mở trình duyệt vào file câu trả lời mới nhất. Chưa có file nào thì mở trang gốc của mdv. mdv chưa có địa chỉ thì nút không làm gì.
3. Nút "Reload mdv", cùng hàng với nút "Mở mdv" (mục 4).
4. Nút "Gửi N comment", cùng hàng, chỉ hiện khi N lớn hơn 0.
5. Ô "Thêm file:", gợi ý "đường dẫn file .md", Enter để thêm.
6. Tối đa 5 file theo dõi, mỗi file một hàng: tên bản sao · trạng thái (đồng bộ, lệch bản gốc, mất bản gốc, hai trạng thái sau màu vàng), nút "Mở" mở đúng file đó trên mdv, nút "Bỏ". Nhiều hơn 5 file thì có dòng "+K file nữa trong thư mục files/".
7. Dòng chữ mờ: địa chỉ mdv · số file câu trả lời · thư mục phiên.

### Thao tác bằng bàn phím

alt+shift+a focus vào dock. Trong dock, Tab hoặc mũi tên trái phải chuyển giữa các phần tử, Enter bấm nút hoặc gửi ô nhập, Esc quay về ô nhập của Claude Code.

## 12. Lỗi và trạng thái bất thường

| Tình huống | Hành vi |
|---|---|
| Không có mdv trong PATH | Nhãn tab "off" màu đỏ. Nội dung tab là dòng lỗi màu đỏ, lệnh cài npm install -g markdown-explorer, link https://github.com/luytbq/markdown-explorer và nút Reload mdv để thử lại sau khi cài. Không ghi file, không gửi được comment. |
| mdv tắt giữa phiên | Tab vào trạng thái lỗi "mdv stopped: <200 ký tự cuối của output mdv>". Nút Reload mdv chạy lại mdv. |
| File nguồn của file theo dõi biến mất | Trạng thái mất bản gốc. Bản sao vẫn comment và gửi được, tin nhắn ghi rõ file gốc không còn. |
| File nguồn đổi trong lúc bản sao có comment chưa gửi | Trạng thái lệch bản gốc. Bản sao giữ nội dung cũ tới khi comment được gửi, sau đó nhịp đồng bộ kế tiếp đưa bản sao về nội dung mới. |

## 13. Giới hạn đã biết

1. Dòng nhận xét chung là quy ước của mod, mdv không biết tới nó. Sửa hoặc xoá dòng đó ở chế độ Edit thì comment ở đó bị gửi như comment thường, có quote. Comment trên đường kẻ phía trên dòng đó cũng bị gửi như comment thường.
2. Lượt của subagent không được ghi thành file câu trả lời.
3. Compaction chạy ngay sau khi tin nhắn đã gửi đi thì tin nhắn không có đường dẫn file. Claude sẽ không tìm được quote, và phải nói rõ là không tìm được rồi hỏi lại người dùng.
4. Mod nạp lại hoặc phiên khởi động lại thì mdv chạy với cổng mới, và tab trình duyệt cũ không còn dùng được.
5. Tab chỉ liệt kê 5 file theo dõi. Các file còn lại vẫn được đồng bộ và vẫn hiện trong thư mục files/ trên mdv.

## 14. Tab RDK

Tab RDK đứng ngay sau tab MDV và làm mọi việc của tab MDV ở các mục trên, nhưng chạy rdk (reviewdesk, bản kế nhiệm của mdv) thay cho mdv. Hai tab chạy song song trong giai đoạn chuyển từ mdv sang rdk; khi bỏ mdv thì xoá tab MDV và file hooks/tabs/mdv.tsx.

Khác biệt lớn nhất là comment. reviewdesk không ghi comment vào file được review mà giữ trong .reviewdesk/comments.md của thư mục phiên, kèm id, trạng thái và lịch sử trả lời. Tab RDK không đọc file đó: plugin Claude của reviewdesk chọn comment cần gửi và giữ sổ comment đã gửi. Tab chỉ còn tự tìm chỗ người dùng sửa thẳng trên trang, bằng cách so mỗi bản sao với bản gốc trong .orig như mục 8.

Hai tab độc lập hoàn toàn, mỗi tab có thư mục phiên, server, cổng, token và comment riêng:

| | Tab MDV | Tab RDK |
|---|---|---|
| Lệnh | mdv | rdk |
| Thư mục phiên | mdv-chat | rdk-chat |
| Biến môi trường token | MDV_TOKEN | REVIEWDESK_TOKEN |
| Plugin Claude | thư mục mdv-plugin của mod, truyền bằng --plugin | plugin claude có sẵn trong gói reviewdesk, bật một lần bằng rdk plugin enable claude, tab truyền --require-plugin claude |
| Tiền tố dòng yêu cầu trên stdout | mdv-plugin: | reviewdesk-plugin: |
| Tool cho Claude | mdv_add_file | rdk_add_file |
| Lệnh cài | npm install -g markdown-explorer | npm install -g reviewdesk |

1. Mỗi câu trả lời được ghi vào cả hai thư mục phiên. Một file .md do Write hoặc Edit ghi được thêm vào review của cả hai tab.
2. Plugin Claude nằm sẵn trong gói reviewdesk nên luôn khớp phiên bản với rdk đang chạy. Người dùng bật nó một lần bằng rdk plugin enable claude; mod không bao giờ tự sửa danh sách plugin của reviewdesk. Khi rdk trả lời --plugin-api, tab chạy rdk kèm --require-plugin claude và --plugin-opt claude.status=<file trạng thái>. Plugin chưa bật thì rdk dừng với dòng "plugin claude: not enabled; run rdk plugin enable claude": tab chạy lại rdk không kèm hai cờ đó và hiện dòng này, đúng như mục 8a bước 6.
3. Comment trên tab MDV và tab RDK là hai tập riêng. Tab RDK không bao giờ xoá comment: comment ở lại trong .reviewdesk/comments.md tới khi người dùng bấm Accept hoặc Reopen trên trang.
4. /rename đổi title của cả hai tab.
5. Gửi comment. Plugin ghi các comment cần gửi vào file batch-<id>.json cạnh file trạng thái rồi in dòng send-comments mang id đó. Tab đọc file batch một lần rồi xoá, dựng prompt gồm mỗi comment một dòng [id] "đoạn trích" -->, nội dung comment thụt lề bên dưới, lịch sử trả lời trong ngoặc, cùng các dòng - và + của chỗ sửa thẳng. Comment được nhóm theo file: câu trả lời thì ghi câu mở đầu của nó, file theo dõi thì ghi đường dẫn nguồn qua manifest. Plugin đánh dấu comment là đã gửi khi đọc thấy yêu cầu đó được nhận trong file trạng thái, nên prompt bị bỏ thì comment vẫn chờ gửi.
6. Nút Gửi N comment trên CLI. Số N là số comment plugin báo qua dòng pending cộng số file có chỗ sửa thẳng. Trường pendingComments trong file trạng thái chỉ đếm chỗ sửa thẳng, vì plugin tự cộng phần của nó. Bấm nút thì tab ghi một lệnh send vào danh sách calls của file trạng thái; plugin trả lời bằng một yêu cầu send-comments như khi bấm trên trang. Không có plugin thì nút chỉ gửi chỗ sửa thẳng.
7. Tool reviewdesk_resolve_comment(id, outcome, note) cho Claude ghi lại cách xử lý một comment: fixed, answered hoặc declined. Tab ghi một lệnh resolve vào calls rồi chờ dòng reply mang đúng id, tối đa 10 giây. Plugin chỉ nhận comment đã gửi cho Claude, ghi kết quả qua api.comments.resolve với người xử lý là claude, và trả lời ok hoặc lý do từ chối. Tool trả lại đúng câu đó cho Claude.
8. Comment gửi được cả khi Claude đang chạy một lượt: tab gửi prompt với wait: false, comment vào ngay lượt đó sau các tool call đang chạy, vì comment nói về thứ Claude đã viết và chờ hết lượt thì giữ chân người review. Prompt gõ trên trang vẫn bị từ chối khi đang chạy, vì nó có thể mở một việc đụng với việc của lượt. Phiên chờ người dùng trong CLI thì cả hai đều bị từ chối.
