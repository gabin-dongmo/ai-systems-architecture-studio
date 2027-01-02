// node labs/1.2/check.mjs            checks exercise.mjs
// node labs/1.2/check.mjs solution   checks solution.mjs
import { QueueFull } from './pool.mjs';

const file = process.argv[2] === 'solution' ? 'solution' : 'exercise';
const { Pool } = await import(`./${file}.mjs`);
let failed = 0;
const check = (name, ok) => { console.log((ok ? 'pass  ' : 'FAIL  ') + name); failed += !ok; };
const settle = () => new Promise(resolve => setTimeout(resolve, 5));

// Jobs that finish only when the test says so.
function jobs(pool) {
  const ran = [], finish = {}, outcome = {};
  const submit = name => {
    let promise;
    try { promise = pool.submit(() => { ran.push(name); return new Promise((resolve, reject) => { finish[name] = { resolve, reject }; }); }); }
    catch (error) { outcome[name] = 'threw'; return; }
    promise.then(() => { outcome[name] = 'done'; }, error => { outcome[name] = error; });
  };
  return { ran, finish, outcome, submit };
}

const a = jobs(new Pool({ workers: 2, maxQueue: 2 }));
'ABCDE'.split('').forEach(a.submit);
await settle();
check('two workers start at once', a.ran.join('') === 'AB');
check('a full queue refuses the next job', a.outcome.E instanceof QueueFull);
check('waiting jobs are not refused', !('C' in a.outcome) && !('D' in a.outcome));
a.finish.A?.resolve();
await settle();
a.submit('F');
await settle();
check('there is room again after a job finishes', !('F' in a.outcome));
for (const name of 'BCDF') { a.finish[name]?.resolve(); await settle(); }
check('accepted jobs run in order, and the refused one never runs', a.ran.join('') === 'ABCDF');

const b = jobs(new Pool({ workers: 1, maxQueue: 0 }));
b.submit('A'); b.submit('B');
await settle();
check('with no queue, a free worker still takes a job', b.ran.join('') === 'A' && b.outcome.B instanceof QueueFull);
b.finish.A?.reject(new Error('broken'));
await settle();
b.submit('C');
await settle();
check('a failed job frees its worker', b.ran.at(-1) === 'C');

console.log(failed ? `\n${failed} to go.` : '\nAll checks pass. Now try: node labs/1.2/run.mjs 300 1 ' + file);
process.exitCode = failed ? 1 : 0;
