// One solution. Check it with: node labs/1.2/check.mjs solution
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
    if (this.#busy >= this.workers && this.#waiting.length >= this.maxQueue) {
      return Promise.reject(new QueueFull());
    }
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
