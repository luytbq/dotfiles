#!/usr/bin/env python3
"""Stop hook: chặn câu trả lời cuối quá dài, yêu cầu model viết lại ngắn.

Ngưỡng chỉnh qua env STOP_MAX_LINES / STOP_MAX_CHARS. Khối code (```) không tính
vào độ dài vì lệnh, SQL, diff người dùng cần đọc nguyên văn.
"""
import json
import os
import re
import sys

MAX_LINES = int(os.environ.get("STOP_MAX_LINES", "25"))
MAX_CHARS = int(os.environ.get("STOP_MAX_CHARS", "2500"))


def last_assistant_text(transcript_path):
    """Text của message assistant cuối cùng trong transcript (bỏ qua sidechain)."""
    text = ""
    with open(transcript_path, errors="ignore") as f:
        for line in f:
            try:
                d = json.loads(line)
            except ValueError:
                continue
            if d.get("isSidechain") or d.get("type") != "assistant":
                continue
            parts = [
                c.get("text", "")
                for c in (d.get("message") or {}).get("content") or []
                if isinstance(c, dict) and c.get("type") == "text"
            ]
            if parts:
                text = "\n".join(parts)
    return text


def main():
    data = json.load(sys.stdin)
    # Đã chặn một lần trong lượt này: cho dừng, tránh vòng lặp viết lại vô tận
    if data.get("stop_hook_active"):
        return
    text = data.get("last_assistant_message")
    if not isinstance(text, str):
        path = data.get("transcript_path")
        if not path or not os.path.exists(path):
            return
        text = last_assistant_text(path)

    prose = re.sub(r"```.*?```", "", text, flags=re.S)
    lines = [l for l in prose.splitlines() if l.strip()]
    chars = len(prose.strip())
    if len(lines) <= MAX_LINES and chars <= MAX_CHARS:
        return

    reason = (
        f"Câu trả lời cuối dài {len(lines)} dòng / {chars} ký tự (ngưỡng {MAX_LINES} dòng / "
        f"{MAX_CHARS} ký tự, không tính khối code). Viết lại bản ngắn: vào thẳng kết quả, "
        "báo cáo tiến độ chỉ gồm xong gì / chưa xong gì / vướng gì, bỏ diễn giải user không hỏi. "
        "Chỉ khi user đã yêu cầu rõ nội dung dài (giải thích chi tiết, bản nháp tài liệu, danh sách "
        "đầy đủ) thì giữ nguyên và chỉ trả lời đúng một dòng: (giữ nguyên theo yêu cầu)."
    )
    print(json.dumps({"decision": "block", "reason": reason}, ensure_ascii=False))


if __name__ == "__main__":
    main()
