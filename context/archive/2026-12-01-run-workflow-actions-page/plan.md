# Plan: run-workflow-actions-page

## Approach
1. `src/broadcast/broadcast-path.ts`: `getBroadcastPath(kind, id)` → `/broadcast/<id>` or `/actions/<id>`; used by
   lists, redirects and the scheduled rows.
2. `src/broadcast/send-from-panel.ts`: the shared panel send (database, `sendBroadcast`, error key to message) both
   actions call; `app/(app)/broadcast/actions.ts` keeps issue sends, retry and delete;
   `app/(app)/actions/actions.ts` gets `runWorkflowAction` and `listWorkflowsAction` (moved).
3. `src/broadcast/broadcast-form.tsx` becomes message-only; `src/workflow-run/workflow-run-form.tsx` holds the
   workflow half (the same fields, `data-broadcast-workflow-*` hooks kept), the listing read on mount.
4. `src/broadcast/broadcast-detail.tsx`: the detail page's body, shared; `/broadcast/[id]` and `/actions/[id]`
   each render it with their own crumbs and redirect a broadcast of the other kind.
5. `/actions` page: tabs Run / Runs (`?tab=new|runs`), runs listed newest first with the kind badge, delete in the
   row. `/broadcast` lists issue broadcasts only.
6. Navigation entry + copy (`shell.actions`, `actions` block in en and pl; the unused `kind.label/message/messageHint`
   removed). Revalidate both paths on retry and delete.

## Phase 1: Actions page
- Files: as listed in change.md.
- Mode: TDD for `getBroadcastPath` and navigation; e2e after the pages.
- Done when: unit tests (navigation order, paths); e2e: sidebar → Actions, run sent and its page at
  `/actions/<id>`, runs list, run status refresh, Broadcast without kind switch and without the run, old link
  redirects, 390 px; Polish routes; screenshots 1280/390 light/dark inspected; gates green; PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Actions page

#### Automated
- [x] 1.1 Paths and navigation: `getBroadcastPath` by kind, Actions after Broadcast — 50faaec
- [x] 1.2 Actions page: Run form, Runs list, run detail; Broadcast message-only; old links redirect — 50faaec
- [x] 1.3 E2e: workflow spec on Actions, Broadcast without the kind switch, Polish routes, 390 px — 50faaec
- [x] 1.4 Gates green: typecheck, lint, unit, e2e; unit 1226/1226, e2e 133/133 locally (2 nav-order specs fixed and re-run) — 50faaec

#### Manual
- [x] 1.5 Screenshots of Actions (Run, Runs, detail) at 1280 and 390 px, light and dark, inspected: project files `cockpit/evidence/run-workflow-actions-page/{01-compose,02-detail,03-list,04-runs}-after-{1280,390}-{light,dark}.webp` — 50faaec
