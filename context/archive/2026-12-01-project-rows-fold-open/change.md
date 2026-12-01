---
change_id: project-rows-fold-open
title: "Project rows show short status badges and fold open to a table of the details"
status: archived
roadmap_item: null
branch: claude/project-thread-ny2zhm
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
The Projects list reads at a glance. Each project row shows its name, why it is broken (when it is), its status and
one line of very short badges whose colour alone says what is done and what is not: green done (quality review
passed, CI passed, released, doctor OK), orange waiting or missing (waiting entries, no release, no quality review
run), red failed, grey unknown. The roadmap badge says only active or none. Clicking the row folds it open to one
table with every detail the badges used to carry (roadmap slug, progress and title, queued roadmaps, open changes,
release version and date, run times and their links, doctor codes, health and waking hints, read time). The project
name and an eye icon open the project page.

The row is one shared component (`FoldListRow`, `src/shell/fold-list-row.tsx`) that any list of things with a page
of their own can use; this change applies it to the Projects list only.

## Context
The owner reported (with a screenshot, 2026-12-01) that the Projects tab is unreadable: the badges carry whole
sentences (the roadmap title, run times, pull request numbers), so a row wraps over two or three lines of chips and
the colours no longer tell done from not done.

## Constraints
- Owner rule: every UI fix is a standard, a shared component; rolling it out to other views is separate roadmap items
  (new threads), never this pull request.
- A parallel thread reworks the inbox rows: this change touches no inbox file.
- User-visible text goes through the message dictionaries, in English and Polish.
- No release, tag, publish or deploy.

## Layout spec
- Row (closed), from 768 px up: chevron, then the summary column: the project name as a link (`text-ui-medium`), the
  broken reasons as muted small lines, one wrapping line of short result badges. The right column, top-aligned on the
  name's line: the project status, any drift badges, then the eye link (icon button, `aria-label` "Open <project>").
- Below 768 px the right column falls under the summary; the eye link is a 44 px touch target; no horizontal scroll at
  390 px.
- Badges, in order, each one or two words: roadmap (active / none), waiting N, release (released / no release),
  doctor, health (only with a health source), waking, CI, quality review. Tones: success done, warning waiting or
  missing, danger failed, muted unknown, not read or still running.
- Row (open): one details table (theme `DetailTable`) with the rows Roadmap, Queued roadmaps, Open changes, Waiting,
  Release, Doctor, Health, Waking, CI, Quality review, Read. Run and doctor links live in the table.
- Clicking anywhere on the summary but the name folds the row; the name and the eye open the project page.

## Test requirements
- Unit: the short badge words and tones for every run, release, roadmap and waiting state; the details rows carry
  the full wording and the links; the shared row renders the name link, the eye link with its label and the table.
- e2e (`e2e/overview.spec.ts` and the specs that read overview rows): short badges with their tones; the row opens to
  the table with the details; the name and the eye link to `/projects/<name>`; layout at 1280 and 390 px (status
  beside the summary, under it on a phone, no horizontal scroll).
- Screenshots before and after at 1280 and 390, light and dark, inspected, stored as evidence.

## Notes
- Unlinked change: no roadmap is active; the coordinator records the app-wide rollout (other lists on `FoldListRow`)
  as roadmap items of their own.
- Frame skipped: the owner described the outcome with a screenshot; the problem is not in doubt.
- Archived 2026-12-01: project rows on the Projects list show short coloured badges and fold open to a details table, on the shared `FoldListRow`.
