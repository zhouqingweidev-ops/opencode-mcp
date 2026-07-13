import { discoverModels } from '../src/router.mjs';

const models = await discoverModels();
const vision = models.filter(model => model.verified === true && model.modalities?.includes('image'));
if (!vision.length) {
  console.log('SKIPPED: 当前 OpenCode 账户没有已验证视觉模型');
} else {
  console.log(`Vision candidates: ${vision.map(model => `${model.providerID}/${model.modelID}`).join(', ')}`);
  console.log('Vision probe requires an explicit image fixture and is not performed by this discovery-only command.');
}
