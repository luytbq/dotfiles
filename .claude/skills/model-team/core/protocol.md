# Giao thức chung và cách thêm loại công việc

Mọi loại công việc chạy trên cùng một khung 3 vòng: vòng 1 làm độc lập, vòng 2 phản biện chéo
trong cùng việc, một lượt tổng hợp tự kiểm chứng. gen-data.py và trang quan sát chỉ hiểu giao
thức dưới đây; một loại công việc đổi từ ngữ thoải mái nhưng giữ đúng cấu trúc.

## Giao thức đầu ra

Vòng 1, mỗi mục (finding, mệnh đề, phương án...) mở đầu bằng một heading:

```
### <mật danh>-<số> [<nhãn>] <tiêu đề>
```

Nhãn lấy từ danh sách tags của kind.json; nhãn đầu danh sách là quan trọng nhất.

Vòng 2, hai bảng, heading bắt đầu đúng bằng "## Đánh giá" và "## Xét lại", cột đầu là ID:

```
## Đánh giá <mục> của thành viên khác
| ID | Kết luận | Nhãn đề xuất | Lý do |

## Xét lại <mục> của tôi
| ID | Quyết định | Lý do |
```

Cột Kết luận mở đầu bằng một trong bốn từ của verdicts trong kind.json (agree, adj, rej, dup).
Mục mới ở vòng 2 có ID dạng <mật danh>-N-<số>.

Tổng hợp:

```
## Tóm tắt
### F1 [<nhãn>] <tiêu đề>     (các mục giữ lại, mỗi mục có dòng "- ID gốc: ...")
## Cần xác nhận ...
| ID | Vấn đề | Cần xác nhận | Hậu quả nếu sai | ID gốc |
## Đã bác bỏ
| ID gốc | Lý do |
```

## Thêm một loại công việc

Tạo kinds/<tên>/ với:

1. kind.json:
   - title: tiền tố tiêu đề trang, ví dụ "Review";
   - item: tên một mục, ví dụ "finding";
   - tags: danh sách nhãn, quan trọng nhất đứng đầu;
   - verdicts: từ cho bốn loại kết luận vòng 2 (agree, adj, rej, dup);
   - groups: tên ba nhóm của bản tổng hợp (kept, confirm, rejected);
   - perm: quyền mặc định, read hoặc full.
2. KIND.md: dùng khi nào, đầu vào cần gom, có chụp nguồn không, gợi ý chia việc.
3. BRIEF.md, JOB.md, R2.md, FINAL.md: template theo giao thức trên. BRIEF không viết luật chung
   và luật quyền: init.sh tự nối core/rules.md vào cuối.

Sao chép một loại có sẵn rồi sửa là nhanh nhất. Loại mới cần một lần chạy thật trước khi
coi là dùng được; ghi trạng thái đó ở đầu KIND.md.
