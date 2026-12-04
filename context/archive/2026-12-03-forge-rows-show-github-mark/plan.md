# Plan: forge-rows-show-github-mark

## Approach
One shared helper, `getForgeRowLink(href, hint)` in `src/shell/forge-row-link.tsx`, returns the `ListEntry` props of a
row that opens the forge: `href` and `external: { icon: <GitHubIcon />, hint }`. Every forge row spreads it into its
`ListEntry` (`RunRow`, `MergeRow`, `ReleaseRow`, `FiredIssueRow`); `ExternalRowLink` is deleted (the theme sets
`target` and `rel`). The hint ("opens GitHub in a new tab") is one message, `forgeLink.hint`, threaded to the rows.
`expectListEntryRows` becomes the app-wide guard: a row link to the forge has the mark and no chevron, a row link
inside COCKPIT the chevron and no mark.

## Decisions (auto)
- No theme bump: 0.51.0 on master already ships the external look (#1634); 0.52.0 only adds `actionsPlacement`.
- A props helper instead of a wrapper component, so the CT-26 source test (`<ListEntry` in every row file) stays.
- The hint is a top-level message block `forgeLink` (one key), not copied into each page's block.
- The guard recognises the forge by host (`github.com`, the fake forge's `forge.example.test`); other external hosts
  must carry `data-external` without the mark.

## Phase 1: Shared forge row
- Files: `src/shell/forge-row-link.tsx`, `src/shell/external-row-link.tsx` (deleted), `src/shell/run-row.tsx`,
  `src/project-page/history/history-sections.tsx`, `app/(app)/projects/[owner]/[name]/history/page.tsx`,
  `src/routines/fired-issue-row.tsx`, `src/routines/routines-section.tsx` and its caller, `messages/en.ts`,
  `messages/pl.ts`, `tests/shell/forge-row-link.test.tsx`.
- Mode: TDD.
- Contract: `getForgeRowLink(href: string, hint: string): Pick<ListEntryProps, "href" | "external">`.
- Done when: unit tests show a forge row with `target="_blank"`, `rel="noreferrer"`, the GitHub mark, no chevron and
  the hint in its name; an `AppLink` row keeps the chevron and no mark; `RunRow` without a URL has neither; gates green.

## Phase 2: e2e guard and evidence
- Files: `e2e/expect-list-entry-rows.ts`, `e2e/project-history.spec.ts`, `e2e/routines.spec.ts`.
- Mode: test-after.
- Done when: every History tab (CI, Quality review, Merges, Releases, Doctor) and the fired issues show the mark, no
  chevron, `target="_blank"`; the mark's box is 16 px and its right inset equals the in-app chevron's (project page
  roadmap row) ±1 px at 390 and 1280 px; the guard runs in every `expectListEntryRows` call; the touched specs green
  3 runs in a row and the full suite green; History before/after at 390 and 1280, light and dark, looked at and stored.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Shared forge row

#### Automated
- [x] 1.1 Unit tests for the forge row link green (red first), gates green (typecheck, lint, test 210 files, 1649/1649) — b19f118

### Phase 2: e2e guard and evidence

#### Automated
- [x] 2.1 History and routines specs green 3 runs in a row (16/16 each, 4 workers); full suite 206 passed, 1 skipped (`npm run build && npx playwright test`) — b19f118
- [x] 2.2 Screenshots before/after at 1280 and 390 px, light and dark, looked at: project files `cockpit/evidence/forge-rows-show-github-mark/18,19,22..25-*.webp` (36 files) — b19f118
