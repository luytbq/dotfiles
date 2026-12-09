#!/bin/sh
# Chuyển qua lại giữa gõ tiếng Việt (Bamboo) và tiếng Anh (US).
# i3 giữ Super+Space nên hotkey trigger của ibus không nhận được, phải gọi ibus engine trực tiếp.
if [ "$(ibus engine)" = "Bamboo" ]; then
    ibus engine xkb:us::eng
else
    ibus engine Bamboo
fi
