// node labs/1.2/compare.mjs
// One job built twice: as a workflow your code controls, and as an agent.
import { runAgent } from '../1.1/agent.mjs';
import { incidents, investigationTools } from '../shared/incident.mjs';
import { scriptedModel } from '../shared/models.mjs';

// A workflow. The path is fixed here in code: errors, releases, one model call.
async function workflow({ model, tools, task }) {
  const run = name => tools.find(t => t.name === name).run({ service: 'checkout' });
  const [errors, deploys] = await Promise.all([run('get_recent_errors'), run('get_recent_deploys')]);
  const reply = await model({
    messages: [{ role: 'user', content: `${task}\n\nErrors:\n${errors}\n\nReleases:\n${deploys}` }],
    tools: [],
  });
  return { answer: reply.content[0].text, steps: 1 };
}

// Scripted stand-in for the single call. It can only use what the workflow gathered.
async function explain({ messages }) {
  const text = messages[0].content;
  return { stop_reason: 'end_turn', content: [{ type: 'text', text: /renamed PAYMENT_URL/.test(text) ?
    'Likely cause: release 412.' : 'The errors are provider timeouts. Nothing here says why.' }] };
}

// Count what each design sends, at a rough four characters per token.
function metered(model) {
  const count = async request => {
    count.input += Math.ceil(JSON.stringify(request).length / 4);
    return model(request);
  };
  count.input = 0;
  return count;
}

for (const [name, incident] of Object.entries(incidents)) {
  console.log(`\nIncident: ${name}. The true cause is ${incident.cause}.`);
  for (const [label, design, model] of [['workflow', workflow, explain], ['agent', runAgent, scriptedModel]]) {
    const meter = metered(model);
    const result = await design({ model: meter, tools: investigationTools(incident), task: incident.question });
    const found = result.answer.includes(incident.cause);
    console.log(`  ${label.padEnd(9)} ${found ? 'found it' : 'missed  '}  ${result.steps} model call${result.steps > 1 ? 's' : ' '}  ~${meter.input} tokens in   ${result.answer}`);
  }
}
