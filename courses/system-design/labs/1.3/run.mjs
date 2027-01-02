// Three servers behind a small load balancer. One of them dies and comes back.
//   node labs/1.3/run.mjs [targets|exercise|solution] [crash|shared]
// crash   server B stops after 2 seconds and restarts after 5
// shared  the database behind the health checks fails, but every server can still answer
import { createServer, get } from 'node:http';

const version = process.argv[2] ?? 'targets', story = process.argv[3] ?? 'crash';
if (!['targets', 'exercise', 'solution'].includes(version) || !['crash', 'shared'].includes(story)) {
  console.error('Usage: node labs/1.3/run.mjs [targets|exercise|solution] [crash|shared]');
  process.exit(1);
}
const { Targets } = await import(`./${version}.mjs`);
const SECONDS = 8, RATE = 60, CHECK_EVERY = 250;
const names = ['A', 'B', 'C'], servers = {}, ports = {};
let databaseUp = true;

async function start(name) {
  const server = createServer((request, response) => {
    if (request.url === '/health') return response.writeHead(databaseUp ? 200 : 503).end();
    setTimeout(() => response.end(`Hello from ${name}\n`), 5);
  });
  await new Promise((ready, problem) => { server.on('error', problem); server.listen(ports[name] ?? 0, '127.0.0.1', ready); });
  ports[name] = server.address().port;
  servers[name] = server;
}
function crash(name) { servers[name].closeAllConnections(); servers[name].close(); }

// True if the server answers with 200 in time.
const ask = (name, path) => new Promise(resolve => {
  const request = get({ host: '127.0.0.1', port: ports[name], path, agent: false, timeout: 500 }, response => {
    response.resume();
    response.on('end', () => resolve(response.statusCode === 200));
    response.on('error', () => resolve(false));
  });
  request.on('timeout', () => request.destroy());
  request.on('error', () => resolve(false));
});

for (const name of names) await start(name);
const targets = new Targets(names);
const second = Array.from({ length: SECONDS }, () => ({ served: 0, failed: 0, used: new Set() }));
const begin = performance.now(), pending = [];

const checks = setInterval(() => names.forEach(async name => targets.report(name, await ask(name, '/health'))), CHECK_EVERY);
if (story === 'crash') {
  setTimeout(() => crash('B'), 2000);
  setTimeout(() => start('B'), 5000);
} else {
  setTimeout(() => { databaseUp = false; }, 2000);
  setTimeout(() => { databaseUp = true; }, 5000);
}
let sent = 0;
await new Promise(finished => {
  const timer = setInterval(() => {
    const now = performance.now() - begin;
    for (; sent < RATE * SECONDS && sent * 1000 / RATE <= now; sent++) {
      const row = second[Math.floor(sent / RATE)], name = targets.pick();
      if (!name) { row.failed++; continue; }
      pending.push(ask(name, '/').then(ok => { if (ok) { row.served++; row.used.add(name); } else row.failed++; }));
    }
    if (sent >= RATE * SECONDS) { clearInterval(timer); finished(); }
  }, 5);
});
await Promise.all(pending);
clearInterval(checks);
names.forEach(crash);

const events = story === 'crash' ? { 3: 'B crashes', 6: 'B restarts' } : { 3: 'the database fails', 6: 'the database is back' };
console.log('Second  Served  Failed  Answered by');
second.forEach((row, i) => console.log(`${String(i + 1).padStart(6)}${String(row.served).padStart(8)}${String(row.failed).padStart(8)}  ${[...row.used].sort().join(' ').padEnd(8)}${events[i + 1] ? '<- ' + events[i + 1] : ''}`));
const failures = second.reduce((sum, row) => sum + row.failed, 0);
console.log(`\nFailed  ${failures} of ${RATE * SECONDS} requests. Availability in these ${SECONDS} seconds: ${(100 * (1 - failures / (RATE * SECONDS))).toFixed(1)}%`);
process.exit(0);
