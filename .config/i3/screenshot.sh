#!/bin/sh
# Kéo chuột chọn vùng chữ nhật, lưu PNG vào ~/Pictures/Screenshots, có xclip thì chép luôn vào clipboard.
# maim cho phép bấm Esc để huỷ; import (ImageMagick) là phương án dự phòng vì máy luôn có sẵn.
dir="$HOME/Pictures/Screenshots"
mkdir -p "$dir"
file="$dir/$(date +%Y%m%d-%H%M%S).png"

if command -v maim >/dev/null; then
    maim -s -u "$file" || exit 0
else
    import "$file" || exit 0
fi

if command -v xclip >/dev/null; then
    xclip -selection clipboard -t image/png -i "$file"
fi
command -v notify-send >/dev/null && notify-send "Đã chụp màn hình" "$file"
