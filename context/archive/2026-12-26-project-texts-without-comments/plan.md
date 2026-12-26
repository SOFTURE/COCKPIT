# Plan: project-texts-without-comments

## Goal
No text from a watched project's state or roadmap shows its HTML comments, on any screen, tool or issue.

## Out of scope
What the skills write into `context/state.json`; that is reported to their repository.

## Approach
One shared `stripComments`, used where the texts are read. Rejected: stripping in `InlineMarkdown`, since titles, accessible
names, MCP answers and issue texts do not pass through it, and an entry's derived title would be cut inside a marker.

## Phase 1: Fix
Discipline: TDD.
- `modules/strip-comments.ts`: the shared function, moved from `parse-roadmap.ts`; keeps code spans and line breaks.
- `state-schema.ts`, `stored-entries.ts`: every text of the state, also of one stored by an earlier version.
- `modules/projects/answers.ts`: the stored entry text, so an answer given earlier still matches its entry.
- `parse-roadmap.ts`: the title, the status and the orders.
- Done when (automated): the new tests fail on master and pass here; typecheck, lint and unit tests are green; the e2e
  entry with markers shows none. The full e2e runs in CI on the pull request, which merges only when every job is green.

## Progress
### Phase 1: Fix
#### Automated
- [x] 1.1 New tests red on the sources of `d5ee0b0` (4 cases failed there), green here
- [x] 1.2 typecheck, lint and unit tests green
- [x] 1.3 e2e `inbox.spec.ts` and `answer.spec.ts` green on a production build (13 passed)
