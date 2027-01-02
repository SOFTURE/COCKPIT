# Plan: skills-bump-covers-usage-pin

## Goal
Every workflow that pins the skills is on the rule's list, and a new one cannot be forgotten.

## Phase 1: The list and its guard
Discipline: TDD.
- `scripts/ci-scope/is-skills-only-change.ts`: `ci-usage.yml` joins the list.
- `tests/ci/skills-only-change.test.ts`: reads the workflows that pin the skills and bumps each.
- Done when (automated): the bump test fails without the change and passes with it; gates and doctor green.

## Progress
### Phase 1: The list and its guard
#### Automated
- [x] 1.1 The bump test red before, green after
- [x] 1.2 Gates and doctor green
