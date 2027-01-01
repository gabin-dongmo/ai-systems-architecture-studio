// Exercise: stop the queue from growing without limit.
// Check your work with: node labs/1.2/check.mjs
import { QueueFull } from './pool.mjs';

export class Pool {
  #waiting = [];
  #busy = 0;

  constructor({ workers, maxQueue = Infinity }) {
    this.workers = workers;
    this.maxQueue = maxQueue;
  }

  get busy() { return this.#busy; }
  get queued() { return this.#waiting.length; }

  // Run job() when a worker is free. Returns a promise for its result.
  submit(job) {
    // TODO: when every worker is busy and maxQueue jobs already wait, refuse this one.
    // Return a promise rejected with new QueueFull(). The job must never run.
    return new Promise((resolve, reject) => {
      this.#waiting.push({ job, resolve, reject });
      this.#next();
    });
  }

  #next() {
    if (this.#busy >= this.workers || !this.#waiting.length) return;
    const { job, resolve, reject } = this.#waiting.shift();
    this.#busy++;
    Promise.resolve().then(job).then(resolve, reject).finally(() => {
      this.#busy--;
      this.#next();
    });
  }
}
