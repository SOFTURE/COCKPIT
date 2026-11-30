# Plan: fire-shows-its-session

## Approach
1. The Claude Code routines API reads the fire answer: at most 4 KB of a 2xx body, parsed as JSON and narrowed with
   zod to `claude_code_session_url` (an `https:` URL, at most 500 characters) and `claude_code_session_id`. Success
   becomes `{ ok: true, status, sessionUrl, sessionId }` (both null when the answer does not carry them). A failure
   answer is still drained unread.
2. `fireClaimed` stores `sessionUrl` with the `sent` outcome (`markFire`) and its log line names the session id. Migration `0015_add_fire_session_url.sql` adds
   `routine_fires.session_url text` with `CHECK (session_url IS NULL OR session_url LIKE 'https://%')`.
3. `FireView.sessionUrl`; `IssueFireBadges` shows, beside a fire with a session, an external link "Session" whose
   accessible name names the routine ("Open the session routine X started"); `FiredIssueRow` lists the same links in
   its details. One shared component (`FireSessionLink`) serves both.
4. The roadmap page reads the fires of its promotion issues (`loadIssueWakes`, server-only, `findFires`) and shows
   `IssueWakeStatus` (badges + Retry) under the whole roadmap's control and under an item's own promotion.

## Key decisions
- The URL, not only the id, is stored: the API names the address; building it would guess the host.
- The fire's outcome never depends on the body: a 200 with an unreadable body is still `sent`, with no link.
- Badges and link are shared components, so the inbox, broadcasts, the Routines tab and the roadmap page all show it.

## Phase 1: Session link and fires after Promote
- Files: `src/routines/providers/{contract.ts,claude-code/routines-api.ts}`, `src/routines/{wake-issue,wake-view,
  wake-chip,fired-issue-row,load-issue-wakes}.ts(x)`, `modules/projects/{routines,schema}.ts`,
  `modules/projects/migrations/0015_add_fire_session_url.sql`, the roadmap page, `messages/{en,pl}.ts`, `tests/**`,
  `e2e/promote.spec.ts`, `e2e/routines.spec.ts`.
- Mode: TDD for the API answer and the stored fire; markup tests after the components.
- Done when: the API returns the session URL from a documented answer, null from an empty, non-JSON, oversized or
  `http:`/`javascript:` one, and a failure stays as before; a sent fire stores the URL and `getIssueWake` carries it;
  the badge renders the link with its accessible name and none without a URL; the roadmap page markup shows the
  promotion's fires and Retry; e2e: after Promote the roadmap page shows the fire state (and the session link when a
  routine fired), and the Routines tab/inbox fire shows the link; screenshots at 1280 and 390 px, light and dark,
  inspected; gates green; PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Session link and fires after Promote

#### Automated
- [ ] 1.1 API answer read: session URL from a documented answer, null otherwise; failures unchanged
- [ ] 1.2 Stored fire keeps the session URL (migration, `markFire`, `getIssueWake`)
- [ ] 1.3 Shared session link beside fire badges and in the Routines tab row
- [ ] 1.4 Roadmap page shows each promotion's fires with Retry
- [ ] 1.5 E2e: fires and session link after Promote and on the Routines tab
- [ ] 1.6 Gates green: typecheck, lint, unit, e2e

#### Manual
- [ ] 1.7 Screenshots at 1280 and 390 px, light and dark, of the roadmap page after Promote inspected
