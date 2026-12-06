# Plan: remove-digest-traces

## Approach
Delete the leftover guards and mentions listed in research.md in one phase; record one owner entry for the
`production` secrets the session cannot reach.

## Decisions (auto)
- See change.md `## Decisions (auto)`.

## Phase 1: Remove the leftovers (test-after)
- Files: `scripts/deploy-dry-run.sh`, `tests/deploy/production-stack.test.ts`, `tests/config.test.ts`,
  `tests/security/public-paths.test.ts`, `AGENTS.md`, `context/foundation/prd.md` (v7),
  `context/foundation/shape-notes.md`, `context/foundation/roadmaps/roadmap-later.md`.
- Done when: the grep of research.md finds only what "Stays" names; gates green; `npx softure-skills doctor` clean;
  the pull request's CI green (`deploy-dry-run` included).

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Remove the leftovers

#### Automated
- [ ] 1.1 grep finds no digest or mail setting outside what research.md keeps
- [ ] 1.2 typecheck, lint and unit tests pass
- [ ] 1.3 `npx softure-skills doctor` passes
- [ ] 1.4 the pull request's CI is green
