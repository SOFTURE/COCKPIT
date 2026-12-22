// The limits the inbox and the answer rule share (a client-safe module): how long an answer's note may be, and when a
// claim counts as left behind.
export const MAX_NOTE_LENGTH = 2000;

/** A claim still `creating` after this long belongs to a request that died; the next answer takes it over. */
export const STALE_CLAIM_MS = 10 * 60_000;
