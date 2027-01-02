// Stand-ins for a language model, so the labs run offline and for free.
// They have the same interface as the real one in labs/1.1/live.mjs:
// messages and tools in, one reply out. They follow fixed rules, so use them
// to learn the plumbing. They tell you nothing about how well a model reasons.

let nextId = 0;
const call = (name, input) => ({
  stop_reason: 'tool_use',
  content: [{ type: 'tool_use', id: 'call_' + ++nextId, name, input }],
});
const say = text => ({ stop_reason: 'end_turn', content: [{ type: 'text', text }] });

// Collect what the transcript says about each tool. The model has no other memory.
function seen(messages) {
  const names = {}, results = {};
  for (const message of messages) {
    if (typeof message.content === 'string') continue;
    for (const block of message.content) {
      if (block.type === 'tool_use') names[block.id] = block.name;
      if (block.type === 'tool_result') results[names[block.tool_use_id]] = block;
    }
  }
  return results;
}

export async function scriptedModel({ messages }) {
  const { get_recent_errors: errors, get_recent_deploys: deploys, get_provider_status: status } = seen(messages);
  if (!errors) return call('get_recent_errors', { service: 'checkout' });
  if (errors.is_error) return say(`I could not read the error log (${errors.content}), so I cannot name a cause yet.`);
  if (/provider/.test(errors.content)) {
    if (!status) return call('get_provider_status', {});
    return say(status.is_error ?
      'The errors are provider timeouts, but I could not read the provider status.' :
      'Likely cause: card provider outage. The timeouts began minutes after the outage did.');
  }
  if (!deploys) return call('get_recent_deploys', { service: 'checkout' });
  if (deploys.is_error) return say('A setting is missing, but I could not read the releases to see what changed.');
  return say('Likely cause: release 412. It renamed PAYMENT_URL, and checkout still reads the old name.');
}

// A model that never decides it is finished. Real ones do this too.
export async function stubbornModel() {
  return call('get_recent_errors', { service: 'checkout' });
}

// Reads the releases, then proposes an action that changes production.
export async function eagerModel({ messages }) {
  const { get_recent_deploys: deploys, rollback_release: rollback } = seen(messages);
  if (!deploys) return call('get_recent_deploys', { service: 'checkout' });
  if (!rollback) return call('rollback_release', { release: 412 });
  return say(rollback.is_error ?
    'I recommend rolling back release 412. I have not done it: ' + rollback.content :
    'I rolled back release 412.');
}

// Looks somewhere new every time and never concludes. No call repeats exactly.
export async function wanderingModel({ messages }) {
  return call('get_recent_errors', { service: 'service-' + (messages.length + 1) / 2 });
}

// Needs a fact that no tool can supply, then carries on as the scripted model.
export async function askingModel(request) {
  const { ask_person: reply } = seen(request.messages);
  if (!reply) return call('ask_person', { question: 'Do you mean the web checkout or the mobile checkout?' });
  return scriptedModel(request);
}

// Real models report what each call used. Estimate it at four characters per token.
export const withUsage = model => async request => {
  const reply = await model(request);
  const size = value => Math.ceil(JSON.stringify(value).length / 4);
  return { ...reply, usage: { input_tokens: size([request.messages, request.tools]), output_tokens: size(reply.content) } };
};
