# Plan: readable-inbox

## Approach
1. `src/inbox/entry-summary.ts` (pure): `getEntrySummary(text, item)` → `{ title, body, origin }`.
2. `buildInbox` adds `sourceTitle` from the state's active and queued roadmaps (`getRoadmapTitles`).
3. `src/inbox/inbox-entry-dialog.tsx` (client): the list row with a title button and an optional "Details and answer"
   button that open one controlled dialog.
4. `InboxRow` composes the compact row and the dialog body; the answer form moves into the dialog; `formatDay` from
   both pages.
5. Messages in `en` and `pl`; tests and e2e as change.md lists.

## Key decisions
- One shared row component, so the inbox and the project page change together.
- The dialog shows the project's own text unchanged and says it is the project's wording, instead of guessing a
  translation.

## Phase 1: Compact row and details dialog
- Files: as change.md's Owns.
- Mode: TDD for the summary and the source title; markup tests after the row; e2e after.
- Done when: unit and e2e listed in change.md pass; screenshots at 1280 and 390 px, light and dark, inspected and
  stored; gates green; PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Compact row and details dialog

#### Automated
- [x] 1.1 Entry summary and the source roadmap title — 9481325
- [x] 1.2 Compact row and details dialog shared by the inbox and the project page — 9481325
- [x] 1.3 E2e answers from the dialog; Polish dialog; 390 px touch targets — 9481325
- [x] 1.4 Gates green: typecheck, lint, unit, e2e — 9481325 (verified by agent)

#### Manual
- [x] 1.5 Screenshots at 1280 and 390 px, light and dark, inspected (verified by agent: cockpit/evidence/readable-inbox/01-inbox, 02-dialog at 1280/390 light/dark)
