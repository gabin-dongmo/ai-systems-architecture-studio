// node labs/1.1/run.mjs [normal | broken | stubborn]
import { runAgent } from './agent.mjs';
import { incidents, investigationTools } from '../shared/incident.mjs';
import { scriptedModel, stubbornModel } from '../shared/models.mjs';

const mode = process.argv[2] ?? 'normal';
if (!['normal', 'broken', 'stubborn'].includes(mode)) {
  console.error('Choose normal, broken or stubborn.');
  process.exit(1);
}
const incident = incidents.deploy;
const tools = investigationTools(incident);
if (mode === 'broken') tools[0].run = async () => { throw new Error('log service timed out'); };

const result = await runAgent({
  model: mode === 'stubborn' ? stubbornModel : scriptedModel,
  tools,
  task: incident.question,
  maxSteps: 5,
  log: console.log,
});
console.log(`\n${result.status}${result.reason ? ' (' + result.reason + ')' : ''} after ${result.steps} model calls`);
