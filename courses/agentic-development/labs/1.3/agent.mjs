// The loop from lesson 1.1 with three new exits: a budget, a repeated call
// and a question for a person. You do not need to change this file.

const MAX_REPEATS = 2; // the same call may run twice, and the third stops the run

// Offer this tool when a person can answer. The loop handles it, so it has no run().
export const askPerson = {
  name: 'ask_person',
  description: 'Ask the person who requested this work one question. Use it only for facts that no other tool can give you.',
  input_schema: { type: 'object', properties: { question: { type: 'string' } }, required: ['question'], additionalProperties: false },
};

export function startAgent({ task, ...options }) {
  return loop({ task, messages: [{ role: 'user', content: task }], ...options });
}

// Continue a run that waited for a person. `waiting` is plain data, so it can
// spend the weekend in a database and resume in another process.
export function resumeAgent({ waiting, answer, ...options }) {
  const reply = { type: 'tool_result', tool_use_id: waiting.callId, content: answer };
  const messages = [...waiting.messages, { role: 'user', content: [...waiting.results, reply] }];
  return loop({ task: waiting.task, messages, ...options });
}

async function loop({ task, messages, model, tools, budget, handoff, log = () => {} }) {
  const definitions = tools.map(({ name, description, input_schema }) => ({ name, description, input_schema }));
  const stop = reason => {
    log(`stopped         ${reason}`);
    return { status: 'stopped', reason, messages, handoff: handoff({ task, reason, messages, used: budget.used }) };
  };

  while (true) {
    // Ask before you spend. Afterwards is too late.
    const reason = budget.blocked();
    if (reason) return stop(reason);

    let reply;
    try {
      reply = await beforeDeadline(signal => model({ messages, tools: definitions, signal }), budget);
    } catch (error) {
      return stop(`model call failed: ${error.message}`);
    }
    budget.record(reply.usage);
    messages.push({ role: 'assistant', content: reply.content });

    if (reply.stop_reason === 'end_turn') {
      const answer = reply.content.filter(b => b.type === 'text').map(b => b.text).join('');
      log(`model answers   ${answer}`);
      return { status: 'answered', answer, messages };
    }
    if (reply.stop_reason !== 'tool_use') return stop(reply.stop_reason);

    const calls = reply.content.filter(b => b.type === 'tool_use');
    if (calls.some(call => timesProposed(messages, call) > MAX_REPEATS)) return stop('repeated call');

    const results = [];
    let question;
    for (const call of calls) {
      log(`model proposes  ${call.name} ${JSON.stringify(call.input)}`);
      if (call.name === askPerson.name && tools.includes(askPerson)) {
        // One question at a time. Every other call still needs a result.
        if (question) results.push(toolResult(call, 'Ask one question at a time.', true));
        else question = call;
        continue;
      }
      const result = await runTool(tools, call, budget);
      log(`code returns    ${result.is_error ? 'ERROR ' : ''}${result.content}`);
      results.push(result);
    }
    if (question) {
      return { status: 'waiting', question: question.input.question, waiting: { task, messages, results, callId: question.id } };
    }
    messages.push({ role: 'user', content: results });
  }
}

const toolResult = (call, content, is_error = false) => ({ type: 'tool_result', tool_use_id: call.id, content, is_error });

// Count from the transcript, so the count survives a pause.
function timesProposed(messages, { name, input }) {
  const same = JSON.stringify([name, input]);
  return messages.flatMap(m => (Array.isArray(m.content) ? m.content : []))
    .filter(b => b.type === 'tool_use' && JSON.stringify([b.name, b.input]) === same).length;
}

async function runTool(tools, call, budget) {
  const tool = tools.find(t => t.name === call.name);
  if (!tool?.run) return toolResult(call, `There is no tool named ${call.name}.`, true);
  const missing = (tool.input_schema.required ?? []).filter(key => call.input?.[key] == null);
  if (missing.length) return toolResult(call, `Missing input: ${missing.join(', ')}.`, true);
  try {
    return toolResult(call, String(await beforeDeadline(signal => tool.run(call.input, { signal }), budget)));
  } catch (error) {
    return toolResult(call, error.message, true);
  }
}

// Stop waiting when the run's time is up. The signal asks the work to stop too.
// That is a request: a remote service may already have done what you asked.
async function beforeDeadline(work, budget) {
  const control = new AbortController();
  let timer;
  const expired = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('out of time, outcome unknown'));
      control.abort();
    }, Math.max(0, budget.remainingMs()));
  });
  try {
    return await Promise.race([work(control.signal), expired]);
  } finally {
    clearTimeout(timer);
  }
}
