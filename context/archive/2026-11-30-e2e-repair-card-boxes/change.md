---
change_id: e2e-repair-card-boxes
title: "Repair card layout checks read their boxes in one frame"
status: archived
roadmap_item: null
branch: claude/project-thread-i04qx4
created: 2026-11-30
updated: 2026-11-30
archived_at: 2026-11-30
---

## Intent
`e2e/project-error-tab.spec.ts` ("one press, after a confirmation, asks the broken project to fix itself once…")
failed on master CI under `--workers=4`: the check that the repair button sits to the right of the "Broken" title
was false. The test awaited `boundingBox()` for the button and then for the title, two round trips; a scroll or a
re-render between them (the router restoring the scroll after hydration, a refresh under the CI's load) compares boxes
from two different layouts. Read the boxes in one frame and let the wide-screen check settle.

The PR's own CI then showed a second test that depends on the clock: `e2e/scheduled.spec.ts` (weekly task at 390 px)
read the badge's planned time with `innerText` and split on `" · "`, but the badge is a flex box, so `innerText` puts
the relative part on its own line and the split kept "· in N hours"; the resume check failed whenever the hour count
moved during the test. Fixed in the same change.

## Context
- Failure: master CI on 1055cfb, job e2e, second run (`--workers=4`):
  https://github.com/SOFTURE/COCKPIT/actions/runs/46442671268. The first run (default workers) passed 140/140.
- The card is `SectionCard` with `actionPlacement="stack"`; nothing in the component changed between the runs.

## Constraints
- The layout rule stays exactly as asserted (button right of the title on a wide screen; under it at full width on a
  phone); no test is skipped or loosened.

## Notes
- research and frame skipped: the causes are read from the run logs and the tests; one helper is added.
- The CI artifacts (trace, screenshot) could not be downloaded from this session, so a scroll between the two reads
  is the most likely cause, not a proven one; reading in one frame removes every cause of that shape.
- Archived 2026-11-30: the repair card's layout checks read their boxes together.

## Done
- `e2e/read-boxes-together.ts` reads several elements' boxes in one `evaluate`; both repair layout checks use it, and
  the wide-screen one polls until it holds.
- `e2e/scheduled.spec.ts` keeps the planned time without its relative part (split on the dot with any whitespace) and
  asserts the relative part is gone.
