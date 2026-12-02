# Plan review: remove-mail-sending

Reviewed 2026-12-02 against change.md, research.md and master 204b2cd. Mode: autonomous (decided, not asked).

## Lenses
- Scope: matches change.md (mail out, teammates kept); no product change beyond the team screen losing Invite.
- Contracts: auth runs without `invitations.send`; jobs ignore the removed queue's rows; verify keeps a rendered route.
- Migrations: forward-only, idempotent (`IF EXISTS`), says how it rolls back (re-adding the modules re-runs theirs).
- Tests: the migration has a test on a database shaped like production; e2e loses only cases of removed features.
- Lessons: no new pattern; e2e helpers reused.

## Findings
- F-1 (warning): dropping `mailing` from `projects` crosses a module boundary. Accepted: the module is gone from the
  app, and leaving its tables would keep dead schema and a ledger that blocks a clean re-add.
- F-2 (suggestion): the jobs tables keep the old `digest` schedule row. Kept: the jobs README documents such rows as
  ignored; deleting another live module's rows from `projects` is riskier than the row.

## Decisions (auto)
- F-1 → fix as planned (drop in `projects/0020`, with its test).
- F-2 → leave the row; documented in research.
