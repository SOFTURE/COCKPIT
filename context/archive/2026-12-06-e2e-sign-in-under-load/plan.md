# Plan: e2e-sign-in-under-load

## Approach
No code change: the cause is fixed upstream (SOFTURE/AI#1554) and master runs the fixed helper. The change proves it
under load and closes #187 with its pull request.

## Decisions (auto)
- No local wrapper around `submitLogin`: the fix lives in `@softure-ai/testing` (AGENTS.md, SOFTURE packages first).
- Proof is the full suite under `--workers=4` with extra CPU load, three times, plus the CI history since the fix; a
  focused run of `overview.spec.ts` alone would not load the server the way the issue's run did.

## Phase 1: Verify under load
- Files: none outside this change folder.
- Mode: verification.
- Done when: four full local e2e runs under `--workers=4` (three with extra CPU load) pass with no sign-in failure, and
  the pull request's CI `e2e` job passes.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Verify under load

#### Automated
- [x] 1.1 Four full local e2e runs under `--workers=4` pass with no `submitLogin` failure: 213 passed, 1 skipped by design, 0 failed each (4.0, 4.6, 4.8, 4.9 min; runs 2 to 4 with two extra CPU-bound processes; master c8438d8, 2026-12-06)
- [x] 1.2 CI history since 2026-12-01 holds no `submitLogin` failure: the nine failed or re-run `ci` runs listed in research.md fail elsewhere; last sign-in failure run 46479406573 (2026-11-30)
