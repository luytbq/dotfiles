# Quản lý bộ skill diagram-* (tắt tạm / gỡ / cài lại)

Bộ 11 skill `/diagram-*` được cài theo dạng **dùng thử**. Khi người dùng than phiền, mặc định
là **tắt tạm ở Mục 1**, không phải gỡ hẳn ở Mục 2. Chỉ gỡ khi người dùng nói rõ muốn gỡ.
Người dùng chê một skill cụ thể thì sửa hoặc tắt riêng skill đó, đừng đụng cả bộ.

Tài liệu này tự chứa đủ để gỡ mà không cần đọc thêm gì khác. Danh sách đường dẫn chính xác
nằm ở `MANIFEST.txt` cạnh file này.

---

## Mục 1 - Tắt tạm, không xoá file

Trong `~/.claude/settings.json`, đổi cả 11 giá trị trong khối `skillOverrides` từ
`user-invocable-only` thành `off`:

```bash
python3 - <<'EOF'
import json, io, collections
p='/home/luytbq/.claude/settings.json'
s=json.load(io.open(p,encoding='utf-8'), object_pairs_hook=collections.OrderedDict)
for k in list(s.get('skillOverrides', {})):
    if k.startswith('diagram-'): s['skillOverrides'][k]='off'
io.open(p,'w',encoding='utf-8').write(json.dumps(s, indent=2, ensure_ascii=False)+'\n')
print('đã tắt')
EOF
```

`off` ẩn skill khỏi cả model lẫn người dùng, tức slash command biến mất hoàn toàn. Không file
nào bị đụng tới. Bật lại: đổi ngược `off` thành `user-invocable-only`. Cần mở session mới thì
thay đổi mới có hiệu lực.

Ba giá trị hợp lệ:

| Giá trị | Model thấy | Người dùng gõ được |
|---|---|---|
| `user-invocable-only` | không | có (trạng thái đang cài) |
| `off` | không | không |
| `on` | có | có |

---

## Mục 2 - Gỡ hẳn

Chỉ xoá những gì có trong `MANIFEST.txt`. Không suy đoán thêm.

```bash
# 1. bỏ 11 key skillOverrides
python3 - <<'EOF'
import json, io, collections
p='/home/luytbq/.claude/settings.json'
s=json.load(io.open(p,encoding='utf-8'), object_pairs_hook=collections.OrderedDict)
ov=s.get('skillOverrides', {})
for k in [k for k in ov if k.startswith('diagram-')]: del ov[k]
if not ov: s.pop('skillOverrides', None)
io.open(p,'w',encoding='utf-8').write(json.dumps(s, indent=2, ensure_ascii=False)+'\n')
EOF

# 2-4. xoá file theo manifest
rm -rf /home/luytbq/.claude/skills/diagram-*
rm -f  /home/luytbq/.claude/agents/diagram-reviewer.md
rm -f  /home/luytbq/.claude/rules/diagram-routing.md
rm -rf /home/luytbq/.claude/diagram-kit

# 5. nếu đã commit vào dotfiles
dotfiles rm -r --cached .claude/skills/diagram-* .claude/agents/diagram-reviewer.md \
                        .claude/rules/diagram-routing.md .claude/diagram-kit
dotfiles commit -m "gỡ bộ skill diagram-*"
```

**TUYỆT ĐỐI KHÔNG xoá cả thư mục `~/.claude/rules/` hay `~/.claude/agents/`.** Cả hai dùng
chung với thứ khác: `agents/` còn chứa `Explore.md` và `code-reviewer.md` không thuộc bộ này.
Chỉ xoá đúng hai file mang tên `diagram-*`.

---

## Mục 3 - Toolchain, mặc định GIỮ LẠI

Gỡ bộ skill không kéo theo gỡ toolchain. Chỉ gỡ khi người dùng yêu cầu rõ.

| Thành phần | Lệnh gỡ | Ghi chú |
|---|---|---|
| `@mermaid-js/mermaid-cli` | `npm uninstall -g --prefix ~/.local @mermaid-js/mermaid-cli` | An toàn, chỉ bộ này dùng |
| `@dbml/cli` | `npm uninstall -g --prefix ~/.local @dbml/cli` | An toàn, chỉ bộ này dùng |
| `d2` | `curl -fsSL https://d2lang.com/install.sh \| sh -s -- --uninstall` | An toàn, chỉ bộ này dùng |
| `plantuml.jar` | nằm trong `diagram-kit/vendor/`, đã xoá ở Mục 2 | Không cần làm gì thêm |
| Chrome for Testing | `rm -rf ~/.cache/puppeteer` | **KHÔNG xoá.** Thư mục này có TRƯỚC khi cài bộ skill và chứa nhiều bản Chrome của công cụ khác |

Hai gói npm cài bằng `--prefix ~/.local` chứ không phải prefix mặc định `/usr`, vì prefix mặc
định cần sudo. Phải gỡ kèm đúng `--prefix ~/.local`, nếu không npm sẽ báo không tìm thấy gói.

---

## Mục 4 - Cài lại

Bản gốc chưa sửa: `~/Downloads/diagram-skills-package.zip` và thư mục giải nén
`~/Downloads/diagram-skills-package`. Mọi chỉnh sửa khi cài chỉ áp lên bản copy trong
`~/.claude`, nên bản trong Downloads vẫn dùng làm nguồn cài lại được.

Kế hoạch cài đầy đủ: `~/.claude/plans/c-th-m-c-download-diagram-skills-packag-synthetic-panda.md`.
Nếu file đó không còn, những điểm dưới đây đủ để dựng lại.

**Bố cục đích**

```
~/.claude/skills/diagram-*/     11 skill
~/.claude/agents/diagram-reviewer.md
~/.claude/rules/diagram-routing.md
~/.claude/diagram-kit/{rules,scripts,templates,vendor}/
```

`diagram-kit` phải nằm ngoài `~/.claude/rules/`. Thư mục `rules/` là memory surface được Claude
Code tự quét; 4 rule của gói không có frontmatter `paths:` nên đặt ở đó sẽ nạp 56KB vào mọi
session. Tên `diagram-kit` không nằm trong danh sách thư mục được quét nên nạp 0 byte.

**Quy tắc đổi tên**

Cả 11 skill mang tiền tố `diagram-`. Phải đổi ba thứ: tên thư mục, trường `name:` trong
frontmatter, và các tham chiếu chéo trong nội dung.

Khi thay tham chiếu chéo, chỉ chạm vào lời gọi slash-command. KHÔNG dùng sed thô trên `/bpmn`,
`/state`, `/erd`: chúng khớp cả những thứ không được đổi.

| Chuỗi trông giống tham chiếu | Thực chất là | Hậu quả nếu đổi nhầm |
|---|---|---|
| `</bpmn:incoming>`, `<bpmndi:` | namespace XML BPMN 2.0 | hỏng bộ sinh XML |
| `docs/{feature}/bpmn/` | thư mục output | skill ghi sai chỗ |
| `engine/bpmn-build.mjs` | tên file script | gọi script không tồn tại |
| `docs/_shared/activity.log` | đường dẫn file log | sai đường dẫn |
| `https://dbdiagram.io` | URL | hỏng link |

Pattern an toàn đã dùng (perl): chỉ khớp `/<tên>` khi ký tự đứng trước KHÔNG thuộc
`[A-Za-z0-9_/.<}-]` và ký tự đứng sau KHÔNG thuộc `[A-Za-z0-9_/:-]`.
Loại hẳn `skills/diagram-bpmn/engine/*.mjs` ra khỏi phạm vi thay thế.

**Đường dẫn phải thành tuyệt đối**

Gói gốc viết cho workspace nên dùng đường dẫn tương đối theo thư mục làm việc. Ở user level
phải đổi hết sang tuyệt đối: `@../../rules/` thành `@$HOME/.claude/diagram-kit/rules/`,
`@../../../_templates/` thành `@$HOME/.claude/diagram-kit/templates/`,
`node .claude/scripts/mermaid-verify.mjs` thành `node $HOME/.claude/diagram-kit/scripts/...`.
Đường dẫn output `docs/{feature}/...` thì GIỮ tương đối.

**Hai bản vá bắt buộc**

Gói giả định Chrome nằm ở `~/.puppeteer-cache`, nhưng `npx puppeteer browsers install chrome`
ghi vào `~/.cache/puppeteer`. Phải vá chỗ dò Chrome ở cả hai nơi:

- `diagram-kit/scripts/mermaid-verify.mjs`, hàm `findChrome`
- `skills/diagram-d2-activity/render.sh`, khối `--png`. Ở đây `find` trên thư mục không tồn tại
  trả non-0 và `set -e` giết script trước khi kịp fallback, nên cần `|| true`.

**PlantUML chạy local**

Hai `render.sh` của `diagram-usecase-diagram` và `diagram-activity-swimlane` gốc gọi
`plantuml.com` qua HTTP. Đã đổi sang `java -jar $HOME/.claude/diagram-kit/vendor/plantuml.jar`.
PlantUML vẽ thông báo lỗi thành ảnh và vẫn thoát code 0, nên phải grep `"Syntax Error"` trong
SVG sinh ra chứ không chỉ tin exit code.
