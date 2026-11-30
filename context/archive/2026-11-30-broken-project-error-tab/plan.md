# Plan: broken-project-error-tab

## Approach
1. `buildProjectTabs` takes `brokenReasons: number`; when above zero an `error` tab comes first with that counter,
   and it is the fallback of `pickTab`; otherwise no `error` tab and Waiting stays the fallback. A requested tab
   still wins.
2. `src/project-page/error-reasons.ts`: `buildErrorReasons(row, failure)` → one entry per `row.brokenReasons`
   (order kept), each a discriminated union with its evidence: `ci_failed` (the `OverviewRun` of kind run),
   `doctor_failing` (the doctor result), `state_unreadable` (the `ProjectPageFailure`, or null when the read
   succeeded but the stored state no longer parses), `unhealthy` (the firing titles).
3. `src/project-page/error-tab.tsx`: `ErrorTab`, one `SectionCard` titled with the broken status's word, counter =
   reasons, one theme `ListEntry` per reason: the reason's sentence as the title, a red `Status` with the reason's
   short word on the right, the evidence as quiet meta with one external link per evidence (run, pull request,
   doctor job) and an in-app link to the Production tab for alerts. `ReadFailureNotice` becomes
   `ReadFailureDetails` (the same sentence and times, no box) used inside the `state_unreadable` row; the page no
   longer shows it above the tabs.
4. The page reads the overview row (`loadOverview(await loadInbox())`, cached; the layout already made the call),
   passes `row.brokenReasons.length` to the tabs and renders `ErrorTab` for `error`. Tab icon: the broken status's
   own (`STATUS_LOOKS.broken.icon`).
5. Copy: `projectPage.tabs.error` ("Error", and the Polish word in `messages/pl.ts`) and a `projectPage.errorTab` block (en, pl).

## Key decisions
- One rule: the page uses the overview's row, so status and reasons cannot drift; no facts builder extraction.
- Alerts link to the Production tab: the health read stores no source URL.
- Times through the configured time zone formatter (`createTimeFormatter`).

## Phase 1: Error tab
- Files: `src/project-page/{project-tabs,error-reasons,project-page-sections}.ts(x)`, `src/project-page/error-tab.tsx`,
  `app/(app)/projects/[owner]/[name]/page.tsx`, `messages/{en,pl}.ts`, `tests/project-page/{project-tabs,error-reasons,error-tab}.test.ts(x)`,
  `e2e/project-error-tab.spec.ts`.
- Mode: TDD for the tabs and the reasons; view tests after the component.
- Done when: tab tests (broken → `error` first and current, requested wins, not broken → none and Waiting, counter);
  view tests per reason with exact text and links and all four in `BROKEN_REASONS` order; a test that the reasons
  equal the overview row's for the same fixture; e2e: kappa-app opens on Error with the run link, a healthy project
  on Waiting, at 1280 and 390 px; screenshots light and dark at both widths inspected; gates green; PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Error tab

#### Automated
- [x] 1.1 Tabs: `error` first and default while broken, counter = reasons, requested tab wins — a68a268
- [x] 1.2 Reasons: one entry per broken reason with its evidence, equal to the overview row's reasons — a68a268
- [x] 1.3 View: each reason's text and links, all four in order; read failure inside the tab only — a68a268
- [x] 1.4 E2e: a failed-CI project opens on Error with the run link, a healthy one on Waiting, 1280 and 390 px — a68a268
- [x] 1.5 Gates green: typecheck, lint, unit, e2e; unit 1081/1081 (151 files), e2e 134/134 locally — a68a268

#### Manual
- [x] 1.6 Screenshots at 1280 and 390 px, light and dark, of the tab inspected (evidence store): project files `cockpit/evidence/broken-project-error-tab/01-error-tab-after-{1280,390}-{light,dark}.webp` — a68a268
