# Codex closed-loop acceptance

Date: 2026-07-13

This report covers the second-stage acceptance of `opencode-router-mcp`. New changes in this stage were not committed or pushed.

## Product boundary

The Skill now preserves Claude Code as the primary agent and documents four explicit paths:

- `native_claude`
- `claude_subagent`
- `opencode_run`
- `opencode_session`

The primary-agent Skill is delivered at `.claude/skills/opencode-use/SKILL.md`. Detailed delegation, model-routing, and example material is separated into `references/routing-guide.md`, `references/model-routing.md`, and `references/examples.md`; the Skill validation includes negative assertions against “always delegate to OpenCode” semantics.

OpenCode is optional. The Skill honors explicit requests for Claude, a Claude subagent, or OpenCode. The MCP only routes inside OpenCode after Claude has selected that path; `mode: auto` means OpenCode run versus OpenCode session, not Claude versus OpenCode.

## Verified by Codex

- Real one-shot code repair in a new temporary Git repository. The initial test failed; `opencode_delegate` repaired only `src/add.mjs`; the final test exited 0; the repository remained uncommitted.
- Real model: `opencode/deepseek-v4-flash-free`. The response reported the actual provider and model.
- Real session flow in a second temporary Git repository: `opencode_delegate → opencode_status → opencode_review → opencode_revise → opencode_status → opencode_review`. The same OpenCode `sessionID` was reused, the second review saw the test-file regression assertions, and the final test exited 0.
- Session and one-shot evidence is stored in `docs/evidence/codex-closed-loop.json`. It contains sanitized summaries, model IDs, changed-file lists, and test exit codes; it does not contain full transcripts.
- Same-tier free-model failover using injected 503/capacity failure. The first free model failed, the next cheap free model was selected, and no paid model was called.
- Free pool exhaustion with `freeOnly: true` and `allowTierUpgrade: true`: the router remains blocked because no paid model is eligible.
- Upgrade behavior is mock-only: with `allowTierUpgrade: true`, a balanced candidate can be selected by the injected executor; no real paid call was made.
- Authentication, path/permission, context, user-cancel, and test failures are classified as non-rotatable errors.
- Text-only models are blocked for forced image tasks.
- MCP stdio initialize, `tools/list`, annotations, model/usage tool calls, compact responses, and clean shutdown passed. Seven public high-level tools are exposed.
- Windows OpenCode execution uses a direct executable path and argument arrays; no `shell: true` remains.
- Malicious prompt characters (`&`, `|`, `>`) and a spaced attachment path were passed as data in the security test; no extra command was created.
- Default compact output truncation passed.

## Simulated or injected validation

- Provider quota exhaustion and same-provider pool disabling are covered by injected executors.
- 429/503/transient failover is covered by injected executors; no real rate limit was generated.
- Paid-tier upgrade selection is intercepted before execution.
- Git conflict and provider-specific HTTP variants are represented by classification/routing tests rather than a live provider incident.

## Vision

`npm run test:vision` reported:

`SKIPPED: 当前 OpenCode 账户没有已验证视觉模型`

No verified `image` model was present in the current registry, so no fake vision pass was claimed. The router blocks forced vision work when only text-only models are available.

## Commands and results

All of the following completed successfully:

```text
npm run build
npm test                         16/16 passed
npm run test:skill               passed
npm run test:smoke               passed
npm run test:e2e                 passed
npm run test:opencode-free       passed with deepseek-v4-flash-free
npm run models:refresh           discovered 6 models
npm run test:failover            passed
npm run test:security            passed
npm run test:vision              skipped: no verified vision model
npm run test:closed-loop         passed: one-shot and session final tests exited 0
```

## Files added or changed in this stage

- `.claude/skills/opencode-use/SKILL.md`
- `README.md`, `docs/routing.md`, `docs/claude-skill.md`
- `src/router.mjs`, `src/server.mjs`
- `tests/router.test.mjs`, `tests/fixtures/routing-decisions.json`
- `scripts/skill-validation.mjs`, `scripts/security-test.mjs`, `scripts/failover-check.mjs`, `scripts/closed-loop-check.mjs`, `scripts/mcp-smoke-test.mjs`, `scripts/probe-vision-models.mjs`
- `docs/evidence/codex-closed-loop.json`
- `package.json`, `config/model-routing.json`

## Not verified by Codex

Codex cannot truthfully verify Claude Code's actual future choice among the four paths, Claude Code's live tool-selection behavior, real collaboration between Claude subagents and OpenCode, or real token/cost savings in a Claude session. Those require user-run acceptance in Claude Code. Codex also did not make a real paid-model call and did not claim vision success without a verified vision model.
