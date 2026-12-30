// Exercise: add an approval gate. Only the marked place needs to change.
// Check your work with: node labs/1.1/check.mjs

export async function runAgent({ model, tools, task, maxSteps = 8, approve = async () => false, log = () => {} }) {
  // The model sees these three fields. It never sees run().
  const definitions = tools.map(({ name, description, input_schema }) => ({ name, description, input_schema }));
  const messages = [{ role: 'user', content: task }];

  for (let step = 1; step <= maxSteps; step++) {
    // 1. Send everything so far. The model keeps no memory between calls.
    const reply = await model({ messages, tools: definitions });
    messages.push({ role: 'assistant', content: reply.content });

    // 2. No tool wanted: this is the answer.
    if (reply.stop_reason === 'end_turn') {
      const answer = reply.content.filter(b => b.type === 'text').map(b => b.text).join('');
      log(`step ${step}  model answers   ${answer}`);
      return { status: 'answered', answer, steps: step, messages };
    }
    // Cut off, refused or anything else: never run a tool call from it.
    if (reply.stop_reason !== 'tool_use') {
      return { status: 'stopped', reason: reply.stop_reason, steps: step, messages };
    }

    // 3. The model proposed one or more calls. Your code decides and runs them.
    const results = [];
    for (const block of reply.content.filter(b => b.type === 'tool_use')) {
      log(`step ${step}  model proposes  ${block.name} ${JSON.stringify(block.input)}`);
      const result = await runTool(tools, block, approve);
      log(`        code returns    ${result.is_error ? 'ERROR ' : ''}${result.content}`);
      results.push(result);
    }

    // 4. Results go back as the next message, and the loop repeats.
    messages.push({ role: 'user', content: results });
  }
  return { status: 'stopped', reason: 'step limit', steps: maxSteps, messages };
}

async function runTool(tools, { id, name, input }, approve) {
  const reply = (content, is_error = false) => ({ type: 'tool_result', tool_use_id: id, content, is_error });
  const tool = tools.find(t => t.name === name);
  if (!tool) return reply(`There is no tool named ${name}.`, true);
  const missing = (tool.input_schema.required ?? []).filter(key => input?.[key] == null);
  if (missing.length) return reply(`Missing input: ${missing.join(', ')}.`, true);
  // TODO: a tool can carry needsApproval: true. For such a tool, call
  //   await approve({ name, input })
  // and run the tool only if it returns true. Otherwise return an error result
  // that tells the model a person declined, so it can report that honestly.
  try {
    return reply(String(await tool.run(input)));
  } catch (error) {
    // A failed tool is information for the model, not a crash.
    return reply(error.message, true);
  }
}
