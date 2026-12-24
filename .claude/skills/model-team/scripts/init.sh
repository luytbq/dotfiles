#!/usr/bin/env bash
# Dựng thư mục làm việc chung R và thư mục niêm phong R-sealed cho một lần chạy đội.
#
# Dùng: init.sh <R> <kind> [--perm read|full] [--src <file>...]
#   kind: tên thư mục trong kinds/ (review, research, options...).
#   --perm: quyền của thành viên cho cả lần chạy; mặc định lấy perm trong kind.json.
#           Ghi vào R/perm; luật quyền tương ứng được nối vào cuối R/BRIEF.md.
#   --src: chụp các file vào R/src và ghi md5 của bản GỐC vào R/src/SNAPSHOT.md5, để kiểm tra
#          trước mỗi vòng bằng md5sum -c (lệch nghĩa là file gốc đã bị sửa).
set -eu
[[ $# -ge 2 ]] || { sed -n '2,11p' "$0"; exit 2; }
K="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$1"; R="$(cd "$1" && pwd)"; kind="$2"; shift 2
KD="$K/kinds/$kind"
[[ -f "$KD/kind.json" ]] || { echo "không có loại công việc: $kind (có: $(ls "$K/kinds" | tr '\n' ' '))" >&2; exit 2; }
[[ -z "$(ls -A "$R")" ]] || { echo "R không rỗng: $R" >&2; exit 2; }
perm="$(python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1])).get("perm","read"))' "$KD/kind.json")"
src=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --perm) perm="$2"; shift 2 ;;
    --src) shift; while [[ $# -gt 0 && "$1" != --* ]]; do src+=("$1"); shift; done ;;
    *) echo "tham số lạ: $1" >&2; exit 2 ;;
  esac
done
[[ "$perm" == read || "$perm" == full ]] || { echo "--perm chỉ nhận read hoặc full" >&2; exit 2; }

mkdir -p "$R"/{prompts,out/r2,viz} "$R-sealed/raw"
for f in "${src[@]}"; do
  mkdir -p "$R/src"; cp -p "$f" "$R/src/"
  md5sum "$(realpath "$f")" >> "$R/src/SNAPSHOT.md5"
done
echo "$perm" > "$R/perm"
cp "$KD/kind.json" "$R/kind.json"
{ sed "s#{{R}}#$R#g" "$KD/BRIEF.md"
  python3 -I -c 'import sys; print(open(sys.argv[1]).read().replace("{{PERM_RULE}}", open(sys.argv[2]).read().rstrip()))' \
    "$K/core/rules.md" "$K/core/perm-$perm.md"
} > "$R/BRIEF.md"
for t in JOB R2 FINAL; do sed "s#{{R}}#$R#g" "$KD/$t.md" > "$R/prompts/$t.md"; done
sed "s#{{R}}#$R#g" "$K/core/T.md" > "$R/prompts/T.md"
cp "$K/viz/index.html" "$R/viz/"
printf '# Mỗi dòng một repo thành viên được đọc (đường dẫn tuyệt đối)\n' > "$R/repos.txt"
printf '{"title": "", "intro": "", "jobs": {}}\n' > "$R/meta.json"
echo "R=$R"
echo "SEALED=$R-sealed (không đọc)"
echo "kind=$kind perm=$perm src=${#src[@]} file"
