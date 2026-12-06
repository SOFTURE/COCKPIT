# Plan review: drop-digest-leftovers

Reviewed 2026-12-06 against change.md, research.md and master 798fc13. Mode: autonomous (decided, not asked).

## Lenses
- Scope: matches #296; the feature itself is already gone, this removes what still names it.
- Tests: only guards of a removed feature leave; the production-stack test still pins the exact secret and variable
  sets, so no regression path opens. No e2e change.
- Migrations: none; `projects/0020` stays.
- Owner work: deleting GitHub environment secrets is the owner's (no session access); tracked as one owner step.

## Findings
- F-1 (suggestion): the owner asked for "every mention" in `context/`, archives included. Kept: archives and the
  CHANGELOG are history the doctor checks and rewriting them falsifies what shipped.

## Decisions (auto)
- F-1 → keep history; say so in the issue comment.
