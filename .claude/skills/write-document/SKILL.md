---
name: write-document
description: Rules for writing any standalone document that has a reader - proposals, reports, handover docs, explanatory articles, personal notes, research notes. Covers identifying the reader before writing, terminology discipline, linear-reading order, sourcing of numbers, and Vietnamese prose quality. Use automatically before starting to draft, outline, or plan a document (load it before agreeing on structure, not once the file is being written), and whenever creating or editing a prose document file (.md, .txt, .docx source), or when the user says viết tài liệu, viết đề xuất, viết báo cáo, viết ghi chép, soạn tài liệu. Do not use for chat replies, code comments, or commit messages.
---

# Viết tài liệu

Mọi lỗi mà skill này chặn đều là một lỗi: rò rỉ bối cảnh của người viết sang trang giấy của người đọc. Người viết vừa đi qua một quá trình tìm hiểu dài, người đọc thì không, nhưng người viết không còn nhớ điều đó nữa. Tên thư viện rò ra vì vừa đọc tài liệu thư viện. Một mục nằm sai chỗ vì trong đầu người viết nó đã có mặt từ lâu. Con số rò ra vì vừa chạy lệnh đếm.

## Phạm vi

Áp dụng cho: file văn bản đứng độc lập, có người đọc, được đọc chứ không được trả lời. Tài liệu đề xuất, báo cáo, tài liệu bàn giao, bài viết giải thích, ghi chép cá nhân, file notes và research.

Không áp dụng cho: prose trả lời trong chat, comment trong code, commit message. Ba loại này sống cạnh bối cảnh nên có luật riêng, ngược chiều với luật ở đây.

Không áp dụng cho thư và email. Tài liệu được đọc, thư được trả lời: thư tối ưu cho việc người nhận bám vào từng ý mà trả lời, nên nó phá luật thứ tự trình bày và luật thuật ngữ một cách chính đáng. Bản thảo thư nằm trong một tài liệu là artifact: nó tuân luật của nơi nó sẽ tới, không tuân luật của tài liệu chứa nó. Việc của tài liệu chứa chỉ là làm người duyệt hiểu được mình đang duyệt cái gì. Vùng ngoại lệ bắt đầu từ tiêu đề của mục chứa bản thảo, không lan ngược lên các đoạn phía trên.

## Bước 1: chốt người đọc trước khi viết dòng đầu tiên

Viết bốn ý sau rồi chờ user duyệt. Chưa duyệt thì chưa viết.

1. Người đọc là ai.
2. Họ đã biết gì trước khi mở tài liệu.
3. Sau khi đọc họ phải làm gì.
4. Cái gì không được đưa vào.

Cùng lượt đó, đưa dàn ý: danh sách tiêu đề mục theo thứ tự, mỗi mục một dòng nói nó trả lời câu hỏi gì của người đọc. Duyệt cả bốn ý lẫn dàn ý rồi mới viết. Sắp lại thứ tự mục sau khi đã viết đầy đủ tốn hơn nhiều so với sửa một danh sách tiêu đề.

Hỏi một lần cho một tài liệu. Trong cùng phiên thì nhớ, không hỏi lại ở các lượt sau.

Bỏ bước này với file ghi chép trung gian (notes, research, handoff): người đọc mặc định là phiên sau của chính mình. Các luật cố định bên dưới vẫn áp.

Ba luật điều chỉnh suy thẳng từ bốn ý: ý 2 quyết định mức thuật ngữ, ý 4 quyết định thông tin được phép nói, ý 3 quyết định độ sâu và độ dài.

## Luật cố định

### Thuật ngữ

Mọi thuật ngữ phải được giải thích trước khi dùng, hoặc ngay tại lần dùng đầu tiên. Bảng khái niệm đầu tài liệu là một cách làm, hợp khi tài liệu dài và thuật ngữ dùng lại nhiều lần; tài liệu ngắn thì giải thích tại chỗ gọn hơn. Không bắt buộc có bảng.

Người đọc không cùng vốn từ thì không nhắc tên thư viện, tên API, tên công cụ, tên file, tên bảng, tên cột. Buộc phải nhắc tới một cơ chế thì mô tả bằng việc nó làm, không bằng tên của nó.

Người đọc cùng vốn từ kỹ thuật thì ngược lại: gọi đúng định danh như trong code và dữ liệu (schema.table.column, giá trị state, tên service, merchant id, payment id), không dịch, không diễn giải sang từ thường. Bản dịch tạo ra một tên thứ hai, người đọc phải đoán nó trỏ vào đâu: "mã băm" là cột nào, "vault" là service nào, "đánh dấu xoá" là giá trị state nào. Chọn một cách viết cho mỗi định danh và giữ nó suốt tài liệu, kể cả cách viết hoa.

Đầu mục bảng và tiêu đề để tiếng Việt. Giữ nguyên tiếng Anh chỉ khi đó là tên riêng người đọc sẽ gặp lại nguyên văn ở nơi khác.

### Tham chiếu phải tự đứng được

Không trỏ bằng vị trí hay thứ tự: "phương án trên", "cách đầu", "như đã nói". Gọi đúng tên thứ đang nói tới. Phép tính và quan hệ giữa các nhóm viết thành câu đủ chủ ngữ vị ngữ, không viết tắt kiểu "345 trừ nhóm N2". Mỗi ô bảng là một mệnh đề đọc riêng vẫn hiểu: "không đổi" trong cột so sánh có thể hiểu là "giống bên kia" hoặc "không bị đổi", nên viết hẳn ra.

### Chỉ viết điều có nguồn

Mỗi điều kiện, ràng buộc, rủi ro hay việc cần quyết định trong tài liệu phải có nguồn: code, dữ liệu, tài liệu chính thức hoặc user. Giả định về nghiệp vụ, về hành vi giao diện, về trách nhiệm của bên khác thì xác minh trước khi viết. Không xác minh được thì hỏi user, không đưa vào tài liệu để người đọc tự gỡ. Một điều kiện giả định nằm trong tài liệu sẽ kéo theo các mục khác dựa vào nó.

User bác một giả định thì rà cả tài liệu tìm mọi chỗ dựa trên giả định đó, gồm cả mục chỉ tồn tại vì nó, không chỉ sửa chỗ được chỉ ra.

### Mô tả luồng xử lý cụ thể tới mức kiểm tra được

Với người đọc kỹ thuật, mỗi bước của một luồng ghi: bên nào gọi bên nào, endpoint, các trường chính trong body, dữ liệu đọc từ đâu hay ghi vào đâu (schema.table.column), kèm giá trị mẫu khi có. Câu kiểu "TSP tra lại giao dịch, lấy dữ liệu thẻ" chưa phải là mô tả, người đọc không kiểm tra được nó với code.

### Đọc tuyến tính

Người đọc đọc từ trên xuống và không có mặt trong cuộc trò chuyện tạo ra tài liệu. Mỗi mục chỉ được dùng khái niệm đã xuất hiện trước đó.

Nội dung chỉ áp dụng cho một nhánh thì đặt trong nhánh đó, không đặt ở phần chung phía trên.

Gom nội dung theo câu hỏi người đọc đang có, và đặt tiêu đề bằng chính câu hỏi đó, thay vì đổ ra một danh sách phẳng.

Khi mô tả thứ chạy bên trong sản phẩm của bên khác, nói rõ phần nào của ai trước khi mô tả nội dung.

### Nguồn gốc số liệu

Con số về thực trạng mà tự đo được (đếm thư mục, đếm bản ghi, đo dung lượng) mặc định là chưa xác minh. Hai lựa chọn: hỏi user trước khi viết, hoặc ghi kèm cách đo ngay tại chỗ. Không viết trần như một sự thật.

Số lấy từ user hoặc từ tài liệu chính thức thì viết trần, kèm nguồn nếu người đọc cần tra lại.

Mã hồ sơ, mã ticket, mã task chỉ xuất hiện ở chỗ nó đóng vai định danh: bảng thông tin, hoặc nội dung gửi ra ngoài cần tra cứu. Trong prose gọi bằng lời. Tên file cũng vậy: cấm trong prose, trừ khi nó là định danh người nhận cần tới, ví dụ tên file đính kèm.

Luật này áp cho người viết, không dùng được để review tài liệu của người khác. Nhìn vào một con số viết trần thì không phân biệt được tác giả đã hỏi rồi hay chưa hỏi. Review tài liệu người khác thì hỏi tác giả, đừng suy ra vi phạm từ hình thức trình bày.

### Cắt phần không phục vụ người đọc

Trước khi giữ một đoạn, hỏi: người đọc cần đoạn này để làm việc ở ý 3 không. Không thì cắt. Tài liệu dài không chứng minh là đã làm kỹ, nó chỉ làm loãng chỗ người đọc thật sự phải đọc.

### Văn phong

Tiếng Việt: xem [references/vietnamese.md](references/vietnamese.md).

Ngôn ngữ khác: các luật cố định phía trên vẫn áp, riêng phần văn phong thì không có luật, viết theo chuẩn thông thường của ngôn ngữ đó.

## Bước cuối: tự kiểm

Chạy cả hai phần, không bỏ phần nào.

Quét được bằng máy. Mọi dòng khớp là nghi vấn cần xem lại, không phải vi phạm chắc chắn.

```
# đếm hộ người đọc, chỉ bắt ở tiêu đề, nhãn ảnh, câu dẫn
grep -nEi '^#{1,6} .*\b(hai|ba|bốn|năm) |^!\[[^]]*\b(hai|ba|bốn|năm) |^\*\*[^*]*\b(hai|ba|bốn|năm) [^*]*\*\*$|\b(hai|ba|bốn|năm) (lý do|việc|cách|dạng|trạng thái|bước|điều|hạng mục)[^.]*:$' FILE

# tính từ vật lý gắn danh từ trừu tượng
grep -nEi '(giá trị|lập luận|rủi ro|lợi ích|hồ sơ|phương án|chi phí|bối cảnh)[^.,;]{0,25}\b(mỏng|dày|nặng|cứng)\b|\b(mỏng|dày|nặng|cứng)\b[^.,;]{0,25}(giá trị|lập luận|rủi ro|lợi ích|hồ sơ|phương án|chi phí)' FILE

# tên file, tên hàm, tên bảng dữ liệu
grep -nE '[A-Za-z_]+\.(java|go|ts|py|sql|json|xml)\b|\b[a-z]+_[a-z]+\(|\btb_[a-z_]+' FILE
```

Đừng nới rộng các mẫu trên. Bắt tính từ vật lý bằng chính tính từ đó thay vì bằng cặp tính từ với danh từ sẽ bắt "khô" trong "không" và cho ra hàng chục dòng vô can, và người đọc kết quả sẽ bỏ qua cả bộ quét.

Cộng thêm, phải tự nhìn chứ không quét được: mã hồ sơ và mã ticket. Liệt kê mọi chỗ chúng xuất hiện rồi xác nhận từng chỗ đang đóng vai định danh, không phải đang được gọi tên trong prose.

Phải đọc lại mới thấy: đọc từng mục theo đúng thứ tự và tự hỏi người chưa đọc phần trước có hiểu mục này không. Những lỗi nặng nhất đều thuộc loại này và không quét được.

### Review bằng người đọc không có bối cảnh

Người viết không tự thấy được thuật ngữ mình chưa định nghĩa, vì trong đầu họ nó đã rõ. Chỉ người đọc không có bối cảnh mới thấy. Vì vậy, sau mỗi lần viết mới hoặc viết lại lớn (file mới, sắp lại cấu trúc, viết lại cả một mục) và trước khi báo user, giao một subagent review:

- Subagent mới, không kế thừa phiên, dùng model tầm trung. Nó chỉ nhận đường dẫn file, bốn ý về người đọc, và danh sách quyết định user đã chốt (thứ tự mục, cách gọi định danh, mục đã cắt). Đây là ràng buộc: không đề xuất ngược lại.
- Nó đọc từ trên xuống như người đọc thật và không sửa file. Nó trả về danh sách điểm đánh số, mỗi điểm gồm câu hiện tại, vì sao khó hiểu và cách sửa.
- Người viết sửa các điểm hợp lệ rồi mới báo user. Trong báo cáo nêu những điểm không sửa và lý do.

Sửa nhỏ (đổi một từ, sửa một ô bảng) thì không cần review.
