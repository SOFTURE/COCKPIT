---
change_id: forge-links-show-github-mark
title: "A text link or button that opens GitHub carries the GitHub mark"
status: archived
roadmap_item: BD-3
branch: claude/project-thread-b5exve
created: 2026-12-03
updated: 2026-12-04
archived_at: 2026-12-04
---

## Intent
Every text link and link button that opens GitHub shows the GitHub mark before its text through one shared component; other external links keep the generic external-link icon; in-app links keep the arrow.

## Context
> ### BD-3: A text link or button that opens GitHub carries the GitHub mark
> - **Change ID:** `forge-links-show-github-mark`
> - **Status:** blocked (SOFTURE/AI#1634)
> - **Outcome:** every text link and link button that opens GitHub (issue, pull request, run links on Overview, Inbox,
>   Broadcast, Board, Packages, Deploys, the project page and its error tab) shows the GitHub mark before its text
>   through one shared component; links to other sites (Grafana, the deployed site) keep the generic external-link
>   icon; in-app links keep the arrow.
> - **From:** owner feedback F-2 (2026-12-03), the app-wide rollout of BD-2's standard.
> - **Prerequisites:** BD-2 (the mark and the shared forge link land once, in BD-2's theme bump)
> - **Standard (one shared component, app-wide):** one forge text link (next to `src/shell/external-text-link.tsx`,
>   same look: icon before text, `gap-1`, `size-3.5`) and the outline-button variant (`ActionLink isExternal` in
>   `src/project-page/project-page-sections.tsx`) take the GitHub mark; every hand-written `<a target="_blank">` to the
>   forge is replaced by it. Inventory on master: `src/overview/overview-row.tsx:38,44,61`, `src/inbox/inbox-row.tsx:154`,
>   `src/inbox/answer-facts.tsx:22`, `src/inbox/answer-form.tsx:36`, `src/broadcast/send-row.tsx:66,123`,
>   `src/plan/plan-card.tsx:136`, `src/plan/send-picks-dialog.tsx:65`, `src/shell/confirm-issue-form.tsx:68`,
>   `src/routines/wake-chip.tsx:81`, `src/adapters/packages/packages-details.tsx:55,77`,
>   `src/adapters/deploy/deploys-list.tsx:74`, `src/adapters/deploy/deploy-details.tsx:116`,
>   `src/project-page/project-page-sections.tsx:60,88`, `src/project-page/error-tab.tsx` (`External`),
>   `src/shell/inline-markdown.tsx:30` (mark only when the link points to the forge). Research confirms each target.
> - **Layout spec:** the mark sits before the link text, 14 px (`size-3.5`), `currentColor`, `gap-1`, baseline-aligned
>   with the text, the text keeps its underline; a link inside a wrapped line wraps with its mark (the mark never sits
>   alone at a line end); a link button keeps its touch size, the mark replaces the trailing arrow. At 390 and 1280 px,
>   light and dark, nothing else moves.
> - **Touches (estimate):** the files of the inventory above, `src/shell/` (the shared link), `e2e/*.spec.ts` that
>   assert these links.
> - **Size:** M
> - **Tests:**
>   - unit: the forge text link renders the mark, `target="_blank"`, `rel="noreferrer"`; the Grafana link keeps the
>     external-link icon; `inline-markdown` marks only forge links;
>   - e2e guard, app-wide: on every page the e2e suite visits, every `a[target=_blank]` whose `href` is on the forge
>     carries the GitHub mark, every other `a[target=_blank]` carries the external-link icon, and no in-app link
>     carries either; the guard runs in the existing page specs, so a new hand-written forge link fails CI;
>   - evidence: Overview, Inbox, Broadcast, Board, project page before/after, 390 and 1280, light and dark.
> - **Input:** context/changes/forge-links-show-github-mark/change.md

Owner input: F-2 (see BD-2): the owner's complaint covers every link that leaves COCKPIT for GitHub; the owner's standing rule (2026-11-25) makes a UI fix a standard applied app-wide, with the rollout as its own item.

Findings gathered while recording the item:
- `src/shell/external-text-link.tsx` (`ExternalTextLink`) is the one look of external text links today (lucide `ExternalLink` before the text, Grafana links on Production and Monitoring).
- Hand-written forge anchors on master: see the item's inventory; research confirms each target and finds any missed (`grep -rn 'target="_blank"' src`).
- Depends on BD-2 for the theme release with the GitHub mark (SOFTURE/AI#1634).

## Constraints
- Owns: the files of the inventory and a new shared forge link in `src/shell/`.
- Touches lane A (`src/plan/plan-card.tsx`, `src/plan/send-picks-dialog.tsx`) and lane C (`src/adapters/packages/packages-details.tsx`): merge the main branch in before READY.
- COCKPIT writes nothing to a watched repository except cockpit issues (and the owner-picked workflow dispatch).
- Every CI job green before the merge; no release, tag, publish or deploy without the owner's word.

## Notes
- Research done; frame skipped: the owner framed the problem (F-2) and BD-2 settled the standard.

## Summary
Every text link and link button that opens GitHub (Overview, Inbox answers, Broadcast, Board, Packages, Deploys,
the project page, its Error tab, inline links in roadmap text) carries the GitHub mark and announces "opens GitHub in a
new tab"; links to other sites (Grafana, the deployed site, a session) keep the external-link icon. One shared link
(`src/shell/outbound-link.tsx`) on theme-notion 0.51.0's `ExternalTextLink`; a source test bans hand-written new-tab
anchors and the e2e guard checks the pages. Ships with the next release (`done_code (waiting: release)`).
