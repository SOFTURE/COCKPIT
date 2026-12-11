---
change_id: generic-names-in-repository
title: "chore: fictional names in tests and context, and a check that keeps real ones out (#320)"
status: archived
roadmap_item: null
branch: claude/project-thread-s9x651
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
Nothing tracked in the repository names a real account, project or server (AGENTS.md, "Open source and
generic"). The lines issue #320 lists, plus one more the same search found, use fictional names instead, and a
unit test fails when a known real name comes back.

## Context
- #320 (a minor finding of the quality review on `4186aab`) lists six lines: one test fixture
  (`tests/shell/grouped-tabs.test.tsx`) and five lines in archived `context/` artifacts.
- A wider search finds a seventh: a list of real service namespaces in
  `context/archive/2026-11-25-telemetry-to-grafana-and-action-logs/research.md`.
- The check cannot list the real names in plain text, or it would break the rule it guards.

## Constraints
- Archived artifacts change only in the offending words; their meaning stays.
- The check holds no real name in clear text: it compares SHA-256 digests of the tokens of every tracked text file.
- No release, tag, publish or deploy.

## Notes
- Research skipped: the issue names the lines and a repository-wide search (`git grep`) settles the rest.
- Frame skipped: the issue states the expected fix.

## Decisions (auto)
- Fictional names: `acme/WIDGETS` for the account and project, "the production server" for the host, generic
  `app-one`, `app-two`... for the service namespaces.
- The check is a unit test (`tests/ci/no-real-names.test.ts`) rather than a change to the shared language gate:
  the names are this project's own runtime data, not a package concern.
- Digests are taken of whole tokens (letters, digits, `-` and `_` joined); one name that is also a common Polish
  word in the message dictionaries is matched case-sensitively in its upper-case project spelling only.

## Summary
The test fixture and six archived context lines use fictional names (`acme/WIDGETS`, "the production server",
`app-one`...), and `tests/ci/no-real-names.test.ts` fails with `file:line` on any tracked line that carries a known
real name, compared by SHA-256 digest.

## Done
Closes #320; no owner step, no release.
