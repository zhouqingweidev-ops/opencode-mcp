import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

const skill = await fs.readFile('.claude/skills/opencode-use/SKILL.md', 'utf8');
const routing = await fs.readFile('docs/routing.md', 'utf8');
const decisions = JSON.parse(await fs.readFile('tests/fixtures/routing-decisions.json', 'utf8'));
assert.match(skill, /^---\r?\nname:\s*opencode-use\r?\ndescription:\s*.+\r?\n---\r?\n/i, 'missing valid Skill frontmatter');
const description = skill.match(/^description:\s*(.+)$/im)?.[1] ?? '';
assert.ok(description.length >= 80, 'Skill description is too short');
assert.doesNotMatch(skill, /^context:\s*fork$/im);
assert.doesNotMatch(skill, /^disable-model-invocation:\s*true$/im);
for (const file of ['.claude/skills/opencode-use/SKILL.md','.claude/skills/opencode-use/references/routing-guide.md','.claude/skills/opencode-use/references/model-routing.md','.claude/skills/opencode-use/references/examples.md']) assert.equal(await fs.stat(file).then(() => true), true, `missing Skill artifact: ${file}`);
for (const phrase of ['native_claude', 'claude_subagent', 'opencode_run', 'opencode_session', 'Claude keeps full ability', 'OpenCode is an optional execution channel', 'User instructions have highest priority', 'never chooses Claude or a Claude subagent', 'opencode_delegate', 'opencode_status', 'opencode_review', 'opencode_revise', 'OpenCode saying', 'allow a higher OpenCode tier', 'working tree', 'multiple OpenCode tasks', 'MCP is unavailable', 'report the task as blocked', 'Do not call `opencode_models` or `opencode_usage` before every delegation', 'failover is handled internally by the MCP in either run or session mode']) assert.match(skill, new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), `missing Skill rule: ${phrase}`);
for (const forbidden of ['Always use OpenCode for coding tasks','All implementation work must be delegated','Claude should not edit code directly','Replace Claude subagents with OpenCode']) assert.doesNotMatch(skill, new RegExp(forbidden.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), `forbidden Skill rule: ${forbidden}`);
assert.match(routing, /This MCP never makes that cross-agent decision/i);
assert.equal(decisions.length, 7);
assert.deepEqual(decisions.map(item => item.expectedPrimaryOption), ['native_claude','claude_subagent','opencode_run','opencode_session','native_claude','claude_subagent','opencode_run']);
console.log(`Skill validation: ${decisions.length} four-path decisions and precedence rules passed`);
