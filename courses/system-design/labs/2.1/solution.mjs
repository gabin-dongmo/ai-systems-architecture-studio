// One solution. Check it with: node labs/2.1/check.mjs solution

// The share of visitors whose round trip to this region is at most maxRoundTrip.
export function shareWithin(region, needs) {
  return Object.entries(needs.visitors)
    .filter(([group]) => region.roundTrip[group] <= needs.maxRoundTrip)
    .reduce((sum, [, share]) => sum + share, 0);
}

// Why this region cannot be used: 'place', 'services' or 'distance'. Null if it can.
// The order matters. A promise about data comes before a missing service, and both before speed.
export function problemWith(region, needs) {
  if (!needs.places.includes(region.place)) return 'place';
  if (!needs.services.every(service => region.services.includes(service))) return 'services';
  // Shares such as 0.55 + 0.25 are not exact in binary, so allow a tiny difference.
  if (shareWithin(region, needs) < needs.share - 1e-9) return 'distance';
  return null;
}

// The cheapest region that has no problem, or null if none is left.
export function chooseRegion(regions, needs) {
  const possible = regions.filter(region => problemWith(region, needs) === null);
  return possible.sort((a, b) => a.price - b.price)[0] ?? null;
}
