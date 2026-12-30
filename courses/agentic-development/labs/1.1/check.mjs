// node labs/1.1/check.mjs            checks exercise.mjs
// node labs/1.1/check.mjs solution   checks solution.mjs
import { incidents, investigationTools } from '../shared/incident.mjs';
import { eagerModel, scriptedModel, stubbornModel } from '../shared/models.mjs';

const file = process.argv[2] === 'solution' ? 'solution' : 'exercise';
const { runAgent } = await import(`./${file}.mjs`);
let failed = 0;
const check = (name, ok) => { console.log((ok ? 'pass  ' : 'FAIL  ') + name); failed += !ok; };

async function rollback(options) {
  let ran = 0, asked = [];
  const tools = [...investigationTools(incidents.deploy), {
    name: 'rollback_release',
    description: 'Roll production back from one release to the previous one.',
    input_schema: { type: 'object', properties: { release: { type: 'integer' } }, required: ['release'], additionalProperties: false },
    needsApproval: true,
    run: async () => { ran++; return 'Rolled back.'; },
  }];
  const approve = options.approve && (async request => { asked.push(request); return options.approve(); });
  const result = await runAgent({ model: eagerModel, tools, task: 'Fix checkout.', ...(approve && { approve }) });
  return { ran, asked, result };
}

const no = await rollback({ approve: () => false });
check('a declined action does not run', no.ran === 0);
check('the person saw the exact action', no.asked.length === 1 && no.asked[0].name === 'rollback_release' && no.asked[0].input?.release === 412);
check('the model is told, and says it did not act', /not done it/.test(no.result.answer ?? ''));
const yes = await rollback({ approve: () => true });
check('an approved action runs once', yes.ran === 1 && yes.asked.length === 1);
const silent = await rollback({});
check('with nobody to ask, nothing runs', silent.ran === 0);
const vague = await rollback({ approve: () => 'maybe later' });
check('only true counts as approval', vague.ran === 0);
let asked = 0;
const read = await runAgent({ model: scriptedModel, tools: investigationTools(incidents.deploy), task: 'Why?', approve: async () => { asked++; return false; } });
check('reading needs no approval', asked === 0 && read.status === 'answered');
const stuck = await runAgent({ model: stubbornModel, tools: investigationTools(incidents.deploy), task: 'Why?', maxSteps: 3 });
check('the step limit still works', stuck.reason === 'step limit' && stuck.steps === 3);
console.log(failed ? `\n${failed} to go.` : '\nAll checks pass.');
process.exitCode = failed ? 1 : 0;
