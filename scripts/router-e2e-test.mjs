import { Router } from '../src/router.mjs'; import path from 'node:path';
const r=new Router({registry:[{providerID:'test',modelID:'fixture',tier:'cheap',priority:1,verified:true,modalities:['text']}],executor:async()=>({status:'completed',summary:'fixture ok',filesChanged:['README.md'],testsRun:['fixture'],testResult:'passed'})});
const out=await r.delegate({task:'fixture',directory:process.cwd(),allowedFiles:['README.md']}); if(out.status!=='completed') process.exitCode=1; console.log(`Router e2e: ${out.status}, ${out.modelID}`);
