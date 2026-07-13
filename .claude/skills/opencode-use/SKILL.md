---
name: opencode-use
description: Guides the Claude Code primary agent in choosing between native Claude execution, Claude subagents, OpenCode one-shot tasks, and persistent OpenCode sessions. Use when a coding task may benefit from free or low-cost OpenCode models, persistent status and revision, multimodal OpenCode models, or model failover. OpenCode remains optional; do not invoke it when Claude already has the necessary context or the user prohibits OpenCode.
---

# opencode-use

This Skill is for the Claude Code primary agent. Claude keeps full ability to read, edit, test, reason, use native tools, and use Claude subagents. OpenCode is an optional execution channel, not a replacement for Claude. Do not send every task to OpenCode.

## Choose one execution path

- `native_claude`: Claude works directly. Choose this for tiny changes, code already understood by Claude, sensitive or high-risk files, frequent user interaction, architecture judgment, review/reasoning, or an explicit request for Claude to do the work. Do not call `opencode-router-mcp`.
- `claude_subagent`: use Claude Code's native subagent for parallel research, independent code/security review, Claude-specific capabilities, or an explicit request for a Claude subagent. Never replace it with OpenCode.
- `opencode_run`: use OpenCode for a bounded, one-shot, low-cost/free, mechanically verifiable task when Claude has not already done the full analysis. Prefer small bugs, lint/type fixes, test additions, simple refactors, docs, CSS, and repetitive edits.
- `opencode_session`: use OpenCode when persistent status, review, revision, long-running work, retained context, or iterative visual work is genuinely useful. Model failover is handled internally by the MCP in either run or session mode and does not by itself require a session.

User instructions have highest priority: Claude request → `native_claude`; Claude subagent request → `claude_subagent`; OpenCode request → an OpenCode path; free-model request → `maxTier: cheap`, `freeOnly: true`, and `allowTierUpgrade: false`; OpenCode prohibition → do not call the MCP.

## OpenCode delegation

The Skill decides among the four paths. The MCP only manages OpenCode-internal tier, model, run/session mode, failover, and compact state after Claude has selected OpenCode. MCP `mode: auto` never chooses Claude or a Claude subagent.

Use only these high-level tools: `opencode_delegate`, `opencode_status`, `opencode_review`, `opencode_revise`, `opencode_abort`, `opencode_models`, and `opencode_usage`. Do not call or suggest hidden upstream low-level tools.

For delegation, provide a focused prompt with Goal, Context, Allowed scope, Do not change, Acceptance criteria, Tests to run, and Return format. Prefer absolute `directory`, explicit `allowedFiles`, `acceptance`, and `tests`; disable dependency/config changes unless explicitly needed. For a simple free one-shot use `complexity: simple`, `maxTier: cheap`, `mode: run`, `freeOnly: true`, and `allowTierUpgrade: false`. For a session use `mode: session` and preserve the returned `sessionId`.

Before delegation, check the Git working tree. Do not let OpenCode overwrite unrelated uncommitted user changes. Do not run multiple OpenCode tasks against the same working tree concurrently; use separate Git worktrees for parallel tasks.

Do not call `opencode_models` or `opencode_usage` before every delegation. Use the router's configured defaults. Query models only when the user asks, no eligible model is found, a modality requirement cannot be satisfied, or routing diagnostics are needed.

If the MCP is unavailable or no eligible OpenCode model exists, use `native_claude` or `claude_subagent` only when that does not conflict with the user's explicit request. If the user explicitly required OpenCode, report the task as blocked rather than silently switching execution channels.

Session flow:

`opencode_delegate → opencode_status → opencode_review → opencode_revise (if needed) → opencode_review`

## Independent acceptance

OpenCode saying “done” is not proof. Check the compact review, changed-file scope, tests, type/lint results, and high-risk files. For a low-risk task, test result plus compact diff summary may be enough; for high-risk work, Claude must read the key changes. Do not request full conversation, full logs, or full diff by default.

If the change is basically correct but has a specific defect, use `opencode_revise` with a concrete instruction. If a cheap model remains incomplete after one clear revision and the user permits escalation, allow a higher OpenCode tier. If escalation is not permitted, stop and report the limitation. Transient 429/capacity/provider failures may fail over within the same tier; do not treat an acceptance failure as quota failure.

For images, first check for a verified image-capable model, pass the original attachment to OpenCode when appropriate, and prefer a session. Claude may inspect it directly when the user asks, already has the context, the image is sensitive, or no verified vision model exists. Never claim a text-only model performed vision work.

Never expose secrets, unrestricted shell, full session history, or unbounded logs. Never commit or push automatically.
