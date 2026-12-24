# Brief chung cho reviewer - <tên đối tượng review>

Thư mục review (gọi tắt R): {{R}}

<!-- Phiên điều phối điền các mục có dấu <...>, xoá mọi comment HTML trước khi chạy.
     Mục "Khung câu trả lời" giữ nguyên cấu trúc: gen-data.py đọc đúng định dạng này.
     Luật chung và luật quyền do init.sh nối vào cuối file, không viết ở đây. -->

## Bối cảnh

<3-8 dòng: hệ thống là gì, vấn đề cần giải quyết, giải pháp đang được review tóm trong vài câu.
Reviewer không có lịch sử chat, CLAUDE.md hay memory: mọi thuật ngữ riêng phải giải thích ở đây.>

## Nguồn quyết định (chỉ các file này)

Đều là bản chụp trong R/src, không phải file gốc:

1. <R/src/... - nội dung là gì>

Mỗi file nhắm một người đọc, nên mức chi tiết khác nhau CÓ CHỦ Ý:

- <file>: cho <người đọc>. <Cố ý không ghi gì, ví dụ case ngoại lệ hiếm.>

Hệ quả cho review:

- Một case không có ở file này KHÔNG phải lỗi nếu file nguồn khác đã xử lý, hoặc nếu nó là chi
  tiết triển khai hợp lý không đổi hành vi bên ngoài.
- Chỉ báo "thiếu" khi case đó không được xử lý ở BẤT KỲ file nguồn nào VÀ hậu quả là thật.
- Đừng đề xuất thêm chi tiết vào một file chỉ vì nó chưa chi tiết như file nhắm người đọc khác.
- Không phê bình văn phong, layout, màu sắc, chính tả.

## Không phải nguồn quyết định

- <file có thể lỗi thời: KHÔNG đọc.>
- <danh sách việc đã biết (todo): đọc để không báo lại; chỉ báo nếu mục đó đi ngược file nguồn.>
- <file sự thật đã xác minh: dùng làm bằng chứng, không phải thiết kế.>
- Code, chỉ mở khi cần xác minh một giả định cụ thể; lệch giữa code nháp và thiết kế không phải
  finding: <đường dẫn repo, ghi rõ nhánh hiện tại có thể không phải bản chính>.
- Không đọc bất kỳ file nào khác trong R ngoài các file nêu ở brief và prompt của bạn.

## Thang mức độ

- HIGH: <hậu quả nghiêm trọng, không tự phục hồi, theo miền của đối tượng: mất dữ liệu, sai tiền,
  lỗ bảo mật, người dùng mất chức năng lâu dài...>
- MEDIUM: lỗi tạm, phục hồi được nhưng tốn công, hoặc mâu thuẫn giữa các file nguồn khiến người
  làm theo sẽ làm sai.
- LOW: còn lại.

## Luật của việc review

- Mỗi finding có ID dạng <mật danh>-<số>, và đủ: mức độ (HIGH / MEDIUM / LOW), vị trí (file + mục
  hoặc dòng, hoặc id ô sơ đồ), kịch bản cụ thể dẫn tới hậu quả, hậu quả, đề xuất ngắn. Không dựng
  được kịch bản cụ thể thì không phải finding, đưa vào mục Câu hỏi.
- Trước khi ghi một finding, tự hỏi: case này đã được xử lý ở file nguồn khác chưa? Mức chi tiết
  thiếu có phải do người đọc đích của file đó không? Nếu có, bỏ.

## Khung câu trả lời

```
# <mật danh> - <tên việc>

## Findings
### <mật danh>-1 [HIGH|MEDIUM|LOW] <tiêu đề ngắn>
- Vị trí:
- Kịch bản:
- Hậu quả:
- Đề xuất:

## Câu hỏi
1. ...

## Đã thử, thiết kế đứng vững
1. ...
```
