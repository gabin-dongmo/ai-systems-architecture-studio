// node labs/1.3/run.mjs [stubborn | wandering | slow | ask]
import { askPerson, resumeAgent, startAgent } from './agent.mjs';
import { createBudget, handoff } from './solution.mjs';
import { incidents, investigationTools } from '../shared/incident.mjs';
import { askingModel, scriptedModel, stubbornModel, wanderingModel, withUsage } from '../shared/models.mjs';

const models = { stubborn: stubbornModel, wandering: wanderingModel, slow: scriptedModel, ask: askingModel };
const mode = process.argv[2] ?? 'stubborn';
if (!Object.hasOwn(models, mode)) {
  console.error('Choose stubborn, wandering, slow or ask.');
  process.exit(1);
}
const incident = incidents.deploy;
const tools = investigationTools(incident);
if (mode === 'ask') tools.push(askPerson);
if (mode === 'slow') {
  // Takes five seconds, and stops early when it is told to.
  tools[0].run = (_, { signal }) => new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, 5000, incident.errors[0]);
    signal.addEventListener('abort', () => { clearTimeout(timer); reject(new Error('cancelled')); });
  });
}
const limits = () => createBudget({ maxCalls: 10, maxTokens: 3000, maxMs: 1000 });
const options = () => ({ model: withUsage(models[mode]), tools, budget: limits(), handoff, log: console.log });

let result = await startAgent({ task: incident.question, ...options() });
if (result.status === 'waiting') {
  const saved = JSON.stringify(result.waiting); // in production, store this in a database
  console.log(`\nwaiting for a person: ${result.question}\nsaved ${saved.length} characters, and the process could end here\na person answers: The web checkout.\n`);
  result = await resumeAgent({ waiting: JSON.parse(saved), answer: 'The web checkout.', ...options() });
}
console.log(`\n${result.status}`);
if (result.handoff) console.log(JSON.stringify(result.handoff, null, 2));
