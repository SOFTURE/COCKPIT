# Plan: pages-never-freeze-the-app

## Approach
Move slow reads off the page render: the client part reads them from its own route once on screen (shared hook,
field skeleton, server-side cache), for the Actions workflow listing and the Settings repository list; give every
screen a loading boundary; guard against reads in server actions. Two thin phases. (Revised during Phase 1: the
first approach, a promise streamed into the page, held navigation until the stream ended; see lesson L-001.)

## Phase 1: Shared streamed pattern, Actions on it

- Files: `src/shell/use-client-read.ts`, `src/shell/pending-field.tsx`, `src/forge/read-cache.ts`,
  `src/broadcast/load-cached-workflow-listing.ts`, `src/broadcast/workflow-listing-route.ts`, `app/api/workflows`,
  `src/workflow-run/workflow-run-form.tsx`, `app/(app)/actions/{page,actions}.ts(x)` (no read action),
  `src/projects/repository-suggestions-route.ts`, `app/api/repository-suggestions`,
  `src/projects/repository-list-field.tsx`, `src/projects/add-repository-form.tsx`, `app/(app)/settings/page.tsx`,
  messages, tests.
- Mode: TDD for the cache and the hook; the form follows.
- Contract: `useClientRead(url, schema, version?)` returns `{status:"loading"} | {status:"loaded", value} |
  {status:"failed"}`, reading again on a new version;
  `createReadCache({read, clock, freshMs})` serves a fresh value, a stale one at once with one background refresh,
  shares a running read, keeps the last good value on failure.
- Done when: the Actions page renders with the title field usable and the workflow field as a skeleton before the
  forge answers; a sidebar link opens its screen meanwhile; the list fills in later.

## Phase 2: Every screen streams; guard

- Files: `src/shell/page-skeleton.tsx`, `src/shell/app-loading.tsx`, the screens' `loading.tsx`,
  `tests/shell/no-read-actions.test.ts`,
  `context/foundation/lessons.md`, e2e (`e2e/slow-workflow-list.spec.ts`, fake forge delays the workflow list under
  the slow-list path, `playwright.config.ts` match).
- Mode: test-after for the skeleton, guard test first.
- Done when: every screen under `app/(app)` has a loading boundary; the guard fails on a read action; e2e proves the
  Actions page and the sidebar respond before the slow workflow list arrives.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Shared streamed pattern, Actions on it

#### Automated
- [x] 1.1 Read cache tests (fresh, stale-while-revalidate, shared read, failure keeps last good) green, written with the cache (5/5) — 54331b1
- [x] 1.2 Client read tests (loaded, refused, wrong shape, lost connection) and route schema round trips — 54331b1
- [x] 1.3 Actions and Settings read their slow lists from routes; no read server action; gates green — 54331b1

### Phase 2: Every screen streams; guard

#### Automated
- [x] 2.1 Each list screen's `loading.tsx` renders the shared page skeleton with a status label; a test keeps one on every screen that never answers 404 and none above a 404 screen — 54331b1
- [x] 2.2 Guard test: no server action file exports a read — 54331b1
- [x] 2.3 e2e slow-workflow-list: the Inbox opens from the sidebar ~0.5 s after Actions loads while the forge holds the list 9 s, the list fills in after; full local e2e 144/144 — 54331b1
- [x] 2.4 Gates green (typecheck, lint with language scan, test 1298/1298); pull request CI green (PR #215) — 54331b1
