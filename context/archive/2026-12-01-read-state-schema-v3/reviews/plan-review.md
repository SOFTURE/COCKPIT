# Plan review: read-state-schema-v3

Verdict: approve with two notes (applied).

1. Warning: `tests/state/state-schema.test.ts` lists "an unknown version" with 3; it must move to 4, or the suite
   keeps asserting the bug. Applied in Phase 1.
2. Suggestion: the e2e repository name must be unused by other specs (shared database); pick a fresh name and read
   counts from the page. Applied in Phase 2.

No migration, no dependency change, no write to watched repositories. `text` stays the answer identity, so answers
already sent keep matching.
