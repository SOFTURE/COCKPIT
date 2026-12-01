---
change_id: project-row-badges-beside-name
title: "Folding list rows put their badges beside the name and colour the details by state"
status: archived
roadmap_item: null
branch: claude/project-thread-izlt24
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
On every folding list row (`FoldListRow`, today the Projects list), the short result badges sit on the name's line, to
the right of the name, instead of on a line of their own under it; the status and the eye stay in the right column.
When the row is opened, each value in the details table carries the colour of its state like the badges do: done
green, failed red, waiting or missing orange, unknown grey.

## Context
The owner asked for both with screenshots on 2026-12-01 ("badges to the right of the project name"; "OK green, errors
red, waiting orange in the body of this table").

## Constraints
- The change lives in the shared row (`src/shell/fold-list-row.tsx`) so every list on it follows.
- At 390 px the badges wrap under the name; no horizontal scroll.
- Tones come from the theme (`TONE_TEXT`), never raw colours; the word keeps each state readable without colour.
- No release, tag, publish or deploy.

## Layout spec
- Closed row from 768 px up: chevron, then one wrapping line: the name link, then the badges (gap 0.5rem between the
  name and the first badge, 0.375rem between badges); the notes (why it is broken) under that line; the right column
  unchanged (status, drift, eye) on the name's line.
- Below 768 px: the same line wraps, the badges flow under the name; the right column falls under the summary.
- Open row: the details table; a row with a tone draws its value in the tone's text colour (`data-tone` on the value).

## Test requirements
- Unit: the shared row renders the name and the badges in one line container and wraps a toned value in the tone's
  text class; the overview details carry the tone of every state (doctor, release, waiting, wake, health, runs).
- e2e: at 1280 px the first badge is on the name's line and right of the name; at 390 px no horizontal scroll; the
  open table's doctor value is green for a passing doctor.
- Screenshots after at 1280 and 390, light and dark, inspected.

## Notes
- Unlinked change: no roadmap is active.
- Research skipped: one shared component and one caller, read in full in this thread (fold-list-row.tsx,
  overview-row.tsx, describe-overview-badges.ts, the theme's DetailTable and tones).
- Frame skipped: the owner described the outcome with screenshots.
- Archived 2026-12-01: folding list rows show their badges beside the name and colour the details table by state, on the shared `FoldListRow`.
