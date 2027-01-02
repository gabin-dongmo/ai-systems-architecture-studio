// The same loop with a real model. This costs a little money on every run.
//   npm install            (once, inside the labs folder)
//   node labs/1.1/live.mjs [deploy | provider]
// Set ANTHROPIC_API_KEY first, or sign in with the ant command line tool.
import Anthropic from '@anthropic-ai/sdk';
import { runAgent } from './agent.mjs';
import { incidents, investigationTools } from '../shared/incident.mjs';

const client = new Anthropic();
let used = { input: 0, output: 0 };

// Everything specific to one provider lives in this function.
async function claude({ messages, tools }) {
  const reply = await client.messages.create({
    model: 'claude-opus-5-6',
    max_tokens: 16000,
    system: 'You investigate production incidents. Use the tools to gather evidence. ' +
      'Name the most likely cause and the evidence for it in two sentences. If the evidence is missing, say so.',
    tools,
    messages,
  });
  used.input += reply.usage.input_tokens;
  used.output += reply.usage.output_tokens;
  return reply;
}

const incident = incidents[process.argv[2] ?? 'deploy'];
if (!incident) throw new Error('Choose deploy or provider.');
const result = await runAgent({ model: claude, tools: investigationTools(incident), task: incident.question, maxSteps: 8, log: console.log });
console.log(`\n${result.status}${result.reason ? ' (' + result.reason + ')' : ''} after ${result.steps} model calls`);
console.log(`${used.input} input tokens and ${used.output} output tokens`);
