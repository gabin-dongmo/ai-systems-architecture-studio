// node labs/1.1/check.mjs            checks exercise.mjs
// node labs/1.1/check.mjs solution   checks solution.mjs
const file = process.argv[2] === 'solution' ? 'solution' : 'exercise';
const { dailyLoad, saleLoad, serversNeeded, storagePerYear } = await import(`./${file}.mjs`);
let failed = 0;
const check = (name, ok) => { console.log((ok ? 'pass  ' : 'FAIL  ') + name); failed += !ok; };
const near = (actual, expected) => Math.abs(actual - expected) <= expected * 0.01;

// The ticket shop from the lesson.
const day = dailyLoad({ visitsPerDay: 300_000, requestsPerVisit: 12, peakFactor: 5 });
check('average load on an ordinary day', near(day.average, 41.67));
check('peak load on an ordinary day', near(day.peak, 208.3));
const sale = saleLoad({ people: 60_000, requestsPerVisit: 12, minutes: 5 });
check('load when a big sale opens', near(sale, 2400));
check('servers for an ordinary peak', serversNeeded({ load: day.peak, perServer: 200, target: 0.6 }) === 2);
check('servers for the sale', serversNeeded({ load: sale, perServer: 200, target: 0.6 }) === 20);
check('even a quiet service needs one server', serversNeeded({ load: 0, perServer: 200, target: 0.6 }) === 1);
check('order storage per year', near(storagePerYear({ recordsPerDay: 10_000, kilobytes: 2, copies: 3 }), 21.9));

if (!failed) {
  console.log(`\nAll checks pass. The sale is ${Math.round(sale / day.average)} times the average load.`);
} else console.log(`\n${failed} to go.`);
process.exitCode = failed ? 1 : 0;
