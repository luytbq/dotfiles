#!/usr/bin/env python3
"""Snapshot .md and .drawio files around Claude's writes.

After a write the file is kept as "ai". Before a write, a file that differs from its
last snapshot was changed outside Claude, so it is kept as "user" ("base" when the file
has no snapshot yet). The hand edits are the diff from an "ai" snapshot to the "user"
snapshot after it, or to the file on disk when no later snapshot exists.
"""
import fcntl
import hashlib
import json
import os
import re
import sys
import tempfile
from datetime import datetime
from pathlib import Path

STORE = Path(os.environ.get("DRAFT_KEEPER_DIR") or Path.home() / ".local/share/draft-keeper")
EXTENSIONS = (".md", ".drawio")
MAX_BYTES = 5_000_000
# Instructions for agents, not documents with a human reader.
SKIP_NAMES = {"CLAUDE.md", "AGENTS.md", "SKILL.md", "MEMORY.md"}
SKIP_PARTS = {".git", ".claude", ".agents", ".backpass", "node_modules"}
PATH_IN_COMMAND = re.compile(
    r"""["']([^"'\n]+\.(?:md|drawio))["']|((?:\\.|[^\s"'<>|;&()=])+\.(?:md|drawio))(?![\w.])"""
)


def candidates(event):
    tool_input = event.get("tool_input") or {}
    if event.get("tool_name") != "Bash":
        return [tool_input.get("file_path") or ""]
    found = PATH_IN_COMMAND.findall(tool_input.get("command") or "")
    return [quoted or re.sub(r"\\(.)", r"\1", bare) for quoted, bare in found]


def resolve(raw, cwd):
    if not raw.endswith(EXTENSIONS):
        return None
    path = Path(os.path.realpath(os.path.join(cwd, os.path.expandvars(os.path.expanduser(raw)))))
    if path.name in SKIP_NAMES or SKIP_PARTS & set(path.parts):
        return None
    temp_roots = {os.path.realpath(p) for p in ("/tmp", tempfile.gettempdir())}
    if any(path.is_relative_to(root) for root in temp_roots | {str(STORE)}):
        return None
    if not path.is_file() or path.stat().st_size > MAX_BYTES:
        return None
    return path


def keep(path, before, event):
    folder = STORE / f"{hashlib.sha256(str(path).encode()).hexdigest()[:12]}-{path.stem}"
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    content = path.read_bytes()
    with open(STORE / "index.jsonl", "a") as index:
        # Parallel tool calls and subagents write to the same index.
        fcntl.flock(index, fcntl.LOCK_EX)
        snapshots = sorted(p for p in folder.iterdir() if p.suffix == path.suffix)
        if snapshots and snapshots[-1].read_bytes() == content:
            return
        kind = "ai" if not before else "user" if snapshots else "base"
        now = datetime.now()
        snapshot = folder / f"{now:%Y%m%dT%H%M%S.%f}-{kind}{path.suffix}"
        snapshot.write_bytes(content)
        index.write(json.dumps({
            "time": now.astimezone().isoformat(timespec="seconds"),
            "kind": kind,
            "path": str(path),
            "snapshot": str(snapshot.relative_to(STORE)),
            "transcript": event.get("transcript_path"),
        }, ensure_ascii=False) + "\n")


def main():
    os.umask(0o077)
    event = json.load(sys.stdin)
    before = event.get("hook_event_name") == "PreToolUse"
    cwd = event.get("cwd") or os.getcwd()
    for path in {resolve(raw, cwd) for raw in candidates(event)} - {None}:
        keep(path, before, event)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        # A failed snapshot must never block the write it was watching.
        print(f"draft-keeper: {error}", file=sys.stderr)
    sys.exit(0)
