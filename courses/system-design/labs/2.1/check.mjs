// node labs/2.1/check.mjs            checks exercise.mjs
// node labs/2.1/check.mjs solution   checks solution.mjs
import { encore, regions } from './regions.mjs';

const file = process.argv[2] === 'solution' ? 'solution' : 'exercise';
const { shareWithin, problemWith, chooseRegion } = await import(`./${file}.mjs`);
let failed = 0;
const check = (name, ok) => { console.log((ok ? 'pass  ' : 'FAIL  ') + name); failed += !ok; };
const region = name => regions.find(r => r.name === name);
const near = (a, b) => Math.abs(a - b) < 1e-6;

check('97% of visitors are close to Ireland', near(shareWithin(region('ireland'), encore), 0.97));
check('only 3% are close to Ohio', near(shareWithin(region('ohio'), encore), 0.03));
check('Ohio breaks the promise about data', problemWith(region('ohio'), encore) === 'place');
check('Stockholm lacks a service', problemWith(region('stockholm'), encore) === 'services');
check('Ireland has no problem', problemWith(region('ireland'), encore) === null);
const strict = { ...encore, maxRoundTrip: 25 };
check('with a limit of 25 ms, Ireland is too far', problemWith(region('ireland'), strict) === 'distance');
check('Encore goes to Ireland', chooseRegion(regions, encore)?.name === 'ireland');
check('with a limit of 25 ms, Encore pays more for Frankfurt', chooseRegion(regions, strict)?.name === 'frankfurt');
check('if nothing fits, the answer is null', chooseRegion(regions, { ...encore, maxRoundTrip: 5 }) === null && chooseRegion([], encore) === null);

console.log(failed ? `\n${failed} to go.` : '\nAll checks pass.');
process.exitCode = failed ? 1 : 0;
