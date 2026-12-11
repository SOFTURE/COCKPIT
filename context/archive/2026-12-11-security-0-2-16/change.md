---
change_id: security-0-2-16
title: "npm audit is clean: @softure-ai/security 0.2.16 drops css-what 6"
status: archived
roadmap_item: null
branch: claude/project-thread-34twen
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
`npm audit` reports no findings. Today it reports 4 moderate advisories in `css-what` 6.2.2, which reaches the app
through `@softure-ai/security` 0.2.14 → `node-html-parser` → `css-select` 5. Closes #310.

## Context
`@softure-ai/security` 0.2.16 (SOFTURE/AI#1728) drops `node-html-parser` and depends on `css-select` 7 /
`css-what` 8 directly. `package.json` pins `^0.2.14` and the lockfile holds 0.2.14. COCKPIT imports none of the
moved packages (`css-select`, `css-what`, `domutils`, `domhandler`, `htmlparser2`, `node-html-parser`, `entities`)
itself.

## Constraints
- Only the bump: the CSP nonce entry that 0.2.16 also ships (#312) is a separate change.
- No local `overrides`: the fix belongs to the package (AGENTS.md, SOFTURE packages first).
- No release, tag, publish or deploy.

## Notes
- Research skipped: the dependency path (`npm ls css-what`), the audit report and the new package's dependency list
  (`npm view @softure-ai/security@0.2.16 dependencies`) are the whole investigation; they are recorded above.
- Frame skipped: the outcome is fixed by the issue.

## Decisions (auto)
- Raise the range to `^0.2.16` instead of only refreshing the lockfile, so a fresh resolve can never fall back to a
  version that carries `css-what` 6.

## Done
`@softure-ai/security` 0.2.16: `css-what` 6 and `node-html-parser` left the tree, `npm audit` reports 0
vulnerabilities; gates and CI green. No owner step; rides the next release.
