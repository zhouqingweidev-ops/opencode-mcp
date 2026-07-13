import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const server = spawn(process.execPath, ['src/server.mjs'], { stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true });
let buffer = '';
const pending = new Map();
server.stdout.on('data', chunk => {
  buffer += chunk;
  for (const line of buffer.split(/\r?\n/).slice(0, -1)) {
    if (!line.trim()) continue;
    const message = JSON.parse(line);
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  }
  buffer = buffer.split(/\r?\n/).at(-1) ?? '';
});
function request(id, method, params) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`MCP request timed out: ${method}`)); }, 15000);
    pending.set(id, message => { clearTimeout(timer); resolve(message); });
    server.stdin.write(`${JSON.stringify({ jsonrpc:'2.0', id, method, ...(params ? { params } : {}) })}\n`);
  });
}
try {
  const initialized = await request(1, 'initialize', { protocolVersion:'2024-11-05', capabilities:{}, clientInfo:{name:'smoke',version:'1'} });
  assert.equal(initialized.result.serverInfo.name, 'opencode-router-mcp');
  const listed = await request(2, 'tools/list');
  const tools = listed.result.tools;
  assert.deepEqual(tools.map(tool => tool.name), ['opencode_delegate','opencode_status','opencode_review','opencode_revise','opencode_abort','opencode_models','opencode_usage']);
  assert.ok(tools.every(tool => tool.inputSchema.type === 'object' && tool.annotations));
  assert.equal(tools.find(tool => tool.name === 'opencode_delegate').annotations.readOnlyHint, false);
  const usage = await request(3, 'tools/call', { name:'opencode_usage', arguments:{} });
  assert.ok(usage.result.content[0].text.length < 4001);
  const models = await request(4, 'tools/call', { name:'opencode_models', arguments:{ provider:'opencode' } });
  assert.ok(models.result.content[0].text.length < 4001);
  console.log(`MCP protocol smoke: initialize, tools/list (${tools.length}), tool calls, compact output passed`);
} finally {
  server.stdin.end();
  await new Promise(resolve => { const timer = setTimeout(() => { server.kill(); resolve(); }, 3000); server.once('close', () => { clearTimeout(timer); resolve(); }); });
}
