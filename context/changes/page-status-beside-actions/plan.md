# Plan: page-status-beside-actions

## Approach
`PageLayout` (`src/shell/page-layout.tsx`) gains an optional `status` prop. With it, the header's actions become one
row (`data-slot="page-actions-row"`): the actions on the left, the status (`data-slot="page-status"`, small text,
wrapping) pushed to the right with `ms-auto`. Without `status` the header renders exactly as today. The project page
passes its read badge, the access check, "Read <time>" and "State updated <date>" as `status` instead of a line under
the header. A unit test locks the markup; the project-page e2e checks the row at 1280 and 390 px.

## Phase 1: Status slot and the project page

- Files: `src/shell/page-layout.tsx`, `app/(app)/projects/[owner]/[name]/page.tsx`, `tests/shell/page-layout-markup.test.tsx`,
  `e2e/project-page.spec.ts`.
- Mode: TDD (unit test red first).
- Contract: `PageLayout({ status })` renders `page-actions-row` holding the actions and then `page-status`; no status,
  no row (unchanged markup); status without actions renders the row with the status alone.
- Done when: unit tests cover status with actions, without status, status without actions; the e2e asserts on the
  project page that the read badge sits on the History button's line (middles within 2 px) and ends at the header's
  right edge at 1280 px, and that the page does not scroll sideways at 390 px; typecheck, lint, test, e2e
  `project-page` green; screenshots at 1280 and 390, light and dark, looked at.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Status slot and the project page

#### Automated
- [ ] 1.1 Unit tests for the status slot red first, then green
- [ ] 1.2 Project page passes its read line as `status`; e2e layout check at 1280 and 390 px green
- [ ] 1.3 Gates green: typecheck, lint, test, e2e `project-page`; `npx softure-skills doctor` OK
- [ ] 1.4 Screenshots at 1280 and 390 px, light and dark, looked at
