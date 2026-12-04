---
change_id: forge-rows-show-github-mark
title: "A row that opens GitHub shows the GitHub mark, not the in-app chevron"
status: archived
roadmap_item: BD-2
branch: claude/project-thread-ail7w6
created: 2026-12-03
updated: 2026-12-04
archived_at: 2026-12-04
---

## Intent
Every list row that opens a page on GitHub shows the GitHub mark where an in-app row shows its chevron; rows inside COCKPIT keep the chevron.

## Context
> ### BD-2: A row that opens GitHub shows the GitHub mark, not the in-app chevron
> - **Change ID:** `forge-rows-show-github-mark`
> - **Status:** blocked (SOFTURE/AI#1634)
> - **Outcome:** every list row that opens a page on GitHub (a workflow run, a pull request, a release, an issue) shows
>   the GitHub mark where an in-app row shows its chevron, so the owner tells at a glance that the row leaves COCKPIT;
>   rows that stay inside COCKPIT keep the chevron.
> - **From:** owner feedback F-2 (project History tabs CI, Quality review, Merges, Releases look like in-app
>   navigation, 2026-12-03).
> - **Prerequisites:** — (external: theme-notion release that closes SOFTURE/AI#1634: `ListEntry` external look and a
>   GitHub mark)
> - **Standard (one shared component, app-wide):** the row look lives in one place: `src/shell/external-row-link.tsx`
>   becomes the forge row link (or `RunRow` / a `ForgeRowEntry` wrapper) that passes the theme's external flag with
>   the GitHub mark; every `ListEntry` that opens the forge goes through it. No local chevron override, no CSS hiding
>   of the theme's chevron, no vendored SVG (SOFTURE packages first). Inventory on master: `src/shell/run-row.tsx`
>   (History CI, Quality review, Doctor), `src/project-page/history/history-sections.tsx:67,112` (Merges, Releases),
>   `src/routines/fired-issue-row.tsx:44` (fired cockpit issues).
> - **Layout spec:** the mark sits exactly where the chevron sits (trailing edge of the row, after the status badge,
>   vertically centred on the title line), the theme's icon size (`size-4`, 16 px), muted foreground, the chevron's
>   stroke; nothing else in the row moves (title, details, badge keep their places) at 390 px and 1280 px, light and
>   dark. The whole row stays one stretched link with the hover background; it opens a new tab with
>   `rel="noreferrer"`. The accessible name is the title plus the theme's "opens GitHub in a new tab" text.
> - **Touches (estimate):** `src/shell/external-row-link.tsx`, `src/shell/run-row.tsx`,
>   `src/project-page/history/history-sections.tsx`, `src/routines/fired-issue-row.tsx`, `package.json` and the
>   lockfile (theme bump), `messages/en.ts`, `messages/pl.ts` (only if the theme needs app copy), `e2e/history*.spec.ts`,
>   `e2e/expect-list-entry-rows.ts`.
> - **Size:** S
> - **Tests:**
>   - unit: the shared forge row renders `target="_blank"`, `rel="noreferrer"`, the GitHub mark and no chevron, and its
>     accessible name names GitHub; an in-app row (`AppLink`) still renders the chevron and no mark;
>   - e2e, each History tab (CI, Quality review, Merges, Releases, Doctor) on the fake forge: every row link has
>     `target="_blank"`, shows the GitHub mark and no chevron; the mark's box equals the chevron's box of an in-app row
>     (same right inset, same 16 px size, ±1 px) at 390 and 1280 px;
>   - e2e guard, app-wide: on every page the e2e suite visits, a `ListEntry` link whose `href` points to the forge has
>     the mark, and a `ListEntry` link inside COCKPIT has the chevron (a new forge row that skips the shared component
>     fails the suite);
>   - evidence: History tabs before/after, 390 and 1280, light and dark (`softure-evidence`).
> - **Input:** context/archive/2026-12-03-forge-rows-show-github-mark/change.md

Owner input: F-2: the owner, 2026-12-03 08:12Z in the project chat, with a screenshot of the project History tab "Quality review" (five run rows, each with a status badge and a trailing chevron): "links that lead to GitHub should not look like this, because it confuses me and I think I stay inside COCKPIT; when they redirect to GitHub, show the GitHub icon instead of the arrow right" (translated from Polish).

Findings gathered while recording the item:
- `ListEntry` in theme-notion 0.50.0 (`src/notion/List.tsx`) draws a fixed `ChevronRight` whenever `href` is set; `linkComponent` only swaps the anchor. No prop changes the trailing icon.
- `lucide-react` 1.x (the theme pins `^1.81.0`) ships no brand icons, so there is no `Github` icon to import.
- Filed SOFTURE/AI#1634 (external look for `ListEntry` + a GitHub mark in the theme). The item stays blocked until a theme release closes it.
- COCKPIT already routes every forge row through `src/shell/external-row-link.tsx` (`ExternalRowLink`), used by `src/shell/run-row.tsx` (History CI, Quality review, Doctor), `src/project-page/history/history-sections.tsx:67,112` (Merges, Releases) and `src/routines/fired-issue-row.tsx:44`; in-app rows use `AppLink` (`src/scheduled/scheduled-run-row.tsx:52`, `src/adapters/deploy/deploys-list.tsx:136,154`, `src/project-page/project-page-sections.tsx:241`).

## Constraints
- Owns: `src/shell/external-row-link.tsx`, `src/shell/run-row.tsx`, `src/project-page/history/history-sections.tsx`, `src/routines/fired-issue-row.tsx`, the theme bump in `package.json` and the lockfile.
- No local override of the theme chevron (no CSS hiding, no vendored SVG): the theme's external look only.
- COCKPIT writes nothing to a watched repository except cockpit issues (and the owner-picked workflow dispatch).
- Every CI job green before the merge; no release, tag, publish or deploy without the owner's word.

## Notes
- 2026-12-04: SOFTURE/AI#1634 closed; theme-notion 0.51.0 (already on master, `^0.51.0`) ships `ListEntry` `external`, `GitHubIcon` and `ExternalTextLink`. No theme bump needed.
- `frame` skipped: the owner named the problem and the look (F-2); nothing to reframe.

## Summary
Every list row that opens GitHub (History CI, Quality review, Merges, Releases, the doctor's run, fired cockpit issues)
shows the GitHub mark where an in-app row shows its chevron, opens a new tab without a referrer and announces "opens
GitHub in a new tab"; in-app rows keep the chevron. One shared helper (`src/shell/forge-row-link.tsx`) on theme-notion
0.51.0's `ListEntry external`; the e2e list check guards it app-wide. Ships with the next release
(`done_code (waiting: release)`).
