# Plan: doctor-run-as-row

## Approach
Move the history's private `RunRow` into `src/shell/run-row.tsx` as `RunRow` (title, url or null, result, result word,
data attributes): a theme `ListEntry` whose whole row opens the run when it has a URL, with the shared `RunResultBadge`
in the status slot. The CI and quality-review tabs keep drawing it (same output). The Doctor tab draws its run with the
same row inside the same bordered list ("The doctor's run"): title "Latest commit on the main branch", badge
Passed / Running / Failed from `runResults`, `data-doctor-state` kept on the badge. A failing doctor's findings list,
"no findings" line and "more findings" line follow under it as before. The loose "Open the run" paragraph is removed.

## Key decisions
- Doctor kinds map to run results: `ok` → `passed`, `pending` → `running`, `failing` → `failed`; the words come from
  `projectHistory.runResults`, so the row reads exactly like a CI run.
- Copy: `projectHistory.doctorOk/doctorPending/doctorFailing/openRun` are removed; new `doctorRunTitle` and
  `doctorRunLabel`; `doctorNoFindings` drops "Open the run" (the row opens it). `doctorMissing` stays.
- No URL (forge gave none): the row renders without a link, the badge still shows the state.

## Phase 1: Shared row and the Doctor tab (test-after)
- 1.1 `src/shell/run-row.tsx` (`RunRow`), history CI/quality-review rows switched to it.
- 1.2 `DoctorBody` draws the run row; copy en/pl updated; dictionaries test still passes.
- 1.3 Unit test `tests/project-page/doctor-section.test.tsx`: ok/pending/failing render one run row with the right
  badge tone and the row link, no loose "Open the run" link; failing lists findings; a null URL gives no link; missing
  is one line.
- 1.4 Gates: typecheck, lint, test.
Done when: the gates pass and the unit test covers every doctor kind.

## Phase 2: e2e and evidence
- 2.1 `e2e/project-history.spec.ts`: the doctor run row (badge "Failed", row link to the run), no "Open the run" link;
  web-first assertions only.
- 2.2 Build and `e2e/project-history.spec.ts` + `e2e/polish.spec.ts` green locally.
- 2.3 Evidence 1280/390 light/dark of the Doctor tab, saved to the project files and inspected.
- 2.4 Pull request CI green on every job.

## Progress
### Phase 1: Shared row and the Doctor tab
- [x] 1.1 Shared `RunRow` in `src/shell/run-row.tsx`, CI and quality-review rows use it — cb0c530
- [x] 1.2 Doctor tab draws its run as the row; copy en/pl — cb0c530
- [x] 1.3 Unit test of every doctor kind (`tests/project-page/doctor-section.test.tsx`, 6 tests) — cb0c530
- [x] 1.4 Gates green: typecheck, lint, test (200 files, 1537 tests) — cb0c530
### Phase 2: e2e and evidence
- [x] 2.1 e2e doctor assertions updated (run row, Failed badge, row link, no loose link) — cb0c530
- [x] 2.2 `npm run build`, then `e2e/project-history.spec.ts` + `e2e/polish.spec.ts` green locally (5/5, 1.1 min); the full suite runs in the PR's e2e job
- [x] 2.3 Evidence 1280/390 light/dark saved and inspected: `/mnt/project-files/cockpit/evidence/doctor-run-as-row/` (01-doctor-tab, 4 files)
- [x] 2.4 Pull request CI green on every job (gates, e2e, deploy-dry-run, cli-package, context-doctor), checked on the final head before the merge
