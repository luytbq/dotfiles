# draft-keeper

Keeps a copy of every .md and .drawio file Claude writes, whether through Edit, Write or a Bash command that names the file. Copies stay on this machine, in ~/.local/share/draft-keeper (set DRAFT_KEEPER_DIR to move it), one folder per document plus an index.jsonl that links each copy to its path and session transcript.

Each copy is one of three kinds:

- ai: the file right after Claude wrote it
- user: the file as Claude found it, changed since the last copy
- base: the file as it was before Claude first touched it

To see the hand edits, diff an ai copy with the user copy after it, or with the file on disk when there is none.

Not kept: temp folders, anything under .claude, .agents, .backpass, .git or node_modules, files over 5 MB, and CLAUDE.md, AGENTS.md, SKILL.md, MEMORY.md.

Enable it on a new machine:

```sh
claude plugin marketplace add ~/.claude/mods
claude plugin install draft-keeper@luytbq-mods
```
