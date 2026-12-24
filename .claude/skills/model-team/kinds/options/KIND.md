# Loại công việc: phương án

Trạng thái: chưa chạy thật. Lần đầu dùng thì chạy thử với một bài toán nhỏ, sửa template theo kết
quả, rồi cập nhật dòng này.

Dùng khi: bài toán đã rõ nhưng chưa chọn cách giải, và muốn nhiều họ model đề xuất độc lập rồi đấu
với nhau. Bạn biết phương án nào thắng trước khi biết model nào nghĩ ra nó.

Đầu ra: mỗi thành viên đề xuất 1-3 phương án, tự chấm MẠNH / ĐƯỢC / YẾU theo tiêu chí trong brief.
Vòng 2 thử phá phương án của người khác. Tổng hợp xếp hạng, ghép ý hay giữa các phương án.

Quyền mặc định: read (phương án trên giấy). Chọn full khi muốn thành viên dựng prototype hay chạy
benchmark trong thư mục làm việc riêng; khi đó tiêu chí trong brief phải đo được, và mục Bằng
chứng của mỗi phương án ghi lệnh đã chạy, số đo. Lưu ý code dễ lộ model hơn văn bản.

## Đầu vào cần gom

1. Bài toán và ràng buộc cứng (công nghệ, hạn, thứ không được đụng).
2. Tiêu chí chấm và thứ tự ưu tiên giữa chúng.
3. Phương án đã biết hoặc đã loại, kèm lý do, để đội không đề xuất lại.

Chụp nguồn: khi có tài liệu yêu cầu hay thiết kế hiện tại cần bám theo.

## Chia việc

- Thường một việc: cả đội cùng giải một bài toán, vòng 2 so phương án của nhau.
- Bài toán có nhiều phần độc lập: mỗi việc một phần.
- Muốn đa dạng hơn: mỗi việc ép một hướng khác nhau (ví dụ A tối giản, B dùng hạ tầng có sẵn,
  C không giới hạn), rồi một lượt tổng hợp chung cho mọi việc.
