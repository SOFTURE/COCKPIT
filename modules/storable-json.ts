// JSON text PostgreSQL's jsonb accepts. Values read from watched repositories may hold U+0000 or half of a surrogate
// pair, both valid in JSON and refused by jsonb: stored as they are, one project's file would fail its write and stop
// the scan for every project after it. Each becomes U+FFFD, the replacement character, in keys and values alike.

/** Every escape of a JSON text, consumed whole, so an escaped backslash before `u0000` is never read as one. */
const ESCAPE_PATTERN = /\\(?:u[0-9a-f]{4}|.)/g;
// JSON.stringify writes only an unpaired surrogate as an escape; a pair stays as it is.
const UNSTORABLE_PATTERN = /^\\u(?:0000|d[89a-f][0-9a-f]{2})$/;

export function toStorableJson(value: unknown): string {
  return JSON.stringify(value).replace(ESCAPE_PATTERN, (escape) => (UNSTORABLE_PATTERN.test(escape) ? "\uFFFD" : escape));
}
