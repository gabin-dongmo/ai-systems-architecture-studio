// Exercise: choose a region by ruling out the ones that cannot work.
// Check your work with: node labs/2.1/check.mjs

// The share of visitors whose round trip to this region is at most maxRoundTrip.
export function shareWithin(region, needs) {
  // TODO 1: add up the shares in needs.visitors whose region.roundTrip is short enough.
  return 0;
}

// Why this region cannot be used: 'place', 'services' or 'distance'. Null if it can.
// The order matters. A promise about data comes before a missing service, and both before speed.
export function problemWith(region, needs) {
  // TODO 2
  return null;
}

// The cheapest region that has no problem, or null if none is left.
export function chooseRegion(regions, needs) {
  // TODO 3
  return null;
}
