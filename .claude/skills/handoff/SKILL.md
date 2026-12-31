---
name: handoff
description: Compact the current conversation into a handoff document for another agent to pick up.
argument-hint: "What will the next session be used for?"
---

Write a handoff document summarising the current conversation so a fresh agent can continue the work. Save to the temporary directory of the user's OS - not the current workspace.

Include a "suggested skills" section in the document, which suggests skills that the agent should invoke.

Include a "verified facts" section: every fact measured or confirmed in this conversation that the next session's decisions depend on, especially observed behavior of external systems. Give each fact its evidence (file path, test case id, log reference). List unverified assumptions separately and label them as such. If a decision relies on a mechanism (lock, retry, fallback), name the fact that justifies it. When an artifact already holds a fact, state the fact in one line and link to it: a bare link gets skipped, and the next session then designs against a wrong assumption.

Apart from those facts, do not duplicate content already captured in other artifacts (PRDs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

Redact any sensitive information, such as API keys, passwords, or personally identifiable information.

If the user passed arguments, treat them as a description of what the next session will focus on and tailor the doc accordingly.
