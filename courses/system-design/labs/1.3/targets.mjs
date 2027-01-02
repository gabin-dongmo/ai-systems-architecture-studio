// The list of servers behind a load balancer. This version takes turns and never looks at their health.

export class Targets {
  #names;
  #turn = 0;

  constructor(names) { this.#names = names; }

  // Every server that should receive requests.
  get healthy() { return [...this.#names]; }

  // The server for the next request.
  pick() {
    const choices = this.healthy;
    return choices[this.#turn++ % choices.length];
  }

  // Called after every health check.
  report(name, ok) {}
}
