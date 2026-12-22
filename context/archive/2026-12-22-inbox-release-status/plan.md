# Plan: inbox-release-status

## Approach
One module decides which stored entries are the owner's to act on, and the inbox, the answer rule, the overview and the
roadmap cards all read it. Grouping happens where the inbox builds its rows; the answer rule claims every entry of the
group and creates one issue with one marker line per entry.

## Key decisions
- A release word is recognised by its text, not by its kind alone, so other words and decisions stay.
- Fail open: a step is held only while the state shows its item unreleased (named by the release text, or an open row).
- Deployed = the newest release was published after the state was written and, for a project with a deploy workflow, is
  the version in production. Otherwise the project's own settling shows the step.
- Only steps and secrets are merged, and only with the same text, fields and answer state.
- The form sends the ids it showed, so an answer never covers an entry the owner did not see.

## Phase 1: Entries and project status (test first)
`src/state/release-status.ts`, `src/state/owner-entries.ts`, `src/inbox/same-steps.ts`; inbox, overview, roadmap cards, MCP, CLI.
Done when: unit tests cover each point in both formats.

## Phase 2: One answer for the group
`answer-entry.ts`, `answers.ts`, `issues.ts`, `answer-marker.ts`, the answer form.
Done when: tests cover one issue for all, partly answered groups, a refused issue and a request that died.

## Phase 3: Screens and end to end
Row, dialog, a line on the project row, project page, messages, changelog, PRD; e2e in the built app.
Done when: typecheck, lint, unit, build and e2e are green and the screens were looked at.

## Phase 4: Merge, release, deploy
Done when: CI is green on the pull request and on master, the release is deployed and production answers its commit.

## Progress
### Phase 1: Entries and project status
#### Automated
- [x] 1.1 Unit tests for release status, held steps and grouping
### Phase 2: One answer for the group
#### Automated
- [x] 2.1 Unit tests for the group answer
### Phase 3: Screens and end to end
#### Automated
- [x] 3.1 typecheck, lint, unit tests (2017), build and e2e (223 passed, 1 skipped) green locally; the pull request's CI runs them all again
- [x] 3.2 Screens looked at at 1280 and 390 px: inbox, dialog, project list, project page; the look found the folded badge
### Phase 4: Merge, release, deploy
Runs after this folder is archived: the merge needs green CI (branch protection); the release and the deploy are recorded on
issue #370.
