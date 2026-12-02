# Implementation review: doctor-codes-from-job-log

Verdict: approve (auto).

- Plan drift: none. `getJobLog` on the client and the router, `findLogFailureCodes`, `readDoctor` reading the log
  for a failing doctor without codes (jobs fallback, and a check run without a readable codes annotation), the e2e
  fixture behind a redirect. One copy line follows: the history tab's Checks note now says the overview still shows
  the failure codes (`messages/en.ts`, `messages/pl.ts`).
- Correctness: the last codes line wins; the `::error title=...::` command line never matches; a log that is refused,
  gone, too large or without the line keeps `codes: null`; a rate limit stops the read as the other reads do. A
  passing or pending doctor reads no log (tested).
- Security: the token reaches only the API host; `tests/forge/job-log.test.ts` serves a real 302 to another origin
  and checks that the log host got no `Authorization`. The log is capped at 5 MB and only parsed into
  `{ code, count }`.
- NFR-7: one more GET, no write (`tests/forge/no-other-writes.test.ts` covers the new method).
- Tests: unit (parser, doctor read, client, router) seen red first; e2e `overview.spec.ts` shows
  "Doctor: 3 failures" with `roadmap-left ×1, state-stale ×2` for a project whose check runs are refused.
- No findings.
