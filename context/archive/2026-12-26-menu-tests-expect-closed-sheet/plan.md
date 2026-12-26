# Plan: menu-tests-expect-closed-sheet

## Approach
One helper file, `e2e/open-sheet-on-phone.ts`, with `openSheetOnPhone` and `expectSheetClosed`. After a press the specs wait
for the sheet to be gone, check the page, open the menu again and read the active link.

## Phase 1: Specs

- Files: `e2e/open-sheet-on-phone.ts`, `e2e/scheduled.spec.ts`, `e2e/grouped-sidebar.spec.ts`, `e2e/phone-menu.spec.ts`.
- Mode: test-only.
- Done when: the menu's specs pass in repeated runs and the full e2e suite is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Specs

#### Automated
- [x] 1.1 No spec reads the phone menu after a press without opening it again — 53f7eed6
- [x] 1.2 The menu's specs green in three runs in a row (19 tests each) — 53f7eed6
