# Plan: broadcast-delete-by-sender

## Approach
Give `deleteBroadcast` a delete scope that becomes part of its `WHERE`, derive the scope from the signed-in member's
admin role in one small module, use it in the server action and to show or hide the delete button on both lists.

## Decisions (auto)
- See change.md `## Decisions (auto)`.

## Phase 1: Scope the delete to the sender or an admin (TDD)
- Files: `modules/projects/broadcasts.ts`, `src/broadcast/broadcast-delete-scope.ts`,
  `src/broadcast/build-broadcast-view.ts` (`sentBy` on the view), `app/(app)/broadcast/actions.ts`,
  `app/(app)/broadcast/(list)/page.tsx`, `app/(app)/actions/(list)/page.tsx`,
  `tests/broadcast/delete-broadcast.test.ts`, `tests/broadcast/broadcast-delete-scope.test.ts`.
- Done when: a teammate's delete of another member's broadcast removes nothing (its sends stay); the sender's and an
  admin's delete remove it; the lists show the button only where the delete is allowed; typecheck, lint, unit tests
  and the pull request's CI (gates, e2e, deploy-dry-run, cli-package, context-doctor) are green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Scope the delete to the sender or an admin

#### Automated
- [x] 1.1 New query and scope tests fail before the change and pass after it (1 query test and the scope suite failed; 10 pass) — b077ba5
- [x] 1.2 typecheck, lint and unit tests pass: 1728 passed (217 files) — b077ba5
