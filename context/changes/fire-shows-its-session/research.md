# Research: fire-shows-its-session

## How it works today
- `promoteAndWake` (`src/roadmap/promote-and-wake.ts`) creates the issue, then `wakeAfterIssue` fires every enabled
  `cockpit-issues` routine through its provider (`src/routines/wake-issue.ts`, `fireClaimed`) and records each fire in
  `projects.routine_fires` (`markFire`, `modules/projects/routines.ts`).
- The Claude Code provider (`src/routines/providers/claude-code/routines-api.ts`) posts the text and returns
  `{ ok: true, status }` on 2xx; the body is cancelled unread. `FireResult` (`src/routines/providers/contract.ts`) has
  no room for anything the answer says.
- Fires show as `IssueFireBadges` / `IssueWakeStatus` (`src/routines/wake-chip.tsx`) in the inbox and on broadcast
  pages, and as one summary badge per issue (`FiredIssueRow`) on the Routines tab. `FireView`/`getIssueWake`
  (`src/routines/wake-view.ts`) map stored rows to the view.
- The roadmap page (`app/(app)/projects/[owner]/[name]/roadmaps/[slug]/page.tsx`) knows each promotion's issue
  number (`loaded.promotions`, `findPromotion`) but reads no fires; the action returns only the issue link.
- Retry (`retryIssueWakeAction`, `app/(app)/routines/actions.ts`) already works per issue and revalidates paths.

## What the change touches
- `routines-api.ts` (read the answer, bounded and narrowed with zod), `contract.ts` (`sessionUrl` on success),
  the second provider test's provider, `tests/routines/fake-routines-api.ts`.
- `wake-issue.ts` (`fireClaimed` passes the URL; the log line names the session id), `routines.ts`
  (`FireOutcome.sessionUrl`, `StoredFire.sessionUrl`), `schema.ts`, migration `0015_add_fire_session_url.sql`.
- `wake-view.ts` (`FireView.sessionUrl`), `wake-chip.tsx` (a session link beside a fire), `fired-issue-row.tsx`.
- The roadmap page: fires of each promotion issue under its control, with Retry.
- `messages/en.ts`, `messages/pl.ts` (link label), tests and `e2e/promote.spec.ts`, `e2e/routines.spec.ts`.

## Risks
- A hostile or odd answer: read at most a small body, accept only `https:` URLs up to 500 characters; anything
  else stores null. The fire's outcome never depends on the body.
- Existing rows: the column is nullable; old fires simply show no link.

## SOFTURE modules
- Nothing generic is built: links and badges use `@softure-ai/theme-notion` (`ResultBadge`) as today.
