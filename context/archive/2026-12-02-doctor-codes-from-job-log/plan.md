# Plan: doctor-codes-from-job-log

## Approach
Add one read to the forge client, `getJobLog(owner, name, jobId)` (text, redirect followed, size-capped), routed per
repository like every other read. Parse the doctor's log line with a pure function next to `parseFailureCodes`. In
`readDoctor`, a failing doctor whose codes are unknown (jobs fallback, or a check run without a readable codes
annotation) reads the job log once and takes its codes. The e2e fake forge gets a logs route and a project whose
checks are refused and whose doctor job fails; the overview shows its codes.

## Phase 1: Codes from the job log

- Files: `src/doctor/parse-failure-codes.ts` (`findLogFailureCodes`), `src/forge/client.ts` (`getJobLog`),
  `src/forge/token-router.ts`, `src/forge/runs.ts` (comment only if needed), `src/doctor/read-doctor.ts`,
  `tests/doctor/parse-failure-codes.test.ts`, `tests/doctor/read-doctor.test.ts`, `tests/forge/token-router.test.ts`
  (routing), test fakes that implement `ForgeClient`, `e2e/fake-forge.ts`, `e2e/overview.spec.ts`.
- Mode: TDD (unit tests red first).
- Contract: `getJobLog` answers `ForgeRead<string>`; 404/403/401 map like JSON reads; a body above 5 MB is
  `invalid_answer`. `readDoctor` returns `{ kind: "failing", codes }` with the log's codes, `codes: null` when the
  log has no line or cannot be read, `rate_limited` on a rate limit.
- Done when: unit tests cover the last-line rule, timestamps and the `::error` line, the jobs fallback with codes,
  a refused log, a rate-limited log, and the annotation-less check run; the e2e shows "Doctor: N failures" with the
  codes for a project whose check runs are refused; typecheck, lint, test and e2e are green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Codes from the job log

#### Automated
- [x] 1.1 `findLogFailureCodes` unit tests red first, then green — 792aa01
- [x] 1.2 `readDoctor` tests for the log path red first, then green — 792aa01
- [x] 1.3 `getJobLog` routed per repository (token-router test) — 792aa01
- [x] 1.4 e2e: a project with refused check runs shows its doctor codes on the overview — 792aa01
- [x] 1.5 Gates green: typecheck, lint, test (1400/1400), e2e (152/152); `npx softure-skills doctor` OK — 792aa01
