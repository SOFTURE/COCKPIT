# Implementation review: pages-never-freeze-the-app

Verdict: approve (auto).

Checked against plan.md and change.md:

- Cause removed, not hidden: no read goes through a server action any more (`listWorkflowsAction` deleted, guard test
  `tests/shell/no-read-actions.test.ts`), and no slow read is streamed into a page render (Settings moved too). The e2e
  measured both failure modes before the fix (navigation committed after 9 s although its answer came in 0.06 s).
- Auth: `/api/workflows` answers signed-in users only (as `/api/scan-progress`); `/api/repository-suggestions` answers
  admins only, so a teammate's Settings visit still asks the forge nothing (FR-16).
- External data enters as unknown: both routes' answers are narrowed with zod schemas in the browser; round-trip tests.
- Stale data: the workflow listing is cached 2 minutes; the run still re-reads the picked workflow before dispatching
  (`readChosenWorkflow`), so a stale list never dispatches a removed workflow.
- 404s: a loading boundary above a page that calls `notFound()` or `requireRole` turned its 404 into a 200 (caught by
  the e2e); list screens moved into route groups and a test keeps both rules.
- Copy: the page skeleton's label is in both dictionaries; the Polish e2e passes.
- Drift from plan: the approach changed from a streamed promise to client reads after the e2e; plan and change record
  it, lesson L-001 written.

Findings:
- F1 (warning, filed): `e2e/packages.spec.ts` failed once on its 70 s budget in a full local run and passed in the two
  following full runs; not touched by this change's code paths beyond its new loading boundary (the navigation step
  passed). Filed as SOFTURE/COCKPIT#214 per the flaky-test rule.
- F2 (gap, filed): the theme's `TabBar` renders plain links, so a tab click reloads the document: SOFTURE/AI#1575.
  Adopting its `linkComponent` is a follow-up once the package ships it.
