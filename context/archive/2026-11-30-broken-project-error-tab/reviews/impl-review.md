# Implementation review: broken-project-error-tab

Verdict: approve (auto).

## Checked
- Drift from plan: none. `buildProjectTabs` takes `brokenReasons`; `buildErrorReasons` maps the overview row's
  reasons in order; `ErrorTab` is one `SectionCard` with theme `ListEntry` rows and red `Status` words; the page reads
  the overview's cached row, so status and reasons come from `buildOverview` → `getProjectStatus` (one rule).
- Layout rule: Error first, default while shown, a requested `?tab=` still wins (unit and e2e); counter = reasons;
  theme components and tokens only; `ReadFailureNotice` became `ReadFailureDetails` inside the `state_unreadable`
  row and is gone from above the tabs (e2e: the read failure shows on Error and not on Roadmaps).
- Copy: `projectPage.tabs.error` and `projectPage.errorTab` in `messages/en.ts` and `messages/pl.ts`.
- Tests: tabs (3 new), reasons and view (9 new, all four reasons, exact text and links); e2e
  `project-error-tab.spec.ts` at 1280 and 390 px, `project-page.spec.ts` read failure moved to the Error tab; full
  e2e 134/134 locally.
- Screenshots inspected at 1280 and 390 px, light and dark: the card fits, rows wrap on a phone, no horizontal scroll.

## Findings
1. Suggestion, the header's green "Read" badge still shows on a broken project whose read succeeded; the Error tab is
   now the first thing below it. Kept: out of RP-1's scope, the read status is accurate.
