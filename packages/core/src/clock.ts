// Time-dependent logic reads the current time from a Clock, never from Date.now()
// directly, so tests can move time across freshness windows and date boundaries.
export interface Clock {
  /** Current time in Unix epoch milliseconds. */
  now(): number;
}

export const systemClock: Clock = {
  now: () => Date.now(),
};
