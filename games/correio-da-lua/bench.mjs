import assert from 'node:assert/strict';
import { advance, begin, loadCampaign, saveCampaign } from './campaign.mjs';
import { solutions } from './routes.mjs';

for (const count of [100, 500]) {
  const sessions = Array.from({ length: count }, begin);
  const start = performance.now();
  const before = process.memoryUsage().heapUsed;
  let updates = 0;
  for (const route of solutions) {
    for (const key of route) {
      for (const [index, state] of sessions.entries()) {
        sessions[index] = advance(state, key);
        updates++;
      }
    }
  }
  const elapsed = performance.now() - start;
  const after = process.memoryUsage().heapUsed;
  const saved = sessions.map(state => JSON.stringify(saveCampaign(state)));
  assert.equal(new Set(saved).size, 1);
  assert.equal(sessions[0].session.phase, 'complete');
  const restoreStart = performance.now();
  for (const data of saved) assert.deepEqual(loadCampaign(JSON.parse(data)), sessions[0]);
  console.log({ node: process.version, count, updates, simulationMs: Math.round(elapsed),
    restoreMs: Math.round(performance.now() - restoreStart), before, after, saveBytes: Buffer.byteLength(saved[0]) });
}
