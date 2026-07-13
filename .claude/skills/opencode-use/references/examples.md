# Delegation examples

## Cheap one-shot

```json
{
  "task": "Fix the null handling bug in the date parser. Run the focused test and do not commit.",
  "directory": "C:\\absolute\\project\\path",
  "complexity": "simple",
  "maxTier": "cheap",
  "mode": "run",
  "freeOnly": true,
  "acceptance": ["The failing date parser test passes", "Public API remains unchanged"],
  "tests": ["npm test -- date-parser"],
  "allowedFiles": ["src/date-parser.ts", "tests/date-parser.test.ts"],
  "allowDependencyInstall": false,
  "allowConfigChanges": false,
  "allowTierUpgrade": false
}
```

## Session revision

Keep the `sessionId` returned by `opencode_delegate`, inspect `opencode_status` and `opencode_review`, then use a specific revision such as: “Keep the current behavior, remove the unrelated configuration change, add a regression test for empty input, and rerun the focused test.”
