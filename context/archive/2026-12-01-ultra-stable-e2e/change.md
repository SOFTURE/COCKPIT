---
change_id: ultra-stable-e2e
title: "Every e2e spec waits for the rendered state it checks, so the suite is green on every run"
status: archived
roadmap_item: null
branch: claude/project-thread-ug93cv
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
The e2e suite passes on every run, on pull requests and on master, under the CI's load: no spec reads the page once
and compares it before the page has rendered what the spec checks, no spec depends on which spec ran first, and a
form helper never waits for an action its press did not send.

## Context
The owner's order (2026-12-01): the tests must be ultra stable. Since 2026-11-30 the `ci` workflow's `e2e` job failed
14 times on 9 different causes, each passing on a rerun (runs 46730488137, 46730388963, 46602413312, 46559836486,
46463958367, 46449114184, 46447637236, 46442671268, 46425806606, 46400223223, 45927667949, 45841440408, 45839443852,
45828585395). Several were fixed one by one in their own threads; the class of race behind most of them is still in
many specs:
- a `boundingBox()`, `evaluateAll()` or `page.evaluate()` read once, right after a navigation, a viewport change or a
  dialog's opening animation, while the header's refresh at the end of another spec's scan can re-render the page;
- the two `slow-list` specs share one server whose repository list, once read, is kept: when the workflow spec runs
  first, the repository spec never sees the list unread (run 46559836486);
- `submitRepository` waits for an action response with no bound: a press that submitted nothing (the field emptied by
  a re-render) hangs the test until its timeout (run 46447637236);
- `scheduled.spec.ts` expects the Done count to grow by exactly one while the other width's test runs its own task.

The grouped-projects spec (#226, #227) is fixed in PR #228 by another thread and is not touched here.

## Constraints
- No retries in the Playwright config, no skipped or loosened assertion, no product change unless a spec finds a bug.
- Shared helpers for every repeated check (one layout helper, one sideways-scroll helper), no copies per spec.
- A cause in `@softure-ai/testing` or the SOFTURE design is filed in SOFTURE/AI, never worked around here.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the outcome (a stable suite) is the owner's order and the failures name their causes.
