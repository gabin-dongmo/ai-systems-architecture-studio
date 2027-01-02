// Practice data. The distances, prices and services are invented, but plausible.
// Look up the real ones before you choose a region for real work.
//   place       where the region's data centers are
//   price       100 is the cheapest region
//   roundTrip   milliseconds to each group of visitors

export const regions = [
  { name: 'frankfurt', place: 'EU', price: 112, services: ['containers', 'database', 'cdn', 'email'], roundTrip: { germany: 12, france: 18, uk: 20, usa: 95 } },
  { name: 'ireland', place: 'EU', price: 104, services: ['containers', 'database', 'cdn', 'email'], roundTrip: { germany: 32, france: 26, uk: 14, usa: 78 } },
  { name: 'stockholm', place: 'EU', price: 100, services: ['containers', 'database', 'cdn'], roundTrip: { germany: 28, france: 38, uk: 36, usa: 110 } },
  { name: 'ohio', place: 'US', price: 100, services: ['containers', 'database', 'cdn', 'email'], roundTrip: { germany: 105, france: 98, uk: 90, usa: 30 } },
];

// Encore sells tickets for concerts in Europe. `visitors` are shares that add up to 1.
export const encore = {
  places: ['EU'],                                       // the owners promised to keep customer data here
  services: ['containers', 'database', 'cdn', 'email'], // what the design needs
  visitors: { germany: 0.55, france: 0.25, uk: 0.17, usa: 0.03 },
  maxRoundTrip: 35,                                     // milliseconds
  share: 0.95,                                          // for at least this share of visitors
};
