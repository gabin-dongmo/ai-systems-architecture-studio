// One solution. Check it with: node labs/1.1/check.mjs solution

const SECONDS_PER_DAY = 86_400;

// An ordinary day. Return requests per second.
//   visitsPerDay      how many visits arrive in a day
//   requestsPerVisit  how many requests one visit sends to your servers
//   peakFactor        how many times busier the busiest hour is than the average
export function dailyLoad({ visitsPerDay, requestsPerVisit, peakFactor }) {
  const average = visitsPerDay * requestsPerVisit / SECONDS_PER_DAY;
  return { average, peak: average * peakFactor };
}

// A sale opens, and people arrive within a few minutes. Return requests per second.
export function saleLoad({ people, requestsPerVisit, minutes }) {
  return people * requestsPerVisit / (minutes * 60);
}

// How many servers carry this load if each should be at most `target` busy?
// 0.6 means 60%. You cannot run part of a server, and one is the minimum.
export function serversNeeded({ load, perServer, target }) {
  return Math.max(1, Math.ceil(load / (perServer * target)));
}

// Database growth in gigabytes per year. Use 1 GB = 1,000,000 KB.
// `copies` counts the original, replicas and indexes together.
export function storagePerYear({ recordsPerDay, kilobytes, copies }) {
  return recordsPerDay * kilobytes * copies * 365 / 1_000_000;
}
