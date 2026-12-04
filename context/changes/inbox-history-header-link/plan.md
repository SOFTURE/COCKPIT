# Plan: inbox-history-header-link

## Approach
One shared `ActionLink` in `src/shell/action-link.tsx` (with `ACTION_SIZE`), used by every screen that had a copy. The
inbox drops its view tabs and shows the project tabs directly; its header actions carry an `ActionLink` with the
History icon to `/inbox/history`. The new page lists the answers of the last 7 days exactly as the tab did. The inbox
redirects `?view=answered` there.

## Layout spec
- Inbox, 1280 px: title "Inbox" and description on the left; the "Answered earlier" outline link (History icon, no
  count) on the right of the header, 28 px high. Below: the project tabs (All / codes), then the sections. One tab row.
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
- [ ] 1.1 `ActionLink` and `ACTION_SIZE` live in `src/shell/action-link.tsx`; project, roadmap, Settings and repository list use them
- [ ] 1.2 The inbox shows one tab row (projects) and a header link to `/inbox/history`; `?view=answered` redirects
- [ ] 1.3 `/inbox/history` lists the answers of the last 7 days with crumbs back to the inbox
- [ ] 1.4 Unit tests: history path, redirect rule, ActionLink markup (internal and external)
- [ ] 1.5 E2E: inbox-tabs and row-facts rewritten and green against a built app; screenshots at 1280 and 390 checked
- [ ] 1.6 Gates green: typecheck, lint, test
