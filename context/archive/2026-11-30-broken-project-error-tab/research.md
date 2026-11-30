# Research: broken-project-error-tab

Master 520f11b, 2026-11-30.

## How it works today
- `getProjectStatus` (`src/status/project-status.ts`) turns `ProjectStatusFacts` into a status and the
  `brokenReasons` in `BROKEN_REASONS` order. Only `buildOverview` (`src/overview/build-overview.ts`, `buildRow`)
  builds those facts, from the stored read, the forge facts (`toRun`, `toDoctor`) and the adapter reads
  (`getHealthView`). Each `OverviewRow` already carries the evidence: `ci` (url, time, pull request), `doctor`
  (job url, failure codes), `health` (`firing` alert titles), `readStatus` and `readAt`.
- `loadOverview(inbox)` (`src/overview/load-overview.ts`) is wrapped in React `cache`, as is `loadInbox`; the app
  layout (`app/(app)/layout.tsx`) already calls both on every page, the project page included. Asking for the
  overview on the project page costs no extra read.
- The project page (`app/(app)/projects/[owner]/[name]/page.tsx`) builds its tabs with `buildProjectTabs`
  (`src/project-page/project-tabs.ts`, `pickTab` fallback `waiting`) and shows `ReadFailureNotice`
  (`src/project-page/project-page-sections.tsx`) above the tabs when `page.failure` is set (the read status, the
  sentence from `scan.reasons`, the failed read's time, the last good read's time).
- The overview row prints each reason from `messages.overview.brokenReasons`, and `ciFailedFromPullRequest` when the
  failed CI comes from a merged pull request; the run chip text comes from `describeRun` / `describeRunSource`, the
  doctor's from `describeDoctor` (`src/overview/describe-overview-row.ts`).

## Unknowns answered
- Shared facts builder: no extraction needed. The page takes the overview's own row for the project
  (`loadOverview(await loadInbox())`, the cached call the layout already made), so the status and the reasons come
  from the same `buildRow` → `getProjectStatus` path by construction; nothing is copied.
- Alert names: the observability read stores only `{ kind: "unhealthy", firing: string[] }` (the firing rule
  titles); no per-alert or per-project source URL is stored (`GRAFANA_URL` is a deployment-wide setting). The
  reason's link goes to the project's Production tab, which shows the health read.

## Files touched
- `src/project-page/project-tabs.ts` (the `error` key, first, default while shown), `src/project-page/error-reasons.ts`
  (new: the rows with their evidence from the overview row and the read failure), `src/project-page/error-tab.tsx`
  (new: the card), `src/project-page/project-page-sections.tsx` (`ReadFailureNotice` becomes the row's details),
  `app/(app)/projects/[owner]/[name]/page.tsx`, `messages/en.ts`, `messages/pl.ts`, tests and the e2e.
- e2e fixtures: `example-org/kappa-app` (failed CI on main and failing doctor), `example-org/pr-checks-app`
  (failed CI from PR #12). Specs that open broken projects without `?tab=` and expect Waiting must be checked
  (`project-page.spec.ts`, `project-history.spec.ts`, `health.spec.ts`).

## Risks
- Specs that land on a broken project's page and expect Waiting now land on Error: run the whole e2e suite.
- `ReadFailureNotice` leaves the top of the page: a teammate on another tab no longer sees the read failure; the
  Error tab's counter in the tab bar names it instead (the roadmap's layout rule: no duplicate).
