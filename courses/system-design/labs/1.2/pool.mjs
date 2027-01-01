// A fixed number of workers and one queue, like a thread pool or a database connection pool.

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

// Thrown when the pool refuses a job.
export class QueueFull extends Error {
  constructor() { super('The queue is full.'); }
}
