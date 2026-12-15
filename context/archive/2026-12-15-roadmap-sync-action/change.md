---
change_id: roadmap-sync-action
title: "A workflow writes the roadmap state on master after every merge (cloudState \"action\")"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-ic2hjg
created: 2026-12-15
updated: 2026-12-15
archived_at: 2026-12-15
---

## Intent
Parallel item pull requests stop conflicting on `context/foundation/roadmap.md` and `context/state.json`: item
branches never touch them, and a `roadmap-sync` workflow marks merged items done and regenerates the state on
master after every merge (`worktree.cloudState: "action"`, WORKFLOW §2). Ordered by the owner in cockpit issue
SOFTURE/COCKPIT#347.

## Context
- `@softure-ai/skills` is already on 0.45.2 (the newest published, merged in #346), which ships
  `softure-skills roadmap-sync` and the doctor's `roadmap-sync-missing` check.
- `worktree.cloudState` is `"branch"` today; with `"action"` the doctor fails until a workflow runs
  `softure-skills roadmap-sync --push` on pushes to master.
- The installer prints the workflow; its last step dispatches the workflow that holds the `context-doctor` job,
  which is `ci.yml` here. `ci.yml` has no `workflow_dispatch` trigger yet.
- master is guarded by the repository ruleset `MASTER` (required status checks, no bypass actors), so a push by
  `GITHUB_TOKEN` to master is refused until the owner gives GitHub Actions a bypass.

## Constraints
- No release, tag, publish or deploy.
- Every action stays pinned to a full commit SHA (`tests/ci/actions-pinned-to-sha.test.ts`).
- The ruleset is the owner's (admin): this change only names the step.

## Notes
- Research skipped: the package's README, WORKFLOW §2, the installer's printed workflow and the ruleset read through
  the API are the whole investigation (recorded under Context).
- Frame skipped: the outcome is fixed by the owner's order.
- The post-merge proof (the sync marking real roadmap items `done_code` on two merges) needs roadmap items; there
  is no active roadmap now, so cockpit issue #347 stays open for that verification.

## Decisions (auto)
- The workflow is the installer's text with `actions/checkout` pinned to the SHA the other workflows use
  (v4.4.0), as the pin guard test requires.
- `ci.yml` gains `workflow_dispatch:` so the sync's dispatch reaches the `context-doctor` job.
- The skills pin of `roadmap-sync.yml` joins the lockfile guard test, so a package bump that misses it goes red.

## Done
`worktree.cloudState` is "action": the `roadmap-sync` workflow marks merged items done and regenerates
`context/state.json` on master after every merge, then dispatches `ci.yml` for the `context-doctor` check on the
sync commit. Item pull requests no longer touch `roadmap.md` or `state.json`. Doctor clean (no
`roadmap-sync-missing`), gates green.
Owner step: in the repository ruleset `MASTER` (Settings → Rules → Rulesets), add "GitHub Actions" as a bypass actor
(mode "Always"); until then the sync commit's push to master is refused by the required status checks.

