# Chọn lệnh vẽ sơ đồ

Bộ 11 lệnh `/diagram-*` chỉ chạy khi người dùng tự gõ. Model không gọi được, nên khi người
dùng muốn một sơ đồ mà chưa gõ lệnh, hãy **gợi ý đúng lệnh cho họ gõ** thay vì tự vẽ.

| Cần vẽ gì | Gợi ý lệnh |
|---|---|
| Ai gọi ai theo thời gian (login, thanh toán, webhook, OAuth) | `/diagram-sequence` |
| Quy trình có nhánh quyết định, 1-2 vai, cần nhúng inline vào .md | `/diagram-activity` |
| Quy trình đa vai trò, nhiều tương tác chéo lane | `/diagram-activity-swimlane` |
| Quy trình cần chuẩn OMG để import Camunda/Bizagi | `/diagram-bpmn` |
| Vòng đời một entity nhiều trạng thái (Order, Account) | `/diagram-state` |
| Data model nhúng inline cho người đọc tài liệu | `/diagram-erd` |
| Data model hình đẹp đứng riêng cho slide/export | `/diagram-d2-erd` |
| Schema bàn giao dev, export SQL, import dbdiagram.io | `/diagram-dbdiagram` |
| Flow nhiều nhánh cần hình đẹp, không cần lane thật | `/diagram-d2-activity` |
| Kiến trúc hệ thống, service/DB/dịch vụ ngoài lồng nhau | `/diagram-d2-architect` |
| Phạm vi hệ thống: actor + use case, include/extend | `/diagram-usecase-diagram` |

Đầu vào của cả 11 lệnh là **mô tả nghiệp vụ bằng lời**, không phải mã nguồn. Chúng không ràng
buộc mũi tên với `file:line`. Cần sơ đồ chứng minh được từ mã nguồn thì đây không phải công cụ
đúng — dùng `swimlane-flow` hoặc đọc mã rồi vẽ tay.

Phân vân giữa các lệnh cùng họ: đọc `~/.claude/diagram-kit/rules/diagram-selection.md`.

Muốn tắt tạm hoặc gỡ hẳn bộ này: đọc `~/.claude/diagram-kit/MANAGE.md`.
