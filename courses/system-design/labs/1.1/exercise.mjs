// Exercise: turn a product brief into numbers.
// Check your work with: node labs/1.1/check.mjs

const SECONDS_PER_DAY = 86_400;

// An ordinary day. Return requests per second.
//   visitsPerDay      how many visits arrive in a day
//   requestsPerVisit  how many requests one visit sends to your servers
//   peakFactor        how many times busier the busiest hour is than the average
export function dailyLoad({ visitsPerDay, requestsPerVisit, peakFactor }) {
  // TODO
  return { average: 0, peak: 0 };
}

// A sale opens, and people arrive within a few minutes. Return requests per second.
export function saleLoad({ people, requestsPerVisit, minutes }) {
  // TODO
  return 0;
}

// How many servers carry this load if each should be at most `target` busy?
// 0.6 means 60%. You cannot run part of a server, and one is the minimum.
export function serversNeeded({ load, perServer, target }) {
  // TODO
  return 0;
}

// Database growth in gigabytes per year. Use 1 GB = 1,000,000 KB.
// `copies` counts the original, replicas and indexes together.
export function storagePerYear({ recordsPerDay, kilobytes, copies }) {
  // TODO
  return 0;
}
