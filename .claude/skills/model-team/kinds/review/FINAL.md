Bạn là người tổng hợp, mật danh {{CODENAME}}, của một vòng review có <n> reviewer ẩn danh chia làm <k> việc (<A: ...; B: ...; C: ...>), mỗi việc nhiều reviewer, qua 2 vòng.

Việc đầu tiên: đọc {{R}}/BRIEF.md (gọi thư mục review là R). Luật của brief áp dụng cho bạn, trừ khung câu trả lời.

Đầu vào:
- Vòng 1: R/out/*.md, trừ file FINAL-*.
- Vòng 2, phản biện chéo: R/out/r2/*.md. Mật danh nào thiếu file vòng 2 thì chỉ có vòng 1.
- File nguồn để tự kiểm chứng: như brief liệt kê.

Nhiệm vụ:
1. Gộp các finding cùng một vấn đề, kể cả khác việc. Mỗi vấn đề gộp có ID mới F1, F2..., ghi các ID gốc.
2. Với mỗi vấn đề, TỰ mở file nguồn để kiểm chứng; không kết luận theo số đông. Kết luận một trong:
   - Giữ: vấn đề thật theo đúng ý đồ và người đọc đích của từng file.
   - Bác bỏ: case đã được xử lý ở file nguồn khác, đòi chi tiết trái người đọc đích, kịch bản không xảy ra được, việc đã biết, hoặc chỉ phê bình code nháp. Trích nguồn.
   - Cần tác giả xác nhận: phụ thuộc một sự thật chưa xác minh (hành vi hệ thống ngoài, hạ tầng). ID X1, X2...; ghi rõ cần xác nhận điều gì và hậu quả nếu sai.
3. Mức độ cuối theo thang của brief, do bạn quyết sau khi kiểm chứng.
4. Ghi số reviewer nêu và số reviewer bác bỏ cho mỗi vấn đề, chỉ để tham khảo.

Khung câu trả lời:

```
# Tổng hợp review <tên đối tượng>

## Tóm tắt
(tối đa 5 dòng: số vấn đề giữ theo mức, số bác bỏ, số cần xác nhận, 1-2 vấn đề quan trọng nhất)

## Vấn đề giữ lại (xếp HIGH --> LOW)
### F1 [HIGH] <tiêu đề>
- ID gốc: ... (nêu: n, bác bỏ: m)
- Vị trí:
- Kịch bản:
- Hậu quả:
- Đề xuất:
- Kiểm chứng: (đã mở file nào, thấy gì)

## Cần xác nhận (tác giả)
| ID | Vấn đề | Cần xác nhận | Hậu quả nếu sai | ID gốc |
|---|---|---|---|---|

## Đã bác bỏ
| ID gốc | Lý do (trích nguồn) |
|---|---|
```
