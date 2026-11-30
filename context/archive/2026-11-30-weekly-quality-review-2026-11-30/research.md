# Research: weekly-quality-review-2026-11-30

Verified findings of the three review passes; each was read end to end in the code before it was accepted.

## Security
- **S-1 (high)** Pages under `app/(app)` rely on the `(app)` layout's `requireUser()` alone; `proxy.ts` checks only
  that a session cookie exists. Next renders only the segments the client's router-state header says are missing,
  so an RSC request with any cookie value and a router state that lists the layout as shown renders the page
  without the layout and its check. `proxy.ts`'s own comment already claims "every page calls requireUser()".
  `settings/team/page.tsx` is the only page that checks for itself.
- **S-2 (low)** App pages can be framed by other sites; only the OAuth consent page sends frame-blocking headers
  (`next.config.ts`). `SameSite=Lax` limits the impact; a site-wide `frame-ancestors 'none'` closes it.
- **S-3 (low)** `src/routines/token-box.ts` opens a sealed token without pinning the GCM tag length (Node accepts
  short tags, DEP0182).
- **S-4 (medium)** The Settings actions on repositories and groups (`app/(app)/settings/actions.ts`) check only a
  session; the file header says "the signed-in owner". FR-16 gives teammates "see and answer", not configuration;
  the Team card already sits behind `ADMIN_ROLE`.
- **S-5 (low)** `app/(app)/routines/actions.ts` header says every action checks the repository is watched; four
  actions (replace token, test, enable, delete) do not.

## Correctness
- **C-1 (medium)** `src/scan/scan-projects.ts`: a repository removed while a scan runs makes its `recordRead` fail on
  the foreign key, and `scanAll` stops the whole scan with a storage error.
- **C-2 (medium)** `routines.repository_key` has no foreign key (`0007_create_routines.sql`); removing a repository
  leaves its routines and sealed tokens, which come back if the repository is added again.
- **C-3 (medium)** `src/shell/refresh-control.tsx`: one failed poll (`fetchProgress` → `null`) schedules no next
  poll; the header stays on "Refreshing" until a navigation.
- **C-4 (low)** `src/forge/token-router.ts`: a 404 (no `state.json`, no release) moves on to every other token and
  forgets the owner hint, so each such read asks every token.
- **C-5 (low)** `markAnswerSent`, `markSendSent`, `markSendFailed`, `markFire` return ok when their conditional
  UPDATE matched no row (a stale claim taken over); nothing logs it.
- **C-6 (low)** The project page shows `state.updatedAt.slice(0, 10)`: UTC date, not the app's time zone or locale.

## Quality
- **Q-1 (medium, NFR-1)** The layout and the pages call `loadInbox`/`loadOverview`/`loadWatchedRepositories`/
  `loadProjectGroups` again in the same request; none is wrapped in React `cache()`.
- **Q-2 (low)** Client forms copy server limits as literals (`answer-form.tsx` 2000, `routine-forms.tsx` 80).
- **Q-3 (low)** `SignOutForm` and `LOGOUT_ROW_CLASS` work around SOFTURE/AI#1439, fixed in the installed auth 0.2.24.
- **Q-4 (low)** `src/shell/inline-markdown.tsx` uses the arbitrary `text-[0.9em]`.
- **Q-5 (low)** `modules/projects/queries.ts` keeps local `hasPostgresCode`/`getConstraintName`; `@softure-ai/db`
  exports `isConstraintViolation`/`findDriverError`.
- **Q-6 (low)** `src/roadmap/promote-roadmap.ts` `findPromotion` comment describes a fallback the code does not have.

## Packages (issues in SOFTURE/AI, not implemented)
- `@softure-ai/theme-notion`: no responsive "touch on a phone, compact from md" control size; the app repeats
  `md:h-7 md:px-2.5` in about nine files.
- `@softure-ai/auth`: `createAuthGuard` checks only that the cookie exists; apps over-trust it (S-1). Document it, or
  offer a guard that validates the session.
