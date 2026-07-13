import assert from 'node:assert/strict';
import { Router } from '../src/router.mjs';

const calls=[];
const router=new Router({registry:[
  {providerID:'opencode',modelID:'deepseek-v4-flash-free',free:true,tier:'cheap',priority:1,verified:true,modalities:['text']},
  {providerID:'opencode',modelID:'hy3-free',free:true,tier:'cheap',priority:2,verified:true,modalities:['text']},
  {providerID:'paid',modelID:'paid-balanced',free:false,tier:'balanced',priority:1,verified:true,modalities:['text']}
],executor:async ({model})=>{calls.push(model); if(model.modelID==='deepseek-v4-flash-free') throw new Error('503 capacity'); return {summary:'intercepted free fallback',filesChanged:[]};}});
const out=await router.delegate({task:'bounded test',directory:process.cwd(),maxTier:'cheap',freeOnly:true,allowTierUpgrade:false});
assert.equal(out.tier,'cheap'); assert.equal(out.modelID,'hy3-free'); assert.deepEqual(calls.map(model=>model.modelID),['deepseek-v4-flash-free','hy3-free']); assert.equal(out.failover[0].reason,'transient_model_error'); assert.ok(out.failover.every(item=>!item.from.includes('paid')));
console.log('Failover check: same-tier free fallback passed; no paid model was called');
