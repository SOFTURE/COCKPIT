---
change_id: compact-row-badges
title: "Compact row badges: only what needs attention in full, the rest folded into one badge"
status: archived
roadmap_item: null
branch: claude/project-thread-6s2xke
created: 2026-12-06
updated: 2026-12-06
archived_at: 2026-12-06
---

## Intent
A project row on Projects stays on one line of badges: only the states that need attention (warning, danger) show as
their own badge; every other state (done, neutral, unknown) folds into one short summary badge, `OK: N`, whose hint
names them. The opened row's table still carries every state in full.

## Context
- The owner's word (2026-12-06, project chat, with a screenshot of Projects): the badges take far too much room and
  wrap to two lines on a wide screen; they should be folded.
- The owner's standing rule: every UI fix is a standard, a shared component applied app-wide; a rollout to other
  screens goes as its own roadmap items.
- Today the row shows eight badges (roadmap, waiting, release, doctor, health, wake, CI, quality review), each one or
  two words (`src/overview/overview-row.tsx`, `ShortBadges`).

## Layout spec
- Closed row: name, then on the same line the attention badges in their usual order, then one summary badge last.
- Summary badge: the success tone (green check) when any folded state is done, otherwise muted; text `OK: N` in both
  languages; its hint (`title`) lists the folded states, comma separated.
- A single quiet state shows as itself, not as `OK: 1`; no quiet state, no summary.
- Every folded state stays in the row for screen readers (visually hidden, with its `data-*` state attribute).
- 390 px: no sideways scroll; the badges wrap under the name as before.

## Test requirements
- Unit: the shared component splits by tone (warning and danger shown, the rest folded), keeps order, summarises 2+ quiet
  states, shows a single one as itself, renders nothing for none, picks the summary tone, hints the folded wording.
- Unit: the overview row of an all-green project renders one visible badge; a failing doctor stays a full badge.
- e2e (Projects): a healthy project shows `OK: N` with the folded states in its hint and no separate success badges;
  a broken project keeps its failing badges in full; the row's badges fit one line at 1280 px; 390 px has no sideways scroll.

## Constraints
- No release, tag, publish or deploy (the owner's word in this request).
- The sidebar is out of scope (another change collapses the menu).

## Notes
- Frame skipped: the outcome is the owner's order with a screenshot of the problem.
- The tooltip with a long App Store Connect address in the owner's screenshot is not COCKPIT's: no such text exists in
  the repository; it comes from another app over the browser.

## Summary
`src/shell/compact-badges.tsx` (`CompactBadges`) is the standard for a row's badge cluster: warning and danger states
in full, the rest folded into one `OK: N` badge with the states in its hint. The Projects overview uses it; a healthy
project now shows a single badge. Merge SHA in the pull request.

## Done
Merged to master; no owner step; rides the next release (no release or deploy in this change).
