// node labs/1.3/check.mjs            checks exercise.mjs
// node labs/1.3/check.mjs solution   checks solution.mjs
const file = process.argv[2] === 'solution' ? 'solution' : 'exercise';
const { Targets } = await import(`./${file}.mjs`);
let failed = 0;
const check = (name, ok) => { console.log((ok ? 'pass  ' : 'FAIL  ') + name); failed += !ok; };
const fresh = options => new Targets(['A', 'B', 'C'], options);
const names = targets => [...new Set(Array.from({ length: 6 }, () => targets.pick()))].sort().join('');

const a = fresh();
check('healthy servers take turns', names(a) === 'ABC');
a.report('B', false);
check('one failed check is not enough to remove a server', names(a) === 'ABC');
a.report('B', true); a.report('B', false);
check('a good check in between starts the count again', names(a) === 'ABC');
a.report('B', false);
check('two failed checks in a row remove it', names(a) === 'AC');
a.report('B', true);
check('one good check is not enough to bring it back', names(a) === 'AC');
a.report('B', true);
check('two good checks in a row bring it back', names(a) === 'ABC');

const b = fresh();
for (const name of 'ABC') { b.report(name, false); b.report(name, false); }
check('if every server looks ill, all of them keep working', names(b) === 'ABC');
b.report('C', true); b.report('C', true);
check('the first server to recover takes over', names(b) === 'C');

const c = fresh({ unhealthyAfter: 3, healthyAfter: 1 });
c.report('A', false); c.report('A', false);
const patient = names(c);
c.report('A', false);
check('the limits can be changed', patient === 'ABC' && names(c) === 'BC');

console.log(failed ? `\n${failed} to go.` : '\nAll checks pass. Now try: node labs/1.3/run.mjs ' + file);
process.exitCode = failed ? 1 : 0;
