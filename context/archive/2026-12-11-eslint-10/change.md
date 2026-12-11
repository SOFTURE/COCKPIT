---
change_id: eslint-10
title: "The lint gate runs on ESLint 10"
status: archived
roadmap_item: null
branch: claude/project-thread-kf6p9t
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
The lint gate (`eslint . --max-warnings 0`) runs on a supported ESLint (10.x), stays green, and `npm ci` no longer
warns that `eslint@9.39.5` is out of support. Closes #321.

## Context
`package.json` pins `eslint` and `@eslint/js` at `^9.39.5`. The newest are `eslint` 10.16.0 and `@eslint/js` 10.0.1.
`@softure-ai/config` 0.3.0 accepts `^9.22.0 || ^10.0.0` for both, `typescript-eslint` 8.x accepts `^10.0.0`,
`eslint-plugin-react-hooks` 7.1 accepts `^10.0.0`, and `eslint-config-next` 16.x accepts `>=9.0.0`.

Three plugins that `eslint-config-next` 16.x pulls in (also on its 16.6 canary) still declare a peer range that stops
at 9: `eslint-plugin-react` 7.37.5 (`^9.7`), `eslint-plugin-import` 2.32.0 (`^9`) and `eslint-plugin-jsx-a11y`
6.10.2 (`^9`); they are each on their newest release. So `npm install` refuses ESLint 10 with ERESOLVE, and
`--legacy-peer-deps` is no way out (it drops unrelated peers such as vite's rolldown from the lockfile).

## Constraints
- No release, tag, publish or deploy.
- No change to SOFTURE code; no rule switched off or loosened to get green.

## Notes
- Research skipped: the peer ranges (`npm view`), the ERESOLVE report and a probe file that triggers each plugin's
  rules under ESLint 10 are the whole investigation; they are recorded above and in the plan's Progress.
- Frame skipped: the outcome is fixed by the issue.
- Not a SOFTURE gap: `@softure-ai/config` already accepts ESLint 10; the held peer ranges belong to third-party
  plugins, and npm `overrides` only work in the root project, so a shared package could not carry the fix.

## Decisions (auto)
- Scope the peer override to the three plugins (`"overrides": { "<plugin>": { "eslint": "$eslint" } }`), not a
  global `legacy-peer-deps`: the rest of the tree keeps npm's peer checks. Remove the block once each plugin declares
  `^10`.

## Done
`eslint` 10.16.0 and `@eslint/js` 10.0.1, with a scoped peer override for `eslint-plugin-react`,
`eslint-plugin-import` and `eslint-plugin-jsx-a11y`. Every plugin still reports under ESLint 10; gates green; `npm ci`
prints no deprecation warning. No owner step.
