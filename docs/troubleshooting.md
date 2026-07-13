# Troubleshooting

If the registry is empty, install OpenCode, configure the provider, and run `npm run models:refresh`. If a task is blocked, inspect `opencode_usage` for provider status and verify the absolute directory. A provider quota error disables the provider pool; this is intentionally different from capability failure.
