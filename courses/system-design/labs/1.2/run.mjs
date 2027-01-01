// Send real HTTP requests at a steady rate and measure what the callers see.
//   node labs/1.2/run.mjs <requests per second> [instances] [pool|exercise|solution]
import { Agent, get } from 'node:http';
import { startService, WORKERS, WORK_MS } from './service.mjs';

const rate = Number(process.argv[2] ?? 100);
const instances = Number(process.argv[3] ?? 1);
const version = process.argv[4] ?? 'pool';
if (!(rate > 0 && rate <= 1000) || !(Number.isInteger(instances) && instances >= 1 && instances <= 10) || !['pool', 'exercise', 'solution'].includes(version)) {
  console.error('Usage: node labs/1.2/run.mjs <1 to 1000 requests per second> [1 to 10 instances] [pool|exercise|solution]');
  process.exit(1);
}
const SECONDS = 8, PATIENCE = 1000, MAX_QUEUE = 40;

const { Pool } = await import(`./${version}.mjs`);
const services = await Promise.all(Array.from({ length: instances }, () => startService(Pool, version === 'pool' ? Infinity : MAX_QUEUE)));
const agent = new Agent({ keepAlive: true, maxSockets: Infinity });

// One caller. It gives up after a second, as an impatient person would.
function call(port) {
  const start = performance.now();
  return new Promise(resolve => {
    const done = result => resolve({ result, ms: performance.now() - start });
    const request = get({ port, host: '127.0.0.1', agent }, response => {
      response.resume();
      response.on('end', () => done(response.statusCode === 200 ? 'served' : 'refused'));
      response.on('error', () => done('gave up'));
    });
    const timer = setTimeout(() => request.destroy(), PATIENCE);
    request.on('close', () => clearTimeout(timer));
    request.on('error', () => done('gave up'));
  });
}

// Arrivals are random and do not wait for earlier answers. Real visitors don't either.
const calls = [], begin = performance.now();
let next = 0, longest = 0;
await new Promise(finished => {
  const timer = setInterval(() => {
    const now = performance.now() - begin;
    for (; next <= now && next < SECONDS * 1000; next += -Math.log(1 - Math.random()) * 1000 / rate) {
      calls.push(call(services[calls.length % instances].port)); // takes turns, like a simple load balancer
    }
    longest = Math.max(longest, ...services.map(s => s.pool.queued));
    if (now >= SECONDS * 1000) { clearInterval(timer); finished(); }
  }, 2);
});
const results = await Promise.all(calls);
services.forEach(s => s.stop());
agent.destroy();

const served = results.filter(r => r.result === 'served').map(r => r.ms).sort((a, b) => a - b);
const total = name => results.filter(r => r.result === name).length;
const percentile = p => served.length ? Math.round(served[Math.min(served.length - 1, Math.floor(served.length * p))]) + ' ms' : 'none';
const capacity = instances * WORKERS * 1000 / WORK_MS;
console.log(`Load        ${rate} requests/s on ${instances} instance${instances > 1 ? 's' : ''}, about ${Math.round(100 * rate / capacity)}% of capacity`);
console.log(`Served      ${Math.round(served.length / SECONDS)} requests/s in time`);
console.log(`Half within ${percentile(0.5)}`);
console.log(`95% within  ${percentile(0.95)}`);
console.log(`Gave up     ${total('gave up')}`);
console.log(`Refused     ${total('refused')}`);
console.log(`Longest queue on one instance: ${longest}`);
