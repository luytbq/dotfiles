---
name: resolve-md-comments
description: Reads and resolves the review comments that markdown-explorer leaves in markdown files as HTML comments prefixed with [markdown-explorer-comment]. Use when the user asks to read, handle or fix their comments in a .md file or folder (đọc comment, sửa theo comment, xử lý comment, tôi comment xong rồi), or when a markdown file being edited contains [markdown-explorer-comment].
---

# Resolve markdown-explorer comments

The user reviews rendered markdown in the browser, selects a passage and types a remark.
Each remark is saved in the file as one line:

```markdown
Refunds are processed quickly.
<!-- [markdown-explorer-comment] on "processed quickly": how quickly?<br>state the SLA -->
```

## Reading one

- The comment is about the block directly **above** it. For a table, blockquote or code
  block it sits after the whole block; in a list it is indented under its item.
- The text in on "…" is the selected passage **as rendered**: no bold, link or code marks,
  whitespace collapsed, \" and \\ escaped. A long one keeps only its two ends, joined
  by " … ". Match it loosely, do not search for it verbatim.
- What follows the colon is the request. `<br>` is a line break; `&lt;`, `&gt;` and
  `&amp;` are escaped characters.
- Several comments in a row belong to the same block, in the order they were written.

## Workflow

1. List them: `grep -rnF '[markdown-explorer-comment]' --include='*.md' <path>`. Take the
   scope from the user; with none given, use the files under discussion. Skip matches that
   are examples inside a code fence.
2. Read the whole file and all its comments before editing. One comment may affect another,
   or the same wording elsewhere in the file.
3. Make the change each comment asks for, and nothing beyond it.
4. Delete the comment's whole line once it is resolved. Add no blank line and no reply in
   its place.
5. If a comment is a question, is ambiguous, or cannot be done, do not guess: leave its
   line where it is and raise it in the report.
6. Run the grep again. Only the comments left on purpose should remain.

Re-read the file right before each edit: the user may still be adding comments.

Never touch other HTML comments. Those starting with @ (`<!-- @config`, `@style`,
`@table`…) are md-to-docx directives and change the exported .docx.

## Report

Per comment, one short line: what it asked and what changed. Then list the ones left in
place, each with the question the user has to answer.
