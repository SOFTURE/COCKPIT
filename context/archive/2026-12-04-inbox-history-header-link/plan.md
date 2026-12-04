# Plan: inbox-history-header-link

## Approach
One shared `ActionLink` in `src/shell/action-link.tsx` (with `ACTION_SIZE`), used by every screen that had a copy. The
inbox drops its view tabs and shows the project tabs directly; its header actions carry an `ActionLink` with the
History icon to `/inbox/history`. The new page lists the answers of the last 7 days exactly as the tab did. The inbox
redirects `?view=answered` there.

## Layout spec
- Inbox, 1280 px: title "Inbox" and description on the left; the "Answered earlier" outline link (History icon, no
  count) on the title's row, on the right, 28 px high (`PageLayout actionsPlacement="title-row"`; the theme's header
  puts actions under the description, gap filed as SOFTURE/AI#1652). Below: the project tabs (All / codes), then the sections. One tab row.
- Inbox, 390 px: the link under the description, 44 px touch target; no sideways scroll.
- History page: crumbs "Inbox › Answered earlier", title "Answered earlier", description the 7-day hint; one section
  card with the list and its count, or the empty state.

## Phase 1: Shared ActionLink, history page, inbox header link (test-after)
- Files: as in research "Touched".
- Done when: typecheck, lint, unit tests green; the inbox e2e and row-facts e2e pass against a built app; screenshots
  at 1280 and 390 looked at; all CI jobs green on the PR.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Shared ActionLink, history page, inbox header link

#### Automated
- [x] 1.1 `ActionLink` and `ACTION_SIZE` live in `src/shell/action-link.tsx`; project, roadmap, Settings and repository list use them — f731ef4
- [x] 1.2 The inbox shows one tab row (projects) and a header link to `/inbox/history`; `?view=answered` redirects — f731ef4, 9bd1c2f (link on the title row)
- [x] 1.3 `/inbox/history` lists the answers of the last 7 days with crumbs back to the inbox — f731ef4
- [x] 1.4 Unit tests: history path, redirect rule, ActionLink markup (internal and external, single definition), title-row header markup (with and without crumbs) — f731ef4, 9bd1c2f
- [x] 1.5 E2E: inbox-tabs (incl. title-row layout at 1280, under-title at 390, redirect, crumbs back) and row-facts rewritten; inbox-tabs + row-facts + project-page 20 of 20 passed against a built app (2 workers); screenshots looked at: `/mnt/project-files/cockpit/evidence/inbox-history-header-link/01-inbox-after-1280-light.webp`, `/mnt/project-files/cockpit/evidence/inbox-history-header-link/02-history-page-after-1280-dark.webp` (and 390 / both themes) — 9bd1c2f
- [x] 1.6 Gates green: typecheck, lint, test (1,610 unit tests; tests/shell + tests/inbox 206 of 206 after the last change) — 9bd1c2f
