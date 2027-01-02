// node labs/1.3/check.mjs            checks exercise.mjs
// node labs/1.3/check.mjs solution   checks solution.mjs
import { startAgent } from './agent.mjs';
import { incidents, investigationTools } from '../shared/incident.mjs';
import { scriptedModel, stubbornModel, wanderingModel, withUsage } from '../shared/models.mjs';

const file = process.argv[2] === 'solution' ? 'solution' : 'exercise';
const { createBudget, handoff } = await import(`./${file}.mjs`);
let failed = 0;
const check = (name, ok) => { console.log((ok ? 'pass  ' : 'FAIL  ') + name); failed += !ok; };
const roomy = { maxCalls: 100, maxTokens: 1e6, maxMs: 60_000 };

// Part 1: the budget on its own, with a clock the test controls.
let clock = 0;
const budget = limits => createBudget({ ...roomy, ...limits, now: () => clock });
const use = (input_tokens, output_tokens = 0) => ({ input_tokens, output_tokens });

check('a fresh budget lets the run start', budget({}).blocked() === null);
const calls = budget({ maxCalls: 2 });
calls.record(use(10));
const early = calls.blocked();
calls.record(use(10));
check('two calls fit in a limit of two, and a third does not', early === null && calls.blocked() === 'call limit');
const time = budget({ maxMs: 1000 });
clock = 999;
const before = time.blocked();
clock = 1000;
check('the run stops when its time is up', before === null && time.blocked() === 'time limit');
const fits = budget({ maxTokens: 1000 });
fits.record(use(400, 100));
check('a next call that may still fit is allowed', fits.blocked() === null);
const tight = budget({ maxTokens: 1000 });
tight.record(use(500, 100));
check('a next call that cannot fit is refused before it is paid for', tight.blocked() === 'token limit');

// Part 2: the budget and the handover inside a real run.
let paid = 0;
const guarded = model => withUsage(async request => {
  if (++paid > 40) throw new Error('still running after 40 calls');
  return model(request);
});
const run = (model, limits, change = () => {}) => {
  paid = 0;
  const tools = investigationTools(incidents.deploy);
  change(tools);
  return startAgent({ model: guarded(model), tools, task: 'Why?', budget: createBudget({ ...roomy, ...limits }), handoff });
};
const lost = await run(wanderingModel, { maxCalls: 4 });
check('a wandering run stops after exactly four paid calls', lost.reason === 'call limit' && paid === 4);
const list = lost.handoff?.checked ?? [];
check('the handover lists every check with its result', list.length === 4 && list.every(x => x.outcome === 'ok' && x.result === 'No errors in the last hour.') && list[0].tool === 'get_recent_errors' && list[0].input?.service === 'service-1');
check('the handover names the task, the reason and the cost', lost.handoff?.task === 'Why?' && lost.handoff.reason === lost.reason && lost.handoff.spent?.calls === paid && paid < 40);
const stuck = (await run(stubbornModel, {})).handoff?.checked ?? [];
check('a proposed call that never ran is marked as not run', stuck.length === 3 && stuck[2].outcome === 'not run' && stuck[2].result === null);
const broken = (await run(wanderingModel, { maxCalls: 1 }, tools => { tools[0].run = async () => { throw new Error('log service timed out'); }; })).handoff?.checked ?? [];
check('a failed check is not reported as a finding', broken.length === 1 && broken[0].outcome === 'failed');
const fine = await run(scriptedModel, {});
check('a normal run still finishes', fine.status === 'answered' && /412/.test(fine.answer));
console.log(failed ? `\n${failed} to go.` : '\nAll checks pass.');
process.exitCode = failed ? 1 : 0;
