---
change_id: theme-notion-0-59
title: "@softure-ai/theme-notion 0.59.0"
status: archived
roadmap_item: null
branch: claude/project-thread-4tzqre
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
COCKPIT runs on `@softure-ai/theme-notion` 0.59.0, the current release, with every screen unchanged. Closes #330.

## Context
`package.json` pins `^0.58.1`, which on a 0.x version does not admit 0.59.0, so the nightly in-range package update
does not pick it up. The 0.59.0 changelog has one entry: `DocumentViewer` gains touch gestures (drag, pinch, double
tap) and new zoom helpers are exported (`useDocumentGestures`, `clampDocumentZoom`, `getNextZoomStep`, ...). The
package's CSS files (`base.css`, `theme.css`, `page.css`, `preflight.css`, `sft-bridge.css`) are byte-identical to
0.58.1, its dependencies and peer dependencies are unchanged, and in `src/` only `index.ts` and `notion/Document.tsx`
change (plus two new modules). COCKPIT does not use `DocumentViewer` or any of the new exports.

## Constraints
- Only the bump; no app code changes unless the gates or the screenshots show a regression.
- No release, tag, publish or deploy.

## Notes
- Research skipped: the package diff between 0.58.1 and 0.59.0 (`npm pack` of both, `diff -r`) and a grep of the app
  for `DocumentViewer` and the new exports are the whole investigation; they are recorded above.
- Frame skipped: the outcome is fixed by the issue.

## Decisions (auto)
- Raise the range to `^0.59.0` (not only the lockfile), so the nightly in-range update keeps following 0.59.x.
- Visual check by the e2e evidence capture (`E2E_EVIDENCE_DIR`) on master and on the branch, compared pixel by pixel.

## Done
`@softure-ai/theme-notion` 0.59.0: gates, e2e and CI green, screens unchanged (before/after evidence compared). No
owner step; rides the next release.
