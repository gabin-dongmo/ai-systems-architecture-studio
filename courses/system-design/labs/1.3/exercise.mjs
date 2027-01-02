// Exercise: stop sending requests to a server that fails its health checks.
// Check your work with: node labs/1.3/check.mjs

export class Targets {
  #names;
  #turn = 0;
  // One record per server. `streak` counts checks in a row that disagree with `ok`.
  #state = new Map();

  constructor(names, { unhealthyAfter = 2, healthyAfter = 2 } = {}) {
    this.#names = names;
    this.unhealthyAfter = unhealthyAfter;
    this.healthyAfter = healthyAfter;
    for (const name of names) this.#state.set(name, { ok: true, streak: 0 });
  }

  // Every server that should receive requests.
  get healthy() {
    // TODO 1: return only the servers whose state is ok.
    // TODO 3: if that leaves nobody, return all of them. This is called failing open.
    return [...this.#names];
  }

  // The server for the next request.
  pick() {
    const choices = this.healthy;
    return choices[this.#turn++ % choices.length];
  }

  // Called after every health check.
  report(name, ok) {
    const state = this.#state.get(name);
    // TODO 2: a check that agrees with state.ok resets the streak.
    // A check that disagrees adds one. When the streak reaches unhealthyAfter
    // (or healthyAfter on the way back), change state.ok and reset the streak.
  }
}
