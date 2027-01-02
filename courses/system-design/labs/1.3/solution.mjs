// One solution. Check it with: node labs/1.3/check.mjs solution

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
    const ok = this.#names.filter(name => this.#state.get(name).ok);
    return ok.length ? ok : [...this.#names]; // nobody looks healthy: fail open
  }

  // The server for the next request.
  pick() {
    const choices = this.healthy;
    return choices[this.#turn++ % choices.length];
  }

  // Called after every health check.
  report(name, ok) {
    const state = this.#state.get(name);
    if (ok === state.ok) { state.streak = 0; return; }
    state.streak++;
    if (state.streak < (ok ? this.healthyAfter : this.unhealthyAfter)) return;
    state.ok = ok;
    state.streak = 0;
  }
}
