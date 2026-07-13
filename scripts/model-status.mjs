import fs from 'node:fs/promises'; try { console.log(await fs.readFile('config/model-routing.json','utf8')); } catch { console.log('No model registry. Run npm run models:refresh.'); }
