---
change_id: plan-board-shows-roadmap-items
title: "The board shows every open roadmap item"
status: archived
roadmap_item: PL-1
branch: claude/project-thread-tgs6of
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
a Plan tab (right after Inbox) shows every item of every watched project's active and queued roadmaps on one board with the five columns above, placed by `placePlanItem` from the stored state and the project's open promotion issues; Next shows its empty state. Cards are grouped under their roadmap header, foldable; the project-group filter works; the layout follows "The board" at 1280 and 390 px. A project whose state does not read shows no cards and one quiet line naming it.

## Context
> ### PL-1: The board shows every open roadmap item
> - **Change ID:** `plan-board-shows-roadmap-items`
> - **Status:** ready
> - **Outcome:** a Plan tab (right after Inbox) shows every item of every watched project's active and queued roadmaps
>   on one board with the five columns above, placed by `placePlanItem` from the stored state and the project's open
>   promotion issues; Next shows its empty state. Cards are grouped under their roadmap header, foldable; the
>   project-group filter works; the layout follows "The board" at 1280 and 390 px. A project whose state does not read
>   shows no cards and one quiet line naming it.
> - **Prerequisites:** —
> - **Touches (estimate):** `src/plan/place-plan-item.ts`, `src/plan/build-plan-board.ts`, `src/plan/load-plan-board.ts`,
>   `src/plan/plan-board.tsx` (new), `app/(app)/plan/page.tsx`, `loading.tsx`, `src/shell/navigation.ts`,
>   `src/shell/app-sidebar.tsx`, `messages/en.ts`, `messages/pl.ts`, `tests/plan/*.test.ts`, `e2e/plan.spec.ts`,
>   `e2e/fake-forge.ts`, `e2e/fixtures.ts`.
> - **Size:** M
> - **Tests:** unit: `placePlanItem` for every status (`proposed`, `ready`, `blocked (…)`, `in_progress (…)`,
>   `ready_to_merge (…)`, `done`, `done_code (…)`, `carried …`, `dropped …`) × active/queued × with/without an open item
>   or roadmap promotion; `buildPlanBoard` groups by roadmap in overview order, counts per column, filter by group, empty
>   board. e2e: a fixture set with one card in each derived column; the sidebar opens Plan; each column shows its cards
>   under the right roadmap header; folding; the group filter; the details dialog; at 1280 the five columns sit in one
>   row (`expectLayout`); at 390 the tabs switch columns and `expectNoSidewaysScroll` holds; light and dark.
> - **Unknowns:**
>   - Where open promotions come from without one forge call per project on every page load; recommended: the same
>     cached `listCockpitIssues` read the roadmap page uses (`src/forge/read-cache.ts`), confirmed by research.
>   - The sidebar icon name in the installed lucide version (`KanbanSquare` or `SquareKanban`).
> - **Input:** context/archive/2026-12-02-plan-board-shows-roadmap-items/change.md

Findings gathered while shaping the roadmap plan-board:
- Owner input: F-1 and F-2 in the roadmap's `## Order` (2026-12-02 12:15Z and 12:17Z).
- Binding board spec: "The board (binding for every item)" in `context/foundation/roadmap.md` `## Order`.
- Code survey (master ac9e969): item classification in `src/roadmap/build-roadmap-view.ts` (`groupStatus`) and
  `src/roadmap/promote-roadmap.ts` (`isOpenItemStatus`, `findOpenPromotions`, `findPromotion`); stored states and
  overview order in `src/overview/load-overview.ts` / `build-overview.ts`; `src/roadmap/summarize-roadmap.ts`;
  navigation `src/shell/navigation.ts`; tab pattern `src/shell/page-tabs.tsx`; fold rows `src/shell/fold-list-row.tsx`.
- Live data (MCP `list_roadmaps`, scan 2026-12-02 12:01Z): no active roadmap in any project; 9 queued roadmaps in 6
  projects, about 57 open items, most in `later` roadmaps and `blocked`.

## Constraints
- Owns (estimate): `src/plan/place-plan-item.ts`, `src/plan/build-plan-board.ts`, `src/plan/load-plan-board.ts`, `src/plan/plan-board.tsx` (new), `app/(app)/plan/page.tsx`, `loading.tsx`, `src/shell/navigation.ts`, `src/shell/app-sidebar.tsx`, `messages/en.ts`, `messages/pl.ts`, `tests/plan/*.test.ts`, `e2e/plan.spec.ts`, `e2e/fake-forge.ts`, `e2e/fixtures.ts`.
- The board spec and the test rule in `context/foundation/roadmap.md` `## Order` bind this change.
- COCKPIT writes nothing to a watched repository except cockpit issues (and the owner-picked workflow dispatch).
- Every CI job green before the merge; no release, tag, publish or deploy (the coordinator runs one batch release).

## Notes
- Research skipped: no; frame skipped (the owner's feedback F-1/F-2 and the roadmap framed it).
- Owner answers of 2026-12-02 13:01Z applied: tab "Tablica" ("Board" in English), put-off items in Backlog, no history in Done, no put-off/drop actions.
- Archived 2026-12-02: the Board tab shows every open roadmap item of every watched project in five columns under their roadmaps.
