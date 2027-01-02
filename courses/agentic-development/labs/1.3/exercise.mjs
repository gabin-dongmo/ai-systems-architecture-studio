// Exercise: decide when to stop, and tell a person what happened.
// Check your work with: node labs/1.3/check.mjs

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
    // TODO 1: return 'call limit', 'time limit' or 'token limit' when that limit
    // is reached. For tokens, look one call ahead: history only grows, so the
    // next call will send at least lastInput tokens. Stop if that would not fit.
    return null;
  }

  return { used, remainingMs, record, blocked };
}

// What a person needs when the agent gives up. Code builds it from the
// transcript, so it is available even when the model is the thing that failed.
export function handoff({ task, reason, messages, used }) {
  const blocks = messages.flatMap(m => (Array.isArray(m.content) ? m.content : []));
  const checked = [];
  // TODO 2: for every tool_use block, add { tool, input, outcome, result } to checked.
  // Find its tool_result by id. outcome is 'ok', 'failed' (is_error) or 'not run'
  // (no result exists). result is the content, or null when it did not run.
  return { task, reason, checked, spent: { ...used } };
}
