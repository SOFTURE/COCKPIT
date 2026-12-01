# Plan: entry-dialog-header-footer

## Approach
1. `src/shell/details-dialog.tsx` (client, shared): `DetailsDialog` = theme `Dialog` + `DialogContent size="form"` with
   a sticky header (facts line, title, description), a body, and `DialogFooter sticky`; props are slots.
2. `getEntrySummary` gains `steps`, `reference`; drops a category label and the item before a full stop.
3. `InboxEntryDialog` renders `DetailsDialog`; `InboxRow` fills header (ID, kind, project, title, hint), body (steps or
   paragraph, reference, secret callout, original text in `<details>`, where-from list, answers list) and footer
   (answer form + issue note, or the answer state).
4. Messages: `answerMeanings` without the label prefix (the label renders beside it); new `dialogReference`,
   `dialogOriginal`.

## Key decisions
- Steps are derived only from clear list shapes (`;`, or two or more top-level commas); anything else stays a paragraph,
  and the original text is always one click away.
- The sticky header classes live in the one shared component until the theme ships `DialogHeader sticky` (AI#1576).

## Phase 1: Shared details dialog and the entry body
- Mode: TDD for the summary; markup test for the dialog; e2e after.
- Done when: unit + e2e pass; screenshots 1280/390 light/dark inspected and stored; gates green; PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Shared details dialog and the entry body

#### Automated
- [x] 1.1 Entry summary: label prefix, item before a full stop, reference, steps — 0c228b5
- [x] 1.2 Shared DetailsDialog with sticky header and footer; the entry dialog uses it — 0c228b5
- [x] 1.3 E2e: header and footer stay while the body scrolls at 390 px; answer from the footer; Polish headings — 0c228b5
- [x] 1.4 Gates green: typecheck, lint, unit, e2e — 0c228b5 (verified by agent: typecheck, lint, 1283 unit tests, e2e inbox/answer/project-page/polish locally; full e2e in PR CI)

#### Manual
- [x] 1.5 Screenshots at 1280 and 390 px, light and dark, inspected (verified by agent: cockpit/evidence/entry-dialog-header-footer/01-dialog-top, 02-dialog-bottom at 1280/390 light/dark)
