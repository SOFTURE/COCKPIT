---
change_id: bump-softure-packages-2027-01-01
title: "The app runs on the newest SOFTURE packages"
status: archived
roadmap_item: null
branch: claude/project-thread-87b3tx
created: 2027-01-01
updated: 2027-01-01
archived_at: 2027-01-01
---

## Intent
Every `@softure-ai/*` package is on its newest version.

## Context
One SOFTURE package moves:

- deploy 0.7.30 → 0.7.31: `deploy-tested-tree.yml` no longer lets a skipped or cancelled twin of a passed check hide
  the pass. The app does not call that workflow; the generators and the CLI in `dist/` are unchanged. The notes ask for
  one step: the `uses:` pins move to the commit of the new release tag.

`npx softure-skills doctor --audit`: no high or critical advisory. The third-party actions are on their newest releases.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.

## Notes
- Research skipped: the changelog and a file diff of the published package are the whole investigation.
- Frame skipped: the outcome is fixed by the package-update routine.

## Decisions (auto)
- Held majors, as before: TypeScript 7 and @types/node 26 (the runtime is Node 22); neither is a security bump.

## Done
Package at the version above, every pin moved with it. No owner step.
