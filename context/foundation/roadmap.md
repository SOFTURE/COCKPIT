---
project: "COCKPIT"
roadmap: release-freshness
version: 1
status: ready
prd_version: 7
updated: 2026-12-22
---

# Roadmap release-freshness: the overview and MCP show which app has unreleased changes, and for how long

> Run-wide orders, read by orchestrators (not parsed):
> - Push main branch: no
> - Archive roadmap: at the end
> - Release: at the end, ordered by the owner on 2026-12-22 14:52Z in the project chat (translated: "at the end a
>   deployment, once you have done all of it"): one release and deploy of COCKPIT after the whole batch, run by the
>   coordinator; no item releases on its own
> - Parallelism: 1 (every item reads what the one before it wrote)
> - Merge: only with every `ci` job green; the main branch's CI is read after each merge
> - Owner at the keyboard: none
> - Source: the owner's roadmap in the project chat, 2026-12-22 14:52Z (feedback points F-1 to F-4), not a PRD revision

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **RF-1** | `scan-reads-release-freshness` | (foundation) the scan stores each project's last release, last production deploy and what is merged but not released | — | autonomous | done_code (2026-12-22; waiting: release) |
| **RF-2** | `project-knows-release-is-due` | each project carries `releaseDue` and its reasons by one tested rule with a configurable threshold | RF-1 | autonomous | done_code (2026-12-22; waiting: release) |
| **RF-3** | `overview-shows-what-to-release` | the overview, MCP and the CLI show what waits for a release and since when, with a "To release" view | RF-2 | autonomous | done_code (2026-12-22; waiting: release) |
| **RF-4** | `release-freshness-holds-end-to-end` | one scan-to-screen test matrix proves the rule, and the batch is ready for its release | RF-3 | autonomous | done_code (2026-12-22; waiting: release) |

## Order

**Feedback points (no new PRD FR; they extend FR-7, FR-11, FR-13, FR-15 and FR-17):**
- F-1 (owner, 2026-12-22): per project, the last release (tag, publication date) and the last production deploy (date,
  result); the unreleased changes as the number of merged pull requests and roadmap items since the last tag, without
  automation commits (roadmap-sync, `docs(roadmap)`); separately the unreleased `@softure-ai` package bumps (version on
  master against version in the last release); projects deployed on merge marked "auto-deploy" and left out of warnings.
- F-2 (owner, 2026-12-22): `releaseDue` when at least 7 days passed since the last release and there are unreleased
  changes (configurable threshold), with `releaseDueReasons` (security fixes wait, SOFTURE packages bumped); a project
  status, never an entry of "Waiting for you" (as in #370).
- F-3 (owner, 2026-12-22): the project's row in the overview says "N changes wait for a release for X days" and stands
  out when `releaseDue`; `get_overview` and `get_project` return `release.lastDeployAt`, `unreleased.prs`,
  `unreleased.items`, `unreleased.packages`, `releaseDue`, `releaseDueReasons`; a new "To release" filter or section.
- F-4 (owner, 2026-12-22): tests of the rule (7-day boundary, no changes, auto-deploy, automation commits only), then
  the release and deploy of COCKPIT.

**Optimising for:** feedback: the owner orders releases when they are worth it, without opening each project.
**First proof:** RF-3, the first item whose result the owner sees. RF-1 and RF-2 are its prerequisites.
**Main risk:** external. #370 changes the same row and the same words while this roadmap starts.
**Depth:** the counting (RF-1) and the rule (RF-2); the screen reuses shared parts.

The rule can only be as good as its facts, so RF-1 comes first; RF-2 is a pure function over them; RF-3 shows the
result everywhere at once so that the screen, MCP and the CLI never disagree; RF-4 closes the theme.

**#370 (`inbox-release-status`, in progress in its own session).** It takes "merged and waiting for a release" out of
the inbox and shows it as project information ("N changes wait for a release for X days"). This roadmap builds on that:
- RF-2 and RF-3 start only once #370 is on master; RF-1 may start at once, and if both touch the deploy adapter #370
  merges first;
- one source and one text: RF-3 replaces the data behind #370's line with RF-1's facts and keeps one line on the row,
  never a second one next to it;
- nothing here adds, restores or counts an inbox entry.

### Decisions (auto)
- When a release is due → a full 7 × 24 hours or more since the release's publication time (the goal says "> 7 days",
  F-2 says "≥ 7": the rule's own point wins). The displayed age is whole elapsed days, so "7 days" and the flag agree.
- "For X days" → counted from the last release, the clock the rule uses, not from the oldest unreleased merge.
- Changes are counted from the last release's tag, not from what runs in production; a failed deploy of a published
  release shows through the last deploy's result, not as unreleased changes.
- Package bumps are separate: a pull request of the package-update routine counts in `packages` and not in `prs`.
  Either one makes "there are unreleased changes" true.
- A roadmap item is also a pull request, so `items` is information and never added to `prs`; "N changes" on the row is
  `prs` plus the number of bumped packages.
- Reasons explain a due release and never raise the flag before the threshold: `releaseDueReasons` is empty while
  `releaseDue` is false.
- A security fix → a merged pull request whose title says so (`security` as its conventional-commit type or scope, or
  the word "security"); no new forge permission.
- Auto-deploy → a hosting platform deploys the project (the deploy state's `platform`), or its deploy workflow runs on a
  push to the main branch. Such a project is never `releaseDue`.
- A project without any release → "no release yet", its changes unknown, never `releaseDue`.
- A fact that could not be read → unknown, shown as unknown, never as zero and never `releaseDue`.
- The threshold → one environment variable for the whole app, default 7 days, read and bounded like the scan interval;
  no per-project setting until the owner asks.
- "Filter or section" → a tab on the Projects page (All, To release) through the shared `PageTabs`.
- RF-4's release → no separate owner word: the order in the header covers it.
- Codebase baseline → taken from this session's reading of master 83ce40a, unconfirmed by the owner.

### Starting point (codebase, master 83ce40a, 2026-12-22)
- Last release: present (`src/forge/releases.ts`, stored in `overview.forge_facts` by `src/scan/forge-facts.ts`), with
  its publication time.
- Production deploy: present (`src/adapters/deploy/read-deploy.ts`: `production.at`, `last.result`, `last.at`), stored as
  JSON per project; shown on the Deploys page and the project page, not in the overview or MCP.
- Merged since the release: partial (`src/adapters/deploy/read-waiting.ts`, `merged-changes.ts`): a pull request count
  with a lower-bound flag, only for projects with a deploy workflow; automation and package bumps are not told apart,
  roadmap items are not counted.
- Platform deploys: present (`src/adapters/deploy/read-platform-deploys.ts`, `platform` in `deploy-state.ts`).
- Package versions: partial (`src/adapters/packages/read-packages.ts` reads the lockfile on the main branch, not at the
  release tag).
- Overview row: present (`src/overview/build-overview.ts`, `overview-row.tsx` on the shared `FoldListRow` and
  `CompactBadges`). MCP and CLI answer from the same row (`src/mcp/answers.ts`, `cli/answer-schemas.ts`,
  `cli/render-views.ts`).
- Tabs: present (`src/shell/page-tabs.tsx`, one pattern app-wide, with a counter).
- CI and tests: present (`ci.yml`: `gates`, `e2e`, `deploy-dry-run`, `cli-package`, `context-doctor`; a fake forge in
  `e2e/fake-forge.ts`).

### Lanes
| Lane | Chain | Owns | Note |
| --- | --- | --- | --- |
| A | RF-1 → RF-2 → RF-3 → RF-4 | `src/adapters/deploy/**`, `src/overview/**`, `src/mcp/answers.ts`, `cli/**`, `app/(app)/projects/(list)/**`, `messages/en.ts`, `messages/pl.ts` | one lane; #370 lands before RF-2 |

**Sizes:** relative to each other, never hours or dates. S: one or two phases, no migration, one surface. M: up to four
phases or several surfaces fed by one source. L: four phases with a migration and open unknowns.

### Slices
| Slice | Items | Size |
| --- | --- | --- |
| **1. First usable: the owner sees what to release** | RF-1, RF-2, RF-3 | 1 S, 2 M |
| 2. Proven end to end and ready to release | RF-4 | 1 S |

## Items

### RF-1: Release freshness facts per project
- **Change ID:** `scan-reads-release-freshness`
- **Status:** done_code (2026-12-22; waiting: release)
- **Outcome:** (foundation) after a scan COCKPIT knows, for every watched project: the last release (tag, publication
  time), the last production deploy (time, result), the pull requests and roadmap items merged since that release without
  automation, the `@softure-ai/*` packages whose version on master differs from the release's, whether a security fix is
  among them, and whether the project deploys itself on merge.
- **Unlocks:** RF-2 (the rule reads these facts), RF-3 (the screens and MCP show them).
- **Prerequisites:** — (if #370 also changes the deploy adapter, it merges first)
- **Facts:**
  - the last release is the newest published one that is neither a draft nor a prerelease, the same one the overview
    shows; a project that has releases but no deploy workflow (a library) has its changes counted too;
  - automation is left out: direct pushes, the roadmap-sync commits, and pull requests titled `docs(roadmap)`; the
    package-update routine's pull requests are counted as packages only;
  - an unreleased package is `name`, `released` and `current`; a package added or removed since the release has a null on
    its missing side;
  - a comparison the forge cut short keeps its lower-bound flag;
  - reads stored before this change still show (optional fields, no failed parse).
- **Touches (estimate):** `src/adapters/deploy/deploy-state.ts`, `read-deploy.ts`, `read-waiting.ts`,
  `merged-changes.ts`, `read-platform-deploys.ts`, `src/adapters/packages/read-packages.ts` (its lockfile reader is
  shared, not copied), `tests/adapters/**`, `e2e/fake-forge.ts`. No migration expected (adapter reads are JSON).
- **Size:** M
- **Unknowns:**
  - Which source counts merged roadmap items best: the state's rows that wait for a release, or the changes archived
    since the tag? (owner: research; blocks: no)
  - Do these facts fit the deploy adapter, or a separate one, given projects without a deploy workflow? (owner:
    research; blocks: no)
- **Risk:** first because a wrong count misleads everything after it; every extra forge read runs for every project on
  every scan.
- **Tests:**
  - unit, merged changes: merge commits and squash commits; a `docs(roadmap)` pull request, a roadmap-sync commit and a
    direct push are left out; a package-update pull request is counted only as packages; only automation gives 0; a
    comparison cut short gives the lower bound; a security title is recognised and "insecurity" is not;
  - unit, packages: bumped, unchanged, added, removed, no lockfile at the tag, no lockfile at all;
  - unit, project kinds: hosting platform, deploy workflow on push to the main branch, deploy workflow on a release, a
    library with releases only, no release at all, newest release is a draft or a prerelease;
  - unit, failures: each new read refused, missing or invalid leaves only its own fact unknown; a rate limit stops the
    scan as today; a value stored by the previous version still parses;
  - a test counts the forge requests of one project's scan and asserts the ceiling, so NFR-2 (30 projects under 20% of
    the hourly limit) holds;
  - `tests/forge/no-other-writes.test.ts` stays green: reads only.
- **Baseline:** today a pull request count for projects with a deploy workflow only; after: the unit matrix above, and
  the forge requests per project before and after written in the change.
- **PRD refs:** F-1, FR-3, FR-17, NFR-2, NFR-5, NFR-7
- **Input:** context/changes/scan-reads-release-freshness/change.md

### RF-2: The "worth releasing" rule
- **Change ID:** `project-knows-release-is-due`
- **Status:** done_code (2026-12-22; waiting: release)
- **Outcome:** every overview row carries `releaseDue` and `releaseDueReasons`, computed by one pure function: due when at
  least the threshold (7 days by default, configurable) passed since the last release and there are unreleased changes;
  never for an auto-deployed project, a project without a release or unknown facts.
- **Prerequisites:** RF-1; #370 on master (its release status is the one this rule feeds)
- **Rule:**
  - inputs: the release's publication time, `prs`, `packages`, the auto-deploy mark, the threshold, now;
  - reasons are codes in a fixed order: `security_fixes`, `softure_packages`; the words live in the message
    dictionaries; empty while not due;
  - it is information beside the project's status: it does not change the five statuses of FR-8, their order, the
    unanswered count or the inbox.
- **Touches (estimate):** a new rule file in `src/overview/`, `src/overview/build-overview.ts`,
  `src/overview/load-overview.ts`, the threshold's reader (next to `src/scan/scan-interval.ts` in style), the deployment's
  environment files and `README.md`, `tests/overview/**`.
- **Size:** S
- **Unknowns:**
  - What did #370 name and store for its release status, and what of it does this rule replace? (owner: research;
    blocks: no)
- **Risk:** two rules for one question would make the row and the flag disagree; #370's own computation is replaced, not
  kept beside this one.
- **Tests:**
  - unit, boundary with a fixed clock: one millisecond under 7 days is not due, exactly 7 days is due, 8 days is due;
  - unit, changes: no changes, automation only, only items without pull requests → not due; one pull request → due; only
    package bumps → due with `softure_packages`; a lower-bound count above 0 → due;
  - unit, exclusions: auto-deploy, no release, unknown comparison, unreadable publication time → not due;
  - unit, reasons: none, each alone, both in the fixed order, empty before the threshold even with a security fix;
  - unit, threshold: default, a custom value, and an empty, non-numeric, zero or negative value as the scan interval
    treats its own;
  - unit, regression: the project status and the inbox's unanswered count are the same with and without a due release.
- **Baseline:** no such rule on master; after: the matrix above green.
- **PRD refs:** F-2, FR-7, FR-8
- **Input:** context/changes/project-knows-release-is-due/change.md

### RF-3: What to release, on the overview, over MCP and in the terminal
- **Change ID:** `overview-shows-what-to-release`
- **Status:** done_code (2026-12-22; waiting: release)
- **Outcome:** the Projects page says for each project how many changes wait for a release and for how many days, marks the
  ones worth releasing and lists them under "To release"; `get_overview`, `get_project` and the CLI answer the same values.
- **Prerequisites:** RF-2; #370 on master
- **Standard (shared components only):** the row stays `FoldListRow` with `CompactBadges`; the tabs are `PageTabs` with
  `TabPanel`; the group sections stay `ProjectGroupSections`; the empty view is `EmptyState`; tones come from the theme's
  `ResultBadge` through `src/status/state-colors.ts`. No new row, badge or tab look, no raw colour. A gap in the theme is
  filed in SOFTURE/AI, never worked around here.
- **Layout spec:**
  - tabs under the page header and above the last-scan line: "All" (count = projects) and "To release" (count = projects
    with `releaseDue`), the shown tab in the address (`?view=release`); an unknown `view` falls back to All;
  - "To release" keeps the owner's project groups and leaves out empty groups; inside a group the longest-waiting project
    comes first; with none due it shows `EmptyState` with one sentence that says nothing needs a release;
  - closed row, one note line under the name, in the place of #370's line: "N changes wait for a release for X days"
    (in both message dictionaries, with correct plural forms); "at least N" for a lower bound; no line with
    0 changes, for an auto-deployed project or without a release;
  - the release badge among the row's badges: warning tone "To release" when due (so `CompactBadges` shows it in full),
    otherwise its present look; an auto-deployed project shows a muted "auto-deploy" badge; state by word and tone, never
    colour alone;
  - opened row, in the details table right after "release": last deploy (time and result), unreleased (pull requests,
    roadmap items), unreleased packages (`name released → current`, one per line), and why it is worth releasing when due;
    an unknown fact says "unknown";
  - 390 px and 1280 px, light and dark: no horizontal scroll, the note wraps under the name and never pushes the status
    column, tabs meet the 44 px touch target on a phone, long package names break inside their cell.
- **MCP contract (`get_overview`, `get_project`):** additive only, on each project: `release.lastDeployAt` (ISO time or
  null) beside the present `release` fields; `unreleased` (null when unknown or without a release) with `prs`, `items`,
  `packages` (`name`, `released`, `current`) and the lower-bound flag; `autoDeploy`; `releaseDue`; `releaseDueReasons`. A
  project without a release keeps `release: null`. The tool descriptions name the new fields, and the served tool contract
  changes with them.
- **Touches (estimate):** `app/(app)/projects/(list)/page.tsx`, `src/overview/overview-row.tsx`,
  `describe-overview-row.ts`, `describe-overview-badges.ts`, `src/mcp/answers.ts`, `cli/answer-schemas.ts`,
  `cli/render-views.ts`, `messages/en.ts`, `messages/pl.ts`, `tests/overview/**`, `tests/mcp/**`, `e2e/overview.spec.ts`,
  `e2e/mcp.spec.ts`, `e2e/cli.spec.ts`.
- **Size:** M
- **Unknowns:**
  - Does the published CLI, which may be older than the server, accept the new fields? (owner: research; blocks: no)
- **Risk:** the row is already dense; one line and one badge replace what is there instead of adding to it.
- **Tests:**
  - unit: the note's text for 0, 1, 2, 5 and 22 changes and for 1 and 7 days in both languages, the lower bound, each badge
    state, and every details row with known and unknown values;
  - unit: `toProjectAnswer` for due, not due, auto-deploy, no release and unknown; every earlier field unchanged;
  - e2e (`overview.spec.ts`, fake forge with one due, one fresh, one auto-deployed and one never-released project): the
    line, the badge and the details per project; the "To release" tab holds only the due one with count 1; reload keeps
    the tab; an unknown `view` shows All; keyboard reaches the tabs; the empty view when none is due;
  - e2e, inbox: a project due for a release adds no inbox entry and does not change the sidebar's count;
  - e2e parity: `get_overview`, `get_project` and the CLI's `--json` give the values the screen shows for the same scan;
  - e2e layout at 390 and 1280 px with the shared helpers (`expect-layout.ts`, `expect-touch-target.ts`,
    `expect-fold-list-row.ts`), polling before lists are read (L-001 and the e2e read-wait rule); stable on repeated runs;
  - evidence: All, To release, an opened due row and the empty view, 390 and 1280, light and dark (`softure-evidence`).
- **Baseline:** the row shows only "released" or "no release"; after: the e2e above and the before/after evidence.
- **PRD refs:** F-3, FR-7, FR-13, FR-15, NFR-1, NFR-3, NFR-4
- **Input:** context/changes/overview-shows-what-to-release/change.md

### RF-4: Proven from scan to screen, ready to release
- **Change ID:** `release-freshness-holds-end-to-end`
- **Status:** done_code (2026-12-22; waiting: release)
- **Outcome:** one matrix runs each case of the rule through a real scan, the overview, MCP and the CLI; the batch's test
  gaps are closed; COCKPIT is ready for the one release and deploy the owner ordered.
- **Prerequisites:** RF-3
- **Touches (estimate):** `tests/**`, `e2e/**`, `README.md`, `CHANGELOG.md`; product code only for a defect the matrix
  finds.
- **Size:** S
- **Unknowns:** none: the cases are fixed below, and the release is the coordinator's step.
- **Risk:** last because it needs every part; a defect found here is fixed here, never by loosening a test.
- **Tests:**
  - the matrix, each case from fake-forge answers through the scan to the row, the MCP answer and the CLI: just under
    7 days, exactly 7 days, zero changes, auto-deploy, automation commits only, package bumps only, a security fix, no
    release, a failed forge read, a custom threshold;
  - an upgrade: a database with adapter reads stored by the version in production opens the overview, and the next scan
    fills the new facts;
  - a review of what RF-1 to RF-3 and #370 left untested, with the missing tests added;
  - the full e2e suite green on repeated runs, none flaky, then every `ci` job green on the pull request and on master.
- **Release:** the coordinator closes and archives the roadmap, then runs one release and deploy for the whole batch (the
  owner's order in the header). After it the run checks production itself: the build's health endpoint names the new
  version, a scan completes, and `get_overview` returns the new fields.
- **Baseline:** the rule is covered per part only; after: the matrix green in CI on master.
- **PRD refs:** F-4, FR-9, NFR-1, NFR-2
- **Input:** context/changes/release-freshness-holds-end-to-end/change.md

## Before the next release

None yet.

## Owner decisions and checks

None yet.

## Done
- **RF-1** `scan-reads-release-freshness`: every scan stores each project's last release, last production deploy, what is merged but not released, and whether a merge deploys it; at most two more forge requests per project; archived in `archive/2026-12-22-scan-reads-release-freshness/`
- **RF-2** `project-knows-release-is-due`: every overview row carries `releaseDue` and `releaseDueReasons`: 7 days (`RELEASE_DUE_DAYS`) since the last release and unreleased changes, never for auto-deployed projects or unknown facts; archived in `archive/2026-12-22-project-knows-release-is-due/`
- **RF-3** `overview-shows-what-to-release`: Projects says how many changes wait for a release and for how long, with a "To release" tab; `get_overview`, `get_project` and the CLI answer the same values (`release.lastDeployAt`, `unreleased`, `autoDeploy`, `releaseDue`, `releaseDueReasons`); archived in `archive/2026-12-22-overview-shows-what-to-release/`
- **RF-4** `release-freshness-holds-end-to-end`: one matrix proves the release rule from the forge through the scan to the row, MCP and the CLI; an e2e opens a database the previous version filled; the deploy dry run runs the server's report role and helper image; archived in `archive/2026-12-22-release-freshness-holds-end-to-end/`
