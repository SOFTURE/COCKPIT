# Implementation review: workflow-broadcast-dispatch

Verdict: approve (auto).

## Checked
- Drift from plan: none in scope. The ref is stored per send (`dispatch_ref`, each project's default branch) instead
  of one `workflow_ref` on the broadcast, because the picked projects can have different default branches; recorded
  under Decisions (auto) in `change.md`.
- Access: `ForgeClient.dispatchWorkflow` is the only new write; `tests/forge/no-other-writes.test.ts` calls every
  client method and sees exactly the issue POST and the dispatch POST. `listWorkflows` is a GET.
- Idempotency: a send already `dispatched` or held by a live request is left alone; a stale `creating` workflow send
  and a dispatch whose answer was lost become `dispatch_unknown`, which a resubmitted form leaves alone and only Retry
  dispatches again (`tests/broadcast/send-workflow-broadcast.test.ts`).
- No issue and no routine wake for a workflow broadcast (same test file); issue broadcasts unchanged (the existing
  broadcast unit tests and `e2e/broadcast.spec.ts` pass unchanged).
- Migration 0017 (renumbered after master took 0015 and RP-3 took 0016): old broadcasts read as `issue`, the kind fields are database constraints, the one-line rollback is
  executed by `tests/projects/broadcast-kind-migration.test.ts`.
- UI: kind switch, workflow select with the projects that lack the workflow, inputs, kind badge on the list and the
  detail, dispatch rows with the ref and the run link, a 422 row with its HTTP status and Retry; theme components and
  tokens only, every string in `messages/en.ts` and `messages/pl.ts`. Screenshots at 1280 and 390 px, light and dark,
  inspected (evidence store).
- Gates: typecheck, lint (with the language check), 1139 unit tests, build, the full e2e suite (139 passed).

## Findings
1. Warning, the compose card said "COCKPIT creates exactly one cockpit issue in every project you pick" in the
   workflow mode too. Fixed: the card text is neutral and a hint under the kind switch names what each kind does.
2. Suggestion, the inputs are stored as `jsonb`, which keeps no key order, so the detail page showed them in the
   database's order. Fixed: the detail page lists them by key.
3. Warning, at 390 px a picked workflow's long label widened the form past the screen (cut off, not scrolled, so
   the overflow check missed it). Fixed: the form's grid column can shrink (`grid-cols-1`) and the select truncates
   the label; the phone e2e now picks a workflow and checks the form fits 390 px (it fails without the fix: 491 px).
