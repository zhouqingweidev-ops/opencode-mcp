import { spawn } from 'node:child_process';
import { discoverModels, isFreeModel, opencodeCommand } from '../src/router.mjs';

const models = (await discoverModels()).filter(isFreeModel).sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99));
if (!models.length) throw new Error('No explicitly free OpenCode model was discovered');
const model = models.find(item => item.modelID === 'deepseek-v4-flash-free') ?? models[0];
const executable = opencodeCommand();
const prompt = 'Reply with exactly FREE_MODEL_SMOKE_OK. Do not read or modify any files.';
const child = spawn(executable, ['run', '--model', `${model.providerID}/${model.modelID}`, '--dir', process.cwd(), prompt], { windowsHide: true });
child.stdin?.end();
let output = '';
child.stdout?.on('data', data => { output += data; });
child.stderr?.on('data', data => { output += data; });
const code = await new Promise((resolve, reject) => { child.on('error', reject); child.on('close', resolve); });
if (code !== 0 || !output.includes('FREE_MODEL_SMOKE_OK')) throw new Error(`Free model smoke failed for ${model.providerID}/${model.modelID}: ${output.trim()}`);
console.log(`OpenCode free model smoke: ${model.providerID}/${model.modelID}`);
