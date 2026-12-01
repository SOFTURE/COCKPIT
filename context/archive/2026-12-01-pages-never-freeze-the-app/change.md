---
change_id: pages-never-freeze-the-app
title: "No screen freezes the app while its slow data loads"
status: archived
roadmap_item: null
branch: claude/project-thread-i0ktyx
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
Opening a screen whose data is slow (the Actions page's workflow list read from the forge) never freezes the app:
the shell, the sidebar and the screen's own fields respond at once, and only the slow part shows its own loader
until its data arrives. One shared pattern every screen follows.

## Context
Reported by the owner in chat (2026-12-01, on production v2026.12.01): opening Actions froze the whole app
(navigation included) while the workflow field said it was reading the projects' workflows; "fix it generically across the app, so
that tabs never freeze the whole app".

Cause, read in the code:
- The Run form read the workflows through a server action (`listWorkflowsAction`) called from `useEffect`. The
  App Router runs server actions one at a time in the same queue as navigations, so every link click waited for the
  forge reads of every watched project (one list plus one file read per workflow) to finish.
- No screen had a `loading.tsx`: a click on a sidebar link showed nothing until the next screen's server render
  finished.
- The theme's `TabBar` renders plain `<a>` links, so each tab click is a full document load (filed:
  SOFTURE/AI#1575; adopting `linkComponent` follows once the package ships it).

Settings streamed its slow part (the token's repository list) as a promise prop. The e2e of this change showed that
this holds navigation too: the router waits for the page's stream to end before it commits a click (the next screen's
answer arrived after 0.06 s, the click committed after 9 s). So slow reads move off the page render altogether.

## Constraints
- Reads never go through server actions; server actions are for writes the person starts.
- No local workaround of the theme's `TabBar` (SOFTURE/AI#1575).
- No release or deploy: the owner gives the word.

## Notes
- Research skipped: the cause is fully shown by the four files named under Context and the Settings pattern; the
  findings are recorded there.
- Frame skipped: the observation, its cause and the owner's wanted outcome are explicit.
- Archived 2026-12-01: slow reads moved off the page render onto client reads from their own routes, list screens got
  a loading boundary; Actions and the sidebar respond before a slow workflow list arrives.

## Decisions (auto)
- Shared pieces: `useClientRead` (the client part reads its slow data from its own route once on screen, narrowed by a
  schema: loading, loaded, failed), `PendingField` (the skeleton a slow field shows), `PageSkeleton` as
  each screen's `loading.tsx` (navigation shows the shell and a skeleton at once), and a keyed
  stale-while-revalidate read cache (`createReadCache`).
- Routes: `/api/workflows` (signed-in users) for the Actions Run form, `/api/repository-suggestions` (admins) for the
  Settings Repository field; both answer from the server-side caches.
- A loading boundary stays off the screens that answer 404 (a project, a roadmap, a run): above them it would send
  200 before the page says "not found". The list screens moved into route groups (`(list)`, `(main)`) so their
  boundary does not cover their detail pages; a test keeps both rules.
- First approach (a promise streamed into the page, like Settings) replaced after the e2e measured it holding
  navigation; recorded as lesson L-001.
- The workflow listing is cached per set of watched projects for 2 minutes; a run re-reads the picked workflow
  before dispatching, so a stale list never dispatches a removed workflow.
- A guard test fails when an `actions.ts` exports a read (a name starting with list, load, read, get or fetch).

## Done
The Actions run form and the Settings Repository field read their slow lists from their own routes (cached), every
list screen shows a page skeleton at once, and guards keep reads out of server actions and boundaries off 404 screens.
Shows on the next deploy (the owner's word). Follow-ups: SOFTURE/AI#1575 (TabBar links), SOFTURE/COCKPIT#214.
