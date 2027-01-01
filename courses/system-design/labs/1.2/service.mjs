// A small ticket service. Each request needs about 20 ms from one of 4 workers,
// so one instance can finish about 200 requests per second.
import { createServer } from 'node:http';
import { QueueFull } from './pool.mjs';

export const WORKERS = 4;
export const WORK_MS = 20;

// Random work times, 20 ms on average. Timers fire up to 1 ms late, so ask for a little less.
const work = () => new Promise(done => setTimeout(done, Math.max(0, -Math.log(1 - Math.random()) * WORK_MS - 1)));

export async function startService(Pool, maxQueue) {
  const pool = new Pool({ workers: WORKERS, maxQueue });
  const server = createServer(async (request, response) => {
    try {
      await pool.submit(work);
      response.writeHead(200).end('Two seats are free.\n');
    } catch (error) {
      if (!(error instanceof QueueFull)) return response.writeHead(500).end('Something broke.\n');
      response.writeHead(503, { 'Retry-After': '1' }).end('Busy. Try again in a moment.\n');
    }
  });
  await new Promise(ready => server.listen(0, '127.0.0.1', ready));
  return { port: server.address().port, pool, stop: () => { server.closeAllConnections(); server.close(); } };
}
