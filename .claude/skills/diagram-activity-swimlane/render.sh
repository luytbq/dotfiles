#!/usr/bin/env bash
# render.sh — compile 1 file .puml (activity swimlane) → .svg bằng plantuml.jar local.
#
#   ./render.sh <file.puml>            → sinh <file>.svg
#   ./render.sh <file.puml> --png      → sinh thêm <file>.png (cho export/xem nhanh)
#
# Exit != 0 nếu compile fail (skill phải báo user, KHÔNG ghi diagram hỏng).

set -euo pipefail

SRC="${1:?Cần đường dẫn file .puml}"
WANT_PNG="${2:-}"
JAR="$HOME/.claude/diagram-kit/vendor/plantuml.jar"

[ -f "$SRC" ] || { echo "❌ Không thấy file: $SRC"; exit 1; }
[ -f "$JAR" ] || { echo "❌ Thiếu $JAR. Tải: curl -fsSL -o \"$JAR\" https://github.com/plantuml/plantuml/releases/latest/download/plantuml.jar"; exit 1; }
command -v java >/dev/null 2>&1 || { echo "❌ Cần java để chạy plantuml.jar. Không tìm thấy."; exit 1; }

SVG="${SRC%.puml}.svg"

java -jar "$JAR" -tsvg "$SRC" || { echo "❌ PlantUML compile thất bại — kiểm tra cú pháp $SRC"; exit 1; }

[ -f "$SVG" ] || { echo "❌ PlantUML không sinh ra $SVG"; exit 1; }

# PlantUML vẽ thông báo lỗi thành ảnh và vẫn thoát code 0, nên phải soi nội dung SVG.
if grep -q "Syntax Error\|An error has occured\|cannot find message" "$SVG" 2>/dev/null; then
  echo "❌ PlantUML báo lỗi cú pháp trong SVG. Mở $SVG xem chi tiết dòng lỗi."
  exit 1
fi

SIZE="$(wc -c < "$SVG" | tr -d ' ')"
if [ "$SIZE" -lt 200 ]; then
  echo "⚠️  SVG bất thường nhỏ (${SIZE} bytes) — khả năng cao cú pháp .puml lỗi."
  exit 1
fi

echo "✅ SVG: $SVG"

if [ "$WANT_PNG" = "--png" ]; then
  PNG="${SRC%.puml}.png"
  if java -jar "$JAR" -tpng "$SRC" && [ -f "$PNG" ]; then
    echo "✅ PNG: $PNG"
  else
    rm -f "$PNG"
    echo "⚠️  PNG render fail — SVG vẫn OK, bỏ qua PNG."
  fi
fi
