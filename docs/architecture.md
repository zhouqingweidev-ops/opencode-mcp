# Architecture

`src/server.mjs` is a JSON-RPC stdio MCP adapter. `src/router.mjs` owns validation, scoring, model filtering, execution policy, compact summaries, task state, failover, quota state, and usage estimates. The executor boundary is deliberately injectable for tests and for the installed OpenCode SDK/CLI adapter.
