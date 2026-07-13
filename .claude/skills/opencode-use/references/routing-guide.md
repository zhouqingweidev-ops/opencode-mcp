# Routing guide

## Delegation template

```text
Goal:
Context:
Allowed scope:
Do not change:
Acceptance criteria:
Tests to run:
Return format: compact summary, files changed, tests and risks
```

The public MCP surface is limited to `opencode_delegate`, `opencode_status`, `opencode_review`, `opencode_revise`, `opencode_abort`, `opencode_models`, and `opencode_usage`.

## Mode and failure policy

`mode: run` is one-shot OpenCode execution. `mode: session` preserves a session for status, review, and revision. `mode: auto` only selects between those OpenCode modes; it does not select Claude or Claude subagents.

Transient model errors such as 429/capacity/unavailable may use same-tier failover. Shared provider quota errors disable that provider pool. Authentication, path, permissions, context, user cancellation, test, and acceptance errors stop or return to Claude for judgment; they are not quota failover. Tier upgrades require explicit user permission.
