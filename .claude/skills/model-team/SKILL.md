---
name: model-team
description: Tổ chức một đội agent nhiều họ model (Claude Opus, opencode model free, agy Gemini) làm cùng một việc rồi phản biện nhau - review, nghiên cứu, đề xuất phương án, hoặc loại công việc tự định nghĩa. Vòng 1 làm độc lập, vòng 2 phản biện chéo, một lượt tổng hợp tự kiểm chứng, kèm trang quan sát timeline và luồng phản biện. Thành viên làm việc dưới mật danh để không ai, kể cả phiên điều phối, chấm theo tên model. Quyền của thành viên (chỉ đọc, hay được chạy shell và gọi server) do caller chọn. Dùng khi user nói agent team, đội agent, team review, phản biện thiết kế hay giải pháp, cho các model review lẫn nhau, nhiều model cùng nghiên cứu, nhiều model đề xuất phương án rồi đấu với nhau.
---

# Đội agent nhiều họ model

Skill có hai tầng:

1. Lõi, file này cùng core/ và scripts/: cách tổ chức đội. Không biết gì về nội dung công việc.
2. Loại công việc, kinds/: mỗi loại định nghĩa đầu vào, khung đầu ra, luật vòng 2, luật tổng
   hợp, quyền mặc định.

| Loại | Dùng khi | Trạng thái |
|---|---|---|
| [review](kinds/review/KIND.md) | phản biện đối tượng đã viết ra: thiết kế, tài liệu, thay đổi code | đã chạy thật |
| [research](kinds/research/KIND.md) | trả lời một câu hỏi bằng bằng chứng, đối chiếu nhiều nguồn | chưa chạy thật |
| [options](kinds/options/KIND.md) | đề xuất phương án độc lập rồi đấu với nhau | chưa chạy thật |

Loại mới: theo [core/protocol.md](core/protocol.md).

## Nguyên tắc của lõi

1. Mỗi việc giao cho ít nhất 2 họ model; mặc định 3: claude-opus, opencode, agy.
2. Ẩn danh: thành viên làm việc dưới mật danh, phiên điều phối không biết mật danh nào là
   model nào. Mọi lượt chạy qua scripts/run-team.sh, không qua tool Agent (Agent lộ model). Không đọc thư mục R-sealed, chỉ đọc stdout OK/FAIL của script.
3. Caller chọn quyền cho cả lần chạy:
   - read (mặc định của đa số loại): chỉ đọc file;
   - full: chạy shell, gọi server, ghi file trong thư mục riêng R/work/<mật danh>.
   Chọn full thì hỏi user trước, và nêu rõ trong brief được gọi server nào, cấm gì.
4. Báo kết quả theo mật danh. User tự mở mật danh bằng ô dán mapping trong trang quan sát.

## Quy trình

K là thư mục skill này. R là thư mục làm việc chung, đặt trong scratchpad; R-sealed nằm cạnh R.

1. Chọn loại công việc, đọc KIND.md của loại đó: đầu vào cần gom, có chụp nguồn không, cách
   chia việc. Gom đầu vào, hỏi user phần còn thiếu.
2. Dựng R bằng init.sh, với loại, quyền, và --src nếu loại đó cần chụp nguồn. Ghi repo được
   đọc vào R/repos.txt.
3. Viết đề:
   - R/BRIEF.md: điền mọi chỗ trong ngoặc nhọn, xoá comment HTML. Luật chung và luật quyền đã
     được nối sẵn ở cuối.
   - Mỗi việc một prompt R/prompts/A.md, B.md... chép từ R/prompts/JOB.md; tên job chỉ chữ và số.
   - Điền R/prompts/FINAL.md và R/meta.json (title, jobs).
4. Xem quota thật bằng quota-axi --max-age 5m. Họ nào đã cạn thì bỏ khỏi đội bằng biến
   MODELS (ví dụ MODELS="claude-opus opencode"), miễn còn ít nhất 2 họ. Trình kế hoạch cho
   user duyệt trước khi chạy: loại, quyền, các việc, mục đích, họ model, quota còn lại.
5. Chạy thử job T: cả 3 phải OK. Chuyển R/out/T-* và R/work/T-* vào R-sealed/discarded/ mà
   không đọc.
6. Nếu có chụp nguồn: trước mỗi vòng chạy md5sum -c trên R/src/SNAPSHOT.md5. Lệch nghĩa là file
   gốc đã đổi: báo user, hỏi chụp lại hay giữ bản cũ.
7. Vòng 1: mỗi job một lệnh, chạy nền, các job NỐI TIẾP nhau vì hạn mức free của opencode tính
   chung theo token.
8. Vòng 2: mỗi job một lệnh --round2 với R/prompts/R2.md.
9. Tổng hợp: job FINAL (chỉ Opus, vẫn qua script).
10. Báo user: chỉ đọc mục Tóm tắt và tiêu đề các mục của R/out/FINAL-*.md. Nói rõ bản tổng hợp
    chưa được phiên điều phối kiểm chứng, trừ khi đã tự mở nguồn kiểm tra các mục quan trọng.
11. Trang quan sát, xem mục dưới.

```sh
K=~/.claude/skills/model-team/scripts
$K/init.sh $R review [--perm read|full] [--src <file>...]
$K/run-team.sh $R T $R/prompts/T.md
$K/run-team.sh $R A $R/prompts/A.md           # vòng 1, lặp cho từng job
$K/run-team.sh $R --round2 A $R/prompts/R2.md # vòng 2, lặp cho từng job
$K/run-team.sh $R FINAL $R/prompts/FINAL.md
python3 $K/gen-data.py $R
```

## Lượt lỗi

- Script in "mật danh FAIL (lý do)". Chạy lại riêng các mật danh đó bằng biến ONLY="A-Lam B-Do".
- Hết hạn mức opencode free: đổi model free khác bằng biến OPENCODE_MODEL (xem danh sách bằng
  opencode models | grep free), hoặc chờ. Báo user rằng lý do "hết hạn mức" làm lộ các mật
  danh đó là harness free.
- "trả lời rỗng": harness bị từ chối một tool, thường là shell khi quyền là read; sửa prompt
  hoặc đổi quyền.
- Thiếu vòng 2 của một mật danh thì FINAL vẫn chạy được; ghi rõ trong báo cáo.

## Trang quan sát

1. gen-data.py dựng R/viz/data.json: chỉ có mật danh, giờ chạy lấy từ R-sealed/runs.tsv (file
   này không có cột model), nhãn và từ ngữ lấy từ R/kind.json.
2. Xem local bằng python3 -m http.server trong R/viz, hoặc publish thành Claude artifact: đọc
   guide topic pages của claude-artifacts trước lần publish đầu của session, rồi publish_files
   với index.html và data.json. Chạy thêm vòng thì dựng lại data.json và republish đúng slug.
3. Trang có: timeline lượt chạy, luồng tin phản biện vòng 2, ma trận ai đánh giá ai, số phận
   từng mục trong bản tổng hợp, điểm từng mật danh, ô dán R-sealed/mapping.tsv để user tự gắn
   tên model (chỉ trong trình duyệt, không lưu).
