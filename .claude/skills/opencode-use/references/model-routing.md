# Model routing

Use `opencode_models` or `config/model-routing.json` refreshed from the live `opencode models` command. Never infer an ID from a marketing or display name. Prefer verified free models when the user requests free execution. `freeOnly: true` prevents paid candidates even when tier upgrade is enabled. Unverified or cooling-down vision models must not handle image tasks.

The MCP owns cheap/balanced/powerful tier selection, concrete provider/model choice, same-tier failover, provider quota classification, and OpenCode session state. Claude owns the decision to use OpenCode at all.
