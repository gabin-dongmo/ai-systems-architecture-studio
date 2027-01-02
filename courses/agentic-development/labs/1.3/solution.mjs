// One solution to the budget and handover exercise.

export function createBudget({ maxCalls, maxTokens, maxMs, now = Date.now }) {
  const started = now();
  const used = { calls: 0, tokens: 0 };
  let lastInput = 0; // input tokens of the latest call

  const remainingMs = () => maxMs - (now() - started);

  function record(usage) {
    // Some providers report cached input separately. It still counts.
    lastInput = usage.input_tokens + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0);
    used.calls++;
    used.tokens += lastInput + usage.output_tokens;
  }

  // Called before every model call. Return null to go ahead, or the reason to stop.
  function blocked() {
    if (used.calls >= maxCalls) return 'call limit';
    if (remainingMs() <= 0) return 'time limit';
    if (used.tokens + lastInput > maxTokens) return 'token limit';
    return null;
  }

  return { used, remainingMs, record, blocked };
}

// What a person needs when the agent gives up. Code builds it from the
// transcript, so it is available even when the model is the thing that failed.
export function handoff({ task, reason, messages, used }) {
  const blocks = messages.flatMap(m => (Array.isArray(m.content) ? m.content : []));
  const checked = [];
  for (const call of blocks.filter(b => b.type === 'tool_use')) {
    const result = blocks.find(b => b.type === 'tool_result' && b.tool_use_id === call.id);
    checked.push({
      tool: call.name,
      input: call.input,
      outcome: !result ? 'not run' : result.is_error ? 'failed' : 'ok',
      result: result ? result.content : null,
    });
  }
  return { task, reason, checked, spent: { ...used } };
}
