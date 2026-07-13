import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

export const TIERS = ['cheap', 'balanced', 'powerful'];
const SENSITIVE = /(^|[\\/])(?:\.env(?:\..*)?|id_rsa|id_ed25519|credentials\.json|secrets\.[^\\/]+|[^\\/]+\.(?:pem|key))$/i;
const IMAGE = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const DEFAULTS = { maxModelsPerTask: 3, maxCapabilityRetriesPerTier: 1, retryTransientErrorOnce: true, allowAutomaticTierUpgrade: false };
export function isFreeModel(model) { return /(?:^|[-_])free(?:$|[-_\s])/i.test(`${model?.modelID ?? ''} ${model?.displayName ?? ''}`); }
export function defaultModelTier(model) { return isFreeModel(model) ? 'cheap' : 'balanced'; }
export function opencodeCommand(command = 'opencode') {
  if (process.platform !== 'win32' || command !== 'opencode') return command;
  const roots = [process.env.APPDATA, process.env.LOCALAPPDATA].filter(Boolean);
  const candidates = roots.map(root => path.join(root, 'npm', 'node_modules', 'opencode-ai', 'bin', 'opencode.exe'));
  return candidates.find(candidate => fs.existsSync(candidate)) ?? 'opencode.exe';
}

export function compact(value, max = 4000) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return text.length <= max ? text : `${text.slice(0, max)}…[truncated]`;
}
export function redact(value) {
  return String(value).replace(/(api[_-]?key|token|password|secret)\s*[:=]\s*[^\s,;]+/gi, '$1=[REDACTED]');
}
export function validateDirectory(directory) {
  if (!path.isAbsolute(directory) || !fs.existsSync(directory) || !fs.statSync(directory).isDirectory()) throw new Error('directory must be an existing absolute path');
  const root = path.parse(directory).root;
  if (path.resolve(directory) === path.resolve(root)) throw new Error('system root is not an allowed project directory');
  return path.resolve(directory);
}
export function validateAttachments(attachments = []) {
  if (!Array.isArray(attachments) || attachments.length > 5) throw new Error('at most 5 attachments are allowed');
  return attachments.map(file => {
    if (!path.isAbsolute(file) || SENSITIVE.test(file) || !fs.existsSync(file)) throw new Error(`unsafe or missing attachment: ${file}`);
    const stat = fs.statSync(file); if (!stat.isFile() || stat.size > 20 * 1024 * 1024) throw new Error(`attachment rejected: ${file}`);
    const ext = path.extname(file).toLowerCase(); if (!IMAGE.has(ext) && ext !== '.pdf') throw new Error(`unsupported attachment type: ${ext}`);
    return path.resolve(file);
  });
}
export function classifyTask(input) {
  if (input.complexity && input.complexity !== 'auto') return input.complexity;
  const files = (input.allowedFiles?.length ?? 0) + (input.tests?.length ?? 0);
  if (files >= 2 && files <= 3 && !/architect|architecture|database|permission|auth|concurr|migration|cache/i.test(input.task ?? '')) return 'balanced';
  let score = files === 1 ? 0 : files <= 3 ? 1 : files <= 7 ? 2 : 3;
  if (files > 3) score += 2; if (/architect|architecture|database|permission|auth|concurr|migration|cache/i.test(input.task ?? '')) score += 2;
  if (input.attachments?.length) score += 1; if (input.acceptance?.length) score -= 1; if (input.tests?.length) score -= 1;
  return score <= 2 ? 'cheap' : score <= 5 ? 'balanced' : 'powerful';
}
export function classifyError(error) {
  const text = String(error?.message ?? error).toLowerCase();
  if (/401|403|unauthori|forbidden|invalid.*(key|token)/.test(text)) return 'auth_error';
  if (/directory|path|not a directory|enoent|eacces|permission denied/.test(text)) return 'configuration_error';
  if (/monthly quota|quota exhausted|usage limit|balance|credit.*(deplet|exhaust)|insufficient.*fund/.test(text)) return 'provider_quota_exhausted';
  if (/context length|too many tokens|maximum.*tokens/.test(text)) return 'context_error';
  if (/cancel|aborted|interrupt/.test(text)) return 'user_cancelled';
  if (/429|502|503|504|capacity|temporar|unavailable|rate limit/.test(text)) return 'transient_model_error';
  if (/test.*fail|assertion|lint/.test(text)) return 'capability_failure';
  return 'unknown';
}
export function chooseModel(registry, tier, { needsVision = false, providerBlocked = new Set() } = {}) {
  return (registry ?? []).filter(m => m.tier === tier && m.verified !== false && !providerBlocked.has(m.providerID) && (!needsVision || m.modalities?.includes('image'))).sort((a,b) => (a.priority ?? 99) - (b.priority ?? 99))[0] ?? null;
}
export async function discoverModels({ command = 'opencode', cwd = process.cwd() } = {}) {
  return new Promise(resolve => {
    const executable = opencodeCommand(command);
    const child = spawn(executable, ['models'], { cwd, windowsHide: true }); let out = ''; child.stdout?.on('data', d => out += d); child.on('error', () => resolve([])); child.on('close', () => {
      const models = []; for (const line of out.split(/\r?\n/)) { const match = line.trim().match(/^([^/\s]+)\/([^\s]+)(?:\s+(.*))?$/); if (match) { const model = { providerID: match[1], modelID: match[2], displayName: match[3] || match[2] }; models.push({ ...model, free: isFreeModel(model), tier: defaultModelTier(model), modalities: ['text'], toolUse: true, reasoning: false, priority: models.length + 1, verified: true, lastProbeAt: new Date().toISOString(), source: 'opencode models' }); } } resolve(models);
    });
  });
}
export class Router {
  constructor({ registry = [], executor = null, now = () => new Date().toISOString(), policy = DEFAULTS } = {}) { this.registry = registry; this.executor = executor ?? defaultExecutor; this.now = now; this.policy = { ...DEFAULTS, ...policy }; this.tasks = new Map(); this.blockedProviders = new Set(); this.usageRecords = []; }
  async delegate(input) {
    const directory = validateDirectory(input.directory); const attachments = validateAttachments(input.attachments ?? []); const requestedTier = input.maxTier ?? classifyTask(input); const needsVision = attachments.some(f => IMAGE.has(path.extname(f).toLowerCase()));
    const mode = input.mode === 'auto' ? (requestedTier === 'powerful' ? 'session' : 'run') : (input.mode ?? 'run'); const allowUpgrade = input.allowTierUpgrade === true || (input.allowTierUpgrade === undefined && this.policy.allowAutomaticTierUpgrade === true); const start = Math.max(0, TIERS.indexOf(requestedTier)); const tiers = allowUpgrade ? TIERS.slice(start) : [requestedTier]; let tried = 0; const failover = [];
    for (const tier of tiers) for (const model of this.registry.filter(m => m.tier === tier && m.verified !== false && !this.blockedProviders.has(m.providerID) && (!input.freeOnly || m.free === true || isFreeModel(m)) && (!needsVision || m.modalities?.includes('image'))).sort((a,b)=>(a.priority??99)-(b.priority??99))) {
      if (++tried > this.policy.maxModelsPerTask) break;
      try { const result = await this.executor({ ...input, directory, attachments, mode, model }); const id = result.sessionId ?? `task-${Date.now()}`; this.tasks.set(id, { ...result, input: { ...input, sessionId: id }, model, directory }); this.usageRecords.push({ at: this.now(), providerID: model.providerID, modelID: model.modelID, status: 'completed' }); return { status: result.status ?? (mode === 'session' ? 'running' : 'completed'), mode, tier, providerID: model.providerID, modelID: model.modelID, sessionId: result.sessionId, summary: compact(result.summary ?? 'delegated'), filesChanged: result.filesChanged ?? [], testsRun: result.testsRun ?? input.tests ?? [], testResult: result.testResult ?? 'unknown', failover, remainingRisks: result.remainingRisks ?? [] }; }
      catch (error) { const kind = classifyError(error); if (kind === 'provider_quota_exhausted') { this.blockedProviders.add(model.providerID); failover.push({ from: model.modelID, reason: kind, provider: model.providerID }); continue; } if (kind === 'transient_model_error') { failover.push({ from: model.modelID, reason: kind, tier }); continue; } throw Object.assign(new Error(redact(error.message)), { kind }); }
    }
    return { status: 'blocked', mode, tier: requestedTier, summary: input.freeOnly ? 'No verified available free model could execute this task' : 'No verified available model could execute this task', failover, remainingRisks: [needsVision ? 'No verified image-capable model is available' : 'Check model discovery, provider availability, or quota'] };
  }
  status(sessionId, detailed = false) { const t = this.tasks.get(sessionId); if (!t) return { status: 'unknown', sessionId }; return { sessionId, status: t.status ?? 'running', mode: t.mode, tier: t.model?.tier, model: `${t.model?.providerID}/${t.model?.modelID}`, filesChanged: t.filesChanged?.length ?? 0, summary: compact(t.summary ?? '', detailed ? 8000 : 1000) }; }
  review(sessionId, detailed = false) { const t = this.tasks.get(sessionId); return t ? { sessionId, filesChanged: t.filesChanged ?? [], testResult: t.testResult ?? 'unknown', summary: compact(t.summary ?? '', detailed ? 8000 : 2000), risks: t.remainingRisks ?? [] } : { status: 'unknown', sessionId }; }
  async revise({ sessionId, instruction, ...rest }) { const t = this.tasks.get(sessionId); if (!t) return { status: 'unknown', sessionId }; return this.delegate({ ...t.input, ...rest, sessionId, task: instruction, mode: 'session', directory: t.directory, maxTier: t.model.tier }); }
  abort(sessionId) { const t = this.tasks.get(sessionId); if (!t) return { status: 'unknown', sessionId }; t.status = 'blocked'; t.summary = 'Task aborted'; return { status: 'aborted', sessionId }; }
  models(filters = {}) { return this.registry.filter(m => (!filters.tier || m.tier === filters.tier) && (!filters.provider || m.providerID === filters.provider) && (!filters.modality || m.modalities?.includes(filters.modality)) && (filters.availability !== 'available' || !this.blockedProviders.has(m.providerID))); }
  usage() { return { calls: this.usageRecords.length, localTokenStats: 'unknown', estimatedCost: 'unknown', providerQuotaRemaining: 'unknown', providerStatus: [...new Set(this.registry.map(m=>m.providerID))].map(providerID => ({ providerID, status: this.blockedProviders.has(providerID) ? 'quota_exhausted' : 'unknown' })) }; }
}
async function defaultExecutor(input) {
  const args = ['run', '--format', 'json', '--model', `${input.model.providerID}/${input.model.modelID}`, '--dir', input.directory];
  if (input.sessionId) args.push('--session', input.sessionId);
  for (const file of input.attachments ?? []) args.push('--file', file);
  args.push(input.task);
  return new Promise((resolve, reject) => { const child = spawn(opencodeCommand(), args, { cwd: input.directory, windowsHide: true }); child.stdin?.end(); let out=''; let err=''; child.stdout?.on('data', d => out += d); child.stderr?.on('data', d => err += d); child.on('error', e => reject(new Error(`OpenCode executor unavailable: ${e.message}`))); child.on('close', async code => { const events = out.split(/\r?\n/).map(line => { try { return JSON.parse(line); } catch { return null; } }).filter(Boolean); const sessionID = events.find(event => event.sessionID)?.sessionID ?? input.sessionId; const text = events.filter(event => event.type === 'text').map(event => event.part?.text ?? '').join('\n'); if (code === 0) resolve({ status:'completed', sessionId: sessionID, summary:compact(redact(text || out || 'OpenCode completed')), filesChanged:await listChangedFiles(input.directory), testsRun: input.tests ?? [], testResult:'requested' }); else reject(new Error(redact(err || text || `OpenCode exited with code ${code}`))); }); });
}

async function listChangedFiles(directory) {
  return new Promise(resolve => { const child = spawn('git', ['status', '--short'], { cwd: directory, windowsHide: true }); let out=''; child.stdout?.on('data', d => out += d); child.on('error', () => resolve([])); child.on('close', () => resolve(out.split(/\r?\n/).filter(Boolean).map(line => line.slice(3).trim()).filter(Boolean))); });
}
