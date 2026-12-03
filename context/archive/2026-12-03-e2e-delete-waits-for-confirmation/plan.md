# Plan: e2e-delete-waits-for-confirmation

## Approach
Add `e2e/confirm-dialog.ts` with `confirmAndWait(dialog, button)`: press the named button inside the confirmation and
wait for the dialog to close, which happens only when its action settled (a failed action keeps it open and the test
fails there). Use it for every delete confirmation in the suite.

## Phase 1: One wait for every delete confirmation
- Files: `e2e/confirm-dialog.ts`, `e2e/grouped-projects.spec.ts`, `e2e/project-groups.spec.ts`,
  `e2e/project-settings.spec.ts`, `e2e/scheduled.spec.ts`, `e2e/broadcast.spec.ts`.
- Done when: with the delete's server action held 3 s the fixed grouped-projects test passes (the old one fails as in
  CI); the touched specs pass locally with 4 workers; typecheck and lint green; e2e and e2e under load green in PR CI.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: One wait for every delete confirmation

#### Automated
- [x] 1.1 `confirmAndWait` helper; every delete confirmation in the suite uses it — e959eca
- [x] 1.2 Gates green: typecheck, lint; forced race (action held 3 s) passes with the fix and fails without it; touched specs with 4 workers green — e959eca (forced race: old test fails as in CI, Fir desk count 1; fixed test 3/3 passed; grouped-projects + project-groups + project-settings + scheduled + broadcast with --workers=4: 33/33 passed twice)
