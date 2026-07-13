# Claude skill

The skill preserves Claude as the primary agent. It may select `native_claude` or `claude_subagent`, or optionally select OpenCode for a bounded cheap/run task or a persistent session. It independently checks tests, reads only high-risk diffs, and does not commit or push. An explicit user request for Claude, a Claude subagent, or OpenCode overrides automatic preference.
